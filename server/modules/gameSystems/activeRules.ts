import { encounter as dnd } from "../../../shared/game-systems/systems/dnd55/encounter.ts";
import { encounter as keeper } from "../../../shared/game-systems/systems/coc7/encounter.ts";
import { coc } from "./runtime.ts";
import { characters as investigators } from "../../../shared/game-systems/systems/coc7/characters.ts";
import { characters as adventurers } from "../../../shared/game-systems/systems/dnd55/characters.ts";

export const characterRules = coc ? investigators : adventurers;
export const encounterRules = coc ? keeper : dnd;
