import { ApiClientError, apiRequest, isRecord } from "../../lib/apiClient";

export type DashboardIssueStatus = "backlog" | "todo" | "in_progress" | "done";
export type DashboardIssuePriority = "low" | "medium" | "high" | "urgent";

export interface DashboardStatistics {
  totalIssues: number;
  statusCounts: Record<DashboardIssueStatus, number>;
  priorityCounts: Record<DashboardIssuePriority, number>;
  assignedIssues: number;
  unassignedIssues: number;
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function parseDashboard(value: unknown): DashboardStatistics {
  if (
    !isRecord(value) ||
    !isCount(value.totalIssues) ||
    !isCount(value.assignedIssues) ||
    !isCount(value.unassignedIssues) ||
    value.assignedIssues + value.unassignedIssues !== value.totalIssues ||
    !isRecord(value.statusCounts) ||
    !isRecord(value.priorityCounts)
  ) {
    throw new ApiClientError("The server returned invalid dashboard statistics", 502, "INVALID_RESPONSE");
  }

  const { statusCounts, priorityCounts } = value;
  if (
    !isCount(statusCounts.backlog) ||
    !isCount(statusCounts.todo) ||
    !isCount(statusCounts.in_progress) ||
    !isCount(statusCounts.done) ||
    !isCount(priorityCounts.low) ||
    !isCount(priorityCounts.medium) ||
    !isCount(priorityCounts.high) ||
    !isCount(priorityCounts.urgent)
  ) {
    throw new ApiClientError("The server returned invalid dashboard categories", 502, "INVALID_RESPONSE");
  }

  return {
    totalIssues: value.totalIssues,
    statusCounts: {
      backlog: statusCounts.backlog,
      todo: statusCounts.todo,
      in_progress: statusCounts.in_progress,
      done: statusCounts.done,
    },
    priorityCounts: {
      low: priorityCounts.low,
      medium: priorityCounts.medium,
      high: priorityCounts.high,
      urgent: priorityCounts.urgent,
    },
    assignedIssues: value.assignedIssues,
    unassignedIssues: value.unassignedIssues,
  };
}

export async function getDashboard(workspaceId: string): Promise<DashboardStatistics> {
  const data = await apiRequest(
    `/workspaces/${encodeURIComponent(workspaceId)}/dashboard`,
  );
  if (!isRecord(data) || !("dashboard" in data)) {
    throw new ApiClientError("The server returned invalid dashboard statistics", 502, "INVALID_RESPONSE");
  }
  return parseDashboard(data.dashboard);
}
