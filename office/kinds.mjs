// What people can run on. The first three have a connection of their own in agents.mjs; the rest share one, the Agent Client Protocol
// (https://agentclientprotocol.com). Another program that speaks it needs one line here, or can be added in the page under Connect.
import os from 'node:os';
import path from 'node:path';
/* get: how to install it, login: how to sign in, both for a terminal */
export const FIRST = {
  claude: { name: 'Claude Code', get: 'curl -fsSL https://claude.ai/install.sh | bash', login: 'claude' },
  codex: { name: 'Codex', get: 'curl -fsSL https://chatgpt.com/codex/install.sh | sh', login: 'codex login' },
  grok: { name: 'Grok', get: 'curl -fsSL https://x.ai/cli/unified/install.sh | bash', login: 'grok login' },
};
export const MORE = {
  gemini: { name: 'Gemini CLI', color: '#8ab4f8', bin: 'gemini', args: ['--acp'], get: 'npm install -g @google/gemini-cli', login: 'gemini' },
  copilot: { name: 'GitHub Copilot', color: '#9fd08c', bin: 'copilot', args: ['--acp'], get: 'npm install -g @github/copilot', login: 'copilot login' },
  devin: { name: 'Devin', color: '#6fc3df', bin: 'devin', args: ['acp'], get: 'curl -fsSL https://cli.devin.ai/install.sh | bash', login: 'devin auth login' },
  devincloud: { name: 'Devin Cloud', color: '#6fc3df', bin: 'devin', args: ['acp', '--cloud'], with: 'devin', login: 'devin auth login', away: true },
  /* known to the office, and shown only where they are installed */
  goose: { name: 'goose', bin: 'goose', args: ['acp'], login: 'goose configure', quiet: true },
  qwen: { name: 'Qwen Code', bin: 'qwen', args: ['--acp'], login: 'qwen', quiet: true },
  kimi: { name: 'Kimi', bin: 'kimi', args: ['acp'], login: 'kimi', quiet: true },
  kiro: { name: 'Kiro', bin: 'kiro-cli', args: ['acp'], login: 'kiro-cli login', quiet: true },
  vibe: { name: 'Mistral Vibe', bin: 'vibe-acp', args: [], login: 'vibe', quiet: true },
  auggie: { name: 'Auggie', bin: 'auggie', args: ['--acp'], login: 'auggie login', quiet: true },
  cline: { name: 'Cline', bin: 'cline', args: ['--acp'], login: 'cline auth', quiet: true },
  kilo: { name: 'Kilo', bin: 'kilo', args: ['acp'], login: 'kilo auth login', quiet: true },
};
/** Names of everything somebody here can run on. Own ones join it. */
export const KIND = { bot: 'Grok bot' };
for (const [k, v] of Object.entries({ ...FIRST, ...MORE })) KIND[k] = v.name;
const OWN = new Map();
/** One line as you would type it, cut into words. Nothing in it is run by a shell. */
export function words(line) {
  const L = [];
  let w = null, q = '';
  for (const c of String(line).trim()) {
    if (q) c === q ? q = '' : w += c;
    else if (c === '"' || c === '\'') q = c, w ??= '';
    else if (/\s/.test(c)) w !== null && L.push(w), w = null;
    else if (/[|&;<>`$]/.test(c)) throw new Error('Only one program and its options, please: no pipes, variables or several commands.');
    else w = (w ?? '') + c;
  }
  if (q) throw new Error('A quotation mark is missing.');
  if (w !== null) L.push(w);
  return L.map((x) => x.replace(/^~(?=\/|$)/, os.homedir()));
}
export function setOwn(list = []) {
  for (const k of OWN.keys()) delete KIND[k];
  OWN.clear();
  for (const o of list) {
    const [bin, ...args] = words(o.cmd);
    OWN.set(o.id, { name: o.name, bin, args, login: path.basename(bin), own: true });
    KIND[o.id] = o.name;
  }
}
/** How to start one that speaks the shared protocol, or undefined for the others. */
export const spec = (run) => MORE[run] || OWN.get(run);
export const shared = () => [...Object.keys(MORE), ...OWN.keys()];
/** What the page needs to know to show them. */
export const cards = () => shared().map((id) => (({ name, color, get, login, quiet, own, away, with: w }) => ({ id, name, color, get, login, quiet, own, away, with: w }))(spec(id)));
