import type { CharacterSectionProps } from "./CharacterCard.tsx";
import { EditableField } from "../../../features/editor/ui/index.js";
import { lang } from "../../../shared/lib/index.js";
import { getCampaignEntityFieldClass } from "../model/campaignEntityCard.ts";
import { Select } from "../../../shared/ui/index.js";
import { characters, characterLevel, levelOptions } from "../../../../shared/game-systems/systems/dnd55/characters.ts";

function AdventurerFields({ character, enableHistory, highlightFields, updateField }: CharacterSectionProps) {
	const fieldClass = (field: string) => getCampaignEntityFieldClass(highlightFields, field);
	return <div className="CharacterCard__rowTrio">
					<div className="CharacterCard__identityField"><span>{lang.t("Race")}</span><EditableField aria-label={lang.t("Race")} data-history-field="race" type="text" value={String(character.race ?? "")} enableHistory={enableHistory} onChange={(event) => updateField("race", event.target.value)} placeholder={lang.t("Race")} className={fieldClass("race")} /></div>
					<div className="CharacterCard__identityField"><span>{lang.t("Class")}</span><EditableField aria-label={lang.t("Class")} data-history-field="class" type="text" value={String(character.class ?? "")} enableHistory={enableHistory} onChange={(event) => updateField("class", event.target.value)} placeholder={lang.t("Class")} className={fieldClass("class")} /></div>
					<div className="CharacterCard__identityField"><span>{lang.t("Level")}</span><Select aria-label={lang.t("Level")} value={characterLevel(character)} onChange={(event) => updateField("level", event.target.value)}>
						<option value="">--</option>
						{levelOptions.map((level) => <option key={level} value={level}>{lang.t("Level {level}", { level })}</option>)}
					</Select></div>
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

export const adventurerSheet = { rules: characters, Fields: AdventurerFields, Details: CharacterDetails, quickNotes: true };
