import type { percentile, isPercentile, percentileDistribution, thresholds } from "../mechanics/percentile.ts";

export interface DiceRules {
	readonly sides: readonly number[];
	readonly initialFormula: string;
	readonly closeOnQuestion: boolean;
	readonly critical?: (rolls: readonly { val: number; max: number }[]) => number | undefined;
	readonly percentile?: {
		matches: typeof isPercentile;
		distribution: typeof percentileDistribution;
		thresholds: typeof thresholds;
		check(first: number, context: unknown, random?: () => number): ReturnType<typeof percentile>;
		context(skill: number, modifier: number): unknown;
	};
}

export const standardDice: DiceRules = {
	sides: [4, 6, 8, 10, 12, 20, 100],
	initialFormula: "",
	closeOnQuestion: true,
};
