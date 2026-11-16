const assert = require("node:assert/strict");
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const get = (path, options) =>
  fetch("http://127.0.0.1:4000" + path, {
    signal: AbortSignal.timeout(5000),
    ...options,
  });
async function check() {
  for (let i = 0; i < 60; i++) {
    if (
      await get("/health")
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    if (i === 59) throw Error("Worker or Redis did not start");
    await wait(1000);
  }
  const examples = {
    python: "print(input())",
    javascript: 'console.log(require("fs").readFileSync(0,"utf8").trim())',
    cpp: "#include <iostream>\nint main(){std::string s;std::cin>>s;std::cout<<s<<std::endl;}",
  };
  for (const [language, code] of [
    ...Object.entries(examples),
    ["suite", examples.python],
  ]) {
    const payload =
      language === "suite"
        ? {
            language: "python",
            code,
            cases: [
              { stdin: "yes", expected: "yes" },
              { stdin: "no", expected: "yes" },
            ],
          }
        : { language, code, stdin: "Execify\n" };
    const response = await get("/api/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const info = await response.json();
    assert.equal(response.status, 202, info.error);
    let job;
    for (let i = 0; i < 100; i++) {
      await wait(600);
      job = await (await get("/api/jobs/" + info.jobId)).json();
      if (job.error) throw Error(language + " " + job.error);
      if (job.status === "completed") break;
    }
    if (language === "suite") {
      assert.deepEqual(
        job.result.results.map((r) => r.verdict),
        ["Accepted", "Wrong answer"],
      );
      console.log("Suite PASS");
      continue;
    }
    assert.equal(job.result?.exitCode, 0, language + " " + JSON.stringify(job));
    assert.equal(job.result.stdout, "Execify\n");
    console.log(language, "PASS", job.result.executionTime, "ms");
  }
}
check().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
