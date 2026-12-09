import { z } from "zod";
export const feedbackSchema = z.object({
    name: z.string().trim().min(1).max(80).refine(v => !/[\r\n]/.test(v) && !v.includes("\0"), "Nama tidak valid"),
    email: z.string().trim().email().max(200),
    category: z.enum(["BUG", "FEATURE", "OTHER"]),
    subject: z.string().trim().min(3).max(120).refine(v => !/[\r\n]/.test(v) && !v.includes("\0"), "Judul tidak valid"),
    message: z.string().trim().min(10).max(3000).refine(v => !v.includes("\0"), "Pesan tidak valid"),
    website: z.string().max(0).optional(),
}).strict();
export const feedbackSubmissionSchema=feedbackSchema.extend({captchaToken:z.string().min(1).max(2048)}).strict();
export const feedbackStatusSchema = z.object({ id: z.string().uuid(), receipt: z.string().regex(/^[A-Za-z0-9_-]{43}$/) }).strict();
export type FeedbackStatus = "WAITING_SMTP" | "QUEUED" | "RETRYING" | "SMTP_ACCEPTED" | "FAILED";
export interface FeedbackReceipt {
    id: string;
    receipt: string;
    status: FeedbackStatus;
}
export interface FeedbackDelivery {
    id: string;
    status: FeedbackStatus;
    attempts: number;
    deliveredAt: string | null;
}
