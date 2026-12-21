import { memo, useId, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react"
import { STICKERS, STICKER_KEYS, type StickerKey, type StickerStyle, type StickerTheme } from "./art"

/**
 * The sticker exploration (Figma 193:34908; Dvija, 19 Dec): six stickers, three styles, a light and a dark theme.
 *
 * Seven cards on the project page:
 * - The mat: all eighteen (six stickers x three styles, dark theme) stuck on the desk's cutting mat, the mat tilted back in 3D with
 *   low sun through a window across it (Dvija's photo, 19 Dec). Hovering one lifts its edge as if peeling it off, its shadow falling
 *   further as it rises, and it acts out its idea while lifted.
 * - One card per sticker (light theme) on a pale pastel of its colour, looping its act. On hover two glass scanner lines appear over
 *   it and cut it into three bands, style 1, 2 and 3, left to right; drag either line to move its cut.
 *
 * The die-cut outline is drawn from the art itself, not the Figma union: two widened copies of the parts under them (the outline
 * colour, then the backing's own fill), so when a part moves its outline moves with it (Dvija, 19 Dec). Each act moves the parts
 * art.ts tags with data-p:
 * the balance tips and its ball hops, the magnifier sweeps the page, the puzzle piece pulls out and snaps back, the signs swing, the
 * papers fan with a twinkle and a scribble, the cursor clicks the toggle.
 */

const ACT_MS = 3200
/** Quick off the mark, soft at the end: each keyframe step of an act. */
const SNAP = "cubic-bezier(0.2, 0.9, 0.3, 1)"

export const css = `
.st-art { display: block; width: 100%; height: auto; overflow: visible; }
.st-art [data-p] { transform-box: fill-box; }

/* Acts: run while the sticker's holder has data-on (always on the single cards, on hover on the mat). One loop of ${ACT_MS}ms, the
   act in its first half and a rest after, so the loop reads as a beat rather than a jitter.
   Snappy and a touch exaggerated (Dvija, 19 Dec): every move winds up first, snaps there on a fast ease-out, overshoots and settles;
   things that land squash. ${SNAP} is applied per keyframe step, so each step is quick off the mark and soft at its end. */
/* Balance (seesaw and hop): the plank tips toward the heavy circle, the ball rolls down it, then hops back home as the plank levels. */
[data-on] > .st-art [data-p="ball"] { transform-origin: 50% 50%; animation: st-roll ${ACT_MS}ms ${SNAP} infinite; }
[data-on] > .st-art [data-p="plank"] { transform-origin: 50% 50%; animation: st-saw ${ACT_MS}ms ${SNAP} infinite; }
[data-on] > .st-art [data-p="weight"] { transform-origin: 50% 100%; animation: st-dip ${ACT_MS}ms ${SNAP} infinite; }
@keyframes st-saw { 0%, 5% { transform: none; } 9% { transform: rotate(-2deg); } 15% { transform: rotate(8deg); } 19%, 34% { transform: rotate(6deg); } 40% { transform: rotate(-4deg); } 45% { transform: rotate(1.5deg); } 50%, 100% { transform: none; } }
@keyframes st-roll {
  0%, 5% { transform: translate(0, 0) rotate(0deg) scale(1, 1); }
  9% { transform: translate(0, 4px) rotate(0deg) scale(1.1, 0.88); }
  15% { transform: translate(0, -28px) rotate(0deg) scale(0.94, 1.07); animation-timing-function: cubic-bezier(0.5, 0, 0.8, 0.4); }
  31% { transform: translate(330px, 15px) rotate(220deg) scale(1, 1); }
  35% { transform: translate(298px, 14px) rotate(188deg) scale(1.08, 0.92); }
  39% { transform: translate(300px, 14px) rotate(190deg) scale(1, 1); animation-timing-function: cubic-bezier(0.2, 0.8, 0.4, 1); }
  47% { transform: translate(150px, -160px) rotate(100deg) scale(0.95, 1.06); animation-timing-function: cubic-bezier(0.6, 0, 0.9, 0.5); }
  54% { transform: translate(0, 4px) rotate(0deg) scale(1.12, 0.86); }
  58% { transform: translate(0, -14px) rotate(0deg) scale(0.97, 1.03); }
  62%, 100% { transform: translate(0, 0) rotate(0deg) scale(1, 1); }
}
@keyframes st-dip { 0%, 31% { transform: none; } 34% { transform: translateY(20px) scale(1.05, 0.93); } 40% { transform: translateY(-7px) scale(0.98, 1.02); } 45%, 100% { transform: none; } }

/* Signpost (Dvija, 19 Dec: the knock has to read): one sign winds back and slams into the other; the post shudders, the struck sign
   is shoved away and, bouncing, flips to point the other way, while the striker recoils. Four knocks (top down, bottom up, top
   down, bottom up) bring both back, so one loop is twice as long. The signs hinge on the post. */
[data-on] > .st-art [data-p="up"] { transform-origin: 56% 50%; animation: st-sign-up ${ACT_MS * 2}ms ${SNAP} infinite; }
[data-on] > .st-art [data-p="low"] { transform-origin: 44% 50%; animation: st-sign-low ${ACT_MS * 2}ms ${SNAP} infinite; }
[data-on] > .st-art [data-p="post"] { animation: st-post ${ACT_MS * 2}ms ${SNAP} infinite; }
@keyframes st-sign-up {
  0%, 3% { transform: translate(0, 0) rotate(0deg) scaleX(1); }
  7% { transform: translate(0, 0) rotate(7deg) scaleX(1); }
  9% { transform: translate(0, 0) rotate(-17deg) scaleX(1); }
  11% { transform: translate(0, 0) rotate(-8deg) scaleX(1); }
  14% { transform: translate(0, 0) rotate(3deg) scaleX(1); }
  17%, 34% { transform: translate(0, 0) rotate(0deg) scaleX(1); }
  35.5% { transform: translate(0, -16px) rotate(-5deg) scaleX(0.86); }
  38% { transform: translate(0, -6px) rotate(2deg) scaleX(-1.16); }
  41% { transform: translate(0, 3px) rotate(0deg) scaleX(-0.94); }
  44%, 53% { transform: translate(0, 0) rotate(0deg) scaleX(-1); }
  57% { transform: translate(0, 0) rotate(-7deg) scaleX(-1); }
  59% { transform: translate(0, 0) rotate(17deg) scaleX(-1); }
  61% { transform: translate(0, 0) rotate(8deg) scaleX(-1); }
  64% { transform: translate(0, 0) rotate(-3deg) scaleX(-1); }
  67%, 84% { transform: translate(0, 0) rotate(0deg) scaleX(-1); }
  85.5% { transform: translate(0, -16px) rotate(5deg) scaleX(-0.86); }
  88% { transform: translate(0, -6px) rotate(-2deg) scaleX(1.16); }
  91% { transform: translate(0, 3px) rotate(0deg) scaleX(0.94); }
  94%, 100% { transform: translate(0, 0) rotate(0deg) scaleX(1); }
}
@keyframes st-sign-low {
  0%, 9% { transform: translate(0, 0) rotate(0deg) scaleX(1); }
  10.5% { transform: translate(0, 16px) rotate(5deg) scaleX(0.86); }
  13% { transform: translate(0, 6px) rotate(-2deg) scaleX(-1.16); }
  16% { transform: translate(0, -3px) rotate(0deg) scaleX(-0.94); }
  19%, 28% { transform: translate(0, 0) rotate(0deg) scaleX(-1); }
  32% { transform: translate(0, 0) rotate(-7deg) scaleX(-1); }
  34% { transform: translate(0, 0) rotate(17deg) scaleX(-1); }
  36% { transform: translate(0, 0) rotate(8deg) scaleX(-1); }
  39% { transform: translate(0, 0) rotate(-3deg) scaleX(-1); }
  42%, 59% { transform: translate(0, 0) rotate(0deg) scaleX(-1); }
  60.5% { transform: translate(0, 16px) rotate(-5deg) scaleX(-0.86); }
  63% { transform: translate(0, 6px) rotate(2deg) scaleX(1.16); }
  66% { transform: translate(0, -3px) rotate(0deg) scaleX(0.94); }
  69%, 78% { transform: translate(0, 0) rotate(0deg) scaleX(1); }
  82% { transform: translate(0, 0) rotate(7deg) scaleX(1); }
  84% { transform: translate(0, 0) rotate(-17deg) scaleX(1); }
  86% { transform: translate(0, 0) rotate(-8deg) scaleX(1); }
  89% { transform: translate(0, 0) rotate(3deg) scaleX(1); }
  92%, 100% { transform: translate(0, 0) rotate(0deg) scaleX(1); }
}
/* The post shudders at each knock. */
@keyframes st-post {
  0%, 9%, 34%, 59%, 84% { transform: none; }
  10%, 35%, 60%, 85% { transform: translateX(7px); }
  12%, 37%, 62%, 87% { transform: translateX(-5px); }
  14%, 39%, 64%, 89% { transform: translateX(2px); }
  16%, 41%, 66%, 91%, 100% { transform: none; }
}

/* Magnifier (Dvija, 19 Dec): no pie while the glass scans the paper in a zigzag, line by line; once the glass is home the pie's ring
   pops in, the pie fills up round from the top, gives a last pop, holds, and fades before the next scan. Off, it shows the full pie. */
[data-on] > .st-art [data-p="glass"] { transform-origin: 50% 50%; animation: st-scan ${ACT_MS}ms ${SNAP} infinite; }
[data-on] > .st-art [data-p="pie"] { transform-origin: 50% 50%; animation: st-pie-pop ${ACT_MS}ms ${SNAP} infinite; }
.st-art .st-pfill { stroke-dasharray: var(--pa) 360; }
[data-on] > .st-art .st-pfill { animation: st-pfill ${ACT_MS}ms ${SNAP} infinite; }
[data-on] > .st-art [data-p="pring"] { transform-origin: 50% 50%; animation: st-pring ${ACT_MS}ms ${SNAP} infinite; }
@keyframes st-scan {
  0%, 3% { transform: none; }
  7% { transform: translate(-12px, 10px) scale(0.97); }
  13% { transform: translate(56px, -52px) scale(1.05); }
  19% { transform: translate(146px, -22px) scale(1.05); }
  25% { transform: translate(58px, 8px) scale(1.05); }
  31% { transform: translate(152px, 40px) scale(1.05); }
  37% { transform: translate(64px, 70px) scale(1.05); }
  44% { transform: translate(-10px, 6px) scale(0.98); }
  49%, 100% { transform: none; }
}
@keyframes st-pring { 0%, 49% { transform: scale(0); opacity: 0; } 50% { transform: scale(0.3); opacity: 1; } 54% { transform: scale(1.12); } 57% { transform: scale(0.97); } 60%, 90% { transform: none; opacity: 1; } 96%, 100% { transform: none; opacity: 0; } }
@keyframes st-pfill { 0%, 57% { stroke-dasharray: 0 360; opacity: 1; } 72% { stroke-dasharray: var(--pa) 360; opacity: 1; } 90% { stroke-dasharray: var(--pa) 360; opacity: 1; } 96%, 100% { stroke-dasharray: var(--pa) 360; opacity: 0; } }
/* The whole pie (its outline in the sticker's die-cut too) is gone during the scan, pops in with its ring, gives a last pop when full,
   and shrinks away before the next scan (Dvija, 19 Dec: no bump in the outline while scanning). */
@keyframes st-pie-pop { 0%, 49% { transform: scale(0); } 50% { transform: scale(0.3); } 54% { transform: scale(1.12); } 57% { transform: scale(0.97); } 60%, 72% { transform: none; } 76% { transform: scale(1.12); } 80% { transform: scale(0.97); } 84%, 90% { transform: none; } 97%, 100% { transform: scale(0); } }

/* Puzzle (Dvija, 19 Dec: far apart, then together with a bang): the two pieces pull well apart, hang there a beat, then rush in,
   each turning 68deg, and slam together tab in socket; the whole sticker jolts with the impact. They hold as one, then drift back.
   The joined position was worked out from the shapes: the tab's neck lands on the socket's neck, edge on edge. */
[data-on] > .st-art [data-p="blue"] { transform-origin: 50% 50%; animation: st-join-a ${ACT_MS}ms ${SNAP} infinite; }
[data-on] > .st-art [data-p="black"] { transform-origin: 50% 50%; animation: st-join-b ${ACT_MS}ms ${SNAP} infinite; }
[data-on] > .st-art[data-k="puzzle"] { transform-origin: 50% 50%; animation: st-bang ${ACT_MS}ms ${SNAP} infinite; }
@keyframes st-join-a {
  0%, 3% { transform: none; }
  13%, 20% { transform: translate(-170px, 120px) rotate(14deg); }
  23% { transform: translate(-182px, 128px) rotate(17deg); animation-timing-function: cubic-bezier(0.7, 0, 1, 0.5); }
  30% { transform: translate(204.6px, 216.6px) rotate(-67.9deg); }
  31.5% { transform: translate(214.6px, 222.6px) rotate(-67.9deg); }
  33% { transform: translate(198.6px, 212.6px) rotate(-67.9deg); }
  35% { transform: translate(207.6px, 218.6px) rotate(-67.9deg); }
  37%, 52% { transform: translate(204.6px, 216.6px) rotate(-67.9deg); }
  62% { transform: translate(-8px, 6px) rotate(3deg); }
  67%, 100% { transform: none; }
}
@keyframes st-join-b {
  0%, 3% { transform: none; }
  13%, 20% { transform: translate(170px, -110px) rotate(-12deg); }
  23% { transform: translate(182px, -118px) rotate(-15deg); animation-timing-function: cubic-bezier(0.7, 0, 1, 0.5); }
  30% { transform: translate(-204.6px, -116.6px) rotate(67.9deg); }
  31.5% { transform: translate(-194.6px, -110.6px) rotate(67.9deg); }
  33% { transform: translate(-210.6px, -120.6px) rotate(67.9deg); }
  35% { transform: translate(-201.6px, -114.6px) rotate(67.9deg); }
  37%, 52% { transform: translate(-204.6px, -116.6px) rotate(67.9deg); }
  62% { transform: translate(8px, -6px) rotate(-3deg); }
  67%, 100% { transform: none; }
}
@keyframes st-bang { 0%, 30% { transform: none; } 31.5% { transform: scale(1.09, 0.93); } 34% { transform: scale(0.96, 1.04); } 37% { transform: scale(1.02); } 40%, 100% { transform: none; } }

/* Papers (twinkle, a messy scribble): the star pops, the back sheet fans, and the pencil flips round so its point is down (Dvija,
   19 Dec: it was writing with the eraser), scribbles a zigzag across the sheet with the ink drawing in under its point, flicks off
   and flips back. The pencil turns about its middle, so its point (428, 68) lands where the eraser end (48, 349) was. */
[data-on] > .st-art [data-p="star"] { transform-origin: 50% 50%; animation: st-twinkle ${ACT_MS}ms ${SNAP} infinite; }
[data-on] > .st-art [data-p="pencil"] { transform-origin: 50% 50%; animation: st-write ${ACT_MS}ms ${SNAP} infinite; }
[data-on] > .st-art [data-p="back"] { transform-origin: 30% 100%; animation: st-fan ${ACT_MS}ms ${SNAP} infinite; }
.st-art [data-p="line"] { stroke-dasharray: 100; stroke-dashoffset: 100; }
[data-on] > .st-art [data-p="line"] { animation: st-ink ${ACT_MS}ms linear infinite; }
/* The star winds back, then spins a full turn and a half with a pop (Dvija, 19 Dec: rotate the star). */
@keyframes st-twinkle { 0%, 44% { transform: none; } 48% { transform: scale(0.75) rotate(-35deg); } 60% { transform: scale(1.55) rotate(470deg); } 66% { transform: scale(0.9) rotate(530deg); } 71%, 100% { transform: rotate(540deg); } }
@keyframes st-write {
  0%, 4% { transform: translate(0, 0) rotate(0deg); }
  7% { transform: translate(20px, -30px) rotate(-12deg); }
  11% { transform: translate(94.0px, -1.0px) rotate(192deg); }
  13.0% { transform: translate(102.0px, 13.0px) rotate(180deg); animation-timing-function: linear; }
  14.4% { transform: translate(131.3px, 26.2px) rotate(180deg); animation-timing-function: linear; }
  16.5% { transform: translate(148.1px, -21.3px) rotate(180deg); animation-timing-function: linear; }
  18.7% { transform: translate(174.8px, 21.5px) rotate(180deg); animation-timing-function: linear; }
  21.9% { transform: translate(200.9px, -49.9px) rotate(180deg); animation-timing-function: linear; }
  24.7% { transform: translate(240.8px, 0.0px) rotate(180deg); animation-timing-function: linear; }
  26.8% { transform: translate(244.1px, -49.4px) rotate(180deg); animation-timing-function: linear; }
  29.2% { transform: translate(287.9px, -15.0px) rotate(180deg); animation-timing-function: linear; }
  32.0% { transform: translate(299.4px, -78.8px) rotate(180deg); animation-timing-function: linear; }
  35.3% { transform: translate(340.2px, -12.9px) rotate(180deg); animation-timing-function: linear; }
  38.2% { transform: translate(360.5px, -78.2px) rotate(180deg); animation-timing-function: linear; }
  40.0% { transform: translate(391.8px, -50.3px) rotate(180deg); animation-timing-function: linear; }
  44% { transform: translate(415.8px, -84.3px) rotate(176deg); }
  52% { transform: translate(-6px, 4px) rotate(364deg); }
  56%, 100% { transform: translate(0, 0) rotate(360deg); }
}
@keyframes st-ink { 0%, 13% { stroke-dashoffset: 100; opacity: 1; } 40% { stroke-dashoffset: 0; opacity: 1; } 80% { stroke-dashoffset: 0; opacity: 1; } 92%, 100% { stroke-dashoffset: 0; opacity: 0; } }
@keyframes st-fan { 0%, 4% { transform: none; } 8% { transform: rotate(-2deg); } 15% { transform: rotate(9deg); } 23% { transform: rotate(-3deg); } 29% { transform: rotate(1deg); } 34%, 100% { transform: none; } }

/* Cursor (Dvija, 19 Dec: the toggle all the way, in two drags): the arrow darts to the knob (268, -98 on), presses, drags it the whole
   length of the pill (-241, -137, from one end's centre to the other's), lets go; then grabs it again and drags it all the way back.
   The star rolls as the knob travels (277 along a radius of 92: 172deg); then the bubble pops. */
[data-on] > .st-art [data-p="arrow"] { transform-origin: 0 0; animation: st-drag ${ACT_MS}ms ${SNAP} infinite; }
[data-on] > .st-art [data-p="knob"] { animation: st-knob ${ACT_MS}ms ${SNAP} infinite; }
[data-on] > .st-art [data-p="kstar"] { transform-origin: 50% 50%; animation: st-roll-star ${ACT_MS}ms ${SNAP} infinite; }
[data-on] > .st-art [data-p="bubble"] { transform-origin: 20% 100%; animation: st-pop ${ACT_MS}ms ${SNAP} infinite; }
@keyframes st-drag {
  0%, 3% { transform: translate(0, 0) scale(1); }
  6% { transform: translate(-10px, 6px) scale(1); }
  13% { transform: translate(268px, -98px) scale(1); }
  15% { transform: translate(268px, -98px) scale(0.8); }
  17% { transform: translate(268px, -98px) scale(0.88); }
  29% { transform: translate(19px, -240px) scale(0.88); }
  32% { transform: translate(27px, -235px) scale(0.88); }
  34% { transform: translate(27px, -235px) scale(1.1); }
  36%, 41% { transform: translate(27px, -235px) scale(1); }
  43% { transform: translate(27px, -235px) scale(0.8); }
  45% { transform: translate(27px, -235px) scale(0.88); }
  57% { transform: translate(276px, -93px) scale(0.88); }
  60% { transform: translate(268px, -98px) scale(0.88); }
  62% { transform: translate(268px, -98px) scale(1.1); }
  64% { transform: translate(268px, -98px) scale(1); }
  75%, 100% { transform: translate(0, 0) scale(1); }
}
@keyframes st-knob { 0%, 17% { transform: none; } 29% { transform: translate(-249px, -142px); } 32%, 45% { transform: translate(-241px, -137px); } 57% { transform: translate(8px, 5px); } 60%, 100% { transform: none; } }
@keyframes st-roll-star { 0%, 17% { transform: none; } 29% { transform: rotate(-180deg); } 32%, 45% { transform: rotate(-172deg); } 57% { transform: rotate(6deg); } 60%, 100% { transform: rotate(0deg); } }
@keyframes st-pop { 0%, 76% { transform: none; } 79% { transform: scale(0.88); } 83% { transform: scale(1.28); } 87% { transform: scale(0.95); } 90%, 100% { transform: none; } }

/* ---------- The die-cut outline: widened copies of the parts, moving with them ---------- */
.st-off * { fill: var(--c) !important; stroke: var(--c) !important; stroke-linejoin: round !important; stroke-linecap: round !important; mask: none !important; }
/* As Figma's backing: the parts' silhouette stroked 53.2 in the accent (26.6 beyond the edge), its gaps filled with the backing's
   colour. The fill copy is stroked the same and then eroded back by 26.6, so it closes the gaps between parts without ever reaching
   past their edge; it is only drawn when its colour differs from the accent. */
.st-off-a * { stroke-width: 53.2px !important; }
.st-off-b * { stroke-width: 53.2px !important; }
.st-sil * { fill: #fff !important; stroke: #fff !important; stroke-width: 53.2px !important; stroke-linejoin: round !important; mask: none !important; }

/* ---------- The single cards ---------- */
.st-card { position: relative; display: grid; place-items: center; width: 100%; padding: 12% 0; user-select: none; -webkit-tap-highlight-color: transparent; }
/* A pale pastel of the sticker's colour, rounded (Dvija, 19 Dec). */
.st-bg { position: absolute; inset: 0; border-radius: 20px; background: color-mix(in srgb, var(--st-accent) 16%, #fcfeff); pointer-events: none; }
.st-card { --sw: min(380px, 66%); }
.st-stage { position: relative; width: var(--sw); touch-action: none; }
.st-bob { position: relative; animation: st-bob 4.6s ease-in-out infinite alternate; }
@keyframes st-bob { from { transform: translateY(4px) rotate(-1.2deg); } to { transform: translateY(-6px) rotate(1.2deg); } }
.st-layer { position: absolute; inset: 0; }
.st-layer:first-child { position: relative; }
/* The scanner lines in the site's glass (the nav and the Folder's bar): a frosted hairline and a frosted grip. */
/* End to end in the card (Dvija, 19 Dec); placed by --cut, the cut as a share of the sticker's width, about the card's middle. */
.st-line {
  position: absolute;
  top: 0;
  bottom: 0;
  left: calc(50% + (var(--cut) - 0.5) * var(--sw));
  width: 32px;
  margin-left: -16px;
  border: 0;
  padding: 0;
  background: none;
  cursor: ew-resize;
  opacity: 0;
  transition: opacity 200ms ease, left 420ms cubic-bezier(0.22, 1, 0.36, 1);
  touch-action: none;
}
.st-line::before {
  content: "";
  position: absolute;
  top: 0;
  bottom: 0;
  left: 15px;
  width: 2px;
  border-radius: 2px;
  background: rgb(249 250 250 / 0.75);
  box-shadow: 0 0 0 0.5px rgb(155 156 156 / 0.35), 0 1px 3px rgb(40 28 18 / 0.08);
}
.st-grip {
  position: absolute;
  top: 50%;
  left: 2px;
  display: grid;
  place-items: center;
  width: 28px;
  height: 44px;
  margin-top: -22px;
  border-radius: 999px;
  background: rgb(249 250 250 / 0.55);
  box-shadow: 0 0 0 1px rgb(155 156 156 / 0.28), 0 1px 1px rgb(40 28 18 / 0.05), 0 4px 12px rgb(40 28 18 / 0.07);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  color: #555556;
  transition: transform 160ms ease;
}
.st-line:active .st-grip { transform: scale(0.94); }
.st-card:hover .st-line, .st-card[data-held] .st-line, .st-line:focus-visible { opacity: 1; }
.st-card[data-held] .st-line { transition: opacity 200ms ease; }
.st-line:focus-visible { outline: none; }
.st-line:focus-visible .st-grip { box-shadow: 0 0 0 2px #2f7cf6, 0 4px 12px rgb(40 28 18 / 0.07); }
.st-tag {
  position: absolute;
  top: 14px;
  left: calc(50% + (var(--cut) - 0.5) * var(--sw));
  transform: translateX(-50%);
  padding: 6px 10px;
  border-radius: 999px;
  background: rgb(249 250 250 / 0.55);
  box-shadow: 0 0 0 1px rgb(155 156 156 / 0.28), 0 4px 12px rgb(40 28 18 / 0.07);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  font: 500 12px/1 "DM Sans", system-ui, sans-serif;
  color: #555556;
  opacity: 0;
  transition: opacity 200ms ease, left 420ms cubic-bezier(0.22, 1, 0.36, 1);
  pointer-events: none;
  white-space: nowrap;
}
.st-card:hover .st-tag, .st-card[data-held] .st-tag { opacity: 1; }
.st-card[data-held] .st-tag { transition: opacity 200ms ease; }

/* ---------- The mat ---------- */
.st-mat { position: relative; width: 100%; aspect-ratio: 6 / 4.4; overflow: hidden; border-radius: 20px; background: #2c6b4e; }
/* The mat seen from straight above (Dvija, 19 Dec), in cutting-mat green: the desk's mat with its board and lines recoloured. */
.st-plane {
  position: absolute;
  inset: 0;
  background: url("/assets/playground/stickers/cutting-mat-green.svg") center / cover no-repeat, #2c6b4e;
}
/* Scattered freely, all one size: each sticker is placed by its centre, as a share of the mat, and sized as a share of its width. */
.st-stuck {
  position: absolute;
  left: var(--x);
  top: var(--y);
  width: var(--w);
  transform: translate(-50%, -50%) rotate(var(--r));
  transform-origin: 50% 50%;
  /* Stuck flat in low sun: a short, crisp shadow down and to the right, and a soft contact shadow. */
  filter: drop-shadow(3px 4px 0.5px rgb(8 7 6 / 0.5)) drop-shadow(0 1px 1px rgb(8 7 6 / 0.32));
  transition: transform 380ms cubic-bezier(0.22, 1, 0.36, 1), filter 380ms ease;
  cursor: grab;
  touch-action: none;
  user-select: none;
}
.st-stuck:hover:not([data-held]) {
  transform: translate(-50%, -50%) rotate(var(--r)) scale(1.03);
  filter: drop-shadow(5px 7px 2px rgb(8 7 6 / 0.45)) drop-shadow(0 1px 1px rgb(8 7 6 / 0.3));
}
/* Picked up (Dvija, 19 Dec: no act, only the peel and the drag): one corner peels up off the mat, the sticker lifts toward the eye,
   and higher off the mat the sun throws its shadow further and softer. */
.st-stuck[data-held] {
  transform: translate(-50%, -50%) rotate(var(--r)) perspective(700px) rotate3d(1, -1, 0, 18deg) scale(1.08);
  filter: drop-shadow(16px 22px 8px rgb(8 7 6 / 0.4)) drop-shadow(0 2px 2px rgb(8 7 6 / 0.2));
  cursor: grabbing;
}
/* The window and the tree outside it: the frame's shadow in soft bars, leaf shadows over it, and warm light where the sun comes in.
   The shadows sway a little, out of step with each other, like leaves in a breeze (Dvija, 19 Dec). */
.st-sun {
  position: absolute;
  inset: -4%;
  pointer-events: none;
  background:
    repeating-linear-gradient(118deg, transparent 0 15%, rgb(6 8 6 / 0.46) 17% 21%, transparent 23% 38%),
    linear-gradient(28deg, transparent 0 46%, rgb(6 8 6 / 0.38) 49% 55%, transparent 58%);
  filter: blur(14px);
  mix-blend-mode: multiply;
  animation: st-sway 9s ease-in-out infinite alternate;
}
.st-leaves {
  position: absolute;
  inset: -10%;
  pointer-events: none;
  filter: blur(10px);
  mix-blend-mode: multiply;
  animation: st-rustle 4.3s ease-in-out infinite alternate;
}
.st-leaves + .st-leaves { filter: blur(16px); opacity: 0.8; animation: st-rustle-b 6.1s ease-in-out -2s infinite alternate; }
/* Subtler, and only over one corner of the mat (Dvija, 19 Dec): the tree's shade falls across the top left and fades out before the
   middle, so most of the mat sits in clear light. */
.st-sun, .st-leaves {
  -webkit-mask-image: radial-gradient(ellipse 58% 62% at 10% 12%, #000 30%, transparent 78%);
  mask-image: radial-gradient(ellipse 58% 62% at 10% 12%, #000 30%, transparent 78%);
}
.st-sun { opacity: 0.55; }
.st-leaves { opacity: 0.6; }
.st-leaves + .st-leaves { opacity: 0.45; }
@keyframes st-sway { from { transform: translate(-0.6%, 0.3%) rotate(-0.4deg); } to { transform: translate(0.6%, -0.3%) rotate(0.4deg); } }
@keyframes st-rustle {
  0% { transform: translate(0, 0) rotate(0deg); opacity: 1; }
  30% { transform: translate(0.8%, -0.5%) rotate(0.6deg); opacity: 0.9; }
  55% { transform: translate(-0.4%, 0.6%) rotate(-0.3deg); opacity: 1; }
  80% { transform: translate(1%, 0.2%) rotate(0.8deg); opacity: 0.85; }
  100% { transform: translate(0.2%, -0.8%) rotate(0.2deg); opacity: 0.95; }
}
@keyframes st-rustle-b {
  0% { transform: translate(0, 0) rotate(0deg); }
  40% { transform: translate(-1%, 0.6%) rotate(-0.7deg); }
  70% { transform: translate(0.5%, -0.4%) rotate(0.3deg); }
  100% { transform: translate(-0.6%, -0.6%) rotate(-0.4deg); }
}
.st-warm {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(ellipse 70% 60% at 28% 22%, rgb(255 232 196 / 0.2), transparent 70%);
  mix-blend-mode: screen;
}
/* The vinyl's sheen: a broad, faint highlight that drifts slowly back and forth, never a hard line. */
.st-glint { animation: st-glint 11s ease-in-out infinite alternate; animation-delay: var(--d); }
@keyframes st-glint { from { transform: translate(-28%, -6%); } to { transform: translate(28%, 6%); } }

@media (prefers-reduced-motion: reduce) {
  .st-art [data-p], .st-bob, .st-glint, .st-sun, .st-leaves { animation: none !important; }
  .st-stuck { transition-duration: 1ms; }
}
`

/** The Figma frames' backgrounds and the light theme's ink. */
const INK = "#2f2f2f"

/** The papers sticker's scribble, in the sticker's own coordinates, drawn just under the pencil (it moves into the art's translated
    group, so each point is offset by that group's translate). pathLength 100 lets the ink draw in by percent. */
const SCRIBBLE: [number, number][] = [[150, 362], [179.3, 375.2], [196.1, 327.7], [222.8, 370.5], [248.9, 299.1], [288.8, 349.0], [292.1, 299.6], [335.9, 334.0], [347.4, 270.2], [388.2, 336.1], [408.5, 270.8], [439.8, 298.7]]
function withLine(markup: string) {
  const m = /translate\((-?[\d.]+) (-?[\d.]+)\)/.exec(markup)
  if (!m) return markup
  const tx = Number(m[1])
  const ty = Number(m[2])
  const d = SCRIBBLE.map(([x, y], i) => `${i ? "L" : "M"}${x - tx} ${y - ty}`).join("")
  // The line is written in the pencil's own outline colour, so the white-outline style writes in white (Dvija, 19 Dec).
  const pencil = markup.indexOf('<g data-p="pencil">')
  const ink = /stroke="(#[0-9A-Fa-f]{3,6}|white)"/.exec(markup.slice(pencil))?.[1] ?? "#000912"
  const line = `<path data-p="line" d="${d}" pathLength="100" stroke="${ink}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>`
  return markup.replace('<g data-p="pencil">', `${line}<g data-p="pencil">`)
}

/** The cursor's arrow drawn last, over the toggle and its knob, so it is on top as it grabs the knob (Dvija, 19 Dec). */
function arrowOnTop(markup: string) {
  const arrow = /<path\b[^>]*data-p="arrow"[^>]*\/>/.exec(markup)
  if (!arrow) return markup
  const rest = markup.replace(arrow[0], "")
  const knob = rest.indexOf('<g data-p="knob">')
  if (knob < 0) return markup
  const end = rest.indexOf("</g>", knob) + 4
  return rest.slice(0, end) + arrow[0] + rest.slice(end)
}

/** Split a variant into its backing's fill and the art without the backing (the outline is redrawn from the art). */
function split(markup: string) {
  const bk = /<(path|g)\b[^>]*data-p="bk"[^>]*?(\/>|>[\s\S]*?<\/g>)/.exec(markup)
  if (!bk) return { art: markup, fill: "#fcfeff" }
  const fill = /fill="(#[0-9A-Fa-f]{3,6}|white)"/.exec(bk[0])?.[1] ?? "#fcfeff"
  return { art: markup.replace(bk[0], ""), fill: fill === "white" ? "#fcfeff" : fill }
}

/** One sticker: its outline (two widened copies of the art), the art, and on the mat a glint across the vinyl. */
/** Figma draws an inside stroke as a stroke twice as wide, masked by the shape. Chrome can drop masked shapes while they are being
    transformed (the signposts' signs vanished, the puzzle lost its outline: Dvija, 19 Dec), so each becomes a plain stroke at half
    the width: the same line, a hair further out. The cursor bubble's few filled masks are left as they are. */
function unmask(markup: string) {
  return markup.replace(/<path\b[^>]*>/g, (tag) => {
    if (!tag.includes("mask=") || !tag.includes("stroke-width=")) return tag
    return tag.replace(/\smask="url\([^)]*\)"/, "").replace(/stroke-width="([\d.]+)"/, (_, w) => `stroke-width="${Number(w) / 2}"`)
  })
}

/** The magnifier's pie fills up after the scan (Dvija, 19 Dec): at rest the pie's dark part is clear, so the lens shows through it;
    after the scan a wedge in the pie's own colour sweeps clockwise from the top, round the pie, and stops at the gap, so it lands on
    the Figma drawing (dark pie, a thin slice left open at the top). The wedge is a dashed circle; it sits under the pie's outline.
    The pie's centre, radius and gap are read from its own path (the arc runs from the top round to (x1, y1), then to the centre). */
function withPieFill(markup: string) {
  const pie = markup.indexOf('<g data-p="pie">')
  if (pie < 0) return markup
  const use = /<use href="#(§[^"]+)" fill="(#[0-9A-Fa-f]+)"[^>]*>/.exec(markup.slice(pie))
  if (!use) return markup
  const def = new RegExp(`<path id="${use[1]}" d="([^"]+)"`).exec(markup)
  const end = def && /([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)Z$/.exec(def[1])
  if (!end) return markup
  const [x1, y1, cx, cy, x0, y0] = end.slice(1).map(Number)
  const r = Math.hypot(x0 - cx, y0 - cy)
  const a1 = (Math.atan2(y1 - cy, x1 - cx) * 180) / Math.PI
  const a0 = (Math.atan2(y0 - cy, x0 - cx) * 180) / Math.PI
  let gap = a0 - a1
  if (gap < 0) gap += 360
  // The pie's ring is a circle drawn in the glass, centred on the pie: tag it so it can hide during the scan and pop in after.
  markup = markup.replace(/<circle cx="([\d.]+)" cy="([\d.]+)"/g, (m, x, y) => (Math.abs(Number(x) - cx) < 4 && Math.abs(Number(y) - cy) < 4 ? `<circle data-p="pring" cx="${x}" cy="${y}"` : m))
  const pieAt = markup.indexOf('<g data-p="pie">')
  const at = pieAt + markup.slice(pieAt).indexOf(use[0])
  const clear = use[0].replace(/fill="#[0-9A-Fa-f]+"/, 'fill="none"')
  const wedge = `<circle class="st-pfill" cx="${cx}" cy="${cy}" r="${r / 2}" stroke="${use[2]}" stroke-width="${r}" pathLength="360" transform="rotate(${a0.toFixed(2)} ${cx} ${cy})" style="--pa: ${(360 - gap).toFixed(1)}"/>`
  // Figma's inside stroke on the pie is the pie's own colour, so it never shows there; unmasked it becomes a centred line that pokes
  // past the slice's edges and outlines the pie at rest (Dvija, 19 Dec), so the pie's stroke (and its mask) is dropped.
  const close = markup.indexOf("</g>", at)
  const rest = markup
    .slice(at + use[0].length, close)
    .replace(/<mask\b[^>]*>[\s\S]*?<\/mask>/g, "")
    .replace(/<path\b[^>]*stroke-width="[^"]*"[^>]*\/>/g, "")
  return markup.slice(0, at) + clear + wedge + rest + markup.slice(close)
}

const prepared = new Map<string, { art: string; fill: string }>()
function prepare(k: StickerKey, theme: StickerTheme, style: StickerStyle) {
  const key = `${k}-${theme}-${style}`
  let out = prepared.get(key)
  if (!out) {
    let raw = unmask(STICKERS[k].v[`${theme}-${style}`])
    if (k === "papers") raw = withLine(raw)
    if (k === "cursor") raw = arrowOnTop(raw)
    if (k === "magnifier") raw = withPieFill(raw)
    out = split(raw)
    prepared.set(key, out)
  }
  return out
}

export const Sticker = memo(function Sticker({ k, style, theme, glint = false, delay = 0 }: { k: StickerKey; style: StickerStyle; theme: StickerTheme; glint?: boolean; delay?: number }) {
  const uid = useId().replace(/:/g, "")
  const art = STICKERS[k]
  const { art: body, fill } = prepare(k, theme, style)
  const html = (tag: string) => ({ __html: body.split("§").join(`${uid}${tag}-`) })
  return (
    <svg className="st-art" data-k={k} viewBox={`0 0 ${art.w} ${art.h}`} fill="none" aria-hidden>
      <g className="st-off st-off-a" style={{ ["--c" as string]: art.accent }} dangerouslySetInnerHTML={html("a")} />
      {fill.toLowerCase() !== art.accent.toLowerCase() ? (
        <>
          <defs>
            <filter id={`${uid}-er`} filterUnits="userSpaceOnUse" x={-80} y={-80} width={art.w + 160} height={art.h + 160}>
              <feMorphology operator="erode" radius={26.6} />
            </filter>
          </defs>
          <g className="st-off st-off-b" filter={`url(#${uid}-er)`} style={{ ["--c" as string]: fill }} dangerouslySetInnerHTML={html("b")} />
        </>
      ) : null}
      <g dangerouslySetInnerHTML={html("m")} />
      {glint ? (
        <>
          <defs>
            <mask id={`${uid}-sil`} maskUnits="userSpaceOnUse" x="-60" y="-60" width={art.w + 120} height={art.h + 120}>
              <g className="st-sil" dangerouslySetInnerHTML={html("s")} />
            </mask>
            <linearGradient id={`${uid}-gl`} x1="0" x2="1" y1="0" y2="0.6">
              <stop offset="0.15" stopColor="#fff" stopOpacity="0" />
              <stop offset="0.5" stopColor="#fff" stopOpacity="0.16" />
              <stop offset="0.85" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
          </defs>
          <g mask={`url(#${uid}-sil)`}>
            <rect className="st-glint" x="-60" y="-60" width={art.w + 120} height={art.h + 120} fill={`url(#${uid}-gl)`} style={{ ["--d" as string]: `${delay}ms` }} />
          </g>
        </>
      ) : null}
    </svg>
  )
})

/** The scanner lines' resting places, in % of the sticker's width; the lines park off the right edge until first hovered. */
const PARKED: [number, number] = [100, 100]
const SPREAD: [number, number] = [34, 67]

/** One sticker on its own card, looping its act, with the two scanner lines on hover. */
function Single({ k }: { k: StickerKey }) {
  const art = STICKERS[k]
  const stageRef = useRef<HTMLDivElement>(null)
  const [cuts, setCuts] = useState<[number, number]>(PARKED)
  const [held, setHeld] = useState<0 | 1 | null>(null)
  const touched = useRef(false)

  const enter = () => {
    if (!touched.current) {
      touched.current = true
      setCuts(SPREAD)
    }
  }
  /** The cuts run from the card's left edge to its right (Dvija, 19 Dec: drag the line all the way), as a share of the sticker's
      width: below 0 and past 100 out at the card's edges. */
  const bounds = () => {
    const r = stageRef.current!.getBoundingClientRect()
    const c = stageRef.current!.closest(".st-card")!.getBoundingClientRect()
    return { r, lo: ((c.left + 6 - r.left) / r.width) * 100, hi: ((c.right - 6 - r.left) / r.width) * 100 }
  }
  const at = (e: ReactPointerEvent) => {
    const { r, lo, hi } = bounds()
    return Math.min(hi, Math.max(lo, ((e.clientX - r.left) / r.width) * 100))
  }
  const move = (i: 0 | 1, x: number) => setCuts(([a, b]) => (i === 0 ? [Math.min(x, b), b] : [a, Math.max(x, a)]))
  const down = (i: 0 | 1) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    touched.current = true
    setHeld(i)
    move(i, at(e))
  }
  const key = (i: 0 | 1) => (e: ReactKeyboardEvent) => {
    const step = e.key === "ArrowLeft" ? -4 : e.key === "ArrowRight" ? 4 : 0
    if (!step) return
    e.preventDefault()
    touched.current = true
    const { lo, hi } = bounds()
    move(i, Math.min(hi, Math.max(lo, cuts[i] + step)))
  }
  const [a, b] = cuts
  const clips = [`inset(-30% ${100 - a}% -30% -60%)`, `inset(-30% ${100 - b}% -30% ${a}%)`, `inset(-30% -60% -30% ${b}%)`]

  return (
    <div className="st-card" data-held={held !== null || undefined} onPointerEnter={enter} onFocus={enter} style={{ ["--st-accent" as string]: art.accent, ["--st-ink" as string]: INK } as CSSProperties}>
      <style>{css}</style>
      <div className="st-bg" />
      <div className="st-stage" ref={stageRef} style={{ aspectRatio: `${art.w} / ${art.h}` }}>
        <div className="st-bob">
          {([1, 2, 3] as StickerStyle[]).map((s, i) => (
            <div key={s} className="st-layer" data-on style={{ clipPath: clips[i] }}>
              <Sticker k={k} style={s} theme="light" />
            </div>
          ))}
        </div>
      </div>
      {([0, 1] as const).map((i) => (
        <button
          key={i}
          type="button"
          className="st-line"
          role="slider"
          aria-label={i === 0 ? "Cut between style 1 and style 2" : "Cut between style 2 and style 3"}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(cuts[i])}
          style={{ ["--cut" as string]: cuts[i] / 100 } as CSSProperties}
          onPointerDown={down(i)}
          onPointerMove={(e) => held === i && move(i, at(e))}
          onPointerUp={() => setHeld(null)}
          onPointerCancel={() => setHeld(null)}
          onKeyDown={key(i)}
        >
          <span className="st-grip" aria-hidden>
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
              <path d="M4.5 3 1.5 6l3 3M7.5 3l3 3-3 3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        </button>
      ))}
      {/* The bands' names over the top, each centred in its band while it is wide enough to read. */}
      {[
        [0, a],
        [a, b],
        [b, 100],
      ].map(([l, r], i) =>
        r - l > 14 ? (
          <span key={i} className="st-tag" style={{ ["--cut" as string]: (l + r) / 200 } as CSSProperties}>
            Style {i + 1}
          </span>
        ) : null,
      )}
    </div>
  )
}

