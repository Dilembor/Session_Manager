import { standardDice, type DiceRules } from "../../contracts/DiceRules.ts";

export const dice: DiceRules = {
	...standardDice,
	critical(rolls) {
		const d20 = rolls.filter(roll => roll.max === 20);
		if (d20.length !== 1) return;
		const value = d20[0].val;
		return value === 1 || value === 20 ? value : undefined;
	},
};
