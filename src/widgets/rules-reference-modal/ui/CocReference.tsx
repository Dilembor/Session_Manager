import { systemApi } from "../../../shared/lib/gameSystem.ts";
import { withQuickRules } from "../model/quickRules.ts";
import { QuickRule, QuickSection, quickCost, sections } from "./QuickRule.tsx";
import { compareSpells, spellRows, type GrimoireSpell } from "../model/cocSpells.ts";
import { DamageTable } from "./DamageTable.tsx";
import { buildTerms, type Entry } from "../model/cocTerms.ts";
import { DiceText, RuleText, TermContext } from "./CocText.tsx";
import { bestiaryApi } from "../../../entities/bestiary/index.js";
import WeaponTable, { combatRules } from "./WeaponTable.tsx";
import CocRollTable from "./CocRollTable.tsx";
import { referenceTable } from "../model/referenceTable.ts";
import { conditions } from "../model/cocConditions.ts";
import { ConditionForm } from "./CocConditions.tsx";
import CocFlowcharts from "./CocFlowcharts";
import { useEffect, useRef, useState, useMemo, type ReactNode } from "react";
import { RollDice } from "../../../features/dice/index.js";
import { lang } from "../../../shared/lib/index.js";
import { Button, useRevealSelectedTab } from "../../../shared/ui/index.js";
import type {
	ReferenceSelection,
	ReferenceTabId,
} from "../model.js";
import type { RulesReferenceModalContentInternalProps } from "./RulesReferenceModalContent.tsx";
import { useRulesReferenceModalRuntime } from "./RulesReferenceModalRuntime.tsx";
import "./CocReference.css";

export const keeperTabs:Record<string,string> = {
	quick:"Quick Rules", flowcharts:"Flowcharts", rolls:"Rolls", combat:"Combat", conditions:"Conditions",
	wounds:"Wounds", sanity:"Sanity", skills:"Skills", magic:"Magic", spells:"Spells",
};
const ids = [...Object.keys(keeperTabs), "bestiary"];
const chapters: Record<string,string> = {
	quick:"", rolls:"rules/game-system.html", combat:"rules/combat.html",
	wounds:"rules/hit-points-wounds-and-healing.html", sanity:"rules/sanity.html",
	skills:"investigators/step-three-occupation-and-skills.html", magic:"rules/magic.html",
};
const aliases: Record<string,string> = {weapons:"combat", variantrules:"rolls", diseases:"wounds", senses:"skills"};
const resolve = (id:string) => aliases[id] || (ids.includes(id) ? id : "quick");
const groups = ["Very common","Often useful","Scenario-dependent"];
const prefix = "RulesReferenceModalContent__";
type Rule = {hint?:{en:string;uk:string};section?:string;spell?:GrimoireSpell;profiles?:Rule[];icon?:string; color?:string; tab:string; name:string; title?:string; short:string; en:string; uk:string; group?:string};
type Skill = {title?:string; name:string; base:string; group:string; entries:string[]; uk:string};
type Prefs = {pins:string[]; notes:Record<string,string>; order:string[]};
const key = "prm.coc7.references.v1";
const identity = (row:Rule) => row.tab + "/" + row.name;
function readPrefs():Prefs {
	try {
		const saved = JSON.parse(localStorage.getItem(key) || "null");
		if (Array.isArray(saved?.pins) && Array.isArray(saved.order) && saved.notes) return saved;
	} catch { /* Local preferences are optional. */ }
	return {pins:[],notes:{},order:[]};
}

function SkillCheck({base,uk}:{base:number;uk:boolean}) {
	const [value,setValue] = useState(Number.isFinite(base) ? String(base) : "");
	const n=Number(value);
	return <div className="CoCRef__row">
		<label>{uk?"Навичка":"Skill"} <input className="Input" type="number" min={0} max={999} value={value} onChange={e=>setValue(e.target.value)}/></label>
		{value && Number.isInteger(n) && n>=0 && n<=999 && <span>{uk?"Складний":"Hard"} {Math.floor(n/2)} · {uk?"Екстремальний":"Extreme"} {Math.floor(n/5)}</span>}
		<RollDice formula="1d100" context={{kind:"cocCheck",skill:value ? n : 50,modifier:0}}>D100</RollDice>
	</div>;
}

