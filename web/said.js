// The public page speaks at once: what the practice agents can say was recorded with Kokoro (site/record.mjs), one file for each voice, fetched when that voice first speaks.
export const SAID = [['af_heart', 'f', 'Heart'], ['am_michael', 'm', 'Michael'], ['bf_emma', 'f', 'Emma'], ['am_puck', 'm', 'Puck'], ['af_nova', 'f', 'Nova'], ['bm_george', 'm', 'George'], ['af_sky', 'f', 'Sky'], ['am_fenrir', 'm', 'Fenrir']];
let index = null;
const packs = {};
/** The recording of a sentence, or null: then it is only read, not heard. */
export async function said(voice, text) {
  index ??= fetch('./data/said/index.json').then((r) => r.json()).catch(() => ({}));
  const at = (await index)[voice]?.[text.trim()];
  if (!at) return null;
  packs[voice] ??= fetch(`./data/said/${voice}.mp3`).then((r) => r.ok ? r.arrayBuffer() : Promise.reject(new Error('The voices did not arrive.')));
  try {
    return (await packs[voice]).slice(at[0], at[0] + at[1]);
  } catch {
    delete packs[voice];
    return null;
  }
}
