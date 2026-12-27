import { coc } from "../../../shared/lib/gameSystem.ts";
import { investigatorSummary } from "../../../shared/lib/investigator.ts";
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
import { Button, CollapseToggleButton, Select } from "../../../shared/ui/index.js";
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

interface CharacterSectionProps {
	character: CharacterData;
	model: CharacterCardModel;
	campaignSlug?: string | null;
	enableHistory: boolean;
	type: string;
	highlightFields?: CampaignEntityHighlightFields | null;
	updateField: (field: string, value: unknown) => void;
	onNameBlur: () => void;
}

function InvestigatorFields({ character, updateField, enableHistory }: Pick<CharacterSectionProps, "character" | "updateField" | "enableHistory">) {
	const uk = lang.getLanguage() === "uk";
	const fields = [
		["occupation", uk ? "Професія" : "Occupation"],
		["age", uk ? "Вік" : "Age"], ["dex", "DEX"], ["hp", "HP"],
		["san", "SAN"], ["luck", uk ? "Удача" : "Luck"],
		["keySkills", uk ? "Основні навички" : "Key skills"],
	] as const;
	return <div className="CharacterCard__investigator">
		{fields.map(([key, label]) => {
			const text = key === "occupation" || key === "keySkills";
			const value = String(character[key] ?? "");
			return <div key={key} className="CharacterCard__identityField" style={text ? { gridColumn: "1 / -1" } : undefined}>
				<span>{label}</span>
				{text ? <EditableField type="text" aria-label={label} data-history-field={key}
					enableHistory={enableHistory} value={value} placeholder={key === "keySkills" ? "Spot Hidden 60%, Dodge 40%" : label}
					onChange={event => updateField(key, event.target.value)} /> :
					<input type="number" min={0} step={1} aria-label={label} data-history-field={key}
						value={value} placeholder="—" onChange={event => {
							const input = event.currentTarget;
							if (!input.value || input.validity.valid) updateField(key, input.value ? input.valueAsNumber : null);
						}} />}
			</div>;
		})}
	</div>;
}

function CharacterIdentityFields({ character, model, enableHistory, highlightFields, updateField, onNameBlur }: CharacterSectionProps) {
	const fieldClass = (field: string) => getCampaignEntityFieldClass(highlightFields, field);
	return (
		<div className="CharacterCard__infoSide">
			<div className="CharacterCard__grid">
				<div className="CharacterCard__identityField"><span>{lang.t("First name")}</span><EditableField aria-label={lang.t("First name")} data-history-field="firstName" type="text" value={character.firstName} enableHistory={enableHistory} onChange={(event) => updateField("firstName", event.target.value)} onBlur={onNameBlur} placeholder={lang.t("First name")} className={fieldClass("firstName")} /></div>
				<div className="CharacterCard__identityField"><span>{lang.t("Last name")}</span><EditableField aria-label={lang.t("Last name")} data-history-field="lastName" type="text" value={character.lastName} enableHistory={enableHistory} onChange={(event) => updateField("lastName", event.target.value)} onBlur={onNameBlur} placeholder={lang.t("Last name")} className={fieldClass("lastName")} /></div>
				{coc ? <InvestigatorFields character={character} updateField={updateField} enableHistory={enableHistory} /> : <div className="CharacterCard__rowTrio">
					<div className="CharacterCard__identityField"><span>{lang.t("Race")}</span><EditableField aria-label={lang.t("Race")} data-history-field="race" type="text" value={character.race} enableHistory={enableHistory} onChange={(event) => updateField("race", event.target.value)} placeholder={lang.t("Race")} className={fieldClass("race")} /></div>
					<div className="CharacterCard__identityField"><span>{lang.t("Class")}</span><EditableField aria-label={lang.t("Class")} data-history-field="class" type="text" value={character.class} enableHistory={enableHistory} onChange={(event) => updateField("class", event.target.value)} placeholder={lang.t("Class")} className={fieldClass("class")} /></div>
					<div className="CharacterCard__identityField"><span>{lang.t("Level")}</span><Select aria-label={lang.t("Level")} value={model.level} onChange={(event) => updateField("level", event.target.value)}>
						<option value="">--</option>
						{CharacterCardModel.getLevelOptions().map((level) => <option key={level} value={level}>{lang.t("Level {level}", { level })}</option>)}
					</Select></div>
				</div>}
			</div>
		</div>
	);
}

function InvestigatorDetails({ character, model, updateField, enableHistory, highlightFields, quickCreate }: CharacterSectionProps & { quickCreate: boolean }) {
	const uk = lang.getLanguage() === "uk";
	const fields = [
		["motivation", lang.t("Motivation")],
		["description", uk ? "Опис зовнішності" : "Personal Description"],
		["injuries", uk ? "Травми" : "Injuries"],
		["mental", uk ? "Психічний стан" : "Mental"],
		["spells", uk ? "Закляття" : "Spells"],
		["trait", lang.t("Trait")],
	] as const;
	return <div className="CharacterCard__details">
		{fields.map(([key, label]) => {
			if (quickCreate && key === "trait") return null;
			const value = key === "description" ? model.description : key === "trait" ? model.trait : character[key];
			return <div className="CharacterCard__field" key={key}>
				<label>{label}</label>
				<EditableField aria-label={label} data-history-field={key} type="textarea"
					value={String(value ?? "")} enableHistory={enableHistory} placeholder={label}
					className={getCampaignEntityFieldClass(highlightFields, key)}
					onChange={event => updateField(key, event.target.value)} />
			</div>;
		})}
	</div>;
}

