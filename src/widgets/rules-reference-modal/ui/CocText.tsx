import { createContext, useContext } from "react";
import { Tooltip } from "../../../shared/ui/index.js";
import { lang } from "../../../shared/lib/index.js";
import { RollDice } from "../../../features/dice/index.js";
import { buildTerms, type Entry } from "../model/cocTerms.ts";
import "../../../assets/components/RulesLink.css";
import "./CocReference.css";

type Links = {split:ReturnType<typeof buildTerms>;open:(tab:string,name:string)=>void};
export const TermContext=createContext<Links|null>(null);

function modifierHint(part:string,uk:boolean) {
	const match = /^\+([12])([BP])$/i.exec(part);
	if (!match) return;
	const bonus = match[2].toUpperCase()==="B";
	const one = match[1]==="1";
	if (uk) return {
		title:bonus ? "Бонусний кубик" : "Штрафний кубик",
		description:"Кинь "+(one?"один додатковий кубик десятків":"два додаткові кубики десятків")+
			". Одиниці спільні. Обери "+(bonus?"найменший":"найбільший")+" результат D100."
	};
	return {
		title:bonus ? "Bonus die" : "Penalty die",
		description:"Roll "+(one?"one extra tens die":"two extra tens dice")+
			". Keep the same units die. Use the "+(bonus?"lowest":"highest")+" D100 result."
	};
}

export function DiceText({text,current}:{text:string;current?:Pick<Entry,"name"|"tab">}) {
	const links=useContext(TermContext);
	if(!links) return <>{text}</>;
	const uk=lang.getLanguage()==="uk";
	return <>{links.split(text,current).map(({part,term,dice},i)=>{
		if(dice) return <RollDice key={i} formula={(/^d/i.test(part)?"1":"")+part.toLowerCase()}>{part}</RollDice>;
		if(!term) return part;
		const hint=modifierHint(part,uk);
		const title=hint?.title ?? (uk && term.title ? term.title : term.name);
		const description=term.profiles ? term.short || "" : (uk?term.uk:term.en) || term.short || "";
		const kind=term.tab==="skills"?"skill":term.tab==="conditions"?"condition":"variantrule";
		return <Tooltip key={i} delay={350} content={<div className="CoCRef__preview"><strong>{title}</strong>
			{description && <div>{hint?.description ?? description.split("\n\n")[0]}</div>}</div>}>
			<button type="button" aria-label={hint ? part+" · "+title : undefined} className={"RulesLink RulesLink__"+kind+" CoCRef__term"}
				draggable
				onDragStart={e=>{
					e.stopPropagation();
					e.dataTransfer.setData(
						"application/x-prm-rules-link",
						JSON.stringify({type:kind,name:term.name,tab:term.tab}),
					);
					e.dataTransfer.setData("text/plain",term.name);
					e.dataTransfer.effectAllowed="copy";
				}}
				onClick={e=>{e.stopPropagation();links.open(term.tab,term.name);}}>{part}</button>
		</Tooltip>;
	})}</>;
}

export function RuleText({text,current}:{text:string;current:Pick<Entry,"name"|"tab">}) {
	return <>{text.split(/\r?\n\s*\r?\n/).map((block,i)=>{
		const lines=block.split(/\r?\n/);
		if(lines.every(line=>line.startsWith("- "))) return <ul className="CoCRef__bullets" key={i}>
			{lines.map((line,j)=><li key={j}><DiceText text={line.slice(2)} current={current}/></li>)}
		</ul>;
		return <p key={i}><DiceText text={block} current={current}/></p>;
	})}</>;
}
