import { memo, type CSSProperties } from "react";
import { Icon } from "../playground/items/icons/Icons.tsx";
import { ICONS } from "../playground/items/icons/art.ts";
import { Sticker } from "../playground/items/stickers/Stickers.tsx";
import { STICKERS } from "../playground/items/stickers/art.ts";
import { css as stickerCss } from "../playground/items/stickers/Stickers.tsx";
import { css as iconCss } from "../playground/items/icons/Icons.tsx";
import type { Kind } from "./stickerStore.ts";

const TILE = Object.fromEntries(ICONS.map((a) => [a.key, a.tile]));

/** The Stickers and Icons pieces' own styles, which their art needs. Rendered once by whoever shows stickers. */
export const StickerStyles = memo(function StickerStyles() {
  return (
    <style>
      {stickerCss}
      {iconCss}
    </style>
  );
});

/**
 * One sticker's face, filling its box's width. A cut picture is already die-cut (scripts/letter-stickers.py); a Stickers-piece sticker
 * draws its own die-cut edge; an icon sits on its pale tile inside an off-white die-cut border (Dvija: "the icon project in form of
 * stickers").
 */
export const StickerFace = memo(function StickerFace({ kind, theme, glint = false, delay = 0 }: { kind: Kind; theme: "light" | "dark"; glint?: boolean; delay?: number }) {
  // The vinyl's sheen, always on as on the Stickers piece's mat (Dvija, 21 Dec): a faint highlight drifting slowly across, cut to the
  // sticker's own shape.
  const d = { ["--d" as string]: `${delay}ms` } as CSSProperties;
  if (kind.t === "img")
    return (
      <>
        <img className="lsk-img" src={kind.src} alt="" draggable={false} decoding="async" />
        {glint ? <span className="lsk-sheen" style={{ ...d, ["--m" as string]: `url("${kind.src}")` } as CSSProperties} /> : null}
      </>
    );
  if (kind.t === "st") return <Sticker k={kind.k} style={kind.s} theme={theme} glint={glint} delay={delay} />;
  return (
    <span className="lsk-tile" style={{ background: TILE[kind.k] }}>
      <Icon k={kind.k} />
      {glint ? <span className="lsk-sheen lsk-sheen-tile" style={d} /> : null}
    </span>
  );
});

/** A sticker's height for its width. */
export const aspectOf = (kind: Kind) => (kind.t === "img" ? kind.aspect : kind.t === "ic" ? 1 : STICKERS[kind.k].h / STICKERS[kind.k].w);
