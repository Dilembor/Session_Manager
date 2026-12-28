// Existing unscoped links, settings, account and database belong to this library.
export const legacyLibraryId: string = "dnd55";

export function driveIdentity(systemId: string) {
	if (systemId === legacyLibraryId) return {
		syncKey: "dndSync", archiveKey: "prmArchive", folderName: "DnD Session Manager", backupKey: "",
	};
	if (systemId === "coc7") return {
		syncKey: "prmCoc7Sync", archiveKey: "prmCoc7Archive", folderName: "PRM - Call of Cthulhu 7e", backupKey: "prmCoc7Backups",
	};
	if (!/^[a-z][a-z0-9-]*$/.test(systemId)) throw new Error("Invalid game system ID");
	const prefix = "prm-" + systemId + "-";
	return { syncKey: prefix + "sync", archiveKey: prefix + "archive", folderName: "PRM - " + systemId, backupKey: prefix + "backups" };
}
