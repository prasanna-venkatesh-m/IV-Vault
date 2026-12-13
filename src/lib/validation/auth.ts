import { z } from "zod";

const emailField = z
  .string()
  .trim()
  .pipe(z.email("Enter a valid email address.").max(254));

export const emailPasswordSchema = z.object({
  email: emailField,
  password: z
    .string()
    .min(8, "Use at least 8 characters.")
    .max(72, "Use at most 72 characters."),
});

export const signInSchema = z.object({
  email: emailField,
  password: z
    .string()
    .min(1, "Enter your password.")
    .max(72, "Use at most 72 characters."),
  nextPath: z.string().optional(),
});

export const resendConfirmationSchema = z.object({
  email: emailField,
});

export const signUpSchema = emailPasswordSchema
  .extend({
    confirmPassword: z.string().min(1, "Confirm your password."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export type EmailPasswordInput = z.infer<typeof emailPasswordSchema>;
export type SignInInput = z.infer<typeof signInSchema>;
export type SignUpInput = z.infer<typeof signUpSchema>;
