import type { IconKey } from "./art";

/**
 * Marks the parts of each icon that move on their own (the brush, the flame, the pills, the coins...), so the acts can animate them
 * one by one. Elements are picked by their place in the drawing: counted in document order, `<defs>` left out, from 0. (Dvija's
 * notes, 21 Dec: each icon acts with its parts, not as one block.) If the Figma art changes, recount with the outline script.
 */
type Op =
  /** Wrap elements a..b (siblings) in a <g data-p>. */
  | { p: string; wrap: [number, number] }
  /** A copy of elements a..b, wrapped, hidden at rest, put after element `after` (the reactions that spawn from the megaphone). */
  | { p: string; copy: [number, number]; after: number; transform?: string; fills?: Record<string, string> }
  /** Extra art put after element `after` (the pause bars, the typed faces, the brush's stroke). */
  | { p: string; after: number; html: string }
  /** A new fill for element `at` (its own opening tag's fill). */
  | { recolor: number; fill: string }
  /** A plain text swap, done first (a filter box widened). */
  | { find: string; replace: string };

/** One typed character on the coding badge: `n` is 0 or 1, left or right of the pair. */
const ch = (p: string, n: number, s: string) =>
  `<text data-p="${p}" x="${n ? 268 : 253}" y="143.5" text-anchor="middle" font-family="DM Sans, system-ui, sans-serif" font-weight="800" font-size="31" fill="#FEFEFE" opacity="0">${s}</text>`;
const typed = ([a, b]: string, i: number) => ch(`f${i}a`, 0, a) + ch(`f${i}b`, 1, b);

/**
 * The green block turning on its upright axis, drawn afresh at each step of a quarter turn (a cube looks the same every quarter
 * turn, so the quarter, looped, is a full spin). Its corners come from the drawn block: the bottom front corner B and the three edges
 * from it, a (left), b (right) and v (up). A side faces us when its normal points our way; its shade runs from the drawn left face's
 * light green to the right face's deeper green as it turns.
 */
export const SPIN_FRAMES = 12;
function spinFrames() {
  const B = [229.618, 170.786], a = [-32.913, -25.162], b = [38.358, -15.778], v = [5.334, -41.085];
  const at = (i: number, j: number, k: number) => [B[0] + i * a[0] + j * b[0] + k * v[0], B[1] + i * a[1] + j * b[1] + k * v[1]];
  const pts = (q: number[][]) => q.map((c) => c.map((n) => n.toFixed(2)).join(",")).join(" ");
  const mix = (t: number) => {
    const [d, l] = [[0x65, 0xd4, 0x65], [0xa4, 0xeb, 0xa4]];
    return "#" + d.map((c, n) => Math.round(c + (l[n] - c) * t).toString(16).padStart(2, "0")).join("");
  };
  let out = "";
  for (let f = 0; f < SPIN_FRAMES; f++) {
    const th = (f / SPIN_FRAMES) * (Math.PI / 2), [co, si] = [Math.cos(th), Math.sin(th)];
    const sq = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([i, j]) => [0.5 + (i - 0.5) * co - (j - 0.5) * si, 0.5 + (i - 0.5) * si + (j - 0.5) * co]);
    let faces = "";
    for (let e = 0; e < 4; e++) {
      const [p, q] = [sq[e], sq[(e + 1) % 4]];
      const mid = [(p[0] + q[0]) / 2 - 0.5, (p[1] + q[1]) / 2 - 0.5];
      const len = Math.hypot(mid[0], mid[1]), n = [mid[0] / len, mid[1] / len];
      if (n[0] + n[1] >= -1e-6) continue;
      const t = Math.min(1, Math.max(0, (n[0] - n[1] + 1) / 2));
      faces += `<polygon points="${pts([at(p[0], p[1], 0), at(q[0], q[1], 0), at(q[0], q[1], 1), at(p[0], p[1], 1)])}" fill="${mix(t)}" stroke="${mix(t)}" stroke-width=".6" stroke-linejoin="round"/>`;
    }
    faces += `<polygon points="${pts(sq.map(([i, j]) => at(i, j, 1)))}" fill="#E9FBE9" stroke="#E9FBE9" stroke-width=".6" stroke-linejoin="round"/>`;
    out += `<g data-p="spin-${f}" opacity="0">${faces}</g>`;
  }
  return `<g data-p="spin">${out}</g>`;
}

const Z = "M40 60 L110 60 L40 105 L110 105";
const zPath = (w: number, dy: number, o = 1) =>
  `<path d="${Z}" transform="translate(0 ${dy})" stroke="#FF4C4F" stroke-width="${w}" stroke-opacity="${o}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="224" stroke-dashoffset="224"/>`;
