import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import {afterArmor,armor,dexOrder,turnDex} from "../shared/game-systems/systems/coc7/encounter.ts";

test("CoC armor reduces individual damage, never healing or absolute HP",()=>{
	const p = {coc7:{armor:1},armor_class:15};
	assert.equal(afterArmor("-5",armor(p)),"-4");
	assert.equal(afterArmor("-1",armor(p)),"-0");
	assert.equal(afterArmor("-2",armor(p,4)),"-0");
	assert.equal(afterArmor("-5",armor(p,0)),"-5");
	for(const v of ["+4","10","0"]) assert.equal(afterArmor(v,1),v);
});

test("CoC combat order uses DEX, keeps ties stable and preserves current turn",()=>{
	const monsters = [{name:"A",initiative:80,coc7:{stats:{DEX:50}}},{name:"B",dex:70},{name:"C",initiative:50},{name:"D"}];
	const result = dexOrder({monsters,currentTurnId:"A"});
	assert.deepEqual(result.monsters.map(m=>[m.name,m.initiative]),[["B",70],["A",50],["C",50],["D",undefined]]);
	assert.equal(result.currentTurnId,"A");
	assert.equal(monsters[0].initiative,80);
});

test("ready firearms shift only player firing order without stacking or changing base DEX",()=>{
	const player = {participantType:"character",initiative:20,cocFirearmReady:true};
	const monster = {dex:50,cocFirearmReady:true};
	const ordered = dexOrder(dexOrder({monsters:[monster,player]}));
	assert.equal(ordered.monsters[0].initiative,20);
	assert.equal(turnDex(ordered.monsters[0]),70);
	assert.equal(turnDex(ordered.monsters[1]),50);
	assert.equal(turnDex({...player,initiative:null}),null);
	assert.equal(turnDex({...player,initiative:100}),150);
	assert.equal(dexOrder({monsters:[{...player,cocFirearmReady:false},monster]}).monsters[0].dex,50);
});

test("CoC rule links and creature images are wired for Encounter board drag-and-drop",async()=>{
	const [cocText, cocPanels, tokenSections, boardView] = await Promise.all([
		fs.readFile("src/widgets/rules-reference-modal/ui/CocText.tsx","utf8"),
		fs.readFile("src/pages/encounter/ui/components/CocPanels.tsx","utf8"),
		fs.readFile("src/widgets/monster-stat-block/ui/MonsterStatBlockSections.tsx","utf8"),
		fs.readFile("src/pages/encounter/ui/components/BoardView.tsx","utf8"),
	]);
	assert.match(cocText,/draggable/);
	assert.match(cocText,/application\/x-prm-rules-link/);
	assert.match(cocText,/JSON\.stringify\(\{type:kind,name:term\.name,tab:term\.tab\}\)/);
	assert.match(cocPanels,/resolveRuleLink:\s*resolveCocRuleLink/);
	assert.match(tokenSections,/if\s*\(hasValidSrc\)/);
	assert.match(tokenSections,/application\/x-prm-image/);
	assert.match(tokenSections,/url:\s*sources\.localSrc/);
	assert.match(boardView,/types\.includes\("application\/x-prm-image"\)/);
	assert.match(boardView,/addAtCell\(targetCell,\s*"image",\s*name,\s*\{\s*url\s*\}\)/);
	assert.match(boardView,/panels\?\.resolveRuleLink/);
});
