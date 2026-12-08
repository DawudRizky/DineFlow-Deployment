import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import type { Request } from "express";
import { Database } from "../core/database";
import { hash } from "../core/commands";
import { authCookies } from "../auth/identity-policy";
import { storefrontEnabled } from "@dineflow/contracts";
@Injectable()
export class PublicModuleGuard implements CanActivate {
  constructor(private readonly db: Database) {}
  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<Request>();
    let outletId: string | undefined;
    const slug = req.params.slug;
    if (slug)
      outletId = (
        await this.db.outlet.findUnique({ where: { slug: String(slug) } })
      )?.id;
    else if (
      req.path.endsWith("/sessions/join") &&
      typeof req.body?.tableToken === "string"
    )
      outletId = (
        await this.db.diningTable.findUnique({
          where: { token: req.body.tableToken },
        })
      )?.outletId;
    else {
      const raw = req.cookies?.[authCookies.guest];
      if (raw) {
        const guest = await this.db.guest.findUnique({
          where: { tokenHash: hash(raw) },
          include: { session: true },
        });
        outletId = guest?.session.outletId;
      }
    }
    if (!outletId) return true; // Existing endpoint owns not-found/authentication errors.
    const outlet = await this.db.outlet.findUniqueOrThrow({
      where: { id: outletId },
      include: { organization: true },
    });
    const modules = outlet.organization.modules;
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
