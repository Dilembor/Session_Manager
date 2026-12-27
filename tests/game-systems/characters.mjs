import test from "node:test";
import assert from "node:assert/strict";
import { characters as adventurers } from "../../shared/game-systems/systems/dnd55/characters.ts";
import { characters as investigators } from "../../shared/game-systems/systems/coc7/characters.ts";

for (const [name, rules, key] of [["dnd55", adventurers, "level"], ["coc7", investigators, "luck"]]) {
	test(name + " preserves IDs, unknown fields and original storage layout on edit", () => {
		for (const nested of [false, true]) {
			const data = { [key]: 1, extra: "Україна" };
			const source = { id: 0, slug: "test", ...(nested ? { systemData: data } : data) };
			const edited = rules.adapter.write(source, { [key]: 0, id: 42, extra: "ignored" });
			const saved = JSON.parse(JSON.stringify(edited));
			assert.equal(rules.adapter.read(saved)[key], 0);
			assert.equal(rules.adapter.read(source)[key], 1);
			assert.equal(saved.id, 0);
			assert.equal((nested ? saved.systemData : saved).extra, "Україна");
			assert.equal(Object.hasOwn(saved, "systemData"), nested);
		}
	});
}

test("system defaults and numeric validation stay local", () => {
	assert.deepEqual(adventurers.defaults({level:""}), {race:"",class:"",level:""});
	assert.deepEqual(investigators.defaults({}), {});
	assert.deepEqual(investigators.validate({luck:0, dex:-1}), ["dex"]);
	assert.deepEqual(adventurers.validate({level:"abc"}), ["level"]);
	assert.equal(investigators.summary({luck:0}), "LUCK 0");
});
