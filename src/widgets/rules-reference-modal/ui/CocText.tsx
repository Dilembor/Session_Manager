import { createContext, useContext } from "react";
import { Tooltip } from "../../../shared/ui/index.js";
import { lang } from "../../../shared/lib/index.js";
import { RollDice } from "../../../features/dice/index.js";
import { buildTerms, type Entry } from "../model/cocTerms.ts";
import "../../../assets/components/RulesLink.css";
import "./CocReference.css";

type Links = {split:ReturnType<typeof buildTerms>;open:(tab:string,name:string)=>void};
export const TermContext=createContext<Links|null>(null);

export function DiceText({text,current}:{text:string;current?:Pick<Entry,"name"|"tab">}) {
	const links=useContext(TermContext);
	if(!links) return <>{text}</>;
	const uk=lang.getLanguage()==="uk";
	return <>{links.split(text,current).map(({part,term,dice},i)=>{
		if(dice) return <RollDice key={i} formula={(/^d/i.test(part)?"1":"")+part.toLowerCase()}>{part}</RollDice>;
		if(!term) return part;
		const title=uk && term.title ? term.title : term.name;
		const description=term.profiles ? term.short || "" : (uk?term.uk:term.en) || term.short || "";
		const kind=term.tab==="skills"?"skill":term.tab==="conditions"?"condition":"variantrule";
		return <Tooltip key={i} delay={350} content={<div className="CoCRef__preview"><strong>{title}</strong>
			{description && <div>{description.split("\n\n")[0]}</div>}</div>}>
			<button type="button" className={"RulesLink RulesLink__"+kind+" CoCRef__term"}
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
