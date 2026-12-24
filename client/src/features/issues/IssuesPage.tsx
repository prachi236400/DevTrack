import { useEffect, useState } from "react";
import { ErrorState } from "../../components/ErrorState";
import { LoadingState } from "../../components/LoadingState";
import {
  createIssue,
  deleteIssue,
  listWorkspaceMembers,
  updateIssue,
  type Issue,
  type IssueFilters,
  type IssueInput,
  type IssueSortField,
  type IssueStatus,
  type IssuePriority,
  type WorkspaceMember,
} from "./issuesApi";
import { IssueForm } from "./IssueForm";
import { useIssues } from "./useIssues";
import { listProjects, listWorkspaces, type Project, type WorkspaceSummary } from "../projects/projectsApi";

type Screen = { type: "list" } | { type: "form"; issue: Issue | null };

const statuses: IssueStatus[] = ["backlog", "todo", "in_progress", "done"];
const priorities: IssuePriority[] = ["low", "medium", "high", "urgent"];
const sortFields: IssueSortField[] = ["createdAt", "updatedAt", "title", "status", "priority"];

function isIssueStatus(value: string): value is IssueStatus {
  return value === "backlog" || value === "todo" || value === "in_progress" || value === "done";
}

function isIssuePriority(value: string): value is IssuePriority {
  return value === "low" || value === "medium" || value === "high" || value === "urgent";
}

function isIssueSortField(value: string): value is IssueSortField {
  return (
    value === "createdAt" ||
    value === "updatedAt" ||
    value === "title" ||
    value === "status" ||
    value === "priority"
  );
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Workspace data could not be loaded";
}

