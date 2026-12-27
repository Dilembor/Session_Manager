import { Icon } from "../../../../shared/ui/index.js";
import { withQuickRules } from "../../../../widgets/rules-reference-modal/model/quickRules.ts";
import cards from "../../../../../shared/cocQuickRules.json";
import { QuickRule, QuickSection, sections as quickSections, quickCost } from "../../../../widgets/rules-reference-modal/ui/QuickRule.tsx";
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
	const groups:Item[] = [["all","All Quick Rules","Усі швидкі правила"], ...quickSections].map(([id,en,title])=>({
		kind:"variantrules", name:uk ? title : en,
		data:{cocTab:"quick", quickSection:id, name:en, source:sections.quick},
	}));
	return groups.concat(rows.map(r=>({
		// Reuse the board's existing reference tile storage.
		kind:"variantrules", name:(uk && r.title) || r.name,
		data:{cocTab:r.tab, ...(r.profiles?{profiles:r.profiles}:{}), name:r.name, source:sections[r.tab],
			...(r.tab==="quick" ? {quickCost:quickCost(r.short??"")} : {}),
			entries:r.profiles?[]:[r.tab==="skills" || r.tab==="spells" ? r.short : "",uk?r.uk:r.en].filter(Boolean)},
	})));
}

export function CocCategories({select,openBestiary}:{select:(tab:string)=>void;openBestiary:()=>void}) {
	return <div className="KeeperPickerGrid">
		<button onClick={openBestiary}>{lang.t("Bestiary")}</button>
		{Object.entries(sections).map(([key,label])=><button key={key} onClick={()=>select(key)}>{lang.t(label)}</button>)}
	</div>;
}

export function CocPicker({add,tab,back}:{tab:string;back:()=>void;add:(kind:string,name:string,data:Record<string,unknown>)=>void}) {
	const [section,select] = useState("");
	const [items,set] = useState<Item[]>();
	const [error,fail] = useState(false);
	useEffect(()=>{
		const controller = new AbortController();
		cocPanels(controller.signal).then(set).catch(()=>{if(!controller.signal.aborted) fail(true);});
		return ()=>controller.abort();
	},[]);
	const uk = lang.getLanguage()==="uk";
	const group = (id:string)=>items?.find(item=>item.data.quickSection===id);
	const current = group(section);
	const all = group("all");
	const insert = (item:Item)=>add(item.kind,item.name,item.data);
	const addLabel = (item:Item)=>(uk?"Додати розділ ":"Add section ")+item.name;
	return <div className="EncounterBoard__form KeeperPicker">
		<div className="KeeperPickerBar">
			<button onClick={()=>section ? select("") : back()}><Icon name="back" size={16}/>{lang.t("Back")}</button>
			<strong>{current?.name ?? lang.t(sections[tab])}</strong>
			{current && <button className="EncounterBoard__active" onClick={()=>insert(current)}>＋ {uk?"Додати всі":"Add all"}</button>}
		</div>
		{!items ? lang.t(error?"Error":"Loading...") : tab!=="quick" ?
			<div className="KeeperPickerGrid">
				{items.filter(item=>item.data.cocTab===tab).map(item=>
					<button key={item.name} onClick={()=>insert(item)}>{item.name}</button>)}
			</div>
		: !section ? <>
			{all && <button className="EncounterBoard__active" onClick={()=>insert(all)}>＋ {all.name}</button>}
			{quickSections.map(([id,,,icon])=>{
				const item = group(id);
				if (!item) return null;
				return <div key={id} className="KeeperPickerRow">
					<button onClick={()=>select(id)}>
						<Icon name={icon} size={18}/>{item.name}
						<small>{cards.filter(card=>card.section===id).length}</small> ›
					</button>
					<button aria-label={addLabel(item)} title={addLabel(item)} onClick={()=>insert(item)}><Icon name="plus" size={18}/></button>
				</div>;
			})}
		</> : <div className="KeeperPickerGrid">
			{cards.filter(card=>card.section===section).map(card=>{
				const item = items.find(x=>x.data.cocTab==="quick" && !x.data.quickSection && x.data.name===card.name);
				return item && <button key={card.name} onClick={()=>insert(item)}>
					<img src={"/coc7/quick/"+card.picture+".png"} alt="" width={40} height={40}/>
					{item.name}
				</button>;
			})}
		</div>}
	</div>;
}

export function CocTile({name,data,...zoomProps}:ZoomProps & {name:string;data:Record<string,unknown>}) {
	const uk = lang.getLanguage()==="uk";
	if (data.cocTab==="quick" && typeof data.quickSection==="string") {
		const all = data.quickSection==="all";
		return <KeeperZoom {...zoomProps} key={name} fitChart>
			<div className="KeeperQuick" style={{width:all ? 1360 : 900}}>
				{quickSections.filter(([id])=>all || id===data.quickSection).map(section=>
					<QuickSection key={section[0]} section={section}>
						{cards.filter(card=>card.section===section[0]).map(card=>
							<QuickRule key={card.name} name={uk ? card.title : card.name}
								cost={quickCost(card.short)} text={uk ? card.uk : card.en}/>)}
					</QuickSection>)}
			</div>
		</KeeperZoom>;
	}
	if (data.cocTab==="quick" && typeof data.quickCost==="string" && Array.isArray(data.entries))
		return <KeeperZoom {...zoomProps} key={name} fitChart>
			<div className="KeeperQuick" style={{width:440}}>
				<QuickRule name={name} cost={data.quickCost} text={data.entries.join(" ")}/>
			</div>
		</KeeperZoom>;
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