const PAINT =
  `<g data-p="paint" opacity="0"><defs><filter id="design-brushtex" x="-15%" y="-40%" width="130%" height="180%" color-interpolation-filters="sRGB">` +
  `<feTurbulence type="fractalNoise" baseFrequency="0.06 0.8" numOctaves="2" seed="4" result="n"/>` +
  `<feDisplacementMap in="SourceGraphic" in2="n" scale="6" xChannelSelector="R" yChannelSelector="G" result="d"/>` +
  `<feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="1" seed="9" result="g"/>` +
  `<feColorMatrix in="g" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -2.6 0 0 0 2.1" result="m"/>` +
  `<feComposite in="d" in2="m" operator="in"/></filter></defs>` +
  `<g data-p="stroke" filter="url(#design-brushtex)">${zPath(16, 0)}${zPath(3, -6, 0.9)}${zPath(2.5, 6, 0.9)}</g></g>`;

/** The spawned reactions: which pill (its elements), and how many copies. Names match the moves in Icons.tsx. */
export const SPAWNS = [
  { p: "s-heart-1", copy: [40, 42] },
  { p: "s-like-1", copy: [34, 38] },
  { p: "s-heart-2", copy: [40, 42] },
  { p: "s-bell-1", copy: [29, 29] },
  { p: "s-like-2", copy: [34, 38] },
  { p: "s-heart-3", copy: [40, 42] },
] as const;

export const PARTS: Partial<Record<IconKey, Op[]>> = {
  design: [
    // The tip's inner-shadow box sat flush on the tip, clipping it when the brush turns: give it room.
    { find: 'x="228.863" y="91" width="35.2003" height="47.981"', replace: 'x="222" y="84" width="46" height="58"' },
    // The handle's shading box sat flush on its end and clipped it: give it room too.
    { find: 'x="204.301" y="130.787" width="43.9576" height="120.742"', replace: 'x="196" y="124" width="60" height="136"' },
    // The Z the brush paints on the paper, up and left of the palette, in the red it dips into: a broad stroke at a quarter strength,
    // with two thin bristle streaks along it, roughened and speckled by a dry-brush filter.
    { p: "paint", after: 14, html: PAINT },
    // The handle's far end was a thin notched wedge (made to tuck into the palette's thumb hole), which looks chopped once the brush
    // moves: round it into a tapered tip.
    {
      find: "L204.301 228.643C204.301 228.643 205.846 231.915 210.311 236.533C213.118 239.436 213.475 244.422 213.475 245.642",
      replace: "L204.301 228.643C203.2 236.5 206.2 247.8 211.2 247.4C213 247.2 213.475 246.4 213.475 245.642",
    },
    { p: "brush", wrap: [16, 16] },
  ],
  startup: [{ p: "flame", wrap: [8, 8] }],
  meme: [
    { p: "face", wrap: [4, 4] },
    { p: "mouth", wrap: [8, 8] },
    { p: "pill-a", wrap: [18, 18] },
    { p: "pill-b", wrap: [26, 26] },
  ],
  finance: [
    // The back note's dark green showed when the front one lifted: palette greens instead.
    { recolor: 5, fill: "#B8F0AA" },
    { recolor: 6, fill: "#83E083" },
    { recolor: 12, fill: "#83E083" },
    { p: "bill-a", wrap: [3, 3] },
    { p: "coin-a", wrap: [7, 7] },
    { p: "coin-b", wrap: [8, 8] },
    { p: "bill-b", wrap: [9, 9] },
    { p: "coin-c", wrap: [13, 13] },
    { p: "bill-c", wrap: [14, 14] },
  ],
  chat: [
    { p: "back", wrap: [3, 3] },
    { p: "front", wrap: [4, 4] },
  ],
  marketing: [
    { p: "horn", wrap: [4, 21] },
    { p: "bell", wrap: [29, 29] },
    { p: "like", wrap: [34, 38] },
    { p: "heart", wrap: [40, 42] },
    ...SPAWNS.map((s) => ({ p: s.p, copy: [...s.copy] as [number, number], after: 42 })),
  ],
  web3: [
    { p: "cube", wrap: [45, 45] },
    { p: "solid", wrap: [46, 50] },
    { p: "spin", after: 50, html: spinFrames() },
    // The green block is drawn at a slightly different angle from the grey ones, so it can never sit flush in the stack's gap.
    // On landing it swaps for this: the grey block under the gap (element 18), lifted one block up and coloured in the green
    // block's own three greens, face for face (Dvija: its colours stay as they are when placed). Put after the green block and
    // before the last grey one, which sits in front of the gap.
    {
      p: "fit",
      copy: [18, 18],
      after: 45,
      transform: "translate(-11.617 -41.48)",
      fills: { "#868686": "#E9FBE9", "#121212": "#65D465", "#5B5B5B": "#A4EBA4" },
    },
  ],
  coding: [
    { p: "cursor", wrap: [8, 8] },
    { p: "badge", wrap: [10, 10] },
    { p: "pill", wrap: [12, 12] },
    { p: "face-0", wrap: [13, 13] },
    // Its two drawn marks, so the face can be backspaced away and typed back: after the flip, element 14 reads first.
    { p: "k0a", wrap: [14, 14] },
    { p: "k0b", wrap: [15, 15] },
    // The badge's inner shadow was a fixed light blue, which stayed blue on the green, yellow and pink: a soft white instead, which
    // lightens whatever colour the badge is.
    {
      find: 'values="0 0 0 0 0.496413 0 0 0 0 0.755836 0 0 0 0 1 0 0 0 1 0"',
      replace: 'values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 0.32 0"',
    },
    { p: "faces", after: 13, html: [":)", ":D", ";)"].map((f, i) => typed(f, i + 1)).join("") },
  ],
  video: [
    { p: "button", wrap: [11, 11] },
    { p: "play", wrap: [12, 12] },
    {
      p: "pause",
      after: 12,
      html: `<g data-p="pause" opacity="0"><rect x="167.5" y="166" width="10" height="34" rx="3" fill="#FEFEFE"/><rect x="183.5" y="166" width="10" height="34" rx="3" fill="#FEFEFE"/></g>`,
    },
    { p: "pen", wrap: [14, 22] },
  ],
  wallet: [
    { p: "bill-a", wrap: [4, 4] },
    { p: "bill-b", wrap: [5, 5] },
    { p: "coin-a", wrap: [6, 6] },
    { p: "coin-b", wrap: [7, 7] },
    { p: "bill-c", wrap: [8, 8] },
    { p: "bill-d", wrap: [10, 10] },
    { p: "coin-c", wrap: [11, 11] },
  ],
};

