/** What the Playground and the contact chat show. */

/** Tiles for the Playground grid. */
export type Piece = { id: string; title: string; kind: "Illustration" | "Experiments" | "Notes"; tags: string[]; /** Width over height of the tile. */ ratio: number; tint: string; /** An interactive piece (shipped as something you can use): shown with a badge, and usable once expanded. */ interactive?: boolean };
const T = ["#F2D6C9", "#D7E3D2", "#D9DCF0", "#F4E3B8", "#E6D3EA", "#CFE4EA", "#F0CFD4", "#DDE5C4"];
const mk = (kind: Piece["kind"], list: [string, string[], number, boolean?][]): Piece[] =>
  list.map(([title, tags, ratio, interactive], i) => ({ id: `${kind}-${i}`.toLowerCase(), title, kind, tags, ratio, tint: T[(i + kind.length) % T.length], interactive }));
/** Placeholder pieces for the Playground until the real ones arrive. */
export const PLAYGROUND_PIECES: Piece[] = [
  ...mk("Illustration", [
    ["Piece one", ["portrait", "bold"], 0.78],
    ["Piece two", ["linework"], 1],
    ["Piece three", ["cover", "colour"], 0.72],
    ["Piece four", ["scene"], 1.3],
    ["Piece five", ["character"], 0.85],
    ["Piece six", ["pattern", "bold"], 1],
  ]),
  ...mk("Experiments", [
    ["Experiment one", ["motion", "play"], 1.15, true],
    ["Experiment two", ["type"], 0.8],
    ["Experiment three", ["3d", "play"], 1, true],
    ["Experiment four", ["interaction"], 0.7, true],
    ["Experiment five", ["shader"], 1.25],
  ]),
  ...mk("Notes", [
    ["Note one", ["thinking"], 0.9],
    ["Note two", ["process", "writing"], 1.1],
    ["Note three", ["craft"], 0.75],
    ["Note four", ["thinking", "design"], 1],
    ["Note five", ["sketch"], 1.2],
  ]),
];

/** The contact chat's links. Email opens the form (see ChatPanel); its own address is MAIL_TO. */
export const CONTACT_LINKS: { label: string; href: string | null }[] = [
  { label: "GitHub", href: "https://github.com/pateldvija20" },
  { label: "X", href: "https://x.com/pateldvija20" },
  { label: "LinkedIn", href: "https://www.linkedin.com/in/pateldvija/" },
  { label: "Email", href: null },
  { label: "R\u00e9sum\u00e9", href: "/Dvija_Patel_Resume.pdf" },
];
/** The coffee-chat booking link (Calendly): not set up yet, so the chat panel shows it as coming soon. */
export const CALENDLY_URL: string | null = null;
/** Where "open my mail app" goes (the address the contact API already delivers to). */
export const MAIL_TO = "pateldvija20@gmail.com";
