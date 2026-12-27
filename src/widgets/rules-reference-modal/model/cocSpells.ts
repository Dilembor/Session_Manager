export type GrimoireSpell = {
	name: string;
	page: number;
	cost: string;
	time: string;
	mp: number | null;
	// Sort key only. Rounds precede minutes, then hours and days.
	duration: number | null;
	description: string;
	parent?: string;
};

export function spellRows(spells: GrimoireSpell[] = []) {
	return spells.map(spell => ({
		tab: "spells",
		name: spell.name,
		short: spell.cost + " · " + spell.time,
		en: spell.description,
		uk: spell.description,
		spell,
	}));
}

export function compareSpells(a: GrimoireSpell, b: GrimoireSpell, sort: string) {
	const key = sort.startsWith("mp") ? "mp" : "duration";
	const left = a[key], right = b[key];
	if (sort !== "name") {
		if (left === null || right === null) {
			if (left !== right) return left === null ? 1 : -1;
		} else if (left !== right) {
			return (left - right) * (sort.endsWith("Desc") ? -1 : 1);
		}
	}
	return a.name.localeCompare(b.name, "en");
}