function CharacterDetails({ character, model, enableHistory, highlightFields, updateField, type }: CharacterSectionProps) {
	const fieldClass = (field: string) => getCampaignEntityFieldClass(highlightFields, field);
	return (
		<>
			<div className="CharacterCard__details">
				<div className="CharacterCard__field"><label>{lang.t("Motivation")}</label><EditableField aria-label={lang.t("Motivation")} data-history-field="motivation" type="textarea" value={character.motivation} enableHistory={enableHistory} onChange={(event) => updateField("motivation", event.target.value)} placeholder={lang.t("What does the character want...")} className={fieldClass("motivation")} /></div>
				<div className="CharacterCard__field"><label>{lang.t("Trait")}</label><EditableField aria-label={lang.t("Trait")} data-history-field="trait" type="textarea" value={model.trait} enableHistory={enableHistory} onChange={(event) => updateField("trait", event.target.value)} placeholder={lang.t("Distinctive trait or habit...")} className={fieldClass("trait")} /></div>
			</div>
			<div className="CharacterCard__field"><label>{lang.t("Description")}</label><EditableField aria-label={lang.t("Description")} data-history-field="description" type="textarea" value={model.description} enableHistory={enableHistory} onChange={(event) => updateField("description", event.target.value)} placeholder={type === "npc" ? lang.t("NPC description...") : lang.t("Character description...")} className={fieldClass("description")} /></div>
		</>
	);
}

function CharacterCardHeader({ character, model, viewMode, canCollapseCard, isCollapsed, showDeleteButton, headerActions, onToggleCollapse, onDelete }: Pick<CharacterCardProps, "character" | "viewMode" | "showDeleteButton" | "headerActions" | "onToggleCollapse" | "onDelete"> & { model: CharacterCardModel; canCollapseCard: boolean; isCollapsed: boolean }) {
	return (
		<div className="CharacterCard__header" onClick={!canCollapseCard ? undefined : () => onToggleCollapse?.(character.id)}>
			{canCollapseCard && <CollapseToggleButton size={Button.SIZES.SMALL} collapsed={isCollapsed} onClick={() => onToggleCollapse?.(character.id)} />}
			{character.imageUrl && isCollapsed && <div className="CharacterCard__miniPortrait"><img src={character.imageUrl} alt="" /></div>}
			<div className="CharacterCard__titleGroup">
				{viewMode !== "modal" && <span className="CharacterCard__name">{model.displayName} {character.lastName}</span>}
				{isCollapsed && <span className="CharacterCard__metaBrief">{renderMentionText(coc ? investigatorSummary(character) : model.briefMeta)}</span>}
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
	const model = new CharacterCardModel(character);
	const editingStartNameRef = useRef(model.fullName);
	const simplifiedNotes = useSimplifiedNotesEnabled();
	const notesForRender = getNotesForRender(model.notes, { simplifiedNotes });
	const presentation = getCharacterCardPresentation(character, model.notes, viewMode, typeof onToggleCollapse === "function");
	const historyKind = type === "npc" ? "npc" : "character";
	const updateField = (field: string, value: unknown) => onChange(character.id, model.withField(field, value));
	const handleNameBlur = async () => {
		const oldName = editingStartNameRef.current ?? getCharacterDisplayName(character);
		const newName = getCharacterDisplayName(character);
		const shouldAdvance = await onNameBlur?.(character.id, character, oldName, newName) ?? true;
		if (shouldAdvance) editingStartNameRef.current = newName;
	};
	const sectionProps: CharacterSectionProps = { character, model, campaignSlug, enableHistory, type, highlightFields, updateField, onNameBlur: () => { void handleNameBlur(); } };
	return (
		<div data-history-focus-id={makeHistoryTargetId(historyScope, historyKind, character.id)} className={classNames("CharacterCard", { is_collapsed: presentation.isCollapsed, CharacterCard__modal: viewMode === "modal" })} onClick={!presentation.canCollapseCard ? undefined : () => presentation.isCollapsed && onToggleCollapse?.(character.id)}>
			{showHeader && <CharacterCardHeader character={character} model={model} viewMode={viewMode} canCollapseCard={presentation.canCollapseCard} isCollapsed={presentation.isCollapsed} showDeleteButton={showDeleteButton} headerActions={headerActions} onToggleCollapse={onToggleCollapse} onDelete={onDelete} />}
			{!presentation.isCollapsed && (
				<div className={classNames("CharacterCard__body", { has_no_image: !character.imageUrl })}>
					<div className="CharacterCard__imageSide"><ImageAssetField imageUrl={character.imageUrl} campaignSlug={campaignSlug} defaultImageName={getCharacterDisplayName(character)} target={type === "npc" ? "npc" : "character"} showClearButton onImageChange={(url) => updateField("imageUrl", url)} imageAlt={lang.t("Portrait")} containerClassName="CharacterCard__portraitContainer" wrapperClassName={classNames("CharacterCard__portraitWrapper", "is_editable")} deleteButtonClassName="CharacterCard__imageDelete" previewTitle={model.fullName || lang.t("Portrait")} previewModalClassName="CharacterCard__imageModal" previewContentClassName="CharacterCard__imageModalContent" /></div>
					<CharacterIdentityFields {...sectionProps} />
					{coc ? <InvestigatorDetails {...sectionProps} quickCreate={quickCreate} /> : <CharacterDetails {...sectionProps} />}
					{!(coc && quickCreate) && <>
					<CampaignEntityCardNotes classPrefix="CharacterCard" historyScope={historyScope} historyKind={historyKind} entityId={character.id} model={model} notesForRender={notesForRender} campaignSlug={campaignSlug} enableHistory={enableHistory} label={lang.t("Character notes")} highlightFields={highlightFields} onChange={onChange} onReorderDrop={onReorderDrop} />
					</>}
				</div>
			)}
		</div>
	);
}
