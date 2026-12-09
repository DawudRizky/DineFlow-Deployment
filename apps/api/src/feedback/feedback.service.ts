import { Injectable, NotFoundException } from "@nestjs/common";
import { createHmac, randomUUID } from "node:crypto";
import { z, feedbackSchema, type FeedbackStatus } from "@dineflow/contracts";
import { Database } from "../core/database";
import { Commands, hash } from "../core/commands";
import { mailConfiguration } from "../auth/mail-configuration";
import { linkKey } from "../auth/link-tokens";
import type { Identity } from "../auth/auth";
import { CaptchaService } from "./captcha.service";
@Injectable()
export class FeedbackService {
    constructor(private readonly db: Database, private readonly commands: Commands, private readonly captcha:CaptchaService) { }
    private state(record: {
        deliveredAt: Date | null;
        failedAt: Date | null;
        lastErrorCode: string | null;
    }): FeedbackStatus {
        if (record.deliveredAt)
            return "SMTP_ACCEPTED";
        if (record.failedAt)
            return "FAILED";
        if (!mailConfiguration())
            return "WAITING_SMTP";
        return record.lastErrorCode ? "RETRYING" : "QUEUED";
    }
    async submit(input: z.infer<typeof feedbackSchema>, key: string, identity: Identity | null, captchaToken:string) {
        const proof=await this.captcha.verify(captchaToken,key);
        const recipient = z.string().email().parse(process.env.FEEDBACK_TO_EMAIL || "jovanku1@gmail.com");
        const receiptFor = (id: string) => createHmac("sha256", linkKey()).update(`feedback-receipt:${key}:${id}`).digest("base64url");
        const generatedId = randomUUID();
        const result = await this.commands.run("public-feedback", key, { ...input, userId: identity?.id ?? null }, async (tx) => {
            const feedback = await tx.feedback.create({ data: { id: generatedId, receiptHash: hash(receiptFor(generatedId)), senderName: input.name, senderEmail: input.email.toLowerCase(), recipient, category: input.category, subject: input.subject, message: input.message, userId: identity?.id, outletId: identity?.outletId, businessName: identity?.organization?.name ?? "Pengunjung", outletName: identity?.outletName ?? "Publik" } });
            return { id: feedback.id };
        },tx=>this.captcha.claim(tx,proof,key));
        const receipt = receiptFor(result.id);
        const delivery = await this.status(result.id, receipt);
        return { id: result.id, receipt, status: delivery.status };
    }
    async status(id: string, receipt: string) {
        const record = await this.db.feedback.findFirst({ where: { id, receiptHash: hash(receipt) }, select: { id: true, deliveredAt: true, failedAt: true, attempts: true, lastErrorCode: true } });
        if (!record)
            throw new NotFoundException("Feedback tidak ditemukan atau tanda terima tidak valid");
        return { id: record.id, status: this.state(record), attempts: record.attempts, deliveredAt: record.deliveredAt };
    }
}
