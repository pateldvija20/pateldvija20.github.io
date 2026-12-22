import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";

/**
 * Contact footer: a desk seen from above, as one self-contained React file (React only, no other imports, no network).
 * Hover the links, watch the clock roll, brush the chair and it swivels, hover a paper ball for the tooltip, click one and
 * it uncrumples into a notepad; Send tosses the note into the bin. Drop it in at any width: it scales to fit.
 * Pass `onSend` to receive the note. Honours prefers-reduced-motion.
 */
export type ContactNote = { name: string; email: string; message: string };
export type ContactFooterProps = {
  /** Called with the note when the form is sent. Nothing leaves the page: wire it to your own endpoint. */
  onSend?: (note: ContactNote) => void;
  className?: string;
};

/* ---- Art, inlined as SVG strings and used as data URIs ---- */
const svgUri = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`;
const SVG = {
  paper: `<svg width="59" height="56" viewBox="0 0 59 56" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M51 49.3268C55.4 46.9268 51.1667 40.9935 48.5 38.3268C56.8333 35.3265 58.5 27.8268 56 26.8262C39.5881 20.2573 57 5.8268 43.5 10.8268C30 15.8268 26.5 -6.6732 23 3.8268C19.5 14.3268 10.5 13.8268 8 15.3268C5.5 16.8268 8 23.8268 8 27.8268C8 31.8268 1 30.3268 1 35.3266C1 40.3263 8 47.326 10.5 49.3268C13 51.3276 14.5 50.3268 17.5 50.8268C20.5 51.3268 19.5 55.3268 23 54.8268C26.5 54.3268 32.5 48.3266 36.5 52.8268C40.5 57.327 45.5 52.3268 51 49.3268Z" fill="#FDFEFF"/><path d="M20.5 48.3266L16.6727 36.0791C16.0823 34.19 17.4507 32.265 19.4292 32.3191C24.4547 32.4566 31.0348 33.1695 33.5 35.3266C37.5 38.8266 37 47.826 40.5 47.326C43.3 46.926 41.6667 39.1597 40.5 35.3266M40.5 35.3266C39.5 34.3264 37 31.726 35 29.326C32.5 26.326 29.5 16.5 25.5 17.326C21.5 18.1519 8.94994 17.4268 14.5 27.8268M40.5 35.3266L48.5 38.3268M48.5 38.3268C51.1667 40.9935 55.4 46.9268 51 49.3268C45.5 52.3268 40.5 57.327 36.5 52.8268C32.5 48.3266 26.5 54.3268 23 54.8268C19.5 55.3268 20.5 51.3268 17.5 50.8268C14.5 50.3268 13 51.3276 10.5 49.3268C8 47.326 1 40.3263 1 35.3266C1 30.3268 8 31.8268 8 27.8268C8 23.8268 5.5 16.8268 8 15.3268C10.5 13.8268 19.5 14.3268 23 3.8268C26.5 -6.6732 30 15.8268 43.5 10.8268C57 5.8268 39.5881 20.2573 56 26.8262C58.5 27.8268 56.8333 35.3265 48.5 38.3268Z" stroke="#2F2F2F" stroke-width="2" stroke-linecap="round"/><path d="M24.5 11.8262C30.6667 13.6595 43.1 18.2262 43.5 21.8262C43.9 25.4262 43.6667 30.9928 43.5 33.3262" stroke="#2F2F2F" stroke-width="2" stroke-linecap="round"/></svg>`,
  castorOuter: `<svg width="201" height="201" viewBox="0 0 201 201" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="100.5" cy="100.5" r="100.5" fill="#2B3036"/></svg>`,
  castorInner: `<svg width="121" height="121" viewBox="0 0 121 121" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="60.5" cy="60.5" r="60.5" fill="#010912"/></svg>`,
  chair: `<svg width="869.167" height="1115.15" viewBox="0 0 869.167 1115.15" fill="none" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><g><rect x="348.902" y="375.575" width="140.631" height="34.8079" fill="#000912" stroke-width="2" stroke="#2F2F2F"/><rect x="105.046" y="587.217" width="53.2119" height="71.6158" fill="#000912" stroke-width="2" stroke="#2F2F2F"/><rect x="689.378" y="587.22" width="53.2119" height="71.6158" fill="#000912" stroke-width="2" stroke="#2F2F2F"/><g><use xlink:href="#stroke0_0_5" fill="url(#paint0_linear_0_5)"/><mask id="stroke1_0_5" fill="#fdfffe"><use xlink:href="#stroke0_0_5"/></mask><path d="M597.582 402.183C639.272 402.183 675.326 431.628 682.662 472.668C707.555 611.95 715.731 714.551 715.984 854.408C716.07 902.148 676.997 940.498 629.257 940.498L217.705 940.498C169.965 940.498 130.892 902.148 130.978 854.408C131.231 714.551 139.406 611.95 164.299 472.668C171.634 431.628 207.69 402.183 249.38 402.183L597.582 402.183Z" stroke-width="4" stroke="#2F2F2F" mask="url(#stroke1_0_5)"/></g><path d="M417.986 132.215C478.612 131.991 538.894 136.615 611.325 146.405C631.794 149.172 645.441 168.485 643.694 189.066C639.419 239.417 647.274 278.453 669.097 326.791C680.042 351.034 664.841 379.766 638.318 381.771C556.451 387.958 487.665 390.865 419.18 390.771C350.306 390.9 281.203 387.995 198.867 381.772C172.344 379.768 157.143 351.036 168.088 326.793C189.911 278.455 197.766 239.419 193.491 189.068C191.744 168.487 205.391 149.174 225.86 146.407C297.808 136.682 357.769 132.056 417.986 132.215Z" fill="url(#paint1_linear_0_5)"/><path d="M150.876 505.524C155.203 493.367 146.321 480.399 133.417 480.399H38.0183C28.8964 480.399 21.1402 487.111 19.8314 496.138C6.01154 591.464 1.01074 651.481 19.2904 750.795C20.8793 759.428 28.4624 765.66 37.2401 765.66H95.2798C105.629 765.66 113.929 757.112 113.764 746.765C112.296 654.36 119.05 594.926 150.876 505.524Z" fill="url(#paint2_radial_0_5)"/><path d="M697.673 505.524C693.346 493.367 702.228 480.398 715.132 480.398H810.53C819.652 480.398 827.409 487.111 828.717 496.138C842.537 591.464 847.538 651.481 829.258 750.795C827.669 759.428 820.086 765.66 811.309 765.66H753.269C742.92 765.66 734.62 757.112 734.785 746.765C736.253 654.36 729.498 594.926 697.673 505.524Z" fill="url(#paint3_radial_0_5)"/></g><defs><linearGradient id="paint0_linear_0_5" x1="306.59" y1="985.572" x2="562.577" y2="379.891" gradientUnits="userSpaceOnUse"><stop stop-color="#2F2F2F"/><stop offset="1" stop-color="#241F1F"/></linearGradient><linearGradient id="paint1_linear_0_5" x1="249.4" y1="-8.40034" x2="480.483" y2="354.163" gradientUnits="userSpaceOnUse"><stop stop-color="#454545"/><stop offset="1" stop-color="#111213"/></linearGradient><radialGradient id="paint2_radial_0_5" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(83.8031 623.029) rotate(139.307) scale(507.865 271.924)"><stop stop-color="#65B4FF"/><stop offset="1" stop-color="#006CD2"/></radialGradient><radialGradient id="paint3_radial_0_5" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(764.746 623.029) rotate(35.2664) scale(462.71 247.747)"><stop stop-color="#65B4FF"/><stop offset="1" stop-color="#006CD2"/></radialGradient><path id="stroke0_0_5" d="M597.582 402.183C639.272 402.183 675.326 431.628 682.662 472.668C707.555 611.95 715.731 714.551 715.984 854.408C716.07 902.148 676.997 940.498 629.257 940.498L217.705 940.498C169.965 940.498 130.892 902.148 130.978 854.408C131.231 714.551 139.406 611.95 164.299 472.668C171.634 431.628 207.69 402.183 249.38 402.183L597.582 402.183Z"/></defs></svg>`,
  floor: `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="264" viewBox="0 0 1200 264"><rect x="0" y="0" width="460" height="66" fill="#5a3d00" fill-opacity="0.010"/><rect x="-1200" y="0" width="460" height="66" fill="#5a3d00" fill-opacity="0.010"/><rect x="460" y="0" width="580" height="66" fill="#fdfeff" fill-opacity="0.013"/><rect x="-740" y="0" width="580" height="66" fill="#fdfeff" fill-opacity="0.013"/><rect x="1040" y="0" width="160" height="66" fill="#fdfeff" fill-opacity="0.024"/><rect x="-160" y="0" width="160" height="66" fill="#fdfeff" fill-opacity="0.024"/><path d="M0 40.6 Q75 41.7 150 41.0 Q225 39.8 300 40.0 Q375 39.5 450 40.4 Q525 41.8 600 40.4 Q675 39.3 750 40.3 Q825 41.4 900 40.5 Q975 39.6 1050 41.1 Q1125 40.2 1200 40.9" fill="none" stroke="#5a3d00" stroke-opacity="0.053" stroke-width="1"/><path d="M0 38.9 Q75 37.8 150 39.5 Q225 37.4 300 39.2 Q375 40.3 450 38.5 Q525 37.9 600 38.7 Q675 38.0 750 39.4 Q825 39.3 900 38.5 Q975 40.3 1050 38.5 Q1125 40.3 1200 38.8" fill="none" stroke="#5a3d00" stroke-opacity="0.051" stroke-width="1"/><path d="M0 28.7 Q75 27.7 150 28.4 Q225 30.2 300 28.9 Q375 29.2 450 29.1 Q525 26.8 600 28.5 Q675 27.9 750 29.1 Q825 27.3 900 28.7 Q975 27.3 1050 28.3 Q1125 30.8 1200 29.6" fill="none" stroke="#5a3d00" stroke-opacity="0.064" stroke-width="1"/><path d="M0 28.2 Q75 27.9 150 28.0 Q225 29.4 300 28.2 Q375 28.9 450 28.4 Q525 29.7 600 27.7 Q675 27.4 750 28.6 Q825 28.1 900 28.2 Q975 29.5 1050 27.9 Q1125 28.1 1200 28.3" fill="none" stroke="#5a3d00" stroke-opacity="0.081" stroke-width="1"/><path d="M0 26.4 Q75 26.2 150 26.9 Q225 25.6 300 26.4 Q375 26.0 450 26.0 Q525 25.8 600 26.6 Q675 25.3 750 26.6 Q825 25.9 900 26.7 Q975 26.7 1050 26.6 Q1125 25.9 1200 26.3" fill="none" stroke="#5a3d00" stroke-opacity="0.079" stroke-width="1"/><line x1="0" y1="0" x2="0" y2="66" stroke="#5a3d00" stroke-opacity="0.16" stroke-width="1.5"/><line x1="460" y1="0" x2="460" y2="66" stroke="#5a3d00" stroke-opacity="0.16" stroke-width="1.5"/><line x1="1040" y1="0" x2="1040" y2="66" stroke="#5a3d00" stroke-opacity="0.16" stroke-width="1.5"/><line x1="0" y1="0.75" x2="1200" y2="0.75" stroke="#5a3d00" stroke-opacity="0.16" stroke-width="1.5"/><rect x="140" y="66" width="280" height="66" fill="#5a3d00" fill-opacity="0.033"/><rect x="-1060" y="66" width="280" height="66" fill="#5a3d00" fill-opacity="0.033"/><rect x="420" y="66" width="520" height="66" fill="#fdfeff" fill-opacity="0.017"/><rect x="-780" y="66" width="520" height="66" fill="#fdfeff" fill-opacity="0.017"/><rect x="940" y="66" width="400" height="66" fill="#5a3d00" fill-opacity="0.011"/><rect x="-260" y="66" width="400" height="66" fill="#5a3d00" fill-opacity="0.011"/><path d="M0 86.5 Q75 85.2 150 87.2 Q225 87.0 300 87.0 Q375 85.9 450 86.1 Q525 88.3 600 86.6 Q675 85.2 750 87.1 Q825 86.2 900 86.0 Q975 86.0 1050 85.9 Q1125 86.2 1200 86.0" fill="none" stroke="#5a3d00" stroke-opacity="0.087" stroke-width="1"/><path d="M0 105.0 Q75 105.1 150 105.4 Q225 105.4 300 104.9 Q375 104.5 450 105.0 Q525 105.9 600 104.7 Q675 105.7 750 105.0 Q825 104.3 900 105.4 Q975 105.8 1050 104.7 Q1125 105.0 1200 105.0" fill="none" stroke="#5a3d00" stroke-opacity="0.072" stroke-width="1"/><path d="M0 99.1 Q75 99.7 150 99.0 Q225 99.3 300 98.8 Q375 98.8 450 99.2 Q525 99.4 600 99.4 Q675 98.7 750 99.5 Q825 99.5 900 99.5 Q975 98.9 1050 98.9 Q1125 99.8 1200 99.1" fill="none" stroke="#5a3d00" stroke-opacity="0.081" stroke-width="1"/><path d="M0 90.3 Q75 89.8 150 90.3 Q225 90.7 300 90.2 Q375 89.7 450 90.1 Q525 91.4 600 90.2 Q675 91.3 750 90.0 Q825 91.2 900 90.2 Q975 90.0 1050 90.1 Q1125 89.4 1200 90.8" fill="none" stroke="#5a3d00" stroke-opacity="0.058" stroke-width="1"/><path d="M0 92.1 Q75 91.2 150 91.4 Q225 92.8 300 92.0 Q375 92.6 450 92.9 Q525 92.2 600 92.9 Q675 91.2 750 92.2 Q825 93.7 900 91.7 Q975 94.3 1050 91.6 Q1125 92.5 1200 92.3" fill="none" stroke="#5a3d00" stroke-opacity="0.057" stroke-width="1"/><ellipse cx="255" cy="106" rx="16" ry="5" fill="none" stroke="#5a3d00" stroke-opacity="0.09"/><line x1="140" y1="66" x2="140" y2="132" stroke="#5a3d00" stroke-opacity="0.16" stroke-width="1.5"/><line x1="420" y1="66" x2="420" y2="132" stroke="#5a3d00" stroke-opacity="0.16" stroke-width="1.5"/><line x1="940" y1="66" x2="940" y2="132" stroke="#5a3d00" stroke-opacity="0.16" stroke-width="1.5"/><line x1="0" y1="66.75" x2="1200" y2="66.75" stroke="#5a3d00" stroke-opacity="0.16" stroke-width="1.5"/><rect x="180" y="132" width="380" height="66" fill="#5a3d00" fill-opacity="0.027"/><rect x="-1020" y="132" width="380" height="66" fill="#5a3d00" fill-opacity="0.027"/><rect x="560" y="132" width="380" height="66" fill="#fdfeff" fill-opacity="0.033"/><rect x="-640" y="132" width="380" height="66" fill="#fdfeff" fill-opacity="0.033"/><rect x="940" y="132" width="440" height="66" fill="#5a3d00" fill-opacity="0.001"/><rect x="-260" y="132" width="440" height="66" fill="#5a3d00" fill-opacity="0.001"/><path d="M0 167.4 Q75 167.0 150 167.6 Q225 166.2 300 167.1 Q375 168.1 450 167.3 Q525 167.0 600 167.9 Q675 168.5 750 167.8 Q825 168.0 900 167.5 Q975 168.8 1050 167.5 Q1125 166.8 1200 167.2" fill="none" stroke="#5a3d00" stroke-opacity="0.071" stroke-width="1"/><path d="M0 187.6 Q75 187.2 150 187.2 Q225 187.3 300 187.6 Q375 187.7 450 187.5 Q525 186.7 600 187.4 Q675 187.5 750 187.2 Q825 186.6 900 187.1 Q975 188.4 1050 187.7 Q1125 187.3 1200 187.4" fill="none" stroke="#5a3d00" stroke-opacity="0.087" stroke-width="1"/><path d="M0 167.0 Q75 168.0 150 167.0 Q225 166.8 300 167.5 Q375 167.0 450 166.9 Q525 167.5 600 166.8 Q675 167.9 750 166.6 Q825 167.2 900 167.2 Q975 166.4 1050 166.7 Q1125 165.7 1200 167.4" fill="none" stroke="#5a3d00" stroke-opacity="0.062" stroke-width="1"/><path d="M0 186.5 Q75 185.5 150 186.6 Q225 187.4 300 186.3 Q375 185.5 450 186.2 Q525 186.3 600 186.5 Q675 186.6 750 186.3 Q825 186.4 900 186.1 Q975 186.5 1050 186.8 Q1125 186.9 1200 186.3" fill="none" stroke="#5a3d00" stroke-opacity="0.070" stroke-width="1"/><path d="M0 189.6 Q75 190.8 150 190.1 Q225 190.9 300 189.0 Q375 188.4 450 189.3 Q525 190.3 600 189.8 Q675 190.4 750 189.0 Q825 189.1 900 189.9 Q975 190.6 1050 189.1 Q1125 188.0 1200 189.7" fill="none" stroke="#5a3d00" stroke-opacity="0.077" stroke-width="1"/><line x1="180" y1="132" x2="180" y2="198" stroke="#5a3d00" stroke-opacity="0.16" stroke-width="1.5"/><line x1="560" y1="132" x2="560" y2="198" stroke="#5a3d00" stroke-opacity="0.16" stroke-width="1.5"/><line x1="940" y1="132" x2="940" y2="198" stroke="#5a3d00" stroke-opacity="0.16" stroke-width="1.5"/><line x1="0" y1="132.75" x2="1200" y2="132.75" stroke="#5a3d00" stroke-opacity="0.16" stroke-width="1.5"/><rect x="20" y="198" width="240" height="66" fill="#5a3d00" fill-opacity="0.034"/><rect x="-1180" y="198" width="240" height="66" fill="#5a3d00" fill-opacity="0.034"/><rect x="260" y="198" width="440" height="66" fill="#fdfeff" fill-opacity="0.019"/><rect x="-940" y="198" width="440" height="66" fill="#fdfeff" fill-opacity="0.019"/><rect x="700" y="198" width="520" height="66" fill="#5a3d00" fill-opacity="0.005"/><rect x="-500" y="198" width="520" height="66" fill="#5a3d00" fill-opacity="0.005"/><path d="M0 234.8 Q75 235.3 150 234.8 Q225 236.4 300 234.6 Q375 234.4 450 235.3 Q525 233.6 600 234.5 Q675 236.1 750 234.1 Q825 236.1 900 235.1 Q975 234.5 1050 234.5 Q1125 235.9 1200 235.4" fill="none" stroke="#5a3d00" stroke-opacity="0.056" stroke-width="1"/><path d="M0 229.9 Q75 229.9 150 229.7 Q225 228.8 300 230.0 Q375 231.0 450 229.3 Q525 229.0 600 230.3 Q675 230.9 750 230.1 Q825 228.3 900 230.2 Q975 231.5 1050 230.6 Q1125 230.6 1200 229.3" fill="none" stroke="#5a3d00" stroke-opacity="0.084" stroke-width="1"/><path d="M0 217.0 Q75 218.6 150 217.3 Q225 215.6 300 216.7 Q375 218.5 450 216.4 Q525 217.4 600 216.8 Q675 215.7 750 217.1 Q825 215.3 900 216.4 Q975 216.5 1050 216.3 Q1125 215.3 1200 217.1" fill="none" stroke="#5a3d00" stroke-opacity="0.080" stroke-width="1"/><path d="M0 249.9 Q75 249.8 150 249.8 Q225 250.1 300 249.9 Q375 250.8 450 249.8 Q525 249.0 600 250.1 Q675 249.2 750 250.0 Q825 249.9 900 250.3 Q975 250.0 1050 250.0 Q1125 249.4 1200 250.0" fill="none" stroke="#5a3d00" stroke-opacity="0.060" stroke-width="1"/><path d="M0 243.5 Q75 242.3 150 243.2 Q225 243.1 300 243.8 Q375 242.5 450 243.8 Q525 244.0 600 243.0 Q675 244.1 750 243.0 Q825 242.3 900 243.7 Q975 242.7 1050 244.0 Q1125 243.5 1200 243.3" fill="none" stroke="#5a3d00" stroke-opacity="0.082" stroke-width="1"/><line x1="20" y1="198" x2="20" y2="264" stroke="#5a3d00" stroke-opacity="0.16" stroke-width="1.5"/><line x1="260" y1="198" x2="260" y2="264" stroke="#5a3d00" stroke-opacity="0.16" stroke-width="1.5"/><line x1="700" y1="198" x2="700" y2="264" stroke="#5a3d00" stroke-opacity="0.16" stroke-width="1.5"/><line x1="0" y1="198.75" x2="1200" y2="198.75" stroke="#5a3d00" stroke-opacity="0.16" stroke-width="1.5"/></svg>`,
  grain: `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240"><filter id="g" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="9" stitchTiles="stitch" /><feColorMatrix type="saturate" values="0" /><feComponentTransfer><feFuncR type="linear" slope="2.4" intercept="-0.7" /><feFuncG type="linear" slope="2.4" intercept="-0.7" /><feFuncB type="linear" slope="2.4" intercept="-0.7" /></feComponentTransfer></filter><rect width="240" height="240" filter="url(#g)" /></svg>`,
};
const PAPER = svgUri(SVG.paper);
const CASTOR_OUTER = svgUri(SVG.castorOuter);
const CASTOR_INNER = svgUri(SVG.castorInner);
const CHAIR = svgUri(SVG.chair);
const FLOOR = svgUri(SVG.floor);
const GRAIN = svgUri(SVG.grain);

