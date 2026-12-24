import { z } from "zod";

export const dashboardWorkspaceParamsSchema = z
  .object({
    workspaceId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid workspace ID"),
  })
  .strict();
