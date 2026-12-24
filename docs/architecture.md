# DevTrack architecture

DevTrack is a strict TypeScript MERN application organized as npm workspaces:

- `client/` contains the React + Vite browser application and typed API adapters.
- `server/` contains the Express API, validation, authentication, authorization, data models, and tests.
- `shared/` contains browser/server-safe shared TypeScript contracts.

## Backend boundaries

Express app configuration is in `server/src/app.ts`; database connection and process startup are in `server/src/server.ts`. Feature modules use routes, controllers, validation schemas, and service functions. Zod schemas validate request bodies, URL parameters, and query strings. Services own workspace-scoped reads and mutations. Mongoose schemas define persisted data and indexes.

The API is versioned under `/api/v1`. Health is exposed at `GET /api/v1/health`. Interactive API documentation is served at `/api/docs`, and its OpenAPI 3.0.3 JSON is at `/api/docs/openapi.json`.

## Authentication and workspace access

Registration and login issue an HS256 JWT in the `devtrack_access_token` HttpOnly cookie. The cookie uses `SameSite=Lax`, is `Secure` in production, and expires with the one-hour token. The signing key is supplied through validated environment configuration; secrets and connection strings must not be committed or included in API documentation.

Protected workspace routes authenticate the caller and resolve their workspace role before entering controllers. Owners are determined by the workspace owner reference; admins and members are represented by workspace membership records. Services scope project, issue, and dashboard data to the resolved workspace. A client-supplied workspace ID is only a route selector and does not grant access.

| Operation | Owner | Admin | Member |
| --- | --- | --- | --- |
| Read workspace projects, issues, and dashboard | Yes | Yes | Yes |
| Create, update, or delete projects | Yes | Yes | No |
| Create and update ordinary issue fields | Yes | Yes | Yes |
| Change issue assignment | Yes | Yes | Only for issues reported by that member |
| Delete an issue | Yes | Yes | Only issues reported by that member |
| Add a workspace member | Yes | Yes | No |
| Grant the admin role | Yes | No | No |

Membership records currently have no separate active/inactive state; a membership record is treated as active.

## Data model

- `User`: normalized email, display name, and a bcrypt password hash excluded from default query projections.
- `Workspace`: name, unique slug, and owner user reference.
- `WorkspaceMembership`: user/workspace references and the admin or member role.
- `Project`: workspace and creator references, name, description, and active/archived status.
- `Issue`: workspace, project, reporter, optional assignee, title, description, status, and priority.

Issues reference projects and users. Issue creation and assignment verify the referenced project or assignee is within the same workspace. Workspace-scoped compound indexes support common issue filters and project lists.

## Dashboard aggregation

`GET /api/v1/workspaces/:workspaceId/dashboard` is available to workspace members. The service matches the resolved workspace ID first, then uses a MongoDB `$facet` to calculate totals, status counts, priority counts, and assignment counts in the database. The response includes every known status and priority with zero for empty categories. `assignedIssues` is computed as `totalIssues - unassignedIssues`, ensuring those two counts sum to the total.

## Verification

Run these commands from the repository root:

- `npm run typecheck` — strict checks for shared, server, and client workspaces.
- `npm test` — Jest/Supertest backend tests and Vitest/Testing Library frontend tests.
- `npm run build` — shared and server TypeScript compilation and the Vite production build.

Backend integration tests use `mongodb-memory-server`. The OpenAPI specification is served directly from the server and tested against its registered paths. Swagger UI’s presentation assets are currently loaded from a pinned unpkg URL; serving those assets locally would remove the documentation UI’s network dependency.

## MVP limitations

- Logout clears the cookie but does not revoke a copied stateless JWT before its expiry.
- Workspace membership does not yet support suspension or removal.
- Dashboard statistics cover issue counts only; there are no comments, activity history, or time-series analytics.
- Swagger UI depends on external pinned assets, though the OpenAPI JSON endpoint itself is local.
