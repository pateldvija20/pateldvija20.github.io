import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import WorkBook, { COVER_Z, WORK_SIZE, coverTick, coverUv, foilHolo } from "../objects/WorkBook";
import { BOOK_BOARD, BOOK_POSE, BOOK_SIZE, OPEN_SLIDE, READ_SCALE, deskToWorld, heroPose, mixPose, poseForView, readPlace, restPoseFor, type BookPoseState } from "../bookPose.ts";
import { deskLayout } from "../deskLayout.ts";
import { carried } from "../layoutMove.ts";
import { BOOK_REST_SCALE as REST_SCALE } from "../bookPose.ts";
import { readCentre, toDesk, type Frame } from "../deskSpace.ts";
import { type DeskAction, type DeskView } from "../deskState.ts";
import { bookTilt } from "../lean.ts";
import { askMotion, holoInput, motionAllowed, pointer } from "../pointerState.ts";
import { overWaitingBook } from "../waitHit.ts";
import OpenBook from "./OpenBook";
import { applyClip, clipKeep, clipOff, clipRect, makeClip, panelClip, spreadClip } from "./clip";
import { caseHero } from "../caseHero.ts";
import { ART_HOLD_MS, flipState, turnPages } from "../flip.ts";
import { viewReady } from "../viewReady.ts";

/** The longest the drawn section pages wait for a slow view after a turn, ms. */
const ART_WAIT_MS = 2500;

/** The live spread (its HTML) is up and fully opaque, its entrance fades and the wrapper's included: only then may the printed pages go. */
function spreadShown(): boolean {
  const box = document.querySelector<HTMLElement>(".tt-views :is(.ws-box, .ab-box, .pgx-box, .wr-box)[data-ready]");
  if (!box) return false;
  for (let el: HTMLElement | null = box; el && el !== document.body; el = el.parentElement) {
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || Number(cs.opacity) < 0.99) return false;
    if (el.classList.contains("tt-views")) break;
  }
  return true;
}
import { chatCup } from "./cupState";
import { DARK_RATE, bookDim, bookGlow, deskDark, isBlocked, menuHint, useHit } from "./hit";
import { heroFollow, heroRect, keepRect } from "./liftState.ts";
import { opening } from "../opening/openingStore.ts";
import { precompileLanded, setFade } from "./fade";
import { END_MS, LEAD_MS, SWING_MS, backClose, backCloseAge, backCloseAt, backCloseWhere, inOut3, inOutSine } from "./backClose.ts";
import { PHONE_GLIDE_MS, dropGhost, endRide, phoneRide, ride } from "./phoneRide.ts";

export { BOOK_POSE };

const HOVER_LIFT = 0.02;

/**
 * The Work book on the desk, cover up, head toward the top of the screen, squeezed thinner (width and height unchanged).
 * Its pose follows the view (bookPose.poseForView): tilted on the desk; brought up, straight, centred and larger when it is
 * waiting to be opened (`focus`) and when open. The pose eases toward its target every frame, so a click in the middle of a move
 * simply turns it around. It leans toward the pointer: a third as much at rest on the desk as while it waits.
 * `open` (0..1) hinges the cover about the spine: the closed object is swapped for the hinged rig (OpenBook) and the whole
 * book slides along its width so the spine ends at the pose's centre and the spread is centred there. It is a number or a
 * ref-like `{ current }` that the frame loop reads (so tweening it does not re-render React).
 * With a case study open the book follows the page's hero slot (liftState.heroRect): it goes up, shrinks and tilts into it,
 * scrolls with the page and is clipped to the scrolling column (liftState.keepRect). Back reverses it.
 */
type Live = number | { current: number };
const live = (v: Live) => (typeof v === "number" ? v : v.current);

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const IDENTITY = new THREE.Matrix4();
const noRaycast = () => null;

/** The chat panel's own opacity: the book is cut away behind it only once the panel is fully there, so it never shows an invisible rectangle. */
const PANEL_SOLID = 0.985;

/** At rest on the desk the book tilts toward the pointer by this share of the waiting tilt. */
const REST_TILT = 1 / 3;
/** A selected (waiting) book follows the cursor more keenly (Dvija, 11 Dec): it tilts this much more than the plain waiting tilt, measured from
 *  the book's own middle (not the window's) and FOCUS_GAIN times as fast, so a small move over the book turns it. */
const FOCUS_TILT = 1.5;
const FOCUS_GAIN = 3;
/** The tablet and phone opening (Dvija, 18 Dec): how much smaller the book dips as it starts, for how long, and how long both pages hold before it moves in. */
const DIP = 0.92;
const DIP_MS = 240;
const SPREAD_BEAT_MS = 320;
/** A phone's close-in (how long the open book takes to grow to cover the screen, and back): PHONE_GLIDE_MS, phoneRide.ts. */

