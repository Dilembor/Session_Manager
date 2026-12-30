import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile, readdir } from "node:fs/promises";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import path from "node:path";
import { stage } from "./fixtures/stage.mjs";
import { dice, characterRules, encounterRules } from "./fixtures/minimal.ts";
import { rollDiceFormula } from "../../src/shared/lib/dice.js";
import { driveIdentity } from "../../shared/game-systems/compatibility.ts";
import { systems } from "../../shared/game-systems/registry.ts";

test("independent 2d6 system has three attributes, delay order and persistent Momentum", () => {
	assert.equal(rollDiceFormula(dice.initialFormula, { random: () => 0 }).total, 2);
	assert.equal(rollDiceFormula(dice.initialFormula, { random: () => 0.999 }).total, 12);
	const person = characterRules.defaults({});
	assert.deepEqual(Object.keys(person), ["might", "focus", "heart"]);
	const updated = characterRules.adapter.write({ systemData: person }, { focus: 5 });
	assert.equal(characterRules.summary(updated), "might 1 · focus 5 · heart 1");
	assert.deepEqual(characterRules.validate({ heart: 7 }), ["heart"]);
	const rows = [{ initiative: 3 }, {}, { initiative: 0 }, { initiative: 2 }];
	assert.deepEqual(encounterRules.order(rows), [rows[2], rows[3], rows[0], rows[1]]);
	const [resource] = encounterRules.resources({});
	assert.equal(resource.name, "Momentum");
	assert.equal(encounterRules.resources({}, [{ ...resource, left: 0 }])[0].left, 0);
	assert.deepEqual(encounterRules.resources({}, [], ["Momentum"]), []);
});

const all = [...systems.list().map(s => s.manifest.id), "minimal"];
for (const ids of [...all.map(id => [id]), all]) {
	test("production startup and shared HTTP contracts for " + ids.join(" + "), { timeout: 45000 }, async () => {
		const root = await mkdtemp(path.join(process.cwd(), ".tmp-system-matrix-"));
		let child, exit;
		try {
			await stage(root, ids);
			const socket = createServer().listen(0, "127.0.0.1");
			await once(socket, "listening");
			const { port } = socket.address();
			await new Promise(resolve => socket.close(resolve));
			const origin = "http://127.0.0.1:" + port;
			child = spawn(process.execPath, ["server/server.ts"], { cwd: root, stdio: ["ignore", "pipe", "inherit"],
				env: { ...process.env, PORT: String(port), PRM_HOST: "127.0.0.1", PRM_DATA_DIR: path.join(root, "temporary"), LOCALAPPDATA: root } });
			exit = once(child, "exit");
			await Promise.race([exit.then(() => { throw Error("Server startup failed"); }), new Promise(resolve => {
				child.stdout.on("data", line => { if (String(line).includes("Server running")) resolve(); });
			})]);
			assert.deepEqual((await (await fetch(origin + "/api/systems")).json()).map(m => m.id), ids);
			assert.equal(new Set(ids.map(id => driveIdentity(id).syncKey)).size, ids.length);
			for (const id of ids) {
				const base = origin + "/api/systems/" + id + "/";
				async function api(route, body) {
					const response = await fetch(base + route, body === undefined ? {} : {
						method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
					});
					const result = await response.json();
					assert.ok(response.ok, route + JSON.stringify(result));
					return result;
				}
				assert.deepEqual(await api("campaigns"), []);
				assert.ok(await api("settings"));
				const { slug } = await api("campaigns", { name: "Same", description: id });
				const people = "campaigns/" + slug + "/entities/characters";
				await api(people, { firstName: "Міра" });
				const [person] = await api(people);
				assert.equal(person.firstName, "Міра");
				if (id === "minimal") {
					for (const key of ["level","class","spells","race"]) assert.ok(!(key in person));
					assert.deepEqual(characterRules.adapter.read(person), characterRules.defaults({}));
					assert.deepEqual(await api("settings/database/initialize", {}), { sources: [] });
					assert.equal((await fetch(base + "ai")).status, 403);
				}
				await api("campaigns/" + slug + "/sessions", { name: id, data: { scenes: [], notes: [] } });
				const [bundle] = await api("export-all");
				assert.equal(bundle.systemId, id);
				assert.equal(bundle.dataVersion, 1);
				assert.equal(bundle.meta.description, id);
				assert.equal(bundle.sessions.length, 1);
				assert.equal((await api("campaigns")).length, 1);
			}
			for (const id of all.filter(id => !ids.includes(id))) {
				assert.equal((await fetch(origin + "/api/systems/" + id + "/campaigns")).status, 404);
			}
		} finally {
			if (child && child.exitCode === null) child.kill();
			if (exit) await exit;
			await rm(root, { recursive: true, force: true, maxRetries: 4 });
		}
	});
}

test("core contracts, transport, storage and routes have no concrete rules imports", async () => {
	const files = ["scripts/run-project.mjs", "shared/encounterBoard.ts", "src/App.tsx", "src/main.tsx", "server/mountLibrary.ts", "server/server.ts",
		"server/modules/gameSystems/databases.ts", "server/modules/gameSystems/aiInstructions.ts", "src/app/game-systems/GameSystemProvider.tsx", "src/app/game-systems/SystemPicker.tsx"];
	for (const directory of ["shared/game-systems/contracts", "shared/game-systems/mechanics", "server/storage",
		"server/routes", "server/modules/drive", "src/shared/api", "src/shared/model", "src/shared/ui"]) {
		for (const file of await readdir(directory, { recursive: true })) {
			if (/\.[jt]sx?$/.test(file)) files.push(path.join(directory, file));
		}
	}
	for (const file of files) {
		const source = await readFile(file, "utf8");
		assert.doesNotMatch(source, /(?:from\s*|import\s*\()["'][^"']*systems\/(?:dnd55|coc7)\//, file);
		assert.doesNotMatch(source, /(?:===|!==)\s*["'](?:dnd55|coc7)["']/, file);
	}
});
