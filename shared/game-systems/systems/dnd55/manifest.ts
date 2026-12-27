import type { GameSystemManifest } from "../../contracts/GameSystem.ts";

export const manifest = {
	id: "dnd55",
	name: "D&D 5.5",
	contractVersion: 1,
	version: "1.0.0",
	dataVersion: 1,
	assistant: true,
	databaseUpdates: true,
	defaultTables: true,
	icon: "dice",
	accentColor: "#ffd492",
	terminology: {
		character: "Character",
		screen: "DM Screen",
		facilitator: "Dungeon Master",
	},
} as const satisfies GameSystemManifest;
