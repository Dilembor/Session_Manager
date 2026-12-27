import test from "node:test";
import assert from "node:assert/strict";
import { rollDiceFormula } from "../../src/shared/lib/dice.js";
import { dice as dnd } from "../../shared/game-systems/systems/dnd55/dice.ts";
import { dice as coc } from "../../shared/game-systems/systems/coc7/dice.ts";

test("critical rules belong to D&D and exclude keep expressions", () => {
	for (const rules of [dnd, coc, {}]) {
		const roll = formula => rollDiceFormula(formula, {...rules, random: () => 0.999});
		assert.equal(roll("1d20 + 5").total, rules === dnd ? 20 : 25);
		assert.equal(roll("2d20h1 + 5").total, 25);
		assert.equal(roll("2d20").isCritical, false);
	}
});

test("percentile context and random source determine the selected result", () => {
	const check = coc.percentile;
	assert.equal(check.check(45, check.context(50, 1), () => 0).total, 5);
	assert.equal(check.check(45, check.context(50, -1), () => 0.99).total, 95);
	assert.equal(check.check(45, null).level, "regular");
	assert.equal(dnd.percentile, undefined);
});
