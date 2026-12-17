import dotenv from "dotenv";
import { getConfig, getJwtSecret } from "./src/config/config.js";
import { connectDB, disconnectDB } from "./src/config/mongo.config.js";
import { createApp } from "./src/createApp.js";
import { logger } from "./src/utils/logger.js";

dotenv.config();

const startServer = async () => {
  const config = getConfig();
  // Fail fast if production JWT secret is missing/weak
  getJwtSecret();

  await connectDB(config.mongoUri);

  const app = createApp();
  const server = app.listen(config.port, () => {
    logger.info("Server started", {
      port: config.port,
      appUrl: config.appUrl,
      nodeEnv: config.nodeEnv,
    });
  });

  const shutdown = async (signal) => {
    logger.info("Graceful shutdown initiated", { signal });
    const forceExitTimer = setTimeout(() => {
      logger.error("Forced shutdown after timeout");
      process.exit(1);
    }, 10_000);
    if (typeof forceExitTimer.unref === "function") {
      forceExitTimer.unref();
    }

    server.close(async () => {
      try {
        await disconnectDB();
        process.exit(0);
      } catch (err) {
        logger.error("Error during shutdown", { error: err.message });
        process.exit(1);
      }
    });
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
};

startServer().catch((err) => {
  logger.error("Failed to start server", { error: err.message });
  process.exit(1);
});
