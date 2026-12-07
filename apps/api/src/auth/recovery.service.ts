import {
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
  ServiceUnavailableException,
} from "@nestjs/common";
import nodemailer from "nodemailer";
import { z } from "@dineflow/contracts";
import { Database } from "../core/database";
import { audit, ensure, hash, token } from "../core/commands";
import { normalizeEmail } from "./identity-policy";
import { hashPassword } from "./passwords";
import { appLink, linkKey, sealToken, openToken } from "./link-tokens";
@Injectable()
export class RecoveryService implements OnModuleInit, OnModuleDestroy {
  private timer?: ReturnType<typeof setInterval>;
  private busy = false;
  private lastCleanup = 0;
  constructor(private readonly db: Database) {}
  configuration() {
    try {
      linkKey();
      appLink("/staff/reset-password", "check");
    } catch {
      return null;
    }
    const from = z.string().email().safeParse(process.env.SMTP_FROM);
    const port = Number(process.env.SMTP_PORT ?? 587);
    if (
      !process.env.SMTP_HOST ||
      !from.success ||
      !Number.isInteger(port) ||
      port < 1 ||
      port > 65535
    )
      return null;
    const secure = process.env.SMTP_SECURE === "true" || port === 465;
    if (Boolean(process.env.SMTP_USER) !== Boolean(process.env.SMTP_PASSWORD))
      return null;
    return {
      from: from.data,
      host: process.env.SMTP_HOST,
      port,
      secure,
      requireTLS:
        process.env.NODE_ENV === "production" ||
        process.env.SMTP_REQUIRE_TLS !== "false",
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
        : undefined,
    };
  }
  status() {
    return { available: !!this.configuration() };
  }
  async request(email: string) {
    if (!this.configuration())
      throw new ServiceUnavailableException(
        "Email pemulihan belum diaktifkan. Hubungi owner atau administrator aplikasi",
      );
    const started = Date.now();
    await this.db.serial(async (tx) => {
      const user = await tx.user.findUnique({
        where: { email: normalizeEmail(email) },
      });
      if (!user?.active) return;
      const recent = await tx.passwordReset.findFirst({
        where: {
          userId: user.id,
          createdAt: { gt: new Date(Date.now() - 60000) },
        },
      });
      if (recent) return;
      await tx.passwordReset.updateMany({
        where: { userId: user.id, consumedAt: null, revokedAt: null },
        data: { revokedAt: new Date(), encryptedToken: null },
      });
      const raw = token();
      await tx.passwordReset.create({
        data: {
          userId: user.id,
          tokenHash: hash(raw),
          encryptedToken: sealToken(raw),
          credentialVersion: user.credentialVersion,
          expiresAt: new Date(Date.now() + 30 * 60000),
        },
      });
    });
    await new Promise((resolve) =>
      setTimeout(resolve, Math.max(0, 250 - (Date.now() - started))),
    );
    return {
      message:
        "Jika alamat terdaftar, instruksi pemulihan akan dikirim. Periksa inbox dan folder spam.",
    };
  }
  async reset(raw: string, password: string) {
    const passwordHash = await hashPassword(password);
    return this.db.serial(async (tx) => {
      const reset = await tx.passwordReset.findUnique({
        where: { tokenHash: hash(raw) },
        include: { user: true },
      });
      ensure(
        reset &&
          !reset.consumedAt &&
          !reset.revokedAt &&
          reset.expiresAt > new Date() &&
          reset.user.active &&
          reset.credentialVersion === reset.user.credentialVersion,
        "Tautan pemulihan tidak valid, sudah dipakai, atau kedaluwarsa",
      );
      await tx.user.update({
        where: { id: reset.userId },
        data: { passwordHash, credentialVersion: { increment: 1 } },
      });
      await tx.staffSession.deleteMany({ where: { userId: reset.userId } });
      await tx.passwordReset.update({
        where: { id: reset.id },
        data: { consumedAt: new Date(), encryptedToken: null },
      });
      await tx.passwordReset.updateMany({
        where: {
          userId: reset.userId,
          id: { not: reset.id },
          consumedAt: null,
          revokedAt: null,
        },
        data: { revokedAt: new Date(), encryptedToken: null },
      });
      await audit(
        tx,
        reset.user.outletId,
        reset.userId,
        "auth.password.reset",
        reset.userId,
      );
      return { ok: true };
    });
  }
  onModuleInit() {
    this.timer = setInterval(() => void this.deliver(), 1000);
  }
  onModuleDestroy() {
    clearInterval(this.timer);
  }
  async deliver() {
    if (this.busy) return;
    this.busy = true;
    try {
      if (Date.now() - this.lastCleanup > 60000) {
        await this.db.passwordReset.updateMany({
          where: {
            expiresAt: { lte: new Date() },
            encryptedToken: { not: null },
          },
          data: { encryptedToken: null },
        });
        await this.db.invitation.updateMany({
          where: {
            expiresAt: { lte: new Date() },
            encryptedToken: { not: null },
          },
          data: { encryptedToken: null },
        });
        this.lastCleanup = Date.now();
      }
      const config = this.configuration();
      if (!config) return;
      const pending = await this.db.passwordReset.findMany({
        where: {
          deliveredAt: null,
          revokedAt: null,
          consumedAt: null,
          encryptedToken: { not: null },
          expiresAt: { gt: new Date() },
          nextAttemptAt: { lte: new Date() },
          attempts: { lt: 3 },
        },
        include: { user: true },
        orderBy: { createdAt: "asc" },
        take: 3,
      });
      const { from, ...smtp } = config;
      const transport = nodemailer.createTransport({
        ...smtp,
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000,
        disableFileAccess: true,
        disableUrlAccess: true,
        logger: false,
        debug: false,
      });
      for (const reset of pending) {
        if (
          !reset.user.active ||
          reset.credentialVersion !== reset.user.credentialVersion
        ) {
          await this.db.passwordReset.updateMany({
            where: { id: reset.id },
            data: { revokedAt: new Date(), encryptedToken: null },
          });
          continue;
        }
        try {
          const link = appLink(
            "/staff/reset-password",
            openToken(reset.encryptedToken!),
          );
          const sent = await transport.sendMail({
            from,
            to: reset.user.email,
            subject: `${process.env.PLATFORM_NAME || "Flowbase"}: pemulihan kata sandi`,
            text: `Gunakan tautan berikut dalam 30 menit untuk mengganti kata sandi:\n${link}\n\nJika Anda tidak meminta pemulihan, abaikan pesan ini. Tautan hanya dapat dipakai sekali.`,
          });
          if (!sent.accepted?.length) throw new Error("SMTP rejected");
          await this.db.passwordReset.updateMany({
            where: { id: reset.id },
            data: {
              deliveredAt: new Date(),
              encryptedToken: null,
              lastErrorCode: null,
              attempts: { increment: 1 },
            },
          });
        } catch {
          await this.db.passwordReset.updateMany({
            where: { id: reset.id, revokedAt: null, consumedAt: null },
            data: {
              attempts: { increment: 1 },
              nextAttemptAt: new Date(Date.now() + 60000),
              lastErrorCode: "DELIVERY_FAILED",
              ...(reset.attempts >= 2
                ? { encryptedToken: null, revokedAt: new Date() }
                : {}),
            },
          });
        }
      }
      transport.close();
    } catch {
      /* The queue remains retryable; never log message bodies or credentials. */
    } finally {
      this.busy = false;
    }
  }
}
