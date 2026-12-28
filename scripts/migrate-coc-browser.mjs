// Run only while transferring preferences from the previous local origin.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
const port = Number(process.argv[2] || 5100);
const target = Number(process.argv[3] || (port === 3100 ? 3000 : 5000));
for (const value of [port, target]) {
	if (!Number.isInteger(value) || value < 1 || value > 65535) throw new Error("Invalid port");
}
const html = await readFile(new URL("../public/coc-browser-transfer.html", import.meta.url), "utf8");
const server = createServer((req, res) => {
	if (!["127.0.0.1:" + port, "localhost:" + port].includes(req.headers.host) || req.method !== "GET") {
		res.writeHead(403).end();
		return;
	}
	res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store",
		"Content-Security-Policy": "frame-ancestors 'none'; default-src 'none'; script-src 'unsafe-inline'" });
	res.end(html.replace('const target = 0;', 'const target = ' + target + ';'));
});
server.listen(port, "127.0.0.1", () => console.log("http://127.0.0.1:" + port + "/"));
setTimeout(() => server.close(), 10 * 60_000).unref();
