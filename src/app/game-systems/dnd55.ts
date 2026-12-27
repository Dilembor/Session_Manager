import { adventurerSheet } from "../../widgets/campaign-entity-card/index.js";
import { dice } from "../../../shared/game-systems/systems/dnd55/dice.ts";
import { buildDemoCampaignBundle } from "../../features/campaign-create/index.js";

export const ui = {
	dice,
	characters: adventurerSheet,
	assistant: { available: true },
	buildDemoCampaignBundle,
};
