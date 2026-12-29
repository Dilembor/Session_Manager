import { plainNoteText } from "../../../../shared/notePreview.ts";
import { createHash } from "node:crypto";
import type { SqliteStorage } from "../../../storage.ts";
import { assistantModule, assistantName, buildChatSystemInstruction } from "../../gameSystems/aiInstructions.ts";
export { buildChatSystemInstruction };
import { hydrateEncounterContext } from "./encounterBestiaryContext.ts";
import {
	SYSTEM_PHASE_IDS,
	buildBoardGridMatrix,
	normalizeBoardState,
	type Board,
} from "../../../../shared/encounterBoard.ts";

export const MAX_RECENT_CHAT_MESSAGES = 12;
export const SUMMARY_TRIGGER_UNSUMMARIZED = 14;
export const SUMMARY_KEEP_RECENT = 10;
const CHARS_PER_TOKEN = 3.6;

type AnyRecord = Record<string, unknown>;

function isUkrainianLanguage(language: unknown): boolean {
	return String(language ?? "uk")
		.trim()
		.toLowerCase()
		.startsWith("uk");
}

export function estimateTokensFromText(text: unknown): number {
	const len = String(text || "").length;
	return len > 0 ? Math.ceil(len / CHARS_PER_TOKEN) : 0;
}

function resolveEntityDisplayName(entity: AnyRecord = {}): string {
	const first = String(entity.firstName || "").trim();
	const last = String(entity.lastName || "").trim();
	const combined = `${first} ${last}`.trim();
	return String(entity.name || combined || entity.title || "").trim();
}

function collectEntityMatchKeys(entity: AnyRecord = {}): string[] {
	const keys: string[] = [];
	const display = resolveEntityDisplayName(entity);
	if (display) keys.push(display.toLowerCase());
	if (entity.firstName) keys.push(String(entity.firstName).trim().toLowerCase());
	if (entity.name) keys.push(String(entity.name).trim().toLowerCase());
	if (entity.title) keys.push(String(entity.title).trim().toLowerCase());
	if (entity.slug) keys.push(String(entity.slug).trim().toLowerCase());
	return keys;
}

function stripIgnoredNotesFromEntity<T>(entity: T): T {
	if (!entity || typeof entity !== "object") return entity;
	const rec = entity as AnyRecord;
	if (!Array.isArray(rec.notes)) return entity;
	return {
		...rec,
		notes: rec.notes.filter((note) => !(note as AnyRecord | null)?._aiIgnored),
	} as unknown as T;
}

function encounterProfile(monster: AnyRecord) {
	const data = monster.coc7 as AnyRecord | undefined;
	if (!data) return {};
	const actions = Array.isArray(data.actions) ? data.actions as AnyRecord[] : [];
	return {
		dex: (data.stats as AnyRecord | undefined)?.DEX,
		hp: data.hp, armor: data.armor, san: data.san, db: data.db,
		attacks: actions.map(a => [a.name, String(a.skill) + "%", a.damage,
			a.damage && (a.addDb ? "plus DB" : "without DB")].filter(Boolean).join(" ")),
	};
}

function compactMonsterForContext(monster: AnyRecord = {}): AnyRecord {
	if (monster.coc7) return {id:monster.id, name:monster.name, type:monster.type, source:monster.source, coc7:monster.coc7};
	return {
		id: monster.id,
		name: monster.name,
		size: monster.size,
		type: monster.type,
		cr: monster.cr,
		ac: monster.ac,
		hp: monster.hp,
	};
}

function getEntitySelectionKey(entity: AnyRecord = {}): string {
	return String(
		entity?.id ?? entity?.slug ?? resolveEntityDisplayName(entity),
	).trim();
}

function getSceneSelectionKey(scene: AnyRecord = {}): string {
	return String(scene?.id ?? scene?.name ?? scene?.title ?? "").trim();
}

function getMonsterSelectionKey(monster: AnyRecord = {}): string {
	return String(monster?.id ?? monster?.name ?? "").trim();
}

function visibleCampaignNotes(notes: unknown) {
	if (!Array.isArray(notes)) return [];
	return notes.filter(note => note && !note._aiIgnored).map((note: AnyRecord) => {
		const id = String(note.id ?? "").trim()
			|| "legacy-" + createHash("sha256").update(JSON.stringify(note)).digest("hex");
		return { id, note };
	});
}

function filterByOptionalIds<T extends AnyRecord>(
	items: unknown,
	selectedIds: unknown,
	getKey: (item: T) => string,
): T[] {
	const list = Array.isArray(items) ? (items as T[]) : [];
	if (!Array.isArray(selectedIds)) return list;
	const allowed = new Set(
		selectedIds.map((id) => String(id ?? "").trim()).filter(Boolean),
	);
	return list.filter((item) => allowed.has(getKey(item)));
}

function resolveMentionedEntities({
	mentionedNames,
	characters,
	npcs,
	locations,
	session,
	customMonsters,
}: {
	mentionedNames?: unknown[];
	characters: AnyRecord[];
	npcs: AnyRecord[];
	locations: AnyRecord[];
	session?: AnyRecord | null;
	customMonsters: AnyRecord[];
}): Array<{
	id: unknown;
	slug?: unknown;
	name: string;
	scope: string;
	entityType: string;
	source?: string;
	data: AnyRecord;
}> {
	if (!Array.isArray(mentionedNames) || mentionedNames.length === 0) return [];
	const wanted = new Set(
		mentionedNames
			.map((n) => String(n || "").trim().toLowerCase())
			.filter(Boolean),
	);
	const results: Array<{
		id: unknown;
		slug?: unknown;
		name: string;
		scope: string;
		entityType: string;
		source?: string;
		data: AnyRecord;
	}> = [];
	const seenKeys = new Set<string>();

	const tryCollect = (items: unknown, entityType: string, scope: string) => {
		for (const item of Array.isArray(items) ? (items as AnyRecord[]) : []) {
			if (!item || typeof item !== "object") continue;
			const keys = collectEntityMatchKeys(item);
			if (!keys.some((k) => wanted.has(k))) continue;
			const name = resolveEntityDisplayName(item);
			const uniqueKey = `${scope}:${entityType}:${item.id ?? item.slug ?? name}`;
			if (seenKeys.has(uniqueKey)) continue;
			seenKeys.add(uniqueKey);
			results.push({
				id: item.id,
				slug: item.slug,
				name,
				scope,
				entityType,
				data: stripIgnoredNotesFromEntity(item),
			});
		}
	};

	tryCollect(characters, "character", "campaign");
	tryCollect(npcs, "npc", "campaign");
	tryCollect(locations, "location", "campaign");
	const sessionData = session?.data as AnyRecord | undefined;
	if (sessionData) {
		tryCollect(sessionData.npcs, "npc", "session");
		tryCollect(sessionData.locations, "location", "session");
		tryCollect(sessionData.scenes, "scene", "session");
		tryCollect(sessionData.encounters, "encounter", "session");
	}
	tryCollect(customMonsters, "monster", "bestiary");

	return results;
}

