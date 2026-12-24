import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as issuesApi from "./issuesApi";
import * as projectsApi from "../projects/projectsApi";
import type { Issue, IssuePage } from "./issuesApi";
import { IssuesPage } from "./IssuesPage";

const workspace: projectsApi.WorkspaceSummary = {
  id: "507f1f77bcf86cd799439011",
  name: "DevTrack",
  slug: "devtrack",
  role: "owner",
};
const secondWorkspace: projectsApi.WorkspaceSummary = {
  ...workspace,
  id: "507f1f77bcf86cd799439055",
  name: "Another workspace",
  slug: "another",
};

const project: projectsApi.Project = {
  id: "507f1f77bcf86cd799439022",
  workspaceId: workspace.id,
  name: "Website",
  description: "",
  status: "active",
};

const member: issuesApi.WorkspaceMember = {
  id: "507f1f77bcf86cd799439033",
  email: "member@example.com",
  displayName: "Taylor Member",
  role: "member",
};

const issue: Issue = {
  id: "507f1f77bcf86cd799439044",
  workspaceId: workspace.id,
  projectId: project.id,
  reporterId: workspace.id,
  assigneeId: member.id,
  title: "Fix search",
  description: "Search should be case insensitive",
  status: "todo",
  priority: "high",
};

const issuePage: IssuePage = { issues: [issue], page: 1, limit: 20, total: 1 };

describe("IssuesPage", () => {
  beforeEach(() => {
    vi.spyOn(projectsApi, "listWorkspaces").mockResolvedValue([workspace]);
    vi.spyOn(projectsApi, "listProjects").mockResolvedValue({
      projects: [project],
      page: 1,
      limit: 20,
      total: 1,
    });
    vi.spyOn(issuesApi, "listWorkspaceMembers").mockResolvedValue([member]);
    vi.spyOn(issuesApi, "listIssues").mockResolvedValue(issuePage);
    vi.spyOn(issuesApi, "createIssue").mockResolvedValue(issue);
    vi.spyOn(issuesApi, "updateIssue").mockResolvedValue(issue);
    vi.spyOn(issuesApi, "deleteIssue").mockResolvedValue();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders issues and applies list filters through the issue API", async () => {
    const list = vi.spyOn(issuesApi, "listIssues");
    render(<IssuesPage />);

    expect(await screen.findByRole("heading", { name: "Fix search" })).toBeInTheDocument();
    expect(screen.getByText(/todo · high · Website · Taylor Member/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Filter by status"), {
      target: { value: "in_progress" },
    });

    await waitFor(() =>
      expect(list).toHaveBeenLastCalledWith(
        workspace.id,
        expect.objectContaining({ status: "in_progress", page: 1 }),
      ),
    );
  });

  it("creates an issue with a selected project and assignee", async () => {
    const create = vi.spyOn(issuesApi, "createIssue");
    render(<IssuesPage />);
    fireEvent.click(await screen.findByRole("button", { name: "New issue" }));

    fireEvent.change(screen.getByLabelText("Issue title"), {
      target: { value: "Add keyboard shortcuts" },
    });
    fireEvent.change(screen.getByLabelText("Assignee"), {
      target: { value: member.id },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create issue" }));

    await screen.findByRole("status");
    expect(create).toHaveBeenCalledWith(workspace.id, {
      projectId: project.id,
      title: "Add keyboard shortcuts",
      description: "",
      status: "todo",
      priority: "medium",
      assigneeId: member.id,
    });
  });

  it("shows an empty state when filters return no issues", async () => {
    vi.spyOn(issuesApi, "listIssues").mockResolvedValue({
      issues: [],
      page: 1,
      limit: 20,
      total: 0,
    });
    render(<IssuesPage />);

    expect(await screen.findByRole("heading", { name: "No issues found" })).toBeInTheDocument();
  });

  it("does not show the previous workspace's issues while the new workspace loads", async () => {
    vi.spyOn(projectsApi, "listWorkspaces").mockResolvedValue([workspace, secondWorkspace]);
    let resolveSecondPage: (page: IssuePage) => void = () => {};
    vi.spyOn(issuesApi, "listIssues").mockImplementation((workspaceId) => {
      if (workspaceId === secondWorkspace.id) {
        return new Promise<IssuePage>((resolve) => {
          resolveSecondPage = resolve;
        });
      }
      return Promise.resolve(issuePage);
    });
    render(<IssuesPage />);

    expect(await screen.findByRole("heading", { name: "Fix search" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Select workspace"), {
      target: { value: secondWorkspace.id },
    });
    expect(await screen.findByText("Loading issues…")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Fix search" })).not.toBeInTheDocument();

    resolveSecondPage({
      issues: [{ ...issue, workspaceId: secondWorkspace.id, title: "Other workspace issue" }],
      page: 1,
      limit: 20,
      total: 1,
    });
    expect(await screen.findByRole("heading", { name: "Other workspace issue" })).toBeInTheDocument();
  });
});
