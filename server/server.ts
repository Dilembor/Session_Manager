import "./loadEnv.ts";
import { legacyLibraryId } from "../shared/game-systems/compatibility.ts";
import { drive as account } from "./modules/drive/driveSync.ts";
import { mountLibrary } from "./mountLibrary.ts";
import { systemContexts } from "./modules/gameSystems/databases.ts";

import express, { type NextFunction, type Request, type Response } from "express";
import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { withAssistant } from "./modules/gameSystems/aiInstructions.ts";
import { recoverPendingChatPlans } from "./aiResponseHistoryService.ts";

import { systems } from "../shared/game-systems/registry.ts";

const currentDir = path.dirname(fileURLToPath(import.meta.url));

interface HttpError extends Error {
	status?: number;
	code?: string;
	details?: unknown[];
}

const app = express();
const PORT = Number(process.env.PORT || 5000);
const DIST_DIR = path.join(currentDir, "..", "dist");

app.use(express.json({ limit: "64mb" }));
app.use(express.urlencoded({ extended: true }));
const manifests = systems.list().map(system => system.manifest);
const contexts = await Promise.all(manifests.map(({ id }) => systemContexts.open(id)));
const libraries = new Map(contexts.map(context => {
	const library = express();
	mountLibrary(library, context);
	return [context.systemId, library] as const;
}));
app.get("/api/systems", (_req, res) => { res.set("Cache-Control", "no-store").json(manifests); });
app.get("/api/game-system", (req, res) => {
	res.set("Cache-Control", "no-store");
	// Old clients redirect to the same URL forever when a successful open
	// response has no port. Their 404 handler stops and offers a retry.
	if (req.query.open !== undefined) return res.sendStatus(404);
	res.json({ id: manifests[0].id });
});
app.use("/api/systems/:systemId", (req, res, next) => {
	const library = libraries.get(req.params.systemId);
	if (!library) return res.sendStatus(404);
	// Domain history, paths and realtime events use library-relative URLs.
	const localUrl = "/api" + req.url;
	req.originalUrl = localUrl;
	req.url = localUrl;
	library(req, res, error => {
		if (error) return next(error);
		res.sendStatus(404);
	});
});
// Legacy clients and the registered OAuth callback keep their original URLs.
const legacy = libraries.get(legacyLibraryId);
if (legacy) app.use(legacy);
else {
	app.get("/api/health", (_req, res) => { res.json({ ok: true }); });
	app.get("/api/drive/callback", (req, res, next) => {
		req.url = "/callback" + req.url.slice(req.path.length);
		account.router(req, res, next);
	});
}

app.use(express.static(DIST_DIR));

app.get("*", async (req, res, next) => {
	if (req.path.startsWith("/api/")) return next();

	try {
		await fs.access(path.join(DIST_DIR, "index.html"));
		res.sendFile(path.join(DIST_DIR, "index.html"));
	} catch {
		next();
	}
});

app.use((err: HttpError, _req: Request, res: Response, _next: NextFunction) => {
	let status = err.status || 500;
	let message = err.message || "Internal server error.";
	if (err.code === "ENOENT") {
		status = 404;
		message = "Resource not found (file or folder is missing).";
	} else if (err.code === "EACCES") {
		status = 403;
		message = "Access denied. Check permissions for the data folder.";
	}
	const payload: {
		error: string;
		status: number;
		code?: string;
		details?: unknown[];
	} = {
		error: message,
		status,
		code: err.code,
	};
	if (Array.isArray(err.details) && err.details.length > 0) {
		payload.details = err.details;
	}
	res.status(status).json(payload);
});

import { modelLibrary } from "./modules/ai/application/modelLibraryCommands.ts";

const assistant = manifests.some(manifest => "assistant" in manifest && manifest.assistant);
Promise.resolve()
	.then(() =>
		Promise.all(contexts.map(({ assistant: scope }) => scope && withAssistant(scope, () =>
			recoverPendingChatPlans((error) => console.error(error.message))))),
	)
	.then(() => {
		if (assistant) modelLibrary();
		const server = http.createServer(app);
		const routes = new Set<string>(legacy ? ["/api/sync"] : []);
		for (const context of contexts) {
			const endpoint = "/api/systems/" + context.systemId + "/sync";
			routes.add(endpoint);
			context.realtime.setupRealtime(server, PORT === 5000 ? context.drive : undefined,
				context.systemId === legacyLibraryId ? [endpoint, "/api/sync"] : [endpoint]);
		}
		server.on("upgrade", (req, socket) => {
			if (!routes.has((req.url || "").split("?")[0])) socket.destroy();
		});
		const host = process.env.PRM_HOST || "127.0.0.1";
		server.listen(PORT, host, () => {
			for (const { backupLibrary, drive } of contexts) {
				backupLibrary.start();
				if (PORT === 5000) void drive.start("startup");
			}
			console.log(`Server running on http://${host}:${PORT}`);
		});
	})
	.catch((error: unknown) => {
		console.error("Failed to initialize storage:", error);
		process.exit(1);
	});