function findBestiaryIndexMonster(
	bestiaryIndex: unknown,
	rawName: unknown,
): AnyRecord | null {
	if (!(bestiaryIndex instanceof Map)) return null;
	const normalized = String(rawName || "").trim().toLowerCase();
	if (!normalized) return null;
	const preferred = assistantModule()?.preferredSource;
	for (const source of preferred ? ["CUSTOM", preferred] : ["CUSTOM", "XMM", "MM"]) {
		const direct = bestiaryIndex.get(`${normalized}|${source}`) as
			| AnyRecord
			| undefined;
		if (direct) return direct;
	}
	const prefix = `${normalized}|`;
	for (const [key, monster] of bestiaryIndex.entries() as IterableIterator<
		[string, AnyRecord]
	>) {
		if (
			key.startsWith(prefix) ||
			String(monster?.name || "")
				.trim()
				.toLowerCase() === normalized
		) {
			return monster;
		}
	}
	return null;
}

function compactEncounterForContext(encounter: AnyRecord): AnyRecord {
	const monsters = Array.isArray(encounter.monsters) ? (encounter.monsters as AnyRecord[]) : [];
	const board = normalizeBoardState(encounter.dmBoard as Partial<Board> | undefined, monsters);
	const { gridMatrix, freeCells } = buildBoardGridMatrix(board);
	return {
		...encounter,
		dmBoard: {
			cols: board.cols,
			rows: board.rows,
			gridMatrix,
			freeCells,
			custom: board.custom,
			dc: assistantModule()?.preferredSource ? undefined : board.dc,
			manualDC: assistantModule()?.preferredSource ? undefined : Boolean(board.manualDC),
			round: board.round,
			active: board.active,
			locked: board.locked,
			single: board.single,
			sidebar: board.sidebar,
			phases: assistantModule()?.encounterRules.automatic ? board.phases.filter(p => !SYSTEM_PHASE_IDS.has(p.id)) : board.phases,
			tiles: board.tiles.map((t) => ({
				id: t.id,
				kind: t.kind,
				name: t.name,
				x: t.x,
				y: t.y,
				w: t.w,
				h: t.h,
				...(t.kind === "notes"
					? {
							...(t.title !== undefined ? { title: t.title } : {}),
							...(t.text !== undefined ? { text: t.text } : {}),
						}
					: {}),
			})),
			hidden: board.hidden,
			ac: assistantModule()?.preferredSource ? undefined : board.ac,
			resources: board.resources,
			...(board.hiddenResources && Object.keys(board.hiddenResources).length > 0
				? { hiddenResources: board.hiddenResources }
				: {}),
		},
	};
}

