import { PlatformService } from "../platform/platform.service";
import { RecoveryService } from "./recovery.service";
import {
  forgotPasswordSchema,
  resetPasswordSchema,
  registerSchema,
  loginSchema,
} from "@dineflow/contracts";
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
  constructor(
    private readonly auth: AuthService,
    private readonly recovery: RecoveryService,
    private readonly platform: PlatformService,
  ) {}
  @Post("login") async login(
    @Body() body: unknown,
    @Res({ passthrough: true }) res: Response,
  ) {
    const d = parse(loginSchema, body);
    return await this.platform.login(d, res, true) ?? this.auth.login(d.email, d.password, res);
  }
  @Post("register") register(
    @Body() body: unknown,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.auth.register(parse(registerSchema, body), res);
  }
  @Get("password/status") recoveryStatus() {
    return this.recovery.status();
  }
  @Post("password/forgot") forgot(@Body() body: unknown) {
    return this.recovery.request(parse(forgotPasswordSchema, body).email);
  }
  @Post("password/reset") reset(@Body() body: unknown) {
    const input = parse(resetPasswordSchema, body);
    return this.recovery.reset(input.token, input.password);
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
