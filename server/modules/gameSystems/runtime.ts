import { systemDirectory } from "./databases.ts";
import { Worker, workerData, parentPort } from "node:worker_threads";
import type { Express } from "express";

import storage from "../../storage.ts";

export const coc = workerData?.system === "coc7";

// Each runtime owns the original routers, SQLite connection, realtime clients,
// history and image tree. Settings and Google sign-in are shared, while sync state is per library.
export function mountSystems(app: Express, port: number) {
	let ready: Promise<number> | undefined;
	function launch() {
		const worker = new Worker(new URL("../../server.ts", import.meta.url), {
			workerData: { system: "coc7", mainPort: port, accountRoot: process.env.LOCALAPPDATA },
			env: { ...process.env, PORT: String(Number(process.env.PRM_COC_PORT) || (port > 65000 ? port - 100 : port + 100)),
				LOCALAPPDATA: systemDirectory(storage.DATA_DIR, "coc7"),
				PRM_DATA_DIR: systemDirectory(storage.DATA_DIR, "coc7") },
		});
		return new Promise<number>((resolve, reject) => {
			worker.once("message", resolve);
			worker.on("error", error => { console.error(error); reject(error); });
			worker.on("exit", () => { ready = undefined; reject(new Error("CoC server stopped")); });
		});
	}
	app.get("/api/game-system", async (req, res, next) => {
		res.set("Cache-Control", "no-store");
		try {
			if (coc) res.json({ id: "coc7", mainPort: workerData.mainPort });
			else if (req.query.open === "coc7") res.json({ id: "dnd55", port: await (ready ??= launch()) });
			else res.json({ id: "dnd55" });
		} catch (err) { next(err); }
	});

}

export function notifyReady(port: number) {
	if (coc) parentPort?.postMessage(port);
}
