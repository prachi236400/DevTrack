import { useCallback, useEffect, useState } from "react";
import { listProjects, type Project } from "./projectsApi";

export interface ProjectsState {
  projects: Project[];
  loading: boolean;
  error: string | null;
  reload: () => void;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Projects could not be loaded";
}

export function useProjects(workspaceId: string | null): ProjectsState {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(workspaceId !== null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const reload = useCallback(() => setReloadKey((value) => value + 1), []);

  useEffect(() => {
    if (!workspaceId) {
      setProjects([]);
      setLoading(false);
      setError(null);
      return;
    }

    let active = true;
    setProjects([]);
    setLoading(true);
    setError(null);

    void listProjects(workspaceId)
      .then((result) => {
        if (active) {
          setProjects(result.projects);
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(errorMessage(requestError));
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
  }, [workspaceId, reloadKey]);

  return { projects, loading, error, reload };
}
