import test from "node:test";
import assert from "node:assert/strict";
import spells from "../server/modules/gameSystems/catalog/spells-coc7.json" with {type:"json"};
import {compareSpells, spellRows} from "../src/widgets/rules-reference-modal/model/cocSpells.ts";

test("Grimoire cards, linked variants and printed page references",()=>{
	const names = new Set(spells.map(s=>s.name));
	assert.equal(names.size,99);
	for (const s of spells) {
		assert.ok(s.page>=246 && s.page<=265 && s.description && s.time && s.cost,s.name);
		if (s.parent) assert.ok(names.has(s.parent),s.parent);
	}
	for (const name of ["Apportion Ka","Contact Deep One","Bind Star Vampire","View Gate","Wrack"])
		assert.ok(names.has(name));
	assert.ok(spellRows(spells).every(r=>r.tab==="spells" && r.short.includes(r.spell.cost)));
});

test("Cost and casting time sort numerically in both directions, unspecified values last",()=>{
	for(const key of ["duration","mp"]) for(const desc of [true,false]){
		const sorted = [...spells].sort((a,b)=>compareSpells(a,b,key+(desc?"Desc":"")));
		const values = sorted.map(s=>s[key]).filter(n=>n!==null);
		assert.deepEqual(sorted.slice(0,values.length).map(s=>s[key]),values.sort((a,b)=>desc?b-a:a-b));
	}
});
