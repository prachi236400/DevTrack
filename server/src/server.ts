import app from "./app.js";
import { connectDatabase } from "./config/database.js";
import { loadEnvironment } from "./config/env.js";

const environment = loadEnvironment();

async function startServer(): Promise<void> {
  await connectDatabase(environment.MONGODB_URI);
  app.listen(environment.PORT, () => {
    console.log(`DevTrack API listening on port ${environment.PORT}`);
  });
}

void startServer().catch((error: unknown) => {
  console.error("Failed to start DevTrack API", error);
  process.exitCode = 1;
});
