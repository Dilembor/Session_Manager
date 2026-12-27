export type Creature = Record<string, unknown>;
export interface CreatureRules {
	metric: string;
	metricTitle: string;
	sortTitle: string;
	value?(record: Creature): number;
	sourceOptions(source: string): string[];
	section(record: Creature): string | undefined;
	label(source: string): string | undefined;
	init(record: Creature): Creature;
	valid(record: Creature): boolean;
	setToken(record: Creature, imageUrl: string | null): Creature;
	preserveEmptyToken: boolean;
}

export const basicCreatures: CreatureRules = {
	metric: "", metricTitle: "", sortTitle: "",
	sourceOptions: source => [source],
	section: () => undefined,
	label: () => undefined,
	init: record => record,
	valid: () => true,
	setToken: (record, imageUrl) => ({ ...record, imageUrl }),
	preserveEmptyToken: false,
};
