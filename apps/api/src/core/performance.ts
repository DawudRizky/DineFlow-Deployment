import { REQUEST_ID_HEADER } from "@dineflow/contracts";
import { AsyncLocalStorage } from "node:async_hooks";
import { performance } from "node:perf_hooks";
import type { RequestHandler } from "express";

const sampleRate = Number(process.env.API_PERFORMANCE_SAMPLE_RATE ?? 0);
const context = new AsyncLocalStorage<{
  serialAttempts: number;
  serialMs: number;
}>();

export function samplePerformance() {
  return sampleRate > 0 && sampleRate <= 1 && Math.random() < sampleRate;
}

export function recordSerialAttempt(duration: number) {
  const sample = context.getStore();
  if (!sample) return;
  sample.serialAttempts++;
  sample.serialMs += duration;
}

export const measureRequest: RequestHandler = (req, res, next) => {
  if (!samplePerformance()) return next();
  const start = performance.now();
  const sample = { serialAttempts: 0, serialMs: 0 };
  res.once("finish", () => {
    const route = req.route?.path;
    if (typeof route !== "string") return;
    console.info(JSON.stringify({
      event: "api.performance",
      requestId: res.getHeader(REQUEST_ID_HEADER),
      method: req.method,
      route,
      status: res.statusCode,
      durationMs: Math.round(performance.now() - start),
      serialAttempts: sample.serialAttempts,
      serialMs: Math.round(sample.serialMs),
      rssMiB: Math.round(process.memoryUsage.rss() / 1048576),
    }));
  });
  context.run(sample, next);
};
