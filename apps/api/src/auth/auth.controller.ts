import { loginSchema } from "@dineflow/contracts";
import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { parse } from "../core/http";
import { AuthService, Identity, Staff, StaffGuard } from "./auth";
@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}
  @Post("login") login(
    @Body() body: unknown,
    @Res({ passthrough: true }) res: Response,
  ) {
    const d = parse(loginSchema, body);
    return this.auth.login(d.email, d.password, res);
  }
  @Post("logout") logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.auth.logout(req, res);
  }
  @Get("me") @UseGuards(StaffGuard) me(@Staff() user: Identity) {
    return user;
  }
}
