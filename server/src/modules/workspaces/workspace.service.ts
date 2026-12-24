import { Types } from "mongoose";
import { UserModel } from "../../models/User.js";
import { WorkspaceMembershipModel } from "../../models/WorkspaceMembership.js";
import { WorkspaceModel } from "../../models/Workspace.js";
import { AppError } from "../../utils/AppError.js";
import type { WorkspaceRole } from "../auth/auth.types.js";
import type {
  AddWorkspaceMemberInput,
  CreateWorkspaceInput,
} from "./workspace.validation.js";

export interface WorkspaceSummary {
  id: string;
  name: string;
  slug: string;
  role: WorkspaceRole;
}

export interface WorkspaceMemberSummary {
  id: string;
  email: string;
  displayName: string;
  role: WorkspaceRole;
  joinedAt: Date;
}

function forbidden(message: string): AppError {
  return new AppError(403, "FORBIDDEN", message);
}

function workspaceNotFound(): AppError {
  return new AppError(404, "WORKSPACE_NOT_FOUND", "Workspace not found");
}

export async function createWorkspace(
  input: CreateWorkspaceInput,
  ownerId: string,
): Promise<WorkspaceSummary> {
  const workspace = await WorkspaceModel.create({ ...input, owner: ownerId });

  return {
    id: workspace._id.toString(),
    name: workspace.name,
    slug: workspace.slug,
    role: "owner",
  };
}

export async function listMyWorkspaces(userId: string): Promise<WorkspaceSummary[]> {
  const memberships = await WorkspaceMembershipModel.find({ user: userId })
    .select("workspace role")
    .lean();
  const rolesByWorkspace = new Map(
    memberships.map((membership) => [membership.workspace.toString(), membership.role]),
  );
  const workspaceIds = memberships.map((membership) => membership.workspace);
  const workspaces = await WorkspaceModel.find({
    $or: [{ owner: userId }, { _id: { $in: workspaceIds } }],
  })
    .sort({ createdAt: -1 })
    .lean();

  return workspaces.flatMap((workspace) => {
    const workspaceId = workspace._id.toString();
    const role: WorkspaceRole | undefined =
      workspace.owner.toString() === userId
        ? "owner"
        : rolesByWorkspace.get(workspaceId);

    if (!role) {
      return [];
    }

    return [{ id: workspaceId, name: workspace.name, slug: workspace.slug, role }];
  });
}

export async function listWorkspaceMembers(
  workspaceId: string,
): Promise<WorkspaceMemberSummary[]> {
  const workspace = await WorkspaceModel.findById(workspaceId)
    .select("owner createdAt")
    .lean();
  if (!workspace) {
    throw workspaceNotFound();
  }

  const memberships = await WorkspaceMembershipModel.find({ workspace: workspaceId })
    .select("user role createdAt")
    .sort({ createdAt: 1 })
    .lean();
  const userIds = [workspace.owner, ...memberships.map((membership) => membership.user)];
  const users = await UserModel.find({ _id: { $in: userIds } })
    .select("_id email displayName")
    .lean();
  const usersById = new Map(users.map((user) => [user._id.toString(), user]));
  const members: WorkspaceMemberSummary[] = [];
  const owner = usersById.get(workspace.owner.toString());

  if (owner) {
    members.push({
      id: owner._id.toString(),
      email: owner.email,
      displayName: owner.displayName,
      role: "owner",
      joinedAt: workspace.createdAt,
    });
  }

  for (const membership of memberships) {
    const user = usersById.get(membership.user.toString());
    if (user) {
      members.push({
        id: user._id.toString(),
        email: user.email,
        displayName: user.displayName,
        role: membership.role,
        joinedAt: membership.createdAt,
      });
    }
  }

  return members;
}

export async function addWorkspaceMember(
  workspaceId: string,
  actorId: string,
  actorRole: WorkspaceRole,
  input: AddWorkspaceMemberInput,
): Promise<WorkspaceMemberSummary> {
  if (actorRole === "member") {
    throw forbidden("Only workspace owners and admins can add members");
  }
  if (input.role === "admin" && actorRole !== "owner") {
    throw forbidden("Only the workspace owner can assign the admin role");
  }

  const workspace = await WorkspaceModel.findById(workspaceId).select("owner").lean();
  if (!workspace) {
    throw workspaceNotFound();
  }

  const user = await UserModel.findOne({ email: input.email })
    .select("_id email displayName")
    .lean();
  if (!user) {
    throw new AppError(404, "USER_NOT_FOUND", "Registered user not found");
  }
  if (user._id.toString() === actorId) {
    throw forbidden("You cannot change your own workspace role");
  }
  if (workspace.owner.toString() === user._id.toString()) {
    throw new AppError(409, "ALREADY_A_MEMBER", "User is already a workspace owner");
  }
  if (await WorkspaceMembershipModel.exists({ workspace: workspaceId, user: user._id })) {
    throw new AppError(409, "ALREADY_A_MEMBER", "User is already a workspace member");
  }

  const membership = await WorkspaceMembershipModel.create({
    workspace: new Types.ObjectId(workspaceId),
    user: user._id,
    role: input.role,
  });

  return {
    id: user._id.toString(),
    email: user.email,
    displayName: user.displayName,
    role: membership.role,
    joinedAt: membership.createdAt,
  };
}
