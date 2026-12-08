import { authCookies } from "./identity-policy";
import { normalizeEmail } from "./identity-policy";
import type { Role } from "@dineflow/contracts";
import {
  registerSchema,
  z,
  sessionLifetimes,
  effectiveAccess,
  hasPermission,
  storefrontEnabled,
  dashboardLayoutSchema,
  defaultDashboardLayout,
  type Permission,
} from "@dineflow/contracts";
import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { User } from "@prisma/client";
import type { Request, Response } from "express";
import { hash, token } from "../core/commands";
import { expiresAfter } from "../core/credentials";
import { Database } from "../core/database";
import { hashPassword, verifyPassword } from "./passwords";
export type Identity = import("@dineflow/contracts").StaffIdentity;
export type AuthRequest = Request & { identity: Identity };
export const Staff = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext) =>
    ctx.switchToHttp().getRequest<AuthRequest>().identity,
);
export const Roles = (...roles: Role[]) => SetMetadata("roles", roles);
export const Requires = (permission: Permission) =>
  SetMetadata("permission", permission);
export const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
});
@Injectable()
export class AuthService {
  constructor(private readonly db: Database) {}
  async identity(raw?: string): Promise<Identity | null> {
    if (!raw) return null;
    const s = await this.db.staffSession.findUnique({
      where: { tokenHash: hash(raw) },
      include: { user: true },
    });
    if (
      !s ||
      s.expiresAt <= new Date() ||
      !s.user.active ||
      s.credentialVersion !== s.user.credentialVersion
    )
      return null;
    const membership = await this.db.membership.findUnique({
      where: {
        userId_outletId: {
          userId: s.userId,
          outletId: s.outletId ?? s.user.outletId,
        },
      },
      include: { outlet: { include: { organization: true } } },
    });
    if (!membership?.active) return null;
    return {
      id: s.user.id,
      name: s.user.name,
      role: membership.role as Role,
      ...effectiveAccess(membership),
      dashboardLayout: dashboardLayoutSchema.parse(membership.dashboardLayout ?? defaultDashboardLayout()),
      outletId: membership.outletId,
      organizationId: membership.outlet.organizationId,
      outletName: membership.outlet.name,
      organization: membership.outlet.organization as Identity["organization"],
    };
  }
  publicUser(user: User): Identity {
    return {
      id: user.id,
      outletId: user.outletId,
      name: user.name,
      role: user.role as Role,
    };
  }
  async credentials(email: string, password: string) {
    const user = await this.db.user.findUnique({
      where: { email: normalizeEmail(email) },
    });
    // Constant-cost hash even for unknown users limits account enumeration timing.
    const valid = user
      ? await verifyPassword(user.passwordHash, password)
      : await hashPassword(password).then(() => false);
    if (!user || !user.active || !valid)
      throw new UnauthorizedException("Email atau kata sandi salah");
    return user;
  }
  async login(
    email: string,
    password: string,
    res: Response,
    preferredOutletId?: string,
  ) {
    const user = await this.credentials(email, password);
    const raw = token();
    await this.db.serial(async (tx) => {
      const current = await tx.user.findUnique({ where: { id: user.id } });
      if (
        !current?.active ||
        current.credentialVersion !== user.credentialVersion ||
        current.passwordHash !== user.passwordHash
      )
        throw new UnauthorizedException(
          "Kredensial berubah. Silakan masuk kembali",
        );
      const memberships = await tx.membership.findMany({
        where: { userId: user.id, active: true },
      });
      const membership = preferredOutletId
        ? memberships.find((m) => m.outletId === preferredOutletId)
        : (memberships.find((m) => m.outletId === current.outletId) ??
          memberships[0]);
      if (!membership)
        throw new UnauthorizedException(
          "Akun tidak memiliki akses workspace aktif",
        );
      await tx.staffSession.create({
        data: {
          tokenHash: hash(raw),
          userId: user.id,
          outletId: membership.outletId,
          credentialVersion: current.credentialVersion,
          expiresAt: expiresAfter(sessionLifetimes.staff),
        },
      });
    });
    res.cookie(authCookies.staff, raw, {
      ...cookieOptions(),
      maxAge: sessionLifetimes.staff,
    });
    const identity = await this.identity(raw);
    if (!identity) {
      res.clearCookie(authCookies.staff, cookieOptions());
      throw new UnauthorizedException("Sesi berubah. Silakan masuk kembali");
    }
    return identity;
  }
  async register(input: z.infer<typeof registerSchema>, res: Response) {
    const passwordHash = await hashPassword(input.password);
    const email = normalizeEmail(input.email);
    await this.db.serial(async (tx) => {
      if (await tx.user.findUnique({ where: { email } }))
        throw new ForbiddenException("Email sudah digunakan. Silakan masuk");
      const organization = await tx.organization.create({
        data: {
          name: input.name,
          businessType: input.businessType,
          modules: [],
        },
      });
      const outlet = await tx.outlet.create({
        data: {
          organizationId: organization.id,
          name: input.outletName,
          slug: input.slug,
        },
      });
      await tx.onboardingState.create({ data: { outletId: outlet.id } });
      const user = await tx.user.create({
        data: {
          email,
          name: input.userName,
          passwordHash,
          outletId: outlet.id,
          role: "OWNER",
        },
      });
      await tx.audit.create({
        data: {
          outletId: outlet.id,
          actorId: user.id,
          action: "business.register",
          entityId: organization.id,
        },
      });
    });
    return this.login(email, input.password, res);
  }
  async logout(req: Request, res: Response) {
    if (req.cookies[authCookies.staff])
      await this.db.staffSession.deleteMany({
        where: { tokenHash: hash(req.cookies[authCookies.staff]) },
      });
    res.clearCookie(authCookies.staff, cookieOptions());
    return { ok: true };
  }
}
@Injectable()
export class StaffGuard implements CanActivate {
  constructor(
    private readonly auth: AuthService,
    private readonly reflector: Reflector,
  ) {}
  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<AuthRequest>();
    const identity = await this.auth.identity(req.cookies[authCookies.staff]);
    if (!identity) throw new UnauthorizedException("Silakan login");
    const roles = this.reflector.getAllAndOverride<Role[]>("roles", [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (roles && !roles.includes(identity.role))
      throw new ForbiddenException("Akses tidak diizinkan");
    const permission = this.reflector.getAllAndOverride<Permission>(
      "permission",
      [ctx.getHandler(), ctx.getClass()],
    );
    if (permission && !hasPermission(identity, permission))
      throw new ForbiddenException("Izin tindakan ini tidak tersedia");
    const organization = identity.organization!;
    const path = req.path.replace(/^\/api\/v1/, "");
    let required: string | undefined;
    if (path.startsWith("/kitchen")) required = "KITCHEN";
    else if (path.startsWith("/printing")) required = "POS";
    else if (path.startsWith("/pos") && path !== "/pos/catalog")
      required = path.startsWith("/pos/tables") ? "TABLES" : "POS";
    else if (path.startsWith("/admin/reports/sales")) required = "POS";
    else if (
      path.startsWith("/admin/menu") ||
      path.startsWith("/admin/categories")
    )
      required = storefrontEnabled(organization.modules) ? undefined : "POS";
    else if (path.startsWith("/admin/tables")) required = "TABLES";
    if (required && !organization.modules.some(m => m === required))
      throw new ForbiddenException("Modul tidak aktif untuk bisnis ini");
    req.identity = identity;
    return true;
  }
}
