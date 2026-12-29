import { type ReactNode, useLayoutEffect, useRef } from "react";
import { lang } from "../../../../shared/lib/index.js";
import { Tooltip } from "../../../../shared/ui/index.js";

import { readZoom, translation, fromTranslation, type Frame, type Zoom } from "../../model/boardZoom.ts";

export type ZoomProps = {zoom?:Zoom; onZoom:(zoom?:Zoom)=>void};

export function KeeperImage({src, name, ...zoomProps}: ZoomProps & {src:string; name:string}) {
	return <KeeperZoom {...zoomProps} key={src}>
		<img className="EncounterBoard__image" alt={name} src={src} draggable={false}/>
	</KeeperZoom>;
}

export function KeeperZoom({children, fitChart = false, zoom, onZoom}: ZoomProps & {children:ReactNode; fitChart?:boolean}) {
	const viewport = useRef<HTMLDivElement>(null);
	const image = useRef<HTMLDivElement>(null);

	const save = useRef(onZoom);
	useLayoutEffect(() => { save.current = onZoom; });
	const {scale:initialScale,cx,cy} = readZoom(zoom);
	useLayoutEffect(() => {
		const box = viewport.current;
		const img = image.current;
		if (!box || !img) return;
		let view = {scale:initialScale,cx,cy};
		let scale = initialScale, x = 0, y = 0;
		let frame:Frame | undefined;
		const media = img.firstElementChild;
		const commit = () => save.current(scale===1 ? undefined : view);
		let drag: {id:number; x:number; y:number} | undefined;
		const pointers = new Map<number, {x:number; y:number}>();
		let pinch: {dist:number; midX:number; midY:number} | undefined;

		// Translate in viewport pixels. At 1x the image always returns to its fitted position.
		function render() {
			if (!box || !img) return;
			if (!frame) return;
			view = fromTranslation(frame,scale,x,y);
			({x,y} = translation(frame,view));
			img.style.transform = "translate("+x+"px,"+y+"px) scale("+scale+")";
			box.style.cursor = scale === 1 ? "zoom-in" : drag ? "grabbing" : "grab";
		}
		const fit = () => {
			const width = box.clientWidth, height = box.clientHeight;
			if (!width || !height || !(media instanceof HTMLElement)) return;
			const w = media instanceof HTMLImageElement ? media.naturalWidth : media.offsetWidth;
			const h = media instanceof HTMLImageElement ? media.naturalHeight : media.offsetHeight;
			if (!w || !h) return;
			const factor = Math.min(width / w,height / h);
			frame = {width,height,mediaWidth:w*factor,mediaHeight:h*factor};
			if (fitChart) media.style.transform = "translate(-50%, -50%) scale(" + factor + ")";
			({x,y} = translation(frame,view));
			render();
		};
		const wheel = (event:WheelEvent) => {
			if (!frame || drag || pinch || !event.deltaY) return;
			event.preventDefault();
			event.stopPropagation();
			const rect = box.getBoundingClientRect();
			const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? rect.height : 1;
			const sensitivity = event.ctrlKey ? 0.006 : 0.002;
			const next = Math.max(1, Math.min(10, scale * Math.exp(-event.deltaY * unit * sensitivity)));
			if (next === scale) return;
			const ratio = next / scale;
			// Keep the image point under the pointer stationary.
			x = x * ratio + (event.clientX - rect.left) * (1 - ratio);
			y = y * ratio + (event.clientY - rect.top) * (1 - ratio);
			scale = next;
			render();
			commit();
		};
		const start = (e:PointerEvent) => {
			if (e.target instanceof Element && e.target.closest(".KeeperQuick .RulesLink")) return;
			if (!frame) return;
			if (e.pointerType !== "mouse") {
				pointers.set(e.pointerId, {x: e.clientX, y: e.clientY});
				box.setPointerCapture(e.pointerId);
				if (pointers.size === 2) {
					drag = undefined;
					const [p1, p2] = pointers.values();
					const dist = Math.max(Math.hypot(p2.x - p1.x, p2.y - p1.y), 1);
					const midX = (p1.x + p2.x) / 2;
					const midY = (p1.y + p2.y) / 2;
					pinch = {dist, midX, midY};
					render();
					return;
				}
				if (pointers.size > 2) return;
				if (scale > 1) {
					drag = {id:e.pointerId,x:e.clientX-x,y:e.clientY-y};
					render();
				}
				return;
			}
			if (scale === 1 || e.button !== 0 || drag) return;
			box.setPointerCapture(e.pointerId);
			drag = {id:e.pointerId,x:e.clientX-x,y:e.clientY-y};
			render();
		};
		const move = (e:PointerEvent) => {
			if (pointers.has(e.pointerId)) {
				pointers.set(e.pointerId, {x: e.clientX, y: e.clientY});
			}
			if (pinch && pointers.size >= 2) {
				const [p1, p2] = pointers.values();
				const dist = Math.max(Math.hypot(p2.x - p1.x, p2.y - p1.y), 1);
				const midX = (p1.x + p2.x) / 2;
				const midY = (p1.y + p2.y) / 2;
				const next = Math.max(1, Math.min(10, scale * (dist / pinch.dist)));
				const ratio = next / scale;
				const rect = box.getBoundingClientRect();
				x = (x - (pinch.midX - rect.left)) * ratio + (midX - rect.left);
				y = (y - (pinch.midY - rect.top)) * ratio + (midY - rect.top);
				scale = next;
				pinch = {dist, midX, midY};
				render();
				return;
			}
			if (drag?.id !== e.pointerId) return;
			x = e.clientX - drag.x;
			y = e.clientY - drag.y;
			render();
		};
		const end = (e:PointerEvent) => {
			pointers.delete(e.pointerId);
			if (pinch && pointers.size < 2) {
				pinch = undefined;
				if (pointers.size === 1 && scale > 1) {
					const [[remId, remPos]] = pointers.entries();
					drag = {id: remId, x: remPos.x - x, y: remPos.y - y};
				}
				render();
				commit();
			} else if (drag?.id === e.pointerId) {
				drag = undefined;
				render();
				commit();
			}
		};
		const reset = () => { scale = 1; drag = undefined; pinch = undefined; pointers.clear(); render(); commit(); };
		const observer = new ResizeObserver(fit);
		observer.observe(box);
		if (fitChart && img.firstElementChild) observer.observe(img.firstElementChild);
		media?.addEventListener("load", fit);
		fit();
		box.addEventListener("wheel", wheel, {passive:false});
		box.addEventListener("pointerdown", start);
		box.addEventListener("pointermove", move);
		box.addEventListener("pointerup", end);
		box.addEventListener("pointercancel", end);
		box.addEventListener("lostpointercapture", end);
		box.addEventListener("dblclick", reset);
		return () => {
			observer.disconnect();
			media?.removeEventListener("load", fit);
			box.removeEventListener("wheel", wheel);
			box.removeEventListener("pointerdown", start);
			box.removeEventListener("pointermove", move);
			box.removeEventListener("pointerup", end);
			box.removeEventListener("pointercancel", end);
			box.removeEventListener("lostpointercapture", end);
			box.removeEventListener("dblclick", reset);
		};
	}, [fitChart,initialScale,cx,cy]);

	return <Tooltip
		className="EncounterBoard__keeperImageTrigger"
		delay={800}
		content={lang.getLanguage()==="uk" ? "Колесо або pinch — масштаб · Перетягування — рух · Подвійний клік — скинути" : "Scroll or pinch to zoom · Drag to pan · Double-click to reset"}
	>
		<div ref={viewport} className="EncounterBoard__keeperImage">
			<div ref={image} className="EncounterBoard__zoomContent">{children}</div>
		</div>
	</Tooltip>;
}
