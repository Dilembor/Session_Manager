import { CharacterAdapter, type CharacterRules } from "../../../shared/game-systems/contracts/CharacterRules.ts";
import { basicEncounter, type EncounterRules } from "../../../shared/game-systems/contracts/EncounterRules.ts";
import type { DiceRules } from "../../../shared/game-systems/contracts/DiceRules.ts";
import type { GameSystemManifest } from "../../../shared/game-systems/contracts/GameSystem.ts";

export const manifest = {
	id: "minimal",
	name: "Minimal",
	contractVersion: 1,
	version: "1.0.0",
	dataVersion: 1,
	icon: "dice",
	accentColor: "#447799",
	terminology: {
		character: "Hero",
		screen: "Screen",
		facilitator: "Guide",
	},
} as const satisfies GameSystemManifest;

export const dice: DiceRules = { sides: [6], initialFormula: "2d6", closeOnQuestion: false };
export const attributes = ["might", "focus", "heart"] as const;
const adapter = new CharacterAdapter<Record<typeof attributes[number], number>>(attributes);
export const characterRules: CharacterRules = {
	adapter,
	defaults: () => ({ might: 1, focus: 1, heart: 1 }),
	prepare(person) {
		for (const field of ["level", "class", "race", "spells"]) delete person[field];
	},
	summary(person) {
		const values = adapter.read(person);
		return attributes.map(field => field + " " + (values[field] ?? 1)).join(" · ");
	},
	validate(person) {
		const values = adapter.read(person);
		return attributes.filter(key => {
			const value = values[key];
			return value !== undefined && (!Number.isInteger(value) || value < 0 || value > 6);
		});
	},
};

export const encounterRules: EncounterRules = {
	...basicEncounter,
	automatic: true,
	playerResources: true,
	initiativeLabel: "Delay",
	order: rows => [...rows].sort((a, b) => (a.initiative ?? Infinity) - (b.initiative ?? Infinity)),
	resources: (_, saved = [], hidden = []) => {
		if (hidden.includes("Momentum") || saved.some(item => item.name === "Momentum")) return [...saved];
		return [...saved, { name: "Momentum", max: 3, left: 3, reset: "Round" }];
	},
};
export const serverModule = { characterRules, encounterRules };
