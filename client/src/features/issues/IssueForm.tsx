import { useEffect, useState, type FormEvent } from "react";
import type {
  Issue,
  IssueInput,
  IssuePriority,
  IssueStatus,
  WorkspaceMember,
} from "./issuesApi";
import type { Project } from "../projects/projectsApi";

interface IssueFormProps {
  issue: Issue | null;
  projects: Project[];
  members: WorkspaceMember[];
  busy: boolean;
  error: string | null;
  onSubmit: (input: IssueInput) => Promise<void>;
  onCancel: () => void;
}

const statuses: IssueStatus[] = ["backlog", "todo", "in_progress", "done"];
const priorities: IssuePriority[] = ["low", "medium", "high", "urgent"];

function isIssueStatus(value: string): value is IssueStatus {
  return value === "backlog" || value === "todo" || value === "in_progress" || value === "done";
}

function isIssuePriority(value: string): value is IssuePriority {
  return value === "low" || value === "medium" || value === "high" || value === "urgent";
}

export function IssueForm({
  issue,
  projects,
  members,
  busy,
  error,
  onSubmit,
  onCancel,
}: IssueFormProps) {
  const [projectId, setProjectId] = useState(issue?.projectId ?? projects[0]?.id ?? "");
  const [title, setTitle] = useState(issue?.title ?? "");
  const [description, setDescription] = useState(issue?.description ?? "");
  const [status, setStatus] = useState<IssueStatus>(issue?.status ?? "todo");
  const [priority, setPriority] = useState<IssuePriority>(issue?.priority ?? "medium");
  const [assigneeId, setAssigneeId] = useState(issue?.assigneeId ?? "");
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    setProjectId(issue?.projectId ?? projects[0]?.id ?? "");
    setTitle(issue?.title ?? "");
    setDescription(issue?.description ?? "");
    setStatus(issue?.status ?? "todo");
    setPriority(issue?.priority ?? "medium");
    setAssigneeId(issue?.assigneeId ?? "");
    setLocalError(null);
  }, [issue, projects]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!projectId) {
      setLocalError("Choose a project.");
      return;
    }
    if (!title.trim()) {
      setLocalError("Enter an issue title.");
      return;
    }

    setLocalError(null);
    await onSubmit({
      projectId,
      title: title.trim(),
      description: description.trim(),
      status,
      priority,
      assigneeId: assigneeId || null,
    });
  }

  return (
    <form className="issue-form" onSubmit={(event) => void handleSubmit(event)}>
      <h3>{issue ? "Edit issue" : "Create issue"}</h3>
      {!issue ? (
        <label>
          Project
          <select
            required
            value={projectId}
            onChange={(event) => setProjectId(event.currentTarget.value)}
          >
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <label>
        Issue title
        <input
          autoFocus
          required
          maxLength={200}
          value={title}
          onChange={(event) => setTitle(event.currentTarget.value)}
        />
      </label>
      <label>
        Description
        <textarea
          maxLength={10_000}
          rows={4}
          value={description}
          onChange={(event) => setDescription(event.currentTarget.value)}
        />
      </label>
      <label>
        Status
        <select
          value={status}
          onChange={(event) => {
            if (isIssueStatus(event.currentTarget.value)) {
              setStatus(event.currentTarget.value);
            }
          }}
        >
          {statuses.map((value) => (
            <option key={value} value={value}>
              {value.replace("_", " ")}
            </option>
          ))}
        </select>
      </label>
      <label>
        Priority
        <select
          value={priority}
          onChange={(event) => {
            if (isIssuePriority(event.currentTarget.value)) {
              setPriority(event.currentTarget.value);
            }
          }}
        >
          {priorities.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
      </label>
      <label>
        Assignee
        <select
          value={assigneeId}
          onChange={(event) => setAssigneeId(event.currentTarget.value)}
        >
          <option value="">Unassigned</option>
          {members.map((member) => (
            <option key={member.id} value={member.id}>
              {member.displayName}
            </option>
          ))}
        </select>
      </label>
      {localError ? <p role="alert">{localError}</p> : null}
      {error ? <p role="alert">{error}</p> : null}
      <div className="form-actions">
        <button type="submit" disabled={busy || projects.length === 0}>
          {busy ? "Saving…" : issue ? "Save issue" : "Create issue"}
        </button>
        <button type="button" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
      </div>
    </form>
  );
}
