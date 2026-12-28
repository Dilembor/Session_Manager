import type { ReferenceTabId } from "../../../../widgets/rules-reference-modal/index.js";
import { createContext, useContext, type ComponentType, type ReactNode } from "react";
import type { ZoomProps } from "./KeeperImage.tsx";

type Data = Record<string, unknown>;
export interface PanelCatalog {
	Terms: ComponentType<{ children: ReactNode }>;
	Picker: ComponentType<{ tab: string; back(): void; add(kind: string, name: string, data: Data): void }>;
	Categories: ComponentType<{select(tab:string):void; openBestiary():void}>;
	Tile: ComponentType<ZoomProps & {name: string; data: Data}>;
	matches(data: Data): boolean;
	search(signal: AbortSignal): Promise<{kind: string; name: string; data: Data}[]>;
}
const Context = createContext<PanelCatalog | null>(null);
export const PanelCatalogProvider = Context.Provider;
export const usePanelCatalog = () => useContext(Context);

export type BoardTabs = Readonly<Record<string, ReferenceTabId>>;
const Tabs = createContext<BoardTabs | null>(null);
export const BoardTabsProvider = Tabs.Provider;
export const useBoardTabs = () => useContext(Tabs);
