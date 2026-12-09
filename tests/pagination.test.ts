import test from "node:test";
import assert from "node:assert/strict";
import { pageInfo } from "../packages/contracts/src/pagination";

test("pagination handles empty, exact, partial and out-of-range pages", () => {
  assert.deepEqual(pageInfo(0, 3), { total: 0, page: 1, pageSize: 25, totalPages: 0, hasMore: false });
  assert.equal(pageInfo(25, 1).hasMore, false);
  assert.equal(pageInfo(26, 1).totalPages, 2);
  assert.equal(pageInfo(26, 1).hasMore, true);
  assert.equal(pageInfo(26, 999).page, 2);
  assert.equal(pageInfo(26, 2).hasMore, false);
});
