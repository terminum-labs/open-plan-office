// Own copies of a project: nothing of yours may ever be lost, whatever state the project is in. Every case was once broken by an independent reviewer. No agents.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import * as C from '../office/copies.mjs';
const B = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'openplan-copies-')));
test.after(() => fs.rmSync(B, { recursive: true, force: true }));
const g = (d, ...a) =>
    execFileSync('git', a, {
      cwd: d,
      stdio: 'pipe',
      env: { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_'))), GIT_EDITOR: 'true', LC_ALL: 'C' },
    }).toString().trimEnd(),
  gq = (d, ...a) => {
    try {
      return g(d, ...a);
    } catch (e) {
      return 'FAIL ' + e.stderr;
    }
  };
const W = (d, f, t) => {
    fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true });
    fs.writeFileSync(path.join(d, f), t);
  },
  R = (d, f) => {
    try {
      return fs.readFileSync(path.join(d, f), 'utf8');
    } catch (e) {
      return '<' + e.code + '>';
    }
  },
  has = (...p) => fs.existsSync(path.join(...p));
const hook = (P, n, t) => {
  W(P, '.git/hooks/' + n, '#!/bin/sh\n' + t);
  fs.chmodSync(P + '/.git/hooks/' + n, 0o755);
};
const init = (P) => {
  fs.mkdirSync(P, { recursive: true });
  g(P, 'init', '-b', 'main');
  for (const [k, v] of [['user.name', 't'], ['user.email', 't@t'], ['commit.gpgsign', 'false']]) g(P, 'config', k, v);
};
const ci = (P, m = 'c') => {
  g(P, 'add', '-A');
  g(P, 'commit', '-m', m);
};
const bi = async (c, t = 'Job (A)') => {
    try {
      return await C.bringIn(c, t);
    } catch (e) {
      return { no: e.message };
    }
  },
  mt = async (c) => {
    try {
      return await C.meet(c);
    } catch (e) {
      return { no: e.message };
    }
  },
  J = JSON.stringify,
  snap = (P) => [g(P, 'rev-parse', 'HEAD'), g(P, 'status', '--porcelain'), g(P, 'stash', 'list')].join('|');
