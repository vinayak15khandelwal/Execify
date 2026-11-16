const { validCases } = require("../workers/judge");
const express = require("express");
const { randomUUID } = require("node:crypto");
const rateLimit = require("express-rate-limit");

module.exports = (queue) => {
  const router = express.Router();
  const limit = (max) =>
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max,
      message: { error: "Request limit reached. Try again later." },
    });
  router.post("/", limit(30), async (req, res) => {
    const { language, code, stdin = "", cases } = req.body || {};
    if (!["python", "javascript", "cpp"].includes(language))
      return res.status(400).json({ error: "Unsupported language." });
    if (
      typeof code !== "string" ||
      !code.trim() ||
      Buffer.byteLength(code) > 50000
    )
      return res
        .status(400)
        .json({ error: "Enter code up to 50,000 UTF-8 bytes." });
    if (typeof stdin !== "string" || Buffer.byteLength(stdin) > 32000)
      return res
        .status(400)
        .json({ error: "Input must be text up to 32,000 UTF-8 bytes." });
    if (cases !== undefined && !validCases(cases))
      return res
        .status(400)
        .json({
          error:
            "Provide 1–5 cases with input and expected output up to 16,000 bytes each.",
        });
    try {
      if ((await queue.getWaitingCount()) >= 30)
        return res
          .status(503)
          .json({ error: "Queue busy. Please retry later." });
      const job = await queue.add(
        {
          language,
          code,
          stdin,
          cases: cases?.map(({ stdin, expected }) => ({ stdin, expected })),
        },
        { jobId: randomUUID() },
      );
      res.status(202).json({ jobId: job.id });
    } catch {
      res.status(503).json({ error: "Queue unavailable." });
    }
  });
  router.get("/:id", limit(3000), async (req, res) => {
    try {
      const id = req.params.id;
      const job = /^[a-f0-9-]{36}$/.test(id) && (await queue.getJob(id));
      if (!job)
        return res.status(404).json({ error: "Job expired or missing." });
      const status = await job.getState();
      const body = { jobId: id, status, finished: job.progress?.() || 0 };
      if (status === "completed") {
        body.result = job.returnvalue ?? (await queue.getJob(id))?.returnvalue;
        if (!body.result) body.status = "active";
      }
      if (status === "failed")
        body.error = "Execution service unavailable. Check the worker logs.";
      res.json(body);
    } catch {
      res.status(503).json({ error: "Cannot read job status." });
    }
  });
  return router;
};