export async function buildChatWorkspaceContext(
	{
		storage,
		filterSessionDataForAiContext,
	}: {
		storage: Pick<
			SqliteStorage,
			| "readCampaign"
			| "listEntities"
			| "readSession"
			| "readCustomBestiary"
			| "listSessions"
			| "getBestiaryIndex"
		> & Partial<Pick<SqliteStorage, "listRandomTables" | "listEncounterTemplates">>;
		filterSessionDataForAiContext: (data: AnyRecord) => AnyRecord;
	},
	{
		campaignSlug,
		workspaceContext = {},
		contextSettings = {},
		mentionedNames = [],
		commands = [],
		responseLanguage = "uk",
	}: {
		campaignSlug: string;
		workspaceContext?: AnyRecord;
		contextSettings?: AnyRecord;
		mentionedNames?: unknown[];
		commands?: string[];
		responseLanguage?: unknown;
	},
) {
	const isBestiaryScope = campaignSlug === "bestiary";
	const campaign = isBestiaryScope
		? null
		: await storage.readCampaign(campaignSlug);
	const sessionFileName =
		!isBestiaryScope && workspaceContext.sessionFileName
			? String(workspaceContext.sessionFileName).trim()
			: "";
	const encounterId =
		!isBestiaryScope &&
		workspaceContext.encounterId !== undefined &&
		workspaceContext.encounterId !== null &&
		workspaceContext.encounterId !== ""
			? String(workspaceContext.encounterId)
			: "";
	const sceneId =
		!isBestiaryScope &&
		workspaceContext.sceneId !== undefined &&
		workspaceContext.sceneId !== null &&
		workspaceContext.sceneId !== ""
			? String(workspaceContext.sceneId)
			: "";

	const [
		characters,
		npcs,
		locations,
		session,
		customBestiaryRaw,
		allSessions,
		randomTablesList,
		encounterTemplatesList,
	] = await Promise.all([
		isBestiaryScope
			? Promise.resolve([])
			: storage.listEntities(campaignSlug, "characters").catch(() => []),
		isBestiaryScope
			? Promise.resolve([])
			: storage.listEntities(campaignSlug, "npc").catch(() => []),
		isBestiaryScope
			? Promise.resolve([])
			: storage.listEntities(campaignSlug, "locations").catch(() => []),
		sessionFileName
			? storage.readSession(campaignSlug, sessionFileName).catch(() => null)
			: Promise.resolve(null),
		storage.readCustomBestiary().catch(() => ({ monster: [] })),
		!isBestiaryScope &&
		(!sessionFileName || contextSettings.includeRecentSessionHistory) &&
		typeof storage.listSessions === "function"
			? storage.listSessions(campaignSlug).catch(() => [])
			: Promise.resolve([]),
		typeof storage.listRandomTables === "function"
			? storage.listRandomTables(String(responseLanguage || "uk")).catch(() => [])
			: Promise.resolve([]),
		typeof storage.listEncounterTemplates === "function"
			? storage.listEncounterTemplates().catch(() => [])
			: Promise.resolve([]),
	]);

	const visibleCharacters = characters
		.filter((c) => !c?._aiIgnored)
		.map(stripIgnoredNotesFromEntity);
	const visibleNpcs = npcs
		.filter((n) => !n?._aiIgnored)
		.map(stripIgnoredNotesFromEntity);
	const visibleLocations = locations
		.filter((l) => !l?._aiIgnored)
		.map(stripIgnoredNotesFromEntity);
	const customMonsters = Array.isArray(customBestiaryRaw?.monster)
		? (customBestiaryRaw.monster as AnyRecord[])
		: [];

	const currentSessionData = (await hydrateEncounterContext(
		session?.data as AnyRecord | undefined,
		() => storage.getBestiaryIndex(),
	)) as AnyRecord | undefined;
	const filteredSessionData = currentSessionData
		? filterSessionDataForAiContext(currentSessionData)
		: null;
	const scenes = Array.isArray(filteredSessionData?.scenes)
		? (filteredSessionData.scenes as AnyRecord[])
		: [];
	const encounters = Array.isArray(filteredSessionData?.encounters)
		? (filteredSessionData.encounters as AnyRecord[])
		: [];
	const currentScene = sceneId
		? scenes.find((s) => String(s?.id ?? "") === sceneId) || null
		: null;
	const currentEncounter = encounterId
		? encounters.find((e) => String(e?.id ?? "") === encounterId) || null
		: null;

	const viewType = isBestiaryScope
		? "bestiary"
		: encounterId
			? "encounter"
			: workspaceContext.viewType || (session ? "session" : "campaign");

	const availableSessions =
		!isBestiaryScope &&
		!session &&
		Array.isArray(allSessions) &&
		allSessions.length > 0
			? allSessions.map((s) => ({
					fileName: s.fileName,
					name: s.name || s.fileName,
				}))
			: [];

	const isUk = isUkrainianLanguage(responseLanguage);
	const campaignData: AnyRecord | undefined = isBestiaryScope
		? undefined
		: {
				name: (campaign?.name as string | undefined) || campaignSlug,
				description: (campaign?.description as string | undefined) || "",
				notes: contextSettings.includeCampaignNotes === false ? [] : filterByOptionalIds<{ id: string; note: AnyRecord }>(
					visibleCampaignNotes(campaign?.notes),
					contextSettings.selectedCampaignNoteIds,
					item => item.id,
				).map(item => item.note),
			};
	const contextPayload: AnyRecord = {
		workspace: {
			viewType,
			campaignSlug,
			campaignName: isBestiaryScope
				? isUk
					? "Бестіарій"
					: "Bestiary"
				: campaign?.name || campaignSlug,
			...(sessionFileName
				? { sessionFileName, sessionName: session?.name || sessionFileName }
				: {}),
			...(availableSessions.length > 0 ? { availableSessions } : {}),
			...(currentEncounter
				? { encounterId, encounterName: currentEncounter.name || "" }
				: encounterId
					? { encounterId }
					: {}),
			...(currentScene
				? { sceneId, sceneTitle: currentScene.name || currentScene.title || "" }
				: sceneId
					? { sceneId }
					: {}),
			...(workspaceContext.activeSection
				? { activeSection: String(workspaceContext.activeSection) }
				: {}),
		},
		...(campaignData ? { campaign: campaignData } : {}),
	};

	const hasExplicitCharactersSetting =
		contextSettings.includeCampaignCharacters !== undefined;
	const includeCharacters =
		!isBestiaryScope &&
		(hasExplicitCharactersSetting
			? contextSettings.includeCampaignCharacters !== false
			: contextSettings.includeCampaignNpc !== false ||
				viewType === "encounter" ||
				commands.includes("encounter"));

	if (!isBestiaryScope && campaignData) {
		if (includeCharacters) {
			campaignData.characters = filterByOptionalIds(
				visibleCharacters,
				contextSettings.selectedCharacterIds,
				getEntitySelectionKey,
			);
		}
		if (contextSettings.includeCampaignNpc !== false) {
			campaignData.npcs = filterByOptionalIds(
				visibleNpcs,
				contextSettings.selectedNpcIds,
				getEntitySelectionKey,
			);
		}
		if (contextSettings.includeCampaignLocations !== false) {
			campaignData.locations = filterByOptionalIds(
				visibleLocations,
				contextSettings.selectedLocationIds,
				getEntitySelectionKey,
			);
		}
	}

	if (
		session &&
		filteredSessionData &&
		contextSettings.includeCurrentScene !== false
	) {
		const compactedEncounters = encounters.map((enc) =>
			enc && typeof enc === "object" && enc.dmBoard
				? compactEncounterForContext(enc)
				: enc,
		);
		const sessionDataForPrompt = {
			...filteredSessionData,
			...(encounters.length > 0 ? { encounters: compactedEncounters } : {}),
			...(Array.isArray(contextSettings.selectedSceneIds)
				? {
						scenes: filterByOptionalIds(
							scenes,
							contextSettings.selectedSceneIds,
							getSceneSelectionKey,
						),
					}
				: {}),
		};
		contextPayload.currentSession = {
			id: session.id,
			fileName: sessionFileName,
			name: session.name,
			data: sessionDataForPrompt,
		};
	} else if (session && (currentScene || currentEncounter)) {
		contextPayload.currentSessionSummary = {
			fileName: sessionFileName,
			name: session.name,
		};
	}

	if (currentScene) {
		contextPayload.currentScene = currentScene;
	}
	if (currentEncounter) {
		contextPayload.currentEncounter = compactEncounterForContext(currentEncounter);
	}

	if (contextSettings.includeRecentSessionHistory) {
		const sessionList = Array.isArray(allSessions) ? allSessions : [];
		const otherSessions = sessionList.filter(
			(s) => s.fileName !== sessionFileName,
		);
		let recentMeta: AnyRecord[];
		if (Array.isArray(contextSettings.selectedSessionFileNames)) {
			const allowedSessions = new Set(
				contextSettings.selectedSessionFileNames
					.map((f) => String(f ?? "").trim())
					.filter(Boolean),
			);
			recentMeta = otherSessions
				.filter((s) => allowedSessions.has(String(s.fileName || "").trim()))
				.reverse()
				.slice(0, 12);
		} else {
			recentMeta = otherSessions.slice(-3).reverse();
		}
		const recentSessions: AnyRecord[] = [];
		for (const meta of recentMeta) {
			const fileName = String(meta.fileName || "");
			const loaded = await storage
				.readSession(campaignSlug, fileName)
				.catch(() => null);
			if (!loaded) continue;
			const clean = filterSessionDataForAiContext(
				(loaded.data as AnyRecord) || {},
			);
			const cleanScenes = (Array.isArray(clean.scenes)
				? clean.scenes
				: []) as AnyRecord[];
			recentSessions.push({
				fileName,
				name: loaded.name,
				notes: clean.notes,
				sceneTitles: cleanScenes
					.map((sc) => sc.name || sc.title || "")
					.filter(Boolean),
			});
		}
		if (recentSessions.length > 0) {
			contextPayload.recentSessions = recentSessions;
		}
	}

	// Named creatures are already supplied in full through mentionedEntities.
	const focusedBestiary =
		(commands.includes("bestiary") || viewType === "bestiary") &&
		mentionedNames.length > 0 &&
		!commands.includes("encounter") &&
		!Array.isArray(contextSettings.selectedBestiaryIds);
	if (!focusedBestiary && (
		contextSettings.includeBestiary ||
		commands.includes("encounter") ||
		commands.includes("bestiary") ||
		viewType === "encounter" ||
		viewType === "bestiary"
	)) {
		const hasExplicitBestiary = Array.isArray(
			contextSettings.selectedBestiaryIds,
		);
		const filteredCustomMonsters = hasExplicitBestiary
			? filterByOptionalIds(
					customMonsters,
					contextSettings.selectedBestiaryIds,
					getMonsterSelectionKey,
				)
			: customMonsters;
		const source = assistantModule()?.preferredSource;
		if (source && !hasExplicitBestiary && (commands.includes("encounter") || commands.includes("bestiary"))) {
			const index = await storage.getBestiaryIndex();
			contextPayload.officialBestiary = [...index.values()].filter(m => m.source === source)
				.map(m => ({name:m.name, source, dex:m.dex, hp:m.hp, ...encounterProfile(m)}));
		}
		contextPayload.customBestiary = {
			monsterNames: filteredCustomMonsters.map((m) => m?.name).filter(Boolean),
			monsterRefs: filteredCustomMonsters
				.filter((m) => m?.name)
				.map((m) => ({ id: m.id, name: m.name, source: "CUSTOM", ...(source && commands.includes("encounter") ? encounterProfile(m) : {}) })),
			...(commands.includes("bestiary") || contextSettings.includeBestiary
				? {
						monsters: (hasExplicitBestiary
							? filteredCustomMonsters
							: filteredCustomMonsters.slice(0, 25)
						).map(compactMonsterForContext),
					}
				: {}),
		};
	}

	const formattedRandomTablesFull = Array.isArray(randomTablesList)
		? randomTablesList.map((table) => ({
				id: table.id,
				name: table.name,
				itemCount: table.items.length,
				entries: table.items.map((text, index) => `${index + 1}. ${text}`),
			}))
		: [];
	if (formattedRandomTablesFull.length > 0) {
		const includeFullTables =
			commands.includes("table") || viewType === "random-tables";
		contextPayload.randomTables = formattedRandomTablesFull.map((table) => ({
			id: table.id,
			name: table.name,
			itemCount: table.itemCount,
			...(includeFullTables ? { entries: table.entries } : {}),
		}));
	}

	const activeEncounterTemplateId = workspaceContext.encounterTemplateId
		? String(workspaceContext.encounterTemplateId).trim()
		: "";
	const formattedEncounterTemplatesFull = Array.isArray(encounterTemplatesList)
		? encounterTemplatesList.map((tpl) => {
				const monsters = Array.isArray(tpl.monsters) ? tpl.monsters : [];
				const board = tpl.dmBoard as AnyRecord | undefined;
				return {
					id: tpl.id,
					name: tpl.name,
					description: tpl.description || "",
					tags: Array.isArray(tpl.tags) ? tpl.tags : [],
					monsterCount: monsters.length,
					monsters: monsters.map((m) => ({
						instanceId: m.instanceId,
						name: m.name,
						monsterName: m.originalBestiaryName || m.name,
						source: m.source,
						hp:
							m.currentHp ??
							m.hit_points ??
							(m.hp && typeof m.hp === "object" && !Array.isArray(m.hp)
								? (m.hp as AnyRecord).average
								: undefined),
						coc7: m.coc7,
						ac: assistantModule()?.preferredSource ? undefined : m.armor_class ??
							(Array.isArray(m.ac) && m.ac[0] && typeof m.ac[0] === "object" && !Array.isArray(m.ac[0])
								? (m.ac[0] as AnyRecord).ac
								: m.ac),
					})),
					...(board
						? (() => {
								const normalizedTplBoard = normalizeBoardState(board as Partial<Board>, monsters);
								const { gridMatrix, freeCells } = buildBoardGridMatrix(normalizedTplBoard);
								return {
									dmBoard: {
										cols: normalizedTplBoard.cols,
										rows: normalizedTplBoard.rows,
										gridMatrix,
										freeCells,
										custom: normalizedTplBoard.custom,
										dc: assistantModule()?.preferredSource ? undefined : board.dc,
										phases: Array.isArray(board.phases) ? board.phases : [],
										tiles: Array.isArray(board.tiles)
											? (board.tiles as AnyRecord[]).map((tile) => ({
													id: tile.id,
													kind: tile.kind,
													name: tile.name,
													title: tile.title,
													text: tile.text,
													x: tile.x,
													y: tile.y,
													w: tile.w,
													h: tile.h,
												}))
											: [],
									},
								};
							})()
						: {}),
				};
			})
		: [];
	if (formattedEncounterTemplatesFull.length > 0) {
		const includeFullTemplates =
			commands.includes("encounter") || viewType === "encounter-catalog";
		contextPayload.encounterTemplates = formattedEncounterTemplatesFull.map((tpl) => ({
			id: tpl.id,
			name: tpl.name,
			description: tpl.description,
			tags: tpl.tags,
			monsterCount: tpl.monsterCount,
			...(includeFullTemplates || (activeEncounterTemplateId && tpl.id === activeEncounterTemplateId)
				? {
						monsters: tpl.monsters,
						...(tpl.dmBoard ? { dmBoard: tpl.dmBoard } : {}),
					}
				: {}),
		}));
	}
	if (activeEncounterTemplateId) {
		const activeTpl = formattedEncounterTemplatesFull.find(
			(tpl) => tpl.id === activeEncounterTemplateId,
		);
		if (activeTpl) {
			contextPayload.activeEncounterTemplate = activeTpl;
		}
	}

	const mentionedSession =
		session && currentSessionData !== session.data
			? { ...session, data: currentSessionData }
			: session;
	const targetName = String(workspaceContext.monsterName || "").trim().toLowerCase();
	const targetSource = String(workspaceContext.monsterSource || "").trim().toUpperCase();
	const isTarget = (name: unknown) => Boolean(targetSource && targetName) &&
		String(name || "").trim().toLowerCase() === targetName;
	const mentionedEntities = resolveMentionedEntities({
		mentionedNames: mentionedNames.filter((name) => !isTarget(name)),
		characters,
		npcs,
		locations,
		session: mentionedSession,
		customMonsters,
	});
	if (targetSource === "CUSTOM" && mentionedNames.some(isTarget)) {
		const target = customMonsters.find((monster) => isTarget(monster.name));
		if (target) {
			mentionedEntities.push({
				id: target.id, name: String(target.name), scope: "bestiary",
				entityType: "monster", source: targetSource, data: stripIgnoredNotesFromEntity(target),
			});
		}
	}
	const matchedKeys = new Set<string>();
	for (const entry of mentionedEntities) {
		for (const key of collectEntityMatchKeys(entry?.data)) {
			matchedKeys.add(key);
		}
		if (entry?.name) matchedKeys.add(String(entry.name).trim().toLowerCase());
	}
	const unmatchedMentionNames = (
		Array.isArray(mentionedNames) ? mentionedNames : []
	)
		.map((name) => String(name || "").trim())
		.filter((name) => name && !matchedKeys.has(name.toLowerCase()));
	if (
		unmatchedMentionNames.length > 0 &&
		typeof storage.getBestiaryIndex === "function"
	) {
		const bestiaryIndex = await storage.getBestiaryIndex().catch(() => null);
		const seenBestiary = new Set<string>();
		for (const name of unmatchedMentionNames) {
			const monster = isTarget(name)
				? bestiaryIndex?.get(`${targetName}|${targetSource}`)
				: findBestiaryIndexMonster(bestiaryIndex, name);
			if (!monster?.name) continue;
			const uniqueKey = `${String(monster.name).trim().toLowerCase()}|${String(monster.source || "").toUpperCase()}`;
			if (seenBestiary.has(uniqueKey)) continue;
			seenBestiary.add(uniqueKey);
			mentionedEntities.push({
				id: monster.id || uniqueKey,
				name: String(monster.name),
				scope: "bestiary",
				entityType: "monster",
				source: String(monster.source || ""),
				data: monster,
			});
		}
	}
	if (mentionedEntities.length > 0) {
		contextPayload.mentionedEntities = mentionedEntities;
	}

	const sessionNpcs = ((session?.data as AnyRecord | undefined)?.npcs ||
		[]) as AnyRecord[];
	const sessionLocations = ((session?.data as AnyRecord | undefined)?.locations ||
		[]) as AnyRecord[];
	const mentionCandidateNames = Array.from(
		new Set(
			[
				...visibleCharacters.map(resolveEntityDisplayName),
				...visibleNpcs.map(resolveEntityDisplayName),
				...visibleLocations.map(resolveEntityDisplayName),
				...sessionNpcs.map(resolveEntityDisplayName),
				...sessionLocations.map(resolveEntityDisplayName),
				...mentionedEntities.map((m) => m.name),
			].filter(Boolean),
		),
	);

	return {
		campaign,
		session,
		contextPayload,
		randomTablesFull: formattedRandomTablesFull,
		encounterTemplatesFull: formattedEncounterTemplatesFull,
		mentionCandidateNames,
		simplifiedNotes: Boolean(campaign?.simplifiedNotes),
	};
}