/* ---- Content and numbers ---- */
const SCENE_W = 1729;
const SCENE_H = 528; // the scene's 552 less its 24px top bar
const PIVOT = { x: 1190, y: 235 }; // the chair's post
const REACH = 400; // scene px from the post that count as "over the chair"
const MAX_DEG = 8;
const FOLLOW = 0.3; // the chair turns 30% of the cursor's sweep round the post
const LAND = { x: 592, y: 57 }; // where a sent note lands: the bin floor beside the pile
const TIP = "Hey, don't toss that idea away!";
const TYPE_MS = 45;
const TIME_ZONE = "America/Los_Angeles";
const PLACE = "Bay Area";
const LINKS = [
  { label: "Linkedin", href: "https://www.linkedin.com/in/pateldvija/" },
  { label: "Github", href: "https://github.com/pateldvija20" },
  { label: "Twitter", href: "https://x.com/pateldvija20" },
];
const PILE = [
  { x: 49, y: 72, w: 42, h: 40, r: 30 },
  { x: 82, y: 79, w: 44, h: 42, r: -70 },
  { x: 66, y: 105, w: 40, h: 38, r: 150 },
  { x: 97, y: 108, w: 42, h: 40, r: 200 },
  { x: 41, y: 110, w: 38, h: 36, r: -20 },
];
const FLOOR_BALLS = [
  { id: "f0", x: 470, y: 250, w: 52, h: 49.4, r: -25, left: false },
  { id: "f1", x: 512, y: 420, w: 46, h: 43.7, r: 110, left: false },
  { id: "f2", x: 660, y: 440, w: 54, h: 51.3, r: 200, left: false },
  { id: "f3", x: 1662, y: 410, w: 48, h: 45.6, r: -140, left: true },
];

