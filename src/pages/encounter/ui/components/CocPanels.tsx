import { withQuickRules } from "../../../../widgets/rules-reference-modal/model/quickRules.ts";
import { QuickRule, quickCost } from "../../../../widgets/rules-reference-modal/ui/QuickRule.tsx";
import { spellRows, type GrimoireSpell } from "../../../../widgets/rules-reference-modal/model/cocSpells.ts";
import { DamageTable } from "../../../../widgets/rules-reference-modal/ui/DamageTable.tsx";
import { KeeperZoom, type ZoomProps } from "./KeeperImage.tsx";
import { RuleText, TermContext } from "../../../../widgets/rules-reference-modal/ui/CocText.tsx";
import { buildTerms, type Entry } from "../../../../widgets/rules-reference-modal/model/cocTerms.ts";
import { useRulesReferenceRuntime } from "../../../../features/rules-reference/ui/RulesReferenceRuntime.tsx";
import { coc } from "../../../../shared/lib/gameSystem.ts";
import type { ReactNode } from "react";
import WeaponTable, { combatRules } from "../../../../widgets/rules-reference-modal/ui/WeaponTable.tsx";
import CocRollTable from "../../../../widgets/rules-reference-modal/ui/CocRollTable.tsx";
import { referenceTable } from "../../../../widgets/rules-reference-modal/model/referenceTable.ts";
import { conditions } from "../../../../widgets/rules-reference-modal/model/cocConditions.ts";
import { useEffect, useMemo, useState } from "react";
import { lang } from "../../../../shared/lib/index.js";
import CocFlowcharts from "../../../../widgets/rules-reference-modal/ui/CocFlowcharts.tsx";

const sections:Record<string,string> = {
	quick:"Quick Rules", flowcharts:"Flowcharts", rolls:"Rolls", combat:"Combat", conditions:"Conditions",
	wounds:"Wounds", sanity:"Sanity", skills:"Skills", magic:"Magic", spells:"Spells",
};
type Row = {profiles?:Row[];tab:string;name:string;title?:string;short?:string;en:string;uk:string};
type Skill = Row & {entries:string[];base:string};
type Item = {kind:string;name:string;data:Record<string,unknown>};

async function loadRows(signal:AbortSignal) {
	const response = await fetch("/api/coc7/reference",{signal});
	if (!response.ok) throw Error("CoC reference unavailable");
	const {rules,skills,spells}:{spells?:GrimoireSpell[];rules:Row[];skills:{skill:Skill[]}} = await response.json();
	const uk = lang.getLanguage()==="uk";
	const rows:Row[] = [...combatRules(rules),...spellRows(spells),...conditions().map(c=>({...c,tab:"conditions"})),...skills.skill.map(s=>({...s,tab:"skills",en:s.entries[0],short:(uk?"База ":"Base ")+s.base}))];
	return rows;
}

function KeeperTerms({children}:{children:ReactNode}) {
	const {navigate} = useRulesReferenceRuntime();
	const [rows,setRows]=useState<Entry[]>([]);
	const split=useMemo(()=>buildTerms(rows),[rows]);
	useEffect(()=>{
		const controller=new AbortController();
		loadRows(controller.signal).then(setRows).catch(()=>{ /* Saved panels remain readable offline. */ });
		return ()=>controller.abort();
	},[]);
	return <TermContext.Provider value={{split,open:navigate}}>{children}</TermContext.Provider>;
}

export function BoardTerms({children}:{children:ReactNode}) {
	return coc ? <KeeperTerms>{children}</KeeperTerms> : <>{children}</>;
}

export async function cocPanels(signal:AbortSignal):Promise<Item[]> {
	const rows:Row[]=withQuickRules(await loadRows(signal).catch(error=>{
		if (signal.aborted) throw error;
		return [];
	}));
	const uk=lang.getLanguage()==="uk";
	for(const [name,title] of [["Combat Flow","Бій"],["Damage & Healing","Шкода й лікування"]]) {
		rows.push({tab:"flowcharts",name,title,uk:"",en:""});
	}
	return rows.map(r=>({
		// Reuse the board's existing reference tile storage.
		kind:"variantrules", name:(uk && r.title) || r.name,
		data:{cocTab:r.tab, ...(r.profiles?{profiles:r.profiles}:{}), name:r.name, source:sections[r.tab],
			...(r.tab==="quick" ? {quickCost:quickCost(r.short??"")} : {}),
			entries:r.profiles?[]:[r.tab==="skills" || r.tab==="spells" ? r.short : "",uk?r.uk:r.en].filter(Boolean)},
	}));
}

export function CocPicker({add,openBestiary}:{openBestiary:()=>void;add:(kind:string,name:string,data:Record<string,unknown>)=>void}) {
	const [tab,select] = useState("");
	const [items,set] = useState<Item[]>();
	const [error,fail] = useState(false);
	useEffect(()=>{
		const controller = new AbortController();
		cocPanels(controller.signal).then(set).catch(()=>{if(!controller.signal.aborted) fail(true);});
		return ()=>controller.abort();
	},[]);
	return <>
		<div className="EncounterBoard__line">
			{Object.entries(sections).map(([key,label])=><button key={key} aria-pressed={tab===key}
				className={tab===key?"EncounterBoard__active":""}
				onClick={()=>select(tab===key?"":key)}>{lang.t(label)}</button>)}
			<button onClick={openBestiary}>{lang.t("Bestiary")}</button>
		</div>
		{tab && <div className="EncounterBoard__form" style={{maxHeight:"32vh",overflowY:"auto"}}>
			{!items && lang.t(error?"Error":"Loading...")}
			{items?.filter(x=>x.data.cocTab===tab).map(x=><button key={x.name} onClick={()=>add(x.kind,x.name,x.data)}>{x.name}</button>)}
		</div>}
	</>;
}

export function CocTile({name,data,...zoomProps}:ZoomProps & {name:string;data:Record<string,unknown>}) {
	if (data.cocTab==="quick" && typeof data.quickCost==="string" && Array.isArray(data.entries))
		return <QuickRule name={name} cost={data.quickCost} text={data.entries.join(" ")}/>;
	if (data.cocTab==="flowcharts") return <KeeperZoom {...zoomProps} key={name} fitChart>
		<CocFlowcharts uk={lang.getLanguage()==="uk"} healing={data.name==="Damage & Healing"}/>
	</KeeperZoom>;
	if (data.cocTab==="combat" && Array.isArray(data.profiles)) return <WeaponTable profiles={data.profiles}/>;
	if (data.cocTab==="wounds" && data.name==="Other Forms of Damage" && Array.isArray(data.entries)) {
		const text = data.entries.join("\n");
		return <DamageTable text={text} uk={/[а-яіїє]/i.test(text)}/>;
	}
	if (data.cocTab==="sanity" && Array.isArray(data.entries)) {
		const text = data.entries.join("\n\n");
		const table = referenceTable(String(data.name),text,/[а-яіїє]/i.test(text));
		if (table) return <CocRollTable table={table}/>;
	}
	return <div className="EncounterBoard__note">
		<b className="EncounterBoard__ruleTitle">{name}</b>
		{Array.isArray(data.entries) && data.entries.map((entry,i)=><RuleText key={i} current={{tab:String(data.cocTab),name:String(data.name)}} text={String(entry)}/>)}
	</div>;
}
