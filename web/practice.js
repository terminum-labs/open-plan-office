// Small talk for the practice agents: a greeting or a question is answered, and only something to do becomes a job.
import { HOST } from './host.js';
const JOB = 'Give me something to do and I’ll show you how I work.',
  MORE = 'The button at the top right has the details.',
  ANY = /^(what|why|who|whose|when|where|which|how|is|are|am|do|does|did|was|were|will|would you (say|like)|have you|has|should|tell me (about )?(you|your))\b.*\??$|\?\s*$/i,
  HOSTED = [
    [/\b(terminum|hosted|hosting|who (made|built|runs) (this|it))\b.*\?|^who (made|built|runs)/i, ['Terminum runs this page.', MORE]],
    [/\b(price|pricing|cost|free|sign ?up|install|download|get (this|it|one|my own)|own office|open source|github)\b.*\?/i, [MORE]],
  ],
  TALK = [
    [/^$/, ['Hey! Good to see you.', JOB]],
    [/^(how are (you|things)|how('s| is) it going|how do you do|what'?s up|you (ok|good|alright))/i, ['All good here, thanks.', JOB], 'free'],
    [/^(what (are you|you) (working on|doing|up to)|what'?s your (job|task)|are you (busy|free)|anything (new|going on))/i, ['Nothing right now.', JOB], 'free'],
    [/^(who|what) are you|^(are|r) (you|u) (real|an? (ai|bot|robot|human|person|agent)|ai|human|claude|codex|grok|chatgpt|gpt)\b|what('s| is) (this|open plan)( place| thing| app| game)?\W*$|which model|what model|^is this real/i, [
      'I’m a practice agent, so I only act a job out.',
      'In your own office I’d be a real Claude Code, Codex or Grok.',
    ]],
    [/^what (can|do) (you|i|we) do|^how (does|do) (this|it|i|you|we) (work|use|start|play)|^(help|help me|what now|now what)\W*$|^what should i (do|ask|say)/i, ['Give me a job and watch me work through it.', 'You can also call a meeting, or take a few of us to the pub.']],
    [/^(can|do) you hear me/i, ['Loud and clear.', JOB]],
    [/^(thanks|thank you|thx|cheers|nice|great|cool|awesome|amazing|love it|well done|good job|perfect|ok|okay|wow|lol|haha)\b(?!.*\b(write|make|find|fix|build|check|draft|plan|now|then)\b)[\w\s,!.']{0,24}$/i, ['Any time.']],
    [/^(bye|goodbye|see you|see ya|good night|later)\b.{0,20}$/i, ['See you.']],
    [/\b(joke|something funny|make me laugh)\b/i, ['My last commit message said “final”.', 'So did the nine before it.']],
    ...(HOST ? HOSTED : []),
    [ANY, ['I can’t really answer that. I’m a practice agent.', JOB]],
  ],
  ASKED = /\b(can|could|would|will) (you|u)\b(?! (hear|see|talk|speak|dance|feel|think))(?: please)? \w+|^(please|write|make|find|fix|build|check|draft|plan|look|list|research|book|send|create|show|explain|review|sort|compare|summari[sz]e)\b/i;
/** An answer to small talk, or null when it is something to do. */
export function practice(text, st = 'free') {
  const t = text.trim().replace(/’/g, '\'').replace(/^@\w+[ ,:]*/, '').replace(/^(hi|hey|hello|hiya|howdy|yo|good (morning|afternoon|evening))\b( (there|everyone|everybody|all|team|guys|folks))?[ ,!.]*/i, '').trim(),
    bare = /^[A-Z][a-z]+[!.]*$/.test(t) && t.length + 8 > text.trim().length - 8 && t !== text.trim() ? '' : t;
  for (const [re, L, only] of TALK) {
    if (!re.test(bare)) continue;
    if (only && only !== st || re === ANY && ASKED.test(bare)) return null;
    return st === 'free' ? L.join(' ') : L.filter((x) => x !== JOB).join(' ');
  }
  return null;
}
export const LINES = [...new Set([...TALK, ...HOSTED].flatMap(([, L]) => [L.join(' '), ...L]))];