const reduced = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const clockFormat = new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, hour: "numeric", minute: "2-digit", hour12: true });
const timeText = () => clockFormat.format(new Date()).replace(" ", "");

/* ---- Clock: when a digit changes it rolls up into the new one, each a beat after the one to its right ---- */
type Slot = { ch: string; out?: string; delay: number; k: number };
const fresh = (t: string): Slot[] => [...t].map((ch) => ({ ch, delay: 0, k: 0 }));

function Clock() {
  const [label, setLabel] = useState(timeText);
  const [slots, setSlots] = useState<Slot[]>(() => fresh(label));
  const shown = useRef(label);
  useEffect(() => {
    let settle = 0;
    const id = window.setInterval(() => {
      const t = timeText();
      const old = shown.current;
      if (t === old) return;
      shown.current = t;
      setLabel(t);
      setSlots((prev) =>
        prev.length !== t.length
          ? fresh(t)
          : [...t].map((ch, i) => (ch === old[i] ? prev[i] : { ch, out: prev[i].ch, delay: (t.length - i) * 60, k: prev[i].k + 1 })),
      );
      window.clearTimeout(settle);
      settle = window.setTimeout(() => setSlots((prev) => prev.map((s) => (s.out === undefined ? s : { ch: s.ch, delay: 0, k: s.k }))), 520 + t.length * 60);
    }, 1000);
    return () => {
      window.clearInterval(id);
      window.clearTimeout(settle);
    };
  }, []);
  return (
    <span className="cf-clock" role="img" aria-label={label}>
      {slots.map((s, i) => (
        <span key={i} className="cf-digit" aria-hidden>
          {s.out === undefined ? (
            <span>{s.ch}</span>
          ) : (
            <>
              <span key={`o${s.k}`} className="cf-roll-out" style={{ animationDelay: `${s.delay}ms` }}>
                {s.out}
              </span>
              <span key={`i${s.k}`} className="cf-roll-in" style={{ animationDelay: `${s.delay}ms` }}>
                {s.ch}
              </span>
            </>
          )}
        </span>
      ))}
    </span>
  );
}

