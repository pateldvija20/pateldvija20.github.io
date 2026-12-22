/**
 * The open letter's words (Dvija, 21 Dec): one letter to whoever is reading, on a white trifold, written as a letter
 * (Aleo italic), with her stickers sitting between the words the way a scrapbook letter would.
 *
 * DRAFT for Dvija to edit. Every fact comes from her résumé or the About paragraph; nothing is invented. The role she is after is
 * not written anywhere yet, so it is left as a marked gap: replace ROLE below.
 *
 * How to write it: each panel is a list of paragraphs. In a paragraph, {name} puts that sticker in the line (a name from
 * stickerManifest.json), {name:3} makes it big, three lines tall, with the words wrapping round it on the right ({name:3l} on the
 * left), and [words](link) makes a link; a link to /contact opens the coffee chat.
 */

/** The role she is looking for. TODO(Dvija): write it in, e.g. the title and kind of team. */
export const ROLE = "[the role I'm after]"

export type LetterPanel = { paras: string[]; sign?: string[] }

// The envelope's optional label (not shown: Dvija, 21 Dec, "remove the text").
export const LETTER_TO = "Open letter"
export const LETTER_SUB = "To whoever's reading"

// Her About paragraph, word for word (Dvija, 21 Dec: "use the previous about copy"; views/aboutCopy.ts), set out as a letter. Each sticker
// is chosen for the words beside it: a peace-sign hello, a phone for the designer, a tile pattern for untangling systems, the desk of
// books and notes beside her studies, the landscape beside hiking and the beach, a coffee cup for the coffee chat, a rock-on hand for
// "say hi", and a sparkle to sign off.
export const LETTER: LetterPanel[] = [
  {
    paras: [
      "Hello, internet stranger! {doodle-19}",
      "I’m Dvija. I’m a designer {doodle-5} who turns complex problems into simple, intuitive experiences. I enjoy untangling systems {tile-bloom} and finding ways to make everyday workflows work better. {desk-todo:3l}I studied computer engineering before earning my Master of Design from the University of Cincinnati, where I focused on UX design and research.",
    ],
  },
  {
    paras: [
      "{landscape:3}Outside, you’ll usually find me hiking or spending time by the beach. At home, I enjoy crafting home decor and trying to make the best coffee, matcha, and chai.",
    ],
  },
  {
    paras: ["{doodle-12:2}Say hi on X [@pateldvija20](https://x.com/pateldvija20), or over a [coffee chat](/contact) {doodle-1}."],
    sign: ["Warmly, {tile-8}", "Dvija"],
  },
]
