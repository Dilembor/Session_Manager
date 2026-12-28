import type { CharacterSectionProps } from "./CharacterCard.tsx";
import { EditableField, Input } from "../../../features/editor/ui/index.js";
import { lang } from "../../../shared/lib/index.js";
import { getCampaignEntityFieldClass } from "../model/campaignEntityCard.ts";
import { characters } from "../../../../shared/game-systems/systems/coc7/characters.ts";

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
					<Input type="number" min={0} step={1} aria-label={label} data-history-field={key}
						value={value} placeholder="—" onChange={event => {
							const input = event.currentTarget as HTMLInputElement;
							if (!input.value || input.validity.valid) updateField(key, input.value ? input.valueAsNumber : null);
						}} />}
			</div>;
		})}
	</div>;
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

export const investigatorSheet = { rules: characters, Fields: InvestigatorFields, Details: InvestigatorDetails, quickNotes: false };
