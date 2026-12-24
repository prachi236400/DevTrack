import { Router } from "express";
import { authRouter } from "../modules/auth/auth.routes.js";
import { workspaceRouter } from "../modules/workspaces/workspace.routes.js";
import { healthRouter } from "./health.routes.js";

export const apiRouter = Router();

apiRouter.use(healthRouter);
apiRouter.use("/auth", authRouter);
apiRouter.use("/workspaces", workspaceRouter);
