import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  emailPasswordSchema,
  resendConfirmationSchema,
  signInSchema,
  signUpSchema,
} from "./auth";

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

describe("signInSchema", () => {
  it("trims email and allows legacy 6-character passwords", () => {
    const parsed = signInSchema.safeParse({
      email: "  person@example.com  ",
      password: "secret",
    });
    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.equal(parsed.data.email, "person@example.com");
    }
  });

  it("rejects empty passwords", () => {
    const parsed = signInSchema.safeParse({
      email: "person@example.com",
      password: "",
    });
    assert.equal(parsed.success, false);
  });
});

describe("resendConfirmationSchema", () => {
  it("trims valid emails", () => {
    const parsed = resendConfirmationSchema.safeParse({
      email: " person@example.com ",
    });
    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.equal(parsed.data.email, "person@example.com");
    }
  });
});
