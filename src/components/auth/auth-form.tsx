"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircleIcon, CheckCircle2Icon, Loader2Icon } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import {
  resendConfirmationAction,
  signInAction,
  signUpAction,
} from "@/lib/actions/auth";
import {
  signInSchema,
  signUpSchema,
  type SignInInput,
  type SignUpInput,
} from "@/lib/validation/auth";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type AuthFormProps = {
  mode: "login" | "signup";
  nextPath?: string;
  initialError?: string;
  supabaseConfigured: boolean;
};

export function AuthForm({
  mode,
  nextPath,
  initialError,
  supabaseConfigured,
}: AuthFormProps) {
  const [serverError, setServerError] = useState<string | null>(
    initialError ?? null,
  );
  const [confirmationMessage, setConfirmationMessage] = useState<string | null>(
    null,
  );
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const isSignUp = mode === "signup";

  const loginForm = useForm<SignInInput>({
    resolver: zodResolver(signInSchema),
    defaultValues: {
      email: "",
      password: "",
      nextPath,
    },
  });

  const signUpForm = useForm<SignUpInput>({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  function onLoginSubmit(values: SignInInput) {
    setServerError(null);
    setConfirmationMessage(null);
    setUnconfirmedEmail(null);
    startTransition(async () => {
      const result = await signInAction({ ...values, nextPath });
      if (result && !result.ok) {
        setServerError(result.error);
        if (result.needsEmailConfirmation) {
          setUnconfirmedEmail(values.email);
        }
        toast.error(result.error);
      }
    });
  }

  function handleResendConfirmation() {
    const email = unconfirmedEmail ?? loginForm.getValues("email");
    if (!email) return;

    setServerError(null);
    setConfirmationMessage(null);
    startTransition(async () => {
      const result = await resendConfirmationAction(email);
      if (!result.ok) {
        setServerError(result.error);
        toast.error(result.error);
        return;
      }
      setUnconfirmedEmail(null);
      setConfirmationMessage(
        result.message ??
          "Confirmation email resent. Check your inbox and spam folder.",
      );
      toast.success("Confirmation email sent");
    });
  }

  function onSignUpSubmit(values: SignUpInput) {
    setServerError(null);
    setConfirmationMessage(null);
    startTransition(async () => {
      const result = await signUpAction(values);
      if (result && !result.ok) {
        setServerError(result.error);
        toast.error(result.error);
        return;
      }
      if (result && result.ok && result.requiresEmailConfirmation) {
        const msg =
          result.message ??
          "Check your email to confirm your account before signing in.";
        setConfirmationMessage(msg);
        toast.success("Account created");
      }
    });
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="space-y-1">
        <CardTitle className="text-xl">
          {isSignUp ? "Create your Interview Vault" : "Sign in to Interview Vault"}
        </CardTitle>
        <CardDescription>
          {isSignUp
            ? "Set up your personal workspace with default technical categories and roles."
            : "Access your questions, revision schedule, and practice sessions."}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {!supabaseConfigured ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/60 p-3 text-xs text-muted-foreground"
          >
            <AlertCircleIcon className="mt-0.5 size-4 shrink-0 text-foreground" />
            <div>
              <p className="font-medium text-foreground">
                Supabase is not configured yet
              </p>
              <p className="mt-0.5">
                Copy <code className="font-mono">.env.example</code> to{" "}
                <code className="font-mono">.env.local</code> and add your
                Supabase URL and anon key to enable authentication.
              </p>
            </div>
          </div>
        ) : null}

        {serverError ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
          >
            <AlertCircleIcon className="mt-0.5 size-4 shrink-0" />
            <div className="space-y-2">
              <p>{serverError}</p>
              {unconfirmedEmail ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isPending}
                  onClick={handleResendConfirmation}
                  className="h-7 text-xs text-foreground"
                >
                  Resend confirmation email
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}

        {confirmationMessage ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-lg border border-border bg-muted p-3 text-xs text-foreground"
          >
            <CheckCircle2Icon className="mt-0.5 size-4 shrink-0" />
            <span>{confirmationMessage}</span>
          </div>
        ) : null}

        {isSignUp ? (
          <form
            key="signup"
            onSubmit={signUpForm.handleSubmit(onSignUpSubmit)}
            className="space-y-4"
            noValidate
          >
            <div className="space-y-1.5">
              <Label htmlFor="signup-email">Email</Label>
              <Input
                id="signup-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                disabled={isPending || !supabaseConfigured}
                {...signUpForm.register("email")}
              />
              {signUpForm.formState.errors.email ? (
                <p className="text-xs text-destructive">
                  {signUpForm.formState.errors.email.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="signup-password">Password</Label>
              <Input
                id="signup-password"
                type="password"
                autoComplete="new-password"
                placeholder="At least 8 characters"
                disabled={isPending || !supabaseConfigured}
                {...signUpForm.register("password")}
              />
              {signUpForm.formState.errors.password ? (
                <p className="text-xs text-destructive">
                  {signUpForm.formState.errors.password.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="signup-confirm">Confirm password</Label>
              <Input
                id="signup-confirm"
                type="password"
                autoComplete="new-password"
                placeholder="Re-enter your password"
                disabled={isPending || !supabaseConfigured}
                {...signUpForm.register("confirmPassword")}
              />
              {signUpForm.formState.errors.confirmPassword ? (
                <p className="text-xs text-destructive">
                  {signUpForm.formState.errors.confirmPassword.message}
                </p>
              ) : null}
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={isPending || !supabaseConfigured}
            >
              {isPending ? (
                <>
                  <Loader2Icon className="size-4 animate-spin" />
                  Creating account...
                </>
              ) : (
                "Create account"
              )}
            </Button>
          </form>
        ) : (
          <form
            key="login"
            onSubmit={loginForm.handleSubmit(onLoginSubmit)}
            className="space-y-4"
            noValidate
          >
            <div className="space-y-1.5">
              <Label htmlFor="login-email">Email</Label>
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                disabled={isPending || !supabaseConfigured}
                {...loginForm.register("email")}
              />
              {loginForm.formState.errors.email ? (
                <p className="text-xs text-destructive">
                  {loginForm.formState.errors.email.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="login-password">Password</Label>
              <Input
                id="login-password"
                type="password"
                autoComplete="current-password"
                placeholder="Your password"
                disabled={isPending || !supabaseConfigured}
                {...loginForm.register("password")}
              />
              {loginForm.formState.errors.password ? (
                <p className="text-xs text-destructive">
                  {loginForm.formState.errors.password.message}
                </p>
              ) : null}
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={isPending || !supabaseConfigured}
            >
              {isPending ? (
                <>
                  <Loader2Icon className="size-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                "Sign in"
              )}
            </Button>
          </form>
        )}
      </CardContent>

      <CardFooter className="justify-center border-t bg-muted/40 py-3 text-xs text-muted-foreground">
        {isSignUp ? (
          <span>
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-medium text-foreground underline-offset-4 hover:underline"
            >
              Sign in
            </Link>
          </span>
        ) : (
          <span>
            Need a personal vault?{" "}
            <Link
              href="/signup"
              className="font-medium text-foreground underline-offset-4 hover:underline"
            >
              Create an account
            </Link>
          </span>
        )}
      </CardFooter>
    </Card>
  );
}
