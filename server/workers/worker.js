require("dotenv").config();
const { codeQueue } = require("./queue");
const { runCode } = require("./runner");
codeQueue.process(3, ({ data }) =>
  runCode(data.language, data.code, data.stdin),
);
codeQueue.on("failed", (job) => console.error("Worker failure", job?.id));
for (const signal of ["SIGTERM", "SIGINT"])
  process.once(signal, async () => {
    await codeQueue.close();
    process.exit(0);
  });
