import type { MouseEvent } from "react";
import { systems } from "../../../shared/game-systems/registry.ts";
import { useGameSystem } from "./GameSystemProvider.tsx";
import { leaveForAnotherSystem } from "../realtime/index.js";
import { systemHref } from "../../shared/lib/gameSystem.ts";
import { lang } from "../../shared/lib/index.js";
import { Icon, Tooltip } from "../../shared/ui/index.js";
import "../../assets/components/SystemPicker.css";

interface SystemHeroProps {
	create?: () => void;
}

function isPlainPrimaryNavigationClick(event: MouseEvent<HTMLAnchorElement>): boolean {
	return (
		!event.defaultPrevented &&
		event.button === 0 &&
		!event.ctrlKey &&
		!event.metaKey &&
		!event.shiftKey &&
		!event.altKey
	);
}

export function SystemHero({ create }: SystemHeroProps) {
	const {
		manifest: { id: active },
	} = useGameSystem();

	return (
		<header className="CampaignHero">
			<div className="CampaignHero__brand">
				<svg
					className="CampaignHero__logo"
					width="32"
					height="36"
					viewBox="0 0 32 36"
					fill="none"
					stroke="currentColor"
					aria-hidden="true"
				>
					<path d="M16 1 31 9v18l-15 8L1 27V9zM1 9l15-2 15 2-5 16-10 10L6 25zM16 1v6L6 25h20L16 7M1 27l5-2m20 0 5 2" />
				</svg>
				<Tooltip content={<strong>Prepare, Roll, Memorize</strong>}>
					<span tabIndex={0} aria-label="Prepare, Roll, Memorize">
						PRM
					</span>
				</Tooltip>
			</div>
			<h1 className="CampaignHero__title">{lang.t("Choose a game system")}</h1>
			<nav className="SystemPicker" aria-label={lang.t("Game system")}>
				{systems.list().map(({ manifest: { id, name, icon } }) => (
					<a
						key={id}
						className="SystemPicker__item"
						href={systemHref(id)}
						onClick={(event) => {
							if (id !== active && isPlainPrimaryNavigationClick(event)) {
								leaveForAnotherSystem();
							}
						}}
						aria-current={active === id ? "page" : undefined}
					>
						<Icon name={icon} size={20} />
						{name}
						{active === id && <Icon name="check" size={16} />}
					</a>
				))}
			</nav>
			<button
				type="button"
				className="CampaignHero__createButton"
				disabled={!create}
				onClick={() => create?.()}
			>
				<Icon name="plus" size={18} />
				<span>{lang.t("New campaign")}</span>
			</button>
		</header>
	);
}
