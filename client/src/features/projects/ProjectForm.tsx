import { useEffect, useState, type FormEvent } from "react";
import type { Project, ProjectInput } from "./projectsApi";

interface ProjectFormProps {
  project: Project | null;
  busy: boolean;
  error: string | null;
  onSubmit: (input: ProjectInput) => Promise<void>;
  onCancel: () => void;
}

export function ProjectForm({ project, busy, error, onSubmit, onCancel }: ProjectFormProps) {
  const [name, setName] = useState(project?.name ?? "");
  const [description, setDescription] = useState(project?.description ?? "");
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    setName(project?.name ?? "");
    setDescription(project?.description ?? "");
    setLocalError(null);
  }, [project]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setLocalError("Enter a project name.");
      return;
    }

    setLocalError(null);
    await onSubmit({ name: trimmedName, description: description.trim() });
  }

  return (
    <form className="project-form" onSubmit={(event) => void handleSubmit(event)}>
      <h2>{project ? "Edit project" : "Create project"}</h2>
      <label>
        Project name
        <input
          autoFocus
          required
          maxLength={120}
          value={name}
          onChange={(event) => setName(event.currentTarget.value)}
        />
      </label>
      <label>
        Description
        <textarea
          maxLength={5_000}
          rows={5}
          value={description}
          onChange={(event) => setDescription(event.currentTarget.value)}
        />
      </label>
      {localError ? <p role="alert">{localError}</p> : null}
      {error ? <p role="alert">{error}</p> : null}
      <div className="form-actions">
        <button type="submit" disabled={busy}>
          {busy ? "Saving…" : project ? "Save changes" : "Create project"}
        </button>
        <button type="button" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
      </div>
    </form>
  );
}
