import { Router } from "express";
import { authRouter } from "../modules/auth/auth.routes.js";
import { dashboardRouter } from "../modules/dashboard/dashboard.routes.js";
import { issueRouter } from "../modules/issues/issue.routes.js";
import { projectRouter } from "../modules/projects/project.routes.js";
import { workspaceRouter } from "../modules/workspaces/workspace.routes.js";
import { healthRouter } from "./health.routes.js";

export const apiRouter = Router();

apiRouter.use(healthRouter);
apiRouter.use("/auth", authRouter);
apiRouter.use("/workspaces", workspaceRouter);
apiRouter.use("/workspaces/:workspaceId/dashboard", dashboardRouter);
apiRouter.use("/workspaces/:workspaceId/projects", projectRouter);
apiRouter.use("/workspaces/:workspaceId/issues", issueRouter);
