import "server-only";
import { z } from "zod";
import { MAX_PASSWORD_BYTES } from "./password";

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email({ message: "Enter a valid email address" }));

const newPassword = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .refine((p) => new TextEncoder().encode(p).length <= MAX_PASSWORD_BYTES, "Password is too long (max 72 bytes)");

export const SignupSchema = z.object({
  email,
  password: newPassword,
  displayName: z
    .string()
    .trim()
    .max(60, "Display name must be at most 60 characters")
    .optional()
    .transform((v) => (v ? v : undefined)),
});
export type SignupInput = z.infer<typeof SignupSchema>;

export const LoginSchema = z.object({
  email,
  // No policy checks on login (don't leak policy); only bound the size.
  password: z.string().min(1).max(1024),
});
export type LoginInput = z.infer<typeof LoginSchema>;
