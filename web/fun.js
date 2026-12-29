// Whatever isn't work: a cheer when a job is done, the party, best answer wins, and filming a clip of it.
import { makeMusic } from './party.js';
import { makeFilm } from './clips.js';
import { count } from './host.js';
import { SAMPLES } from './samples.js';

/* for the practice agents, who have no program behind them */
const DEMO = [
  ['What is the worst possible name for a company that makes parachutes?', ['Second Attempt.', 'Plummet, now with an app.', 'Oops & Sons, est. this morning.', 'Terms and Conditions Apply.', 'Beta.']],
  ['What does the office printer think about at night?', ['PC LOAD REGRET.', 'Which of them is leaving at five on Friday.', 'The one page it still owes Priya from March.', 'Paper. It’s always paper.', 'Revenge, double-sided.']],
  ['What is the real reason meetings last an hour?', ['The calendar has no button for eleven minutes.', 'Somebody said “quick question” at minute four.', 'The biscuits run out at fifty-eight.', 'Nobody wants to be the first to stand.', 'It takes forty minutes to share a screen.']],
  ['Give a one-star review of the Moon.', ['No atmosphere.', 'Smaller than in the photos. No gift shop.', 'Great view of better places.', 'Closed two weeks a month without notice.', 'Staff left in 1972.']],
  ['What would a very honest job advert say?', ['Fast-paced means nobody wrote it down.', 'You will inherit a spreadsheet. It bites.', 'Competitive salary: you will compete for it.', 'We are a family. Bring a lawyer.', 'Must love ambiguity and one man called Keith.']],
];
const LIVE = ['work', 'ask'];

