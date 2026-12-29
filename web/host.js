// The public copy of the office: who hosts it, and how a visitor gets their own. site/build.mjs writes the settings into the page.
// Without them, as in the office on your own computer, HOST is null and nothing here shows.
const read = () => {
  try {
    return JSON.parse(globalThis.document?.getElementById('host')?.textContent || 'null');
  } catch {
    return null;
  }
};
export const HOST = read();
/** An office of your own is promised only when there is somewhere to get it. */
export const CALL = HOST?.download || HOST?.source ? 'Get your own office' : HOST?.signup === 'open' ? 'Try Terminum' : 'Get early access';
const LOGO =
    '<svg viewBox="0 0 42 32" aria-hidden="true"><path d="M10 2H31.5L32.3 19.5 39.5 25 38.8 29H11.5L4.8 25.3 4.3 20.2 1.8 17V10.5Z" fill="#fff" stroke="#00f" stroke-width="2.6" stroke-linejoin="round"/><path d="M13.6 6.4H29V17.2H13.6Z" fill="#00f"/><path d="M17.2 12.7h2.2v2.2h-2.2zM21.1 10h2.2v2.2h-2.2zM25 7.3h2.2v2.2H25z" fill="#fff"/><path d="M11 6V19.6H32M5 11.5H8.6M5 13.7H8.6M5 15.9H8.6" fill="none" stroke="#00f" stroke-width="1.1"/><path d="M14.4 22.6H33.4M16 25.4H35.4" fill="none" stroke="#00f" stroke-width="1.7" stroke-dasharray="2.4 .9"/></svg>',
  SITE = 'https://www.terminum.ai';