/** Each element's start and end in the markup, in document order, `<defs>` left out. Self-closing and paired tags both. */
function spans(svg: string) {
  const out: { start: number; end: number }[] = [];
  const stack: number[] = [];
  const re = /<(\/?)([a-zA-Z]+)[^>]*?(\/?)>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(svg))) {
    const [all, close, tag, self] = m;
    if (!close && tag === "defs") {
      const e = svg.indexOf("</defs>", re.lastIndex);
      re.lastIndex = e + 7;
      continue;
    }
    if (close) {
      const i = stack.pop()!;
      out[i].end = m.index + all.length;
    } else {
      out.push({ start: m.index, end: m.index + all.length });
      if (!self) stack.push(out.length - 1);
    }
  }
  return out;
}

/** The icon's markup with its moving parts marked. */
export function tagParts(k: IconKey, svg: string) {
  const ops = PARTS[k];
  if (!ops) return svg;
  for (const o of ops) if ("find" in o) svg = svg.replace(o.find, o.replace);
  const at = spans(svg);
  const ins: { pos: number; text: string; order: number; cut?: number }[] = [];
  for (const o of ops) {
    if ("find" in o) continue;
    if ("recolor" in o) {
      const e = at[o.recolor];
      const tag = svg.slice(e.start, svg.indexOf(">", e.start));
      const f = tag.indexOf('fill="');
      // A swap of the old fill for the new, written as an insert that cuts the old value out.
      const old = tag.slice(f + 6, tag.indexOf('"', f + 6));
      ins.push({ pos: e.start + f + 6, text: o.fill, order: 0, cut: old.length });
    } else if ("wrap" in o) {
      ins.push({ pos: at[o.wrap[0]].start, text: `<g data-p="${o.p}">`, order: -1000 });
      ins.push({ pos: at[o.wrap[1]].end, text: `</g>`, order: 1000 });
    } else if ("copy" in o) {
      let body = svg.slice(at[o.copy[0]].start, at[o.copy[1]].end);
      for (const [from, to] of Object.entries(o.fills ?? {})) body = body.split(`fill="${from}"`).join(`fill="${to}"`);
      const move = o.transform ? ` transform="${o.transform}"` : "";
      ins.push({ pos: at[o.after].end, text: `<g data-p="${o.p}" opacity="0"${move}>${body}</g>`, order: 0 });
    } else {
      ins.push({ pos: at[o.after].end, text: o.html, order: 0 });
    }
  }
  // Insert from the end, so earlier offsets stay true. At one offset the last inserted lands first: so a closing </g>, then added
  // art, then an opening <g>.
  ins.sort((a, b) => b.pos - a.pos || a.order - b.order);
  let s = svg;
  for (const i of ins) s = s.slice(0, i.pos) + i.text + s.slice(i.pos + (i.cut ?? 0));
  return s;
}
