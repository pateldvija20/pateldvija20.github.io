import { useState } from "react";
import MetalCard from "./Component.tsx";

/** The card as the Playground shows it (Dvija, 19 Dec): the mesh finish only, no controls; an exploration, not a tool. */

/** The box's three colours (Dvija, 19 Dec): the grid tile's banana yellow, a light grey, and a deep ink the card glows against. */
const BACKDROPS = [
  { key: "yellow", label: "Banana yellow", color: "#fdf6d6", ring: "#c9b25c" },
  { key: "grey", label: "Light grey", color: "#e3e4e4", ring: "#acadad" },
  { key: "ink", label: "Ink", color: "#121313", ring: "#797a7a" },
] as const;
type Backdrop = (typeof BACKDROPS)[number]["key"];

// The colour fills the whole box the card sits in (its nearest positioned parent, the sheet's card); the card stays in the flow,
// with room under it for the swatches.
const CSS = `
.mcx-bg {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  transition: background-color 360ms ease;
}
.mcx-card {
  position: relative;
  width: 100%;
  display: grid;
  place-items: center;
  margin-bottom: 64px;
}
/* The swatches: a small pill under the card, centred in the box's foot. */
.mcx-pills {
  position: absolute;
  left: 50%;
  bottom: 24px;
  transform: translateX(-50%);
  display: flex;
  gap: 8px;
  padding: 6px;
  border-radius: 999px;
  background: rgb(249 250 250 / 0.55);
  box-shadow: 0 0 0 1px rgb(155 156 156 / 0.28), 0 1px 1px rgb(40 28 18 / 0.05), 0 4px 12px rgb(40 28 18 / 0.07);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
}
.mcx-pills[data-bg="ink"] {
  background: rgb(249 250 250 / 0.1);
  box-shadow: 0 0 0 1px rgb(249 250 250 / 0.14), 0 4px 12px rgb(6 7 7 / 0.2);
}
.mcx-pill {
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: var(--sw);
  box-shadow: inset 0 0 0 1px var(--ring);
  cursor: pointer;
  transition: transform 160ms ease, box-shadow 160ms ease;
}
.mcx-pill[aria-checked="true"] {
  box-shadow: inset 0 0 0 1px var(--ring), 0 0 0 2px rgb(249 250 250 / 0.9), 0 0 0 4px var(--ring);
}
.mcx-pill:active {
  transform: scale(0.92);
}
.mcx-pill:focus-visible {
  outline: 2px solid #2f7cf6;
  outline-offset: 3px;
}
@media (prefers-reduced-motion: reduce) {
  .mcx-bg, .mcx-pill { transition: none; }
}
`;

export default function MeshCard() {
  const [bg, setBg] = useState<Backdrop>("yellow");
  const now = BACKDROPS.find((b) => b.key === bg) ?? BACKDROPS[0];
  return (
    <>
      <style>{CSS}</style>
      <div className="mcx-bg" aria-hidden style={{ backgroundColor: now.color }} />
      <div className="mcx-card">
        <MetalCard finish="mesh" ripple />
      </div>
      <div className="mcx-pills" data-bg={bg} role="radiogroup" aria-label="Background colour">
        {BACKDROPS.map((b) => (
          <button
            key={b.key}
            type="button"
            role="radio"
            className="mcx-pill"
            aria-checked={bg === b.key}
            aria-label={b.label}
            title={b.label}
            style={{ ["--sw" as string]: b.color, ["--ring" as string]: b.ring }}
            onClick={() => setBg(b.key)}
          />
        ))}
      </div>
    </>
  );
}
