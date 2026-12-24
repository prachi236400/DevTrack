import request from "supertest";
import { z } from "zod";
import app from "../src/app.js";
import {
  clearTestDatabase,
  connectTestDatabase,
  disconnectTestDatabase,
} from "./helpers/testDatabase.js";

const password = "correct-horse-battery-staple";
const workspaceIdSchema = z.string().regex(/^[a-f\d]{24}$/i);
const projectIdSchema = z.string().regex(/^[a-f\d]{24}$/i);

async function createWorkspace(
  agent: ReturnType<typeof request.agent>,
  name: string,
  slug: string,
): Promise<string> {
  const response = await agent.post("/api/v1/workspaces").send({ name, slug });
  expect(response.status).toBe(201);
  return workspaceIdSchema.parse(response.body.data.workspace.id);
}

async function register(
  email: string,
  displayName: string,
): Promise<ReturnType<typeof request.agent>> {
  const agent = request.agent(app);
  const response = await agent.post("/api/v1/auth/register").send({
    email,
    displayName,
    password,
  });
  expect(response.status).toBe(201);
  return agent;
}

beforeAll(async () => {
  await connectTestDatabase();
});

afterAll(async () => {
  await disconnectTestDatabase();
});

beforeEach(async () => {
  await clearTestDatabase();
});

