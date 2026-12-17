import { useId } from "react";
import type { Control } from "./types.ts";

type Props<P> = { control: Control<P>; value: unknown; onChange: (v: unknown) => void };

function Color({ control, value, onChange }: Props<never> & { control: Extract<Control<never>, { kind: "color" }> }) {
  const id = useId();
  const v = String(value);
  const custom = !control.swatches.some((s) => s.toLowerCase() === v.toLowerCase());
  // A radio group is one Tab stop: the chosen swatch (the first when the colour is custom); arrows move and choose.
  const at = control.swatches.findIndex((s) => s.toLowerCase() === v.toLowerCase());
  const stop = at < 0 ? 0 : at;
  const onKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = control.swatches.length;
    const next = (stop + d + n) % n;
    onChange(control.swatches[next]);
    e.currentTarget.querySelectorAll<HTMLElement>("[role=radio]")[next]?.focus();
  };
  return (
    <div className="lab-field" role="radiogroup" aria-labelledby={id}>
      <span id={id} className="lab-label">{control.label}</span>
      <div className="lab-swatches" onKeyDown={onKey}>
        {control.swatches.map((s, i) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={!custom && s.toLowerCase() === v.toLowerCase()}
            aria-label={s}
            tabIndex={i === stop ? 0 : -1}
            className="lab-swatch"
            style={{ background: s }}
            onClick={() => onChange(s)}
          />
        ))}
        <label className="lab-custom" data-on={custom || undefined}>
          <input type="color" value={/^#[0-9a-f]{6}$/i.test(v) ? v : "#212121"} onChange={(e) => onChange(e.target.value)} />
          <span>Custom</span>
        </label>
      </div>
    </div>
  );
}

function Range({ control, value, onChange }: Props<never> & { control: Extract<Control<never>, { kind: "range" }> }) {
  const id = useId();
  return (
    <div className="lab-field">
      <label htmlFor={id} className="lab-label">
        {control.label}
        <output className="lab-value">
          {String(value)}
          {control.unit ?? ""}
        </output>
      </label>
      <input
        id={id}
        type="range"
        min={control.min}
        max={control.max}
        step={control.step}
        value={Number(value)}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

function Text({ control, value, onChange }: Props<never> & { control: Extract<Control<never>, { kind: "text" }> }) {
  const id = useId();
  return (
    <div className="lab-field">
      <label htmlFor={id} className="lab-label">{control.label}</label>
      <input id={id} type="text" maxLength={control.maxLength} value={String(value)} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function Toggle({ control, value, onChange }: Props<never> & { control: Extract<Control<never>, { kind: "toggle" }> }) {
  const id = useId();
  const on = Boolean(value);
  return (
    <div className="lab-field lab-row">
      <span id={id} className="lab-label">{control.label}</span>
      <button type="button" role="switch" aria-checked={on} aria-labelledby={id} className="lab-switch" onClick={() => onChange(!on)}>
        <span />
      </button>
    </div>
  );
}

function Select({ control, value, onChange }: Props<never> & { control: Extract<Control<never>, { kind: "select" }> }) {
  const id = useId();
  return (
    <div className="lab-field">
      <label htmlFor={id} className="lab-label">{control.label}</label>
      <select id={id} value={String(value)} onChange={(e) => onChange(e.target.value)}>
        {control.options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </div>
  );
}

export default function ControlField<P>({ control, value, onChange }: Props<P>) {
  const c = control as Control<never>;
  switch (c.kind) {
    case "color": return <Color control={c} value={value} onChange={onChange} />;
    case "range": return <Range control={c} value={value} onChange={onChange} />;
    case "text": return <Text control={c} value={value} onChange={onChange} />;
    case "toggle": return <Toggle control={c} value={value} onChange={onChange} />;
    case "select": return <Select control={c} value={value} onChange={onChange} />;
  }
}
