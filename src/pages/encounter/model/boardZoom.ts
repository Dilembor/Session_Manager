import type { Tile } from "./board.ts";

export type Zoom = NonNullable<Tile["zoom"]>;
export type Frame = {width:number; height:number; mediaWidth:number; mediaHeight:number};

const clamp = (v:number, min:number, max:number) => Math.max(min, Math.min(max,v));

export function readZoom(value?:Zoom):Zoom {
	if (!value || ![value.scale,value.cx,value.cy].every(Number.isFinite) || value.scale <= 1)
		return {scale:1,cx:.5,cy:.5};
	return {scale:Math.min(value.scale,10),cx:clamp(value.cx,0,1),cy:clamp(value.cy,0,1)};
}

export function translation(frame:Frame, view:Zoom) {
	const axis = (size:number, media:number, center:number) =>
		clamp(size*(1-view.scale)/2 + (.5-center)*media*view.scale, size*(1-view.scale), 0);
	return {x:axis(frame.width,frame.mediaWidth,view.cx), y:axis(frame.height,frame.mediaHeight,view.cy)};
}

export function fromTranslation(frame:Frame, scale:number, x:number, y:number):Zoom {
	const axis = (size:number, media:number, offset:number) =>
		.5 + (size*(1-scale)/2 - clamp(offset,size*(1-scale),0))/(media*scale);
	return readZoom({scale,cx:axis(frame.width,frame.mediaWidth,x),cy:axis(frame.height,frame.mediaHeight,y)});
}
