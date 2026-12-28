import { systemApi } from "../../../../shared/lib/gameSystem.ts";
import { keeperTabs as sections, KeeperReference, withQuickRules, QuickRule, QuickSection, quickSections, quickCost, spellRows, type GrimoireSpell, DamageTable, RuleText, TermContext, buildTerms, type Entry, WeaponTable,  combatRules, CocRollTable, referenceTable, conditions, CocFlowcharts } from "../../../../widgets/rules-reference-modal/index.js";
import { EncounterBestiary } from "./EncounterBestiary.tsx";
import type { PanelCatalog, PanelRuleLinkRef } from "./PanelCatalog.ts";
import cards from "../../../../../shared/cocQuickRules.json";
import { KeeperZoom, type ZoomProps } from "./KeeperImage.tsx";
import { useRulesReferenceRuntime } from "../../../../features/rules-reference/index.js";
import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import { lang } from "../../../../shared/lib/index.js";

type Row = {profiles?:Row[];tab:string;name:string;title?:string;short?:string;en:string;uk:string};
type Skill = Row & {entries:string[];base:string};
type Item = {kind:string;name:string;data:Record<string,unknown>};

async function loadRows(signal:AbortSignal) {
	const response = await fetch(systemApi("/coc7/reference"),{signal});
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


export async function cocPanels(signal:AbortSignal):Promise<Item[]> {
	const rows:Row[]=withQuickRules(await loadRows(signal).catch(error=>{
		if (signal.aborted) throw error;
		return [];
	}));
	const uk=lang.getLanguage()==="uk";
	for(const [name,title] of [["Combat Flow","Бій"],["Damage & Healing","Шкода й лікування"]]) {
		rows.push({tab:"flowcharts",name,title,uk:"",en:""});
	}
	return [...quickGroups(uk), ...rows.map(row => rulePanel(row,uk))];
}

function quickGroups(uk:boolean):Item[] {
	return [["all","All Quick Rules","Усі швидкі правила"], ...quickSections].map(([id,en,title])=>({
		kind:"variantrules", name:uk ? title : en,
		data:{cocTab:"quick", quickSection:id, name:en, source:sections.quick},
	}));
}

function rulePanel(r:Row,uk:boolean):Item {
	return {
		kind:"variantrules", name:(uk && r.title) || r.name,
		data:{cocTab:r.tab, ...(r.profiles?{profiles:r.profiles}:{}), name:r.name, source:sections[r.tab],
			...(r.tab==="quick" ? {quickCost:quickCost(r.short??"")} : {}),
			entries:r.profiles?[]:[r.tab==="skills" || r.tab==="spells" ? r.short : "",uk?r.uk:r.en].filter(Boolean)},
	};
}

const KeeperPanelReference: PanelCatalog["Picker"] = ({tab,add,tabsPrefix}) => {
	const uk = lang.getLanguage()==="uk";
	const insert = (item:Item) => add(item.kind,item.name,item.data);
	return <KeeperReference initialTab={tab} tabsPrefix={tabsPrefix} BestiaryBrowser={EncounterBestiary}
		panelActions={{
			rule: row => insert(rulePanel(row,uk)),
			group: id => {
				const group = quickGroups(uk).find(item=>item.data.quickSection===id);
				if (group) insert(group);
			},
			monster: monster => add("bestiary",monster.name,monster),
		}}
	/>;
};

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

async function resolveCocRuleLink(ref: PanelRuleLinkRef, signal: AbortSignal): Promise<Item | null> {
	const targetName = ref.name.trim().toLowerCase();
	if (!targetName) return null;
	const targetTab = ref.tab?.trim().toLowerCase() ?? "";
	const items = await cocPanels(signal);
	const matchesName = (item: Item) =>
		(typeof item.data.name === "string" && item.data.name.trim().toLowerCase() === targetName) ||
		item.name.trim().toLowerCase() === targetName;
	if (targetTab) {
		const tabMatch = items.find(
			(item) =>
				typeof item.data.cocTab === "string" &&
				item.data.cocTab.trim().toLowerCase() === targetTab &&
				matchesName(item),
		);
		if (tabMatch) return tabMatch;
	}
	return items.find(matchesName) ?? null;
}

export const keeperPanels = {
	Terms: KeeperTerms,
	Picker: KeeperPanelReference,
	categories: {Bestiary:"bestiary", ...Object.fromEntries(Object.entries(sections).map(([id,label])=>[label,id]))},
	Tile: CocTile,
	matches: (data: Record<string, unknown>) => Boolean(data.cocTab),
	search: cocPanels,
	resolveRuleLink: resolveCocRuleLink,
};
