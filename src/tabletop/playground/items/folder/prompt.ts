/** The Folder prompt: what to ask an AI for to build this piece. Loaded on the first click of the Prompt row. */
export const FOLDER_PROMPT: string = `Build an interactive file folder component: a flat, illustrated folder you can open and pull sheets out of. Use React with plain CSS transitions (no animation libraries) unless my project already uses something else.

## Look
- A light blue folder (#65b4ff) seen straight on, about 772 x 527 design px, scaled to fit its container and the viewport's height so the page never scrolls. Rounded corners (~15px), flat colour, no outlines.
- Two panels: a back panel (a plain rounded rectangle) and a front panel the same size whose top edge has a step: the left third sits ~40px lower than the rest, joined by a short rounded slope, so the back panel shows above it like a tab.
- Six paper sheets inside, ~10px radius, all the same plain paper colour (white #f8f7f4 by default) with a 1.5px outline in a dull, slightly darker shade of that colour (#dcdad3) so the sheets read apart. Each has a small tab label at its top left: a dot and a project name. The dot is light grey (ink at 20% opacity) at rest and turns solid ink (#2f2f2f) while its sheet is active (hovered, focused or pulled out). Use made-up names (e.g. "Moodboard 02", "Roadmap Q3", "Brand refresh", "Field notes", "Pitch deck", "Onboarding v4").
- No pure black or white anywhere.

## States (each part moves between poses with a 0.3-0.4s ease-out, so changing your mind mid-move retargets smoothly)
1. **Rest.** The closed folder is tilted -5deg. The sheets sit behind the front panel; two of them are slightly askew (+4deg and -4deg) so their edges peek past the top.
2. **Hover.** The folder straightens to 0deg and opens at once (with a mouse; on touch or the keyboard a tap or Enter opens it). Leaving the folder shuts it again after a ~0.2s grace, so crossing the gap while it changes shape does not flicker.
3. **Open.** The front panel folds down towards the viewer about its bottom edge: \`transform-origin: 50% 100%; transform: perspective(6000px) rotateX(-59deg)\`, so it becomes short and flares wider at the top. The six sheets step down the pocket, each ~35px lower and a little wider than the one behind it, so every tab label shows. Their lower parts stay hidden inside the pocket (clip-path on each sheet).
4. **Peek.** In the open folder, hovering (or focusing) a sheet raises it ~34px out of the pocket.
5. **Pull (click a sheet).** The sheet rises straight up until it clears the front panel completely, while the folder moves down to make room.
6. **Land.** After ~0.3s it comes down in front of the folder at full size and its contents fade in: a big title, a meta line (kind and date), a few grey skeleton text lines and a coloured block on the right.
7. **Shut.** After another ~0.3s the folder closes behind the sheet.
8. **Grow.** Then the sheet grows from where it rests to fill the whole box (24px in from its edges, ~0.45s ease-out, animating its left, top, width and height), and its contents fade in once it has grown, stacked in one column: the title, the meta line, the coloured block across the full width (taking the spare height), then the skeleton lines.
9. **Put back.** A flat round close button (x, 36px, ink at 8% opacity, no glass or shadow) at the grown sheet's top right, or Escape, shrinks it back onto the folder and runs the chain backwards: the sheet rises back over the front panel (so it never passes through it), then drops into its place in the pocket.
- Clicking the open front panel closes the folder to its tilted rest.

## Details
- Z-order: back panel, then the sheets back to front, then the front panel. A pulled sheet only moves above the front panel once it is fully clear of it, and drops back below it only from that same raised pose.
- Under the folder, one horizontal glassy pill with three labelled groups of round swatches (the selected one gets a ring):
  - **Folder:** blue (#65b4ff), lilac (#b9a2f5), mint (#7fd3bd).
  - **Paper:** white (#f8f7f4, outline #dcdad3), dull yellow (#f2e8c8, outline #d8cba3), grey (#e5e6e8, outline #c9cacd).
  - **Background:** the box behind the folder: light grey (#ebecee), banana (#fdf6d6), ink (#121213). On ink, the bar turns dark glass.
- Every sheet is a button: keyboard focus and Enter work like hover and click. Only the sheets you can currently pull are focusable.
- Under \`prefers-reduced-motion: reduce\`, every transition is instant.
`;
