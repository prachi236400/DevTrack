import bcrypt from "bcryptjs";
import { Types } from "mongoose";
import { env } from "../../config/env.js";
import { UserModel } from "../../models/User.js";
import { AppError } from "../../utils/AppError.js";
import { issueAccessToken, type IssuedAccessToken } from "./auth.token.js";
import type { LoginInput, RegisterInput } from "./auth.validation.js";
import type { PublicUser } from "./auth.types.js";

const PASSWORD_HASH_ROUNDS = 12;

export interface AuthResult {
  user: PublicUser;
  accessToken: IssuedAccessToken;
}

function toPublicUser(user: {
  _id: Types.ObjectId;
  email: string;
  displayName: string;
}): PublicUser {
  return {
    id: user._id.toString(),
    email: user.email,
    displayName: user.displayName,
  };
}

function invalidCredentials(): AppError {
  return new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
}

export async function registerUser(input: RegisterInput): Promise<AuthResult> {
  const existingUser = await UserModel.exists({ email: input.email });
  if (existingUser) {
    throw new AppError(409, "EMAIL_IN_USE", "An account with this email already exists");
  }

  const passwordHash = await bcrypt.hash(input.password, PASSWORD_HASH_ROUNDS);
  const user = await UserModel.create({
    email: input.email,
    displayName: input.displayName,
    passwordHash,
  });

  return {
    user: toPublicUser(user),
    accessToken: issueAccessToken(user._id.toString(), env.JWT_SECRET),
  };
}

export async function loginUser(input: LoginInput): Promise<AuthResult> {
  const user = await UserModel.findOne({ email: input.email }).select("+passwordHash");
  if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
    throw invalidCredentials();
  }

  return {
    user: toPublicUser(user),
    accessToken: issueAccessToken(user._id.toString(), env.JWT_SECRET),
  };
}

export async function getPublicUser(userId: string): Promise<PublicUser> {
  const user = await UserModel.findById(userId).select("email displayName").lean();
  if (!user) {
    throw new AppError(401, "UNAUTHENTICATED", "Authentication required");
  }

  return toPublicUser(user);
}
