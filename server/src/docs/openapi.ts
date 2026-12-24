interface OpenApiSchema {
  $ref?: string;
  type?: "array" | "boolean" | "integer" | "number" | "object" | "string";
  format?: string;
  description?: string;
  nullable?: boolean;
  enum?: readonly (string | number | boolean)[];
  default?: string | number | boolean;
  minimum?: number;
  maximum?: number;
  minProperties?: number;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  required?: string[];
  properties?: Record<string, OpenApiSchema>;
  items?: OpenApiSchema;
  oneOf?: OpenApiSchema[];
  additionalProperties?: boolean | OpenApiSchema;
}

interface OpenApiResponse {
  description: string;
  headers?: Record<string, { description: string; schema: OpenApiSchema }>;
  content?: Record<string, { schema: OpenApiSchema }>;
}

interface OpenApiParameter {
  name: string;
  in: "path" | "query";
  required?: boolean;
  description?: string;
  schema: OpenApiSchema;
}

interface OpenApiOperation {
  tags: string[];
  summary: string;
  description?: string;
  operationId: string;
  security?: Array<Record<string, string[]>>;
  parameters?: OpenApiParameter[];
  requestBody?: {
    required: boolean;
    content: Record<string, { schema: OpenApiSchema }>;
  };
  responses: Record<string, OpenApiResponse>;
}

interface OpenApiPathItem {
  get?: OpenApiOperation;
  post?: OpenApiOperation;
  patch?: OpenApiOperation;
  delete?: OpenApiOperation;
}

interface OpenApiDocument {
  openapi: "3.0.3";
  info: { title: string; version: string; description: string };
  servers: Array<{ url: string; description: string }>;
  tags: Array<{ name: string; description: string }>;
  paths: Record<string, OpenApiPathItem>;
  components: {
    securitySchemes: Record<
      string,
      { type: "apiKey"; in: "cookie"; name: string; description: string }
    >;
    schemas: Record<string, OpenApiSchema>;
  };
}

const ref = (name: string): OpenApiSchema => ({ $ref: `#/components/schemas/${name}` });
const json = (schema: OpenApiSchema): OpenApiResponse => ({
  description: "Successful response",
  content: { "application/json": { schema } },
});
const error = (description: string): OpenApiResponse => ({
  description,
  content: { "application/json": { schema: ref("ErrorResponse") } },
});
const cookieIssued = {
  "Set-Cookie": {
    description:
      "HttpOnly authentication cookie; SameSite=Lax, Secure in production, and expires with the one-hour access token.",
    schema: { type: "string" } satisfies OpenApiSchema,
  },
};
const cookieCleared = {
  "Set-Cookie": {
    description: "Expires and clears the HttpOnly authentication cookie.",
    schema: { type: "string" } satisfies OpenApiSchema,
  },
};
const cookieSecurity = [{ cookieAuth: [] }];
const authParameter: OpenApiParameter = {
  name: "workspaceId",
  in: "path",
  required: true,
  schema: { type: "string", pattern: "^[a-fA-F0-9]{24}$" },
};
const projectParameter: OpenApiParameter = {
  name: "projectId",
  in: "path",
  required: true,
  schema: { type: "string", pattern: "^[a-fA-F0-9]{24}$" },
};
const issueParameter: OpenApiParameter = {
  name: "issueId",
  in: "path",
  required: true,
  schema: { type: "string", pattern: "^[a-fA-F0-9]{24}$" },
};
const issueQueryParameters: OpenApiParameter[] = [
  { name: "page", in: "query", schema: { type: "integer", minimum: 1, maximum: 10_000, default: 1 } },
  { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 20 } },
  {
    name: "status",
    in: "query",
    schema: { type: "string", enum: ["backlog", "todo", "in_progress", "done"] },
  },
  {
    name: "priority",
    in: "query",
    schema: { type: "string", enum: ["low", "medium", "high", "urgent"] },
  },
  { name: "projectId", in: "query", schema: { type: "string", pattern: "^[a-fA-F0-9]{24}$" } },
  {
    name: "assigneeId",
    in: "query",
    description: "Workspace member ID or the literal `unassigned`.",
    schema: {
      oneOf: [
        { type: "string", pattern: "^[a-fA-F0-9]{24}$" },
        { type: "string", enum: ["unassigned"] },
      ],
    },
  },
  { name: "search", in: "query", schema: { type: "string", minLength: 1, maxLength: 100 } },
  {
    name: "sortBy",
    in: "query",
    schema: {
      type: "string",
      enum: ["createdAt", "updatedAt", "title", "status", "priority"],
      default: "createdAt",
    },
  },
  {
    name: "sortOrder",
    in: "query",
    schema: { type: "string", enum: ["asc", "desc"], default: "desc" },
  },
];

