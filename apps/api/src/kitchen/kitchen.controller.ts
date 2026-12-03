import {
  id,
  kitchenStatusChangeSchema,
  staffPermissions,
} from "@dineflow/contracts";
import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  UseGuards,
} from "@nestjs/common";
import { Identity, Roles, Staff, StaffGuard } from "../auth/auth";
import { parse } from "../core/http";
import { OrdersService } from "../orders/orders.service";
@Controller("kitchen")
@UseGuards(StaffGuard)
@Roles(...staffPermissions.kitchen)
export class KitchenController {
  constructor(private readonly orders: OrdersService) {}
  @Get() list(@Staff() u: Identity) {
    return this.orders.list(u.outletId, true);
  }
  @Post(":id/status") status(
    @Staff() u: Identity,
    @Param("id") v: string,
    @Body() body: unknown,
    @Headers("idempotency-key") key?: string,
  ) {
    const d = parse(kitchenStatusChangeSchema, body);
    return this.orders.transition(u, parse(id, v), d.status, key);
  }
}
