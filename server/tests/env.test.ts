import { randomBytes } from "node:crypto";
import { ZodError } from "zod";
import { loadEnvironment } from "../src/config/env.js";

describe("loadEnvironment", () => {
  it("validates required values and applies safe defaults", () => {
    const jwtSecret = randomBytes(32).toString("hex");

    expect(
      loadEnvironment({
        MONGODB_URI: "mongodb://127.0.0.1:27017/devtrack",
        NODE_ENV: "test",
        PORT: "4100",
        JWT_SECRET: jwtSecret,
      }),
    ).toEqual({
      NODE_ENV: "test",
      PORT: 4100,
      MONGODB_URI: "mongodb://127.0.0.1:27017/devtrack",
      JWT_SECRET: jwtSecret,
    });
  });

  it("rejects a missing MongoDB URI", () => {
    expect(() => loadEnvironment({})).toThrow(ZodError);
  });

  it("rejects an invalid port", () => {
    expect(() =>
      loadEnvironment({
        MONGODB_URI: "mongodb://127.0.0.1:27017/devtrack",
        PORT: "70000",
        JWT_SECRET: randomBytes(32).toString("hex"),
      }),
    ).toThrow(ZodError);
  });

  it("rejects a weak JWT secret", () => {
    expect(() =>
      loadEnvironment({
        MONGODB_URI: "mongodb://127.0.0.1:27017/devtrack",
        JWT_SECRET: "too-short",
      }),
    ).toThrow(ZodError);
  });

  it("rejects placeholders even when they are long enough", () => {
    expect(() =>
      loadEnvironment({
        MONGODB_URI: "mongodb://127.0.0.1:27017/devtrack",
        JWT_SECRET: "replace-with-a-long-random-secret",
      }),
    ).toThrow(ZodError);
  });
});
