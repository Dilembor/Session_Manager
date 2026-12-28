import test from "node:test";
import assert from "node:assert/strict";
import { resolveNextModelContextLimit } from "../src/features/ai/model/modelContextLimit.ts";

test("Ollama model within configured limit returns null", () => {
	assert.equal(
		resolveNextModelContextLimit({
			model: { adapter: "ollama", inputTokenLimit: 8192, maxContext: 65536 },
			estimatedTokens: 8192,
		}),
		null,
	);
	assert.equal(
		resolveNextModelContextLimit({
			model: { adapter: "ollama", inputTokenLimit: 8192, maxContext: 65536 },
			estimatedTokens: 4000,
		}),
		null,
	);
});

test("Ollama exceeding 8192 with 10500 tokens suggests 12288", () => {
	assert.deepEqual(
		resolveNextModelContextLimit({
			model: { adapter: "ollama", inputTokenLimit: 8192, maxContext: 65536 },
			estimatedTokens: 10500,
		}),
		{
			currentLimit: 8192,
			nextLimit: 12288,
			maxLimit: 65536,
			fitsEstimate: true,
		},
	);
});

test("Ollama exceeding 8192 with 20000 tokens suggests 20480", () => {
	assert.deepEqual(
		resolveNextModelContextLimit({
			model: { adapter: "ollama", inputTokenLimit: 8192, maxContext: 65536 },
			estimatedTokens: 20000,
		}),
		{
			currentLimit: 8192,
			nextLimit: 20480,
			maxLimit: 65536,
			fitsEstimate: true,
		},
	);
});

test("Ollama with non-power-of-two maxContext 40960 snaps to 36864 then 40960", () => {
	assert.deepEqual(
		resolveNextModelContextLimit({
			model: { adapter: "ollama", inputTokenLimit: 16384, maxContext: 40960 },
			estimatedTokens: 35000,
		}),
		{
			currentLimit: 16384,
			nextLimit: 36864,
			maxLimit: 40960,
			fitsEstimate: true,
		},
	);
	assert.deepEqual(
		resolveNextModelContextLimit({
			model: { adapter: "ollama", inputTokenLimit: 16384, maxContext: 40960 },
			estimatedTokens: 38000,
		}),
		{
			currentLimit: 16384,
			nextLimit: 40960,
			maxLimit: 40960,
			fitsEstimate: true,
		},
	);
});

test("Ollama exceeding maxContext 32768 with 50000 tokens suggests maxContext with fitsEstimate false", () => {
	assert.deepEqual(
		resolveNextModelContextLimit({
			model: { adapter: "ollama", inputTokenLimit: 8192, maxContext: 32768 },
			estimatedTokens: 50000,
		}),
		{
			currentLimit: 8192,
			nextLimit: 32768,
			maxLimit: 32768,
			fitsEstimate: false,
		},
	);
});

test("Ollama already at maxContext returns null", () => {
	assert.equal(
		resolveNextModelContextLimit({
			model: { adapter: "ollama", inputTokenLimit: 32768, maxContext: 32768 },
			estimatedTokens: 50000,
		}),
		null,
	);
});

test("OpenAI configured limit exceeded suggests next preset", () => {
	assert.deepEqual(
		resolveNextModelContextLimit({
			model: { adapter: "openai", inputTokenLimit: 8192 },
			estimatedTokens: 12000,
		}),
		{
			currentLimit: 8192,
			nextLimit: 12288,
			maxLimit: 4000000,
			fitsEstimate: true,
		},
	);
	assert.deepEqual(
		resolveNextModelContextLimit({
			model: { adapter: "openai", inputTokenLimit: 131072 },
			estimatedTokens: 300000,
		}),
		{
			currentLimit: 131072,
			nextLimit: 524288,
			maxLimit: 4000000,
			fitsEstimate: true,
		},
	);
});

test("OpenAI unconfigured inputTokenLimit returns null", () => {
	assert.equal(
		resolveNextModelContextLimit({
			model: { adapter: "openai", inputTokenLimit: undefined },
			estimatedTokens: 12000,
		}),
		null,
	);
});

test("Gemini model returns null", () => {
	assert.equal(
		resolveNextModelContextLimit({
			model: { adapter: "gemini", inputTokenLimit: 8192, maxContext: 1000000 },
			estimatedTokens: 50000,
		}),
		null,
	);
});
