import { authCookies } from "./identity-policy";
import { normalizeEmail } from "./identity-policy";
import type { Role } from "@dineflow/contracts";
import { sessionLifetimes } from "@dineflow/contracts";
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
    if (!s || s.expiresAt < new Date() || !s.user.active) return null;
    return this.publicUser(s.user);
  }
  publicUser(user: User): Identity {
    return {
      id: user.id,
      outletId: user.outletId,
      name: user.name,
      role: user.role as Role,
    };
  }
  async login(email: string, password: string, res: Response) {
    const user = await this.db.user.findUnique({
      where: { email: normalizeEmail(email) },
    });
    // Constant-cost hash even for unknown users limits account enumeration timing.
    const valid = user
      ? await verifyPassword(user.passwordHash, password)
      : await hashPassword(password).then(() => false);
    if (!user || !user.active || !valid)
      throw new UnauthorizedException("Email atau kata sandi salah");
    const raw = token();
    await this.db.staffSession.create({
      data: {
        tokenHash: hash(raw),
        userId: user.id,
        expiresAt: expiresAfter(sessionLifetimes.staff),
      },
    });
    res.cookie(authCookies.staff, raw, {
      ...cookieOptions(),
      maxAge: sessionLifetimes.staff,
    });
    return this.publicUser(user);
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
    req.identity = identity;
    return true;
  }
}
