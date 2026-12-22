import type { ComponentType } from "react";
import type { Frame } from "./deskSpace.ts";
import type { DeskAction, DeskView } from "./deskState.ts";

export type ViewProps = {
  shown: boolean;
  dispatch: (a: DeskAction) => void;
  view: DeskView;
  frame: Frame;
};

type Loader = () => Promise<{ default: ComponentType<ViewProps> }>;

type Key = "work" | "case" | "playground" | "writing" | "about" | "resume" | "chat" | "letter";

/** Each view's component once its module has loaded (by the idle preload or a first visit), so it can render at once. */
const loaded: Partial<Record<Key, ComponentType<ViewProps>>> = {};
export const loadedView = (k: Key) => loaded[k];
const track =
  (k: Key, load: Loader): Loader =>
  () =>
    load().then((m) => {
      loaded[k] = m.default;
      return m;
    });

/** The HTML views, loaded on demand. */
export const VIEWS: Record<Key, Loader> = {
  work: track("work", () => import("./views/WorkSpread.tsx")),
  case: track("case", () => import("./views/CaseReader.tsx")),
  playground: track("playground", () => import("./views/PlaygroundView.tsx")),
  writing: track("writing", () => import("./views/WritingSpread.tsx")),
  about: track("about", () => import("./views/AboutSpread.tsx")),
  resume: track("resume", () => import("./views/ResumeViewer.tsx")),
  chat: track("chat", () => import("./views/ChatPanel.tsx")),
  letter: track("letter", () => import("./letter/LetterView.tsx")),
};
