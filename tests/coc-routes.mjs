import assert from "node:assert/strict";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { mkdtemp, rm, mkdir, writeFile, readFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

async function freePort() {
	const server = createServer().listen(0, "127.0.0.1");
	await once(server, "listening");
	const { port } = server.address();
	server.close();
	return port;
}

test("shared routes keep campaigns, sessions and uploaded images isolated", async () => {
	const dir = await mkdtemp(path.join(tmpdir(), "prm-routes-"));
	const port = await freePort();

	const child = spawn(process.execPath, ["server/server.ts"], {
		env: { ...process.env, PRM_HOST:"127.0.0.1", PRM_DATA_DIR:dir, LOCALAPPDATA:dir,
			PORT:String(port) }, stdio:["ignore","pipe","inherit"],
	});
	const exit = once(child, "exit");
	const sockets = [];
	const origin = "http://127.0.0.1:" + port;
	const main = origin + "/api/systems/dnd55";
	const coc = origin + "/api/systems/coc7";
	async function api(base, url, body, method = "POST") {
		const res = await fetch(base + "/" + url, body === undefined ? {} : {
			method, headers:{"Content-Type":"application/json"}, body:JSON.stringify(body),
		});
		if (!res.ok) throw Error(url + ": " + await res.text());
		return res.json();
	}
	try {
		await Promise.race([exit.then(() => {throw Error("Startup failed");}), new Promise(resolve => {
			child.stdout.on("data", data => { if (String(data).includes("Server running")) resolve(); });
		})]);
		assert.deepEqual((await api(origin, "api/systems")).map(s => s.id), ["dnd55", "coc7"]);
		assert.equal((await fetch(origin + "/api/systems/unknown/campaigns")).status, 404);
		assert.equal((await api(origin, "api/game-system")).id, "dnd55");
		const oldClient = await fetch(origin + "/api/game-system?open=coc7");
		assert.equal(oldClient.status, 404, "legacy CoC clients must stop before redirecting");
		assert.equal(oldClient.headers.get("cache-control"), "no-store");
		const drive = async (base,action,body={}) => {
			const res = await fetch(base+"/drive/"+action,{method:"POST",headers:{
				Origin:origin,"X-DnD":"1","Content-Type":"application/json",
			},body:JSON.stringify(body)});
			if (!res.ok) throw Error(await res.text());
			return res.json();
		};
		const login = await drive(coc,"login",{client_id:"fake.apps.googleusercontent.com",client_secret:"fake"});
		assert.equal(new URL(login.url).searchParams.get("redirect_uri"),"http://localhost:"+port+"/api/drive/callback");
		const accountHome = path.join(dir,"DnDSessionManager","DriveSQLite");
		await mkdir(accountHome,{recursive:true});
		const loginFile = path.join(accountHome,"account.json");
		const loginData = JSON.stringify({id:"fake",email:"test@example.invalid",folder:"DnDFolder",startup:true});
		await writeFile(loginFile,loginData);
		const status = await drive(coc,"status");
		assert.equal(status.email,"test@example.invalid");
		assert.equal(status.folder,undefined);
		assert.equal(status.startup,false);
		await drive(coc,"auto",{mode:"exit",enabled:true});
		assert.equal((await drive(coc,"status")).exit,true);
		assert.equal((await drive(main,"status")).exit,false);
		assert.equal(await readFile(loginFile,"utf8"),loginData);
		await drive(coc,"disconnect");
		assert.equal((await drive(main,"account")).email,null);
		assert.deepEqual(await api(coc, "settings/database/initialize", {}), {sources:[{source:"COC7",name:"Call of Cthulhu 7e"}]});
		assert.deepEqual(await api(coc, "bestiary/sources"), ["COC7","CUSTOM"]);
		const monsters = await api(coc,"bestiary/all");
		assert.equal(new Set(monsters.map(m => m.name)).size,29);
		assert.deepEqual(monsters.map(m => m.type), [
			...Array(8).fill("Beast"), ...Array(6).fill("Traditional Horror"), ...Array(15).fill("Mythos"),
		]);
		assert.equal(monsters.find(m=>m.name==="Dog").coc7.actions[0].addDb,false);
		for (const m of monsters.filter(m=>m.type==="Beast" && m.imageUrl)) {
			assert.match(m.imageUrl,/^\/coc7\/beasts\/.*\.jpg$/);
			assert.equal(m.dex,m.coc7.stats.DEX);
		}
		const deepOne = monsters.find(m=>m.name==="Deep One");
		assert.equal(deepOne.coc7.actions[0].skill,45);
		for (const path of [deepOne.imageUrl, deepOne.coc7.portrait]) {
			assert.equal((await fetch(coc + path.slice(4))).headers.get("content-type"), "image/png");
		}
		const custom = await api(coc, "bestiary/custom", {monster:{
			name:"Test creature", source:"CUSTOM", type:"Mythos", imageUrl:deepOne.imageUrl, coc7:deepOne.coc7,
		}});
		const imageUrl = monsters.find(m=>m.name==="Wolf").imageUrl;
		await api(coc, "bestiary/custom/"+encodeURIComponent(custom.id || custom.name), {
			monster:{...custom,imageUrl,coc7:{...custom.coc7,portrait:imageUrl,skills:{Listen:65}}},
		}, "PATCH");
		const saved = (await api(coc,"bestiary/custom")).find(m=>m.name===custom.name);
		assert.equal(saved.imageUrl,imageUrl);
		assert.equal(saved.coc7.portrait,imageUrl);
		assert.equal(saved.coc7.skills.Listen,65);
		const {rules, skills, spells} = await api(coc, "coc7/reference");
		assert.equal(spells.length,99);
		assert.ok(spells.some(spell=>spell.name==="Wrack" && spell.page===264));
		assert.equal(new Set(rules.map(r => r.tab)).size,7);
		const quick = rules.filter(r=>r.tab==="quick");
		assert.equal(new Set(quick.map(r=>r.name)).size,34);
		assert.deepEqual([...new Set(quick.map(r=>r.section))],["movement","melee","firearms","evasive","modifiers"]);
		assert.ok(quick.every(r=>r.en && r.uk && r.title && r.en.length<100 && r.uk.length<100));
		for (const entry of [...rules.filter(r=>r.tab!=="quick"), ...skills.skill]) {
			assert.ok(entry.title && entry.uk.includes("\n\n") && (entry.en ?? entry.entries[0]).includes("\n\n"),entry.name);
		}
		assert.match(rules.find(r=>r.name==="Initiative").en,/105/);
		assert.ok(skills.skill.some(s => s.name === "Spot Hidden"));
		for (const url of ["spells/all", "spells/sources", "spells/senses",
			"spells/conditions", "spells/diseases", "spells/variantrules", "spells/parser-actions"]) {
			assert.deepEqual(await api(coc, url), [], url);
		}
		assert.deepEqual(await api(coc, "random-tables"), {tables:[]});
		assert.equal((await fetch(coc + "/settings/database/update", {method:"POST"})).status, 403);
		await api(main, "settings", {campaignAiBasePrompts:{arkham:"private"}}, "PATCH");
		assert.deepEqual((await api(coc, "settings")).campaignAiBasePrompts, {});
		await api(coc, "settings", {syncSoundEnabled:false}, "PATCH");
		assert.equal((await api(main,"settings")).syncSoundEnabled, false);
		const events = await Promise.all([main, coc].map(async base => {
			const ws = new WebSocket(base.replace("http:", "ws:") + "/sync?client=shared");
			sockets.push(ws);
			await once(ws, "message");
			const changes = [];
			ws.onmessage = e => changes.push(JSON.parse(e.data));
			return changes;
		}));
		for (const base of [main,coc]) {
			assert.deepEqual(await api(base, "campaigns"), []);
			const {slug} = await api(base, "campaigns", {name:"Arkham"});
			const root = "campaigns/" + slug;
			const chats = "ai/chats?campaign=" + slug;
			assert.deepEqual(await api(base, chats), []);
			const chat = await api(base, chats, {});
			assert.ok(chat.id);
			assert.equal(chat.contextSettings.rulesEdition, base === coc ? undefined : "5.5e");
			assert.deepEqual((await api(base, chats)).map(item => item.id), [chat.id]);
			if (base === coc) {
				const [other] = await api(main, chats);
				assert.notEqual(other.id, chat.id);
				const preview = await api(coc, "ai/chats/context-preview?campaign=" + slug, {chatId:chat.id});
				assert.ok(preview.totals.totalTokens > 0);
			}
			await api(base, "campaigns");
			if (base === main) {
				assert.ok(events[0].length > 0);
				assert.equal(events[1].length, 0);
			} else assert.ok(events[1].length > 0);
			const people = root + "/entities/characters";
			const basics = {age:32, motivation:"Truth", description:"Tall", injuries:"Scar", mental:"Anxious", spells:"Ward", occupation:"Reporter", dex:65, hp:12, san:55, luck:0, keySkills:"Listen 60%"};
			await api(base, people, {firstName:"Jess", ...(base === coc ? basics : {})});
			const [person] = await api(base, people);
			if (base === coc) {
				for (const [key, value] of Object.entries(basics)) assert.equal(person[key], value);
				for (const key of ["race", "class", "level"]) assert.equal(key in person, false);
			} else {
				assert.equal(person.level, 1);
			}
			assert.deepEqual(await api(base, root + "/sessions"), []);
			await api(base, root + "/sessions", {name:base === main ? "Castle" : "Harbor", data:{scenes:[],notes:[]}});
			const form = new FormData();
			form.append("image", new Blob([base], {type:"image/png"}), "test.png");
			const upload = await fetch(base + "/" + root + "/images/tokens", {method:"POST", body:form});
			assert.equal(upload.status, 201);
			const {url} = await upload.json();
			assert.equal(await (await fetch(base + url.slice(4))).text(), base);
			if (base === main) assert.notEqual(await (await fetch(coc + url.slice(4))).text(), base);
			else assert.equal(await (await fetch(main + url.slice(4))).text(), main);
		}
		assert.equal((await api(main,"campaigns/arkham/sessions"))[0].name,"Castle");
		assert.equal((await api(coc,"campaigns/arkham/sessions"))[0].name,"Harbor");
		for (const [from,to] of [[main,coc],[coc,main]]) {
			const before = await api(to, "export-all");
			const incoming = await api(from, "export-all");
			for (const payload of [incoming, [...before, ...incoming], await api(from, "campaigns/arkham/export")]) {
				const result = await fetch(to + "/import-all?strategy=wipe_and_replace", {
					method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(payload),
				});
				assert.equal(result.status, 400);
				assert.deepEqual(await api(to, "export-all"), before);
			}
			const archive = await (await fetch(from+"/export-all/archive")).blob();
			const form = new FormData();
			form.append("archive",archive,"backup.prma.gz");
			for (const target of [from,to]) {
				const preview = await fetch(target+"/backup-library/preview",{method:"POST",headers:{"X-PRM-Backup":"1"},body:form});
				assert.equal(preview.status,target===from ? 200 : 400,await preview.text());
			}
		}
	} finally {
		for (const socket of sockets) socket.close();
		child.kill();
		await exit;
		await rm(dir, {recursive:true, force:true, maxRetries:3});
	}
});
