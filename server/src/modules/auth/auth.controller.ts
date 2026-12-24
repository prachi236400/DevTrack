import type { RequestHandler } from "express";
import { authenticate, getAuthIdentity } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { clearAuthCookie, setAuthCookie } from "./auth.cookies.js";
import { loginSchema, registerSchema } from "./auth.validation.js";
import { getPublicUser, loginUser, registerUser } from "./auth.service.js";

export const register: RequestHandler = asyncHandler(async (request, response) => {
  const body: unknown = request.body;
  const result = await registerUser(registerSchema.parse(body));

  setAuthCookie(response, result.accessToken);
  response.status(201).json({ data: { user: result.user } });
});

export const login: RequestHandler = asyncHandler(async (request, response) => {
  const body: unknown = request.body;
  const result = await loginUser(loginSchema.parse(body));

  setAuthCookie(response, result.accessToken);
  response.status(200).json({ data: { user: result.user } });
});

export const logout: RequestHandler = (_request, response) => {
  clearAuthCookie(response);
  response.status(200).json({ data: { loggedOut: true } });
};

export const currentUser: RequestHandler = asyncHandler(async (request, response) => {
  const identity = getAuthIdentity(request);
  const user = await getPublicUser(identity.userId);

  response.status(200).json({ data: { user } });
});
