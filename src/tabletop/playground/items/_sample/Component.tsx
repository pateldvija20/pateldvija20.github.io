import type { CSSProperties } from "react";

export type SampleBoxProps = {
  color: string;
  radius: number;
  label: string;
};

// @lab-defaults
const DEFAULTS = {
  color: "#ceb8f8",
  radius: 16,
  label: "Hello",
};
// @lab-end

const CSS = `
.sample-box {
  --sample-ink: #212121;
  display: grid;
  place-items: center;
  width: 220px;
  height: 140px;
  background: var(--sample-bg);
  border-radius: var(--sample-radius);
  color: var(--sample-ink);
  font: 600 20px/1.2 ui-sans-serif, system-ui, sans-serif;
  text-align: center;
  transition: border-radius 0.2s ease;
}
@media (prefers-reduced-motion: reduce) {
  .sample-box { transition: none; }
}
`;

export default function SampleBox(props: Partial<SampleBoxProps>) {
  const p = { ...DEFAULTS, ...props };
  const style = { "--sample-bg": p.color, "--sample-radius": `${p.radius}px` } as CSSProperties;
  return (
    <>
      <style>{CSS}</style>
      <div className="sample-box" style={style}>
        {p.label}
      </div>
    </>
  );
}
