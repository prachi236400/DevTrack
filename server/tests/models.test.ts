import mongoose, { Types } from "mongoose";
import { IssueModel } from "../src/models/Issue.js";
import { ProjectModel } from "../src/models/Project.js";
import { UserModel } from "../src/models/User.js";
import { WorkspaceMembershipModel } from "../src/models/WorkspaceMembership.js";
import { WorkspaceModel } from "../src/models/Workspace.js";

describe("Mongoose models", () => {
  it("enforces required User fields without a database connection", async () => {
    await expect(new UserModel({}).validate()).rejects.toBeInstanceOf(
      mongoose.Error.ValidationError,
    );
  });

  it("provides role and issue defaults", () => {
    const workspaceId = new Types.ObjectId();
    const userId = new Types.ObjectId();
    const projectId = new Types.ObjectId();
    const membership = new WorkspaceMembershipModel({ workspace: workspaceId, user: userId });
    const issue = new IssueModel({
      workspace: workspaceId,
      project: projectId,
      reporter: userId,
      title: "First issue",
    });

    expect(membership.role).toBe("member");
    expect(issue.status).toBe("todo");
    expect(issue.priority).toBe("medium");
    expect(issue.assignee).toBeNull();
  });

  it("defines unique keys, query indexes, and references", () => {
    expect(
      UserModel.schema
        .indexes()
        .some(([keys, options]) => keys.email === 1 && options.unique === true),
    ).toBe(true);
    expect(
      WorkspaceMembershipModel.schema
        .indexes()
        .some(
          ([keys, options]) =>
            keys.workspace === 1 && keys.user === 1 && options.unique === true,
        ),
    ).toBe(true);
    expect(
      IssueModel.schema
        .indexes()
        .some(([keys]) => keys.workspace === 1 && keys.status === 1 && keys.createdAt === -1),
    ).toBe(true);
    expect(WorkspaceModel.schema.path("owner")?.options.ref).toBe("User");
    expect(ProjectModel.schema.path("workspace")?.options.ref).toBe("Workspace");
    expect(IssueModel.schema.path("project")?.options.ref).toBe("Project");
    expect(IssueModel.schema.path("assignee")?.options.ref).toBe("User");
  });
});
