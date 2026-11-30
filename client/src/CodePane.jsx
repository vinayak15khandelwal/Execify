import { useEffect, useState, useRef } from "react";
import Editor, { loader } from "@monaco-editor/react";
import {
  Copy,
  Download,
  RotateCcw,
  Maximize,
  Minimize,
} from "lucide-react";
import { languages } from "./workspace";
loader.config({
  paths: {
    vs: import.meta.env.DEV ? "/node_modules/monaco-editor/min/vs" : "/vs",
  },
});
function theme(monaco) {
  const accents = {graphite: "#EBEBEE", sand: "#D4C3A7", pearl: "#E1E0DD", clay: "#DCB6A8"};
  for(const [name, accent] of Object.entries(accents)) {
  monaco.editor.defineTheme("execify-"+name, {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token:"type",foreground:"B3C6C7" },
      { token: "keyword", foreground: "CDBDCD" },
      { token: "string", foreground: name==="graphite"?"C3CCD4":"D6C39F" },
      { token: "number", foreground: "DCB3A1" },
      { token: "comment", foreground: "98988F", fontStyle: "italic" },
    ],
    colors: {
      "editor.background": name==="graphite"?"#161618":"#191918",
      "editor.foreground": name==="graphite"?"#E3E3E6":"#E6E3DC",
      "editor.lineHighlightBackground": name==="graphite"?"#212124":"#242422",
      "editor.lineHighlightBorder": name==="graphite"?"#212124":"#242422",
      "editorLineNumber.foreground": "#84847D",
      "editorLineNumber.activeForeground": accent,
      "editorCursor.foreground": accent,
    },
  });
  monaco.editor.defineTheme("paper-"+name, {
    base:"vs", inherit:true,
    rules:[{token:"comment",foreground:"687282"},{token:"string",foreground:"A34822"}],
    colors:{"editor.background":"#faf9f6","editorCursor.foreground":{graphite:"#45454C",sand:"#715C42",pearl:"#525253",clay:"#875748"}[name]}
  });
  }
}
function Badge({ id }) {
  if (id === "python")
    return (
      <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
        {[0, 180].map((a, i) => (
          <path
            key={a}
            transform={"rotate(" + a + " 10 10)"}
            fill={i ? "#ffcf56" : "#509bef"}
            fillRule="evenodd"
            d="M5 5V3Q5 1 10 1T15 3V7Q15 9.5 12 9.5H8Q4 9.5 4 14H3Q1 14 1 10T3 6H10V5Z M7 3a1 1 0 1 0 2 0a1 1 0 1 0-2 0"
          />
        ))}
      </svg>
    );
  return <span className={"badge " + id}>{id === "cpp" ? "C++" : "JS"}</span>;
}
export function CodePane({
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
  reset,
  plain,
  setPlain,
  notify,
}) {
  const [pos, setPos] = useState([1, 1]);
  const ready = useRef(false);
  useEffect(() => {
    if (plain) return;
    ready.current = false;
    const t = setTimeout(() => {
      if (!ready.current) setPlain(true);
    }, 9000);
    return () => clearTimeout(t);
  }, [plain]);
  const file = languages[lang][1];
  function download() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([draft.code], { type: "text/plain" }),
    );
    a.download = file;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 500);
  }
  return (
    <section className="pane source">
      <div className="langs">
        {Object.entries(languages).map(([id, [label]]) => (
          <button
            key={id}
            disabled={busy}
            aria-pressed={lang === id}
            onClick={() => switchTo(id)}
          >
            <Badge id={id} />
            {label}
          </button>
        ))}
      </div>
      <div className="tools">
        <span className="filename">{file}</span>
        <div className="push" />
        <button
          title="Copy code"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(draft.code);
              notify("Code copied");
            } catch {
              notify("Clipboard unavailable");
            }
          }}
        >
          <Copy />
        </button>
        <button title="Download file" onClick={download}>
          <Download />
        </button>
        <button title="Reset draft" disabled={busy} onClick={reset}>
          <RotateCcw />
        </button>
        <button
          title={focus ? "Restore workspace" : "Expand editor"}
          onClick={() => setFocus(!focus)}
        >
          {focus ? <Minimize /> : <Maximize />}
        </button>
      </div>
      <div className="codeHost">
        {plain ? (
          <textarea
            aria-label="Plain code editor"
            spellCheck={false}
            style={{ fontSize: settings.font }}
            readOnly={busy}
            value={draft.code}
            onChange={(e) => edit({ code: e.target.value })}
          />
        ) : (
          <Editor
            path={file}
            language={lang}
            value={draft.code}
            beforeMount={theme}
            theme={(dark ? "execify-" : "paper-") + palette}
            loading={
              <button onClick={() => setPlain(true)}>
                Loading editor · Use plain text
              </button>
            }
            onMount={(editor) => {
              ready.current = true;
              editor.onDidChangeCursorPosition((e) =>
                setPos([e.position.lineNumber, e.position.column]),
              );
            }}
            onChange={(v) => edit({ code: v ?? "" })}
            options={{
              readOnly: busy,
              fontSize: settings.font,
              lineHeight: Math.round(settings.font * 1.65),
              fontFamily: 'Consolas, "Liberation Mono", monospace',
              glyphMargin: false,
              lineNumbersMinChars: 3,
              padding: { top: 15 },
              minimap: { enabled: false },
              automaticLayout: true,
              occurrencesHighlight: "off",
              wordWrap: settings.wrap ? "on" : "off",
              tabSize: 4,
              scrollBeyondLastLine: false,
              renderLineHighlight: "all",
            }}
          />
        )}
      </div>
      <div className="status">
        {plain ? (
          <button onClick={() => setPlain(false)}>Retry Monaco</button>
        ) : (
          <>
            Ln {pos[0]}, Col {pos[1]}
          </>
        )}
        <span className="push" />
        Spaces: 4 <span>UTF-8</span>
      </div>
    </section>
  );
}
