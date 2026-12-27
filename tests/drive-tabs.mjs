import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { setTimeout as wait } from "node:timers/promises";
import test from "node:test";
import { setupRealtime } from "../server/realtime.ts";

test("Drive sync distinguishes switching systems, reloads and closing the last tab", {timeout:12000}, async () => {
	const calls = [];
	const server = createServer();
	setupRealtime(server, {markDirty() {}, async start(mode) { calls.push(mode); }});
	server.listen(0, "127.0.0.1");
	await once(server, "listening");
	const sockets = [];
	async function open() {
		const ws = new WebSocket("ws://127.0.0.1:" + server.address().port + "/api/sync");
		sockets.push(ws);
		await once(ws, "open");
		return ws;
	}
	async function close(ws, code) {
		const done = once(ws, "close");
		ws.close(code);
		await done;
		await wait(50);
	}
	try {
		const first = await open();
		const second = await open();
		await close(first, 4001);
		assert.deepEqual(calls, []);
		await close(second, 4001);
		assert.deepEqual(calls, ["exit"]);
		const third = await open();
		assert.deepEqual(calls, ["exit","startup"]);
		await close(third, 1000);
		const reloaded = await open();
		assert.deepEqual(calls, ["exit","startup"]);
		await close(reloaded, 1000);
		await wait(2600);
		assert.deepEqual(calls, ["exit","startup"]);
		await wait(550);
		assert.deepEqual(calls, ["exit","startup","exit"]);
		await open();
		assert.deepEqual(calls, ["exit","startup","exit","startup"]);
	} finally {
		for (const ws of sockets) if (ws.readyState === WebSocket.OPEN) ws.close(4001);
		server.close();
	}
});
