import { libraryGate } from "./libraryGate.ts";
import { notifyLibraryReplacement } from "../../realtime.ts";
import { historyService } from "../history/runtime.ts";
import path from "node:path";
import { drive } from "../drive/driveSync.ts";
import storage from "../../storage.ts";
import { syncImageReader } from "../../storage/archives.ts";
import { createBackupCommands, defaultSystem } from "./application/backupCommands.ts";
import { createSqliteBackupRepository } from "./infrastructure/sqliteBackupRepository.ts";
import { createBackupLibrary, previewArchive } from "./infrastructure/backupLibrary.ts";

const defaults = { storage, drive, libraryGate, historyService, notifyLibraryReplacement, systemId: defaultSystem };
export function createBackupRuntime({ storage, drive, libraryGate, historyService, notifyLibraryReplacement, systemId }: typeof defaults) {
	const backupCommands = createBackupCommands(createSqliteBackupRepository(storage), { systemId });

	const backupLibrary = createBackupLibrary(
		path.join(storage.DATA_DIR, "backups"),
		() => backupCommands.exportAllArchive(),
		drive.cloudBackups,
	);
	drive.configure(backupCommands, syncImageReader, storage, backupLibrary.safety, {
		exclusive: libraryGate.exclusive,
		clearCampaign: historyService.clearCampaignHistory,
		notify: notifyLibraryReplacement,
	});

	async function reviewBackup(
		bytes: Buffer,
		payload: Record<string, unknown>,
		confirmation?: unknown,
	) {
		const current = await backupCommands.exportAllArchive();
		const preview = previewArchive(bytes, current.buffer);
		if (confirmation === undefined) return preview;
		if (confirmation !== preview.token)
			throw Object.assign(new Error("Data changed. Preview again."), { status: 409 });
		const affected = await storage.listExportableCampaignSlugs();
		await backupLibrary.safety(current.buffer);
		await backupCommands.importArchive({ payload, mode: "all", strategy: "wipe_and_replace" });
		return { affected };
	}
	return { backupCommands, backupLibrary, reviewBackup };
}
export { drive };
export const { backupCommands, backupLibrary, reviewBackup } = createBackupRuntime(defaults);
