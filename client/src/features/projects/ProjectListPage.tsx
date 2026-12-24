import { useEffect, useState } from "react";
import { ErrorState } from "../../components/ErrorState";
import { LoadingState } from "../../components/LoadingState";
import {
  createProject,
  listWorkspaces,
  updateProject,
  type Project,
  type ProjectInput,
  type WorkspaceSummary,
} from "./projectsApi";
import { ProjectDetailPage } from "./ProjectDetailPage";
import { ProjectForm } from "./ProjectForm";
import { useProjects } from "./useProjects";

type Screen =
  | { type: "list" }
  | { type: "create" }
  | { type: "edit"; project: Project }
  | { type: "detail"; projectId: string };

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Workspaces could not be loaded";
}

export function ProjectListPage() {
  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[]>([]);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [workspaceLoading, setWorkspaceLoading] = useState(true);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [workspaceReloadKey, setWorkspaceReloadKey] = useState(0);
  const [screen, setScreen] = useState<Screen>({ type: "list" });
  const [notice, setNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const projectsState = useProjects(workspaceId);

  useEffect(() => {
    let active = true;
    setWorkspaceLoading(true);
    setWorkspaceError(null);

    void listWorkspaces()
      .then((result) => {
        if (active) {
          setWorkspaces(result);
          setWorkspaceId((currentId) =>
            currentId && result.some((workspace) => workspace.id === currentId)
              ? currentId
              : (result[0]?.id ?? null),
          );
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setWorkspaceError(errorMessage(requestError));
        }
      })
      .finally(() => {
        if (active) {
          setWorkspaceLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [workspaceReloadKey]);

  const selectedWorkspace = workspaces.find((workspace) => workspace.id === workspaceId) ?? null;
  const canManage =
    selectedWorkspace?.role === "owner" || selectedWorkspace?.role === "admin";

  async function handleSubmit(input: ProjectInput): Promise<void> {
    if (!workspaceId) {
      return;
    }

    setSaving(true);
    setFormError(null);
    setNotice(null);
    try {
      if (screen.type === "edit") {
        await updateProject(workspaceId, screen.project.id, input);
        setNotice("Project updated.");
      } else {
        await createProject(workspaceId, input);
        setNotice("Project created.");
      }
      projectsState.reload();
      setScreen({ type: "list" });
    } catch (requestError: unknown) {
      setFormError(
        requestError instanceof Error ? requestError.message : "Project could not be saved",
      );
    } finally {
      setSaving(false);
    }
  }

  function handleWorkspaceChange(nextWorkspaceId: string): void {
    setWorkspaceId(nextWorkspaceId);
    setScreen({ type: "list" });
    setNotice(null);
  }

  if (workspaceLoading) {
    return <LoadingState label="Loading workspaces…" />;
  }
  if (workspaceError) {
    return (
      <ErrorState
        message={workspaceError}
        onRetry={() => setWorkspaceReloadKey((value) => value + 1)}
      />
    );
  }
  if (workspaces.length === 0) {
    return (
      <section className="empty-state">
        <h2>No workspaces available</h2>
        <p>Sign in and create or join a workspace before managing projects.</p>
      </section>
    );
  }
  if (!selectedWorkspace) {
    return <ErrorState message="The selected workspace is no longer available." />;
  }

  if (screen.type === "detail") {
    return (
      <ProjectDetailPage
        workspaceId={selectedWorkspace.id}
        projectId={screen.projectId}
        canManage={canManage}
        onBack={() => setScreen({ type: "list" })}
        onEdit={(project) => {
          setFormError(null);
          setScreen({ type: "edit", project });
        }}
        onDeleted={(projectName) => {
          projectsState.reload();
          setNotice(`${projectName} was deleted.`);
          setScreen({ type: "list" });
        }}
      />
    );
  }

  if (screen.type === "create" || screen.type === "edit") {
    return (
      <ProjectForm
        project={screen.type === "edit" ? screen.project : null}
        busy={saving}
        error={formError}
        onSubmit={handleSubmit}
        onCancel={() => {
          setFormError(null);
          setScreen({ type: "list" });
        }}
      />
    );
  }

  return (
    <section className="projects-page" aria-labelledby="projects-heading">
      <header className="projects-header">
        <div>
          <p className="eyebrow">Workspace</p>
          <h2 id="projects-heading">Projects</h2>
        </div>
        <label className="workspace-select">
          Select workspace
          <select
            value={selectedWorkspace.id}
            onChange={(event) => handleWorkspaceChange(event.currentTarget.value)}
          >
            {workspaces.map((workspace) => (
              <option key={workspace.id} value={workspace.id}>
                {workspace.name} · {workspace.role}
              </option>
            ))}
          </select>
        </label>
        {canManage ? (
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setNotice(null);
              setScreen({ type: "create" });
            }}
          >
            New project
          </button>
        ) : null}
      </header>

      {notice ? (
        <p className="success-message" role="status">
          {notice}
        </p>
      ) : null}
      {projectsState.loading ? <LoadingState label="Loading projects…" /> : null}
      {projectsState.error ? (
        <ErrorState message={projectsState.error} onRetry={projectsState.reload} />
      ) : null}
      {!projectsState.loading && !projectsState.error && projectsState.projects.length === 0 ? (
        <div className="empty-state">
          <h3>No projects yet</h3>
          <p>
            {canManage
              ? "Create a project to organize work in this workspace."
              : "Projects will appear here when a workspace administrator creates them."}
          </p>
        </div>
      ) : null}
      {!projectsState.loading && !projectsState.error && projectsState.projects.length > 0 ? (
        <ul className="project-list">
          {projectsState.projects.map((project) => (
            <li key={project.id}>
              <button
                type="button"
                className="project-card"
                onClick={() => setScreen({ type: "detail", projectId: project.id })}
              >
                <span>
                  <strong>{project.name}</strong>
                  <small>{project.description || "No description provided."}</small>
                </span>
                <span className="project-status">{project.status}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
