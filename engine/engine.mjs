#!/usr/bin/env node
// Bridgecode engine 4.6.12: the continuity of a project. It keeps every message of the owner whole, opens each conversation with what
// still holds, and carries a written goal from one conversation to the next. It records facts (words, dates, versions, what changed on disk);
// whether the work is good is the agent's to judge. How to work is in the policy.
// Node standard library only. Installed as .bridgecode/engine/engine.mjs; run from the repository root.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const VERSION = '4.6.12';
const sha256 = (x) => crypto.createHash('sha256').update(x).digest('hex');
const now = () => new Date().toISOString();
const today = (t) => { const d = t ? new Date(t) : new Date(), two = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; }; // the owner's day, not UTC's
const readText = (p) => { try { return fs.readFileSync(p, 'utf8'); } catch { return null; } };

// Every message is appended whole to one log and never edited. agentic/goals.md is what the agent keeps: the owner's lasting limits, the open
// goal and what waits; its line "Reviewed through: N" says up to which message its limits answer for. agentic/done/ holds the finished goals.
// All of it is private to this computer.
export const GOALS = 'agentic/goals.md', DONE = 'agentic/done';
const OLD = ['agentic/owner.md', 'agentic/task.md']; // the same things in 4.6.10
const START = 9000; // characters a conversation can start with: a host cuts what a hook adds beyond about 10,000
const PAGE = 24000; // characters one command can print before a host cuts them
const CMD = 'node .bridgecode/engine/engine.mjs';
// A message a program wrote (a helper's answer, a finished command), not the owner: never kept as the owner's words
const AUTOMATIC = /^\s*(?:<(?:agent-message|teammate-message|cross-session-message|subagent[-_]notification|task-notification|system-reminder|local-command-stdout|local-command-stderr|local-command-caveat|bash-notification|bash-stdout|bash-stderr|environment_context|turn_aborted)\b|Delegated task \S+ \(.*\) in child thread |Tool loaded\.\s*$)/i;
const PHASES = `The four phases of a goal. Move between them by what you see, and go back when something learned changes the goal. Each ends with one fresh reviewer, which ${CMD} review <phase> fast|full prepares. Do your own part first: use the result, repair what you find. Then choose fast if you would stake everything on it, as you usually can once you have seen it work, and full if a doubt is left that you could not settle yourself.

1. Understand. Read their original words, what agentic/memory.md says of the part they touch, and that part itself. Open bridgecode/pro-engineering.md and settle how to reach the goal: what it depends on most, what must survive, what becomes obsolete and which real use would show it works. Under Settled, write each choice the next conversation will need, with its reason and whose it is. Under Still open, every part of their request, in their words, the later ones too. Before you build: review understand.
2. Make it work. Build the largest part you can hold whole, use it the way they will, compare it with the goal and repair each failure at its cause. Keep what works with save "<what they can now do, as you saw it>". Take a part out of Still open only once it was seen working. When all of it works: review work.
3. Make it lean. What could disappear without anyone missing it, and what serious thing is still missing? Nothing this replaced is left: ways in, commands, files, notes, instructions. Use the parts together if nobody has. Then: review lean.
4. Deliver. finish shows everything they wrote: compare, and repair what falls short. Save, and then: review deliver. Close it with finish "<how it compares, and what is uncertain>".`;
// What each reviewer is asked. Each phase has its own question, so no reviewer repeats the one before.
const QUESTIONS = {
  understand: `Nothing may be built yet. Read the owner's words and the part of the project they touch. Which wish, limit or fact, misread or missed in the account below, would make this approach fail or give them the wrong thing?`,
  work: `Use the result the way the owner will, with a mistake and a second time included. What do they not get, get wrong or lose, among what they had before too?`,
  lean: `The work has just been cleaned up. What did the cleaning break, what is still there that nothing needs, and which serious case does nothing handle?`,
  deliver: `The work is about to be handed over. Compare what is really there with every message of the owner, the earliest included. Which request, limit or statement about the work does not hold?`,
};
const DEPTHS = {
  fast: `Look once, where a serious mistake would most likely be. One decisive observation of the real thing settles it, either way.`,
  full: `Look at all of what was asked. Find what the work takes for granted and try it, go through every part of the request, and follow each thing it accepts to wherever that is used later. Stop when nothing more you could look at would change your answer.`,
};
const BEFORE_CLOSING = `Before closing, move what must outlive this goal: a lasting wish or limit of theirs to "## Always holds", what the product must keep doing and why it is built this way to the files agentic/memory.md names, work that will be done again to a script or a short guide. When only the owner's judgment is missing, close it as "Delivered, awaiting the owner's judgment" and put what they have to decide under "## Later". Correct what this work made false there. Delete what you made in temporary/ only to get here.`;
const GONE = { run: 'Run the command itself, and write in the goal what it showed.', back: `${CMD} where names the last version that worked; bring back its files with git restore --source=<version> -- <files>.` };

