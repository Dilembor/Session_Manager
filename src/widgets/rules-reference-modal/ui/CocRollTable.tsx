import { lang } from "../../../shared/lib/index.js";
import { DiceText } from "./CocText.tsx";
import { useEffect, useId, useRef, useState } from "react";
import { RollDice, useDiceRequestRuntime } from "../../../features/dice/index.js";
import type { RollTable } from "../model/referenceTable.ts";
import "./CocRollTable.css";

export default function CocRollTable({table, keepOpen=false}:{table:RollTable; keepOpen?:boolean}) {
	const id = useId();
	const {usePublishedRoll} = useDiceRequestRuntime();
	const roll = usePublishedRoll();
	const [selected,select] = useState<number>();
	const [manual,setManual] = useState("");
	const uk = lang.getLanguage()==="uk";
	const row = useRef<HTMLTableRowElement>(null);
	const sides = table.ends?.at(-1) ?? table.rows.length;
	const die = "D"+sides;
	const index = selected === undefined ? -1 : table.ends ? table.ends.findIndex(end => selected <= end) : selected - 1;
	useEffect(()=>{
		const context = roll?.context as {type?:string;id?:string}|undefined;
		const total = (roll?.result as {total?:number})?.total;
		if (context?.type==="cocTable" && context.id===id && total && total > 0 && total <= sides) {
			setManual("");
			select(total);
		}
	},[roll,id,sides]);
	useEffect(()=>{
		if (selected) row.current?.scrollIntoView({block:"nearest",inline:"nearest"});
	},[selected,roll?.context && (roll.context as {id?:string}).id===id ? roll : null]);
	return (<>
		{keepOpen && <label className="CocRollTable__manual">
			{uk ? "Кидок гравця" : "Player roll"}
			<input inputMode="numeric" placeholder={"1–"+sides} value={manual}
				onFocus={event=>event.currentTarget.select()}
				onChange={event=>{
					const value = event.currentTarget.value;
					if (!/^\d{0,3}$/.test(value) || Number(value)>sides) return;
					setManual(value);
					select(value === "00" ? sides : Number(value) || undefined);
				}}
				onKeyDown={event=>{
					if (event.key==="Enter") row.current?.scrollIntoView({block:"nearest"});
				}}/>
		</label>}
		<div className="ParserTable__wrapper CocRollTable" style={keepOpen ? {overflow:"auto"} : undefined}>
			<div className="ParserTable__caption">
				<span>{table.name}</span>
				<span role="status">{selected && <>{die} → {selected}<span className="CocRollTable__spoken"> {table.rows[index]}</span></>}</span>
			</div>
			<table className="ParserTable" aria-label={table.name}>
				<thead><tr>
					<th scope="col"><RollDice formula={"1"+die.toLowerCase()} context={{type:"cocTable",id,keepOpen}}>{die}</RollDice></th>
					<th scope="col">{table.column.split(/(1D10\b)/i).map((part,i) =>
						i % 2 ? <RollDice key={i} formula="1d10">{part}</RollDice> : part
					)}</th>
				</tr></thead>
				<tbody>{table.rows.map((text,i)=>
					<tr key={i} aria-current={index===i?"true":undefined} ref={index===i?row:null}>
						<td>{table.ends ? ((table.ends[i-1] ?? 0)+1)+"–"+table.ends[i] : i+1}</td>
						<td>{table.ends && text.includes(":") ? <>
							<strong>{text.slice(0,text.indexOf(":")+1)}</strong>{text.slice(text.indexOf(":")+1)}
						</> : <DiceText text={text}/>}</td>
					</tr>)}</tbody>
			</table>
		</div>
	</>);
}
