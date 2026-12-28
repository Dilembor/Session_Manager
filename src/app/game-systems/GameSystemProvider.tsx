import { loaders } from "./registrations.ts";
import { BoardTabsProvider, type BoardTabs, PanelCatalogProvider, type PanelCatalog } from "../../pages/encounter/index.js";
import { ReferenceContentProvider, type ReferenceContent } from "../../widgets/rules-reference-modal/index.js";
import { CreatureCatalogProvider, emptyCatalog, type CreatureCatalog } from "../../entities/bestiary/index.js";
import { basicSheet, CharacterSheetProvider, type CharacterSheet } from "../../widgets/campaign-entity-card/index.js";
import { createContext, useContext, useEffect, type ReactNode } from "react";
import { systems } from "../../../shared/game-systems/registry.ts";
import type { buildDemoCampaignBundle } from "../../features/campaign-create/index.js";
import { useGameSystemAccent } from "../../features/settings/index.js";
import { standardDice, type DiceRules } from "../../../shared/game-systems/contracts/DiceRules.ts";
import { basicEncounter, type EncounterRules } from "../../../shared/game-systems/contracts/EncounterRules.ts";
import { type ContentSlots, EncounterRulesProvider, DiceRulesProvider, GameManifestProvider } from "../../shared/ui/index.js";

export interface GameUI {
	dice?: DiceRules;
	boardTabs?: BoardTabs;
	content?: Partial<Pick<ContentSlots, "DiceText" | "RollTable">>;
	panels?: PanelCatalog;
	reference?: ReferenceContent;
	catalog?: CreatureCatalog;
	encounter?: EncounterRules;
	characters?: CharacterSheet;
	theme?: { workspaceClass: string; accentAttribute: string };
	buildDemoCampaignBundle?: typeof buildDemoCampaignBundle;
}

export async function loadGameSystem(id: string) {
	const { manifest } = systems.require(id);
	const { ui } = await loaders[manifest.id]();
	return { manifest, ui, assistant: "assistant" in manifest && manifest.assistant === true };
}

type ActiveSystem = Awaited<ReturnType<typeof loadGameSystem>>;
const Context = createContext<ActiveSystem | null>(null);

export function useGameSystem() {
	const system = useContext(Context);
	if (!system) throw new Error("Missing game system provider");
	return system;
}

export function GameSystemProvider({system, children}: {system: ActiveSystem; children: ReactNode}) {
	const accent = useGameSystemAccent();
	const {theme} = system.ui;
	useEffect(() => {
		if (!theme) return;
		document.body.classList.add(theme.workspaceClass);
		document.body.toggleAttribute(theme.accentAttribute, accent);
		return () => {
			document.body.classList.remove(theme.workspaceClass);
			document.body.removeAttribute(theme.accentAttribute);
		};
	}, [accent, theme]);
	return (
		<Context.Provider value={system}>
			<GameManifestProvider value={{ ...system.manifest, hasReference: !!system.ui.reference, hasCatalog: !!system.ui.catalog }}>
				<DiceRulesProvider value={system.ui.dice ?? standardDice}>
					<CharacterSheetProvider value={system.ui.characters ?? basicSheet}>
						<EncounterRulesProvider value={system.ui.encounter ?? basicEncounter}>
							<CreatureCatalogProvider value={system.ui.catalog ?? emptyCatalog}>
								<PanelCatalogProvider value={system.ui.panels ?? null}>
									<BoardTabsProvider value={system.ui.boardTabs ?? null}>
									<ReferenceContentProvider value={system.ui.reference ?? null}>{children}</ReferenceContentProvider>
								</BoardTabsProvider>
								</PanelCatalogProvider>
							</CreatureCatalogProvider>
						</EncounterRulesProvider>
					</CharacterSheetProvider>
				</DiceRulesProvider>
			</GameManifestProvider>
		</Context.Provider>
	);
}
