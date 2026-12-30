import { keeperPanels } from "../../pages/encounter/index.js";
import { KeeperReference, DiceText, CocRollTable } from "../../widgets/rules-reference-modal/index.js";
import { creatures } from "../../../shared/game-systems/systems/coc7/creatures.ts";
import { InvestigatorCreatureFields } from "../../features/edit-monster/index.js";
import { CocMonster, CocStats, CocAbilities } from "../../widgets/monster-stat-block/index.js";
import type { MonsterData } from "../../entities/bestiary/index.js";
import { encounter } from "../../../shared/game-systems/systems/coc7/encounter.ts";
import { investigatorSheet } from "../../widgets/campaign-entity-card/index.js";
import { dice } from "../../../shared/game-systems/systems/coc7/dice.ts";
import { buildCocDemoCampaignBundle } from "../../features/campaign-create/index.js";
import "../../assets/components/CthulhuWorkspace.css";
export const ui = {
	panels: keeperPanels,
	content: { DiceText, RollTable: CocRollTable },
	reference: KeeperReference,
	dice,
	catalog: {
		rules: creatures,
		Fields: InvestigatorCreatureFields,
		card: { data: (monster: MonsterData) => monster.coc7, Stats: CocStats, Abilities: CocAbilities, Body: CocMonster },
	},
	encounter,
	characters: investigatorSheet,
	theme: { workspaceClass: "CthulhuWorkspace" },
	buildDemoCampaignBundle: buildCocDemoCampaignBundle,
};
