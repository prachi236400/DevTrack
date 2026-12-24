import mongoose from "mongoose";
import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { AppError } from "../utils/AppError.js";

interface ErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

function isMalformedJsonError(error: unknown): boolean {
  return (
    error instanceof SyntaxError &&
    "status" in error &&
    error.status === 400 &&
    "body" in error
  );
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
}

export const errorHandler: ErrorRequestHandler = (error: unknown, _request, response, _next) => {
  let statusCode = 500;
  let code = "INTERNAL_SERVER_ERROR";
  let message = "An unexpected error occurred";
  let details: unknown;

  if (error instanceof AppError) {
    statusCode = error.statusCode;
    code = error.code;
    message = error.message;
    details = error.details;
  } else if (error instanceof ZodError) {
    statusCode = 400;
    code = "VALIDATION_ERROR";
    message = "Request validation failed";
    details = { issues: error.issues };
  } else if (error instanceof mongoose.Error.ValidationError) {
    statusCode = 400;
    code = "VALIDATION_ERROR";
    message = "The submitted data is invalid";
  } else if (error instanceof mongoose.Error.CastError) {
    statusCode = 400;
    code = "INVALID_VALUE";
    message = "A submitted value is invalid";
  } else if (isDuplicateKeyError(error)) {
    statusCode = 409;
    code = "RESOURCE_CONFLICT";
    message = "A resource with these values already exists";
  } else if (isMalformedJsonError(error)) {
    statusCode = 400;
    code = "INVALID_JSON";
    message = "Request body must contain valid JSON";
  } else {
    console.error(error);
  }

  const errorBody: ErrorResponse["error"] = { code, message };
  if (details !== undefined) {
    errorBody.details = details;
  }

  response.status(statusCode).json({ success: false, error: errorBody } satisfies ErrorResponse);
};
