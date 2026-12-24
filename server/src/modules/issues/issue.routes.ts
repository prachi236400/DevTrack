import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { requireWorkspaceMembership } from "../../middleware/requireWorkspaceMembership.js";
import { create, list, read, remove, update } from "./issue.controller.js";

export const issueRouter = Router({ mergeParams: true });

issueRouter.use(authenticate);
issueRouter.get("/", requireWorkspaceMembership, list);
issueRouter.post("/", requireWorkspaceMembership, create);
issueRouter.get("/:issueId", requireWorkspaceMembership, read);
issueRouter.patch("/:issueId", requireWorkspaceMembership, update);
issueRouter.delete("/:issueId", requireWorkspaceMembership, remove);
