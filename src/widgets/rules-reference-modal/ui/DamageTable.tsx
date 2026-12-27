import { DiceText, RuleText } from "./CocText.tsx";

export function DamageTable({text,uk}:{text:string;uk:boolean}) {
	const rows = text.split(/(?:\r?\n)+/).map(line=>line.split(" · "));
	const name = uk ? "Інші види шкоди" : "Other Forms of Damage";
	if (rows.some(row=>row.length!==3)) return <RuleText text={text} current={{tab:"wounds",name}}/>;
	return <div className="ParserTable__wrapper">
		<div className="ParserTable__caption">{name}</div>
		<table className="ParserTable" aria-label={name}>
			<thead><tr>
				<th>{uk?"Тяжкість":"Severity"}</th>
				<th>{uk?"Шкода за випадок або раунд":"Damage per incident or round"}</th>
				<th>{uk?"Приклади":"Examples"}</th>
			</tr></thead>
			<tbody>{rows.map(([level,damage,examples])=><tr key={level}>
				<td><strong>{level}</strong></td>
				<td><DiceText text={damage}/></td>
				<td><DiceText text={examples}/></td>
			</tr>)}</tbody>
		</table>
	</div>;
}