export const openApiDocument: OpenApiDocument = {
  openapi: "3.0.3",
  info: {
    title: "DevTrack API",
    version: "1.0.0",
    description:
      "Workspace-scoped project and issue management API. Authentication is established by register/login and stored in an HttpOnly cookie.",
  },
  servers: [{ url: "/api/v1", description: "Version 1 API" }],
  tags: [
    { name: "Health", description: "Service health check" },
    { name: "Authentication", description: "Account and session operations" },
    { name: "Workspaces", description: "Workspace and membership operations" },
    { name: "Projects", description: "Workspace-scoped project operations" },
    { name: "Issues", description: "Workspace-scoped issue operations" },
    { name: "Dashboard", description: "Workspace-scoped issue statistics" },
  ],
  paths: {
    "/health": {
      get: {
        tags: ["Health"],
        summary: "Check API health",
        operationId: "getHealth",
        responses: {
          "200": json(ref("HealthResponse")),
          "500": error("Unexpected server error"),
        },
      },
    },
    "/auth/register": {
      post: {
        tags: ["Authentication"],
        summary: "Register an account",
        operationId: "register",
        requestBody: {
          required: true,
          content: { "application/json": { schema: ref("RegisterRequest") } },
        },
        responses: {
          "201": { ...json(ref("AuthResponse")), headers: cookieIssued },
          "400": error("Invalid request body"),
          "409": error("Email is already registered"),
          "500": error("Unexpected server error"),
        },
      },
    },
    "/auth/login": {
      post: {
        tags: ["Authentication"],
        summary: "Log in",
        operationId: "login",
        description: "Invalid email and password combinations return the same generic error.",
        requestBody: {
          required: true,
          content: { "application/json": { schema: ref("LoginRequest") } },
        },
        responses: {
          "200": { ...json(ref("AuthResponse")), headers: cookieIssued },
          "400": error("Invalid request body"),
          "401": error("Invalid credentials"),
          "500": error("Unexpected server error"),
        },
      },
    },
    "/auth/logout": {
      post: {
        tags: ["Authentication"],
        summary: "Log out",
        operationId: "logout",
        description: "Clears the authentication cookie; the endpoint does not require authentication.",
        responses: {
          "200": { ...json(ref("LogoutResponse")), headers: cookieCleared },
          "500": error("Unexpected server error"),
        },
      },
    },
    "/auth/me": {
      get: {
        tags: ["Authentication"],
        summary: "Get the current user",
        operationId: "getCurrentUser",
        security: cookieSecurity,
        responses: {
          "200": json(ref("CurrentUserResponse")),
          "401": error("Authentication required"),
          "500": error("Unexpected server error"),
        },
      },
    },
    "/workspaces": {
      get: {
        tags: ["Workspaces"],
        summary: "List the current user's workspaces",
        operationId: "listWorkspaces",
        security: cookieSecurity,
        responses: {
          "200": json(ref("WorkspaceListResponse")),
          "401": error("Authentication required"),
          "500": error("Unexpected server error"),
        },
      },
      post: {
        tags: ["Workspaces"],
        summary: "Create a workspace",
        operationId: "createWorkspace",
        security: cookieSecurity,
        requestBody: {
          required: true,
          content: { "application/json": { schema: ref("CreateWorkspaceRequest") } },
        },
        responses: {
          "201": json(ref("WorkspaceResponse")),
          "400": error("Invalid request body"),
          "401": error("Authentication required"),
          "409": error("Workspace slug already exists"),
          "500": error("Unexpected server error"),
        },
      },
    },
    "/workspaces/{workspaceId}/members": {
      get: {
        tags: ["Workspaces"],
        summary: "List workspace members",
        operationId: "listWorkspaceMembers",
        security: cookieSecurity,
        parameters: [authParameter],
        description: "Available to any authenticated owner, admin, or member of the workspace.",
        responses: {
          "200": json(ref("WorkspaceMembersResponse")),
          "400": error("Invalid workspace ID"),
          "401": error("Authentication required"),
          "404": error("Workspace not found or caller is not a member"),
          "500": error("Unexpected server error"),
        },
      },
      post: {
        tags: ["Workspaces"],
        summary: "Add a registered user to a workspace",
        operationId: "addWorkspaceMember",
        security: cookieSecurity,
        parameters: [authParameter],
        description:
          "Owners and admins may add members. Only owners may grant the admin role. Users must already be registered, and callers cannot change their own role.",
        requestBody: {
          required: true,
          content: { "application/json": { schema: ref("AddWorkspaceMemberRequest") } },
        },
        responses: {
          "201": json(ref("WorkspaceMemberResponse")),
          "400": error("Invalid request body"),
          "401": error("Authentication required"),
          "403": error("Insufficient role"),
          "404": error("Workspace or registered user not found"),
          "409": error("User is already a workspace member"),
          "500": error("Unexpected server error"),
        },
      },
    },
    "/workspaces/{workspaceId}/projects": {
      get: {
        tags: ["Projects"],
        summary: "List workspace projects",
        operationId: "listProjects",
        security: cookieSecurity,
        parameters: [
          authParameter,
          { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 20 } },
        ],
        description:
          "Available to any authenticated workspace member. Unknown query parameters are rejected.",
        responses: {
          "200": json(ref("ProjectPageResponse")),
          "400": error("Invalid workspace ID or query"),
          "401": error("Authentication required"),
          "404": error("Workspace not found or caller is not a member"),
          "500": error("Unexpected server error"),
        },
      },
      post: {
        tags: ["Projects"],
        summary: "Create a project",
        operationId: "createProject",
        security: cookieSecurity,
        parameters: [authParameter],
        description: "Restricted to workspace owners and admins.",
        requestBody: {
          required: true,
          content: { "application/json": { schema: ref("CreateProjectRequest") } },
        },
        responses: {
          "201": json(ref("ProjectResponse")),
          "400": error("Invalid workspace ID or request body"),
          "401": error("Authentication required"),
          "403": error("Only workspace owners and admins may create projects"),
          "404": error("Workspace not found or caller is not a member"),
          "409": error("A project with the same workspace name exists"),
          "500": error("Unexpected server error"),
        },
      },
    },
    "/workspaces/{workspaceId}/projects/{projectId}": {
      get: {
        tags: ["Projects"],
        summary: "Get a project",
        operationId: "getProject",
        security: cookieSecurity,
        parameters: [authParameter, projectParameter],
        responses: {
          "200": json(ref("ProjectResponse")),
          "400": error("Invalid project or workspace ID"),
          "401": error("Authentication required"),
          "404": error("Workspace or project not found"),
          "500": error("Unexpected server error"),
        },
      },
      patch: {
        tags: ["Projects"],
        summary: "Update a project",
        operationId: "updateProject",
        security: cookieSecurity,
        parameters: [authParameter, projectParameter],
        description: "Restricted to workspace owners and admins.",
        requestBody: {
          required: true,
          content: { "application/json": { schema: ref("UpdateProjectRequest") } },
        },
        responses: {
          "200": json(ref("ProjectResponse")),
          "400": error("Invalid project or workspace ID, or request body"),
          "401": error("Authentication required"),
          "403": error("Only workspace owners and admins may update projects"),
          "404": error("Workspace or project not found"),
          "500": error("Unexpected server error"),
        },
      },
      delete: {
        tags: ["Projects"],
        summary: "Delete a project",
        operationId: "deleteProject",
        security: cookieSecurity,
        parameters: [authParameter, projectParameter],
        description: "Restricted to workspace owners and admins.",
        responses: {
          "200": json(ref("DeleteResponse")),
          "400": error("Invalid project or workspace ID"),
          "401": error("Authentication required"),
          "403": error("Only workspace owners and admins may delete projects"),
          "404": error("Workspace or project not found"),
          "500": error("Unexpected server error"),
        },
      },
    },
    "/workspaces/{workspaceId}/issues": {
      get: {
        tags: ["Issues"],
        summary: "List and filter issues",
        operationId: "listIssues",
        security: cookieSecurity,
        parameters: [authParameter, ...issueQueryParameters],
        description:
          "Available to any authenticated workspace member; results are workspace-scoped. Unknown query parameters are rejected.",
        responses: {
          "200": json(ref("IssuePageResponse")),
          "400": error("Invalid workspace ID or query parameter"),
          "401": error("Authentication required"),
          "404": error("Workspace not found or caller is not a member"),
          "500": error("Unexpected server error"),
        },
      },
      post: {
        tags: ["Issues"],
        summary: "Create an issue",
        operationId: "createIssue",
        security: cookieSecurity,
        parameters: [authParameter],
        description:
          "Any workspace member may create an issue. Reporter and workspace are derived by the server; the referenced project and optional assignee must belong to the workspace.",
        requestBody: {
          required: true,
          content: { "application/json": { schema: ref("CreateIssueRequest") } },
        },
        responses: {
          "201": json(ref("IssueResponse")),
          "400": error("Invalid request, or assignee is not an active workspace member"),
          "401": error("Authentication required"),
          "404": error("Workspace, project, or caller membership not found"),
          "500": error("Unexpected server error"),
        },
      },
    },
    "/workspaces/{workspaceId}/issues/{issueId}": {
      get: {
        tags: ["Issues"],
        summary: "Get an issue",
        operationId: "getIssue",
        security: cookieSecurity,
        parameters: [authParameter, issueParameter],
        responses: {
          "200": json(ref("IssueResponse")),
          "400": error("Invalid issue or workspace ID"),
          "401": error("Authentication required"),
          "404": error("Workspace or issue not found"),
          "500": error("Unexpected server error"),
        },
      },
      patch: {
        tags: ["Issues"],
        summary: "Update an issue",
        operationId: "updateIssue",
        security: cookieSecurity,
        parameters: [authParameter, issueParameter],
        description:
          "Workspace members may update ordinary issue fields. Only owners/admins or the issue reporter may change assignment. Ownership and workspace references cannot be changed.",
        requestBody: {
          required: true,
          content: { "application/json": { schema: ref("UpdateIssueRequest") } },
        },
        responses: {
          "200": json(ref("IssueResponse")),
          "400": error("Invalid issue ID or request body"),
          "401": error("Authentication required"),
          "403": error("Caller may not change this issue's assignment"),
          "404": error("Workspace or issue not found"),
          "500": error("Unexpected server error"),
        },
      },
      delete: {
        tags: ["Issues"],
        summary: "Delete an issue",
        operationId: "deleteIssue",
        security: cookieSecurity,
        parameters: [authParameter, issueParameter],
        description: "Only workspace owners/admins or the issue reporter may delete the issue.",
        responses: {
          "200": json(ref("DeleteResponse")),
          "400": error("Invalid issue or workspace ID"),
          "401": error("Authentication required"),
          "403": error("Caller may not delete this issue"),
          "404": error("Workspace or issue not found"),
          "500": error("Unexpected server error"),
        },
      },
    },
    "/workspaces/{workspaceId}/dashboard": {
      get: {
        tags: ["Dashboard"],
        summary: "Get workspace dashboard statistics",
        operationId: "getWorkspaceDashboard",
        security: cookieSecurity,
        parameters: [authParameter],
        description:
          "Available to any authenticated workspace member. All totals and category counts are computed only from issues in this workspace.",
        responses: {
          "200": json(ref("DashboardResponse")),
          "400": error("Invalid workspace ID"),
          "401": error("Authentication required"),
          "404": error("Workspace not found or caller is not a member"),
          "500": error("Unexpected server error"),
        },
      },
    },
  },
  components: {
    securitySchemes: {
      cookieAuth: {
        type: "apiKey",
        in: "cookie",
        name: "devtrack_access_token",
        description:
          "HttpOnly, SameSite=Lax cookie set by registration or login. Secure is enabled in production. Its expiry matches the one-hour JWT; Swagger UI uses the browser-managed cookie rather than exposing a token.",
      },
    },
    schemas: {
      ErrorResponse: {
        type: "object",
        required: ["success", "error"],
        properties: {
          success: { type: "boolean", enum: [false] },
          error: {
            type: "object",
            required: ["code", "message"],
            properties: {
              code: { type: "string" },
              message: { type: "string" },
              details: { type: "object", additionalProperties: true },
            },
          },
        },
      },
      HealthResponse: {
        type: "object",
        required: ["status"],
        properties: { status: { type: "string", enum: ["ok"] } },
      },
      PublicUser: {
        type: "object",
        required: ["id", "email", "displayName"],
        properties: {
          id: { type: "string", pattern: "^[a-fA-F0-9]{24}$" },
          email: { type: "string", format: "email" },
          displayName: { type: "string" },
        },
      },
      Workspace: {
        type: "object",
        required: ["id", "name", "slug", "role"],
        properties: {
          id: { type: "string", pattern: "^[a-fA-F0-9]{24}$" },
          name: { type: "string", maxLength: 100 },
          slug: { type: "string", pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$" },
          role: { type: "string", enum: ["owner", "admin", "member"] },
        },
      },
      WorkspaceMember: {
        type: "object",
        required: ["id", "email", "displayName", "role", "joinedAt"],
        properties: {
          id: { type: "string", pattern: "^[a-fA-F0-9]{24}$" },
          email: { type: "string", format: "email" },
          displayName: { type: "string" },
          role: { type: "string", enum: ["owner", "admin", "member"] },
          joinedAt: { type: "string", format: "date-time" },
        },
      },
      Project: {
        type: "object",
        required: ["id", "workspaceId", "name", "description", "status"],
        properties: {
          id: { type: "string", pattern: "^[a-fA-F0-9]{24}$" },
          workspaceId: { type: "string", pattern: "^[a-fA-F0-9]{24}$" },
          name: { type: "string", minLength: 1, maxLength: 120 },
          description: { type: "string", maxLength: 5000 },
          status: { type: "string", enum: ["active", "archived"] },
        },
      },
      Issue: {
        type: "object",
        required: [
          "id",
          "workspaceId",
          "projectId",
          "reporterId",
          "assigneeId",
          "title",
          "description",
          "status",
          "priority",
        ],
        properties: {
          id: { type: "string", pattern: "^[a-fA-F0-9]{24}$" },
          workspaceId: { type: "string", pattern: "^[a-fA-F0-9]{24}$" },
          projectId: { type: "string", pattern: "^[a-fA-F0-9]{24}$" },
          reporterId: { type: "string", pattern: "^[a-fA-F0-9]{24}$" },
          assigneeId: { type: "string", pattern: "^[a-fA-F0-9]{24}$", nullable: true },
          title: { type: "string", minLength: 1, maxLength: 200 },
          description: { type: "string", maxLength: 10000 },
          status: { type: "string", enum: ["backlog", "todo", "in_progress", "done"] },
          priority: { type: "string", enum: ["low", "medium", "high", "urgent"] },
        },
      },
      DashboardStatistics: {
        type: "object",
        required: [
          "totalIssues",
          "statusCounts",
          "priorityCounts",
          "assignedIssues",
          "unassignedIssues",
        ],
        properties: {
          totalIssues: { type: "integer", minimum: 0 },
          statusCounts: {
            type: "object",
            required: ["backlog", "todo", "in_progress", "done"],
            properties: {
              backlog: { type: "integer", minimum: 0 },
              todo: { type: "integer", minimum: 0 },
              in_progress: { type: "integer", minimum: 0 },
              done: { type: "integer", minimum: 0 },
            },
          },
          priorityCounts: {
            type: "object",
            required: ["low", "medium", "high", "urgent"],
            properties: {
              low: { type: "integer", minimum: 0 },
              medium: { type: "integer", minimum: 0 },
              high: { type: "integer", minimum: 0 },
              urgent: { type: "integer", minimum: 0 },
            },
          },
          assignedIssues: { type: "integer", minimum: 0 },
          unassignedIssues: { type: "integer", minimum: 0 },
        },
      },
      RegisterRequest: {
        type: "object",
        additionalProperties: false,
        required: ["email", "displayName", "password"],
        properties: {
          email: { type: "string", format: "email", maxLength: 254, description: "Trimmed and lowercased." },
          displayName: { type: "string", minLength: 1, maxLength: 80, description: "Trimmed before validation." },
          password: {
            type: "string",
            minLength: 12,
            maxLength: 72,
            description: "At most 72 UTF-8 bytes.",
          },
        },
      },
      LoginRequest: {
        type: "object",
        additionalProperties: false,
        required: ["email", "password"],
        properties: {
          email: { type: "string", format: "email", maxLength: 254, description: "Trimmed and lowercased." },
          password: {
            type: "string",
            minLength: 1,
            maxLength: 72,
            description: "At most 72 UTF-8 bytes.",
          },
        },
      },
      CreateWorkspaceRequest: {
        type: "object",
        additionalProperties: false,
        required: ["name", "slug"],
        properties: {
          name: { type: "string", minLength: 1, maxLength: 100, description: "Trimmed before validation." },
          slug: {
            type: "string",
            minLength: 1,
            description: "Trimmed and lowercased; the normalized value must match lowercase letters, digits, and hyphens.",
          },
        },
      },
      AddWorkspaceMemberRequest: {
        type: "object",
        additionalProperties: false,
        required: ["email"],
        properties: {
          email: { type: "string", format: "email", maxLength: 254, description: "Trimmed and lowercased." },
          role: { type: "string", enum: ["admin", "member"], default: "member" },
        },
      },
      CreateProjectRequest: {
        type: "object",
        additionalProperties: false,
        required: ["name"],
        properties: {
          name: { type: "string", minLength: 1, maxLength: 120, description: "Trimmed before validation." },
          description: { type: "string", maxLength: 5000, default: "", description: "Trimmed before validation." },
        },
      },
      UpdateProjectRequest: {
        type: "object",
        additionalProperties: false,
        minProperties: 1,
        properties: {
          name: { type: "string", minLength: 1, maxLength: 120, description: "Trimmed before validation." },
          description: { type: "string", maxLength: 5000, description: "Trimmed before validation." },
          status: { type: "string", enum: ["active", "archived"] },
        },
      },
      CreateIssueRequest: {
        type: "object",
        additionalProperties: false,
        required: ["projectId", "title"],
        properties: {
          projectId: { type: "string", pattern: "^[a-fA-F0-9]{24}$" },
          title: { type: "string", minLength: 1, maxLength: 200, description: "Trimmed before validation." },
          description: { type: "string", maxLength: 10000, default: "", description: "Trimmed before validation." },
          status: { type: "string", enum: ["backlog", "todo", "in_progress", "done"], default: "todo" },
          priority: { type: "string", enum: ["low", "medium", "high", "urgent"], default: "medium" },
          assigneeId: { type: "string", pattern: "^[a-fA-F0-9]{24}$", nullable: true },
        },
      },
      UpdateIssueRequest: {
        type: "object",
        additionalProperties: false,
        minProperties: 1,
        properties: {
          title: { type: "string", minLength: 1, maxLength: 200, description: "Trimmed before validation." },
          description: { type: "string", maxLength: 10000, description: "Trimmed before validation." },
          status: { type: "string", enum: ["backlog", "todo", "in_progress", "done"] },
          priority: { type: "string", enum: ["low", "medium", "high", "urgent"] },
          assigneeId: { type: "string", pattern: "^[a-fA-F0-9]{24}$", nullable: true },
        },
      },
      AuthResponse: {
        type: "object",
        required: ["data"],
        properties: { data: { type: "object", required: ["user"], properties: { user: ref("PublicUser") } } },
      },
      CurrentUserResponse: {
        type: "object",
        required: ["data"],
        properties: { data: { type: "object", required: ["user"], properties: { user: ref("PublicUser") } } },
      },
      LogoutResponse: {
        type: "object",
        required: ["data"],
        properties: { data: { type: "object", required: ["loggedOut"], properties: { loggedOut: { type: "boolean", enum: [true] } } } },
      },
      WorkspaceListResponse: {
        type: "object",
        required: ["data"],
        properties: { data: { type: "object", required: ["workspaces"], properties: { workspaces: { type: "array", items: ref("Workspace") } } } },
      },
      WorkspaceResponse: {
        type: "object",
        required: ["data"],
        properties: { data: { type: "object", required: ["workspace"], properties: { workspace: ref("Workspace") } } },
      },
      WorkspaceMembersResponse: {
        type: "object",
        required: ["data"],
        properties: { data: { type: "object", required: ["members"], properties: { members: { type: "array", items: ref("WorkspaceMember") } } } },
      },
      WorkspaceMemberResponse: {
        type: "object",
        required: ["data"],
        properties: { data: { type: "object", required: ["member"], properties: { member: ref("WorkspaceMember") } } },
      },
      ProjectResponse: {
        type: "object",
        required: ["data"],
        properties: { data: { type: "object", required: ["project"], properties: { project: ref("Project") } } },
      },
      ProjectPageResponse: {
        type: "object",
        required: ["data"],
        properties: {
          data: {
            type: "object",
            required: ["projects", "page", "limit", "total"],
            properties: {
              projects: { type: "array", items: ref("Project") },
              page: { type: "integer", minimum: 1 },
              limit: { type: "integer", minimum: 1, maximum: 100 },
              total: { type: "integer", minimum: 0 },
            },
          },
        },
      },
      IssueResponse: {
        type: "object",
        required: ["data"],
        properties: { data: { type: "object", required: ["issue"], properties: { issue: ref("Issue") } } },
      },
      IssuePageResponse: {
        type: "object",
        required: ["data"],
        properties: {
          data: {
            type: "object",
            required: ["issues", "page", "limit", "total"],
            properties: {
              issues: { type: "array", items: ref("Issue") },
              page: { type: "integer", minimum: 1, maximum: 10000 },
              limit: { type: "integer", minimum: 1, maximum: 100 },
              total: { type: "integer", minimum: 0 },
            },
          },
        },
      },
      DashboardResponse: {
        type: "object",
        required: ["data"],
        properties: {
          data: {
            type: "object",
            required: ["dashboard"],
            properties: { dashboard: ref("DashboardStatistics") },
          },
        },
      },
      DeleteResponse: {
        type: "object",
        required: ["data"],
        properties: { data: { type: "object", required: ["deleted"], properties: { deleted: { type: "boolean", enum: [true] } } } },
      },
    },
  },
};
