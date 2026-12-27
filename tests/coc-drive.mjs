import {Worker,isMainThread,workerData} from "node:worker_threads";
import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,mkdir,writeFile,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";

if (isMainThread) test("CoC sync, profile and backup operations never target D&D files", async () => {
	const dir=await mkdtemp(path.join(tmpdir(),"prm-drive-coc-"));
	try {
		const home=path.join(dir,"DnDSessionManager","DriveSQLite");
		await mkdir(home,{recursive:true});
		const login=JSON.stringify({id:"test",refresh_token:"mock",folder:"dndOnly",auto:true});
		await writeFile(path.join(home,"account.json"),login);
		const worker=new Worker(new URL(import.meta.url),{
			workerData:{system:"coc7",mainPort:5000,accountRoot:dir},
			env:{...process.env,LOCALAPPDATA:path.join(dir,"coc7"),PORT:"5100"},
		});
		await new Promise((resolve,reject)=>{
			worker.on("error",reject);
			worker.on("exit",code=>code?reject(Error("worker exited "+code)):resolve());
		});
		assert.equal(await readFile(path.join(home,"account.json"),"utf8"),login);
	} finally {
		await rm(dir,{recursive:true,force:true,maxRetries:3});
	}
});
else if (!isMainThread && workerData?.system==="coc7") {
	const d=await import("../server/modules/drive/driveSync.ts");
	const files=new Map();
	const payload={scope:"all",gameSystem:"coc7",campaigns:[{bundle:{meta:{id:"arkham"}},images:[]}],applicationData:{}};
	d.configure({exportAllArchive:()=>({buffer:Buffer.from("test")}),exportSyncPayload:()=>structuredClone(payload)}, {run:(_,cb)=>cb()}, {DB_PATH:"CoC.sqlite"});
	let archived=false;
	global.fetch=async (url,options={})=>{
		const u=new URL(url);
		if(u.hostname==="oauth2.googleapis.com")return Response.json({access_token:"mock",expires_in:3600});
		const q=u.searchParams.get("q"),id=u.pathname.split("/").pop();
		assert.doesNotMatch(url,/dndOnly|dndSync|prmArchive/);
		if(q){
			if(q.includes("prmCoc7Archive"))return Response.json({files:archived?[{id:"archive",name:"test",size:"3",appProperties:{source:"device",prmCoc7Archive:"v1"}}]:[]});
			if(q.includes("prmCoc7Backups"))return Response.json({files:[]});
			if(q.includes("mimeType"))assert.match(q,/prmCoc7Sync/);
			else assert.match(q,/'folder' in parents/);
			const name=q.includes("mimeType")?"folder":q.split("name='")[1]?.split("'")[0]?.replaceAll(".","_");
			return Response.json({files:files.has(name)?[{id:name}]:[]});
		}
		if(options.method==="POST"){
			if(typeof options.body==="string"){
				const props=JSON.parse(options.body).appProperties;
				if(props.prmCoc7Backups)return Response.json({id:"backups"});
				assert.equal(props.prmCoc7Sync,"v1");
				files.set("folder",true);
				return Response.json({id:"folder"});
			}
			const data=Buffer.from(await options.body.arrayBuffer());
			const first=data.indexOf("\r\n\r\n")+4;
			const meta=JSON.parse(data.subarray(first,data.indexOf("\r\n",first)));
			if(meta.appProperties){
				assert.deepEqual(meta.parents,["backups"]);
				assert.equal(meta.appProperties.prmCoc7Archive,"v1");
				archived=true;
				return Response.json({id:"archive"});
			}
			assert.deepEqual(meta.parents,["folder"]);
			const key=meta.name.replaceAll(".","_");
			files.set(key,data.subarray(data.indexOf("\r\n\r\n",first)+4,data.lastIndexOf("\r\n--")));
			return Response.json({id:key});
		}
		if(id==="archive"||id==="other"){
			if(u.searchParams.has("fields"))return Response.json({appProperties:id==="archive"?{prmCoc7Archive:"v1"}:{prmArchive:"v1"}});
			assert.equal(id,"archive");
			if(options.method==="PATCH")archived=false;
			return new Response("abc");
		}
		assert(files.has(id));
		return new Response(files.get(id),{headers:{etag:"test"}});
	};
	await d.start("startup");
	assert.equal(files.size,0);
	await d.start("manual");
	assert(files.has("sync-sqlite_json"));
	await d.start("manual");
	const auto = d.router.stack.find(x=>x.route?.path==="/auto").route.stack[0].handle;
	for(const mode of ["startup","exit"]) {
		await auto({body:{mode,enabled:true}}, {json:()=>{}});
		await d.start(mode);
	}
	let status;
	await d.router.stack.find(x=>x.route?.path==="/status").route.stack[0].handle({}, {json:r=>status=r});
	assert.equal(status.failed,false,status.message);
	assert.equal(status.folder,"folder");
	assert.equal(status.lastExit.result,"Up to date");
	await d.cloudBackups.upload("test",Buffer.from("abc"),"test","device");
	assert.equal((await d.cloudBackups.list()).length,1);
	assert.equal((await d.cloudBackups.read("archive")).toString(),"abc");
	await assert.rejects(d.cloudBackups.read("other"),/game system/);
	await assert.rejects(d.cloudBackups.remove("other"),/game system/);
	await d.cloudBackups.remove("archive");
	assert.deepEqual(await d.cloudBackups.list(),[]);
}
