import { authCookies } from "./auth/identity-policy";
import { API_PREFIX, apiPath, REQUEST_ID_HEADER } from "@dineflow/contracts";
import { NestFactory } from "@nestjs/core";
import { RequestMethod } from "@nestjs/common";
import { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import cookieParser from "cookie-parser";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { randomUUID } from "node:crypto";
import "reflect-metadata";
import { runtimeConfiguration } from "./core/environment";
import { AppModule } from "./app.module";
import { Errors } from "./core/http";
import { isTrustedOrigin } from "./core/origins";
import { measureRequest } from "./core/performance";
async function main() {
  const env = runtimeConfiguration(process.env);
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: true,
  });
  app.setGlobalPrefix(API_PREFIX.slice(1), { exclude: [{ path: "uploads/:key", method: RequestMethod.ALL }] });
  app.set("trust proxy", env.trustProxy);
  app.use(API_PREFIX, measureRequest);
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
        req.path.startsWith(API_PREFIX) &&
        !req.path.startsWith(apiPath("/health"))
      )
        res.setHeader("Cache-Control", "no-store");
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
    [apiPath("/auth/login"), apiPath("/auth/register")],
    rateLimit({ windowMs: 15 * 60_000, limit: 30 }),
  );
  app.use(apiPath("/platform/login"), rateLimit({windowMs:15*60_000,limit:10}));
  app.use(apiPath("/auth/activate"), rateLimit({windowMs:15*60_000,limit:20}));
  app.use(
    apiPath("/auth/password/forgot"),
    rateLimit({ windowMs: 15 * 60000, limit: 10 }),
  );
  app.use(
    [apiPath("/auth/password/reset"), apiPath("/auth/invitations")],
    rateLimit({ windowMs: 15 * 60000, limit: 50 }),
  );
  app.use(apiPath("/public"), rateLimit({ windowMs: 60_000, limit: 120 }));
  app.use(apiPath("/public/feedback"),rateLimit({windowMs:60*60_000,limit:5,message:{error:{detail:"Batas pengiriman feedback tercapai. Coba lagi dalam satu jam."}},skip:req=>req.method!=="POST"||req.path.endsWith("/status")}));
  app.useGlobalFilters(new Errors());
  if (process.env.NODE_ENV !== "production")
    SwaggerModule.setup(
      "api/docs",
      app,
      SwaggerModule.createDocument(
        app,
        new DocumentBuilder()
          .setTitle(`${process.env.PLATFORM_NAME || "Flowbase"} API`)
          .setVersion("1.0")
          .addCookieAuth(authCookies.staff)
          .build(),
      ),
    );
  app.enableShutdownHooks();
  await app.listen(env.port, "0.0.0.0");
}
void main().catch(() => {
  console.error(
    "Application startup failed; check configuration and database availability",
  );
  process.exitCode = 1;
});
