export type WorkspaceRole = "owner" | "admin" | "member";
export type ProjectStatus = "active" | "archived";

export interface WorkspaceSummary {
  id: string;
  name: string;
  slug: string;
  role: WorkspaceRole;
}

export interface Project {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  status: ProjectStatus;
}

export interface ProjectPage {
  projects: Project[];
  page: number;
  limit: number;
  total: number;
}

export interface ProjectInput {
  name: string;
  description: string;
}

export class ApiClientError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
    readonly code: string,
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function responseData(payload: unknown): unknown {
  if (isRecord(payload) && "data" in payload) {
    return payload.data;
  }

  throw new ApiClientError("The server returned an invalid response", 502, "INVALID_RESPONSE");
}

function parseError(payload: unknown, statusCode: number): ApiClientError {
  if (isRecord(payload) && isRecord(payload.error)) {
    const message =
      typeof payload.error.message === "string"
        ? payload.error.message
        : "The request could not be completed";
    const code = typeof payload.error.code === "string" ? payload.error.code : "API_ERROR";
    return new ApiClientError(message, statusCode, code);
  }

  return new ApiClientError("The request could not be completed", statusCode, "API_ERROR");
}

async function request(path: string, options: RequestInit = {}): Promise<unknown> {
  const headers = new Headers(options.headers);
  if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`/api/v1${path}`, {
    ...options,
    credentials: "include",
    headers,
  });

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new ApiClientError("The server returned an invalid response", 502, "INVALID_RESPONSE");
  }

  if (!response.ok) {
    throw parseError(payload, response.status);
  }

  return responseData(payload);
}

function parseWorkspace(value: unknown): WorkspaceSummary {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.name !== "string" ||
    typeof value.slug !== "string" ||
    (value.role !== "owner" && value.role !== "admin" && value.role !== "member")
  ) {
    throw new ApiClientError("The server returned an invalid workspace", 502, "INVALID_RESPONSE");
  }

  return {
    id: value.id,
    name: value.name,
    slug: value.slug,
    role: value.role,
  };
}

function parseProject(value: unknown): Project {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.workspaceId !== "string" ||
    typeof value.name !== "string" ||
    typeof value.description !== "string" ||
    (value.status !== "active" && value.status !== "archived")
  ) {
    throw new ApiClientError("The server returned an invalid project", 502, "INVALID_RESPONSE");
  }

  return {
    id: value.id,
    workspaceId: value.workspaceId,
    name: value.name,
    description: value.description,
    status: value.status,
  };
}

export async function listWorkspaces(): Promise<WorkspaceSummary[]> {
  const data = await request("/workspaces");
  if (!isRecord(data) || !Array.isArray(data.workspaces)) {
    throw new ApiClientError("The server returned an invalid workspace list", 502, "INVALID_RESPONSE");
  }

  return data.workspaces.map(parseWorkspace);
}

export async function listProjects(
  workspaceId: string,
  page = 1,
  limit = 20,
): Promise<ProjectPage> {
  const query = new URLSearchParams({ page: String(page), limit: String(limit) });
  const data = await request(
    `/workspaces/${encodeURIComponent(workspaceId)}/projects?${query.toString()}`,
  );
  if (
    !isRecord(data) ||
    !Array.isArray(data.projects) ||
    typeof data.page !== "number" ||
    typeof data.limit !== "number" ||
    typeof data.total !== "number"
  ) {
    throw new ApiClientError("The server returned an invalid project list", 502, "INVALID_RESPONSE");
  }

  return {
    projects: data.projects.map(parseProject),
    page: data.page,
    limit: data.limit,
    total: data.total,
  };
}

export async function getProject(workspaceId: string, projectId: string): Promise<Project> {
  const data = await request(
    `/workspaces/${encodeURIComponent(workspaceId)}/projects/${encodeURIComponent(projectId)}`,
  );
  if (!isRecord(data) || !("project" in data)) {
    throw new ApiClientError("The server returned an invalid project", 502, "INVALID_RESPONSE");
  }

  return parseProject(data.project);
}

export async function createProject(
  workspaceId: string,
  input: ProjectInput,
): Promise<Project> {
  const data = await request(`/workspaces/${encodeURIComponent(workspaceId)}/projects`, {
    method: "POST",
    body: JSON.stringify(input),
  });
  if (!isRecord(data) || !("project" in data)) {
    throw new ApiClientError("The server returned an invalid project", 502, "INVALID_RESPONSE");
  }

  return parseProject(data.project);
}

export async function updateProject(
  workspaceId: string,
  projectId: string,
  input: ProjectInput,
): Promise<Project> {
  const data = await request(
    `/workspaces/${encodeURIComponent(workspaceId)}/projects/${encodeURIComponent(projectId)}`,
    { method: "PATCH", body: JSON.stringify(input) },
  );
  if (!isRecord(data) || !("project" in data)) {
    throw new ApiClientError("The server returned an invalid project", 502, "INVALID_RESPONSE");
  }

  return parseProject(data.project);
}

export async function deleteProject(workspaceId: string, projectId: string): Promise<void> {
  const data = await request(
    `/workspaces/${encodeURIComponent(workspaceId)}/projects/${encodeURIComponent(projectId)}`,
    { method: "DELETE" },
  );
  if (!isRecord(data) || data.deleted !== true) {
    throw new ApiClientError("The server returned an invalid delete result", 502, "INVALID_RESPONSE");
  }
}
