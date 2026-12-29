// The agents themselves. Each kind (Claude Code, Codex, Grok) is a program already on this computer, using its owner's own sign-in, which the office never sees.
// Every class below offers the same few things: turn(text, files), steer(text, files) while a turn is going, answer(ask, option), interrupt(), stop().
// What happens on the way comes out of on(kind, value): text, item (a piece of work, see work.mjs), plan, ask, tasks (things left running), using (the model), wake.
// Three ways to work, chosen per agent in a.trust: 'ask' (asks before changing anything), 'edits' (changes files in its folder), 'auto' (doesn't stop to ask).
import { execFile, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readlinkSync, realpathSync } from 'node:fs';
import { open, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { added, besides, body, command, cut, diff, exact, hunks, several, tail, text as words, whole } from './work.mjs';
import { since } from './use.mjs';
import { KIND, shared, spec, words as split } from './kinds.mjs';
const HOME = os.homedir(),
  EXTRA = ['.local/bin', '.grok/bin', '.claude/local', '.bun/bin', '.npm-global/bin', '.devin/bin'].map((p) => path.join(HOME, p)).concat(
    '/opt/homebrew/bin',
    '/usr/local/bin',
  );
/* started from inside Claude Code or the Claude app: leave that session's own settings behind, so people get your normal sign-in */
const env = () => {
  const e = { ...process.env, PATH: [process.env.PATH || '', ...EXTRA].join(path.delimiter) };
  if (e.CLAUDECODE || e.CLAUDE_AGENT_SDK_VERSION) { for (const k in e) if (/^(CLAUDECODE|CLAUDE_|ANTHROPIC_)/.test(k)) delete e[k]; }
  return e;
};
const find = (name, also = []) =>
  [...env().PATH.split(path.delimiter).filter(Boolean).map((d) => path.join(d, name)), ...also].find(existsSync) || null;
export const BIN = {
  claude: () => process.env.CLAUDE_BIN || find('claude'),
  grok: () => process.env.GROK_BIN || find('grok'),
  codex: () =>
    process.env.CODEX_BIN ||
    find('codex', ['/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex', '/Applications/Codex.app/Contents/Resources/codex']),
};
export { KIND };
/** Where a program of the shared kind is, or null. */
const where = (run) => {
  const b = spec(run)?.bin;
  return !b ? null : process.env[`${run.toUpperCase()}_BIN`] || (b.includes('/') ? existsSync(b) ? b : null : find(b));
};

/** A program on the other end of a pipe that speaks JSON, one message a line. */
class Pipe {
  constructor(bin, args, cwd, got, gone) {
    this.wait = new Map();
    this.n = 1;
    this.err = '';
    let b = '';
    const p = this.p = spawn(bin, args, { cwd, env: env(), stdio: ['pipe', 'pipe', 'pipe'] }),
      end = (why) => {
        if (this.over) return;
        this.over = true;
        for (const w of this.wait.values()) w.no(new Error(why));
        this.wait.clear();
        gone(why);
      };
    p.stderr.on('data', (d) => this.err = (this.err + d).slice(-1500));
    p.stdin.on('error', () => {});
    p.on('error', (e) => end(e.code !== 'ENOENT' ? e.message : existsSync(cwd) ? 'That program isn’t installed on this computer.' : `The folder ${cwd} is no longer there.`));
    p.on('exit', () => end('The agent’s program stopped.'));
    p.stdout.setEncoding('utf8');
    p.stdout.on('data', (d) => {
      b += d;
      let i;
      while ((i = b.indexOf('\n')) >= 0) {
        const l = b.slice(0, i).trim();
        b = b.slice(i + 1);
        if (!l) continue;
        let m;
        try {
          m = JSON.parse(l);
        } catch {
          continue;
        }
        if (m.id !== undefined && m.method === undefined && this.wait.has(m.id)) {
          const w = this.wait.get(m.id);
          this.wait.delete(m.id);
          m.error ? w.no(Object.assign(new Error(m.error.message || 'The agent reported a problem.'), { code: m.error.code, data: m.error.data })) : w.ok(m.result ?? {});
        } else {
          try {
            got(m);
          } catch (e) {
            console.error('A message from an agent could not be handled:', e.message);
          }
        }
      }
    });
  }
  send(m) {
    if (this.p.stdin.writable) this.p.stdin.write(JSON.stringify(m) + '\n');
  }
  ask(method, params, limit, rpc) {
    return new Promise((ok, no) => {
      const id = this.n++,
        t = limit && setTimeout(() => {
          this.wait.delete(id);
          no(new Error('The agent did not answer in time.'));
        }, limit),
        off = (f) => (v) => {
          clearTimeout(t);
          f(v);
        };
      this.wait.set(id, { ok: off(ok), no: off(no) });
      this.send({ ...(rpc && { jsonrpc: '2.0' }), id, method, params });
    });
  }
  get ended() {
    return this.p.exitCode !== null || this.p.signalCode !== null || !this.p.pid;
  }
  /** now: the office itself is closing, so there is no time to be polite. Resolves when the program is gone. */
  close(now) {
    if (this.ended) return Promise.resolve();
    const gone = new Promise((ok) => this.p.once('exit', ok));
    this.p.stdin.end();
    if (now) this.p.kill();
    else setTimeout(() => this.ended || this.p.kill(), 1500).unref();
    setTimeout(() => this.ended || this.p.kill('SIGKILL'), now ? 2500 : 6000).unref();
    return gone;
  }
}
const near = (t, cwd) => String(t ?? '').replaceAll('/private' + cwd + '/', '').replaceAll(cwd + '/', ''),
  title = (t, cwd) => near(t, cwd).replaceAll('`', ''),
  /* only when the program says so is a conversation really gone; anything else is worth another try */
  lost = (e) => e.code !== undefined && /not found|no (such|rollout|session|thread|conversation)|does ?n[o’']t exist|unknown (session|thread)/i.test(e.message || ''),
  closed = (e) => Object.assign(new Error(`The earlier conversation couldn’t be opened just now (${cut(e.message || 'no reason given', 160)}). It is still there: try again, or choose Start fresh to go on without it.`), {}),
  /* where a path really leads, through links; the last parts of it may not exist yet */
  real = (p, deep = 0) => {
    try {
      return realpathSync(p);
    } catch {
      /* a link to something that isn't there yet leads there all the same */
      let to = '';
      try {
        to = readlinkSync(p);
      } catch { /* not a link */ }
      if (to && deep < 40) return real(path.resolve(real(path.dirname(p), deep + 1), to), deep + 1);
      return path.dirname(p) === p ? p : path.join(real(path.dirname(p)), path.basename(p));
    }
  },
  inside = (p, cwd) => {
    const r = p && path.relative(real(cwd), real(path.resolve(cwd, p)));
    return !!p && r !== '..' && !r.startsWith('..' + path.sep) && !path.isAbsolute(r);
  },
  /* What decides how programs behave, here or in the next one that opens the folder: changing it is as good as running a command, so it is always asked */
  LEVER = new Set(['.git', '.claude', '.codex', '.grok', '.gemini', '.cursor', '.husky', '.githooks', '.vscode', '.idea', '.devcontainer', '.mcp.json', '.envrc', '.gitattributes', '.gitmodules', '.npmrc', '.yarnrc', '.yarnrc.yml', '.pre-commit-config.yaml', 'lefthook.yml']),
  lever = (p, cwd) => [path.resolve(cwd, p), real(path.resolve(cwd, p))].some((f) => path.relative(f.startsWith(real(cwd)) ? real(cwd) : cwd, f).toUpperCase().toLowerCase().split(path.sep).some((x) => LEVER.has(x))),
  /* the shell every command goes through is left out only when it is the computer's own */
  bare = (c) => String(c || '').replace(/^(?:\/usr)?\/bin\/(?:ba|z)?sh -l?c (["'])([\s\S]*)\1$/, '$2'),
  withFiles = (t, files) => files?.length ? `${t}\n\n[Attached, on this computer: ${files.map((f) => f.path).join(', ')}]` : t,
  /* what a program says when an allowance is used up, in words that help */
  limited = (t) => /rate.?limit|too many requests|\b429\b|usage limit|quota|limit reached|hit your .*limit|overloaded/i.test(t || ''),
  signIn = (how) => Object.assign(new Error(`Sign in first. In a terminal, run: ${how}`), { signin: true });
/* paths in what a program was told to do, whatever it calls them */
const FILE = ['file_path', 'filePath', 'absolute_path', 'target_file', 'path', 'notebook_path', 'destination', 'source', 'old_path', 'new_path'],
  paths = (i) => FILE.flatMap((k) => i[k] || []).concat([i.files, i.edits, i.changes].flatMap((l) => Array.isArray(l) ? l : []).flatMap((x) => typeof x === 'string' ? x : FILE.flatMap((k) => x?.[k] || []))).filter((x) => typeof x === 'string');
/* the same three answers everywhere; the widest one always last */
const YES = 'Allow once', NO = 'Don’t allow';
/* how long an allowance lasts, in words */
const span = (min) => min === 10080 ? 'a week' : min === 1440 ? 'a day' : min >= 40000 ? 'a month' : min % 60 ? `${min} minutes` : `${min / 60} hours`;

/** Any program that speaks the Agent Client Protocol: see kinds.mjs. */
export class Shared {
  shared = true;
  constructor(a, on) {
    Object.assign(this, { a, on, asks: new Map(), items: new Map() });
  }
  start() {
    return this.ready ??= (async () => {
      const { a } = this, s = spec(a.run), bin = s && where(a.run);
      if (!bin) throw new Error(`${KIND[a.run] || 'That program'} isn’t on this computer any more. See Connect.`);
      const p = this.pipe = new Pipe(bin, s.args, a.cwd, (m) => this.got(m), () => {
          this.ready = null;
        }),
        ask = (m, q, l) => p.ask(m, q, l, true);
      this.rpc = ask;
      const hi = await ask('initialize', HELLO, 60000), can = hi.agentCapabilities || {};
      if (hi.protocolVersion !== 1) throw new Error(`${KIND[a.run]} speaks a newer version of the protocol than this office. Look for an update of Open Plan.`);
      const base = { cwd: path.resolve(a.cwd), mcpServers: [] }, back = can.sessionCapabilities?.resume ? 'session/resume' : can.loadSession ? 'session/load' : '';
      let got = null;
      this.mute = true;
      if (a.session) {
        if (back) {
          got = await ask(back, { ...base, sessionId: a.session }, 120000).catch((e) => {
            if (!lost(e)) throw e.code === -32000 ? e : closed(e);
            return null;
          });
        }
        /* not every program keeps its conversations */
        if (!got) a.session = null, this.on('lost');
      }
      if (!a.session) {
        got = await ask('session/new', base, 90000);
        a.session = got.sessionId;
        a.ledger = { session: a.session, usd: 0 };
      }
      this.mute = false;
      /* one that can't open a conversation again is left running for as long as the office is */
      this.keeps = !!back;
      this.offers(got);
    })().catch((e) => {
      const said = this.pipe?.err.trim().split('\n').at(-1);
      this.stop();
      if (e.code === -32000) throw signIn(spec(this.a.run)?.login || KIND[this.a.run]);
      if (/program stopped/.test(e.message) && said) throw new Error(`${KIND[this.a.run]} stopped right away: ${cut(said, 200)}`);
      throw e;
    });
  }
  /* the models and levels of thinking it offers, as it names them */
  offers(r) {
    const O = r?.configOptions || [], flat = (o) => (o?.options || []).flatMap((x) => x.options || [x]), of = (c) => O.find((o) => o.type !== 'boolean' && (o.category === c || o.id === c)),
      m = of('model'), e = of('thought_level'), old = r?.models?.availableModels;
    if (!m && !old) return;
    const list = m ? flat(m).map((x) => ({ id: x.value, name: x.name, about: x.description || '' })) : old.map((x) => ({ id: x.modelId, name: x.name || x.modelId, about: x.description || '' })),
      now = m ? m.currentValue : r.models.currentModelId, effort = flat(e).map((x) => String(x.value));
    this.has = { model: m?.id, effort: e?.id, now, nowEffort: e?.currentValue, ids: list.map((x) => x.id), efforts: effort };
    this.on('offers', list.slice(0, 200).map((x) => ({ ...x, effort })));
    this.on('using', list.find((x) => x.id === now)?.name || now || '');
  }
  /* before every turn, so that a change counts from the next one without starting the program again */
  async choose() {
    const { a } = this;
    let h = this.has;
    if (!h) return;
    const set = (id, value) => this.rpc('session/set_config_option', { sessionId: a.session, configId: id, value }, 30000).then((r) => this.offers(r)),
      model = a.model || this.usual?.model, effort = a.effort || this.usual?.effort;
    if (model && model !== h.now && h.ids.includes(model)) {
      this.usual ??= { model: h.now, effort: h.nowEffort };
      await (h.model ? set(h.model, model) : this.rpc('session/set_model', { sessionId: a.session, modelId: model }, 30000).then(() => h.now = model)).catch((e) => this.on('note', `${KIND[a.run]} didn’t take that model: ${cut(e.message, 140)}`));
    }
    h = this.has;
    if (effort && h.effort && effort !== h.nowEffort && h.efforts.includes(effort)) {
      this.usual ??= { model: h.now, effort: h.nowEffort };
      await set(h.effort, effort).catch(() => {});
    }
  }
  /* there is no place of its own for the office's rules, so they go ahead of the first thing said in a conversation */
  brief(text) {
    const { a } = this;
    if (a.briefed === a.session || /^\//.test(text)) return [];
    a.briefed = a.session;
    return [{ type: 'text', text: `[How it works here. This comes from the office you are working in and holds for the whole conversation; don’t answer it.]\n${a.rules}\n\n[Now to what was said to you:]` }];
  }
  /* total minus what was read again: holds whether or not a program counts the latter as input */
  count(u) {
    if (!u) return;
    const all = u.totalTokens ?? (u.inputTokens || 0) + (u.outputTokens || 0) + (u.thoughtTokens || 0);
    this.on('use', { n: Math.max(0, all - (u.cachedReadTokens || 0)) });
  }
  /* a running total for the conversation */
  cost(now) {
    const { a } = this, was = a.ledger?.session === a.session ? a.ledger.usd : now;
    if (!Number.isFinite(now)) return;
    a.ledger = { session: a.session, usd: now };
    if (now > was) this.on('use', { usd: now - was });
  }
  /* some programs describe a step only in the question about it */
  asked(t) {
    if (t?.toolCallId && (t.kind || t.title)) this.item({ sessionUpdate: 'tool_call', ...t });
  }
  plainly(t) {
    const i = t.rawInput;
    return i && typeof i === 'object' && Object.keys(i).length ? `${t.title || ''}\n${JSON.stringify(i, null, 1)}`.trim() : '';
  }
  got(m) {
    const p = m.params || {}, u = p.update || {}, { on, a } = this;
    if (m.method === 'session/update') {
      const k = u.sessionUpdate;
      if (k === 'usage_update' && u.cost?.currency === 'USD') return this.cost(u.cost.amount);
      if (k === 'config_option_update') return this.offers(u);
      if (this.mute) return;
      if (k === 'available_commands_update') on('cmds', (u.availableCommands || []).map((c) => ({ id: '/' + c.name, about: first(c.description), hint: c.input?.hint || '' })));
      else if (k === 'agent_message_chunk' && u.content?.type === 'text') on('text', u.content.text);
      else if (k === 'tool_call' || k === 'tool_call_update') this.item(u);
      else if (k === 'plan') on('plan', (u.entries || []).map((e) => ({ t: String(e.content), done: e.status === 'completed' })));
      return;
    }
    if (m.method === 'session/request_permission') {
      this.asked(p.toolCall);
      const c = p.toolCall || {},
        it = c.toolCallId && this.items.get(c.toolCallId),
        i = c.rawInput || it?.raw || {},
        edits = (c.content || []).filter((x) => x?.type === 'diff').map((x) => [String(x.path), x.oldText ? whole.diff(x.oldText, x.newText) : whole.added(x.newText), [x.oldText, x.newText]]),
        changes = edits.length ? edits : it?.edits || [],
        /* every path that is named anywhere in it */
        where = [...new Set([...(c.locations || []).map((l) => l.path), ...changes.map(([f]) => f), ...it?.full ? [it.full] : [], ...paths(i)].filter(Boolean).map(String))];
      if (a.trust === 'edits' && c.kind === 'edit' && where.length && where.every((f) => inside(f, a.cwd) && !lever(f, a.cwd))) {
        const o = (p.options || []).find((o) => o.kind === 'allow_once');
        if (o) return this.pipe.send({ jsonrpc: '2.0', id: m.id, result: { outcome: { outcome: 'selected', optionId: o.optionId } } });
      }
      if (a.trust === 'auto' && this.shared) {
        const o = ['allow_once', 'allow_always'].map((k) => (p.options || []).find((o) => o.kind === k)).find(Boolean);
        if (o) return this.pipe.send({ jsonrpc: '2.0', id: m.id, result: { outcome: { outcome: 'selected', optionId: o.optionId } } });
      }
      const key = String(m.id),
        rank = ['allow_once', 'reject_once', 'allow_always', 'reject_always'],
        W = { allow_once: YES, reject_once: NO },
        t = p.toolCall || {};
      this.asks.set(key, m.id);
      on('ask', {
        id: key,
        q: {
          execute: 'Can I run a command?',
          read: 'Can I read something outside my folder?',
          search: 'Can I search outside my folder?',
          edit: 'Can I change a file?',
          delete: 'Can I delete something?',
          fetch: 'Can I open a web page?',
        }[t.kind] || 'Can I go ahead with this?',
        d: exact(
          t.kind === 'execute' && (i.command || i.cmd)
            ? command(i.command || i.cmd) + besides(i, [i.command ? 'command' : 'cmd', 'description', 'timeout'])
            : where.length && ['edit', 'delete', 'read'].includes(t.kind)
            ? where.map((f) => near(f, a.cwd)).join('\n') + besides(i, [...FILE, 'offset', 'limit', ...Object.keys(i).filter((k) => typeof i[k] === 'string' && changes.some((x) => x[2]?.some((y) => y?.includes(i[k]))))])
            : it?.cmd && !Object.keys(i).length ? it.cmd : this.plainly({ ...t, rawInput: i }) || t.title || t.kind || '',
        ),
        diff: exact(several(changes.map(([f, x]) => [near(f, a.cwd), x]))),
        /* “until this job is done” is about its own files, not about everything it can reach */
        may: t.kind === 'execute' ? 'cmd' : t.kind === 'edit' && where.length && where.every((f) => inside(f, a.cwd) && !lever(f, a.cwd)) ? 'file' : undefined,
        yes: (p.options || []).find((o) => o.kind === 'allow_once')?.optionId,
        o: [...(p.options || [])].sort((x, y) => rank.indexOf(x.kind) - rank.indexOf(y.kind)).slice(0, 4).map((o) => ({
          id: o.optionId,
          t: W[o.kind] || title(o.name, a.cwd),
        })),
      });
      return;
    }
    if (m.id !== undefined && m.method) this.pipe.send({ jsonrpc: '2.0', id: m.id, error: { code: -32601, message: 'Not supported by the office' } });
  }
  item(u) {
    const { a } = this, i = u.rawInput || {}, x = u._meta?.['x.ai/tool'] || {}, name = x.name || u.title || '';
    if (/^(todo_write|search_tool)$/.test(name) || /^Updating plan|^Search tools/.test(u.title || '')) return;
    let it = this.items.get(u.toolCallId);
    if (!it) {
      if (u.sessionUpdate === 'tool_call_update' && !u.title && !u.kind) return;
      it = { id: 'g' + createHash('sha1').update(u.toolCallId).digest('hex').slice(0, 12), k: 'other', t: '', st: 'run' };
      this.items.set(u.toolCallId, it);
    }
    const k = { execute: 'run', edit: 'edit', read: 'read', search: 'find', fetch: 'page', delete: 'edit' }[u.kind || x.kind],
      f = i.file_path || i.filePath || i.absolute_path || i.target_file || i.path || u.locations?.[0]?.path || '';
    if (k) it.k = k;
    if (/^write$/.test(x.name)) it.k = 'write';
    if (/web_search|x_search/.test(name)) it.k = 'search';
    if (i.command || i.cmd) it.cmd = [i.command || i.cmd].flat().join(' ');
    if (Object.keys(i).length) it.raw = i;
    if (f) {
      it.full = f;
      it.path = near(f, a.cwd);
    }
    if (i.query || i.pattern) it.q = String(i.query || i.pattern);
    if (i.url) it.url = String(i.url);
    const D = (u.content || []).filter((c) => c.type === 'diff');
    if (D.length) it.edits = D.map((c) => [String(c.path), c.oldText ? whole.diff(c.oldText, c.newText) : whole.added(c.newText), [c.oldText, c.newText]]);
    for (const c of D) {
      it.path = near(c.path, a.cwd);
      it.diff = c.oldText ? diff(c.oldText, c.newText) : added(c.newText);
    }
    it.t = cut(title(i.description || (it.path ? '' : /_/.test(u.title || '_') ? it.t : u.title) || it.t || it.cmd || it.q || '', a.cwd), 110);
    const o = u.rawOutput, said = o?.output_for_prompt ?? (u.status === 'completed' || u.status === 'failed' ? words(u.content) || [typeof o === 'string' ? o : '', o?.output, o?.stdout, o?.stderr].filter((x) => x && typeof x === 'string').join('\n') : '');
    if (said) {
      it.k === 'read'
        ? it.text = body(said.replace(/^ *\d+→/gm, ''))
        : it.k === 'run' || it.k === 'page' || it.k === 'find' || it.k === 'search'
        ? it.out = tail(said)
        : 0;
    }
    const code = o && typeof o === 'object' ? o.exit_code ?? o.exitCode ?? o.metadata?.exit : undefined;
    if (Number.isInteger(code)) it.code = code;
    if (u.status === 'completed') it.st = it.code ? 'bad' : 'ok';
    if (u.status === 'failed') it.st = 'bad';
    const { full, raw, edits, ...show } = it;
    this.on('item', show);
  }
  answer(key, option) {
    const id = this.asks.get(key);
    if (id === undefined) return;
    this.asks.delete(key);
    this.pipe?.send({
      jsonrpc: '2.0',
      id,
      result: { outcome: option == null ? { outcome: 'cancelled' } : { outcome: 'selected', optionId: option } },
    });
  }
  async turn(text, files) {
    this.halted = false;
    await this.start();
    if (this.halted) return false;
    this.items.clear();
    await this.choose();
    if (this.halted) return false;
    const r = await this.rpc('session/prompt', { sessionId: this.a.session, prompt: [...this.brief(text), { type: 'text', text: withFiles(text, files) }] }).catch((e) => {
      const d = e.data, why = typeof d === 'string' ? d : d?.details || d?.message;
      if (e.code === -32000 && this.shared) throw signIn(spec(this.a.run)?.login || KIND[this.a.run]);
      if (typeof why === 'string' && /^internal error$/i.test(e.message)) e.message = why;
      throw e;
    });
    this.count(r.usage || r._meta?.usage);
    if (r.stopReason === 'refusal') throw new Error(`${KIND[this.a.run]} declined this one.`);
    if (/^max_/.test(r.stopReason)) this.on('note', `${KIND[this.a.run]} stopped at a limit of its own. Say “carry on” to let it continue.`);
    return r.stopReason !== 'cancelled';
  }
  interrupt() {
    this.halted = true;
    for (const k of [...this.asks.keys()]) this.answer(k);
    this.pipe?.send({ jsonrpc: '2.0', method: 'session/cancel', params: { sessionId: this.a.session } });
  }
  stop(now) {
    this.ready = null;
    return this.pipe?.close(now);
  }
}
/** Grok speaks the same protocol with some words of its own. */
export class Grok extends Shared {
  shared = false;
  start() {
    return this.ready ??= (async () => {
      const { a } = this,
        p = this.pipe = new Pipe(
          BIN.grok() || 'grok',
          [
            '--no-auto-update',
            'agent',
            ...(a.model ? ['-m', a.model] : []),
            ...(a.effort ? ['--reasoning-effort', a.effort] : []),
            ...(a.trust === 'auto' ? ['--always-approve'] : []),
            'stdio',
          ],
          a.cwd,
          (m) => this.got(m),
          () => {
            this.ready = null;
          },
        ),
        ask = (m, q, l) => p.ask(m, q, l, true);
      this.rpc = ask;
      const hi = await ask('initialize', HELLO, 30000), how = SIGNED.find((m) => (hi.authMethods || []).some((x) => x.id === m));
      if (!how) throw signIn('grok login');
      await ask('authenticate', { methodId: how, _meta: { headless: true } }, 60000);
      const base = { cwd: a.cwd, mcpServers: [], _meta: { rules: this.a.rules } };
      this.mute = true;
      if (a.session) {
        await ask('session/load', { ...base, sessionId: a.session }, 120000).catch((e) => {
          if (!lost(e)) throw closed(e);
          a.session = null;
          this.on('lost');
        });
      }
      if (!a.session) a.session = (await ask('session/new', base, 60000)).sessionId;
      this.mute = false;
    })().catch((e) => {
      this.stop();
      if (e.code === -32000) throw signIn('grok login');
      throw e;
    });
  }
  got(m) {
    const p = m.params || {}, u = p.update || {}, { on } = this;
    if (u.sessionUpdate === 'turn_completed' && u.usage) {
      /* told once, when the answer is there */
      const x = u.usage;
      if (!this.mute) on('use', { n: Math.max(0, (x.inputTokens || 0) - (x.cachedReadTokens || 0)) + (x.outputTokens || 0) });
      return;
    }
    if (m.method === '_x.ai/models/update' && p.currentModelId) {
      on('using', (p.availableModels || []).find((x) => x.modelId === p.currentModelId)?.name || p.currentModelId);
      return;
    }
    super.got(m);
  }
  brief() {
    return [];
  }
  async choose() {}
  count() {}
  cost() {}
  offers() {}
  asked() {}
}
const SIGNED = ['cached_token', 'xai.api_key'],
  HELLO = {
    protocolVersion: 1,
    clientCapabilities: { fs: { readTextFile: false, writeTextFile: false }, terminal: false },
    clientInfo: { name: 'open-plan', version: '1' },
  };

export class Codex {
  constructor(a, on) {
    Object.assign(this, { a, on, asks: new Map(), items: new Map() });
  }
  start() {
    return this.ready ??= (async () => {
      const { a } = this,
        p = this.pipe = new Pipe(BIN.codex() || 'codex', ['app-server'], a.cwd, (m) => this.got(m), (why) => {
          this.ready = null;
          this.left([], true);
          this.end?.no(new Error(why));
        });
      await p.ask('initialize', CLIENT, 30000);
      p.send({ method: 'initialized', params: {} });
      if (!(await p.ask('account/read', { refreshToken: false }, 30000)).account) throw signIn('codex login');
      const base = {
        cwd: a.cwd,
        approvalPolicy: a.trust === 'auto' ? 'never' : 'on-request',
        sandbox: a.trust === 'ask' ? 'read-only' : 'workspace-write',
        developerInstructions: a.rules,
        ...(a.model && { model: a.model }),
      };
      if (a.session) {
        await p.ask('thread/resume', { ...base, threadId: a.session, excludeTurns: true }, 120000).then((r) => this.on('using', r.model), (e) => {
          if (!lost(e)) throw closed(e);
          a.session = null;
          this.on('lost');
        });
      }
      if (!a.session) {
        const r = await p.ask('thread/start', base, 60000);
        a.session = r.thread.id;
        this.on('using', r.model);
      }
    })().catch((e) => {
      this.stop();
      throw e;
    });
  }
  got(m) {
    const p = m.params || {}, { on, a } = this, it = p.item || {};
    if (m.id !== undefined && m.method) {
      const key = String(m.id);
      if (/^item\/(commandExecution|fileChange)\/requestApproval$/.test(m.method)) {
        const cmd = /commandExecution/.test(m.method), net = p.networkApprovalContext, room = p.grantRoot && String(p.grantRoot),
          at = p.cwd && path.resolve(String(p.cwd)) !== path.resolve(a.cwd) ? `\n\nIn the folder ${p.cwd}` : '', why = p.reason ? `\n\nWhy, in their words: ${p.reason}` : '',
          more = besides(p, [...(p.kind === 'command' ? ['kind'] : []), ...(p.environmentId === 'local' ? ['environmentId'] : []), 'command', 'cwd', 'reason', 'grantRoot', 'networkApprovalContext', 'itemId', 'threadId', 'turnId', 'approvalId', 'startedAtMs', 'commandActions', 'availableDecisions', 'proposedExecpolicyAmendment', 'proposedNetworkPolicyAmendments']);
        this.asks.set(key, m.id);
        on('ask', {
          id: key,
          q: net ? 'Can I use the network?' : cmd ? 'Can I run a command?' : room ? 'Can I change files outside my folder?' : 'Can I change some files?',
          d: exact(
            cmd
              ? [bare(p.command), net && `${net.protocol || ''} ${net.host || ''}`.trim()].filter(Boolean).join('\n\n') + at + why + more || 'They didn’t say what for.'
              : (this.paths?.get(p.itemId) || 'They didn’t say which files.') + (room ? `\n\nAnd from now on anything in ${room}` : '') + why + more,
          ),
          diff: cmd ? '' : exact(this.diffs?.get(p.itemId) || ''),
          may: net || room ? undefined : cmd ? 'cmd' : this.near?.get(p.itemId) ? 'file' : undefined,
          yes: 'accept',
          o: [{ id: 'accept', t: YES }, { id: 'decline', t: NO }, {
            id: 'acceptForSession',
            t: cmd ? 'Allow this command from now on' : 'Allow changes to these files from now on',
          }],
        });
      } else this.pipe.send({ id: m.id, error: { code: -32601, message: 'Not supported by the office' } });
      return;
    }
    if (m.method === 'thread/tokenUsage/updated' && p.tokenUsage?.total) {
      const n = (x) => Math.max(0, (x?.inputTokens || 0) - (x?.cachedInputTokens || 0)) + (x?.outputTokens || 0), now = n(p.tokenUsage.total), was = this.sum ?? now - n(p.tokenUsage.last);
      this.sum = now;
      if (now > was) on('use', { n: now - was });
      return;
    }
    if (m.method === 'account/rateLimits/updated' && (p.rateLimits?.limitId ?? 'codex') === 'codex') {
      on('quota', [p.rateLimits?.primary, p.rateLimits?.secondary].filter(Boolean).map((w) => ({ t: span(w.windowDurationMins), pct: w.usedPercent, resets: (w.resetsAt || 0) * 1000 })));
      return;
    }
    if (m.method === 'item/agentMessage/delta') {
      if (this.item && this.item !== p.itemId) on('text', '\n\n');
      this.item = p.itemId;
      on('text', p.delta);
    } else if (m.method === 'item/commandExecution/outputDelta') {
      const i = this.items.get(p.itemId);
      if (i) {
        i.out = tail((i.out || '') + p.delta);
        on('item', { ...i });
      }
    } else if (m.method === 'item/started' || m.method === 'item/completed') {
      const st = m.method === 'item/started' ? 'run' : it.exitCode || /failed|declined/.test(it.status || '') ? 'bad' : 'ok';
      if (it.type === 'commandExecution') {
        const act = it.commandActions || [],
          only = act.length === 1 ? act[0].type : '',
          cmd = bare(it.command),
          old = this.items.get(it.id) || {},
          out = it.aggregatedOutput ?? old.out ?? '',
          i = only === 'read' && act[0].path ? { id: it.id, k: 'read', t: '', path: near(act[0].path, a.cwd), text: body(out), st } : {
            id: it.id,
            k: only === 'listFiles' || only === 'search' ? 'find' : 'run',
            t: cut(title(cmd, a.cwd), 110),
            cmd: near(cmd, a.cwd),
            out: tail(out),
            st,
            code: it.exitCode ?? undefined,
          };
        if (only === 'search') i.q = act[0].query || '';
        this.items.set(it.id, i);
        on('item', { ...i });
      } else if (it.type === 'fileChange') {
        const F = (it.changes || []).flatMap((c) => [c.path, c.kind?.move_path]).filter(Boolean);
        (this.near ??= new Map()).set(it.id, F.length > 0 && F.every((f) => inside(path.resolve(a.cwd, f), a.cwd) && !lever(f, a.cwd)));
        (this.paths ??= new Map()).set(it.id, (it.changes || []).map((c) => near(c.path, a.cwd) + (c.kind?.move_path ? ` → ${near(c.kind.move_path, a.cwd)}` : '') + (c.kind?.type === 'delete' ? ' (deleted)' : '')).join('\n'));
        (this.diffs ??= new Map()).set(it.id, several((it.changes || []).map((c) => [near(c.path, a.cwd), c.kind?.type === 'add' ? whole.added(c.diff) : whole.hunks(c.diff)])));
        (it.changes || []).forEach((c, n) =>
          on('item', {
            id: it.id + ':' + n,
            k: c.kind?.type === 'add' ? 'write' : 'edit',
            t: '',
            path: near(c.path, a.cwd),
            diff: c.kind?.type === 'add' ? added(c.diff) : hunks(c.diff),
            st,
          })
        );
      } else if (it.type === 'webSearch') on('item', { id: it.id, k: 'search', t: '', q: it.query || '', st });
      else if (it.type === 'mcpToolCall') {
        on('item', { id: it.id, k: 'other', t: `${it.server}: ${it.tool}`, out: tail(words(it.result?.content) || it.error?.message || ''), st });
      } else if (it.type === 'collabAgentToolCall') on('item', { id: it.id, k: 'help', t: cut(it.prompt || it.tool || 'A helper', 110), st });
    } else if (m.method === 'turn/plan/updated') on('plan', (p.plan || []).map((s) => ({ t: String(s.step), done: s.status === 'completed' })));
    else if (m.method === 'turn/started') {
      this.turnId = p.turn?.id;
      if (this.halted) this.interrupt();
    }
    else if (m.method === 'turn/completed') {
      const t = p.turn || {};
      this.turnId = null;
      const end = this.end;
      if (t.status === 'failed') end?.no(new Error(t.error?.message || 'Codex stopped on a problem.'));
      else if (t.status !== 'completed') end?.ok(false);
      else this.look().then(() => end?.ok(true));
    }
  }
  answer(key, option) {
    const id = this.asks.get(key);
    if (id === undefined) return;
    this.asks.delete(key);
    this.pipe?.send({ id, result: { decision: option ?? 'cancel' } });
  }
  /* commands it leaves running after a turn: known to the office, so they can be shown, waited for and stopped */
  async look() {
    clearTimeout(this.peek);
    const r = await this.pipe?.ask('thread/backgroundTerminals/list', { threadId: this.a.session }, 4000).catch(() => null);
    if (!r) return;
    this.left((r.data || []).map((t) => ({ id: t.processId, t: cut(title(String(t.command || '').replace(/^\S*sh -l?c (["'])([\s\S]*)\1$/, '$2'), this.a.cwd), 110) || 'A command' })));
    if (this.tasks?.length) this.peek = setTimeout(() => this.turnId || this.look(), 6000), this.peek.unref();
  }
  left(L, dead) {
    const was = this.tasks || [];
    if (!was.length && !L.length) return;
    clearTimeout(this.peek);
    this.tasks = L.map((t) => ({ since: was.find((x) => x.id === t.id)?.since || Date.now(), ...t }));
    const over = was.filter((t) => !L.some((x) => x.id === t.id));
    this.on('tasks', Object.assign([...this.tasks], { dead, nudge: !dead && over.length && !this.turnId ? over : null }));
  }
  stopTask(processId) {
    this.pipe?.ask('thread/backgroundTerminals/terminate', { threadId: this.a.session, processId }, 8000).catch(() => {}).then(() => this.turnId || this.look());
  }
  async turn(text, files) {
    this.halted = false;
    await this.start();
    if (this.halted) return false;
    this.item = null;
    this.items.clear();
    this.turnId = null;
    const over = new Promise((ok, no) => this.end = { ok, no });
    over.catch(() => {});
    await this.pipe.ask('turn/start', { threadId: this.a.session, input: this.input(text, files), ...(this.a.effort && { effort: this.a.effort }) });
    return over;
  }
  input(text, files) {
    return [
      { type: 'text', text: withFiles(text, files), text_elements: [] },
      ...(files || []).filter((f) => /^image\//.test(f.type)).map((f) => ({ type: 'localImage', path: f.path })),
    ];
  }
  async steer(text, files) {
    if (!this.turnId) return false;
    return this.pipe.ask('turn/steer', { threadId: this.a.session, expectedTurnId: this.turnId, input: this.input(text, files) }, 8000).then(
      () => true,
      () => false,
    );
  }
  interrupt() {
    this.halted = true;
    for (const k of [...this.asks.keys()]) this.answer(k);
    const p = this.pipe, threadId = this.a.session, off = () => p?.ask('thread/backgroundTerminals/clean', { threadId }, 8000).catch(() => {}).then(() => this.look());
    if (!this.turnId) return off();
    /* ending the turn leaves its commands running; stopping means those as well */
    p?.ask('turn/interrupt', { threadId, turnId: this.turnId }, 10000).catch(() => {}).then(off);
  }
  stop(now) {
    this.ready = null;
    return this.pipe?.close(now);
  }
}
/* Tools of Claude Code that reach past the office: its owner's other sessions and projects, their phone, jobs in the cloud, and timers nobody here can see. In the office you ask a coworker with @Name and set regular jobs in the conversation. */
const OUTSIDE = 'ListAgents,SendMessage,SendToProject,SendToProjectContext,PushNotification,RemoteTrigger,SavePlugin,CronCreate,CronDelete,CronList,ScheduleWakeup';
const CLIENT = { clientInfo: { name: 'open-plan', title: 'Open Plan', version: '1' }, capabilities: { experimentalApi: true } };

export class Claude {
  constructor(a, on) {
    Object.assign(this, { a, on, asks: new Map(), items: new Map() });
  }
  start() {
    if (this.pipe && !this.pipe.over) return;
    const { a } = this,
      args = [
        '-p',
        '--input-format',
        'stream-json',
        '--output-format',
        'stream-json',
        '--verbose',
        '--include-partial-messages',
        '--permission-prompt-tool',
        'stdio',
        '--permission-mode',
        { edits: 'acceptEdits', auto: 'auto' }[a.trust] || 'default',
        ...(a.model ? ['--model', a.model] : []),
        ...(a.effort ? ['--effort', a.effort] : []),
        ...(a.files ? ['--add-dir', a.files] : []),
        '--disallowedTools',
        OUTSIDE,
        '--append-system-prompt',
        a.rules,
      ];
    this.again = !!a.session;
    if (a.session) args.push('--resume', a.session);
    if (a.fork) args.push('--fork-session');
    this.pipe = new Pipe(
      BIN.claude() || 'claude',
      args,
      a.cwd,
      (m) => {
        this.line.push(m);
        this.read();
      },
      (why) => {
        this.active = false;
        this.on('tasks', Object.assign([], { dead: true }));
        this.end?.no(new Error(this.pipe?.err.trim() ? cut(this.pipe.err.trim(), 300) : why));
      },
    );
    this.line = [];
  }
  /* one at a time, with a breath after each finished turn, so the room has closed it before the next begins */
  async read() {
    if (this.reading) return;
    this.reading = true;
    while (this.line.length) {
      const m = this.line.shift();
      try {
        this.got(m);
      } catch (e) {
        console.error('A message from Claude Code could not be handled:', e.message);
      }
      if (m.type === 'result') await new Promise((ok) => setImmediate(ok));
    }
    this.reading = false;
  }
  got(m) {
    const { on, a } = this;
    if (m.type === 'system') {
      if (m.subtype === 'init') {
        a.session = m.session_id;
        a.fork = false;
        on('using', m.model);
        /* nobody asked just now: something left running has finished, or a word arrived as the last turn ended */
        if (!this.active) {
          this.active = true;
          this.wrote = this.halted = false;
          on('wake', new Promise((ok, no) => this.end = { ok, no }));
        }
      } else if (m.subtype === 'api_retry') on('doing', { t: `Claude isn’t answering. Trying again${m.attempt ? `, ${m.attempt} of ${m.max_retries || 'a few'}` : ''}` });
      else if (m.subtype === 'compact_boundary') on('note', 'To save room, they now remember the earlier part as a summary. You can still read all of it here.');
      else if (m.subtype === 'background_tasks_changed') {
        on(
          'tasks',
          (m.tasks || []).map((t) => ({
            id: t.task_id,
            t: cut(t.description || 'Something in the background', 110),
            since: t.start_time || Date.now(),
          })),
        );
      }
      return;
    }
    if (m.type === 'stream_event') this.meter(m.event, m.parent_tool_use_id || '');
    if (m.type === 'rate_limit_event') {
      const W = m.rate_limit_info?.unifiedWindows || {};
      on('quota', [['five_hour', 300], ['seven_day', 10080]].filter(([k]) => W[k]).map(([k, min]) => ({ t: span(min), pct: W[k].utilization * 100, resets: (W[k].resetsAt || 0) * 1000 })));
      return;
    }
    if (m.type === 'user' && !m.parent_tool_use_id) {
      for (const c of Array.isArray(m.message?.content) ? m.message.content : []) if (c.type === 'tool_result') this.done(c, m.tool_use_result);
      return;
    }
    if (m.type === 'stream_event' && !m.parent_tool_use_id) {
      const e = m.event;
      this.drafts(e);
      if (e.type === 'content_block_start' && e.content_block?.type === 'text') { if (this.wrote) on('text', '\n\n'); }
      else if (e.delta?.type === 'text_delta') {
        this.wrote = true;
        on('text', e.delta.text);
      }
    } else if (m.type === 'assistant' && !m.parent_tool_use_id) {
      for (const c of m.message?.content || []) {
        if (c.type === 'tool_use') {
          this.used(c);
        }
      }
    } else if (m.type === 'control_request' && m.request?.subtype === 'can_use_tool') this.may(m.request_id, m.request);
    else if (m.type === 'control_cancel_request') {
      this.asks.delete(m.request_id);
      on('unask', m.request_id);
    }
    else if (m.type === 'result') {
      this.active = false;
      this.settle(m);
      /* the answer to a command such as /usage comes in one piece */
      if (!m.is_error && !this.wrote && !this.halted && typeof m.result === 'string' && m.result.trim()) on('text', m.result);
      this.halted ? this.end?.ok(false) : m.is_error
        ? this.end?.no(
          /please run \/login|not logged in|OAuth token/i.test(m.result || '')
            ? signIn('claude')
            : new Error(cut(m.result || 'Claude Code stopped on a problem.', 300)),
        )
        : this.end?.ok(true);
    }
  }
  /* a step only arrives once it is written out in full, and a whole program in one file takes minutes. So say what is coming while it comes */
  drafts(e) {
    const { on } = this, b = e.content_block;
    if (e.type === 'content_block_start') {
      this.draft = null;
      if (/thinking$/.test(b?.type || '')) on('doing', { t: 'Thinking' });
      if (b?.type !== 'tool_use' || !/^(Write|Edit|MultiEdit|NotebookEdit|Bash)$/.test(b.name)) return;
      this.draft = { word: b.name === 'Write' ? 'Writing ' : 'Editing ', run: b.name === 'Bash', head: '', end: '', n: 1, f: '', at: 0 };
      on('doing', { t: this.draft.run ? 'Preparing a command' : this.draft.word + 'a file', job: true });
      return;
    }
    const d = this.draft, s = e.delta?.partial_json;
    if (e.type === 'content_block_stop') this.draft = null;
    if (!d || d.run || !s) return;
    if (!d.f) {
      d.head = (d.head + s).slice(0, 4000);
      const f = /"(?:file_path|notebook_path)"\s*:\s*("(?:[^"\\]|\\.)*")/.exec(d.head);
      if (f) d.f = path.basename(JSON.parse(f[1]));
    }
    /* a line's end is two characters here, and they may come apart */
    const t = d.end + s;
    d.n += t.match(/\\n/g)?.length || 0;
    d.end = /\\$/.test(t) ? '\\' : '';
    if (!d.f || Date.now() - d.at < 1000) return;
    d.at = Date.now();
    on('doing', { t: cut(d.word + d.f, 80) + (d.n > 5 ? `, ${d.n} lines so far` : ''), job: true });
  }
  /* counted as it goes, so that a limit can stop a long job; helpers they send out count too */
  meter(e, by) {
    const u = e.message?.usage || e.usage, was = (this.said ??= new Map()).get(by) || 0;
    if (!u || !['message_start', 'message_delta'].includes(e.type)) return;
    const n = (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.output_tokens || 0), more = e.type === 'message_start' ? n : Math.max(0, n - was);
    this.said.set(by, e.type === 'message_start' ? n : Math.max(n, was));
    this.seen = (this.seen || 0) + more;
    if (more) this.on('use', { n: more });
  }
  /* then put right by what the program says it all came to */
  settle(m) {
    const { a } = this, all = Object.values(m.modelUsage || {}), seen = this.seen || 0;
    this.seen = 0;
    if (!all.length) return;
    const total = { n: 0, usd: +m.total_cost_usd || 0 };
    for (const x of all) total.n += (x.inputTokens || 0) + (x.cacheCreationInputTokens || 0) + (x.outputTokens || 0);
    const d = since(total, a.ledger?.session === m.session_id ? a.ledger : null, seen, this.again);
    this.again = false;
    a.ledger = { session: m.session_id, ...total };
    this.on('use', { n: d.n - seen, usd: d.usd });
  }
  used({ id, name, input: i = {} }) {
    const { a, on } = this;
    if (name === 'TodoWrite') return on('plan', (i.todos || []).map((t) => ({ t: String(t.content), done: t.status === 'completed' })));
    if (/^Task(Create|Update|List|Get)$/.test(name)) {
      this.todo ??= [];
      if (name === 'TaskCreate') this.todo.push({ id: String(this.todo.length + 1), t: String(i.subject || i.description || ''), done: false });
      if (name === 'TaskUpdate') {
        const t = this.todo.find((t) => t.id === String(i.taskId));
        if (t && i.status) i.status === 'deleted' ? this.todo.splice(this.todo.indexOf(t), 1) : t.done = i.status === 'completed';
      }
      return on('plan', this.todo.map((t) => ({ ...t })));
    }
    if (/^(ToolSearch|AskUserQuestion|EnterPlanMode|ExitPlanMode)$/.test(name)) return;
    const f = near(i.file_path || i.notebook_path || i.path || '', a.cwd),
      it = {
        Bash: { k: 'run', t: i.description, cmd: near(i.command, a.cwd) },
        Read: { k: 'read', path: f },
        Write: { k: 'write', path: f, diff: added(i.content) },
        Edit: { k: 'edit', path: f, diff: diff(i.old_string, i.new_string) },
        MultiEdit: { k: 'edit', path: f, diff: (i.edits || []).map((e) => diff(e.old_string, e.new_string)).join('\n') },
        NotebookEdit: { k: 'edit', path: f, diff: added(i.new_source) },
        Grep: { k: 'find', q: i.pattern },
        Glob: { k: 'find', q: i.pattern },
        WebSearch: { k: 'search', q: i.query },
        WebFetch: { k: 'page', url: i.url },
        Task: { k: 'help', t: i.description },
        Agent: { k: 'help', t: i.description },
      }[name] || { k: 'other', t: name.replace(/^mcp__(.+?)__(.+)$/, '$1: $2').replaceAll('_', ' ') };
    const v = { id, st: 'run', t: '', ...it };
    v.t = cut(title(v.t || '', a.cwd), 110);
    this.items.set(id, v);
    on('item', { ...v });
  }
  done(c, r) {
    const v = this.items.get(c.tool_use_id);
    if (!v) return;
    this.items.delete(c.tool_use_id);
    const said = words(c.content).replace(/^\(Bash completed with no output\)$/, '');
    v.st = c.is_error ? 'bad' : 'ok';
    if (v.k === 'run') {
      v.out = tail(r && typeof r === 'object' && (r.stdout || r.stderr) ? [r.stdout, r.stderr].filter(Boolean).join('\n') : near(said, this.a.cwd));
    } else if (v.k === 'read') v.text = body(r?.file?.content ?? said.replace(/^ *\d+[\t→]/gm, ''));
    else if (v.k === 'edit' && r?.structuredPatch?.length) v.diff = hunks(r.structuredPatch.map((h) => h.lines.join('\n')).join('\n'));
    else if (v.k !== 'write' && v.k !== 'edit') v.out = tail(near(said, this.a.cwd), 5000);
    if (c.is_error && !v.out) v.out = tail(near(said.replace(/<\/?tool_use_error>/g, ''), this.a.cwd), 1200);
    this.on('item', { ...v });
  }
  may(id, r) {
    const i = r.input || {}, { on, a } = this;
    if (r.tool_name === 'AskUserQuestion' && i.questions?.length) {
      const said = {},
        next = (k) => {
          const q = i.questions[k];
          if (!q) return this.reply(id, { behavior: 'allow', updatedInput: { ...i, answers: said } });
          const key = id + ':' + k;
          this.asks.set(key, (o, words) => {
            if (words) {
              said[q.question] = words;
              next(k + 1);
              return true;
            }
            if (o == null) return this.reply(id, { behavior: 'deny', message: 'They did not answer.' });
            said[q.question] = q.options[+o]?.label ?? String(o);
            next(k + 1);
          });
          on('ask', { id: key, q: q.question, d: '', o: (q.options || []).slice(0, 4).map((o, n) => ({ id: String(n), t: o.label })) });
        };
      return next(0);
    }
    const file = i.file_path || i.notebook_path || '', named = cut(exact(file.split(/[\\/]/).pop() || ''), 60), where = file || i.path || '',
      flat = (p) => p.replace(/^\/private(?=\/(tmp|var)\/)/, ''),
      outside = !!where && path.relative(flat(a.cwd), flat(path.resolve(a.cwd, where))).startsWith('..');
    let host = '';
    try {
      host = i.url ? new URL(i.url).hostname.replace(/^www\./, '') : '';
    } catch {}
    const keep = (r.permission_suggestions || []).filter((s) => s.destination === 'session'),
      q = {
        Bash: 'Can I run a command?',
        Write: named ? `Can I write ${named}?` : 'Can I write a file?',
        Edit: named ? `Can I change ${named}?` : 'Can I change a file?',
        NotebookEdit: named ? `Can I change ${named}?` : 'Can I change a notebook?',
        Read: outside ? `Can I read ${named || 'a file'}? It’s outside my folder.` : `Can I read ${named || 'a file'}?`,
        Glob: 'Can I look through a folder outside my own?',
        Grep: 'Can I search a folder outside my own?',
        WebFetch: host ? `Can I open a page on ${host}?` : 'Can I open a web page?',
        WebSearch: 'Can I search the web?',
      }[r.tool_name] || (/^mcp__/.test(r.tool_name) ? `Can I use ${r.tool_name.replace(/^mcp__.+?__/, '').replaceAll(/[_-]/g, ' ')} from ${r.tool_name.split('__')[1].replaceAll('_', ' ')}?` : `Can I use the tool ${r.tool_name}?`),
      /* the program's own tools are shown in plain form, with whatever else is in the request; of any other tool, everything */
      seen = { Bash: ['command', 'description', 'timeout'], Write: ['file_path', 'content'], Edit: ['file_path', 'old_string', 'new_string'], Read: ['file_path', 'offset', 'limit'], Glob: ['path', 'pattern'], Grep: ['path', 'pattern'], WebFetch: ['url', 'prompt'], WebSearch: ['query'] }[r.tool_name],
      d = exact(
        !seen ? (Object.keys(i).length ? JSON.stringify(i, null, 1) : r.tool_name) : (String({ Bash: i.command, WebFetch: i.url, WebSearch: i.query, Glob: `${i.path ? near(i.path, a.cwd) : ''}  ${i.pattern || ''}`.trim(), Grep: `${i.path ? near(i.path, a.cwd) : ''}  ${i.pattern || ''}`.trim() }[r.tool_name] ?? (i.file_path ? near(i.file_path, a.cwd) : '')) || r.tool_name) + besides(i, seen),
      );
    this.asks.set(
      id,
      (o, words) =>
        void this.reply(
          id,
          o === 'yes' || o === 'keep'
            ? { behavior: 'allow', updatedInput: i, ...(o === 'keep' && { updatedPermissions: keep }) }
            : { behavior: 'deny', message: words ? 'Not allowed. The person is telling you in their next message what they want instead.' : 'The person said no. Ask them what they would like instead.' },
        ),
    );
    on('ask', {
      id,
      q,
      d,
      diff: exact(r.tool_name === 'Edit' ? whole.diff(i.old_string, i.new_string) : r.tool_name === 'Write' ? whole.added(i.content) : ''),
      may: r.tool_name === 'Bash' ? 'cmd' : ['Write', 'Edit'].includes(r.tool_name) && i.file_path && inside(i.file_path, a.cwd) && !lever(i.file_path, a.cwd) ? 'file' : undefined,
      yes: 'yes',
      o: [
        { id: 'yes', t: YES },
        { id: 'no', t: NO },
        ...(keep.length
          ? [{
            id: 'keep',
            t: keep.some((s) => s.mode === 'acceptEdits') ? 'Allow file changes for this session' : 'Allow this kind for this session',
          }]
          : []),
      ],
    });
  }
  reply(id, response) {
    this.pipe?.send({ type: 'control_response', response: { subtype: 'success', request_id: id, response } });
  }
  /** true when what they said in their own words has reached the agent */
  answer(key, option, words) {
    const f = this.asks.get(key);
    if (!f) return false;
    this.asks.delete(key);
    return f(option, words) === true;
  }
  say(text, files) {
    this.pipe.send({
      type: 'user',
      message: {
        role: 'user',
        content: [
          ...(files || []).filter((f) => /^image\/(png|jpeg|gif|webp)$/.test(f.type)).map((f) => ({
            type: 'image',
            source: { type: 'base64', media_type: f.type, data: readFileSync(f.path).toString('base64') },
          })),
          { type: 'text', text: withFiles(text, files) },
        ],
      },
    });
  }
  async turn(text, files) {
    this.start();
    this.wrote = this.halted = false;
    this.active = true;
    const over = new Promise((ok, no) => this.end = { ok, no });
    this.say(text, files);
    return over;
  }
  async steer(text, files) {
    if (!this.active || !this.pipe || this.pipe.over) return false;
    this.say(text, files);
    return true;
  }
  stopTask(id) {
    this.pipe?.send({ type: 'control_request', request_id: 'task' + Date.now(), request: { subtype: 'stop_task', task_id: id } });
  }
  interrupt() {
    this.halted = true;
    for (const k of [...this.asks.keys()]) this.answer(k);
    this.pipe?.send({ type: 'control_request', request_id: 'stop' + Date.now(), request: { subtype: 'interrupt' } });
  }
  stop(now) {
    const over = this.pipe?.close(now);
    this.pipe = null;
    return over;
  }
}

/** Which of them are here and signed in: 'ready', 'signin' or 'missing'. Sends no message to any model. */
export async function check() {
  const quick = (bin, args, f) =>
    new Promise((ok) => {
      if (!bin) return ok('missing');
      let p, t, over = false;
      const end = (v) => {
        if (over) return;
        over = true;
        clearTimeout(t);
        p?.close();
        ok(v);
      };
      t = setTimeout(() => end('missing'), 15000);
      p = new Pipe(bin, args, os.tmpdir(), () => {}, () => end('missing'));
      f(p).then((v) => end(v ? 'ready' : 'signin'), () => end('missing'));
    });
  const [grok, codex, claude] = await Promise.all([
    quick(
      BIN.grok(),
      ['--no-auto-update', 'agent', 'stdio'],
      async (p) => ((await p.ask('initialize', HELLO, 14000, true)).authMethods || []).some((m) => SIGNED.includes(m.id)),
    ),
    quick(BIN.codex(), ['app-server'], async (p) => {
      await p.ask('initialize', CLIENT, 14000);
      p.send({ method: 'initialized', params: {} });
      return !!(await p.ask('account/read', { refreshToken: false }, 14000)).account;
    }),
    new Promise((ok) => {
      const b = BIN.claude();
      if (!b) return ok('missing');
      execFile(b, ['auth', 'status'], { env: env(), timeout: 15000 }, (e, out) => {
        try {
          ok(JSON.parse(out).loggedIn ? 'ready' : 'signin');
        } catch {
          ok(e ? 'signin' : 'ready');
        }
      });
    }),
  ]);
  const L = await Promise.all(shared().map(async (k) => [k, spec(k).with ? '' : !where(k) ? 'missing' : await hello(where(k), spec(k).args).then((h) => h.out ? 'signin' : 'ready', () => 'missing')])), all = { claude, codex, grok, ...Object.fromEntries(L) };
  for (const k of shared()) if (spec(k).with) all[k] = where(k) ? all[spec(k).with] : 'missing';
  return all;
}
/** Says hello to a program and nothing more: does it speak the shared protocol, and does it say that nobody is signed in? */
async function hello(bin, args) {
  let p;
  try {
    p = new Pipe(bin, args, os.tmpdir(), () => {}, () => {});
    const h = await p.ask('initialize', HELLO, 20000, true);
    if (!h.protocolVersion) throw new Error('It answered, but not in the protocol the office speaks.');
    const st = h.agentCapabilities?.auth?.status ? await p.ask('auth/status', {}, 8000, true).catch(() => null) : null;
    return { name: h.agentInfo?.title || h.agentInfo?.name || '', out: st?.state === 'unauthenticated', lists: !!h.agentCapabilities?.sessionCapabilities?.list };
  } catch (e) {
    const said = p?.err.trim().split('\n').at(-1);
    throw new Error(/in time/.test(e.message) ? 'It started but didn’t answer. It has to speak the Agent Client Protocol; many programs need an option such as acp or --acp for that.' : /program stopped/.test(e.message) && said ? `It stopped right away: ${cut(said, 200)}` : e.message);
  } finally {
    p?.close();
  }
}
/** Tries the command of a program you want to add. Throws a sentence that helps when it won't do. */
export async function tryOut(line) {
  const [bin, ...args] = split(line);
  if (!bin) throw new Error('Type the command that starts it.');
  const at = bin.includes('/') ? existsSync(bin) && bin : find(bin);
  if (!at) throw new Error(`There is no program “${bin}” on this computer.`);
  return hello(at, args);
}

/* what only makes sense in a terminal, or changes the program itself: still works when typed, but isn't offered */
const HIDE = /^(clear|config|agents|color|output-style|effort|fast|focus|heapdump|mcp|import|model|__.*|workflow-.*|reload-.*|rename|ultrareview|usage-credits|extra-usage|insights|advisor|autocompact|auto-mode-setup|list-agents|update-config|keybindings-help|fewer-permission-prompts|claude-approvals|eval-builder|plugin-authoring|artifact-(diagramming|capabilities)|team-onboarding|skill-doctor|run-skill-generator|debug|doctor|loop|schedule|goal|ship-local|steward)$/,
  first = (t) => cut(String(t || '').replace(/ \((user|project|claude\.ai sync|plugin[^)]*)\)$/, '').replace(/^\([^)]{2,40}\) /, '').split(/(?<=[.!?])\s/)[0], 120);
/** What can be typed after a slash (or, for Codex, a dollar sign) in this folder. Sends no message to any of them. */
export async function commands(run, cwd) {
  if (!['claude', 'codex'].includes(run) || !BIN[run]()) return [];
  let seen;
  const got = new Promise((ok) => seen = ok),
    p = new Pipe(BIN[run](), run === 'claude' ? ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--no-session-persistence'] : ['app-server'], cwd, (m) => seen(m), () => seen(null)),
    t = setTimeout(() => seen(null), 15000);
  try {
    if (run === 'claude') {
      p.send({ type: 'control_request', request_id: 'commands', request: { subtype: 'initialize' } });
      const L = ((await got)?.response?.response?.commands || []).filter((c) => !HIDE.test(c.name)).map((c) => ({ id: '/' + c.name, about: first(c.description), hint: c.argumentHint || '', own: ['user', 'project'].includes(c.source) }));
      return [...L.filter((c) => c.own), ...L.filter((c) => !c.own)];
    }
    await p.ask('initialize', CLIENT, 14000);
    p.send({ method: 'initialized', params: {} });
    const L = (await p.ask('skills/list', { cwds: [cwd] }, 14000)).data || [];
    return L.flatMap((x) => x.skills || []).filter((s) => s.enabled !== false).map((s) => ({ id: '$' + s.name, about: first(s.interface?.shortDescription || s.shortDescription || s.description), hint: '' }));
  } catch {
    return [];
  } finally {
    clearTimeout(t);
    p.close();
  }
}

/** The models each one offers under your own plan. Sends no message to any of them. */
export async function models(run) {
  const E = ['low', 'medium', 'high'];
  if (!BIN[run]?.()) return [];
  let seen;
  const got = new Promise((ok) => seen = ok),
    p = new Pipe(
      BIN[run](),
      run === 'claude'
        ? ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--no-session-persistence']
        : run === 'codex'
        ? ['app-server']
        : ['--no-auto-update', 'agent', 'stdio'],
      os.tmpdir(),
      (m) => seen(m),
      () => seen(null),
    );
  const t = setTimeout(() => seen(null), 15000);
  try {
    if (run === 'claude') {
      p.send({ type: 'control_request', request_id: 'models', request: { subtype: 'initialize' } });
      return ((await got)?.response?.response?.models || []).filter((m) => m.value !== 'default').map((m) => ({
        id: m.value,
        name: m.displayName,
        about: m.description || '',
        effort: m.supportedEffortLevels || [],
      }));
    }
    if (run === 'codex') {
      await p.ask('initialize', CLIENT, 14000);
      p.send({ method: 'initialized', params: {} });
      return ((await p.ask('model/list', { limit: 30 }, 14000)).data || []).filter((m) => !m.hidden).map((m) => ({
        id: m.id,
        name: m.displayName,
        about: m.description || '',
        effort: (m.supportedReasoningEfforts || []).map((e) => e.reasoningEffort).filter((e) => e !== 'persistent'),
      }));
    }
    const hi = await p.ask('initialize', HELLO, 14000, true), L = hi._meta?.modelState?.availableModels || hi._meta?.models?.availableModels || [];
    return L.map((m) => ({ id: m.modelId, name: m.name, about: m.description || '', effort: E }));
  } catch {
    return [];
  } finally {
    clearTimeout(t);
    p.close();
  }
}

/** Conversations already on this computer, newest first, so one can walk in and carry on. Read here and shown only to you. */
export async function recent(run) {
  const tidy = (s) => cut(
      String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
        /* what the office itself put in front of your words */
.replace(/^(\[[^\]]{12,}(\]|…$)\s*)+(?=.)/, '').replace(/^The person who runs the office: /, '').replace(/ ?\[Attached, on this computer.*$/, ''),
      90,
    );
  if (run === 'claude') {
    const root = path.join(process.env.CLAUDE_CONFIG_DIR || path.join(HOME, '.claude'), 'projects'), L = [];
    for (const d of await readdir(root).catch(() => [])) {
      for (const f of await readdir(path.join(root, d)).catch(() => [])) {
        if (/^[0-9a-f-]{36}\.jsonl$/.test(f)) {
          const s = await stat(path.join(root, d, f)).catch(() => null);
          if (s?.size > 400) L.push([s.mtimeMs, path.join(root, d, f), f.slice(0, 36)]);
        }
      }
    }
    const out = [];
    for (const [when, file, id] of L.sort((a, b) => b[0] - a[0]).slice(0, 400)) {
      if (out.length > 14) break;
      const h = await open(file);
      let cwd = '', title = '';
      try {
        const b = Buffer.alloc(262144), { bytesRead } = await h.read(b, 0, b.length, 0);
        for (const l of b.toString('utf8', 0, bytesRead).split('\n')) {
          let m;
          try {
            m = JSON.parse(l);
          } catch {
            continue;
          }
          cwd ||= m.cwd || '';
          if (m.type === 'summary') title = m.summary;
          if (!title && m.type === 'user' && !m.isMeta) {
            const c = m.message?.content, t = tidy(typeof c === 'string' ? c : c?.find?.((x) => x.type === 'text')?.text);
            if (t && !/^Caveat:|^\//.test(t)) title = t;
          }
          if (cwd && title) break;
        }
      } finally {
        await h.close();
      }
      if (cwd && title && existsSync(cwd)) out.push({ id, title: tidy(title), cwd, when });
    }
    return out;
  }
  const own = spec(run);
  if (own && !where(run)) return [];
  const p = own ? new Pipe(where(run), own.args, HOME, () => {}, () => {}) : new Pipe(BIN[run]() || run, run === 'codex' ? ['app-server'] : ['--no-auto-update', 'agent', 'stdio'], HOME, () => {}, () => {});
  try {
    if (run === 'codex') {
      await p.ask('initialize', CLIENT, 14000);
      p.send({ method: 'initialized', params: {} });
      return ((await p.ask('thread/list', { limit: 100, sortKey: 'updated_at' }, 14000)).data || []).filter((t) => t.cwd && existsSync(t.cwd)).slice(0, 15).map(
        (t) => ({ id: t.id, title: tidy(t.name || t.preview) || 'Untitled', cwd: t.cwd, when: t.updatedAt * 1000 }),
      );
    }
    const hi = await p.ask('initialize', HELLO, 14000, true), can = hi.agentCapabilities || {}, how = !own && SIGNED.find((m) => hi.authMethods?.some((x) => x.id === m));
    if (own && !(can.sessionCapabilities?.list && (can.loadSession || can.sessionCapabilities.resume))) return [];
    if (how) await p.ask('authenticate', { methodId: how, _meta: { headless: true } }, 14000, true);
    return ((await p.ask('session/list', {}, 14000, true)).sessions || []).filter((s) => s.cwd && existsSync(s.cwd)).slice(0, 15).map((s) => ({
      id: s.sessionId,
      title: tidy(s.title) || 'Untitled',
      cwd: s.cwd,
      when: Date.parse(s.updatedAt) || 0,
    }));
  } finally {
    p.close();
  }
}
export const make = { claude: Claude, codex: Codex, grok: Grok, shared: Shared };
export { limited };
