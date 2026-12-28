import { legacyLibraryId } from "../../../shared/game-systems/compatibility.ts";
import { basicEncounter } from "../../../shared/game-systems/contracts/EncounterRules.ts";
import { registrations } from "./registrations.ts";
import type { ChatInstructionOptions, ServerModule } from "./serverModule.ts";

// The legacy assistant uses the encounter rules of its own library.
const legacy = new Map<string, ServerModule>(Object.entries(registrations)).get(legacyLibraryId);
export const encounterRules = legacy?.encounterRules ?? basicEncounter;

export function buildChatSystemInstruction(options: ChatInstructionOptions) {
	if (!legacy?.chatInstructions) throw new Error("Assistant unavailable for this library");
	return legacy.chatInstructions(options);
}
