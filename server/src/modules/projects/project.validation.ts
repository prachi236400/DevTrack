import { z } from "zod";

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid ID");

export const projectWorkspaceParamsSchema = z
  .object({
    workspaceId: objectIdSchema,
  })
  .strict();

export const projectParamsSchema = z
  .object({
    workspaceId: objectIdSchema,
    projectId: objectIdSchema,
  })
  .strict();

export const listProjectsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

export const createProjectSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    description: z.string().trim().max(5_000).default(""),
  })
  .strict();

export const updateProjectSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().max(5_000).optional(),
    status: z.enum(["active", "archived"]).optional(),
  })
  .strict()
  .refine((input) => Object.values(input).some((value) => value !== undefined), {
    message: "At least one project field must be provided",
  });

export type ProjectWorkspaceParams = z.infer<typeof projectWorkspaceParamsSchema>;
export type ProjectParams = z.infer<typeof projectParamsSchema>;
export type ListProjectsQuery = z.infer<typeof listProjectsQuerySchema>;
export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
