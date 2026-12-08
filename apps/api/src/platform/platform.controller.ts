import { Body, Controller, Get, Post, Patch, Param, Query, Req, Res, Headers, UseGuards } from "@nestjs/common";
import type { Request, Response } from "express";
import { z, platformLoginSchema, platformPageSchema, provisionAccountSchema, accountStatusSchema, accountActivationSchema, accountRequestSchema, id } from "@dineflow/contracts";
import { parse } from "../core/http";
import { StaffGuard, Staff, Roles, type Identity } from "../auth/auth";
import { PlatformService } from "./platform.service";
@Controller("platform")
export class PlatformController {
    constructor(private readonly service: PlatformService) { }
    @Get("mail/status")
    mailStatus(
    @Req()
    req: Request) { return this.service.mailStatus(req); }
    @Post("accounts/:id/activation/email")
    activationEmail(
    @Req()
    req: Request,
    @Param("id")
    value: string) { return this.service.activationEmail(req, parse(id, value)); }
    @Post("accounts/:id/recovery")
    recovery(
    @Req()
    req: Request,
    @Param("id")
    value: string) { return this.service.passwordRecovery(req, parse(id, value)); }
    @Post("login")
    login(
    @Body()
    body: unknown,
    @Res({ passthrough: true })
    res: Response) { return this.service.login(parse(platformLoginSchema, body), res); }
    @Post("logout")
    logout(
    @Req()
    req: Request,
    @Res({ passthrough: true })
    res: Response) { return this.service.logout(req, res); }
    @Get("me")
    async me(
    @Req()
    req: Request) { const a = await this.service.actor(req); return { id: a.id, email: a.email, name: a.name }; }
    @Get("stats")
    stats(
    @Req()
    req: Request) { return this.service.stats(req); }
    @Get("accounts")
    accounts(
    @Req()
    req: Request,
    @Query()
    query: unknown) { return this.service.accounts(req, parse(platformPageSchema, query)); }
    @Get("accounts/:id")
    detail(
    @Req()
    req: Request,
    @Param("id")
    value: string) { return this.service.detail(req, parse(id, value)); }
    @Post("accounts")
    provision(
    @Req()
    req: Request,
    @Body()
    body: unknown,
    @Headers("idempotency-key")
    key?: string) { return this.service.provision(req, parse(provisionAccountSchema, body), key); }
    @Post("accounts/:id/activation")
    activation(
    @Req()
    req: Request,
    @Param("id")
    value: string) { return this.service.activationLink(req, parse(id, value)); }
    @Patch("accounts/:id/status")
    status(
    @Req()
    req: Request,
    @Param("id")
    value: string,
    @Body()
    body: unknown) { return this.service.status(req, parse(id, value), parse(accountStatusSchema, body)); }
    @Post("accounts/:id/revoke")
    revoke(
    @Req()
    req: Request,
    @Param("id")
    value: string) { return this.service.revoke(req, parse(id, value)); }
    @Get("outlets")
    outlets(
    @Req()
    req: Request,
    @Query()
    query: unknown) { return this.service.outlets(req, parse(platformPageSchema, query)); }
    @Get("requests")
    requests(
    @Req()
    req: Request,
    @Query()
    query: unknown) { return this.service.requests(req, parse(platformPageSchema, query).page); }
    @Post("requests/:id/review")
    review(
    @Req()
    req: Request,
    @Param("id")
    value: string,
    @Body()
    body: unknown) { const d = parse(z.object({ approved: z.boolean(), reason: z.string().trim().min(5).max(500) }).strict(), body); return this.service.review(req, parse(id, value), d.approved, d.reason); }
    @Get("audit")
    logs(
    @Req()
    req: Request,
    @Query()
    query: unknown) { return this.service.logs(req, parse(platformPageSchema, query).page); }
}
@Controller("auth/activate")
export class AccountActivationController {
    constructor(private readonly service: PlatformService) { }
    @Post()
    activate(
    @Body()
    body: unknown) { return this.service.activate(parse(accountActivationSchema, body)); }
}
@Controller("workspaces/account-requests")
@UseGuards(StaffGuard)
@Roles("OWNER")
export class AccountRequestController {
    constructor(private readonly service: PlatformService) { }
    @Get()
    list(
    @Staff()
    user: Identity) { return this.service.ownerRequests(user); }
    @Post()
    create(
    @Staff()
    user: Identity,
    @Body()
    body: unknown) { return this.service.requestAccount(user, parse(accountRequestSchema, body)); }
}
