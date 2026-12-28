import { memo, type CSSProperties } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";

import { Icon, Tooltip, type IconName } from "../../../../shared/ui/index.js";
import { getCampaignGraphNodeCardPresentation } from "../../model/campaignGraphPresentation.ts";
import type { CampaignGraphNode } from "../../graph.js";
import {
	type CampaignGraphCanvasNodeData,
	type CampaignGraphFlowNode as CampaignGraphCanvasFlowNode,
} from "./CampaignGraphCanvas.tsx";

const NODE_ICON_BY_TYPE: Readonly<Record<string, IconName>> = {
	campaign: "notes-graph",
	"campaign-note": "book",
	character: "user",
	npc: "user",
	location: "folder",
	session: "layers",
	scene: "book",
	"session-note": "book",
	"scene-note": "book",
	unresolved: "x",
};

const HANDLE_POSITIONS = [
	{ id: "top", position: Position.Top },
	{ id: "right", position: Position.Right },
	{ id: "bottom", position: Position.Bottom },
	{ id: "left", position: Position.Left },
];

type GraphCssProperties = CSSProperties & Record<`--${string}`, string | number>;

export interface CampaignGraphFlowNodeData extends CampaignGraphCanvasNodeData {
	graphNode: CampaignGraphNode;
	color: string;
	typeLabel: string;
	connectionsLabel: string;
	isSelected: boolean;
	isMuted: boolean;
	isCenter?: boolean;
	isGroupAnchor?: boolean;
	canOpen: boolean;
	onOpen: (node: CampaignGraphNode) => void;
	onCenter?: (nodeId: string) => void;
	openLabel: string;
	centerLabel?: string;
}

export type CampaignGraphFlowNode = CampaignGraphCanvasFlowNode<CampaignGraphFlowNodeData>;

export const CampaignGraphNodeCard = memo(function CampaignGraphNodeCard({
	data,
	selected,
}: NodeProps<CampaignGraphFlowNode>) {
	const graphNode = data.graphNode;
	const presentation = getCampaignGraphNodeCardPresentation(
		graphNode,
		selected,
		data.isSelected,
		data.isMuted,
		data.canOpen,
		Boolean(data.isCenter),
		Boolean(data.isGroupAnchor),
	);

	const showCenterAction = Boolean(
		data.onCenter && (selected || data.isSelected || data.isCenter),
	);

	return (
		<div
			className={presentation.className}
			style={{ "--graph-node-color": data.color } as GraphCssProperties}
		>
			<CampaignGraphNodeHandles />
			<span className="CampaignNotesGraph__nodeIcon" aria-hidden="true">
				<Icon name={NODE_ICON_BY_TYPE[graphNode.type]} size={16} />
			</span>
			<span className="CampaignNotesGraph__nodeContent">
				<span className="CampaignNotesGraph__nodeType">{data.typeLabel}</span>
				<Tooltip content={graphNode.label} delay={500}>
					<strong>{graphNode.label}</strong>
				</Tooltip>
				{presentation.showSummary && (
					<span className="CampaignNotesGraph__nodeSummary">
						{graphNode.summary}
					</span>
				)}
			</span>
			{presentation.showDegree && (
				<Tooltip content={data.connectionsLabel}>
					<span className="CampaignNotesGraph__nodeDegree">
						{graphNode.degree}
					</span>
				</Tooltip>
			)}
			{(showCenterAction || presentation.showOpen) && (
				<span className="CampaignNotesGraph__nodeActions nodrag nopan">
					{showCenterAction && (
						<Tooltip content={data.centerLabel} disabled={!data.centerLabel} delay={500}>
							<button
								type="button"
								className="CampaignNotesGraph__nodeCenter nodrag nopan"
								onClick={(event) => {
									event.stopPropagation();
									data.onCenter?.(graphNode.id);
								}}
								aria-pressed={Boolean(data.isCenter)}
								aria-label={data.centerLabel}
							>
								<Icon name="orbit" size={14} />
							</button>
						</Tooltip>
					)}
					{presentation.showOpen && (
						<Tooltip content={data.openLabel} disabled={!data.openLabel} delay={500}>
							<button
								type="button"
								className="CampaignNotesGraph__nodeOpen nodrag nopan"
								onClick={(event) => {
									event.stopPropagation();
									data.onOpen(graphNode);
								}}
								aria-label={data.openLabel}
							>
								<Icon name="forward" size={14} />
							</button>
						</Tooltip>
					)}
				</span>
			)}
		</div>
	);
});

function CampaignGraphNodeHandles() {
	return HANDLE_POSITIONS.flatMap(({ id, position }) => [
		<Handle
			key={`source-${id}`}
			id={`source-${id}`}
			type="source"
			position={position}
			isConnectable={false}
			className="CampaignNotesGraph__handle"
		/>,
		<Handle
			key={`target-${id}`}
			id={`target-${id}`}
			type="target"
			position={position}
			isConnectable={false}
			className="CampaignNotesGraph__handle"
		/>,
	]);
}
