import { Types, type FilterQuery, type SortOrder } from "mongoose";
import { IssueModel, type Issue } from "../../models/Issue.js";
import { ProjectModel } from "../../models/Project.js";
import { UserModel } from "../../models/User.js";
import { WorkspaceMembershipModel } from "../../models/WorkspaceMembership.js";
import { WorkspaceModel } from "../../models/Workspace.js";
import { AppError } from "../../utils/AppError.js";
import type { WorkspaceRole } from "../auth/auth.types.js";
import type {
  CreateIssueInput,
  ListIssuesQuery,
  UpdateIssueInput,
} from "./issue.validation.js";
import { z } from "zod";

const issueStatusSchema = z.enum(["backlog", "todo", "in_progress", "done"]);
const issuePrioritySchema = z.enum(["low", "medium", "high", "urgent"]);

export interface IssueDto {
  id: string;
  workspaceId: string;
  projectId: string;
  reporterId: string;
  assigneeId: string | null;
  title: string;
  description: string;
  status: z.infer<typeof issueStatusSchema>;
  priority: z.infer<typeof issuePrioritySchema>;
}

export interface IssuePage {
  issues: IssueDto[];
  page: number;
  limit: number;
  total: number;
}

function issueNotFound(): AppError {
  return new AppError(404, "ISSUE_NOT_FOUND", "Issue not found");
}

function assigneeNotFound(): AppError {
  return new AppError(400, "INVALID_ASSIGNEE", "Assignee must be an active workspace member");
}

