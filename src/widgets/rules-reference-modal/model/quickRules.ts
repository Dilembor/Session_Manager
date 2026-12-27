import cards from "../../../../shared/cocQuickRules.json" with {type:"json"};

// The running server may still supply the old summaries without section IDs.
export function withQuickRules<T extends {tab:string}>(rows: T[]) {
	return [...cards, ...rows.filter(row => row.tab !== "quick")];
}