/* ---- The note's motion: from crumpled at (dx, dy) to flat at the centre. The ball is ~50px and the sheet 560px, so it starts near 0.09 scale. ---- */
const motion = (dx: number, dy: number, seed: number[]) => {
  const P = "perspective(800px)";
  const at = (k: number, lift = 0) => `translate(${(dx * k).toFixed(1)}px, ${(dy * k - lift).toFixed(1)}px)`;
  const outline = (lo: number, hi: number) => {
    const pts: string[] = [];
    for (let i = 0; i < 32; i++) {
      const t = (i / 32) * 4;
      let x: number, y: number;
      if (t < 1) [x, y] = [t * 100, 0];
      else if (t < 2) [x, y] = [100, (t - 1) * 100];
      else if (t < 3) [x, y] = [100 - (t - 2) * 100, 100];
      else [x, y] = [0, 100 - (t - 3) * 100];
      const f = lo + (hi - lo) * seed[i];
      pts.push(`${(x + (50 - x) * f).toFixed(2)}% ${(y + (50 - y) * f).toFixed(2)}%`);
    }
    return `polygon(${pts.join(", ")})`;
  };
  const move: Keyframe[] = [
    { offset: 0, opacity: 0, transform: `${at(1)} ${P} rotateX(58deg) rotateY(-34deg) rotate(-28deg) scale(0.09)` },
    { offset: 0.14, opacity: 1, transform: `${at(0.96, 10)} ${P} rotateX(52deg) rotateY(-30deg) rotate(-24deg) scale(0.12)` },
    { offset: 0.45, opacity: 1, transform: `${at(0.45, 24)} ${P} rotateX(26deg) rotateY(-12deg) rotate(-10deg) scale(0.48)` },
    { offset: 0.78, opacity: 1, transform: `${at(0.06, 6)} ${P} rotateX(5deg) rotateY(-3deg) rotate(-2.5deg) scale(0.97)` },
    { offset: 1, opacity: 1, transform: `${at(0)} ${P} rotateX(0deg) rotateY(0deg) rotate(-1deg) scale(1)` },
  ];
  const shape: Keyframe[] = [
    { offset: 0, clipPath: outline(0.5, 0.72) },
    { offset: 0.14, clipPath: outline(0.46, 0.7) },
    { offset: 0.45, clipPath: outline(0.08, 0.3) },
    { offset: 0.78, clipPath: outline(0.01, 0.05) },
    { offset: 1, clipPath: outline(0, 0.004) },
  ];
  return { move, shape };
};
const backwards = (frames: Keyframe[]): Keyframe[] => [...frames].reverse().map((f) => ({ ...f, offset: 1 - (f.offset as number) }));

type Wrinkle = { points: string; fill: string };
function makeWrinkles(): Wrinkle[] {
  const cols = 5;
  const rows = 3;
  const pts: [number, number][] = [];
  for (let r = 0; r <= rows; r++)
    for (let c = 0; c <= cols; c++) {
      const edgeX = c === 0 || c === cols;
      const edgeY = r === 0 || r === rows;
      pts.push([(c / cols) * 100 + (edgeX ? 0 : (Math.random() - 0.5) * 22), (r / rows) * 100 + (edgeY ? 0 : (Math.random() - 0.5) * 28)]);
    }
  const at = (c: number, r: number) => pts[r * (cols + 1) + c].join(",");
  const out: Wrinkle[] = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const flip = Math.random() < 0.5;
      const tris = flip
        ? [[at(c, r), at(c + 1, r), at(c, r + 1)], [at(c + 1, r), at(c + 1, r + 1), at(c, r + 1)]]
        : [[at(c, r), at(c + 1, r), at(c + 1, r + 1)], [at(c, r), at(c + 1, r + 1), at(c, r + 1)]];
      for (const t of tris) {
        const shade = Math.random();
        out.push({ points: t.join(" "), fill: shade < 0.5 ? `rgba(47,47,47,${(0.03 + shade * 0.12).toFixed(3)})` : "rgba(253,254,255,0)" });
      }
    }
  return out;
}

const abs = (x: number, y: number, w: number, h: number): CSSProperties => ({ left: x, top: y, width: w, height: h });

