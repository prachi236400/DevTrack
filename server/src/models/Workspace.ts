import { InferSchemaType, Schema, model } from "mongoose";

const workspaceSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 100,
    },
    slug: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    },
    owner: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true },
);

workspaceSchema.index({ slug: 1 }, { unique: true });
workspaceSchema.index({ owner: 1, createdAt: -1 });

export type Workspace = InferSchemaType<typeof workspaceSchema>;
export const WorkspaceModel = model("Workspace", workspaceSchema);
