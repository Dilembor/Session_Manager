import { normalizeCreature, chatTool } from "./systems/coc7/assistant.ts";
import { keeperChat, keeperRules } from "./systems/coc7/chatInstructions.ts";
import { buildChatSystemInstruction } from "./systems/dnd55/chatInstructions.ts";
import { encounter as dnd } from "../../../shared/game-systems/systems/dnd55/encounter.ts";
import { encounter as keeper } from "../../../shared/game-systems/systems/coc7/encounter.ts";
import { characters as investigators } from "../../../shared/game-systems/systems/coc7/characters.ts";
import { characters as adventurers } from "../../../shared/game-systems/systems/dnd55/characters.ts";

import { createCocCatalog } from "./catalog.ts";
import type { SystemId } from "../../../shared/game-systems/registry.ts";
import type { ServerModule } from "./serverModule.ts";

export const registrations: Record<SystemId, ServerModule> = {
	dnd55: { chatInstructions: buildChatSystemInstruction, characterRules: adventurers, encounterRules: dnd },
	coc7: { normalizeCreature, chatTool, chatInstructions: keeperChat, generationRules: keeperRules, preferredSource: "COC7", characterRules: investigators, encounterRules: keeper, catalog: createCocCatalog },
};
