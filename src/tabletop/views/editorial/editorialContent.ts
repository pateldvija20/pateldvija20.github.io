/**
 * Every word and colour on the Bind Desk editorial spread, in one place so the final copy is a swap of this object. The left page's
 * body is placeholder text (the Figma design uses a general workplace policy); the right page's words are the project's own.
 * Sizes are in the Figma frame's px (a page is PAGE_W x PAGE_H there); the spread scales them to the book.
 */

/** The family is a variable so the real face is one edit in editorial.css; the stack falls back to a typewriter-like monospace until it is added. */
export const TYPE = {
  family: "var(--ed-font)",
  /** The real face's size and line height in frame px (line height 150%). */
  size: 24,
  lineHeight: 36,
  /** While the real face is not loaded the fallback is drawn smaller so its advance is close to the face's (about 0.49 em). */
  fallbackSize: 19.6,
  face: "Truetypewriter PolyglOTT",
} as const;

import { DARK_PAPER, EDITORIAL_LIGHT } from "../../paper.ts";

/** The left page's paper from Dvija's Figma (9 Dec): near-black. */
export const PAPER = DARK_PAPER;
/** The right page's paper: a light warm grey (the grain makes it read about #E4E0DC). */
export const PAPER_RIGHT = EDITORIAL_LIGHT;
/** The left page's body text, lightened (blend "lighten") onto the near-black paper. */
export const BODY_INK = "#514A45";
/** The right page's words (meta, title, description, CTA): near-black, blend normal. */
export const RIGHT_INK = "#0B0806";
/** The phone's single page is the light paper, so its body text is a readable warm grey (about 5.4:1 on #F5F5F5, less the grain). */
export const SHEET_BODY_INK = "#6B635D";
/** The stamps' ink (ring, stars and word), multiplied onto whatever is under. */
export const STAMP_INK = "#C13B2F";

/** The Figma frame of one page. */
export const PAGE_W = 864;
export const PAGE_H = 1117;

