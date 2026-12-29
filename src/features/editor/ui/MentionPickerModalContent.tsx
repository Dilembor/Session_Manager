import { type KeyboardEvent, type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";
import ReactList from "react-list";
import "../../../assets/components/Bestiary.css";
import "../../../assets/components/MentionPickerModalContent.css";
import "../../../assets/components/RollDice.css";

import {
	getMonsterTypeString,
	MonsterStatBlockModel,
	type BestiaryMonster,
} from "../../../entities/bestiary/index.js";
import { getSourceFullName } from "../../../entities/reference/index.js";
import {
	applyNoteInlineTagLabel,
	formatNoteDiceTag,
	lang,
	normalizeExternalUrl,
	parseNoteInlineTag,
	rankSearchResultsByName,
} from "../../../shared/lib/index.js";
import {
	Button,
	highlightText,
	Icon,
	ListCard,
	Tooltip,
	useDiceRules,
} from "../../../shared/ui/index.js";
import {
	filterMentionEntities,
	getAmbiguousMentionNames,
	groupMentionEntities,
	type EditorMentionEntity,
} from "./editorPresentation.ts";
import Input from "./Input.tsx";

export interface BestiaryMentionOption extends BestiaryMonster {
	name: string;
	source?: string;
}

export interface MentionPickerModalContentProps {
	entities: EditorMentionEntity[];
	bestiaryMonsters?: BestiaryMentionOption[];
	renderRulesReference?: (props: {
		initialName?: string;
		onSelectTag: (rawTag: string) => void;
	}) => ReactNode;
	onSelect: (name: string, label?: string) => void;
	onCancel: () => void;
	initialQuery?: string;
}

function getMonsterSizeText(monster: BestiaryMentionOption): string {
	return String(
		Array.isArray(monster.size) ? monster.size[0] ?? "" : monster.size ?? "",
	);
}

function getMonsterTagText(monster: BestiaryMentionOption): string {
	if (!monster.type || typeof monster.type === "string") return "";
	return (monster.type.tags ?? [])
		.map((tag) =>
			tag && typeof tag === "object" && !Array.isArray(tag) && "tag" in tag
				? (tag as { tag?: unknown }).tag
				: tag,
		)
		.filter((tag): tag is string => typeof tag === "string")
		.join(", ");
}

function getMonsterCrDisplay(monster: BestiaryMentionOption): string {
	const rawCr = monster.cr;
	if (rawCr && typeof rawCr === "object" && !Array.isArray(rawCr) && "cr" in rawCr) {
		return String((rawCr as { cr?: unknown }).cr ?? "").trim();
	}
	return String(rawCr ?? "").trim();
}

function getFallbackScrollParent() {
	if (typeof window === "undefined") return null;
	return window;
}

function BestiaryMentionListItem({
	monster,
	search,
	onSelect,
}: {
	monster: BestiaryMentionOption;
	search: string;
	onSelect: () => void;
}) {
	const tokenModel = new MonsterStatBlockModel(monster);
	const localTokenSrc = tokenModel.localTokenSrc;
	const externalTokenSrc = tokenModel.externalTokenSrc;
	const tokenSrc =
		typeof monster.imageUrl === "string" && monster.imageUrl.trim()
			? monster.imageUrl.trim()
			: localTokenSrc;
	const crDisplay = getMonsterCrDisplay(monster);
	const sourceFullName = getSourceFullName(monster.source);

	return (
		<div>
			<ListCard onClick={onSelect}>
				<div className="Bestiary__item_content">
					<img
						className="Bestiary__item_token"
						src={tokenSrc}
						alt=""
						loading="lazy"
						draggable={false}
						onLoad={(event) => {
							event.currentTarget.hidden = false;
						}}
						onError={(event) => {
							if (
								tokenSrc === localTokenSrc &&
								event.currentTarget.src !== externalTokenSrc
							) {
								event.currentTarget.src = externalTokenSrc;
							} else {
								event.currentTarget.hidden = true;
							}
						}}
					/>
					<span className="Bestiary__item_tokenFallback" aria-hidden="true">
						<Icon name="skull" size={20} />
					</span>
					<div className="Bestiary__item_info">
						<Tooltip content={monster.name} delay={500}>
							<div className="ListCard__title">
								{highlightText(monster.name, search)}
							</div>
						</Tooltip>
						<div className="ListCard__meta">
							{highlightText(getMonsterSizeText(monster), search)}{" "}
							{highlightText(getMonsterTypeString(monster.type), search)}{" "}
							{highlightText(getMonsterTagText(monster), search)}
							{monster.source && (
								<Tooltip content={sourceFullName} delay={500} disabled={!sourceFullName}>
									<span className="Bestiary__item_source">
										{" "}
										• {highlightText(monster.source, search)}
									</span>
								</Tooltip>
							)}
						</div>
					</div>
					{crDisplay && (
						<Tooltip content={lang.t("Challenge Rating")}>
							<div className="Bestiary__item_cr">
								<div className="Bestiary__cr_label">CR</div>
								<div className="Bestiary__cr_value">{crDisplay}</div>
							</div>
						</Tooltip>
					)}
				</div>
			</ListCard>
		</div>
	);
}

export default function MentionPickerModalContent({
	entities,
	bestiaryMonsters = [],
	renderRulesReference,
	onSelect,
	onCancel,
	initialQuery = "",
}: MentionPickerModalContentProps) {
	const diceRules = useDiceRules();
	const [mode, setMode] = useState<"entities" | "rules" | "dice">("entities");
	const [query, setQuery] = useState(initialQuery);
	const [diceFormula, setDiceFormula] = useState(() =>
		formatNoteDiceTag(initialQuery) ? initialQuery.trim() : "",
	);
	const [label, setLabel] = useState(() =>
		normalizeExternalUrl(initialQuery) || formatNoteDiceTag(initialQuery)
			? ""
			: initialQuery,
	);
	const searchId = useId();
	const formulaId = useId();
	const labelId = useId();
	const bestiaryListContainerRef = useRef<HTMLDivElement>(null);
	const bestiaryListRef = useRef<ReactList>(null);
	const externalUrl = useMemo(
		() => normalizeExternalUrl(query, { allowBareDomain: true }),
		[query],
	);
	const duplicateNames = useMemo(() => getAmbiguousMentionNames(entities), [entities]);
	const groups = useMemo(
		() => groupMentionEntities(filterMentionEntities(entities, query)),
		[entities, query],
	);
	const hasBestiary = bestiaryMonsters.length > 0;
	const hasCampaignEntities = entities.length > 0;
	const filteredBestiary = useMemo(() => {
		if (!hasBestiary) return [];
		const normalized = String(query || "").trim().toLocaleLowerCase();
		if (!normalized) return bestiaryMonsters;
		return rankSearchResultsByName(
			bestiaryMonsters.filter((monster) => {
				const name = String(monster.name || "").toLocaleLowerCase();
				const source = String(monster.source || "").toLocaleLowerCase();
				const typeText = getMonsterTypeString(monster.type).toLocaleLowerCase();
				const sizeText = getMonsterSizeText(monster).toLocaleLowerCase();
				const tagText = getMonsterTagText(monster).toLocaleLowerCase();
				const crText = getMonsterCrDisplay(monster).toLocaleLowerCase();
				return (
					name.includes(normalized) ||
					source.includes(normalized) ||
					typeText.includes(normalized) ||
					sizeText.includes(normalized) ||
					tagText.includes(normalized) ||
					crText === normalized
				);
			}),
			normalized,
			(monster) => monster.name,
		);
	}, [bestiaryMonsters, hasBestiary, query]);

	useEffect(() => {
		if (bestiaryListContainerRef.current) {
			bestiaryListContainerRef.current.scrollTop = 0;
		}
	}, [query]);

	const inlineDiceTag = useMemo(
		() => (externalUrl ? null : formatNoteDiceTag(query, label)),
		[externalUrl, label, query],
	);
	const parsedInlineDiceTag = useMemo(
		() => (inlineDiceTag ? parseNoteInlineTag(inlineDiceTag) : null),
		[inlineDiceTag],
	);
	const tabDiceTag = useMemo(
		() => formatNoteDiceTag(diceFormula, label),
		[diceFormula, label],
	);
	const parsedTabDiceTag = useMemo(
		() => (tabDiceTag ? parseNoteInlineTag(tabDiceTag) : null),
		[tabDiceTag],
	);

	const handleSubmitExternalUrl = () => {
		if (!externalUrl || mode !== "entities") return;
		onSelect(externalUrl, label.trim() || undefined);
	};

	const handleSubmitInlineDice = () => {
		if (!inlineDiceTag || mode !== "entities") return;
		onSelect(inlineDiceTag);
	};

	const handleSubmitTabDice = () => {
		if (!tabDiceTag || mode !== "dice") return;
		onSelect(tabDiceTag);
	};

	const handleAppendQuickDie = (sides: number) => {
		setDiceFormula((current) => {
			const trimmed = current.trim();
			const dieRegex = new RegExp(`(?:(\\d+))?d${sides}(\\b)`, "i");
			const match = trimmed.match(dieRegex);
			if (match) {
				const count = Number.parseInt(match[1] || "1", 10);
				return trimmed.replace(dieRegex, `${count + 1}d${sides}`);
			}
			const die = `1d${sides}`;
			if (!trimmed || /[+\-*/]$/.test(trimmed)) {
				return `${trimmed}${die}`;
			}
			return `${trimmed}+${die}`;
		});
	};

	const handleFieldKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
		if (event.key !== "Enter") return;
		if (mode === "entities") {
			if (externalUrl) {
				event.preventDefault();
				handleSubmitExternalUrl();
			} else if (inlineDiceTag) {
				event.preventDefault();
				handleSubmitInlineDice();
			}
		} else if (mode === "dice" && tabDiceTag) {
			event.preventDefault();
			handleSubmitTabDice();
		}
	};

	const formulaHelp = (
		<div className="MentionPickerModalContent__formulaHelp">
			<div className="MentionPickerModalContent__formulaHelpTitle">
				{lang.t("Formula syntax")}
			</div>
			<ul>
				<li>{lang.t("NdM — roll N dice with M sides, e.g. 2d20")}</li>
				<li>{lang.t("+/- number — add or subtract modifiers, e.g. 1d20+5")}</li>
				<li>{lang.t("* and () — multiply and group, e.g. (1d6-1)*100")}</li>
				<li>{lang.t("hN — keep N highest dice, e.g. 5d6h3")}</li>
				<li>{lang.t("lN — keep N lowest dice, e.g. 4d6l2")}</li>
			</ul>
		</div>
	);

	const showRulesTab = Boolean(renderRulesReference);

	return (
		<div className="MentionPickerModalContent">
			<div className="MentionPickerModalContent__tabs" role="tablist">
				<button
					type="button"
					role="tab"
					aria-selected={mode === "entities"}
					className={`MentionPickerModalContent__tab${mode === "entities" ? " is_active" : ""}`}
					onClick={() => setMode("entities")}
				>
					{lang.t("Entities")}
				</button>
				{showRulesTab && (
					<button
						type="button"
						role="tab"
						aria-selected={mode === "rules"}
						className={`MentionPickerModalContent__tab${mode === "rules" ? " is_active" : ""}`}
						onClick={() => setMode("rules")}
					>
						{lang.t("Rules")}
					</button>
				)}
				<button
					type="button"
					role="tab"
					aria-selected={mode === "dice"}
					className={`MentionPickerModalContent__tab${mode === "dice" ? " is_active" : ""}`}
					onClick={() => setMode("dice")}
				>
					{lang.t("Dice Roll")}
				</button>
			</div>

			{mode === "entities" && (
				<div className="MentionPickerModalContent__fields">
					<label className="MentionPickerModalContent__field" htmlFor={searchId}>
						<span>{lang.t("Entity or URL")}</span>
						<Input
							id={searchId}
							value={query}
							onChange={(event) => setQuery(event.target.value)}
							onKeyDown={handleFieldKeyDown}
							placeholder={lang.t("Search entity or paste URL...")}
							autoFocus
						/>
					</label>
					<label className="MentionPickerModalContent__field" htmlFor={labelId}>
						<span>{lang.t("Link text")}</span>
						<Input
							id={labelId}
							value={label}
							onChange={(event) => setLabel(event.target.value)}
							onKeyDown={handleFieldKeyDown}
							placeholder={lang.t("Use entity name")}
						/>
					</label>
				</div>
			)}

			{mode === "rules" && renderRulesReference && (
				<div className="MentionPickerModalContent__rules">
					<label className="MentionPickerModalContent__field" htmlFor={labelId}>
						<span>{lang.t("Display text (optional)")}</span>
						<Input
							id={labelId}
							value={label}
							onChange={(event) => setLabel(event.target.value)}
							placeholder={lang.t("Use entity name")}
						/>
					</label>
					<div className="MentionPickerModalContent__rulesEmbedded">
						{renderRulesReference({
							initialName: query.trim() || undefined,
							onSelectTag: (rawTag) => onSelect(applyNoteInlineTagLabel(rawTag, label)),
						})}
					</div>
				</div>
			)}

			{mode === "dice" && (
				<div className="MentionPickerModalContent__dicePanel">
					<div className="MentionPickerModalContent__fields">
						<label className="MentionPickerModalContent__field" htmlFor={formulaId}>
							<span>{lang.t("Formula")}</span>
							<div className="MentionPickerModalContent__formulaRow">
								<Input
									id={formulaId}
									value={diceFormula}
									onChange={(event) => setDiceFormula(event.target.value)}
									onKeyDown={handleFieldKeyDown}
									placeholder={lang.t("Enter formula (e.g. 2d10 + 3 or +5)")}
									autoFocus
								/>
								<Tooltip content={formulaHelp} delay={200} interactive>
									<span
										className="MentionPickerModalContent__helpIcon"
										tabIndex={0}
										aria-label={lang.t("Formula syntax")}
									>
										<Icon name="help" size={18} />
									</span>
								</Tooltip>
							</div>
						</label>
						<label className="MentionPickerModalContent__field" htmlFor={labelId}>
							<span>{lang.t("Display text (optional)")}</span>
							<Input
								id={labelId}
								value={label}
								onChange={(event) => setLabel(event.target.value)}
								onKeyDown={handleFieldKeyDown}
								placeholder={diceFormula.trim() || diceRules.initialFormula}
							/>
						</label>
					</div>
					<div className="MentionPickerModalContent__quickDice">
						{diceRules.sides.map((sides) => (
							<button
								key={sides}
								type="button"
								className="MentionPickerModalContent__ruleFilter"
								onClick={() => handleAppendQuickDie(sides)}
							>
								d{sides}
							</button>
						))}
					</div>
					<div className="MentionPickerModalContent__dicePreview">
						<span className="muted">{lang.t("Preview")}:</span>
						{tabDiceTag && parsedTabDiceTag && parsedTabDiceTag.kind === "dice" ? (
							<>
								<span className="RollDice">{parsedTabDiceTag.displayText}</span>
								<code className="MentionPickerModalContent__scope">{tabDiceTag}</code>
							</>
						) : (
							<span className="muted">—</span>
						)}
					</div>
				</div>
			)}

			{mode === "entities" && (
				<>
					{externalUrl && (
						<button
							type="button"
							className="MentionPickerModalContent__urlOption"
							onClick={handleSubmitExternalUrl}
						>
							<span className="MentionPickerModalContent__urlOptionMain">
								<span className="MentionPickerModalContent__urlOptionLabel">
									{label.trim() || externalUrl}
								</span>
								{label.trim() && (
									<span className="MentionPickerModalContent__urlOptionTarget">
										{externalUrl}
									</span>
								)}
							</span>
							<span className="MentionPickerModalContent__urlOptionHint">
								{lang.t("Insert website link")} ↗
							</span>
						</button>
					)}

					{inlineDiceTag && parsedInlineDiceTag && parsedInlineDiceTag.kind === "dice" && (
						<button
							type="button"
							className="MentionPickerModalContent__urlOption"
							onClick={handleSubmitInlineDice}
						>
							<span className="MentionPickerModalContent__urlOptionMain">
								<span className="MentionPickerModalContent__urlOptionLabel">
									<span className="RollDice">{parsedInlineDiceTag.displayText}</span>
								</span>
								<span className="MentionPickerModalContent__urlOptionTarget">
									{inlineDiceTag}
								</span>
							</span>
							<span className="MentionPickerModalContent__urlOptionHint">
								{lang.t("Insert dice roll")} ↵
							</span>
						</button>
					)}

					<div
						className={`MentionPickerModalContent__columns${hasBestiary ? " has-bestiary" : ""}${hasBestiary && !hasCampaignEntities ? " only-bestiary" : ""}`}
					>
						{(!hasBestiary || hasCampaignEntities) &&
							groups.map((group) => (
								<section key={group.key} className="MentionPickerModalContent__column">
									<h4 className="MentionPickerModalContent__columnTitle">
										{lang.t(group.label)}
									</h4>
									<div className="MentionPickerModalContent__list">
										{group.items.length > 0 ? (
											group.items.map((entity) => {
												const ambiguous = duplicateNames.has(String(entity.name || "").trim().toLowerCase());
												return (
												<Tooltip
													key={`${entity.type}-${entity.scope || "campaign"}-${entity.id}-${entity.name}`}
													content={ambiguous ? lang.t("Rename duplicate entities to create a link.") : undefined}
													disabled={!ambiguous}
												>
													<button
														type="button"
														className="MentionPickerModalContent__item"
														disabled={ambiguous}
														onClick={() => onSelect(String(entity.name || ""), label || undefined)}
													>
														<span className="MentionPickerModalContent__itemName">{entity.name}</span>
														{entity.scope === "session" && <span className="MentionPickerModalContent__scope">{lang.t("Session")}</span>}
														{ambiguous && <span className="MentionPickerModalContent__duplicate">{lang.t("Duplicate name")}</span>}
													</button>
												</Tooltip>
												);
											})
										) : (
											<p className="muted MentionPickerModalContent__empty">
												{lang.t("Nothing found.")}
											</p>
										)}
									</div>
								</section>
							))}
						{hasBestiary && (
							<section className="MentionPickerModalContent__column MentionPickerModalContent__column--bestiary Bestiary">
								<h4 className="MentionPickerModalContent__columnTitle">
									{lang.t("Bestiary")}
								</h4>
								{filteredBestiary.length > 0 ? (
									<div
										className="Bestiary__list MentionPickerModalContent__bestiaryList"
										ref={bestiaryListContainerRef}
									>
										<ReactList
											key={query.trim().toLocaleLowerCase()}
											ref={bestiaryListRef}
											itemRenderer={(index) => {
												const monster = filteredBestiary[index];
												if (!monster) return null;
												return (
													<BestiaryMentionListItem
														key={`bestiary-${monster.source || "all"}-${monster.name}`}
														monster={monster}
														search={query}
														onSelect={() =>
															onSelect(
																String(monster.name || ""),
																label || undefined,
															)
														}
													/>
												);
											}}
											length={filteredBestiary.length}
											scrollParentGetter={() =>
												bestiaryListContainerRef.current ||
												getFallbackScrollParent()
											}
											scrollParentViewportSizeGetter={() =>
												bestiaryListContainerRef.current?.clientHeight ||
												getFallbackScrollParent()?.innerHeight ||
												0
											}
											type="uniform"
										/>
									</div>
								) : (
									<p className="muted MentionPickerModalContent__empty">
										{lang.t("Nothing found.")}
									</p>
								)}
							</section>
						)}
					</div>
					{duplicateNames.size > 0 && (
						<p className="MentionPickerModalContent__hint">{lang.t("Rename duplicate entities to create a link.")}</p>
					)}
				</>
			)}

			<div className="MentionPickerModalContent__actions">
				<Button variant="ghost" onClick={onCancel}>
					{lang.t("Cancel")}
				</Button>
				{mode === "dice" && (
					<Button
						variant="primary"
						disabled={!tabDiceTag}
						onClick={handleSubmitTabDice}
					>
						{lang.t("Insert")}
					</Button>
				)}
			</div>
		</div>
	);
}
