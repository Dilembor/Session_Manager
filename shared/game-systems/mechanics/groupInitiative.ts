import type { BoardMonsterLike } from "../../encounterBoard.ts";

export const groupPhases = [
		{ id: "p1", name: "Players I" },
		{ id: "dm", name: "DM Phase" },
		{ id: "p2", name: "Players II" },
	];
export const SYSTEM_PHASE_IDS = new Set(groupPhases.map(phase => phase.id));

export function participantPhase(m: BoardMonsterLike, dc: number) {
	if (m.participantType !== "character") return "dm";
	if (
		m.initiative == null ||
		String(m.initiative).trim() === "" ||
		!Number.isFinite(Number(m.initiative))
	) {
		return null;
	}
	return Number(m.initiative) >= dc ? "p1" : "p2";
}

const GROUP_INITIATIVE_ORDER: Record<string, number> = {
	p1: 0,
	dm: 1,
	p2: 2,
};

export function orderGroupInitiativeParticipants<T extends BoardMonsterLike>(
	monsters: readonly T[],
	dc: number,
): T[] {
	return [...monsters].sort((a, b) => {
		const phaseA = participantPhase(a, dc);
		const phaseB = participantPhase(b, dc);
		const rankA = phaseA ? (GROUP_INITIATIVE_ORDER[phaseA] ?? 3) : 3;
		const rankB = phaseB ? (GROUP_INITIATIVE_ORDER[phaseB] ?? 3) : 3;
		return rankA - rankB;
	});
}

export function emptyPlayerPhase(monsters: BoardMonsterLike[], dc: number) {
	const groups = new Set(monsters.map((m) => participantPhase(m, dc)));
	if (!groups.has("p2")) return "p2";
	return groups.has("p1") ? null : "p1";
}
