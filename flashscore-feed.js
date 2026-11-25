/* Live fixtures and scores for Acacia Bet.
   - If ACACIA_BET_CONFIG.flashscoreFeedUrl is set, that secure endpoint is used (JSON: {events:[...], fetched_at}).
   - Otherwise live scoreboards come from ESPN's public scoreboard service (no key needed). */
(function () {
  'use strict';
  const cfg = window.ACACIA_BET_CONFIG || {};
  const endpoint = cfg.flashscoreFeedUrl || '';
  const staleAfterMs = Number(cfg.flashscoreStaleAfterMs || 5 * 60 * 1000);
  const LEAGUES = [
    ['soccer/eng.1', 'Premier League'], ['soccer/esp.1', 'La Liga'], ['soccer/ger.1', 'Bundesliga'], ['soccer/ita.1', 'Serie A'],
    ['soccer/fra.1', 'Ligue 1'], ['soccer/uefa.champions', 'Champions League'], ['soccer/ken.1', 'Kenyan Premier League'], ['basketball/nba', 'NBA']
  ];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function status(msg, state) { document.querySelectorAll('[data-flashscore-status]').forEach(el => { el.textContent = msg; el.dataset.feedState = state || 'live'; }); }

  const css = document.createElement('style');
  css.textContent = '.fs-wrap{max-width:680px;margin:0 auto;padding:0 14px 14px}.fs-league{background:var(--s-card,#fff);border:1px solid var(--s-line,#e5e7eb);border-radius:14px;padding:12px 14px;margin:0 0 12px}' +
    '.fs-league h3{font-size:13px;margin:0 0 6px;color:var(--s-mute,#6b7280);text-transform:uppercase;letter-spacing:.04em}' +
    '.fs-row{display:flex;align-items:center;gap:10px;padding:10px 0;border-top:1px solid var(--s-line,#e5e7eb)}.fs-row:first-of-type{border-top:0}' +
    '.fs-teams{flex:1;min-width:0}.fs-teams div{display:flex;justify-content:space-between;gap:8px;padding:2px 0}.fs-teams b{font-variant-numeric:tabular-nums}' +
    '.fs-st{min-width:78px;text-align:right;font-size:12px;color:var(--s-mute,#6b7280)}.fs-st.live{color:var(--s-bad,#b91c1c);font-weight:700}' +
    '.fs-note{font-size:13px;color:var(--s-mute,#6b7280);margin:0 0 10px}';
  document.head.appendChild(css);

  function normaliseEspn(league, data) {
    return (data.events || []).map(ev => {
      const c = (ev.competitions || [])[0] || {}; const teams = c.competitors || [];
      const home = teams.find(t => t.homeAway === 'home') || teams[0] || {}, away = teams.find(t => t.homeAway === 'away') || teams[1] || {};
      const st = (ev.status && ev.status.type) || {};
      return { league, home: (home.team || {}).displayName || 'Home', away: (away.team || {}).displayName || 'Away',
        hs: home.score, as: away.score, state: st.state || 'pre', label: st.state === 'in' ? (ev.status.displayClock || st.shortDetail || 'Live') : (st.shortDetail || st.description || ''), start: ev.date };
    });
  }
  function render(events) {
    const target = document.querySelector('[data-flashscore-events]'); if (!target) return;
    target.className = 'fs-wrap';
    const groups = {}; events.forEach(e => { (groups[e.league] = groups[e.league] || []).push(e); });
    const names = Object.keys(groups);
    if (!names.length) { target.innerHTML = '<p class="fs-note">No fixtures are scheduled in the covered leagues right now.</p>'; return; }
    target.innerHTML = names.map(n => '<div class="fs-league"><h3>' + esc(n) + '</h3>' + groups[n].map(e => {
      const started = e.state !== 'pre';
      const when = e.state === 'pre' && e.start ? new Date(e.start).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' }) : e.label;
      return '<div class="fs-row"><div class="fs-teams"><div><span>' + esc(e.home) + '</span><b>' + (started ? esc(e.hs) : '') + '</b></div><div><span>' + esc(e.away) + '</span><b>' + (started ? esc(e.as) : '') + '</b></div></div>' +
        '<div class="fs-st' + (e.state === 'in' ? ' live' : '') + '">' + (e.state === 'in' ? 'LIVE ' : '') + esc(when) + '</div></div>';
    }).join('') + '</div>').join('');
  }
  async function fromEndpoint() {
    const r = await fetch(endpoint, { headers: { Accept: 'application/json' }, cache: 'no-store' });
    if (!r.ok) throw new Error('Feed returned HTTP ' + r.status);
    const p = await r.json(); const at = p.fetched_at ? new Date(p.fetched_at) : null;
    if (p.success === false || !Array.isArray(p.events)) throw new Error('Feed response is not in the expected format.');
    if (at && Date.now() - at.getTime() > staleAfterMs) throw new Error('feed is stale');
    return p.events.map(e => ({ league: e.league || 'Fixtures', home: e.home || e.home_team, away: e.away || e.away_team, hs: (e.score || '').split('-')[0], as: (e.score || '').split('-')[1], state: /live|in play/i.test(e.status || '') ? 'in' : e.score ? 'post' : 'pre', label: e.status || '', start: e.start_time }));
  }
  async function fromEspn() {
    const res = await Promise.allSettled(LEAGUES.map(async l => {
      const r = await fetch('https://site.api.espn.com/apis/site/v2/sports/' + l[0] + '/scoreboard', { cache: 'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status); return normaliseEspn(l[1], await r.json());
    }));
    const ok = res.filter(x => x.status === 'fulfilled'); if (!ok.length) throw new Error('could not reach the score service');
    const all = [].concat.apply([], ok.map(x => x.value));
    all.sort((a, b) => (a.state === 'in' ? 0 : 1) - (b.state === 'in' ? 0 : 1) || new Date(a.start) - new Date(b.start)); return all;
  }
  async function refresh() {
    try {
      const events = endpoint ? await fromEndpoint() : await fromEspn();
      render(events); const live = events.filter(e => e.state === 'in').length;
      status('Live scores · updated ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + (live ? ' · ' + live + ' in play' : ''), 'live');
    } catch (e) { status('Could not load live scores (' + e.message + '). Retrying…', 'error'); }
  }
  refresh(); setInterval(refresh, 60 * 1000);
})();
