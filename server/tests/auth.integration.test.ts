import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import request from "supertest";
import app from "../src/app.js";
import { env } from "../src/config/env.js";
import { AUTH_COOKIE_NAME } from "../src/modules/auth/auth.cookies.js";
import { UserModel } from "../src/models/User.js";
import {
  clearTestDatabase,
  connectTestDatabase,
  disconnectTestDatabase,
} from "./helpers/testDatabase.js";

const password = "correct-horse-battery-staple";

beforeAll(async () => {
  await connectTestDatabase();
});

afterAll(async () => {
  await disconnectTestDatabase();
});

beforeEach(async () => {
  await clearTestDatabase();
});

describe("authentication API", () => {
  it("registers with a password hash and issues an expiring HTTP-only cookie", async () => {
    const agent = request.agent(app);
    const response = await agent.post("/api/v1/auth/register").send({
      email: " Person@Example.com ",
      displayName: "Person",
      password,
    });

    expect(response.status).toBe(201);
    expect(response.body.data.user).toEqual({
      id: expect.any(String),
      email: "person@example.com",
      displayName: "Person",
    });
    expect(response.body.data.user).not.toHaveProperty("password");
    expect(response.body.data.user).not.toHaveProperty("passwordHash");

    const savedUser = await UserModel.findOne({ email: "person@example.com" }).select(
      "+passwordHash",
    );
    expect(savedUser).not.toBeNull();
    if (!savedUser) {
      throw new Error("Registered user was not persisted");
    }
    expect(savedUser.passwordHash).not.toBe(password);
    await expect(bcrypt.compare(password, savedUser.passwordHash)).resolves.toBe(true);

    const setCookie = response.headers["set-cookie"];
    const cookieHeader = Array.isArray(setCookie) ? setCookie[0] : setCookie;
    expect(cookieHeader).toContain(`${AUTH_COOKIE_NAME}=`);
    expect(cookieHeader).toContain("HttpOnly");
    expect(cookieHeader).toContain("SameSite=Lax");
    expect(cookieHeader).toContain("Path=/");

    const cookiePair = cookieHeader?.split(";")[0];
    const token = cookiePair?.slice(`${AUTH_COOKIE_NAME}=`.length);
    if (!token) {
      throw new Error("Authentication cookie did not contain a token");
    }
    const payload = jwt.decode(token);
    if (typeof payload !== "object" || payload === null || typeof payload.exp !== "number") {
      throw new Error("Issued token did not include an expiration");
    }
    const expiration = cookieHeader.match(/expires=([^;]+)/i)?.[1];
    if (!expiration) {
      throw new Error("Authentication cookie did not include an expiration");
    }
    expect(new Date(expiration).getTime()).toBe(payload.exp * 1000);

    const currentUser = await agent.get("/api/v1/auth/me");
    expect(currentUser.status).toBe(200);
    expect(currentUser.body.data.user).toEqual(response.body.data.user);
  });

  it("returns the same generic login error for unknown email and wrong password", async () => {
    await request(app).post("/api/v1/auth/register").send({
      email: "person@example.com",
      displayName: "Person",
      password,
    });

    const wrongPassword = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "person@example.com", password: "wrong-password" });
    const unknownEmail = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "unknown@example.com", password });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
    expect(wrongPassword.body.error.message).toBe("Invalid email or password");
  });

  it("logs in with valid credentials and clears the cookie on logout", async () => {
    await request(app).post("/api/v1/auth/register").send({
      email: "person@example.com",
      displayName: "Person",
      password,
    });
    const agent = request.agent(app);

    const login = await agent
      .post("/api/v1/auth/login")
      .send({ email: "person@example.com", password });
    expect(login.status).toBe(200);
    expect(login.body.data.user).not.toHaveProperty("passwordHash");
    expect((await agent.get("/api/v1/auth/me")).status).toBe(200);

    const logout = await agent.post("/api/v1/auth/logout");
    expect(logout.status).toBe(200);
    expect(logout.headers["set-cookie"]).toEqual(
      expect.arrayContaining([expect.stringContaining(`${AUTH_COOKIE_NAME}=`)]),
    );
    expect((await agent.get("/api/v1/auth/me")).status).toBe(401);
  });

  it("rejects invalid and expired tokens", async () => {
    const user = await UserModel.create({
      email: "person@example.com",
      displayName: "Person",
      passwordHash: await bcrypt.hash(password, 4),
    });
    const expiredToken = jwt.sign(
      {
        sub: user._id.toString(),
        iat: 1,
        exp: 2,
        iss: "devtrack",
      },
      env.JWT_SECRET,
      { algorithm: "HS256" },
    );
    const invalidTokenAgent = request.agent(app);
    const expiredTokenAgent = request.agent(app);

    const invalidResponse = await invalidTokenAgent
      .get("/api/v1/auth/me")
      .set("Cookie", `${AUTH_COOKIE_NAME}=invalid`);
    const expiredResponse = await expiredTokenAgent
      .get("/api/v1/auth/me")
      .set("Cookie", `${AUTH_COOKIE_NAME}=${expiredToken}`);

    expect(invalidResponse.status).toBe(401);
    expect(expiredResponse.status).toBe(401);
    expect(invalidResponse.body).toEqual(expiredResponse.body);
  });

  it("rejects weak passwords before creating an account", async () => {
    const response = await request(app).post("/api/v1/auth/register").send({
      email: "person@example.com",
      displayName: "Person",
      password: "short",
    });

    expect(response.status).toBe(400);
    expect(await UserModel.countDocuments()).toBe(0);
  });
});
