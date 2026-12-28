import { homedir } from "node:os";
import { workerData } from "node:worker_threads";
import { createHistoryService } from "../history/application/historyService.ts";
import { historyService as defaultHistory } from "../history/runtime.ts";
import { createRealtime, realtime as defaultRealtime } from "../../realtime.ts";
import { createLibraryGate, libraryGate as defaultGate } from "../backups/libraryGate.ts";
import { createBackupRuntime, backupCommands, backupLibrary, reviewBackup, drive as defaultDrive } from "../backups/runtime.ts";
import { createDriveSync } from "../drive/driveSync.ts";
import { rulesFor } from "./activeRules.ts";
import { createCocCatalog } from "./catalog.ts";
import { internalHost } from "./internalHost.ts";
import type { SettingsRepository, SettingsRecord } from "../settings/application/ports/settingsRepository.ts";
import { createSqliteSettingsRepository } from "../settings/infrastructure/sqliteSettingsRepository.ts";
import path from "node:path";
import storage, { createSqliteStorage, type SqliteStorage } from "../../storage.ts";
import { SQLITE_SCHEMA_VERSION } from "../../db/schema.ts";
import { createCampaignCommands } from "../campaign/application/campaignCommands.ts";
import { createSqliteCampaignRepository } from "../campaign/infrastructure/sqliteCampaignRepository.ts";
import { createSessionCommands } from "../session/application/sessionCommands.ts";
import { createSqliteSessionRepository } from "../session/infrastructure/sqliteSessionRepository.ts";

function bindDatabase(db: SqliteStorage) {
	const campaigns = createCampaignCommands(createSqliteCampaignRepository(db));
	const sessions = createSessionCommands(createSqliteSessionRepository(db));
	return {
		schemaVersion: SQLITE_SCHEMA_VERSION,
		databasePath: db.DB_PATH,
		imagesDir: db.IMAGES_DIR,
		campaigns: {
			...campaigns,
			get: db.readCampaign,
			create: (input: Parameters<typeof campaigns.create>[0]) =>
				db.getDb().asyncTransaction(() => campaigns.create(input)),
		},
		sessions: {
			...sessions,
			create: (input: Parameters<typeof sessions.create>[0]) =>
				db.getDb().asyncTransaction(async () => {
					if (!(await db.campaignExists(input.campaignSlug))) {
						throw Object.assign(new Error("Campaign not found."), { status: 404 });
					}
					return sessions.create(input);
				}),
		},
		search: db.searchCampaignContent,
		preview: db.withCampaignPreview,
	};
}


function scopedSettings(db: SqliteStorage, global: SettingsRepository): SettingsRepository {
	const keys = ["campaignAiBasePrompts", "campaignImagePromptBasePrompts"];
	async function access(patch?: SettingsRecord) {
		const shared = { ...patch };
		const prompts: SettingsRecord = {};
		for (const key of keys) {
			if (Object.hasOwn(shared, key)) prompts[key] = shared[key];
			delete shared[key];
		}
		const settings = Object.keys(shared).length ? await global.update(shared) : await global.read();
		const local = Object.keys(prompts).length ? await db.updateSettings(prompts) : await db.readSettings();
		return { ...settings, ...Object.fromEntries(keys.map(key => [key, local[key as keyof typeof local]])) };
	}
	return { read: () => access(), update: access };
}

function workerSettings(): SettingsRepository {
	async function access(patch?: SettingsRecord) {
		const response = await fetch("http://" + internalHost() + ":" + workerData.mainPort + "/api/settings", {
			method: patch ? "PATCH" : "GET", headers: { "Content-Type": "application/json" },
			body: patch ? JSON.stringify(patch) : undefined,
		});
		if (!response.ok) throw Object.assign(new Error("Global settings unavailable"), { status: response.status });
		return await response.json() as SettingsRecord;
	}
	return { read: () => access(), update: access };
}

export function systemDirectory(root: string, systemId: string) {
	if (systemId !== "coc7") throw new Error("Unknown game system");
	return path.join(root, "systems", systemId);
}

async function createSystemContext(db: SqliteStorage, systemId: string, global: SettingsRepository) {
	await db.initializeStorage();
	await db.ensureDir(db.IMAGES_DIR);
	const catalog = systemId === "coc7" ? createCocCatalog(db) : undefined;
	await catalog?.initializeCocCatalog();
	const primary = db === storage;
	const historyService = primary ? defaultHistory : createHistoryService(db);
	const libraryGate = primary ? defaultGate : createLibraryGate();
	const realtime = primary ? defaultRealtime : createRealtime();
	const accountRoot = process.env.LOCALAPPDATA || homedir();
	const drive = primary ? defaultDrive : createDriveSync({ system: systemId, profileRoot: db.DATA_DIR, accountRoot });
	const backups = primary ? { backupCommands, backupLibrary, reviewBackup } : createBackupRuntime({
		storage: db, drive, historyService, libraryGate, systemId, notifyLibraryReplacement: realtime.notifyLibraryReplacement,
	});
	return {
		...bindDatabase(db), ...rulesFor(systemId), ...backups, catalog, storage: db, systemId,
		historyService, libraryGate, realtime, drive,
		settingsRepository: systemId === "dnd55" ? global : scopedSettings(db, global),
	};
}

export type SystemContext = Awaited<ReturnType<typeof createSystemContext>>;

export function createSystemContexts(dnd: SqliteStorage) {
	const dataDir = systemDirectory(dnd.DATA_DIR, "coc7");
	// Never derive a directory from a request or fall back to the D&D database.
	const stores = new Map<string, SqliteStorage>([
		["dnd55", dnd],
		["coc7", createSqliteStorage({ dataDir, rootDir: dataDir, dbPath: path.join(dataDir, "coc7.sqlite") })],
	]);
	const worker = dnd === storage && workerData?.system === "coc7";
	if (worker) { stores.clear(); stores.set("coc7", dnd); }
	const global = worker ? workerSettings() : createSqliteSettingsRepository(dnd);
	const opened = new Map<string, Promise<SystemContext>>();

	async function open(id: string): Promise<SystemContext> {
		const db = stores.get(id);
		if (!db) throw new Error("Unknown game system");
		const existing = opened.get(id);
		if (existing) return existing;
		const pending = createSystemContext(db, id, global).catch((error) => {
			opened.delete(id);
			if (db !== dnd) db.close();
			throw error;
		});
		opened.set(id, pending);
		return pending;
	}

	return {
		open,
		// D&D is owned by the original application and has its own lifecycle.
		async close() {
			await Promise.allSettled(opened.values());
			for (const db of stores.values()) if (db !== dnd) db.close();
			opened.clear();
		},
	};
}

export const systemContexts = createSystemContexts(storage);
