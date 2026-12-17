import { STAMP_INK } from "./editorialContent.ts";

/**
 * The rubber stamp's drawing: one geometry, set once, that the SVG component (Stamp.tsx, on the HTML spread) and the canvas painter
 * (the page-turn texture) both follow. A ring of two circles, two arcs with three stars each, two rules and the word between them,
 * the inside turned 8 degrees against the ring. The wear (ink missing in specks and patches) is added by each renderer.
 */
export const STAMP = {
  w: 240,
  h: 225,
  cx: 120,
  cy: 112.5,
  outerR: 107,
  outerW: 6,
  innerR: 96,
  innerW: 2,
  arcR: 82,
  arcW: 2.5,
  /** Half the angle each arc spans, from straight up or down. */
  arcHalf: 46,
  starAt: [-26, 0, 26],
  starR: 11,
  starr: 4.6,
  ruleY: 34,
  ruleHalf: 84,
  ruleW: 3,
  /** Inner tilt in degrees (clockwise). */
  tilt: 8,
  fontSize: 38,
  /** The word sits this far under the middle (its caps centred between the rules). */
  wordDy: 14,
  /** Words this long or longer are squeezed to `squeezeTo` wide, so they stay inside the ring. */
  squeezeFrom: 7,
  squeezeTo: 186,
  font: `800 38px Inter, "Inter Tight", "Helvetica Neue", Arial, sans-serif`,
  family: `Inter, "Inter Tight", "Helvetica Neue", Arial, sans-serif`,
  ink: STAMP_INK,
} as const;

const rad = (d: number) => (d * Math.PI) / 180;

/** A five-pointed star as an SVG path, `cx, cy` its centre. */
export function starPath(cx: number, cy: number, R: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = rad(-90 + i * 36);
    const rr = i % 2 === 0 ? R : r;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(2)},${(cy + rr * Math.sin(a)).toFixed(2)}`);
  }
  return `M${pts.join("L")}Z`;
}

/** The arc of radius `arcR` about the middle: `side` -1 on top, 1 below; its end points and the SVG path between them. */
export function arcPath(side: -1 | 1): string {
  const { cx, cy, arcR, arcHalf } = STAMP;
  const a0 = rad(90 * side - arcHalf);
  const a1 = rad(90 * side + arcHalf);
  const p = (a: number) => `${(cx + arcR * Math.cos(a)).toFixed(2)} ${(cy + arcR * Math.sin(a)).toFixed(2)}`;
  // On top (screen y up is negative) the arc runs left to right through the top; below, right to left through the bottom... either way it is the short arc.
  return `M${p(a0)}A${arcR} ${arcR} 0 0 1 ${p(a1)}`;
}

/** The star centres for one side: along the arc, `side` -1 for the top. */
export function starCentres(side: -1 | 1): { x: number; y: number }[] {
  const { cx, cy, arcR, starAt } = STAMP;
  return starAt.map((d) => {
    const a = rad(90 * side + d * (side === -1 ? 1 : -1));
    return { x: cx + arcR * Math.cos(a), y: cy + arcR * Math.sin(a) };
  });
}

/** Squeeze factor for a word whose natural width is `natural` px (1 for short words). */
export const squeezeOf = (word: string, natural: number) => (word.length >= STAMP.squeezeFrom ? Math.min(1, STAMP.squeezeTo / natural) : 1);

/** A small deterministic random generator, so the wear is the same every time. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The stamp drawn on a canvas of `k` px per unit (a new canvas): the geometry above in ink, then worn with specks and patches knocked out. */
export function drawStampCanvas(word: string, seed: number, k = 2): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.ceil(STAMP.w * k);
  c.height = Math.ceil(STAMP.h * k);
  const g = c.getContext("2d")!;
  g.scale(k, k);
  g.strokeStyle = STAMP.ink;
  g.fillStyle = STAMP.ink;
  g.lineCap = "round";
  const { cx, cy } = STAMP;
  g.lineWidth = STAMP.outerW;
  g.beginPath();
  g.arc(cx, cy, STAMP.outerR, 0, Math.PI * 2);
  g.stroke();
  g.lineWidth = STAMP.innerW;
  g.beginPath();
  g.arc(cx, cy, STAMP.innerR, 0, Math.PI * 2);
  g.stroke();
  g.save();
  g.translate(cx, cy);
  g.rotate(rad(STAMP.tilt));
  g.translate(-cx, -cy);
  g.lineWidth = STAMP.arcW;
  for (const side of [-1, 1] as const) {
    g.stroke(new Path2D(arcPath(side)));
    for (const s of starCentres(side)) g.fill(new Path2D(starPath(s.x, s.y, STAMP.starR, STAMP.starr)));
  }
  g.lineWidth = STAMP.ruleW;
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(cx - STAMP.ruleHalf, cy + s * STAMP.ruleY);
    g.lineTo(cx + STAMP.ruleHalf, cy + s * STAMP.ruleY);
    g.stroke();
  }
  g.font = STAMP.font;
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  const natural = g.measureText(word).width;
  g.translate(cx, cy + STAMP.wordDy);
  g.scale(squeezeOf(word, natural), 1);
  g.fillText(word, 0, 0);
  g.restore();
  // Wear: ink missing in fine specks, a few scuffed patches and two scratches.
  const rnd = rng(seed);
  g.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 520; i++) {
    g.globalAlpha = 0.5 + rnd() * 0.5;
    g.beginPath();
    g.arc(rnd() * STAMP.w, rnd() * STAMP.h, 0.4 + rnd() * rnd() * 2.2, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 3; i++) {
    g.globalAlpha = 0.18 + rnd() * 0.25;
    g.beginPath();
    g.ellipse(rnd() * STAMP.w, rnd() * STAMP.h, 8 + rnd() * 18, 4 + rnd() * 9, rnd() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 0.8;
  g.lineWidth = 0.8;
  g.strokeStyle = "#000";
  for (let i = 0; i < 2; i++) {
    g.beginPath();
    const x = rnd() * STAMP.w;
    g.moveTo(x, rnd() * 40);
    g.lineTo(x + (rnd() - 0.5) * 80, STAMP.h - rnd() * 40);
    g.stroke();
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = "source-over";
  return c;
}
