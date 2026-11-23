/* Acacia Bet - demo Aviator. Virtual KES only: no real money, deposits or payouts. Rounds run in your browser. */
(function () {
  'use strict';
  var root = document.getElementById('demoAviator'); if (!root) return;
  var user = 'guest'; try { user = localStorage.getItem('acxst_user') || 'guest'; } catch (e) {}
  var KEY = 'acb_demo_wallet_v1_' + user, START = 10000;
  var W = { balance: START, rounds: 0, best: 0 };
  try { var r = JSON.parse(localStorage.getItem(KEY) || 'null'); if (r && typeof r.balance === 'number') W = r; } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(W)); } catch (e) {} }
  function kes(v) { return 'KES ' + Math.round(v).toLocaleString('en-US'); }
  var phase = 'wait', wait = 5, t0 = 0, mult = 1, crash = 2, bet = null, next = null, history = [1.84, 3.21, 1.12, 7.9, 2.05, 1.44, 12.3, 1.01, 2.77, 1.66], pts = [], msg = '', msgKind = '';
  function newCrash() { var u = Math.random(); return Math.min(Math.max(1, 0.97 / (1 - u)), 200); }
  crash = newCrash();

  var css = document.createElement('style');
  css.textContent = '#demoAviator .av-card{background:var(--s-card,#fff);border:1px solid var(--s-line,#e5e7eb);border-radius:14px;padding:14px;color:var(--s-ink,#111827)}' +
  '#demoAviator .av-top{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;font-size:14px}#demoAviator .av-top b{font-size:18px}' +
  '#demoAviator .av-hist{display:flex;gap:6px;overflow-x:auto;margin-bottom:10px}#demoAviator .av-hist span{flex:none;font-size:12px;border-radius:99px;padding:3px 9px;background:var(--s-line,#e5e7eb);color:var(--s-mute,#6b7280)}' +
  '#demoAviator .av-hist span.hi{background:var(--pri,#1e3a8a);color:#fff}#demoAviator .av-hist span.lo{color:var(--s-bad,#b91c1c)}' +
  '#demoAviator .av-stage{position:relative;height:200px;border-radius:12px;background:var(--s-bg,#f3f4f6);border:1px solid var(--s-line,#e5e7eb);overflow:hidden}' +
  '#demoAviator .av-stage svg{position:absolute;inset:0;width:100%;height:100%}' +
  '#demoAviator .av-mult{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:44px;font-weight:700}' +
  '#demoAviator .av-mult small{font-size:13px;font-weight:400;color:var(--s-mute,#6b7280)}#demoAviator .av-mult.crashed{color:var(--s-bad,#b91c1c)}' +
  '#demoAviator input{width:100%;padding:12px;border:1px solid var(--s-line,#e5e7eb);border-radius:10px;background:var(--s-card,#fff);color:var(--s-ink,#111827);font:inherit;font-size:16px}' +
  '#demoAviator label{display:block;font-size:13px;color:var(--s-mute,#6b7280);margin:10px 0 4px}#demoAviator .av-2{display:grid;grid-template-columns:1fr 1fr;gap:10px}' +
  '#demoAviator .av-chips{display:flex;gap:6px;margin-top:6px}#demoAviator .av-chips button{flex:1;border:1px solid var(--s-line,#e5e7eb);background:transparent;color:inherit;border-radius:8px;padding:7px 0;font:inherit;font-size:13px;cursor:pointer}' +
  '#demoAviator .av-go{width:100%;margin-top:12px;border:0;border-radius:12px;padding:15px;font:inherit;font-size:17px;font-weight:700;color:#fff;background:var(--pri,#1e3a8a);cursor:pointer}' +
  '#demoAviator .av-go.cash{background:var(--s-ok,#15803d)}#demoAviator .av-go[disabled]{opacity:.55}' +
  '#demoAviator .av-msg{min-height:20px;margin-top:8px;font-size:14px}#demoAviator .av-msg.ok{color:var(--s-ok,#15803d)}#demoAviator .av-msg.bad{color:var(--s-bad,#b91c1c)}' +
  '#demoAviator .av-foot{display:flex;justify-content:space-between;align-items:center;margin-top:10px;font-size:12px;color:var(--s-mute,#6b7280)}' +
  '#demoAviator .av-foot button{border:1px solid var(--s-line,#e5e7eb);background:transparent;color:inherit;border-radius:8px;padding:6px 10px;font:inherit;font-size:12px;cursor:pointer}';
  document.head.appendChild(css);

  root.innerHTML = '<div class="av-card"><div class="av-top"><span>Demo wallet<br><b id="avBal"></b></span><span style="text-align:right">Rounds<br><b id="avRounds"></b></span></div>' +
    '<div class="av-hist" id="avHist2"></div><div class="av-stage"><svg id="avSvg" viewBox="0 0 300 200" preserveAspectRatio="none"><polyline id="avLine" fill="none" stroke="var(--pri,#1e3a8a)" stroke-width="3" points=""/></svg>' +
    '<div class="av-mult" id="avMult">1.00x<small id="avSub"></small></div></div>' +
    '<div class="av-2"><div><label for="avStake">Stake (virtual KES)</label><input id="avStake" type="number" inputmode="numeric" min="10" step="10" value="100"></div>' +
    '<div><label for="avAuto">Auto cash out at (x)</label><input id="avAuto" type="number" inputmode="decimal" min="1.1" step="0.1" placeholder="e.g. 2.00"></div></div>' +
    '<div class="av-chips"><button data-q="50">50</button><button data-q="100">100</button><button data-q="500">500</button><button data-q="1000">1,000</button><button data-q="max">Max</button></div>' +
    '<button class="av-go" id="avGo"></button><div class="av-msg" id="avMsg"></div>' +
    '<div class="av-foot"><span>Demo game with virtual money. Rounds are random and run in your browser. No real money.</span><button id="avReset">Reset wallet</button></div></div>';
  function $(id) { return document.getElementById(id); }

  function draw() {
    $('avBal').textContent = kes(W.balance); $('avRounds').textContent = W.rounds;
    $('avHist2').innerHTML = history.slice(0, 14).map(function (h) { return '<span class="' + (h >= 2 ? 'hi' : h < 1.2 ? 'lo' : '') + '">' + h.toFixed(2) + 'x</span>'; }).join('');
    var m = $('avMult'); m.className = 'av-mult' + (phase === 'crash' ? ' crashed' : '');
    m.firstChild.nodeValue = (phase === 'wait' ? '1.00' : mult.toFixed(2)) + 'x';
    $('avSub').textContent = phase === 'wait' ? 'Next round in ' + Math.ceil(wait) + 's' : phase === 'crash' ? 'Crashed' : 'Flying';
    var go = $('avGo'); go.className = 'av-go';
    if (phase === 'fly' && bet) { go.className = 'av-go cash'; go.textContent = 'Cash out ' + kes(bet.stake * mult); go.disabled = false; }
    else if (next) { go.textContent = 'Bet queued: ' + kes(next.stake) + ' (tap to cancel)'; go.disabled = false; }
    else { go.textContent = phase === 'wait' ? 'Bet' : 'Bet next round'; go.disabled = false; }
    $('avMsg').className = 'av-msg ' + msgKind; $('avMsg').textContent = msg;
    var line = pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' '); $('avLine').setAttribute('points', line);
  }
  function setMsg(t, k) { msg = t; msgKind = k || ''; }
  function cash(auto) {
    if (!bet) return; var win = bet.stake * mult; W.balance += win; W.best = Math.max(W.best, mult); save();
    setMsg((auto ? 'Auto cashed out at ' : 'Cashed out at ') + mult.toFixed(2) + 'x: won ' + kes(win - bet.stake), 'ok'); bet = null;
  }
  function endRound() {
    phase = 'crash'; mult = crash; history.unshift(crash); W.rounds++;
    if (bet) { setMsg('Crashed at ' + crash.toFixed(2) + 'x. You lost ' + kes(bet.stake) + '.', 'bad'); bet = null; }
    save(); setTimeout(function () { phase = 'wait'; wait = 5; mult = 1; pts = []; crash = newCrash(); if (next) { bet = next; next = null; } }, 2500);
  }
  var last = performance.now();
  setInterval(function () {
    var now = performance.now(), dt = (now - last) / 1000; last = now;
    if (phase === 'wait') { wait -= dt; if (wait <= 0) { phase = 'fly'; t0 = now; pts = [[0, 200]]; } }
    else if (phase === 'fly') {
      var t = (now - t0) / 1000; mult = Math.exp(0.085 * t);
      var x = Math.min(t / 18, 1) * 280, y = 200 - Math.min((mult - 1) / 9, 1) * 190; pts.push([x, y]); if (pts.length > 400) pts.shift();
      var auto = parseFloat($('avAuto').value); if (bet && auto >= 1.1 && mult >= auto && auto <= crash) { mult = auto; cash(true); }
      if (mult >= crash) endRound();
    }
    draw();
  }, 100);
  root.addEventListener('click', function (e) {
    var q = e.target.closest('[data-q]'); if (q) { var v = q.getAttribute('data-q'); $('avStake').value = v === 'max' ? Math.floor(W.balance) : v; return; }
    if (e.target.id === 'avReset') { if (confirm('Reset the demo wallet to KES 10,000?')) { W = { balance: START, rounds: 0, best: 0 }; bet = null; next = null; save(); setMsg('Demo wallet reset.', ''); } return; }
    if (e.target.id !== 'avGo') return;
    if (phase === 'fly' && bet) { cash(false); return; }
    if (next) { W.balance += next.stake; next = null; save(); setMsg('Bet cancelled.', ''); return; }
    var stake = parseFloat($('avStake').value);
    if (!(stake >= 10)) { setMsg('Enter a stake of at least KES 10.', 'bad'); return; }
    if (stake > W.balance) { setMsg('Not enough demo balance (' + kes(W.balance) + ').', 'bad'); return; }
    W.balance -= stake; save();
    if (phase === 'wait') { bet = { stake: stake }; setMsg('Bet placed: ' + kes(stake) + '. Round starts soon.', ''); }
    else { next = { stake: stake }; setMsg('Bet queued for the next round.', ''); }
  });
  draw();
})();
