import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { createSqliteStorage } from "../../server/storage.ts";
import { createSystemContexts } from "../../server/modules/gameSystems/databases.ts";
import { checkArchiveSystem, parseArchivePayload, tagJsonBundle } from "../../server/modules/backups/application/backupCommands.ts";

for (const id of ["dnd55", "coc7"]) {
	test(id + " validates versions before writes and recovers legacy archives and safety copies", async () => {
		const dataDir = await mkdtemp(path.join(tmpdir(), "prm-versions-"));
		const db = createSqliteStorage({ dataDir });
		const contexts = createSystemContexts(db);
		try {
			const context = await contexts.open(id);
			const commands = context.backupCommands;
			assert.equal(context.databasePath, path.join(dataDir, id === "dnd55" ? "prm.sqlite" : "systems/coc7/coc7.sqlite"));
			const { slug } = await context.campaigns.create({ payload: { name: "Київ", description: "Перша" } });
			const snapshot = await commands.exportSyncPayload();
			const full = await commands.exportAllArchive();
			const partial = await commands.exportPartialArchive({ slug, sections: "sessions" });
			const single = await commands.exportCampaignArchive({ slug });
			const bundle = tagJsonBundle((await commands.exportAll())[0], id);
			for (const value of [bundle, snapshot, ...[full, partial, single].map(file => parseArchivePayload(file.buffer))]) {
				assert.equal(value.systemId, id);
				assert.equal(value.gameSystem, id);
				assert.equal(value.dataVersion, 1);
				checkArchiveSystem(value, false, id);
			}
			const legacy = structuredClone(snapshot);
			delete legacy.systemId;
			delete legacy.dataVersion;
			checkArchiveSystem(legacy, false, id);
			const untagged = structuredClone(legacy);
			delete untagged.gameSystem;
			if (id === "coc7") assert.throws(() => checkArchiveSystem(untagged, false, id), { status: 400 });
			else checkArchiveSystem(untagged, false, id);
			const local = checkArchiveSystem(untagged, true, id);
			assert.equal(local.systemId, id);
			const restore = payload => commands.importArchive({ payload, strategy: "wipe_and_replace" });
			const other = id === "dnd55" ? "coc7" : "dnd55";
			for (const patch of [{ systemId: other }, { gameSystem: other }, { systemId: null },
				...[2, 0, -1, "1", null, 1.5].map(dataVersion => ({ dataVersion }))]) {
				await assert.rejects(restore({ ...snapshot, campaigns: [], ...patch }), { status: 400 });
				await assert.rejects(commands.importPartialArchive({ slug, payload: { ...parseArchivePayload(partial.buffer), ...patch } }), { status: 400 });
				await assert.rejects(commands.importAll({ payload: [bundle, { ...bundle, ...patch }], strategy: "wipe_and_replace" }), { status: 400 });
				assert.throws(() => checkArchiveSystem({ ...snapshot, ...patch }, true, id), { status: 400 });
			}
			const nested = structuredClone(snapshot);
			nested.campaigns[0].bundle.dataVersion = 2;
			await assert.rejects(restore(nested), { status: 400 });
			assert.deepEqual((await commands.exportSyncPayload()).campaigns, snapshot.campaigns);
			await restore(legacy);
			await context.campaigns.update({ slug, patch: { description: "Друга" } });
			await assert.rejects(context.reviewBackup(full.buffer, local, "expired"), { status: 409 });
			const preview = await context.reviewBackup(full.buffer, local);
			await context.reviewBackup(full.buffer, local, preview.token);
			assert.equal((await context.campaigns.get(slug)).description, "Перша");
			const backups = path.join(context.storage.DATA_DIR, "backups");
			const name = (await readdir(backups)).find(item => item.startsWith("safety-"));
			const safety = parseArchivePayload(await readFile(path.join(backups, name)));
			await contexts.close();
			db.close();
			const restarted = await contexts.open(id);
			assert.equal((await restarted.campaigns.get(slug)).description, "Перша");
			await restarted.backupCommands.importArchive({ payload: safety, strategy: "wipe_and_replace" });
			assert.equal((await restarted.campaigns.get(slug)).description, "Друга");
		} finally {
			await contexts.close();
			db.close();
			await rm(dataDir, { recursive: true, force: true });
		}
	});
}
