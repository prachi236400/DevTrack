import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as projectsApi from "./projectsApi";
import type { Project, ProjectPage, WorkspaceSummary } from "./projectsApi";
import { ProjectListPage } from "./ProjectListPage";

const ownerWorkspace: WorkspaceSummary = {
  id: "507f1f77bcf86cd799439011",
  name: "DevTrack",
  slug: "devtrack",
  role: "owner",
};

const memberWorkspace: WorkspaceSummary = {
  ...ownerWorkspace,
  role: "member",
};

const project: Project = {
  id: "507f1f77bcf86cd799439022",
  workspaceId: ownerWorkspace.id,
  name: "Dashboard",
  description: "Main application dashboard",
  status: "active",
};

const emptyProjectPage = { projects: [], page: 1, limit: 20, total: 0 };

describe("ProjectListPage", () => {
  beforeEach(() => {
    vi.spyOn(projectsApi, "listWorkspaces").mockResolvedValue([ownerWorkspace]);
    vi.spyOn(projectsApi, "listProjects").mockResolvedValue({
      ...emptyProjectPage,
      projects: [project],
      total: 1,
    });
    vi.spyOn(projectsApi, "getProject").mockResolvedValue(project);
    vi.spyOn(projectsApi, "createProject").mockResolvedValue(project);
    vi.spyOn(projectsApi, "updateProject").mockResolvedValue(project);
    vi.spyOn(projectsApi, "deleteProject").mockResolvedValue();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows projects and opens a project detail view", async () => {
    render(<ProjectListPage />);

    expect(await screen.findByRole("button", { name: /Dashboard/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Dashboard/ }));

    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit project" })).toBeInTheDocument();
  });

  it("shows projects read-only to members", async () => {
    vi.spyOn(projectsApi, "listWorkspaces").mockResolvedValue([memberWorkspace]);
    render(<ProjectListPage />);

    expect(await screen.findByRole("button", { name: /Dashboard/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "New project" })).not.toBeInTheDocument();
  });

  it("shows a loading state followed by the empty state", async () => {
    let resolveProjects: (result: ProjectPage) => void = () => {};
    const pendingProjects = new Promise<ProjectPage>((resolve) => {
      resolveProjects = resolve;
    });
    vi.spyOn(projectsApi, "listProjects").mockReturnValue(pendingProjects);
    render(<ProjectListPage />);

    expect(await screen.findByText("Loading projects…")).toBeInTheDocument();
    resolveProjects(emptyProjectPage);
    expect(await screen.findByRole("heading", { name: "No projects yet" })).toBeInTheDocument();
  });

  it("submits a new project and shows success feedback", async () => {
    const listProjects = vi.spyOn(projectsApi, "listProjects");
    listProjects
      .mockResolvedValueOnce(emptyProjectPage)
      .mockResolvedValue({ ...emptyProjectPage, projects: [project], total: 1 });
    const create = vi.spyOn(projectsApi, "createProject");

    render(<ProjectListPage />);
    fireEvent.click(await screen.findByRole("button", { name: "New project" }));
    fireEvent.change(screen.getByLabelText("Project name"), {
      target: { value: "Dashboard" },
    });
    fireEvent.change(screen.getByLabelText("Description"), {
      target: { value: "Main application dashboard" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create project" }));

    await screen.findByText("Project created.");
    expect(create).toHaveBeenCalledWith(ownerWorkspace.id, {
      name: "Dashboard",
      description: "Main application dashboard",
    });
    await waitFor(() => expect(screen.getByRole("button", { name: /Dashboard/ })).toBeVisible());
  });

  it("renders workspace request errors with a retry action", async () => {
    vi.spyOn(projectsApi, "listWorkspaces").mockRejectedValue(new Error("Sign in required"));
    render(<ProjectListPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Sign in required");
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });
});
