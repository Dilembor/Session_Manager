import { createReferenceRepository } from "../../reference/infrastructure/referenceRepository.ts";
import type { SqliteStorage } from "../../../storage.ts";

export interface SearchSpellsInput {
	query?: string;
	minLevel?: number;
	maxLevel?: number;
	school?: string;
	className?: string;
	source?: string;
	concentration?: boolean;
	limit?: number;
	offset?: number;
}

export interface GetSpellInput {
	name: string;
	source?: string;
}

export interface SearchSpellsResult {
	total: number;
	returned: number;
	offset: number;
	hasMore: boolean;
	preferredSource?: string;
	spells: Record<string, unknown>[];
}

export interface GetSpellResult {
	found: boolean;
	spell?: Record<string, unknown>;
	otherSources?: string[];
	error?: string;
}

type SpellRecord = Record<string, unknown>;

const DEFAULT_LIMIT = 25;
const MAX_LIMIT = 50;

const SCHOOL_BY_NAME: Readonly<Record<string, string>> = Object.freeze({
	a: "A",
	abjuration: "A",
	c: "C",
	conjuration: "C",
	d: "D",
	divination: "D",
	e: "E",
	enchantment: "E",
	i: "I",
	illusion: "I",
	n: "N",
	necromancy: "N",
	t: "T",
	transmutation: "T",
	v: "V",
	evocation: "V",
});

export function normalizeSpellSchool(school: unknown): string {
	const raw = String(school ?? "").trim().toLowerCase();
	if (!raw) return "";
	return SCHOOL_BY_NAME[raw] || raw.toUpperCase();
}

function resolvePreferredSpellSource(options?: {
	rulesEdition?: string;
	isCoc?: boolean;
}): string | undefined {
	if (options?.isCoc) return undefined;
	return options?.rulesEdition === "5e" ? "PHB" : "XPHB";
}

function clampLimit(limit: unknown): number {
	if (typeof limit !== "number" || !Number.isFinite(limit)) return DEFAULT_LIMIT;
	return Math.max(1, Math.min(MAX_LIMIT, Math.trunc(limit)));
}

function clampOffset(offset: unknown): number {
	if (typeof offset !== "number" || !Number.isFinite(offset)) return 0;
	return Math.max(0, Math.trunc(offset));
}

function flattenEntriesText(entries: unknown): string {
	if (typeof entries === "string") return entries;
	if (!Array.isArray(entries)) return "";
	const parts: string[] = [];
	for (const item of entries) {
		if (typeof item === "string") {
			parts.push(item);
		} else if (item && typeof item === "object" && !Array.isArray(item)) {
			const rec = item as SpellRecord;
			if (typeof rec.name === "string") parts.push(rec.name);
			if (rec.entries !== undefined) parts.push(flattenEntriesText(rec.entries));
			if (Array.isArray(rec.items)) parts.push(flattenEntriesText(rec.items));
		}
	}
	return parts.join(" ");
}

function isCocSpell(spell: SpellRecord, isCocOption?: boolean): boolean {
	if (isCocOption) return true;
	return spell.level === undefined && (spell.description !== undefined || spell.cost !== undefined || spell.mp !== undefined);
}

function formatCastingTime(time: unknown): string | undefined {
	if (typeof time === "string") return time;
	if (!Array.isArray(time) || time.length === 0) return undefined;
	const first = time[0] as SpellRecord;
	if (!first || typeof first !== "object") return undefined;
	const unit = String(first.unit || "").trim();
	const number = first.number;
	const base = number !== undefined ? `${number} ${unit}`.trim() : unit;
	return first.condition ? `${base} (${String(first.condition)})` : base || undefined;
}

function formatRange(range: unknown): string | undefined {
	if (typeof range === "string") return range;
	if (!range || typeof range !== "object" || Array.isArray(range)) return undefined;
	const rec = range as SpellRecord;
	const distance = rec.distance as SpellRecord | undefined;
	if (distance && typeof distance === "object") {
		const type = String(distance.type || "").trim();
		const amount = distance.amount;
		if (amount !== undefined && type) return `${amount} ${type}`;
		if (type) return type;
	}
	return typeof rec.type === "string" ? rec.type : undefined;
}

