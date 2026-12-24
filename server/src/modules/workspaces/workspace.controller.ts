import type { RequestHandler } from "express";
import { getAuthIdentity } from "../../middleware/authenticate.js";
import { getWorkspaceAccess } from "../../middleware/requireWorkspaceMembership.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  addWorkspaceMemberSchema,
  createWorkspaceSchema,
} from "./workspace.validation.js";
import {
  addWorkspaceMember,
  createWorkspace,
  listMyWorkspaces,
  listWorkspaceMembers,
} from "./workspace.service.js";

export const create: RequestHandler = asyncHandler(async (request, response) => {
  const body: unknown = request.body;
  const input = createWorkspaceSchema.parse(body);
  const identity = getAuthIdentity(request);
  const workspace = await createWorkspace(input, identity.userId);

  response.status(201).json({ data: { workspace } });
});

export const listMine: RequestHandler = asyncHandler(async (request, response) => {
  const identity = getAuthIdentity(request);
  const workspaces = await listMyWorkspaces(identity.userId);

  response.status(200).json({ data: { workspaces } });
});

export const listMembers: RequestHandler = asyncHandler(async (request, response) => {
  const access = getWorkspaceAccess(request);
  const members = await listWorkspaceMembers(access.workspaceId);

  response.status(200).json({ data: { members } });
});

export const addMember: RequestHandler = asyncHandler(async (request, response) => {
  const body: unknown = request.body;
  const input = addWorkspaceMemberSchema.parse(body);
  const identity = getAuthIdentity(request);
  const access = getWorkspaceAccess(request);
  const member = await addWorkspaceMember(
    access.workspaceId,
    identity.userId,
    access.role,
    input,
  );

  response.status(201).json({ data: { member } });
});
