#!/usr/bin/env node
// The command "open-plan": opens the office and shows it in your browser.
const HELP = `Open Plan: an office where the people are your AI agents.

  open-plan                 open the office and show it in your browser
  open-plan check           see what is ready on this computer, and what to do about the rest
  open-plan --port 4200     use another port (usually 4180)
  open-plan --no-open       don't open the browser
  open-plan --version       which version this is

Ctrl+C closes the office. Agents and conversations are kept for next time.`;
/* plain enough for an old Node to read this far and say so */
const [major] = process.versions.node.split('.').map(Number);
const stop = (t, code = 1) => {
  (code ? console.error : console.log)(t);
  process.exit(code);
};
if (major < 22) stop(`Open Plan needs Node 22 or newer, and this is ${process.version}. Get it from https://nodejs.org`);
const { parseArgs } = await import('node:util');
let o;
try {
  o = parseArgs({ allowPositionals: true, options: { port: { type: 'string', short: 'p' }, 'no-open': { type: 'boolean' }, version: { type: 'boolean', short: 'v' }, help: { type: 'boolean', short: 'h' } } });
} catch (e) {
  stop(`${e.message.split('. ')[0]}.\n\n${HELP}`);
}
const { values: v, positionals: [what, ...more] } = o;
if (v.help || what === 'help') stop(HELP, 0);
if (v.version) {
  const { readFileSync } = await import('node:fs');
  stop(JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version, 0);
}
if (what && what !== 'check' || more.length) stop(`I don't know “${[what, ...more].join(' ')}”.\n\n${HELP}`);
if (v.port !== undefined) {
  if (!/^\d+$/.test(v.port) || +v.port < 1024 || +v.port > 65535) stop('The port is a number from 1024 to 65535.');
  /* kept for other things: no browser opens a page there */
  if ([1719, 1720, 1723, 2049, 3659, 4045, 4190, 5060, 5061, 6000, 6566, 6665, 6666, 6667, 6668, 6669, 6679, 6697, 10080].includes(+v.port)) stop(`Browsers refuse to open port ${v.port}. Please choose another.`);
  process.env.PORT = v.port;
}
if (what === 'check') {
  const { doctor } = await import('../office/doctor.mjs');
  process.exit(await doctor() ? 0 : 1);
}
process.env.OFFICE_SHOW = v['no-open'] ? 'no' : 'yes';
await import('../office.mjs');
