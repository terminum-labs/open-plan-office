/* An own copy of a project for somebody: a git worktree on a branch of its own, so that several can work on one project
   without writing over each other. Three rules: the merge is made off to the side, and the project only moves on to it in one
   step that git takes or refuses, and nothing here ever repairs or writes over a file of yours; what git refuses is never forced; and when anything about a
   copy is unclear, it is kept. */
import { execFile, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { lstat, mkdir, mkdtemp, open, readdir, readFile, readlink, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

/* who you are and how you reach a server may come along; which project is meant may not */
const ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_') || /^GIT_(AUTHOR_|COMMITTER_|LFS_|SSH|ASKPASS$|CONFIG_(GLOBAL|SYSTEM)$|EXEC_PATH$)/.test(k)));
/* a project can name programs for git to run by the way, such as one that watches for changes. Looking at a project never starts them, nor fetches anything, and its hooks never run from here */
const FLAGS = ['-c', 'core.quotepath=false', '-c', 'color.ui=false', '-c', 'core.fsmonitor=false', '-c', 'safe.bareRepository=explicit', '-c', 'core.hooksPath=/dev/null'], QUIET = [...FLAGS, '--no-optional-locks'], env = (more) => ({ ...ENV, GIT_TERMINAL_PROMPT: '0', GIT_EDITOR: 'true', LC_ALL: 'C', ...more });
const git = (cwd, ...args) => ask(cwd, args), ask = (cwd, args, more) =>
  new Promise((ok) => {
    if (args[0] === 'diff') args = ['diff', '--no-ext-diff', '--no-textconv', ...args.slice(1)];
    const p = execFile('git', [...QUIET, ...args], { cwd, timeout: 60000, maxBuffer: 6.4e7, env: env({ GIT_NO_LAZY_FETCH: '1', GIT_ALLOW_PROTOCOL: '', ...more }) }, (e, out, err) =>
      ok({ ok: !e, code: e ? e.code : 0, out: String(out).replace(/\n$/, ''), err: String(err || e?.message || '').trim() }));
    p.stdin?.end();
  });
/* For what writes, may fetch large files. Cutting that off halfway would do harm, so it has no time
   limit, and it stands on its own: if the office is closed in the middle of it, it still finishes. */
const alone = async (cwd, args, more) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'open-plan-')), [o, e] = await Promise.all(['out', 'err'].map((f) => open(path.join(dir, f), 'w', 0o600)));
  const code = await new Promise((ok) => {
    const p = spawn('git', [...FLAGS, ...args], { cwd, detached: true, stdio: ['ignore', o.fd, e.fd], env: env(more) });
    p.on('error', () => ok(-1)).on('exit', (c) => ok(c ?? -1));
  });
  await Promise.all([o.close(), e.close()]);
  const [raw, err] = await Promise.all(['out', 'err'].map((f) => readFile(path.join(dir, f))));
  await rm(dir, { recursive: true, force: true });
  return { ok: !code, code, raw, out: String(raw).replace(/\n$/, ''), err: String(err).trim() };
};
const slow = (cwd, ...args) => alone(cwd, args);
const why = (r) => {
  const L = (r.err || r.out).split('\n').filter((l) => l.trim() && !/^(hint|Preparing|Aborting)/i.test(l)), k = L.findIndex((l) => /^(fatal|error): /i.test(l));
  return (k < 0 ? L.slice(-4) : L.slice(k, k + 3)).join(' ').replace(/^(fatal|error): /i, '').slice(0, 300) || 'it gave no reason';
};
/* an answer that has to be there: a failure never counts as "nothing" */
const must = async (cwd, ...args) => {
  const r = await git(cwd, ...args);
  if (!r.ok) throw new Error('git couldn’t answer: ' + why(r));
  return r.out;
};
const names = (t) => t.split('\0').filter(Boolean), few = (L) => L.slice(0, 3).join(', ') + (L.length > 3 ? ` and ${L.length - 3} more` : '');
const quoted = (f) => /^[\w./-]+$/.test(f) ? f : `'${f.replace(/'/g, `'\\''`)}'`;
const files = async (cwd, ...args) => names(await must(cwd, ...args)), has = async (cwd, ref) => (await git(cwd, 'rev-parse', '--verify', '--quiet', ref)).ok;
const at = (p) => lstat(p).catch(() => null), real = (p) => realpath(p).catch(() => p);
const within = async (cwd, a, b) => (await git(cwd, 'merge-base', '--is-ancestor', a, b)).ok;

/* one thing at a time for each project, also for several people in it */
const lines = new Map();
const inTurn = async (dir, f) => {
  const r = await git(dir, 'rev-parse', '--path-format=absolute', '--git-common-dir'), k = r.ok ? await real(r.out) : dir, was = lines.get(k) || Promise.resolve();
  const now = was.then(f, f);
  lines.set(k, now.catch(() => {}));
  return now;
};
/* trying a merge out without touching anything came with 2.38 */
let isNew;
const fresh = () => isNew ??= git('/', '--version').then((v) => {
  const [a, b] = (/(\d+)\.(\d+)/.exec(v.out) || [0, 0, 0]).slice(1).map(Number);
  return a > 2 || a === 2 && b > 37;
});
/** Is this folder part of a git project? git itself is only asked where there is one. */
export async function repo(dir) {
  let up = dir;
  while (!existsSync(path.join(up, '.git'))) {
    if (path.dirname(up) === up) return null;
    up = path.dirname(up);
  }
  const top = await git(dir, 'rev-parse', '--show-toplevel');
  if (!top.ok || !await fresh()) return null;
  /* You have only pointed at this folder, and may not know what is in it. Filters it brings along are programs too, so they are switched off for this look */
  const own = new Set((await Promise.all(['--local', '--worktree'].map((k) => git(dir, 'config', k, '--includes', '--name-only', '-z', '--list')))).flatMap((r) => names(r.out)).map((k) => /^filter\.([\s\S]*)\.[^.]+$/i.exec(k)?.[1]).filter(Boolean)), off = {};
  let n = 0;
  for (const f of own) for (const [k, v] of [['clean', ''], ['smudge', ''], ['process', ''], ['required', 'false']]) off['GIT_CONFIG_KEY_' + n] = `filter.${f}.${k}`, off['GIT_CONFIG_VALUE_' + n++] = v;
  if (n) off.GIT_CONFIG_COUNT = String(n);
  const [sub, head, on, st] = await Promise.all([git(dir, 'rev-parse', '--show-prefix'), git(dir, 'rev-parse', '--verify', 'HEAD'), git(dir, 'branch', '--show-current'), ask(dir, ['status', '--porcelain', '-z', '--ignore-submodules=all'], off)]);
  return { top: top.out, name: path.basename(top.out), sub: sub.out, empty: !head.ok, branch: on.out, open: names(st.out).length };
}
/** Makes the copy, from the last commit. */
export async function make(dir, who, root) {
  const r = await repo(dir);
  if (!r) throw new Error('That folder isn’t a git project, so there is nothing to copy from.');
  if (r.empty) throw new Error('This project has no commit yet. Make a first one, or switch “Own copy” off.');
  const slug = who.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'agent';
  await mkdir(root, { recursive: true, mode: 0o700 });
  return inTurn(r.top, async () => {
    const base = await must(r.top, 'rev-parse', 'HEAD'), pre = await has(r.top, 'refs/heads/open-plan') ? 'open-plan-' : 'open-plan/';
    for (let n = 1; n < 200; n++) {
      const end = n > 1 ? `${slug}-${n}` : slug, branch = pre + end, to = path.join(root, `${r.name}-${end}`);
      if (await at(to) || await has(r.top, 'refs/heads/' + branch)) continue;
      const w = await slow(r.top, 'worktree', 'add', '-b', branch, to, base), c = { from: r.top, name: r.name, at: to, branch, base, n: 0, brought: false, main: (await lstat(path.join(r.top, '.git'))).isDirectory() };
      /* a hook of yours may complain after the copy has been made: what counts is whether it is there */
      if (!w.ok && await own(c).then(() => false, () => true)) throw new Error('git couldn’t make the copy: ' + why(w));
      const cwd = path.join(to, r.sub);
      return { cwd: existsSync(cwd) ? cwd : to, copy: c };
    }
    throw new Error('There are too many copies of this project already.');
  });
}
/* Is this still their own copy, on its own branch? They can use git in there, and may have moved on. */
async function own(c) {
  if (!existsSync(c.at)) throw new Error('The copy isn’t there any more. What was committed in it is on the branch ' + c.branch + '.');
  if (!existsSync(c.from)) {
    /* moved: once git knows the way again, so do we */
    const now = c.main && /^worktree (.+)$/m.exec((await git(c.at, 'worktree', 'list', '--porcelain')).out)?.[1];
    if (!now || !existsSync(now)) throw new Error(`The project isn’t where it was: ${c.from}. Move it back${c.main ? `, or run “git worktree repair ${quoted(c.at)}” in the folder where it is now` : ''}, then try again. Nothing was changed.`);
    c.from = now;
    c.name = path.basename(now);
  }
  const [top, a, b] = await Promise.all([git(c.at, 'rev-parse', '--show-toplevel'), git(c.at, 'rev-parse', '--path-format=absolute', '--git-common-dir'), git(c.from, 'rev-parse', '--path-format=absolute', '--git-common-dir')]);
  if (!top.ok || await real(top.out) !== await real(c.at) || !a.ok || !b.ok || await real(a.out) !== await real(b.out)) throw new Error(`The copy at ${c.at} no longer belongs to ${c.name}. Nothing was changed.`);
  const on = await must(c.at, 'branch', '--show-current');
  if (on !== c.branch) throw new Error(`The copy is on ${on ? 'the branch ' + on : 'no branch'} now, instead of ${c.branch}. Ask them to put their work back on ${c.branch}, then try again. Nothing was changed.`);
}
/* what they share with the project: the commit both have in common */
const common = async (c) => {
  const r = await git(c.from, 'merge-base', 'HEAD', 'refs/heads/' + c.branch);
  if (!r.ok) throw new Error(`${c.name} and this copy have no history in common any more, so git can’t put them together. The work is still in ${c.at}. Nothing was changed.`);
  return r.out;
};
/** How many files are different from the project, saved or not. Nothing if git can't say. */
export async function changed(c) {
  try {
    const base = await common(c);
    return new Set([...await files(c.at, 'diff', '--name-only', '-z', base), ...await files(c.at, 'ls-files', '-z', '--others', '--exclude-standard')]).size;
  } catch {
    return null;
  }
}
/* Files in a folder that would be written over. git protects what it knows and what is new, but not what it was told to
   ignore: an .env, a database, a folder of results. */
async function inTheWay(dir, tree) {
  const [add, del] = await Promise.all(['A', 'D'].map((k) => files(dir, 'diff', '--name-only', '--no-renames', '--diff-filter=' + k, '-z', 'HEAD', tree))), L = new Set(), low = new Set(del.map((f) => f.toLowerCase()));
  /* a folder counts only if something in it isn't going anyway */
  const goes = async (f) => {
    for (const e of await readdir(path.join(dir, f), { withFileTypes: true })) if (!(e.isDirectory() ? await goes(path.join(f, e.name)) : low.has(path.join(f, e.name).toLowerCase()))) return false;
    return true;
  };
  next: for (const f of add) {
    const ups = [];
    for (let up = path.dirname(f); up !== '.'; up = path.dirname(up)) ups.unshift(up);
    for (const up of ups) {
      const u = await at(path.join(dir, up));
      if (!u || u.isDirectory()) continue;
      if (!low.has(up.toLowerCase())) L.add(up);
      continue next;
    }
    const s = await at(path.join(dir, f));
    if (s && !(s.isDirectory() ? await goes(f) : low.has(f.toLowerCase()))) L.add(f);
  }
  return [...L];
}
/* a project inside the project is only a pointer to git: its files would not come along */
async function nested(c, base) {
  const raw = names(await must(c.at, 'diff', '--raw', '--ignore-submodules=untracked', '--no-renames', '--no-abbrev', '-z', base)), L = [];
  raw.forEach((l, i) => /^:\d+ 160000 /.test(l) && L.push(raw[i + 1]));
  /* what came from the project itself while they sorted something out is no news to it */
  if (c.met && L.length) {
    const same = names(await must(c.at, 'diff', '--raw', '--ignore-submodules=untracked', '--no-renames', '--no-abbrev', '-z', c.met)), other = new Set(same.filter((_, i) => i && /^:\d+ 160000 /.test(same[i - 1])));
    L.splice(0, L.length, ...L.filter((f) => other.has(f)));
  }
  return [...L, ...(await files(c.at, 'ls-files', '-z', '--others', '--exclude-standard')).filter((f) => f.endsWith('/'))];
}
const FROM = '.from-project', MARK = /^(<{7,}|>{7,}) /gm;
const marks = (t) => { const m = t.match(MARK) || []; return m.some((x) => x[0] === '<') && m.some((x) => x[0] === '>') ? m.length : 0; };
/* What still has two versions: marker lines that weren't there before, or the other version still lying next to it. Read from
   the files themselves, because git leaves out what a project calls binary, such as lock files. */
async function twoVersions(c, base) {
  const L = [...new Set([...await files(c.at, 'diff', '--name-only', '--no-renames', '-z', base), ...await files(c.at, 'ls-files', '-z', '--others', '--exclude-standard')])], marked = [], plain = new Set();
  for (const f of L) {
    if (f.endsWith(FROM)) {
      if (await at(path.join(c.at, f))) plain.add(f.slice(0, -FROM.length));
      continue;
    }
    if (!(await at(path.join(c.at, f)))?.isFile()) continue;
    /* where they were told about markers, a single one left over is enough */
    const t = await readFile(path.join(c.at, f), 'latin1'), count = (c.marked || []).includes(f) ? (x) => (x.match(MARK) || []).length : marks, n = count(t);
    if (!n) continue;
    if (c.met && t.includes('>>>>>>> ' + c.met)) {
      marked.push(f);
      continue;
    }
    const before = await Promise.all([base, c.met].filter(Boolean).map((x) => git(c.at, 'show', `${x}:${f}`)));
    if (n > Math.max(0, ...before.map((x) => x.ok ? count(x.out) : 0))) marked.push(f);
  }
  for (const f of c.both || []) if (await at(path.join(c.at, f + FROM))) plain.add(f);
  return { marked, plain: [...plain] };
}
const merging = async (c) => { const m = await git(c.at, 'rev-parse', '--verify', '--quiet', 'MERGE_HEAD'); return m.ok ? m.out : ''; };
/* Whether the project has checks of its own that git would run when work is saved. The office never runs them: they, or whatever they call, may be
   what was just changed, and would run on your computer before you had seen it. You are told instead */
async function checks(c) {
  const set = (await git(c.from, 'config', '--get-all', 'core.hooksPath')).out.split('\n').slice(0, -1).at(-1), dir = set ? path.resolve(c.from, set.replace(/^~(?=\/)/, process.env.HOME || '~')) : path.resolve(c.from, (await must(c.from, 'rev-parse', '--git-common-dir')), 'hooks');
  return (await readdir(dir).catch(() => [])).some((f) => /^(pre-commit|commit-msg|prepare-commit-msg|post-commit|pre-merge-commit|post-merge)$/.test(f));
}
/* everything they did goes into a commit on their branch */
async function save(c, base, title) {
  const inner = await nested(c, base);
  if (inner.length) throw new Error(`There is another git project inside the copy, and its files wouldn’t come along: ${few(inner)}. Ask them to remove its own git folder or to put it somewhere else. If it belongs to the project, “git submodule update” in the copy brings it up to date. Nothing was changed.`);
  const add = await slow(c.at, 'add', '-A', '--sparse');
  if (!add.ok) throw new Error('git couldn’t save the work: ' + why(add));
  if ((await git(c.at, 'diff', '--cached', '--quiet')).code || await merging(c)) {
    const s = await slow(c.at, 'commit', '--no-edit', '-m', title);
    if (!s.ok) throw new Error(`git couldn’t save the work: ${why(s)}. If a check of the project refused it, ask them to put that right and to commit it themselves. If the project’s packages aren’t installed in the copy yet, ask them to do that first.`);
  }
}
/* what lies there for each of these files, to tell afterwards whether anything has changed */
const traces = (dir, L) => Promise.all(L.map(async (f) => {
  const s = await at(path.join(dir, f));
  return !s ? '' : s.isDirectory() ? 'folder' : [s.ino, s.mtimeMs, s.size, s.mode].join();
}));
/** Saves the work in the copy and merges it into the project. Where both changed the same lines, the project stays as it was.
    `all` names the branch that may also get commits the copy started from. */
export const bringIn = (c, title, all) => inTurn(c.from, async () => {
  await own(c);
  const P = c.from, busy = (await Promise.all(['MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD'].map((h) => has(P, h)))).some(Boolean);
  if (busy || (await files(P, 'diff', '--name-only', '--diff-filter=U', '-z')).length) throw new Error(`${c.name} is in the middle of a merge. Finish that first. Nothing was changed.`);
  const into = await must(P, 'branch', '--show-current');
  if (!into) throw new Error(`${c.name} isn’t on a branch right now. Switch to the branch the work should go to, then try again. Nothing was changed.`);
  await right(c);
  const base = await common(c);
  /* otherwise the commits the copy started from would come along without a word */
  const from = [];
  for (const x of [c.base, ...(c.also || []), await merging(c)]) if (x && await has(P, x + '^{commit}')) from.push(x);
  const more = from.length ? +await must(P, 'rev-list', '--count', ...from, '--not', 'HEAD') : 0;
  if (more && all !== into) return { more, into };

  /* still two versions of something, or put side by side while nobody could tell them? */
  const left = await twoVersions(c, base), m0 = await merging(c), half = [...new Set([...left.marked, ...left.plain, ...(m0 && m0 !== c.met ? await files(c.at, 'diff', '--name-only', '--diff-filter=U', '-z') : [])])];
  if (half.length) return { clash: half, half: true };
  const without = await checks(c);
  await save(c, base, title);
  delete c.both;
  delete c.met;
  delete c.marked;
  const tip = await must(c.at, 'rev-parse', 'HEAD'), was = await must(P, 'rev-parse', 'HEAD');
  if (await within(P, tip, was)) return { n: 0 };

  /* the dry run: nothing in the project is touched by it */
  const dry = await git(P, '-c', 'rerere.enabled=false', 'merge-tree', '--write-tree', '--name-only', '--no-messages', '-z', was, tip), [tree, ...clash] = names(dry.out);
  if (!dry.ok && dry.code !== 1 || !/^[0-9a-f]{40,}$/.test(tree || '')) throw new Error(/usage|unknown|not something/i.test(dry.err) ? 'This needs a newer git, 2.38 or later. Nothing was changed.' : `git couldn’t try it out: ${why(dry)}. Nothing was changed.`);
  if (dry.code === 1) return { clash: [...new Set(clash)] };
  const way = await inTheWay(P, tree);
  if (way.length) throw new Error(`${c.name} has files of yours in the way that git doesn’t look after: ${few(way)}. They would be written over. Move them, or ask for another name, then try again. Nothing was changed.`);

  const ours = await files(P, 'diff', '--name-only', '--no-renames', '-z', was, tree), theirs = new Set(ours), yours = async () => {
    const both = (await files(P, 'diff', '--name-only', '--no-renames', '-z', 'HEAD')).filter((f) => theirs.has(f));
    if (both.length) throw new Error(`You have changes in ${c.name} that aren’t committed yet, in the same files: ${few(both)}. Commit them, then try again. Nothing was changed.`);
  };
  await yours();
  const apart = await extra(P, theirs);
  if (apart?.broken) throw new Error(`git can’t read ${apart.f} in ${c.name}, because a filter of the project doesn’t work: ${apart.broken.replace(/\.$/, '')}. Nothing was changed.`);
  if (apart) throw new Error(`${apart.f} in ${c.name} holds something that isn’t saved in git, because a filter of the project leaves it out, such as the results in a notebook. It would be lost. Move the file somewhere else and run “git checkout -- ${quoted(apart.f)}” in ${c.name}, then try again. Nothing was changed.`);

  /* the finished merge, made without the project's files or hooks having any part in it */
  let next = tip;
  if (!await within(P, was, tip)) {
    const sign = (await git(P, 'config', '--type=bool', '--get', 'commit.gpgsign')).out === 'true';
    const k = await slow(P, 'commit-tree', ...(sign ? ['-S'] : []), '-p', was, '-p', tip, '-m', `Merge branch '${c.branch}'`, '-m', title, tree);
    if (!k.ok) throw new Error(`git couldn’t make the merge: ${why(k)}. Nothing was changed.`);
    next = k.out;
  }
  if (await must(P, 'branch', '--show-current') !== into) throw new Error(`${c.name} has just been switched to another branch. Try again. Nothing was changed.`);
  const before = await traces(P, ours);
  /* and the project moves on to it, or doesn't: git looks at all your files first. Nothing set for merges into this branch counts */
  const m = await alone(P, ['merge', '--ff-only', '--no-overwrite-ignore', '--no-squash', '--no-autostash', next], { GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: `branch.${into}.mergeoptions`, GIT_CONFIG_VALUE_0: '' });
  if (!await within(P, next, 'refs/heads/' + into)) {
    const on = await must(P, 'branch', '--show-current'), head = await must(P, 'rev-parse', 'HEAD');
    if (on !== into && head === next) throw new Error(`${c.name} was switched to ${on || 'no branch'} at that very moment, so the work went there instead of ${into}. To undo that, run “git reset --keep ${(await must(P, 'rev-parse', 'ORIG_HEAD')).slice(0, 12)}” there.`);
    if (head !== was) {
      const odd = [...await files(P, 'diff', '--name-only', '--no-renames', '-z', 'HEAD'), ...await files(P, 'ls-files', '-z', '--others')].filter((f) => theirs.has(f));
      throw new Error(`Something else has just changed in ${c.name}. ${odd.length ? `Nothing was committed, but git may have stopped partway: look at ${few(odd)} there with “git status” first.` : 'Try again. Nothing was brought in.'}`);
    }
    const after = await traces(P, ours), moved = ours.filter((_, i) => before[i] !== after[i]);
    if (/index\.lock/.test(m.err)) throw new Error(`git couldn’t bring it in: ${why(m).replace(/\.$/, '')}. Nothing was changed.`);
    if (/untracked working tree files|would be overwritten|not uptodate|would be removed/.test(m.err)) {
      if (/untracked working tree files/.test(m.err)) throw new Error(`${c.name} has files of yours in the way that git doesn’t look after. They would be written over. Move them, or ask for another name, then try again. Nothing was changed.`);
      await yours();
      throw new Error(`You have changes in ${c.name} that aren’t committed yet. Commit them, then try again. Nothing was changed.`);
    }
    const reason = why(m).replace(/\.$/, ''), open = new Set(await files(P, 'diff', '--cached', '--name-only', '--no-renames', '-z', tree));
    if (moved.length && !ours.some((f) => open.has(f))) throw new Error(`The files are in ${c.name}, but git couldn’t save that as a commit: ${reason}. Commit them yourself, or run “git merge --ff-only ${next.slice(0, 12)}” there.`);
    throw new Error(`git couldn’t bring it in: ${reason}. ${moved.length ? `It stopped partway, and ${moved.length > 1 ? 'these files' : 'this file'} in ${c.name} changed: ${few(moved)}. Nothing was committed. “git status” there shows what is different.` : 'Nothing was changed.'}`);
  }
  c.brought = true;
  const n = (await files(P, 'diff', '--name-only', '--no-renames', '-z', was, next)).length;
  await catchUp(c).catch(() => {});
  return { n, into, ...(without && { unchecked: true }) };
});
/** Puts what is new in the project into the copy, with both versions of what is disputed, so that it can be sorted out there. */
export const meet = (c, title) => inTurn(c.from, async () => {
  await own(c);
  await right(c);
  const base = await common(c);
  let on = await merging(c);
  /* side by side already, and they were told: only what is left of it */
  if (on && on === c.met) return twoVersions(c, base);
  if (!on) {
    const left = await twoVersions(c, base);
    if (left.marked.length || left.plain.length) return left;
    await save(c, base, title);
    on = await must(c.from, 'rev-parse', 'HEAD');
    const [t] = names((await git(c.at, '-c', 'rerere.enabled=false', 'merge-tree', '--write-tree', '--name-only', '--no-messages', '-z', 'HEAD', on)).out), to = /^[0-9a-f]{40,}$/.test(t || '') ? t : on;
    const kept = await extra(c.at, new Set(await files(c.at, 'diff', '--name-only', '--no-renames', '-z', 'HEAD', to)));
    if (kept) throw new Error(kept.broken ? `git can’t read ${kept.f} in the copy, because a filter of the project doesn’t work: ${kept.broken.replace(/\.$/, '')}. Nothing was changed.` : `${kept.f} in the copy holds something that isn’t saved in git, because a filter of the project leaves it out, such as the results in a notebook. It would be lost. Ask them to move the file somewhere else and to run “git checkout -- ${quoted(kept.f)}”, then try again. Nothing was changed.`);
    const way = await inTheWay(c.at, to);
    if (way.length) throw new Error(`The copy has files in the way that git doesn’t look after: ${few(way)}. They would be written over. Ask them to move those, then try again. Nothing was changed.`);
    const m = await slow(c.at, '-c', 'rerere.enabled=false', 'merge', '--no-commit', '--no-ff', '--no-squash', '--no-autostash', '-s', 'ort', on);
    if (!m.ok && !await merging(c)) await undone(c, await must(c.at, 'rev-parse', 'HEAD'), to, m);
    else await wrong(c, await must(c.at, 'rev-parse', 'HEAD'), await files(c.at, 'diff', '--name-only', '--no-renames', '--diff-filter=D', '-z', 'HEAD', on));
    if (!m.ok && !await merging(c)) throw new Error('git couldn’t put the two side by side: ' + why(m));
  }
  const marked = [], plain = [];
  for (const f of await files(c.at, 'diff', '--name-only', '--diff-filter=U', '-z')) {
    if (marks(await readFile(path.join(c.at, f), 'latin1').catch(() => ''))) marked.push(f);
    else {
      /* nothing to see in the file itself, such as a picture: the other version goes next to it, and has to go before the work can come in */
      const theirs = await slow(c.at, 'show', ':3:' + f);
      await mkdir(path.dirname(path.join(c.at, f)), { recursive: true });
      await writeFile(path.join(c.at, f + FROM), theirs.ok ? theirs.raw : 'This file was deleted in the project.\n');
      plain.push(f);
    }
  }
  c.both = plain;
  c.met = on;
  c.marked = marked;
  /* on a branch without what the copy started from, it still has to ask before that comes along */
  if (!c.base || await within(c.from, c.base, on)) c.base = on;
  else c.also = [...(c.also || []), on];
  return { marked, plain };
});
const STATUS = ['status', '--porcelain', '--untracked-files=normal', '-z'];
/* does a branch or tag of yours hold this commit? Those of the copies come and go, and so does what a server had */
const held = async (c, tip) => (await must(c.from, 'for-each-ref', '--contains', tip, '--format=%(refname)')).split('\n').some((r) => /^refs\/(heads|tags)\/(?!open-plan[-/])/.test(r));
/* The net under all of it: before a copy lets go of a commit that nothing of yours holds, the project keeps a pointer to it.
   "git for-each-ref refs/open-plan" lists them. */
const keep = async (c, tip) => {
  if (!await held(c, tip)) await must(c.from, 'update-ref', `refs/open-plan/kept/${path.basename(c.at).replace(/[^\w-]+/g, '-')}-${tip.slice(0, 12)}`, tip);
};
/* rebased, squashed or amended: other commits, but everything in this one is in the project already */
const inside = async (c, x, head) => {
  const r = await git(c.from, '-c', 'rerere.enabled=false', 'merge-tree', '--write-tree', '--no-messages', head, x);
  return r.ok && r.out === await must(c.from, 'rev-parse', head + '^{tree}');
};
/* edits git was told not to notice */
const hidden = async (c) => {
  for (const l of await files(c.at, 'ls-files', '-v', '-z')) if (/^[a-z] /.test(l) || l.startsWith('S ') && await at(path.join(c.at, l.slice(2)))) return true;
  return false;
};
/* What an update of the copy left wrong, in a locked folder or on a full disk: files missing, or lying there that shouldn't. The
   copy was clean before, so that is all that differs now. None of it may count as their work. Nothing is tidied up here: that
   could hit the wrong file. It is only remembered, and asked for */
const looks = async (c, f) => {
  const s = await at(path.join(c.at, f));
  return !s ? '' : s.isSymbolicLink() ? 'link ' + await readlink(path.join(c.at, f)) : s.isFile() ? (await git(c.at, 'hash-object', '--no-filters', '--', f)).out : 'other';
};
async function wrong(c, was, only, all) {
  const lying = await files(c.at, 'ls-files', '-z', '--others', '--exclude-standard'), mine = new Set(only), L = [...(all ? await files(c.at, 'diff', '--name-only', '--no-renames', '-z', 'HEAD') : []), ...lying].filter((f) => mine.has(f));
  if (!L.length) return;
  const now = await Promise.all(L.map(async (f) => [f, await looks(c, f), lying.includes(f), was]));
  c.odd = [...(c.odd || []).filter(([f]) => !L.includes(f)), ...now];
}
async function right(c) {
  for (const [f, h, lying, whole] of c.odd || []) {
    /* only what would delete it from the project, or bring it back there */
    if (await looks(c, f) === h && (h && !lying || await has(c.from, 'HEAD:' + f) === !lying)) throw new Error(`The last update of ${c.at} didn’t finish, because a folder was locked or the disk was full. ${f} ${lying ? 'should have gone. Ask them to delete it' : `isn’t right yet. Ask them to run “git checkout ${whole.slice(0, 12)} -- ${quoted(f)}” there`}, then try again. Nothing was changed.`);
  }
  delete c.odd;
}
/* git gave up partway: back to the version from before, but only if all that differs is what git itself wrote */
async function undone(c, was, to, m) {
  if (/would be overwritten|untracked working tree files|index\.lock/.test(m.err)) return;
  const ours = await files(c.at, 'diff', '--name-only', '--no-renames', '-z', was, to), set = new Set(ours);
  let safe = !await hidden(c);
  for (const f of [...await files(c.at, 'diff', '--name-only', '--no-renames', '-z', 'HEAD'), ...await files(c.at, 'ls-files', '-z', '--others', '--exclude-standard')]) {
    if (!safe) break;
    const s = await at(path.join(c.at, f));
    safe = set.has(f) && (!s || s.isSymbolicLink() || (await git(c.at, 'hash-object', '--path=' + f, '--', f)).out === (await git(c.at, 'rev-parse', '--verify', '--quiet', `${to}:${f}`)).out);
  }
  if (safe) await slow(c.at, 'reset', '--hard', was);
  await wrong(c, was, ours, true);
}
async function catchUp(c) {
  await own(c);
  if (await must(c.at, ...STATUS) || await merging(c)) return [];
  /* what they have committed since is still not their work */
  if (c.odd) {
    const L = await Promise.all(c.odd.map(async (x) => await looks(c, x[0]) === x[1] ? x : null));
    c.odd = L.filter(Boolean);
    if (!c.odd.length) delete c.odd;
  }
  /* in the middle of a rebase or a bisect: not a place to start from */
  if (!await must(c.from, 'branch', '--show-current')) return [];
  const was = await must(c.at, 'rev-parse', 'HEAD'), head = await must(c.from, 'rev-parse', 'HEAD');
  const behind = await within(c.from, was, head);
  /* work of their own that got there without the office, by your own hand or while it was closed */
  if (behind && was !== c.base) c.brought = true;
  if (was === head) return c.base = head, delete c.also, [];
  /* not one line with the project any more: you rewrote it, or are on another branch. Without work of their own it just moves along */
  if (!behind && (was !== c.base || c.brought !== false && !await held(c, was) && !await inside(c, was, head))) return [];
  if (await hidden(c) || (await inTheWay(c.at, head)).length || await extra(c.at, new Set(await files(c.at, 'diff', '--name-only', '--no-renames', '-z', was, head)))) return [];
  if (!behind) await keep(c, was);
  /* your hooks are for you, and would keep everybody waiting here */
  const m = await slow(c.at, '-c', 'core.hooksPath=/dev/null', ...(behind ? ['merge', '--ff-only', '--no-overwrite-ignore', '--no-squash', '--no-autostash', head] : ['reset', '--keep', head]));
  if (!m.ok) {
    await undone(c, was, head, m);
    return [];
  }
  await wrong(c, was, await files(c.at, 'diff', '--name-only', '--no-renames', '--diff-filter=D', '-z', was, head));
  c.base = head;
  delete c.also;
  return files(c.at, 'diff', '--name-only', '-z', was, 'HEAD');
}
/** With nothing of its own in it, the copy follows the project, so the next job starts from what is there now. Says which files
    that changed. If the project is busy for long, the job starts without it. */
export const follow = async (c, ms = 5000) => {
  let off = false, on = false;
  const job = inTurn(c.from, () => off ? [] : (on = true, catchUp(c)));
  return Promise.race([job, new Promise((ok) => setTimeout(ok, ms)).then(() => on ? job : (off = true, []))]);
};
/* what can always be made again. Anything else that git ignores might be a result nobody has seen yet */
const AGAIN = /(^|\/)(node_modules|\.venv|venv|__pycache__|\.pytest_cache|\.mypy_cache|\.ruff_cache|\.next|\.turbo|\.gradle|\.tox|\.vite|\.parcel-cache|\.svelte-kit|\.nuxt|\.angular|\.nyc_output|coverage)\/|\.pyc$|\.tsbuildinfo$|(^|\/)\.eslintcache$|(^|\/)\.DS_Store$/;
/* what a filter of the project leaves out when saving, such as the results in a notebook, is only in the file itself */
async function extra(dir, only) {
  for (const f of await files(dir, 'ls-files', '-z', '--', '.', ':(exclude,attr:!filter)', ':(exclude,attr:filter=lfs)')) {
    if (only && !only.has(f)) continue;
    const s = await at(path.join(dir, f));
    if (!s?.isFile()) continue;
    const r = await slow(dir, 'cat-file', '--filters', 'HEAD:' + f);
    if (!r.ok || !r.raw.equals(await readFile(path.join(dir, f)))) return { f, broken: !r.ok && why(r) };
  }
  return null;
}
/** Clears the copy away if everything in it has reached the project. If anything is unclear, it stays. */
export const clear = (c) => inTurn(c.from, async () => {
  try {
    await own(c);
    const rust = await at(path.join(c.at, 'Cargo.toml'));
    if ((await files(c.at, ...STATUS, '--ignored')).some((l) => !(l.startsWith('!! ') && (AGAIN.test(l.slice(3)) || rust && l === '!! target/')))) return false;
    if (await hidden(c) || await extra(c.at)) return false;
    const tip = await must(c.at, 'rev-parse', 'HEAD');
    if (!(tip === c.base && c.brought === false) && !(await within(c.from, tip, 'HEAD') && await held(c, tip)) && !(await must(c.from, 'branch', '--show-current') && await inside(c, tip, 'HEAD'))) return false;
    if ((await must(c.from, 'stash', 'list', '--format=%gs')).split('\n').some((l) => l.toLowerCase().includes(`on ${c.branch}:`.toLowerCase()))) return false;
    for (const l of await files(c.at, 'ls-files', '-s', '-z')) if (l.startsWith('160000 ') && (await readdir(path.join(c.at, l.split('\t')[1])).catch(() => [])).length) return false;
    await keep(c, tip);
    /* commits they made and left again, which only the copy's own log still knows */
    const old = [...new Set((await must(c.at, 'reflog', 'show', '--format=%H', 'HEAD')).split('\n').filter(Boolean))], lost = old.length ? (await must(c.at, 'rev-list', ...old, '--not', '--all')).split('\n').filter(Boolean) : [];
    if (lost.length) for (const x of (await must(c.at, 'merge-base', '--independent', ...lost)).split('\n')) await keep(c, x);
    if (!(await slow(c.from, 'worktree', 'remove', c.at)).ok) return false;
    await git(c.from, 'branch', '-d', c.branch);
    return true;
  } catch {
    return false;
  }
});
/** What is different from the project, file by file, to read before it is brought in. Changes nothing. */
export async function look(c) {
  if (!existsSync(c.at)) throw new Error('The copy isn’t there any more.');
  const base = await common(c), raw = names(await must(c.at, 'diff', '--no-renames', '--name-status', '-z', base)), L = [];
  for (let i = 0; i < raw.length; i += 2) L.push({ path: raw[i + 1], how: raw[i] });
  for (const f of await files(c.at, 'ls-files', '-z', '--others', '--exclude-standard')) if (!f.endsWith('/')) L.push({ path: f, how: 'A', loose: true });
  L.sort((a, b) => a.path.localeCompare(b.path));
  return {
    n: L.length,
    list: await Promise.all(L.slice(0, 60).map(async ({ path: f, how, loose }) => {
      const o = { path: f, how };
      if (loose) {
        const s = await at(path.join(c.at, f)), b = s?.isFile() && s.size < 4e5 ? await readFile(path.join(c.at, f)).catch(() => null) : null;
        if (!b || b.includes(0)) return { ...o, blank: true };
        const t = b.toString().replace(/\n$/, '').split('\n');
        return { ...o, add: t.length, del: 0, diff: t.map((l) => '+' + l).join('\n') };
      }
      const d = (await git(c.at, 'diff', '--no-renames', '--no-ext-diff', '--no-textconv', base, '--', ':(literal)' + f)).out, i = d.indexOf('\n@@ ');
      if (i < 0 || d.length > 4e5) return { ...o, blank: true };
      const t = d.slice(i + 1).split('\n').filter((l) => l[0] !== '\\');
      return { ...o, add: t.filter((l) => l[0] === '+').length, del: t.filter((l) => l[0] === '-').length, diff: t.map((l) => l.startsWith('@@') ? '' : l).join('\n').trim().replace(/^(?=[^+\- ])/, ' ') };
    })),
  };
}
