import type { ComponentType } from "react";

export type Control<P> =
  | { kind: "color"; key: keyof P & string; label: string; swatches: string[] }
  | { kind: "range"; key: keyof P & string; label: string; min: number; max: number; step: number; unit?: string }
  | { kind: "text"; key: keyof P & string; label: string; maxLength: number }
  | { kind: "toggle"; key: keyof P & string; label: string }
  | { kind: "select"; key: keyof P & string; label: string; options: { value: string; label: string }[] };

export type LabSpec<P extends Record<string, unknown>> = {
  name: string; // the exported component's name, e.g. "HoloCard"
  defaults: P;
  controls: Control<P>[]; // 3 to 5
  prompt: (p: P) => string;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type LabModule = { spec: LabSpec<any>; Component: ComponentType<any>; source: string };
