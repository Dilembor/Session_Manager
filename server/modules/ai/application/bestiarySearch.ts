export type BestiarySortBy = "relevance" | "cr_asc" | "cr_desc" | "name";

export interface SearchBestiaryInput {
	query?: string;
	type?: string;
	minCr?: number;
	maxCr?: number;
	source?: string;
	size?: string;
	sortBy?: BestiarySortBy;
	limit?: number;
	offset?: number;
}

export interface GetBestiaryMonsterInput {
	name?: string;
	source?: string;
	bestiaryId?: string;
}

export interface SearchBestiaryResult {
	total: number;
	returned: number;
	offset: number;
	hasMore: boolean;
	preferredSource: string;
	monsters: Record<string, unknown>[];
}

export interface GetBestiaryMonsterResult {
	found: boolean;
	monster?: Record<string, unknown>;
	otherSources?: string[];
	error?: string;
}

type MonsterRecord = Record<string, unknown>;

const DEFAULT_LIMIT = 25;
const MAX_LIMIT = 50;

const STAT_BLOCK_KEYS = [
	"name",
	"source",
	"size",
	"type",
	"alignment",
	"ac",
	"hp",
	"speed",
	"str",
	"dex",
	"con",
	"int",
	"wis",
	"cha",
	"save",
	"skill",
	"senses",
	"passive",
	"languages",
	"cr",
	"resist",
	"immune",
	"vulnerable",
	"conditionImmune",
	"trait",
	"action",
	"bonus",
	"reaction",
	"legendary",
	"mythic",
	"spellcasting",
	"coc7",
] as const;

