import { apiRequest, ApiClientError, isRecord } from "../../lib/apiClient";
import type { WorkspaceRole } from "../projects/projectsApi";

export type IssueStatus = "backlog" | "todo" | "in_progress" | "done";
export type IssuePriority = "low" | "medium" | "high" | "urgent";
export type IssueSortField = "createdAt" | "updatedAt" | "title" | "status" | "priority";

export interface Issue {
  id: string;
  workspaceId: string;
  projectId: string;
  reporterId: string;
  assigneeId: string | null;
  title: string;
  description: string;
  status: IssueStatus;
  priority: IssuePriority;
}

export interface IssuePage {
  issues: Issue[];
  page: number;
  limit: number;
  total: number;
}

export interface IssueFilters {
  page?: number;
  limit?: number;
  status?: IssueStatus;
  priority?: IssuePriority;
  projectId?: string;
  assigneeId?: string;
  search?: string;
  sortBy?: IssueSortField;
  sortOrder?: "asc" | "desc";
}

export interface IssueInput {
  projectId: string;
  title: string;
  description: string;
  status: IssueStatus;
  priority: IssuePriority;
  assigneeId: string | null;
}

export type IssueUpdate = Partial<Omit<IssueInput, "projectId">>;

export interface WorkspaceMember {
  id: string;
  email: string;
  displayName: string;
  role: WorkspaceRole;
}

function parseIssue(value: unknown): Issue {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.workspaceId !== "string" ||
    typeof value.projectId !== "string" ||
    typeof value.reporterId !== "string" ||
    (typeof value.assigneeId !== "string" && value.assigneeId !== null) ||
    typeof value.title !== "string" ||
    typeof value.description !== "string" ||
    !isIssueStatus(value.status) ||
    !isIssuePriority(value.priority)
  ) {
    throw new ApiClientError("The server returned an invalid issue", 502, "INVALID_RESPONSE");
  }

  return {
    id: value.id,
    workspaceId: value.workspaceId,
    projectId: value.projectId,
    reporterId: value.reporterId,
    assigneeId: value.assigneeId,
    title: value.title,
    description: value.description,
    status: value.status,
    priority: value.priority,
  };
}

function isIssueStatus(value: unknown): value is IssueStatus {
  return value === "backlog" || value === "todo" || value === "in_progress" || value === "done";
}

function isIssuePriority(value: unknown): value is IssuePriority {
  return value === "low" || value === "medium" || value === "high" || value === "urgent";
}

export async function listWorkspaceMembers(workspaceId: string): Promise<WorkspaceMember[]> {
  const data = await apiRequest(
    `/workspaces/${encodeURIComponent(workspaceId)}/members`,
  );
  if (!isRecord(data) || !Array.isArray(data.members)) {
    throw new ApiClientError("The server returned an invalid member list", 502, "INVALID_RESPONSE");
  }

  return data.members.map((member: unknown) => {
    if (
      !isRecord(member) ||
      typeof member.id !== "string" ||
      typeof member.email !== "string" ||
      typeof member.displayName !== "string" ||
      (member.role !== "owner" && member.role !== "admin" && member.role !== "member")
    ) {
      throw new ApiClientError("The server returned an invalid member", 502, "INVALID_RESPONSE");
    }

    return {
      id: member.id,
      email: member.email,
      displayName: member.displayName,
      role: member.role,
    };
  });
}

function parseIssuePage(data: unknown): IssuePage {
  if (
    !isRecord(data) ||
    !Array.isArray(data.issues) ||
    typeof data.page !== "number" ||
    typeof data.limit !== "number" ||
    typeof data.total !== "number"
  ) {
    throw new ApiClientError("The server returned an invalid issue list", 502, "INVALID_RESPONSE");
  }

  return {
    issues: data.issues.map(parseIssue),
    page: data.page,
    limit: data.limit,
    total: data.total,
  };
}

export async function listIssues(
  workspaceId: string,
  filters: IssueFilters = {},
): Promise<IssuePage> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== "") {
      query.set(key, String(value));
    }
  }
  const search = query.size > 0 ? `?${query.toString()}` : "";
  const data = await apiRequest(
    `/workspaces/${encodeURIComponent(workspaceId)}/issues${search}`,
  );
  return parseIssuePage(data);
}

export async function createIssue(workspaceId: string, input: IssueInput): Promise<Issue> {
  const data = await apiRequest(`/workspaces/${encodeURIComponent(workspaceId)}/issues`, {
    method: "POST",
    body: JSON.stringify(input),
  });
  if (!isRecord(data) || !("issue" in data)) {
    throw new ApiClientError("The server returned an invalid issue", 502, "INVALID_RESPONSE");
  }

  return parseIssue(data.issue);
}

export async function updateIssue(
  workspaceId: string,
  issueId: string,
  input: IssueUpdate,
): Promise<Issue> {
  const data = await apiRequest(
    `/workspaces/${encodeURIComponent(workspaceId)}/issues/${encodeURIComponent(issueId)}`,
    { method: "PATCH", body: JSON.stringify(input) },
  );
  if (!isRecord(data) || !("issue" in data)) {
    throw new ApiClientError("The server returned an invalid issue", 502, "INVALID_RESPONSE");
  }

  return parseIssue(data.issue);
}

export async function deleteIssue(workspaceId: string, issueId: string): Promise<void> {
  const data = await apiRequest(
    `/workspaces/${encodeURIComponent(workspaceId)}/issues/${encodeURIComponent(issueId)}`,
    { method: "DELETE" },
  );
  if (!isRecord(data) || data.deleted !== true) {
    throw new ApiClientError("The server returned an invalid delete result", 502, "INVALID_RESPONSE");
  }
}
