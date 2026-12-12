export type SupabaseAuthErrorLike = {
  code?: string;
  message?: string;
  status?: number;
  name?: string;
};

export type MappedSignInError = {
  error: string;
  needsEmailConfirmation?: boolean;
};

function isNetworkOrServerError(error: SupabaseAuthErrorLike): boolean {
  return (
    error.name === "AuthRetryableFetchError" ||
    error.status === 0 ||
    (typeof error.status === "number" && error.status >= 500)
  );
}

function isRateLimitError(error: SupabaseAuthErrorLike): boolean {
  return (
    error.status === 429 ||
    error.code === "over_request_rate_limit" ||
    error.code === "over_email_send_rate_limit"
  );
}

export function mapSignInError(error: SupabaseAuthErrorLike): MappedSignInError {
  const code = error.code?.toLowerCase() ?? "";
  const message = error.message?.toLowerCase() ?? "";

  if (code === "email_not_confirmed" || message.includes("email not confirmed")) {
    return {
      error:
        "Your email address is not confirmed yet. Check your inbox (and spam folder) for the confirmation link, or resend it below.",
      needsEmailConfirmation: true,
    };
  }

  if (code === "invalid_credentials" || message.includes("invalid login credentials")) {
    return { error: "Invalid email or password." };
  }

  if (code === "user_banned" || message.includes("user is banned")) {
    return { error: "This account is currently disabled. Contact support for help." };
  }

  if (code === "email_provider_disabled") {
    return {
      error: "Email sign-in is disabled in your Supabase project authentication settings.",
    };
  }

  if (isRateLimitError(error)) {
    return { error: "Too many sign-in attempts. Please wait a moment and try again." };
  }

  if (
    error.status === 401 ||
    error.status === 403 ||
    message.includes("invalid api key")
  ) {
    return {
      error:
        "Supabase rejected the project API key. Check NEXT_PUBLIC_SUPABASE_ANON_KEY in your environment file.",
    };
  }

  if (isNetworkOrServerError(error)) {
    return {
      error:
        "Unable to reach Supabase authentication. Check your internet connection and NEXT_PUBLIC_SUPABASE_URL.",
    };
  }

  return {
    error: error.message?.trim() || "Unable to sign in right now. Please try again.",
  };
}

export function mapSignUpError(error: SupabaseAuthErrorLike): string {
  const code = error.code?.toLowerCase() ?? "";
  const message = error.message?.toLowerCase() ?? "";

  if (code === "user_already_exists" || message.includes("already registered")) {
    return "An account with this email already exists. Try signing in instead.";
  }

  if (code === "weak_password") {
    return error.message?.trim() || "Choose a stronger password.";
  }

  if (code === "signup_disabled" || code === "email_provider_disabled") {
    return "New sign-ups are currently disabled in Supabase authentication settings.";
  }

  if (isRateLimitError(error)) {
    return "Too many confirmation emails sent. Please wait a bit before trying again.";
  }

  if (
    error.status === 401 ||
    error.status === 403 ||
    message.includes("invalid api key")
  ) {
    return "Supabase rejected the project API key. Check NEXT_PUBLIC_SUPABASE_ANON_KEY in your environment file.";
  }

  if (isNetworkOrServerError(error)) {
    return "Unable to reach Supabase authentication. Check your connection and NEXT_PUBLIC_SUPABASE_URL.";
  }

  return "Unable to create account right now. Please try again.";
}

export function mapResendConfirmationError(error: SupabaseAuthErrorLike): string {
  if (isRateLimitError(error)) {
    return "Please wait a minute before requesting another confirmation email.";
  }

  if (isNetworkOrServerError(error)) {
    return "Unable to reach Supabase right now. Please try again shortly.";
  }

  return error.message?.trim() || "Unable to resend confirmation email right now.";
}
