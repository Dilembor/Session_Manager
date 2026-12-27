import assert from "node:assert/strict";
import test from "node:test";
import { creatures as dnd } from "../../shared/game-systems/systems/dnd55/creatures.ts";
import { creatures as coc } from "../../shared/game-systems/systems/coc7/creatures.ts";
import { filterBestiaryMonsters } from "../../src/widgets/bestiary-browser/model/bestiaryBrowserFiltering.ts";

test("catalog sections preserve source and favorite identity", () => {
	const wolf = {name:"Wolf",source:"COC7",type:"Beast",dex:40};
	const rows = [wolf,{...wolf,source:"CUSTOM"},{...wolf,type:"Mythos"}];
	const options = { selectedSources: coc.sourceOptions("COC7").slice(0,1), sourceFilter:"all",
		onlyFavorites:true, favorites:[wolf], search:"", matchesSimpleSearch:()=>true };
	assert.deepEqual(filterBestiaryMonsters(rows,{...options,section:coc.section}),[wolf]);
	assert.deepEqual(filterBestiaryMonsters(rows,{...options,section:dnd.section}),[]);
	assert.equal(coc.value(wolf),40);
});

test("creature editors isolate token overrides and keep source immutable", () => {
	const source = {name:"Вовк",imageUrl:"original",instanceId:0,currentHp:7};
	const creature = coc.init(source);
	assert.ok(coc.valid(creature));
	const updated = coc.setToken(creature,"");
	assert.equal(updated.coc7.portrait,"");
	assert.equal(updated.currentHp,7);
	assert.equal(updated.instanceId,0);
	assert.equal(creature.coc7.portrait,"original");
	assert.equal(dnd.init(source),source);
	assert.equal(dnd.setToken(source,"new").coc7,undefined);
});
