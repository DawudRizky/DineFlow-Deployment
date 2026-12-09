import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import type { Request } from "express";
import type { Prisma } from "../generated/prisma/client";
import { Database } from "../core/database";
import { hash } from "../core/commands";
import { authCookies } from "../auth/identity-policy";
import { storefrontEnabled } from "@dineflow/contracts";
@Injectable()
export class PublicModuleGuard implements CanActivate {
  constructor(private readonly db: Database) {}
  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<Request>();
    let outlet: Prisma.OutletWhereInput;
    const slug = req.params.slug;
    if (slug)
      outlet = { slug: String(slug) };
    else if (
      req.path.endsWith("/sessions/join") &&
      typeof req.body?.tableToken === "string"
    )
      outlet = { tables: { some: { token: req.body.tableToken } } };
    else {
      const raw = req.cookies?.[authCookies.guest];
      if (!raw) return true;
      outlet = { sessions: { some: { guests: { some: { tokenHash: hash(raw) } } } } };
    }
    const organization = await this.db.organization.findFirst({
      where: { outlets: { some: outlet } },
      select: { modules: true },
    });
    if (!organization) return true; // The endpoint owns not-found/authentication errors.
    const { modules } = organization;
    const catalogOnly = req.method === "GET" && req.path.endsWith("/menu") && !req.path.includes("/tables/");
    if (
      !(catalogOnly ? storefrontEnabled(modules) : modules.includes("QR_ORDERING")) ||
      ((req.path.includes("/tables/") || req.path.endsWith("/sessions/join")) &&
        !modules.includes("TABLES"))
    )
      throw new ForbiddenException(
        "Pemesanan ini tidak aktif untuk bisnis ini",
      );
    return true;
  }
}