export default function DeskBook({ view, dispatch, open, frame }: { view: DeskView; dispatch: (a: DeskAction) => void; open: Live; frame: Frame }) {
  const hit = useHit();
  const root = useRef<THREE.Group>(null);
  const tiltG = useRef<THREE.Group>(null);
  const slide = useRef<THREE.Group>(null);
  const closed = useRef<THREE.Group>(null);
  const openNow = useRef(0);
  const hover = useRef(0);
  const glow = useRef(0);
  const hovered = useRef(false);
  const viewRef = useRef(view);
  viewRef.current = view;
  const frameRef = useRef(frame);
  frameRef.current = frame;
  const camera = useThree((st) => st.camera) as THREE.OrthographicCamera;
  const size = useThree((st) => st.size);
  // Where a book brought forward sits in this window: the desk's middle, or on a phone the middle of what is visible (a phone's frame is shifted).
  const place = readPlace(frame, size.width, size.height);
  const placeRef = useRef(place);
  placeRef.current = place;
  // Where the chat panel is, in the scene: the book is not drawn there, so only the cup is seen in front of the panel.
  const panelMask = useRef(panelClip);
  // Where the case study's scrolling column is: the book is drawn only inside it.
  const keepMask = useRef(makeClip());
  // The pose the book is easing toward (starts at its target, so opening straight on /work shows the open book at once), the case-study follow (0..1) and the tilt.
  const pose = useRef<BookPoseState>({ ...poseForView(view.kind, place) });
  // How far it has come up toward the camera on a phone, where the open book is smaller than the desk's own scale (so its scale cannot say).
  const lifted = useRef(view.kind === "desk" || view.kind === "resume" || view.kind === "chat" ? 0 : 1);
  const follow = useRef(0);
  const warm = useRef(0);
  const primed = useRef(false);
  const fading = useRef(false);
  const tiltAmt = useRef(0);
  const tilt = useRef({ rx: 0, rz: 0 });
  const focusAt = useMemo(() => new THREE.Vector3(), []);
  const rayA = useMemo(() => new THREE.Vector3(), []);
  const rayB = useMemo(() => new THREE.Vector3(), []);
  // Closing from the back (backClose): the swing about the spine, the roll onto the front about the closed book's middle, and the slide the
  // book is left off-centre by once it has rolled (eased home with the pose).
  const swingG = useRef<THREE.Group>(null);
  const rollG = useRef<THREE.Group>(null);
  const bcShift = useRef(0);
  /** Where the book was when a close from the back began (the iPad draws back from there). */
  const bcFrom = useRef<BookPoseState | null>(null);
  /** The page the open book last showed (a page key, as caseHeroArt draws it), for the cover's swing. */
  const lastPage = useRef("");
  // If this unmounts while hovered, give the hover back so the canvas cannot stay pointer-events: auto.
  useEffect(
    () => () => {
      if (hovered.current) {
        hovered.current = false;
        hit.leave();
      }
      clipOff(spreadClip);
      bookDim.v = 0;
      heroFollow.mix = 0;
    },
    [hit, hovered],
  );
  const H = WORK_SIZE.height;
  const thick = BOOK_SIZE.depth * BOOK_POSE.thicknessScale;
  const p0 = deskToWorld(BOOK_POSE.x, BOOK_POSE.y);

  useFrame((state, dt) => {
    const v = viewRef.current;
    const quick = reducedMotion();
    hover.current += ((hovered.current || (menuHint.book && v.kind === "desk") ? 1 : 0) - hover.current) * (1 - Math.exp(-dt * 12));
    // The shine is the cursor's own light: only while the cursor itself is over the book (not when the menu points at it).
    glow.current += ((hovered.current ? 1 : 0) - glow.current) * (1 - Math.exp(-dt * 12));
    bookGlow.hover = glow.current;
    // The cursor over the book, or on a phone its tilt (or a finger on the screen): the foil's rainbow follows it.
    // The cursor's spot on the cover: the view ray (straight down) through it, met with the cover's face in the closed book's own space.
    const hand = holoInput.amount();
    const cb = closed.current;
    if (hand > glow.current) foilHolo(hand, 0.5 + holoInput.x * 0.45, 0.5 - holoInput.y * 0.45, 0.35 * holoInput.x + 0.2 * holoInput.y);
    else if (cb && glow.current > 0.001) {
      cb.updateWorldMatrix(true, false);
      const a = rayA.set(pointer.x, -pointer.y, -1).unproject(camera);
      const b = rayB.copy(a).setY(a.y - 1);
      cb.worldToLocal(a);
      cb.worldToLocal(b);
      const dz = b.z - a.z;
      const t = Math.abs(dz) > 1e-6 ? (COVER_Z - a.z) / dz : 0;
      const [u, w] = coverUv(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
      foilHolo(glow.current, u, w, 0.35 * pointer.x + 0.2 * pointer.y);
    } else foilHolo(0, 0.5, 0.5, 0.35 * pointer.x + 0.2 * pointer.y);
    // Closing from the back: where it is in its swing (0..1) and the rest of its timeline (backCloseAt); done once it is home.
    let bcSwing = 0;
    let bcAt = backCloseAt(0);
    // The iPad's draw-back from its right page to the whole spread (0..1), before the swing.
    let bcLead = 1;
    backCloseWhere.pad = !!placeRef.current.rightPage;
    backCloseWhere.phone = !!placeRef.current.phone;
    if (backClose.on) {
      const e = backCloseAge();
      if (backClose.lead > 0) bcLead = inOutSine((performance.now() - backClose.t0) / LEAD_MS);
      // The view reaches the scene a frame or two after the close starts, so it only counts as opened again after a moment.
      if ((v.kind !== "desk" && performance.now() - backClose.t0 > 200) || quick || e > END_MS) {
        // Finished (it is home: the slide and pose below end exactly on the rest pose) or interrupted by opening again.
        bcShift.current = 0;
        backClose.on = false;
      } else {
        bcSwing = v.kind === "desk" ? Math.min(1, Math.max(0, e / SWING_MS)) : 0;
        bcAt = backCloseAt(e);
      }
    }
    const bc = backClose.on;
    if (!bc) bcFrom.current = null;
    const darkWant = v.kind === "focus" || v.kind === "book" ? 1 : 0;
    // Closing from the back the scene's dark (the cup, coaster and shadows) lifts on the same set curve as the page's dark
    // (tabletop.css), so nothing on the desk shows before the rest of it.
    if (bc) deskDark.v = bcAt.dark;
    else deskDark.v += (darkWant - deskDark.v) * (quick ? 1 : 1 - Math.exp(-dt * DARK_RATE));
    if (deskDark.v < 0.002) deskDark.v = 0;
    const g = root.current;
    if (!g) return;
    const o = live(open);
    bookGlow.open = o;
    openNow.current = o;
    // The slide that centres the open spread: held where it was while closing from the back (the spine stays put as the right half swings over).
    bcShift.current += (0 - bcShift.current) * (quick ? 1 : 1 - Math.exp(-dt * 4));
    if (Math.abs(bcShift.current) < 1e-4) bcShift.current = 0;
    // Closing from the back, once rolled the book lies a book's width left of home (the roll is about the closed book's middle): the slide
    // home carries it from there (OPEN_SLIDE, rolled) to home (2 * OPEN_SLIDE, rolled: the same place as 0 unrolled).
    if (slide.current) slide.current.position.x = (bc ? OPEN_SLIDE * (1 + bcAt.slide) : OPEN_SLIDE * o) + bcShift.current;
    // The right half swings about the spine as the cover hinge closes (so the cover, and the left pages, stay where they lie): +pi(1 - o) about
    // the spine. Then the closed book, back up, rolls a further half turn about its own middle onto its front.
    // (Its y is the upright book's height, which lies along the desk's -z: hence the sign.)
    if (swingG.current) swingG.current.rotation.y = bc ? -Math.PI * (1 - o) : 0;
    if (rollG.current) {
      rollG.current.rotation.z = bc ? Math.PI * bcAt.roll : 0;
      // Picked up as it rolls (so its edge never dips into the desk), then set down with a small settle (backCloseAt).
      rollG.current.position.y = bc ? bcAt.lift : 0;
    }
    if (closed.current) closed.current.visible = o <= 0.001;

    // Ease the pose toward the view's pose.
    // Closing from the back, the book stays up where it was open until it has rolled over; then it goes home.
    let tgt = poseForView(bc ? "book" : v.kind, placeRef.current);
    // A phone's open spread is smaller than the closed book on the desk (both pages fit the width): closing, the book stays at its spread
    // until the cover is nearly down, then goes home, so it never grows open over the whole screen first (Dvija, 19 Dec).
    if (placeRef.current.phone && v.kind === "desk" && !bc && !quick && o > 0.15) tgt = poseForView("book", placeRef.current);
    if (bc) {
      // From where it was open to its rest place, on the slide's set curve, a touch larger while it is held up. On the iPad it is open on
      // its right page: it first draws back to both pages (the lead-in), and swings from there.
      let a = tgt;
      const pl0 = placeRef.current;
      if (pl0.rightPage) {
        const spread = { x: pl0.x, y: pl0.y, rotDeg: 0, scale: pl0.spreadScale };
        if (!bcFrom.current) bcFrom.current = { ...pose.current };
        const f = bcFrom.current;
        a = { x: f.x + (spread.x - f.x) * bcLead, y: f.y + (spread.y - f.y) * bcLead, rotDeg: f.rotDeg + (spread.rotDeg - f.rotDeg) * bcLead, scale: f.scale + (spread.scale - f.scale) * bcLead };
      }
      const b = restPoseFor(placeRef.current.layout);
      const t = bcAt.slide;
      tgt = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, rotDeg: a.rotDeg + (b.rotDeg - a.rotDeg) * t, scale: (a.scale + (b.scale - a.scale) * t) * bcAt.grow };
    }
    // The iPad's right-page view (Dvija, 18 Dec): the book first opens where it waited, both pages in view, and only once it is open
    // glides over and grows to its right page.
    const pl = placeRef.current;
    // On a tablet or phone (Dvija, 18 Dec), subtly: the book dips a little smaller as it starts to open, opens to both pages, holds them a
    // beat, then comes toward the screen onto its right page (the iPad) or the page sheet grows out of it (a phone, phoneSheet.css).
    const now = performance.now();
    if (v.kind !== "book" || bc) {
      bookSince.current = 0;
      openedAt.current = 0;
    } else {
      if (!bookSince.current) bookSince.current = now;
      if (o >= 0.98 && !openedAt.current) openedAt.current = now;
    }
    const staged = (pl.rightPage || pl.phone) && v.kind === "book" && !bc && !quick;
    const holding = !openedAt.current || now - openedAt.current < SPREAD_BEAT_MS;
    // Until the iPad's book has come to rest on its right page, its printed spread stays and the HTML page (and its corner peel) waits.
    // On a phone the page sheet waits until the whole book has grown to cover the screen, then fades in over its right page.
    const glideRaw = openedAt.current ? (now - openedAt.current - SPREAD_BEAT_MS) / PHONE_GLIDE_MS : -1;
    const staging = staged && (pl.rightPage ? !settled.current : !!pl.fill && glideRaw < 1);
    if (staging !== stagingOn.current) {
      stagingOn.current = staging;
      // "pad" hides the iPad's page until the book has landed (flip.css); a phone's page rides on the book instead (phoneRide.ts).
      if (staging) document.documentElement.setAttribute("data-book-staging", pl.rightPage ? "pad" : "phone");
      else document.documentElement.removeAttribute("data-book-staging");
    }
    if (staged && pl.rightPage && holding) tgt = { x: pl.x, y: pl.y, rotDeg: 0, scale: pl.spreadScale };
    // A phone (Dvija, 18 Dec): after the beat the whole book, both pages, grows toward the screen until its right page covers it; then the
    // page sheet fades in over it. On a set curve and time (no easing lag), so the sheet knows when it has landed.
    let glide = -1;
    // Closing from the page (PhoneSheet's cross sets data-sheet-leave): the book goes back from the screen to its open spread on the same
    // curve as the page folding back onto it, then closes as usual.
    const leaving = !!pl.fill && v.kind === "book" && !bc && !quick && document.documentElement.hasAttribute("data-sheet-leave");
    if (leaving) {
      if (!leaveAt.current) leaveAt.current = now;
      glide = inOut3(1 - (now - leaveAt.current) / PHONE_GLIDE_MS);
      const a = poseForView("book", pl);
      const b = pl.fill!;
      tgt = { x: a.x + (b.x - a.x) * glide, y: a.y + (b.y - a.y) * glide, rotDeg: a.rotDeg * (1 - glide), scale: a.scale + (b.scale - a.scale) * glide };
    } else leaveAt.current = 0;
    if (leaving) glideFrom.current = null;
    else if (staged && pl.fill && !holding) {
      if (!glideFrom.current) glideFrom.current = { ...pose.current };
      glide = inOut3(glideRaw);
      const a = glideFrom.current;
      const b = pl.fill;
      tgt = { x: a.x + (b.x - a.x) * glide, y: a.y + (b.y - a.y) * glide, rotDeg: a.rotDeg * (1 - glide), scale: a.scale + (b.scale - a.scale) * glide };
    } else glideFrom.current = null;
    if (staged && now - bookSince.current < DIP_MS) tgt = { ...tgt, scale: tgt.scale * DIP };
    const k = quick || glide >= 0 || bc ? 1 : 1 - Math.exp(-dt * 7);
    const cur = pose.current;
    cur.x += (tgt.x - cur.x) * k;
    cur.y += (tgt.y - cur.y) * k;
    cur.rotDeg += (tgt.rotDeg - cur.rotDeg) * k;
    cur.scale += (tgt.scale - cur.scale) * k;
    settled.current = !staged || (!holding && Math.abs(cur.scale - tgt.scale) < 0.02 * tgt.scale && Math.abs(cur.x - tgt.x) + Math.abs(cur.y - tgt.y) < 6);
    // At rest on the desk: it follows its rest place exactly while the window is dragged (no easing lag), and between the desk and tablet
    // shapes it sits part-way between the two layouts' places (layoutMove.ts).
    if (tgt === restPoseFor(placeRef.current.layout)) {
      const mv = carried("book", (l) => {
        const r = restPoseFor(l);
        return { x: r.x, y: r.y, rot: r.rotDeg, k: r.scale / REST_SCALE };
      }, size.width, size.height);
      if (mv.active || lifted.current < 0.02) {
        cur.x = mv.x;
        cur.y = mv.y;
        cur.rotDeg = mv.rot;
        cur.scale = REST_SCALE * mv.scale;
      }
    }

    // The case study's hero slot, once the page has measured it.
    const isCase = v.kind === "case";
    const hasHero = isCase && heroRect.w > 4 && heroRect.h > 4;
    follow.current += ((hasHero ? 1 : 0) - follow.current) * (quick ? 1 : 1 - Math.exp(-dt * 5));
    if (!hasHero && follow.current < 0.001) follow.current = 0;
    // The open pages show the case's hero image and title while a case is open, and on the flight back (TabletopApp holds the Work index
    // until the book has landed), so they never go blank under the book.
    // The same pages show on a project's own spread in the Work book (TabletopApp writes caseHero.spread as the page turn swaps).
    // A section's static pages (see caseHeroArt) are only for the turn; once it ends the real HTML is up and they go at once.
    // They stay until the real HTML's short fade-in has finished (flip.ART_HOLD_MS), so no frame shows it half-faded over blank paper.
    const sectionArt = !flipState.on && caseHero.slug.startsWith("section:");
    // And longer if the section's HTML is not up yet (its code, pictures or fonts still loading: viewReady.ts), up to a cap.
    // Timed from the end of a page turn, or from the cover coming fully open (Dvija, 19 Dec: opening from the cover showed blank paper
    // between the printed spread and the HTML, while the HTML loaded and faded in).
    const sinceEnd = performance.now() - Math.max(flipState.endedAt, openedAt.current);
    // Ready is not yet seen: the spread may still be playing its own fade-in, so the printed pages stay until it is fully shown.
    const htmlUp = viewReady.key === caseHero.slug.slice("section:".length) && performance.now() - viewReady.at > ART_HOLD_MS && spreadShown();
    const holdArt = sectionArt && (sinceEnd <= ART_HOLD_MS || (!htmlUp && sinceEnd < ART_WAIT_MS));
    if (sectionArt && !holdArt) {
      caseHero.slug = "";
      caseHero.mix = 0;
    }
    // While the cover swings (closing either way, or opening) the book carries the spread it was or will be open on, printed (the HTML is not
    // there then): the last page shown, the Work spread with its open row.
    if (v.kind === "book") {
      const row = v.section === "work" ? v.slug : v.keepRow;
      lastPage.current = v.section === "work" && row ? row : "section:" + v.section;
    }
    // On a phone the open book keeps its printed spread too: the page sheet grows out of its right page and then covers it (Dvija's phone screens, 18 Dec).
    const phoneOpen = placeRef.current.phone && v.kind === "book" && o >= 0.999;
    const swingArt = !flipState.on && !isCase && v.kind !== "canvas" && !caseHero.held && follow.current === 0 && (bc ? bcSwing < 1 : (o > 0.001 && (o < 0.999 || v.kind === "desk")) || phoneOpen || stagingOn.current);
    if (swingArt && lastPage.current) {
      caseHero.slug = lastPage.current;
      caseHero.mix = 1;
    }
        if (v.kind === "case") caseHero.slug = v.slug;
    else if (caseHero.spread) caseHero.slug = caseHero.spread;
    const wantCase = caseHero.slug !== "" && (isCase || holdArt || caseHero.held || caseHero.spread !== "" || (swingArt && !!lastPage.current));
    // A page turn hides the swap behind the standing leaf, so the pages change quickly then.
    const rate = flipState.on ? 40 : wantCase ? 14 : 9;
    caseHero.mix += ((wantCase ? 1 : 0) - caseHero.mix) * (quick ? 1 : 1 - Math.exp(-dt * rate));
    if (!wantCase && caseHero.mix < 0.002) {
      caseHero.mix = 0;
      caseHero.slug = "";
    }
    // What each page and the turning leaf draw: all the case in `slug` normally; in a page turn each takes its own (see `turnPages`).
    if (flipState.on) {
      const tp = turnPages(flipState.dir, flipState.t, flipState.fromSlug, flipState.toSlug);
      caseHero.leftSlug = tp.left;
      caseHero.rightSlug = tp.right;
      caseHero.frontSlug = tp.front;
      caseHero.backSlug = tp.back;
      // The pages settle where the turn is going, so when it ends nothing fades or pops.
      caseHero.mix = flipState.toSlug ? 1 : 0;
      if (flipState.toSlug) caseHero.slug = flipState.toSlug;
    } else {
      caseHero.leftSlug = caseHero.rightSlug = caseHero.frontSlug = caseHero.backSlug = caseHero.slug;
    }
    heroFollow.mix = follow.current;
    let P: BookPoseState = cur;
    if (follow.current > 0.0005) {
      const f = frameRef.current;
      const a = toDesk(f, heroRect.x, heroRect.y);
      P = mixPose(cur, heroPose({ x: a.x, y: a.y, w: heroRect.w / f.scale, h: heroRect.h / f.scale }), follow.current);
    }
    const w = deskToWorld(P.x, P.y);
    // How far it has come up toward the camera (0 on the desk, 1 waiting or open): higher, so it is drawn over the cup.
    const phone = placeRef.current.phone;
    // Closing from the back it comes down to the desk with the slide home, not after it.
    if (bc) lifted.current = 1 - bcAt.slide;
    else lifted.current += ((tgt === restPoseFor(placeRef.current.layout) ? 0 : 1) - lifted.current) * k;
    const top = placeRef.current.openScale - 1
    const up = phone || top < 0.05 ? Math.min(1, lifted.current) : Math.max(0, Math.min(1, lifted.current * ((P.scale - 1) / top)));
    // The opening sets the book down: held a touch larger above the desk, then landing at its rest pose (the plan's `scale` is exactly 1 once down).
    // It stays invisible, drawn but faded out, until the first few frames have compiled both its opaque and its fading look (so nothing stalls mid-fall).
    const L = opening.state.book;
    warm.current++;
    if (!L.landed || fading.current) {
      const a = warm.current < 4 ? 1 : L.alpha;
      // Once the scene is ready and before this part shows, compile its landed look too, so landing never stalls a frame.
      if (!primed.current && a === 0 && opening.sceneReady) {
        primed.current = true;
        precompileLanded(g, a, state.gl, state.scene, state.camera);
      } else setFade(g, a);
      fading.current = !(L.landed && warm.current >= 4);
    }
    const s = P.scale * (1 + HOVER_LIFT * hover.current) * L.scale;
    g.scale.setScalar(s);
    g.rotation.y = -THREE.MathUtils.degToRad(P.rotDeg);
    g.position.set(w.x, thick / 2 * s + 0.002 + 0.12 * up + 0.03 * hover.current, w.z);

    // A phone: the page sheet rides on the right page while the book opens and grows, and while it goes back and closes (phoneRide.ts).
    // Closing, the book view ends before the cover is down: a copy of the sheet (PhoneSheet leaves it) rides until the book is shut.
    const fill = pl.fill;
    let rideEl: HTMLElement | null = null;
    if (fill && !bc && !quick) {
      // (The copy rides from the moment it is left, whatever the view says: the sheet goes a frame before this component hears the view has.)
      if (phoneRide.ghost && o > 0.001 && !staging) rideEl = phoneRide.ghost;
      else if (v.kind === "book" && (staging || leaving)) rideEl = document.querySelector<HTMLElement>(".ps-sheet:not([data-ghost])");
    }
    if (rideEl && fill) ride(rideEl, P.scale / fill.scale, o, camera, window.innerWidth, window.innerHeight);
    else endRide();
    if (phoneRide.ghost && rideEl !== phoneRide.ghost) dropGhost();

    // It leans toward the pointer about its own middle: fully while it waits, by a third at rest on the desk (so the foil catches the light
    // either way). Not when open, in a case, or under reduced motion and touch.
    // On a touch screen (tablets, phones) there is no pointer: the phone's own tilt leans the waiting book instead (Dvija, 18 Dec), so the
    // foil's sheen moves as the phone is turned in the hand.
    const byTilt = !motionAllowed() && !quick && holoInput.amount() > 0;
    const tiltWant = !(motionAllowed() || byTilt) || !L.landed ? 0 : v.kind === "focus" ? FOCUS_TILT : v.kind === "desk" && !byTilt ? REST_TILT : 0;
    tiltAmt.current += (tiltWant - tiltAmt.current) * (1 - Math.exp(-dt * 6));
    let aim = pointer;
    if (byTilt) aim = { x: holoInput.x, y: holoInput.y };
    else if (v.kind === "focus") {
      // From the book's middle on screen (ndc y is up; the pointer's y is down).
      const c = focusAt.copy(g.position).project(camera);
      aim = { x: (pointer.x - c.x) * FOCUS_GAIN, y: (pointer.y + c.y) * FOCUS_GAIN };
    }
    const want = bookTilt(aim, tiltAmt.current > 0.001);
    tilt.current.rx += (want.rx * tiltAmt.current - tilt.current.rx) * (1 - Math.exp(-dt * 6));
    tilt.current.rz += (want.rz * tiltAmt.current - tilt.current.rz) * (1 - Math.exp(-dt * 6));
    if (tiltG.current) {
      tiltG.current.rotation.set(tilt.current.rx, 0, tilt.current.rz);
      // The cover's normal, for the cursor light (DeskLight), which aims its reflection under the cursor however the book tilts.
      tiltG.current.updateWorldMatrix(true, false);
      const n = focusAt.set(0, 1, 0).transformDirection(tiltG.current.matrixWorld);
      bookGlow.nx = n.x;
      bookGlow.ny = n.y;
      bookGlow.nz = n.z;
    }

    g.visible = true;
    // The closed cover types its role and pops its shapes in once the book has landed (never while open: the cover is not seen).
    if (L.landed && o <= 0.001) coverTick(state.gl, performance.now(), quick);

    // The open book lies over the cup: its footprint (the back board, the spread's pages and the cover swinging over them, in the book's
    // flat frame, slid with the book) is what the cup is not drawn inside. Closed, nothing is clipped. Continuous in `o`, so it never pops.
    // The camera looks at the middle of the window: the desk's middle, or on a phone the shifted point (CameraRig), so window px map to the scene from there.
    const mid = readCentre(frameRef.current, size.width, size.height);
    const c = deskToWorld(mid.x, mid.y);
    const z = camera.zoom;
    const wx = (px: number) => c.x + (px - size.width / 2) / z;
    const wz = (py: number) => c.z + (py - size.height / 2) / z;
    if (isCase) {
      // The case page covers the whole window: the cup is not drawn over it.
      clipRect(spreadClip, IDENTITY, wx(-2), wx(size.width + 2), wz(-2), wz(size.height + 2));
    } else if (bc) {
      // The swing and the roll keep to the open spread's footprint.
      g.updateMatrixWorld();
      // The left half stays; the right half's far edge comes over from the right (the spine is at 0 here), then the book rolls in place.
      const reach = Math.max(0, (BOOK_SIZE.w - BOOK_BOARD) * Math.cos(Math.PI * (1 - o))) + BOOK_BOARD;
      clipRect(spreadClip, g.matrixWorld, -(BOOK_SIZE.w - BOOK_BOARD) - 0.01, bcSwing < 1 ? reach : 0.01, -BOOK_SIZE.h / 2, BOOK_SIZE.h / 2);
        } else if (o > 0.001 || (phone && up > 0.001)) {
      g.updateMatrixWorld();
      const hinge = OPEN_SLIDE * o - BOOK_SIZE.w / 2 + BOOK_BOARD / 2;
      const x0 = Math.min(OPEN_SLIDE * o - BOOK_SIZE.w / 2, hinge + (BOOK_SIZE.w - BOOK_BOARD) * Math.cos(Math.PI * o));
      clipRect(spreadClip, g.matrixWorld, x0, OPEN_SLIDE * o + BOOK_SIZE.w / 2, -BOOK_SIZE.h / 2, BOOK_SIZE.h / 2);
    } else clipOff(spreadClip);

    if (isCase && keepRect.on) {
      // Drawn only inside the scrolling column, so the rail and the sticky bar stay clear.
      clipKeep(keepMask.current, wx(keepRect.x0), wx(keepRect.x1), wz(keepRect.y0), wz(keepRect.y1));
      applyClip(g, keepMask.current, false);
    } else {
      // In the chat the panel sits over the book's side of the desk at some window shapes: cut the book (and its tabs) away where the panel is.
      // Only once the panel is fully visible (it fades in after a delay); before that the book would be cut by an invisible rectangle.
      const panel = chatCup.panel;
      if (panel && Number.parseFloat(getComputedStyle(panel).opacity) >= PANEL_SOLID) {
        const r = panel.getBoundingClientRect();
        clipRect(panelMask.current, IDENTITY, wx(r.left), wx(r.right), wz(r.top), wz(r.bottom));
      } else clipOff(panelMask.current);
      applyClip(g, panelMask.current);
    }
  });

  // The book answers at every size (Dvija, 18 Dec: on tablets and phones too, a tap brings it to the middle, a tap or swipe opens it).
  const interactive = () => viewRef.current.kind !== "case" && openNow.current <= 0.5;

  // A touch screen has no hover, so the canvas is not catching the pointer when a tap lands (scene/hit.tsx): the tap reaches the page
  // under it instead. Here a tap on the book (at rest, or waiting) still picks it up; and while it waits, a swipe across it opens it.
  // Taps the scene did catch (the canvas is their target), and taps on the menu or any other control, are left alone.
  const lastPick = useRef(0);
  /** When the book view began, and when the book was first fully open in it (0: not yet): the tablet and phone opening's stages. */
  const bookSince = useRef(0);
  const openedAt = useRef(0);
  const settled = useRef(true);
  const stagingOn = useRef(false);
  const glideFrom = useRef<BookPoseState | null>(null);
  const leaveAt = useRef(0);
  const pick = () => {
    // One tap is one pick: the scene's own click and the page's click below can both see the same tap.
    if (performance.now() - lastPick.current < 400) return;
    lastPick.current = performance.now();
    askMotion();
    dispatch({ type: "clickBook" });
  };
  useEffect(() => {
    const canvas = () => document.querySelector(".desk-canvas canvas, .desk-canvas");
    const onBook = (x: number, y: number) => {
      const p = toDesk(frameRef.current, x, y);
      return overWaitingBook(p.x, p.y, pose.current);
    };
    const free = (t: EventTarget | null) =>
      t instanceof Element && !t.closest("[data-blocks-scene], a, button, input, textarea, select, canvas") && !canvas()?.contains(t);
    let down: { x: number; y: number; id: number } | null = null;
    let swiped = 0;
    const onDown = (e: PointerEvent) => {
      down = viewRef.current.kind === "focus" && free(e.target) && onBook(e.clientX, e.clientY) ? { x: e.clientX, y: e.clientY, id: e.pointerId } : null;
    };
    const onUp = (e: PointerEvent) => {
      const d = down;
      down = null;
      if (!d || d.id !== e.pointerId || viewRef.current.kind !== "focus") return;
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      if (Math.abs(dx) > 40 && Math.abs(dx) > 1.5 * Math.abs(dy)) {
        swiped = performance.now();
        pick();
      }
    };
    const onClick = (e: MouseEvent) => {
      if (performance.now() - swiped < 500) return; // the click a mouse sends after a swipe
      const k = viewRef.current.kind;
      if ((k !== "desk" && k !== "focus") || openNow.current > 0.5 || !free(e.target) || !onBook(e.clientX, e.clientY)) return;
      pick();
    };
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("pointerup", onUp, true);
    window.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("pointerup", onUp, true);
      window.removeEventListener("click", onClick);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const over = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (hovered.current || !interactive() || isBlocked(e)) return;
    hovered.current = true;
    hit.enter();
  };
  const out = () => {
    if (!hovered.current) return;
    hovered.current = false;
    hit.leave();
  };

  return (
    <group ref={root} position={[p0.x, thick / 2, p0.z]}>
      <group ref={tiltG}>
        <group
          aria-label="Work book"
          onPointerOver={over}
          onPointerMove={(e) => (isBlocked(e) || !interactive() ? out() : over(e))}
          onPointerOut={out}
          onClick={(e) => {
            e.stopPropagation();
            if (!interactive() || isBlocked(e)) return;
            pick();
          }}
        >
          {/* Upright book -> flat: -90 deg about X puts the cover on +Y and the head toward -Z (screen up); z squeezes the thickness. */}
          <group ref={slide}>
            {/* Closing from the back: the roll about the closed book's middle (two spine-widths left), then the swing about the spine. */}
            <group position-x={-2 * OPEN_SLIDE}>
              <group ref={rollG}>
                <group position-x={2 * OPEN_SLIDE}>
                  <group rotation-x={-Math.PI / 2} scale={[1, 1, BOOK_POSE.thicknessScale]}>
                    <group position-y={-H / 2}>
                      {/* The swing about the spine, in the upright book's own frame, as the cover's hinge turns (so the two cancel exactly). */}
                      <group position-x={-OPEN_SLIDE}>
                        <group ref={swingG}>
                          <group position-x={OPEN_SLIDE}>
                            <group ref={closed}>
                              <WorkBook />
                            </group>
                            <OpenBook read={() => live(open)} plain={() => viewRef.current.kind === "case"} />
                          </group>
                        </group>
                      </group>
                    </group>
                  </group>
                </group>
              </group>
            </group>
          </group>
        </group>
        <SlidGroup open={open}>
          <HeroShadow y={-thick / 2 + 0.001} />
        </SlidGroup>
      </group>
    </group>
  );
}

/** Carries the soft shadow along with the book as it slides open. */
function SlidGroup({ open, children }: { open: Live; children: ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    if (g.current) g.current.position.x = OPEN_SLIDE * live(open);
  });
  return <group ref={g}>{children}</group>;
}

