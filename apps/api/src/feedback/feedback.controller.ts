import { Body, Controller, Get, Headers, Post, Req } from "@nestjs/common";
import type { Request } from "express";
import { z, feedbackSubmissionSchema, feedbackStatusSchema } from "@dineflow/contracts";
import { FeedbackService } from "./feedback.service";
import { AuthService } from "../auth/auth";
import { authCookies } from "../auth/identity-policy";
import { parse } from "../core/http";
import { CaptchaService } from "./captcha.service";
@Controller("public/feedback")
export class FeedbackController {
    constructor(private readonly feedback: FeedbackService, private readonly auth: AuthService, private readonly captcha:CaptchaService) { }
    @Get("captcha") configuration(){return this.captcha.configuration();}
    @Post()
    async submit(
    @Req()
    req: Request,
    @Body()
    body: unknown,
    @Headers("idempotency-key")
    rawKey: unknown) {
        const {captchaToken,...input} = parse(feedbackSubmissionSchema, body), key = parse(z.string().uuid(), rawKey);
        return this.feedback.submit(input, key, await this.auth.identity(req.cookies?.[authCookies.staff]),captchaToken);
    }
    @Post("status")
    status(
    @Body()
    body: unknown) { const d = parse(feedbackStatusSchema, body); return this.feedback.status(d.id, d.receipt); }
}
