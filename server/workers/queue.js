const Bull = require("bull");
const codeQueue = new Bull(
  "execify-v2",
  process.env.REDIS_URL || "redis://localhost:6379",
  {
    defaultJobOptions: { attempts: 1, removeOnComplete: 50, removeOnFail: 20 },
    settings: { maxStalledCount: 1 },
  },
);
codeQueue.on("error", (e) => console.error("Redis:", e.message));
module.exports = { codeQueue };
