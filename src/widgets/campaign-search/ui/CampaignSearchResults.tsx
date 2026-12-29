import React, { useCallback, useEffect, useMemo, useRef, type CSSProperties, type HTMLAttributes, type ImgHTMLAttributes, type ReactNode } from "react";
import ReactList from "react-list";
import ReactMarkdown, { type Components } from "react-markdown";
import { renderMentionText } from "../../../features/entity-link/index.js";
import { lang, classNames, splitEntityMentions } from "../../../shared/lib/index.js";
import {
	buildCampaignSearchSnippet,
	getCampaignSearchHighlightTerms,
	getCampaignSearchResultTitle,
	type CampaignSearchFilter,
	type CampaignSearchResult,
} from "../model.js";

const FILTER_COLOR_BY_ID: Record<CampaignSearchFilter, string> = {
	notes: "var(--graph-note-ink)",
	npc: "var(--graph-npc-ink)",
	locations: "var(--graph-location-ink)",
	scenes: "var(--graph-scene-ink)",
};

const MAX_RESULT_THUMBS = 4;

const MARKDOWN_TAGS_WITH_MENTIONS = ["p", "strong", "em", "del", "blockquote", "ul", "ol", "li", "h1", "h2", "h3", "h4", "h5", "h6", "table", "thead", "tbody", "tr", "td", "th", "a", "span"] as const;
const INLINE_MARKDOWN_BLOCK_TAGS = new Set<string>(["p", "blockquote", "ul", "ol", "li", "h1", "h2", "h3", "h4", "h5", "h6", "table", "thead", "tbody", "tr", "td", "th"]);

