import { Controller, Get, Query, UseGuards } from "@nestjs/common";
import { financeRoles, consolidatedQuerySchema } from "@dineflow/contracts";
import { Identity, Roles, Requires, Staff, StaffGuard } from "../auth/auth";
import { parse } from "../core/http";
import { ReportsService } from "./reports.service";
@Controller("finance/consolidated")
@UseGuards(StaffGuard)
@Roles(...financeRoles)
@Requires("finance.read")
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}
  @Get("options") options(@Staff() user: Identity) {
    return this.reports.options(user);
  }
  @Get() report(@Staff() user: Identity, @Query() query: unknown) {
    return this.reports.report(user, parse(consolidatedQuerySchema, query));
  }
  @Get("export") export(@Staff() user: Identity, @Query() query: unknown) {
    return this.reports.export(user, parse(consolidatedQuerySchema, query));
  }
}
