import { useEffect, useState } from "react";
import { ErrorState } from "../../components/ErrorState";
import { LoadingState } from "../../components/LoadingState";
import { deleteProject, getProject, type Project } from "./projectsApi";

interface ProjectDetailPageProps {
  workspaceId: string;
  projectId: string;
  canManage: boolean;
  onBack: () => void;
  onEdit: (project: Project) => void;
  onDeleted: (projectName: string) => void;
}

export function ProjectDetailPage({
  workspaceId,
  projectId,
  canManage,
  onBack,
  onEdit,
  onDeleted,
}: ProjectDetailPageProps) {
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setProject(null);

    void getProject(workspaceId, projectId)
      .then((result) => {
        if (active) {
          setProject(result);
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Project details could not be loaded",
          );
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [workspaceId, projectId, reloadKey]);

  async function handleDelete(): Promise<void> {
    if (!project) {
      return;
    }

    setDeleting(true);
    setError(null);
    try {
      await deleteProject(workspaceId, project.id);
      onDeleted(project.name);
    } catch (requestError: unknown) {
      setError(
        requestError instanceof Error ? requestError.message : "Project could not be deleted",
      );
      setDeleting(false);
    }
  }

  if (loading) {
    return <LoadingState label="Loading project…" />;
  }
  if (error && !project) {
    return (
      <ErrorState message={error} onRetry={() => setReloadKey((value) => value + 1)} />
    );
  }
  if (!project) {
    return <ErrorState message="Project not found." onRetry={onBack} />;
  }

  return (
    <section className="project-detail" aria-labelledby="project-detail-heading">
      <button type="button" className="text-button" onClick={onBack}>
        Back to projects
      </button>
      <p className="eyebrow">{project.status}</p>
      <h2 id="project-detail-heading">{project.name}</h2>
      <p>{project.description || "No description provided."}</p>
      {error ? <ErrorState message={error} /> : null}
      {canManage ? (
        <div className="form-actions">
          <button type="button" onClick={() => onEdit(project)}>
            Edit project
          </button>
          {!confirmingDelete ? (
            <button
              type="button"
              className="danger-button"
              onClick={() => setConfirmingDelete(true)}
            >
              Delete project
            </button>
          ) : (
            <div className="confirm-delete" role="group" aria-label="Confirm project deletion">
              <span>Delete this project?</span>
              <button type="button" onClick={() => void handleDelete()} disabled={deleting}>
                {deleting ? "Deleting…" : "Confirm delete"}
              </button>
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                disabled={deleting}
              >
                Keep project
              </button>
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
