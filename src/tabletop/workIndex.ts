/**
 * The six rows of the Work index, in the order sketched. Pure: the slugs and
 * `available` flags mirror caseStudy/projects.ts (checked against it,
 * as text, by tests/tabletop/workIndex.test.ts). A row is available when
 * projects.ts has an entry for its slug that is not `wip`.
 *
 * `tag` is the text of the small outlined pill beside the title (the project's type or client).
 * `band` is the pastel the row takes while hovered or focused (anacuna.com style: soft, never white or black).
 * `emoji` is the stand-in for anacuna's illustration, which pops up from behind the row.
 */
export type WorkRow = {
  n: number;
  slug: string;
  title: string;
  available: boolean;
  tag: string;
  band: string;
  emoji: string;
};

export const WORK_ROWS: WorkRow[] = [
  { n: 1, slug: "bind-desk", title: "Bind Desk", available: true, tag: "B2B insurance SaaS", band: "#FFD9E6", emoji: "🗂️" },
  // No entry in projects.ts yet.
  { n: 2, slug: "clinical-trial-navigator", title: "Clinical Trial Navigator", available: false, tag: "Health", band: "#D9ECFF", emoji: "🧪" },
  { n: 3, slug: "billy-and-buddy", title: "Billy & Buddy", available: true, tag: "Financial education", band: "#FFEBC2", emoji: "🐷" },
  { n: 4, slug: "greenera", title: "Greenera", available: true, tag: "E-commerce", band: "#D7F0CF", emoji: "🌱" },
  // No entry in projects.ts yet.
  { n: 5, slug: "invt-rsxp", title: "INVT RSXP", available: false, tag: "Events", band: "#E6DCFA", emoji: "🎟️" },
  // In projects.ts but `wip: true`.
  { n: 6, slug: "nearby", title: "Nearby", available: false, tag: "Mobile app", band: "#CFF1EC", emoji: "📍" },
];

export function rowBySlug(slug: string): WorkRow | undefined {
  return WORK_ROWS.find((r) => r.slug === slug);
}
