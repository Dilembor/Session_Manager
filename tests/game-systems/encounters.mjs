import assert from "node:assert/strict";
import test from "node:test";
import { encounter as dnd } from "../../shared/game-systems/systems/dnd55/encounter.ts";
import { encounter as coc } from "../../shared/game-systems/systems/coc7/encounter.ts";
import { createEncounterTemplateCommands } from "../../server/modules/encounter-templates/application/encounterTemplateCommands.ts";

test("manual rolls, automatic DEX order and defenses are independent", () => {
	const player = {participantType: "character", instanceId: "a", dex: 12, initiative: 5};
	const monster = {instanceId: "b", dex: 50, armor: 3};
	assert.equal(dnd.roll(player, () => 0), 2);
	assert.equal(dnd.roll(player, () => 0.999), 21);
	assert.equal(dnd.order([player,monster])[0],monster);
	const armed = {...player, ...coc.edit(player,12,true)};
	const ordered = coc.order(coc.order([monster,armed]));
	assert.equal(ordered[0].instanceId, "a");
	assert.equal(ordered[0].initiative,12);
	assert.equal(coc.firearm.priority(ordered[0]),62);
	assert.equal(coc.damage("-7", coc.protection(monster)), "-4");
	assert.equal(dnd.damage("-7",3), "-7");
	assert.equal(coc.resources({legendary:[{}]}).length,0);
	assert.equal(dnd.resources({legendary:[{}]}).length,1);
});

test("template policy prevents group initiative leaking into automatic turns", async () => {
	const board = {custom:true, ac:{a:5}};
	for (const rules of [coc,dnd]) {
		const commands = createEncounterTemplateCommands({createEncounterTemplate: data => data},rules);
		const saved = await commands.create({name:"Test",dmBoard:board});
		assert.equal(saved.dmBoard.custom,rules.groupInitiative);
		assert.deepEqual(saved.dmBoard.ac,{a:5});
	}
	assert.equal(board.custom,true);
});
