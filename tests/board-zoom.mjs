import test from "node:test";
import assert from "node:assert/strict";
import {readZoom,translation,fromTranslation} from "../src/pages/encounter/model/boardZoom.ts";
import {normalizeBoardState} from "../shared/encounterBoard.ts";

test("Image and flowchart panels restore independent centers across aspect ratios",()=>{
	const tiles = ["image","variantrules"].map((kind,i)=>({
		id:String(i),kind,x:i,y:0,w:1,h:1,name:kind,zoom:{scale:3+i,cx:0.3+i*0.4,cy:0.6}
	}));
	const restored = normalizeBoardState(JSON.parse(JSON.stringify({tiles,custom:true,cols:2,rows:2})));
	for (const [i,tile] of restored.tiles.entries()) {
		assert.deepEqual(tile.zoom,tiles[i].zoom);
		for (const frame of [
			{width:800,height:400,mediaWidth:300,mediaHeight:400},
			{width:320,height:610,mediaWidth:320,mediaHeight:160}
		]) {
			const {x,y}=translation(frame,tile.zoom);
			const view=fromTranslation(frame,tile.zoom.scale,x,y);
			assert.ok(Math.abs(view.cx-tile.zoom.cx)<1e-8 && Math.abs(view.cy-tile.zoom.cy)<1e-8);
		}
	}
});
test("Reset, missing and invalid saved zoom all fit media",()=>{
	for(const value of [undefined,{scale:1,cx:0,cy:1},{scale:NaN,cx:1,cy:1}])
		assert.deepEqual(readZoom(value),{scale:1,cx:0.5,cy:0.5});
});
