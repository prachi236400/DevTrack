import express from "express";
import request from "supertest";
import { z } from "zod";
import { errorHandler } from "../src/middleware/errorHandler.js";
import { validateRequest } from "../src/middleware/validateRequest.js";

const testRequestSchema = z.object({
  name: z.string().trim().min(1),
  count: z.coerce.number().int().positive(),
});

function createValidationApp(): express.Express {
  const app = express();

  app.use(express.json());
  app.post(
    "/validated",
    validateRequest({ body: testRequestSchema }),
    (_request, response) => {
      response.status(200).json({ data: response.locals.validatedRequest?.body });
    },
  );
  app.use(errorHandler);

  return app;
}

describe("validateRequest", () => {
  it("stores the parsed and transformed request body", async () => {
    const response = await request(createValidationApp())
      .post("/validated")
      .send({ name: " DevTrack ", count: "3" });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ data: { name: "DevTrack", count: 3 } });
  });

  it("returns a consistent validation error response", async () => {
    const response = await request(createValidationApp())
      .post("/validated")
      .send({ name: "", count: "invalid" });

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Request validation failed",
        details: { issues: expect.any(Array) },
      },
    });
  });
});
