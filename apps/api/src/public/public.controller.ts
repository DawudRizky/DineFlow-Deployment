import { PublicModuleGuard } from "../workspaces/public-module.guard";
import { authCookies } from "../auth/identity-policy";
import {
  id,
  isActiveSession,
  joinSchema,
  orderSchema,
  tableAccessSchema,
  tableSchema,
} from "@dineflow/contracts";
import {
  UseGuards,
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Req,
  Res,
  Query,
  NotFoundException,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { CatalogService } from "../catalog/catalog.service";
import { parse } from "../core/http";
import { OrdersService } from "../orders/orders.service";
import { TablesService } from "../tables/tables.service";
@Controller("public")
@UseGuards(PublicModuleGuard)
export class PublicController {
  constructor(
    private readonly catalog: CatalogService,
    private readonly tables: TablesService,
    private readonly orders: OrdersService,
  ) {}
  private async guestContext(
    req: Request,
    matches: (session: { tableId: string | null; outletId: string }) => boolean,
  ) {
    let sessionId: string | undefined;
    let sessionStatus: string | undefined;
    try {
      const guest = await this.tables.guest(req.cookies[authCookies.guest]);
      if (matches(guest.session)) {
        sessionStatus = guest.session.status;
        if (isActiveSession(sessionStatus)) sessionId = guest.sessionId;
      }
    } catch {
      /* Public browsing never creates or requires a sale. */
    }
    return { joined: !!sessionId, sessionId, sessionStatus };
  }
  @Get("outlets/:slug/menu") async takeawayMenu(
    @Param("slug") slug: string,
    @Req() req: Request,
    @Query("table") selectedLabel?: string,
  ) {
    const result = await this.catalog.publicCatalog(slug);
    const label =
      selectedLabel === undefined
        ? undefined
        : parse(tableSchema.shape.label, selectedLabel);
    const table = label
      ? result.tables.find((option) => option.label === label)
      : undefined;
    if (label && !table)
      throw new NotFoundException("Meja tidak tersedia di toko ini");
    return {
      ...result,
      table,
      ...(await this.guestContext(
        req,
        (session) =>
          session.outletId === result.outlet.id &&
          session.tableId === (table?.id ?? null),
      )),
    };
  }
  @Post("outlets/:slug/tables/:id/join") selectTable(
    @Param("slug") slug: string,
    @Param("id") tableId: string,
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const input = parse(tableAccessSchema, body);
    return this.tables.joinById(slug, parse(id, tableId), input.code, req, res);
  }
  @Post("outlets/:slug/visit") takeaway(
    @Param("slug") slug: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.tables.joinTakeaway(slug, req, res);
  }
  @Get("outlets/:slug/tables/:token/menu") async menu(
    @Param("slug") slug: string,
    @Param("token") token: string,
    @Req() req: Request,
  ) {
    const result = await this.catalog.publicMenu(slug, token);
    return {
      ...result,
      ...(await this.guestContext(
        req,
        (session) => session.tableId === result.table.id,
      )),
    };
  }
  @Post("sessions/join") join(
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const d = parse(joinSchema, body);
    return this.tables.join(d.tableToken, d.code, req, res);
  }
  @Post("orders") submit(
    @Body() body: unknown,
    @Headers("idempotency-key") key: string | undefined,
    @Req() req: Request,
  ) {
    const input = parse(orderSchema, body);
    const expectedSessionId = input.sessionId;
    delete input.sessionId;
    return this.orders.submit(input, key, {
      guestToken: req.cookies[authCookies.guest],
      expectedSessionId,
    });
  }
  @Get("orders") own(@Req() req: Request) {
    return this.orders.own(req.cookies[authCookies.guest]);
  }
  @Get("orders/:token") status(
    @Param("token") token: string,
    @Req() req: Request,
  ) {
    return this.orders.own(req.cookies[authCookies.guest], token);
  }
}
