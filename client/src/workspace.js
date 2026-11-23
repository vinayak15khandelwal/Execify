export const languages = {
  python: [
    "Python 3.12",
    "main.py",
    'from sys import stdin\nname = stdin.readline().strip() or "world"\nprint(f"Hello, {name}!")\n',
    "Execify",
  ],
  javascript: [
    "Node.js 22",
    "main.js",
    'const name = require("fs").readFileSync(0, "utf8").trim()\nconsole.log("Hello, " + (name || "world") + "!")\n',
    "Execify",
  ],
  cpp: [
    "C++17",
    "main.cpp",
    '#include <iostream>\n#include <string>\nusing namespace std;\n\nint main() {\n    string name;\n    getline(cin, name);\n    cout << "Hello, " << (name.empty() ? "world" : name) << "!\\n";\n}\n',
    "Execify",
  ],
};
export const starter = (id) => ({
  code: languages[id][2],
  stdin: languages[id][3],
  cases: ["Execify", "Ada", ""].map((name) => ({
    stdin: name,
    expected: "Hello, " + (name || "world") + "!",
  })),
});
export function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem("execify." + key)) ?? fallback;
  } catch {
    return fallback;
  }
}
export function save(key, value) {
  try {
    localStorage.setItem("execify." + key, JSON.stringify(value));
  } catch {}
}
export async function request(url, signal, body) {
  const response = await fetch("/api/jobs" + url, {
    signal,
    ...(body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.error || "Service unavailable");
  return data;
}
