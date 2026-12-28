import quickRules from "../../../shared/cocQuickRules.json" with { type: "json" };
import { installBeasts } from "./installBeasts.ts";
import { createHash, randomUUID } from "node:crypto";
import structured from "./structuredRuleHashes.json" with { type: "json" };
import legacy from "./legacyCatalogHashes.json" with { type: "json" };
import fs from "node:fs/promises";
import path from "node:path";
import type { Express } from "express";
import type { SqliteStorage } from "../../storage.ts";


export function createCocCatalog(storage: SqliteStorage) {
	const directory = path.join(storage.DATA_DIR, "database");

	type Entry = {name:string; tab?:string; supplement?:string};
	const key = (row:Entry) => (row.tab ?? "skills") + "/" + row.name;

	// Upgrade only untouched entries from the original short catalog.
	async function expandLegacyEntries(file:string) {
		const target = path.join(directory, file);
		const data = JSON.parse(await fs.readFile(target, "utf8"));
		const rows:Entry[] = data.skill ?? data;
		const stock = JSON.parse(await fs.readFile(path.join(import.meta.dirname, "catalog", file), "utf8"));
		const replacements = new Map<string,Entry>((stock.skill ?? stock).map((row:Entry)=>[key(row),row]));
		let changed = false;
		for (const [index,row] of rows.entries()) {
			const id = key(row);
			const replacement = replacements.get(id);
			const digest = createHash("sha256").update(JSON.stringify(row)).digest("hex");
			if (replacement && (digest === legacy[id as keyof typeof legacy] ||
				digest === structured[id as keyof typeof structured])) {
				rows[index] = replacement;
				changed = true;
			}
		}
		if (file === "reference.json") {
			const installed = new Set(rows.map(key));
			for (const entry of replacements.values()) {
				if (entry.supplement === "hazards" && !installed.has(key(entry))) {
					rows.push(entry);
					changed = true;
				}
			}
		}
		if (!changed) return;
		const temp = target + "." + randomUUID();
		try {
			await fs.writeFile(temp, JSON.stringify(data,null,"\t")+"\n");
			await fs.rename(temp,target);
		} finally {
			await fs.rm(temp,{force:true});
		}
	}

	async function initializeCocCatalog() {
		await fs.cp(path.join(import.meta.dirname, "catalog"), directory, {recursive: true, force: false});
		await expandLegacyEntries("reference.json");
		await expandLegacyEntries("skills.json");
		await installBeasts(directory);
	}

	function mountCocCatalog(app: Express) {
		app.get("/api/coc7/reference", async (_req, res, next) => {
			try {
				const installed = await storage.readJson(path.join(directory, "reference.json")) as Entry[];
				// Old installs can still contain the retired quick summaries.
				const rules = [...quickRules, ...installed.filter(row=>row.tab!=="quick")];
				const skills = await storage.readJson(path.join(directory, "skills.json"));
				const spells = await storage.readJson(path.join(directory, "spells-coc7.json"));
				res.set("Cache-Control", "no-store").json({rules, skills, spells});
			} catch (error) { next(error); }
		});
		app.get("/api/coc7/deep-one.png", (_req, res) => res.sendFile(path.join(directory, "deep-one.png")));
	}
	return { initialize: initializeCocCatalog, mount: mountCocCatalog, sources: [{ source: "COC7", name: "Call of Cthulhu 7e" }] };
}
