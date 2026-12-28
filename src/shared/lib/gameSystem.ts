import { legacyLibraryId } from "../../../shared/game-systems/compatibility.ts";
import type { GameSystemManifest } from "../../../shared/game-systems/contracts/GameSystem.ts";
import { systems } from "../../../shared/game-systems/registry.ts";

const key = "prm.lastGameSystem";
export let activeManifest: GameSystemManifest = systems.list()[0].manifest;
export function systemBase() {
	return "/systems/" + activeManifest.id;
}
export function systemApi(path: string) {
	return "/api" + systemBase() + path;
}
export function systemKey(name: string) {
	return activeManifest.id === legacyLibraryId ? name : "prm." + activeManifest.id + "." + name;
}
export function systemHref(id: string) {
	return new URL("/systems/" + systems.require(id).manifest.id + "/", location.href).href;
}
export async function initializeSystem() {
	const url = new URL(location.href);
	let saved: string | null = null;
	try { saved = localStorage.getItem(key); } catch { /* Private browsing. */ }
	const segment = url.pathname.match(/^\/systems\/([^/]+)/)?.[1];
	const selected = segment ? systems.require(segment) : systems.select(url, saved, url.pathname === "/" ? systems.list()[0].manifest.id : legacyLibraryId);
	const response = await fetch("/api/systems", { cache: "no-store" });
	if (!response.ok) throw new Error("Restart RunProject to enable game system selection.");
	const available: Array<{ id: string }> = await response.json();
	if (!available.some(item => item.id === selected.manifest.id)) throw new Error("Game system unavailable.");
	activeManifest = selected.manifest;
	if (!segment) {
		url.pathname = systemBase() + url.pathname;
		url.searchParams.delete("system");
		history.replaceState(history.state, "", url);
	}
	if (url.pathname === systemBase() + "/" && !url.searchParams.has("drive")) {
		try { localStorage.setItem(key, activeManifest.id); } catch { /* Private browsing. */ }
	}
	return activeManifest.id;
}
