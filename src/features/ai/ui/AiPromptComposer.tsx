import { lang } from "../../../shared/lib/index.js";
import { Button, Tooltip } from "../../../shared/ui/index.js";
import { getAiPromptTokenVisibility } from "./presentationModel.ts";
import type {
	AiPromptComposerComponent,
	AiPromptComposerCompositionSlots,
	AiPromptComposerProps,
} from "./aiPromptComposition.ts";

type AiPromptComposerInternalProps = AiPromptComposerProps &
	AiPromptComposerCompositionSlots;

function AiPromptComposer({
	attachedFiles,
	attachedImages,
	campaignSlug,
	canCancel,
	formattedFileTokenEstimate,
	formattedImageTokenEstimate,
	formattedTextTokenEstimate,
	formattedTokenEstimate,
	isLoading,
	onCancel,
	onGenerate,
	onInstructionsChange,
	placeholder,
	setAttachedFiles,
	setAttachedImages,
	tokenEstimate,
	userInstructions,
	AiAttachmentControls,
	EditableField,
}: AiPromptComposerInternalProps) {
	const { showFileTokens, showImageTokens } =
		getAiPromptTokenVisibility(tokenEstimate);

	return (
		<div className="AiAssistantPanel__prompt_area">
			<div className="AiAssistantPanel__prompt_row">
				<div className="AiAssistantPanel__prompt_column">
					<EditableField
						type="textarea"
						aria-label={lang.t("Request")}
						className="AiAssistantPanel__prompt_input"
						placeholder={placeholder}
						value={userInstructions}
						onChange={(event) =>
							onInstructionsChange(event.target.value)
						}
						disabled={isLoading}
					/>
					<Tooltip
						delay={500}
						content={lang.t(
							"Approximate estimate. Actual token usage may differ.",
						)}
					>
						<div className="AiAssistantPanel__token_estimate">
							<span>
								{lang.t("Estimated request")}: {" "}
								<strong>{formattedTokenEstimate}</strong> {lang.t("tokens")}
							</span>
							<span>
								{lang.t("Text")}: {formattedTextTokenEstimate}
								{showImageTokens
									? `; ${lang.t("Images")}: ${formattedImageTokenEstimate}`
									: ""}
								{showFileTokens
									? `; ${lang.t("Files")}: ${formattedFileTokenEstimate}`
									: ""}
							</span>
						</div>
					</Tooltip>
					<Button
						variant="create"
						className="AiAssistantPanel__generate_btn"
						disabled={isLoading}
						onClick={onGenerate}
					>
						{isLoading
							? lang.t("AI is working, please wait...")
							: lang.t("Generate")}
					</Button>
					{canCancel && (
						<Button
							variant="danger"
							className="AiAssistantPanel__cancel_btn"
							onClick={onCancel}
						>
							{lang.t("Cancel")}
						</Button>
					)}
				</div>
				<AiAttachmentControls
					attachedFiles={attachedFiles}
					attachedImages={attachedImages}
					campaignSlug={campaignSlug}
					disabled={isLoading}
					setAttachedFiles={setAttachedFiles}
					setAttachedImages={setAttachedImages}
				/>
			</div>
		</div>
	);
}

export function createAiPromptComposerComponent({
	AiAttachmentControls,
	EditableField,
}: AiPromptComposerCompositionSlots): AiPromptComposerComponent {
	function ConfiguredAiPromptComposer(props: AiPromptComposerProps) {
		return (
			<AiPromptComposer
				{...props}
				AiAttachmentControls={AiAttachmentControls}
				EditableField={EditableField}
			/>
		);
	}

	return ConfiguredAiPromptComposer;
}
