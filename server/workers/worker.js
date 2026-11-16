require("dotenv").config();
const { codeQueue } = require("./queue");
const { judge } = require("./judge");
codeQueue.process(3, (job) => judge(job.data, (count) => job.progress(count)));
codeQueue.on("failed", (job) => console.error("Worker failure", job?.id));
for (const signal of ["SIGTERM", "SIGINT"])
  process.once(signal, async () => {
    await codeQueue.close();
    process.exit(0);
  });
