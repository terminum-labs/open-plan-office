// What is ready on this computer, and what to do about the rest.
import { execFile } from 'node:child_process';
import { accessSync, constants, mkdirSync } from 'node:fs';
import { check, KIND } from './agents.mjs';
import { DATA } from './home.mjs';
import { FIRST, MORE, spec } from './kinds.mjs';
/* the main three always, the others only where they are */
const main = (k) => k in FIRST, of = (k) => FIRST[k] || spec(k);
export const lines = (runs) =>
  Object.entries(runs).filter(([k, v]) => main(k) || v !== 'missing').map(([k, v]) =>
    `${KIND[k]}: ${v === 'ready' ? 'ready' : v === 'signin' ? `installed, not signed in. Run: ${of(k).login}` : 'not installed'}`
  );
export async function doctor(say = console.log) {
  let well = true;
  say(`Node ${process.versions.node}: ready`);
  const git = await new Promise((ok) => execFile('git', ['--version'], (e, out) => ok(e ? null : /(\d+)\.(\d+)/.exec(out)))),
    fits = git && (+git[1] > 2 || +git[1] === 2 && +git[2] >= 38);
  say(!git ? 'git: not found. The office works, but agents can’t have their own copy of a project.' : fits ? `git ${git[0]}: ready` : `git ${git[0]}: own copies of a project need 2.38 or newer.`);
  try {
    mkdirSync(DATA, { recursive: true, mode: 0o700 });
    accessSync(DATA, constants.W_OK);
    say(`Notes are kept in ${DATA}`);
  } catch (e) {
    well = false;
    say(`The office can’t write to ${DATA}: ${e.message}`);
  }
  const runs = await check();
  for (const l of lines(runs)) say(l);
  const none = Object.entries(runs).filter(([k, v]) => main(k) && v === 'missing');
  if (none.length) {
    say(`\nTo add ${none.length > 1 ? 'one of them' : 'it'}, install it and sign in:`);
    for (const [k] of none) say(`  ${KIND[k]}\n    ${[of(k).get, of(k).login].join('\n    ')}`);
  }
  const more = Object.entries(MORE).filter(([k, v]) => v.get && runs[k] === 'missing').map(([, v]) => v.name);
  if (more.length) say(`\nAlso possible: ${more.join(', ')}, and anything else that speaks the Agent Client Protocol. See Connect in the office.`);
  if (!Object.values(runs).includes('ready')) {
    well = false;
    say('\nNo agent is ready yet. Until one is, the people in the office only practise.');
  }
  return well;
}
