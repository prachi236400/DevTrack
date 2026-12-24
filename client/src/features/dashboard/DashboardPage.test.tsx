import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as dashboardApi from "./dashboardApi";
import * as projectsApi from "../projects/projectsApi";
import type { DashboardStatistics } from "./dashboardApi";
import { DashboardPage } from "./DashboardPage";

const workspace: projectsApi.WorkspaceSummary = {
  id: "507f1f77bcf86cd799439011",
  name: "DevTrack",
  slug: "devtrack",
  role: "owner",
};

const statistics: DashboardStatistics = {
  totalIssues: 4,
  statusCounts: { backlog: 1, todo: 1, in_progress: 1, done: 1 },
  priorityCounts: { low: 1, medium: 0, high: 2, urgent: 1 },
  assignedIssues: 2,
  unassignedIssues: 2,
};

describe("DashboardPage", () => {
  beforeEach(() => {
    vi.spyOn(projectsApi, "listWorkspaces").mockResolvedValue([workspace]);
    vi.spyOn(dashboardApi, "getDashboard").mockResolvedValue(statistics);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders typed workspace counts, including zero-valued categories", async () => {
    render(<DashboardPage />);

    expect(await screen.findByText("Total issues")).toBeInTheDocument();
    expect(screen.getByText("4")).toBeInTheDocument();
    expect(screen.getByText("in progress")).toBeInTheDocument();
    expect(screen.getByText("medium")).toBeInTheDocument();
    expect(screen.getByText("0")).toBeInTheDocument();
    expect(dashboardApi.getDashboard).toHaveBeenCalledWith(workspace.id);
  });

  it("shows a loading state while dashboard statistics are pending", async () => {
    let resolveStatistics: (result: DashboardStatistics) => void = () => {};
    vi.spyOn(dashboardApi, "getDashboard").mockReturnValue(
      new Promise<DashboardStatistics>((resolve) => {
        resolveStatistics = resolve;
      }),
    );
    render(<DashboardPage />);

    expect(await screen.findByText("Loading dashboard…")).toBeInTheDocument();
    resolveStatistics(statistics);
    expect(await screen.findByText("Total issues")).toBeInTheDocument();
  });

  it("shows an error and retries the dashboard request", async () => {
    const getDashboard = vi.spyOn(dashboardApi, "getDashboard");
    getDashboard.mockRejectedValueOnce(new Error("Dashboard unavailable"));
    getDashboard.mockResolvedValueOnce(statistics);
    render(<DashboardPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Dashboard unavailable");
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    await waitFor(() => expect(getDashboard).toHaveBeenCalledTimes(2));
    expect(await screen.findByText("Total issues")).toBeInTheDocument();
  });
});
