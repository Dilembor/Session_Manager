import type { GameSystemManifest } from "../../../shared/game-systems/contracts/GameSystem.ts";

export const manifest = {
	id: "minimal",
	name: "Minimal",
	contractVersion: 1,
	version: "1.0.0",
	dataVersion: 1,
	icon: "dice",
	accentColor: "#447799",
	terminology: {
		character: "Hero",
		screen: "Screen",
		facilitator: "Guide",
	},
} as const satisfies GameSystemManifest;
