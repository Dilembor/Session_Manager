import { createContext, useContext, type ComponentType } from "react";
import type { RulesReferenceModalContentInternalProps } from "./RulesReferenceModalContent.tsx";

export type ReferenceContent = ComponentType<RulesReferenceModalContentInternalProps>;
const Context = createContext<ReferenceContent | null>(null);
export const ReferenceContentProvider = Context.Provider;
export const useReferenceContent = () => useContext(Context);
