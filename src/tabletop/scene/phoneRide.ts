import * as THREE from "three";

/** How long the phone's book takes to grow from its open spread to covering the screen, and to shrink back (Dvija, 18 Dec: was 700, faster). */
export const PHONE_GLIDE_MS = 450;

/**
 * The phone's page rides on the book (Dvija, 18 Dec: "print the phone page"). While the book opens and grows to cover the screen, and
 * again while it goes back and closes, the real page sheet (views/PhoneSheet) is laid over the book's right page: scaled and moved each
 * frame so it sits exactly where that page will be once the book covers the screen, and cut where the cover lies over it. So the page the
 * book carries is the phone page itself, and when the book lands nothing changes: the sheet is simply there, full size.
 *
 * OpenBook registers its right page and cover; DeskBook calls `ride` each frame after it has placed the book.
 */
export const phoneRide = {
  page: null as THREE.Mesh | null,
  cover: null as THREE.Mesh | null,
  /** The right page's size in its mesh's own units (a plane centred on the mesh). */
  pageW: 0,
  pageH: 0,
  /** The cover's outer edge, in the cover mesh's own x. */
  coverEdge: 0,
  /** A copy of the sheet left on screen after the real one has gone (closing: the book view ends before the cover has come down). */
  ghost: null as HTMLElement | null,
  /** The element the last frame styled, so its styles can be cleared when the ride ends. */
  el: null as HTMLElement | null,
};

const v = new THREE.Vector3();
function toScreen(mesh: THREE.Mesh, x: number, y: number, camera: THREE.Camera, w: number, h: number) {
  v.set(x, y, 0);
  mesh.localToWorld(v);
  v.project(camera);
  return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
}

/** Clears the ride's styles from the sheet it was on (the sheet then stands full size, as it does at the end of the ride). */
export function endRide() {
  const el = phoneRide.el;
  if (!el) return;
  phoneRide.el = null;
  el.style.transform = "";
  el.style.clipPath = "";
  el.removeAttribute("data-ride");
}

/** Drops the closing copy of the sheet (the book is shut over it). */
export function dropGhost() {
  phoneRide.ghost?.remove();
  phoneRide.ghost = null;
}

/** Leaves a copy of the sheet where it is, for the book to carry while it closes (the real one goes with its view). */
export function leaveGhost(sheet: HTMLElement) {
  dropGhost();
  const g = sheet.cloneNode(true) as HTMLElement;
  g.setAttribute("aria-hidden", "true");
  g.setAttribute("data-ghost", "");
  g.removeAttribute("data-blocks-scene");
  g.style.pointerEvents = "none";
  g.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
  document.body.appendChild(g);
  // A copy does not keep its scroll: put it back where the page was.
  const from = sheet.querySelector(".ps-body");
  const to = g.querySelector(".ps-body");
  if (from && to) to.scrollTop = from.scrollTop;
  phoneRide.ghost = g;
  phoneRide.el = g;
}

/**
 * Puts `el` on the book's right page. `ratio` is the book's scale now over its scale covering the screen (1 there: the sheet full size).
 * `o` is how far the book is open (the cover lies over the right page while it is under half open).
 */
export function ride(el: HTMLElement, ratio: number, o: number, camera: THREE.Camera, vw: number, vh: number) {
  const { page, cover } = phoneRide;
  if (!page || !cover) return;
  if (phoneRide.el && phoneRide.el !== el) endRide();
  phoneRide.el = el;
  page.updateWorldMatrix(true, false);
  cover.updateWorldMatrix(true, false);
  const hw = phoneRide.pageW / 2;
  const hh = phoneRide.pageH / 2;
  const a = toScreen(page, -hw, hh, camera, vw, vh);
  const b = toScreen(page, -hw, -hh, camera, vw, vh);
  const c = toScreen(page, hw, 0, camera, vw, vh);
  const s = Math.max(1e-4, ratio);
  // The book may be turned (closing, it goes back to its slant on the desk): the sheet's axes follow the page's. y runs down the spine,
  // x out across the page.
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const sl = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const vx = (b.x - a.x) / sl;
  const vy = (b.y - a.y) / sl;
  const sideOk = (c.x - mx) * vy - (c.y - my) * vx >= 0;
  const ux = sideOk ? vy : -vy;
  const uy = sideOk ? -vx : vx;
  // Covering the screen, the page's spine edge runs down the screen's left edge, its middle level with the screen's: the sheet's (0, vh/2).
  const ox = mx - (s * vh * vx) / 2;
  const oy = my - (s * vh * vy) / 2;
  const lx = (p: { x: number; y: number }) => ((p.x - ox) * ux + (p.y - oy) * uy) / s;
  const ly = (p: { x: number; y: number }) => ((p.x - ox) * vx + (p.y - oy) * vy) / s;
  // The page, in the sheet's own px: what is left of the sheet past it is cut off, and the page's paper past the sheet is the sheet's
  // own (data-ride paints it, phoneSheet.css).
  const top = Math.min(ly(a), ly(b));
  const bottom = Math.max(ly(a), ly(b));
  const right = lx(c);
  let left = 0;
  // While the cover lies over the right page (under half open), the page shows only past its edge, which runs with the spine.
  if (o < 0.5) left = Math.max(0, lx(toScreen(cover, phoneRide.coverEdge, 0, camera, vw, vh)));
  if (o <= 0.001) left = right;
  el.setAttribute("data-ride", "");
  el.setAttribute("data-rode", "");
  el.style.setProperty("--ride-t", `${top}px`);
  el.style.setProperty("--ride-r", `${right}px`);
  el.style.setProperty("--ride-b", `${bottom}px`);
  el.style.transform = `matrix(${s * ux}, ${s * uy}, ${s * vx}, ${s * vy}, ${ox}, ${oy})`;
  el.style.clipPath = `inset(${top}px ${vw - right}px ${vh - bottom}px ${left}px)`;
}

/**
 * The open sheet's own way of closing the book (its cross), for the keyboard: Esc, or the arrow past the last page, closes the book the
 * same way, the page riding back onto it first, not in one jump (Dvija, 19 Dec). Null when no sheet that closes the book is up.
 */
export const liveSheet: { close: (() => void) | null } = { close: null };
