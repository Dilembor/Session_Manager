import type { BoardMonsterLike, Resource } from "../../../encounterBoard.ts";

export function resources(
	m: BoardMonsterLike,
	saved?: Resource[],
	hidden: string[] = [],
): Resource[] {
	const rows = [...(saved ?? [])];
	function add(row: Resource) {
		if (
			hidden.includes(row.name) ||
			rows.some((x) => x.source === row.name || x.name === row.name)
		)
			return;
		rows.push({ ...row, source: row.name });
	}
	if (!saved && Array.isArray(m.legendary) && m.legendary.length) {
		const max = Number(m.legendaryActions || m.legendary_actions_count || 3);
		add({ name: "Legendary Actions", max, left: max, reset: "DM" });
	}
	for (const group of [
		m.trait,
		m.traits,
		m.special_abilities,
		m.action,
		m.actions,
		m.bonus,
		m.reaction,
		m.legendary,
		m.mythic,
		m.spellcasting,
	]) {
		if (!Array.isArray(group)) continue;
		for (const entry of group) {
			const label = String((entry as { name?: unknown } | null)?.name ?? "");
			const match = label.match(
				/\{@recharge(?:\s+([1-6]))?(?:\|m)?\s*\}|\(\s*recharge(?:\s+([1-6])[^)]*)?\)/i,
			);
			if (match) {
				let name = label.slice(0, match.index).trim();
				const openCount = (name.match(/\(/g) ?? []).length;
				const closeCount = (name.match(/\)/g) ?? []).length;
				if (openCount > closeCount) {
					name = `${name.replace(/[;,]\s*$/, "").trim()})`;
				}
				if (name) {
					add({
						name,
						max: 1,
						left: 1,
						reset: "Recharge",
						threshold: Number(match[1] ?? match[2] ?? 6),
					});
				}
			} else if (!saved && /^legendary resistance\b/i.test(label)) {
				const max = Number(label.match(/(\d+)\s*\/\s*day/i)?.[1] ?? 3);
				add({ name: "Legendary Resistance", max, left: max, reset: "Manual" });
			}
		}
	}
	return rows;
}
