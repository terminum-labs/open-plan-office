// Colleagues in the room: they walk about in here, their agents sit at the desks, and you can write to each other. Their agents work on their computers, not on yours.
import { esc, md } from './text.js';
export function makeMates({ S, world, face, note, api, show, fill, composer, panel, shut, clockAt, dayAt, kind, short, svg, bubble, body }) {
  const M = { v: { mode: 'off', people: [], chat: [] }, far: new Map(), heard: 0, draft: null };
  const $ = (i) => document.getElementById(i), on = () => M.v.mode !== 'off';
  M.on = on;
  M.list = () => [...M.far.values()];
  M.get = (id) => M.far.get(id);
  M.take = (v) => {
    const was = M.v, fresh = v.chat.filter((c) => !was.chat.some((o) => o.n === c.n));
    M.v = v;
    const want = new Map();
    for (const p of v.people) {
      want.set('p_' + p.id, { person: true, name: p.name, body: body(p.body), at: p.at, run: 'mate', st: 'free', title: '' });
      for (const a of p.agents) want.set(`x_${p.id}_${a.id}`, { ...a, body: body(a.body), owner: p.name });
    }
    const W = world();
    for (const [id, f] of M.far) {
      if (want.has(id) && want.get(id).body === f.body) continue;
      M.far.delete(id);
      W.fire(id);
    }
    let i = 0;
    for (const [id, w] of want) {
      let f = M.far.get(id);
      if (!f) {
        f = { id, msgs: [], said: 0, line: '', far: true, ready: false };
        M.far.set(id, f);
        Object.assign(f, w, { id });
        W.hire(id, w.body, { i: i++, wait: w.person }).then(() => {
          f.ready = true;
          if (M.far.get(id) !== f) return W.fire(id);
          W.busy(id, f.st === 'work');
          if (f.person) walk(f);
        });
      } else {
        const st = f.st;
        Object.assign(f, w, { id });
        if (f.ready && f.st !== st) W.busy(id, f.st === 'work');
        if (f.ready && f.person) walk(f);
      }
    }
    for (const c of fresh) {
      const f = M.far.get('p_' + c.by);
      if (f && was.mode !== 'off') bubble(f, c.t, Math.min(9, 2.5 + c.t.length * .05));
    }
    if (v.err && v.err !== was.err) note(v.err);
    if (S.view === 'col') M.panel();
    if (S.view === 'mates') on() ? chat() : M.panel();
  };
  /* they are where they are in their own office */
  const walk = (f) => {
    const W = world(), a = W.agents.get(f.id), [x, z, yaw] = f.at;
    if (!a || !W.free(x, z) && Math.hypot(a.p.x - x, a.p.z - z) > .6 && f.near === f.at.join()) return;
    if (Math.hypot(a.p.x - x, a.p.z - z) > .7) {
      if (Math.hypot((f.to?.[0] ?? 99) - x, (f.to?.[1] ?? 99) - z) > .5) {
        f.to = [x, z];
        W.stand(f.id, x, z, yaw);
      }
    } else if (a.st === 'stand') a.turn = yaw;
  };
  let sent = '', at = 0;
  M.tick = (now) => {
    if (!on() || now - at < 900) return;
    at = now;
    const m = world().me, p = [m.x, m.z, m.yaw].map((v) => +v.toFixed(2)), k = p.join() + m.body;
    if (k !== sent) {
      sent = k;
      S.link.call('whereAmI', { x: p[0], z: p[1], yaw: p[2], body: m.body }).catch(() => {});
    }
  };
  /** The colleague standing in front of you. */
  M.near = () => {
    const W = world(), m = W.me;
    return M.list().filter((f) => f.person && f.ready && W.dist(f.id) < 2.8).find((f) => {
      const p = W.agents.get(f.id)?.p;
      return p && -(p.x - m.x) * Math.sin(m.yaw) - (p.z - m.z) * Math.cos(m.yaw) > .2;
    });
  };
  M.rows = () => {
    if (!on()) return '';
    const n = M.v.chat.length - M.heard, l = M.v.chat.at(-1), L = M.list();
    return `<h2><span>Colleagues ${M.v.people.length}</span></h2><button class="row${S.view === 'mates' ? ' on' : ''}" data-mates="1"><span class="pic all">@</span><span><b>Chat with colleagues</b><span>${
      esc(l ? short(`${l.by === 'you' || (M.v.mode === 'host' && l.by === 'host') ? 'You' : l.name}: ${l.t}`, 80) : 'Only people, no agents')
    }</span></span>${n > 0 && S.view !== 'mates' ? `<em class="done">${n}</em>` : ''}</button>${
      L.map((f) => `<button class="row" data-far="${f.id}"><span class="pic" ${face(f.body)}><i class="${f.st}"></i></span><span><b>${esc(f.name)}${f.person ? '' : `<small class="chip" style="--c:${kind(f)[1]}">${kind(f)[0]}</small>`}</b><span>${
        esc(f.person ? 'Here in the office' : `${f.owner}’s agent. ${f.title && f.st === 'work' ? short(f.title, 50) : WORD[f.st]}`)
      }</span></span></button>`).join('')
    }`;
  };
  const WORD = M.word = { free: 'Free', work: 'Working', ask: `Waiting for a decision`, done: 'Finished', err: 'Stopped on a problem' };
  /* the chat between people */
  const chat = M.chat = () => {
    M.heard = M.v.chat.length;
    if (panel.dataset.k !== 'mates') {
      panel.dataset.k = 'mates';
      panel.setAttribute('aria-label', 'Colleagues');
      panel.innerHTML = `<header><span class="pic all">@</span><div><h2>Colleagues</h2><p id="ps"></p></div>${shut}</header><div id="msgs"></div>${composer('csay', 'Write to your colleagues')}`;
    }
    $('ps').textContent = M.v.people.map((p) => p.name).join(', ') || 'Nobody else is here yet';
    let day = 0;
    const E = M.v.chat.flatMap((m) => {
      const o = [], me = m.by === 'you' || (M.v.mode === 'host' && m.by === 'host');
      if (m.ts - day > 18e5) o.push(['d' + m.n, `<p class="when">${dayAt(m.ts)} ${clockAt(m.ts)}</p>`]);
      day = m.ts;
      o.push(['m' + m.n, me ? `<div class="m me">${esc(m.t)}</div>` : `<div class="it"><b>${esc(m.name)}</b>${md(m.t)}</div>`]);
      return o;
    });
    if (!E.length) E.push(['hi', '<p class="sys">Only people read this. Your agents don’t see it, and nothing here gives anybody’s agents work.</p>']);
    fill($('msgs'), E);
  };
  M.open = () => {
    S.sel = null;
    world().leave();
    show('mates');
    chat();
    if (innerWidth > 820) $('msg').focus();
  };
  /* switching it on and off */
  M.panel = () => {
    const v = M.v, keep = { n: $('cn')?.value, i: $('ci')?.value, t: $('ct')?.checked };
    S.sel = null;
    world().leave();
    panel.dataset.k = 'col';
    panel.setAttribute('aria-label', 'Share the office');
    panel.innerHTML = `<header><div><h2>Share the office</h2><p>${{ off: 'Off. Only you can come in', host: 'On. People with your invite can come in', guest: 'You are in a colleague’s room' }[v.mode]}</p></div>${shut}</header><div class="form">${
      !S.link
        ? '<div class="lab">Work next to your colleagues<small>Run the office on your own computer first. Then you can invite people on the same network, each with their own office and their own agents.</small></div>'
        : v.mode === 'off'
        ? `<label>Your name<input id="cn" maxlength="24" value="${esc(keep.n ?? localStorage.me ?? '')}" placeholder="What colleagues see"></label><label class="yesno"><input id="ct" type="checkbox" ${keep.t === false ? '' : 'checked'}><span>Show what my agents are working on<small>Only the title of the job. Never files, conversations or screens.</small></span></label>
<div class="lab">Invite people<small>Your computer starts to listen on your network, on one extra port. Anyone who has the invite and can reach this computer can come in, until you stop sharing. Your Mac may ask whether to allow it.</small><button type="button" class="go" data-share="1">Start sharing</button></div>
<div class="lab">Come in to somebody else’s<label>Their invite<input id="ci" autocomplete="off" value="${esc(keep.i || '')}" placeholder="openplan:…"></label><button type="button" data-enter="1">Join</button></div>
<small>Everybody keeps their own agents, on their own computer and subscription. Colleagues see yours at their desks, but can’t give them work.</small>`
        : `${v.mode === 'host' ? `<div class="lab">Your invite<small>Send it only to people you trust. They need Open Plan running and to be on the same network or VPN.</small><code class="inv">${esc(v.invite)}</code><button type="button" class="go" data-copyinv="1">Copy the invite</button></div>` : ''}<div class="lab">Here now<small>${esc([v.name + ' (you)', ...v.people.map((p) => `${p.name}, ${p.agents.length} ${p.agents.length === 1 ? 'agent' : 'agents'}`)].join('\n')).replace(/\n/g, '<br>')}</small></div><button type="button" data-mates="1">Chat with colleagues</button><button type="button" data-unshare="1">${v.mode === 'host' ? 'Stop sharing' : 'Leave the room'}</button>`
    }</div>`;
    show('col');
  };
  M.click = async (d) => {
    if (d.mates) return M.open();
    if (d.col) return M.panel();
    if (d.far) {
      const f = M.get(d.far), W = world(), a = f && W.agents.get(f.id);
      if (a) W.walk(a.p.x + Math.sin(a.p.yaw) * -1.2 + .5, a.p.z + Math.cos(a.p.yaw) * -1.2 + .5, () => W.watch(f.id));
      return;
    }
    if (d.copyinv) return navigator.clipboard.writeText(M.v.invite).then(() => note('Copied.'), () => note('Your browser blocked copying. Select the invite instead.'));
    if (d.unshare) return api('unshare');
    const name = ($('cn')?.value || '').trim();
    if (d.share || d.enter) {
      if (!name) return note('Write your name first.');
      localStorage.me = name;
      const m = world().me;
      await S.link.call('whereAmI', { x: m.x, z: m.z, yaw: m.yaw, body: m.body }).catch(() => {});
      const o = { name, titles: $('ct').checked };
      if (d.enter) o.invite = $('ci').value.trim();
      return api(d.share ? 'share' : 'enter', o);
    }
  };
  M.say = (t) => api('mateSay', { text: t });
  M.is = (d) => d.mates || d.col || d.far || d.copyinv || d.unshare || d.share || d.enter;
  return M;
}
