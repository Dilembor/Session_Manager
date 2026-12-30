import { useEffect, useRef, useState, type RefObject } from "react";

interface LayerDepthCanvasProps {
	heroRef: RefObject<HTMLElement | null>;
	colorSrc: string;
	depthSrc: string;
	reliefX: number;
	reliefY: number;
	onReadyChange?: (ready: boolean) => void;
}

const IMAGE_WIDTH = 1728.0;
const IMAGE_HEIGHT = 576.0;
const POINTER_LERP = 0.11;
const EPSILON = 0.0005;
const MOBILE_MAX_WIDTH = 780;

const VERTEX_SHADER = `
attribute vec2 a_position;
void main() {
	gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision mediump float;

uniform sampler2D u_color;
uniform sampler2D u_depth;
uniform vec2 u_resolution;
uniform vec2 u_imageSize;
uniform vec2 u_relief;

void main() {
	vec2 fragUv = gl_FragCoord.xy / u_resolution;
	float canvasAspect = u_resolution.x / max(u_resolution.y, 1.0);
	float imageAspect = u_imageSize.x / max(u_imageSize.y, 1.0);

	// Exact match for CSS background-size: cover; background-position: center center;
	vec2 uvSpan = canvasAspect > imageAspect
		? vec2(1.0, imageAspect / canvasAspect)
		: vec2(canvasAspect / imageAspect, 1.0);
	vec2 focus = vec2(0.5, 0.5);
	vec2 baseUv = (1.0 - uvSpan) * focus + fragUv * uvSpan;

	// Subtle 4-step internal 3D depth relief centered around depth = 0.5
	vec2 shift = u_relief * uvSpan;
	vec2 stepUv = shift * 0.25;
	vec2 currentUv = baseUv - shift * 0.5;
	float layerDepth = 0.0;
	float mapDepth = 1.0 - texture2D(u_depth, clamp(currentUv, 0.001, 0.999)).r;

	vec2 prevUv = currentUv;
	float prevLayerDepth = layerDepth;
	float prevMapDepth = mapDepth;

	for (int i = 0; i < 4; i++) {
		if (layerDepth >= mapDepth) {
			break;
		}
		prevUv = currentUv;
		prevLayerDepth = layerDepth;
		prevMapDepth = mapDepth;
		currentUv += stepUv;
		layerDepth += 0.25;
		mapDepth = 1.0 - texture2D(u_depth, clamp(currentUv, 0.001, 0.999)).r;
	}

	float afterDepth = mapDepth - layerDepth;
	float beforeDepth = prevMapDepth - prevLayerDepth;
	float denom = afterDepth - beforeDepth;
	float weight = abs(denom) > 0.0001 ? clamp(afterDepth / denom, 0.0, 1.0) : 0.0;
	vec2 finalUv = mix(currentUv, prevUv, weight);

	gl_FragColor = texture2D(u_color, clamp(finalUv, 0.001, 0.999));
}
`;

function clamp(value: number, min: number, max: number): number {
	return Math.min(Math.max(value, min), max);
}

function compileShader(
	gl: WebGLRenderingContext,
	type: number,
	source: string,
): WebGLShader | null {
	const shader = gl.createShader(type);
	if (!shader) return null;
	gl.shaderSource(shader, source);
	gl.compileShader(shader);
	if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
		gl.deleteShader(shader);
		return null;
	}
	return shader;
}

function createProgram(
	gl: WebGLRenderingContext,
	vertexSource: string,
	fragmentSource: string,
): WebGLProgram | null {
	const vertex = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
	const fragment = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
	if (!vertex || !fragment) {
		if (vertex) gl.deleteShader(vertex);
		if (fragment) gl.deleteShader(fragment);
		return null;
	}
	const program = gl.createProgram();
	if (!program) {
		gl.deleteShader(vertex);
		gl.deleteShader(fragment);
		return null;
	}
	gl.attachShader(program, vertex);
	gl.attachShader(program, fragment);
	gl.linkProgram(program);
	gl.deleteShader(vertex);
	gl.deleteShader(fragment);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
		gl.deleteProgram(program);
		return null;
	}
	return program;
}

function loadImage(src: string): Promise<HTMLImageElement> {
	return new Promise((resolve, reject) => {
		const img = new Image();
		img.decoding = "async";
		img.onload = () => resolve(img);
		img.onerror = () => reject(new Error(`Failed to load layer texture: ${src}`));
		img.src = src;
	});
}

