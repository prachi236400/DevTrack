import { z } from "zod";

export const createWorkspaceSchema = z.object({
  name: z.string().trim().min(1).max(100),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
}).strict();

export const workspaceIdSchema = z.object({
  workspaceId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid workspace ID"),
});

export const addWorkspaceMemberSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(254),
    role: z.enum(["admin", "member"]).default("member"),
  })
  .strict();

export type CreateWorkspaceInput = z.infer<typeof createWorkspaceSchema>;
export type WorkspaceIdParams = z.infer<typeof workspaceIdSchema>;
export type AddWorkspaceMemberInput = z.infer<typeof addWorkspaceMemberSchema>;
