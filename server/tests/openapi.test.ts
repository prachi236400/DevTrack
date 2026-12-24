import request from "supertest";
import app from "../src/app.js";
import { openApiDocument } from "../src/docs/openapi.js";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function collectReferences(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.flatMap(collectReferences);
  }
  if (!isRecord(value)) {
    return [];
  }

  const ownReference =
    typeof value.$ref === "string" && value.$ref.startsWith("#/components/schemas/")
      ? [value.$ref.slice("#/components/schemas/".length)]
      : [];
  return [...ownReference, ...Object.values(value).flatMap(collectReferences)];
}

describe("OpenAPI documentation", () => {
  it("serves Swagger UI and the OpenAPI document from the documented endpoints", async () => {
    const page = await request(app).get("/api/docs");
    const specification = await request(app).get("/api/docs/openapi.json");

    expect(page.status).toBe(200);
    expect(page.text).toContain("swagger-ui");
    expect(page.text).toContain("/api/docs/openapi.json");
    expect(specification.status).toBe(200);
    expect(specification.body).toEqual(openApiDocument);
  });

  it("documents every registered API route and cookie authentication without sensitive configuration", () => {
    expect(openApiDocument.openapi).toBe("3.0.3");
    const documentedOperations = Object.fromEntries(
      Object.entries(openApiDocument.paths)
        .map(([path, operations]) => [path, Object.keys(operations).sort()])
        .sort(([left], [right]) => String(left).localeCompare(String(right))),
    );
    expect(documentedOperations).toEqual({
      "/auth/login": ["post"],
      "/auth/logout": ["post"],
      "/auth/me": ["get"],
      "/auth/register": ["post"],
      "/health": ["get"],
      "/workspaces": ["get", "post"],
      "/workspaces/{workspaceId}/dashboard": ["get"],
      "/workspaces/{workspaceId}/issues": ["get", "post"],
      "/workspaces/{workspaceId}/issues/{issueId}": ["delete", "get", "patch"],
      "/workspaces/{workspaceId}/members": ["get", "post"],
      "/workspaces/{workspaceId}/projects": ["get", "post"],
      "/workspaces/{workspaceId}/projects/{projectId}": ["delete", "get", "patch"],
    });

    expect(openApiDocument.components.securitySchemes.cookieAuth).toMatchObject({
      type: "apiKey",
      in: "cookie",
      name: "devtrack_access_token",
    });

    const serialized = JSON.stringify(openApiDocument);
    expect(serialized).not.toContain("JWT_SECRET");
    expect(serialized).not.toContain("MONGODB_URI");
    expect(serialized).not.toContain("passwordHash");
    expect(collectReferences(openApiDocument)).toEqual(
      expect.arrayContaining(Object.keys(openApiDocument.components.schemas)),
    );
    for (const reference of collectReferences(openApiDocument)) {
      expect(openApiDocument.components.schemas).toHaveProperty(reference);
    }
  });
});