describe("project API", () => {
  it("supports workspace-scoped CRUD while members remain read-only", async () => {
    const owner = await register("owner@example.com", "Owner");
    const member = await register("member@example.com", "Member");
    const workspaceId = await createWorkspace(owner, "Workspace", "workspace");
    await owner
      .post(`/api/v1/workspaces/${workspaceId}/members`)
      .send({ email: "member@example.com", role: "member" })
      .expect(201);

    const created = await owner
      .post(`/api/v1/workspaces/${workspaceId}/projects`)
      .send({ name: "Website", description: "Public project details" });
    expect(created.status).toBe(201);
    expect(created.body.data.project).toMatchObject({
      workspaceId,
      name: "Website",
      description: "Public project details",
      status: "active",
    });
    const projectId = projectIdSchema.parse(created.body.data.project.id);

    const memberList = await member.get(`/api/v1/workspaces/${workspaceId}/projects`);
    const memberRead = await member.get(
      `/api/v1/workspaces/${workspaceId}/projects/${projectId}`,
    );
    expect(memberList.status).toBe(200);
    expect(memberList.body.data).toMatchObject({
      page: 1,
      limit: 20,
      total: 1,
      projects: [{ id: projectId, workspaceId, name: "Website" }],
    });
    expect(memberRead.body.data.project.id).toBe(projectId);

    const memberCreate = await member
      .post(`/api/v1/workspaces/${workspaceId}/projects`)
      .send({ name: "Not allowed" });
    const memberUpdate = await member
      .patch(`/api/v1/workspaces/${workspaceId}/projects/${projectId}`)
      .send({ name: "Not allowed" });
    const memberDelete = await member.delete(
      `/api/v1/workspaces/${workspaceId}/projects/${projectId}`,
    );
    expect(memberCreate.status).toBe(403);
    expect(memberUpdate.status).toBe(403);
    expect(memberDelete.status).toBe(403);

    const updated = await owner
      .patch(`/api/v1/workspaces/${workspaceId}/projects/${projectId}`)
      .send({ name: "Website v2" });
    expect(updated.status).toBe(200);
    expect(updated.body.data.project.name).toBe("Website v2");

    const deleted = await owner.delete(
      `/api/v1/workspaces/${workspaceId}/projects/${projectId}`,
    );
    expect(deleted.status).toBe(200);
    const missing = await owner.get(
      `/api/v1/workspaces/${workspaceId}/projects/${projectId}`,
    );
    const missingUpdate = await owner
      .patch(`/api/v1/workspaces/${workspaceId}/projects/${projectId}`)
      .send({ name: "Missing" });
    const missingDelete = await owner.delete(
      `/api/v1/workspaces/${workspaceId}/projects/${projectId}`,
    );
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe("PROJECT_NOT_FOUND");
    expect(missingUpdate.status).toBe(404);
    expect(missingUpdate.body.error.code).toBe("PROJECT_NOT_FOUND");
    expect(missingDelete.status).toBe(404);
    expect(missingDelete.body.error.code).toBe("PROJECT_NOT_FOUND");
  });

  it("prevents access to another workspace's projects", async () => {
    const firstOwner = await register("first@example.com", "First owner");
    const secondOwner = await register("second@example.com", "Second owner");
    const firstWorkspaceId = await createWorkspace(firstOwner, "First", "first");
    const secondWorkspaceId = await createWorkspace(secondOwner, "Second", "second");
    const projectResponse = await secondOwner
      .post(`/api/v1/workspaces/${secondWorkspaceId}/projects`)
      .send({ name: "Private project" });
    const projectId = projectIdSchema.parse(projectResponse.body.data.project.id);

    const foreignWorkspace = await firstOwner.get(
      `/api/v1/workspaces/${secondWorkspaceId}/projects`,
    );
    const foreignProject = await firstOwner.get(
      `/api/v1/workspaces/${firstWorkspaceId}/projects/${projectId}`,
    );
    const foreignUpdate = await firstOwner
      .patch(`/api/v1/workspaces/${secondWorkspaceId}/projects/${projectId}`)
      .send({ name: "Intrusion" });
    const foreignDelete = await firstOwner.delete(
      `/api/v1/workspaces/${firstWorkspaceId}/projects/${projectId}`,
    );
    const createInForeignWorkspace = await firstOwner
      .post(`/api/v1/workspaces/${secondWorkspaceId}/projects`)
      .send({ name: "Intrusion" });

    expect(foreignWorkspace.status).toBe(404);
    expect(foreignProject.status).toBe(404);
    expect(foreignUpdate.status).toBe(404);
    expect(foreignDelete.status).toBe(404);
    expect(createInForeignWorkspace.status).toBe(404);
    expect(foreignProject.body.error.code).toBe("PROJECT_NOT_FOUND");
  });

  it("allows workspace admins to create, update, and delete projects", async () => {
    const owner = await register("owner@example.com", "Owner");
    const admin = await register("admin@example.com", "Admin");
    const workspaceId = await createWorkspace(owner, "Workspace", "workspace");
    await owner
      .post(`/api/v1/workspaces/${workspaceId}/members`)
      .send({ email: "admin@example.com", role: "admin" })
      .expect(201);

    const created = await admin
      .post(`/api/v1/workspaces/${workspaceId}/projects`)
      .send({ name: "Admin project" });
    expect(created.status).toBe(201);
    const projectId = projectIdSchema.parse(created.body.data.project.id);

    const updated = await admin
      .patch(`/api/v1/workspaces/${workspaceId}/projects/${projectId}`)
      .send({ description: "Updated by admin" });
    expect(updated.status).toBe(200);
    expect(updated.body.data.project.description).toBe("Updated by admin");

    const deleted = await admin.delete(
      `/api/v1/workspaces/${workspaceId}/projects/${projectId}`,
    );
    expect(deleted.status).toBe(200);
  });

  it("validates project params, query strings, and bodies", async () => {
    const owner = await register("owner@example.com", "Owner");
    const workspaceId = await createWorkspace(owner, "Workspace", "workspace");

    const emptyBody = await owner
      .post(`/api/v1/workspaces/${workspaceId}/projects`)
      .send({ name: "   " });
    const invalidQuery = await owner.get(
      `/api/v1/workspaces/${workspaceId}/projects?page=0&limit=1000`,
    );
    const invalidWorkspace = await owner.get("/api/v1/workspaces/not-an-id/projects");
    const invalidProject = await owner.get(
      `/api/v1/workspaces/${workspaceId}/projects/not-an-id`,
    );
    const injectedWorkspace = await owner
      .post(`/api/v1/workspaces/${workspaceId}/projects`)
      .send({ name: "Injected", workspace: "000000000000000000000000" });

    for (const response of [
      emptyBody,
      invalidQuery,
      invalidWorkspace,
      invalidProject,
      injectedWorkspace,
    ]) {
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION_ERROR");
    }
  });

  it("rejects unauthenticated project requests", async () => {
    const response = await request(app).get(
      "/api/v1/workspaces/000000000000000000000000/projects",
    );

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHENTICATED");
  });
});
