import { basicEncounter, type EncounterRules } from "../../../shared/game-systems/contracts/EncounterRules.ts";
import type { DiceRules } from "../../../shared/game-systems/contracts/DiceRules.ts";
import { createContext, useContext } from "react";
import type { GameSystemManifest } from "../../../shared/game-systems/contracts/GameSystem.ts";

const Context = createContext<(GameSystemManifest & { hasReference: boolean; hasCatalog: boolean }) | null>(null);
export const GameManifestProvider = Context.Provider;
export function useGameManifest() {
	const manifest = useContext(Context);
	if (!manifest) throw new Error("Missing game manifest");
	return manifest;
}

const DiceContext = createContext<DiceRules | null>(null);
export const DiceRulesProvider = DiceContext.Provider;
export function useDiceRules() {
	const rules = useContext(DiceContext);
	if (!rules) throw new Error("Missing dice rules");
	return rules;
}

const EncounterContext = createContext<EncounterRules>(basicEncounter);
export const EncounterRulesProvider = EncounterContext.Provider;
export const useEncounterRules = () => useContext(EncounterContext);
