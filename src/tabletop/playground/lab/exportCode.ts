const START = "// @lab-defaults";
const END = "// @lab-end";

/** Swaps a Component.tsx's marked defaults block for the tuned values and strips the two marker lines. */
export function exportCode(source: string, params: Record<string, unknown>): string {
  const a = source.indexOf(START);
  const b = source.indexOf(END);
  if (a < 0 || b < 0 || b < a) throw new Error("exportCode: the @lab-defaults / @lab-end markers are missing");
  const after = source.indexOf("\n", b);
  const block = `const DEFAULTS = ${JSON.stringify(params, null, 2)};`;
  return source.slice(0, a) + block + (after < 0 ? "" : source.slice(after));
}
