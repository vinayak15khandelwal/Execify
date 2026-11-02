const { execFile } = require("node:child_process");
const { randomUUID } = require("node:crypto");
const execute = require("node:util").promisify(execFile);
const images = { python: "python", javascript: "node", cpp: "cpp" };
const encode = (text) => Buffer.from(text).toString("base64");

function classify(err) {
  const stderr = err.stderr || "";
  const stdout = err.stdout || "";
  if (err.code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER")
    return {
      stdout: "",
      stderr: "Output exceeded 256 KiB per stream.",
      verdict: "Output limit exceeded",
      exitCode: null,
    };
  if (err.killed || err.code === 124 || err.code === "ETIMEDOUT")
    return {
      stdout,
      stderr: "Execution deadline reached.",
      verdict: "Time limit exceeded",
      exitCode: 124,
      timedOut: true,
    };
  if (err.code === 65)
    return { stdout, stderr, verdict: "Compilation error", exitCode: 65 };
  if (err.code === 70) {
    const match = stderr.match(/\nEXECIFY_EXIT=(\d+)\n$/);
    return {
      stdout,
      stderr: match ? stderr.slice(0, match.index) : stderr,
      verdict: "Runtime error",
      exitCode: match ? Number(match[1]) : 70,
    };
  }
  if (err.code === 137)
    return {
      stdout,
      stderr: stderr || "Process killed.",
      verdict: "Process terminated",
      exitCode: 137,
    };
  throw Error("Runner unavailable");
}

async function runCode(language, code, stdin = "", invoke = execute) {
  if (!Object.hasOwn(images, language)) throw Error("Unsupported language");
  const start = Date.now();
  const name = "execify-" + randomUUID();
  const cpp = language === "cpp";
  const args = [
    "run",
    "--name",
    name,
    "--rm",
    "--pull=never",
    "--network",
    "none",
    "--memory",
    "256m",
    "--memory-swap",
    "256m",
    "--cpus",
    "0.5",
    "--pids-limit",
    "64",
    "--ulimit",
    "nofile=64:64",
    "--read-only",
    "--cap-drop=ALL",
    "--security-opt",
    "no-new-privileges",
    "--tmpfs",
    "/tmp:rw,nosuid,nodev,mode=1777,size=32m," + (cpp ? "exec" : "noexec"),
    "-e",
    "CODE=" + encode(code),
    "-e",
    "STDIN_DATA=" + encode(stdin),
    "execify-" + images[language] + ":local",
  ];
  let result;
  try {
    const streams = await invoke("docker", args, {
      timeout: cpp ? 31000 : 15000,
      maxBuffer: 262144,
      killSignal: "SIGKILL",
    });
    result = { ...streams, verdict: "Success", exitCode: 0 };
  } catch (err) {
    if (
      err.killed ||
      err.signal ||
      err.code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER" ||
      err.code === "ETIMEDOUT"
    ) {
      try {
        await invoke("docker", ["rm", "-f", name], { timeout: 5000 });
      } catch {
        console.warn("Check container cleanup", name);
      }
    }
    result = classify(err);
  }
  return { timedOut: false, ...result, executionTime: Date.now() - start };
}
module.exports = { runCode, classify };