export function IssuesPage() {
  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[]>([]);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [workspaceLoading, setWorkspaceLoading] = useState(true);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [workspaceReloadKey, setWorkspaceReloadKey] = useState(0);
  const [projects, setProjects] = useState<Project[]>([]);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [supportLoading, setSupportLoading] = useState(false);
  const [supportError, setSupportError] = useState<string | null>(null);
  const [filters, setFilters] = useState<IssueFilters>({
    page: 1,
    limit: 20,
    sortBy: "createdAt",
    sortOrder: "desc",
  });
  const [reloadKey, setReloadKey] = useState(0);
  const [screen, setScreen] = useState<Screen>({ type: "list" });
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const issuesState = useIssues(workspaceId, filters, reloadKey);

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
      .catch((error: unknown) => {
        if (active) {
          setWorkspaceError(errorMessage(error));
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

  useEffect(() => {
    if (!workspaceId) {
      setProjects([]);
      setMembers([]);
      setSupportLoading(false);
      setSupportError(null);
      return;
    }

    let active = true;
    setSupportLoading(true);
    setSupportError(null);
    void Promise.all([listProjects(workspaceId), listWorkspaceMembers(workspaceId)])
      .then(([projectPage, workspaceMembers]) => {
        if (active) {
          setProjects(projectPage.projects);
          setMembers(workspaceMembers);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setSupportError(errorMessage(error));
        }
      })
      .finally(() => {
        if (active) {
          setSupportLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [workspaceId]);

  const selectedWorkspace = workspaces.find((workspace) => workspace.id === workspaceId);
  const issuePage = issuesState.page;

  function setFilter<K extends keyof IssueFilters>(key: K, value: IssueFilters[K]): void {
    setFilters((current) => ({ ...current, [key]: value, page: 1 }));
  }

  async function handleSubmit(input: IssueInput): Promise<void> {
    if (!workspaceId) {
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      if (screen.type === "form" && screen.issue) {
        await updateIssue(workspaceId, screen.issue.id, {
          title: input.title,
          description: input.description,
          status: input.status,
          priority: input.priority,
          assigneeId: input.assigneeId,
        });
        setNotice("Issue updated.");
      } else {
        await createIssue(workspaceId, input);
        setNotice("Issue created.");
      }
      setScreen({ type: "list" });
      setReloadKey((value) => value + 1);
    } catch (error: unknown) {
      setFormError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(issue: Issue): Promise<void> {
    if (!workspaceId) {
      return;
    }
    setNotice(null);
    setFormError(null);
    try {
      await deleteIssue(workspaceId, issue.id);
      setNotice("Issue deleted.");
      setReloadKey((value) => value + 1);
    } catch (error: unknown) {
      setFormError(errorMessage(error));
    }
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
        <p>Sign in and create or join a workspace before managing issues.</p>
      </section>
    );
  }
  if (!selectedWorkspace) {
    return <ErrorState message="The selected workspace is no longer available." />;
  }

  if (screen.type === "form") {
    return (
      <IssueForm
        issue={screen.issue}
        projects={projects}
        members={members}
        busy={busy}
        error={formError}
        onSubmit={handleSubmit}
        onCancel={() => {
          setFormError(null);
          setScreen({ type: "list" });
        }}
      />
    );
  }

  const totalPages = Math.max(1, Math.ceil((issuePage?.total ?? 0) / (issuePage?.limit ?? 20)));
  return (
    <section className="issues-page" aria-labelledby="issues-heading">
      <header className="projects-header">
        <div>
          <p className="eyebrow">Workspace</p>
          <h2 id="issues-heading">Issues</h2>
        </div>
        <label className="workspace-select">
          Select workspace
          <select
            value={selectedWorkspace.id}
            onChange={(event) => {
              setWorkspaceId(event.currentTarget.value);
              setFilters((current) => ({ ...current, page: 1 }));
              setScreen({ type: "list" });
              setNotice(null);
            }}
          >
            {workspaces.map((workspace) => (
              <option key={workspace.id} value={workspace.id}>
                {workspace.name} · {workspace.role}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          disabled={supportLoading || projects.length === 0}
          onClick={() => {
            setFormError(null);
            setNotice(null);
            setScreen({ type: "form", issue: null });
          }}
        >
          New issue
        </button>
      </header>

      {notice ? <p className="success-message" role="status">{notice}</p> : null}
      {formError ? <p role="alert">{formError}</p> : null}
      {supportLoading ? <LoadingState label="Loading issue options…" /> : null}
      {supportError ? <ErrorState message={supportError} /> : null}
      {!supportLoading && !supportError && projects.length === 0 ? (
        <p className="empty-state">Create a project before adding issues.</p>
      ) : null}

      <div className="issue-filters" aria-label="Issue filters">
        <label>
          Search
          <input
            aria-label="Search issues"
            type="search"
            value={filters.search ?? ""}
            onChange={(event) => setFilter("search", event.currentTarget.value || undefined)}
          />
        </label>
        <label>
          Status
          <select
            aria-label="Filter by status"
            value={filters.status ?? ""}
            onChange={(event) => {
              const value = event.currentTarget.value;
              setFilter("status", isIssueStatus(value) ? value : undefined);
            }}
          >
            <option value="">All statuses</option>
            {statuses.map((status) => <option key={status} value={status}>{status.replace("_", " ")}</option>)}
          </select>
        </label>
        <label>
          Priority
          <select
            aria-label="Filter by priority"
            value={filters.priority ?? ""}
            onChange={(event) => {
              const value = event.currentTarget.value;
              setFilter("priority", isIssuePriority(value) ? value : undefined);
            }}
          >
            <option value="">All priorities</option>
            {priorities.map((priority) => <option key={priority} value={priority}>{priority}</option>)}
          </select>
        </label>
        <label>
          Project
          <select
            aria-label="Filter by project"
            value={filters.projectId ?? ""}
            onChange={(event) => setFilter("projectId", event.currentTarget.value || undefined)}
          >
            <option value="">All projects</option>
            {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
          </select>
        </label>
        <label>
          Assignee
          <select
            aria-label="Filter by assignee"
            value={filters.assigneeId ?? ""}
            onChange={(event) => setFilter("assigneeId", event.currentTarget.value || undefined)}
          >
            <option value="">All assignees</option>
            <option value="unassigned">Unassigned</option>
            {members.map((member) => <option key={member.id} value={member.id}>{member.displayName}</option>)}
          </select>
        </label>
        <label>
          Sort by
          <select
            aria-label="Sort issues by"
            value={filters.sortBy ?? "createdAt"}
            onChange={(event) => {
              const value = event.currentTarget.value;
              if (isIssueSortField(value)) {
                setFilter("sortBy", value);
              }
            }}
          >
            {sortFields.map((field) => <option key={field} value={field}>{field}</option>)}
          </select>
        </label>
        <label>
          Sort order
          <select
            aria-label="Sort order"
            value={filters.sortOrder ?? "desc"}
            onChange={(event) => {
              const value = event.currentTarget.value;
              if (value === "asc" || value === "desc") {
                setFilter("sortOrder", value);
              }
            }}
          >
            <option value="desc">Newest first</option>
            <option value="asc">Oldest first</option>
          </select>
        </label>
      </div>

      {issuesState.loading ? <LoadingState label="Loading issues…" /> : null}
      {issuesState.error ? (
        <ErrorState message={issuesState.error} onRetry={() => setReloadKey((value) => value + 1)} />
      ) : null}
      {!issuesState.loading && !issuesState.error && issuePage?.issues.length === 0 ? (
        <div className="empty-state">
          <h3>No issues found</h3>
          <p>Try changing the filters or create an issue for this workspace.</p>
        </div>
      ) : null}
      {!issuesState.loading && !issuesState.error && (issuePage?.issues.length ?? 0) > 0 ? (
        <ul className="issue-list">
          {issuePage?.issues.map((issue) => (
            <li key={issue.id}>
              <article className="issue-card">
                <div>
                  <h3>{issue.title}</h3>
                  <p>{issue.description || "No description provided."}</p>
                  <small>
                    {issue.status.replace("_", " ")} · {issue.priority} ·{" "}
                    {projects.find((project) => project.id === issue.projectId)?.name ?? "Project"}
                    {" · "}
                    {members.find((member) => member.id === issue.assigneeId)?.displayName ?? "Unassigned"}
                  </small>
                </div>
                <div className="issue-actions">
                  <button
                    type="button"
                    onClick={() => {
                      setFormError(null);
                      setScreen({ type: "form", issue });
                    }}
                  >
                    Edit
                  </button>
                  <button type="button" onClick={() => void handleDelete(issue)}>Delete</button>
                </div>
              </article>
            </li>
          ))}
        </ul>
      ) : null}
      {issuePage && issuePage.total > issuePage.limit ? (
        <nav aria-label="Issue pages">
          <button
            type="button"
            disabled={issuePage.page <= 1 || issuesState.loading}
            onClick={() => setFilter("page", issuePage.page - 1)}
          >
            Previous
          </button>
          <span>Page {issuePage.page} of {totalPages}</span>
          <button
            type="button"
            disabled={issuePage.page >= totalPages || issuesState.loading}
            onClick={() => setFilter("page", issuePage.page + 1)}
          >
            Next
          </button>
        </nav>
      ) : null}
    </section>
  );
}