function createTexture(
	gl: WebGLRenderingContext,
	unit: number,
	image: HTMLImageElement,
	premultiplyAlpha: boolean,
): WebGLTexture | null {
	const texture = gl.createTexture();
	if (!texture) return null;
	gl.activeTexture(gl.TEXTURE0 + unit);
	gl.bindTexture(gl.TEXTURE_2D, texture);
	gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
	gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiplyAlpha);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
	return texture;
}

export function LayerDepthCanvas({
	heroRef,
	colorSrc,
	depthSrc,
	reliefX,
	reliefY,
	onReadyChange,
}: LayerDepthCanvasProps) {
	const canvasRef = useRef<HTMLCanvasElement | null>(null);
	const onReadyChangeRef = useRef(onReadyChange);
	onReadyChangeRef.current = onReadyChange;
	const [ready, setReady] = useState(false);

	useEffect(() => {
		const canvas = canvasRef.current;
		const hero = heroRef.current;
		const container = canvas?.parentElement;
		if (!canvas || !hero || !container || typeof window === "undefined") {
			return;
		}

		const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
		const coarsePointerQuery = window.matchMedia("(hover: none), (pointer: coarse)");

		const reportReady = (value: boolean) => {
			setReady(value);
			onReadyChangeRef.current?.(value);
		};

		if (
			reducedMotionQuery.matches ||
			coarsePointerQuery.matches ||
			hero.getBoundingClientRect().width <= MOBILE_MAX_WIDTH
		) {
			reportReady(false);
			return;
		}

		const gl = canvas.getContext("webgl", {
			alpha: true,
			premultipliedAlpha: true,
			antialias: false,
			depth: false,
			stencil: false,
		});
		if (!gl) {
			reportReady(false);
			return;
		}

		const program = createProgram(gl, VERTEX_SHADER, FRAGMENT_SHADER);
		if (!program) {
			reportReady(false);
			return;
		}

		gl.useProgram(program);
		gl.clearColor(0, 0, 0, 0);

		const positionBuffer = gl.createBuffer();
		gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
		gl.bufferData(
			gl.ARRAY_BUFFER,
			new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
			gl.STATIC_DRAW,
		);
		const posLoc = gl.getAttribLocation(program, "a_position");
		gl.enableVertexAttribArray(posLoc);
		gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

		const colorLoc = gl.getUniformLocation(program, "u_color");
		const depthLoc = gl.getUniformLocation(program, "u_depth");
		const resolutionLoc = gl.getUniformLocation(program, "u_resolution");
		const imageSizeLoc = gl.getUniformLocation(program, "u_imageSize");
		const reliefLoc = gl.getUniformLocation(program, "u_relief");

		gl.uniform1i(colorLoc, 0);
		gl.uniform1i(depthLoc, 1);
		gl.uniform2f(imageSizeLoc, IMAGE_WIDTH, IMAGE_HEIGHT);

		let colorTex: WebGLTexture | null = null;
		let depthTex: WebGLTexture | null = null;
		let texturesLoaded = false;
		let contextLost = false;
		let disposed = false;

		let curX = 0;
		let curY = 0;
		let targetX = 0;
		let targetY = 0;
		let rafId = 0;
		let needsDraw = false;
		let active = true;

		const updateSize = () => {
			const heroRect = hero.getBoundingClientRect();
			const shouldBeActive =
				!reducedMotionQuery.matches &&
				!coarsePointerQuery.matches &&
				heroRect.width > MOBILE_MAX_WIDTH;

			if (shouldBeActive !== active) {
				active = shouldBeActive;
				reportReady(active && texturesLoaded && !contextLost);
			}

			const rect = container.getBoundingClientRect();
			const dpr = Math.min(window.devicePixelRatio || 1, 2);
			const width = Math.max(1, Math.round(rect.width * dpr));
			const height = Math.max(1, Math.round(rect.height * dpr));
			if (canvas.width !== width || canvas.height !== height) {
				canvas.width = width;
				canvas.height = height;
			}
			gl.viewport(0, 0, width, height);
			gl.uniform2f(resolutionLoc, width, height);
		};

		const render = () => {
			if (!texturesLoaded || contextLost || disposed || !active) {
				return;
			}
			gl.clear(gl.COLOR_BUFFER_BIT);
			gl.uniform2f(reliefLoc, curX * reliefX * 2.0, -curY * reliefY * 2.0);
			gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
		};

		const step = () => {
			rafId = 0;
			const dx = targetX - curX;
			const dy = targetY - curY;
			const moving = Math.abs(dx) >= EPSILON || Math.abs(dy) >= EPSILON;

			if (moving) {
				curX += dx * POINTER_LERP;
				curY += dy * POINTER_LERP;
				needsDraw = true;
			} else {
				curX = targetX;
				curY = targetY;
			}

			if (needsDraw) {
				needsDraw = false;
				render();
			}

			if (moving && !disposed && !contextLost && active) {
				rafId = window.requestAnimationFrame(step);
			}
		};

		const scheduleRender = () => {
			needsDraw = true;
			if (!rafId && !disposed && !contextLost && active) {
				rafId = window.requestAnimationFrame(step);
			}
		};

		const handlePointerMove = (event: PointerEvent) => {
			if (!active) return;
			const rect = hero.getBoundingClientRect();
			if (rect.width === 0 || rect.height === 0) return;
			targetX = clamp((event.clientX - rect.left) / rect.width - 0.5, -0.5, 0.5);
			targetY = clamp((event.clientY - rect.top) / rect.height - 0.5, -0.5, 0.5);
			scheduleRender();
		};

		const handlePointerLeave = () => {
			if (!active) return;
			targetX = 0;
			targetY = 0;
			scheduleRender();
		};

		const handleMediaChange = () => {
			updateSize();
			if (!active) {
				curX = 0;
				curY = 0;
				targetX = 0;
				targetY = 0;
			} else {
				scheduleRender();
			}
		};

		const resizeObserver = new ResizeObserver(() => {
			updateSize();
			scheduleRender();
		});
		resizeObserver.observe(container);
		resizeObserver.observe(hero);
		updateSize();

		hero.addEventListener("pointermove", handlePointerMove, { passive: true });
		hero.addEventListener("pointerleave", handlePointerLeave, { passive: true });
		reducedMotionQuery.addEventListener("change", handleMediaChange);
		coarsePointerQuery.addEventListener("change", handleMediaChange);

		const handleContextLost = (event: Event) => {
			event.preventDefault();
			contextLost = true;
			reportReady(false);
			if (rafId) {
				window.cancelAnimationFrame(rafId);
				rafId = 0;
			}
		};

		const handleContextRestored = () => {
			contextLost = false;
			updateSize();
			if (texturesLoaded && active) {
				render();
				reportReady(true);
			}
		};

		canvas.addEventListener("webglcontextlost", handleContextLost);
		canvas.addEventListener("webglcontextrestored", handleContextRestored);

		Promise.all([loadImage(colorSrc), loadImage(depthSrc)])
			.then(([colorImg, depthImg]) => {
				if (disposed || contextLost) return;
				colorTex = createTexture(gl, 0, colorImg, true);
				depthTex = createTexture(gl, 1, depthImg, false);
				if (!colorTex || !depthTex) {
					reportReady(false);
					return;
				}
				texturesLoaded = true;
				updateSize();
				render();
				reportReady(active);
			})
			.catch(() => {
				reportReady(false);
			});

		return () => {
			disposed = true;
			onReadyChangeRef.current?.(false);
			if (rafId) window.cancelAnimationFrame(rafId);
			resizeObserver.disconnect();
			hero.removeEventListener("pointermove", handlePointerMove);
			hero.removeEventListener("pointerleave", handlePointerLeave);
			reducedMotionQuery.removeEventListener("change", handleMediaChange);
			coarsePointerQuery.removeEventListener("change", handleMediaChange);
			canvas.removeEventListener("webglcontextlost", handleContextLost);
			canvas.removeEventListener("webglcontextrestored", handleContextRestored);
			if (colorTex) gl.deleteTexture(colorTex);
			if (depthTex) gl.deleteTexture(depthTex);
			if (positionBuffer) gl.deleteBuffer(positionBuffer);
			gl.deleteProgram(program);
		};
	}, [heroRef, colorSrc, depthSrc, reliefX, reliefY]);

	return (
		<canvas
			ref={canvasRef}
			className="CampaignHero__layerCanvas"
			data-ready={ready ? "true" : undefined}
		/>
	);
}
