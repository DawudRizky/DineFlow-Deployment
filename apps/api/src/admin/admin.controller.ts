import {
  categorySchema,
  id,
  menuSchema,
  settingsSchema,
  staffPermissions,
  staffSchema,
  tableSchema,
} from "@dineflow/contracts";
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { z } from "zod";
import { AdminService } from "../admin/admin.service";
import { Identity, Roles, Staff, StaffGuard } from "../auth/auth";
import { parse } from "../core/http";
@Controller("admin")
@UseGuards(StaffGuard)
@Roles(...staffPermissions.admin)
export class AdminController {
  constructor(private readonly admin: AdminService) {}
  @Post("categories") category(@Staff() u: Identity, @Body() body: unknown) {
    return this.admin.category(u, parse(categorySchema, body));
  }
  @Patch("categories/:id") editCategory(
    @Staff() u: Identity,
    @Param("id") v: string,
    @Body() body: unknown,
  ) {
    return this.admin.category(u, parse(categorySchema, body), parse(id, v));
  }
  @Post("menu") menu(@Staff() u: Identity, @Body() body: unknown) {
    return this.admin.menu(u, parse(menuSchema, body));
  }
  @Patch("menu/:id") editMenu(
    @Staff() u: Identity,
    @Param("id") v: string,
    @Body() body: unknown,
  ) {
    return this.admin.menu(u, parse(menuSchema, body), parse(id, v));
  }
  @Delete("menu/:id") archive(@Staff() u: Identity, @Param("id") v: string) {
    return this.admin.archive(u, parse(id, v));
  }
  @Post("tables") table(@Staff() u: Identity, @Body() body: unknown) {
    return this.admin.table(u, parse(tableSchema, body).label);
  }
  @Patch("tables/:id") editTable(
    @Staff() u: Identity,
    @Param("id") v: string,
    @Body() body: unknown,
  ) {
    return this.admin.table(u, parse(tableSchema, body).label, parse(id, v));
  }
  @Post("tables/:id/rotate") rotate(
    @Staff() u: Identity,
    @Param("id") v: string,
  ) {
    return this.admin.table(u, "", parse(id, v), true);
  }
  @Delete("tables/:id") remove(@Staff() u: Identity, @Param("id") v: string) {
    return this.admin.removeTable(u, parse(id, v));
  }
  @Get("staff") staff(@Staff() u: Identity) {
    return this.admin.staff(u.outletId);
  }
  @Post("staff") createStaff(@Staff() u: Identity, @Body() body: unknown) {
    return this.admin.saveStaff(u, parse(staffSchema, body));
  }
  @Patch("staff/:id") editStaff(
    @Staff() u: Identity,
    @Param("id") v: string,
    @Body() body: unknown,
  ) {
    return this.admin.saveStaff(u, parse(staffSchema, body), parse(id, v));
  }
  @Delete("staff/:id") disableStaff(
    @Staff() u: Identity,
    @Param("id") v: string,
  ) {
    return this.admin.disableStaff(u, parse(id, v));
  }
  @Patch("settings") settings(@Staff() u: Identity, @Body() body: unknown) {
    return this.admin.settings(u, parse(settingsSchema, body));
  }
  @Get("reports/sales") report(@Staff() u: Identity, @Query() query: unknown) {
    const d = parse(
      z.object({
        from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      }),
      query,
    );
    return this.admin.report(u.outletId, d.from, d.to);
  }
  @Get("audit") audit(@Staff() u: Identity) {
    return this.admin.audit(u.outletId);
  }
}
