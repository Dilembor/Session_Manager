import { encounter } from "../../../shared/game-systems/systems/coc7/encounter.ts";
import { investigatorSheet } from "../../widgets/campaign-entity-card/index.js";
import { dice } from "../../../shared/game-systems/systems/coc7/dice.ts";
export const ui = {
	dice,
	encounter,
	characters: investigatorSheet,
	theme: { workspaceClass: "CthulhuWorkspace", accentAttribute: "data-coc-accent" },
};
