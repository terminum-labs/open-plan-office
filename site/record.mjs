// Records what the practice agents say on the public page: node site/record.mjs <folder with Kokoro's files>, then open the address it prints and wait.
// It needs ffmpeg and a browser with WebGPU. The result goes to web/data/said. Run it again after changing a line; site/lines.mjs knows them all.
import { spawn } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import http from 'node:http';
import { join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SAID } from '../web/said.js';
import { lines } from './lines.mjs';
const web = fileURLToPath(new URL('../web/', import.meta.url)), files = process.argv[2], to = join(web, 'data/said'), all = await lines(), done = new Map();
/* what is there already is kept; delete web/data/said to record everything again */
const old = JSON.parse(await readFile(join(to, 'index.json'), 'utf8').catch(() => '{}'));
for (const [v] of SAID) {
  const b = await readFile(join(to, v + '.mp3')).catch(() => null);
  for (const [i, [w, t]] of all.entries()) if (w === v && b && old[v]?.[t]) done.set(i, b.subarray(old[v][t][0], old[v][t][0] + old[v][t][1]));
}
const L = all.map((x, i) => [...x, i]).filter(([, , i]) => !done.has(i));
const mp3 = (pcm, rate) =>
  new Promise((ok, no) => {
    const p = spawn('ffmpeg', [
        '-v',
        'error',
        '-f',
        'f32le',
        '-ar',
        String(rate),
        '-ac',
        '1',
        '-i',
        '-',
        '-c:a',
        'libmp3lame',
        '-b:a',
        '40k',
        '-write_xing',
        '0',
        '-id3v2_version',
        '0',
        '-f',
        'mp3',
        '-',
      ]),
      out = [];
    p.stdout.on('data', (c) => out.push(c));
    p.stderr.on('data', (c) => no(new Error(String(c))));
    p.on('close', () => ok(Buffer.concat(out)));
    p.stdin.end(pcm);
  });
const save = async () => {
  await mkdir(to, { recursive: true });
  const index = {};
  for (const [v] of SAID) {
    const parts = [], at = index[v] = {};
    let n = 0;
    for (const [i, [w, t]] of all.entries()) {
      if (w !== v) continue;
      const b = done.get(i);
      at[t] = [n, b.length];
      n += b.length;
      parts.push(b);
    }
    await writeFile(join(to, v + '.mp3'), Buffer.concat(parts));
  }
  await writeFile(join(to, 'index.json'), JSON.stringify(index));
};
const PAGE = `<!DOCTYPE html><meta charset="utf-8"><title>Recording</title><p id="p">Starting</p><script type="module">
import { aloud } from '/voice.js';
const L = await (await fetch('/lines')).json(), w = new Worker('/kokoro.js', { type: 'module' }), P = document.getElementById('p'), msg = { gpu: true, base: '/kokoro/' }, waits = new Map();
const ready = new Promise((ok, no) => w.onmessage = ({ data: d }) => { if (d.ready) ok(); else if (d.id != null) waits.get(d.id)(d); else if (d.error) no(new Error(d.error)); });
w.postMessage({ ...msg, start: true }); await ready;
let n = 0; for (const [voice, t, i] of L) {
  const d = await new Promise((ok) => { waits.set(i, ok); w.postMessage({ ...msg, id: i, text: aloud(t), voice, speed: 1 }); });
  if (d.error) throw new Error(d.error);
  await fetch('/save?i=' + i + '&rate=' + d.rate, { method: 'POST', body: d.pcm }); P.textContent = document.title = ++n + ' of ' + L.length;
}
P.textContent = document.title = await (await fetch('/done', { method: 'POST' })).text();
</script>`;
http.createServer(async (q, r) => {
  const u = new URL(q.url, 'http://x'), p = normalize(decodeURIComponent(u.pathname));
  try {
    if (p === '/') return r.writeHead(200, { 'content-type': 'text/html' }).end(PAGE);
    if (p === '/lines') return r.end(JSON.stringify(L));
    if (p === '/save' && q.method === 'POST') {
      const b = [];
      for await (const c of q) b.push(c);
      done.set(+u.searchParams.get('i'), await mp3(Buffer.concat(b), +u.searchParams.get('rate')));
      return r.end('ok');
    }
    if (p === '/done' && q.method === 'POST') {
      await save();
      return r.end('Finished');
    }
    const f = p.startsWith('/kokoro/') ? join(files, p.slice(8)) : join(web, p);
    if (p.endsWith('.js')) return r.writeHead(200, { 'content-type': 'text/javascript' }).end(await readFile(f));
    createReadStream(f).on('error', () => r.writeHead(404).end()).pipe(r);
  } catch (e) {
    r.writeHead(500).end(String(e));
  }
}).listen(+process.env.PORT || 4199, '127.0.0.1', () => console.log(`${L.length} sentences to record. Open http://localhost:4199/`));