/** Where a visitor came from travels with them, so Terminum can see that the office sent them. */
export const tags = (medium) => ({ utm_source: 'open-plan', utm_medium: medium, utm_campaign: 'open-plan-office' });
export const link = (url, medium) => {
  const u = new URL(url);
  for (const [k, v] of Object.entries(tags(medium))) u.searchParams.set(k, v);
  return u.href;
};
/** Counts that something happened, never who did it: no cookie, no number for the visitor, nothing they typed. */
const told = new Set();
export function count(e) {
  if (!HOST || told.has(e)) return;
  told.add(e);
  navigator.sendBeacon?.('/count', e);
}
export function badge() {
  if (!HOST) return;
  const a = document.createElement('a');
  a.id = 'host-badge';
  a.href = link(SITE, 'badge');
  a.target = '_blank';
  a.rel = 'noopener';
  a.setAttribute('aria-label', 'Hosted by Terminum. Opens terminum.ai in a new tab');
  a.innerHTML = `${LOGO}<span>Hosted by <b>Terminum</b></span>`;
  a.onclick = () => (count('badge'), a.blur());
  document.body.append(a);
  count('visit');
}
let given = false;
/** An email was sent off, so the way to install it can show. */
export const unlock = () => (given = true);
/** Goes to Terminum's own list. The names of the fields are Terminum's. */
const early = (T, cta, fields, button, note) => {
  const at = { utm: T, landing_page: location.origin + '/' };
  return `<form id="early" class="early" action="${SITE}/api/waitlist" method="post" target="_blank" rel="noopener"><label>Email<input name="email" type="email" required maxlength="254" autocomplete="email" spellcheck="false" placeholder="you@company.com"></label>${fields}<input name="website" type="text" tabindex="-1" autocomplete="off" aria-hidden="true" hidden><input name="cta" type="hidden" value="${cta}"><input name="utm" type="hidden" value='${JSON.stringify(T)}'><input name="attribution" type="hidden" value='${
    JSON.stringify({ first: at, last: at, landing_page: at.landing_page })
  }'><button class="go">${button}</button><small>${note} <a href="${SITE}/privacy-policy" target="_blank" rel="noopener">Privacy</a></small><small id="earlyok" role="status" hidden>Terminum’s answer opens in a new tab. If none opened, your browser may have blocked it: allow it and try again.</small></form>`;
};
/** The program, for an email. */
const program = (T) => {
  /* into a folder of its own: where Node came from nodejs.org, npm may not write to the usual one */
  const get = `npm install -g --prefix ~/.open-plan --allow-remote=root ${location.origin}/open-plan.tgz && ~/.open-plan/bin/open-plan`;
  /* on a phone or a tablet the line is of no use yet: it has to get to the Mac first */
  const away = globalThis.matchMedia?.('(hover: none) and (pointer: coarse)').matches,
    mail = `mailto:?subject=${encodeURIComponent('Open Plan for my Mac')}&body=${encodeURIComponent(`Open Terminal on your Mac, paste this line and press Return:\n\n${get}\n\nIt needs Node 22 or newer (https://nodejs.org).\n\n${location.origin}`)}`;
  return given
    ? `<div class="lab" id="got" tabindex="-1">Open Plan is yours<small>${
      away ? 'It runs on a Mac, so send this line to yours. There, open Terminal, paste it and press Return.' : 'Open Terminal on your Mac, paste this and press Return. It opens the office in your browser.'
    }</small><code>${get}</code>${away ? `<a class="go" href="${mail}">Email it to myself</a>` : ''}<button type="button" class="go" data-copy="${get}">Copy</button><small>Next time, start it with <b>~/.open-plan/bin/open-plan</b>.</small><small>You need <a href="https://nodejs.org" target="_blank" rel="noopener">Node</a> 22 or newer, and Claude Code, Codex or Grok signed in on that Mac. So far it has been tried on a Mac only.</small><small>Terminum’s answer opened in a new tab. If it says that something went wrong, or no tab opened, <button type="button" class="again" data-again="1">send your email again</button>.</small></div>`
    : `<div class="lab">On your Mac, with your own agents<small>They become your real Claude Code, Codex and Grok, on the sign-ins you already have. Free and open source.</small></div>${
      early(
        T,
        'open-plan-download',
        '<label>X (Twitter)<input name="x_handle" maxlength="50" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="@you, optional"></label>',
        'Get Open Plan',
        'What you write here goes to Terminum, which makes Open Plan, to write to you about it. It also puts you on the list for early access to Terminum’s hosting.',
      )
    }`;
};
export const again = () => (given = false);
/** The panel that leads to an office of your own. */
export function form(shut) {
  const open = HOST.signup === 'open',
    T = tags('office'),
    mac = `<div class="lab">On your Mac, with your own agents<small>They become your real Claude Code, Codex and Grok, on the sign-ins you already have. Free and open source.</small>${
      HOST.source ? `<a class="go" href="${HOST.source}" target="_blank" rel="noopener" data-count="source">Get Open Plan</a>` : '<small>The download isn’t public yet.</small>'
    }</div>`;
  const mine = HOST.download || HOST.source,
    terminum = `<div class="lab">Terminum<small>Terminum runs this page. It hosts your app, SaaS or agent, keeps watch over it, and suggests a fix when something breaks.${HOST.offer ? ` <b>${HOST.offer}</b>` : ''}</small>${
      open ? `<a class="go" href="${link('https://app.terminum.ai/', 'office')}" target="_blank" rel="noopener" data-count="signup">Sign up with GitHub or email</a>` : ''
    }</div>${
      open || HOST.download ? '' : early(
        T,
        'open-plan-office',
        '<label>What would you run on it?<input name="deploy_note" maxlength="300" autocomplete="off" placeholder="Optional"></label>',
        'Ask for early access',
        'Terminum is letting people in gradually, so there may be a wait. What you write here goes to Terminum, with a note that you came from this office, to review your request and write to you about it.',
      )
    }`;
  return `<header><div><h2>${mine ? CALL : open ? 'Try Terminum' : 'Early access to Terminum'}</h2><p>Everyone here is a practice agent</p></div>${shut}</header><div class="form">${HOST.download ? program(T) : HOST.source ? mac : ''}
    ${terminum}${mine ? '' : mac}
    <div class="lab">Your privacy<small>No cookies and no trackers. This page counts how often something happens, such as a party, and nothing about who did it. What you type to the practice agents stays in your browser. If you use the microphone, your browser may send the sound to its maker to turn it into text. Like every website, its host sees your internet address. <a href="${SITE}/privacy-policy" target="_blank" rel="noopener">Terminum’s privacy policy</a></small></div>
    <div class="lab">Made with<small>People from Microsoft Rocketbox. Furniture and materials from Poly Haven. The view from Boris Bikes, with map data © OpenStreetMap contributors. <a href="CREDITS.txt" target="_blank" rel="noopener">Everyone to thank</a></small></div></div>`;
}
/** Under a finished practice job: it did nothing real, and here is how to get someone who does. */
export const nudge = (name) =>
  `<div class="job yours"><p>${name} is a practice agent, so nothing real was done. ${HOST.download || HOST.source ? 'Your own Claude Code, Codex or Grok can sit here instead.' : 'Soon your own Claude Code, Codex or Grok can sit here instead.'}</p><button type="button" class="go" data-own="job">${CALL}</button></div>`;