function toIssueDto(issue: {
  _id: Types.ObjectId;
  workspace: Types.ObjectId;
  project: Types.ObjectId;
  reporter: Types.ObjectId;
  assignee?: Types.ObjectId | null;
  title: string;
  description: string;
  status: string;
  priority: string;
}): IssueDto {
  return {
    id: issue._id.toString(),
    workspaceId: issue.workspace.toString(),
    projectId: issue.project.toString(),
    reporterId: issue.reporter.toString(),
    assigneeId: issue.assignee?.toString() ?? null,
    title: issue.title,
    description: issue.description,
    status: issueStatusSchema.parse(issue.status),
    priority: issuePrioritySchema.parse(issue.priority),
  };
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function assertProjectInWorkspace(workspaceId: string, projectId: string): Promise<void> {
  const projectExists = await ProjectModel.exists({
    _id: new Types.ObjectId(projectId),
    workspace: new Types.ObjectId(workspaceId),
  });
  if (!projectExists) {
    throw new AppError(404, "PROJECT_NOT_FOUND", "Project not found in this workspace");
  }
}

async function assertActiveWorkspaceMember(workspaceId: string, userId: string): Promise<void> {
  const workspaceObjectId = new Types.ObjectId(workspaceId);
  const userObjectId = new Types.ObjectId(userId);
  const userExists = await UserModel.exists({ _id: userObjectId });
  if (!userExists) {
    throw assigneeNotFound();
  }

  const isOwner = await WorkspaceModel.exists({
    _id: workspaceObjectId,
    owner: userObjectId,
  });
  if (isOwner) {
    return;
  }

  const membershipExists = await WorkspaceMembershipModel.exists({
    workspace: workspaceObjectId,
    user: userObjectId,
  });
  if (!membershipExists) {
    throw assigneeNotFound();
  }
}

export async function listIssues(
  workspaceId: string,
  query: ListIssuesQuery,
): Promise<IssuePage> {
  const filter: FilterQuery<Issue> = { workspace: new Types.ObjectId(workspaceId) };
  if (query.status) {
    filter.status = query.status;
  }
  if (query.priority) {
    filter.priority = query.priority;
  }
  if (query.projectId) {
    filter.project = new Types.ObjectId(query.projectId);
  }
  if (query.assigneeId) {
    filter.assignee =
      query.assigneeId === "unassigned"
        ? null
        : new Types.ObjectId(query.assigneeId);
  }
  if (query.search) {
    const search = new RegExp(escapeRegex(query.search), "i");
    filter.$or = [{ title: search }, { description: search }];
  }

  const direction: SortOrder = query.sortOrder === "asc" ? 1 : -1;
  const sort: Record<string, SortOrder> = {
    [query.sortBy]: direction,
    _id: direction,
  };
  const [issues, total] = await Promise.all([
    IssueModel.find(filter)
      .sort(sort)
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    IssueModel.countDocuments(filter),
  ]);

  return {
    issues: issues.map(toIssueDto),
    page: query.page,
    limit: query.limit,
    total,
  };
}

export async function getIssue(workspaceId: string, issueId: string): Promise<IssueDto> {
  const issue = await IssueModel.findOne({
    _id: new Types.ObjectId(issueId),
    workspace: new Types.ObjectId(workspaceId),
  }).lean();

  if (!issue) {
    throw issueNotFound();
  }

  return toIssueDto(issue);
}

export async function createIssue(
  workspaceId: string,
  reporterId: string,
  input: CreateIssueInput,
): Promise<IssueDto> {
  await assertProjectInWorkspace(workspaceId, input.projectId);
  if (input.assigneeId) {
    await assertActiveWorkspaceMember(workspaceId, input.assigneeId);
  }

  const issue = await IssueModel.create({
    workspace: new Types.ObjectId(workspaceId),
    project: new Types.ObjectId(input.projectId),
    reporter: new Types.ObjectId(reporterId),
    assignee: input.assigneeId ? new Types.ObjectId(input.assigneeId) : null,
    title: input.title,
    description: input.description,
    status: input.status,
    priority: input.priority,
  });

  return toIssueDto(issue);
}

export async function updateIssue(
  workspaceId: string,
  issueId: string,
  actorId: string,
  actorRole: WorkspaceRole,
  input: UpdateIssueInput,
): Promise<IssueDto> {
  const filter = {
    _id: new Types.ObjectId(issueId),
    workspace: new Types.ObjectId(workspaceId),
  };
  const issue = await IssueModel.findOne(filter).select("reporter").lean();
  if (!issue) {
    throw issueNotFound();
  }

  const updatesAssignee = Object.prototype.hasOwnProperty.call(input, "assigneeId");
  if (updatesAssignee) {
    if (actorRole === "member" && issue.reporter.toString() !== actorId) {
      throw new AppError(403, "FORBIDDEN", "Only admins or the issue reporter can change assignment");
    }
    if (input.assigneeId) {
      await assertActiveWorkspaceMember(workspaceId, input.assigneeId);
    }
  }

  const updates: Partial<Pick<Issue, "title" | "description" | "status" | "priority" | "assignee">> =
    {};
  if (input.title !== undefined) {
    updates.title = input.title;
  }
  if (input.description !== undefined) {
    updates.description = input.description;
  }
  if (input.status !== undefined) {
    updates.status = input.status;
  }
  if (input.priority !== undefined) {
    updates.priority = input.priority;
  }
  if (updatesAssignee) {
    updates.assignee = input.assigneeId ? new Types.ObjectId(input.assigneeId) : null;
  }

  const updatedIssue = await IssueModel.findOneAndUpdate(
    filter,
    { $set: updates },
    { new: true, runValidators: true },
  ).lean();
  if (!updatedIssue) {
    throw issueNotFound();
  }

  return toIssueDto(updatedIssue);
}

export async function deleteIssue(
  workspaceId: string,
  issueId: string,
  actorId: string,
  actorRole: WorkspaceRole,
): Promise<void> {
  const filter = {
    _id: new Types.ObjectId(issueId),
    workspace: new Types.ObjectId(workspaceId),
  };
  const issue = await IssueModel.findOne(filter).select("reporter").lean();
  if (!issue) {
    throw issueNotFound();
  }
  if (actorRole === "member" && issue.reporter.toString() !== actorId) {
    throw new AppError(403, "FORBIDDEN", "Only admins or the issue reporter can delete this issue");
  }

  const result = await IssueModel.deleteOne(filter);
  if (result.deletedCount === 0) {
    throw issueNotFound();
  }
}
