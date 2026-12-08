import {
  id,
  orderSchema,
  paginationLimits,
  paymentSchema,
  reasonSchema,
  reasonTextSchema,
  staffPermissions,
  statusChangeSchema,
} from "@dineflow/contracts";
import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { z } from "zod";
import { Identity, Roles, Requires, Staff, StaffGuard } from "../auth/auth";
import { BillingService } from "../billing/billing.service";
import { CatalogService } from "../catalog/catalog.service";
import { parse } from "../core/http";
import { OrdersService } from "../orders/orders.service";
import { TablesService } from "../tables/tables.service";
@Controller("pos")
@UseGuards(StaffGuard)
@Roles(...staffPermissions.pos)
export class PosController {
  constructor(
    private readonly catalog: CatalogService,
    private readonly tables: TablesService,
    private readonly orders: OrdersService,
    private readonly billing: BillingService,
  ) {}
  @Get("sessions/takeaway") takeawayList(@Staff() user: Identity) {
    return this.tables.listTakeaway(user.outletId);
  }
  @Post("sessions/takeaway") takeaway(
    @Staff() user: Identity,
    @Headers("idempotency-key") key?: string,
  ) {
    return this.tables.openTakeaway(user, key);
  }
  @Get("catalog") menu(@Staff() u: Identity) {
    return this.catalog.get(u.outletId);
  }
  @Get("tables") list(@Staff() u: Identity) {
    return this.tables.list(u.outletId);
  }
  @Post("tables/:id/sessions") open(
    @Staff() u: Identity,
    @Param("id") v: string,
    @Headers("idempotency-key") key?: string,
  ) {
    return this.tables.open(u, parse(id, v), key);
  }
  @Get("sessions/:id") session(@Staff() u: Identity, @Param("id") v: string) {
    return this.tables.detail(u.outletId, parse(id, v));
  }
  @Post("sessions/:id/join-code") rotateCode(
    @Staff() u: Identity,
    @Param("id") v: string,
    @Headers("idempotency-key") key?: string,
  ) {
    return this.tables.rotateCode(u, parse(id, v), key);
  }
  @Post("sessions/:id/close") close(
    @Staff() u: Identity,
    @Param("id") v: string,
    @Body() body: unknown,
    @Headers("idempotency-key") key?: string,
  ) {
    const d = parse(
      z.object({ reason: reasonTextSchema.optional() }).strict(),
      body,
    );
    return this.tables.close(u, parse(id, v), key, d.reason);
  }
  @Get("orders") ordersList(@Staff() u: Identity, @Query() query: unknown) {
    const options = parse(z.object({
      filter: z.enum(["active", "PENDING", "all"]).default("all"),
      page: z.coerce.number().int().min(1).max(paginationLimits.maxPage).default(1),
    }), query);
    return this.orders.list(u.outletId, false, options.filter, options.page);
  }
  @Post("orders") manual(
    @Staff() u: Identity,
    @Body() body: unknown,
    @Headers("idempotency-key") key?: string,
  ) {
    return this.orders.submit(parse(orderSchema, body), key, { user: u });
  }
  @Post("orders/:id/status") status(
    @Staff() u: Identity,
    @Param("id") v: string,
    @Body() body: unknown,
    @Headers("idempotency-key") key?: string,
  ) {
    const d = parse(statusChangeSchema, body);
    return this.orders.transition(u, parse(id, v), d.status, key, d.reason);
  }
  @Post("sessions/:id/bills") bill(
    @Staff() u: Identity,
    @Param("id") v: string,
    @Headers("idempotency-key") key?: string,
  ) {
    return this.billing.issue(u, parse(id, v), key);
  }
  @Post("bills/:id/void") void(
    @Staff() u: Identity,
    @Param("id") v: string,
    @Body() body: unknown,
    @Headers("idempotency-key") key?: string,
  ) {
    return this.billing.void(
      u,
      parse(id, v),
      parse(reasonSchema, body).reason,
      key,
    );
  }
  @Post("bills/:id/payments") @Requires("pos.pay") pay(
    @Staff() u: Identity,
    @Param("id") v: string,
    @Body() body: unknown,
    @Headers("idempotency-key") key?: string,
  ) {
    return this.billing.pay(u, parse(id, v), parse(paymentSchema, body), key);
  }
  @Get("transactions") history(@Staff() u: Identity, @Query() query: unknown) {
    return this.billing.history(
      u.outletId,
      parse(
        z.object({
          search: z.string().optional(),
          page: z.coerce
            .number()
            .int()
            .min(1)
            .max(paginationLimits.maxPage)
            .optional(),
        }),
        query,
      ),
    );
  }
}
