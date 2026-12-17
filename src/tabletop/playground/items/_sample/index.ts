import Component from "./Component.tsx";
import source from "./Component.tsx?raw";
import { spec } from "./lab.ts";
import type { LabModule } from "../../lab/types.ts";

const mod: LabModule = { spec, Component, source };
export default mod;
