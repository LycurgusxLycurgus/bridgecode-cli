import assert from "node:assert/strict";
import { readFile, writeFile, mkdir, symlink } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { installBridgecode } from "../src/install.mjs";
import { inspectInstallation } from "../src/doctor.mjs";
import { loadPackageContext, sha256, validateRelativePath } from "../src/manifest.mjs";
import { parseManagedAgents } from "../src/repo-rules.mjs";
import { buildBootstrap } from "../src/instructions.mjs";
import { updateBridgecode } from "../src/update.mjs";
import { applyTransaction, recoverTransaction, JOURNAL } from "../src/transaction.mjs";
import { fixture, PACKAGE_ROOT, simulatedPackage, snapshot, legacyFiles, legacyInstall } from "./helpers.mjs";
const options=root=>({project:root,packageRoot:PACKAGE_ROOT});
for(const unsafe of ["../escape","C:/x","aux.txt","foo./x","a//b","a:stream","a/../b"])
 test("unsafe path "+unsafe,()=>assert.throws(()=>validateRelativePath(unsafe)));
for(const text of ['<!-- bridgecode:managed:start version="4.1.0" schema="1" -->\n','<!-- bridgecode:managed:end -->'])
 test("malformed markers fail before writes: "+text,async t=>{
 const root=await fixture(t);await writeFile(path.join(root,"AGENTS.md"),text);const before=await snapshot(root);
 await assert.rejects(installBridgecode(options(root)),/markers|malformed/);assert.deepEqual(await snapshot(root),before);
});
for(const kind of ["changed-file","missing-coverage","forged-core-hash","forged-file-hash"])
 test("doctor and no-op update reject "+kind,async t=>{
 const root=await fixture(t);await installBridgecode(options(root));
 const p=path.join(root,".bridgecode/installation.json"),m=JSON.parse(await readFile(p));
 if(kind==="missing-coverage")delete m.managedFiles["bridgecode/writing.md"];
 else if(kind==="forged-core-hash"){
 const a=path.join(root,"AGENTS.md"),s=(await readFile(a,"utf8")).replace("## LAWS","## Tampered laws");
 await writeFile(a,s);m.agents.managedHash=parseManagedAgents(s).managedHash;
 }else{await writeFile(path.join(root,"bridgecode/writing.md"),"tampered");if(kind==="forged-file-hash")m.managedFiles["bridgecode/writing.md"]=sha256("tampered");}
 await writeFile(p,JSON.stringify(m));const before=await snapshot(root);
 assert.equal((await inspectInstallation(options(root))).ok,false);
 await assert.rejects(updateBridgecode(options(root)));
 assert.deepEqual(await snapshot(root),before);
});
test("new payload collision and payload tampering make zero writes",async t=>{
 const root=await fixture(t);await mkdir(path.join(root,"bridgecode"));await writeFile(path.join(root,"bridgecode/writing.md"),"user owned");
 const before=await snapshot(root);await assert.rejects(installBridgecode(options(root)),/conflicts/);assert.deepEqual(await snapshot(root),before);
 const pkg=await simulatedPackage(t);await writeFile(path.join(pkg,"editions/codex/README_HUMAN.txt"),"tampered");
 await assert.rejects(loadPackageContext(pkg),/checksum/);
});
test("symlink or junction escape is refused",async t=>{
 const root=await fixture(t),outside=await fixture(t);
 await symlink(outside,path.join(root,"bridgecode"),process.platform==="win32"?"junction":"dir");
 const before=await snapshot(outside);
 await assert.rejects(installBridgecode(options(root)),/symbolic|symlink|link/i);
 assert.deepEqual(await snapshot(outside),before);
});
test("large AGENTS dry-run succeeds without writes",async t=>{
 const root=await fixture(t);await writeFile(path.join(root,"AGENTS.md"),"x".repeat(33000));const before=await snapshot(root);
 assert.equal((await installBridgecode({...options(root),dryRun:true})).dryRun,true);
 assert.deepEqual(await snapshot(root),before);
 await installBridgecode(options(root));
 assert.equal((await inspectInstallation(options(root))).ok,true);
 assert.equal((await updateBridgecode(options(root))).changes.length,0);
 assert.ok((await readFile(path.join(root,"AGENTS.md"),"utf8")).endsWith("x".repeat(33000)));
});
test("malformed external repo markers fail fresh installation without writes",async t=>{
 const root=await fixture(t);await writeFile(path.join(root,"AGENTS.md"),"# Local\n<!-- bridgecode:repo-rules:start -->\n- Keep this\n");
 const before=await snapshot(root);await assert.rejects(installBridgecode(options(root)),/markers/);assert.deepEqual(await snapshot(root),before);
});
test("linked architecture destination is refused without moving rules",async t=>{
 const root=await fixture(t),outside=await fixture(t);
 await writeFile(path.join(root,"AGENTS.md"),"## Repo rules\n- Keep safe\n");
 await symlink(outside,path.join(root,"agentic"),process.platform==="win32"?"junction":"dir");
 const before=await snapshot(root),external=await snapshot(outside);
 await assert.rejects(installBridgecode(options(root)),/symbolic|symlink|link/i);
 assert.deepEqual(await snapshot(root),before);assert.deepEqual(await snapshot(outside),external);
});
test("post-check failure rolls back; failed rollback keeps recoverable journal",async t=>{
 const root=await fixture(t);await writeFile(path.join(root,"owned"),"before");
 await assert.rejects(applyTransaction(root,[{path:"owned",content:Buffer.from("after")}],{postCheck:async()=>{throw new Error("postcheck");}}),/rolled back/);
 assert.equal(await readFile(path.join(root,"owned"),"utf8"),"before");
 await assert.rejects(applyTransaction(root,[{path:"owned",content:Buffer.from("after")}],{postCheck:async()=>{await writeFile(path.join(root,"owned"),"external");throw new Error("failure");}}),/journal retained/);
 assert.equal(await readFile(path.join(root,"owned"),"utf8"),"external");
 assert.ok(await readFile(path.join(root,JOURNAL)));
 await writeFile(path.join(root,"owned"),"after");
 assert.equal((await recoverTransaction(root)).recovered,true);
 assert.equal(await readFile(path.join(root,"owned"),"utf8"),"before");
});
test("precondition conflict refuses mutation",async t=>{
 const root=await fixture(t);await writeFile(path.join(root,"owned"),"now");
 await assert.rejects(applyTransaction(root,[{path:"owned",content:Buffer.from("after")}],{preconditions:{owned:sha256("old")}}),/Concurrent modification/);
 assert.equal(await readFile(path.join(root,"owned"),"utf8"),"now");
});
test("an unrecorded 4.3 bootstrap in CLAUDE.md is refused without writes",async t=>{
 const root=await fixture(t);await writeFile(path.join(root,"CLAUDE.md"),buildBootstrap("4.3.0"));
 const before=await snapshot(root);
 await assert.rejects(installBridgecode({...options(root),edition:"claude"}),/Unrecorded bootstrap/);
 assert.deepEqual(await snapshot(root),before);
});
test("a new payload path that collides with repository content stops before writes, even when bytes match",async t=>{
 const root=await fixture(t);
 await mkdir(path.join(root,".bridgecode/engine/cards"),{recursive:true});
 await writeFile(path.join(root,".bridgecode/engine/cards/flow.md"),"repository owned");
 const before=await snapshot(root);
 await assert.rejects(installBridgecode(options(root)),/conflicts/);
 assert.deepEqual(await snapshot(root),before);
 await writeFile(path.join(root,".bridgecode/engine/cards/flow.md"),await readFile(path.join(PACKAGE_ROOT,"engine/cards/flow.md")));const identical=await snapshot(root);
 await assert.rejects(installBridgecode(options(root)),/conflicts/);
 assert.deepEqual(await snapshot(root),identical);
});
test("additional malformed bootstrap markers in a recorded 4.3 bootstrap make update fail without writes",async t=>{
 const root=await fixture(t);await legacyInstall(root,"4.3.2",{bootstraps:["CLAUDE.md"]});
 const p=path.join(root,"CLAUDE.md"),valid=await readFile(p,"utf8");
 for(const suffix of ["<!-- bridgecode:bootstrap:start broken -->","<!-- bridgecode:bootstrap:end broken -->"]){
  await writeFile(p,valid+"\n"+suffix);const before=await snapshot(root);
  await assert.rejects(updateBridgecode(options(root)),/markers/);
  assert.deepEqual(await snapshot(root),before);
 }
});
test("reserved payload and forged installed bootstrap paths are rejected",async t=>{
 const pkg=await simulatedPackage(t),mp=path.join(pkg,"payload-manifest.json"),manifest=JSON.parse(await readFile(mp));
 manifest.files[".git/config"]=sha256("x");await writeFile(mp,JSON.stringify(manifest));
 await assert.rejects(loadPackageContext(pkg),/Reserved payload/);
 const root=await fixture(t);await installBridgecode(options(root));
 const statePath=path.join(root,".bridgecode/installation.json"),state=JSON.parse(await readFile(statePath));
 state.instructionFiles=[".git/config"];state.bootstraps={".git/config":sha256(buildBootstrap("4.3.0"))};
 await writeFile(statePath,JSON.stringify(state));const before=await snapshot(root);
 await assert.rejects(updateBridgecode(options(root)),/bootstrap/i);
 assert.equal((await inspectInstallation(options(root))).ok,false);assert.deepEqual(await snapshot(root),before);
});
test("edited obsolete legacy instructions are preserved and block migration",async t=>{
 const root=await fixture(t),files=await legacyFiles();
 for(const [p,s]of Object.entries(files)){await mkdir(path.dirname(path.join(root,p)),{recursive:true});await writeFile(path.join(root,p),s);}
 await writeFile(path.join(root,"bridgecode/general-functions.md"),"local changes must survive");
 const before=await snapshot(root);
 await assert.rejects(installBridgecode(options(root)),/Retired managed file was modified/);
 assert.deepEqual(await snapshot(root),before);
});
test("unknown version and edited hook entry are diagnosed without writes",async t=>{
 const root=await fixture(t);await installBridgecode(options(root));
 const p=path.join(root,".codex/hooks.json"),c=JSON.parse(await readFile(p));
 c.hooks.UserPromptSubmit[0].hooks[0].timeout=99;await writeFile(p,JSON.stringify(c));
 const before=await snapshot(root);assert.equal((await inspectInstallation(options(root))).ok,false);
 await assert.rejects(updateBridgecode(options(root)),/hook entry conflict/);assert.deepEqual(await snapshot(root),before);
 const clean=await fixture(t);await installBridgecode(options(clean));
 const mp=path.join(clean,".bridgecode/installation.json"),m=JSON.parse(await readFile(mp));m.version="4.2.7";await writeFile(mp,JSON.stringify(m));
 const state=await snapshot(clean);await assert.rejects(updateBridgecode(options(clean)),/trusted migration snapshot/);assert.deepEqual(await snapshot(clean),state);
});
test("released format-3 snapshots resolve every edition and pin their payload and hook bytes",async t=>{
 const {releaseFor}=await import("../src/verification.mjs"),context=await loadPackageContext(PACKAGE_ROOT);
 for(const version of ["4.6.0","4.6.4-exp-build-11","4.6.5","4.6.6","4.6.7","4.6.8"]){
  const old=JSON.parse(await readFile(path.join(PACKAGE_ROOT,"legacy",version+".json"),"utf8"));
  assert.equal(old.version,version);assert.equal(old.format,3);assert.equal(sha256(old.hook),old.hookHash);
  for(const edition of ["codex","claude","exp","fusion"]){ // fusion is exp's current name: an older snapshot answers to both
   const key=old.payload[edition]?edition:edition==="fusion"?"exp":"fusion",release=await releaseFor(context,version,{edition});
   assert.equal(release.version,version);assert.equal(release.hookHash,old.hookHash);
   for(const [target,source]of Object.entries(old.payload[key]))assert.equal(release.files[target],sha256(Buffer.from(old.files[source])),version+" "+edition+" "+target);
   assert.equal(release.agents,old.files["editions/"+key+"/"+release.instruction]);
  }
 }
});
