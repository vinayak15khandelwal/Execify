import { useState } from "react";
import {
  CircleCheck,
  CircleX,
  Clock3,
  TerminalSquare,
  History,
  RotateCcw,
} from "lucide-react";
import { languages } from "./workspace";
const ok = (v) => ["Success", "Accepted"].includes(v);
export function Verdict({ value }) {
  const good = ok(value);
  return (
    <span className={good ? "good verdict" : "bad verdict"}>
      {good ? <CircleCheck /> : <CircleX />}
      {value}
    </span>
  );
}
export function Results({ record, busy, status, old }) {
  const [number, setNumber] = useState(() => Math.max(0, record?.result?.results?.findIndex(item=>item.verdict!=="Accepted") ?? 0));
  if (busy)
    return (
      <div className="empty" role="status">
        <div className="spinner" />
        <h3>{status}</h3>
        <p>Each case runs in its own container.</p>
      </div>
    );
  if (!record)
    return (
      <div className="empty">
        <TerminalSquare />
        <h3>Ready to run</h3>
        <p>
          Use Run code for standard input or Run tests to check expected output.
        </p>
      </div>
    );
  const { result, lang, cases } = record;
  const r = result.results?.[number] ?? result;
  return (
    <div className="content">
      {old && (
        <p className="hint">
          Showing a previous run. Run again to check your edits.
        </p>
      )}
      <div className="summary">
        <Verdict value={result.verdict} />
        {result.results && (
          <b>
            {result.passed}/{result.results.length} passed
          </b>
        )}
      </div>
      <div className="metrics">
        {languages[lang][0]}{" "}
        {result.executionTime != null && (
          <span>
            <Clock3 /> {result.executionTime} ms total
          </span>
        )}
      </div>
      {result.results && (
        <div className="cases">
          {result.results.map((item, i) => (
            <button
              key={i}
              aria-pressed={number === i}
              onClick={() => setNumber(i)}
              className={ok(item.verdict) ? "good" : "bad"}
            >
              {ok(item.verdict) ? <CircleCheck /> : <CircleX />} {i + 1}
            </button>
          ))}
        </div>
      )}
      {result.results && (
        <div className="metrics">
          <Verdict value={r.verdict} />
          {r.executionTime} ms
        </div>
      )}
      {r.exitCode != null && <div className="hint">Exit code {r.exitCode}</div>}
      {result.results && (
        <>
          <h4>Input</h4>
          <pre>{cases[number].stdin || <em>Empty</em>}</pre>
          <div className="compare">
            <div><h4>Expected output</h4><pre>{cases[number].expected || <em>Empty</em>}</pre></div>
            <div><h4>Actual output</h4><pre className={r.verdict==="Wrong answer"?"bad":""}>{r.stdout || <em>No output</em>}</pre></div>
          </div>
        </>
      )}
      {!result.results && r.stdout != null && (
        <>
          <h4>Standard output</h4>
          <pre>{r.stdout || <em>No output</em>}</pre>
        </>
      )}
      {r.stderr && (
        <>
          <h4>Standard error</h4>
          <pre className="bad">{r.stderr}</pre>
        </>
      )}
    </div>
  );
}
export function PastRuns({ history, restore, clear, busy }) {
  if (!history.length)
    return (
      <div className="empty">
        <History />
        <h3>No runs yet</h3>
        <p>Your last 10 runs will appear here on this device.</p>
      </div>
    );
  return (
    <div className="content">
      <div className="row">
        <span>Last {history.length} runs</span>
        <button className="push" onClick={clear}>
          Clear history
        </button>
      </div>
      {history.map((item, i) => (
        <button
          className="entry"
          key={i}
          disabled={busy}
          onClick={() => restore(item)}
          title="Restore code and inputs"
        >
          <span className="row">
            {languages[item.lang][0]} <Verdict value={item.verdict} />
            <RotateCcw className="push" />
          </span>
          <small>
            {item.time}{" "}
            {item.executionTime != null && " · " + item.executionTime + " ms"}{" "}
            {item.score}
          </small>
          <code>{item.preview || item.code.split("\n")[0]}</code>
        </button>
      ))}
    </div>
  );
}
