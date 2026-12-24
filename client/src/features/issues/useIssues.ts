import { useEffect, useState } from "react";
import { listIssues, type IssueFilters, type IssuePage } from "./issuesApi";

export interface IssuesState {
  workspaceId: string | null;
  page: IssuePage | null;
  loading: boolean;
  error: string | null;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Issues could not be loaded";
}

export function useIssues(
  workspaceId: string | null,
  filters: IssueFilters,
  reloadKey: number,
): IssuesState {
  const [state, setState] = useState<IssuesState>({
    workspaceId: null,
    page: null,
    loading: workspaceId !== null,
    error: null,
  });

  useEffect(() => {
    if (!workspaceId) {
      setState({ workspaceId: null, page: null, loading: false, error: null });
      return;
    }

    let active = true;
    setState({ workspaceId, page: null, loading: true, error: null });
    void listIssues(workspaceId, filters)
      .then((page) => {
        if (active) {
          setState({ workspaceId, page, loading: false, error: null });
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setState({
            workspaceId,
            page: null,
            loading: false,
            error: errorMessage(error),
          });
        }
      });

    return () => {
      active = false;
    };
  }, [
    workspaceId,
    filters.page,
    filters.limit,
    filters.status,
    filters.priority,
    filters.projectId,
    filters.assigneeId,
    filters.search,
    filters.sortBy,
    filters.sortOrder,
    reloadKey,
  ]);

  return state.workspaceId === workspaceId
    ? state
    : { workspaceId, page: null, loading: workspaceId !== null, error: null };
}
