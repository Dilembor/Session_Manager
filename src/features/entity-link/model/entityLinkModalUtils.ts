import { resolveEntityByName } from "../../../entities/campaign/index.js";
import { sessionApi } from "../../../entities/session/index.js";
import {
	type EntityIdentity,
	type EntityLinkModalState,
	type EntityLinkResolver,
} from "./EntityLinkIdentity.ts";
import {
	buildEntityLinkModalTargetPlan,
} from "./entityLinkModalPlan.ts";

export interface OpenEntityLinkModalOptions {
	campaignSlug: string | null;
	currentEntityIdentity: EntityIdentity | null;
	errorMessage: string;
	modalState: EntityLinkModalState | null;
	name: string;
	openInNewTab?: boolean;
	scopedEntityLinks?: EntityLinkResolver | null;
	setModalState: (value: EntityLinkModalState) => void;
}

async function resolveSessionByName(
	campaignSlug: string,
	name: string,
): Promise<EntityLinkModalState | null> {
	const searchName = String(name || "").trim().toLowerCase();
	if (!searchName) return null;
	const sessions = await sessionApi.listSessions(campaignSlug).catch(() => []);
	const match = (Array.isArray(sessions) ? sessions : []).find(
		(session) =>
			String(session?.name || "").trim().toLowerCase() === searchName &&
			Boolean(String(session?.fileName || "").trim()),
	);
	return match ? { entity: match, type: "sessions" } : null;
}

async function resolveEntityLinkModalTarget(
	campaignSlug: string,
	name: string,
	scopedEntityLinks?: EntityLinkResolver | null,
): Promise<EntityLinkModalState | null | undefined> {
	const scopedTarget = await scopedEntityLinks?.resolveEntityByName?.(name);
	if (scopedTarget || campaignSlug === "bestiary") return scopedTarget;
	const entityTarget = await resolveEntityByName(campaignSlug, name);
	if (entityTarget) return entityTarget;
	return resolveSessionByName(campaignSlug, name);
}

export type EntityModalTitleKind = "character" | "location" | "npc";

export interface EntityModalPresentation {
	titleKind: EntityModalTitleKind;
	modalType: "character" | "location";
	className: string;
}

export function getEntityModalPresentation(
	entityType: string,
): EntityModalPresentation {
	if (entityType === "locations") {
		return {
			titleKind: "location",
			modalType: "location",
			className: "EntityLinkModal__location",
		};
	}
	return {
		titleKind: entityType === "npc" ? "npc" : "character",
		modalType: "character",
		className: "",
	};
}

export async function openEntityLinkModal({
	campaignSlug,
	currentEntityIdentity,
	errorMessage,
	modalState,
	name,
	openInNewTab = false,
	scopedEntityLinks,
	setModalState,
}: OpenEntityLinkModalOptions): Promise<void> {
	if (!campaignSlug || !name) return;

	try {
		const found = await resolveEntityLinkModalTarget(
			campaignSlug,
			name,
			scopedEntityLinks,
		);
		if (found?.type === "sessions") {
			const fileName = String(found.entity?.fileName || "").trim();
			if (fileName) {
				scopedEntityLinks?.navigateToSession?.(campaignSlug, fileName, {
					openInNewTab: Boolean(openInNewTab),
				});
			}
			return;
		}
		const plan = buildEntityLinkModalTargetPlan({
			found,
			currentEntityIdentity,
			modalState,
		});
		if (plan.status === "open") setModalState(plan.modalState);
	} catch (error) {
		console.error(errorMessage, error);
	}
}

export {
	buildEntityLinkModalTargetPlan,
	type EntityLinkModalTargetPlan,
} from "./entityLinkModalPlan.ts";
