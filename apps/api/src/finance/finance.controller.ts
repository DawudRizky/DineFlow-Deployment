import {
  Body,
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Query,
  Headers,
  UseGuards,
} from "@nestjs/common";
import {
  accountSchema,
  accountEditSchema,
  financialCategorySchema,
  resourceStatusSchema,
  paymentAccountSchema,
  financeRoles,
  financeWriters,
  transactionSchema,
  reasonSchema,
  id,
  z,
  refundSchema,
} from "@dineflow/contracts";
import { Identity, Roles, Requires, Staff, StaffGuard } from "../auth/auth";
import { parse } from "../core/http";
import { FinanceService } from "./finance.service";
import { RefundsService } from "./refunds.service";
const period = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});
@Controller("finance")
@UseGuards(StaffGuard)
@Roles(...financeRoles)
@Requires("finance.read")
export class FinanceController {
  constructor(
    private readonly finance: FinanceService,
    private readonly refunds: RefundsService,
  ) {}
  @Get("payments/:id/refunds") @Requires("pos.refund") refundDetails(
    @Staff() u: Identity,
    @Param("id") value: string,
  ) {
    return this.refunds.details(u, parse(id, value));
  }
  @Post("payments/:id/refunds") @Requires("pos.refund") refund(
    @Staff() u: Identity,
    @Param("id") value: string,
    @Body() body: unknown,
    @Headers("idempotency-key") key?: string,
  ) {
    return this.refunds.create(
      u,
      parse(id, value),
      parse(refundSchema, body),
      key,
    );
  }
  @Get("summary") summary(@Staff() u: Identity, @Query() query: unknown) {
    const q = parse(period, query);
    return this.finance.summary(u, q.from, q.to);
  }
  @Get("export") @Requires("report.export") export(
    @Staff() u: Identity,
    @Query() query: unknown,
  ) {
    const q = parse(period, query);
    return this.finance.export(u, q.from, q.to);
  }
  @Get("transactions") history(@Staff() u: Identity, @Query() query: unknown) {
    return this.finance.history(
      u,
      parse(
        period.extend({
          page: z.coerce.number().int().min(1).max(10000).default(1),
          search: z.string().max(100).optional(),
        }),
        query,
      ),
    );
  }
  @Post("accounts") @Requires("account.create") account(
    @Staff() u: Identity,
    @Body() body: unknown,
    @Headers("idempotency-key") key?: string,
  ) {
    return this.finance.account(u, parse(accountSchema, body), key);
  }
  @Patch("accounts/:id") @Requires("account.update") editAccount(
    @Staff() u: Identity,
    @Param("id") v: string,
    @Body() body: unknown,
  ) {
    return this.finance.editAccount(
      u,
      parse(id, v),
      parse(accountEditSchema, body),
    );
  }
  @Patch("accounts/:id/status") @Requires("account.update") accountStatus(
    @Staff() u: Identity,
    @Param("id") v: string,
    @Body() body: unknown,
  ) {
    return this.finance.accountStatus(
      u,
      parse(id, v),
      parse(resourceStatusSchema, body).active,
    );
  }
  @Get("payment-accounts") @Requires("payment.mapping.manage") paymentAccounts(
    @Staff() u: Identity,
  ) {
    return this.finance.paymentAccounts(u);
  }
  @Post("payment-accounts") @Requires("payment.mapping.manage") paymentAccount(
    @Staff() u: Identity,
    @Body() body: unknown,
    @Headers("idempotency-key") key?: string,
  ) {
    return this.finance.savePaymentAccount(
      u,
      parse(paymentAccountSchema, body),
      key,
    );
  }
  @Patch("categories/:id") @Requires("category.manage") editCategory(
    @Staff() u: Identity,
    @Param("id") v: string,
    @Body() body: unknown,
  ) {
    return this.finance.editCategory(
      u,
      parse(id, v),
      parse(financialCategorySchema, body),
    );
  }
  @Patch("categories/:id/status") @Requires("category.manage") categoryStatus(
    @Staff() u: Identity,
    @Param("id") v: string,
    @Body() body: unknown,
  ) {
    return this.finance.editCategory(
      u,
      parse(id, v),
      parse(resourceStatusSchema, body),
    );
  }
  @Patch("accounts/:id/archive") @Requires("account.update") archive(
    @Staff() u: Identity,
    @Param("id") v: string,
  ) {
    return this.finance.archive(u, parse(id, v));
  }
  @Get("categories") categories(@Staff() u: Identity, @Query() query: unknown) {
    const q = parse(
      z
        .object({ includeArchived: z.enum(["true", "false"]).optional() })
        .strict(),
      query,
    );
    return this.finance.categories(u, q.includeArchived === "true");
  }
  @Post("categories") @Requires("category.manage") category(
    @Staff() u: Identity,
    @Body() body: unknown,
    @Headers("idempotency-key") key?: string,
  ) {
    return this.finance.category(
      u,
      parse(financialCategorySchema, body).name,
      key,
    );
  }
  @Post("transactions") @Roles(...financeWriters) transaction(
    @Staff() u: Identity,
    @Body() body: unknown,
    @Headers("idempotency-key") key?: string,
  ) {
    return this.finance.transaction(u, parse(transactionSchema, body), key);
  }
  @Post("transactions/:id/reverse") @Requires("transaction.reverse") reverse(
    @Staff() u: Identity,
    @Param("id") v: string,
    @Body() body: unknown,
    @Headers("idempotency-key") key?: string,
  ) {
    return this.finance.reverse(
      u,
      parse(id, v),
      parse(reasonSchema, body).reason,
      key,
    );
  }
}
