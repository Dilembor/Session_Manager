export type Person = Record<string, unknown>;

export interface CharacterRules {
	adapter?: { read(person: Person): Person; write(person: Person, patch: Person): Person };
	defaults(payload: Person): Person;
	prepare(person: Person): void;
	summary(person: Person, levelLabel?: string): string;
	validate(person: Person): string[];
}

export class CharacterAdapter<T extends Person> {
	readonly #fields: readonly (keyof T & string)[];

	constructor(fields: readonly (keyof T & string)[]) {
		this.#fields = fields;
	}

	read(record: Person): Partial<T> {
		const nested = record.systemData;
		const data = nested && typeof nested === "object" && !Array.isArray(nested)
			? { ...record, ...nested } : record;
		return Object.fromEntries(this.#fields.filter(key => Object.hasOwn(data, key))
			.map(key => [key, data[key]])) as Partial<T>;
	}

	write(record: Person, patch: Partial<T>): Person {
		const nested = record.systemData;
		const changes = Object.fromEntries(this.#fields.filter(key => Object.hasOwn(patch, key))
			.map(key => [key, patch[key]]));
		return nested && typeof nested === "object" && !Array.isArray(nested)
			? { ...record, systemData: { ...nested, ...changes } }
			: { ...record, ...changes };
	}
}

export const basicCharacters: CharacterRules = {
	defaults: () => ({}),
	prepare() {},
	summary: () => "",
	validate: () => [],
};
