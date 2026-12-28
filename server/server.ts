import "./loadEnv.ts";
import { mountLibrary } from "./mountLibrary.ts";
import { systemContexts } from "./modules/gameSystems/databases.ts";

import express, { type NextFunction, type Request, type Response } from "express";
import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { recoverPendingChatPlans } from "./aiResponseHistoryService.ts";

import { coc, mountSystems, notifyReady } from "./modules/gameSystems/runtime.ts";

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
mountSystems(app, PORT);
const context = await systemContexts.open(coc ? "coc7" : "dnd55");
mountLibrary(app, context);
const { drive, backupLibrary, realtime } = context;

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

Promise.resolve()
	.then(() =>
		coc ? undefined : recoverPendingChatPlans((error) => console.error(error.message)),
	)
	.then(() => {
		if (!coc) modelLibrary();
		const server = http.createServer(app);
		realtime.setupRealtime(server, (coc || PORT === 5000) ? drive : undefined);
		const host = process.env.PRM_HOST || "127.0.0.1";
		server.listen(PORT, host, () => {
			notifyReady(PORT);
			backupLibrary.start();
			if (coc || PORT === 5000) void drive.start("startup");
			console.log(`Server running on http://${host}:${PORT}`);
		});
	})
	.catch((error: unknown) => {
		console.error("Failed to initialize storage:", error);
		process.exit(1);
	});
