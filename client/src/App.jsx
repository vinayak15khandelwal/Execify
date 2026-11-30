import { useState, useEffect, useRef } from "react";
import {
  Play,
  Settings2,
  Sun,
  Moon,
  Plus,
  Trash2,
  TerminalSquare,
  History,
  ListChecks,
  TextCursorInput,
  ChevronsRight,
  ShieldCheck,
  Clock3,
  MemoryStick,
  GripVertical,
  Check,
  Copy,
} from "lucide-react";
import { CodePane } from "./CodePane";
import { Results, PastRuns } from "./Results";
import { read, save, request, starter, languages } from "./workspace";
import "./style.css";

function useSaved(key, initial) {
  const [value, set] = useState(() => read(key, initial));
  useEffect(() => save(key, value), [value]);
  return [value, set];
}
const tabs = [
  ["Input", TextCursorInput],
  ["Test cases", ListChecks],
  ["Console", TerminalSquare],
  ["History", History],
];
export default function App() {
  const [lang, select] = useSaved("language", "python");
  const [drafts, setDrafts] = useSaved("drafts", {});
  const [history, setHistory] = useSaved("runs", []);
  const [dark, setDark] = useSaved("dark", true);
  const [settings, configure] = useSaved("settings", { font: 15, wrap: true });
  const palette = ["graphite","sand","clay","pearl"].includes(settings.palette) ? settings.palette : "graphite";
  const [width, setWidth] = useSaved("split", 60);
  const [focus, setFocus] = useState(false);
  const [open, setOpen] = useState(false);
  const [plain, setPlain] = useState(false);
  const [tab, show] = useState("Test cases");
  const [index, pick] = useState(0);
  const [record, result] = useState(null);
  const [message, notify] = useState("");
  const [status, setStatus] = useState("");
  const [online, connect] = useState(null);
  const running = useRef(null);
  const busy = !!status;
  const draft = { ...starter(lang), ...drafts[lang] };
  const cases = draft.cases;
  const active = cases[index] ?? cases[0];
  function edit(change) {
    setDrafts((prev) => ({
      ...prev,
      [lang]: { ...starter(lang), ...prev[lang], ...change },
    }));
  }
  function updateCase(change) {
    edit({
      cases: cases.map((c, i) => (i === index ? { ...c, ...change } : c)),
    });
  }
  function switchTo(id) {
    select(id);
    pick(0);
    result(null);
    if (tab === "Console") show("Test cases");
  }
  useEffect(() => {
    if (message) {
      const t = setTimeout(() => notify(""), 2300);
      return () => clearTimeout(t);
    }
  }, [message]);
  useEffect(() => {
    let mounted = true;
    async function ping() {
      let ok = false;
      try {
        const response = await fetch("/health", {
          cache: "no-store",
          signal: AbortSignal.timeout(4000),
        });
        ok = response.ok && (await response.json()).status === "ready";
      } catch {}
      if (mounted) connect(ok);
    }
    ping();
    const timer = setInterval(ping, 15000);
    return () => {
      mounted = false;
      clearInterval(timer);
      running.current?.abort();
      running.current = null;
    };
  }, []);
  async function run(suite) {
    if (running.current || !draft.code.trim()) return;
    const ctrl = new AbortController();
    running.current = ctrl;
    const timer = setTimeout(() => ctrl.abort(), suite ? 240000 : 90000);
    setFocus(false);
    setOpen(false);
    show("Console");
    setStatus("Submitting");
    result(null);
    try {
      const info = await request("", ctrl.signal, {
        language: lang,
        code: draft.code,
        ...(suite ? { cases } : { stdin: draft.stdin }),
      });
      setStatus("Queued");
      while (running.current === ctrl) {
        await new Promise((resolve) => setTimeout(resolve, 650));
        const job = await request("/" + info.jobId, ctrl.signal);
        if (running.current !== ctrl) return;
        if (job.status === "failed") throw Error(job.error);
        if (job.status === "completed") {
          const r = job.result;
          const item = {
            lang,
            ...draft,
            suite,
            time: new Date().toLocaleString(),
            verdict: r.verdict,
            executionTime: r.executionTime,
            score: suite
              ? " · " + r.passed + "/" + cases.length + " passed"
              : "",
            preview: (
              r.results?.find((c) => c.verdict !== "Accepted")?.stdout ||
              r.stdout ||
              r.stderr ||
              r.results?.[0]?.stdout ||
              ""
            ).slice(0, 150),
          };
          result({ ...item, result: r });
          setHistory((old) => [item, ...old].slice(0, 10));
          break;
        }
        setStatus(
          job.status === "active"
            ? suite
              ? "Running tests · " +
                job.finished +
                "/" +
                cases.length +
                " complete"
              : "Running code"
            : "Queued",
        );
      }
    } catch (error) {
      if (running.current === ctrl)
        result({
          lang,
          ...draft,
          suite,
          result: {
            verdict: "Service error",
            stderr: ctrl.signal.aborted
              ? "Stopped waiting. The job may still finish."
              : error.message,
          },
        });
    } finally {
      clearTimeout(timer);
      if (running.current === ctrl) {
        running.current = null;
        setStatus("");
      }
    }
  }
  useEffect(() => {
    function key(e) {
      if (e.key === "Escape") {
        setFocus(false);
        setOpen(false);
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        e.stopPropagation();
        run(e.shiftKey);
      }
    }
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  });
  function restore(item) {
    if (
      !confirm(
        "Restore this code and its inputs over the saved " +
          languages[item.lang][0] +
          " draft?",
      )
    )
      return;
    switchTo(item.lang);
    setDrafts((old) => ({
      ...old,
      [item.lang]: {
        ...starter(item.lang),
        code: item.code,
        stdin: item.stdin,
        ...(item.cases ? { cases: item.cases } : {}),
      },
    }));
    show(item.suite ? "Test cases" : "Input");
    notify("Draft restored");
  }
  function resize(n) {
    setWidth(Math.max(35, Math.min(70, Math.round(n))));
  }
  const stale =
    record &&
    (record.code !== draft.code ||
      (record.suite
        ? JSON.stringify(record.cases) !== JSON.stringify(cases)
        : record.stdin !== draft.stdin));
  const blocked = busy || !draft.code.trim();
  return (
    <main data-palette={palette} className={dark ? "dark" : ""}>
      <header>
        <div className="mark">
          <svg viewBox="0 0 32 32">
            <path
              d="M4 5h23l-5 6H9zM9 13h13l-5 6H4zM4 21h23l-5 6H9z"
              fill="currentColor"
            />
          </svg>
        </div>
        <strong>Execify</strong>
        <span className={"engine " + (online ? "good" : "")}>
          <i />
          {online === null
            ? "Checking"
            : online
              ? "Engine online"
              : "Engine offline"}
        </span>
        <button
          className="push icon"
          title="Editor settings"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <Settings2 />
        </button>
        <button
          className="icon"
          title="Toggle theme"
          onClick={() => setDark(!dark)}
        >
          {dark ? <Sun /> : <Moon />}
        </button>
        <button
          className="primary"
          disabled={blocked}
          title="Run with standard input"
          onClick={() => run(false)}
        >
          <Play fill="currentColor" />
          {busy ? "Running…" : "Run code"}
          <kbd>Ctrl ↵</kbd>
        </button>
        {open && (
          <div className="settings">
            <b>Editor settings</b>
            <label>Accent
              <select aria-label="Accent" value={palette}
                onChange={e => configure({...settings, palette:e.target.value})}>
                <option value="graphite">Graphite</option>
                <option value="sand">Sand</option>
                <option value="pearl">Pearl</option>
                <option value="clay">Clay</option>
              </select>
            </label>
            <label>
              Font size{" "}
              <select
                value={settings.font}
                onChange={(e) =>
                  configure({ ...settings, font: Number(e.target.value) })
                }
              >
                {[12, 14, 15, 16, 18, 20, 24].map((n) => (
                  <option key={n} value={n}>
                    {n} px
                  </option>
                ))}
              </select>
            </label>
            <label>
              Wrap lines
              <input
                type="checkbox"
                checked={settings.wrap}
                onChange={(e) =>
                  configure({ ...settings, wrap: e.target.checked })
                }
              />
            </label>
            <label>
              Plain text editor
              <input
                type="checkbox"
                checked={plain}
                onChange={(e) => setPlain(e.target.checked)}
              />
            </label>
          </div>
        )}
      </header>
      <div
        className={"workspace " + (focus ? "focus" : "")}
        style={{ "--split": width + "%" }}
      >
        <CodePane
          {...{
            lang,
            draft,
            busy,
            edit,
            switchTo,
            dark,
            settings,
            palette,
            focus,
            setFocus,
            plain,
            setPlain,
            notify,
          }}
          reset={() => {
            if (confirm("Reset code and inputs to the example?")) {
              edit(starter(lang));
              pick(0);
              result(null);
            }
          }}
        />
        {!focus && (
          <>
            <div
              role="separator"
              tabIndex={0}
              aria-label="Resize editor"
              aria-orientation="vertical"
              aria-valuemin={35}
              aria-valuemax={70}
              aria-valuenow={width}
              className="divider"
              onPointerDown={(e) =>
                e.currentTarget.setPointerCapture(e.pointerId)
              }
              onPointerMove={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  const box =
                    e.currentTarget.parentElement.getBoundingClientRect();
                  resize((100 * (e.clientX - box.left)) / box.width);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowLeft") resize(width - 2);
                if (e.key === "ArrowRight") resize(width + 2);
              }}
              onDoubleClick={() => resize(60)}
            >
              <GripVertical />
            </div>
            <section className="pane right">
              <div className="tabs">
                {tabs.map(([name, Icon]) => (
                  <button
                    key={name}
                    aria-pressed={tab === name}
                    onClick={() => show(name)}
                  >
                    <Icon />
                    {name}
                  </button>
                ))}
              </div>
              <div className="scroll" key={tab}>
                {tab === "Input" && (
                  <div className="content">
                    <h3>Standard input</h3>
                    <p>Provided to your program when you choose Run code.</p>
                    <textarea
                      aria-label="Standard input"
                      className="field large"
                      spellCheck={false}
                      disabled={busy}
                      value={draft.stdin}
                      onChange={(e) => edit({ stdin: e.target.value })}
                    />
                  </div>
                )}
                {tab === "Test cases" && (
                  <div className="content">
                    <div className="row">
                      <h3>Test cases</h3>
                      <span className="count">{cases.length} / 5</span>
                      <button
                        className="push add"
                        disabled={busy || cases.length >= 5}
                        onClick={() => {
                          edit({
                            cases: [...cases, { stdin: "", expected: "" }],
                          });
                          pick(cases.length);
                        }}
                      >
                        <Plus />
                        Add case
                      </button>
                    </div>
                    <div className="cases">
                      {cases.map((c, i) => (
                        <button
                          key={i}
                          aria-pressed={index === i}
                          onClick={() => pick(i)}
                        >
                          Case {i + 1}
                        </button>
                      ))}
                    </div>
                    <div className="row">
                      <label htmlFor="case-in">Input</label>
                      <button
                        className="push"
                        title="Duplicate case"
                        disabled={busy || cases.length === 5}
                        onClick={() => {
                          edit({ cases: [...cases, { ...active }] });
                          pick(cases.length);
                        }}
                      >
                        <Copy />
                      </button>
                      <button
                        title="Delete case"
                        disabled={busy || cases.length === 1}
                        onClick={() => {
                          edit({ cases: cases.filter((_, i) => i !== index) });
                          pick(Math.max(0, index - 1));
                        }}
                      >
                        <Trash2 />
                      </button>
                    </div>
                    <textarea
                      className="field"
                      id="case-in"
                      spellCheck={false}
                      disabled={busy}
                      placeholder="No input"
                      value={active.stdin}
                      onChange={(e) => updateCase({ stdin: e.target.value })}
                    />
                    <label htmlFor="case-out">Expected output</label>
                    <textarea
                      className="field"
                      id="case-out"
                      spellCheck={false}
                      disabled={busy}
                      placeholder="Expect no output"
                      value={active.expected}
                      onChange={(e) => updateCase({ expected: e.target.value })}
                    />
                    <p className="hint">
                      Spaces count. One final newline is ignored.
                    </p>
                  </div>
                )}
                {tab === "Console" && (
                  <Results key={busy?"busy":"complete"} {...{ record, busy, status, old: stale }} />
                )}
                {tab === "History" && (
                  <PastRuns
                    {...{ history, busy, restore }}
                    clear={() => {
                      if (confirm("Clear local run history?")) setHistory([]);
                    }}
                  />
                )}
              </div>
              <div className="bottom">
                <button
                  className="test"
                  disabled={blocked}
                  title="Ctrl + Shift + Enter"
                  onClick={() => run(true)}
                >
                  <ChevronsRight />
                  Run tests <span>{cases.length}</span>
                </button>
                {busy ? (
                  <small role="status">{status}</small>
                ) : (
                  <kbd>Ctrl Shift ↵</kbd>
                )}
              </div>
            </section>
          </>
        )}
      </div>
      <footer>
        <span>
          <ShieldCheck />
          Local workspace
        </span>
        <span>
          <MemoryStick />
          256 MB
        </span>
        <span>
          <Clock3 />
          10 s runtime
        </span>
        <span className="push">
          <Check />
          Local drafts
        </span>
      </footer>
      {message && (
        <div className="toast" role="status">
          {message}
        </div>
      )}
    </main>
  );
}
