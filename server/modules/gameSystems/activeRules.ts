import { encounter as dnd } from "../../../shared/game-systems/systems/dnd55/encounter.ts";
import { encounter as keeper } from "../../../shared/game-systems/systems/coc7/encounter.ts";
import { workerData } from "node:worker_threads";
import { characters as investigators } from "../../../shared/game-systems/systems/coc7/characters.ts";
import { characters as adventurers } from "../../../shared/game-systems/systems/dnd55/characters.ts";

export function rulesFor(systemId: string) {
	return systemId === "coc7" ? { characterRules: investigators, encounterRules: keeper } : { characterRules: adventurers, encounterRules: dnd };
}
export const { characterRules, encounterRules } = rulesFor(workerData?.system ?? "dnd55");
