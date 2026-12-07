import { audit } from "../core/commands";
import { uploadDirectory } from "../core/storage";
import {
  imageUploadPolicy,
  staffPermissions,
  imageFormatLabels,
  imagePixelLabel,
} from "@dineflow/contracts";
import {
  BadRequestException,
  Controller,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type {} from "multer";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import sharp from "sharp";
import { Identity, Roles, Staff, StaffGuard } from "../auth/auth";
import { Database } from "../core/database";
@Controller("admin/uploads")
@UseGuards(StaffGuard)
@Roles(...staffPermissions.admin)
export class UploadsController {
  constructor(private readonly db: Database) {}
  @Post()
  @UseInterceptors(
    FileInterceptor(imageUploadPolicy.field, {
      limits: { fileSize: imageUploadPolicy.maxBytes, files: 1 },
    }),
  )
  async upload(
    @UploadedFile() file: Express.Multer.File,
    @Staff() user: Identity,
  ) {
    if (!file) throw new BadRequestException("Pilih gambar");
    const key = `${randomUUID()}.webp`;
    let output: Buffer;
    try {
      const image = sharp(file.buffer, {
        limitInputPixels: imageUploadPolicy.maxPixels,
      });
      const meta = await image.metadata();
      if (!imageUploadPolicy.formats.some((format) => format === meta.format))
        throw new Error("format");
      output = await image
        .rotate()
        .resize(
          imageUploadPolicy.maxDimension,
          imageUploadPolicy.maxDimension,
          { fit: "inside", withoutEnlargement: true },
        )
        .webp({ quality: imageUploadPolicy.quality })
        .toBuffer();
    } catch {
      throw new BadRequestException(
        `Gambar harus ${imageFormatLabels.join(", ")} valid (maks ${imagePixelLabel})`,
      );
    }
    const dir = uploadDirectory();
    await mkdir(dir, { recursive: true });
    await writeFile(resolve(dir, key), output);
    await audit(this.db, user.outletId, user.id, "image.upload", key);
    return { key };
  }
}
