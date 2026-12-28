import cards from "../../../../shared/cocQuickRules.json";
import type { ReactNode } from "react";
import { Icon } from "../../../shared/ui/index.js";
import { lang } from "../../../shared/lib/index.js";
import { DiceText } from "./CocText.tsx";
import "./QuickRule.css";

export const sections = [
	["movement","Movement","Рух","boot"],
	["melee","Melee & Throw","Ближній бій і кидки","swords"],
	["firearms","Firearms","Стрільба","dice"],
	["evasive","Evasive","Захист","shield"],
	["modifiers","Modifiers","Модифікатори","plus"],
] as const;

export function quickCost(code:string) {
	const costs:Record<string,string[]> = {
		M:["1 Move","1 рух"], C:["1 Combat Action","1 бойова дія"],
		T:["1 Turn","1 хід"], E:["1 Evasive Action","1 захисна дія"],
	};
	return costs[code]?.[lang.getLanguage()==="uk"?1:0] ?? "";
}

export function QuickRule({name,cost,text,children}:{name:string;cost:string;text:string;children?:ReactNode}) {
	const rule = cards.find(card=>card.name===name || card.title===name);
	return <article className="QuickRule">
		{rule && <img className="QuickRule__picture" src={"/coc7/quick/"+rule.picture+".png"} width={76} height={76} alt="" draggable={false}/>}
		<div className="QuickRule__body">
		<header><strong>{name}</strong>{cost && <small>{cost}</small>}{children}</header>
		{rule && <div className="QuickRule__hint">{lang.getLanguage()==="uk"?rule.hint.uk:rule.hint.en}</div>}
		<div className="QuickRule__effect">{text.split(/(\+\d+[BP])/g).map((part,i)=> i%2 ?
			<b key={i} className={part.endsWith("B")?"QuickRule__bonus":"QuickRule__penalty"}><DiceText text={part} current={{name,tab:"quick"}}/></b> :
			<DiceText key={i} text={part} current={{name,tab:"quick"}}/>)}</div>
	</div></article>;
}

export function QuickSection({section,children,action}:{section:typeof sections[number];children:ReactNode;action?:ReactNode}) {
	const [,en,uk,icon] = section;
	return <section className="QuickSection">
		<h3><Icon name={icon} size={16}/>{lang.getLanguage()==="uk"?uk:en}{action}</h3>
		<div>{children}</div>
	</section>;
}
