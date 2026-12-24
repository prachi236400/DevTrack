import type { CookieOptions, Response } from "express";
import { env } from "../../config/env.js";
import type { IssuedAccessToken } from "./auth.token.js";

export const AUTH_COOKIE_NAME = "devtrack_access_token";

function authCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  };
}

export function setAuthCookie(response: Response, issuedToken: IssuedAccessToken): void {
  response.cookie(AUTH_COOKIE_NAME, issuedToken.token, {
    ...authCookieOptions(),
    expires: issuedToken.expiresAt,
  });
}

export function clearAuthCookie(response: Response): void {
  response.clearCookie(AUTH_COOKIE_NAME, authCookieOptions());
}
