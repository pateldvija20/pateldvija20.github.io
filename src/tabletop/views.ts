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

/** The HTML views, loaded on demand. Later tasks replace the stub files. */
export const VIEWS: Record<"work" | "case" | "playground" | "writing" | "about" | "resume" | "chat", Loader> = {
  work: () => import("./views/WorkSpread.tsx"),
  case: () => import("./views/CaseReader.tsx"),
  playground: () => import("./views/PlaygroundView.tsx"),
  writing: () => import("./views/WritingSpread.tsx"),
  about: () => import("./views/AboutSpread.tsx"),
  resume: () => import("./views/ResumeViewer.tsx"),
  chat: () => import("./views/ChatPanel.tsx"),
};
