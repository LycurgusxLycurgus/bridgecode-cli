import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { installBridgecode, formatLifecycleSummary, uninstallBridgecode } from '../src/install.mjs';
import { doctorBridgecode } from '../src/doctor.mjs';
import { fixture, PACKAGE_ROOT } from './helpers.mjs';

const ENGINE='.bridgecode/engine/engine.mjs';
async function setup(t) {
 const root=await fixture(t); await installBridgecode({project:root,packageRoot:PACKAGE_ROOT});
 const git=(...args)=>{const r=spawnSync('git',['-c','user.name=Test','-c','user.email=t@example.test',...args],{cwd:root,encoding:'utf8'});assert.equal(r.status,0,r.stderr);return r.stdout;};
 const at=(cwd,args,input='')=>spawnSync(process.execPath,[path.join(root,ENGINE),...args],{cwd,input,encoding:'utf8',env:{...process.env,GIT_AUTHOR_NAME:'Test',GIT_AUTHOR_EMAIL:'t@example.test',GIT_COMMITTER_NAME:'Test',GIT_COMMITTER_EMAIL:'t@example.test'}});
 const engine=(args,input)=>at(root,args,input),goals=()=>readFile(path.join(root,'agentic/goals.md'),'utf8');
 const put=async(part,text)=>{const s=await goals(),h=`### ${part}\n`;assert.ok(s.includes(h),part);await writeFile(path.join(root,'agentic/goals.md'),s.replace(new RegExp(`${h}[\\s\\S]*?(?=\\n#|$(?![\\s\\S]))`),`${h}\n${text}\n`));};
 git('init','-q');await writeFile(path.join(root,'app.txt'),'base');git('add','-A');git('commit','-qm','base');return {root,git,engine,at,goals,put};
}
function passReviews(engine) { for(const phase of ['understand','work','lean','deliver']) { let r=engine(['review',phase,'fast']);assert.equal(r.status,0,r.stderr);r=engine(['review',phase,'pass','seen working']);assert.equal(r.status,0,r.stderr); } }
test('a goal carries its request and where it stands into a new conversation',async t=>{
 const {root,git,engine,goals,put}=await setup(t);engine(['turn'],'Build the complete thing');const opened=engine(['start','work','The complete thing']);assert.equal(opened.status,0,opened.stderr);
 for(const phase of ['Understand','Make it work','Make it lean','Deliver','pro-engineering.md'])assert.ok(opened.stdout.includes(phase),phase);
 await put('Settled','- choice made');await put('Still open','- finish detail');await put('Next','continue detail');
 await writeFile(path.join(root,'app.txt'),'working');const saved=engine(['save','Used it successfully\n\nCo-Authored-By: Someone <s@example.test>']);assert.equal(saved.status,0,saved.stderr);
 assert.match(saved.stdout,/Still open\n- finish detail/);assert.match(await goals(),/### Seen working\n\n- \d{4}-\d\d-\d\d Used it successfully\n\n### Still open/,'code writes the day and what worked');
 assert.match(git('log','-1','--format=%B'),/Co-Authored-By/);assert.ok(!(await goals()).includes('Co-Authored'));
 await writeFile(path.join(root,'app.txt'),'new changes');
 const out=engine(['begin']).stdout;for(const text of ['Build the complete thing','choice made','finish detail','continue detail','Used it successfully','app.txt','1. Understand'])assert.ok(out.includes(text),text);
 assert.equal(git('status','--porcelain','agentic'),'','goals are private to this computer');
 assert.ok(!out.includes('CAN REACH A COMMIT'));git('add','-f','agentic/goals.md');assert.match(engine(['begin']).stdout,/CAN REACH A COMMIT: Git already tracks agentic\/goals\.md/);
});
test('finish shows everything, refuses open and unsaved work, and moves the goal to done with its index',async t=>{
 const {root,engine,goals,put}=await setup(t);engine(['turn'],'the first wish');assert.equal(engine(['start','update-0.1.18','complete | whole']).status,0,'a name may hold dots');
 await writeFile(path.join(root,'agentic/goals.md'),(await goals()).replace('## Always holds\n','## Always holds\n\n- #1 "the first wish"\n').replace('## Later\n','## Later\n\n- another day\n'));
 await put('Still open','- unfinished');assert.match(engine(['finish']).stdout,/the first wish[\s\S]*unfinished[\s\S]*Always holds/);assert.notEqual(engine(['finish','done']).status,0);
 await put('Still open','');await writeFile(path.join(root,'app.txt'),'changed');assert.notEqual(engine(['finish','done']).status,0);assert.equal(engine(['save','works']).status,0);passReviews(engine);assert.equal(engine(['finish','it compares well']).status,0);
 const record=await readFile(path.join(root,'agentic/done/update-0.1.18.md'),'utf8'),index=await readFile(path.join(root,'agentic/done/index.md'),'utf8');
 assert.match(record,/They will have: complete[\s\S]*## Seen working[\s\S]*works[\s\S]*## How it compares\n\nit compares well[\s\S]*## Versions/);assert.ok(!record.includes('Still open'));
 assert.match(index,/\| \d{4}-\d\d-\d\d \| complete \\\| whole \| \[update-0\.1\.18\]\(<update-0\.1\.18\.md>\) \|/);
 const left=await goals();assert.ok(left.includes('the first wish')&&left.includes('another day')&&!left.includes('## Goal:'),'what outlives the goal stays');
 assert.match(engine(['where','compares well']).stdout,/finished goal update-0\.1\.18\.md/);assert.equal(engine(['start','next','more']).status,0);assert.match(await goals(),/the first wish[\s\S]*## Goal: next[\s\S]*## Later/);
});
test('a name that cannot be a file says why, and a second goal is not opened',async t=>{
 const {engine}=await setup(t);for(const name of ['two words','a/b','.hidden','ends.'])assert.match(engine(['start',name,'x']).stderr,/cannot be the name/,name);
 assert.equal(engine(['start','one','x']).status,0);assert.match(engine(['start','two','x']).stderr,/"one" is still open/);
 assert.match(engine(['back','why']).stderr,/git restore/);
});
test('update and doctor name old personal hooks without changing them',async t=>{
 const {root}=await setup(t);await mkdir(path.join(root,'.claude'),{recursive:true});const file=path.join(root,'.claude/settings.local.json'),bytes=Buffer.from(JSON.stringify({hooks:{UserPromptSubmit:[{hooks:[{type:'command',command:'node old-hook.mjs'}]}]}}));await writeFile(file,bytes);await writeFile(path.join(root,'old-hook.mjs'),'console.log("STEP BACK")');
 const summary=await (await import('../src/update.mjs')).updateBridgecode({project:root,packageRoot:PACKAGE_ROOT});assert.match(formatLifecycleSummary(summary),/old-hook\.mjs.*STEP BACK/);const doctor=await doctorBridgecode({project:root,packageRoot:PACKAGE_ROOT});assert.match(doctor.output,/old-hook\.mjs.*STEP BACK/);assert.deepEqual(await readFile(file),bytes);
});
test('save preserves prior and staged changes and handles a staged deletion and accented name',async t=>{
 const {root,git,engine}=await setup(t);await writeFile(path.join(root,'prior.txt'),'base');await writeFile(path.join(root,'deleted.txt'),'base');git('add','-A');git('commit','-qm','more base');await writeFile(path.join(root,'prior.txt'),'prior change');await writeFile(path.join(root,'other.txt'),'someone else');git('add','other.txt');
 assert.equal(engine(['start','work','complete']).status,0);await writeFile(path.join(root,'staged.txt'),'mine, staged by the agent');git('add','staged.txt');git('rm','-q','deleted.txt');await writeFile(path.join(root,'café notes.txt'),'mine');await mkdir(path.join(root,'agentic/browser'),{recursive:true});await writeFile(path.join(root,'agentic/browser/cache.db'),'temporary');await mkdir(path.join(root,'agentic/memory'));await writeFile(path.join(root,'agentic/memory/architecture.md'),'# why');await writeFile(path.join(root,'MAP.md'),'changed by an update');
 const saved=engine(['save','working']);assert.equal(saved.status,0,saved.stderr);const files=git('show','--pretty=format:','--name-only','HEAD');assert.match(files,/deleted.txt/);assert.match(files,/staged.txt/);assert.match(files,/memory\/architecture.md/);for(const f of ['cache.db','prior.txt','other.txt','MAP.md','goals.md'])assert.ok(!files.includes(f),f);assert.match(git('status','--porcelain'),/other.txt/);assert.equal(await readFile(path.join(root,'prior.txt'),'utf8'),'prior change');
});
test('helper messages are ignored without changing owner numbering',async t=>{
 const {root,engine}=await setup(t);engine(['turn'],'first');engine(['turn'],'<agent-message from="x">answer</agent-message>');engine(['turn'],'Delegated task node:42 (task) in child thread 123');engine(['turn'],'second');const log=path.join(root,'.git/bridgecode-words.jsonl');const lines=(await readFile(log,'utf8')).trim().split('\n');lines.splice(1,0,JSON.stringify({t:new Date().toISOString(),text:'<agent-message from="x">old answer</agent-message>'}));await writeFile(log,lines.join('\n')+'\n');const out=engine(['where']).stdout;assert.match(out,/#1 .*first/);assert.match(out,/#3 .*second/);assert.ok(!out.includes('answer')&&!out.includes('Delegated task'));
});
test('a long conversation keeps the goal at its start and all words in pages',async t=>{
 const {engine}=await setup(t);const messages=Array.from({length:6},(_,i)=>`message ${i} ${String(i).repeat(8000)} end ${i}`);for(const m of messages)engine(['turn'],m);engine(['start','work','important goal']);const begin=engine(['begin']).stdout;assert.ok(begin.length<9500);assert.match(begin,/important goal/);let all='',i=1,out;do {out=engine(['where',String(i++)]).stdout;all+=out.replace(/\n\nPage \d+ of \d+\. Continue: .*\n?$/,'');} while(/Continue: .*where \d+/.test(out));for(const m of messages)assert.ok(all.includes(m));
});
test('a goal in a subfolder and in a second worktree is separate, and the lasting limits reach the worktree',async t=>{
 const {root,git,engine,at,goals}=await setup(t);engine(['start','first','first goal']);await writeFile(path.join(root,'agentic/goals.md'),(await goals()).replace('## Always holds\n','## Always holds\n\n- #1 "never on Sundays"\n'));
 const other=path.join(await fixture(t),'other');git('worktree','add','-q',other);assert.match(at(other,['begin']).stdout,/never on Sundays/);assert.equal(at(other,['start','second','second goal']).status,0);
 const own=await readFile(path.join(other,'agentic/goals.md'),'utf8');assert.ok(own.includes('never on Sundays')&&own.includes('second goal')&&!own.includes('first goal'));assert.ok(!(await goals()).includes('second goal'));
 const sub=path.join(root,'sub');await mkdir(sub);assert.equal(at(sub,['start','subgoal','sub goal']).status,0);assert.match(at(sub,['begin']).stdout,/sub goal/);assert.match(engine(['begin']).stdout,/first goal/);
});
test('a refused commit leaves the index as it was, says it may take long, and another branch is not told it holds the saved work',async t=>{
 const {root,git,engine}=await setup(t);git('branch','other');engine(['start','work','complete']);await writeFile(path.join(root,'app.txt'),'changed');
 const hook=path.join(root,'.git/hooks/pre-commit');await writeFile(hook,'#!/bin/sh\nexit 1\n',{mode:0o755});
 const refused=engine(['save','works']);assert.match(refused.stdout,/its own checks on every save/);assert.match(refused.stderr,/Nothing was saved/);assert.equal(git('diff','--cached','--name-only'),'');assert.equal(await readFile(path.join(root,'app.txt'),'utf8'),'changed');
 await writeFile(hook,'#!/bin/sh\nexit 0\n',{mode:0o755});assert.equal(engine(['save','works']).status,0);git('switch','-q','other');
 assert.match(engine(['begin']).stdout,/not part of the branch you are on/);assert.match(engine(['save','works']).stderr,/nothing new to save here/);
});
test('the list and the open task of 4.6.10 are shown until the agent moves them, and the older memory still counts',async t=>{
 const {root,git,engine}=await setup(t);engine(['turn'],'old wish');await mkdir(path.join(root,'agentic'),{recursive:true});
 await writeFile(path.join(root,'agentic/owner.md'),'Reviewed through: 1\n\n## Still holds\n- #1 "keep it blue"\n');await writeFile(path.join(root,'agentic/task.md'),'# paint\n\n## Goal\n\nA blue door\n');await writeFile(path.join(root,'agentic/rubric.md'),'# what it must do\n');
 await writeFile(path.join(root,'.git/bridgecode-task.json'),JSON.stringify({name:'paint',goal:'A blue door',t:new Date().toISOString(),from:1,base:git('rev-parse','HEAD').trim(),before:{},saves:[],runs:[],blank:'x'}));
 const out=engine(['begin']).stdout;for(const text of ['keep it blue','A blue door','Move it into agentic/goals.md','THE GOAL "paint" IS OPEN','bridgecode/migration.md'])assert.ok(out.includes(text),text);
 await writeFile(path.join(root,'agentic/goals.md'),'# Goals\n\nReviewed through: 1\n\n## Always holds\n\n- #1 "keep it blue"\n\n## Goal: paint\n\nThey will have: A blue door\n\n### Seen working\n\n### Still open\n\n### Next\n');
 await writeFile(path.join(root,'app.txt'),'blue');assert.equal(engine(['save','the door is blue']).status,0);passReviews(engine);assert.equal(engine(['finish','it is blue']).status,0);assert.ok(existsSync(path.join(root,'agentic/done/paint.md')));
});
test('the map goes to the root, a project with its own keeps it, and the way to explore is chosen and changed',async t=>{
 const {root}=await setup(t),opt={project:root,packageRoot:PACKAGE_ROOT};assert.match(await readFile(path.join(root,'MAP.md'),'utf8'),/^---\nname: map/);await uninstallBridgecode(opt);assert.ok(!existsSync(path.join(root,'MAP.md')));
 await writeFile(path.join(root,'MAP.md'),'# My own map\n');const s=await installBridgecode({...opt,explore:'together'});assert.match(formatLifecycleSummary(s),/has its own MAP\.md/);
 assert.equal(await readFile(path.join(root,'MAP.md'),'utf8'),'# My own map\n');assert.match(await readFile(path.join(root,'bridgecode/MAP.md'),'utf8'),/name: map/);assert.equal((await doctorBridgecode(opt)).report.ok,true);
 const {updateBridgecode}=await import('../src/update.mjs'),explore=async()=>JSON.parse(await readFile(path.join(root,'.bridgecode/installation.json'),'utf8')).explore;
 await updateBridgecode(opt);assert.equal(await explore(),'together');await updateBridgecode({...opt,explore:'auto'});assert.equal(await explore(),'auto');await assert.rejects(updateBridgecode({...opt,explore:'maybe'}),/auto or together/);
 await uninstallBridgecode(opt);assert.equal(await readFile(path.join(root,'MAP.md'),'utf8'),'# My own map\n');assert.ok(!existsSync(path.join(root,'bridgecode/MAP.md')));
});

test('reviews carry evidence and context, enforce order, and expire after delivery changes',async t=>{
 const {root,engine,goals,put}=await setup(t);engine(['turn'],'Keep the full owner request');engine(['start','reviewed','the result']);
 await writeFile(path.join(root,'agentic/goals.md'),(await goals()).replace('## Always holds\n','## Always holds\n\n- Never lose this limit\n'));
 assert.match(engine(['review','work','fast']).stderr,/understand comes first/);assert.match(engine(['review','understand','pass','unasked']).stderr,/No review/);
 await writeFile(path.join(root,'app.txt'),'first change');assert.notEqual(engine(['finish','done']).status,0);
 assert.equal(engine(['review','understand','fast']).status,0);let page=await readFile(path.join(root,'.git/bridgecode-review.md'),'utf8');for(const text of ['Keep the full owner request','Never lose this limit','app.txt'])assert.ok(page.includes(text),text);
 assert.equal(engine(['review','understand','fail','missing detail']).status,0);await put('Settled','- detail repaired');assert.equal(engine(['review','understand','fast']).status,0);page=await readFile(path.join(root,'.git/bridgecode-review.md'),'utf8');assert.match(page,/missing detail/);
 assert.equal(engine(['review','understand','fail','still missing']).status,0);assert.match(engine(['review','understand','fast']).stderr,/full/);assert.equal(engine(['review','understand','full','proof of repair']).status,0);page=await readFile(path.join(root,'.git/bridgecode-review.md'),'utf8');assert.match(page,/missing detail[\s\S]*still missing[\s\S]*proof of repair/);
 assert.equal(engine(['review','understand','pass','repaired']).status,0);for(const phase of ['work','lean']){assert.equal(engine(['review',phase,'fast']).status,0);assert.equal(engine(['review',phase,'pass','passed']).status,0);}
 assert.match(engine(['review','deliver','fast']).stderr,/Save first/);assert.equal(engine(['save','works']).status,0);assert.equal(engine(['review','deliver','fast']).status,0);assert.equal(engine(['review','deliver','pass','passed']).status,0);
 await writeFile(path.join(root,'app.txt'),'later change');assert.equal(engine(['save','later works']).status,0);assert.match(engine(['finish','done']).stderr,/deliver.*again/);assert.equal(engine(['review','deliver','full']).status,0);assert.equal(engine(['review','deliver','pass','checked again']).status,0);assert.equal(engine(['finish','done']).status,0);
 const record=await readFile(path.join(root,'agentic/done/reviewed.md'),'utf8');for(const phase of ['understand','work','lean','deliver'])assert.match(record,new RegExp('- '+phase+','));
});
test('a 4.6.11-exp goal without reviews continues, and save and roles remain available',async t=>{
 const {root,engine,put}=await setup(t);engine(['start','old','continue']);const state=path.join(root,'.git/bridgecode-task.json'),old=JSON.parse(await readFile(state,'utf8'));delete old.reviews;await writeFile(state,JSON.stringify(old));
 await put('Next','continue here');await writeFile(path.join(root,'app.txt'),'saved');let r=engine(['save','first line\n\nCo-authored-by: A <a@example.test>']);assert.equal(r.status,0,r.stderr);r=engine(['save','again']);assert.match(r.stdout,/same as at the last save/);assert.match(engine(['where']).stdout,/next review is understand/);assert.match(engine(['finish']).stdout,/next review is understand/);assert.ok(Array.isArray(JSON.parse(engine(['roles']).stdout)));passReviews(engine);assert.equal(engine(['finish','done']).status,0);
});