/** A small seeded random, so the scatter is the same on every visit. */
function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type Placed = { k: StickerKey; s: StickerStyle; x: number; y: number; r: number; w: number }

/** The eighteen scattered freely, all one size (Dvija, 19 Dec: no rows, keep the scale even): each sticker takes the best of 40
   random points, the one furthest from those already placed, so they spread evenly without falling into a grid. Centres in % of
   the field, widths in % of its width; `aspect` is the field's width over its height, so distances are measured true. */
export function scatter(seed = 72, box = { x0: 10, x1: 90, y0: 13, y1: 87 }, size = 10.5, aspect = 6 / 4.4): Placed[] {
  const rand = rng(seed)
  const all: { k: StickerKey; s: StickerStyle }[] = ([1, 2, 3] as StickerStyle[]).flatMap((s) => STICKER_KEYS.map((k) => ({ k, s })))
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[all[i], all[j]] = [all[j], all[i]]
  }
  const pts: { x: number; y: number }[] = []
  for (let n = 0; n < all.length; n++) {
    let best = { x: 0, y: 0 }
    let far = -1
    for (let c = 0; c < 40; c++) {
      const x = box.x0 + rand() * (box.x1 - box.x0)
      const y = box.y0 + rand() * (box.y1 - box.y0)
      const d = pts.length ? Math.min(...pts.map((p) => Math.hypot(p.x - x, (p.y - y) / aspect))) : 1
      if (d > far) {
        far = d
        best = { x, y }
      }
    }
    pts.push(best)
  }
  return all.map((it, n) => ({ ...it, ...pts[n], r: (rand() - 0.5) * 56, w: size }))
}

