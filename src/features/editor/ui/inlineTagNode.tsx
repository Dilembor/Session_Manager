import type { TextMatchTransformer } from "@lexical/markdown";
import {
	$applyNodeReplacement,
	DecoratorNode,
	type DOMConversionMap,
	type DOMConversionOutput,
	type DOMExportOutput,
	type LexicalNode,
	type SerializedLexicalNode,
	type Spread,
} from "lexical";
import type { MouseEvent, ReactNode } from "react";
import {
	NOTE_INLINE_TAG_PATTERN,
	parseNoteInlineTag,
} from "../../../shared/lib/index.js";
import { useEditableFieldEntityLinkRuntime } from "./EditableFieldEntityLinkRuntime.tsx";

export type SerializedInlineTagNode = Spread<
	{
		rawTag: string;
	},
	SerializedLexicalNode
>;

function stopEditorEvent(event: MouseEvent<HTMLElement>) {
	event.stopPropagation();
}

function convertInlineTagElement(domNode: HTMLElement): DOMConversionOutput | null {
	const rawTag = domNode.dataset.inlineTag;
	if (!rawTag || !parseNoteInlineTag(rawTag)) return null;
	return { node: $createInlineTagNode(rawTag) };
}

function InlineTagDecorator({ rawTag }: { rawTag: string }) {
	const { RollDice, RulesLink } = useEditableFieldEntityLinkRuntime();
	const parsed = parseNoteInlineTag(rawTag);
	if (!parsed) {
		return <span className="EditableField__inlineTagContent">{rawTag}</span>;
	}

	if (parsed.kind === "dice") {
		return (
			<span
				className="EditableField__inlineTagContent"
				contentEditable={false}
				onMouseDown={stopEditorEvent}
				onClick={stopEditorEvent}
			>
				{RollDice ? (
					<RollDice
						formula={parsed.formula}
						context={{ kind: "note_inline_roll", autoCloseIfHidden: true }}
					>
						{parsed.displayText}
					</RollDice>
				) : (
					<span className="RollDice">{parsed.displayText}</span>
				)}
			</span>
		);
	}

	return (
		<span
			className="EditableField__inlineTagContent"
			contentEditable={false}
			onMouseDown={stopEditorEvent}
			onClick={stopEditorEvent}
		>
			{RulesLink ? (
				<RulesLink type={parsed.referenceType} name={parsed.name}>
					{parsed.displayText}
				</RulesLink>
			) : (
				<span className={`RulesLink RulesLink__${parsed.referenceType}`}>
					{parsed.displayText}
				</span>
			)}
		</span>
	);
}

export class InlineTagNode extends DecoratorNode<ReactNode> {
	__rawTag: string;

	static getType(): string {
		return "inline-tag";
	}

	static clone(node: InlineTagNode): InlineTagNode {
		return new InlineTagNode(node.__rawTag, node.__key);
	}

	constructor(rawTag: string, key?: string) {
		super(key);
		this.__rawTag = rawTag;
	}

	static importDOM(): DOMConversionMap | null {
		return {
			span: (domNode: HTMLElement) => {
				if (!domNode.hasAttribute("data-inline-tag")) return null;
				return {
					conversion: convertInlineTagElement,
					priority: 1,
				};
			},
		};
	}

	static importJSON(serializedNode: SerializedInlineTagNode): InlineTagNode {
		return $createInlineTagNode(serializedNode.rawTag);
	}

	exportJSON(): SerializedInlineTagNode {
		return {
			type: "inline-tag",
			version: 1,
			rawTag: this.__rawTag,
		};
	}

	createDOM(): HTMLElement {
		const element = document.createElement("span");
		element.className = "EditableField__inlineTag";
		element.dataset.inlineTag = this.__rawTag;
		element.contentEditable = "false";
		element.spellcheck = false;
		return element;
	}

	updateDOM(prevNode: this, dom: HTMLElement): boolean {
		if (prevNode.__rawTag !== this.__rawTag) {
			dom.dataset.inlineTag = this.__rawTag;
		}
		return false;
	}

	exportDOM(): DOMExportOutput {
		const span = document.createElement("span");
		const parsed = parseNoteInlineTag(this.__rawTag);
		span.dataset.inlineTag = this.__rawTag;
		span.textContent = parsed ? parsed.displayText : this.__rawTag;
		return { element: span };
	}

	getTextContent(): string {
		const parsed = parseNoteInlineTag(this.__rawTag);
		return parsed ? parsed.displayText : this.__rawTag;
	}

	getRawTag(): string {
		return this.__rawTag;
	}

	isInline(): boolean {
		return true;
	}

	isKeyboardSelectable(): boolean {
		return true;
	}

	decorate(): ReactNode {
		return <InlineTagDecorator rawTag={this.__rawTag} />;
	}
}

export function $createInlineTagNode(rawTag: string): InlineTagNode {
	return $applyNodeReplacement(new InlineTagNode(rawTag));
}

export function $isInlineTagNode(
	node: LexicalNode | null | undefined,
): node is InlineTagNode {
	return node instanceof InlineTagNode;
}

export const INLINE_TAG_TRANSFORMER: TextMatchTransformer = {
	dependencies: [InlineTagNode],
	export: (node) => {
		if (!$isInlineTagNode(node)) return null;
		return node.getRawTag();
	},
	importRegExp: NOTE_INLINE_TAG_PATTERN,
	regExp: /\{@([a-z0-9]+)\s+([^{}]+)\}$/i,
	replace: (textNode, match) => {
		const rawTag = match[0];
		if (!parseNoteInlineTag(rawTag)) return;
		const tagNode = $createInlineTagNode(rawTag);
		textNode.replace(tagNode);
	},
	trigger: "}",
	type: "text-match",
};
