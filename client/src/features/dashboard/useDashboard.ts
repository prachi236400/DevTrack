import { useEffect, useState } from "react";
import { getDashboard, type DashboardStatistics } from "./dashboardApi";

export interface DashboardState {
  workspaceId: string | null;
  statistics: DashboardStatistics | null;
  loading: boolean;
  error: string | null;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Dashboard statistics could not be loaded";
}

export function useDashboard(workspaceId: string | null, reloadKey: number): DashboardState {
  const [state, setState] = useState<DashboardState>({
    workspaceId: null,
    statistics: null,
    loading: workspaceId !== null,
    error: null,
  });

  useEffect(() => {
    if (!workspaceId) {
      setState({ workspaceId: null, statistics: null, loading: false, error: null });
      return;
    }

    let active = true;
    setState({ workspaceId, statistics: null, loading: true, error: null });
    void getDashboard(workspaceId)
      .then((statistics) => {
        if (active) {
          setState({ workspaceId, statistics, loading: false, error: null });
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setState({
            workspaceId,
            statistics: null,
            loading: false,
            error: errorMessage(error),
          });
        }
      });

    return () => {
      active = false;
    };
  }, [workspaceId, reloadKey]);

  return state.workspaceId === workspaceId
    ? state
    : { workspaceId, statistics: null, loading: workspaceId !== null, error: null };
}
