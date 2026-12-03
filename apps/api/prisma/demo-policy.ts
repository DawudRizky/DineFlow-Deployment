import { staffPasswordLimits } from "@dineflow/contracts";

export function requireDemoPassword(password = process.env.DEMO_PASSWORD) {
  if (process.env.NODE_ENV === "production") throw new Error("Dummy data is disabled in production; use a separate development/staging database.");
  if (!password || password.length < staffPasswordLimits.min || password.length > staffPasswordLimits.max)
    throw new Error(`Set DEMO_PASSWORD (${staffPasswordLimits.min}–${staffPasswordLimits.max} characters) explicitly`);
  return password;
}
