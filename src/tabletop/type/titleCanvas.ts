/**
 * The title face on a canvas (for the page textures a turn or a hero carries): DM Sans consonants, Aleo italic vowels at the same
 * weight and DM Sans's cap height (VOWEL_SCALE, as type.css), from x on baseline y, left to right. Returns the run's width. The vowel
 * split is Title.tsx's. `_cut` is left over from the "2px smaller" rule and no longer used.
 */
const VOWELS = /([aeiouAEIOU]+)/;
/** Aleo's cap height is 0.721 em, DM Sans's 0.700: a vowel at this share of the title's size stands exactly as tall. */
export const VOWEL_SCALE = 0.9705;

export function drawTitleText(
  g: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  px: number,
  weight: number,
  _cut: number,
  measureOnly = false,
): number {
  let at = x;
  for (const t of text.split(VOWELS).filter(Boolean)) {
    const v = VOWELS.test(t);
    g.font = v ? `italic ${weight} ${px * VOWEL_SCALE}px "Aleo", Georgia, serif` : `${weight} ${px}px "DM Sans", ui-sans-serif, system-ui, sans-serif`;
    if (!measureOnly) g.fillText(t, at, y);
    at += g.measureText(t).width;
  }
  return at - x;
}
