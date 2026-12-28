import type { ReferenceTabId } from "../../../../widgets/rules-reference-modal/index.js";
import { createContext, useContext, type ComponentType, type ReactNode } from "react";
import type { ZoomProps } from "./KeeperImage.tsx";

type Data = Record<string, unknown>;
export interface PanelRuleLinkRef {
	type: string;
	name: string;
	tab?: string;
}
export interface PanelCatalog {
	Terms: ComponentType<{ children: ReactNode }>;
	Picker: ComponentType<{ tab: string; add(kind: string, name: string, data: Data): void; tabsPrefix?: ReactNode }>;
	categories: Record<string,string>;
	Tile: ComponentType<ZoomProps & {name: string; data: Data}>;
	matches(data: Data): boolean;
	search(signal: AbortSignal): Promise<{kind: string; name: string; data: Data}[]>;
	resolveRuleLink?(
		ref: PanelRuleLinkRef,
		signal: AbortSignal,
	): Promise<{ kind: string; name: string; data: Data } | null>;
}
const Context = createContext<PanelCatalog | null>(null);
export const PanelCatalogProvider = Context.Provider;
export const usePanelCatalog = () => useContext(Context);

export type BoardTabs = Readonly<Record<string, ReferenceTabId>>;
const Tabs = createContext<BoardTabs | null>(null);
export const BoardTabsProvider = Tabs.Provider;
export const useBoardTabs = () => useContext(Tabs);
