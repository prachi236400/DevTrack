import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as projectsApi from "./features/projects/projectsApi";
import App from "./App";

describe("App", () => {
  beforeEach(() => {
    vi.spyOn(projectsApi, "listWorkspaces").mockResolvedValue([]);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders the DevTrack heading", () => {
    render(<App />);

    expect(screen.getByRole("heading", { name: "DevTrack" })).toBeInTheDocument();
  });
});
