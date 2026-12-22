import type { LabSpec } from "../../lab/types.ts";
import type { SampleBoxProps } from "./Component.tsx";

export const spec: LabSpec<SampleBoxProps> = {
  name: "SampleBox",
  defaults: { color: "#ceb8f8", radius: 16, label: "Hello" },
  controls: [
    { kind: "color", key: "color", label: "Colour", swatches: ["#212121", "#6b6e73", "#ceb8f8", "#f3f3f3", "#e8d9c4"] },
    { kind: "range", key: "radius", label: "Corner radius", min: 0, max: 60, step: 1, unit: "px" },
    { kind: "text", key: "label", label: "Label", maxLength: 24 },
  ],
  prompt: (p) =>
    `Make a React component called SampleBox: a 220 by 140 box with a ${p.color} background, ${p.radius}px rounded corners and the centred label "${p.label}". Plain CSS, no libraries.`,
};