function summarizeActionCardForPrompt(card: AnyRecord): string {
	return `${card.title} (${card.status})${card.targetEntity ? ` -> ${card.targetEntity}` : ""}`;
}

function formatRecentMessage(msg: AnyRecord): string {
	const roleLabel = msg.role === "assistant" ? "ASSISTANT" : "USER";
	const lines = [`${roleLabel}: ${String(msg.content || "").trim()}`];
	if (Array.isArray(msg.actionCards) && msg.actionCards.length > 0) {
		const cards = (msg.actionCards as AnyRecord[])
			.map(summarizeActionCardForPrompt)
			.join("; ");
		lines.push(`  (System note — UI action cards: ${cards})`);
	}
	return lines.join("\n");
}

export function buildChatTurnPrompt({
	summary = "",
	summarizedMessageCount = 0,
	recentMessages = [],
	contextPayload = {},
	userMessage = "",
	diceRolls = [],
	needsTitle = false,
	attachments = [],
}: {
	summary?: string;
	summarizedMessageCount?: number;
	recentMessages?: AnyRecord[];
	contextPayload?: AnyRecord;
	userMessage?: unknown;
	diceRolls?: Array<{
		expression: string;
		rolls: number[];
		modifier?: number;
		total: number;
	}>;
	needsTitle?: boolean;
	attachments?: Array<{ mimeType?: unknown; sizeBytes?: unknown }>;
}) {
	const sections = [
		`WORKSPACE CONTEXT:\n${JSON.stringify(contextPayload, null, 2)}`,
	];

	if (summary) {
		sections.push(`CONVERSATION SUMMARY SO FAR:\n${summary}`);
	}

	const startIdx =
		Number.isFinite(Number(summarizedMessageCount)) &&
		Number(summarizedMessageCount) > 0
			? Math.min(recentMessages.length, Number(summarizedMessageCount))
			: 0;
	const sliced = recentMessages.slice(startIdx).slice(-MAX_RECENT_CHAT_MESSAGES);
	if (sliced.length > 0) {
		sections.push(
			`RECENT CONVERSATION:\n${sliced.map(formatRecentMessage).join("\n\n")}`,
		);
	}

	if (Array.isArray(diceRolls) && diceRolls.length > 0) {
		const diceText = diceRolls
			.map(
				(r) =>
					`${r.expression}: rolls=[${r.rolls.join(", ")}]${r.modifier ? ` modifier=${r.modifier >= 0 ? `+${r.modifier}` : r.modifier}` : ""} => TOTAL=${r.total}`,
			)
			.join("\n");
		sections.push(
			`SERVER DICE ROLL RESULTS (already rolled fairly — report these exact numbers):\n${diceText}`,
		);
	}

	sections.push(`CURRENT USER MESSAGE:\n${userMessage}`);

	if (needsTitle) {
		sections.push(
			'TITLE REQUIREMENT: Because this is the first message in this chat, provide a concise 3-6 word "chatTitle" in the JSON output.',
		);
	}

	const userPrompt = sections.join("\n\n---\n\n");
	const attachmentTokens = (Array.isArray(attachments) ? attachments : []).reduce(
		(acc, att) => {
			const isImg = String(att?.mimeType || "").startsWith("image/");
			return (
				acc +
				(isImg
					? 260
					: Math.min(4000, Math.ceil((Number(att?.sizeBytes) || 1024) / 4)))
			);
		},
		0,
	);

	return {
		userPrompt,
		tokenEstimate: estimateTokensFromText(userPrompt) + attachmentTokens,
	};
}

