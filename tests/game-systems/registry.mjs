import assert from "node:assert/strict";
import test from "node:test";
import { GameSystemRegistry } from "../../shared/game-systems/contracts/GameSystemRegistry.ts";
import { systems } from "../../shared/game-systems/registry.ts";
import { manifest } from "./fixtures/minimal.ts";

const minimal = { manifest };
const all = [...systems.list(), minimal];
for (const system of all) {
	test(system.manifest.id + " works as the sole registration", () => {
		const registry = new GameSystemRegistry([system]);
		assert.equal(registry.require(system.manifest.id), system);
		assert.deepEqual(registry.list(), [system]);
		assert.throws(() => registry.require("missing"), /Unknown/);
	});
}
test("registration rejects duplicates, invalid IDs and incompatible versions", () => {
	assert.throws(() => new GameSystemRegistry([]), /No game/);
	assert.throws(() => new GameSystemRegistry([minimal, minimal]), /Duplicate/);
	for (const changes of [{id:"../data"}, {contractVersion:2}, {dataVersion:0}, {dataVersion:1.5}]) {
		assert.throws(() => new GameSystemRegistry([{ manifest: {...manifest, ...changes} }]), /Invalid|Unsupported/);
	}
});
test("explicit choice wins on home, deep links and OAuth stay in their own library", () => {
	const registry = new GameSystemRegistry(all);
	const pick = path => registry.select(new URL(path, "http://localhost"), "coc7", "dnd55").manifest.id;
	assert.equal(pick("/?system=minimal"), "minimal");
	assert.equal(pick("/"), "coc7");
	assert.equal(pick("/campaign/example"), "dnd55");
	assert.equal(pick("/?drive=connected"), "dnd55");
	assert.throws(() => pick("/?system=missing"), /Unknown/);
});
