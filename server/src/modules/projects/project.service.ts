import { Types } from "mongoose";
import { ProjectModel } from "../../models/Project.js";
import { AppError } from "../../utils/AppError.js";
import type {
  CreateProjectInput,
  ListProjectsQuery,
  UpdateProjectInput,
} from "./project.validation.js";
import { z } from "zod";

const projectStatusSchema = z.enum(["active", "archived"]);

export interface ProjectDto {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  status: z.infer<typeof projectStatusSchema>;
}

export interface ProjectPage {
  projects: ProjectDto[];
  page: number;
  limit: number;
  total: number;
}

function projectNotFound(): AppError {
  return new AppError(404, "PROJECT_NOT_FOUND", "Project not found");
}

function toProjectDto(project: {
  _id: Types.ObjectId;
  workspace: Types.ObjectId;
  name: string;
  description: string;
  status: string;
}): ProjectDto {
  return {
    id: project._id.toString(),
    workspaceId: project.workspace.toString(),
    name: project.name,
    description: project.description,
    status: projectStatusSchema.parse(project.status),
  };
}

export async function listProjects(
  workspaceId: string,
  query: ListProjectsQuery,
): Promise<ProjectPage> {
  const filter = { workspace: new Types.ObjectId(workspaceId) };
  const [projects, total] = await Promise.all([
    ProjectModel.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    ProjectModel.countDocuments(filter),
  ]);

  return {
    projects: projects.map(toProjectDto),
    page: query.page,
    limit: query.limit,
    total,
  };
}

export async function getProject(
  workspaceId: string,
  projectId: string,
): Promise<ProjectDto> {
  const project = await ProjectModel.findOne({
    _id: new Types.ObjectId(projectId),
    workspace: new Types.ObjectId(workspaceId),
  }).lean();

  if (!project) {
    throw projectNotFound();
  }

  return toProjectDto(project);
}

export async function createProject(
  workspaceId: string,
  actorId: string,
  input: CreateProjectInput,
): Promise<ProjectDto> {
  const project = await ProjectModel.create({
    ...input,
    workspace: new Types.ObjectId(workspaceId),
    createdBy: new Types.ObjectId(actorId),
  });

  return toProjectDto(project);
}

export async function updateProject(
  workspaceId: string,
  projectId: string,
  input: UpdateProjectInput,
): Promise<ProjectDto> {
  const project = await ProjectModel.findOneAndUpdate(
    {
      _id: new Types.ObjectId(projectId),
      workspace: new Types.ObjectId(workspaceId),
    },
    { $set: input },
    { new: true, runValidators: true },
  ).lean();

  if (!project) {
    throw projectNotFound();
  }

  return toProjectDto(project);
}

export async function deleteProject(workspaceId: string, projectId: string): Promise<void> {
  const project = await ProjectModel.findOneAndDelete({
    _id: new Types.ObjectId(projectId),
    workspace: new Types.ObjectId(workspaceId),
  });

  if (!project) {
    throw projectNotFound();
  }
}