function buildFallbackDigest(
	previousSummary: unknown,
	messagesToCompact: AnyRecord[],
): string {
	const lines = previousSummary ? [String(previousSummary)] : [];
	for (const msg of messagesToCompact.slice(-6)) {
		const snippet = String(msg.content || "")
			.replace(/\s+/g, " ")
			.trim()
			.slice(0, 140);
		if (snippet) {
			lines.push(`${msg.role === "assistant" ? "AI" : "DM"}: ${snippet}`);
		}
	}
	return lines.join("\n").slice(-2000);
}

export function estimateChatHistoryTokens(chat: AnyRecord | null | undefined): number {
	if (!chat || typeof chat !== "object") return 0;
	const historyParts: string[] = [];
	if (chat.summary) {
		historyParts.push(`CONVERSATION SUMMARY SO FAR:\n${chat.summary}`);
	}
	const allMessages = Array.isArray(chat.messages)
		? (chat.messages as AnyRecord[])
		: [];
	const currentSummarized = Math.max(
		0,
		Number(chat.summarizedMessageCount) || 0,
	);
	const startIdx = Math.min(allMessages.length, currentSummarized);
	const sliced = allMessages.slice(startIdx).slice(-MAX_RECENT_CHAT_MESSAGES);
	if (sliced.length > 0) {
		historyParts.push(
			`RECENT CONVERSATION:\n${sliced.map(formatRecentMessage).join("\n\n")}`,
		);
	}
	return historyParts.length > 0
		? estimateTokensFromText(historyParts.join("\n\n---\n\n"))
		: 0;
}

