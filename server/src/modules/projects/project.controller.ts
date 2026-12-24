import type { RequestHandler } from "express";
import { getAuthIdentity } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  createProjectSchema,
  listProjectsQuerySchema,
  projectParamsSchema,
  projectWorkspaceParamsSchema,
  updateProjectSchema,
} from "./project.validation.js";
import {
  createProject,
  deleteProject,
  getProject,
  listProjects,
  updateProject,
} from "./project.service.js";

export const list: RequestHandler = asyncHandler(async (request, response) => {
  const params: unknown = request.params;
  const query: unknown = request.query;
  const { workspaceId } = projectWorkspaceParamsSchema.parse(params);
  const validatedQuery = listProjectsQuerySchema.parse(query);
  const page = await listProjects(workspaceId, validatedQuery);

  response.status(200).json({ data: page });
});

export const read: RequestHandler = asyncHandler(async (request, response) => {
  const params: unknown = request.params;
  const { workspaceId, projectId } = projectParamsSchema.parse(params);
  const project = await getProject(workspaceId, projectId);

  response.status(200).json({ data: { project } });
});

export const create: RequestHandler = asyncHandler(async (request, response) => {
  const params: unknown = request.params;
  const body: unknown = request.body;
  const { workspaceId } = projectWorkspaceParamsSchema.parse(params);
  const input = createProjectSchema.parse(body);
  const identity = getAuthIdentity(request);
  const project = await createProject(workspaceId, identity.userId, input);

  response.status(201).json({ data: { project } });
});

export const update: RequestHandler = asyncHandler(async (request, response) => {
  const params: unknown = request.params;
  const body: unknown = request.body;
  const { workspaceId, projectId } = projectParamsSchema.parse(params);
  const input = updateProjectSchema.parse(body);
  const project = await updateProject(workspaceId, projectId, input);

  response.status(200).json({ data: { project } });
});

export const remove: RequestHandler = asyncHandler(async (request, response) => {
  const params: unknown = request.params;
  const { workspaceId, projectId } = projectParamsSchema.parse(params);
  await deleteProject(workspaceId, projectId);

  response.status(200).json({ data: { deleted: true } });
});
