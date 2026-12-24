import request from "supertest";
import app from "../src/app.js";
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

describe("workspace membership and role access", () => {
  it("scopes workspace lists and hides another user's workspace", async () => {
    const owner = request.agent(app);
    const outsider = request.agent(app);

    await owner.post("/api/v1/auth/register").send({
      email: "owner@example.com",
      displayName: "Owner",
      password,
    });
    await outsider.post("/api/v1/auth/register").send({
      email: "outsider@example.com",
      displayName: "Outsider",
      password,
    });

    const created = await owner
      .post("/api/v1/workspaces")
      .send({ name: "Private workspace", slug: "private-workspace" });
    expect(created.status).toBe(201);
    const workspaceId: string = created.body.data.workspace.id;

    expect((await owner.get("/api/v1/workspaces")).body.data.workspaces).toHaveLength(1);
    expect((await outsider.get("/api/v1/workspaces")).body.data.workspaces).toHaveLength(0);

    const listMembers = await outsider.get(`/api/v1/workspaces/${workspaceId}/members`);
    const addMember = await outsider
      .post(`/api/v1/workspaces/${workspaceId}/members`)
      .send({ email: "outsider@example.com", role: "member" });

    expect(listMembers.status).toBe(404);
    expect(addMember.status).toBe(404);
    expect(listMembers.body).toEqual(addMember.body);
  });

  it("limits member management by role and blocks self role changes", async () => {
    const owner = request.agent(app);
    const admin = request.agent(app);
    const member = request.agent(app);
    const anotherMember = request.agent(app);

    await owner.post("/api/v1/auth/register").send({
      email: "owner@example.com",
      displayName: "Owner",
      password,
    });
    await admin.post("/api/v1/auth/register").send({
      email: "admin@example.com",
      displayName: "Admin",
      password,
    });
    await member.post("/api/v1/auth/register").send({
      email: "member@example.com",
      displayName: "Member",
      password,
    });
    await anotherMember.post("/api/v1/auth/register").send({
      email: "another@example.com",
      displayName: "Another member",
      password,
    });

    const created = await owner
      .post("/api/v1/workspaces")
      .send({ name: "Team", slug: "team" });
    const workspaceId: string = created.body.data.workspace.id;

    const addedAdmin = await owner
      .post(`/api/v1/workspaces/${workspaceId}/members`)
      .send({ email: "admin@example.com", role: "admin" });
    const addedMember = await owner
      .post(`/api/v1/workspaces/${workspaceId}/members`)
      .send({ email: "member@example.com", role: "member" });

    expect(addedAdmin.status).toBe(201);
    expect(addedMember.status).toBe(201);

    const adminAddsMember = await admin
      .post(`/api/v1/workspaces/${workspaceId}/members`)
      .send({ email: "another@example.com", role: "member" });
    const adminEscalates = await admin
      .post(`/api/v1/workspaces/${workspaceId}/members`)
      .send({ email: "another@example.com", role: "admin" });
    const memberAddsMember = await member
      .post(`/api/v1/workspaces/${workspaceId}/members`)
      .send({ email: "another@example.com", role: "member" });
    const ownerChangesOwnRole = await owner
      .post(`/api/v1/workspaces/${workspaceId}/members`)
      .send({ email: "owner@example.com", role: "admin" });
    const ownerAssignsOwnerRole = await owner
      .post(`/api/v1/workspaces/${workspaceId}/members`)
      .send({ email: "another@example.com", role: "owner" });

    expect(adminAddsMember.status).toBe(201);
    expect(adminEscalates.status).toBe(403);
    expect(memberAddsMember.status).toBe(403);
    expect(ownerChangesOwnRole.status).toBe(403);
    expect(ownerAssignsOwnerRole.status).toBe(400);

    const members = await member.get(`/api/v1/workspaces/${workspaceId}/members`);
    expect(members.status).toBe(200);
    expect(members.body.data.members.map((entry: { role: string }) => entry.role)).toEqual([
      "owner",
      "admin",
      "member",
      "member",
    ]);
  });
});
