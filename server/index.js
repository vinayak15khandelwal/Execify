require("dotenv").config();
const express = require("express");
const path = require("node:path");
const routes = require("./routes/jobs");
function createApp(queue, token) {
  const app = express();
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    if (!["localhost", "127.0.0.1", "[::1]"].includes(req.hostname))
      return res.sendStatus(403);
    next();
  });
  if (token && token.length >= 24) {
    const { ExpressAdapter } = require("@bull-board/express");
    const { BullAdapter } = require("@bull-board/api/bullAdapter");
    const adapter = new ExpressAdapter();
    adapter.setBasePath("/admin/queues");
    require("@bull-board/api").createBullBoard({
      queues: [new BullAdapter(queue, { readOnlyMode: true })],
      serverAdapter: adapter,
    });
    const expected =
      "Basic " + Buffer.from("admin:" + token).toString("base64");
    app.use(
      "/admin/queues",
      (req, res, next) => {
        if (req.get("authorization") === expected) return next();
        res.set("WWW-Authenticate", 'Basic realm="Execify"').sendStatus(401);
      },
      adapter.getRouter(),
    );
  }
  app.use(
    "/api",
    (req, res, next) => {
      res.set("Cache-Control", "no-store");
      const origin = req.get("origin");
      if (
        origin &&
        origin !== "http://" + req.get("host") &&
        origin !== "http://localhost:5173"
      )
        return res.status(403).json({ error: "Use the local editor." });
      next();
    },
    express.json({ limit: "512kb" }),
  );
  app.use("/api/jobs", routes(queue));
  app.get("/health", async (_, res) => {
    try {
      if (queue.client.status !== "ready" || !(await queue.getWorkers()).length)
        throw Error();
      res.json({ status: "ready" });
    } catch {
      res.status(503).json({ status: "starting" });
    }
  });
  app.use(express.static(path.join(__dirname, "../client/dist")));
  app.use((err, req, res, next) =>
    res
      .status(err.status || 500)
      .json({ error: "Invalid request or service error." }),
  );
  return app;
}
module.exports = { createApp };
if (require.main === module) {
  const { codeQueue } = require("./workers/queue");
  const server = createApp(codeQueue, process.env.EXECIFY_ADMIN_TOKEN).listen(
    4000,
    process.env.HOST || "127.0.0.1",
  );
  for (const signal of ["SIGINT", "SIGTERM"])
    process.once(signal, () => server.close(() => codeQueue.close()));
}
