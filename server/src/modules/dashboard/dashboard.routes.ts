import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { requireWorkspaceMembership } from "../../middleware/requireWorkspaceMembership.js";
import { read } from "./dashboard.controller.js";

export const dashboardRouter = Router({ mergeParams: true });

dashboardRouter.use(authenticate);
dashboardRouter.get("/", requireWorkspaceMembership, read);