function QuickNote({value,save}:{value:string;save:(text:string)=>void}) {
	const [editing,setEditing] = useState(false);
	const [draft,setDraft] = useState(value);
	return editing ? <>
		<textarea aria-label="Keeper Notes" className="Input" value={draft} onChange={e=>setDraft(e.target.value)} />
		<div className="CoCRef__row">
			<Button onClick={()=>{save(draft.trim());setEditing(false);}}>{lang.t("Save")}</Button>
			<Button variant="ghost" onClick={()=>setEditing(false)}>{lang.t("Cancel")}</Button>
		</div>
	</> : <>
		{value && <div className="CoCRef__note"><DiceText text={value}/></div>}
		<button className="CoCRef__link" onClick={()=>{setDraft(value);setEditing(true);}}>{value ? "✎" : "+"} Keeper Notes</button>
	</>;
}

type KeeperReferenceProps = Pick<
	RulesReferenceModalContentInternalProps,
	"BestiaryBrowser" | "initialName" | "onSelectReference" | "selectionActionLabel"
> & {
	initialTab?: string;
	tabsPrefix?: ReactNode;
	panelActions?: {
		rule(row:Rule):void;
		group(id:string):void;
		monster(monster:import("../../../entities/bestiary/index.js").BestiaryMonster):void;
	};
};

function toCocReferenceSelection(row: Rule): ReferenceSelection {
	const name = row.name.trim();
	const tabMap: Record<string, { tabId: ReferenceTabId; tagName: string }> = {
		spells: { tabId: "spells", tagName: "spell" },
		skills: { tabId: "skills", tagName: "skill" },
		conditions: { tabId: "conditions", tagName: "condition" },
	};
	const mapped = tabMap[row.tab] ?? { tabId: "variantrules" as ReferenceTabId, tagName: "variantrule" };
	return {
		tabId: mapped.tabId,
		item: { name },
		name,
		tag: `{@${mapped.tagName} ${name}}`,
	};
}

function toCocMonsterSelection(monster: import("../../../entities/bestiary/index.js").BestiaryMonster): ReferenceSelection {
	const name = String(monster.name || "").trim();
	const source = typeof monster.source === "string" ? monster.source.trim() : "";
	const qualified = source ? `${name}|${source}` : name;
	return {
		tabId: "bestiary",
		item: monster,
		name: qualified,
		tag: `{@creature ${qualified}}`,
	};
}