function main(argv) {
  const [cmd, ...a] = argv, ROOT = process.cwd();
  const say = (text) => fs.writeSync(1, text + '\n'), die = (msg) => { console.error(msg); process.exit(2); };
  const git = (...args) => { const r = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 }); return r.status === 0 ? r.stdout.replace(/\s+$/, '') : null; };
  const records = (file) => (readText(file) || '').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
  const option = (name) => { const i = a.indexOf(name); return i < 0 ? undefined : a.splice(i, 2)[1]; }, flag = (name) => { const i = a.indexOf(name); return i >= 0 && !!a.splice(i, 1); };
  const early = path.join(ROOT, '.bridgecode', 'words', 'log.jsonl'); // where the words wait while there is no repository, in a folder Git ignores from its first commit
  const gitDir = git('rev-parse', '--path-format=absolute', '--git-common-dir'), ownGit = git('rev-parse', '--absolute-git-dir'), inside = git('rev-parse', '--show-prefix') || ''; // inside: this project's folder within the repository, usually none
  const suffix = inside && '-' + inside.replace(/[^\w]+/g, '-').replace(/-$/, '');
  const log = gitDir ? path.join(gitDir, `bridgecode-words${suffix}.jsonl`) : early; // inside .git: no commit, cleaning or branch can take them
  const first = gitDir && path.basename(gitDir) === '.git' ? path.join(path.dirname(gitDir), inside) : ROOT; // the main checkout: another worktree reads its limits there until it opens a goal of its own
  const words = () => [...(log === early ? [] : records(early)), ...records(log)].filter((l) => l.text).map((l, i) => ({ ...l, n: i + 1 })).filter((l) => !AUTOMATIC.test(l.text)); // numbered first: a reference to a message never moves
  const show = (l) => `#${l.n} [${l.t ? today(l.t) : ''}] ${l.text.trim()}`;
  function past() { // what versions before 4.6.10 kept: each task's log, and the words said outside a task
    const tasks = path.join(ROOT, 'agentic', 'tasks'), logs = fs.existsSync(tasks) ? fs.readdirSync(tasks).map((d) => path.join(tasks, d, 'log.jsonl')) : [];
    const kept = [...logs.flatMap((f) => records(f).filter((l) => l.ev === 'prompt')), ...[path.join(ROOT, '.bridgecode', 'inbox.jsonl'), ...(gitDir ? [path.join(gitDir, 'bridgecode-inbox.jsonl')] : [])].flatMap(records)], seen = new Set();
    return kept.filter((l) => l.text && !AUTOMATIC.test(l.text) && !seen.has(l.t + l.text) && seen.add(l.t + l.text)).sort((x, y) => (x.t < y.t ? -1 : 1));
  }
  function keepPrivate() {
    const ex = path.join(gitDir, 'info', 'exclude'); let t = readText(ex) || ''; const had = t;
    for (const f of [GOALS, DONE + '/', ...OLD]) if (!t.split(/\r?\n/).includes(inside + f)) t = t.replace(/([^\n])$/, '$1\n') + inside + f + '\n';
    if (t !== had) { fs.mkdirSync(path.dirname(ex), { recursive: true }); fs.writeFileSync(ex, t); }
  }

  // ── agentic/goals.md ──
  const goalsFile = path.join(ROOT, GOALS), goalsText = () => readText(goalsFile) ?? readText(path.join(first, GOALS)) ?? '';
  const block = (text, heading) => { // from a heading to the next one of its level or higher
    const lines = text.split(/\r?\n/), level = /^#+/.exec(heading)[0].length, i = lines.findIndex((l) => l.trim() === heading); if (i < 0) return null;
    const rest = lines.slice(i + 1).findIndex((l) => { const m = /^(#{1,6}) /.exec(l); return m && m[1].length <= level; }), end = rest < 0 ? lines.length : i + 1 + rest;
    return { lines, i, end, body: lines.slice(i + 1, end).join('\n').replace(/<!--[\s\S]*?-->/g, '').trim() };
  };
  const goalBlock = (t) => block(goalsText(), `## Goal: ${t.name}`), part = (t, name) => { const g = goalBlock(t); return (g && block(g.body, `### ${name}`)?.body) || ''; };
  const write = (lines) => fs.writeFileSync(goalsFile, lines.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n');

  // ── The open goal: what code can know about it ──
  const stateFile = ownGit && path.join(ownGit, `bridgecode-task${suffix}.json`), closed = gitDir && path.join(gitDir, `bridgecode-tasks${suffix}`); // closed: where 4.6.10 kept the finished ones
  const open = () => { const t = stateFile && readText(stateFile); return t ? JSON.parse(t) : null; }, keep = (t) => fs.writeFileSync(stateFile, JSON.stringify(t, null, 1));
  const need = () => open() || die(`no goal is open. Work that ends in this conversation needs none; otherwise: ${CMD} start <name> "<what they will have at the end>"`);
  const digest = (f) => { try { return sha256(fs.readFileSync(path.join(ROOT, f))); } catch { return null; } };
  const onDisk = () => (spawnSync('git', ['status', '--porcelain', '-z', '--no-renames', '-uall', '--', '.'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 }).stdout || '').split('\0').filter(Boolean).map((l) => l.slice(3)).map((f) => (inside && f.startsWith(inside) ? f.slice(inside.length) : f));
  const ours = () => { try { return new Set(Object.keys(JSON.parse(readText(path.join(ROOT, '.bridgecode/installation.json'))).managedFiles)); } catch { return new Set(); } };
  const mine = (t) => { const tracked = new Set((git('ls-files', '-z', '--', 'agentic') || '').split('\0')), managed = ours(); return onDisk().filter((f) => !(f.startsWith('agentic/') && !f.endsWith('.md') && !tracked.has(f)) && !Object.hasOwn(t.before, f) && ![GOALS, ...OLD].includes(f) && !f.startsWith(DONE + '/') && !managed.has(f) && !/^(?:\.bridgecode|bridgecode|\.claude|\.codex)\//.test(f)); }; // temporary things left in agentic/ are nobody's work; what was changed or staged before the goal is not the goal's, and Bridgecode's files change only by its update
  const touchedBefore = (t) => Object.keys(t.before).filter((f) => digest(f) !== t.before[f]);
  const working = (t) => t.saves.filter((s) => s.works).at(-1);
  const reviewed = (t, phase) => (t.reviews || []).findLast((r) => r.phase === phase && r.result);
  const changedAfter = (t, r) => mine(t).length > 0 || git('diff', '--quiet', r.commit, 'HEAD') === null; // git answers 1, here null, when they differ
  const dueReview = (t) => Object.keys(QUESTIONS).find((p) => { const r = reviewed(t, p); return r?.result !== 'pass' || (p === 'deliver' && changedAfter(t, r)); });
  const reviewLine = (t) => { const p = dueReview(t), r = p && reviewed(t, p); return !p ? 'Every phase has passed its review.' : `The next review is ${p}${r?.result === 'fail' ? `, which failed: ${r.answer.split('\n')[0]}` : r ? ', again, because the work changed after it' : ''}. Ask for it when that phase ends: ${CMD} review ${p} fast|full`; };
  const away = (t) => { const last = t.saves.at(-1); return last && git('merge-base', '--is-ancestor', last.commit, 'HEAD') === null ? `The last saved version is not part of the branch you are on${last.branch ? ` (it was saved on ${last.branch})` : ''}, so the files here may lack it.` : ''; };
  function facts(t) {
    const w = working(t), last = t.saves.at(-1), since = mine(t), head = git('rev-parse', 'HEAD'), at = last?.commit ?? t.base, byHand = head === at ? '' : git('log', '--format=- %s', `${at}..HEAD`) || '', also = touchedBefore(t);
    const line = (name, text) => (text ? [`${name}\n${text}`] : []);
    return [`THE GOAL "${t.name}" IS OPEN. It continues from where ${GOALS} says; the program adds:`, ...line('Another branch', away(t)),
      ...(goalBlock(t) ? [] : [`${GOALS} has no section "## Goal: ${t.name}". ${readText(path.join(ROOT, OLD[1])) ? `It is in ${OLD[1]}, the form of 4.6.10: move it there and delete that file.` : 'Write it again from what the owner wrote.'}`]),
      ...line('Last version that worked', w ? `${w.note} (${today(w.t)}, ${w.commit.slice(0, 10)})` : 'None was saved yet.'),
      ...line('Reviews', reviewLine(t)), ...line('Saved unfinished', last && !last.works ? last.note : ''), ...line('Committed since, without save', byHand),
      ...line('Changed on disk and not saved. Nobody has said whether it works: read it before building on it', [...since.slice(0, 40).map((f) => `- ${f}`), ...(since.length > 40 ? [`- and ${since.length - 40} more: git status`] : [])].join('\n')),
      ...line('Changed before this goal and again since, so save leaves them out', also.map((f) => `- ${f}`).join('\n')), PHASES].join('\n\n');
  }

  function memory() {
    const list = goalsText().trim(), owner = readText(path.join(first, OLD[0]))?.trim(), old = OLD.map((f) => readText(path.join(f === OLD[0] ? first : ROOT, f))?.trim()).filter(Boolean);
    const through = Number(/^Reviewed through: *#?(\d+)/m.exec(list || owner || '')?.[1] || 0), all = words(), t = open(), exposed = git('ls-files', '--', GOALS, DONE, ...OLD);
    const waiting = all.filter((l) => l.n > through), told = all.filter((l) => l.n > through || (t && l.n >= t.from));
    const known = [...(list ? [`WHAT HOLDS AND WHAT IS OPEN (${GOALS}). Each limit holds until the owner changes it.`, list] : []),
      ...(exposed ? [`THE OWNER'S WORDS CAN REACH A COMMIT: Git already tracks ${exposed.split('\n').join(', ')}. Tell them, and with their yes run git rm --cached -- <those files>: the files stay on this computer.`] : []),
      ...(old.length ? [`FROM 4.6.10 (${OLD.join(' and ')}). Move it into ${GOALS}: "## Still holds" becomes "## Always holds", "## Open" becomes "## Later", an open task becomes "## Goal: <name>" with its parts as ### headings. Keep "Reviewed through", and then delete the old files.`, ...old] : []),
      ...(t ? [facts(t)] : []),
      ...(!fs.existsSync(path.join(ROOT, 'agentic/memory.md')) && ['rubric', 'architecture', 'spec'].some((f) => fs.existsSync(path.join(ROOT, 'agentic', f + '.md'))) ? [`This project's lasting memory is in agentic/, in the form of an earlier version, and it still counts: read the part you are about to touch. bridgecode/migration.md says how to move it, when the owner wants that.`] : [])].join('\n\n');
    const messages = told.length ? [`${t ? 'WHAT THE OWNER WROTE, since this goal began or after that list' : through ? 'WHAT THE OWNER WROTE AFTER THAT LIST' : 'WHAT THE OWNER HAS WRITTEN IN THIS PROJECT'}, whole, oldest first. Each limit holds until they change it, and the latest words decide.`, ...told.map(show)].join('\n\n') : '';
    return { known, text: [messages, known].filter(Boolean).join('\n\n'), waiting, last: all.at(-1)?.n ?? 0, due: waiting.length > 0 && list.length + waiting.reduce((n, l) => n + l.text.length + 20, 0) > START };
  }
  const refresh = (m) => `The messages #${m.waiting[0].n} to #${m.last} no longer fit at the start of a conversation. Before you finish, bring ${GOALS} up to date from them: a line "Reviewed through: ${m.last}" near the top, every lasting wish or limit under "## Always holds" and what waits under "## Later", one line each, as - #<message> "<their exact words>", with a short note only where the words need it. Keep the lines that still count and remove what is finished or was changed. Nothing is lost: ${CMD} where "<words>" searches every message.`;
  const pages = (text, n, again) => { const last = Math.max(1, Math.ceil(text.length / PAGE)); if (!(n >= 1 && n <= last)) die(`there are ${last} page(s)`); console.log(`${text.slice((n - 1) * PAGE, n * PAGE)}${n < last ? `\n\nPage ${n} of ${last}. Continue: ${CMD} ${again} ${n + 1}` : ''}`); };

  function commit(t, note, extra) { // keeps the goal's own changes as one version, whatever else is staged or changed
    const files = mine(t);
    if (files.length) {
      const hooks = git('rev-parse', '--path-format=absolute', '--git-path', 'hooks'), checks = ['pre-commit', 'commit-msg'].some((h) => hooks && fs.existsSync(path.join(hooks, h)));
      if (checks) say(`Saving ${files.length} file(s), from ${new Date().toTimeString().slice(0, 5)}. This project runs its own checks on every save: it may take long and say nothing meanwhile.`);
      const index = git('rev-parse', '--path-format=absolute', '--git-path', 'index'), was = fs.readFileSync(index); // a commit that is refused leaves the index as it was
      const known = new Set((git('ls-files', '-z') || '').split('\0')), at = (f) => `:(top,literal)${inside}${f}`, feed = (list, ...args) => { const r = spawnSync('git', [...args, '--pathspec-from-file=-', '--pathspec-file-nul'], { cwd: ROOT, encoding: 'utf8', input: list.join('\0') }); if (r.status !== 0) { fs.writeFileSync(index, was); die(`Nothing was saved. git ${args[0]}: ${(r.stderr || r.stdout || '').trim()}`); } };
      const toAdd = files.filter((f) => known.has(f) || digest(f)); if (toAdd.length) feed(toAdd.map(at), 'add', '-A'); // a removal already staged has nothing to add
      feed(files.map(at), 'commit', '-q', '-m', note);
    }
    const plain = note.split(/\r?\n/).filter((l) => !/^[\w-]+-by: /i.test(l)).join(' ').replace(/\s+/g, ' ').trim(); // authors belong to the version, not to what works
    t.saves.push({ t: now(), commit: git('rev-parse', 'HEAD'), branch: git('branch', '--show-current') || '', note: plain, ...extra }); keep(t); return { files, plain };
  }

  const COMMANDS = {
    turn() { // the hook: keep the message, whole; say what this moment needs
      let input = ''; try { input = fs.readFileSync(0, 'utf8'); } catch { /* no message */ }
      if (AUTOMATIC.test(input)) return console.log('automatic');
      if (input.trim()) {
        fs.mkdirSync(path.dirname(log), { recursive: true }); if (log === early) fs.writeFileSync(path.join(path.dirname(early), '.gitignore'), '*\n');
        if (log !== early && fs.existsSync(early)) { fs.writeFileSync(log, (readText(early) || '') + (readText(log) || '')); fs.rmSync(path.dirname(early), { recursive: true }); }
        fs.appendFileSync(log, JSON.stringify({ t: now(), session: process.env.BRIDGECODE_SESSION || '', text: input }) + '\n');
        if (gitDir) keepPrivate();
      }
      const m = memory(), t = open(), next = t && part(t, 'Next');
      console.log([...(t ? [`The goal "${t.name}" is open.${next ? ` Next: ${next}` : ''} Keep it true in ${GOALS} as you work; ${CMD} where shows where it stands. ${reviewLine(t)}`] : []),
        ...(goalsText() ? [`This is the owner's message #${m.last}. If it answers or changes a line of ${GOALS}, correct that line first.`] : []), ...(m.due ? [refresh(m)] : [])].join('\n\n'));
    },
    begin() { // the hook, when a conversation starts and after compaction
      const m = memory(), old = past().length, note = old ? `${old} earlier message(s) of the owner are in the records of an earlier version: ${CMD} where "<words>".` : '';
      const all = [m.text, note].filter(Boolean).join('\n\n'); if (all.length <= START) return console.log(all);
      const rest = [`The owner's messages do not all fit here. Read them before you decide anything: ${CMD} where`, m.due ? refresh(m) : '', note].filter(Boolean).join('\n\n'), room = START - rest.length - 200;
      console.log([rest, m.known.length > room ? m.known.slice(0, room) + '…' : m.known].filter(Boolean).join('\n\n'));
    },
    start() {
      const from = Number(option('--from')) || undefined, [name, ...words_] = a, goal = words_.join(' ').trim(), t0 = open(); if (t0) die(`The goal "${t0.name}" is still open, so no other was opened. Continue it, close it with finish, or write the new one under "## Later" in ${GOALS}.`);
      if (!name || !goal) die(`${CMD} start <name> "<what they will have at the end>"`);
      if (!/^[^\s\\/:*?"<>|.][^\s\\/:*?"<>|]{0,59}$/.test(name) || name.endsWith('.')) die(`"${name}" cannot be the name: it also names a file, so it has no spaces, slashes or any of : * ? " < > |, does not begin or end with a dot, and has at most 60 characters.`);
      if (!gitDir || !git('rev-parse', 'HEAD')) die('A goal needs a Git repository with a first version: git init, commit what is here, and start again.');
      keepPrivate(); fs.mkdirSync(path.dirname(goalsFile), { recursive: true });
      const before = Object.fromEntries(onDisk().filter((f) => f !== GOALS).map((f) => [f, digest(f)]));
      const base = (readText(goalsFile) ?? readText(path.join(first, GOALS))?.replace(/^## Goal: [\s\S]*?(?=^## |$(?![\s\S]))/gm, '') ?? '# Goals\n\nReviewed through: 0\n\n## Always holds\n\n<!-- - #<message> "<their exact words>" : a wish or limit that outlives this goal -->\n\n## Later\n').split(/\r?\n/);
      const section = [`## Goal: ${name}`, '', `They will have: ${goal}`, '', '### Settled', '', `<!-- - <choice>: <why> (the owner's, with its message number, or mine) -->`, '', '### Seen working', '', '### Still open', '', `<!-- - <each part of the request not yet seen working, in the owner's words> -->`, '', '### Next', '', '<!-- the next thing to do, for someone who was not here -->', ''];
      const later = base.findIndex((l) => l.trim() === '## Later'); base.splice(later < 0 ? base.length : later, 0, ...(later < 0 ? ['', ...section] : section)); write(base);
      const t = { name, goal, t: now(), from: from || words().at(-1)?.n || 1, base: git('rev-parse', 'HEAD'), before, saves: [] }; keep(t);
      console.log(`The goal "${name}" is open in ${GOALS}. Every new conversation begins with it and with the owner's messages from #${t.from} on${from ? '' : ' (--from <number> when the request began earlier)'}.\n\n${PHASES}`);
    },
    where() { // everything the next step needs, or a search
      const q = a.join(' ').trim(); if (!q || /^\d+$/.test(q)) return pages(memory().text || 'The owner has written nothing here yet.', Number(q || 1), 'where');
      let re; try { re = new RegExp(q, 'i'); } catch { re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'); }
      const done = [closed, path.join(first, DONE), ...(first === ROOT ? [] : [path.join(ROOT, DONE)])].filter((d) => d && fs.existsSync(d)).flatMap((d) => fs.readdirSync(d).filter((f) => f.endsWith('.md') && f !== 'index.md').map((f) => ({ n: `finished goal ${f}`, t: '', text: readText(path.join(d, f)) })));
      const hits = [...done, ...past().map((l) => ({ ...l, n: 'earlier' })), ...words()].filter((l) => re.test(l.text)), out = []; let size = 0;
      for (const l of hits.reverse()) { const line = show(l); if (out.length && size + line.length > PAGE) break; out.unshift(line); size += line.length; }
      const cutLine = out.length === 1 && size > PAGE ? out[0].slice(0, PAGE) + '…' : null;
      console.log(cutLine ?? ([...(out.length < hits.length ? [`${hits.length} records match; the latest ${out.length} follow. More exact words show the others.`] : []), ...out].join('\n\n') || 'nothing matches'));
    },
    save() {
      const t = need(), unfinished = flag('--unfinished'), note = a.join(' ').trim(); if (!note) die(`${CMD} save "<what they can now do, as you saw it>", with --unfinished for work that does not work yet`);
      if (away(t) && !mine(t).length) die(`There is nothing new to save here. ${away(t)}`);
      const { files, plain } = commit(t, note, { works: !unfinished }), also = touchedBefore(t);
      if (!unfinished && readText(goalsFile)) { const g = goalBlock(t), at = g && g.lines.findIndex((l, i) => i > g.i && i < g.end && l.trim() === '### Seen working'); if (at > 0) { let to = at + 1; while (to < g.end && !/^#/.test(g.lines[to])) to++; while (!g.lines[to - 1].trim()) to--; g.lines.splice(to, 0, ...(to === at + 1 ? [''] : []), `- ${today()} ${plain}`, ...(g.lines[to]?.trim() ? [''] : [])); write(g.lines); } }
      const rest = part(t, 'Still open'), next = part(t, 'Next'), same = next && next === t.next; t.next = next; keep(t);
      console.log([files.length ? `Saved, with ${files.length} file(s):\n${files.slice(0, 60).map((f) => `- ${f}`).join('\n')}` : 'Saved as it is: no new changes.', ...(also.length ? [`Left out, because they were already changed before this goal: ${also.join(', ')}. Commit your part of them yourself.`] : []),
        `${GOALS} still says the following. Correct now what this made false.\n\nStill open\n${rest || '(nothing)'}\n\nNext\n${next || '(nothing)'}${same ? '\n(the same as at the last save: is it still what comes next?)' : ''}\n\n${reviewLine(t)}`].join('\n\n'));
    },
    review() { // one fresh agent for each phase: prepared here, started by the host, its answer recorded as it was reported
      const t = need(), [phase, what, ...rest] = a, text = rest.join(' ').trim(), phases = Object.keys(QUESTIONS), use = `${CMD} review ${phases.join('|')} fast|full, and then ${CMD} review <phase> pass|fail "<its answer>"`;
      if (!Object.hasOwn(QUESTIONS, phase || '') || !['fast', 'full', 'pass', 'fail'].includes(what)) die(use);
      const all = (t.reviews ||= []), before = phases.slice(0, phases.indexOf(phase)).find((p) => reviewed(t, p)?.result !== 'pass'), asked = all.at(-1);
      if (before) die(`The review of ${before} comes first: what ${phase} builds on has not been looked at. ${CMD} review ${before} fast|full`);
      if (what === 'pass' || what === 'fail') {
        if (!asked || asked.phase !== phase || asked.result) die(`No review of ${phase} is waiting for an answer. Ask for it first: ${CMD} review ${phase} fast|full`);
        if (!text) die(`Record what the reviewer answered: ${CMD} review ${phase} ${what} "<its answer>"`);
        Object.assign(asked, { result: what, answer: text, answered: now() }); keep(t);
        return console.log(what === 'pass' ? `Recorded. ${reviewLine(t)}` : `Recorded. See the failure yourself and repair it at its cause. Look for the same cause elsewhere and use the result again before you ask for another review, so that one is enough. When you can show that the reviewer is wrong, ask for a full one and give it your evidence: ${CMD} review ${phase} full "<evidence>". Only when neither settles it, ask the owner, and record what they decide with the number of their message.`);
      }
      const fails = all.slice(all.findLastIndex((r) => r.phase === phase && r.result === 'pass') + 1).filter((r) => r.phase === phase && r.result === 'fail');
      if (what === 'fast' && fails.length > 1) die(`${phase} has failed ${fails.length} times, so a fast look is not enough: ${CMD} review ${phase} full`);
      if (phase === 'deliver' && mine(t).length) die(`Changed and not saved: ${mine(t).join(', ')}. Save first, so what is reviewed is what they receive.`);
      const last = phases.slice(0, phases.indexOf(phase)).map((p) => reviewed(t, p)).at(-1), file = path.join(ownGit, `bridgecode-review${suffix}.md`), changed = [...new Set([...(git('diff', '--name-only', '--relative', t.base, 'HEAD', '--', '.') || '').split('\n').filter(Boolean), ...mine(t)])];
      fs.writeFileSync(file, [`# A fresh look at "${t.name}": ${phase}`, `You did not do this work, and nobody has told you it is good. Try to show that it falls short. This page is your whole task: read and use anything in the project at ${ROOT}, change nothing in it, and start no other agent or review. What you need to try goes in a copy or a temporary folder.`,
        `## The question\n\n${QUESTIONS[phase]}\n\n${DEPTHS[what]}`, `## What the owner wrote, whole, the latest deciding\n\n${words().filter((l) => l.n >= t.from).map(show).join('\n\n')}`,
        ...(block(goalsText(), '## Always holds')?.body ? [`## What they asked before that still holds\n\n${block(goalsText(), '## Always holds').body}`] : []),
        `## The account of whoever did the work. It is a claim, not evidence\n\n${goalBlock(t)?.body || t.goal}`,
        `## What changed since the goal began\n\n${changed.slice(0, 80).map((f) => `- ${f}`).join('\n') || 'Nothing yet.'}${changed.length > 80 ? `\n- and ${changed.length - 80} more` : ''}\n\nThe project before it: ${t.base.slice(0, 10)}.${last ? ` What ${last.phase} was reviewed on: ${last.commit.slice(0, 10)}.` : ''}`,
        ...(fails.length ? [`## What failed before. See whether it is really repaired\n\n${fails.map((r) => `- ${r.answer}`).join('\n')}`] : []), ...(text ? [`## What whoever did the work answers to that. Check it, do not take it\n\n${text}`] : []),
        `## Your answer\n\nThe first line is \`pass\` or \`fail\`. Then, in a few lines: what you saw that settles it, and what you could not look at. Fail only for something this owner would lose, be told wrongly or refuse while using it as they said they will, with the slips and accidents of a normal day, and say how to see it. What could only happen to someone else, at another scale or if you force it, is not a failure, and neither is what you would merely do otherwise: mention it in a line, or leave it out.`].join('\n\n') + '\n');
      if (asked && !asked.result) all.pop(); all.push({ phase, depth: what, t: now(), commit: git('rev-parse', 'HEAD') }); keep(t);
      console.log(`Start one fresh agent, without this conversation and on your own model unless the owner chose another for the reviewer. Tell it only this:\n\nRead ${file} and do what it says.\n\nWait for its answer and record it as it came: ${CMD} review ${phase} pass|fail "<its answer>". When no agent can be started here, tell the owner and leave the goal open: your own opinion is never recorded as a review.`);
    },
    roles() { console.log(JSON.stringify([{ name: 'main', purpose: 'understands, builds, repairs and answers the owner' }, { name: 'reviewer', purpose: 'looks at one phase of a goal with fresh eyes and answers pass or fail', model: 'the same as main, unless the owner chose another', startedBy: 'review <phase> fast|full' }], null, 1)); },
    finish() {
      const t = need(), how = a.join(' ').trim(), rest = part(t, 'Still open'), left = mine(t);
      if (!how) return pages([`Compare the result with everything they wrote, the earliest included. What falls short goes under Still open.`, ...words().filter((l) => l.n >= t.from).map(show), ...(rest ? [`STILL OPEN\n${rest}`] : []), reviewLine(t), BEFORE_CLOSING, `When it compares well: ${CMD} finish "<how it compares, and what is uncertain>"`].join('\n\n'), 1, 'where');
      if (rest) die(`Still open:\n${rest}\nFinish it, or move out of the goal what the owner no longer wants or wants later.`);
      if (left.length) die(`Changed and not saved: ${left.join(', ')}. Save first.`);
      if (dueReview(t)) die(`The goal stays open. ${reviewLine(t)}`);
      const g = goalBlock(t), dir = path.join(ROOT, DONE); fs.mkdirSync(dir, { recursive: true }); let file = `${t.name}.md`; for (let i = 2; fs.existsSync(path.join(dir, file)) || file.toLowerCase() === 'index.md'; i++) file = `${t.name}-${i}.md`;
      fs.writeFileSync(path.join(dir, file), `# ${t.name}\n\nFinished ${today()}. The owner's messages from #${t.from} to #${words().at(-1)?.n ?? t.from}.\n\n${(g?.body || `They will have: ${t.goal}`).replace(/^### (?:Still open|Next)[ \t]*$[\s\S]*?(?=^### |$(?![\s\S]))/gm, '').replace(/^### /gm, '## ').trim()}\n\n## How it compares\n\n${how}\n\n## Reviews\n\n${Object.keys(QUESTIONS).map((p) => { const r = reviewed(t, p); return `- ${p}, ${r.depth}${(t.reviews.filter((x) => x.phase === p && x.result === 'fail').length || '') && ', after a failure that was repaired'}: ${r.answer.replace(/\s+/g, ' ')}`; }).join('\n')}\n\n## Versions\n\n${t.saves.map((s) => `- ${today(s.t)} ${s.commit.slice(0, 10)} ${s.note}`).join('\n') || '- none'}\n`);
      const index = path.join(dir, 'index.md'), cell = (s) => s.replace(/\s+/g, ' ').replace(/\|/g, '\\|'); fs.writeFileSync(index, `${(readText(index) ?? '# Done\n\n| Finished | What they have | Record |\n| --- | --- | --- |').trimEnd()}\n| ${today()} | ${cell(t.goal)} | [${t.name}](<${file}>) |\n`);
      if (g && readText(goalsFile)) { g.lines.splice(g.i, g.end - g.i); write(g.lines); } fs.rmSync(stateFile);
      console.log(`The goal is closed and kept in ${DONE}/${file}; where "<words>" finds it. Tell the owner.`);
    },
    help() { console.log([`Bridgecode ${VERSION}`, '', 'For work that continues in another conversation:',
      `  start <name> "<goal>"     opens a goal in ${GOALS} and shows its four phases`, `  where                     what holds, the open goal, what changed since it was saved`, `  where "<words>"           searches everything the owner ever wrote here, and the finished goals`,
      `  save "<what works>"       keeps this version and writes it in the goal; --unfinished when it does not work yet. Lines after the first, such as Co-authored-by, stay with the version`,
      `  review <phase> fast|full  prepares a fresh reviewer for understand, work, lean or deliver; review <phase> pass|fail "<its answer>" records it`,
      `  finish                    compares with everything they wrote; finish "<how it compares>" closes it into ${DONE}/, once the four reviews passed`, `  roles                     the agents it works with, for programs`, '', `Each begins with ${CMD}.`].join('\n')); },
  };
  if (cmd && GONE[cmd]) die(`${cmd} is no longer a command. ${GONE[cmd]}`);
  if (cmd && !Object.hasOwn(COMMANDS, cmd)) die(`${cmd} is not a command of ${VERSION}: ${CMD} help`);
  COMMANDS[cmd || 'help']();
}

const self = fileURLToPath(import.meta.url), invoked = process.argv[1] ? path.resolve(process.argv[1]) : '';
const same = (x, y) => { try { const r = (p) => fs.realpathSync.native(p); return process.platform === 'win32' ? r(x).toLowerCase() === r(y).toLowerCase() : r(x) === r(y); } catch { return false; } };
if (invoked && same(invoked, self)) main(process.argv.slice(2));
