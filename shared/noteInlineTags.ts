export const NOTE_RULES_REFERENCE_TYPES = [
	"spell",
	"creature",
	"condition",
	"status",
	"disease",
	"variantrule",
	"skill",
	"sense",
] as const;

export type NoteRulesReferenceType = (typeof NOTE_RULES_REFERENCE_TYPES)[number];

export const NOTE_DICE_TAG_NAMES = ["dice", "damage", "hit", "d20"] as const;

export const NOTE_INLINE_TAG_NAMES = new Set<string>([
	...NOTE_DICE_TAG_NAMES,
	...NOTE_RULES_REFERENCE_TYPES,
]);

export const NOTE_INLINE_TAG_PATTERN = /\{@([a-z0-9]+)\s+([^{}]+)\}/i;
export const NOTE_INLINE_TAG_GLOBAL_PATTERN = /\{@([a-z0-9]+)\s+([^{}]+)\}/gi;

export type ParsedNoteInlineTag =
	| {
			kind: "dice";
			rawTag: string;
			formula: string;
			displayText: string;
	  }
	| {
			kind: "rules";
			rawTag: string;
			referenceType: NoteRulesReferenceType;
			name: string;
			displayText: string;
	  };

const RULES_REFERENCE_TYPE_SET = new Set<string>(NOTE_RULES_REFERENCE_TYPES);
const INTEGER_BONUS_PATTERN = /^[+-]?\d+$/;
const DICE_FORMULA_PATTERN = /\d+d\d+/i;

function formatSignedBonus(raw: string): { formula: string; displayText: string } | null {
	if (!INTEGER_BONUS_PATTERN.test(raw)) return null;
	const value = Number.parseInt(raw, 10);
	if (!Number.isFinite(value)) return null;
	const sign = value >= 0 ? "+" : "-";
	const abs = Math.abs(value);
	return {
		formula: `1d20${sign}${abs}`,
		displayText: `${sign}${abs}`,
	};
}

export function parseNoteInlineTag(rawTag: string): ParsedNoteInlineTag | null {
	if (typeof rawTag !== "string") return null;
	const match = /^\{@([a-z0-9]+)\s+([^{}]+)\}$/i.exec(rawTag);
	if (!match) return null;

	const tag = match[1].toLowerCase();
	if (!NOTE_INLINE_TAG_NAMES.has(tag)) return null;

	const parts = match[2].split("|").map((part) => part.trim());
	const first = parts[0] || "";
	if (!first) return null;

	if (tag === "dice") {
		const formula = first.replace(/\s+/g, "");
		if (!formula || !DICE_FORMULA_PATTERN.test(formula)) return null;
		const displayText = parts[1] || first;
		return { kind: "dice", rawTag, formula, displayText };
	}

	if (tag === "damage") {
		const formula = first.replace(/\s+/g, "");
		if (!formula || !DICE_FORMULA_PATTERN.test(formula)) return null;
		const displayText = parts[2] || parts[1] || first;
		return { kind: "dice", rawTag, formula, displayText };
	}

	if (tag === "hit" || tag === "d20") {
		const parsedBonus = formatSignedBonus(first);
		if (!parsedBonus) return null;
		return {
			kind: "dice",
			rawTag,
			formula: parsedBonus.formula,
			displayText: parsedBonus.displayText,
		};
	}

	if (RULES_REFERENCE_TYPE_SET.has(tag)) {
		const source = parts[1] || "";
		const label = parts[2] || "";
		const name = source ? `${first}|${source}` : first;
		const displayText = label || first;
		return {
			kind: "rules",
			rawTag,
			referenceType: tag as NoteRulesReferenceType,
			name,
			displayText,
		};
	}

	return null;
}

export function formatNoteRulesLinkTag(
	type: NoteRulesReferenceType,
	name: string,
	source?: string,
	label?: string,
): string {
	const cleanName = String(name || "").trim();
	const cleanSource = String(source || "").trim();
	const cleanLabel = String(label || "").trim();
	if (cleanLabel && cleanLabel !== cleanName) {
		return `{@${type} ${cleanName}|${cleanSource}|${cleanLabel}}`;
	}
	if (cleanSource) {
		return `{@${type} ${cleanName}|${cleanSource}}`;
	}
	return `{@${type} ${cleanName}}`;
}

const SIGNED_MODIFIER_PATTERN = /^[+-]\d+$/;
const DICE_EXPRESSION_PATTERN = /^(?=.*\d+d\d+)[\ddhl+\-*()\s]+$/i;

export function formatNoteDiceTag(
	formulaInput: string,
	label?: string,
): string | null {
	const raw = String(formulaInput ?? "").trim();
	if (!raw) return null;
	const cleanLabel = String(label ?? "").trim();

	if (SIGNED_MODIFIER_PATTERN.test(raw)) {
		const value = Number.parseInt(raw, 10);
		if (!Number.isFinite(value)) return null;
		const sign = value >= 0 ? "+" : "-";
		const abs = Math.abs(value);
		const normalizedMod = `${sign}${abs}`;
		if (cleanLabel && cleanLabel !== normalizedMod) {
			return `{@dice 1d20${normalizedMod}|${cleanLabel}}`;
		}
		return `{@hit ${normalizedMod}}`;
	}

	if (DICE_EXPRESSION_PATTERN.test(raw)) {
		const formula = raw.replace(/\s+/g, "");
		if (cleanLabel && cleanLabel !== formula) {
			return `{@dice ${formula}|${cleanLabel}}`;
		}
		return `{@dice ${formula}}`;
	}

	return null;
}

export function applyNoteInlineTagLabel(
	rawTag: string,
	label?: string,
): string {
	const cleanLabel = String(label ?? "").trim();
	if (!cleanLabel) return rawTag;
	const parsed = parseNoteInlineTag(rawTag);
	if (!parsed) return rawTag;
	if (parsed.kind === "rules") {
		const [baseName = "", source = ""] = parsed.name.split("|");
		return formatNoteRulesLinkTag(
			parsed.referenceType,
			baseName,
			source || undefined,
			cleanLabel,
		);
	}
	return `{@dice ${parsed.formula}|${cleanLabel}}`;
}

export function formatNoteInlineTagsAsPlainText(text: unknown): string {
	const value = String(text ?? "");
	if (!value.includes("{@")) return value;
	return value.replace(NOTE_INLINE_TAG_GLOBAL_PATTERN, (match) => {
		const parsed = parseNoteInlineTag(match);
		return parsed ? parsed.displayText : match;
	});
}
