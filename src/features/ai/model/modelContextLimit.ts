import type { AiModelDescriptor } from "../api/aiApi.ts";

export const OLLAMA_CONTEXT_PRESETS = [
	2048,
	4096,
	8192,
	16384,
	32768,
	65536,
	131072,
	262144,
] as const;

export const MAX_OPENAI_CONTEXT = 4000000;

export const OPENAI_CONTEXT_PRESETS = [
	2048,
	4096,
	8192,
	16384,
	32768,
	65536,
	131072,
	262144,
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
