import type { Express } from "express";
import type { CharacterRules } from "../../../shared/game-systems/contracts/CharacterRules.ts";
import type { EncounterRules } from "../../../shared/game-systems/contracts/EncounterRules.ts";
import type { SqliteStorage } from "../../storage.ts";

export interface ChatInstructionOptions {
	useTools?: boolean;
	responseLanguage?: unknown;
	responseTone?: string;
	rulesEdition?: string;
	commands?: string[];
	workspaceViewType?: unknown;
	needsTitle?: boolean;
	globalBasePrompt?: string;
	campaignBasePrompt?: string;
	imageBasePrompt?: string;
	simplifiedNotes?: boolean;
}

export interface ServerModule {
	normalizeCreature?(raw: Record<string, unknown>): Record<string, unknown>;
	chatTool?(tool: import("../ai/domain/chatToolContracts.ts").ChatToolDeclaration): import("../ai/domain/chatToolContracts.ts").ChatToolDeclaration;
	generationRules?: string;
	preferredSource?: string;
	chatInstructions?(options: ChatInstructionOptions): string;
	characterRules: CharacterRules;
	encounterRules: EncounterRules;
	catalog?(storage: SqliteStorage): {
		initialize(): Promise<void>;
		mount(app: Express): void;
		sources: { source: string; name: string }[];
	};
}
