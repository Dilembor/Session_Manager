import type { ChatToolDeclaration, ChatToolSchema } from "../../../ai/domain/chatToolContracts.ts";

type Row = Record<string, unknown>;
const text: ChatToolSchema = {type:"STRING"};
const num: ChatToolSchema = {type:"NUMBER"};
const object = (properties: Record<string, ChatToolSchema>): ChatToolSchema => ({type:"OBJECT", properties});
const attributes = ["STR", "CON", "SIZ", "DEX", "INT", "POW", "APP", "EDU"];
const creature = object({
	name:text, type:text, coc7:object({
		stats:object(Object.fromEntries(attributes.map(key => [key,num]))),
		hp:num, armor:num, build:num, db:text, mov:num, swim:num, mp:num,
		san:text, atk:num, power:text, uk:text,
		actions:{type:"ARRAY",items:object({name:text,skill:num,damage:text,addDb:{type:"BOOLEAN"}})},
	}),
});
const person = {occupation:text, age:num, dex:num, hp:num, san:num, luck:num, keySkills:text, injuries:text, mental:text, spells:text};
const omit = new Set(["race","class","level","acOverride","clearAcOverride","dc","useAverageDc","groupInitiative","minCr","maxCr","size","minLevel","maxLevel","school","className","concentration"]);

function adapt(schema:ChatToolSchema):ChatToolSchema {
	if (schema.type === "ARRAY") return {...schema, items:adapt(schema.items)};
	if (schema.type !== "OBJECT") return schema;
	const fields:Record<string, ChatToolSchema> = {};
	for (const [key,value] of Object.entries(schema.properties)) {
		if (omit.has(key)) continue;
		if (key === "stats") fields[key] = {...creature, ...("required" in value && value.required ? {required:value.required} : {})};
		else if (key === "source") fields[key] = {type:"STRING",enum:["COC7","CUSTOM"]};
		else if (key === "sortBy") fields[key] = {type:"STRING",enum:["relevance","name"],description:value.description};
		else if (/Legendary Actions|5eTools|\bCR\b/.test(value.description || "")) fields[key] = {...adapt(value), description:undefined};
		else fields[key] = adapt(value);
	}
	if ("firstName" in fields) Object.assign(fields,person);
	return {...schema,properties:fields};
}

export function chatTool(tool:ChatToolDeclaration):ChatToolDeclaration {
	let description = tool.description;
	if (tool.name === "create_monster") {
		description = "Create a custom CoC 7e creature with coc7.stats, HP, armor, SAN loss and percentile attacks.";
	} else if (tool.name === "search_bestiary") {
		description = "Search the CoC 7e and custom Bestiary for creatures by name/query, type, or source. Returns exact name, source, bestiaryId (for CUSTOM), DEX, HP, armor, SAN, and attacks.";
	} else if (tool.name === "get_bestiary_monster") {
		description = "Fetch the full CoC 7e profile of one Bestiary creature by exact name (and optional source) or CUSTOM bestiaryId.";
	} else if (tool.name === "search_spells") {
		description = "Search the CoC 7e spells catalog by name or effect text. Returns cost, casting time, MP, duration, and summary.";
	} else if (tool.name === "get_spell") {
		description = "Fetch the full description of one CoC 7e spell by exact name.";
	} else {
		description = description.replace(", or AC override", "").replace("group initiative, DC,", "DEX order,");
	}
	return {...tool,description,parameters:adapt(tool.parameters)};
}

function row(value:unknown):Row {
	return value && typeof value === "object" && !Array.isArray(value) ? value as Row : {};
}
function integer(value:unknown, fallback = 0) {
	return Number.isFinite(Number(value)) ? Math.trunc(Number(value)) : fallback;
}

export function normalizeCreature(raw:Row) {
	const data = row(raw.coc7);
	const stats:Record<string,number> = {};
	for (const key of attributes) {
		const value = row(data.stats)[key] ?? raw[key.toLowerCase()];
		if (value != null) stats[key] = integer(value);
	}
	const hp = integer(data.hp ?? row(raw.hp).average ?? raw.hp);
	if (!(stats.DEX > 0 && hp > 0)) throw new Error("CoC 7e requires positive DEX and HP.");
	const actions = (Array.isArray(data.actions) ? data.actions : []).map(item => {
		const action = row(item);
		return {
			name:String(action.name || "Fighting"), skill:integer(action.skill),
			...(action.damage ? {damage:String(action.damage),addDb:action.addDb === true} : {}),
		};
	});
	const coc7 = {
		stats, hp, actions, armor:integer(data.armor), build:integer(data.build), db:String(data.db ?? "0"),
		mov:integer(data.mov), swim:integer(data.swim), mp:integer(data.mp,Math.floor((stats.POW || 0)/5)),
		san:String(data.san ?? ""), atk:data.atk ?? 1, power:String(data.power || ""), uk:String(data.uk || ""),
		portrait:String(data.portrait || ""), url:String(data.url || ""),
		skills:Object.fromEntries(Object.entries(row(data.skills)).map(([k,v])=>[k,integer(v)])),
	};
	return {
		type:String(raw.type || "Creature"), coc7, hp:{average:hp}, dex:stats.DEX, str:stats.STR, con:stats.CON,
		...(raw.imageUrl !== undefined ? {imageUrl:raw.imageUrl} : {}),
	};
}
