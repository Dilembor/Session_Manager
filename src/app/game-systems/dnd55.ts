import { DungeonReference } from "../../widgets/rules-reference-modal/index.js";
import { creatures } from "../../../shared/game-systems/systems/dnd55/creatures.ts";
import { encounter } from "../../../shared/game-systems/systems/dnd55/encounter.ts";
import { adventurerSheet } from "../../widgets/campaign-entity-card/index.js";
import { dice } from "../../../shared/game-systems/systems/dnd55/dice.ts";
import { buildDemoCampaignBundle } from "../../features/campaign-create/index.js";

const boardTabs = {
	Bestiary: "bestiary",
	Spells: "spells",
	Conditions: "conditions",
	Skills: "skills",
	Senses: "senses",
	Diseases: "diseases",
	"Variant Rules": "variantrules",
} as const;

export const ui = {
	boardTabs,
	reference: DungeonReference,
	dice,
	catalog: { rules: creatures, classic: true },
	encounter,
	characters: adventurerSheet,
	buildDemoCampaignBundle,
};