export default function ContactFooter({ onSend, className }: ContactFooterProps) {
  const frameRef = useRef<HTMLElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const rigRef = useRef<HTMLDivElement>(null);
  const noteRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const wrinklesRef = useRef<SVGSVGElement>(null);
  const dimRef = useRef<HTMLDivElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const msgRef = useRef<HTMLTextAreaElement>(null);
  const balls = useRef<Record<string, HTMLElement | null>>({});
  const openRef = useRef(false);
  const busy = useRef(false);
  const source = useRef<string | null>(null);
  const travel = useRef({ dx: 0, dy: 0 });
  const timers = useRef<number[]>([]);
  const typer = useRef(0);
  const tipId = useRef<string | null>(null);
  const alive = useRef(true);
  const tossEl = useRef<HTMLImageElement | null>(null);

  const [ready, setReady] = useState(false);
  const [tip, setTip] = useState<{ id: string; n: number } | null>(null);
  const [shown, setShown] = useState(false); // the note is drawn
  const [sceneOpen, setSceneOpen] = useState(false); // the note is up (its writing appears, the footer dims)
  const [fields, setFields] = useState(false); // the form can take focus
  const [gone, setGone] = useState<string | null>(null);
  const [wrinkles, setWrinkles] = useState<Wrinkle[]>([]);
  const [kept, setKept] = useState<{ r: number }[]>([]);
  const [toast, setToast] = useState(false);

  const later = (fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timers.current.push(id);
    return id;
  };

  // Scale the 1729-wide scene to the width it is given.
  useLayoutEffect(() => {
    const frame = frameRef.current;
    const scene = sceneRef.current;
    if (!frame || !scene) return;
    const fit = () => {
      scene.style.transform = `scale(${frame.clientWidth / SCENE_W})`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(frame);
    return () => ro.disconnect();
  }, []);

  // No transitions until the styles have landed, so nothing animates on load.
  useEffect(() => {
    alive.current = true;
    let b = 0;
    const a = requestAnimationFrame(() => {
      b = requestAnimationFrame(() => setReady(true));
    });
    return () => {
      alive.current = false;
      cancelAnimationFrame(a);
      cancelAnimationFrame(b);
      timers.current.forEach((t) => window.clearTimeout(t));
      window.clearInterval(typer.current);
      tossEl.current?.remove();
    };
  }, []);

  // Swivel: while the cursor moves over the chair it turns a little, as if the cursor brushed the seat round its post: a
  // fraction of how far the cursor has travelled round the post, capped at a few degrees. Critically damped, so it eases
  // in and out with no bounce, and when the cursor leaves it drifts slowly back.
  useEffect(() => {
    const scene = sceneRef.current;
    const rig = rigRef.current;
    if (!scene || !rig) return;
    let target = 0, angle = 0, vel = 0, stiffness = 30, last = 0, raf = 0;
    let spinning = false;
    let enterAngle: number | null = null;
    const still = reduced();
    const step = (now: number) => {
      const dt = Math.min(0.032, last ? (now - last) / 1000 : 0.016);
      last = now;
      const damping = 2 * Math.sqrt(stiffness);
      vel += ((target - angle) * stiffness - vel * damping) * dt;
      angle += vel * dt;
      rig.style.transform = `rotate(${angle.toFixed(3)}deg)`;
      if (Math.abs(target - angle) < 0.005 && Math.abs(vel) < 0.005) {
        spinning = false;
        last = 0;
        return;
      }
      raf = requestAnimationFrame(step);
    };
    const kick = () => {
      if (spinning || still) return;
      spinning = true;
      raf = requestAnimationFrame(step);
    };
    const settle = () => {
      enterAngle = null;
      target = 0;
      stiffness = 12;
      kick();
    };
    const onMove = (e: PointerEvent) => {
      const r = scene.getBoundingClientRect();
      const k = r.width / SCENE_W;
      const dx = (e.clientX - r.left) / k - PIVOT.x;
      const dy = (e.clientY - r.top) / k - PIVOT.y;
      if (!(Math.hypot(dx, dy) < REACH && !openRef.current)) {
        if (enterAngle !== null) settle();
        return;
      }
      const a = (Math.atan2(dy, dx) * 180) / Math.PI;
      if (enterAngle === null) enterAngle = a;
      let sweep = a - enterAngle;
      if (sweep > 180) sweep -= 360;
      if (sweep < -180) sweep += 360;
      target = Math.max(-MAX_DEG, Math.min(MAX_DEG, sweep * FOLLOW));
      stiffness = 45;
      kick();
    };
    scene.addEventListener("pointermove", onMove);
    scene.addEventListener("pointerleave", settle);
    return () => {
      scene.removeEventListener("pointermove", onMove);
      scene.removeEventListener("pointerleave", settle);
      cancelAnimationFrame(raf);
    };
  }, []);

  /* Paper ball tooltip: hover types the line, one letter at a time. */
  const startTip = (id: string) => {
    if (openRef.current) return;
    window.clearInterval(typer.current);
    tipId.current = id;
    let n = reduced() ? TIP.length : 0;
    setTip({ id, n });
    if (n >= TIP.length) return;
    typer.current = window.setInterval(() => {
      n += 1;
      setTip({ id, n });
      if (n >= TIP.length) window.clearInterval(typer.current);
    }, TYPE_MS);
  };
  const stopTip = (id?: string) => {
    if (id && tipId.current !== id) return;
    window.clearInterval(typer.current);
    tipId.current = null;
    setTip(null);
  };

  const centreInScene = (el: HTMLElement) => {
    const s = sceneRef.current!.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const k = s.width / SCENE_W;
    return { x: (r.left + r.width / 2 - s.left) / k, y: (r.top + r.height / 2 - s.top) / k - 24 };
  };

  /* Uncrumple. Real paper doesn't pop open: the ball loosens, opens rough and tilted, then is smoothed flat. The sheet's
     outline is a 32-point polygon that goes ball-sized and jagged, then rough, then straight while it travels to the centre,
     untilts in 3D, and its wrinkle facets fade away. Sending crumples it in place and tosses it into the bin; closing
     crumples it back to the ball it came from. */
  const seedRef = useRef<number[]>([]);
  const cancelAll = (...els: (Element | null)[]) => els.forEach((el) => el?.getAnimations().forEach((a) => a.cancel()));

  const open = (id: string) => {
    const from = balls.current[id];
    const note = noteRef.current;
    const sheet = formRef.current;
    const dim = dimRef.current;
    const wr = wrinklesRef.current;
    if (!from || !note || !sheet || !dim || !wr || openRef.current || busy.current) return;
    const still = reduced();
    busy.current = true;
    openRef.current = true;
    source.current = id;
    stopTip();
    const c = centreInScene(from);
    travel.current = { dx: c.x - SCENE_W / 2, dy: c.y - SCENE_H / 2 };
    seedRef.current = Array.from({ length: 32 }, () => Math.random());
    setWrinkles(makeWrinkles());
    sheet.reset();
    emailRef.current?.classList.remove("cf-bad");
    msgRef.current?.classList.remove("cf-bad");
    const m = motion(travel.current.dx, travel.current.dy, seedRef.current);
    const D = still ? 1 : 1150;
    const delay = still ? 0 : 150;
    const ease = "cubic-bezier(0.25, 0.7, 0.3, 1)";

    from
      .animate(
        [{ transform: "scale(1)", opacity: 1 }, { transform: "scale(0.86)", opacity: 1, offset: 0.35 }, { transform: "scale(1.15)", opacity: 0 }],
        { duration: still ? 1 : 260, easing: "ease-in-out", fill: "forwards" },
      )
      .finished.then(() => alive.current && setGone(id))
      .catch(() => {});

    setShown(true);
    setSceneOpen(true);
    cancelAll(note, sheet, wr, dim);
    dim.animate([{ opacity: 0 }, { opacity: 1 }], { duration: still ? 1 : 700, delay, easing: "ease-out", fill: "forwards" });
    note.animate(m.move, { duration: D, delay, easing: ease, fill: "forwards" });
    sheet.animate(m.shape, { duration: D, delay, easing: ease, fill: "forwards" });
    wr.animate([{ opacity: 1 }, { opacity: 1, offset: 0.2 }, { opacity: 0.4, offset: 0.42 }, { opacity: 0 }], { duration: still ? 1 : D + 1800, delay, easing: "ease-in-out", fill: "forwards" });
    later(() => {
      busy.current = false;
      setFields(true);
      emailRef.current?.focus({ preventScroll: true });
    }, still ? 0 : D + 250);
  };

  // Crumple the sheet: back along its path to (dx, dy), or in place when tossing.
  const crumple = (dx: number, dy: number, D: number) => {
    const note = noteRef.current!;
    const sheet = formRef.current!;
    const wr = wrinklesRef.current!;
    const dim = dimRef.current!;
    setSceneOpen(false);
    setFields(false);
    const m = motion(dx, dy, seedRef.current);
    cancelAll(wr, dim);
    wr.animate([{ opacity: 0 }, { opacity: 1 }], { duration: D * 0.5, easing: "ease-in", fill: "forwards" });
    dim.animate([{ opacity: 1 }, { opacity: 0 }], { duration: D + 200, easing: "ease-in", fill: "forwards" });
    const ease = "cubic-bezier(0.6, 0, 0.8, 0.4)";
    sheet.animate(backwards(m.shape), { duration: D, easing: ease, fill: "forwards" });
    return note.animate(backwards(m.move), { duration: D, easing: ease, fill: "forwards" }).finished.then(() => {
      cancelAll(note, sheet);
      if (alive.current) setShown(false);
    });
  };

  const close = (fromKey = false) => {
    if (!openRef.current || busy.current) return;
    busy.current = true;
    crumple(travel.current.dx, travel.current.dy, reduced() ? 1 : 560).then(() => {
      const ball = balls.current[source.current ?? ""];
      if (!ball || !alive.current) return;
      cancelAll(ball);
      setGone(null);
      ball.animate([{ transform: "scale(0.6)", opacity: 0 }, { transform: "scale(1.06)", opacity: 1, offset: 0.7 }, { transform: "scale(1)", opacity: 1 }], { duration: reduced() ? 1 : 280, easing: "ease-out" });
      openRef.current = false;
      busy.current = false;
      if (fromKey) ball.focus({ preventScroll: true });
      else (document.activeElement as HTMLElement | null)?.blur();
    });
  };

  // Send: check the two fields, then crumple the note in place and toss it into the bin.
  const send = (e: React.FormEvent) => {
    e.preventDefault();
    const email = emailRef.current!;
    const msg = msgRef.current!;
    const scene = sceneRef.current!;
    if (!openRef.current || busy.current) return;
    const okEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim());
    const okMsg = msg.value.trim().length > 0;
    for (const [el, ok] of [[email, okEmail], [msg, okMsg]] as const) {
      el.classList.remove("cf-bad");
      if (!ok) {
        void el.offsetWidth;
        el.classList.add("cf-bad");
      }
    }
    if (!okEmail) return email.focus();
    if (!okMsg) return msg.focus();
    onSend?.({ name: "", email: email.value.trim(), message: msg.value.trim() });

    busy.current = true;
    const still = reduced();
    crumple(0, 0, still ? 1 : 480).then(() => {
      if (!alive.current) return;
      // A ball leaves the centre and arcs into the bin, landing on top of the heap.
      const ball = document.createElement("img");
      ball.src = PAPER;
      ball.alt = "";
      ball.className = "cf-toss";
      const size = 56, sx = SCENE_W / 2, sy = SCENE_H / 2;
      Object.assign(ball.style, { left: `${sx - size / 2}px`, top: `${sy - size / 2}px`, width: `${size}px`, height: `${(size * 56) / 59}px` });
      scene.appendChild(ball);
      tossEl.current = ball;
      const tx = LAND.x - sx, ty = LAND.y - sy;
      const arc = (k: number) => `translate(${(tx * k).toFixed(1)}px, ${(ty * k - Math.sin(Math.PI * k) * 150).toFixed(1)}px)`;
      ball
        .animate(
          [
            { transform: `${arc(0)} rotate(0deg) scale(1)` },
            { transform: `${arc(0.25)} rotate(-140deg) scale(1)`, offset: 0.25 },
            { transform: `${arc(0.5)} rotate(-280deg) scale(0.98)`, offset: 0.5 },
            { transform: `${arc(0.75)} rotate(-420deg) scale(0.92)`, offset: 0.75 },
            { transform: `${arc(1)} rotate(-540deg) scale(0.78)` },
          ],
          { duration: still ? 1 : 760, easing: "cubic-bezier(0.35, 0, 0.55, 1)", fill: "forwards" },
        )
        .finished.then(() => {
          ball.remove();
          tossEl.current = null;
          if (!alive.current) return;
          // It stays in the bin, on top of the heap.
          setKept((k) => [...k, { r: Math.round(Math.random() * 360) }]);
          setToast(true);
          later(() => setToast(false), 2200);
          openRef.current = false;
          busy.current = false;
          (document.activeElement as HTMLElement | null)?.blur();
        })
        .catch(() => {});
    });
  };

  const latest = useRef({ close });
  latest.current = { close };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") latest.current.close(true);
    };
    const onDown = (e: PointerEvent) => {
      if (openRef.current && !noteRef.current?.contains(e.target as Node)) latest.current.close(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, []);

  const typed = (id: string) => (tip?.id === id ? TIP.slice(0, tip.n) : "");
  const hovered = (id: string) => tip?.id === id;
  const typedDone = (id: string) => tip?.id === id && tip.n >= TIP.length;

  return (
    <div className={`cf-root${className ? ` ${className}` : ""}`} data-ready={ready || undefined}>
      <style>{CSS}</style>
      <footer className="cf-frame" ref={frameRef} aria-label="Contact footer">
        <div className={`cf-scene${sceneOpen ? " cf-note-open" : ""}`} ref={sceneRef}>
          <img className="cf-art cf-castor-outer" src={CASTOR_OUTER} alt="" />
          <img className="cf-art cf-castor-inner" src={CASTOR_INNER} alt="" />
          <div className="cf-bin-pile" aria-hidden="true">
            {PILE.map((b, i) => (
              <img key={i} className="cf-ball" src={PAPER} alt="" style={{ ...abs(b.x, b.y, b.w, b.h), transform: `rotate(${b.r}deg)` }} />
            ))}
            {kept.map((k, i) => (
              <img
                key={`k${i}`}
                className="cf-ball"
                src={PAPER}
                alt=""
                style={{ ...abs(LAND.x - 452 - 24, LAND.y + 51 - 23, 48, 46), transform: `rotate(${k.r}deg)` }}
                ref={(el) => {
                  if (el && i === kept.length - 1 && !el.dataset.popped) {
                    el.dataset.popped = "1";
                    el.animate([{ transform: `rotate(${k.r}deg) scale(1.1)` }, { transform: `rotate(${k.r}deg) scale(0.94)`, offset: 0.5 }, { transform: `rotate(${k.r}deg)` }], { duration: 260, easing: "ease-out" });
                  }
                }}
              />
            ))}
          </div>
          {FLOOR_BALLS.map((b) => (
            <div
              key={b.id}
              ref={(el) => {
                balls.current[b.id] = el;
              }}
              className={`cf-floor-ball${b.left ? " cf-tip-left" : ""}${hovered(b.id) ? " cf-hover" : ""}${typedDone(b.id) ? " cf-typed-done" : ""}${gone === b.id ? " cf-ball-gone" : ""}`}
              role="button"
              tabIndex={0}
              aria-label="Open a note"
              style={abs(b.x, b.y, b.w, b.h)}
              onPointerEnter={() => startTip(b.id)}
              onPointerLeave={() => stopTip(b.id)}
              onClick={() => open(b.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  open(b.id);
                }
              }}
            >
              <div className="cf-tip" role="tooltip" aria-hidden="true">
                <span className="cf-tip-size">{TIP}</span>
                <span className="cf-tip-text">
                  <span>{typed(b.id)}</span>
                  <span className="cf-caret" />
                </span>
              </div>
              <img className="cf-ball" src={PAPER} alt="" style={{ width: b.w, height: b.h, transform: `rotate(${b.r}deg)` }} />
            </div>
          ))}
          <div className="cf-chair-rig" ref={rigRef}>
            <div className="cf-art cf-chair-box">
              <img className="cf-chair" src={CHAIR} alt="" />
            </div>
            <div className={`cf-paper-spot${hovered("seat") ? " cf-hover" : ""}${typedDone("seat") ? " cf-typed-done" : ""}`}>
              <div className="cf-tip" role="tooltip" id="cf-paper-tip">
                <span className="cf-tip-size" aria-hidden="true">
                  {TIP}
                </span>
                <span className="cf-tip-text">
                  <span>{typed("seat")}</span>
                  <span className="cf-caret" />
                </span>
              </div>
              <button
                ref={(el) => {
                  balls.current.seat = el;
                }}
                className={`cf-paper${gone === "seat" ? " cf-ball-gone" : ""}`}
                type="button"
                aria-label="Open a note"
                aria-describedby="cf-paper-tip"
                onPointerEnter={() => startTip("seat")}
                onPointerLeave={() => stopTip("seat")}
                onFocus={() => startTip("seat")}
                onBlur={() => stopTip("seat")}
                onClick={() => open("seat")}
              >
                <img src={PAPER} alt="" />
              </button>
            </div>
          </div>

          <nav className="cf-card" aria-label="Connect">
            <section>
              <p className="cf-label">Connect:</p>
              <ul className="cf-links">
                {LINKS.map((l) => (
                  <li key={l.label}>
                    <a href={l.href} target="_blank" rel="noreferrer">
                      {l.label}
                      <span className="cf-arrow" aria-hidden="true">
                        ↗
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
            <section>
              <p className="cf-label">Currently:</p>
              <p className="cf-now">
                {PLACE}, <Clock />
              </p>
            </section>
          </nav>

          <div className="cf-grain" aria-hidden="true" />
          <div className="cf-spotlight" ref={dimRef} aria-hidden="true" />
          <div className={`cf-note${shown ? " cf-shown" : ""}`} ref={noteRef} role="dialog" aria-label="Contact form" aria-hidden={!sceneOpen}>
            <form className="cf-sheet" ref={formRef} onSubmit={send} noValidate>
              <svg className="cf-wrinkles" ref={wrinklesRef} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                {wrinkles.map((w, i) => (
                  <polygon key={i} points={w.points} fill={w.fill} />
                ))}
              </svg>
              <button className="cf-note-close" type="button" aria-label="Close" onClick={(e) => close(e.detail === 0)}>
                ×
              </button>
              <p className="cf-note-title">Have an idea?</p>
              <p className="cf-note-body">Leave a note and I'll get back to you.</p>
              <input
                ref={emailRef}
                className="cf-field cf-field-email"
                type="email"
                name="email"
                placeholder="Your email"
                aria-label="Your email"
                autoComplete="email"
                tabIndex={fields ? 0 : -1}
                onInput={(e) => e.currentTarget.classList.remove("cf-bad")}
              />
              <textarea
                ref={msgRef}
                className="cf-field cf-field-msg"
                name="message"
                rows={3}
                placeholder="What's on your mind?"
                aria-label="Message"
                tabIndex={fields ? 0 : -1}
                onInput={(e) => e.currentTarget.classList.remove("cf-bad")}
              />
              <p className="cf-note-hint">I usually reply within a day or two.</p>
              <button className="cf-note-send" type="submit" tabIndex={fields ? 0 : -1}>
                Send <span aria-hidden="true">→</span>
              </button>
            </form>
          </div>
          <div className={`cf-toast${toast ? " cf-show" : ""}`} role="status" aria-live="polite">
            {toast ? "Sent. Thank you!" : ""}
          </div>
        </div>
      </footer>
    </div>
  );
}

/* ---- Styles ---- */
const CSS = `
.cf-root {
  --cf-ink: #2f2f2f;
  --cf-paper: #fdfeff;
  --cf-peach: #ffdf94;
  --cf-card: #010912;
  --cf-spring: cubic-bezier(0.34, 1.4, 0.64, 1);
  --cf-out: cubic-bezier(0.22, 1, 0.36, 1);
  width: 100%;
  font-family: "DM Sans", ui-sans-serif, system-ui, sans-serif;
  font-optical-sizing: auto;
  text-align: left;
  line-height: normal;
  color: var(--cf-ink);
}
.cf-root *, .cf-root *::before, .cf-root *::after { box-sizing: border-box; }
.cf-frame { position: relative; display: block; width: 100%; aspect-ratio: 1729 / 552; overflow: hidden; background: var(--cf-peach); }
.cf-scene {
  position: absolute; left: 0; top: 0;
  width: 1729px; height: 552px;
  transform-origin: 0 0;
  background: url("${FLOOR}") 0 0 / 1200px 264px repeat, var(--cf-peach);
  border-top: 24px solid var(--cf-ink);
  overflow: hidden;
}
.cf-art { position: absolute; display: block; max-width: none; pointer-events: none; }
.cf-castor-outer { left: 452px; top: -51px; width: 201px; height: 201px; }
.cf-castor-inner { left: 492px; top: -11px; width: 121px; height: 121px; }
.cf-bin-pile { position: absolute; left: 452px; top: -51px; width: 201px; height: 201px; clip-path: circle(98px at 100.5px 100.5px); pointer-events: none; }
.cf-ball { position: absolute; display: block; max-width: none; filter: drop-shadow(0 3px 0 rgba(47, 47, 47, 0.18)); }
.cf-bin-pile .cf-ball { filter: none; }
.cf-chair-rig { position: absolute; inset: 0; transform-origin: 1190px 235px; pointer-events: none; will-change: transform; }
.cf-chair-rig .cf-paper-spot { pointer-events: auto; }
.cf-floor-ball { position: absolute; cursor: pointer; }
.cf-floor-ball:focus-visible { outline: 2px dashed var(--cf-ink); outline-offset: 6px; border-radius: 50%; }
.cf-floor-ball .cf-ball { position: static; transition: transform 380ms var(--cf-spring); }
.cf-floor-ball.cf-hover .cf-ball { scale: 1.12; rotate: -8deg; }
.cf-floor-ball.cf-hover .cf-tip { opacity: 1; transform: translate(-50%, 0) scale(1); }
.cf-tip-left .cf-tip { left: auto; right: -6px; transform: translate(0, 6px) scale(0.92); transform-origin: 100% 100%; }
.cf-tip-left.cf-hover .cf-tip { transform: translate(0, 0) scale(1); }
.cf-chair-box { left: 595.73px; top: -458.01px; width: 1234.728px; height: 1365.544px; display: flex; align-items: center; justify-content: center; }
.cf-chair { display: block; width: 869.167px; height: 1115.15px; transform: rotate(157.09deg); flex: none; }

.cf-grain {
  position: absolute; inset: 0; z-index: 3; pointer-events: none;
  background: url("${GRAIN}") 0 0 / 240px 240px repeat;
  mix-blend-mode: overlay; opacity: 0.6;
}
.cf-card {
  position: absolute; left: 78px; top: 84px; z-index: 4;
  display: flex; flex-direction: column; gap: 64px;
  padding: 24px; width: 201px;
  background: var(--cf-card); color: var(--cf-paper); border-radius: 12px;
  white-space: nowrap;
}
.cf-card section { display: flex; flex-direction: column; gap: 24px; }
.cf-label { margin: 0; font-size: 14px; font-weight: 500; text-transform: uppercase; opacity: 0.6; }
.cf-links { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 24px; }
.cf-links a, .cf-now { font-size: 18px; font-weight: 600; color: var(--cf-paper); text-decoration: none; margin: 0; }
.cf-links a { position: relative; display: inline-flex; align-items: baseline; gap: 4px; transition: transform 260ms var(--cf-out); }
.cf-links a::after {
  content: ""; position: absolute; left: 0; right: 0; bottom: -3px; height: 2px;
  background: currentColor; border-radius: 2px;
  transform: scaleX(0); transform-origin: right; transition: transform 320ms var(--cf-out);
}
.cf-links a:hover::after, .cf-links a:focus-visible::after { transform: scaleX(1); transform-origin: left; }
.cf-links a:hover, .cf-links a:focus-visible { transform: translateX(4px); }
.cf-arrow { display: inline-block; font-size: 15px; opacity: 0; transform: translate(-6px, 4px); transition: opacity 200ms ease, transform 320ms var(--cf-spring); }
.cf-links a:hover .cf-arrow, .cf-links a:focus-visible .cf-arrow { opacity: 1; transform: translate(0, 0); }
.cf-links a:focus-visible { outline: none; }

.cf-clock { display: inline-flex; font-variant-numeric: tabular-nums; }
.cf-digit { position: relative; display: inline-block; overflow: hidden; height: 1.3em; vertical-align: bottom; }
.cf-digit > span { display: block; line-height: 1.3em; }
.cf-digit .cf-roll-in { position: absolute; left: 0; top: 0; animation: cf-roll-in 460ms var(--cf-spring) both; }
.cf-digit .cf-roll-out { animation: cf-roll-out 360ms var(--cf-out) both; }
@keyframes cf-roll-in { from { transform: translateY(100%); } to { transform: translateY(0); } }
@keyframes cf-roll-out { from { transform: translateY(0); opacity: 1; } to { transform: translateY(-100%); opacity: 0; } }

.cf-paper-spot { position: absolute; left: 1360px; top: 200px; width: 68px; height: 64px; }
.cf-paper {
  display: block; width: 68px; height: 64px; padding: 0; border: 0; background: none; cursor: pointer;
  transition: transform 380ms var(--cf-spring), opacity 200ms ease;
}
.cf-paper img { display: block; width: 68px; height: 64px; filter: drop-shadow(0 4px 0 rgba(47, 47, 47, 0.12)); }
.cf-paper:focus-visible { outline: 2px dashed var(--cf-ink); outline-offset: 6px; border-radius: 50%; }
.cf-hover .cf-paper { transform: scale(1.12) rotate(-8deg); }
.cf-paper:active { transform: scale(0.92) rotate(-4deg); transition-duration: 120ms; }

.cf-tip {
  position: absolute; left: 50%; bottom: calc(100% + 14px);
  display: grid; padding: 8px 16px; border: 2px solid var(--cf-ink); border-radius: 999px;
  background: var(--cf-paper); font-size: 15px; font-weight: 600; white-space: nowrap;
  pointer-events: none; opacity: 0;
  transform: translate(-50%, 6px) scale(0.92); transform-origin: 50% 100%;
  transition: opacity 160ms ease, transform 260ms var(--cf-spring);
}
.cf-tip > span { grid-area: 1 / 1; }
.cf-tip-size { visibility: hidden; }
.cf-paper-spot.cf-hover .cf-tip { opacity: 1; transform: translate(-50%, 0) scale(1); }
.cf-caret { display: inline-block; width: 1.5px; height: 1em; margin-left: 1px; background: currentColor; transform: translateY(2px); }
.cf-typed-done .cf-caret { animation: cf-blink 1s steps(1) infinite; }
@keyframes cf-blink { 50% { opacity: 0; } }

.cf-note {
  position: absolute; left: 584.5px; top: 60px; width: 560px; height: 408px; z-index: 6;
  opacity: 0; visibility: hidden; pointer-events: none;
  filter: drop-shadow(0 22px 34px rgba(1, 9, 18, 0.28)) drop-shadow(0 2px 4px rgba(1, 9, 18, 0.18));
}
.cf-note.cf-shown { visibility: visible; pointer-events: auto; }
.cf-sheet { position: absolute; inset: 0; margin: 0; background: #fffdf6; color: var(--cf-ink); }
.cf-sheet::before {
  content: ""; position: absolute; left: 0; right: 0; top: 136px; bottom: 0; pointer-events: none;
  background: repeating-linear-gradient(to bottom, transparent 0 33px, rgba(60, 100, 150, 0.16) 33px 34px);
}
.cf-sheet::after { content: ""; position: absolute; top: 0; bottom: 0; left: 52px; width: 1.5px; background: rgba(214, 84, 84, 0.32); pointer-events: none; }
.cf-wrinkles { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 2; }
.cf-wrinkles polygon { stroke: var(--cf-ink); stroke-width: 0.8; vector-effect: non-scaling-stroke; stroke-opacity: 0.22; stroke-linejoin: round; }
.cf-ball-gone { opacity: 0 !important; pointer-events: none; }

.cf-spotlight {
  position: absolute; inset: 0; z-index: 5; pointer-events: none; opacity: 0;
  background: radial-gradient(ellipse 42% 62% at 50% 50%, rgba(1, 9, 18, 0.1), rgba(1, 9, 18, 0.6));
}
.cf-note-open .cf-spotlight { pointer-events: auto; }

.cf-note-title, .cf-note-body, .cf-field, .cf-note-hint, .cf-note-send { position: absolute; left: 72px; z-index: 1; }
.cf-note-title { top: 34px; margin: 0; font-size: 34px; line-height: 1.1; font-weight: 700; letter-spacing: -0.015em; }
.cf-note-body { top: 82px; margin: 0; font-size: 17px; line-height: 1.4; font-weight: 500; opacity: 0.62; }
.cf-field {
  right: 40px; margin: 0; padding: 0; border: 0; background: transparent; outline: none; resize: none;
  font: 500 18px/34px "DM Sans", ui-sans-serif, system-ui, sans-serif; color: var(--cf-ink);
}
.cf-field::placeholder { color: rgba(47, 47, 47, 0.4); }
.cf-field-email { top: 136px; height: 34px; }
.cf-field-msg { top: 204px; height: 102px; overflow: hidden; }
.cf-field-email:focus, .cf-field-msg:focus { caret-color: #2a6fd6; }
.cf-field.cf-bad { animation: cf-nudge 360ms ease; color: #b3261e; }
.cf-field.cf-bad::placeholder { color: rgba(179, 38, 30, 0.6); }
@keyframes cf-nudge { 20%, 60% { transform: translateX(-5px); } 40%, 80% { transform: translateX(5px); } }
.cf-note-hint { top: 340px; margin: 0; font-size: 14px; line-height: 34px; opacity: 0.5; }
.cf-note-send {
  left: auto; right: 40px; top: 334px; display: inline-flex; gap: 8px; align-items: center;
  padding: 10px 22px; border: 0; border-radius: 999px; background: var(--cf-card); color: var(--cf-paper);
  font: 600 17px/1 "DM Sans", ui-sans-serif, system-ui, sans-serif; cursor: pointer;
  transition: transform 200ms var(--cf-out), background 200ms ease;
}
.cf-note-send:hover { background: #1b2735; }
.cf-note-send:active { transform: scale(0.96); }
.cf-note-send span { transition: transform 260ms var(--cf-spring); }
.cf-note-send:hover span { transform: translateX(4px); }
.cf-note-send:focus-visible, .cf-note-close:focus-visible { outline: 2px solid #2a6fd6; outline-offset: 3px; }
.cf-note-close {
  position: absolute; right: 14px; top: 12px; z-index: 3; width: 36px; height: 36px; border-radius: 50%;
  border: 0; background: none; color: var(--cf-ink); cursor: pointer; opacity: 0.45;
  transition: opacity 160ms ease, background 160ms ease;
}
.cf-note-close:hover { opacity: 0.9; background: rgba(47, 47, 47, 0.06); }

.cf-note-title, .cf-note-body, .cf-field, .cf-note-hint, .cf-note-send { opacity: 0; translate: 0 6px; transition: opacity 150ms ease, translate 150ms ease; }
.cf-note-open .cf-note-title, .cf-note-open .cf-field, .cf-note-open .cf-note-send { opacity: 1; translate: 0 0; transition: opacity 320ms ease, translate 420ms var(--cf-out); }
.cf-note-open .cf-note-body { opacity: 0.62; translate: 0 0; transition: opacity 320ms ease, translate 420ms var(--cf-out); }
.cf-note-open .cf-note-hint { opacity: 0.5; translate: 0 0; transition: opacity 320ms ease, translate 420ms var(--cf-out); }
.cf-note-open .cf-note-title { transition-delay: 1000ms; }
.cf-note-open .cf-note-body { transition-delay: 1060ms; }
.cf-note-open .cf-field-email { transition-delay: 1120ms; }
.cf-note-open .cf-field-msg { transition-delay: 1170ms; }
.cf-note-open .cf-note-hint, .cf-note-open .cf-note-send { transition-delay: 1220ms; }

.cf-toast {
  position: absolute; left: 552px; top: 168px; z-index: 6; translate: -50% 6px; opacity: 0; pointer-events: none;
  padding: 8px 16px; border-radius: 999px; background: var(--cf-card); color: var(--cf-paper);
  font-size: 15px; font-weight: 600; white-space: nowrap; transition: opacity 220ms ease, translate 320ms var(--cf-spring);
}
.cf-toast.cf-show { opacity: 1; translate: -50% 0; }
.cf-toss { position: absolute; z-index: 7; pointer-events: none; display: block; max-width: none; }

@media (prefers-reduced-motion: reduce) {
  .cf-root *, .cf-root *::before, .cf-root *::after { transition-duration: 1ms !important; animation-duration: 1ms !important; transition-delay: 0s !important; }
}
.cf-root:not([data-ready]) *, .cf-root:not([data-ready]) *::before, .cf-root:not([data-ready]) *::after { transition: none !important; }
`;

