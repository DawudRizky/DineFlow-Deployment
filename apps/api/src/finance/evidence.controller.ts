import {
  BadRequestException,
  Controller,
  Get,
  Post,
  Param,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  StreamableFile,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type {} from "multer";
import { evidencePolicy, financeRoles, id } from "@dineflow/contracts";
import sharp from "sharp";
import { createHash } from "node:crypto";
import { Identity, Roles, Requires, Staff, StaffGuard } from "../auth/auth";
import {
  currentAccess,
  fullJournal,
  assertAccounts,
} from "../auth/access-policy";
import { Database } from "../core/database";
import { audit, ensure } from "../core/commands";
import { parse } from "../core/http";
import type { Prisma } from "../generated/prisma/client";
const metadata = {
  id: true,
  filename: true,
  bytes: true,
  createdAt: true,
} as const;
@Controller("finance")
@UseGuards(StaffGuard)
@Roles(...financeRoles)
@Requires("attachment.read")
export class EvidenceController {
  constructor(private readonly db: Database) {}
  async authorize(
    tx: Prisma.TransactionClient,
    user: Identity,
    journalId: string,
    write = false,
  ) {
    const policy = await currentAccess(
      tx,
      user,
      write ? "attachment.create" : "attachment.read",
    );
    ensure(
      policy.permissions.includes("attachment.read"),
      "Aktifkan izin baca bukti transaksi",
    );
    const journal = await tx.journal.findFirst({
      where: { id: journalId, outletId: user.outletId, ...fullJournal(policy) },
    });
    ensure(journal, "Jurnal tidak tersedia dalam cakupan akses");
    if (journal.source === "POS_REFUND" && policy.accountScope === "SELECTED") {
      const refund = await tx.paymentRefund.findUnique({
        where: { journalId },
        select: { paymentId: true },
      });
      const original = refund
        ? await tx.journal.findUnique({
            where: { sourceId: refund.paymentId },
            select: {
              entries: {
                where: { account: { type: { not: "COUNTERPART" } } },
                select: { accountId: true },
              },
            },
          })
        : null;
      ensure(original, "Hubungan pembayaran bukti tidak tersedia");
      assertAccounts(
        policy,
        original.entries.map((e) => e.accountId),
      );
    }
    return journal;
  }
  @Get("transactions/:id/attachments") list(
    @Staff() user: Identity,
    @Param("id") value: string,
  ) {
    const journalId = parse(id, value);
    return this.db.$transaction(
      async (tx) => {
        await this.authorize(tx, user, journalId);
        return tx.journalAttachment.findMany({
          where: { journalId, outletId: user.outletId },
          select: metadata,
          orderBy: { createdAt: "asc" },
        });
      },
      { isolationLevel: "RepeatableRead" },
    );
  }
  @Post("transactions/:id/attachments")
  @Requires("attachment.create")
  @UseInterceptors(
    FileInterceptor("file", {
      limits: { fileSize: evidencePolicy.maxInputBytes, files: 1, fields: 0 },
    }),
  )
  async upload(
    @Staff() user: Identity,
    @Param("id") value: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    const journalId = parse(id, value);
    // Authorize before expensive decoding, then recheck inside the atomic write.
    await this.db.$transaction((tx) =>
      this.authorize(tx, user, journalId, true),
    );
    if (!file) throw new BadRequestException("Pilih gambar bukti transaksi");
    let content: Buffer;
    try {
      const image = sharp(file.buffer, {
        limitInputPixels: evidencePolicy.maxPixels,
        animated: true,
      });
      const meta = await image.metadata();
      if (
        !evidencePolicy.formats.some((f) => f === meta.format) ||
        (meta.pages ?? 1) !== 1
      )
        throw new Error("format");
      content = await image.rotate().png({ compressionLevel: 9 }).toBuffer();
      if (content.length > evidencePolicy.maxStoredBytes)
        throw new Error("size");
    } catch {
      throw new BadRequestException(
        "Gunakan PNG, JPEG, atau WebP satu gambar, maksimal 5 MiB / 20 megapiksel; hasil PNG maksimal 8 MiB",
      );
    }
    const digest = createHash("sha256").update(content).digest("hex");
    const filename =
      Array.from(file.originalname)
        .map((c) =>
          c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127 || "/\\".includes(c)
            ? "_"
            : c,
        )
        .join("")
        .slice(0, 120) || "Bukti transaksi";
    return this.db.serial(async (tx) => {
      const journal = await this.authorize(tx, user, journalId, true);
      const existing = await tx.journalAttachment.findUnique({
        where: { journalId_digest: { journalId, digest } },
        select: metadata,
      });
      if (existing) return existing;
      ensure(
        (await tx.journalAttachment.count({ where: { journalId } })) <
          evidencePolicy.maxPerJournal,
        "Maksimal lima bukti per jurnal",
      );
      const used = await tx.journalAttachment.aggregate({
        where: { outletId: user.outletId },
        _sum: { bytes: true },
      });
      ensure(
        (used._sum.bytes ?? 0) + content.length <=
          evidencePolicy.maxOutletBytes,
        "Kuota bukti outlet 100 MiB telah penuh",
      );
      const result = await tx.journalAttachment.create({
        data: {
          journalId,
          outletId: user.outletId,
          organizationId: journal.organizationId,
          filename,
          digest,
          bytes: content.length,
          content: new Uint8Array(content),
          createdBy: user.id,
        },
        select: metadata,
      });
      await audit(
        tx,
        user.outletId,
        user.id,
        "finance.attachment.create",
        result.id,
        journalId,
      );
      return result;
    });
  }
  @Get("attachments/:id/download") async download(
    @Staff() user: Identity,
    @Param("id") value: string,
  ) {
    const attachmentId = parse(id, value);
    const result = await this.db.$transaction(
      async (tx) => {
        const row = await tx.journalAttachment.findFirst({
          where: { id: attachmentId, outletId: user.outletId },
          select: { journalId: true },
        });
        ensure(row, "Bukti tidak tersedia");
        await this.authorize(tx, user, row.journalId);
        const file = await tx.journalAttachment.findUniqueOrThrow({
          where: { id: attachmentId },
          select: { content: true, bytes: true },
        });
        await audit(
          tx,
          user.outletId,
          user.id,
          "finance.attachment.download",
          attachmentId,
        );
        return file;
      },
      { isolationLevel: "RepeatableRead" },
    );
    return new StreamableFile(Buffer.from(result.content), {
      type: "image/png",
      disposition: `attachment; filename="bukti-${attachmentId}.png"`,
      length: result.bytes,
    });
  }
}
