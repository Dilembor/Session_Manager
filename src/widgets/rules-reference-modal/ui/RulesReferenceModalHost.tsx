import { useReferenceContent, type ReferenceContent } from "./ReferenceContent.ts";
import { useEffect, useRef } from "react";

import { lang } from "../../../shared/lib/index.js";
import type { RulesReferenceModalHostProps } from "./rulesReferenceModalComposition.ts";
import {
	useRulesReferenceModalRuntime,
	type RulesReferenceModalRuntime,
} from "./RulesReferenceModalRuntime.tsx";

import { getReferenceModalHostPlan, type ReferenceTabId } from "../model.js";

interface OpenRulesReferenceModalOptions extends RulesReferenceModalHostProps {
	RulesReferenceModalContent: ReferenceContent;
	initialTab?: ReferenceTabId;
	initialName?: string;
	forceTab?: boolean;
	openModal: RulesReferenceModalRuntime["openModal"];
}

function openRulesReferenceModalContent({
	RulesReferenceModalContent,
	initialTab = "conditions",
	initialName = "",
	forceTab = false,
	BestiaryBrowser,
	MonsterStatBlock,
	SpellsBrowser,
	openModal,
}: OpenRulesReferenceModalOptions) {
	openModal({
		title: lang.t("Rules Reference"),
		type: "custom",
		showFooter: false,
		children: (
			<RulesReferenceModalContent
				initialTab={initialTab}
				initialName={initialName}
				forceTab={forceTab}
				BestiaryBrowser={BestiaryBrowser}
				MonsterStatBlock={MonsterStatBlock}
				SpellsBrowser={SpellsBrowser}
			/>
		),
	});
}

export default function RulesReferenceModalHost({
	BestiaryBrowser,
	MonsterStatBlock,
	SpellsBrowser,
}: RulesReferenceModalHostProps) {
	const { navigationRequest, isOpen, openModal } =
		useRulesReferenceModalRuntime();
	const content = useReferenceContent();
	const handledRequestIdRef = useRef<number | null>(null);

	useEffect(() => {
		const plan = getReferenceModalHostPlan(
			navigationRequest,
			handledRequestIdRef.current,
			isOpen,
		);
		if (!plan) return;
		handledRequestIdRef.current = plan.requestId;
		if (!plan.shouldOpen) return;
		if (!content) return;

		openRulesReferenceModalContent({
			RulesReferenceModalContent: content,
			initialTab: plan.initialTab as ReferenceTabId,
			initialName: plan.initialName,
			forceTab: plan.forceTab,
			BestiaryBrowser,
			MonsterStatBlock,
			SpellsBrowser,
			openModal,
		});
	}, [content, BestiaryBrowser, MonsterStatBlock, SpellsBrowser, isOpen, navigationRequest, openModal]);

	return null;
}
