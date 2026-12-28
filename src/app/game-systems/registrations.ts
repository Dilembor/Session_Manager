import type { SystemId } from "../../../shared/game-systems/registry.ts";
import type { GameUI } from "./GameSystemProvider.tsx";

export const loaders: Record<SystemId, () => Promise<{ui: GameUI}>> = {
	dnd55: () => import("./dnd55.ts"),
	coc7: () => import("./coc7.ts"),
};
