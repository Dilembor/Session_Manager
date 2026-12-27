import { createContext, useContext, type ComponentType } from "react";
import { basicCharacters, type CharacterRules } from "../../../../shared/game-systems/contracts/CharacterRules.ts";
import type { CharacterSectionProps } from "./CharacterCard.tsx";

export interface CharacterSheet {
	rules: CharacterRules;
	Fields: ComponentType<CharacterSectionProps>;
	Details: ComponentType<CharacterSectionProps & { quickCreate: boolean }>;
	quickNotes: boolean;
}

export const basicSheet: CharacterSheet = {
	rules: basicCharacters,
	Fields: () => null,
	Details: () => null,
	quickNotes: true,
};

const SheetContext = createContext<CharacterSheet>(basicSheet);
export const CharacterSheetProvider = SheetContext.Provider;
export const useCharacterSheet = () => useContext(SheetContext);
