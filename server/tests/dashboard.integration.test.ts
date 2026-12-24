import request from "supertest";
import { z } from "zod";
import app from "../src/app.js";
import {
  clearTestDatabase,
  connectTestDatabase,
  disconnectTestDatabase,
} from "./helpers/testDatabase.js";

const password = "correct-horse-battery-staple";
const idSchema = z.string().regex(/^[a-f\d]{24}$/i);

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

async function createWorkspace(
  agent: ReturnType<typeof request.agent>,
  name: string,
  slug: string,
): Promise<string> {
  const response = await agent.post("/api/v1/workspaces").send({ name, slug });
  expect(response.status).toBe(201);
  return idSchema.parse(response.body.data.workspace.id);
}

async function createProject(
  agent: ReturnType<typeof request.agent>,
  workspaceId: string,
): Promise<string> {
  const response = await agent
    .post(`/api/v1/workspaces/${workspaceId}/projects`)
    .send({ name: "Project" });
  expect(response.status).toBe(201);
  return idSchema.parse(response.body.data.project.id);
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

describe("workspace dashboard API", () => {
  it("returns zero counts with every status and priority category in an empty workspace", async () => {
    const owner = await register("owner@example.com", "Owner");
    const workspaceId = await createWorkspace(owner, "Empty", "empty");

    const response = await owner.get(`/api/v1/workspaces/${workspaceId}/dashboard`);

    expect(response.status).toBe(200);
    expect(response.body.data.dashboard).toEqual({
      totalIssues: 0,
      statusCounts: { backlog: 0, todo: 0, in_progress: 0, done: 0 },
      priorityCounts: { low: 0, medium: 0, high: 0, urgent: 0 },
      assignedIssues: 0,
      unassignedIssues: 0,
    });
  });

  it("aggregates mixed statuses, priorities, and assignment totals for the authorized workspace", async () => {
    const owner = await register("owner@example.com", "Owner");
    const member = await register("member@example.com", "Member");
    const workspaceId = await createWorkspace(owner, "Workspace", "workspace");
    const projectId = await createProject(owner, workspaceId);
    await owner
      .post(`/api/v1/workspaces/${workspaceId}/members`)
      .send({ email: "member@example.com", role: "member" })
      .expect(201);
    const memberId = idSchema.parse((await member.get("/api/v1/auth/me")).body.data.user.id);

    const issues = [
      { title: "Backlog", status: "backlog", priority: "low", assigneeId: memberId },
      { title: "In progress", status: "in_progress", priority: "high", assigneeId: null },
      { title: "Done", status: "done", priority: "urgent", assigneeId: memberId },
      { title: "Todo", status: "todo", priority: "high", assigneeId: null },
    ];
    for (const issue of issues) {
      await owner
        .post(`/api/v1/workspaces/${workspaceId}/issues`)
        .send({ ...issue, projectId })
        .expect(201);
    }

    const response = await member.get(`/api/v1/workspaces/${workspaceId}/dashboard`);

    expect(response.status).toBe(200);
    expect(response.body.data.dashboard).toEqual({
      totalIssues: 4,
      statusCounts: { backlog: 1, todo: 1, in_progress: 1, done: 1 },
      priorityCounts: { low: 1, medium: 0, high: 2, urgent: 1 },
      assignedIssues: 2,
      unassignedIssues: 2,
    });
    expect(
      response.body.data.dashboard.assignedIssues +
        response.body.data.dashboard.unassignedIssues,
    ).toBe(response.body.data.dashboard.totalIssues);
  });

  it("does not expose dashboard statistics for another workspace", async () => {
    const owner = await register("owner@example.com", "Owner");
    const otherOwner = await register("other@example.com", "Other owner");
    const workspaceId = await createWorkspace(owner, "Workspace", "workspace");
    const foreignWorkspaceId = await createWorkspace(otherOwner, "Foreign", "foreign");
    const foreignProjectId = await createProject(otherOwner, foreignWorkspaceId);
    await otherOwner
      .post(`/api/v1/workspaces/${foreignWorkspaceId}/issues`)
      .send({ projectId: foreignProjectId, title: "Foreign private issue" })
      .expect(201);

    const foreignWorkspaceResponse = await owner.get(
      `/api/v1/workspaces/${foreignWorkspaceId}/dashboard`,
    );
    const invalidWorkspaceResponse = await owner.get(
      "/api/v1/workspaces/not-an-id/dashboard",
    );

    expect(foreignWorkspaceResponse.status).toBe(404);
    expect(foreignWorkspaceResponse.body.error.code).toBe("WORKSPACE_NOT_FOUND");
    expect(invalidWorkspaceResponse.status).toBe(400);
    expect(invalidWorkspaceResponse.body.error.code).toBe("VALIDATION_ERROR");

    const ownWorkspaceResponse = await owner.get(
      `/api/v1/workspaces/${workspaceId}/dashboard`,
    );
    expect(ownWorkspaceResponse.body.data.dashboard.totalIssues).toBe(0);
  });
});
