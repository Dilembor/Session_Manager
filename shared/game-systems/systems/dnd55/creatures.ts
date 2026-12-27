import { basicCreatures, type CreatureRules } from "../../contracts/CreatureRules.ts";

export const creatures: CreatureRules = {
	...basicCreatures,
	metric: "CR",
	metricTitle: "Challenge Rating",
	sortTitle: "Sort by CR (Challenge Rating)",
};
