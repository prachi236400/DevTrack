import { useState } from "react";
import { IssuesPage } from "./features/issues/IssuesPage";
import { ProjectListPage } from "./features/projects/ProjectListPage";

export default function App() {
  const [section, setSection] = useState<"projects" | "issues">("projects");

  return (
    <main>
      <h1>DevTrack</h1>
      <nav aria-label="Main navigation">
        <button type="button" aria-current={section === "projects" ? "page" : undefined} onClick={() => setSection("projects")}>
          Projects
        </button>
        <button type="button" aria-current={section === "issues" ? "page" : undefined} onClick={() => setSection("issues")}>
          Issues
        </button>
      </nav>
      {section === "projects" ? <ProjectListPage /> : <IssuesPage />}
    </main>
  );
}
