import { madnessTables } from "./madnessTables.ts";
import type { GameSystemManifest } from "../../contracts/GameSystem.ts";

export const manifest = {
	id: "coc7",
	name: "Call of Cthulhu 7e",
	contractVersion: 1,
	version: "1.0.0",
	dataVersion: 1,
	assistant: true,
	fixedRuleset: "CoC 7e",
	presets: madnessTables,
	mediaFolders: ["coc7"],
	catalogCache: "no-store",
	icon: "book",
	accentColor: "#adf5dc",
	terminology: {
		character: "Investigator",
		screen: "Keeper screen",
		facilitator: "Keeper",
	},
} as const satisfies GameSystemManifest;
