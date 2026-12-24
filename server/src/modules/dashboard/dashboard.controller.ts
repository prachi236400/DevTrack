import type { RequestHandler } from "express";
import { getWorkspaceAccess } from "../../middleware/requireWorkspaceMembership.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { dashboardWorkspaceParamsSchema } from "./dashboard.validation.js";
import { getDashboardStatistics } from "./dashboard.service.js";

export const read: RequestHandler = asyncHandler(async (request, response) => {
  const params: unknown = request.params;
  dashboardWorkspaceParamsSchema.parse(params);
  const access = getWorkspaceAccess(request);
  const dashboard = await getDashboardStatistics(access.workspaceId);

  response.status(200).json({ data: { dashboard } });
});
