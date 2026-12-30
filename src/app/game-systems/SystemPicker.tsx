import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { systems } from "../../../shared/game-systems/registry.ts";
import { useGameSystem } from "./GameSystemProvider.tsx";
import { LayerDepthCanvas } from "./LayerDepthCanvas.tsx";
import { leaveForAnotherSystem } from "../realtime/index.js";
import { systemHref } from "../../shared/lib/gameSystem.ts";
import { lang } from "../../shared/lib/index.js";
import { Icon, Tooltip } from "../../shared/ui/index.js";
import "../../assets/components/SystemPicker.css";

interface SystemHeroProps {
	create?: () => void;
}

const POINTER_LERP = 0.11;
const POINTER_EPSILON = 0.001;

function clamp(value: number, min: number, max: number): number {
	return Math.min(Math.max(value, min), max);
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
		ui,
	} = useGameSystem();
	const heroRef = useRef<HTMLElement | null>(null);
	const layeredHero = ui.layeredHero;
	const isLayeredHero = Boolean(layeredHero);
	const [readyCanvases, setReadyCanvases] = useState<Record<string, boolean>>({});
	const handleCanvasReady = useCallback((key: string, ready: boolean) => {
		setReadyCanvases((prev) => (prev[key] === ready ? prev : { ...prev, [key]: ready }));
	}, []);

	useEffect(() => {
		setReadyCanvases({});
	}, [active]);

	useEffect(() => {
		const hero = heroRef.current;
		if (!isLayeredHero || !hero || typeof window === "undefined") {
			return;
		}

		const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
		const coarsePointerQuery = window.matchMedia("(hover: none), (pointer: coarse)");
		const supportsScrollDriven =
			typeof CSS !== "undefined" &&
			typeof CSS.supports === "function" &&
			CSS.supports("(animation-timeline: view()) and (animation-range: entry)");

		let cleanupActive: (() => void) | null = null;

		const clearVars = () => {
			hero.style.removeProperty("--hero-px");
			hero.style.removeProperty("--hero-py");
			hero.style.removeProperty("--hero-scroll");
		};

		const setup = () => {
			cleanupActive?.();
			cleanupActive = null;

			if (reducedMotionQuery.matches) {
				clearVars();
				return;
			}

			const teardowns: Array<() => void> = [];

			// Pointer-driven parallax (desktop hover-capable pointers only)
			if (!coarsePointerQuery.matches) {
				let targetX = 0;
				let targetY = 0;
				let currentX = 0;
				let currentY = 0;
				let pointerRafId = 0;

				const stepPointer = () => {
					pointerRafId = 0;
					const dx = targetX - currentX;
					const dy = targetY - currentY;

					if (Math.abs(dx) < POINTER_EPSILON && Math.abs(dy) < POINTER_EPSILON) {
						currentX = targetX;
						currentY = targetY;
						hero.style.setProperty("--hero-px", currentX.toFixed(4));
						hero.style.setProperty("--hero-py", currentY.toFixed(4));
						return;
					}

					currentX += dx * POINTER_LERP;
					currentY += dy * POINTER_LERP;
					hero.style.setProperty("--hero-px", currentX.toFixed(4));
					hero.style.setProperty("--hero-py", currentY.toFixed(4));
					pointerRafId = window.requestAnimationFrame(stepPointer);
				};

				const schedulePointer = () => {
					if (!pointerRafId) {
						pointerRafId = window.requestAnimationFrame(stepPointer);
					}
				};

				const handlePointerMove = (event: PointerEvent) => {
					const rect = hero.getBoundingClientRect();
					if (rect.width === 0 || rect.height === 0) {
						return;
					}
					targetX = clamp((event.clientX - rect.left) / rect.width - 0.5, -0.5, 0.5);
					targetY = clamp((event.clientY - rect.top) / rect.height - 0.5, -0.5, 0.5);
					schedulePointer();
				};

				const handlePointerLeave = () => {
					targetX = 0;
					targetY = 0;
					schedulePointer();
				};

				hero.addEventListener("pointermove", handlePointerMove, { passive: true });
				hero.addEventListener("pointerleave", handlePointerLeave, { passive: true });

				teardowns.push(() => {
					hero.removeEventListener("pointermove", handlePointerMove);
					hero.removeEventListener("pointerleave", handlePointerLeave);
					if (pointerRafId) {
						window.cancelAnimationFrame(pointerRafId);
					}
				});
			}

			// Scroll parallax fallback when native CSS Scroll-Driven Animations are unsupported
			if (!supportsScrollDriven) {
				const scrollContainer =
					(hero.closest(".MainContent__emptyState") as HTMLElement | null) ?? window;
				let scrollRafId = 0;
				let listening = false;

				const updateScroll = () => {
					scrollRafId = 0;
					const heroRect = hero.getBoundingClientRect();
					if (heroRect.height === 0) {
						return;
					}
					const containerTop =
						scrollContainer instanceof HTMLElement
							? scrollContainer.getBoundingClientRect().top
							: 0;
					const exitProgress = clamp((containerTop - heroRect.top) / heroRect.height, 0, 1);
					hero.style.setProperty("--hero-scroll", exitProgress.toFixed(4));
				};

				const handleScroll = () => {
					if (!scrollRafId) {
						scrollRafId = window.requestAnimationFrame(updateScroll);
					}
				};

				const observer = new IntersectionObserver(
					(entries) => {
						const visible = entries.some((entry) => entry.isIntersecting);
						if (visible && !listening) {
							listening = true;
							scrollContainer.addEventListener("scroll", handleScroll, { passive: true });
							handleScroll();
						} else if (!visible && listening) {
							listening = false;
							scrollContainer.removeEventListener("scroll", handleScroll);
						}
					},
					{ threshold: 0 },
				);

				observer.observe(hero);
				updateScroll();

				teardowns.push(() => {
					observer.disconnect();
					if (listening) {
						scrollContainer.removeEventListener("scroll", handleScroll);
					}
					if (scrollRafId) {
						window.cancelAnimationFrame(scrollRafId);
					}
				});
			}

			cleanupActive = () => {
				for (const fn of teardowns) {
					fn();
				}
			};
		};

		setup();
		reducedMotionQuery.addEventListener("change", setup);
		coarsePointerQuery.addEventListener("change", setup);

		return () => {
			reducedMotionQuery.removeEventListener("change", setup);
			coarsePointerQuery.removeEventListener("change", setup);
			cleanupActive?.();
			clearVars();
		};
	}, [isLayeredHero]);

	return (
		<header
			className={isLayeredHero ? "CampaignHero CampaignHero--layered" : "CampaignHero"}
			ref={heroRef}
		>
			{layeredHero && (
				<div className="CampaignHero__parallax" aria-hidden="true">
					{layeredHero.layers.map(({ id, src, depthSrc, reliefX, reliefY, haze }) => {
						const layerKey = `${active}-${id}`;
						const canvasReady = Boolean(depthSrc && readyCanvases[layerKey]);
						return (
							<div key={id} className={`CampaignHero__layer CampaignHero__layer--${id}`}>
								<div
									className="CampaignHero__layerArt"
									style={canvasReady ? undefined : { backgroundImage: `url("${src}")` }}
								>
									{depthSrc && (
										<LayerDepthCanvas
											key={layerKey}
											heroRef={heroRef}
											colorSrc={src}
											depthSrc={depthSrc}
											reliefX={reliefX ?? 0}
											reliefY={reliefY ?? 0}
											onReadyChange={(ready) => handleCanvasReady(layerKey, ready)}
										/>
									)}
								</div>
								{haze && <div className="CampaignHero__haze" style={{ background: haze }} />}
							</div>
						);
					})}
					<div className="CampaignHero__scrim" />
				</div>
			)}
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
