import type { Request, RequestHandler } from "express";
import { env } from "../config/env.js";
import { AUTH_COOKIE_NAME } from "../modules/auth/auth.cookies.js";
import type { AuthIdentity } from "../modules/auth/auth.types.js";
import { verifyAccessToken } from "../modules/auth/auth.token.js";
import { UserModel } from "../models/User.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export function getAuthIdentity(request: Request): AuthIdentity {
  if (!request.auth) {
    throw new AppError(401, "UNAUTHENTICATED", "Authentication required");
  }

  return request.auth;
}

export const authenticate: RequestHandler = asyncHandler(
  async (request, _response, next) => {
    const token: unknown = request.cookies?.[AUTH_COOKIE_NAME];
    if (typeof token !== "string") {
      throw new AppError(401, "UNAUTHENTICATED", "Authentication required");
    }

    const identity = verifyAccessToken(token, env.JWT_SECRET);
    const userExists = await UserModel.exists({ _id: identity.userId });
    if (!userExists) {
      throw new AppError(401, "UNAUTHENTICATED", "Authentication required");
    }

    request.auth = identity;
    next();
  },
);
