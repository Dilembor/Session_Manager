import { useEffect, useState } from "react";
import { lang } from "../../../shared/lib/index.js";
import { TextInput } from "../../../shared/ui/index.js";
import { settingsApi, type OllamaMemory, type OllamaModel } from "../api/settingsApi.ts";

const majorPresets = [8192, 16384, 32768, 65536, 131072, 262144];

function buildAdaptiveSteps() {
	const steps: number[] = [];
	const pushRange = (start: number, end: number, step: number) => {
		for (let value = start; value <= end; value += step) steps.push(value);
	};
	pushRange(8192, 32768, 2048);
	pushRange(36864, 65536, 4096);
	pushRange(73728, 131072, 8192);
	pushRange(147456, 262144, 16384);
	return steps;
}

const adaptiveSteps = buildAdaptiveSteps();

function formatContextTick(tokens: number) {
	return tokens >= 1024
		? tokens % 1024 === 0
			? `${tokens / 1024}K`
			: `${(tokens / 1024).toFixed(1)}K`
		: String(tokens);
}

function formatBytes(bytes: number) {
	const large = bytes >= 1024 ** 3;
	const amount = bytes / 1024 ** (large ? 3 : 2);
	return amount.toLocaleString(lang.getLanguage(), { maximumFractionDigits: 2 }) +
		" " + lang.t(large ? "GiB" : "MiB");
}

export default function OllamaContextSetting({ model, context, disabled, onChange }: {
	model: OllamaModel;
	context: number;
	disabled: boolean;
	onChange: (tokens: number) => void;
}) {
	const [memory, setMemory] = useState<OllamaMemory | null>(null);
	useEffect(() => {
		let active = true;
		settingsApi.getOllamaMemory(model.name)
			.then((result) => { if (active) setMemory(result); })
			.catch(() => { if (active) setMemory(null); });
		return () => { active = false; };
	}, [model]);

	const minContext = Math.min(8192, model.maxContext);
	const effective = Math.min(Math.max(context, minContext), model.maxContext);
	const [draft, setDraft] = useState(String(effective));
	useEffect(() => {
		setDraft(String(effective));
	}, [effective]);

	const options = [...new Set([...adaptiveSteps, effective, model.maxContext])]
		.filter((n) => n <= model.maxContext && n >= minContext)
		.sort((a, b) => a - b);
	const quickPresets = [...new Set([...majorPresets, model.maxContext])]
		.filter((n) => n <= model.maxContext && n >= minContext)
		.sort((a, b) => a - b);
	const currentIndex = Math.max(0, options.indexOf(effective));
	const cache = memory?.cacheBytesPerToken ? effective * memory.cacheBytesPerToken : null;
	const running = memory?.active;
	const effectiveLabel = lang.t("{count} tokens", { count: effective.toLocaleString(lang.getLanguage()) });

	const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
		const raw = event.target.value;
		setDraft(raw);
		const parsed = Number(raw);
		if (raw.trim() !== "" && Number.isInteger(parsed) && parsed >= minContext && parsed <= model.maxContext) {
			onChange(parsed);
		}
	};

	const commitDraft = () => {
		const parsed = Number(draft);
		if (draft.trim() !== "" && Number.isFinite(parsed)) {
			const clamped = Math.min(Math.max(Math.round(parsed), minContext), model.maxContext);
			setDraft(String(clamped));
			if (clamped !== effective) onChange(clamped);
		} else {
			setDraft(String(effective));
		}
	};

	return (
		<div className="SettingsModal__ollamaContext">
			<div className="SettingsModal__themeHeader">
				<span className="SettingsModal__label">{lang.t("Context window")}</span>
				<div className="SettingsModal__ollamaContextInputWrap">
					<TextInput
						type="number"
						className="SettingsModal__ollamaContextInput"
						min={minContext}
						max={model.maxContext}
						step={1024}
						value={draft}
						disabled={disabled}
						aria-label={lang.t("Context window")}
						onChange={handleInputChange}
						onBlur={commitDraft}
						onKeyDown={(event) => {
							if (event.key === "Enter") {
								event.preventDefault();
								commitDraft();
							}
						}}
					/>
					<span className="SettingsModal__ollamaContextUnit">{lang.t("tokens")}</span>
				</div>
			</div>
			<div className="SettingsModal__ollamaSlider">
				<input
					type="range"
					min={0}
					max={Math.max(0, options.length - 1)}
					step={1}
					value={currentIndex}
					disabled={disabled || options.length <= 1}
					aria-label={lang.t("Context window")}
					aria-valuetext={effectiveLabel}
					onChange={(event) => {
						const next = options[Number(event.target.value)];
						if (next !== undefined) onChange(next);
					}}
				/>
				<div className="SettingsModal__ollamaTicks">
					{quickPresets.map((tokens) => (
						<button
							key={tokens}
							type="button"
							disabled={disabled}
							data-active={tokens === effective || undefined}
							onClick={() => onChange(tokens)}
						>
							{formatContextTick(tokens)}
						</button>
					))}
				</div>
			</div>
			<div className="SettingsModal__hint">
				{lang.t("Includes instructions, chat history and the reply.")}
				{context > effective && " " + lang.t("Limited by this model.")}
				{effective < 8192 && " " + lang.t("Short contexts may truncate chat instructions or history.")}
			</div>
			<div className="SettingsModal__memory" aria-live="polite">
				<div>{lang.t("Model file")}<strong>{formatBytes(model.size)}</strong></div>
				<div>{lang.t("Context cache (FP16)")}<strong>{cache ? "≈ " + formatBytes(cache) : "—"}</strong></div>
				<div>{lang.t("Model + cache")}<strong>{cache ? "≈ " + formatBytes(model.size + cache) : "—"}</strong></div>
			</div>
			<div className="SettingsModal__hint">
				{lang.t(cache
					? "Estimate for one request across RAM and VRAM. Ollama also needs working memory."
					: "Cache estimate unavailable for this model.")}
			</div>
			{running && (
				<div className="SettingsModal__hint">
					{lang.t("Loaded in Ollama")} · RAM {formatBytes(running.ram)} · VRAM {formatBytes(running.vram)}
					{running.context && " · " + lang.t("{count} tokens", { count: running.context.toLocaleString(lang.getLanguage()) })}
				</div>
			)}
		</div>
	);
}
