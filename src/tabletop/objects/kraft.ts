/**
 * Kraft board, for the coaster under the cup (Phase 2): warm brown, faint mottling, short fibres light and dark, a scatter of dark flecks
 * and fine grain. Ported from the Playground book's cover. `W` x `H` is the canvas in px; `scale` sizes the fibres and flecks (1 is the
 * book cover at 1365 texels per scene unit); their number follows the physical area (texel area over scale squared), so the grain looks the same at any size and resolution.
 */

function rng(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** The Playground cover's area at scale 1 (1.5 x 1.264 scene units at 1365 texels each): what the fibre and fleck counts were tuned on. */
const BASE_AREA = Math.round(1.5 * 1365) * Math.round(1.264 * 1365);

/** The board's base colour: a little less saturated than the cover's, as the mockup's coaster is a calm, greyish tan. */
const BASE = "#A0724A";

export function kraftCanvas(W: number, H: number, scale = 1, seed = 11) {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const r = rng(seed);
  g.fillStyle = BASE;
  g.fillRect(0, 0, W, H);
  // Mottling: big soft patches, a shade lighter or darker.
  for (let i = 0; i < 70; i++) {
    const x = r() * W;
    const y = r() * H;
    const rad = (0.08 + r() * 0.3) * W;
    const light = r() > 0.5;
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    grd.addColorStop(0, light ? "rgba(196,150,108,0.06)" : "rgba(136,98,64,0.06)");
    grd.addColorStop(1, "rgba(166,122,84,0)");
    g.fillStyle = grd;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // Fibres: short, slightly bent strokes in every direction.
  const fibres = Math.round((6500 * W * H) / (BASE_AREA * scale * scale));
  g.lineCap = "round";
  for (let i = 0; i < fibres; i++) {
    const x = r() * W;
    const y = r() * H;
    const len = (1.6 + r() * 4.4) * scale;
    const a = r() * Math.PI * 2;
    const bend = (r() - 0.5) * 0.6;
    const light = r() > 0.45;
    g.strokeStyle = light ? `rgba(214,172,132,${0.08 + r() * 0.14})` : `rgba(112,76,48,${0.08 + r() * 0.14})`;
    g.lineWidth = (0.3 + r() * 0.35) * scale;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a + bend) * len * 0.5, y + Math.sin(a + bend) * len * 0.5, x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.stroke();
  }
  // Flecks: dark bits of bark, a few light ones.
  for (let i = 0; i < (260 * W * H) / (BASE_AREA * scale * scale); i++) {
    const dark = r() > 0.25;
    g.fillStyle = dark ? `rgba(86,58,36,${0.16 + r() * 0.2})` : `rgba(226,192,156,${0.18 + r() * 0.16})`;
    g.beginPath();
    g.ellipse(r() * W, r() * H, (0.3 + r() * 0.6) * scale, (0.25 + r() * 0.4) * scale, r() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  // Grain.
  const img = g.getImageData(0, 0, W, H);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (r() - 0.5) * 8;
    d[i] += n;
    d[i + 1] += n * 0.85;
    d[i + 2] += n * 0.7;
  }
  g.putImageData(img, 0, 0);
  return c;
}
