import pg from "pg";
import { loadConfig } from "./config.js";
import { createFollowUpRunner } from "./follow-up-runner.js";
import { PgFlwRawRepository } from "./flw/flw-raw-repository.js";
import { createHttpServer } from "./http/server.js";

const config = loadConfig();
const followUpRunner = createFollowUpRunner(config);
const flwPool = new pg.Pool({ connectionString: config.databaseUrl });
const flwRawRepository = new PgFlwRawRepository(flwPool);

const httpServer = createHttpServer({
  config,
  flwRawRepository,
  followUpRunner
});

httpServer.listen(config.httpPort, () => {
  console.log(`HTTP server listening on port ${config.httpPort}`);
});

async function shutdown(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    httpServer.close((error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });

  await flwRawRepository.close();
}

process.on("SIGINT", () => {
  shutdown()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error("Shutdown failed", error);
      process.exit(1);
    });
});

process.on("SIGTERM", () => {
  shutdown()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error("Shutdown failed", error);
      process.exit(1);
    });
});
