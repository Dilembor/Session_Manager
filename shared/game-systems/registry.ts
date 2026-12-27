import { GameSystemRegistry } from "./contracts/GameSystemRegistry.ts";
import { manifest as dnd55 } from "./systems/dnd55/manifest.ts";
import { manifest as coc7 } from "./systems/coc7/manifest.ts";

export const systems = new GameSystemRegistry([{ manifest: dnd55 }, { manifest: coc7 }] as const);
export type SystemId = ReturnType<typeof systems.require>["manifest"]["id"];
