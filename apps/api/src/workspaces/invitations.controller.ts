import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import {
  id,
  invitationSchema,
  inspectInvitationSchema,
  acceptInvitationSchema,
} from "@dineflow/contracts";
import type { Request, Response } from "express";
import { Staff, StaffGuard, Roles, Identity } from "../auth/auth";
import { parse } from "../core/http";
import { InvitationsService } from "./invitations.service";
@Controller("workspaces/invitations")
@UseGuards(StaffGuard)
@Roles("OWNER")
export class InvitationsController {
  constructor(private readonly invites: InvitationsService) {}
  @Get() list(@Staff() user: Identity) {
    return this.invites.list(user);
  }
  @Post() create(
    @Staff() user: Identity,
    @Body() body: unknown,
    @Headers("idempotency-key") key?: string,
  ) {
    return this.invites.create(user, parse(invitationSchema, body), key);
  }
  @Post(":id/link") link(@Staff() user: Identity, @Param("id") v: string) {
    return this.invites.link(user, parse(id, v));
  }
  @Post(":id/revoke") revoke(@Staff() user: Identity, @Param("id") v: string) {
    return this.invites.revoke(user, parse(id, v));
  }
}
@Controller("auth/invitations")
export class InvitationAcceptanceController {
  constructor(private readonly invites: InvitationsService) {}
  @Post("inspect") inspect(@Body() body: unknown) {
    return this.invites.inspect(parse(inspectInvitationSchema, body).token);
  }
  @Post("accept") accept(
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.invites.accept(parse(acceptInvitationSchema, body), req, res);
  }
}
