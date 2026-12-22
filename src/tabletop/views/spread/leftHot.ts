/**
 * Where a Work index thumbnail is interactive (Dvija, 13 Dec): the left page closes the book on a click, except over the part of the shown
 * thumbnail that has an interaction of its own (Billy & Buddy's jar, Greenera's bottles), which keeps the click and drops the "Close the book"
 * tooltip. useLeftFx registers a test per stacked page (.ws-lp); WorkSpread asks it.
 */
type Hit = (clientX: number, clientY: number) => boolean;
const hits = new Map<HTMLElement, Hit>();

export function setLeftHot(lp: HTMLElement, hit: Hit): () => void {
  hits.set(lp, hit);
  return () => {
    if (hits.get(lp) === hit) hits.delete(lp);
  };
}

export function leftHotAt(clientX: number, clientY: number): boolean {
  for (const [lp, hit] of hits) if (lp.dataset.state === "top" && lp.isConnected && hit(clientX, clientY)) return true;
  return false;
}

/** A client point in an SVG's own (frame px) coordinates. */
export function svgPoint(svg: SVGSVGElement, clientX: number, clientY: number): DOMPoint | null {
  const m = svg.getScreenCTM();
  if (!m || m.a === 0) return null;
  return new DOMPoint(clientX, clientY).matrixTransform(m.inverse());
}
