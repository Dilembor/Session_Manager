import { createContext, useContext } from "react";
import type { GameSystemManifest } from "../../../shared/game-systems/contracts/GameSystem.ts";

const Context = createContext<GameSystemManifest | null>(null);
export const GameManifestProvider = Context.Provider;
export function useGameManifest() {
	const manifest = useContext(Context);
	if (!manifest) throw new Error("Missing game manifest");
	return manifest;
}
