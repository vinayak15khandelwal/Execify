const test = require("node:test");
const assert = require("node:assert/strict");
const { createApp } = require("./index");
const { classify, runCode } = require("./workers/runner");
async function api(t) {
  const queue = {
    getWaitingCount: async () => 0,
    add: async (_, opts) => ({ id: opts.jobId }),
    getJob: async () => ({ getState: async () => "waiting" }),
  };
  const server = createApp(queue).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => server.close());
  const url = "http://127.0.0.1:" + server.address().port + "/api/jobs";
  return {
    post: (body = { language: "python", code: "print(1)" }) =>
      fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    url,
  };
}
test("polls do not consume the 30 submissions", async (t) => {
  const { post, url } = await api(t);
  const { jobId } = await (await post()).json();
  for (let i = 0; i < 40; i++)
    assert.equal((await fetch(url + "/" + jobId)).status, 200);
  for (let i = 1; i < 30; i++) assert.equal((await post()).status, 202);
  assert.equal((await post()).status, 429);
});
test("reject invalid submissions", async (t) => {
  const { post } = await api(t);
  for (const data of [
    { language: "x" },
    { code: " " },
    { stdin: 4 },
    { stdin: "x".repeat(32001) },
    { code: "€".repeat(17000) },
  ])
    assert.equal(
      (await post({ language: "python", code: "pass", ...data })).status,
      400,
    );
});
test("runtime and compile errors differ", () => {
  assert.equal(classify({ code: 65 }).verdict, "Compilation error");
  assert.equal(
    classify({ code: 70, stderr: "error\nEXECIFY_EXIT=124\n" }).verdict,
    "Runtime error",
  );
  assert.equal(classify({ code: 124 }).timedOut, true);
});
test("preserves whitespace and disables network", async () => {
  const r = await runCode("cpp", "sample", "", async (_, args) => {
    assert.equal(args[args.indexOf("--network") + 1], "none");
    assert.ok(args.includes("--read-only"));
    return { stdout: " hi \n", stderr: "" };
  });
  assert.equal(r.stdout, " hi \n");
});
test("output overflow triggers named cleanup", async () => {
  let name, removed;
  const r = await runCode("javascript", "x", "", async (_, args) => {
    if (args[0] === "run") {
      name = args[2];
      throw { code: "ERR_CHILD_PROCESS_STDIO_MAXBUFFER", killed: true };
    }
    removed = args[2];
  });
  assert.equal(r.verdict, "Output limit exceeded");
  assert.ok(name && name === removed);
});
test("infrastructure errors do not expose command arguments", async () => {
  await assert.rejects(
    runCode("python", "x", "", async () => {
      throw Error("private");
    }),
    /Runner unavailable/,
  );
});