test('own copies', { concurrency: 12 }, async (t) => {
  const T = (n, f) =>
    t.test(n, async () => {
      const bad = [];
      const D = path.join(B, n.split(' ')[0]), P = D + '/p', K = D + '/c';
      init(P);
      W(P, 'a.txt', 'one\ntwo\nthree\n');
      W(P, 'b.txt', 'b\n');
      ci(P, 'start');
      const ok = (w, v, x = '') => {
        if (!v) bad.push(w + ' ' + x);
      };
      await f({ D, P, K, ok, copy: async (w = 'A') => (await C.make(P, w, K)).copy });
      assert.deepEqual(bad, []);
    });
  await Promise.all([
    T('1a ignored file and a clash', async ({ P, ok, copy }) => {
      const c = await copy();
      W(P, '.gitignore', '.env\n');
      W(P, '.env', 'REAL');
      W(c.at, '.env', 'fake');
      W(c.at, 'a.txt', 'A\ntwo\nthree\n');
      W(P, 'a.txt', 'P\ntwo\nthree\n');
      g(P, 'commit', '-am', 'p');
      const s = snap(P), r = await bi(c);
      ok('clash', r.clash?.[0] === 'a.txt', J(r));
      ok('.env kept', R(P, '.env') === 'REAL');
      ok('same', snap(P) === s);
    }),
    T('1b private values, untracked since', async ({ P, ok, copy }) => {
      W(P, 'config.json', 'x');
      ci(P);
      const c = await copy();
      g(P, 'rm', '--cached', 'config.json');
      W(P, '.gitignore', 'config.json\n');
      W(P, 'config.json', 'PRIVATE');
      ci(P);
      W(c.at, 'config.json', 'agent');
      const r = await bi(c);
      ok('stopped', r.clash || r.no, J(r));
      ok('kept', R(P, 'config.json') === 'PRIVATE');
    }),
    T('2a ignored file, no clash', async ({ P, ok, copy }) => {
      const c = await copy();
      W(P, '.gitignore', '.env\n');
      W(P, '.env', 'REAL');
      W(c.at, '.env', 'fake');
      const r = await bi(c);
      ok('refused', /in the way/.test(r.no), J(r));
      ok('kept', R(P, '.env') === 'REAL');
      fs.renameSync(P + '/.env', P + '/.env2');
      fs.appendFileSync(P + '/.gitignore', '.env2\n');
      const q = await bi(c);
      ok('then in', q.n === 1, J(q));
    }),
    T('2b ignored folder replaced by a file', async ({ P, ok, copy }) => {
      W(P, '.gitignore', 'data\n');
      ci(P);
      W(P, 'data/x', 'MINE');
      const c = await copy();
      W(c.at, '.gitignore', '\n');
      W(c.at, 'data', 'file');
      const r = await bi(c);
      ok('refused', /in the way/.test(r.no), J(r));
      ok('kept', R(P, 'data/x') === 'MINE');
    }),
    T('2c ignored file where a folder goes', async ({ P, ok, copy }) => {
      W(P, '.gitignore', 'data\n');
      ci(P);
      W(P, 'data', 'MINE');
      const c = await copy();
      W(c.at, '.gitignore', '\n');
      W(c.at, 'data/x', 'n');
      const r = await bi(c);
      ok('refused', /in the way/.test(r.no), J(r));
      ok('kept', R(P, 'data') === 'MINE');
    }),
    T('2d tracked file becomes a folder, and a name changes case', async ({ P, ok, copy }) => {
      const c = await copy();
      fs.rmSync(c.at + '/b.txt');
      W(c.at, 'b.txt/in', 'x');
      g(c.at, 'mv', 'a.txt', 'A.txt');
      const r = await bi(c);
      ok('in', r.n > 0, J(r));
      ok('there', R(P, 'b.txt/in') === 'x' && fs.readdirSync(P).includes('A.txt'));
      ok('clean', !g(P, 'status', '--porcelain'), g(P, 'status', '--porcelain'));
    }),
    T('3 two at once', async ({ P, ok, copy }) => {
      hook(P, 'pre-merge-commit', 'sleep 0.3\n');
      for (let i = 0; i < 4; i++) {
        const a = await copy('A'), b = await copy('B');
        W(P, 'p' + i, 'p');
        ci(P);
        W(a.at, 'fa' + i, 'a');
        W(b.at, 'fb' + i, 'b');
        const r = await Promise.all([bi(a), bi(b)]);
        ok('both in ' + i, r.every((x) => x.n === 1), J(r));
        ok('clean ' + i, !g(P, 'status', '--porcelain') && has(P, 'fa' + i) && has(P, 'fb' + i), g(P, 'status', '--porcelain'));
      }
    }),
    T('4a detached, own branch gone', async ({ P, ok, copy }) => {
      const c = await copy();
      g(c.at, 'checkout', '--detach');
      g(c.at, 'branch', '-D', c.branch);
      W(c.at, 'w', 'work');
      const r = await bi(c);
      ok('refused', /no branch/.test(r.no), J(r));
      ok('kept', !await C.clear(c) && R(c.at, 'w') === 'work');
      ok('count unknown', await C.changed(c) === null);
    }),
    T('4b submodule folder', async ({ D, P, ok, copy }) => {
      const L = D + '/lib';
      init(L);
      W(L, 'l', 'l');
      ci(L);
      g(P, '-c', 'protocol.file.allow=always', 'submodule', 'add', L, 'lib');
      ci(P);
      const c = await copy();
      W(c.at, 'lib/new', 'work');
      await bi(c);
      ok('kept', !await C.clear(c) && R(c.at, 'lib/new') === 'work');
    }),
    T('4c renamed branch', async ({ ok, copy }) => {
      const c = await copy();
      g(c.at, 'branch', '-m', 'mine');
      W(c.at, 'w', 'w');
      const r = await bi(c);
      ok('refused', /branch mine/.test(r.no), J(r));
      ok('kept', !await C.clear(c));
    }),
    T('4d project on an orphan branch', async ({ P, ok, copy }) => {
      const c = await copy();
      W(c.at, 'w', 'w');
      ci(c.at);
      g(P, 'checkout', '--orphan', 'empty');
      ok('kept', !await C.clear(c) && has(c.at));
      const r = await bi(c);
      ok('refused', /no history in common/.test(r.no), J(r));
    }),
    T('4e folder deleted', async ({ ok, copy }) => {
      const c = await copy();
      W(c.at, 'w', 'w');
      ci(c.at);
      fs.rmSync(c.at, { recursive: true });
      ok('said', !await C.clear(c));
      const r = await bi(c);
      ok('names the branch', r.no?.includes(c.branch), J(r));
    }),
    T('4f stash', async ({ ok, copy }) => {
      const c = await copy();
      W(c.at, 'a.txt', 'x');
      g(c.at, 'stash');
      ok('kept', !await C.clear(c));
    }),
    T('4g stash with a message', async ({ ok, copy }) => {
      const c = await copy();
      W(c.at, 'a.txt', 'x');
      g(c.at, 'stash', 'push', '-m', 'later');
      ok('kept', !await C.clear(c));
    }),
    T('5 ignored results', async ({ P, ok, copy }) => {
      W(P, '.gitignore', 'out/\nnode_modules/\n');
      ci(P);
      const c = await copy(), d = await copy('D');
      W(c.at, 'out/report.pdf', 'R');
      W(c.at, 'z', 'z');
      await bi(c);
      ok('kept', !await C.clear(c) && has(c.at, 'out/report.pdf'));
      W(d.at, 'node_modules/x/i.js', 'i');
      W(d.at, 'y', 'y');
      await bi(d);
      ok('packages may go', await C.clear(d) && !has(d.at));
    }),
    T('6 on one of your branches', async ({ P, ok, copy }) => {
      g(P, 'branch', 'release');
      W(P, 'n', 'n');
      ci(P);
      const rel = g(P, 'rev-parse', 'release'), c = await copy();
      g(c.at, 'switch', 'release');
      W(c.at, 'w', 'w');
      const r = await bi(c);
      ok('refused', /branch release/.test(r.no), J(r));
      await C.follow(c).catch(() => {});
      const m = await mt(c);
      ok('release not moved', g(P, 'rev-parse', 'release') === rel && m.no, J(m));
    }),
    T('7 autostash', async ({ P, ok, copy }) => {
      g(P, 'config', 'merge.autostash', 'true');
      const c = await copy();
      W(c.at, 'a.txt', 'A\ntwo\nthree\n');
      W(P, 'a.txt', 'MINE\ntwo\nthree\n');
      W(P, 'b.txt', 's');
      g(P, 'add', 'b.txt');
      W(P, 'b.txt', 's2');
      const s = snap(P), r = await bi(c);
      ok('refused', !!r.no, J(r));
      ok('same', snap(P) === s && R(P, 'a.txt').startsWith('MINE'));
    }),
    T('8 slow hook after the merge', async ({ P, ok, copy }) => {
      hook(P, 'post-merge', 'sleep 1; exit 1\n');
      const c = await copy();
      W(c.at, 'w', 'w');
      const r = await bi(c);
      ok('in', r.n === 1, J(r));
    }),
    T('9 no .git in the copy, a project above', async ({ D, ok, copy }) => {
      const c = await copy();
      init(D);
      W(D, 'private.txt', 'p');
      fs.rmSync(c.at + '/.git');
      W(c.at, 'w', 'w');
      const r = await bi(c);
      ok('refused', /no longer belongs/.test(r.no), J(r));
      ok('nothing saved above', gq(D, 'log').startsWith('FAIL') && !gq(D, 'diff', '--cached', '--name-only'));
      ok('kept', !await C.clear(c));
    }),
    T('10 pictures', async ({ P, ok, copy }) => {
      const bin = (x) => Buffer.from([0, 1, 2, x, 0, 9]);
      W(P, 'i.png', bin(1));
      W(P, 'gone.txt', 'g\n');
      ci(P);
      const c = await copy();
      W(c.at, 'i.png', bin(2));
      W(c.at, 'gone.txt', 'g2\n');
      W(P, 'i.png', bin(3));
      fs.rmSync(P + '/gone.txt');
      ci(P);
      const r = await bi(c);
      ok('clash', r.clash?.length === 2, J(r));
      const m = await mt(c);
      ok('named', m.plain?.length === 2 && !m.marked.length, J(m));
      ok('theirs beside it', fs.readFileSync(c.at + '/i.png.from-project')[3] === 3 && /deleted in the project/.test(R(c.at, 'gone.txt.from-project')));
      const h = await bi(c);
      ok('not yet', h.half && h.clash.length === 2, J(h));
      fs.rmSync(c.at + '/i.png.from-project');
      fs.rmSync(c.at + '/gone.txt.from-project');
      const q = await bi(c);
      ok('in', q.n >= 1 && fs.readFileSync(P + '/i.png')[3] === 2, J(q));
      ok('no leftovers', !has(P, 'i.png.from-project'));
    }),
    T('11a a heading underline', async ({ ok, copy }) => {
      const c = await copy();
      W(c.at, 'R.md', 'Title\n=======\ntext\n');
      const r = await bi(c);
      ok('in', r.n === 1, J(r));
    }),
    T('11b markers saved by themselves', async ({ P, ok, copy }) => {
      const c = await copy();
      W(c.at, 'a.txt', 'A\ntwo\nthree\n');
      W(P, 'a.txt', 'P\ntwo\nthree\n');
      ci(P);
      await bi(c);
      await mt(c);
      ci(c.at, 'wip');
      const r = await bi(c);
      ok('not in', r.half, J(r));
      ok('project clean', !/<<</.test(R(P, 'a.txt')));
    }),
    T('12a a git folder without commits', async ({ ok, copy }) => {
      const c = await copy();
      fs.mkdirSync(c.at + '/sub');
      g(c.at + '/sub', 'init');
      W(c.at, 'sub/x', 'x');
      const r = await bi(c);
      ok('said', /another git project/.test(r.no), J(r));
    }),
    T('12b a leftover lock', async ({ ok, copy }) => {
      const c = await copy();
      W(c.at, 'w', 'w');
      W(g(c.at, 'rev-parse', '--absolute-git-dir'), 'index.lock', '');
      const r = await bi(c);
      ok('said', /couldn’t save/.test(r.no), J(r));
      ok('kept', !await C.clear(c));
    }),
    T('12c a file nobody may read', async ({ ok, copy }) => {
      const c = await copy();
      W(c.at, 'w', 'w');
      fs.chmodSync(c.at + '/w', 0);
      const r = await bi(c);
      ok('said', !!r.no, J(r));
      fs.chmodSync(c.at + '/w', 0o600);
    }),
    T('13 a project in the project', async ({ ok, copy }) => {
      const c = await copy();
      init(c.at + '/sub');
      W(c.at, 'sub/x', 'x');
      ci(c.at + '/sub');
      let r = await bi(c);
      ok('said', /another git project/.test(r.no), J(r));
      g(c.at, 'add', '-A');
      g(c.at, 'commit', '-m', 'x');
      r = await bi(c);
      ok('also once saved', /another git project/.test(r.no), J(r));
    }),
    ...[
      ['squash', 'branch.main.mergeoptions', '--squash'],
      ['nocommit', 'branch.main.mergeoptions', '--no-commit'],
      ['ours', 'branch.main.mergeoptions', '-s ours'],
      ['ffonly', 'merge.ff', 'only'],
      ['noff', 'merge.ff', 'false'],
      ['rerere', 'rerere.enabled', 'true'],
    ].map(([n, k, v]) =>
      T('14' + n + ' ' + v, async ({ P, ok, copy }) => {
        g(P, 'config', k, v);
        if (n === 'rerere') g(P, 'config', 'rerere.autoupdate', 'true');
        const c = await copy(), d = await copy('D');
        W(c.at, 'w', 'w');
        W(P, 'p', 'p');
        ci(P);
        const r = await bi(c);
        ok('in', r.n === 1 && R(P, 'w') === 'w' && !g(P, 'status', '--porcelain'), J(r) + g(P, 'status', '--porcelain'));
        W(d.at, 'a.txt', 'D\n');
        W(P, 'a.txt', 'P\n');
        ci(P);
        const q = await bi(d);
        ok('clash', q.clash?.[0] === 'a.txt', J(q));
        const m = await mt(d);
        ok('side by side', m.marked?.[0] === 'a.txt', J(m));
      })
    ),
    T('15 your own open conflict', async ({ P, ok, copy }) => {
      const c = await copy();
      W(P, 'a.txt', 'S\n');
      g(P, 'stash');
      W(P, 'a.txt', 'P\n');
      ci(P);
      gq(P, 'stash', 'pop');
      W(c.at, 'w', 'w');
      const s = snap(P), r = await bi(c);
      ok('said', /middle of a merge/.test(r.no), J(r));
      ok('same', snap(P) === s);
    }),
    T('16 on an older branch', async ({ P, ok, copy }) => {
      g(P, 'branch', 'release');
      W(P, 'other', 'o');
      ci(P);
      const c = await copy();
      W(c.at, 'w', 'w');
      g(P, 'switch', 'release');
      const r = await bi(c);
      ok('asks', r.more === 1 && r.into === 'release', J(r));
      ok('nothing came', !has(P, 'other'));
      g(P, 'switch', '-c', 'feature', 'main');
      const q = await bi(c);
      ok('fine on a newer one', q.n === 1 && q.into === 'feature', J(q));
    }),
    T('30 untracked files switched off', async ({ P, ok, copy }) => {
      g(P, 'config', 'status.showUntrackedFiles', 'no');
      const c = await copy();
      W(c.at, 'n.txt', 'n');
      ok('kept', !await C.clear(c) && has(c.at, 'n.txt'));
      ok('in', (await bi(c)).n === 1);
    }),
    T('31 looked at without a branch', async ({ P, ok, copy }) => {
      const c = await copy();
      W(c.at, 'w', 'w');
      ci(c.at);
      g(P, 'checkout', '--detach', c.branch);
      ok('kept', !await C.clear(c) && has(c.at));
    }),
    ...['--skip-worktree', '--assume-unchanged'].map((k) =>
      T('32' + k + ' hidden edit', async ({ ok, copy }) => {
        const c = await copy();
        W(c.at, 'a.txt', 'x');
        g(c.at, 'update-index', k, 'a.txt');
        ok('kept', !await C.clear(c) && R(c.at, 'a.txt') === 'x');
      })
    ),
    T('33 markers in a lock file', async ({ P, ok, copy }) => {
      W(P, '.gitattributes', 'l.json -diff\n');
      W(P, 'l.json', '1\n');
      ci(P);
      const c = await copy();
      W(c.at, 'l.json', '2\n');
      W(P, 'l.json', '3\n');
      ci(P);
      await bi(c);
      await mt(c);
      const r = await bi(c);
      ok('not in', r.half && !/<<</.test(R(P, 'l.json')), J(r));
    }),
    T('34 everything saved by themselves, picture', async ({ P, ok, copy }) => {
      const bin = (x) => Buffer.from([0, 1, 2, x, 0, 9]);
      W(P, 'i.png', bin(1));
      ci(P);
      const c = await copy();
      W(c.at, 'i.png', bin(2));
      W(P, 'i.png', bin(3));
      ci(P);
      await bi(c);
      await mt(c);
      ci(c.at, 'all');
      ok('half', (await bi(c)).half);
      const m = await mt(c);
      ok('named again', m.plain?.[0] === 'i.png', J(m));
      ok('still half', (await bi(c)).half);
      fs.rmSync(c.at + '/i.png.from-project');
      const r = await bi(c);
      ok('in, no leftovers', r.n === 1 && !has(P, 'i.png.from-project'), J(r));
    }),
    T('35 closed in the middle of putting side by side', async ({ P, ok, copy }) => {
      const bin = (x) => Buffer.from([0, 1, 2, x, 0, 9]);
      W(P, 'i.png', bin(1));
      ci(P);
      const c = await copy();
      W(c.at, 'i.png', bin(2));
      W(P, 'i.png', bin(3));
      ci(P);
      await bi(c);
      gq(c.at, 'merge', '--no-commit', 'main');
      const r = await bi(c);
      ok('not in', r.half, J(r));
      const m = await mt(c);
      ok('told', m.plain?.[0] === 'i.png', J(m));
    }),
    T('36 hooks that would stop a merge halfway', async ({ P, ok, copy }) => {
      W(P, 'mine.txt', 'm\n');
      ci(P);
      const c = await copy();
      W(c.at, 'a.txt', 'A\ntwo\nthree\n');
      W(c.at, 'new.txt', 'n');
      W(P, 'p', 'p');
      ci(P);
      W(P, 'mine.txt', 'UNSAVED');
      W(P, 'note.txt', 'NEW');
      hook(P, 'pre-merge-commit', 'echo x >> a.txt; git add -A; exit 1\n');
      const r = await bi(c);
      ok('in', r.n === 2, J(r));
      ok('yours untouched', R(P, 'mine.txt') === 'UNSAVED' && R(P, 'note.txt') === 'NEW' && R(P, 'a.txt').startsWith('A') && !has(P, '.git/MERGE_HEAD'));
      ok(
        'a real merge',
        g(P, 'log', '-1', '--format=%P').trim().split(' ').length === 2 && /^Merge branch 'open-plan\/a'/.test(g(P, 'log', '-1', '--format=%s')),
      );
    }),
    T('37 one marker left, then fixed', async ({ P, ok, copy }) => {
      const c = await copy();
      W(c.at, 'a.txt', 'A\n');
      W(P, 'a.txt', 'P\n');
      ci(P);
      await bi(c);
      await mt(c);
      ok('half', (await bi(c)).half);
      const m = await mt(c);
      ok('says which', m.marked?.[0] === 'a.txt', J(m));
      W(c.at, 'a.txt', 'AP\n');
      const m2 = await mt(c);
      ok('nothing left', m2.marked?.length === 0 && !m2.plain.length, J(m2));
      ok('in', (await bi(c)).n === 1);
    }),
    T('38 more work before sorting out', async ({ P, ok, copy }) => {
      const c = await copy();
      W(c.at, 'a.txt', 'A\n');
      W(P, 'a.txt', 'P\n');
      ci(P);
      await bi(c);
      W(c.at, 'b.txt', 'more\n');
      const m = await mt(c);
      ok('side by side', m.marked?.[0] === 'a.txt', J(m));
    }),
    T('39 markers that were there, tidied up', async ({ P, ok, copy }) => {
      W(P, 'd.md', '<<<<<<< HEAD\nx\n=======\ny\n>>>>>>> z\n');
      ci(P);
      const c = await copy(), d = await copy('D');
      W(c.at, 'd.md', 'x\n');
      ok('in', (await bi(c)).n === 1);
      W(d.at, 'e', 'e');
      ok('untouched ones are fine', (await bi(d)).n === 1);
    }),
    T('40 you rewrote the last commit', async ({ P, ok, copy }) => {
      W(P, 'z', 'z');
      ci(P);
      const c = await copy(), d = await copy('D');
      W(d.at, 'w', 'w');
      W(P, 'x', 'x');
      g(P, 'add', '-A');
      g(P, 'commit', '--amend', '-m', 'start2');
      await C.follow(c);
      ok('moved along', has(c.at, 'x'));
      ok('may go', await C.clear(c) && !has(c.at));
      const r = await bi(d);
      ok('asks', r.more === 1, J(r));
      const q = await C.bringIn(d, 'x', 'main');
      ok('in when you say so', q.n >= 1 && has(P, 'w'), J(q));
    }),
    T('41 you undid it', async ({ P, ok, copy }) => {
      const c = await copy();
      W(P, 'p', 'p');
      ci(P);
      W(c.at, 'w', 'agent');
      await bi(c);
      g(P, 'reset', '--hard', 'HEAD~1');
      ok('undone', !has(P, 'w'));
      await C.follow(c);
      ok('their work stays', R(c.at, 'w') === 'agent');
      ok('not cleared', !await C.clear(c));
      W(c.at, 'w', 'better');
      const r = await bi(c);
      ok('asks', r.more > 0, J(r));
      await C.bringIn(c, 'x', 'main');
      ok('in again', R(P, 'w') === 'better');
    }),
    T('42 a visit to another branch', async ({ P, ok, copy }) => {
      const c = await copy();
      g(P, 'switch', '-c', 'experiment');
      W(P, 'exp', 'e');
      ci(P);
      await C.follow(c);
      ok('there', has(c.at, 'exp'));
      g(P, 'switch', 'main');
      await C.follow(c);
      ok('and back', !has(c.at, 'exp'));
      W(c.at, 'w', 'w');
      ok('in', (await bi(c)).n === 1 && !has(P, 'exp'));
    }),
    T('43 commitlint', async ({ P, ok, copy }) => {
      const c = await copy(), d = await copy('D');
      W(c.at, 'w', 'w');
      g(c.at, 'add', '-A');
      g(c.at, 'commit', '-m', 'feat: w');
      W(P, 'p', 'p');
      ci(P);
      hook(P, 'commit-msg', 'grep -qE "^(Merge branch|feat: )" "$1" || { echo "bad message" >&2; exit 1; }\n');
      const r = await bi(c);
      ok('in, and says the checks were not run', r.n === 1 && r.unchecked, J(r));
      W(d.at, 'v', 'v');
      ok('the check of the project is left to you', (await bi(d)).n === 1);
    }),
    T('44 what can be made again', async ({ P, ok, copy }) => {
      W(P, '.gitignore', 'coverage/\n.vite/\n*.tsbuildinfo\ntarget/\ndist/\n');
      W(P, 'Cargo.toml', '');
      ci(P);
      const c = await copy(), d = await copy('D');
      for (const f of ['coverage/x', '.vite/x', 'a.tsbuildinfo', 'target/x']) W(c.at, f, 'x');
      ok('goes', await C.clear(c));
      W(d.at, 'dist/x', 'x');
      ok('dist stays', !await C.clear(d));
    }),
    T('45 slow hook, somebody else starts a job', async ({ P, ok, copy }) => {
      /* a large file being fetched does the same as this filter */
      W(P, '.gitattributes', 'w filter=slow\n');
      ci(P);
      g(P, 'config', 'filter.slow.clean', 'cat');
      g(P, 'config', 'filter.slow.smudge', 'sleep 4; cat');
      const c = await copy(), d = await copy('D');
      W(c.at, 'w', 'w');
      const b = bi(c);
      await new Promise((r) => setTimeout(r, 800));
      const t = Date.now(), n = await C.follow(d, 500);
      ok('doesn’t wait', Date.now() - t < 1500 && !n.length, Date.now() - t);
      await b;
      await new Promise((r) => setTimeout(r, 300));
      ok('and nothing moves later', !has(d.at, 'w'));
      await C.follow(d);
      ok('next time', has(d.at, 'w'));
    }),
    T('46 folders and files trade places', async ({ P, ok, copy }) => {
      W(P, 'd/x', 'x');
      W(P, 'd/y/z', 'z');
      fs.symlinkSync('d', P + '/l');
      ci(P);
      const c = await copy();
      fs.rmSync(c.at + '/d', { recursive: true });
      W(c.at, 'd', 'file');
      fs.rmSync(c.at + '/l');
      W(c.at, 'l/x', 'real');
      const r = await bi(c);
      ok('in', r.n > 0 && R(P, 'd') === 'file' && R(P, 'l/x') === 'real', J(r));
    }),
    T('47 a submodule taken out', async ({ D, P, ok, copy }) => {
      const L = D + '/lib';
      init(L);
      W(L, 'l', 'l');
      ci(L);
      g(P, '-c', 'protocol.file.allow=always', 'submodule', 'add', L, 'lib');
      ci(P);
      const c = await copy();
      g(c.at, 'rm', 'lib');
      const r = await bi(c);
      ok('in', r.n > 0, J(r));
    }),
    T('49 two of them, you undo a bring-in', async ({ P, ok, copy }) => {
      const a = await copy(), b = await copy('B');
      W(a.at, 'work', 'w');
      await bi(a);
      await C.follow(b);
      g(P, 'reset', '--hard', 'HEAD~1');
      await C.follow(a);
      await C.follow(b);
      ok('work still in a copy', has(a.at, 'work'));
    }),
    T('50 you merged it by hand, then undid it', async ({ P, ok, copy }) => {
      const c = await copy();
      W(c.at, 'work', 'w');
      ci(c.at);
      g(P, 'merge', c.branch);
      await C.follow(c);
      g(P, 'reset', '--hard', 'HEAD~1');
      await C.follow(c);
      ok('still there', has(c.at, 'work'));
    }),
    T('51 looked at it, a message, back again, a message', async ({ P, ok, copy }) => {
      const c = await copy();
      W(c.at, 'a.txt', 'AGENT\n');
      W(P, 'a.txt', 'US\n');
      ci(P);
      await bi(c);
      g(P, 'checkout', '--detach', c.branch);
      await C.follow(c);
      g(P, 'switch', 'main');
      await C.follow(c);
      ok('still there', R(c.at, 'a.txt') === 'AGENT\n');
    }),
    T('52 same, let go meanwhile', async ({ P, ok, copy }) => {
      const c = await copy();
      W(c.at, 'work', 'w');
      ci(c.at);
      g(P, 'checkout', '--detach', c.branch);
      await C.follow(c);
      ok('kept', !await C.clear(c) && has(c.at, 'work'));
    }),
    T('53 closed while git finished', async ({ P, ok, copy }) => {
      const a = await copy();
      W(a.at, 'work', 'w');
      const c = JSON.parse(J(a));
      await bi(a);
      await C.follow(c);
      g(P, 'reset', '--hard', 'HEAD~1');
      await C.follow(c);
      ok('still there', has(c.at, 'work'));
    }),
    T('54 the net: a commit only a copy holds', async ({ P, ok }) => {
      g(P, 'checkout', '--detach');
      W(P, 'mine', 'm');
      ci(P);
      const w = g(P, 'rev-parse', 'HEAD').trim(), mk = async (n) => (await C.make(P, n, P + '-k')).copy;
      const a = await mk('A'), b = await mk('B');
      g(P, 'switch', 'main');
      await C.follow(a);
      ok('moved', !has(a.at, 'mine'));
      ok('cleared', await C.clear(b));
      ok('pointer', g(P, 'for-each-ref', '--contains', w, '--format=%(refname)').includes('refs/open-plan/kept/'));
    }),
    T('55 git may not write the commit down', async ({ P, ok, copy }) => {
      const lock = P + '/.git/' + g(P, 'symbolic-ref', 'HEAD') + '.lock';
      W(P, '.gitattributes', 'new.txt filter=lock\n');
      ci(P);
      const c = await copy();
      W(c.at, 'new.txt', 'n');
      ci(c.at);
      W(P, 'p', 'p');
      ci(P);
      g(P, 'config', 'filter.lock.smudge', `touch '${lock}'; cat`);
      g(P, 'config', 'filter.lock.clean', 'cat');
      const r = await bi(c);
      ok('says so', /couldn’t save that as a commit/.test(r.no) && !/Nothing was changed/.test(r.no), J(r));
      g(P, 'config', '--unset', 'filter.lock.smudge');
      fs.rmSync(lock);
      const id = /ff-only (\w+)/.exec(r.no)?.[1];
      g(P, 'merge', '--ff-only', id);
      ok('the way out works', !g(P, 'status', '--porcelain'));
    }),
    T('56 other branch’s commits after sorting out', async ({ P, ok, copy }) => {
      g(P, 'switch', '-c', 'release');
      W(P, 'hotfix', 'h');
      ci(P);
      g(P, 'switch', 'main');
      const c = await copy();
      W(c.at, 'a.txt', 'AG\n');
      W(P, 'a.txt', 'US\n');
      ci(P);
      await bi(c);
      g(P, 'switch', 'release');
      await mt(c);
      g(P, 'switch', 'main');
      W(c.at, 'a.txt', 'BOTH\n');
      const r = await bi(c);
      ok('asks', r.more === 1 && !has(P, 'hotfix'), J(r));
      let q = await C.bringIn(c, 'x', 'main');
      ok('main changed that line too', q.clash?.[0] === 'a.txt', J(q));
      await mt(c);
      W(c.at, 'a.txt', 'ALL\n');
      q = await bi(c);
      ok('still asks', q.more > 0, J(q));
      q = await C.bringIn(c, 'x', 'main');
      ok('in when you say so', has(P, 'hotfix') && R(P, 'a.txt') === 'ALL\n', J(q));
    }),
    T('56b only a server has it', async ({ P, ok, copy }) => {
      const c = await copy();
      W(c.at, 'work', 'w');
      await bi(c);
      g(P, 'update-ref', 'refs/remotes/origin/open-plan/a', c.branch);
      g(P, 'reset', '--hard', 'HEAD~1');
      await C.follow(c);
      ok('still there', has(c.at, 'work'));
    }),
    T('56c unsaved and staged things elsewhere', async ({ P, ok, copy }) => {
      const c = await copy();
      W(c.at, 'a.txt', 'AG\n');
      W(P, 'p', 'p');
      ci(P);
      W(P, 'b.txt', 'STAGED');
      g(P, 'add', 'b.txt');
      W(P, 'p', 'UNSAVED');
      const r = await bi(c);
      ok('in', r.n === 1, J(r));
      ok(
        'as they were',
        g(P, 'status', '--porcelain') === 'M  b.txt\n M p\n' || g(P, 'status', '--porcelain') === 'M  b.txt\n M p',
        J(g(P, 'status', '--porcelain')),
      );
    }),
    T('62 git gives up while writing', async ({ P, ok, copy }) => {
      W(P, 'ro/x', 'x\n');
      W(P, 'run.sh', 'r\n');
      fs.symlinkSync('a.txt', P + '/ln');
      W(P, 'z.txt', 'z\n');
      W(P, 'gone', 'g\n');
      ci(P);
      const c = await copy();
      W(c.at, 'a.txt', 'AG\n');
      W(c.at, 'ro/x', 'AG\n');
      W(c.at, 'z.txt', 'AG\n');
      W(c.at, 'new/n.txt', 'n');
      fs.chmodSync(c.at + '/run.sh', 0o755);
      fs.rmSync(c.at + '/ln');
      fs.symlinkSync('b.txt', c.at + '/ln');
      fs.rmSync(c.at + '/gone');
      W(P, 'p', 'p');
      ci(P);
      W(P, 'b.txt', 'UNSAVED');
      fs.chmodSync(P + '/ro', 0o555);
      const s = snap(P), r = await bi(c);
      fs.chmodSync(P + '/ro', 0o755);
      ok('says so and names them', /stopped partway/.test(r.no) && !/Nothing was changed/.test(r.no), J(r));
      ok('yours untouched, nothing committed', R(P, 'b.txt') === 'UNSAVED');
      g(P, 'clean', '-fd');
      g(P, 'checkout', '--', 'a.txt', 'z.txt', 'run.sh', 'ln', 'gone', 'ro/x');
      ok('then in', (await bi(c)).n === 7);
    }),
    T('63 a filter that fails', async ({ P, ok, copy }) => {
      W(P, '.gitattributes', '*.big filter=f\n');
      g(P, 'config', 'filter.f.clean', 'cat');
      g(P, 'config', 'filter.f.smudge', 'cat');
      g(P, 'config', 'filter.f.required', 'true');
      W(P, 'm.big', '1\n');
      W(P, 'z.txt', 'z\n');
      ci(P);
      const c = await copy();
      W(c.at, 'a.txt', 'AG\n');
      W(c.at, 'm.big', '2\n');
      W(c.at, 'z.txt', 'AG\n');
      ci(c.at);
      W(P, 'p', 'p');
      ci(P);
      g(P, 'config', 'filter.f.smudge', 'false');
      const r = await bi(c);
      ok('says so before anything is written', /filter of the project doesn’t work.*Nothing was changed/.test(r.no) && R(P, 'a.txt').startsWith('one'), J(r));
    }),
    T('64 no commit possible, something else staged', async ({ P, ok, copy }) => {
      const c = await copy();
      W(c.at, 'a.txt', 'AG\n');
      ci(c.at);
      W(P, 'p', 'p');
      ci(P);
      W(P, 'b.txt', 'STAGED');
      g(P, 'add', 'b.txt');
      W(P, '.git/refs/heads/main.lock', '');
      const r = await bi(c);
      fs.rmSync(P + '/.git/refs/heads/main.lock');
      ok('says the files are in', /The files are in p/.test(r.no), J(r));
    }),
    T('65 closed right after putting side by side', async ({ P, ok, copy }) => {
      g(P, 'switch', '-c', 'r1');
      W(P, 'r1only', 'r');
      ci(P);
      g(P, 'switch', 'main');
      const c = await copy();
      W(c.at, 'w', 'w');
      g(P, 'switch', 'r1');
      const old = JSON.parse(J(c));
      await mt(c);
      g(P, 'switch', 'main');
      const r = await bi(old);
      ok('asks', r.more === 1 && !has(P, 'r1only'), J(r));
    }),
    T('66 a branch from before is gone for good', async ({ P, ok, copy }) => {
      const c = await copy();
      W(c.at, 'w', 'w');
      c.also = ['0123456789012345678901234567890123456789'];
      const r = await bi(c);
      ok('in', r.n === 1, J(r));
    }),
    T('67 you stopped tracking a file, they delete it', async ({ P, ok, copy }) => {
      W(P, 'cfg', 'c\n');
      ci(P);
      const c = await copy();
      fs.rmSync(c.at + '/cfg');
      W(c.at, 'w', 'w');
      ci(c.at);
      g(P, 'rm', '--cached', 'cfg');
      W(P, '.gitignore', 'cfg\n');
      const r = await bi(c);
      ok('yours stays', R(P, 'cfg') === 'c\n', J(r));
      ok('no false word', !/The files are in/.test(r.no || ''), J(r));
    }),
    ...[
      ['outputs hidden by a filter', (P) => W(P, 'n.nb', 'x\nOUT 1\n'), (P) => R(P, 'n.nb') === 'x\nOUT 1\n', 'n.nb'],
      ['typed the same', (P) => W(P, 'a.txt', 'AG\n'), (P) => R(P, 'a.txt') === 'AG\n', 'a.txt'],
      [
        'made executable',
        (P) => fs.chmodSync(P + '/a.txt', 0o755),
        (P) => (fs.statSync(P + '/a.txt').mode & 0o111) > 0,
        'a.txt',
      ],
      ['deleted', (P) => fs.rmSync(P + '/a.txt'), (P) => !has(P, 'a.txt'), 'a.txt'],
      ['line endings', (P) => W(P, 'a.txt', 'one\r\ntwo\r\nthree\r\n'), (P) => R(P, 'a.txt').includes('\r'), 'a.txt'],
      [
        'a folder moved away and linked',
        (P) => {
          fs.renameSync(P + '/d', P + '-d');
          fs.symlinkSync(P + '-d', P + '/d');
        },
        (P) => fs.lstatSync(P + '/d').isSymbolicLink(),
        'd/x',
      ],
    ].flatMap(([n, f, v, file], i) =>
      [true, false].map((sig) =>
        T('68' + i + (sig ? 'a refused by git, ' : 'b ') + n, async ({ P, ok, copy }) => {
          W(P, '.gitattributes', '*.nb filter=o\n');
          g(P, 'config', 'filter.o.clean', "sed '/^OUT/d'");
          g(P, 'config', 'core.autocrlf', 'input');
          W(P, 'n.nb', 'x\n');
          W(P, 'd/x', 'x\n');
          ci(P);
          const c = await copy();
          W(c.at, file, 'AG\n');
          ci(c.at);
          W(P, 'p', 'p');
          ci(P);
          if (sig) g(P, 'config', 'merge.verifySignatures', 'true');
          f(P);
          const r = await bi(c);
          ok('yours as it was', v(P), J(r));
          if (sig) ok('not in', !!r.no && /Nothing was changed/.test(r.no), J(r));
        })
      )
    ),
    T('69 only capitals change, git refuses', async ({ P, ok, copy }) => {
      W(P, 'README.md', 'r\n');
      ci(P);
      const c = await copy();
      g(c.at, 'mv', 'README.md', 'readme.md');
      ci(c.at);
      W(P, 'p', 'p');
      ci(P);
      g(P, 'config', 'merge.verifySignatures', 'true');
      const r = await bi(c);
      ok('still there', fs.readdirSync(P).includes('README.md') && R(P, 'README.md') === 'r\n', J(r));
    }),
    T('70 their amended start', async ({ P, ok, copy }) => {
      g(P, 'branch', 'release');
      W(P, 'unreleased', 'u');
      ci(P);
      const c = await copy();
      W(c.at, 'w', 'w');
      g(c.at, 'add', '-A');
      g(c.at, 'commit', '--amend', '-m', 'mine');
      g(P, 'switch', 'release');
      const r = await bi(c);
      ok('asks', r.more > 0 && !has(P, 'unreleased'), J(r));
    }),
    T('71 squashed after sorting out', async ({ P, ok, copy }) => {
      g(P, 'switch', '-c', 'r1');
      W(P, 'r1only', 'r');
      ci(P);
      g(P, 'switch', 'main');
      const c = await copy();
      W(c.at, 'w', 'w');
      g(P, 'switch', 'r1');
      await mt(c);
      g(c.at, 'commit', '--no-edit');
      g(c.at, 'reset', '--soft', 'main');
      g(c.at, 'commit', '-m', 'one');
      g(P, 'switch', 'main');
      const r = await bi(c);
      ok('asks', r.more > 0 && !has(P, 'r1only'), J(r));
    }),
    T('72 edits you told git not to notice', async ({ P, ok, copy }) => {
      const c = await copy(), d = await copy('D');
      W(c.at, 'a.txt', 'AG\n');
      W(d.at, 'b.txt', 'AG\n');
      g(P, 'update-index', '--assume-unchanged', 'a.txt');
      g(P, 'update-index', '--skip-worktree', 'b.txt');
      W(P, 'a.txt', 'LOCAL');
      W(P, 'b.txt', 'LOCAL');
      const r = await bi(c), q = await bi(d);
      ok('yours stay', R(P, 'a.txt') === 'LOCAL' && R(P, 'b.txt') === 'LOCAL', J([r, q]));
      ok('said', r.no && q.no, J([r, q]));
    }),
    ...[false, true].map((both) =>
      T('73' + (both ? 'b' : 'a') + ' what a filter leaves out', async ({ P, ok, copy }) => {
        W(P, '.gitattributes', '*.nb filter=nb\n');
        g(P, 'config', 'filter.nb.clean', both ? 'cat' : "sed '/^OUT/d'");
        W(P, 'n.nb', 'code\n');
        ci(P);
        const c = await copy();
        W(c.at, 'n.nb', 'code 2\n' + (both ? '' : 'OUT: hours\n'));
        await bi(c);
        if (both) return ok('goes', await C.clear(c));
        ok('kept', !await C.clear(c) && R(c.at, 'n.nb').includes('OUT'));
        W(P, 'n.nb', 'code 3\n');
        ci(P);
        await C.follow(c);
        ok('not written over', R(c.at, 'n.nb').includes('OUT'));
      })
    ),
    T('73c your own results in a notebook', async ({ P, ok, copy }) => {
      W(P, '.gitattributes', '*.nb filter=nb\n');
      g(P, 'config', 'filter.nb.clean', "sed '/^OUT/d'");
      W(P, 'n.nb', 'code\n');
      ci(P);
      W(P, 'n.nb', 'code\nOUT mine\n');
      const c = await copy();
      W(c.at, 'n.nb', 'code 2\n');
      const r = await bi(c);
      ok('said', /n\.nb.*isn’t saved in git/.test(r.no), J(r));
      ok('still there', R(P, 'n.nb').includes('OUT mine'));
      W(P, 'n.nb', 'code\n');
      ok('then in', (await bi(c)).n === 1);
    }),
    T('74 ignored results in the way of sorting out', async ({ P, ok, copy }) => {
      W(P, '.gitignore', '.env\nout/\n');
      ci(P);
      const c = await copy();
      W(c.at, '.env', 'KEY');
      W(c.at, 'out/r', 'RES');
      W(c.at, 'a.txt', 'AG\n');
      W(P, '.env', 'p');
      W(P, 'out/r', 'p');
      W(P, 'a.txt', 'US\n');
      g(P, 'add', '-f', '-A');
      g(P, 'commit', '-m', 'x');
      await bi(c);
      const m = await mt(c);
      ok('said', /in the way/.test(m.no || m || ''), J(m));
      ok('still there', R(c.at, '.env') === 'KEY' && R(c.at, 'out/r') === 'RES');
    }),
    ...['filter', 'folder'].map((k) =>
      T('75' + k[1] + ' an update that stops partway, ' + k, async ({ P, ok, copy }) => {
        W(P, '.gitattributes', '*.big filter=f\n');
        g(P, 'config', 'filter.f.clean', 'cat');
        g(P, 'config', 'filter.f.smudge', 'cat');
        g(P, 'config', 'filter.f.required', 'true');
        W(P, 'm.big', '1\n');
        W(P, 'ro/x', 'x\n');
        ci(P);
        const c = await copy();
        W(P, 'a.txt', 'US\n');
        W(P, k === 'filter' ? 'm.big' : 'ro/x', '2\n');
        W(P, 'added', 'a');
        ci(P);
        k === 'filter' ? g(P, 'config', 'filter.f.smudge', 'false') : fs.chmodSync(c.at + '/ro', 0o555);
        await C.follow(c);
        g(P, 'config', 'filter.f.smudge', 'cat');
        fs.chmodSync(c.at + '/ro', 0o755);
        g(P, 'revert', '--no-edit', 'HEAD');
        W(c.at, 'w', 'w');
        let r = await bi(c);
        if (k === 'folder') {
          ok('says what is wrong', /added should have gone/.test(r.no), J(r));
          fs.rmSync(c.at + '/added');
          r = await bi(c);
        }
        ok('only theirs', r.n === 1 && R(P, 'm.big') === '1\n' && R(P, 'a.txt').startsWith('one') && !has(P, 'added'), J(r));
      })
    ),
    ...['follow', 'sort'].map((k) =>
      T('75' + k[0] + 'x a deleted file git leaves lying, ' + k, async ({ P, ok, copy }) => {
        W(P, 'ro/x', 'x\n');
        W(P, 'ro/y', 'y\n');
        ci(P);
        const c = await copy();
        if (k === 'sort') W(c.at, 'a.txt', 'AG\n');
        fs.rmSync(P + '/ro/x');
        W(P, 'a.txt', 'US\n');
        ci(P);
        if (k === 'sort') await bi(c);
        fs.chmodSync(c.at + '/ro', 0o555);
        k === 'sort' ? await mt(c) : await C.follow(c);
        W(c.at, k === 'sort' ? 'a.txt' : 'w', 'BOTH\n');
        const r = await bi(c);
        ok('refused while it can’t go', /should have gone/.test(r.no) && !has(P, 'ro/x'), J(r));
        fs.chmodSync(c.at + '/ro', 0o755);
        fs.rmSync(c.at + '/ro/x');
        const q = await bi(c);
        ok('then only theirs', q.n === 1 && !has(P, 'ro/x') && !has(c.at, 'ro/x'), J(q));
      })
    ),
    ...[['capitals', (P) => g(P, 'mv', 'README.md', 'readme.md'), 'readme.md'], ['a folder', (P) => {
      g(P, 'mv', 'src', 's2');
      g(P, 'mv', 's2', 'Src');
    }, 'Src/x'], ['a link left behind', (P) => {
      g(P, 'mv', 'd', 'e');
      fs.symlinkSync('e', P + '/d');
    }, 'e/x']].flatMap(([n, f, file], i) =>
      ['follow', 'sort'].map((k) =>
        T('78' + i + k[0] + ' renamed: ' + n + ', ' + k, async ({ P, ok, copy }) => {
          W(P, 'README.md', 'r\n');
          W(P, 'src/x', 'x\n');
          W(P, 'd/x', 'x\n');
          ci(P);
          const c = await copy();
          if (k === 'sort') {
            W(c.at, 'a.txt', 'AG\n');
            W(P, 'a.txt', 'US\n');
          }
          f(P);
          ci(P);
          if (k === 'sort') {
            await bi(c);
            await mt(c);
            W(c.at, 'a.txt', 'BOTH\n');
          } else {
            await C.follow(c);
            W(c.at, 'w', 'w');
          }
          const r = await bi(c);
          ok('in', r.n === 1, J(r));
          ok('still in the project', g(P, 'ls-files').split('\n').includes(file) && has(P, file));
        })
      )
    ),
    T('79 results in their notebook before sorting out', async ({ P, ok, copy }) => {
      W(P, '.gitattributes', '*.nb filter=nb\n');
      g(P, 'config', 'filter.nb.clean', "sed '/^OUT/d'");
      W(P, 'n.nb', 'code\n');
      ci(P);
      const c = await copy();
      W(c.at, 'n.nb', 'code 2\nOUT hours\n');
      W(P, 'n.nb', 'code 3\n');
      ci(P);
      await bi(c);
      const m = await mt(c);
      ok('said', /isn’t saved in git/.test(m.no || m), J(m));
      ok('still there', R(c.at, 'n.nb').includes('OUT hours'));
    }),
    T('80 build output in a submodule', async ({ D, P, ok, copy }) => {
      const L = D + '/lib', al = ['-c', 'protocol.file.allow=always'];
      init(L);
      W(L, 'l', 'l');
      ci(L);
      g(P, ...al, 'submodule', 'add', L, 'lib');
      ci(P);
      const c = await copy();
      g(c.at, ...al, 'submodule', 'update', '--init');
      W(c.at, 'lib/build.o', 'o');
      W(c.at, 'w', 'w');
      const r = await bi(c);
      ok('in', r.n === 1, J(r));
    }),
    T('81 large files that were not fetched', async ({ P, ok, copy }) => {
      W(P, '.gitattributes', '*.bin filter=lfs\n');
      g(P, 'config', 'filter.lfs.clean', 'sed s/BIG/ptr/');
      g(P, 'config', 'filter.lfs.smudge', 'sed s/ptr/BIG/');
      W(P, 'x.bin', 'BIG 1\n');
      ci(P);
      W(P, 'x.bin', 'ptr 1\n');
      g(P, 'update-index', '-q', '--refresh');
      const c = await copy();
      W(c.at, 'w', 'w');
      W(c.at, 'x.bin', 'BIG 2\n');
      const r = await bi(c);
      ok('not taken for a notebook', r.n === 2 || !/notebook/.test(r.no), J(r));
    }),
    T('82 a folder they stopped tracking', async ({ P, ok, copy }) => {
      W(P, 'dist/o.js', 'o\n');
      ci(P);
      const c = await copy();
      g(c.at, 'rm', '-r', '--cached', 'dist');
      W(c.at, '.gitignore', 'dist/\n');
      W(c.at, 'a.txt', 'AG\n');
      W(P, 'a.txt', 'US\n');
      ci(P);
      await bi(c);
      const m = await mt(c);
      ok('side by side', m.marked?.[0] === 'a.txt', J(m));
      ok('theirs still there', has(c.at, 'dist/o.js'));
    }),
    T('83 an update that left a file missing', async ({ P, ok, copy }) => {
      W(P, 'm', '1\n');
      ci(P);
      const c = await copy();
      c.odd = [['m', '', false, g(P, 'rev-parse', 'HEAD').trim()]];
      fs.rmSync(c.at + '/m');
      ci(c.at);
      const r = await bi(c), cmd = /run “git (.*)” there/.exec(r.no)?.[1];
      ok('refused', !!cmd && has(P, 'm'), J(r));
      g(c.at, ...(cmd || 'status').split(' '));
      W(c.at, 'w', 'w');
      const q = await bi(c);
      ok('then in', q.n === 1 && has(P, 'm'), J(q));
      fs.rmSync(P + '/m');
      ci(P);
      await C.follow(c);
      W(c.at, 'w2', 'w');
      ok('and never stuck', (await bi(c)).n === 1 && !has(P, 'm'));
    }),
    T('84 you moved a submodule on, no clash', async ({ D, P, ok, copy }) => {
      const L = D + '/lib', al = ['-c', 'protocol.file.allow=always'];
      init(L);
      W(L, 'l', 'l');
      ci(L);
      g(P, ...al, 'submodule', 'add', L, 'lib');
      ci(P);
      const c = await copy();
      g(c.at, ...al, 'submodule', 'update', '--init');
      W(L, 'z', 'z');
      ci(L);
      g(P + '/lib', ...al, 'pull');
      ci(P);
      const now = g(P, 'rev-parse', 'HEAD:lib');
      await C.follow(c);
      W(c.at, 'w', 'w');
      const r = await bi(c);
      ok('says the remedy', /git submodule update/.test(r.no), J(r));
      g(c.at, ...al, 'submodule', 'update');
      const q = await bi(c);
      ok('then in', q.n === 1 && g(P, 'rev-parse', 'HEAD:lib') === now, J(q));
    }),
    T('85 no longer ignored', async ({ P, ok, copy }) => {
      W(P, '.gitignore', 'out/\n');
      ci(P);
      const c = await copy();
      W(c.at, 'out/result', 'R');
      W(P, '.gitignore', '\n');
      ci(P);
      await C.follow(c);
      W(c.at, 'w', 'w');
      const r = await bi(c);
      ok('nobody is told to delete it', !/delete it/.test(r.no || ''), J(r));
      ok('still there', R(c.at, 'out/result') === 'R');
    }),
    T('86a they committed a leftover', async ({ P, ok, copy }) => {
      W(P, 'ro/x', 'x\n');
      W(P, 'ro/y', 'y\n');
      ci(P);
      const c = await copy();
      fs.rmSync(P + '/ro/x');
      ci(P);
      fs.chmodSync(c.at + '/ro', 0o555);
      await C.follow(c);
      fs.chmodSync(c.at + '/ro', 0o755);
      W(c.at, 'w', 'w');
      ci(c.at, 'all');
      await C.follow(c);
      const r = await bi(c);
      ok('not back in the project', !has(P, 'ro/x') && /should have gone/.test(r.no), J(r));
      fs.rmSync(c.at + '/ro/x');
      const q = await bi(c);
      ok('then in', q.n === 1 && !has(P, 'ro/x'), J(q));
    }),
    T('86b they committed a gap', async ({ P, ok, copy }) => {
      W(P, 'm', '1\n');
      ci(P);
      const c = await copy();
      c.odd = [['m', '', false, g(P, 'rev-parse', 'HEAD').trim()]];
      fs.rmSync(c.at + '/m');
      ci(c.at);
      W(P, 'p', 'p');
      ci(P);
      await C.follow(c);
      const r = await bi(c);
      ok('not gone from the project', has(P, 'm') && /isn’t right yet/.test(r.no), J(r));
      g(P, 'rm', 'm');
      ci(P, 'rm');
      W(c.at, 'w', 'w');
      const q = await bi(c);
      ok('not stuck once you delete it', q.n === 1, J(q));
    }),
    T('87 a name with a space in a command', async ({ P, ok, copy }) => {
      W(P, '.gitattributes', '*.nb filter=nb\n');
      g(P, 'config', 'filter.nb.clean', "sed '/^OUT/d'");
      W(P, 'my n.nb', 'code\n');
      ci(P);
      W(P, 'my n.nb', 'code\nOUT\n');
      const c = await copy();
      W(c.at, 'my n.nb', 'code 2\n');
      const r = await bi(c);
      ok('in quotes', /checkout -- 'my n\.nb'”/.test(r.no), J(r));
    }),
    T('88 pulled with rebase after bringing in', async ({ P, ok, copy }) => {
      g(P, 'branch', 'up');
      W(P, 'mine', 'm');
      ci(P);
      const c = await copy();
      W(c.at, 'w', 'w');
      await bi(c);
      g(P, 'switch', 'up');
      W(P, 'new.txt', 'n');
      ci(P);
      g(P, 'switch', 'main');
      g(P, 'rebase', 'up');
      await C.follow(c);
      ok('follows', has(c.at, 'new.txt'));
      W(c.at, 'w2', 'w');
      const r = await bi(c);
      ok('no question', r.n === 1, J(r));
      ok('goes', await C.clear(c));
    }),
    T('89 squashed on a server, branch deleted', async ({ P, ok, copy }) => {
      g(P, 'switch', '-c', 'feat');
      const c = await copy(), d = await copy('D');
      W(c.at, 'w', 'w');
      await bi(c);
      W(d.at, 'v', 'v');
      await bi(d);
      W(P, 'f', 'f');
      ci(P);
      g(P, 'switch', 'main');
      g(P, 'merge', '--squash', 'feat');
      g(P, 'commit', '-m', 'sq');
      W(P, 'later', 'l');
      ci(P);
      g(P, 'branch', '-D', 'feat');
      await C.follow(c);
      ok('follows', has(c.at, 'later'));
      ok('and may go', await C.clear(d));
    }),
    T('90 undone for real stays', async ({ P, ok, copy }) => {
      const c = await copy();
      W(P, 'p', 'p');
      ci(P);
      W(c.at, 'w', 'w');
      await bi(c);
      g(P, 'reset', '--hard', 'HEAD~1');
      W(P, 'q', 'q');
      ci(P);
      await C.follow(c);
      ok('still there', has(c.at, 'w'));
      ok('not cleared', !await C.clear(c));
    }),
    T('91 the project has moved', async ({ D, P, ok, copy }) => {
      const c = await copy();
      W(c.at, 'w', 'w');
      fs.renameSync(P, D + '/new p');
      const r = await bi(c), cmd = /run “git (worktree repair) (.*?)”/.exec(r.no);
      ok('names the way out', !!cmd, J(r));
      g(D + '/new p', 'worktree', 'repair', c.at);
      const q = await bi(c);
      ok('then in', q.n === 1 && has(D + '/new p', 'w') && c.name === 'new p', J(q));
    }),
    T('92 only part of the project checked out', async ({ P, ok, copy }) => {
      W(P, 'app/a', 'a');
      W(P, 'docs/d', 'd');
      ci(P);
      g(P, 'sparse-checkout', 'set', 'app');
      const c = await copy();
      W(c.at, 'docs/new', 'n');
      const r = await bi(c);
      ok('in', r.n === 1 && g(P, 'ls-files').includes('docs/d'), J(r));
    }),
    T('93 in the middle of a bisect', async ({ P, ok, copy }) => {
      g(P, 'branch', 'x');
      for (const i of [1, 2, 3, 4]) {
        W(P, 'n' + i, 'n');
        ci(P);
      }
      const c = await copy();
      g(P, 'bisect', 'start', 'HEAD', 'x');
      await C.follow(c);
      ok('stays', has(c.at, 'n4'));
      g(P, 'bisect', 'reset');
    }),
    T('76 commits they left behind', async ({ P, ok, copy }) => {
      const c = await copy();
      g(c.at, 'checkout', '--detach');
      W(c.at, 'res', 'r');
      ci(c.at);
      const w = g(c.at, 'rev-parse', 'HEAD').trim();
      g(c.at, 'switch', c.branch);
      ok('cleared', await C.clear(c));
      ok('pointer', g(P, 'for-each-ref', '--contains', w, '--format=%(refname)').includes('refs/open-plan/kept/'));
    }),
    T('77 commits inside a submodule that is ignored', async ({ D, P, ok, copy }) => {
      const L = D + '/lib', al = ['-c', 'protocol.file.allow=always'];
      init(L);
      W(L, 'l', 'l');
      ci(L);
      g(P, ...al, 'submodule', 'add', L, 'lib');
      g(P, 'config', '-f', '.gitmodules', 'submodule.lib.ignore', 'all');
      ci(P);
      const c = await copy();
      g(c.at, ...al, 'submodule', 'update', '--init');
      W(c.at, 'lib/z', 'z');
      g(c.at + '/lib', 'add', '-A');
      g(c.at + '/lib', '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', 'commit', '-m', 'z');
      const was = g(P, 'rev-parse', 'HEAD:lib'), r = await bi(c);
      ok('pointer stays', g(P, 'rev-parse', 'HEAD:lib') === was, J(r));
    }),
    T('57 sort out on a branch without the start', async ({ P, ok, copy }) => {
      g(P, 'branch', 'release');
      W(P, 'unreleased', 'x');
      ci(P);
      const c = await copy();
      W(c.at, 'a.txt', 'AG\n');
      W(P, 'a.txt', 'US\n');
      ci(P);
      await bi(c);
      g(P, 'switch', 'release');
      await mt(c);
      const r = await bi(c);
      ok('asks', r.more > 0 && !has(P, 'unreleased'), J(r));
    }),
    T('58 another branch before you confirm', async ({ P, ok, copy }) => {
      g(P, 'branch', 'older');
      W(P, 'x1', '1');
      ci(P);
      g(P, 'branch', 'release');
      W(P, 'x2', '2');
      ci(P);
      const c = await copy();
      W(c.at, 'w', 'w');
      g(P, 'switch', 'release');
      const r = await bi(c);
      g(P, 'switch', 'older');
      const q = await C.bringIn(c, 'x', r.into);
      ok('asks again', q.more === 2 && q.into === 'older' && !has(P, 'x1'), J(q));
    }),
    T('59 half a conflict left', async ({ P, ok, copy }) => {
      const c = await copy();
      W(c.at, 'a.txt', 'AG\n');
      W(P, 'a.txt', 'US\n');
      ci(P);
      await bi(c);
      await mt(c);
      W(c.at, 'a.txt', '<<<<<<< HEAD\nBOTH\n');
      ok('half', (await bi(c)).half);
      W(c.at, 'a.txt', 'BOTH\n');
      ok('in', (await bi(c)).n === 1);
    }),
    T('60 markers traded for others', async ({ P, ok, copy }) => {
      const D = '<<<<<<< HEAD\nx\n>>>>>>> y\n';
      W(P, 'd.md', 'doc\n' + D + '\n1\n2\n3\n4\nline\n');
      ci(P);
      const c = await copy();
      W(c.at, 'd.md', 'doc\n\n1\n2\n3\n4\nAG\n');
      W(P, 'd.md', 'doc\n' + D + '\n1\n2\n3\n4\nUS\n');
      ci(P);
      await bi(c);
      await mt(c);
      const r = await bi(c);
      ok('half', r.half, J(r));
    }),
    T('61 you moved a submodule on, and a clash', async ({ D, P, ok, copy }) => {
      const L = D + '/lib', al = ['-c', 'protocol.file.allow=always'];
      init(L);
      W(L, 'l', 'l');
      ci(L);
      g(P, ...al, 'submodule', 'add', L, 'lib');
      ci(P);
      const c = await copy();
      W(c.at, 'a.txt', 'AG\n');
      W(P, 'a.txt', 'US\n');
      W(L, 'z', 'z');
      ci(L);
      g(P + '/lib', ...al, 'pull');
      ci(P);
      await bi(c);
      await mt(c);
      W(c.at, 'a.txt', 'BOTH\n');
      const r = await bi(c);
      ok('in', r.n === 1, J(r));
    }),
    T('48 odd names', async ({ D, ok }) => {
      const P = D + '/it\'s "odd" ü $x ';
      init(P);
      W(P, 'a', 'a');
      ci(P);
      g(P, 'switch', '-c', 'a=b');
      const c = (await C.make(P, 'Zoë', D + '/k')).copy;
      W(P, 'p', 'p');
      ci(P);
      W(c.at, 'w', 'w');
      const r = await bi(c);
      ok('in', r.n === 1 && r.into === 'a=b', J(r));
      ok('goes', await C.clear(c));
    }),
    T('17 the project’s version wins', async ({ P, ok, copy }) => {
      const c = await copy();
      W(c.at, 'a.txt', 'A\n');
      W(P, 'a.txt', 'P\n');
      ci(P);
      await bi(c);
      await mt(c);
      W(c.at, 'a.txt', 'P\n');
      const r = await bi(c);
      ok('settled', r.n === 0 && !r.clash, J(r));
      W(P, 'later', 'l');
      ci(P);
      await C.follow(c);
      ok('follows again', has(c.at, 'later'));
      ok('goes', await C.clear(c));
    }),
    T('18 failing hook on checkout', async ({ P, ok, copy }) => {
      hook(P, 'post-checkout', 'exit 1\n');
      const c = await copy();
      ok('still made', has(c.at, 'a.txt'));
    }),
    T('19a same name at once', async ({ ok, copy }) => {
      const L = await Promise.all([copy(), copy(), copy()]);
      ok('three', new Set(L.map((c) => c.branch)).size === 3);
    }),
    T('19b a branch called open-plan', async ({ P, ok, copy }) => {
      g(P, 'branch', 'open-plan');
      const c = await copy();
      W(c.at, 'w', 'w');
      ok('works', (await bi(c)).n === 1, c.branch);
    }),
    T('20 umlauts', async ({ P, ok, copy }) => {
      W(P, 'über uns.txt', 'u\n');
      ci(P);
      const c = await copy();
      W(c.at, 'über uns.txt', 'A\n');
      W(P, 'über uns.txt', 'P\n');
      ci(P);
      const r = await bi(c);
      ok('readable', r.clash?.[0].normalize() === 'über uns.txt', J(r));
      ok('found', (await mt(c)).marked?.length === 1);
    }),
    T('21 staged elsewhere', async ({ P, ok, copy }) => {
      const c = await copy();
      W(P, 'p', 'p');
      ci(P);
      W(c.at, 'a.txt', 'A\n');
      W(P, 'b.txt', 'staged');
      g(P, 'add', 'b.txt');
      const s = snap(P), r = await bi(c);
      ok('true reason', r.n === 1 || /staged changes/.test(r.no), J(r));
      if (r.no) ok('same', snap(P) === s);
    }),
    T('22 yours stay', async ({ P, ok, copy }) => {
      const c = await copy();
      W(c.at, 'new.txt', 'agent');
      W(P, 'new.txt', 'MINE');
      W(P, 'b.txt', 'edited');
      const r = await bi(c);
      ok('refused', !!r.no, J(r));
      ok('kept', R(P, 'new.txt') === 'MINE' && R(P, 'b.txt') === 'edited');
      fs.rmSync(P + '/new.txt');
      const q = await bi(c);
      ok('then in, edit kept', q.n === 1 && R(P, 'b.txt') === 'edited', J(q));
    }),
    T('25 a file of theirs that git ignores', async ({ P, ok, copy }) => {
      W(P, '.gitignore', 'cfg\n');
      ci(P);
      const c = await copy();
      W(c.at, 'cfg', 'agent');
      W(P, '.gitignore', '\n');
      W(P, 'cfg', 'p');
      ci(P);
      await C.follow(c);
      ok('kept', R(c.at, 'cfg') === 'agent');
    }),
    T('26 twenty at once', async ({ P, ok, copy }) => {
      const L = await Promise.all(Array.from({ length: 20 }, (_, i) => copy('N' + i)));
      L.forEach((c, i) => W(c.at, 'f' + i, 'x'));
      const r = await Promise.all(L.map((c) => bi(c)));
      ok('all in', r.every((x) => x.n === 1) && fs.readdirSync(P).filter((f) => /^f\d/.test(f)).length === 20, J(r.filter((x) => x.n !== 1)));
      ok('clean', !g(P, 'status', '--porcelain'));
      ok('gone', (await Promise.all(L.map((c) => C.clear(c)))).every(Boolean) && g(P, 'worktree', 'list').split('\n').length === 1);
    }),
  ]);
});
