import assert from "node:assert/strict";
import { test } from "node:test";
import { safeAdminPath } from "./paths";

test("admin login only returns to admin pages", () => {
  assert.equal(safeAdminPath("/admin"), "/admin");
  assert.equal(safeAdminPath("/admin/workspaces?q=an"), "/admin/workspaces?q=an");
  assert.equal(safeAdminPath("/admin/login"), "/admin");
  for (const bad of ["/app", "/administrator", "//evil.com", "/admin//evil.com", "/admin/\\evil.com", "https://evil.com/admin", undefined, 42]) {
    assert.equal(safeAdminPath(bad), "/admin", String(bad));
  }
});
