export function internalHost(host = process.env.PRM_HOST) {
	if (!host || host === "0.0.0.0") return "127.0.0.1";
	if (host === "::") return "[::1]";
	return host.includes(":") ? "[" + host + "]" : host;
}
