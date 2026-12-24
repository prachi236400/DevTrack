import { z } from "zod";

const passwordByteLimit = (password: string): boolean =>
  Buffer.byteLength(password, "utf8") <= 72;

const registerPasswordSchema = z
  .string()
  .min(12, "Password must be at least 12 characters")
  .max(72)
  .refine(passwordByteLimit, "Password must be at most 72 bytes");

const loginPasswordSchema = z
  .string()
  .min(1)
  .max(72)
  .refine(passwordByteLimit, "Password must be at most 72 bytes");

export const registerSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(254),
    displayName: z.string().trim().min(1).max(80),
    password: registerPasswordSchema,
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(254),
    password: loginPasswordSchema,
  })
  .strict();

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
