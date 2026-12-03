import { mutate } from "../../lib/api";

export type CustomerTarget = { slug: string; tableLabel?: string } & (
  | { tableToken: string; tableId?: never }
  | { tableToken?: never; tableId?: string }
);

const outletPath = (target: CustomerTarget) =>
  `/public/outlets/${encodeURIComponent(target.slug)}`;
export function customerMenuPath(target: CustomerTarget) {
  if (target.tableToken)
    return `${outletPath(target)}/tables/${encodeURIComponent(target.tableToken)}/menu`;
  return `${outletPath(target)}/menu${target.tableLabel ? `?table=${encodeURIComponent(target.tableLabel)}` : ""}`;
}
export async function joinCustomerTarget(
  target: CustomerTarget,
  code?: string,
) {
  const result = target.tableToken
    ? await mutate<{ sessionId: string }>("/public/sessions/join", {
        tableToken: target.tableToken,
        code,
      })
    : target.tableId
      ? await mutate<{ sessionId: string }>(
          `${outletPath(target)}/tables/${target.tableId}/join`,
          { code },
        )
      : await mutate<{ sessionId: string }>(`${outletPath(target)}/visit`);
  return result.sessionId;
}
