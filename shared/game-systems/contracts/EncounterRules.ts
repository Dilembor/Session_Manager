import type { BoardMonsterLike, Resource } from "../../encounterBoard.ts";

export interface Participant extends Record<string, unknown> {
	initiative?: number | null;
}

export interface InitiativeStats {
	average: number | string;
	max: number | string;
	weightedAverage: number | string;
}

export interface EncounterRules {
	readonly automatic: boolean;
	readonly groupInitiative: boolean;
	readonly markers: boolean;
	readonly initiativeLabel?: string;
	readonly defenseLabel: string;
	order<T extends Participant>(participants: readonly T[]): T[];
	edit(p: Participant, value: number | null, ready?: boolean): Partial<Participant>;
	readOnly(p: Participant): boolean;
	roll?(p: Participant, random?: () => number): number;
	metrics?(participants: Participant[]): InitiativeStats;
	protection?(p: Participant, override?: number): number;
	damage(input: string, protection: number): string;
	resources(m: BoardMonsterLike, saved?: Resource[], hidden?: string[]): Resource[];
	readonly playerResources?: boolean;
	readonly recharge?: boolean;
	readonly firearm?: { priority(p: Participant): number | null; bonus: number };
}

export const basicEncounter: EncounterRules = {
	automatic: false,
	groupInitiative: false,
	markers: false,
	defenseLabel: "Defense",
	order: rows => [...rows],
	edit: (_, initiative) => ({ initiative }),
	readOnly: () => false,
	damage: input => input,
	resources: (_, saved) => [...(saved ?? [])],
};
