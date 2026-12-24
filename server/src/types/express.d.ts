import type { AuthIdentity, WorkspaceAccess } from "../modules/auth/auth.types.js";

declare global {
  namespace Express {
    interface Request {
      auth?: AuthIdentity;
      workspaceAccess?: WorkspaceAccess;
    }
  }
}

export {};
