const { runCode } = require("./runner");
const normalize = (text) => text.replace(/\r\n/g, "\n").replace(/\n$/, "");
function validCases(cases) {
  const small = (text) =>
    typeof text === "string" && Buffer.byteLength(text) <= 16000;
  return (
    Array.isArray(cases) &&
    cases.length >= 1 &&
    cases.length <= 5 &&
    cases.every((c) => c && small(c.stdin) && small(c.expected))
  );
}
async function judge(
  { language, code, stdin, cases },
  progress = async () => {},
  run = runCode,
) {
  if (!cases) return run(language, code, stdin);
  const results = [];
  for (const c of cases) {
    const result = await run(language, code, c.stdin);
    const verdict =
      result.exitCode === 0
        ? normalize(result.stdout) === normalize(c.expected)
          ? "Accepted"
          : "Wrong answer"
        : result.verdict;
    results.push({ ...result, verdict });
    await progress(results.length);
  }
  const passed = results.filter((r) => r.verdict === "Accepted").length;
  return {
    results,
    passed,
    verdict:
      results.find((r) => r.verdict !== "Accepted")?.verdict || "Accepted",
    executionTime: results.reduce((sum, r) => sum + r.executionTime, 0),
  };
}
module.exports = { judge, validCases };
