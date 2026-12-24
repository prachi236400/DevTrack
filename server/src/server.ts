import app from "./app.js";
import { connectDatabase } from "./config/database.js";
import { env } from "./config/env.js";

async function startServer(): Promise<void> {
  await connectDatabase(env.MONGODB_URI);
  app.listen(env.PORT, () => {
    console.log(`DevTrack API listening on port ${env.PORT}`);
  });
}

void startServer().catch((error: unknown) => {
  console.error("Failed to start DevTrack API", error);
  process.exitCode = 1;
});
