/**
 * The left desk mat (Dvija, 8 Dec): a flat near-black mat with a light hairline stroke round its edge. No texture, no colour,
 * no highlight. Still called LinenMat so the desk and the loader keep their wiring. No pure black or white: the fill is
 * a soft black and the stroke the cutting mat's grid grey, so the two mats match.
 */

export const LINEN = {
  base: "#1A1A1A", // soft black, a step off the desk so the mat still sits on it
  stroke: "#7F7F7F", // the cutting mat's grid line grey (public/assets/desk/cutting-mat.svg)
};

/** Fills its positioned parent (w x h desk px at scale s); the parent supplies position, rotation and the soft shadow. */
export default function LinenMat({ s }: { w?: number; h?: number; s: number }) {
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        borderRadius: 16 * s,
        backgroundColor: LINEN.base,
        boxShadow: `inset 0 0 0 ${Math.max(1, 1.5 * s)}px ${LINEN.stroke}`,
      }}
    />
  );
}