export function parseMonsterCrNumber(cr: unknown): number | null {
	const raw =
		cr && typeof cr === "object" && !Array.isArray(cr)
			? (cr as MonsterRecord).cr
			: cr;
	if (typeof raw === "number") {
		return Number.isFinite(raw) && raw >= 0 ? raw : null;
	}
	if (typeof raw !== "string") return null;
	const trimmed = raw.trim();
	if (!trimmed || trimmed === "-" || trimmed === "—") return null;
	const fraction = /^(\d+)\s*\/\s*(\d+)$/.exec(trimmed);
	if (fraction) {
		const num = Number(fraction[1]);
		const den = Number(fraction[2]);
		return den > 0 ? num / den : null;
	}
	const parsed = Number(trimmed);
	return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function getCrDisplay(cr: unknown): string | number | undefined {
	const raw =
		cr && typeof cr === "object" && !Array.isArray(cr)
			? (cr as MonsterRecord).cr
			: cr;
	if (typeof raw === "string" || typeof raw === "number") return raw;
	return undefined;
}

function normalizeTypeParts(type: unknown): { primary: string; tags: string[]; allTypes: string[] } {
	if (typeof type === "string") {
		const primary = type.trim();
		return { primary, tags: [], allTypes: primary ? [primary.toLowerCase()] : [] };
	}
	if (!type || typeof type !== "object" || Array.isArray(type)) {
		return { primary: "", tags: [], allTypes: [] };
	}
	const rec = type as MonsterRecord;
	let primary = "";
	const allTypes: string[] = [];
	if (typeof rec.type === "string") {
		primary = rec.type.trim();
		if (primary) allTypes.push(primary.toLowerCase());
	} else if (rec.type && typeof rec.type === "object" && Array.isArray((rec.type as MonsterRecord).choose)) {
		const choices = ((rec.type as MonsterRecord).choose as unknown[])
			.map((item) => String(item ?? "").trim())
			.filter(Boolean);
		primary = choices.join("/");
		for (const choice of choices) allTypes.push(choice.toLowerCase());
	}
	const tags = Array.isArray(rec.tags)
		? rec.tags
				.map((tag) =>
					tag && typeof tag === "object" && !Array.isArray(tag)
						? String((tag as MonsterRecord).tag ?? "").trim()
						: String(tag ?? "").trim(),
				)
				.filter(Boolean)
		: [];
	return { primary, tags, allTypes };
}

function getSizeList(size: unknown): string[] {
	if (Array.isArray(size)) {
		return size.map((s) => String(s ?? "").trim().toUpperCase()).filter(Boolean);
	}
	if (typeof size === "string" && size.trim()) {
		return [size.trim().toUpperCase()];
	}
	return [];
}

function getAcDisplay(ac: unknown): number | string | undefined {
	if (typeof ac === "number" || typeof ac === "string") return ac;
	if (!Array.isArray(ac) || ac.length === 0) return undefined;
	const first = ac[0];
	if (typeof first === "number" || typeof first === "string") return first;
	if (first && typeof first === "object" && !Array.isArray(first)) {
		const val = (first as MonsterRecord).ac;
		if (typeof val === "number" || typeof val === "string") return val;
	}
	return undefined;
}

function getHpDisplay(hp: unknown): number | string | undefined {
	if (typeof hp === "number" || typeof hp === "string") return hp;
	if (hp && typeof hp === "object" && !Array.isArray(hp)) {
		const rec = hp as MonsterRecord;
		if (typeof rec.average === "number" || typeof rec.average === "string") {
			return rec.average;
		}
		if (typeof rec.formula === "string") return rec.formula;
	}
	return undefined;
}

function getAlignmentDisplay(alignment: unknown): string | undefined {
	if (typeof alignment === "string" && alignment.trim()) return alignment.trim();
	if (!Array.isArray(alignment) || alignment.length === 0) return undefined;
	const text = alignment
		.map((item) => {
			if (typeof item === "string") return item.trim();
			if (item && typeof item === "object" && !Array.isArray(item)) {
				const rec = item as MonsterRecord;
				if (Array.isArray(rec.alignment)) {
					return rec.alignment.map((a) => String(a ?? "").trim()).filter(Boolean).join("");
				}
			}
			return "";
		})
		.filter(Boolean)
		.join(" ");
	return text || undefined;
}

function resolvePreferredSource(options?: {
	rulesEdition?: string;
	preferredSource?: string;
}): string {
	const explicit = String(options?.preferredSource || "").trim().toUpperCase();
	if (explicit) return explicit;
	return options?.rulesEdition === "5e" ? "MM" : "XMM";
}

function sourcePreferenceScore(source: string, preferredSource: string): number {
	if (source === "CUSTOM") return 15;
	if (source === preferredSource) return 10;
	if (source === "MM" || source === "XMM") return 5;
	return 0;
}

function clampLimit(limit: unknown): number {
	if (typeof limit !== "number" || !Number.isFinite(limit)) return DEFAULT_LIMIT;
	return Math.max(1, Math.min(MAX_LIMIT, Math.trunc(limit)));
}

function clampOffset(offset: unknown): number {
	if (typeof offset !== "number" || !Number.isFinite(offset)) return 0;
	return Math.max(0, Math.trunc(offset));
}

function projectCompactMonster(monster: MonsterRecord): MonsterRecord {
	const name = String(monster.name || "").trim();
	const source = String(monster.source || "").trim().toUpperCase();
	const customRef =
		source === "CUSTOM" && monster.id != null ? { bestiaryId: String(monster.id) } : {};
	const { primary: type, tags } = normalizeTypeParts(monster.type);

	if (monster.coc7 && typeof monster.coc7 === "object" && !Array.isArray(monster.coc7)) {
		const coc7 = monster.coc7 as MonsterRecord;
		const stats =
			coc7.stats && typeof coc7.stats === "object" && !Array.isArray(coc7.stats)
				? (coc7.stats as MonsterRecord)
				: {};
		const actions = Array.isArray(coc7.actions) ? (coc7.actions as MonsterRecord[]) : [];
		return {
			name,
			source,
			...customRef,
			...(type ? { type } : {}),
			...(stats.DEX !== undefined ? { dex: stats.DEX } : {}),
			...(coc7.hp !== undefined ? { hp: coc7.hp } : {}),
			...(coc7.armor !== undefined ? { armor: coc7.armor } : {}),
			...(coc7.san !== undefined && String(coc7.san).trim() ? { san: coc7.san } : {}),
			attacks: actions.map((a) =>
				[a.name, a.skill !== undefined ? `${a.skill}%` : "", a.damage, a.damage ? (a.addDb ? "plus DB" : "without DB") : ""]
					.filter(Boolean)
					.join(" "),
			),
		};
	}

	const cr = getCrDisplay(monster.cr);
	const size = getSizeList(monster.size);
	const ac = getAcDisplay(monster.ac);
	const hp = getHpDisplay(monster.hp);
	const alignment = getAlignmentDisplay(monster.alignment);

	return {
		name,
		source,
		...customRef,
		...(cr !== undefined ? { cr } : {}),
		...(type ? { type } : {}),
		...(tags.length ? { tags } : {}),
		...(size.length ? { size: size.length === 1 ? size[0] : size } : {}),
		...(ac !== undefined ? { ac } : {}),
		...(hp !== undefined ? { hp } : {}),
		...(alignment ? { alignment } : {}),
		spellcaster: Boolean(monster.spellcasting),
		legendary: Boolean(monster.legendary),
	};
}

function projectFullStatBlock(monster: MonsterRecord): MonsterRecord {
	const source = String(monster.source || "").trim().toUpperCase();
	const out: MonsterRecord = {};
	if (source === "CUSTOM" && monster.id != null) {
		out.id = String(monster.id);
		out.bestiaryId = String(monster.id);
	}
	for (const key of STAT_BLOCK_KEYS) {
		if (monster[key] !== undefined) {
			out[key] = key === "source" ? source : monster[key];
		}
	}
	return out;
}

export function searchBestiaryIndex(
	index: Map<string, MonsterRecord> | null,
	input: SearchBestiaryInput = {},
	options?: { rulesEdition?: string; preferredSource?: string },
): SearchBestiaryResult {
	const preferredSource = resolvePreferredSource(options);
	const limit = clampLimit(input.limit);
	const offset = clampOffset(input.offset);
	if (!index) {
		return {
			total: 0,
			returned: 0,
			offset,
			hasMore: false,
			preferredSource,
			monsters: [],
		};
	}

	const queryRaw = String(input.query || "").trim().toLowerCase();
	const queryTokens = queryRaw.split(/\s+/).filter(Boolean);
	const typeFilter = String(input.type || "").trim().toLowerCase();
	const sourceFilter = String(input.source || "").trim().toUpperCase();
	const sizeFilter = String(input.size || "").trim().toUpperCase();
	const hasMinCr = typeof input.minCr === "number" && Number.isFinite(input.minCr);
	const hasMaxCr = typeof input.maxCr === "number" && Number.isFinite(input.maxCr);
	const sortBy: BestiarySortBy = input.sortBy || "relevance";

	const matched: Array<{
		monster: MonsterRecord;
		score: number;
		sourceScore: number;
		crNum: number | null;
		name: string;
		source: string;
	}> = [];

	for (const monster of index.values()) {
		const name = String(monster?.name || "").trim();
		const source = String(monster?.source || "").trim().toUpperCase();
		if (!name || !source) continue;
		if (sourceFilter && source !== sourceFilter) continue;

		const { primary, tags, allTypes } = normalizeTypeParts(monster.type);
		const lowerTags = tags.map((t) => t.toLowerCase());
		if (typeFilter) {
			const typeMatches =
				allTypes.some((t) => t === typeFilter || t.includes(typeFilter)) ||
				lowerTags.some((t) => t === typeFilter || t.includes(typeFilter));
			if (!typeMatches) continue;
		}

		if (sizeFilter) {
			const sizes = getSizeList(monster.size);
			if (!sizes.includes(sizeFilter)) continue;
		}

		const crNum = parseMonsterCrNumber(monster.cr);
		if (hasMinCr && (crNum === null || crNum < (input.minCr as number))) continue;
		if (hasMaxCr && (crNum === null || crNum > (input.maxCr as number))) continue;

		let textScore = 0;
		if (queryRaw) {
			const lowerName = name.toLowerCase();
			if (lowerName === queryRaw) textScore = 100;
			else if (lowerName.startsWith(queryRaw)) textScore = 80;
			else if (lowerName.includes(queryRaw)) textScore = 60;
			else if (queryTokens.length > 0 && queryTokens.every((t) => lowerName.includes(t))) {
				textScore = 45;
			} else {
				const coc7 =
					monster.coc7 && typeof monster.coc7 === "object" && !Array.isArray(monster.coc7)
						? (monster.coc7 as MonsterRecord)
						: undefined;
				const searchText = [
					lowerName,
					primary.toLowerCase(),
					...lowerTags,
					coc7?.uk ? String(coc7.uk).toLowerCase() : "",
					coc7?.power ? String(coc7.power).toLowerCase() : "",
				]
					.filter(Boolean)
					.join(" ");
				if (queryTokens.length > 0 && queryTokens.every((t) => searchText.includes(t))) {
					textScore = 30;
				} else {
					continue;
				}
			}
		}

		matched.push({
			monster,
			score: textScore,
			sourceScore: sourcePreferenceScore(source, preferredSource),
			crNum,
			name,
			source,
		});
	}

	matched.sort((a, b) => {
		if (sortBy === "cr_asc") {
			const aCr = a.crNum ?? Infinity;
			const bCr = b.crNum ?? Infinity;
			if (aCr !== bCr) return aCr - bCr;
			return b.sourceScore - a.sourceScore || a.name.localeCompare(b.name) || a.source.localeCompare(b.source);
		}
		if (sortBy === "cr_desc") {
			const aCr = a.crNum ?? -1;
			const bCr = b.crNum ?? -1;
			if (aCr !== bCr) return bCr - aCr;
			return b.sourceScore - a.sourceScore || a.name.localeCompare(b.name) || a.source.localeCompare(b.source);
		}
		if (sortBy === "name") {
			return a.name.localeCompare(b.name) || b.sourceScore - a.sourceScore || a.source.localeCompare(b.source);
		}
		return (
			b.score - a.score ||
			b.sourceScore - a.sourceScore ||
			a.name.localeCompare(b.name) ||
			a.source.localeCompare(b.source)
		);
	});

	const total = matched.length;
	const page = matched.slice(offset, offset + limit).map((item) => projectCompactMonster(item.monster));
	return {
		total,
		returned: page.length,
		offset,
		hasMore: offset + page.length < total,
		preferredSource,
		monsters: page,
	};
}

export function getBestiaryMonsterFromIndex(
	index: Map<string, MonsterRecord> | null,
	input: GetBestiaryMonsterInput,
	options?: { rulesEdition?: string; preferredSource?: string },
): GetBestiaryMonsterResult {
	if (!index) {
		return { found: false, error: "Bestiary index is unavailable." };
	}
	const preferredSource = resolvePreferredSource(options);
	const rawId = String(input.bestiaryId ?? "").trim();
	const rawName = String(input.name ?? "").trim();
	const rawSource = String(input.source ?? "").trim().toUpperCase();

	if (rawId) {
		if (rawSource && rawSource !== "CUSTOM") {
			return { found: false, error: "bestiaryId can only be used with source CUSTOM." };
		}
		for (const monster of index.values()) {
			const src = String(monster?.source || "").trim().toUpperCase();
			if (src === "CUSTOM" && monster.id != null && String(monster.id) === rawId) {
				return { found: true, monster: projectFullStatBlock(monster) };
			}
		}
		return { found: false, error: `Custom monster with bestiaryId "${rawId}" was not found.` };
	}

	if (!rawName) {
		return { found: false, error: "Provide monster name or bestiaryId." };
	}

	const lowerName = rawName.toLowerCase();
	if (rawSource) {
		const direct = index.get(`${lowerName}|${rawSource}`);
		if (!direct) {
			return { found: false, error: `Monster "${rawName}" (${rawSource}) was not found in the Bestiary.` };
		}
		const otherSources: string[] = [];
		const prefix = `${lowerName}|`;
		for (const [key, monster] of index.entries()) {
			if (!key.startsWith(prefix)) continue;
			const src = String(monster?.source || "").trim().toUpperCase();
			if (src && src !== rawSource && !otherSources.includes(src)) otherSources.push(src);
		}
		return {
			found: true,
			monster: projectFullStatBlock(direct),
			...(otherSources.length ? { otherSources } : {}),
		};
	}

	const candidates: Array<{ monster: MonsterRecord; source: string; score: number }> = [];
	const prefix = `${lowerName}|`;
	for (const [key, monster] of index.entries()) {
		if (!key.startsWith(prefix)) continue;
		const src = String(monster?.source || "").trim().toUpperCase();
		if (!src) continue;
		candidates.push({ monster, source: src, score: sourcePreferenceScore(src, preferredSource) });
	}
	if (candidates.length === 0) {
		return { found: false, error: `Monster "${rawName}" was not found in the Bestiary.` };
	}
	candidates.sort((a, b) => b.score - a.score || a.source.localeCompare(b.source));
	const chosen = candidates[0];
	const otherSources = candidates.slice(1).map((c) => c.source);
	return {
		found: true,
		monster: projectFullStatBlock(chosen.monster),
		...(otherSources.length ? { otherSources } : {}),
	};
}
