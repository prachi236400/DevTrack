import { useEffect, useState } from "react";
import { ErrorState } from "../../components/ErrorState";
import { LoadingState } from "../../components/LoadingState";
import { listWorkspaces, type WorkspaceSummary } from "../projects/projectsApi";
import { useDashboard } from "./useDashboard";

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Workspaces could not be loaded";
}

export function DashboardPage() {
  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[]>([]);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [loadingWorkspaces, setLoadingWorkspaces] = useState(true);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [workspaceReloadKey, setWorkspaceReloadKey] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);
  const dashboard = useDashboard(workspaceId, reloadKey);

  useEffect(() => {
    let active = true;
    setLoadingWorkspaces(true);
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
      .catch((error: unknown) => {
        if (active) {
          setWorkspaceError(errorMessage(error));
        }
      })
      .finally(() => {
        if (active) {
          setLoadingWorkspaces(false);
        }
      });

    return () => {
      active = false;
    };
  }, [workspaceReloadKey]);

  if (loadingWorkspaces) {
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
        <p>Create or join a workspace to see its dashboard.</p>
      </section>
    );
  }

  const selectedWorkspace = workspaces.find((workspace) => workspace.id === workspaceId);
  if (!selectedWorkspace) {
    return <ErrorState message="The selected workspace is no longer available." />;
  }

  return (
    <section className="dashboard-page" aria-labelledby="dashboard-heading">
      <header className="projects-header">
        <div>
          <p className="eyebrow">Workspace overview</p>
          <h2 id="dashboard-heading">Dashboard</h2>
        </div>
        <label className="workspace-select">
          Select workspace
          <select
            value={selectedWorkspace.id}
            onChange={(event) => setWorkspaceId(event.currentTarget.value)}
          >
            {workspaces.map((workspace) => (
              <option key={workspace.id} value={workspace.id}>
                {workspace.name} · {workspace.role}
              </option>
            ))}
          </select>
        </label>
      </header>

      {dashboard.loading ? <LoadingState label="Loading dashboard…" /> : null}
      {dashboard.error ? (
        <ErrorState message={dashboard.error} onRetry={() => setReloadKey((value) => value + 1)} />
      ) : null}
      {dashboard.statistics ? (
        <div className="dashboard-statistics">
          <article className="dashboard-stat">
            <h3>Total issues</h3>
            <p>{dashboard.statistics.totalIssues}</p>
          </article>
          <article className="dashboard-stat">
            <h3>Assigned</h3>
            <p>{dashboard.statistics.assignedIssues}</p>
          </article>
          <article className="dashboard-stat">
            <h3>Unassigned</h3>
            <p>{dashboard.statistics.unassignedIssues}</p>
          </article>
          <section aria-labelledby="status-statistics-heading">
            <h3 id="status-statistics-heading">By status</h3>
            <dl>
              {Object.entries(dashboard.statistics.statusCounts).map(([status, count]) => (
                <div key={status}>
                  <dt>{status.replace("_", " ")}</dt>
                  <dd>{count}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section aria-labelledby="priority-statistics-heading">
            <h3 id="priority-statistics-heading">By priority</h3>
            <dl>
              {Object.entries(dashboard.statistics.priorityCounts).map(([priority, count]) => (
                <div key={priority}>
                  <dt>{priority}</dt>
                  <dd>{count}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      ) : null}
    </section>
  );
}
