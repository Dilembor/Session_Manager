import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

// Assemble a disposable installation. Only the three registration files vary.
export async function stage(root, ids, frontend = false) {
	const fixtures = "tests/game-systems/fixtures";
	const files = ["server", "shared", "package.json", fixtures];
	if (frontend) files.push("src", "index.html", "vite.config.js", "public", "tsconfig.json", "tsconfig.server.json", "database/questions.json", "database/random-encounters.json");
	for (const file of files) await cp(file, path.join(root, file), { recursive: true });
	const registrations = [
		["server/modules/gameSystems/registrations.ts", "minimal: serverModule,"],
		["src/app/game-systems/registrations.ts", 'minimal: () => import("../../../tests/game-systems/fixtures/minimalUi.tsx"),'],
	];
	const shared = "shared/game-systems/registry.ts";
	const sharedImports = ids.map(id => {
		const file = id === "minimal" ? "../../" + fixtures + "/minimal.ts" : "./systems/" + id + "/manifest.ts";
		return 'import { manifest as ' + id + ' } from "' + file + '";';
	});
	await writeFile(path.join(root, shared), [
		'import { GameSystemRegistry } from "./contracts/GameSystemRegistry.ts";',
		...sharedImports,
		"export const systems = new GameSystemRegistry([" + ids.map(id => "{manifest:" + id + "}").join(",") + "] as const);",
		'export type SystemId = ReturnType<typeof systems.require>["manifest"]["id"];',
	].join("\n"));
	for (const [file, minimal] of registrations) {
		if (!frontend && file.startsWith("src/")) continue;
		let source = await readFile(file, "utf8");
		source = source.split("\n").filter(line => {
			const key = line.match(/^\s+(dnd55|coc7):/)?.[1];
			return !key || ids.includes(key);
		}).join("\n");
		if (ids.includes("minimal")) {
			if (file.startsWith("server/")) source = 'import { serverModule } from "../../../tests/game-systems/fixtures/minimal.ts";\n' + source;
			source = source.replace(/};\s*$/, "\t" + minimal + "\n};\n");
		}
		await writeFile(path.join(root, file), source);
	}
	if (frontend && ids.includes("dnd55")) {
		await mkdir(path.join(root, "database"), { recursive:true });
		for (const file of [".initialized", "bestiary/all.json", "bestiary/legendarygroups.json", "spells/all.json",
			"conditions.json", "diseases.json", "senses.json", "skills.json", "sources.json", "variantrules.json"]) {
			await cp("database/" + file, path.join(root, "database", file));
		}
	}
}
