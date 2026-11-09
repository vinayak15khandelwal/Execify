import { useState, useRef, useEffect } from "react";
import Editor, { loader } from "@monaco-editor/react";
import { Play, Terminal, Sun, Moon, Copy, RotateCcw } from "lucide-react";
import "./style.css";

loader.config({
  paths: {
    vs: import.meta.env.DEV ? "/node_modules/monaco-editor/min/vs" : "/vs",
  },
});
const languages = {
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
const starter = (id) => ({ code: languages[id][2], stdin: languages[id][3] });
function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem("execify." + key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function save(key, value) {
  try {
    localStorage.setItem("execify." + key, JSON.stringify(value));
  } catch {}
}
async function request(url, signal, body) {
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
export default function App() {
  const [lang, select] = useState("python");
  const [drafts, setDrafts] = useState(() => read("drafts", {}));
  const [history, setHistory] = useState(() => read("runs", []));
  const [dark, setDark] = useState(() => read("dark", true));
  const [status, setStatus] = useState("");
  const [result, setResult] = useState(null);
  const [message, notify] = useState("");
  const current = useRef(null);
  const draft = drafts[lang] ?? starter(lang);
  const busy = !!status;
  function edit(change) {
    setDrafts((prev) => ({
      ...prev,
      [lang]: { ...(prev[lang] ?? starter(lang)), ...change },
    }));
  }
  useEffect(() => save("drafts", drafts), [drafts]);
  useEffect(() => save("dark", dark), [dark]);
  useEffect(() => save("runs", history), [history]);
  useEffect(
    () => () => {
      current.current?.abort();
      current.current = null;
    },
    [],
  );
  async function run() {
    if (current.current || !draft.code.trim()) return;
    const controller = new AbortController();
    current.current = controller;
    const timer = setTimeout(() => controller.abort(), 90000);
    setStatus("Submitting");
    setResult(null);
    notify("");
    try {
      const { jobId } = await request("", controller.signal, {
        language: lang,
        ...draft,
      });
      setStatus("Queued");
      while (current.current === controller) {
        await new Promise((resolve) => setTimeout(resolve, 600));
        const job = await request("/" + jobId, controller.signal);
        if (current.current !== controller) return;
        if (job.status === "failed") throw Error(job.error);
        if (job.status === "completed") {
          setResult(job.result);
          setHistory((old) =>
            [
              {
                lang,
                ...draft,
                time: new Date().toLocaleString(),
                verdict: job.result.verdict,
              },
              ...old,
            ].slice(0, 10),
          );
          break;
        }
        setStatus(job.status === "active" ? "Running" : "Queued");
      }
    } catch (err) {
      if (current.current === controller)
        setResult({
          verdict: "Service error",
          stderr: controller.signal.aborted
            ? "Stopped waiting after 90 seconds. The job may still finish."
            : err.message,
        });
    } finally {
      clearTimeout(timer);
      if (current.current === controller) {
        current.current = null;
        setStatus("");
      }
    }
  }
  useEffect(() => {
    function shortcut(e) {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        run();
      }
    }
    window.addEventListener("keydown", shortcut, true);
    return () => window.removeEventListener("keydown", shortcut, true);
  });
  function switchTo(id) {
    select(id);
    setResult(null);
    notify("");
  }
  return (
    <main className={dark ? "dark" : ""}>
      <header>
        <Terminal size={22} />
        <strong>Execify</strong>
        <small>LOCAL WORKSPACE</small>
        <button
          className="right"
          aria-label="Toggle theme"
          onClick={() => setDark(!dark)}
        >
          {dark ? <Sun /> : <Moon />}
        </button>
        <button
          className="run"
          disabled={busy || !draft.code.trim()}
          onClick={run}
        >
          <Play /> {status || "Run code"}
        </button>
      </header>
      <div className="workspace">
        <section>
          <nav>
            {Object.entries(languages).map(([id, [label]]) => (
              <button
                key={id}
                disabled={busy}
                aria-pressed={lang === id}
                onClick={() => switchTo(id)}
              >
                {label}
              </button>
            ))}
          </nav>
          <div className="bar">
            <span>{languages[lang][1]}</span>
            <span className="right">{message}</span>
            <button
              title="Copy code"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(draft.code);
                  notify("Copied");
                } catch {
                  notify("Copy unavailable");
                }
              }}
            >
              <Copy />
            </button>
            <button
              disabled={busy}
              title="Reset current draft"
              onClick={() => {
                if (confirm("Replace this draft with the example?")) {
                  edit(starter(lang));
                  setResult(null);
                }
              }}
            >
              <RotateCcw />
            </button>
          </div>
          <div className="editor">
            <Editor
              path={languages[lang][1]}
              language={lang}
              value={draft.code}
              onChange={(code) => edit({ code: code ?? "" })}
              theme={dark ? "vs-dark" : "light"}
              options={{
                readOnly: busy,
                fontSize: 15,
                minimap: { enabled: false },
                padding: { top: 15 },
                automaticLayout: true,
                scrollBeyondLastLine: false,
              }}
            />
          </div>
        </section>
        <aside>
          <section>
            <label htmlFor="input">Standard input</label>
            <textarea
              id="input"
              disabled={busy}
              value={draft.stdin}
              onChange={(e) => edit({ stdin: e.target.value })}
            />
          </section>
          <section className="output" aria-live="polite">
            <div className="bar">
              Output{" "}
              <span className="right">
                {result?.executionTime != null && result.executionTime + " ms"}
              </span>
            </div>
            {busy ? (
              <p>{status}…</p>
            ) : !result ? (
              <p>Run your code to see the result here.</p>
            ) : (
              <>
                <b className={result.exitCode === 0 ? "ok" : "bad"}>
                  {result.verdict}
                </b>
                {result.exitCode != null && " · Exit " + result.exitCode}
                {result.stdout && <pre>{result.stdout}</pre>}
                {result.stderr && <pre className="bad">{result.stderr}</pre>}
                {!result.stdout && !result.stderr && <p>No output.</p>}
              </>
            )}
          </section>
          <section>
            <div className="bar">
              Recent runs{" "}
              <button className="right" onClick={() => setHistory([])}>
                Clear
              </button>
            </div>
            <div className="history">
              {history.length === 0 ? (
                <p>Last 10 runs saved in this browser.</p>
              ) : (
                history.map((h, i) => (
                  <button
                    key={i}
                    disabled={busy}
                    title={h.time}
                    onClick={() => {
                      if (
                        confirm("Restore this run over its language draft?")
                      ) {
                        switchTo(h.lang);
                        setDrafts((prev) => ({
                          ...prev,
                          [h.lang]: { code: h.code, stdin: h.stdin },
                        }));
                      }
                    }}
                  >
                    {languages[h.lang][0]} · {h.verdict}
                  </button>
                ))
              )}
            </div>
          </section>
        </aside>
      </div>
      <footer>
        Ctrl + Enter to run · 256 MB · 10 s runtime · Drafts and recent runs
        stored locally
      </footer>
    </main>
  );
}
