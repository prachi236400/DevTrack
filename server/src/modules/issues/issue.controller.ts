import type { RequestHandler } from "express";
import { getAuthIdentity } from "../../middleware/authenticate.js";
import { getWorkspaceAccess } from "../../middleware/requireWorkspaceMembership.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  createIssueSchema,
  issueParamsSchema,
  issueWorkspaceParamsSchema,
  listIssuesQuerySchema,
  updateIssueSchema,
} from "./issue.validation.js";
import {
  createIssue,
  deleteIssue,
  getIssue,
  listIssues,
  updateIssue,
} from "./issue.service.js";

export const list: RequestHandler = asyncHandler(async (request, response) => {
  const params: unknown = request.params;
  const query: unknown = request.query;
  issueWorkspaceParamsSchema.parse(params);
  const access = getWorkspaceAccess(request);
  const filters = listIssuesQuerySchema.parse(query);
  const page = await listIssues(access.workspaceId, filters);

  response.status(200).json({ data: page });
});

export const read: RequestHandler = asyncHandler(async (request, response) => {
  const params: unknown = request.params;
  const { issueId } = issueParamsSchema.parse(params);
  const access = getWorkspaceAccess(request);
  const issue = await getIssue(access.workspaceId, issueId);

  response.status(200).json({ data: { issue } });
});

export const create: RequestHandler = asyncHandler(async (request, response) => {
  const params: unknown = request.params;
  const body: unknown = request.body;
  issueWorkspaceParamsSchema.parse(params);
  const input = createIssueSchema.parse(body);
  const identity = getAuthIdentity(request);
  const access = getWorkspaceAccess(request);
  const issue = await createIssue(access.workspaceId, identity.userId, input);

  response.status(201).json({ data: { issue } });
});

export const update: RequestHandler = asyncHandler(async (request, response) => {
  const params: unknown = request.params;
  const body: unknown = request.body;
  const { issueId } = issueParamsSchema.parse(params);
  const identity = getAuthIdentity(request);
  const access = getWorkspaceAccess(request);
  const input = updateIssueSchema.parse(body);
  const issue = await updateIssue(
    access.workspaceId,
    issueId,
    identity.userId,
    access.role,
    input,
  );

  response.status(200).json({ data: { issue } });
});

export const remove: RequestHandler = asyncHandler(async (request, response) => {
  const params: unknown = request.params;
  const { issueId } = issueParamsSchema.parse(params);
  const identity = getAuthIdentity(request);
  const access = getWorkspaceAccess(request);
  await deleteIssue(access.workspaceId, issueId, identity.userId, access.role);

  response.status(200).json({ data: { deleted: true } });
});
