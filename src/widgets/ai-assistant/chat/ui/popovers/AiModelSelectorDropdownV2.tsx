import { useEffect, useMemo, useRef, useState } from "react";
import { lang } from "../../../../../shared/lib/index.js";
import {
	formatCompactContextWindow,
} from "../../model/aiChatLocalization.ts";
import { Button, SelectTabs, Tooltip } from "../../../../../shared/ui/index.js";
import { getAiModelGroups } from "../../../../../features/ai/ui/index.js";
import type { AiModelOption } from "../../model/aiChatTypes.ts";
import { useDismissablePopover } from "./useDismissablePopover.ts";

interface AiModelSelectorDropdownV2Props {
	isOpen: boolean;
	onClose: () => void;
	models?: readonly AiModelOption[];
	selectedModel: string;
	onSelectModel: (modelId: string) => void;
	onToggleFavorite?: (modelId: string, favorite: boolean) => void;
	title?: string;
	ariaLabel?: string;
	triggerSelector?: string;
	imageOnly?: boolean;
}

function shouldShowModelDescription(model: AiModelOption): boolean {
	const desc = model.description?.trim() || "";
	if (!desc) return false;
	return desc.toLowerCase() !== model.name.trim().toLowerCase();
}

export default function AiModelSelectorDropdownV2({
	isOpen,
	onClose,
	models = [],
	selectedModel,
	onSelectModel,
	onToggleFavorite,
	title,
	ariaLabel,
	triggerSelector = ".AiChatComposerV2__modelPill",
	imageOnly = false,
}: AiModelSelectorDropdownV2Props) {
	const ref = useRef<HTMLDivElement>(null);
	const selectedItemRef = useRef<HTMLDivElement>(null);
	const [searchQuery, setSearchQuery] = useState("");
	const [tab, setTab] = useState<number | null>(null);
	const groups = getAiModelGroups(models);
	const active = tab ?? groups.findIndex((group) => group.matches(selectedModel));
	const group = groups[active];

	useDismissablePopover({
		isOpen,
		popoverRef: ref,
		triggerSelector,
		onClose,
	});

	useEffect(() => {
		if (!isOpen) {
			setTab(null);
			setSearchQuery("");
			return;
		}
		selectedItemRef.current?.scrollIntoView({ block: "nearest" });
	}, [isOpen]);

	const modelList = imageOnly ? models : models.filter((model) => group.matches(model.id));
	const showSearch = modelList.length > 6;

	const filteredModels = useMemo(() => {
		const q = searchQuery.trim().toLowerCase();
		if (!q) return modelList;
		return modelList.filter((model) =>
			[model.name, model.id, model.description, model.badge]
				.filter(Boolean)
				.some((field) => String(field).toLowerCase().includes(q)),
		);
	}, [modelList, searchQuery]);

	if (!isOpen) return null;

	return (
		<div
			className="AiModelSelectorDropdownV2"
			ref={ref}
			role="dialog"
			aria-label={ariaLabel || title || lang.t("Change AI model")}
		>
			<div className="AiModelSelectorDropdownV2__header">
				<div className="AiModelSelectorDropdownV2__titleGroup">
					<span className="AiModelSelectorDropdownV2__title">{title || lang.t("AI model")}</span>
					<span className="AiModelSelectorDropdownV2__count">{modelList.length}</span>
				</div>
				<button
					type="button"
					className="AiModelSelectorDropdownV2__closeBtn"
					onClick={onClose}
					aria-label={lang.t("Close model selector")}
				>
					<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
						<line x1="18" y1="6" x2="6" y2="18" />
						<line x1="6" y1="6" x2="18" y2="18" />
					</svg>
				</button>
			</div>

			{!imageOnly && (
				<SelectTabs
					groups={groups}
					active={active}
					label={lang.t("AI model")}
					onChange={(index) => { setTab(index); setSearchQuery(""); }}
				/>
			)}
			{!imageOnly && (
				<button type="button" className="AiModelSelectorDropdownV2__item" onClick={() => {
					onClose();
					window.dispatchEvent(new Event("prm:manage-ai"));
				}}>{lang.t("Manage AI models")}</button>
			)}
			{showSearch && (
				<div className="AiModelSelectorDropdownV2__searchWrap">
					<input
						type="search"
						className="AiModelSelectorDropdownV2__searchInput"
						value={searchQuery}
						onChange={(e) => setSearchQuery(e.target.value)}
						placeholder={lang.t("Search models...")}
						aria-label={lang.t("Search models")}
					/>
				</div>
			)}

			<div className="AiModelSelectorDropdownV2__list">
				{filteredModels.length === 0 ? (
					<div className="AiModelSelectorDropdownV2__empty">{imageOnly || modelList.length ? lang.t("No models found") : group.empty}</div>
				) : (
					filteredModels.map((model: AiModelOption) => {
						const isSelected = model.id === selectedModel;
						const hasDesc = shouldShowModelDescription(model);
						return (
							<div
								key={model.id}
								ref={isSelected ? selectedItemRef : undefined}
								className={`AiModelSelectorDropdownV2__item ${isSelected ? "is-selected" : ""}`}
							>
								<button
									type="button"
									className="AiModelSelectorDropdownV2__itemSelect"
									onClick={() => onSelectModel(model.id)}
								>
									<div className="AiModelSelectorDropdownV2__itemRow">
										<div className="AiModelSelectorDropdownV2__nameGroup">
											<span className="AiModelSelectorDropdownV2__name">{model.name}</span>
											{model.badge && (
												<span className="AiModelSelectorDropdownV2__badge">{model.badge}</span>
											)}
										</div>
										<div className="AiModelSelectorDropdownV2__rightMeta">
											{model.contextWindow && (
												<Tooltip
													content={lang.t("Context window: {window}", {
														window: model.contextWindow,
													})}
												>
													<span className="AiModelSelectorDropdownV2__contextPill">
														{formatCompactContextWindow(model.contextWindow)}
													</span>
												</Tooltip>
											)}
											{isSelected && (
												<svg
													className="AiModelSelectorDropdownV2__check"
													width="15"
													height="15"
													viewBox="0 0 24 24"
													fill="none"
													stroke="currentColor"
													strokeWidth="2.5"
												>
													<polyline points="20 6 9 17 4 12" />
												</svg>
											)}
										</div>
									</div>
									{hasDesc && (
										<div className="AiModelSelectorDropdownV2__desc">{model.description}</div>
									)}
								</button>
								{!imageOnly && onToggleFavorite && (
									<Button
										variant="ghost"
										size={Button.SIZES.SMALL}
										icon="star"
										className={
											model.favorite
												? "AiModelSelectorDropdownV2__favBtn is_active"
												: "AiModelSelectorDropdownV2__favBtn"
										}
										title={lang.t(
											model.favorite ? "Remove from favorites" : "Add to favorites",
										)}
										aria-label={`${lang.t(
											model.favorite ? "Remove from favorites" : "Add to favorites",
										)}: ${model.name}`}
										aria-pressed={Boolean(model.favorite)}
										onClick={(event) => {
											event.stopPropagation();
											onToggleFavorite(model.id, !model.favorite);
										}}
									/>
								)}
							</div>
						);
					})
				)}
			</div>
		</div>
	);
}
