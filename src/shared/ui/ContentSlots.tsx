import { createContext, useContext, type ComponentType } from "react";

export interface ContentSlots {
	DiceText: ComponentType<{ text: string }>;
	RollTable?: ComponentType<{
		table: { name: string; column: string; rows: string[]; ends?: number[] };
		keepOpen?: boolean;
	}>;
	ImageDropzone: ComponentType<{
		initialCategory: string;
		defaultImageName: string;
		onUploadSuccess(image: {url: string}): void;
	}>;
}

const Slots = createContext<ContentSlots | null>(null);
export const ContentSlotsProvider = Slots.Provider;

export function useContentSlots() {
	const slots = useContext(Slots);
	if (!slots) throw new Error("Missing content slots");
	return slots;
}
