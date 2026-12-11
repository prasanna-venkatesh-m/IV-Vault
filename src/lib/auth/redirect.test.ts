import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { safeNextPath } from "./redirect";

describe("safeNextPath", () => {
  it("keeps same-origin relative paths", () => {
    assert.equal(safeNextPath("/settings"), "/settings");
    assert.equal(safeNextPath("/dashboard?tab=library"), "/dashboard?tab=library");
  });

  it("rejects external and protocol-relative redirects", () => {
    assert.equal(safeNextPath("https://evil.example"), "/dashboard");
    assert.equal(safeNextPath("//evil.example"), "/dashboard");
    assert.equal(safeNextPath("/\\evil.example"), "/dashboard");
    assert.equal(safeNextPath("javascript:alert(1)"), "/dashboard");
  });

  it("uses the fallback when the value is empty", () => {
    assert.equal(safeNextPath(null), "/dashboard");
    assert.equal(safeNextPath("   "), "/dashboard");
    assert.equal(safeNextPath("", "/login"), "/login");
  });
});
