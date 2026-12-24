import { Types, type PipelineStage } from "mongoose";
import { IssueModel } from "../../models/Issue.js";
import type { DashboardAggregationResult, DashboardStatistics } from "./dashboard.types.js";

function countStatuses(groups: Map<string, number>): DashboardStatistics["statusCounts"] {
  return {
    backlog: groups.get("backlog") ?? 0,
    todo: groups.get("todo") ?? 0,
    in_progress: groups.get("in_progress") ?? 0,
    done: groups.get("done") ?? 0,
  };
}

function countPriorities(groups: Map<string, number>): DashboardStatistics["priorityCounts"] {
  return {
    low: groups.get("low") ?? 0,
    medium: groups.get("medium") ?? 0,
    high: groups.get("high") ?? 0,
    urgent: groups.get("urgent") ?? 0,
  };
}

export async function getDashboardStatistics(workspaceId: string): Promise<DashboardStatistics> {
  const pipeline: PipelineStage[] = [
    { $match: { workspace: new Types.ObjectId(workspaceId) } },
    {
      $facet: {
        totals: [{ $count: "count" }],
        statuses: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
        priorities: [{ $group: { _id: "$priority", count: { $sum: 1 } } }],
        assignments: [
          {
            $group: {
              _id: {
                $cond: [
                  { $ifNull: ["$assignee", false] },
                  "assigned",
                  "unassigned",
                ],
              },
              count: { $sum: 1 },
            },
          },
        ],
      },
    },
  ];
  const [result] = await IssueModel.aggregate<DashboardAggregationResult>(pipeline);
  const totalIssues = result?.totals[0]?.count ?? 0;
  const statusGroups = new Map(result?.statuses.map(({ _id, count }) => [_id, count]));
  const priorityGroups = new Map(result?.priorities.map(({ _id, count }) => [_id, count]));
  const unassignedIssues =
    result?.assignments.find(({ _id }) => _id === "unassigned")?.count ?? 0;

  return {
    totalIssues,
    statusCounts: countStatuses(statusGroups),
    priorityCounts: countPriorities(priorityGroups),
    assignedIssues: totalIssues - unassignedIssues,
    unassignedIssues,
  };
}
