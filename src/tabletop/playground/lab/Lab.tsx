import { useEffect, useRef, useState } from "react";
import { copyText } from "./copy.ts";
import { exportCode } from "./exportCode.ts";
import ControlField from "./controls.tsx";
import type { LabModule } from "./types.ts";
import "./lab.css";

/** The shared kit for an editable component: live preview, its controls, then Copy code, Copy prompt and Reset. */
export default function Lab({ mod }: { mod: LabModule }) {
  const { spec, Component, source } = mod;
  const [params, setParams] = useState<Record<string, unknown>>(spec.defaults);
  const [done, setDone] = useState("");
  const [manual, setManual] = useState<{ title: string; text: string } | null>(null);
  const timer = useRef(0);
  const area = useRef<HTMLTextAreaElement>(null);

  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    area.current?.focus();
    area.current?.select();
  }, [manual]);

  const copy = async (title: string, text: string) => {
    window.clearTimeout(timer.current);
    if ((await copyText(text)) === "copied") {
      setManual(null);
      setDone(`${title} copied`);
      timer.current = window.setTimeout(() => setDone(""), 1600);
    } else {
      setDone("");
      setManual({ title, text });
    }
  };

  return (
    <div className="lab">
      <div className="lab-stage">
        <Component {...params} />
      </div>
      <div className="lab-side">
        <div className="lab-controls">
          {spec.controls.map((c) => (
            <ControlField key={c.key} control={c} value={params[c.key]} onChange={(v) => setParams((p) => ({ ...p, [c.key]: v }))} />
          ))}
        </div>
        <div className="lab-actions">
          <button type="button" className="lab-btn" onClick={() => copy("Code", exportCode(source, params))}>
            Copy code
          </button>
          <button type="button" className="lab-btn" onClick={() => copy("Prompt", spec.prompt(params))}>
            Copy prompt
          </button>
          <button type="button" className="lab-reset" onClick={() => { setParams(spec.defaults); setManual(null); }}>
            Reset
          </button>
          <span className="lab-done" aria-live="polite">{done}</span>
        </div>
        {manual ? (
          <div className="lab-manual">
            <label htmlFor="lab-manual-text">{manual.title}: Press ⌘C to copy</label>
            <textarea id="lab-manual-text" ref={area} readOnly value={manual.text} rows={6} onFocus={(e) => e.currentTarget.select()} />
          </div>
        ) : null}
      </div>
    </div>
  );
}
