// Real voices. The page asks here, so a key stays in this program and never reaches the page.
import { createHash } from 'node:crypto';
import { createWriteStream, existsSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { DATA, S } from './room.mjs';
const GROK = [['ara', 'f'], ['eve', 'f'], ['rex', 'm'], ['leo', 'm'], ['sal', 'm']],
  key = (e) => e === 'eleven' ? process.env.ELEVENLABS_API_KEY || S.voice.keys.eleven : process.env.XAI_API_KEY || S.voice.keys.grok;
let list = null, of = '';
export const state = () => ({ engine: S.voice.engine, has: { eleven: !!key('eleven'), grok: !!key('grok') }, kokoro: kokoro() }),
  forget = () => list = null;
const bad = async (r) =>
  new Error(
    r.status === 401
      ? 'That key was not accepted.'
      : r.status === 402 || r.status === 429
      ? 'The voice account is out of credit or too busy.'
      : `The voice service answered ${r.status}.`,
  );
/** [{ id, name, sex }] for the chosen service. */
export async function voices(engine = S.voice.engine) {
  if (engine === 'grok') return GROK.map(([id, sex]) => ({ id, name: id[0].toUpperCase() + id.slice(1), sex }));
  if (engine !== 'eleven' || !key('eleven')) return [];
  if (list && of === key('eleven')) return list;
  const r = await fetch('https://api.elevenlabs.io/v1/voices', { headers: { 'xi-api-key': key('eleven') }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw await bad(r);
  of = key('eleven');
  return list = ((await r.json()).voices || []).map((v) => ({
    id: v.voice_id,
    name: v.name,
    sex: v.labels?.gender === 'female' ? 'f' : v.labels?.gender === 'male' ? 'm' : '',
  }));
}
export async function speech(text, voice) {
  const e = S.voice.engine, k = key(e);
  if (!k) throw new Error('Add a key for these voices first.');
  if (!/^[\w-]{2,64}$/.test(voice)) throw new Error('No such voice.');
  text = text.slice(0, 1200);
  const r = e === 'eleven'
    ? await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}/stream?output_format=mp3_44100_128`, {
      method: 'POST',
      headers: { 'xi-api-key': k, 'content-type': 'application/json' },
      body: JSON.stringify({ text, model_id: 'eleven_v4_turbo' }),
      signal: AbortSignal.timeout(20000),
    })
    : await fetch('https://api.grok.com/v1/tts', {
      method: 'POST',
      headers: { authorization: 'Bearer ' + k, 'content-type': 'application/json' },
      body: JSON.stringify({ text, voice_id: voice, language: 'en' }),
      signal: AbortSignal.timeout(20000),
    });
  if (!r.ok) throw await bad(r);
  return { type: r.headers.get('content-type') || 'audio/mpeg', data: Buffer.from(await r.arrayBuffer()) };
}
/* Kokoro, the free voice. Its files come from huggingface.co once and stay in this folder; the page reads them from here. */
const KDIR = path.join(DATA, 'kokoro'),
  /* one fixed state of the collection, and what each file has to add up to: another file under the same name is not taken */
  FROM = 'https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/1939ad2a8e416c0acfeecc08a694d14ef25f2231/',
  SUM = {
    'config.json': 'df34b4f930b23447cd4dc410fabfb42eb3f24e803e6c3f97d618fb359380a36f',
    'tokenizer.json': '77a02c8e164413299b4b4c403b14f8e0e1c1b727db4d46a09d6327b861060a34',
    'tokenizer_config.json': 'be1cb066d6ef6b074b3f15e6a6dd21ac88ff3cdaedf325f0aaed686c70f75d20',
    'voices/af_heart.bin': 'd583ccff3cdca2f7fae535cb998ac07e9fcb90f09737b9a41fa2734ec44a8f0b',
    'voices/af_bella.bin': 'f69d836209b78eb8c66e75e3cda491e26ea838a3674257e9d4e5703cbaf55c8b',
    'voices/bf_emma.bin': '669fe0647f9dd04fcab92f1439a40eeb4c8b4ab1f82e4996fe3d918ce4a63b73',
    'voices/af_nicole.bin': 'cd2191ab31b914ed7b318416b0e4440fdf392ddad9106a060819aa600a64f59a',
    'voices/af_sarah.bin': '4409fbc125afabacc615d94db5398d847006a737b0247d6892b7a9a0007a2f0a',
    'voices/af_kore.bin': '9be5221b6a941c04b561959b8ff0b06e809444dcc4ab7e75a7b23606f691819e',
    'voices/am_michael.bin': '1d1f21dd8da39c30705cd4c75d039d265e9bc4a2a93ed09bc9e1b1225eb95ba1',
    'voices/am_fenrir.bin': 'c27989f741f7ee34d273a39d8a595cc0837d35f5ced9a29b7cc162614616df43',
    'voices/am_puck.bin': 'fcf73c989033e9233e0b98713eca600c8c74dcc1614b37009d5450ff4a2274a0',
    'voices/bm_george.bin': 'c4b235a4c1f2cd3b939fed08b899ce9385638b763f7b73a59616c4fc9bd6c9bc',
    'voices/bm_fable.bin': 'f889083196807b4adb15e9204252165f503b8d33d3982e681c52443c49d798f1',
    'onnx/model.onnx': '8fbea51ea711f2af382e88c833d9e288c6dc82ce5e98421ea61c058ce21a34cb',
    'onnx/model_quantized.onnx': 'fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478',
  },
  MODEL = { gpu: 'onnx/model.onnx', cpu: 'onnx/model_quantized.onnx' },
  FILES = Object.keys(SUM).filter((f) => !f.startsWith('onnx/'));
let busy = null;
export const kokoroFile = (f) => Object.hasOwn(SUM, f) ? path.join(KDIR, f) : null;
export const kokoro = () => {
  const have = (f) => existsSync(path.join(KDIR, f)), small = FILES.every(have);
  return { gpu: small && have(MODEL.gpu), cpu: small && have(MODEL.cpu), load: busy };
};
export async function fetchKokoro(gpu, tell) {
  if (busy != null || kokoro()[gpu ? 'gpu' : 'cpu']) return tell(kokoro());
  busy = 0;
  const all = [MODEL[gpu ? 'gpu' : 'cpu'], ...FILES], total = gpu ? 335e6 : 101e6;
  let got = 0, last = 0;
  try {
    for (const f of all) {
      const to = path.join(KDIR, f);
      if (existsSync(to)) continue;
      mkdirSync(path.dirname(to), { recursive: true });
      const r = await fetch(FROM + f);
      if (!r.ok) throw new Error(`huggingface.co answered ${r.status}`);
      const w = createWriteStream(to + '.part'), sum = createHash('sha256');
      await pipeline(Readable.fromWeb(r.body), async function* (src) {
        for await (const c of src) {
          got += c.length;
          sum.update(c);
          busy = Math.min(.99, got / total);
          if (Date.now() - last > 300) {
            last = Date.now();
            tell(kokoro());
          }
          yield c;
        }
      }, w);
      if (sum.digest('hex') !== SUM[f]) {
        rmSync(to + '.part', { force: true });
        throw new Error(`${path.basename(f)} from huggingface.co isn’t the file it should be, so it was thrown away`);
      }
      renameSync(to + '.part', to);
    }
    busy = null;
    tell(kokoro());
  } catch (e) {
    busy = null;
    tell({ ...kokoro(), error: e.message });
  }
}
