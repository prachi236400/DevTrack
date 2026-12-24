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

async function register(email: string, displayName: string): Promise<ReturnType<typeof request.agent>> {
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
  name = "Project",
): Promise<string> {
  const response = await agent
    .post(`/api/v1/workspaces/${workspaceId}/projects`)
    .send({ name });
  expect(response.status).toBe(201);
  return idSchema.parse(response.body.data.project.id);
}

async function addMember(
  owner: ReturnType<typeof request.agent>,
  workspaceId: string,
  email: string,
  role: "admin" | "member" = "member",
): Promise<void> {
  await owner
    .post(`/api/v1/workspaces/${workspaceId}/members`)
    .send({ email, role })
    .expect(201);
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

describe("issue API", () => {
  it("supports workspace-scoped issue CRUD, assignment, and role permissions", async () => {
    const owner = await register("owner@example.com", "Owner");
    const member = await register("member@example.com", "Member");
    const outsider = await register("outsider@example.com", "Outsider");
    const workspaceId = await createWorkspace(owner, "Workspace", "workspace");
    const projectId = await createProject(owner, workspaceId);
    await addMember(owner, workspaceId, "member@example.com");

    const created = await owner
      .post(`/api/v1/workspaces/${workspaceId}/issues`)
      .send({
        projectId,
        title: "Fix search",
        description: "Search ignores punctuation",
        status: "todo",
        priority: "high",
        assigneeId: null,
      })
      .expect(201);
    const issueId = idSchema.parse(created.body.data.issue.id);
    expect(created.body.data.issue).toMatchObject({
      workspaceId,
      projectId,
      reporterId: expect.any(String),
      assigneeId: null,
      title: "Fix search",
      status: "todo",
      priority: "high",
    });

    const memberId = idSchema.parse((await member.get("/api/v1/auth/me")).body.data.user.id);
    const memberIssue = await member
      .post(`/api/v1/workspaces/${workspaceId}/issues`)
      .send({ projectId, title: "Member-reported issue" })
      .expect(201);
    expect(memberIssue.body.data.issue.reporterId).toBe(memberId);
    const memberIssueId = idSchema.parse(memberIssue.body.data.issue.id);
    await member
      .patch(`/api/v1/workspaces/${workspaceId}/issues/${memberIssueId}`)
      .send({ assigneeId: memberId })
      .expect(200);
    await member.delete(`/api/v1/workspaces/${workspaceId}/issues/${memberIssueId}`).expect(200);

    const assigned = await owner
      .patch(`/api/v1/workspaces/${workspaceId}/issues/${issueId}`)
      .send({ assigneeId: memberId })
      .expect(200);
    const assigneeId = idSchema.parse(assigned.body.data.issue.assigneeId);

    await member
      .patch(`/api/v1/workspaces/${workspaceId}/issues/${issueId}`)
      .send({ status: "in_progress" })
      .expect(200);
    const forbiddenAssignment = await member
      .patch(`/api/v1/workspaces/${workspaceId}/issues/${issueId}`)
      .send({ assigneeId: null })
      .expect(403);
    expect(forbiddenAssignment.body.error.code).toBe("FORBIDDEN");

    const list = await member.get(
      `/api/v1/workspaces/${workspaceId}/issues?status=in_progress&priority=high&projectId=${projectId}`,
    );
    expect(list.status).toBe(200);
    expect(list.body.data.issues).toHaveLength(1);
    expect(list.body.data.issues[0]).toMatchObject({
      id: issueId,
      assigneeId,
      status: "in_progress",
    });

    const memberDelete = await member.delete(
      `/api/v1/workspaces/${workspaceId}/issues/${issueId}`,
    );
    expect(memberDelete.status).toBe(403);

    const foreignList = await outsider.get(`/api/v1/workspaces/${workspaceId}/issues`);
    const foreignRead = await outsider.get(
      `/api/v1/workspaces/${workspaceId}/issues/${issueId}`,
    );
    const foreignUpdate = await outsider
      .patch(`/api/v1/workspaces/${workspaceId}/issues/${issueId}`)
      .send({ title: "Intrusion" });
    const foreignDelete = await outsider.delete(
      `/api/v1/workspaces/${workspaceId}/issues/${issueId}`,
    );
    expect(foreignList.status).toBe(404);
    expect(foreignRead.status).toBe(404);
    expect(foreignUpdate.status).toBe(404);
    expect(foreignDelete.status).toBe(404);

    await owner
      .patch(`/api/v1/workspaces/${workspaceId}/issues/${issueId}`)
      .send({ title: "Search fixed" })
      .expect(200);
    await owner.delete(`/api/v1/workspaces/${workspaceId}/issues/${issueId}`).expect(200);
    const missing = await owner.get(`/api/v1/workspaces/${workspaceId}/issues/${issueId}`);
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe("ISSUE_NOT_FOUND");
  });

  it("validates project and assignee workspace membership and ignores client identity fields", async () => {
    const owner = await register("owner@example.com", "Owner");
    const otherOwner = await register("other@example.com", "Other owner");
    const outsider = await register("outsider@example.com", "Outsider");
    const workspaceId = await createWorkspace(owner, "Workspace", "workspace");
    const projectId = await createProject(owner, workspaceId);
    const otherWorkspaceId = await createWorkspace(otherOwner, "Other", "other");
    const foreignProjectId = await createProject(otherOwner, otherWorkspaceId);
    const outsiderId = idSchema.parse((await outsider.get("/api/v1/auth/me")).body.data.user.id);

    const foreignProject = await owner
      .post(`/api/v1/workspaces/${workspaceId}/issues`)
      .send({ projectId: foreignProjectId, title: "Invalid project" });
    expect(foreignProject.status).toBe(404);
    expect(foreignProject.body.error.code).toBe("PROJECT_NOT_FOUND");

    const foreignAssignee = await owner
      .post(`/api/v1/workspaces/${workspaceId}/issues`)
      .send({ projectId, title: "Invalid assignee", assigneeId: outsiderId });
    expect(foreignAssignee.status).toBe(400);
    expect(foreignAssignee.body.error.code).toBe("INVALID_ASSIGNEE");

    const injectedIdentity = await owner
      .post(`/api/v1/workspaces/${workspaceId}/issues`)
      .send({
        projectId,
        title: "Injected identity",
        workspaceId: otherWorkspaceId,
        reporterId: outsiderId,
      });
    expect(injectedIdentity.status).toBe(400);
    expect(injectedIdentity.body.error.code).toBe("VALIDATION_ERROR");

    const invalidUpdate = await owner
      .patch(`/api/v1/workspaces/${workspaceId}/issues/not-an-id`)
      .send({ status: "not-a-status" });
    expect(invalidUpdate.status).toBe(400);
    expect(invalidUpdate.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("supports search, allowlisted sorting, bounded pagination, and unassigned filtering", async () => {
    const owner = await register("owner@example.com", "Owner");
    const workspaceId = await createWorkspace(owner, "Workspace", "workspace");
    const projectId = await createProject(owner, workspaceId);
    for (const title of ["Beta feature", "Alpha bug", "Gamma punctuation"]) {
      await owner
        .post(`/api/v1/workspaces/${workspaceId}/issues`)
        .send({ projectId, title, description: "Search me!" })
        .expect(201);
    }

    const filtered = await owner.get(
      `/api/v1/workspaces/${workspaceId}/issues?search=Search%20me%21&assigneeId=unassigned&sortBy=title&sortOrder=asc&limit=1&page=1`,
    );
    expect(filtered.status).toBe(200);
    expect(filtered.body.data).toMatchObject({ page: 1, limit: 1, total: 3 });
    expect(filtered.body.data.issues).toHaveLength(1);
    expect(filtered.body.data.issues[0].title).toBe("Alpha bug");

    const secondPage = await owner.get(
      `/api/v1/workspaces/${workspaceId}/issues?search=Search%20me%21&assigneeId=unassigned&sortBy=title&sortOrder=asc&limit=1&page=2`,
    );
    expect(secondPage.body.data.issues[0].title).toBe("Beta feature");

    const invalidSort = await owner.get(
      `/api/v1/workspaces/${workspaceId}/issues?sortBy=reporter`,
    );
    const excessiveLimit = await owner.get(
      `/api/v1/workspaces/${workspaceId}/issues?limit=101`,
    );
    const excessivePage = await owner.get(
      `/api/v1/workspaces/${workspaceId}/issues?page=10001`,
    );
    expect(invalidSort.status).toBe(400);
    expect(excessiveLimit.status).toBe(400);
    expect(excessivePage.status).toBe(400);
    expect(invalidSort.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("allows an admin to delete an issue reported by another workspace member", async () => {
    const owner = await register("owner@example.com", "Owner");
    const admin = await register("admin@example.com", "Admin");
    const member = await register("member@example.com", "Member");
    const workspaceId = await createWorkspace(owner, "Workspace", "workspace");
    const projectId = await createProject(owner, workspaceId);
    await addMember(owner, workspaceId, "admin@example.com", "admin");
    await addMember(owner, workspaceId, "member@example.com");
    const issue = await member
      .post(`/api/v1/workspaces/${workspaceId}/issues`)
      .send({ projectId, title: "Member issue" })
      .expect(201);
    const issueId = idSchema.parse(issue.body.data.issue.id);

    await admin.delete(`/api/v1/workspaces/${workspaceId}/issues/${issueId}`).expect(200);
  });
});
