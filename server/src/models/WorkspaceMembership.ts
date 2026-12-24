import { InferSchemaType, Schema, model } from "mongoose";

const workspaceMembershipSchema = new Schema(
  {
    workspace: {
      type: Schema.Types.ObjectId,
      ref: "Workspace",
      required: true,
    },
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    role: {
      type: String,
      enum: ["owner", "admin", "member"],
      default: "member",
      required: true,
    },
  },
  { timestamps: true },
);

workspaceMembershipSchema.index({ workspace: 1, user: 1 }, { unique: true });
workspaceMembershipSchema.index({ user: 1, workspace: 1 });

export type WorkspaceMembership = InferSchemaType<typeof workspaceMembershipSchema>;
export const WorkspaceMembershipModel = model("WorkspaceMembership", workspaceMembershipSchema);
