import "dotenv/config";
import mongoose from "mongoose";
import cron from "node-cron";
import axios from "axios";
import app from "./app.js";
import connectDB from "./config/db.js";

const PORT = process.env.PORT || 8000;
let server;
let keepAliveTask = null;

const startKeepAlive = () => {
  const baseUrl =
    process.env.KEEP_ALIVE_URL ||
    process.env.RENDER_EXTERNAL_URL ||
    (process.env.NODE_ENV === "production" ? "https://waymark-4prb.onrender.com" : "");

  if (!baseUrl) return;

  const healthUrl = `${baseUrl.replace(/\/$/, "")}/health`;
  keepAliveTask = cron.schedule("*/14 * * * *", async () => {
    try {
      await axios.get(healthUrl, { timeout: 10000 });
    } catch (err) {
      console.warn("⚠️ Keep-alive ping failed:", err.message);
    }
  });
  console.log(`💓 Keep-alive cron active (every 14m -> ${healthUrl})`);
};

const startServer = async () => {
  try {
    await connectDB();
    server = app.listen(PORT, () => {
      console.log(`🚀 Server running in [${process.env.NODE_ENV || "development"}] mode on port http://localhost:${PORT}`);
      startKeepAlive();
    });
  } catch (error) {
    console.error("💥 Failed to start server:", error.message);
    process.exit(1);
  }
};

startServer();

const gracefulShutdown = (signal) => {
  console.log(`\n⚠️ Received ${signal}. Initiating graceful shutdown...`);
  if (keepAliveTask) {
    keepAliveTask.stop();
    keepAliveTask = null;
  }
  if (server) {
    server.close(async () => {
      console.log("🔒 HTTP server closed.");
      try {
        await mongoose.connection.close(false);
        console.log("🔒 MongoDB connection closed.");
        process.exit(0);
      } catch (err) {
        console.error("❌ Error closing MongoDB connection:", err);
        process.exit(1);
      }
    });
    setTimeout(() => {
      console.error("💥 Forced shutdown due to timeout.");
      process.exit(1);
    }, 10000);
  } else {
    process.exit(0);
  }
};

process.on("SIGINT", () => gracefulShutdown("SIGINT"));
process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
process.on("unhandledRejection", (reason, promise) => {
  console.error("💥 Unhandled Rejection at:", promise, "reason:", reason);
  gracefulShutdown("unhandledRejection");
});
process.on("uncaughtException", (error) => {
  console.error("💥 Uncaught Exception thrown:", error);
  gracefulShutdown("uncaughtException");
});