/** Leaf shadows: soft dark blobs in loose clusters, as a tree's shade falls through a window. */
export function leafShade(seed: number, n = 26) {
  const rand = rng(seed)
  const blobs: string[] = []
  for (let c = 0; c < 5; c++) {
    const cx = 10 + rand() * 80
    const cy = 10 + rand() * 80
    for (let i = 0; i < n / 5; i++) {
      const x = cx + (rand() - 0.5) * 26
      const y = cy + (rand() - 0.5) * 22
      const w = 3 + rand() * 6
      const h = w * (0.5 + rand() * 0.5)
      blobs.push(`radial-gradient(ellipse ${w.toFixed(1)}% ${h.toFixed(1)}% at ${x.toFixed(1)}% ${y.toFixed(1)}%, rgb(6 8 6 / ${(0.3 + rand() * 0.25).toFixed(2)}), transparent 100%)`)
    }
  }
  return blobs.join(", ")
}

const SPOTS = scatter()
const LEAVES_A = leafShade(3)
const LEAVES_B = leafShade(19)

const spotId = (p: Placed) => `${p.k}-${p.s}`

/** All eighteen on the cutting mat, in the dark theme, seen from above. Pick one up to peel it off and drag it somewhere else; it
    sticks where it is dropped, on top of the rest. The stickers do not act here. */
