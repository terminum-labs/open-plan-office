#!/usr/bin/env node
// a stand-in for Claude Code that uses a known number of tokens. "long" works in steps until it is stopped
import { appendFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
const out = (m) => process.stdout.write(JSON.stringify({ session_id: SID, ...m }) + '\n'),
  args = process.argv,
  at = args.indexOf('--resume'),
  SID = at > 0 ? args[at + 1] : 'ses-' + process.pid + '-000';
if (args.includes('auth') || args.includes('--version')) {
  console.log(args.includes('--version') ? '9.9.9 (Claude Code)' : '{"loggedIn":true}');
  process.exit(0);
}
let tot = at > 0 ? 100000 : 0, usd = at > 0 ? 1 : 0, stop = false, busy = false;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ev = (event) => out({ type: 'stream_event', event, parent_tool_use_id: null });
const step = (n) => {
  ev({ type: 'message_start', message: { usage: { input_tokens: 1, cache_creation_input_tokens: n - 101, cache_read_input_tokens: 5e5, output_tokens: 1 } } });
  ev({ type: 'message_delta', delta: {}, usage: { input_tokens: 1, cache_creation_input_tokens: n - 101, output_tokens: 100 } });
  tot += n;
  usd += n / 1e5;
};
const answers = new Map(), request = (id, tool_name, input) => out({ type: 'control_request', request_id: id, request: { subtype: 'can_use_tool', tool_name, input } });
async function turn(all) {
  const t = all.trim().split('\n').at(-1); /* above it stands what the coworkers are doing */
  busy = true;
  stop = false;
  out({ type: 'system', subtype: 'init', model: 'claude-test-1' });
  out({
    type: 'rate_limit_event',
    rate_limit_info: {
      unifiedWindows: { seven_day: { utilization: /plan(\d+)/.test(t) ? +/plan(\d+)/.exec(t)[1] / 100 : .1, resetsAt: Math.round(Date.now() / 1000) + 9e4 } },
    },
  });
  if (/long|quiet/.test(t)) {
    for (let i = 0; i < 40 && !stop; i++) {
      if (/long/.test(t)) {
        out({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 't' + tot, name: 'Bash', input: { command: 'step ' + i } }] } });
      }
      step(10000);
      await wait(150);
    }
  } else if (/draft/.test(t)) {
    ev({ type: 'content_block_start', content_block: { type: 'thinking' } });
    await wait(300);
    ev({ type: 'content_block_start', content_block: { type: 'text' } });
    ev({ type: 'content_block_delta', delta: { type: 'text_delta', text: 'I will build it.' } });
    out({ type: 'system', subtype: 'api_retry', attempt: 2, max_retries: 10 });
    await wait(300);
    ev({ type: 'content_block_start', content_block: { type: 'tool_use', name: 'Write' } });
    const all = JSON.stringify({ file_path: '/x/chess board.html', content: 'a line\n'.repeat(300) });
    for (let i = 0; i < all.length && !stop; i += 97) {
      ev({ type: 'content_block_delta', delta: { type: 'input_json_delta', partial_json: all.slice(i, i + 97) } });
      await wait(90);
    }
    ev({ type: 'content_block_stop' });
    step(10000);
  } else if (/helper/.test(t)) {
    out({ type: 'system', subtype: 'background_tasks_changed', tasks: [{ task_id: 'bg1', description: 'helper' }] });
    await wait(1200);
    request('P1', 'Bash', { command: 'echo helper' });
    await wait(300);
    step(10000);
  } else if (/files/.test(t)) {
    for (const [i, f] of ['made.txt', 'more.txt', '.claude/settings.json'].entries()) {
      request('W' + i, 'Write', { file_path: process.cwd() + '/' + f, content: 'x' });
      while (!answers.has('W' + i) && !stop) await wait(20);
    }
    step(10000);
  } else step(10000);
  if (!stop) {
    ev({ type: 'content_block_start', content_block: { type: 'text' } });
    ev({ type: 'content_block_delta', delta: { type: 'text_delta', text: /repeat/.test(t) ? all : /say:/.test(t) ? Buffer.from(/say:([\w+/=]+)/.exec(t)[1], 'base64').toString() : 'Done with it.' } });
  }
  out({
    type: 'result',
    is_error: false,
    result: 'x',
    total_cost_usd: usd,
    usage: {},
    modelUsage: { m: { inputTokens: 0, cacheCreationInputTokens: tot, outputTokens: 0 } },
  });
  busy = false;
}
createInterface({ input: process.stdin }).on('line', (l) => {
  const m = JSON.parse(l);
  if (m.type === 'control_response') answers.set(m.response.request_id, m.response.response?.behavior);
  if (m.type === 'user' && process.env.SEEN) appendFileSync(process.env.SEEN, JSON.stringify({ cwd: process.cwd(), text: [].concat(m.message.content).map((c) => c.text ?? c).join(' ') }) + '\n');
  if (m.type === 'user') turn(typeof m.message.content === 'string' ? m.message.content : m.message.content.map((c) => c.text || '').join(' '));
  else if (m.type === 'control_request') {
    if (m.request.subtype === 'interrupt') stop = true;
    out({ type: 'control_response', response: { subtype: 'success', request_id: m.request_id, response: {} } });
  }
}).on('close', () => process.exit(0));
