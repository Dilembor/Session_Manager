import { AsyncLocalStorage } from "node:async_hooks";
import storage, { type SqliteStorage } from "../../storage.ts";
import { legacyLibraryId } from "../../../shared/game-systems/compatibility.ts";
import { registrations } from "./registrations.ts";
import type { ChatInstructionOptions, ServerModule } from "./serverModule.ts";

export interface AssistantScope {
	storage: SqliteStorage;
	module: ServerModule;
	name: string;
}

// Queue callbacks, previews and journal recovery must follow the originating request.
const active = new AsyncLocalStorage<AssistantScope>();
const legacy = new Map<string, ServerModule>(Object.entries(registrations)).get(legacyLibraryId);
export function withAssistant<T>(scope: AssistantScope, run: () => T) {
	return active.run(scope, run);
}
export function aiStorage() {
	return active.getStore()?.storage ?? storage;
}
export function assistantModule() {
	return active.getStore()?.module ?? legacy;
}
export function assistantName() {
	return active.getStore()?.name ?? "D&D";
}
export function buildChatSystemInstruction(options: ChatInstructionOptions) {
	const module = assistantModule();
	if (!module?.chatInstructions) throw new Error("Assistant unavailable for this library");
	return module.chatInstructions(options);
}
