/**
 * The About book's words: Dvija's paragraph, set on the right page (aboutPage.ts). Her photo is on the left page now (the polaroid
 * in the Figma frame, 16 Dec), so the paragraph is words only.
 *
 * `[[...]]` marks the link to the coffee chat, `[[x:...]]` the X profile.
 */

// No emoji (Dvija, 16 Dec): the paragraph is words only. A `{name}` here would drop one back in.
export const ABOUT_INLINE: Record<string, { ch: string }> = {}

/** Words in [[…]] open the contact chat (the coffee cup), not another site. */
export const ABOUT_LINK_PATH = "/contact"
/** Words in [[x:…]] open Dvija's X profile in a new tab (Dvija, 15 Dec). */
export const ABOUT_X_URL = "https://x.com/pateldvija20"
export type AboutLink = "chat" | "x"

// Trimmed 16 Dec (Dvija): no storytelling line, no bolt, no 3D-printing or baking, and a one-line close.
export const ABOUT_PARAGRAPH =
  "Hello, internet stranger! I’m Dvija. I’m a designer who turns complex problems into simple, intuitive experiences. " +
  "I enjoy untangling systems and finding ways to make everyday workflows work better. I studied computer engineering " +
  "before earning my Master of Design from the University of Cincinnati, where I focused on UX design and research. " +
  "Outside, you’ll usually find me hiking or spending time by the beach. At home, I enjoy crafting home decor " +
  "and trying to make the best coffee, matcha, and chai. Say hi on X [[x:@pateldvija20]], or over a [[coffee chat]]."

/** The paragraph as plain words for screen readers (pictures dropped), cut into plain runs and links. */
export function aboutPlain(): { text: string; link?: AboutLink }[] {
  const text = ABOUT_PARAGRAPH.replace(/\s*\{\w+\}/g, "").replace(/\s+/g, " ").trim()
  return text
    .split(/(\[\[.*?\]\])/)
    .filter(Boolean)
    .map((part) => {
      const m = /^\[\[(x:)?(.*)\]\]$/.exec(part)
      return m ? { text: m[2], link: m[1] ? "x" : "chat" } : { text: part }
    })
}
