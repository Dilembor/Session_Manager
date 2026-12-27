import assert from "node:assert/strict";
import test from "node:test";
import { buildTerms } from "../src/widgets/rules-reference-modal/model/cocTerms.ts";
import rules from "../server/modules/gameSystems/catalog/reference.json" with { type:"json" };
import skills from "../server/modules/gameSystems/catalog/skills.json" with { type:"json" };

const split=buildTerms([...rules,...skills.skill.map(s=>({...s,tab:"skills"}))]);
test("CoC matches distinct terms, aliases, skill names and dice without matching substrings",()=>{
	const text="Dodge, DODGING. Sanity and insanity. Temporary Insanity. Fighting (Brawl) 1D6. Ухилення та глузду.";
	const tokens=split(text);
	assert.equal(tokens.map(t=>t.part).join(""),text);
	assert.deepEqual(tokens.filter(t=>t.term).map(t=>[t.part,t.term.tab]),[
		["Dodge","skills"],["DODGING","skills"],["Sanity","sanity"],["Temporary Insanity","sanity"],
		["Fighting (Brawl)","skills"],["Ухилення","skills"],["глузду","sanity"],
	]);
	assert.deepEqual(tokens.filter(t=>t.dice).map(t=>t.part),["1D6"]);
	assert.equal(split("SAN",{tab:"sanity",name:"SAN Roll · Глузд"}).some(t=>t.term),false);
});
test("CoC lists keep the same item counts in both languages",()=>{
	for(const [name,count] of Object.entries({
		"Melee · Fight Back":2, "Firearms · Range":3, "Fighting Maneuvers":3,
		"Extreme damage":2, "Difficulty & SL":3, "Casting time":3, Recovery:2,
	})){
		const row=rules.find(r=>r.name===name);
		for(const lang of ["en","uk"]) assert.equal(row[lang].match(/^- /gm)?.length,count,name+" "+lang);
	}
});

test("Quick Rules modifiers open the dice article without triggering a roll",()=>{
	const modifiers=split("+1B / +2B · +1P / +2P").filter(t=>t.term);
	assert.equal(modifiers.length,4);
	for(const {term,dice} of modifiers){
		assert.equal(term.tab,"rolls");
		assert.equal(term.name,"Bonus & Penalty Dice");
		assert.equal(dice,false);
	}
});
