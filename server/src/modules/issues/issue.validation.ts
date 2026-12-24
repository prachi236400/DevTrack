import { z } from "zod";

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid ID");

export const issueWorkspaceParamsSchema = z
  .object({
    workspaceId: objectIdSchema,
  })
  .strict();

export const issueParamsSchema = z
  .object({
    workspaceId: objectIdSchema,
    issueId: objectIdSchema,
  })
  .strict();

export const listIssuesQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).max(10_000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    status: z.enum(["backlog", "todo", "in_progress", "done"]).optional(),
    priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
    projectId: objectIdSchema.optional(),
    assigneeId: z.union([objectIdSchema, z.literal("unassigned")]).optional(),
    search: z.string().trim().min(1).max(100).optional(),
    sortBy: z.enum(["createdAt", "updatedAt", "title", "status", "priority"]).default("createdAt"),
    sortOrder: z.enum(["asc", "desc"]).default("desc"),
  })
  .strict();

export const createIssueSchema = z
  .object({
    projectId: objectIdSchema,
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().max(10_000).default(""),
    status: z.enum(["backlog", "todo", "in_progress", "done"]).default("todo"),
    priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
    assigneeId: objectIdSchema.nullable().optional(),
  })
  .strict();

export const updateIssueSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(10_000).optional(),
    status: z.enum(["backlog", "todo", "in_progress", "done"]).optional(),
    priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
    assigneeId: objectIdSchema.nullable().optional(),
  })
  .strict()
  .refine((input) => Object.values(input).some((value) => value !== undefined), {
    message: "At least one issue field must be provided",
  });

export type IssueWorkspaceParams = z.infer<typeof issueWorkspaceParamsSchema>;
export type IssueParams = z.infer<typeof issueParamsSchema>;
export type ListIssuesQuery = z.infer<typeof listIssuesQuerySchema>;
export type CreateIssueInput = z.infer<typeof createIssueSchema>;
export type UpdateIssueInput = z.infer<typeof updateIssueSchema>;
