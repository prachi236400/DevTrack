import "dotenv/config";
import { z } from "zod";

export const environmentSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65_535).default(4000),
  MONGODB_URI: z.string().trim().min(1, "MONGODB_URI is required"),
  JWT_SECRET: z
    .string()
    .regex(
      /^[a-f\d]{64}$/i,
      "JWT_SECRET must be 32 random bytes encoded as 64 hexadecimal characters",
    ),
});

export type Environment = z.infer<typeof environmentSchema>;

export function loadEnvironment(
  source: Record<string, string | undefined> = process.env,
): Environment {
  return environmentSchema.parse(source);
}

export const env = loadEnvironment();
