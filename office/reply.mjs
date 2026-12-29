#!/usr/bin/env node
// How one of your Grok bots answers in the office: it runs this on your computer with the name of a file that holds its code, and what it says comes in on
// standard input. The code itself never stands in the command, where others on this computer could read it.
import { createHmac, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { DATA } from './home.mjs';
const dir = DATA, name = process.argv[2] || '';
let token = name;
if (/^[0-9a-f]{8}$/.test(name)) {
  try {
    token = readFileSync(path.join(dir, 'bots', name), 'utf8').trim();
  } catch { /* the office says that it doesn't know it */ }
}
let text = process.argv.slice(3).join(' ');
if (!text) { for await (const c of process.stdin) text += c; }
try {
  const port = readFileSync(path.join(dir, 'port'), 'utf8').trim(),
    n = randomBytes(16).toString('hex'), at = `http://127.0.0.1:${port}`, to = { redirect: 'error', signal: AbortSignal.timeout(20000) };
  /* first make sure that it is the office that answers there, and not something else that took its place */
  const who = await (await fetch(`${at}/who?n=${n}`, to)).text();
  if (who !== createHmac('sha256', readFileSync(path.join(dir, 'door'), 'utf8').trim()).update('open-plan ' + n).digest('hex')) throw new Error('somebody else');
  const r = await fetch(`${at}/bot`, {
      ...to,
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token, text }),
    });
  console.log(r.ok ? 'Said in the office.' : 'The office did not know this code.');
  process.exit(r.ok ? 0 : 1);
} catch {
  console.log('The office is not open on this computer.');
  process.exit(1);
}
