import { Controller, Get, Param, StreamableFile, Res } from "@nestjs/common";
import type { Response } from "express";
import { PublicAssetStorage } from "../core/asset-storage";
@Controller("uploads")
export class PublicAssetsController {
  constructor(private readonly storage: PublicAssetStorage) {}
  @Get(":key")
  async read(
    @Param("key") key: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    response.setHeader("Cache-Control", "no-store");
    const result = await this.storage.read(key);
    response.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    return new StreamableFile(result.stream, {
      type: result.type,
      length: result.bytes,
    });
  }
}