export async function compactChatHistoryIfNeeded(
	{
		geminiGateway,
	}: {
		geminiGateway?: {
			generateText?: (input: {
				modelName: string;
				signal?: AbortSignal;
				contextLength?: number;
				systemInstruction?: string;
				useJsonResponse?: boolean;
				userPrompt: string;
			}) => Promise<string>;
		} | null;
	},
	{
		chat,
		signal,
		modelName,
		contextLength,
		responseLanguage = "uk",
		force = false,
		keepRecent = SUMMARY_KEEP_RECENT,
	}: {
		chat?: AnyRecord | null;
		signal?: AbortSignal | null;
		modelName?: string;
		contextLength?: number;
		responseLanguage?: unknown;
		force?: boolean;
		keepRecent?: number;
	},
) {
	const messages = Array.isArray(chat?.messages)
		? (chat.messages as AnyRecord[])
		: [];
	const currentSummarized = Math.max(
		0,
		Number(chat?.summarizedMessageCount) || 0,
	);
	const unsummarizedCount = messages.length - currentSummarized;
	const effectiveKeepRecent = Math.max(0, Number(keepRecent) || 0);

	if (
		!force &&
		(unsummarizedCount < SUMMARY_TRIGGER_UNSUMMARIZED ||
			messages.length <= effectiveKeepRecent)
	) {
		return {
			summary: String(chat?.summary || ""),
			summarizedMessageCount: currentSummarized,
			compacted: false,
			compactedCount: 0,
		};
	}

	const nextSummarizedCount = messages.length - effectiveKeepRecent;
	if (nextSummarizedCount <= currentSummarized) {
		return {
			summary: String(chat?.summary || ""),
			summarizedMessageCount: currentSummarized,
			compacted: false,
			compactedCount: 0,
		};
	}

	const sliceToCompact = messages.slice(currentSummarized, nextSummarizedCount);
	const compactedCount = sliceToCompact.length;
	const targetLang = String(responseLanguage).toLowerCase().startsWith("en")
		? "English"
		: "Ukrainian";

	if (!modelName || typeof geminiGateway?.generateText !== "function") {
		return {
			summary: buildFallbackDigest(chat?.summary, sliceToCompact),
			summarizedMessageCount: nextSummarizedCount,
			compacted: true,
			compactedCount,
		};
	}

	try {
		signal?.throwIfAborted();
		const summaryText = await geminiGateway.generateText({
			...(signal ? { signal } : {}),
			...(contextLength ? { contextLength } : {}),
			modelName,
			systemInstruction: `Summarize this ${assistantName()} campaign assistant conversation concisely in ${targetLang}. Preserve key narrative decisions, created/modified entities, exact IDs/names, and active quest/scene facts.`,
			useJsonResponse: false,
			userPrompt: [
				chat?.summary ? `Previous summary:\n${chat.summary}` : "",
				`New turns to fold in:\n${sliceToCompact.map(formatRecentMessage).join("\n")}`,
			]
				.filter(Boolean)
				.join("\n\n"),
		});
		const cleaned = String(summaryText || "").trim();
		return {
			summary: cleaned || buildFallbackDigest(chat?.summary, sliceToCompact),
			summarizedMessageCount: nextSummarizedCount,
			compacted: true,
			compactedCount,
		};
	} catch {
		signal?.throwIfAborted();
		return {
			summary: buildFallbackDigest(chat?.summary, sliceToCompact),
			summarizedMessageCount: nextSummarizedCount,
			compacted: true,
			compactedCount,
		};
	}
}

