import { useCharacterSheet } from "./CharacterSheet.tsx";
import { useRef, type ReactNode } from "react";
import {
	CharacterCardModel,
	type CardNote,
	type CharacterData,
} from "../../../entities/campaign/index.js";
import { EditableField } from "../../../features/editor/ui/index.js";
import { ImageAssetField } from "../../../features/images/index.js";
import { renderMentionText } from "../../../features/entity-link/index.js";
import { useSimplifiedNotesEnabled } from "../../../features/notes/ui/index.js";
import { classNames, getNotesForRender, lang } from "../../../shared/lib/index.js";
import { Button, CollapseToggleButton } from "../../../shared/ui/index.js";
import "../../../assets/components/CharacterCard.css";
import {
	getCampaignEntityFieldClass,
	getCharacterCardPresentation,
	getCharacterDisplayName,
	type CampaignCardEntityId,
	type CampaignCardViewMode,
	type CampaignEntityHighlightFields,
} from "../model/campaignEntityCard.ts";
import CampaignEntityCardNotes from "./CampaignEntityCardNotes.tsx";
import { makeHistoryTargetId } from "../../../entities/history/index.js";

export interface CharacterCardProps {
	character: CharacterData;
	onToggleCollapse?: ((id: CampaignCardEntityId) => void) | null;
	onChange: (id: CampaignCardEntityId, character: CharacterData) => void;
	onNameBlur?: (id: CampaignCardEntityId, character: CharacterData, oldName: string, newName: string) => boolean | void | Promise<boolean | void>;
	onDelete?: (id: CampaignCardEntityId) => void;
	onReorderDrop?: (notes: CardNote[]) => void;
	campaignSlug?: string | null;
	enableHistory?: boolean;
	type?: "characters" | "npc" | string;
	historyScope?: "campaign" | "session";
	viewMode?: CampaignCardViewMode;
	showDeleteButton?: boolean;
	showHeader?: boolean;
	quickCreate?: boolean;
	headerActions?: ReactNode;
	highlightFields?: CampaignEntityHighlightFields | null;
}

export interface CharacterSectionProps {
	character: CharacterData;
	model: CharacterCardModel;
	campaignSlug?: string | null;
	enableHistory: boolean;
	type: string;
	highlightFields?: CampaignEntityHighlightFields | null;
	updateField: (field: string, value: unknown) => void;
	onNameBlur: () => void;
}

function CharacterIdentityFields(props: CharacterSectionProps) {
	const { character, enableHistory, highlightFields, updateField, onNameBlur } = props;
	const { Fields } = useCharacterSheet();
	const fieldClass = (field: string) => getCampaignEntityFieldClass(highlightFields, field);
	return (
		<div className="CharacterCard__infoSide">
			<div className="CharacterCard__grid">
				<div className="CharacterCard__identityField"><span>{lang.t("First name")}</span><EditableField aria-label={lang.t("First name")} data-history-field="firstName" type="text" value={character.firstName} enableHistory={enableHistory} onChange={(event) => updateField("firstName", event.target.value)} onBlur={onNameBlur} placeholder={lang.t("First name")} className={fieldClass("firstName")} /></div>
				<div className="CharacterCard__identityField"><span>{lang.t("Last name")}</span><EditableField aria-label={lang.t("Last name")} data-history-field="lastName" type="text" value={character.lastName} enableHistory={enableHistory} onChange={(event) => updateField("lastName", event.target.value)} onBlur={onNameBlur} placeholder={lang.t("Last name")} className={fieldClass("lastName")} /></div>
				<Fields {...props} />
			</div>
		</div>
	);
}

function CharacterCardHeader({ character, model, viewMode, canCollapseCard, isCollapsed, showDeleteButton, headerActions, onToggleCollapse, onDelete }: Pick<CharacterCardProps, "character" | "viewMode" | "showDeleteButton" | "headerActions" | "onToggleCollapse" | "onDelete"> & { model: CharacterCardModel; canCollapseCard: boolean; isCollapsed: boolean }) {
	const { rules } = useCharacterSheet();
	return (
		<div className="CharacterCard__header" onClick={!canCollapseCard ? undefined : () => onToggleCollapse?.(character.id)}>
			{canCollapseCard && <CollapseToggleButton size={Button.SIZES.SMALL} collapsed={isCollapsed} onClick={() => onToggleCollapse?.(character.id)} />}
			{character.imageUrl && isCollapsed && <div className="CharacterCard__miniPortrait"><img src={character.imageUrl} alt="" /></div>}
			<div className="CharacterCard__titleGroup">
				{viewMode !== "modal" && <span className="CharacterCard__name">{model.displayName} {character.lastName}</span>}
				{isCollapsed && <span className="CharacterCard__metaBrief">{renderMentionText(rules.summary(character))}</span>}
			</div>
			{headerActions && <div className="CharacterCard__actions" onClick={(event) => event.stopPropagation()}>{headerActions}</div>}
			{showDeleteButton && <Button aria-label={lang.t("Delete")} variant="danger" icon="trash" size={Button.SIZES.SMALL} iconSize={14} onClick={(event) => { event.stopPropagation(); onDelete?.(character.id); }} />}
		</div>
	);
}

