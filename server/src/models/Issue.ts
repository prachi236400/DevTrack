import { InferSchemaType, Schema, model } from "mongoose";

const issueSchema = new Schema(
  {
    workspace: {
      type: Schema.Types.ObjectId,
      ref: "Workspace",
      required: true,
    },
    project: {
      type: Schema.Types.ObjectId,
      ref: "Project",
      required: true,
    },
    reporter: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    assignee: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 200,
    },
    description: {
      type: String,
      trim: true,
      default: "",
      maxlength: 10_000,
    },
    status: {
      type: String,
      enum: ["backlog", "todo", "in_progress", "done"],
      default: "todo",
      required: true,
    },
    priority: {
      type: String,
      enum: ["low", "medium", "high", "urgent"],
      default: "medium",
      required: true,
    },
  },
  { timestamps: true },
);

issueSchema.index({ workspace: 1, status: 1, createdAt: -1 });
issueSchema.index({ workspace: 1, priority: 1, createdAt: -1 });
issueSchema.index({ workspace: 1, project: 1, status: 1 });
issueSchema.index({ workspace: 1, assignee: 1, status: 1 });

export type Issue = InferSchemaType<typeof issueSchema>;
export const IssueModel = model("Issue", issueSchema);