export function makeFun({ S, C, world, sound, voice, by, real, api, note, kind, esc, chip, face, panel, show, shut, close, speak, hour, draw, tableDraw, boards, say }) {
  const $ = (i) => document.getElementById(i), W = () => world(), A = () => sound(), V = () => voice();
  const F = {};
  // ---- a job well done
  let last = -1e9;
  F.cheer = (a) => {
    if (localStorage.cheers === '0' || S.pub || S.moving || performance.now() - last < 12000) return;
    const w = W().agents.get(a.id);
    if (!w || w.p.away) return;
    last = performance.now();
    W().cheer(a.id);
    const near = S.l.filter((b) => b !== a && S.sel !== b.id && S.visitor?.id !== b.id && !V().busy(b)).map((b) => ({ b, q: W().agents.get(b.id) })).filter(({ q }) => q && ['seat', 'stand'].includes(q.st))
      .map((x) => ({ ...x, d: Math.hypot(x.q.p.x - w.p.x, x.q.p.z - w.p.z) })).filter((x) => x.d < 7.5).sort((x, y) => x.d - y.d).slice(0, 5);
    near.forEach(({ b }, i) =>
      setTimeout(() => {
        if (!by(a.id) || S.sel === b.id) return;
        const s = 1.8 + Math.random() * 1.4;
        W().clap(b.id, a.id, s);
        A()?.clap(...W().ear(b.id), s);
      }, 350 + i * 160 + Math.random() * 300)
    );
  };
  // ---- the party
  const M = makeMusic(() => A()?.tap());
  F.beat = () => M.beat();
  const spots = new Map();
  let was = null, tickT = 0;
  const P = $('party');
  F.party = async (on = !S.party) => {
    if (on === !!S.party) return;
    if (!on) {
      S.party = false;
      P.textContent = 'Party';
      P.setAttribute('aria-pressed', 'false');
      M.stop();
      W().party(false);
      spots.clear();
      for (const a of S.l) if (W().dancing(a.id) || W().state(a.id) === 'walk') W().home(a.id);
      if (was && was !== 'dusk') W().setHour(was).then(() => hour(was));
      return;
    }
    if (!S.l.length) return note('Bring somebody in first. A party of one is just you.');
    if (S.pub || S.moving) return note('Come back to the office first.');
    if (S.view !== 'none') close();
    if (W().me.peek) W().peek(null);
    S.party = true;
    P.textContent = 'Stop the party';
    P.setAttribute('aria-pressed', 'true');
    was = W().hour;
    M.start();
    count('party');
    if (was !== 'dusk') await W().setHour('dusk').then(() => hour('dusk'), () => {});
    if (!S.party) return;
    const f = W().party(true, S.l.length);
    F.mid = f.mid;
    /* whoever stands nearest to a place takes it */
    const L = S.l.slice(), T = f.at.slice();
    for (const t of T) {
      const a = L.sort((x, y) => far(x, t) - far(y, t)).shift();
      if (a) spots.set(a.id, t);
    }
    for (const a of S.l) {
      if (a.brk) W().drink(a.id, false);
      a.brk = null;
      if (a.need !== 'ask') a.need = null;
    }
    F.tick(1);
    /* and you to where you can see them */
    const [mx, mz] = f.mid, me = W().me;
    if (Math.hypot(me.x - mx, me.z - mz) > 6.5 || Math.hypot(me.x - mx, me.z - mz) < 2.4) {
      const q = Array.from({ length: 48 }, (_, i) => [4.6 - (i % 3) * .5, i * .4]).map(([r, g]) => [mx + Math.sin(g) * r, mz + Math.cos(g) * r]).filter(([x, z]) => W().free(x, z) && W().floor.sees([x, z], [mx, mz]))
        .sort((p, q) => Math.hypot(p[0] - me.x, p[1] - me.z) - Math.hypot(q[0] - me.x, q[1] - me.z))[0];
      if (q) W().walk(...q, () => F.look = 1.6);
    } else F.look = 1.6;
  };
  const far = (a, t) => {
    const p = W().agents.get(a.id)?.p;
    return p ? Math.hypot(p.x - t[0], p.z - t[1]) : 99;
  };
  /** Twice a second: whoever isn't talking to you goes (back) to the dance floor. Their work goes on without them at the desk. */
  F.tick = (dt) => {
    F.clock();
    if (!S.party) return;
    M.soft(!V().idle() || !!S.engaged);
    if ((tickT += dt) < .5) return;
    tickT = 0;
    for (const a of S.l) {
      const w = W().agents.get(a.id);
      if (!w || a.away || w.with || S.sel === a.id || S.visitor?.id === a.id || S.meet?.includes(a.id) || W().dancing(a.id) || a.st === 'ask' && a.need) continue;
      if (!spots.has(a.id)) {
        const f = W().floorFor([...spots.values()]);
        if (!f) continue;
        spots.set(a.id, f);
      }
      if (['seat', 'stand', 'walk'].includes(w.st)) W().dance(a.id, ...spots.get(a.id));
    }
  };
  F.frame = (dt) => {
    if (F.look > 0 && F.mid && !W().me.path) {
      const me = W().me, d = Math.atan2(-(F.mid[0] - me.x), -(F.mid[1] - me.z)) - me.yaw;
      F.look -= dt;
      me.yaw += (((d + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI) * (1 - Math.exp(-dt * 4));
      me.pit += (-.06 - me.pit) * (1 - Math.exp(-dt * 4));
    }
    film.frame();
  };
  // ---- filming
  const B = $('film');
  let clip = null, hide = true;
  const film = makeFilm({
    canvas: $('c'),
    tags: () =>
      S.l.map((a) => ({ a, h: W().head(a.id) })).filter(({ h }) => h && h[2] < 9).sort((x, y) => x.h[2] - y.h[2]).slice(0, 9).map(({ a, h }) => ({ x: h[0], y: h[1], name: a.name, kind: `${kind(a)[0]}${S.party && a.st === 'work' ? ', still working' : ''}`, color: kind(a)[1] })),
    caption: () => {
      const now = performance.now(), a = S.l.find((a) => a.said > now && a.line);
      return a && { name: a.name, color: kind(a)[1], t: a.line };
    },
    title: () => S.pub && C.game?.q || '',
    sounds: () => [A()?.tap(), V().tap?.()].filter((x) => x?.C && x.out),
    done: (c) => {
      if (clip) URL.revokeObjectURL(clip.url);
      clip = c;
      S.filming = false;
      boards();
      F.clock();
      F.filmForm();
    },
  });
  F.filming = film;
  F.clock = () => {
    const t = film.on ? `Stop ${Math.floor(film.time / 60)}:${String(Math.floor(film.time % 60)).padStart(2, '0')}` : 'Film';
    if (B.textContent !== t) B.textContent = t;
    B.classList.toggle('live', film.on);
  };
  F.roll = () => {
    if (film.on) return film.stop();
    close();
    S.filming = true;
    S.hide = hide;
    boards();
    A()?.tap();
    try {
      film.start(60);
    } catch (e) {
      S.filming = false;
      boards();
      note('Filming didn’t start: ' + e.message);
    }
    F.clock();
  };
  F.filmForm = () => {
    S.sel = null;
    W().leave();
    panel.dataset.k = 'film';
    panel.setAttribute('aria-label', 'Film');
    panel.innerHTML = `<header><div><h2>Film the office</h2><p>Up to a minute, with sound, ready to post</p></div>${shut}</header><div class="form">${
      clip ? `<video controls playsinline loop src="${clip.url}"></video><a class="go" download="${esc(clip.name)}" href="${clip.url}">Save the clip</a><small>${Math.round(clip.seconds)} seconds, ${(clip.blob.size / 1e6).toFixed(1)} MB. It stays on this computer until you post it.</small>` : ''
    }${
      film.can
        ? `<label class="check"><input type="checkbox" id="hidew" ${hide ? 'checked' : ''}><span>Hide real work<small>Screens and boards show made-up work instead. Names and everything said out loud are still in the clip.</small></span></label><button type="button" class="${clip ? '' : 'go'}" data-roll="1">${clip ? 'Film another one' : 'Start filming'}</button>`
        : '<p>This browser can’t record video. Chrome, Edge or Safari can.</p>'
    }</div>`;
    show('film');
    if ($('hidew')) $('hidew').onchange = (e) => hide = e.target.checked;
  };
  /** What a screen shows while you film and hide the real work: somebody's made-up job, moving along. */
  F.stand = (a, t) => {
    const L = SAMPLES.filter((s) => s.work), s = L[(+a.id.replace(/\D/g, '') || 0) % L.length], W2 = s.work.filter((v) => v.k), n = 1 + Math.floor(t / 7 + (+a.id.replace(/\D/g, '') || 0)) % W2.length;
    return { title: s.title, steps: s.steps || [], at: Math.min((s.steps || []).length - 1, W2[n - 1].s || 0), items: W2.slice(0, n).map((v, i) => ({ ...v, id: `film-${a.id}-${i}`, st: i === n - 1 ? 'run' : 'ok', ts: Date.now() - 5000 })) };
  };
  // ---- best answer wins
  const all = () => C.ids.map(by).filter(Boolean), live = () => all().some(real);
  let used = 0;
  F.play = async (q = '') => {
    if (live()) return api('play', { rounds: 3, q });
    const L = all();
    if (L.length < 2) return note('It takes at least two of them to play.');
    if (!C.game || C.game.state === 'end') C.game = { round: 0, of: 3, score: {}, answers: [], state: 'next' };
    const g = C.game, [dq, da] = DEMO[used++ % DEMO.length], n = g.round + 1;
    Object.assign(g, { round: n, q: q || dq, answers: [], best: '', state: 'ask', asked: L.length });
    tableDraw();
    const got = q ? L.map(() => 'I’m only a practice agent. A real one would have won with this.') : da;
    for (const [i, a] of L.entries()) {
      await new Promise((ok) => setTimeout(ok, 700 + Math.random() * 900));
      if (C.game !== g || g.round !== n) return;
      g.answers.push({ id: a.id, name: a.name, t: got[i % got.length] });
      V().queue(a, got[i % got.length]);
      tableDraw();
    }
    g.state = 'pick';
    tableDraw();
  };
  F.point = (id) => {
    if (live()) return api('point', { id });
    const g = C.game;
    g.score[id] = (g.score[id] || 0) + 1;
    g.best = id;
    g.state = g.round >= g.of ? 'end' : 'next';
    if (g.state === 'end') {
      const top = Math.max(...Object.values(g.score));
      g.won = Object.keys(g.score).filter((k) => g.score[k] === top);
    }
    F.scored(g);
    tableDraw();
  };
  /** The point is given: the winner celebrates, the others clap. */
  F.scored = (g) => {
    if (!g?.best || F.told === g.round + g.best && g.state !== 'end') return;
    F.told = g.round + g.best;
    V().stop();
    const W3 = g.state === 'end' ? g.won : [g.best];
    for (const i of C.ids) {
      const s = 1.6 + Math.random();
      if (W3.includes(i)) W().cheer(i);
      else {
        W().clap(i, W3[0], s);
        A()?.clap(...W().ear(i), s);
      }
    }
  };
  const table = (g) => `<ol class="score">${all().map((a) => [a, g.score[a.id] || 0]).sort((x, y) => y[1] - x[1]).map(([a, n]) => `<li><span><b>${esc(a.name)}</b>${chip(a)}</span><b>${n}</b></li>`).join('')}</ol>`;
  const nm = (x) => `<b>${esc(x.name)}${by(x.id) ? chip(by(x.id)) : ''}</b>`;
  F.card = (g) => {
    if (!g) return '';
    const names = (L) => L.map((i) => esc(by(i)?.name || 'Someone')).join(' and ');
    const head = `<p class="soft">Best answer wins, question ${g.round} of ${g.of}</p><p class="q">${esc(g.q || '')}</p>`;
    if (g.state === 'ask') return `<div class="card game">${head}${g.answers.map((x) => `<div class="ans">${nm(x)}${esc(x.t)}</div>`).join('')}<p class="soft">${g.answers.length} of ${g.asked} have answered…</p></div>`;
    if (g.state === 'pick') return `<div class="card game">${head}<p><b>Which one wins?</b></p>${g.answers.map((x) => `<button type="button" class="ans" data-point="${esc(x.id)}">${nm(x)}${esc(x.t)}</button>`).join('')}</div>`;
    const w = g.answers.find((x) => x.id === g.best);
    return `<div class="card game">${head}${w ? `<div class="ans won">${nm(w)}${esc(w.t)}</div>` : '<p class="soft">Nobody had an answer.</p>'}${
      g.state === 'end' ? `<p class="q">${names(g.won || [])} ${(g.won || []).length > 1 ? 'share the win' : 'wins'}!</p>` : ''
    }${table(g)}<div class="pair"><button type="button" class="go" data-play="1">${g.state === 'end' ? 'Play again' : 'Next question'}</button><button type="button" data-gameover="1">Stop playing</button></div></div>`;
  };
  F.quit = () => {
    if (live()) return api('endGame');
    C.game = null;
    tableDraw();
  };
  F.click = (d) => {
    if (d.play) F.play();
    else if (d.point) F.point(d.point);
    else if (d.gameover) F.quit();
    else if (d.roll) F.roll();
    else if (d.cheers) {
      localStorage.cheers = localStorage.cheers === '0' ? '1' : '0';
      return 'you';
    } else return false;
    return true;
  };
  P.onclick = () => F.party();
  B.onclick = () => film.on ? film.stop() : (close(), F.filmForm());
  return F;
}