function isConcentrationSpell(spell: SpellRecord): boolean {
	const duration = spell.duration;
	if (!Array.isArray(duration)) return false;
	return duration.some(
		(entry) => Boolean(entry && typeof entry === "object" && (entry as SpellRecord).concentration === true),
	);
}

function isRitualSpell(spell: SpellRecord): boolean {
	const meta = spell.meta as SpellRecord | undefined;
	return Boolean(meta && meta.ritual === true);
}

function getSpellVersionCandidates(base: SpellRecord): SpellRecord[] {
	const baseSource = String(base.source || "").trim().toUpperCase();
	const primary: SpellRecord = { ...base };
	delete primary.versions;
	delete primary.sources;
	const list: SpellRecord[] = baseSource ? [{ ...primary, source: baseSource }] : [primary];
	if (Array.isArray(base.versions)) {
		for (const raw of base.versions as SpellRecord[]) {
			if (!raw || typeof raw !== "object") continue;
			const vSource = String(raw.source || baseSource).trim().toUpperCase();
			list.push({
				...primary,
				...raw,
				name: raw.name !== undefined ? raw.name : base.name,
				source: vSource,
				classes: raw.classes !== undefined ? raw.classes : primary.classes,
			});
		}
	}
	return list;
}

function sourceRank(source: string, preferredSource?: string): number {
	if (!preferredSource) return 0;
	if (source === preferredSource) return 2;
	if (source === "XPHB" || source === "PHB") return 1;
	return 0;
}

function selectSpellVersion(
	base: SpellRecord,
	sourceFilter: string,
	preferredSource?: string,
): { selected: SpellRecord; otherSources: string[] } | null {
	const candidates = getSpellVersionCandidates(base);
	if (candidates.length === 0) return null;
	if (sourceFilter) {
		const idx = candidates.findIndex(
			(c) => String(c.source || "").trim().toUpperCase() === sourceFilter,
		);
		if (idx < 0) return null;
		const chosen = candidates[idx];
		const chosenSource = String(chosen.source || "").trim().toUpperCase();
		const otherSources = Array.from(
			new Set(
				candidates
					.filter((_, i) => i !== idx)
					.map((c) => String(c.source || "").trim().toUpperCase())
					.filter((s) => s && s !== chosenSource),
			),
		);
		return { selected: chosen, otherSources };
	}
	const sorted = [...candidates].sort(
		(a, b) =>
			sourceRank(String(b.source || "").toUpperCase(), preferredSource) -
			sourceRank(String(a.source || "").toUpperCase(), preferredSource),
	);
	const chosen = sorted[0];
	const chosenSource = String(chosen.source || "").trim().toUpperCase();
	const otherSources = Array.from(
		new Set(
			sorted
				.slice(1)
				.map((c) => String(c.source || "").trim().toUpperCase())
				.filter((s) => s && s !== chosenSource),
		),
	);
	return { selected: chosen, otherSources };
}

function projectCompactSpell(spell: SpellRecord, isCoc: boolean): SpellRecord {
	const name = String(spell.name || "").trim();
	if (isCoc) {
		const desc = String(spell.description || "").replace(/\s+/g, " ").trim();
		const summary = desc.length > 160 ? `${desc.slice(0, 157).trimEnd()}...` : desc;
		return {
			name,
			...(spell.cost !== undefined ? { cost: spell.cost } : {}),
			...(spell.time !== undefined ? { time: spell.time } : {}),
			...(spell.mp !== undefined ? { mp: spell.mp } : {}),
			...(spell.duration !== undefined ? { duration: spell.duration } : {}),
			...(summary ? { summary } : {}),
		};
	}

	const source = String(spell.source || "").trim().toUpperCase();
	const classes = Array.isArray(spell.classes)
		? (spell.classes as unknown[]).map((c) => String(c ?? "").trim()).filter(Boolean)
		: [];
	const castingTime = formatCastingTime(spell.time);
	const range = formatRange(spell.range);
	return {
		name,
		source,
		tag: source ? `{@spell ${name}|${source}}` : `{@spell ${name}}`,
		level: spell.level,
		school: normalizeSpellSchool(spell.school),
		...(classes.length ? { classes } : {}),
		...(castingTime ? { castingTime } : {}),
		...(range ? { range } : {}),
		concentration: isConcentrationSpell(spell),
		ritual: isRitualSpell(spell),
	};
}

