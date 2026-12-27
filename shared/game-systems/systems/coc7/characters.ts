import { CharacterAdapter, type CharacterRules } from "../../contracts/CharacterRules.ts";

const numeric = ["age", "dex", "hp", "san", "luck"] as const;
type Investigator = Record<typeof numeric[number], number | null> &
	Record<"occupation" | "keySkills" | "injuries" | "mental" | "spells", string>;
export const adapter = new CharacterAdapter<Investigator>([
	...numeric, "occupation", "keySkills", "injuries", "mental", "spells",
]);

export const characters: CharacterRules = {
	adapter,
	defaults: () => ({}),
	prepare(person) {
		// Older clients may still submit adventurer defaults.
		delete person.race;
		delete person.class;
		delete person.level;
	},
	summary(person) {
		const data = adapter.read(person);
		return [data.occupation, ...(["dex", "hp", "san", "luck"] as const).map(key =>
			data[key] == null ? "" : key.toUpperCase() + " " + data[key]
		)].filter(Boolean).join(" · ");
	},
	validate(person) {
		const data = adapter.read(person);
		return numeric.filter(key => {
			const value = data[key];
			return value != null && (!Number.isInteger(value) || value < 0);
		});
	},
};
