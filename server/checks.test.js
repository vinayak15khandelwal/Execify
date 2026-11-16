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
const { judge } = require("./workers/judge");
test("suite input bounds and empty output", async (t) => {
  const { post } = await api(t);
  const c = { stdin: "", expected: "" };
  for (const cases of [
    [],
    null,
    [c, null],
    [{ stdin: "" }],
    Array(6).fill(c),
    [{ ...c, expected: "€".repeat(5400) }],
  ])
    assert.equal(
      (await post({ language: "cpp", code: "a", cases })).status,
      400,
    );
  assert.equal(
    (await post({ language: "cpp", code: "a", cases: Array(5).fill(c) }))
      .status,
    202,
  );
});
test("judge keeps order and significant whitespace", async () => {
  const seen = [];
  const cases = ["a\r\n", "a ", " a", "a\n\n", ""].map((stdin) => ({
    stdin,
    expected: stdin ? "a" : "",
  }));
  const out = await judge(
    { cases },
    (n) => seen.push(n),
    async (_, __, stdout) => ({ exitCode: 0, stdout, executionTime: 3 }),
  );
  assert.deepEqual(seen, [1, 2, 3, 4, 5]);
  assert.equal(out.passed, 2);
  assert.equal(out.executionTime, 15);
  assert.deepEqual(
    out.results.map((r) => r.verdict),
    ["Accepted", "Wrong answer", "Wrong answer", "Wrong answer", "Accepted"],
  );
});
test("program errors take priority over matching stdout", async () => {
  for (const verdict of [
    "Runtime error",
    "Compilation error",
    "Time limit exceeded",
    "Output limit exceeded",
  ]) {
    const out = await judge(
      { cases: [{ stdin: "", expected: "" }] },
      undefined,
      async () => ({ exitCode: 1, stdout: "", verdict, executionTime: 1 }),
    );
    assert.equal(out.passed, 0);
    assert.equal(out.verdict, verdict);
  }
});
test("ordinary runs are not graded", async () => {
  const result = { exitCode: 0, stdout: "ok", verdict: "Success" };
  assert.equal(
    await judge({ stdin: "" }, undefined, async () => result),
    result,
  );
});
