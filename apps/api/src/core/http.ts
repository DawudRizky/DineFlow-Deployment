import { REQUEST_ID_HEADER } from "@dineflow/contracts";
import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ExceptionFilter,
  HttpException,
} from "@nestjs/common";
import { Prisma } from "../generated/prisma/client";
import type { Request, Response } from "express";
import { randomUUID } from "node:crypto";
import { z } from "zod";
export function parse<S extends z.ZodTypeAny>(
  schema: S,
  body: unknown,
): z.output<S> {
  const result = schema.safeParse(body);
  if (!result.success)
    throw new BadRequestException({
      message: "Data tidak valid",
      issues: result.error.flatten(),
    });
  return result.data;
}
@Catch()
export class Errors implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();
    const requestId = String(res.getHeader(REQUEST_ID_HEADER) ?? randomUUID());
    let status = 500;
    let detail: unknown = "Terjadi kesalahan server";
    if (error instanceof HttpException) {
      status = error.getStatus();
      detail = error.getResponse();
    } else if (error instanceof Prisma.PrismaClientKnownRequestError) {
      status = ["P2002", "P2003", "P2034"].includes(error.code)
        ? 409
        : error.code === "P2025"
          ? 404
          : 500;
      detail =
        status === 409
          ? "Data sedang berubah atau masih digunakan. Muat ulang dan coba lagi."
          : status === 404
            ? "Data tidak ditemukan"
            : "Database tidak tersedia";
    }
    if (status === 500)
      console.error(
        JSON.stringify({
          requestId,
          route: req.route?.path ?? "unmatched",
          error: error instanceof Error ? error.name : "UnknownError",
          ...(error instanceof Prisma.PrismaClientKnownRequestError ? { code: error.code } : {}),
        }),
      );
    res.status(status).json({ error: { status, detail, requestId } });
  }
}
