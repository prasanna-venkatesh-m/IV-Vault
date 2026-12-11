import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { emailPasswordSchema, signUpSchema } from "./auth";

describe("emailPasswordSchema", () => {
  it("accepts a normal email and password", () => {
    const parsed = emailPasswordSchema.safeParse({
      email: "person@example.com",
      password: "correct-horse",
    });
    assert.equal(parsed.success, true);
  });

  it("rejects short passwords and invalid emails", () => {
    const parsed = emailPasswordSchema.safeParse({
      email: "not-an-email",
      password: "short",
    });
    assert.equal(parsed.success, false);
    if (!parsed.success) {
      const fields = parsed.error.issues.map((issue) => issue.path[0]);
      assert.ok(fields.includes("email"));
      assert.ok(fields.includes("password"));
    }
  });
});

describe("signUpSchema", () => {
  it("accepts matching passwords", () => {
    const parsed = signUpSchema.safeParse({
      email: "person@example.com",
      password: "correct-horse",
      confirmPassword: "correct-horse",
    });
    assert.equal(parsed.success, true);
  });

  it("rejects mismatched passwords", () => {
    const parsed = signUpSchema.safeParse({
      email: "person@example.com",
      password: "correct-horse",
      confirmPassword: "different-password",
    });
    assert.equal(parsed.success, false);
    if (!parsed.success) {
      const fields = parsed.error.issues.map((issue) => issue.path[0]);
      assert.ok(fields.includes("confirmPassword"));
    }
  });
});
