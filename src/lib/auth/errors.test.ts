import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  mapResendConfirmationError,
  mapSignInError,
  mapSignUpError,
} from "./errors";

describe("mapSignInError", () => {
  it("flags unconfirmed email separately from invalid credentials", () => {
    const result = mapSignInError({
      code: "email_not_confirmed",
      message: "Email not confirmed",
      status: 400,
    });
    assert.equal(result.needsEmailConfirmation, true);
    assert.match(result.error, /not confirmed/i);
  });

  it("maps invalid_credentials to Invalid email or password", () => {
    const result = mapSignInError({
      code: "invalid_credentials",
      message: "Invalid login credentials",
      status: 400,
    });
    assert.equal(result.needsEmailConfirmation, undefined);
    assert.equal(result.error, "Invalid email or password.");
  });

  it("maps rate limit and network errors accurately", () => {
    const rateLimited = mapSignInError({
      code: "over_request_rate_limit",
      status: 429,
    });
    assert.match(rateLimited.error, /too many/i);

    const network = mapSignInError({
      name: "AuthRetryableFetchError",
      status: 0,
      message: "fetch failed",
    });
    assert.match(network.error, /unable to reach/i);
  });
});

describe("mapSignUpError", () => {
  it("maps duplicate account and rate limit errors", () => {
    assert.match(
      mapSignUpError({ message: "User already registered", status: 422 }),
      /already exists/i,
    );
    assert.match(
      mapSignUpError({ code: "over_email_send_rate_limit", status: 429 }),
      /too many/i,
    );
  });
});

describe("mapResendConfirmationError", () => {
  it("maps rate limit errors", () => {
    assert.match(
      mapResendConfirmationError({ status: 429, code: "over_email_send_rate_limit" }),
      /wait/i,
    );
  });
});
