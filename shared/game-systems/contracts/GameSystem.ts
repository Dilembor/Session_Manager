export interface GameSystemManifest {
	readonly id: string;
	readonly name: string;
	readonly contractVersion: number;
	readonly version: string;
	readonly dataVersion: number;
	readonly databaseUpdates?: boolean;
	readonly assistant?: boolean;
	readonly fixedRuleset?: string;
	readonly defaultTables?: boolean;
	readonly presets?: readonly {id: string; name: string; column: string; rows: string[]; ends?: number[]}[];
	readonly mediaFolders?: readonly string[];
	readonly catalogCache?: "no-store";
	readonly icon: string;
	readonly accentColor: string;
	readonly terminology: {
		readonly character: string;
		readonly screen: string;
		readonly facilitator: string;
	};
}

export interface GameSystem {
	readonly manifest: GameSystemManifest;
}