export default function CocReference({
	initialTab="conditions",
	initialName="",
	BestiaryBrowser,
	panelActions,
	tabsPrefix,
	onSelectReference=null,
	selectionActionLabel,
}: KeeperReferenceProps) {
	const {navigationRequest, setModalOpen} = useRulesReferenceModalRuntime();
	const uk = lang.getLanguage() === "uk";
	const label = (r:Rule) => r.icon ? r.icon+" "+(uk && r.title ? r.title : r.name) : uk && r.title ? r.title : r.tab==="quick" ? r.name :
		r.name.replace("Melee · Fight Back","Close Combat · Fight Back").replace("Firearms · Range","Firearms Rules · Range").replace("Difficulty & SL","Difficulty and levels of success").replace("Unconscious · Dying","Unconsciousness and dying")
			.replace("SAN Roll · Глузд","Sanity roll").replace(" · MW","").replace(" · Quick start","");
	const [catalog,setRows] = useState<Rule[]>([]);
	const [markers,setMarkers] = useState(conditions);
	const rows:Rule[] = [...withQuickRules(catalog),...markers.map(c=>({...c,tab:"conditions",short:""}))];
	const [creatures,setCreatures] = useState<Entry[]>([]);
	const split = useMemo(()=>buildTerms([...catalog,...markers.map(c=>({...c,tab:"conditions"})),...creatures]),[catalog,markers,creatures]);
	const [error,setError] = useState(false);
	const [prefs,setPrefs] = useState(readPrefs);
	const [localOnly,warn] = useState(false);
	const [query,search] = useState("");
	const [spellSort,setSpellSort] = useState("name");
	const [group,filter] = useState("");
	const [history,setHistory] = useState([{tab:resolve(!panelActions && initialTab==="conditions" && !initialName ? "quick" : initialTab),name:initialName}]);
	const [pos,seek] = useState(0);
	const {tab,name} = history[pos];
	const tabsRef = useRevealSelectedTab(tab);
	const handled = useRef(navigationRequest?.requestId);
	const navigate = (id:string,item="") => {
		if (id !== tab) filter("");
		if (tab===id && name===item) return;
		setHistory([...history.slice(0,pos+1),{tab:id,name:item}]);
		seek(pos+1);
	};
	useEffect(()=>{
		setModalOpen(true);
		return ()=>setModalOpen(false);
	},[setModalOpen]);
	useEffect(()=>{
		if (!navigationRequest || handled.current===navigationRequest.requestId) return;
		handled.current=navigationRequest.requestId;
		search(""); filter("");
		setHistory([{tab:resolve(navigationRequest.tabId),name:navigationRequest.name}]); seek(0);
	},[navigationRequest]);
	useEffect(()=>{
		if (!name || tab === "bestiary" || tab === "flowcharts" || rows.length === 0) return;
		const existsOnTab = rows.some((r) => r.tab === tab && r.name.toLowerCase() === name.toLowerCase());
		if (existsOnTab) return;
		const match = rows.find((r) => r.name.toLowerCase() === name.toLowerCase());
		if (!match) return;
		setHistory((prev) => {
			const next = [...prev];
			next[pos] = { tab: match.tab, name: match.name };
			return next;
		});
	},[name,pos,rows,tab]);
	useEffect(()=>{
		const ctrl = new AbortController();
		Promise.all([bestiaryApi.getBestiaryData("all",{signal:ctrl.signal}),bestiaryApi.getCustomBestiaryData({signal:ctrl.signal})])
			.then(groups=>{if(!ctrl.signal.aborted) setCreatures(groups.flat().filter(m=>m!=null).map(m=>({tab:"bestiary",name:m.name,en:String(m.type||""),uk:String(m.type||"")})));})
			.catch(()=>{ /* Rule links still work if the bestiary is unavailable. */ });
		fetch(systemApi("/coc7/reference"),{signal:ctrl.signal,cache:"no-store"})
			.then(res=>{if(!res.ok) throw Error(); return res.json();})
			.then(({rules,skills,spells}:{spells?:GrimoireSpell[];rules:Rule[];skills:{skill:Skill[]}})=>{
				setRows([...combatRules(rules),...spellRows(spells),...skills.skill.map(s=>({
					tab:"skills",name:s.name,title:s.title,short:"Base " + s.base + (/^\d+$/.test(s.base)?"%":""),
					group:s.group,en:s.entries[0],uk:s.uk,
				}))]);
			}).catch(()=>{if(!ctrl.signal.aborted) setError(true);});
		return ()=>ctrl.abort();
	},[]);
	function update(next:Prefs) {
		setPrefs(next);
		try {localStorage.setItem(key,JSON.stringify(next));} catch {warn(true);}
	}
	const pinned = (r:Rule)=>prefs.pins.includes(identity(r));
	const q = query.trim().toLowerCase();
	const matches = rows.filter(r=>[label(r),r.name,r.title,r.section,r.hint?.en,r.hint?.uk,r.tab==="quick"?quickCost(r.short):r.short,r.group,r.en,r.uk,prefs.notes[identity(r)]].join(" ").toLowerCase().includes(q));
	const ordered = rows.filter(r=>r.tab===tab).sort((a,b)=>{
		if (a.spell && b.spell) return compareSpells(a.spell,b.spell,spellSort);
		const rank = (r:Rule)=>{const i=prefs.order.indexOf(identity(r));return i<0?rows.length:i;};
		return Number(pinned(b))-Number(pinned(a)) || rank(a)-rank(b);
	});
	const visible = ordered.filter(r=>matches.includes(r) && (tab!=="skills" || !group || (group==="★" ? pinned(r) : r.group===group)));
	const selected = visible.find(r=>r.name===name) || visible[0];
	function star(r:Rule) {
		const id=identity(r);
		return <button className="CoCRef__tool" aria-label={lang.t("Favorites")+" · "+r.name} aria-pressed={pinned(r)}
			onClick={()=>update({...prefs,pins:pinned(r)?prefs.pins.filter(p=>p!==id):[...prefs.pins,id]})}>{pinned(r)?"★":"☆"}</button>;
	}
	function content(r:Rule) {
		const id=identity(r);
		if (r.tab==="wounds" && r.name==="Other Forms of Damage") return <DamageTable text={uk?r.uk:r.en} uk={uk}/>;
		if (r.profiles) return <WeaponTable profiles={r.profiles}/>;
		const table = tab==="sanity" && referenceTable(r.name,uk?r.uk:r.en,uk);
		if (table) return <CocRollTable key={id} table={table}/>;
		const source = r.name.startsWith("Investigator") ? "investigators/step-one-investigator-characteristics.html"
			: r.name.startsWith("Occupation") ? chapters.skills : r.name==="Development" ? "rules/rewards-of-success.html" : chapters[tab];
		return <article key={id} className="CoCRef__article">
			<div className="CoCRef__row"><h3>{label(r)}</h3>{star(r)}
			</div>
			{r.spell && <>
				<div className="muted">Call of Cthulhu 7e · Keeper Rulebook · {uk?"с.":"p."} {r.spell.page}</div>
				<div className="CoCRef__spellStats">
					<div><strong>{uk?"Вартість":"Cost"}: </strong><DiceText text={r.spell.cost} current={r}/></div>
					<div><strong>{lang.t("Casting time")}: </strong><DiceText text={r.spell.time} current={r}/></div>
				</div>
				{r.spell.parent && <button className="CoCRef__link" onClick={()=>{search("");navigate("spells",r.spell!.parent);}}>{r.spell.parent} →</button>}
			</>}
			{r.group && <div>{uk?"Базове значення":"Base rating"} {r.short.slice(5).replace("½ DEX",uk?"половина спритності":"half Dexterity").replace("EDU",uk?"освіта":"Education")}</div>}
			<RuleText text={uk?r.uk:r.en} current={r}/>
			{r.group && <SkillCheck uk={uk} key={r.name} base={parseInt(r.short.slice(5),10)} />}
			{r.name.startsWith("SAN Roll") && <RollDice formula="1d100">{uk?"Перевірити Глузд":"Roll Sanity"}</RollDice>}
			{r.group && <div className="muted">{r.group}</div>}
			{source && !/Keeper Notes|House Rules/.test(r.short) && <a href={"https://cthulhuwiki.chaosium.com/"+source} target="_blank" rel="noreferrer">Chaosium Wiki ↗</a>}
			{r.name==="Initiative" && <a href="https://trpgline.com/rules/coc7/combat" target="_blank" rel="noreferrer">TRPGLine ↗</a>}
			<QuickNote value={prefs.notes[id]||""} save={value=>update({...prefs,notes:{...prefs.notes,[id]:value}})}/>
		</article>;
	}
	const addLabel = lang.t("Add panel");
	const insertLabel = selectionActionLabel || lang.t("Insert link");
	const diagram = name==="damage" ? "Damage & Healing" : "Combat Flow";
	const empty = <p className="muted">{error?lang.t("Error"):!rows.length?lang.t("Loading..."):lang.t("No results")}</p>;
	const tabsEl = (
		<div ref={tabsRef} className={prefix+"tabs"} role="tablist" aria-label="CoC 7e">
			{ids.map(id=><button key={id} role="tab" aria-selected={tab===id}
				className={prefix+"tab"+(tab===id?" "+prefix+"tab__active":"")+(q&&matches.some(r=>r.tab===id)?" "+prefix+"tab__hasMatches":"")}
				onClick={()=>navigate(id)}>{lang.t(keeperTabs[id] ?? "Bestiary")}</button>)}
		</div>
	);
	return <TermContext.Provider value={{split,open:(tabId,item)=>{
		search("");filter("");
		// Keep the actual displayed article in history even when it was selected by a search.
		const previous=history.slice(0,pos+1);
		if(selected && tab!=="quick" && tab!=="bestiary") previous[pos]={tab,name:selected.name};
		setHistory([...previous,{tab:tabId,name:item}]);
		seek(pos+1);
	}}}><div className="RulesReferenceModalContent RulesReferenceModalContent__withTabs CoCRef">
		{tabsPrefix ? <div className={prefix+"tabsRow"}>{tabsPrefix}{tabsEl}</div> : tabsEl}
		<div className={prefix+"search"}>
			{([-1,1] as const).map(d=><Button key={d} variant="ghost" icon={d<0?"back":"forward"} aria-label={lang.t(d<0?"Back":"Forward")} disabled={!history[pos+d]} onClick={()=>{search("");filter("");seek(pos+d);}}/>)}
			{tab==="flowcharts" ? <>
				<button className="CoCRef__item" style={{width:"auto",margin:0}} aria-pressed={name!=="damage"} onClick={()=>navigate(tab,"combat")}>{uk?"Бій":"Combat Flow"}</button>
				<button className="CoCRef__item" style={{width:"auto",margin:0}} aria-pressed={name==="damage"} onClick={()=>navigate(tab,"damage")}>{uk?"Шкода й лікування":"Damage & Healing"}</button>
			</> : <input type="search" className="Input" aria-label={lang.t("Search")} placeholder={lang.t("Search")} value={query} onChange={e=>search(e.target.value)}/>}
			{tab==="spells" && <select className="Input" value={spellSort}
				aria-label={uk?"Сортування заклинань":"Sort spells"} onChange={e=>setSpellSort(e.target.value)}>
				<option value="name">{uk?"Назва":"Name"} A–Z</option>
				<option value="mp">{uk?"Вартість":"Cost"} (MP) ↑</option>
				<option value="mpDesc">{uk?"Вартість":"Cost"} (MP) ↓</option>
				<option value="duration">{lang.t("Casting time")} ↑</option>
				<option value="durationDesc">{lang.t("Casting time")} ↓</option>
			</select>}
			{tab==="skills" && <select className="Input" aria-label={lang.t("Category")} value={group} onChange={e=>filter(e.target.value)}>
				<option value="">{lang.t("All")}</option>{[...groups,"★"].map(g=><option key={g}>{g}</option>)}</select>}
			{panelActions && tab!=="bestiary" && <Button icon="plus"
				disabled={tab!=="quick" && tab!=="flowcharts" && !selected}
				onClick={()=>{
					if(tab==="quick") panelActions.group("all");
					else if(tab==="flowcharts") panelActions.rule({
						tab,name:diagram,title:name==="damage"?"Шкода й лікування":"Бій",en:"",uk:"",short:"",
					});
					else if(selected) panelActions.rule(selected);
				}}>{tab==="quick" ? (uk?"Додати всі":"Add all") : addLabel}</Button>}
			{!panelActions && onSelectReference && tab!=="bestiary" && tab!=="quick" && tab!=="flowcharts" && (
				<Button icon="plus" disabled={!selected} onClick={() => selected && onSelectReference(toCocReferenceSelection(selected))}>
					{insertLabel}
				</Button>
			)}
		</div>
		{localOnly && <p role="alert">{uk?"Зміни лише до закриття":"Changes are temporary"}</p>}
		<div className={prefix+"panel"} role="tabpanel" data-reference-tab={tab}>
			{tab==="flowcharts" ? <CocFlowcharts key={name} uk={uk} healing={name==="damage"}/>
			:tab==="bestiary" ? <div className={prefix+"bestiaryBrowser"}><BestiaryBrowser hideSearchInput initialSearch={query} initialDetailedSearch initialSelectedName={name} onSelectMonster={panelActions?.monster ?? (onSelectReference ? (monster) => onSelectReference(toCocMonsterSelection(monster)) : undefined)}/></div>
			:tab==="quick" ? <div className="CoCRef__quick">{visible.length?sections.map(section=>{
				const cards = visible.filter(row=>row.section===section[0]);
				return cards.length ? <QuickSection key={section[0]} section={section} action={panelActions && <Button variant="ghost" icon="plus" aria-label={addLabel+" · "+section[uk?2:1]} onClick={()=>panelActions.group(section[0])}/>}>
					{cards.map(r=><QuickRule key={r.name} name={label(r)} cost={quickCost(r.short)} text={uk?r.uk:r.en}>{star(r)}
						{panelActions && <Button variant="ghost" icon="plus" aria-label={addLabel+" · "+label(r)} onClick={()=>panelActions.rule(r)}/>}
						{!panelActions && onSelectReference && <Button variant="ghost" icon="plus" aria-label={insertLabel+" · "+label(r)} onClick={()=>onSelectReference(toCocReferenceSelection(r))}/>}
					</QuickRule>)}
				</QuickSection> : null;
			}):empty}</div>
			:<div className={prefix+"main"}>
				<div className={prefix+"sidebar"}><div className={prefix+"list"}>
					{tab==="conditions" && <ConditionForm saved={c=>{setMarkers(conditions());search("");navigate("conditions",c.name);}}/>}
					{visible.length?visible.map(r=><button key={r.name} className="CoCRef__item" style={r.color?{borderLeft:"4px solid "+r.color}:undefined} aria-pressed={r===selected} onClick={()=>navigate(tab,r.name)}>
						{pinned(r)?"★ ":""}{label(r)}{r.spell && <small className="CoCRef__spellMeta">{r.short}</small>}</button>):empty}
				</div></div>
				<div className={prefix+"content"} key={selected?.name}>{selected && content(selected)}</div>
			</div>}
		</div>
	</div></TermContext.Provider>;
}
