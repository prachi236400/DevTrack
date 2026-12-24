export type WorkspaceRole = "owner" | "admin" | "member";

export interface AuthIdentity {
  userId: string;
}

export interface WorkspaceAccess {
  workspaceId: string;
  role: WorkspaceRole;
}

export interface PublicUser {
  id: string;
  email: string;
  displayName: string;
}