export const EDITORIAL = {
  slug: "bind-desk",
  /** The case-study image: where it starts (on the left page), and its size. It stays on the left page, INSET from the spine and the page's edges. */
  image: { src: "/assets/projects/bind-desk/bind-desk.jpg", alt: "Bind Desk home screen: this week's applications that need attention", x: 240, y: 700, w: 576, h: 360, radius: 12 },
  /** The picture keeps this far (a share of the page's width) from the spine and the page's edges. */
  inset: 0.02,
  /** Space kept between the image and any text. */
  gap: 22,
  /** Words that may be set on a line next to the image need at least this many characters of room. */
  minSpanChars: 6,
  body: {
    /** The left page's text: one long column that runs off the top and bottom of the page. */
    top: -6,
    paragraphs: [
      "discussion, collaboration, and established escalation procedures. Employees are encouraged to share relevant information, support colleagues, and contribute to an environment that values continuous learning and improvement. Policy Compliance and Accountability All employees are responsible for understanding and following the policies, procedures, and guidelines applicable to their roles. Failure to comply with established requirements may result in corrective action, depending on the nature, severity, and frequency of the violation. Concerns regarding potential policy violations should be raised through the appropriate reporting channels without fear of retaliation. Review and Updates This policy will be reviewed periodically to ensure that it remains relevant, effective, and consistent with organizational needs and applicable requirements. The organization reserves the right to revise or update its policies when necessary. Employees will be informed of significant changes and are responsible for familiarizing themselves with the latest version. By following these guidelines, every individual contributes to a workplace built on trust, responsibility, mutual respect, and shared commitment to organizational excellence. General Workplace Policy Purpose and Scope This policy establishes a consistent framework for maintaining a professional, respectful, safe, and productive working environment. It outlines the expectations, responsibilities, and standards of conduct applicable to all employees, contractors, management personnel, and other individuals representing the organization. The objective is to encourage accountability, transparency, collaboration, and integrity while ensuring that organizational operations remain aligned with the values and business objectives. Professional Conduct All individuals are expected to demonstrate professionalism, honesty, and respect in their daily interactions. Employees should treat colleagues fairly, respect differences, and contribute to a positive workplace. Discrimination, harassment, or any form of inappropriate conduct will not be tolerated. Every employee shares responsibility for creating an inclusive environment where employees feel comfortable expressing ideas, raising concerns, and participating in discussions. Health and Safety The organization is committed to providing a safe and healthy workplace. Employees must follow posted safety instructions, report hazards or injuries without delay, and cooperate with inspections and drills. Equipment should be used only for its intended purpose and only by people trained to use it. Managers are responsible for removing unsafe conditions promptly and for documenting corrective steps taken. Confidential Information Employees may have access to confidential records, client files, financial data, and proprietary methods. Such information must be used solely for authorized business purposes, stored in approved systems, and shared only with those who have a legitimate need to know. This duty continues after employment ends. Any suspected loss or disclosure of confidential material must be reported to a supervisor immediately. Use of Company Resources Company property, including computers, email, software, networks, and supplies, is provided to support the work of the organization. Limited personal use is acceptable when it does not interfere with duties, create cost, or violate any other policy. Users should not expect privacy in systems owned by the organization, which may be monitored to protect security and ensure compliance. Attendance and Working Hours Regular attendance and punctuality are essential to the smooth running of every team. Employees are expected to arrive ready to work at scheduled times and to notify their supervisor as early as possible when delayed or absent. Requests for leave should be submitted in advance wherever practicable and will be considered in light of operational needs. Conflicts of Interest Employees must avoid situations in which personal interests could influence, or appear to influence, business decisions. Outside employment, financial interests, and close personal relationships that may create a conflict should be disclosed in writing so that they can be reviewed and managed appropriately. Gifts and Hospitality Modest gifts and ordinary hospitality may be accepted when they are infrequent, openly given, and not intended to affect a decision. Anything of significant value must be declined or reported. Payments or favors offered in return for business are never acceptable under any circumstances. Reporting and Investigation Concerns about conduct may be raised with a supervisor, a member of the human resources team, or through the confidential reporting line. Each report will be reviewed fairly and promptly, and those involved will be treated with dignity. Retaliation against anyone who raises a concern in good faith is a serious violation. Training and Development The organization supports continuing education and expects employees to complete required training on time. Managers should discuss development goals during regular reviews and provide opportunities for growth that match both individual interests and the needs of the business. Closing Statement This policy applies equally to every level of the organization and forms part of the terms under which people work together. Questions about its meaning or application should be directed to the human resources team, who will provide guidance and clarification as needed.",
    ],
  },
  /** The right page: its column in the frame, then each block's design top (frame y). Later blocks push down when text flows around the image. */
  right: {
    x: 108,
    w: 649,
    meta: { top: 191, items: [{ text: "Bind Desk", x: 0 }, { text: "SEPT 2026", x: 230 }, { text: "B2B Insurance SAAS", x: 457 }] },
    title: { top: 267, text: "Simplifying Document Collection and Verification for Commercial Insurance" },
    description: { top: 738, text: "Dashboard Design to brings document collection, discrepancy detection, broker follow-ups, and policy verification into one workflow." },
    cta: { top: 886, text: "Read Case-study →", label: "Read Case-study" },
  },
  /** Decorative stamps (centre-less: x, y is the stamp's top-left in the frame, as Figma places it; the left page's x is page-local, the right page's likewise). */
  stamps: {
    left: [
      { word: "APPROVED", x: 529, y: -125, rot: 12.8 },
      { word: "APPROVED", x: 680, y: 862, rot: 12.8 },
      { word: "REJECTED", x: -73, y: 379, rot: 0 },
    ],
    right: [
      { word: "DENIED", x: 736, y: 785, rot: 20.2 },
      { word: "REJECTED", x: -95, y: 212, rot: 0 },
    ],
  },
  /** The phone's single page: the right page's blocks first, then the body. */
  narrow: { size: 14, imageShare: 0.62, minSpanChars: 9 },
} as const;