export default function CharacterCard({
	character,
	onToggleCollapse,
	onChange,
	onNameBlur,
	onDelete,
	onReorderDrop,
	campaignSlug,
	enableHistory = true,
	type = "characters",
	historyScope = "campaign",
	viewMode = "card",
	showDeleteButton = true,
	showHeader = true,
	quickCreate = false,
	headerActions = null,
	highlightFields = null,
}: CharacterCardProps) {
	const { Details, quickNotes, rules } = useCharacterSheet();
	const fields = rules.adapter?.read(character) ?? {};
	const model = new CharacterCardModel({ ...character, ...fields });
	const editingStartNameRef = useRef(model.fullName);
	const simplifiedNotes = useSimplifiedNotesEnabled();
	const notesForRender = getNotesForRender(model.notes, { simplifiedNotes });
	const presentation = getCharacterCardPresentation(character, model.notes, viewMode, typeof onToggleCollapse === "function", rules.summary(character));
	const historyKind = type === "npc" ? "npc" : "character";
	const updateField = (field: string, value: unknown) => {
		const patch = { [field]: value };
		const next = rules.adapter && Object.hasOwn(rules.adapter.read(patch), field)
			? rules.adapter.write(character, patch)
			: new CharacterCardModel(character).withField(field, value);
		onChange(character.id, next);
	};
	const handleNameBlur = async () => {
		const oldName = editingStartNameRef.current ?? getCharacterDisplayName(character);
		const newName = getCharacterDisplayName(character);
		const shouldAdvance = await onNameBlur?.(character.id, character, oldName, newName) ?? true;
		if (shouldAdvance) editingStartNameRef.current = newName;
	};
	const sectionProps: CharacterSectionProps = { character: model.character, model, campaignSlug, enableHistory, type, highlightFields, updateField, onNameBlur: () => { void handleNameBlur(); } };
	return (
		<div data-history-focus-id={makeHistoryTargetId(historyScope, historyKind, character.id)} className={classNames("CharacterCard", { is_collapsed: presentation.isCollapsed, CharacterCard__modal: viewMode === "modal" })} onClick={!presentation.canCollapseCard ? undefined : () => presentation.isCollapsed && onToggleCollapse?.(character.id)}>
			{showHeader && <CharacterCardHeader character={character} model={model} viewMode={viewMode} canCollapseCard={presentation.canCollapseCard} isCollapsed={presentation.isCollapsed} showDeleteButton={showDeleteButton} headerActions={headerActions} onToggleCollapse={onToggleCollapse} onDelete={onDelete} />}
			{!presentation.isCollapsed && (
				<div className={classNames("CharacterCard__body", { has_no_image: !character.imageUrl })}>
					<div className="CharacterCard__imageSide"><ImageAssetField imageUrl={character.imageUrl} campaignSlug={campaignSlug} defaultImageName={getCharacterDisplayName(character)} target={type === "npc" ? "npc" : "character"} showClearButton onImageChange={(url) => updateField("imageUrl", url)} imageAlt={lang.t("Portrait")} containerClassName="CharacterCard__portraitContainer" wrapperClassName={classNames("CharacterCard__portraitWrapper", "is_editable")} deleteButtonClassName="CharacterCard__imageDelete" previewTitle={model.fullName || lang.t("Portrait")} previewModalClassName="CharacterCard__imageModal" previewContentClassName="CharacterCard__imageModalContent" /></div>
					<CharacterIdentityFields {...sectionProps} />
					<Details {...sectionProps} quickCreate={quickCreate} />
					{(quickNotes || !quickCreate) && <>
					<CampaignEntityCardNotes classPrefix="CharacterCard" historyScope={historyScope} historyKind={historyKind} entityId={character.id} model={model} notesForRender={notesForRender} campaignSlug={campaignSlug} enableHistory={enableHistory} label={lang.t("Character notes")} highlightFields={highlightFields} onChange={onChange} onReorderDrop={onReorderDrop} />
					</>}
				</div>
			)}
		</div>
	);
}
