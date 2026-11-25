/* Acacia Bet - demo (paper) trading. Virtual money only: no real orders, no real funds.
   Prices: Bitcoin (Coinbase) and gold (gold-api.com) are live, forex is the latest daily rate (open.er-api.com), oil is a reference price. */
(function () {
  'use strict';
  var root = document.getElementById('paperTrade'); if (!root) return;
  var START = 10000;
  var INSTR = [
    { id: 'EURUSD', name: 'EUR/USD', sub: 'Euro vs US Dollar', grp: 'Forex', base: 1.1699, dp: 4, sp: 0.00007, vol: 0.00022 },
    { id: 'GBPUSD', name: 'GBP/USD', sub: 'British Pound vs US Dollar', grp: 'Forex', base: 1.3637, dp: 4, sp: 0.00008, vol: 0.00024 },
    { id: 'USDKES', name: 'USD/KES', sub: 'US Dollar vs Kenyan Shilling', grp: 'Forex', base: 129.43, dp: 2, sp: 0.0012, vol: 0.0001 },
    { id: 'XAUUSD', name: 'XAU/USD', sub: 'Gold spot', grp: 'Metals', base: 4661.60, dp: 2, sp: 0.00008, vol: 0.0006 },
    { id: 'WTI', name: 'Crude Oil', sub: 'WTI contract', grp: 'Energy', base: 86.64, dp: 2, sp: 0.00035, vol: 0.0008 },
    { id: 'BTCUSD', name: 'BTC/USD', sub: 'Bitcoin', grp: 'Crypto', base: 78473.05, dp: 2, sp: 0.00015, vol: 0.0016 }
  ];
  var GROUPS = ['All', 'Forex', 'Metals', 'Energy', 'Crypto'];
  var px = {}, hist = {}; INSTR.forEach(function (i) { px[i.id] = i.base; hist[i.id] = [i.base]; });
  var user = 'guest'; try { user = localStorage.getItem('acxst_user') || 'guest'; } catch (e) {}
  var KEY = 'acb_paper_v1_' + user;
  var S = { balance: START, positions: [], history: [], seq: 1 };
  try { var raw = JSON.parse(localStorage.getItem(KEY) || 'null'); if (raw && typeof raw.balance === 'number') S = raw; } catch (e) {}
  var group = 'All', live = false, ticket = null;
  var src = {}; /* id -> { kind: 'live' | 'daily', ref: number } once a real price has arrived */
  function setLive(id, price, kind, ref) { if (!(price > 0)) return; var s0 = src[id]; src[id] = { kind: kind, ref: (ref > 0 ? ref : (s0 && s0.ref) || price) }; px[id] = price; var h = hist[id]; h.push(price); if (h.length > 120) h.shift(); }
  function getJson(u) { return fetch(u, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }); }
  function fastFeeds() {
    getJson('https://api.exchange.coinbase.com/products/BTC-USD/stats').then(function (d) { setLive('BTCUSD', parseFloat(d.last), 'live', parseFloat(d.open)); }).catch(function () {});
    getJson('https://api.gold-api.com/price/XAU').then(function (d) { setLive('XAUUSD', parseFloat(d.price), 'live'); }).catch(function () {});
  }
  function slowFeeds() {
    getJson('https://open.er-api.com/v6/latest/USD').then(function (d) {
      var r = d.rates || {}; if (r.EUR) setLive('EURUSD', 1 / r.EUR, 'daily'); if (r.GBP) setLive('GBPUSD', 1 / r.GBP, 'daily'); if (r.KES) setLive('USDKES', r.KES, 'daily');
    }).catch(function () {});
  }
  function badge(id) { var k = src[id] && src[id].kind; return k === 'live' ? 'Live' : k === 'daily' ? 'Daily rate' : 'Reference'; }
  function refOf(i) { return (src[i.id] && src[i.id].ref) || i.base; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  function byId(id) { return INSTR.filter(function (i) { return i.id === id; })[0]; }
  function bid(i) { return px[i.id] * (1 - i.sp / 2); }
  function ask(i) { return px[i.id] * (1 + i.sp / 2); }
  function fmt(v, dp) { return Number(v).toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp }); }
  function usd(v) { return (v < 0 ? '-' : '') + '$' + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function pnl(p) { var i = byId(p.id); var units = p.stake / p.entry; return p.side === 'buy' ? units * (bid(i) - p.entry) : units * (p.entry - ask(i)); }

  var css = document.createElement('style');
  css.textContent = '#paperTrade{--c:var(--s-card,#fff);--i:var(--s-ink,#111827);--m:var(--s-mute,#6b7280);--l:var(--s-line,#e5e7eb);--ok:var(--s-ok,#15803d);--bad:var(--s-bad,#b91c1c);--p:var(--pri,#1e3a8a);--p2:var(--pri2,#1d4ed8)}' +
  '#paperTrade .pt-note{background:var(--s-warnbg,#fffbeb);border:1px solid var(--s-warn,#b45309);color:var(--i);border-radius:12px;padding:10px 12px;font-size:13px;margin:12px 0}' +
  '#paperTrade .pt-card{background:var(--c);border:1px solid var(--l);border-radius:14px;padding:14px;margin:0 0 12px}' +
  '#paperTrade h2{font-size:14px;margin:0 0 10px;color:var(--m);text-transform:uppercase;letter-spacing:.04em}' +
  '#paperTrade .pt-stats{display:grid;grid-template-columns:1fr 1fr;gap:10px}#paperTrade .pt-stats b{display:block;font-size:20px}#paperTrade .pt-stats span{font-size:12px;color:var(--m)}' +
  '#paperTrade .up{color:var(--ok)}#paperTrade .down{color:var(--bad)}' +
  '#paperTrade .pt-tabs{display:flex;gap:6px;overflow-x:auto;margin:0 0 12px;padding-bottom:2px}#paperTrade .pt-tabs button{flex:none;border:1px solid var(--l);background:var(--c);color:var(--i);border-radius:10px;padding:9px 14px;font:inherit;font-size:14px;cursor:pointer}' +
  '#paperTrade .pt-tabs button.on{background:var(--p);color:#fff;border-color:var(--p)}' +
  '#paperTrade .pt-row{display:flex;align-items:center;gap:10px;padding:12px 0;border-bottom:1px solid var(--l)}#paperTrade .pt-row:last-child{border-bottom:0}' +
  '#paperTrade .pt-n{flex:1;min-width:0}#paperTrade .pt-n b{display:block}#paperTrade .pt-n span{font-size:12px;color:var(--m)}' +
  '#paperTrade .pt-p{text-align:right;min-width:92px;font-variant-numeric:tabular-nums}#paperTrade .pt-p small{display:block;font-size:12px}' +
  '#paperTrade svg.sp{width:56px;height:26px;flex:none}' +
  '#paperTrade .pt-b{border:0;border-radius:10px;padding:10px 14px;font:inherit;font-weight:700;color:#fff;cursor:pointer}#paperTrade .pt-b.buy{background:var(--ok)}#paperTrade .pt-b.sell{background:var(--bad)}' +
  '#paperTrade .pt-b.sec{background:transparent;color:var(--p2);border:1px solid var(--l)}#paperTrade .pt-b.pri{background:var(--p)}' +
  '#paperTrade .pt-live{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--m);cursor:pointer;margin:0 0 12px}' +
  '#paperTrade .pt-sw{width:38px;height:22px;border-radius:99px;background:var(--l);position:relative;flex:none}#paperTrade .pt-sw:after{content:"";position:absolute;top:3px;left:3px;width:16px;height:16px;border-radius:50%;background:#fff;transition:left .15s}#paperTrade .pt-sw.on{background:var(--p)}#paperTrade .pt-sw.on:after{left:19px}' +
  '#paperTrade .pt-sheet-bg{position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:100002;display:none;align-items:flex-end;justify-content:center}#paperTrade .pt-sheet-bg.on{display:flex}' +
  '#paperTrade .pt-sheet{background:var(--c);color:var(--i);width:100%;max-width:480px;border-radius:18px 18px 0 0;padding:16px;padding-bottom:calc(16px + env(safe-area-inset-bottom,0px))}' +
  '#paperTrade .pt-sheet input{width:100%;padding:12px;border:1px solid var(--l);border-radius:10px;background:var(--c);color:var(--i);font:inherit;font-size:16px}' +
  '#paperTrade .pt-sheet label{display:block;font-size:13px;color:var(--m);margin:10px 0 4px}#paperTrade .pt-2{display:grid;grid-template-columns:1fr 1fr;gap:10px}' +
  '#paperTrade .pt-chips{display:flex;gap:6px;margin-top:6px}#paperTrade .pt-chips button{flex:1;border:1px solid var(--l);background:transparent;color:var(--i);border-radius:8px;padding:7px 0;font:inherit;font-size:13px;cursor:pointer}' +
  '#paperTrade .pt-msg{font-size:13px;margin-top:8px;color:var(--bad)}';
  document.head.appendChild(css);

  function spark(id) {
    var h = hist[id].slice(-40); if (h.length < 2) h = [h[0], h[0]];
    var mn = Math.min.apply(null, h), mx = Math.max.apply(null, h), r = (mx - mn) || 1;
    var pts = h.map(function (v, k) { return (k / (h.length - 1) * 56).toFixed(1) + ',' + (24 - (v - mn) / r * 22).toFixed(1); }).join(' ');
    var up = h[h.length - 1] >= h[0];
    return '<svg class="sp" viewBox="0 0 56 26"><polyline fill="none" stroke="' + (up ? 'var(--s-ok,#15803d)' : 'var(--s-bad,#b91c1c)') + '" stroke-width="1.8" points="' + pts + '"/></svg>';
  }
  function render() {
    var open = S.positions.reduce(function (a, p) { return a + pnl(p); }, 0), used = S.positions.reduce(function (a, p) { return a + p.stake; }, 0);
    var equity = S.balance + used + open;
    var html = '<div class="pt-note"><b>Demo trading.</b> Virtual money only: no real orders or funds. Bitcoin and gold prices are live, forex uses the latest daily rate, and oil is a reference price.</div>' +
      '<div class="pt-card"><h2>Demo account</h2><div class="pt-stats"><div><span>Available</span><b>' + usd(S.balance) + '</b></div><div><span>Equity</span><b>' + usd(equity) + '</b></div>' +
      '<div><span>Open profit / loss</span><b class="' + (open >= 0 ? 'up' : 'down') + '">' + usd(open) + '</b></div><div><span>In open trades</span><b>' + usd(used) + '</b></div></div>' +
      '<button class="pt-b sec" data-a="reset" style="margin-top:12px">Reset demo account</button></div>' +
      '<label class="pt-live" data-a="live"><span class="pt-sw' + (live ? ' on' : '') + '"></span>Move reference prices (oil): ' + (live ? 'on' : 'off') + '</label>' +
      '<div class="pt-tabs">' + GROUPS.map(function (g) { return '<button data-g="' + g + '" class="' + (g === group ? 'on' : '') + '">' + g + '</button>'; }).join('') + '</div>' +
      '<div class="pt-card"><h2>Instruments</h2>' + INSTR.filter(function (i) { return group === 'All' || i.grp === group; }).map(function (i) {
        var ch = (px[i.id] / refOf(i) - 1) * 100;
        return '<div class="pt-row"><div class="pt-n"><b>' + esc(i.name) + '</b><span>' + esc(i.sub) + '</span></div>' + spark(i.id) +
          '<div class="pt-p"><b>' + fmt(px[i.id], i.dp) + '</b><small class="' + (ch >= 0 ? 'up' : 'down') + '">' + (ch >= 0 ? '+' : '') + ch.toFixed(2) + '%</small><small style="color:var(--m)">' + badge(i.id) + '</small></div>' +
          '<div style="display:flex;gap:6px"><button class="pt-b buy" data-t="buy" data-i="' + i.id + '">Buy</button><button class="pt-b sell" data-t="sell" data-i="' + i.id + '">Sell</button></div></div>';
      }).join('') + '<p style="font-size:12px;color:var(--m);margin:10px 0 0">Change is measured from the reference price (24h open for Bitcoin, first price seen this session for the rest). Buy uses the ask, sell uses the bid (the spread is built in).</p></div>' +
      '<div class="pt-card"><h2>Open positions <span style="font-weight:400">(' + S.positions.length + ')</span></h2>' + (S.positions.length ? S.positions.map(function (p) {
        var i = byId(p.id), v = pnl(p), now = p.side === 'buy' ? bid(i) : ask(i);
        return '<div class="pt-row"><div class="pt-n"><b>' + (p.side === 'buy' ? 'Buy ' : 'Sell ') + esc(i.name) + '</b><span>' + usd(p.stake) + ' at ' + fmt(p.entry, i.dp) + ' · now ' + fmt(now, i.dp) + (p.sl ? ' · SL ' + p.sl + '%' : '') + (p.tp ? ' · TP ' + p.tp + '%' : '') + '</span></div>' +
          '<div class="pt-p"><b class="' + (v >= 0 ? 'up' : 'down') + '">' + usd(v) + '</b><small class="' + (v >= 0 ? 'up' : 'down') + '">' + (v / p.stake * 100).toFixed(2) + '%</small></div><button class="pt-b sec" data-c="' + p.n + '">Close</button></div>';
      }).join('') : '<p style="color:var(--m);margin:0">No open positions. Tap Buy or Sell on an instrument.</p>') + '</div>' +
      '<div class="pt-card"><h2>Closed trades</h2>' + (S.history.length ? S.history.slice(0, 15).map(function (h) {
        return '<div class="pt-row"><div class="pt-n"><b>' + (h.side === 'buy' ? 'Buy ' : 'Sell ') + esc(h.name) + '</b><span>' + usd(h.stake) + ' · ' + fmt(h.entry, h.dp) + ' to ' + fmt(h.exit, h.dp) + ' · ' + esc(h.why) + '</span></div><div class="pt-p"><b class="' + (h.pl >= 0 ? 'up' : 'down') + '">' + usd(h.pl) + '</b></div></div>';
      }).join('') : '<p style="color:var(--m);margin:0">Nothing closed yet.</p>') + '</div>' +
      '<div class="pt-sheet-bg' + (ticket ? ' on' : '') + '" data-a="sheetbg"><div class="pt-sheet" id="ptSheet">' + (ticket ? sheet() : '') + '</div></div>';
    if (ticket) { var keep = root.querySelector('#ptStake'); }
    root.innerHTML = html;
  }
  function sheet() {
    var i = byId(ticket.id), p = ticket.side === 'buy' ? ask(i) : bid(i);
    return '<h2 style="margin:0 0 4px;color:var(--i);font-size:18px;text-transform:none;letter-spacing:0">' + (ticket.side === 'buy' ? 'Buy ' : 'Sell ') + esc(i.name) + '</h2>' +
      '<div style="color:var(--m);font-size:13px">Price ' + fmt(p, i.dp) + ' · available ' + usd(S.balance) + '</div>' +
      '<label for="ptStake">Amount to trade (USD)</label><input id="ptStake" type="number" inputmode="decimal" min="10" step="10" value="' + (ticket.stake || 100) + '">' +
      '<div class="pt-chips">' + [50, 100, 500, 1000].map(function (v) { return '<button data-q="' + v + '">' + v + '</button>'; }).join('') + '<button data-q="max">Max</button></div>' +
      '<div class="pt-2"><div><label for="ptSl">Stop loss % (optional)</label><input id="ptSl" type="number" min="1" max="100" placeholder="e.g. 20"></div><div><label for="ptTp">Take profit % (optional)</label><input id="ptTp" type="number" min="1" max="1000" placeholder="e.g. 30"></div></div>' +
      '<div class="pt-msg" id="ptMsg"></div>' +
      '<div class="pt-2" style="margin-top:14px"><button class="pt-b sec" data-a="cancel">Cancel</button><button class="pt-b ' + (ticket.side === 'buy' ? 'buy' : 'sell') + '" data-a="confirm">Confirm ' + ticket.side + '</button></div>' +
      '<p style="font-size:12px;color:var(--m);margin:10px 0 0">Demo order with virtual money. Nothing is sent to a broker.</p>';
  }
  function closePos(n, why) {
    var k = S.positions.map(function (p) { return p.n; }).indexOf(n); if (k < 0) return;
    var p = S.positions[k], i = byId(p.id), v = pnl(p);
    S.balance += p.stake + v; S.positions.splice(k, 1);
    S.history.unshift({ name: i.name, dp: i.dp, side: p.side, stake: p.stake, entry: p.entry, exit: p.side === 'buy' ? bid(i) : ask(i), pl: v, why: why || 'closed by you' });
    S.history = S.history.slice(0, 60); save();
  }
  function tick() {
    INSTR.forEach(function (i) {
      if (!src[i.id] && live) { var r = (Math.random() + Math.random() + Math.random() - 1.5) * 1.6 * i.vol; px[i.id] = Math.max(px[i.id] * (1 + r), i.base * 0.2); }
      if (!src[i.id]) { var h = hist[i.id]; h.push(px[i.id]); if (h.length > 120) h.shift(); }
    });
    S.positions.slice().forEach(function (p) {
      var v = pnl(p);
      if (p.sl && v <= -p.sl / 100 * p.stake) closePos(p.n, 'stop loss'); else if (p.tp && v >= p.tp / 100 * p.stake) closePos(p.n, 'take profit');
    });
    if (!ticket) render();
  }
  root.addEventListener('click', function (e) {
    var t = e.target.closest('[data-t],[data-g],[data-a],[data-c],[data-q]'); if (!t) return;
    if (t.hasAttribute('data-g')) { group = t.getAttribute('data-g'); render(); return; }
    if (t.hasAttribute('data-t')) { ticket = { id: t.getAttribute('data-i'), side: t.getAttribute('data-t'), stake: 100 }; render(); return; }
    if (t.hasAttribute('data-c')) { closePos(+t.getAttribute('data-c')); render(); return; }
    if (t.hasAttribute('data-q')) { var v = t.getAttribute('data-q'); $('ptStake').value = v === 'max' ? Math.floor(S.balance) : v; return; }
    var a = t.getAttribute('data-a');
    if (a === 'live') { live = !live; render(); }
    else if (a === 'reset') { if (confirm('Reset the demo account to $10,000 and clear all trades?')) { S = { balance: START, positions: [], history: [], seq: 1 }; save(); render(); } }
    else if (a === 'cancel') { ticket = null; render(); }
    else if (a === 'sheetbg') { if (e.target === t) { ticket = null; render(); } }
    else if (a === 'confirm') {
      var stake = parseFloat($('ptStake').value), sl = parseFloat($('ptSl').value) || 0, tp = parseFloat($('ptTp').value) || 0, i = byId(ticket.id), m = $('ptMsg');
      if (!(stake >= 10)) { m.textContent = 'Enter at least $10.'; return; }
      if (stake > S.balance) { m.textContent = 'Not enough demo balance (' + usd(S.balance) + ').'; return; }
      S.balance -= stake; S.positions.unshift({ n: S.seq++, id: i.id, side: ticket.side, stake: stake, entry: ticket.side === 'buy' ? ask(i) : bid(i), sl: sl, tp: tp });
      save(); ticket = null; render();
    }
  });
  function $(id) { return document.getElementById(id); }
  fastFeeds(); slowFeeds(); setInterval(fastFeeds, 15000); setInterval(slowFeeds, 10 * 60 * 1000);
  render(); setInterval(tick, 1500);
})();
