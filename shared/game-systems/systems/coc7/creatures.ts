import { creatureStats, type Stats } from "./cocStats.ts";
import { cocSections, sectionFor, sectionLabel } from "./cocSources.ts";
import type { Creature as MonsterData, CreatureRules } from "../../contracts/CreatureRules.ts";

function initCocDraft(draft:MonsterData):MonsterData {
	if (creatureStats(draft.coc7)) return draft;
	const stats = {STR:Number(draft.str ?? 50),CON:Number(draft.con ?? 50),SIZ:50,
		DEX:Number(draft.dex ?? 50),INT:Number(draft.int ?? 50),POW:50};
	const hp = Number((draft.hp as {average?:number})?.average ?? draft.hit_points ?? 10);
	const coc7:Stats = {stats,hp,armor:0,build:0,db:"0",mov:8,swim:0,mp:10,san:"0/1D6",atk:1,
		power:"",uk:"",url:"",portrait:String(draft.imageUrl || ""),skills:{},
		actions:[{name:"Fighting",skill:50,damage:"1D3"},{name:"Dodge",skill:25,addDb:false}]};
	return {...draft,type:draft.type || "Creature",coc7,hp:{average:hp},hit_points:hp,
		str:stats.STR,con:stats.CON,int:stats.INT,dex:stats.DEX};
}

export const creatures: CreatureRules = {
	metric: "DEX",
	metricTitle: "DEX",
	sortTitle: "DEX",
	value: record => Number(record.dex ?? 0),
	sourceOptions: source => source === "COC7" ? Object.keys(cocSections) : [source],
	section: record => record.source === "COC7" ? sectionFor(record.type) : undefined,
	label: sectionLabel,
	init: initCocDraft,
	valid(record) {
		const stats = creatureStats(record.coc7);
		return Boolean(stats && stats.actions.every(action => action.name.trim()) &&
			Object.keys(stats.skills ?? {}).every(key => key.trim()));
	},
	setToken(record, imageUrl) {
		return { ...record, imageUrl, ...(record.coc7 ? {coc7:{...record.coc7 as object, portrait:imageUrl}} : {}) };
	},
	preserveEmptyToken: true,
};
