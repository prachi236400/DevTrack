import { randomBytes } from "node:crypto";

process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/devtrack-test";
process.env.JWT_SECRET = randomBytes(32).toString("hex");
