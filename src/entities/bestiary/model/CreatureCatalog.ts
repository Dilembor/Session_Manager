import { createContext, useContext, type ComponentType } from "react";
import { basicCreatures, type CreatureRules } from "../../../../shared/game-systems/contracts/CreatureRules.ts";
import type { MonsterData } from "./MonsterStatBlockModel.ts";

export interface CreatureCatalog {
	rules: CreatureRules;
	classic?: boolean;
	Fields?: ComponentType<{draft: MonsterData; update(next: MonsterData): void}>;
	card?: {
		data(monster: MonsterData): unknown;
		Stats: ComponentType<{data: unknown}>;
		Abilities: ComponentType<{data: unknown}>;
		Body: ComponentType<{data: unknown}>;
	};
}
export const emptyCatalog: CreatureCatalog = { rules: basicCreatures };
const Context = createContext<CreatureCatalog>(emptyCatalog);
export const CreatureCatalogProvider = Context.Provider;
export const useCreatureCatalog = () => useContext(Context);
