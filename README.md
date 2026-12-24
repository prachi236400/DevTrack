# DevTrack

DevTrack is a TypeScript MERN application for developer issue and project management.

## Prerequisites

- Node.js 20 or newer
- npm
- MongoDB for API development

## Setup

1. Install dependencies from the repository root with `npm install`.
2. Copy `.env.example` to `.env` and configure the values for your local environment.
3. Start the API and web client together with `npm run dev`.

The Vite development server proxies `/api` requests to the Express API on port 4000.

## Scripts

- `npm run dev` starts the API with `tsx` and the Vite client.
- `npm run typecheck` runs strict TypeScript checks in each workspace.
- `npm test` runs the client and API test suites.
- `npm run build` builds the shared package, compiles the API, and builds the client.

The API health endpoint is `GET /api/v1/health`. The client is served by Vite at `http://localhost:5173`.

## Structure

- `client/` — React + Vite frontend.
- `server/` — Express API.
- `shared/` — types shared by the client and server.
- `docs/` — project documentation.
