// The way to real agents. Only there when the page is served by office.mjs on your own computer; elsewhere this returns null and the office stays a sample.
/* somebody without the key: another person on this computer, or you with a page from before */
function shut() {
  if (document.getElementById('door')) return;
  const d = document.createElement('div');
  d.id = 'door';
  d.setAttribute('role', 'alertdialog');
  d.innerHTML = '<div><h2>The door is locked</h2><p>The office has been started again, or this isn’t the link it gave you. Open the link in the terminal window where Open Plan is running.</p><p>This page opens by itself once you are in.</p></div>';
  document.body.append(d);
}
export async function connect(on) {
  if (!document.querySelector('meta[name=office]') || !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) return null;
  /* the key comes with the link the program opens, after a # so that it is never sent anywhere, and is new at every start */
  const came = /^#door=([0-9a-f]{48})$/.exec(location.hash)?.[1];
  if (came) {
    localStorage.door = came;
    history.replaceState(null, '', location.pathname + location.search);
  }
  const key = localStorage.door || '';
  addEventListener('storage', (e) => e.key === 'door' && e.newValue && e.newValue !== key && location.reload());
  addEventListener('hashchange', () => location.hash.startsWith('#door=') && location.reload());
  const post = (p, b) =>
      fetch('/api/' + p, { method: 'POST', headers: { 'content-type': 'application/json', 'x-office-key': key }, body: JSON.stringify(b || {}) }),
    call = async (p, b) => {
      let r;
      try {
        r = await post(p, b);
      } catch {
        throw new Error('The office program has stopped. Start it again and open the new link it gives you.');
      }
      const j = await r.json().catch(() => ({}));
      if (r.status === 403 && j.door) shut();
      if (!r.ok) throw new Error(j.error || 'The office program did not answer.');
      return j;
    };
  const L = { runs: {}, call };
  let lost = false;
  try {
    L.room = await call('room');
  } catch (e) {
    shut(e.message);
    return new Promise(() => {}); // nothing opens until the right link does
  }
  L.runs = L.room.runs;
  const es = new EventSource('/api/events?key=' + encodeURIComponent(key));
  es.onmessage = (m) => {
    const e = JSON.parse(m.data);
    if (e.k === 'runs') L.runs = e.runs;
    on(e);
  };
  /* The program was stopped or started again. This page waits until the new link has been opened, here or in another tab. It never opens itself afresh: while
     the office is closed, another program could be answering at its address, and would be handed the next key */
  const look = async () => {
    try {
      const r = await fetch('/', { cache: 'no-store' });
      if (r.ok && (await r.text()).includes('name="office"')) return on({ k: 'back' }), shut();
    } catch { /* not there yet */ }
    setTimeout(look, 2000);
  };
  es.onerror = () => {
    if (lost) return;
    lost = L.lost = true;
    on({ k: 'lost' });
    setTimeout(look, 1500);
  };
  addEventListener('pagehide', () => lost = true);
  addEventListener('pageshow', (e) => e.persisted && location.reload());
  L.speech = async (text, voice) => {
    const r = await post('speech', { text, voice });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'No sound came back.');
    return r.arrayBuffer();
  };
  return L;
}
