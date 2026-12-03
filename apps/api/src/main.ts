import { authCookies } from "./auth/identity-policy";
import { API_PREFIX, apiPath, REQUEST_ID_HEADER } from "@dineflow/contracts";
import { uploadDirectory } from "./core/storage";
import { NestFactory } from "@nestjs/core";
import { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import cookieParser from "cookie-parser";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { randomUUID } from "node:crypto";
import "reflect-metadata";
import { z } from "zod";
import { AppModule } from "./app.module";
import { Errors } from "./core/http";
import { isTrustedOrigin } from "./core/origins";
async function main() {
  const env = z
    .object({
      DATABASE_URL: z.string().url(),
      APP_ORIGIN: z.string().url(),
      PORT: z.coerce.number().default(3001),
    })
    .parse(process.env);
  if (
    process.env.NODE_ENV === "production" &&
    (!env.APP_ORIGIN.startsWith("https://") ||
      /CHANGE_ME|REPLACE_WITH|local-development-only/.test(env.DATABASE_URL))
  )
    throw new Error("Insecure production environment");
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: true,
  });
  app.setGlobalPrefix(API_PREFIX.slice(1));
  app.use(helmet());
  app.use(cookieParser());
  app.use(
    (
      req: import("express").Request,
      res: import("express").Response,
      next: import("express").NextFunction,
    ) => {
      res.setHeader(REQUEST_ID_HEADER, randomUUID());
      if (
        !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
        !isTrustedOrigin(req.headers.origin)
      ) {
        res.status(403).json({ error: { detail: "Origin tidak diizinkan" } });
        return;
      }
      next();
    },
  );
  app.use(
    apiPath("/auth/login"),
    rateLimit({ windowMs: 15 * 60_000, limit: 30 }),
  );
  app.use(apiPath("/public"), rateLimit({ windowMs: 60_000, limit: 120 }));
  app.useStaticAssets(uploadDirectory(), {
    prefix: "/uploads/",
    dotfiles: "deny",
    index: false,
  });
  app.useGlobalFilters(new Errors());
  if (process.env.NODE_ENV !== "production")
    SwaggerModule.setup(
      "api/docs",
      app,
      SwaggerModule.createDocument(
        app,
        new DocumentBuilder()
          .setTitle("DineFlow API")
          .setVersion("1.0")
          .addCookieAuth(authCookies.staff)
          .build(),
      ),
    );
  app.enableShutdownHooks();
  await app.listen(env.PORT, "0.0.0.0");
}
void main();
