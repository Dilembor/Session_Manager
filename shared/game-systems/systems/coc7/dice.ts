import { standardDice, type DiceRules } from "../../contracts/DiceRules.ts";
import { isPercentile, percentile, percentileDistribution, thresholds } from "../../mechanics/percentile.ts";

export const dice: DiceRules = {
	sides: [3, ...standardDice.sides],
	initialFormula: "1d100",
	closeOnQuestion: false,
	percentile: {
		matches: isPercentile,
		distribution: percentileDistribution,
		thresholds,
		context: (skill, modifier) => ({ kind: "cocCheck", skill, modifier }),
		check(first, context, random) {
			const options = context as { kind?: string; skill?: number; modifier?: number } | null;
			if (options?.kind !== "cocCheck") return percentile(first, 50, 0, random);
			const modifier = options.modifier ?? 0;
			return percentile(first, options.skill ?? 50,
				Number.isInteger(modifier) ? Math.max(-2, Math.min(2, modifier)) : 0, random);
		},
	},
};