/** The soft shadow's size: the spread (two pages, the covers) and the room the blur takes past it, in scene units. */
const SHADOW = { hw: BOOK_SIZE.w + 0.01, hh: BOOK_SIZE.h / 2 + 0.01, margin: 0.2, blur: 0.075, alpha: 0.3, drop: 0.035 };

/** A rounded-rectangle shadow baked as an alpha mask: dark inside the spread, fading smoothly to nothing past its edge (no hard line). */
function makeShadowTexture() {
  const W = 256;
  const H = 256;
  const pw = 2 * (SHADOW.hw + SHADOW.margin);
  const ph = 2 * (SHADOW.hh + SHADOW.margin);
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const img = g.createImageData(W, H);
  const r = 0.04;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const px = ((x + 0.5) / W - 0.5) * pw;
      const py = ((y + 0.5) / H - 0.5) * ph;
      const qx = Math.abs(px) - (SHADOW.hw - r);
      const qy = Math.abs(py) - (SHADOW.hh - r);
      const d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r; // signed distance to the rounded rectangle
      const t = THREE.MathUtils.clamp(0.5 - d / (2 * SHADOW.blur), 0, 1);
      const a = t * t * (3 - 2 * t);
      const i = (y * W + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 0x21;
      img.data[i + 3] = Math.round(255 * a);
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * A soft drop shadow just under the open book while it sits in a case study's hero slot (liftState.heroFollow), so its near-white
 * pages read against the page's own near-white background. Fades in with the follow; nothing on the desk. A child of the book, so it
 * is clipped to the case's column with it.
 */
function HeroShadow({ y }: { y: number }) {
  const mesh = useRef<THREE.Mesh>(null);
  const tex = useMemo(() => makeShadowTexture(), []);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, opacity: 0 }), [tex]);
  useEffect(
    () => () => {
      tex.dispose();
      mat.dispose();
    },
    [tex, mat],
  );
  useFrame(() => {
    const m = heroFollow.mix;
    mat.opacity = SHADOW.alpha * m;
    if (mesh.current) mesh.current.visible = m > 0.002;
  });
  return (
    <mesh ref={mesh} material={mat} rotation-x={-Math.PI / 2} position={[-OPEN_SLIDE, y, SHADOW.drop]} renderOrder={1} raycast={noRaycast} visible={false}>
      <planeGeometry args={[2 * (SHADOW.hw + SHADOW.margin), 2 * (SHADOW.hh + SHADOW.margin)]} />
    </mesh>
  );
}
