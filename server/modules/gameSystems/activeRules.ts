import { coc } from "./runtime.ts";
import { characters as investigators } from "../../../shared/game-systems/systems/coc7/characters.ts";
import { characters as adventurers } from "../../../shared/game-systems/systems/dnd55/characters.ts";

export const characterRules = coc ? investigators : adventurers;
