import { DungeonReference } from "../../widgets/rules-reference-modal/index.js";
import { creatures } from "../../../shared/game-systems/systems/dnd55/creatures.ts";
import { encounter } from "../../../shared/game-systems/systems/dnd55/encounter.ts";
import { adventurerSheet } from "../../widgets/campaign-entity-card/index.js";
import { dice } from "../../../shared/game-systems/systems/dnd55/dice.ts";
import { buildDemoCampaignBundle } from "../../features/campaign-create/index.js";
import dndLayer1Sky from "../../assets/hero/dnd-layer-1-sky.webp";
import dndLayer2Mountains from "../../assets/hero/dnd-layer-2-mountains.webp";
import dndLayer3Castle from "../../assets/hero/dnd-layer-3-castle.webp";
import dndLayer3CastleDepth from "../../assets/hero/dnd-layer-3-castle-depth.webp";
import dndLayer4Valley from "../../assets/hero/dnd-layer-4-valley.webp";
import dndLayer4ValleyDepth from "../../assets/hero/dnd-layer-4-valley-depth.webp";
import dndLayer5Foreground from "../../assets/hero/dnd-layer-5-foreground.webp";
import dndLayer5ForegroundDepth from "../../assets/hero/dnd-layer-5-foreground-depth.webp";

const boardTabs = {
	Bestiary: "bestiary",
	Spells: "spells",
	Conditions: "conditions",
	Skills: "skills",
	Senses: "senses",
	Diseases: "diseases",
	"Variant Rules": "variantrules",
} as const;

export const ui = {
	boardTabs,
	reference: DungeonReference,
	dice,
	catalog: { rules: creatures, classic: true },
	encounter,
	characters: adventurerSheet,
	layeredHero: {
		layers: [
			{ id: "l1", src: dndLayer1Sky },
			{
				id: "l2",
				src: dndLayer2Mountains,
				haze: "linear-gradient(to top, color-mix(in srgb, #f4a261 18%, transparent), transparent 55%)",
			},
			{
				id: "l3",
				src: dndLayer4Valley,
				depthSrc: dndLayer4ValleyDepth,
				reliefX: 0.004,
				reliefY: 0.0022,
				haze: "linear-gradient(to top, color-mix(in srgb, #1c2e3a 28%, transparent), transparent 45%)",
			},
			{
				id: "l4",
				src: dndLayer3Castle,
				depthSrc: dndLayer3CastleDepth,
				reliefX: 0.0055,
				reliefY: 0.003,
			},
			{
				id: "l5",
				src: dndLayer5Foreground,
				depthSrc: dndLayer5ForegroundDepth,
				reliefX: 0.0095,
				reliefY: 0.005,
			},
		] as const,
	},
	buildDemoCampaignBundle,
};
