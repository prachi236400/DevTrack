export type DashboardIssueStatus = "backlog" | "todo" | "in_progress" | "done";
export type DashboardIssuePriority = "low" | "medium" | "high" | "urgent";

export interface DashboardStatistics {
  totalIssues: number;
  statusCounts: Record<DashboardIssueStatus, number>;
  priorityCounts: Record<DashboardIssuePriority, number>;
  assignedIssues: number;
  unassignedIssues: number;
}

export interface DashboardCountGroup {
  _id: string;
  count: number;
}

export interface DashboardAssignmentGroup {
  _id: "assigned" | "unassigned";
  count: number;
}

export interface DashboardAggregationResult {
  totals: Array<{ count: number }>;
  statuses: DashboardCountGroup[];
  priorities: DashboardCountGroup[];
  assignments: DashboardAssignmentGroup[];
}
