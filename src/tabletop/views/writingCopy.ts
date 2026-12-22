/**
 * The Writing spread's index (Dvija, 16 Dec), from the Figma "index page" (269:45600): one row per piece (potential topics for now; the three written pieces were removed, Dvija 16 Dec), a small kind and
 * year on the left, the title on the right. A row with an `href` becomes a link that opens in a new tab; without one it is
 * plain text, so a piece can be listed before it is published.
 */
export type WritingEntry = {
  /** The small label before the title, e.g. "Essay" (no year: Dvija, 21 Dec). */
  kind: string;
  title: string;
  /** Where the piece lives. Left out, the row is not a link. */
  href?: string;
};

export const WRITING: WritingEntry[] = [
  // Potential topics (Dvija, 16 Dec): listed before they are written, so no links yet. Job Desk gets an essay of its own.
  { kind: "Essay", title: "Job Desk: automating my own job hunt." },
  { kind: "Essay", title: "Building my portfolio as a desk." },
  { kind: "Essay", title: "Designing for clinical trial teams." },
  { kind: "Essay", title: "Prototyping in code, not frames." },
  { kind: "Essay", title: "What untangling systems taught me." },
];
