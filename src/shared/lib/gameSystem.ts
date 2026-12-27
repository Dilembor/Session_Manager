import { systems } from "../../../shared/game-systems/registry.ts";
const key = "prm.lastGameSystem";
export let activeManifest: ReturnType<typeof systems.require>["manifest"] = systems.list()[0].manifest;
export let coc = false;
let mainPort = "";

export function systemHref(id: string) {
	const url = new URL("/?system=" + id, location.href);
	if (coc && id === "dnd55") url.port = mainPort;
	return url.href;
}

export async function initializeSystem() {
	const url = new URL(location.href);
	let saved: string | null = null;
	try {
		saved = localStorage.getItem(key);
	} catch { /* Private browsing. */ }
	const preferred = systems.select(url, saved, "dnd55").manifest.id;
	const params = url.searchParams;
	const open = preferred === "coc7";
	const response = await fetch("/api/game-system" + (open ? "?open=coc7" : ""), {cache:"no-store"});
	// A running legacy PRM can serve a newer dist before its next restart.
	if (response.status === 404 && !open) {
		const health = await fetch("/api/health", { cache: "no-store" });
		if (health.ok && (await health.json()).ok === true) return "dnd55";
	}
	if (response.status === 404) throw new Error("Restart RunProject to enable game system selection.");
	if (!response.ok) throw new Error("Could not start the selected game system. Check the RunProject window.");
	const info = await response.json();
	activeManifest = systems.require(info.id).manifest;
	coc = info.id === "coc7";
	if (coc) {
		mainPort = import.meta.env.DEV && location.port === "3100" ? "3000" : String(info.mainPort);
		// Older CoC builds cached D&D responses for a week on this origin.
		const migrated = "prm.coc7.references.catalog1";
		try {
			if ("caches" in window && !localStorage.getItem(migrated)) {
				const keys = await caches.keys();
				await Promise.all(keys.filter(key => key.startsWith("prm-api-cache-")).map(key => caches.delete(key)));
				localStorage.setItem(migrated, "1");
			}
		} catch { /* Storage may be disabled. */ }
		return systems.require(info.id).manifest.id;
	}
	const current = systems.require(info.id).manifest.id;
	if (location.pathname === "/" && !params.has("drive")) {
		try { localStorage.setItem(key, open ? "coc7" : "dnd55"); } catch { /* Private browsing. */ }
	}
	if (!open) return current;
	const target = new URL("/?system=coc7", location.href);
	target.port = import.meta.env.DEV && location.port === "3000" ? "3100" : String(info.port);
	location.replace(target.href);
	return false;
}
