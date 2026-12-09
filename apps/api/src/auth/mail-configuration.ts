import { z } from "@dineflow/contracts";
import { appLink, linkKey } from "./link-tokens";
export function mailConfiguration() {
    try {
        linkKey();
        appLink("/staff/reset-password", "check");
    }
    catch {
        return null;
    }
    const from = z.string().email().safeParse(process.env.SMTP_FROM);
    const port = Number(process.env.SMTP_PORT ?? 587);
    if (!process.env.SMTP_HOST ||
        !from.success ||
        !Number.isInteger(port) ||
        port < 1 ||
        port > 65535)
        return null;
    const secure = process.env.SMTP_SECURE === "true" || port === 465;
    if (Boolean(process.env.SMTP_USER) !== Boolean(process.env.SMTP_PASSWORD))
        return null;
    return {
        from: from.data,
        host: process.env.SMTP_HOST,
        port,
        secure,
        requireTLS: process.env.NODE_ENV === "production" ||
            process.env.SMTP_REQUIRE_TLS !== "false",
        auth: process.env.SMTP_USER
            ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
            : undefined,
    };
}
