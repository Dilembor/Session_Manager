import type { GameSystem } from "./GameSystem.ts";

export class GameSystemRegistry<T extends GameSystem> {
	readonly #systems = new Map<string, T>();

	constructor(systems: readonly T[]) {
		for (const system of systems) {
			const { id, contractVersion, dataVersion } = system.manifest;
			if (!/^[a-z][a-z0-9-]*$/.test(id)) throw new Error("Invalid game system ID");
			if (this.#systems.has(id)) throw new Error("Duplicate game system: " + id);
			if (contractVersion !== 1 || !Number.isSafeInteger(dataVersion) || dataVersion < 1) {
				throw new Error("Unsupported game system version: " + id);
			}
			this.#systems.set(id, system);
		}
		if (!this.#systems.size) throw new Error("No game systems registered");
	}

	list(): readonly T[] {
		return Array.from(this.#systems.values());
	}

	require(id: string): T {
		const system = this.#systems.get(id);
		if (!system) throw new Error("Unknown game system: " + id);
		return system;
	}

	select(url: URL, saved: string | null, current: string): T {
		if (url.pathname !== "/" || url.searchParams.has("drive")) return this.require(current);
		return this.require(url.searchParams.get("system") ?? saved ?? current);
	}
}
