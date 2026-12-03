import { sessionLifetimes, joinCodePolicy } from "@dineflow/contracts";
import { randomInt } from "node:crypto";
import { hash } from "./commands";

export const expiresAfter = (duration: number, now = Date.now()) =>
  new Date(now + duration);
export function createJoinCredentials() {
  const code = String(
    randomInt(10 ** (joinCodePolicy.digits - 1), 10 ** joinCodePolicy.digits),
  );
  return {
    code,
    joinCodeHash: hash(code),
    joinExpiresAt: expiresAfter(sessionLifetimes.joinCode),
  };
}