export async function buildChatContextPreview(
	{
		storage,
		filterSessionDataForAiContext,
	}: {
		storage: Pick<
			SqliteStorage,
			| "readCampaign"
			| "listEntities"
			| "readSession"
			| "listSessions"
			| "readCustomBestiary"
			| "getBestiaryIndex"
		>;
		filterSessionDataForAiContext: (data: AnyRecord) => AnyRecord;
	},
	{
		campaignSlug,
		workspaceContext = {},
		contextSettings = {},
		chat = null,
		responseLanguage = "uk",
		globalBasePrompt = "",
		campaignBasePrompt = "",
		maxTokens = 1000000,
	}: {
		campaignSlug: string;
		workspaceContext?: AnyRecord;
		contextSettings?: AnyRecord;
		chat?: AnyRecord | null;
		responseLanguage?: unknown;
		globalBasePrompt?: string;
		campaignBasePrompt?: string;
		maxTokens?: number;
	},
) {
	const isBestiaryScope = campaignSlug === "bestiary";
	const campaign = isBestiaryScope
		? null
		: await storage.readCampaign(campaignSlug).catch(() => null);
	const sessionFileName =
		!isBestiaryScope && workspaceContext.sessionFileName
			? String(workspaceContext.sessionFileName).trim()
			: "";
	const encounterId =
		!isBestiaryScope &&
		workspaceContext.encounterId !== undefined &&
		workspaceContext.encounterId !== null &&
		workspaceContext.encounterId !== ""
			? String(workspaceContext.encounterId)
			: "";
	const sceneId =
		!isBestiaryScope &&
		workspaceContext.sceneId !== undefined &&
		workspaceContext.sceneId !== null &&
		workspaceContext.sceneId !== ""
			? String(workspaceContext.sceneId)
			: "";

	const [
		characters,
		npcs,
		locations,
		session,
		allSessions,
		customBestiaryRaw,
	] = await Promise.all([
		isBestiaryScope
			? Promise.resolve([])
			: storage.listEntities(campaignSlug, "characters").catch(() => []),
		isBestiaryScope
			? Promise.resolve([])
			: storage.listEntities(campaignSlug, "npc").catch(() => []),
		isBestiaryScope
			? Promise.resolve([])
			: storage.listEntities(campaignSlug, "locations").catch(() => []),
		sessionFileName
			? storage.readSession(campaignSlug, sessionFileName).catch(() => null)
			: Promise.resolve(null),
		isBestiaryScope
			? Promise.resolve([])
			: storage.listSessions(campaignSlug).catch(() => []),
		storage.readCustomBestiary().catch(() => ({ monster: [] })),
	]);

	const visibleCharacters = characters
		.filter((c) => !c?._aiIgnored)
		.map(stripIgnoredNotesFromEntity);
	const visibleNpcs = npcs
		.filter((n) => !n?._aiIgnored)
		.map(stripIgnoredNotesFromEntity);
	const visibleLocations = locations
		.filter((l) => !l?._aiIgnored)
		.map(stripIgnoredNotesFromEntity);
	const customMonsters = Array.isArray(customBestiaryRaw?.monster)
		? (customBestiaryRaw.monster as AnyRecord[])
		: [];
	const currentSessionData = (await hydrateEncounterContext(
		session?.data as AnyRecord | undefined,
		() => storage.getBestiaryIndex(),
	)) as AnyRecord | undefined;
	const filteredSessionData = currentSessionData
		? filterSessionDataForAiContext(currentSessionData)
		: null;
	const scenes = Array.isArray(filteredSessionData?.scenes)
		? (filteredSessionData.scenes as AnyRecord[])
		: [];
	const encounters = Array.isArray(filteredSessionData?.encounters)
		? (filteredSessionData.encounters as AnyRecord[])
		: [];
	const currentScene = sceneId
		? scenes.find((s) => String(s?.id ?? "") === sceneId) || null
		: null;
	const currentEncounter = encounterId
		? encounters.find((e) => String(e?.id ?? "") === encounterId) || null
		: null;

	const viewType = isBestiaryScope
		? "bestiary"
		: encounterId
			? "encounter"
			: workspaceContext.viewType || (session ? "session" : "campaign");

	const otherMeta = (Array.isArray(allSessions) ? allSessions : [])
		.filter((s) => s?.fileName && s.fileName !== sessionFileName)
		.slice()
		.reverse()
		.slice(0, 20);
	const isUk = isUkrainianLanguage(responseLanguage);
	const loadedOtherSessions = await Promise.all(
		otherMeta.map(async (meta) => {
			const fileName = String(meta.fileName || "");
			const loaded = await storage
				.readSession(campaignSlug, fileName)
				.catch(() => null);
			if (!loaded) return null;
			const clean = filterSessionDataForAiContext(
				(loaded.data as AnyRecord) || {},
			);
			const cleanScenes = (Array.isArray(clean.scenes)
				? clean.scenes
				: []) as AnyRecord[];
			const sceneTitles = cleanScenes
				.map((sc) => sc.name || sc.title || "")
				.filter(Boolean);
			const summaryObj = {
				fileName,
				name: loaded.name,
				notes: clean.notes,
				sceneTitles,
			};
			const sceneCountMeta =
				sceneTitles.length > 0
					? isUk
						? `${sceneTitles.length} сцен`
						: `${sceneTitles.length} ${sceneTitles.length === 1 ? "scene" : "scenes"}`
					: "";
			return {
				id: fileName,
				name: String(loaded.name || meta.name || fileName),
				meta: sceneCountMeta,
				tokenEstimate: estimateTokensFromText(JSON.stringify(summaryObj)),
			};
		}),
	);

	type CatalogItem = {
		id: string;
		name: string;
		meta: string;
		tokenEstimate: number;
	};
	const catalog: {
		campaignNotes: CatalogItem[];
		characters: CatalogItem[];
		npcs: CatalogItem[];
		locations: CatalogItem[];
		scenes: CatalogItem[];
		sessions: CatalogItem[];
		bestiary: CatalogItem[];
	} = {
		campaignNotes: visibleCampaignNotes(campaign?.notes).map(({ id, note }, index) => ({
			id,
			name: plainNoteText(note.title) || plainNoteText(note.text, 80)
				|| (isUk ? "Нотатка " : "Note ") + (index + 1),
			meta: "",
			tokenEstimate: estimateTokensFromText(JSON.stringify(note)),
		})),
		characters: visibleCharacters.map((c) => {
			const levelText = c?.level
				? isUk
					? `Рів. ${c.level}`
					: `Lv. ${c.level}`
				: "";
			return {
				id: getEntitySelectionKey(c),
				name: resolveEntityDisplayName(c) || getEntitySelectionKey(c),
				meta: [c?.occupation || c?.class || c?.role, levelText].filter(Boolean).join(" · "),
				tokenEstimate: estimateTokensFromText(JSON.stringify(c)),
			};
		}),
		npcs: visibleNpcs.map((n) => ({
			id: getEntitySelectionKey(n),
			name: resolveEntityDisplayName(n) || getEntitySelectionKey(n),
			meta: [n?.occupation || n?.role || n?.class, n?.race].filter(Boolean).join(" · "),
			tokenEstimate: estimateTokensFromText(JSON.stringify(n)),
		})),
		locations: visibleLocations.map((l) => ({
			id: getEntitySelectionKey(l),
			name: resolveEntityDisplayName(l) || getEntitySelectionKey(l),
			meta: String(l?.type || l?.region || "").trim(),
			tokenEstimate: estimateTokensFromText(JSON.stringify(l)),
		})),
		scenes: scenes.map((sc) => {
			const noteCount = Array.isArray(sc?.notes) ? sc.notes.length : 0;
			const noteMeta =
				noteCount > 0
					? isUk
						? `${noteCount} нот.`
						: `${noteCount} ${noteCount === 1 ? "note" : "notes"}`
					: "";
			return {
				id: getSceneSelectionKey(sc),
				name: String(sc?.name || sc?.title || getSceneSelectionKey(sc)),
				meta: noteMeta,
				tokenEstimate: estimateTokensFromText(JSON.stringify(sc)),
			};
		}),
		sessions: loadedOtherSessions.filter(
			(item): item is CatalogItem => Boolean(item),
		),
		bestiary: customMonsters.map((m) => {
			const crValue = m?.cr as { cr?: unknown } | unknown;
			const crText =
				typeof crValue === "object" && crValue !== null
					? (crValue as { cr?: unknown }).cr
					: crValue;
			return {
				id: getMonsterSelectionKey(m),
				name: String(m?.name || getMonsterSelectionKey(m)),
				meta:
					crText !== undefined && crText !== null && crText !== ""
						? `CR ${crText}`
						: "CUSTOM",
				tokenEstimate: estimateTokensFromText(
					JSON.stringify(compactMonsterForContext(m)),
				),
			};
		}),
	};

	const baseWorkspacePayload = {
		workspace: {
			viewType,
			campaignSlug,
			campaignName: isBestiaryScope
				? isUk
					? "Бестіарій"
					: "Bestiary"
				: campaign?.name || campaignSlug,
			...(sessionFileName
				? { sessionFileName, sessionName: session?.name || sessionFileName }
				: {}),
			...(currentEncounter
				? { encounterId, encounterName: currentEncounter.name || "" }
				: encounterId
					? { encounterId }
					: {}),
			...(currentScene
				? { sceneId, sceneTitle: currentScene.name || currentScene.title || "" }
				: sceneId
					? { sceneId }
					: {}),
		},
		...(isBestiaryScope
			? {}
			: {
					campaign: {
						name: campaign?.name || campaignSlug,
						description: campaign?.description || "",
						notes: [],
					},
				}),
	};
	const campaignBaseTokens = estimateTokensFromText(
		`WORKSPACE CONTEXT:\n${JSON.stringify(baseWorkspacePayload, null, 2)}`,
	);

	const currentSessionBaseTokens = filteredSessionData
		? estimateTokensFromText(
				JSON.stringify({
					fileName: sessionFileName,
					name: session?.name,
					data: { ...filteredSessionData, scenes: [] },
				}),
			)
		: 0;

	const chatMessages = Array.isArray(chat?.messages)
		? (chat.messages as AnyRecord[])
		: [];
	const needsTitle =
		!chat?.isAutoTitled &&
		chatMessages.filter((msg) => msg.role === "user").length === 0;
	const systemInstruction = buildChatSystemInstruction({
		responseLanguage,
		responseTone: (contextSettings.responseTone as string) || "narrative",
		rulesEdition: assistantModule()?.preferredSource ? undefined : (contextSettings.rulesEdition as string) || "5.5e",
		commands: [],
		workspaceViewType: viewType,
		needsTitle,
		globalBasePrompt,
		campaignBasePrompt,
		simplifiedNotes: Boolean(campaign?.simplifiedNotes),
	});
	const systemTokens = estimateTokensFromText(systemInstruction);

	const historyTokens = estimateChatHistoryTokens(chat);

	const sumSelected = (
		items: CatalogItem[],
		enabled: boolean,
		selectedIds: unknown,
		limitDefault: number | null = null,
	): number => {
		if (!enabled || items.length === 0) return 0;
		if (Array.isArray(selectedIds)) {
			const set = new Set(
				selectedIds.map((id) => String(id ?? "").trim()).filter(Boolean),
			);
			return items.reduce(
				(acc, item) => (set.has(item.id) ? acc + item.tokenEstimate : acc),
				0,
			);
		}
		const list = limitDefault ? items.slice(0, limitDefault) : items;
		return list.reduce((acc, item) => acc + item.tokenEstimate, 0);
	};

	const includeCharacters =
		contextSettings.includeCampaignCharacters !== undefined
			? contextSettings.includeCampaignCharacters !== false
			: contextSettings.includeCampaignNpc !== false ||
				viewType === "encounter";

	const contextTokens =
		campaignBaseTokens +
		sumSelected(catalog.campaignNotes, contextSettings.includeCampaignNotes !== false, contextSettings.selectedCampaignNoteIds) +
		(filteredSessionData && contextSettings.includeCurrentScene !== false
			? currentSessionBaseTokens +
				sumSelected(catalog.scenes, true, contextSettings.selectedSceneIds)
			: 0) +
		sumSelected(
			catalog.characters,
			includeCharacters,
			contextSettings.selectedCharacterIds,
		) +
		sumSelected(
			catalog.npcs,
			contextSettings.includeCampaignNpc !== false,
			contextSettings.selectedNpcIds,
		) +
		sumSelected(
			catalog.locations,
			contextSettings.includeCampaignLocations !== false,
			contextSettings.selectedLocationIds,
		) +
		sumSelected(
			catalog.sessions,
			Boolean(contextSettings.includeRecentSessionHistory),
			contextSettings.selectedSessionFileNames,
			3,
		) +
		sumSelected(
			catalog.bestiary,
			Boolean(contextSettings.includeBestiary || isBestiaryScope),
			contextSettings.selectedBestiaryIds,
			25,
		);

	return {
		systemTokens,
		campaignBaseTokens,
		currentSessionBaseTokens,
		historyTokens,
		hasActiveSession: Boolean(session && filteredSessionData),
		activeSessionName: String(session?.name || sessionFileName || ""),
		defaultRecentSessionCount: 3,
		maxTokens,
		catalog,
		totals: {
			systemTokens,
			contextTokens,
			historyTokens,
			totalTokens: systemTokens + contextTokens + historyTokens,
		},
	};
}
