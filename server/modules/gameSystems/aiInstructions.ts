import { workerData } from "node:worker_threads";
import { systems } from "../../../shared/game-systems/registry.ts";
import { buildChatSystemInstruction as dungeonInstructions } from "./systems/dnd55/chatInstructions.ts";

const instructions = new Map([["dnd55", dungeonInstructions]]);

export function buildChatSystemInstruction(options: Parameters<typeof dungeonInstructions>[0]) {
	const { manifest } = systems.require(workerData?.system ?? "dnd55");
	const build = instructions.get(manifest.id);
	if (!build) throw new Error("Assistant unavailable for " + manifest.name);
	return build(options);
}
