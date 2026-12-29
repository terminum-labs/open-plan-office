// Makes the public copy of the office: node site/build.mjs [where to put it]
// The page takes only web/. Beside it goes open-plan.tgz, the whole program packed for people to install; the server never opens it, and
// hands it out only when told to. Who hosts it and where it leads is decided when it starts; see site/serve.mjs.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cp, mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { basename, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { brotliCompress, constants } from 'node:zlib';
import { shape } from './shape.mjs';

const ROOT = resolve(fileURLToPath(import.meta.url), '../..'), squeeze = promisify(brotliCompress);
const TITLE = 'Open Plan: an office where the people are AI agents',
  ABOUT = 'Walk around a 3D office in London, give the agents a job, take them to a meeting or the pub. Free, in your browser.';
export const files = async (dir) =>
  (await readdir(dir, { recursive: true, withFileTypes: true })).filter((e) => e.isFile() && !e.name.startsWith('.')).map((e) =>
    relative(dir, join(e.parentPath, e.name))
  );

/** The program itself, as `npm install -g` takes it. */
async function program(to) {
  /* only packs: it runs nothing and fetches nothing */
  const { stdout } = await promisify(execFile)('npm', ['pack', '--json', '--ignore-scripts', '--offline', '--pack-destination', to], { cwd: ROOT, maxBuffer: 1e8 }),
    j = JSON.parse(stdout), [p] = Array.isArray(j) ? j : Object.values(j);
  await rename(join(to, p.filename), join(to, 'open-plan.tgz'));
  return p.files.map((f) => f.path);
}
export async function build(to = join(ROOT, 'site/dist'), { give = true } = {}) {
  /* only ever clears a folder this program made */
  const there = await readdir(to).catch(() => []);
  if (there.length && !there.includes('version')) throw new Error(to + ' has other things in it. Choose an empty folder.');
  await rm(to, { recursive: true, force: true });
  await mkdir(to, { recursive: true });
  /* nothing hidden, such as a forgotten .env, and not the voice that would fetch things from elsewhere */
  await cp(join(ROOT, 'web'), to, { recursive: true, filter: (f) => !basename(f).startsWith('.') && basename(f) !== 'kokoro.js' });
  await cp(join(ROOT, 'site/card.jpg'), join(to, 'card.jpg')).catch(() => {});
  /* the room's shape, in the form that packs small */
  for (const f of await readdir(join(to, 'data/room'))) {
    if (!f.endsWith('.b64.json')) continue;
    await writeFile(join(to, 'data/room', f.replace('.b64.json', '.bin')), shape(await readFile(join(to, 'data/room', f), 'utf8')));
    await rm(join(to, 'data/room', f));
  }
  const L = await files(to), h = createHash('sha256');
  for (const f of L.toSorted()) h.update(f).update(await readFile(join(to, f)));
  const v = h.digest('hex').slice(0, 12);
  let page = await readFile(join(to, 'index.html'), 'utf8');
  const put = (a, b) => {
    if (page.split(a).length !== 2) throw new Error('index.html changed: ' + a);
    page = page.replace(a, () => b);
  };
  /* every file but the page itself has the version in its address, so a browser can keep it for good */
  put('<meta charset="utf-8">', `<meta charset="utf-8">\n    <base href="/v/${v}/">`);
  put(
    '<title>Open Plan</title>',
    `<title>${TITLE}</title>
    <meta name="description" content="${ABOUT}">
    <meta property="og:type" content="website"><meta property="og:title" content="${TITLE}"><meta property="og:description" content="${ABOUT}"><meta name="twitter:card" content="summary_large_image">
    <link rel="icon" href="./icon.svg" type="image/svg+xml">
    <!--host-->`,
  );
  await writeFile(join(to, 'index.html'), page);
  await writeFile(join(to, 'version'), v);
  /* packed small once, here, so the server has nothing to work out */
  const pack = L.filter((f) => /\.(js|css|html|json|txt|svg|bin)$/.test(f));
  for (let i = 0; i < pack.length; i += 8) {
    await Promise.all(
      pack.slice(i, i + 8).map(async (f) => {
        const b = await readFile(join(to, f)),
          z = await squeeze(b, { params: { [constants.BROTLI_PARAM_QUALITY]: b.length > 2e6 ? 9 : 10, [constants.BROTLI_PARAM_SIZE_HINT]: b.length } });
        if (z.length < b.length * .95) await writeFile(join(to, f + '.br'), z);
      }),
    );
  }
  let n = 0;
  for (const f of await files(to)) if (!f.endsWith('.br')) n += (await stat(join(to, f + '.br')).catch(() => stat(join(to, f)))).size;
  return { to, v, files: L.length, names: L, bytes: n, program: give ? await program(to) : null };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const r = await build(process.argv[2] && resolve(process.argv[2]));
  console.log(`The public office is in ${r.to}: ${r.files} files, ${(r.bytes / 1e6).toFixed(1)} MB to send in all, version ${r.v}`);
  console.log(`The program to install is open-plan.tgz, ${((await stat(join(r.to, 'open-plan.tgz'))).size / 1e6).toFixed(1)} MB`);
}
