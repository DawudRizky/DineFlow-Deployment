import {
  Body,
  Controller,
  Get,
  Headers,
  Post,
  Patch,
  Param,
  Req,
  UseGuards,
} from "@nestjs/common";
import {
  brandingSchema,
  businessSchema,
  id,
  roles,
  z,
  accessSettingsSchema,
  dashboardLayoutSchema,
} from "@dineflow/contracts";
import type { Request } from "express";
import { Identity, Roles, Requires, Staff, StaffGuard } from "../auth/auth";
import { parse } from "../core/http";
import { WorkspacesService } from "./workspaces.service";
@Controller("workspaces")
@UseGuards(StaffGuard)
export class WorkspacesController {
  constructor(private readonly workspaces: WorkspacesService) {}
  @Patch("dashboard") @Requires("finance.read") saveDashboard(@Staff() u: Identity, @Body() body: unknown) {
    return this.workspaces.saveDashboard(u, parse(dashboardLayoutSchema, body));
  }
  @Get("access") @Roles("OWNER") access(@Staff() u: Identity) {
    return this.workspaces.access(u);
  }
  @Patch("access/:id") @Roles("OWNER") saveAccess(
    @Staff() u: Identity,
    @Param("id") v: string,
    @Body() body: unknown,
  ) {
    return this.workspaces.saveAccess(
      u,
      parse(id, v),
      parse(accessSettingsSchema, body),
    );
  }
  @Get() list(@Staff() u: Identity) {
    return this.workspaces.list(u);
  }
  @Post("switch") switch(
    @Staff() u: Identity,
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    return this.workspaces.switch(
      u,
      parse(z.object({ outletId: id }).strict(), body).outletId,
      req,
    );
  }
  @Post() create(
    @Staff() u: Identity,
    @Body() body: unknown,
    @Headers("idempotency-key") key?: string,
  ) {
    return this.workspaces.create(u, parse(businessSchema, body), key);
  }
  @Post("outlets") @Roles("OWNER") outlet(
    @Staff() u: Identity,
    @Body() body: unknown,
    @Headers("idempotency-key") key?: string,
  ) {
    return this.workspaces.outlet(
      u,
      parse(
        businessSchema
          .pick({ slug: true })
          .extend({ name: z.string().trim().min(1).max(100) }),
        body,
      ),
      key,
    );
  }
  @Patch("settings") @Roles("OWNER") settings(
    @Staff() u: Identity,
    @Body() body: unknown,
  ) {
    return this.workspaces.settings(u, parse(brandingSchema, body));
  }
  @Get("members") @Roles("OWNER") members(@Staff() u: Identity) {
    return this.workspaces.members(u);
  }
  @Post("members") @Roles("OWNER") member(
    @Staff() u: Identity,
    @Body() body: unknown,
  ) {
    return this.workspaces.member(
      u,
      parse(
        z
          .object({
            email: z.string().email(),
            role: z.enum(roles),
            active: z.boolean(),
          })
          .strict(),
        body,
      ),
    );
  }
}
