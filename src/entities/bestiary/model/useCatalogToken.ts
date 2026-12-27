import { useSyncExternalStore } from "react";
import { activeManifest } from "../../../shared/lib/gameSystem.ts";

const eventName = "prm:catalog-token";
function subscribe(refresh: () => void) {
	window.addEventListener(eventName, refresh);
	window.addEventListener("storage", refresh);
	return () => {
		window.removeEventListener(eventName, refresh);
		window.removeEventListener("storage", refresh);
	};
}

export function useCatalogToken(source: unknown, name: unknown) {
	const { id } = activeManifest;
	const key = !name || String(source).toUpperCase() === "CUSTOM" ? "" :
		"prm.token." + JSON.stringify([id, source || "", name]);
	const url = useSyncExternalStore(subscribe, () => {
		try { return key ? localStorage.getItem(key) : null; }
		catch { return null; }
	});
	function save(value: string | null) {
		if (value) localStorage.setItem(key, value);
		else localStorage.removeItem(key);
		window.dispatchEvent(new Event(eventName));
	}
	return {url, save: key ? save : undefined};
}