function projectFullSpell(spell: SpellRecord, isCoc: boolean): SpellRecord {
	const name = String(spell.name || "").trim();
	if (isCoc) {
		return { ...spell, name };
	}
	const source = String(spell.source || "").trim().toUpperCase();
	const out: SpellRecord = {
		name,
		source,
		tag: source ? `{@spell ${name}|${source}}` : `{@spell ${name}}`,
	};
	for (const key of [
		"level",
		"school",
		"time",
		"range",
		"components",
		"duration",
		"classes",
		"meta",
		"entries",
		"entriesHigherLevel",
	]) {
		if (spell[key] !== undefined) out[key] = spell[key];
	}
	out.concentration = isConcentrationSpell(spell);
	out.ritual = isRitualSpell(spell);
	return out;
}

export async function loadAllSpells(
	storage: Pick<SqliteStorage, "SPELLS_DIR" | "exists" | "readJson">,
): Promise<SpellRecord[]> {
	const repository = createReferenceRepository(storage as SqliteStorage);
	const aggregate = await repository.readSpellAggregate();
	if (aggregate.exists) return aggregate.spells;
	const index = await repository.readSpellIndex();
	if (!index) return [];
	const lists = await Promise.all(
		Object.entries(index).map(async ([source, fileName]) => {
			const rows = await repository.readSpellFile(fileName);
			return rows.map((row) => ({ ...row, source: row.source || source }));
		}),
	);
	return lists.flat();
}

