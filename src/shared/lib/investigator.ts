export function investigatorSummary(character: Record<string, unknown>) {
	return [character.occupation, ...["dex", "hp", "san", "luck"].map(key => {
		const value = character[key];
		return value == null || value === "" ? "" : key.toUpperCase() + " " + value;
	})].filter(Boolean).join(" · ");
}
