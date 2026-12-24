export type UserRole = "owner" | "admin" | "member";

export type IssueStatus = "backlog" | "todo" | "in_progress" | "done";

export type IssuePriority = "low" | "medium" | "high" | "urgent";

export interface ApiError {
  message: string;
  code?: string;
}

export interface ApiResponse<T> {
  data: T;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  page: number;
  limit: number;
  total: number;
}
