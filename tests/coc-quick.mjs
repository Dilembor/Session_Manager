import {existsSync} from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import {withQuickRules} from "../src/widgets/rules-reference-modal/model/quickRules.ts";

test("Quick Rules load before the server and replace legacy rows without duplicates",()=>{
	const combat={tab:"combat",name:"Dodge"};
	for(const payload of [[],[{tab:"quick",name:"Rolls"}],withQuickRules([])]){
		const rows=withQuickRules([...payload,combat]);
		const cards=rows.filter(r=>r.tab==="quick");
		assert.equal(cards.length,34);
		for(const card of cards) {
			assert.ok(card.hint.en && card.hint.uk);
			assert.ok(existsSync(new URL("../public/coc7/quick/"+card.picture+".png",import.meta.url)),card.name);
		}
		assert.deepEqual(["movement","melee","firearms","evasive","modifiers"].map(s=>cards.filter(c=>c.section===s).length),[7,5,9,3,10]);
		assert.equal(rows.at(-1),combat);
	}
});
