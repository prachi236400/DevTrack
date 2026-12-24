import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import {
  requireWorkspaceMembership,
  requireWorkspaceRole,
} from "../../middleware/requireWorkspaceMembership.js";
import { create, list, read, remove, update } from "./project.controller.js";

export const projectRouter = Router({ mergeParams: true });

projectRouter.use(authenticate);
projectRouter.get("/", requireWorkspaceMembership, list);
projectRouter.post(
  "/",
  requireWorkspaceMembership,
  requireWorkspaceRole("owner", "admin"),
  create,
);
projectRouter.get("/:projectId", requireWorkspaceMembership, read);
projectRouter.patch(
  "/:projectId",
  requireWorkspaceMembership,
  requireWorkspaceRole("owner", "admin"),
  update,
);
projectRouter.delete(
  "/:projectId",
  requireWorkspaceMembership,
  requireWorkspaceRole("owner", "admin"),
  remove,
);
