import { ZodError } from "zod";
import { loadEnvironment } from "../src/config/env.js";

describe("loadEnvironment", () => {
  it("validates required values and applies safe defaults", () => {
    expect(
      loadEnvironment({
        MONGODB_URI: "mongodb://127.0.0.1:27017/devtrack",
        NODE_ENV: "test",
        PORT: "4100",
      }),
    ).toEqual({
      NODE_ENV: "test",
      PORT: 4100,
      MONGODB_URI: "mongodb://127.0.0.1:27017/devtrack",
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
      }),
    ).toThrow(ZodError);
  });
});
