import type { AiModelDescriptor } from "../api/aiApi.ts";

export const OLLAMA_CONTEXT_PRESETS = [
	8192,
	10240,
	12288,
	14336,
	16384,
	18432,
	20480,
	22528,
	24576,
	26624,
	28672,
	30720,
	32768,
	36864,
	40960,
	45056,
	49152,
	53248,
	57344,
	61440,
	65536,
	73728,
	81920,
	90112,
	98304,
	106496,
	114688,
	122880,
	131072,
	147456,
	163840,
	180224,
	196608,
	212992,
	229376,
	245760,
	262144,
] as const;

export const MAX_OPENAI_CONTEXT = 4000000;

export const OPENAI_CONTEXT_PRESETS = [
	...OLLAMA_CONTEXT_PRESETS,
	524288,
	1048576,
	2097152,
	MAX_OPENAI_CONTEXT,
] as const;

export interface ModelContextIncreaseSuggestion {
	currentLimit: number;
	nextLimit: number;
	maxLimit: number;
	fitsEstimate: boolean;
}

export function resolveNextModelContextLimit({
	model,
	estimatedTokens,
}: {
	model?: Pick<AiModelDescriptor, "adapter" | "inputTokenLimit" | "maxContext"> | null;
	estimatedTokens: number;
}): ModelContextIncreaseSuggestion | null {
	if (!model || (model.adapter !== "ollama" && model.adapter !== "openai")) {
		return null;
	}

	const currentLimit = Number(model.inputTokenLimit);
	if (!Number.isFinite(currentLimit) || currentLimit <= 0) {
		return null;
	}

	const tokens = Math.ceil(Number(estimatedTokens) || 0);
	if (tokens <= currentLimit) {
		return null;
	}

	const maxLimit = model.adapter === "ollama" ? Number(model.maxContext) : MAX_OPENAI_CONTEXT;
	if (!Number.isFinite(maxLimit) || maxLimit <= currentLimit) {
		return null;
	}

	const presets = model.adapter === "ollama" ? OLLAMA_CONTEXT_PRESETS : OPENAI_CONTEXT_PRESETS;
	const candidates = [...new Set([...presets, maxLimit])]
		.filter((n) => n > currentLimit && n <= maxLimit)
		.sort((a, b) => a - b);

	if (candidates.length === 0) {
		return null;
	}

	const nextLimit = candidates.find((n) => n >= tokens) ?? candidates[candidates.length - 1];
	return {
		currentLimit,
		nextLimit,
		maxLimit,
		fitsEstimate: nextLimit >= tokens,
	};
}
