import { basicSheet, type CharacterSheet } from "../../../src/widgets/campaign-entity-card/index.js";
import type { GameUI } from "../../../src/app/game-systems/GameSystemProvider.tsx";
import { attributes, dice, characterRules, encounterRules } from "./minimal.ts";

const characters: CharacterSheet = {
	...basicSheet,
	rules: characterRules,
	Fields({ character, updateField }) {
		const values = characterRules.adapter?.read(character) ?? {};
		return <>{attributes.map(field => <label key={field}>
			{field}
			<input type="number" min={0} max={6} value={Number(values[field] ?? 1)}
				onChange={event => updateField(field, Number(event.target.value))} />
		</label>)}</>;
	},
};

export const ui = { characters, dice, encounter: encounterRules } satisfies GameUI;
