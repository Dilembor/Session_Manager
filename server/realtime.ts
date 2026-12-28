import crypto from "node:crypto";
import type http from "node:http";
import type net from "node:net";
import { URL } from "node:url";
import type { NextFunction, Request, Response } from "express";

export function createRealtime() {
	const WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
	const clients = new Map<string, net.Socket>();
	let eventSeq = 1;

	interface ChangeEvent {
		type: string;
		version: number;
		method: string;
		path: string;
		resource: string;
		campaignSlug: string | null;
		sessionFileName: string | null;
		entityType: string | null;
		entitySlug: string | null;
	}

	function createFrame(payload: string): Buffer {
		const data = Buffer.from(payload);
		const length = data.length;

		if (length < 126) {
			return Buffer.concat([Buffer.from([0x81, length]), data]);
		}

		if (length < 65536) {
			const header = Buffer.alloc(4);
			header[0] = 0x81;
			header[1] = 126;
			header.writeUInt16BE(length, 2);
			return Buffer.concat([header, data]);
		}

		const header = Buffer.alloc(10);
		header[0] = 0x81;
		header[1] = 127;
		header.writeBigUInt64BE(BigInt(length), 2);
		return Buffer.concat([header, data]);
	}

	function send(socket: net.Socket, payload: unknown): void {
		if (socket.destroyed) return;
		socket.write(createFrame(JSON.stringify(payload)));
	}

	function closeSocket(socket: net.Socket, clientId: string): void {
		if (clients.get(clientId) === socket) clients.delete(clientId);
		if (!socket.destroyed) socket.destroy();
	}

	function handleClientFrame(
		socket: net.Socket,
		clientId: string,
		chunk: Buffer,
	): void {
		if (chunk.length < 2) return;
		const opcode = chunk[0] & 0x0f;
		if (opcode === 0x8) {
			closeSocket(socket, clientId);
		}
	}

	let markDirty = () => {};

	function setupRealtime(server: http.Server, drive?: { start(mode: "startup" | "exit"): Promise<void>; markDirty(): void }, endpoints?: string[]): void {
		markDirty = drive?.markDirty ?? (() => {});
		const tabs = new Set();
		const managed = !!drive;
		// The server already performs the first startup sync. Only re-arm it after a real exit.
		let inactive = false;
		async function stopWhenIdle() {
			idleTimer = undefined;
			if (tabs.size > 0) return;
			inactive = true;
			try {
				await drive?.start("exit");
			} catch (error) {
				console.error("Exit synchronization failed", error);
			}
		}
		let idleTimer: ReturnType<typeof setTimeout> | undefined;
		server.on("upgrade", (req: http.IncomingMessage, socket: net.Socket) => {
			const parsedUrl = new URL(req.url || "/", "http://localhost");
			if (endpoints && !endpoints.includes(parsedUrl.pathname)) return;
			if (!endpoints && parsedUrl.pathname !== "/api/sync") {
				socket.destroy();
				return;
			}

			const key = req.headers["sec-websocket-key"];
			if (!key) {
				socket.destroy();
				return;
			}

			const clientId =
				parsedUrl.searchParams.get("client") || crypto.randomUUID();
			const accept = crypto
				.createHash("sha1")
				.update(`${key}${WS_GUID}`)
				.digest("base64");

			socket.write(
				[
					"HTTP/1.1 101 Switching Protocols",
					"Upgrade: websocket",
					"Connection: Upgrade",
					`Sec-WebSocket-Accept: ${accept}`,
					"",
					"",
				].join("\r\n"),
			);

			let switching = false;
			if (managed) {
				if (idleTimer) clearTimeout(idleTimer);
				idleTimer = undefined;
				if (inactive) {
					inactive = false;
					void drive.start("startup").catch(error => console.error("Startup synchronization failed", error));
				}
				tabs.add(socket);
				socket.once("end", () => socket.destroy());
				socket.once("close", () => {
					tabs.delete(socket);
					if (tabs.size !== 0) return;
					if (switching) void stopWhenIdle();
					else idleTimer = setTimeout(stopWhenIdle, 3000);
				});
			}
			clients.set(clientId, socket);
			// Client close frames carry the status code masked by the first two mask bytes.
			let partial: Buffer | undefined;
			socket.on("data", (chunk: Buffer) => {
				if (partial) chunk = Buffer.concat([partial, chunk]);
				if (managed && chunk[0] === 0x88 && (chunk.length < 2 || chunk[1] === 0x82)) {
					if (chunk.length < 8) {
						partial = chunk;
						return;
					}
					switching = (chunk.readUInt16BE(6) ^ chunk.readUInt16BE(2)) === 4001;
				}
				partial = undefined;
				handleClientFrame(socket, clientId, chunk);
			});
			socket.on("close", () => closeSocket(socket, clientId));
			socket.on("error", () => closeSocket(socket, clientId));

			send(socket, {
				type: "sync:connected",
				clientId,
				version: eventSeq,
			});
		});
	}

	function getPathSegments(originalUrl = ""): string[] {
		const parsedUrl = new URL(originalUrl, "http://localhost");
		return parsedUrl.pathname.split("/").filter(Boolean).map((part) => {
			try {
				return decodeURIComponent(part);
			} catch {
				return part;
			}
		});
	}

	function getRequestUrl(req: { originalUrl?: string; url?: string }): string {
		return req.originalUrl || req.url || "";
	}

	function createChangeEvent(
		req: { method: string },
		requestUrl: string,
	): ChangeEvent {
		return {
			type: "data:changed",
			version: eventSeq++,
			method: req.method,
			path: requestUrl,
			resource: "unknown",
			campaignSlug: null,
			sessionFileName: null,
			entityType: null,
			entitySlug: null,
		};
	}

	function describeSettingsChange(
		event: ChangeEvent,
		segments: string[] = [],
		requestUrl = "",
	): void {
		if (segments[2] === "storage" && segments[3] === "ai-history") {
			event.resource = "ai";
			const parsedUrl = new URL(requestUrl, "http://localhost");
			event.campaignSlug = parsedUrl.searchParams.get("campaign");
			return;
		}
		event.resource = "settings";
	}

	function describeBestiaryChange(event: ChangeEvent, segments: string[]): void {
		event.resource = segments[2] === "custom" ? "custom-bestiary" : "bestiary";
	}

	function describeImagesChange(event: ChangeEvent): void {
		event.resource = "images";
	}

	function describeAiChange(
		event: ChangeEvent,
		segments: string[],
		requestUrl: string,
	): void {
		const chatMetadata = segments[2] === "chats" &&
			(segments.length <= 4 || ["compact", "reject", "generate-image"].includes(segments.at(-1) || ""));
		event.resource = chatMetadata || ["connections", "library", "api-key"].includes(segments[2])
			? "ai-settings" : "ai";
		const parsedUrl = new URL(requestUrl, "http://localhost");
		event.campaignSlug = parsedUrl.searchParams.get("campaign");
	}

	function describeHistoryChange(event: ChangeEvent): void {
		event.resource = "history";
	}

	function describeImportChange(event: ChangeEvent): void {
		event.resource = "import";
	}

	function describeCampaignSessionChange(
		event: ChangeEvent,
		segments: string[],
	): void {
		event.resource = "sessions";
		event.sessionFileName = segments[4] || null;
	}

	function describeCampaignEntityChange(
		event: ChangeEvent,
		segments: string[],
	): void {
		if (segments[5] === "transfer") {
			event.resource = "history";
			event.campaignSlug = null;
			return;
		}
		event.resource = "entities";
		event.entityType = segments[4] || null;
		event.entitySlug = segments[5] || null;
	}

	function describeCampaignNestedChange(
		event: ChangeEvent,
		segments: string[],
	): void {
		if (segments[3] === "history") {
			describeHistoryChange(event);
			return;
		}
		if (segments[3] === "sessions") {
			describeCampaignSessionChange(event, segments);
			return;
		}
		if (segments[3] === "entities") {
			describeCampaignEntityChange(event, segments);
			return;
		}
		if (segments.includes("images")) {
			event.resource = "images";
			return;
		}
		if (segments.includes("import")) event.resource = "import";
	}

	function describeCampaignChange(event: ChangeEvent, segments: string[]): void {
		event.resource = "campaigns";
		event.campaignSlug = segments[2] || null;
		describeCampaignNestedChange(event, segments);
	}

	type ChangeDescriber = (
		event: ChangeEvent,
		segments: string[],
		requestUrl: string,
	) => void;

	const CHANGE_DESCRIBERS = new Map<string, ChangeDescriber>([
		["settings", describeSettingsChange],
		["bestiary", describeBestiaryChange],
		["random-tables", (event) => {
			event.resource = "random-tables";
		}],
		["encounter-templates", (event) => {
			event.resource = "encounter-templates";
		}],
		["images", describeImagesChange],
		["ai", describeAiChange],
		["history", describeHistoryChange],
		["import-all", describeImportChange],
		["import-archive", describeImportChange],
		["backup-library", describeImportChange],
		["campaigns", describeCampaignChange],
	]);

	function describeApiChange(
		event: ChangeEvent,
		segments: string[],
		requestUrl: string,
	): void {
		CHANGE_DESCRIBERS.get(segments[1])?.(event, segments, requestUrl);
	}

	function describeChange(req: {
		originalUrl?: string;
		url?: string;
		method: string;
	}): ChangeEvent {
		const requestUrl = getRequestUrl(req);
		const segments = getPathSegments(requestUrl);
		const event = createChangeEvent(req, requestUrl);

		if (segments[0] !== "api") return event;
		describeApiChange(event, segments, requestUrl);
		return event;
	}

	function notifyLibraryReplacement() {
		const event = describeChange({ method: "POST", originalUrl: "/api/import-archive" });
		for (const socket of clients.values()) send(socket, event);
	}

	function notifyChange(req: Request): void {
		const sourceClientId = req.headers["x-sync-client-id"];
		const payload = describeChange(req);

		for (const [clientId, socket] of clients.entries()) {
			if (clientId === sourceClientId) continue;
			send(socket, payload);
		}
	}

	function shouldNotifyRealtimeChange(req: Request, res: Response): boolean {
		if (!req.originalUrl?.startsWith("/api/")) return false;
		if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return false;
		if (res.locals?.readOnly) return false;
		return !(res.statusCode >= 400);
	}

	function realtimeMiddleware(
		req: Request,
		res: Response,
		next: NextFunction,
	): void {
		res.on("finish", () => {
			if (shouldNotifyRealtimeChange(req, res)) {
				markDirty();
				notifyChange(req);
			}
		});
		next();
	}

	const __test = { describeChange };
	return { setupRealtime, notifyLibraryReplacement, realtimeMiddleware, __test };
}
export const realtime = createRealtime();
export const { setupRealtime, notifyLibraryReplacement, realtimeMiddleware, __test } = realtime;
