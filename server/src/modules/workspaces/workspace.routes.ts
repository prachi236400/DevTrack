import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import {
  requireWorkspaceMembership,
  requireWorkspaceRole,
} from "../../middleware/requireWorkspaceMembership.js";
import { addMember, create, listMembers, listMine } from "./workspace.controller.js";

export const workspaceRouter = Router();

workspaceRouter.use(authenticate);
workspaceRouter.get("/", listMine);
workspaceRouter.post("/", create);
workspaceRouter.get("/:workspaceId/members", requireWorkspaceMembership, listMembers);
workspaceRouter.post(
  "/:workspaceId/members",
  requireWorkspaceMembership,
  requireWorkspaceRole("owner", "admin"),
  addMember,
);
