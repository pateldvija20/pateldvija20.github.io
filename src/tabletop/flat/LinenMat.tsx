/**
 * The left desk mat (Dvija, 8 Dec, from the Figma mockup): a flat lilac mat. No texture, no outline, no highlight.
 * Still called LinenMat so the desk and the loader keep their wiring.
 */

export const LINEN = {
  base: "#CAB9F3", // lilac, sampled from the Figma mockup
};

/** Fills its positioned parent (w x h desk px at scale s); the parent supplies position, rotation and the soft shadow. */
export default function LinenMat({ s, radius = 16 }: { w?: number; h?: number; s: number; radius?: number }) {
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        borderRadius: radius * s,
        backgroundColor: LINEN.base,
      }}
    />
  );
}
