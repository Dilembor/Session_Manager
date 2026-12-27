import { CharacterAdapter, type CharacterRules } from "../../contracts/CharacterRules.ts";

type Adventurer = { race: string; class: string; level: string | number };
export const adapter = new CharacterAdapter<Adventurer>(["race", "class", "level"]);

export const characters: CharacterRules = {
	adapter,
	defaults(payload) {
		return {
			race: payload.race || "",
			class: payload.class || "",
			level: payload.level === "" ? "" : payload.level || 1,
		};
	},
	prepare() {},
	summary(person, levelLabel) {
		const {race, class: role, level} = adapter.read(person);
		return levelLabel
			? [race, role, level ? level + " " + levelLabel : ""].filter(Boolean).join(" · ")
			: [race, role].filter(Boolean).join(" | ").trim();
	},
	validate(person) {
		const { level } = adapter.read(person);
		return level == null || level === "" || Number.isFinite(Number(level)) ? [] : ["level"];
	},
};

export function characterLevel(person: Record<string, unknown>) {
	const { level } = adapter.read(person);
	return level === "" ? "" : Number(level || 1);
}

export const levelOptions = Array.from({ length: 20 }, (_, index) => index + 1);
