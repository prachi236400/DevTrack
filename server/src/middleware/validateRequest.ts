import type { RequestHandler } from "express";
import { z } from "zod";
import { AppError } from "../utils/AppError.js";

export type RequestPart = "body" | "params" | "query";
type RequestSchema = z.ZodType<unknown, z.ZodTypeDef, unknown>;

export type RequestSchemaMap = Partial<Record<RequestPart, RequestSchema>>;
export type ValidatedRequestData = Partial<Record<RequestPart, unknown>>;

declare global {
  namespace Express {
    interface Locals {
      validatedRequest?: ValidatedRequestData;
    }
  }
}

export function validateRequest(schemas: RequestSchemaMap): RequestHandler {
  return (request, response, next) => {
    const requestParts: Record<RequestPart, unknown> = {
      body: request.body,
      params: request.params,
      query: request.query,
    };
    const validated: ValidatedRequestData = {};

    for (const part of ["params", "query", "body"] as const) {
      const schema = schemas[part];
      if (!schema) {
        continue;
      }

      const result = schema.safeParse(requestParts[part]);
      if (!result.success) {
        next(
          new AppError(400, "VALIDATION_ERROR", "Request validation failed", {
            issues: result.error.issues,
          }),
        );
        return;
      }

      validated[part] = result.data;
    }

    response.locals.validatedRequest = {
      ...response.locals.validatedRequest,
      ...validated,
    };
    next();
  };
}
