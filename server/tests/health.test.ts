import request from "supertest";
import app from "../src/app.js";

describe("GET /api/v1/health", () => {
  it("returns an OK status", async () => {
    const response = await request(app).get("/api/v1/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });

  it("returns the standard API error for unknown routes", async () => {
    const response = await request(app).get("/api/v1/missing");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      success: false,
      error: {
        code: "NOT_FOUND",
        message: "Route not found: GET /api/v1/missing",
      },
    });
  });
});
