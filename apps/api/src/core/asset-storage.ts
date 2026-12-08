import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
} from "@aws-sdk/client-s3";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, writeFile, readFile, lstat, access } from "node:fs/promises";
import { createReadStream, constants } from "node:fs";
import { resolve } from "node:path";
import { Readable } from "node:stream";
import { NotFoundException, ServiceUnavailableException } from "@nestjs/common";
import { storageConfiguration } from "./environment";

export const publicAssetLimit = 10 * 1024 * 1024;
export function validPublicAssetKey(key: string) {
  return (
    /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,199}\.(?:webp|png|jpe?g)$/.test(key) &&
    !key.includes("..")
  );
}
export const scopedPublicAssetKey = (
  organizationId: string,
  outletId: string,
) => `${organizationId}_${outletId}_${randomUUID()}.webp`;
export function publicObjectKey(key: string) {
  if (!validPublicAssetKey(key))
    throw new NotFoundException("Aset tidak ditemukan");
  const scoped = /^([a-f0-9-]{36})_([a-f0-9-]{36})_([a-f0-9-]{36}\.webp)$/.exec(
    key,
  );
  return scoped
    ? `organizations/${scoped[1]}/outlets/${scoped[2]}/${scoped[3]}`
    : `legacy/${key}`;
}
const digest = (content: Buffer) =>
  createHash("sha256").update(content).digest("hex");
const mime = (key: string) =>
  key.endsWith(".webp")
    ? "image/webp"
    : key.endsWith(".png")
      ? "image/png"
      : "image/jpeg";
const status = (error: unknown) =>
  (error as { $metadata?: { httpStatusCode?: number } })?.$metadata
    ?.httpStatusCode;

/** Public images only. Private journal evidence never enters this store. */
export class PublicAssetStorage {
  private readonly s3?: S3Client;
  constructor(readonly config = storageConfiguration(process.env)) {
    if (config.provider === "s3")
      this.s3 = new S3Client({
        endpoint: config.endpoint,
        region: config.region,
        forcePathStyle: true,
        credentials: {
          accessKeyId: config.accessKeyId,
          secretAccessKey: config.secretAccessKey,
        },
        maxAttempts: 2,
        requestChecksumCalculation: "WHEN_REQUIRED",
        responseChecksumValidation: "WHEN_REQUIRED",
      });
  }
  close() {
    this.s3?.destroy();
  }
  onModuleDestroy() {
    this.close();
  }
  async ready() {
    try {
      if (this.config.provider === "s3")
        await this.s3!.send(
          new HeadBucketCommand({ Bucket: this.config.bucket }),
          { abortSignal: AbortSignal.timeout(15000) },
        );
      else {
        await mkdir(resolve(this.config.directory), { recursive: true });
        await access(
          resolve(this.config.directory),
          constants.R_OK | constants.W_OK,
        );
      }
    } catch {
      throw new ServiceUnavailableException("Penyimpanan aset belum tersedia");
    }
  }
  async put(key: string, content: Buffer) {
    const objectKey = publicObjectKey(key);
    if (!content.length || content.length > publicAssetLimit)
      throw new Error("Invalid public asset size");
    if (this.config.provider === "local") {
      await mkdir(resolve(this.config.directory), { recursive: true });
      try {
        await writeFile(resolve(this.config.directory, key), content, {
          flag: "wx",
        });
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
        const existing = await lstat(resolve(this.config.directory, key));
        if (!existing.isFile() || existing.size > publicAssetLimit)
          throw new Error("Invalid existing public asset");
        if (
          digest(await readFile(resolve(this.config.directory, key))) !==
          digest(content)
        )
          throw new Error("Existing asset differs; no overwrite performed");
      }
      return;
    }
    try {
      await this.s3!.send(
        new PutObjectCommand({
          Bucket: this.config.bucket,
          Key: objectKey,
          Body: content,
          IfNoneMatch: "*",
          ContentLength: content.length,
          ContentType: mime(key),
          CacheControl: "public, max-age=31536000, immutable",
          ContentMD5: createHash("md5").update(content).digest("base64"),
          Metadata: { sha256: digest(content) },
        }),
        { abortSignal: AbortSignal.timeout(15000) },
      );
    } catch (error) {
      if (status(error) === 412) {
        const existing = await this.read(key, false);
        const parts: Buffer[] = [];
        for await (const part of existing.stream) parts.push(Buffer.from(part));
        if (digest(Buffer.concat(parts)) !== digest(content))
          throw new Error("Existing asset differs; no overwrite performed");
        return;
      }
      throw new ServiceUnavailableException("Penyimpanan aset belum tersedia");
    }
  }
  private async local(key: string) {
    const file = resolve(this.config.directory, key);
    try {
      const stat = await lstat(file);
      if (!stat.isFile() || stat.size > publicAssetLimit)
        throw new NotFoundException("Aset tidak ditemukan");
      return {
        stream: createReadStream(file),
        bytes: stat.size,
        type: mime(key),
      };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT")
        throw new NotFoundException("Aset tidak ditemukan");
      throw error;
    }
  }
  async read(
    key: string,
    fallback = true,
  ): Promise<{ stream: Readable; bytes: number; type: string }> {
    const objectKey = publicObjectKey(key);
    if (this.config.provider === "local") return this.local(key);
    try {
      const result = await this.s3!.send(
        new GetObjectCommand({ Bucket: this.config.bucket, Key: objectKey }),
        { abortSignal: AbortSignal.timeout(15000) },
      );
      if (!(result.Body instanceof Readable))
        throw new Error("Invalid asset response");
      if (!result.ContentLength || result.ContentLength > publicAssetLimit) {
        result.Body.destroy();
        throw new Error("Invalid asset length");
      }
      return {
        stream: result.Body,
        bytes: result.ContentLength,
        type: mime(key),
      };
    } catch (error) {
      if (status(error) === 404) {
        if (fallback && this.config.localFallback) return this.local(key);
        throw new NotFoundException("Aset tidak ditemukan");
      }
      throw new ServiceUnavailableException("Penyimpanan aset belum tersedia");
    }
  }
}