export function Mat() {
  const plane = useRef<HTMLDivElement>(null)
  const [spots, setSpots] = useState(SPOTS)
  const [held, setHeld] = useState<string | null>(null)
  const grab = useRef<{ id: string; dx: number; dy: number } | null>(null)
  const at = (e: ReactPointerEvent) => {
    const r = plane.current!.getBoundingClientRect()
    return { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 }
  }
  const down = (p: Placed) => (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    const q = at(e)
    const id = spotId(p)
    grab.current = { id, dx: q.x - p.x, dy: q.y - p.y }
    setHeld(id)
    setSpots((all) => [...all.filter((o) => spotId(o) !== id), p])
  }
  const move = (e: ReactPointerEvent) => {
    const g = grab.current
    if (!g) return
    const q = at(e)
    const x = Math.min(96, Math.max(4, q.x - g.dx))
    const y = Math.min(95, Math.max(5, q.y - g.dy))
    setSpots((all) => all.map((o) => (spotId(o) === g.id ? { ...o, x, y } : o)))
  }
  const up = () => {
    grab.current = null
    setHeld(null)
  }
  return (
    <div className="st-mat">
      <style>{css}</style>
      <div className="st-plane" ref={plane}>
        {spots.map((p) => {
          const id = spotId(p)
          return (
            <div
              key={id}
              className="st-stuck"
              data-held={held === id || undefined}
              style={{ ["--x" as string]: `${p.x}%`, ["--y" as string]: `${p.y}%`, ["--w" as string]: `${p.w}%`, ["--r" as string]: `${p.r}deg` }}
              onPointerDown={down(p)}
              onPointerMove={move}
              onPointerUp={up}
              onPointerCancel={up}
              aria-label={`${STICKERS[p.k].name}, style ${p.s}`}
              role="img"
            >
              <Sticker k={p.k} style={p.s} theme="dark" glint delay={-(SPOTS.findIndex((o) => spotId(o) === id) * 610)} />
            </div>
          )
        })}
        <div className="st-sun" />
        <div className="st-leaves" style={{ background: LEAVES_A }} />
        <div className="st-leaves" style={{ background: LEAVES_B }} />
        <div className="st-warm" />
      </div>
    </div>
  )
}

export const BalanceCard = () => <Single k="balance" />
export const MagnifierCard = () => <Single k="magnifier" />
export const PuzzleCard = () => <Single k="puzzle" />
export const SignpostCard = () => <Single k="sign" />
export const PapersCard = () => <Single k="papers" />
export const CursorCard = () => <Single k="cursor" />

export default Mat
