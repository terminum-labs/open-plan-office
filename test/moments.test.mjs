// What happens in the same moment as the office's own step: Ctrl+C, a file saved, a branch switched. git is wrapped so that it happens exactly then.
import assert from 'node:assert/strict';
import { execFileSync as x, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
const TOP = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'openplan-moment-'))),
  real = x('which', ['git']).toString().trim(),
  COPIES = new URL('../office/copies.mjs', import.meta.url).href;
test.after(() => fs.rmSync(TOP, { recursive: true, force: true }));
fs.mkdirSync(TOP + '/bin');
fs.writeFileSync(
  TOP + '/bin/git',
  `#!/bin/sh
case " $* " in *" --ff-only "*)
  [ -f "$ON" ] && { echo TYPED >> "$(cat "$ON")"; rm "$ON"; }
  if [ -f "$SWI" ] && [ "$(pwd -P)" = "$(cat "$SWI")" ]; then c=$(cat "$SWI.cmd"); rm "$SWI"; ${real} $c >/dev/null 2>&1; fi;;
esac
exec ${real} "$@"
`,
  { mode: 0o755 },
);
process.env.ON = TOP + '/on';
process.env.SWI = TOP + '/swi';
process.env.PATH = TOP + '/bin:' + (process.env.PATH || '');
const C = await import(COPIES);
const project = (P) => {
  fs.mkdirSync(P, { recursive: true });
  const g = (...a) => x(real, a, { cwd: P, stdio: 'pipe' }).toString().trim();
  g('init', '-b', 'main');
  for (const [k, v] of [['user.name', 't'], ['user.email', 't@t'], ['commit.gpgsign', 'false']]) g('config', k, v);
  return g;
};
test('Ctrl+C in the middle of a merge: git finishes it all the same', async () => {
  const P = TOP + '/c', g = project(P + '/p');
  fs.writeFileSync(P + '/p/a', 'a');
  fs.writeFileSync(P + '/p/.gitattributes', 'w filter=wait\n');
  g('add', '-A');
  g('commit', '-m', 's'); /* while it writes the files into the project */
  g('config', 'filter.wait.clean', 'cat');
  g('config', 'filter.wait.smudge', `sh -c '[ "$(pwd -P)" = "${P}/p" ] && { touch "${P}/in"; sleep 1.5; }; cat'`);
  fs.writeFileSync(
    P + '/run.mjs',
    `import * as C from '${COPIES}'; import fs from 'node:fs'; import {execFileSync as x} from 'node:child_process'; const {copy:c}=await C.make('${P}/p','A','${P}/c'); fs.writeFileSync(c.at+'/w','w'); fs.writeFileSync('${P}/p/p','p'); x('git',['add','-A'],{cwd:'${P}/p'}); x('git',['commit','-qm','p'],{cwd:'${P}/p'}); await C.bringIn(c,'x');`,
  );
  const k = spawn('node', [P + '/run.mjs'], { detached: true, stdio: 'ignore' }), gone = new Promise((r) => k.on('exit', r));
  for (let i = 0; !fs.existsSync(P + '/in'); i++) assert.ok(i < 500, 'the merge never got there'), await new Promise((r) => setTimeout(r, 20));
  process.kill(-k.pid, 'SIGINT');
  await gone;
  await new Promise((r) => setTimeout(r, 2500));
  const ok = fs.existsSync(P + '/p/w') && !g('status', '--porcelain') && /Merge branch 'open-plan/.test(g('log', '-1', '--format=%s'));
  assert.ok(ok, g('status') + g('log', '--oneline'));
});
test('a line typed in the copy while it is brought up to date stays', async () => {
  const P = TOP + '/t/p', g = project(P);
  fs.writeFileSync(P + '/a.txt', 'one\n');
  g('add', '-A');
  g('commit', '-m', 's');
  const { copy: c } = await C.make(P, 'A', TOP + '/t/k');
  fs.writeFileSync(P + '/a.txt', 'two\n');
  g('add', '-A');
  g('commit', '-m', 'b');
  fs.writeFileSync(process.env.ON, c.at + '/a.txt');
  await C.follow(c);
  const ok = fs.readFileSync(c.at + '/a.txt', 'utf8') === 'one\nTYPED\n' && !fs.existsSync(process.env.ON);
  assert.ok(ok, fs.readFileSync(c.at + '/a.txt', 'utf8'));
});
for (const cmd of ['switch release', 'switch -c other', 'checkout --detach']) {
  test('you ' + cmd + ' in the moment of the merge', async () => {
    const D = TOP + '/s/' + cmd.replace(/\W+/g, '_'), P = D + '/p', g = project(P);
    fs.writeFileSync(P + '/a', 'a');
    g('add', '-A');
    g('commit', '-m', 's');
    g('branch', 'release');
    fs.writeFileSync(P + '/m', 'm');
    g('add', '-A');
    g('commit', '-m', 'm');
    const { copy: c } = await C.make(P, 'A', D + '/k');
    fs.writeFileSync(c.at + '/w', 'w');
    fs.writeFileSync(P + '/n', 'n');
    g('add', '-A');
    g('commit', '-m', 'n');
    const M = g('rev-parse', 'main'), R = g('rev-parse', 'release');
    fs.writeFileSync(process.env.SWI + '.cmd', cmd);
    fs.writeFileSync(process.env.SWI, fs.realpathSync(P));
    g('config', 'x.y', 'z');
    fs.writeFileSync(P + '/a', 'STAGED');
    g('add', 'a');
    fs.writeFileSync(P + '/a', 'STAGED and more');
    const st = g('status', '--porcelain');
    const r = await C.bringIn(c, 'x').catch((e) => e.message), un = /run “git (.*)” there/.exec(r)?.[1];
    let ok = /instead of main/.test(r) && un && g('rev-parse', 'main') === M;
    x(real, un.split(' '), { cwd: P });
    ok = ok && (cmd !== 'switch release' || g('rev-parse', 'release') === R) && !fs.existsSync(P + '/w') &&
      fs.readFileSync(P + '/a', 'utf8') === 'STAGED and more';
    assert.ok(ok, typeof r === 'string' ? r : JSON.stringify(r));
  });
}