export function searchSpellsList(
	spells: SpellRecord[],
	input: SearchSpellsInput = {},
	options?: { rulesEdition?: string; isCoc?: boolean },
): SearchSpellsResult {
	const preferredSource = resolvePreferredSpellSource(options);
	const limit = clampLimit(input.limit);
	const offset = clampOffset(input.offset);
	if (!Array.isArray(spells) || spells.length === 0) {
		return {
			total: 0,
			returned: 0,
			offset,
			hasMore: false,
			...(preferredSource ? { preferredSource } : {}),
			spells: [],
		};
	}

	const queryRaw = String(input.query || "").trim().toLowerCase();
	const queryTokens = queryRaw.split(/\s+/).filter(Boolean);
	const schoolFilter = normalizeSpellSchool(input.school);
	const classFilter = String(input.className || "").trim().toLowerCase();
	const sourceFilter = String(input.source || "").trim().toUpperCase();
	const hasMinLevel = typeof input.minLevel === "number" && Number.isFinite(input.minLevel);
	const hasMaxLevel = typeof input.maxLevel === "number" && Number.isFinite(input.maxLevel);
	const hasConcentration = typeof input.concentration === "boolean";

	const matched: Array<{
		spell: SpellRecord;
		isCoc: boolean;
		score: number;
		sourceScore: number;
		level: number;
		name: string;
	}> = [];

	for (const rawSpell of spells) {
		if (!rawSpell || typeof rawSpell !== "object") continue;
		const coc = isCocSpell(rawSpell, options?.isCoc);
		const picked = coc
			? { selected: rawSpell, otherSources: [] }
			: selectSpellVersion(rawSpell, sourceFilter, preferredSource);
		if (!picked) continue;
		const spell = picked.selected;
		const name = String(spell.name || "").trim();
		if (!name) continue;

		if (!coc) {
			const lvl = typeof spell.level === "number" ? spell.level : Number(spell.level);
			if (hasMinLevel && (!Number.isFinite(lvl) || lvl < (input.minLevel as number))) continue;
			if (hasMaxLevel && (!Number.isFinite(lvl) || lvl > (input.maxLevel as number))) continue;
			if (schoolFilter && normalizeSpellSchool(spell.school) !== schoolFilter) continue;
			if (classFilter) {
				const classes = Array.isArray(spell.classes)
					? (spell.classes as unknown[]).map((c) => String(c ?? "").trim().toLowerCase())
					: [];
				if (!classes.includes(classFilter)) continue;
			}
			if (hasConcentration && isConcentrationSpell(spell) !== input.concentration) continue;
		}

		let score = 0;
		if (queryRaw) {
			const lowerName = name.toLowerCase();
			if (lowerName === queryRaw) score = 100;
			else if (lowerName.startsWith(queryRaw)) score = 80;
			else if (lowerName.includes(queryRaw)) score = 60;
			else if (queryTokens.length > 0 && queryTokens.every((t) => lowerName.includes(t))) {
				score = 45;
			} else {
				const bodyText = coc
					? String(spell.description || "").toLowerCase()
					: flattenEntriesText(spell.entries).toLowerCase();
				if (queryTokens.length > 0 && queryTokens.every((t) => `${lowerName} ${bodyText}`.includes(t))) {
					score = 25;
				} else {
					continue;
				}
			}
		}

		const levelNum =
			!coc && Number.isFinite(Number(spell.level)) ? Number(spell.level) : 99;
		matched.push({
			spell,
			isCoc: coc,
			score,
			sourceScore: coc ? 0 : sourceRank(String(spell.source || "").toUpperCase(), preferredSource),
			level: levelNum,
			name,
		});
	}

	matched.sort(
		(a, b) =>
			b.score - a.score ||
			a.level - b.level ||
			b.sourceScore - a.sourceScore ||
			a.name.localeCompare(b.name),
	);

	const total = matched.length;
	const page = matched.slice(offset, offset + limit).map((item) => projectCompactSpell(item.spell, item.isCoc));
	return {
		total,
		returned: page.length,
		offset,
		hasMore: offset + page.length < total,
		...(preferredSource ? { preferredSource } : {}),
		spells: page,
	};
}

export function getSpellFromList(
	spells: SpellRecord[],
	input: GetSpellInput,
	options?: { rulesEdition?: string; isCoc?: boolean },
): GetSpellResult {
	const rawName = String(input.name || "").trim();
	if (!rawName) {
		return { found: false, error: "Spell name is required." };
	}
	const lowerName = rawName.toLowerCase();
	const sourceFilter = String(input.source || "").trim().toUpperCase();
	const preferredSource = resolvePreferredSpellSource(options);

	for (const rawSpell of spells) {
		if (!rawSpell || typeof rawSpell !== "object") continue;
		const coc = isCocSpell(rawSpell, options?.isCoc);
		if (coc) {
			if (String(rawSpell.name || "").trim().toLowerCase() === lowerName) {
				return { found: true, spell: projectFullSpell(rawSpell, true) };
			}
			continue;
		}
		if (String(rawSpell.name || "").trim().toLowerCase() !== lowerName) continue;
		const picked = selectSpellVersion(rawSpell, sourceFilter, preferredSource);
		if (!picked) {
			return {
				found: false,
				error: `Spell "${rawName}" (${sourceFilter}) was not found.`,
			};
		}
		return {
			found: true,
			spell: projectFullSpell(picked.selected, false),
			...(picked.otherSources.length ? { otherSources: picked.otherSources } : {}),
		};
	}

	return {
		found: false,
		error: sourceFilter
			? `Spell "${rawName}" (${sourceFilter}) was not found.`
			: `Spell "${rawName}" was not found.`,
	};
}
