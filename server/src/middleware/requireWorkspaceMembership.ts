import type { Request, RequestHandler } from "express";
import { WorkspaceMembershipModel } from "../models/WorkspaceMembership.js";
import { WorkspaceModel } from "../models/Workspace.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { getAuthIdentity } from "./authenticate.js";
import type { WorkspaceRole } from "../modules/auth/auth.types.js";
import { workspaceIdSchema } from "../modules/workspaces/workspace.validation.js";

function workspaceNotFound(): AppError {
  return new AppError(404, "WORKSPACE_NOT_FOUND", "Workspace not found");
}

export function getWorkspaceAccess(request: Request): {
  workspaceId: string;
  role: WorkspaceRole;
} {
  if (!request.workspaceAccess) {
    throw workspaceNotFound();
  }

  return request.workspaceAccess;
}

export const requireWorkspaceMembership: RequestHandler = asyncHandler(
  async (request, _response, next) => {
    const identity = getAuthIdentity(request);
    const { workspaceId } = workspaceIdSchema.parse(request.params);
    const workspace = await WorkspaceModel.findById(workspaceId).select("owner").lean();

    if (!workspace) {
      throw workspaceNotFound();
    }

    if (workspace.owner.toString() === identity.userId) {
      request.workspaceAccess = { workspaceId, role: "owner" };
      next();
      return;
    }

    const membership = await WorkspaceMembershipModel.findOne({
      workspace: workspaceId,
      user: identity.userId,
    })
      .select("role")
      .lean();

    if (!membership) {
      throw workspaceNotFound();
    }

    request.workspaceAccess = { workspaceId, role: membership.role };
    next();
  },
);

export function requireWorkspaceRole(...roles: WorkspaceRole[]): RequestHandler {
  return (request, _response, next) => {
    const access = getWorkspaceAccess(request);
    if (!roles.includes(access.role)) {
      next(new AppError(403, "FORBIDDEN", "You do not have permission to perform this action"));
      return;
    }

    next();
  };
}
