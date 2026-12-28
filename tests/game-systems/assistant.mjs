import { AI_COMMANDS } from "../../src/widgets/ai-assistant/chat/model/aiCommands.ts";
import { getContextualChatSuggestions } from "../../src/widgets/ai-assistant/chat/model/aiChatSuggestions.ts";
import uk from "../../src/langs/uk.json" with {type:"json"};
import assert from "node:assert/strict";
import test from "node:test";
import { registrations } from "../../server/modules/gameSystems/registrations.ts";
import { withAssistant, buildChatSystemInstruction } from "../../server/modules/gameSystems/aiInstructions.ts";
import { getChatToolDeclarations, resolveChatToolCall } from "../../server/modules/ai/domain/chatToolContracts.ts";
import { buildChatWorkspaceContext, buildChatTurnPrompt } from "../../server/modules/ai/application/chatPromptBuilder.ts";
import { normalizeCustomMonster } from "../../server/aiCustomMonsterService.ts";

const stats = {
	name:"Тінь порту", type:"Mythos",
	coc7:{stats:{DEX:75,CON:65},hp:14,armor:2,san:"0/1D4",actions:[{name:"Кіготь",skill:55,damage:"1D6"}]},
};
const storage = {
	createId:()=> "id",
	readCampaign:async()=>({name:"Port"}),
	listEntities:async()=>[],
	readCustomBestiary:async()=>({monster:[stats]}),
	readSession:async()=>({name:"Port",data:{encounters:[{id:"e",monsters:[],dmBoard:{}}]}}),
	getBestiaryIndex:async()=>new Map([["dog|COC7",{name:"Dog",source:"COC7",dex:70,coc7:{stats:{DEX:70},hp:8,actions:[{name:"Fighting",skill:50,damage:"1D6",addDb:false}]}}],["wrong|XMM",{name:"Wrong",source:"XMM"}]]),
};
const scope = {module:registrations.coc7,storage,name:"CoC 7e"};
const forbidden = /D&D|5eTools|5\.5e|\b(?:DC|AC|CR|XMM|XPHB|PHB|d20|manualDC)\b|DM Phase|legendary actions|saving throw|group initiative/i;

test("CoC tool input, validation and saved creatures use the same rules",()=> {
	withAssistant(scope,()=>{
		assert.doesNotMatch(JSON.stringify(getChatToolDeclarations()),forbidden);
		const call = args => resolveChatToolCall({name:"create_monster",args});
		const monster = normalizeCustomMonster({...call({stats}).operation.data,ac:15,cr:3});
		assert.equal(monster.dex,75);
		assert.equal(monster.hp.average,14);
		assert.equal(monster.coc7.armor,2);
		assert.equal(monster.coc7.actions[0].skill,55);
		assert.equal(monster.coc7.san,"0/1D4");
		assert.doesNotMatch(JSON.stringify(monster),forbidden);
		assert.throws(()=>call({stats:{...stats,cr:"2"}}));
		assert.throws(()=>normalizeCustomMonster({name:"Missing stats",ac:12}));
		const npc = resolveChatToolCall({name:"create_npc",args:{scope:"campaign",data:{firstName:"Ada",dex:60,san:45,occupation:"Reporter"}}});
		assert.equal(npc.operation.data.san,45);
	});
	assert.match(JSON.stringify(getChatToolDeclarations()),/XMM/);
});

test("CoC commands exclude D&D rules from the prompt and active board",async()=>{
	await withAssistant(scope,async()=>{
		for(const item of AI_COMMANDS){
			const command = item.command.slice(1);
			const options={commands:[command],rulesEdition:"5.5e",workspaceViewType:"encounter"};
			const {contextPayload}=await buildChatWorkspaceContext({storage,filterSessionDataForAiContext:data=>data},{
				...options,campaignSlug:"port",workspaceContext:{sessionFileName:"port.json",encounterId:"e"},
			});
			const {userPrompt}=buildChatTurnPrompt({contextPayload,userMessage:"@"+command});
			assert.doesNotMatch(userPrompt,forbidden,command);
			for(const useTools of [true,false]){
				const prompt=buildChatSystemInstruction({...options,useTools});
				assert.match(prompt,/Call of Cthulhu/);
				assert.doesNotMatch(prompt,forbidden,command);
			}
			if(["encounter","bestiary"].includes(command)){
				assert.match(userPrompt,/Dog/);
				assert.match(userPrompt,/Fighting 50% 1D6 without DB/);
				if(command==="encounter") assert.match(userPrompt,/Кіготь 55%/);
				assert.match(userPrompt,/Тінь порту/);
			}
		}
	});
});

test("Assistant guide and quick suggestions stay system-neutral in English and Ukrainian",()=>{
	const sections = {
		campaign:["characters","npc","locations","notes","story","overview","sessions"],
		session:["notes","entities","locations","result","scenes"],
		encounter:[""], bestiary:[""],
	};
	for(const translate of [key=>key,key=>uk[key] || key]){
		const labels = AI_COMMANDS.flatMap(item=>[item.name,item.description,item.example].map(translate));
		for(const [viewType,keys] of Object.entries(sections)){
			for(const activeSection of keys){
				for(const item of getContextualChatSuggestions({viewType,activeSection,translate})){
					labels.push(item.prompt,item.label);
				}
			}
		}
		for(const text of labels){
			assert.doesNotMatch(text,forbidden);
			assert.doesNotMatch(text,/party's level|level [0-9]|рівень партії|спаскид|ряткид/i);
		}
	}
});
