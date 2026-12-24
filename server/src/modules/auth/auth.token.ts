import jwt, { type JwtPayload } from "jsonwebtoken";
import { z } from "zod";
import { AppError } from "../../utils/AppError.js";
import type { AuthIdentity } from "./auth.types.js";

export const ACCESS_TOKEN_TTL_SECONDS = 60 * 60;
const JWT_ISSUER = "devtrack";

const accessTokenPayloadSchema = z.object({
  sub: z.string().regex(/^[a-f\d]{24}$/i),
  iat: z.number().int().positive(),
  exp: z.number().int().positive(),
  iss: z.literal(JWT_ISSUER),
});

export interface IssuedAccessToken {
  token: string;
  expiresAt: Date;
}

export function issueAccessToken(userId: string, secret: string): IssuedAccessToken {
  const issuedAt = Math.floor(Date.now() / 1000);
  const expiresAtSeconds = issuedAt + ACCESS_TOKEN_TTL_SECONDS;
  const expiresAt = new Date(expiresAtSeconds * 1000);
  const token = jwt.sign(
    { sub: userId, iat: issuedAt, exp: expiresAtSeconds, iss: JWT_ISSUER },
    secret,
    { algorithm: "HS256" },
  );

  return { token, expiresAt };
}

export function verifyAccessToken(token: string, secret: string): AuthIdentity {
  let verified: string | JwtPayload;

  try {
    verified = jwt.verify(token, secret, {
      algorithms: ["HS256"],
      issuer: JWT_ISSUER,
    });
  } catch (error: unknown) {
    if (error instanceof jwt.JsonWebTokenError) {
      throw new AppError(401, "UNAUTHENTICATED", "Authentication required");
    }
    throw error;
  }

  const parsed = accessTokenPayloadSchema.safeParse(verified);
  if (!parsed.success) {
    throw new AppError(401, "UNAUTHENTICATED", "Authentication required");
  }

  return { userId: parsed.data.sub };
}
