import { systems } from "../../../shared/game-systems/registry.ts";
import { homedir } from "node:os";
import { createHistoryService } from "../history/application/historyService.ts";
import { historyService as defaultHistory } from "../history/runtime.ts";
import { createRealtime, realtime as defaultRealtime } from "../../realtime.ts";
import { createLibraryGate, libraryGate as defaultGate } from "../backups/libraryGate.ts";
import { createBackupRuntime, backupCommands, backupLibrary, reviewBackup, drive as defaultDrive } from "../backups/runtime.ts";
import { createDriveSync } from "../drive/driveSync.ts";
import { registrations } from "./registrations.ts";
import { legacyLibraryId } from "../../../shared/game-systems/compatibility.ts";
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
	const keys = ["theme", "campaignAiBasePrompts", "campaignImagePromptBasePrompts"];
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

async function createSystemContext(db: SqliteStorage, systemId: string, global: SettingsRepository) {
	const { manifest } = systems.require(systemId);
	const module = registrations[manifest.id];
	if (!module) throw new Error("Missing server module for " + systemId);
	if ("assistant" in manifest && manifest.assistant && !module.chatInstructions) {
		throw new Error("Missing assistant instructions for " + systemId);
	}
	await db.initializeStorage();
	await db.ensureDir(db.IMAGES_DIR);
	const catalog = module.catalog?.(db);
	await catalog?.initialize();
	const primary = db === storage;
	const historyService = primary ? defaultHistory : createHistoryService(db);
	const libraryGate = primary ? defaultGate : createLibraryGate();
	const realtime = primary ? defaultRealtime : createRealtime();
	const accountRoot = process.env.LOCALAPPDATA || homedir();
	const drive = primary ? defaultDrive : createDriveSync({ system: systemId, profileRoot: db.DATA_DIR, accountRoot });
	const backups = primary ? { backupCommands, backupLibrary, reviewBackup } : createBackupRuntime({
		storage: db, drive, historyService, libraryGate, systemId, notifyLibraryReplacement: realtime.notifyLibraryReplacement,
	});
	const settingsRepository = systemId === legacyLibraryId ? global : scopedSettings(db, global);
	const assistant = "assistant" in manifest && manifest.assistant ? {
		name: manifest.name,
		module,
		storage: systemId === legacyLibraryId ? db : Object.assign(Object.create(db) as SqliteStorage, {
			readSettings: () => settingsRepository.read(),
			updateSettings: settingsRepository.update,
		}),
	} : undefined;
	return {
		...bindDatabase(db), manifest, dataVersion: manifest.dataVersion, ...backups, catalog, storage: db, systemId,
		characterRules: module.characterRules, encounterRules: module.encounterRules,
		historyService, libraryGate, realtime, drive,
		settingsRepository, assistant,
	};
}

export type SystemContext = Awaited<ReturnType<typeof createSystemContext>>;

export function createSystemContexts(root: SqliteStorage) {
	// Only validated registrations can determine a library directory.
	const stores = new Map<string, SqliteStorage>();
	for (const { manifest: { id } } of systems.list()) {
		const dataDir = path.join(root.DATA_DIR, "systems", id);
		stores.set(id, id === legacyLibraryId ? root : createSqliteStorage({
			dataDir, rootDir: dataDir, dbPath: path.join(dataDir, id + ".sqlite"),
		}));
	}
	const global = createSqliteSettingsRepository(root);
	const opened = new Map<string, Promise<SystemContext>>();

	async function open(id: string): Promise<SystemContext> {
		const db = stores.get(id);
		if (!db) throw new Error("Unknown game system");
		const existing = opened.get(id);
		if (existing) return existing;
		const pending = createSystemContext(db, id, global).catch((error) => {
			opened.delete(id);
			if (db !== root) db.close();
			throw error;
		});
		opened.set(id, pending);
		return pending;
	}

	return {
		open,
		// The caller owns the root connection.
		async close() {
			await Promise.allSettled(opened.values());
			for (const db of stores.values()) if (db !== root) db.close();
			opened.clear();
		},
	};
}

export const systemContexts = createSystemContexts(storage);