function escapeRegExp(value: string): string {
	return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function renderHighlightedText(text: unknown, terms: string[]): ReactNode {
	const source = String(text || "");
	if (!source) return source;
	if (!terms.length) return renderMentionText(source);
	const pattern = new RegExp(`(${terms.map(escapeRegExp).join("|")})`, "gi");
	return splitEntityMentions(source).flatMap((part, mentionIndex) => {
		if (typeof part !== "string") {
			const content = renderMentionText(part.raw);
			return [terms.some((term) => part.text.toLowerCase().includes(term.toLowerCase()))
				? <mark key={`mention:${mentionIndex}`} className="GlobalSearchModal__highlight">{content}</mark>
				: <React.Fragment key={`mention:${mentionIndex}`}>{content}</React.Fragment>];
		}
		return part.split(pattern).filter(Boolean).map((text, index) =>
			terms.some((term) => text.toLowerCase() === term.toLowerCase())
				? <mark key={`${mentionIndex}:${index}`} className="GlobalSearchModal__highlight">{text}</mark>
				: <React.Fragment key={`${mentionIndex}:${index}`}>{text}</React.Fragment>,
		);
	});
}

function renderMentionChildren(children: ReactNode, terms: string[]): ReactNode {
	return React.Children.map(children, (child) => renderMentionChild(child, terms));
}

function isElementWithMentionChildren(child: ReactNode): child is React.ReactElement<{ children: ReactNode }> {
	if (!React.isValidElement<{ children?: ReactNode }>(child)) return false;
	return Boolean(child.props.children);
}

function isMentionExcludedElement(child: React.ReactElement): boolean {
	return ["code", "pre"].includes(String(child.type));
}

function renderMentionChild(child: ReactNode, terms: string[]): ReactNode {
	if (typeof child === "string") return renderHighlightedText(child, terms);
	if (!isElementWithMentionChildren(child)) return child;
	if (isMentionExcludedElement(child)) return child;
	return React.cloneElement(child, { children: renderMentionChildren(child.props.children, terms) });
}

function ParsedSearchText({ text, inline = false, highlight = "" }: { text: unknown; inline?: boolean; highlight?: string }) {
	const terms = useMemo(() => getCampaignSearchHighlightTerms(highlight), [highlight]);
	const components = useMemo<Components>(() => {
		const entries: Array<[string, Components[keyof Components]]> = MARKDOWN_TAGS_WITH_MENTIONS.map((tag) => [
			tag,
			({ children, ...props }: { children?: ReactNode } & HTMLAttributes<HTMLElement>) =>
				React.createElement(inline && INLINE_MARKDOWN_BLOCK_TAGS.has(tag) ? "span" : tag, props, renderMentionChildren(children, terms)),
		]);
		entries.push([
			"img",
			({ src, alt }: ImgHTMLAttributes<HTMLImageElement>) => {
				const resolvedSrc = typeof src === "string" ? src.trim() : "";
				if (!resolvedSrc) return null;
				return <img className="GlobalSearchModal__inlineThumb" src={resolvedSrc} alt={typeof alt === "string" ? alt : ""} loading="lazy" draggable={false} />;
			},
		]);
		if (inline) {
			entries.push([
				"pre",
				({ children, ...props }: { children?: ReactNode } & HTMLAttributes<HTMLElement>) =>
					React.createElement("span", props, children),
			]);
			entries.push(["hr", () => null]);
		}
		return Object.fromEntries(entries) as Components;
	}, [inline, terms]);
	const value = String(text || "");
	return value.trim() ? <ReactMarkdown components={components}>{value}</ReactMarkdown> : null;
}

function isInteractiveTarget(target: EventTarget | null): boolean {
	return target instanceof Element && Boolean(target.closest("a, button, input, textarea, select"));
}

function SearchResultRow({ result, query, onOpen }: { result: CampaignSearchResult; query: string; onOpen: (result: CampaignSearchResult) => void }) {
	const snippet = buildCampaignSearchSnippet(result.text, query);
	const title = getCampaignSearchResultTitle(result.title);
	const thumbnails = result.images?.slice(0, MAX_RESULT_THUMBS) ?? [];
	const activate = (target: EventTarget | null) => { if (!isInteractiveTarget(target)) onOpen(result); };
	const style = { "--search-result-color": FILTER_COLOR_BY_ID[result.filter] } as CSSProperties;
	return (
		<div role="button" tabIndex={0} className={classNames("GlobalSearchModal__result", `is_${result.filter}`)} style={style} onClick={(event) => activate(event.target)} onKeyDown={(event) => {
			if (event.key !== "Enter" && event.key !== " ") return;
			if (isInteractiveTarget(event.target)) return;
			event.preventDefault();
			onOpen(result);
		}}>
			<span className="GlobalSearchModal__resultType">{lang.t(`Search filter: ${result.filter}`)}</span>
			{title && <strong><ParsedSearchText text={title} inline highlight={query} /></strong>}
			<span><ParsedSearchText text={result.subtitle} inline highlight={query} /></span>
			{snippet && <div className="GlobalSearchModal__snippet"><ParsedSearchText text={snippet} inline highlight={query} /></div>}
			{thumbnails.length > 0 && (
				<div className="GlobalSearchModal__thumbs">
					{thumbnails.map((url, index) => (
						<img key={`${index}:${url}`} className="GlobalSearchModal__thumb" src={url} alt="" loading="lazy" draggable={false} />
					))}
				</div>
			)}
		</div>
	);
}

export default function CampaignSearchResults({ results, query, onOpen }: { results: CampaignSearchResult[]; query: string; onOpen: (result: CampaignSearchResult) => void }) {
	const containerRef = useRef<HTMLDivElement | null>(null);

	useEffect(() => {
		if (containerRef.current) {
			containerRef.current.scrollTop = 0;
		}
	}, [results, query]);

	const renderItem = useCallback((index: number, key: number | string) => {
		const result = results[index];
		if (!result) return null;
		return (
			<div key={key} className="GlobalSearchModal__resultItem">
				<SearchResultRow result={result} query={query} onOpen={onOpen} />
			</div>
		);
	}, [results, query, onOpen]);

	const listKey = `${query}\0${results.length}\0${results[0]?.id ?? ""}`;

	return (
		<div ref={containerRef} className="GlobalSearchModal__results">
			{results.length ? (
				<ReactList
					key={listKey}
					itemRenderer={renderItem}
					length={results.length}
					threshold={250}
					type="variable"
				/>
			) : (
				<div className="GlobalSearchModal__state">{lang.t("No results")}</div>
			)}
		</div>
	);
}

export { FILTER_COLOR_BY_ID };
