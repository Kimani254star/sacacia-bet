// =========================================================
// CORE STATE, CONSTANTS & PERSISTENCE
// =========================================================
const STORAGE_KEY = 'acacia_bet_state_v3';

const FX_RATES = {
  KES: { symbol: 'KES', rate: 1 },
  USD: { symbol: '$', rate: 1 / 129.4 },
  EUR: { symbol: '€', rate: 0.92 / 129.4 },
  GBP: { symbol: '£', rate: 0.79 / 129.4 }
};

const NAV_ITEMS = [
  { id: 'sportsbook', label: 'Sportsbook', icon: '⚽' },
  { id: 'live', label: 'Live Now', icon: '🔴' },
  { id: 'trading', label: 'Trading', icon: '📈' },
  { id: 'calendar', label: 'Calendar', icon: '📅' },
  { id: 'aviator', label: 'Aviator', icon: '✈️' },
  { id: 'jackpots', label: 'Jackpots', icon: '🏆' },
  { id: 'promos', label: 'Promotions', icon: '🎁' },
  { id: 'mybets', label: 'My Bets', icon: '🎫' },
  { id: 'results', label: 'Results', icon: '📋' },
  { id: 'analytics', label: 'Analytics', icon: '📊' },
  { id: 'settings', label: 'Settings', icon: '⚙️' }
];

const INITIAL_MATCHES = [
  {
    id: 'm_fallback_1', sport: 'football', league: 'FKF Premier League', country: '🇰🇪',
    home: 'Gor Mahia', away: 'AFC Leopards', isLive: true, minute: "62'", time: 'LIVE',
    dateISO: new Date().toISOString().slice(0, 10), scoreH: 2, scoreA: 1, momentum: 58, cards: { h: 1, a: 2 },
    markets: { '1': 1.85, 'X': 3.40, '2': 4.10, '1X': 1.22, '12': 1.26, 'X2': 1.88, 'O2.5': 1.90, 'U2.5': 1.85 }
  },
  {
    id: 'm_fallback_2', sport: 'football', league: 'English Premier League', country: '🏴󠁧󠁢󠁥󠁮󠁧󠁿',
    home: 'Arsenal', away: 'Man City', isLive: false, minute: '', time: 'Today 20:30',
    dateISO: new Date().toISOString().slice(0, 10), scoreH: 0, scoreA: 0, momentum: 50, cards: { h: 0, a: 0 },
    markets: { '1': 2.40, 'X': 3.30, '2': 2.95, '1X': 1.38, '12': 1.29, 'X2': 1.54, 'O2.5': 1.78, 'U2.5': 2.02 }
  }
];

const defaultState = {
  balanceKES: 12500,
  currency: 'KES',
  theme: 'dark',
  font: 'Cambria',
  fontSize: 15,
  sfx: true,
  dailyLimitKES: 10000,
  todayStakedKES: 1200,
  betSlip: [],
  stake: 100,
  myBets: [],
  trades: [],
  tradeMode: 'demo',
  demoBalance: 100000,
  ledger: [],
  finalScores: {},
  notifications: [
    { id: 1, text: 'Welcome to Acacia Bet! Live odds synced.', time: 'Just now', read: false }
  ],
  currentUser: null,
  adminUnlocked: false,
  adminPin: '1234',
  adminProfile: {
    name: 'Tech Guru Admin',
    email: 'admin@acaciabet.ke'
  },
  adminLogs: [],
  oddsAlgo: {
    marginPct: 5,
    homeBias: 0.15,
    scoreWeight: 0.35,
    drawBase: 3.30,
    minOdds: 1.08,
    feedPort: 8443
  },
  betRules: {
    minStake: 10,
    maxStake: 100000,
    bonus3Pct: 5,
    bonus5Pct: 10,
    bonus10Pct: 20
  },
  adminLeagues: {
    'eng.1': true,
    'esp.1': false,
    'ita.1': false,
    'nba': false
  },
  hiddenMatchIds: []
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...defaultState,
        ...parsed,
        adminProfile: { ...defaultState.adminProfile, ...(parsed.adminProfile || {}) },
        oddsAlgo: { ...defaultState.oddsAlgo, ...(parsed.oddsAlgo || {}) },
        betRules: { ...defaultState.betRules, ...(parsed.betRules || {}) },
        adminLeagues: { ...defaultState.adminLeagues, ...(parsed.adminLeagues || {}) },
        finalScores: parsed.finalScores || {}
      };
    }
  } catch (e) {}
  return JSON.parse(JSON.stringify(defaultState));
}

let state = loadState();
let matches = JSON.parse(JSON.stringify(INITIAL_MATCHES));
let activeView = 'sportsbook';
let activeSport = 'all';
let searchQuery = '';
let filterLiveOnly = false;
let mpesaMode = 'deposit';
let liveDataStatus = 'connecting';
let calDate = new Date();
let calSelectedDate = new Date().toISOString().slice(0, 10);
let analyticsChart = null;
let logoTapCount = 0;
let logoTapTimer = null;
let activeJackpot = { name: 'Mega Jackpot', games: 17, prize: 'KES 204.5M', defaultStake: 99 };

// =========================================================
// TRADING MARKETS (LIVE SIMULATED)
// =========================================================
const TRADING_MARKETS = [
  { symbol: 'BTC/USD', name: 'Bitcoin', category: 'Crypto', icon: '₿', price: 96420.50, changePct: 2.14, volatility: 0.0018 },
  { symbol: 'ETH/USD', name: 'Ethereum', category: 'Crypto', icon: 'Ξ', price: 3420.80, changePct: 1.45, volatility: 0.0022 },
  { symbol: 'EUR/USD', name: 'Euro / US Dollar', category: 'Forex', icon: '💶', price: 1.0842, changePct: -0.18, volatility: 0.0005 },
  { symbol: 'USD/KES', name: 'US Dollar / Shilling', category: 'Forex', icon: '🇰🇪', price: 129.40, changePct: 0.08, volatility: 0.0004 },
  { symbol: 'XAU/USD', name: 'Gold Spot', category: 'Commodities', icon: '🥇', price: 2658.30, changePct: 0.62, volatility: 0.0009 },
  { symbol: 'NASDAQ', name: 'US Tech 100', category: 'Indices', icon: '📊', price: 21450.00, changePct: 0.94, volatility: 0.0011 }
];
let tradeStake = 500;
let selectedTradeSymbol = 'BTC/USD';

function formatMarketPrice(p) {
  if (p < 10) return p.toFixed(4);
  if (p < 500) return p.toFixed(2);
  return p.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// ---- Demo (practice) vs Real mode ----
const DEMO_START_BALANCE = 100000;
function isDemoMode() { return (state.tradeMode || 'demo') === 'demo'; }
function tradeInMode(t) { return !!t.demo === isDemoMode(); }
function modeTrades(status) { return (state.trades || []).filter(t => t.status === status && tradeInMode(t)); }
function activeTradeBalance() { return isDemoMode() ? (state.demoBalance ?? DEMO_START_BALANCE) : state.balanceKES; }
function setTradeMode(mode) {
  state.tradeMode = mode;
  saveState();
  renderMainContent();
  showToast(mode === 'demo' ? 'Practice mode: trading with virtual money' : 'Real mode: trading with your wallet', mode === 'demo' ? 'info' : 'success');
}
function resetDemoBalance() {
  state.demoBalance = DEMO_START_BALANCE;
  state.trades = (state.trades || []).filter(t => !t.demo);
  saveState();
  renderMainContent();
  showToast('Demo account reset to KES ' + DEMO_START_BALANCE.toLocaleString(), 'success');
}

function openTradePosition(symbol, side) {
  const demo = isDemoMode();
  if (!demo && !requireAuth(`place a ${side} trade on ${symbol}`)) return;
  const asset = TRADING_MARKETS.find(a => a.symbol === symbol);
  if (!asset) return;
  const stake = Number(tradeStake) || 0;
  if (stake < 50) return showToast('Minimum trade stake is KES 50', 'error');
  if (stake > activeTradeBalance()) return showToast(demo ? 'Insufficient demo balance' : 'Insufficient wallet balance', 'error');

  if (demo) state.demoBalance = (state.demoBalance ?? DEMO_START_BALANCE) - stake;
  else state.balanceKES -= stake;
  const pos = {
    id: (demo ? 'DM' : 'TR') + Math.random().toString(36).substring(2, 7).toUpperCase(),
    symbol: asset.symbol,
    side, // 'BUY' or 'SELL'
    entryPrice: asset.price,
    stake,
    status: 'Open',
    demo,
    userName: state.currentUser?.name || 'Guest',
    userEmail: state.currentUser?.email || 'unknown',
    ts: Date.now(),
    openedAt: new Date().toLocaleTimeString('en-KE'),
    openedAtFull: new Date().toLocaleString('en-KE')
  };
  if (!state.trades) state.trades = [];
  state.trades.unshift(pos);
  if (!demo) {
    addLedger('Trade', `${side} ${asset.symbol} (${pos.id})`, -stake);
    addNotification(`Trade opened: ${side} ${asset.symbol} @ ${formatMarketPrice(asset.price)}`);
  }
  saveState();
  updateHeaderUI();
  renderMainContent();
  showToast(`${demo ? '[DEMO] ' : ''}${side} ${asset.symbol} position opened!`, 'success');
}

function calcTradePnL(t) {
  const asset = TRADING_MARKETS.find(a => a.symbol === t.symbol);
  if (!asset) return 0;
  const pctMove = (asset.price - t.entryPrice) / t.entryPrice;
  // 10x simulated leverage for responsive PnL feedback
  const direction = t.side === 'BUY' ? 1 : -1;
  const pnl = t.stake * pctMove * direction * 10;
  return Math.max(-t.stake, Number(pnl.toFixed(2)));
}

function closeTradePosition(tradeId) {
  const t = (state.trades || []).find(x => x.id === tradeId && x.status === 'Open');
  if (!t) return;
  if (!t.demo && !requireAuth('close a trade')) return;
  const pnl = calcTradePnL(t);
  const returnAmt = Math.max(0, t.stake + pnl);
  t.status = 'Closed';
  t.pnl = pnl;
  t.closedAt = new Date().toLocaleTimeString('en-KE');
  t.closedAtFull = new Date().toLocaleString('en-KE');
  if (t.demo) {
    state.demoBalance = (state.demoBalance ?? DEMO_START_BALANCE) + returnAmt;
  } else {
    state.balanceKES += returnAmt;
    addLedger('Trade Close', `Closed ${t.symbol} (${pnl >= 0 ? '+' : ''}${pnl.toFixed(2)} KES)`, returnAmt);
  }
  saveState();
  updateHeaderUI();
  renderMainContent();
  showToast(`${t.demo ? '[DEMO] ' : ''}Closed ${t.symbol}: ${pnl >= 0 ? '+' : ''}${fmt(pnl)}`, pnl >= 0 ? 'success' : 'info');
}

// =========================================================
// TRADING CHART ENGINE (custom canvas – candles / line / area)
// =========================================================
const TRADE_TFS = [
  { k: '5s', s: 5 }, { k: '15s', s: 15 }, { k: '1m', s: 60 }, { k: '5m', s: 300 }, { k: '1h', s: 3600 }
];
let tradeChartTf = '1m';
let tradeChartType = 'candle'; // candle | line | area
let tradeShowMA = true;
let tradeBars = 70;
let tradeHover = null;
const TRADE_CANDLES = {};

function seedTradeHistory() {
  const now = Math.floor(Date.now() / 1000);
  TRADING_MARKETS.forEach(m => {
    TRADE_CANDLES[m.symbol] = {};
    TRADE_TFS.forEach(tf => {
      const N = 160;
      const vol = m.volatility * Math.sqrt(tf.s / 2.5) * 0.9;
      const bucket = Math.floor(now / tf.s) * tf.s;
      const arr = [];
      let close = m.price;
      for (let i = 0; i < N; i++) {
        const open = close / (1 + (Math.random() - 0.5) * 2 * vol);
        const hi = Math.max(open, close) * (1 + Math.random() * vol * 0.6);
        const lo = Math.min(open, close) * (1 - Math.random() * vol * 0.6);
        arr.unshift({ t: bucket - i * tf.s, o: open, h: hi, l: lo, c: close });
        close = open;
      }
      TRADE_CANDLES[m.symbol][tf.k] = arr;
    });
  });
}
seedTradeHistory();

function pushTradeTick(m) {
  const now = Math.floor(Date.now() / 1000);
  TRADE_TFS.forEach(tf => {
    const arr = TRADE_CANDLES[m.symbol][tf.k];
    const b = Math.floor(now / tf.s) * tf.s;
    const last = arr[arr.length - 1];
    if (last.t === b) {
      last.c = m.price;
      last.h = Math.max(last.h, m.price);
      last.l = Math.min(last.l, m.price);
    } else {
      arr.push({ t: b, o: last.c, h: Math.max(last.c, m.price), l: Math.min(last.c, m.price), c: m.price });
      if (arr.length > 300) arr.shift();
    }
  });
}

function fmtTradeTime(ts, withSec) {
  const d = new Date(ts * 1000);
  const p = n => String(n).padStart(2, '0');
  return p(d.getHours()) + ':' + p(d.getMinutes()) + (withSec ? ':' + p(d.getSeconds()) : '');
}

function drawTradeChart() {
  const cv = document.getElementById('tradeChart');
  if (!cv) return;
  const sym = selectedTradeSymbol;
  const all = (TRADE_CANDLES[sym] || {})[tradeChartTf];
  if (!all || !all.length) return;
  const box = cv.parentElement;
  const W = box.clientWidth, H = box.clientHeight;
  if (!W || !H) return;
  const dpr = window.devicePixelRatio || 1;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
  }
  const ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);

  const dark = document.documentElement.classList.contains('dark');
  const C = {
    grid: dark ? 'rgba(148,163,184,0.10)' : 'rgba(100,116,139,0.16)',
    text: dark ? '#94a3b8' : '#64748b',
    up: '#10b981', down: '#ef4444', ma: '#f59e0b', entry: '#3b82f6',
    bg: dark ? '#0f1623' : '#ffffff', fg: dark ? '#e2e8f0' : '#0f172a'
  };
  const secs = TRADE_TFS.find(t => t.k === tradeChartTf).s;
  const padL = 8, padR = 68, padT = 26, padB = 22;
  const cw = W - padL - padR, chH = H - padT - padB;

  const n = Math.min(tradeBars, all.length);
  const startIdx = all.length - n;
  const data = all.slice(startIdx);
  const entries = modeTrades('Open').filter(t => t.symbol === sym);

  let hi = Math.max(...data.map(d => d.h));
  let lo = Math.min(...data.map(d => d.l));
  entries.forEach(t => { hi = Math.max(hi, t.entryPrice); lo = Math.min(lo, t.entryPrice); });
  const pad = (hi - lo) * 0.08 || hi * 0.001;
  hi += pad; lo -= pad;
  const y = p => padT + (hi - p) / (hi - lo) * chH;
  const step = cw / n;
  const x = i => padL + (i + 0.5) * step;

  ctx.font = '10px ui-monospace, Menlo, Consolas, monospace';
  ctx.textBaseline = 'middle';

  // grid + price axis
  for (let k = 0; k <= 5; k++) {
    const p = lo + (hi - lo) * k / 5;
    const yy = y(p);
    ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(padL, yy + 0.5); ctx.lineTo(W - padR, yy + 0.5); ctx.stroke();
    ctx.fillStyle = C.text; ctx.textAlign = 'left';
    ctx.fillText(formatMarketPrice(p), W - padR + 6, yy);
  }
  // time axis
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  const every = Math.max(1, Math.round(n / 6));
  for (let i = 0; i < n; i += every) {
    const xx = x(i);
    ctx.strokeStyle = C.grid;
    ctx.beginPath(); ctx.moveTo(xx + 0.5, padT); ctx.lineTo(xx + 0.5, padT + chH); ctx.stroke();
    ctx.fillStyle = C.text;
    ctx.fillText(fmtTradeTime(data[i].t, secs < 60), xx, H - 7);
  }

  // series
  if (tradeChartType === 'candle') {
    const bw = Math.max(1, Math.min(step * 0.72, 18));
    data.forEach((d, i) => {
      const up = d.c >= d.o;
      const col = up ? C.up : C.down;
      const xx = x(i);
      ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(xx, y(d.h)); ctx.lineTo(xx, y(d.l)); ctx.stroke();
      const top = y(Math.max(d.o, d.c));
      const bh = Math.max(1, Math.abs(y(d.o) - y(d.c)));
      ctx.fillRect(xx - bw / 2, top, bw, bh);
    });
  } else {
    ctx.beginPath();
    data.forEach((d, i) => { i ? ctx.lineTo(x(i), y(d.c)) : ctx.moveTo(x(i), y(d.c)); });
    const upTrend = data[data.length - 1].c >= data[0].o;
    const col = upTrend ? C.up : C.down;
    if (tradeChartType === 'area') {
      const g = ctx.createLinearGradient(0, padT, 0, padT + chH);
      g.addColorStop(0, upTrend ? 'rgba(16,185,129,0.35)' : 'rgba(239,68,68,0.35)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save();
      ctx.lineTo(x(n - 1), padT + chH); ctx.lineTo(x(0), padT + chH); ctx.closePath();
      ctx.fillStyle = g; ctx.fill();
      ctx.restore();
      ctx.beginPath();
      data.forEach((d, i) => { i ? ctx.lineTo(x(i), y(d.c)) : ctx.moveTo(x(i), y(d.c)); });
    }
    ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke();
  }

  // moving average (20)
  if (tradeShowMA) {
    ctx.beginPath(); let started = false;
    data.forEach((d, i) => {
      const idx = startIdx + i;
      if (idx < 19) return;
      let s = 0;
      for (let j = idx - 19; j <= idx; j++) s += all[j].c;
      const v = s / 20;
      if (!started) { ctx.moveTo(x(i), y(v)); started = true; } else ctx.lineTo(x(i), y(v));
    });
    ctx.strokeStyle = C.ma; ctx.lineWidth = 1.5; ctx.stroke();
  }

  // open position entry lines
  entries.forEach(t => {
    const yy = y(t.entryPrice);
    ctx.setLineDash([5, 4]); ctx.strokeStyle = C.entry; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(padL, yy); ctx.lineTo(W - padR, yy); ctx.stroke();
    ctx.setLineDash([]);
    const pnl = calcTradePnL(t);
    const label = `${t.side} ${fmt(t.stake)}  ${pnl >= 0 ? '+' : ''}${fmt(pnl)}`;
    ctx.font = 'bold 10px ui-monospace, Menlo, Consolas, monospace';
    const tw = ctx.measureText(label).width + 10;
    ctx.fillStyle = C.entry;
    ctx.fillRect(padL + 4, yy - 9, tw, 18);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(label, padL + 9, yy);
    ctx.font = '10px ui-monospace, Menlo, Consolas, monospace';
  });

  // last price line + tag
  const lastC = data[data.length - 1];
  const lastCol = lastC.c >= lastC.o ? C.up : C.down;
  const ly = y(lastC.c);
  ctx.setLineDash([2, 3]); ctx.strokeStyle = lastCol; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(padL, ly); ctx.lineTo(W - padR, ly); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = lastCol; ctx.fillRect(W - padR, ly - 9, padR - 2, 18);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(formatMarketPrice(lastC.c), W - padR + 5, ly);

  // crosshair
  let shown = lastC;
  if (tradeHover && tradeHover.x >= padL && tradeHover.x <= W - padR && tradeHover.y >= padT && tradeHover.y <= padT + chH) {
    const hi2 = Math.max(0, Math.min(n - 1, Math.floor((tradeHover.x - padL) / step)));
    shown = data[hi2];
    const cx = x(hi2), cy = tradeHover.y;
    ctx.setLineDash([3, 3]); ctx.strokeStyle = C.text; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(cx + 0.5, padT); ctx.lineTo(cx + 0.5, padT + chH); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(padL, cy + 0.5); ctx.lineTo(W - padR, cy + 0.5); ctx.stroke();
    ctx.setLineDash([]);
    const pAt = hi - (cy - padT) / chH * (hi - lo);
    ctx.fillStyle = dark ? '#334155' : '#1e293b';
    ctx.fillRect(W - padR, cy - 9, padR - 2, 18);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(formatMarketPrice(pAt), W - padR + 5, cy);
    const tl = fmtTradeTime(shown.t, secs < 60);
    const tw2 = ctx.measureText(tl).width + 10;
    ctx.fillStyle = dark ? '#334155' : '#1e293b';
    ctx.fillRect(Math.max(padL, Math.min(cx - tw2 / 2, W - padR - tw2)), H - padB + 2, tw2, 16);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
    ctx.fillText(tl, Math.max(padL, Math.min(cx - tw2 / 2, W - padR - tw2)) + tw2 / 2, H - padB + 10);
  }

  // OHLC legend
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const parts = [['O', shown.o], ['H', shown.h], ['L', shown.l], ['C', shown.c]];
  let lx = padL + 2;
  ctx.font = '11px ui-monospace, Menlo, Consolas, monospace';
  parts.forEach(([k, v]) => {
    ctx.fillStyle = C.text; ctx.fillText(k, lx, 12); lx += 10;
    const s = formatMarketPrice(v);
    ctx.fillStyle = shown.c >= shown.o ? C.up : C.down; ctx.fillText(s, lx, 12);
    lx += ctx.measureText(s).width + 10;
  });
  if (tradeShowMA && W > 420) {
    ctx.fillStyle = C.ma; ctx.fillText('MA20', lx + 4, 12);
  }
}

function bindTradeChart() {
  const cv = document.getElementById('tradeChart');
  if (!cv) return;
  const set = e => {
    const r = cv.getBoundingClientRect();
    const p = e.touches ? e.touches[0] : e;
    tradeHover = { x: p.clientX - r.left, y: p.clientY - r.top };
    drawTradeChart();
  };
  const clear = () => { tradeHover = null; drawTradeChart(); };
  cv.addEventListener('mousemove', set);
  cv.addEventListener('mouseleave', clear);
  cv.addEventListener('touchstart', set, { passive: true });
  cv.addEventListener('touchmove', set, { passive: true });
  cv.addEventListener('touchend', clear);
  cv.addEventListener('wheel', e => { e.preventDefault(); tradeZoom(e.deltaY > 0 ? 1 : -1); }, { passive: false });
  drawTradeChart();
}

function tradeZoom(dir) {
  tradeBars = Math.max(25, Math.min(140, Math.round(tradeBars * (dir > 0 ? 1.2 : 1 / 1.2))));
  drawTradeChart();
}
function setTradeTf(k) { tradeChartTf = k; tradeHover = null; renderMainContent(); }
function setTradeType(t) { tradeChartType = t; renderMainContent(); }
function toggleTradeMA() { tradeShowMA = !tradeShowMA; renderMainContent(); }
function selectTradeSymbol(s) { selectedTradeSymbol = s; tradeHover = null; renderMainContent(); }
window.addEventListener('resize', () => { if (activeView === 'trading') drawTradeChart(); });

function tradeSparkSVG(m, up) {
  const arr = TRADE_CANDLES[m.symbol]['1m'].slice(-30);
  const vals = arr.map(c => c.c);
  const lo = Math.min(...vals), hi = Math.max(...vals);
  const pts = vals.map((v, i) => `${(i / (vals.length - 1) * 70).toFixed(1)},${(16 - (v - lo) / ((hi - lo) || 1) * 16).toFixed(1)}`).join(' ');
  return `<svg width="70" height="16" viewBox="0 0 70 16" class="mt-1"><polyline fill="none" stroke="${up ? '#10b981' : '#ef4444'}" stroke-width="1.5" points="${pts}"/></svg>`;
}

function tradeWatchlistHTML() {
  return TRADING_MARKETS.map(m => {
    const isSelected = m.symbol === selectedTradeSymbol;
    const up = m.changePct >= 0;
    return `
      <button onclick="selectTradeSymbol('${m.symbol}')" class="p-3.5 rounded-2xl border text-left transition flex items-center justify-between gap-2 ${isSelected ? 'bg-blue-600/10 border-blue-500 shadow' : 'bg-white dark:bg-[#0f1623] border-slate-200 dark:border-[#233148] hover:border-emerald-500/60'}">
        <div class="flex items-center gap-2.5">
          <div class="w-9 h-9 rounded-xl bg-slate-100 dark:bg-[#162032] flex items-center justify-center text-base font-black">${m.icon}</div>
          <div>
            <div class="font-black text-xs">${m.symbol}</div>
            <div class="text-[10px] text-slate-500">${m.name} • ${m.category}</div>
            ${tradeSparkSVG(m, up)}
          </div>
        </div>
        <div class="text-right tabular-nums">
          <div class="font-black text-sm">${formatMarketPrice(m.price)}</div>
          <div class="text-[10px] font-bold ${up ? 'text-emerald-500' : 'text-red-500'}">${up ? '▲' : '▼'} ${Math.abs(m.changePct).toFixed(2)}%</div>
        </div>
      </button>
    `;
  }).join('');
}

function tradePositionsHTML() {
  const openTrades = modeTrades('Open');
  return openTrades.map(t => {
    const pnl = calcTradePnL(t);
    return `
      <div class="p-3 rounded-xl bg-slate-50 dark:bg-[#162032] border border-slate-200 dark:border-[#233148] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <div>
          <span class="px-2 py-0.5 rounded font-black text-[10px] ${t.side === 'BUY' ? 'bg-emerald-500/20 text-emerald-500' : 'bg-red-500/20 text-red-500'}">${t.side}</span>
          <strong class="ml-1.5">${t.symbol}</strong>
          <span class="text-slate-500 ml-1.5">Entry: ${formatMarketPrice(t.entryPrice)} • Stake: ${fmt(t.stake)}</span>
        </div>
        <div class="flex items-center gap-3">
          <span class="font-black tabular-nums ${pnl >= 0 ? 'text-emerald-500' : 'text-red-500'}">${pnl >= 0 ? '+' : ''}${fmt(pnl)}</span>
          <button onclick="closeTradePosition('${t.id}')" class="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold text-[11px]">Close</button>
        </div>
      </div>
    `;
  }).join('') || `<div class="text-xs text-slate-500 py-3 text-center">No open trades yet. Select a market and click BUY or SELL.</div>`;
}

function renderTrading() {
  const asset = TRADING_MARKETS.find(a => a.symbol === selectedTradeSymbol) || TRADING_MARKETS[0];
  const openTrades = modeTrades('Open');
  const closedTrades = modeTrades('Closed').slice(0, 6);
  const demo = isDemoMode();
  const demoPnL = modeTrades('Closed').reduce((a, t) => a + (t.pnl || 0), 0);
  const up = asset.changePct >= 0;
  const pill = on => `px-2.5 py-1 rounded-lg text-[11px] font-black transition ${on ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-[#162032] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[#1d2b42]'}`;

  return `
    <div class="space-y-4">
      <div class="rounded-3xl p-5 bg-gradient-to-r ${demo ? 'from-slate-900 via-indigo-950 to-amber-950 border-amber-500/40' : 'from-slate-900 via-indigo-950 to-emerald-950 border-emerald-500/30'} text-white border shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div class="text-[10px] font-black uppercase tracking-widest ${demo ? 'text-amber-400' : 'text-emerald-400'}">Acacia Trading Desk • 10x Leverage • ${demo ? 'Practice Account' : 'Real Account'}</div>
          <h1 class="text-xl sm:text-2xl font-black mt-1">📈 Live Markets Trading</h1>
          <p class="text-xs text-slate-300 mt-1">${demo ? 'Practice with virtual money. No risk, nothing touches your wallet.' : 'Trade Crypto, Forex, Gold & Indices directly from your Acacia Bet wallet.'}</p>
          <div class="inline-flex mt-3 p-1 rounded-xl bg-white/10 border border-white/15 text-[11px] font-black">
            <button onclick="setTradeMode('demo')" class="px-3 py-1.5 rounded-lg transition ${demo ? 'bg-amber-500 text-slate-900' : 'text-slate-300 hover:text-white'}">🎮 Demo</button>
            <button onclick="setTradeMode('real')" class="px-3 py-1.5 rounded-lg transition ${!demo ? 'bg-emerald-500 text-slate-900' : 'text-slate-300 hover:text-white'}">💰 Real</button>
          </div>
        </div>
        <div class="px-4 py-2.5 rounded-2xl bg-white/10 border border-white/15 text-right shrink-0">
          <div class="text-[10px] uppercase ${demo ? 'text-amber-300' : 'text-emerald-300'} font-bold">${demo ? 'Demo Balance (virtual)' : 'Available Balance'}</div>
          <div class="font-black text-base tabular-nums">${fmt(activeTradeBalance())}</div>
          ${demo ? `
            <div class="text-[10px] mt-1 font-bold tabular-nums ${demoPnL >= 0 ? 'text-emerald-300' : 'text-red-300'}">Closed P&L: ${demoPnL >= 0 ? '+' : ''}${fmt(demoPnL)}</div>
            <button onclick="resetDemoBalance()" class="mt-1.5 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-[10px] font-black transition">↺ Reset to ${DEMO_START_BALANCE.toLocaleString()}</button>
          ` : ''}
        </div>
      </div>

      <div class="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div class="xl:col-span-2 space-y-4 min-w-0">
          <!-- Live Chart -->
          <div class="rounded-2xl bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148] overflow-hidden">
            <div class="p-3 sm:p-4 flex flex-col gap-3 border-b border-slate-100 dark:border-[#162032]">
              <div class="flex items-center justify-between gap-3">
                <div class="flex items-center gap-2.5 min-w-0">
                  <div class="w-9 h-9 rounded-xl bg-slate-100 dark:bg-[#162032] flex items-center justify-center text-base font-black shrink-0">${asset.icon}</div>
                  <div class="min-w-0">
                    <div class="font-black text-sm leading-tight">${asset.symbol} <span class="text-[10px] font-bold text-slate-500">${asset.name}</span></div>
                    <div class="text-[10px] text-slate-500 flex items-center gap-1"><span class="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span> LIVE • ${asset.category}</div>
                  </div>
                </div>
                <div class="text-right tabular-nums shrink-0">
                  <div id="tradeChartPrice" class="font-black text-xl ${up ? 'text-emerald-500' : 'text-red-500'}">${formatMarketPrice(asset.price)}</div>
                  <div id="tradeChartChg" class="text-[11px] font-bold ${up ? 'text-emerald-500' : 'text-red-500'}">${up ? '▲' : '▼'} ${Math.abs(asset.changePct).toFixed(2)}%</div>
                </div>
              </div>
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-1">
                  ${TRADE_TFS.map(t => `<button onclick="setTradeTf('${t.k}')" class="${pill(t.k === tradeChartTf)}">${t.k}</button>`).join('')}
                </div>
                <div class="flex items-center gap-1">
                  <button onclick="setTradeType('candle')" class="${pill(tradeChartType === 'candle')}">🕯 Candles</button>
                  <button onclick="setTradeType('line')" class="${pill(tradeChartType === 'line')}">Line</button>
                  <button onclick="setTradeType('area')" class="${pill(tradeChartType === 'area')}">Area</button>
                  <button onclick="toggleTradeMA()" class="${pill(tradeShowMA)}">MA20</button>
                  <button onclick="tradeZoom(1)" class="${pill(false)}" title="Zoom out">−</button>
                  <button onclick="tradeZoom(-1)" class="${pill(false)}" title="Zoom in">+</button>
                </div>
              </div>
            </div>
            <div class="relative h-[300px] sm:h-[400px] select-none">
              <canvas id="tradeChart" class="absolute inset-0 w-full h-full cursor-crosshair" style="touch-action: pan-y;"></canvas>
            </div>
          </div>

          <!-- Market Watchlist -->
          <div id="tradeWatchlist" class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">${tradeWatchlistHTML()}</div>
        </div>

        <!-- Order Ticket -->
        <div class="p-4 rounded-2xl bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148] space-y-3 self-start xl:sticky xl:top-20">
          <div class="flex items-center justify-between">
            <div>
              <div class="text-[10px] font-bold uppercase ${demo ? 'text-amber-500' : 'text-slate-500'}">Order Ticket${demo ? ' • DEMO' : ''}</div>
              <div class="font-black text-base">${asset.icon} ${asset.symbol}</div>
            </div>
            <div id="tradeTicketPrice" class="font-black text-lg text-emerald-500 tabular-nums">${formatMarketPrice(asset.price)}</div>
          </div>
          <div>
            <label class="block text-[11px] font-bold mb-1">Trade Stake (KES)</label>
            <input type="number" min="50" value="${tradeStake}" onchange="tradeStake=Number(this.value)||50;" class="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#162032] border border-slate-200 dark:border-[#233148] text-sm font-black tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500" />
            <div class="grid grid-cols-4 gap-1.5 mt-1.5">
              ${[100, 500, 1000, 5000].map(v => `<button onclick="tradeStake=${v};renderMainContent();" class="py-1 rounded-lg bg-slate-100 dark:bg-[#162032] text-[10px] font-bold hover:bg-blue-600 hover:text-white transition">${v}</button>`).join('')}
            </div>
          </div>
          <div class="grid grid-cols-2 gap-2 pt-1">
            <button onclick="openTradePosition('${asset.symbol}', 'BUY')" class="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs shadow transition">${demo ? 'DEMO ' : ''}BUY / LONG</button>
            <button onclick="openTradePosition('${asset.symbol}', 'SELL')" class="py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black text-xs shadow transition">${demo ? 'DEMO ' : ''}SELL / SHORT</button>
          </div>
        </div>
      </div>

      <!-- Open Positions -->
      <div class="p-4 rounded-2xl bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148] space-y-2.5">
        <div class="font-black text-sm">Open Positions (<span id="tradeOpenCount">${openTrades.length}</span>)</div>
        <div id="tradePositionsList" class="space-y-2.5">${tradePositionsHTML()}</div>
      </div>

      ${closedTrades.length ? `
        <div class="p-4 rounded-2xl bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148] space-y-2">
          <div class="font-black text-xs text-slate-500 uppercase">Recent Closed Trades</div>
          ${closedTrades.map(t => `
            <div class="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 dark:border-[#162032] last:border-0">
              <span><strong>${t.side} ${t.symbol}</strong> <span class="text-[10px] text-slate-500">(${t.closedAt || ''})</span></span>
              <span class="font-black tabular-nums ${t.pnl >= 0 ? 'text-emerald-500' : 'text-red-500'}">${t.pnl >= 0 ? '+' : ''}${fmt(t.pnl)}</span>
            </div>
          `).join('')}
        </div>
      ` : ''}
    </div>
  `;
}

// Updates only the live parts (chart, prices, P&L) so inputs and hover state are not wiped
function updateTradingLive() {
  const m = TRADING_MARKETS.find(a => a.symbol === selectedTradeSymbol);
  if (!m) return;
  const up = m.changePct >= 0;
  const set = (id, html, cls) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.innerHTML = html;
    if (cls) el.className = cls;
  };
  set('tradeWatchlist', tradeWatchlistHTML());
  set('tradePositionsList', tradePositionsHTML());
  set('tradeChartPrice', formatMarketPrice(m.price), `font-black text-xl ${up ? 'text-emerald-500' : 'text-red-500'}`);
  set('tradeChartChg', `${up ? '▲' : '▼'} ${Math.abs(m.changePct).toFixed(2)}%`, `text-[11px] font-bold ${up ? 'text-emerald-500' : 'text-red-500'}`);
  set('tradeTicketPrice', formatMarketPrice(m.price));
  drawTradeChart();
}

function tickTradingMarkets() {
  TRADING_MARKETS.forEach(m => {
    const delta = (Math.random() - 0.5) * 2 * m.volatility * 0.65;
    m.price = Math.max(0.0001, m.price * (1 + delta));
    m.changePct = Number((m.changePct + delta * 100).toFixed(2));
    pushTradeTick(m);
  });
  if (activeView === 'trading') updateTradingLive();
}

function saveState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
}

function fmt(kesAmount) {
  const fx = FX_RATES[state.currency] || FX_RATES.KES;
  const val = Number(kesAmount || 0) * fx.rate;
  return `${state.currency === 'KES' ? 'KES ' : fx.symbol}${val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function applyAppearance() {
  const html = document.documentElement;
  if (state.theme === 'dark') html.classList.add('dark');
  else if (state.theme === 'light') html.classList.remove('dark');
  else {
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    html.classList.toggle('dark', prefersDark);
  }
  {
    const f = state.font || 'Cambria';
    const serifs = ['Cambria','Baskerville','Book Antiqua','Elephant','Engravers MT','Garamond','Georgia','High Tower Text','Merriweather','Noto Serif','Old English Text MT','Palatino Linotype','Playfair Display','Rockwell','Sitka','Times New Roman','Viner Hand ITC','Vivaldi','Freestyle Script','Kunstler Script'];
    const mono = ['Lucida Console','OCR A Extended','Roboto Mono'];
    const fb = serifs.includes(f) ? 'Georgia, serif' : mono.includes(f) ? 'Consolas, monospace' : 'system-ui, Arial, sans-serif';
    html.style.setProperty('--app-font', `'${f}', ${fb}`);
  }
  const icon = document.getElementById('themeIcon');
  if (icon) icon.textContent = state.theme === 'dark' ? '🌙' : state.theme === 'light' ? '☀️' : '🖥️';
}

function cycleTheme() {
  state.theme = state.theme === 'dark' ? 'light' : state.theme === 'light' ? 'system' : 'dark';
  saveState();
  applyAppearance();
  showToast(`Theme switched to ${state.theme}`, 'info');
}

function changeCurrency(curr) {
  if (!FX_RATES[curr]) return;
  state.currency = curr;
  saveState();
  updateHeaderUI();
  renderBetSlip();
  renderMainContent();
}

function toggleSidebar() {
  const sb = document.getElementById('leftSidebar');
  const ov = document.getElementById('sidebarOverlay');
  if (!sb) return;
  sb.classList.toggle('-translate-x-full');
  if (ov) ov.classList.toggle('hidden');
}

function closeMobileSidebar() {
  const sb = document.getElementById('leftSidebar');
  const ov = document.getElementById('sidebarOverlay');
  if (sb) sb.classList.add('-translate-x-full');
  if (ov) ov.classList.add('hidden');
}

function switchView(view) {
  activeView = view;
  closeMobileSidebar();
  updateHeaderUI();
  renderMainContent();
}

function showToast(msg, type = 'info') {
  const c = document.getElementById('toastContainer');
  if (!c) return;
  const el = document.createElement('div');
  const colors = type === 'success' ? 'bg-emerald-600 text-white' : type === 'error' ? 'bg-red-600 text-white' : 'bg-slate-900 dark:bg-slate-800 text-white';
  el.className = `toast-enter pointer-events-auto px-4 py-2.5 rounded-2xl shadow-xl text-xs font-bold ${colors}`;
  el.textContent = msg;
  c.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 250); }, 2600);
}

function addLedger(type, desc, amountKES) {
  state.ledger.unshift({ id: Date.now(), type, desc, amountKES, time: new Date().toLocaleString('en-KE') });
  if (state.ledger.length > 50) state.ledger.pop();
}

function addNotification(text) {
  state.notifications.unshift({ id: Date.now(), text, time: 'Just now', read: false });
  updateHeaderUI();
}

function toggleNotifications() {
  const d = document.getElementById('notifDropdown');
  if (d) d.classList.toggle('hidden');
}

function clearNotifications() {
  state.notifications.forEach(n => n.read = true);
  saveState();
  updateHeaderUI();
}

function openMobileBetSlip() {
  const d = document.getElementById('mobileBetSlipDrawer');
  if (d) d.classList.remove('hidden');
}

function closeMobileBetSlip() {
  const d = document.getElementById('mobileBetSlipDrawer');
  if (d) d.classList.add('hidden');
}

function closeMatchModal() {
  const m = document.getElementById('matchModal');
  if (m) { m.classList.add('hidden'); m.classList.remove('flex'); }
}

function closeReceiptModal() {
  const m = document.getElementById('receiptModal');
  if (m) { m.classList.add('hidden'); m.classList.remove('flex'); }
}

function getBonusPct(n) {
  const r = state.betRules || defaultState.betRules;
  if (n >= 10) return Number(r.bonus10Pct) || 0;
  if (n >= 5) return Number(r.bonus5Pct) || 0;
  if (n >= 3) return Number(r.bonus3Pct) || 0;
  return 0;
}

function updateHeaderUI() {
  const hb = document.getElementById('headerBalance');
  if (hb) hb.textContent = fmt(state.balanceKES);
  const msb = document.getElementById('mobileSidebarBalance');
  if (msb) msb.textContent = fmt(state.balanceKES);
  const msc = document.getElementById('mobileSlipCount');
  if (msc) msc.textContent = state.betSlip.length;
  const tlc = document.getElementById('topLiveCount');
  if (tlc) tlc.textContent = matches.filter(m => m.isLive).length;
  const authBtn = document.getElementById('authHeaderBtn');
  if (authBtn) {
    if (state.currentUser) {
      authBtn.textContent = state.currentUser.name.split(' ')[0];
      authBtn.onclick = handleLogoutPrompt;
      authBtn.title = 'Click to Sign Out';
    } else {
      authBtn.textContent = 'Login';
      authBtn.onclick = openAuthModal;
      authBtn.title = 'Sign in to Acacia Bet';
    }
  }
  const nav = document.getElementById('sidebarNav');
  if (nav) {
    nav.innerHTML = NAV_ITEMS.map(item => `
      <button onclick="switchView('${item.id}')" class="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition ${activeView === item.id ? 'bg-blue-600 text-white shadow-md' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#162032]'}">
        <span class="text-base">${item.icon}</span>
        <span>${item.label}</span>
      </button>
    `).join('');
  }
  const nl = document.getElementById('notifList');
  if (nl) {
    nl.innerHTML = state.notifications.slice(0, 8).map(n => `
      <div class="p-2 rounded-xl bg-slate-50 dark:bg-[#162032] border border-slate-200 dark:border-[#233148]">
        <div class="font-semibold">${n.text}</div>
        <div class="text-[10px] text-slate-400 mt-0.5">${n.time}</div>
      </div>
    `).join('') || `<div class="text-center text-slate-400 py-3">No notifications</div>`;
  }
  const dot = document.getElementById('notifDot');
  if (dot) dot.classList.toggle('hidden', !state.notifications.some(n => !n.read));
  const pct = Math.min(100, Math.round((state.todayStakedKES / (state.dailyLimitKES || 1)) * 100));
  const dlp = document.getElementById('dailyLimitPct');
  const dlb = document.getElementById('dailyLimitBar');
  const dlt = document.getElementById('dailyLimitText');
  if (dlp) dlp.textContent = `${pct}%`;
  if (dlb) dlb.style.width = `${pct}%`;
  if (dlt) dlt.textContent = `${fmt(state.todayStakedKES)} / ${fmt(state.dailyLimitKES)} today`;
}

function calcSlip() {
  const totalOdds = state.betSlip.reduce((acc, p) => acc * p.odds, 1);
  const stake = Number(state.stake) || 0;
  const bonusPct = getBonusPct(state.betSlip.length);
  const grossWin = stake * totalOdds;
  const bonus = grossWin * (bonusPct / 100);
  return { totalOdds, stake, bonusPct, grossWin, bonus, possibleWin: grossWin + bonus };
}

function removePick(matchId) {
  state.betSlip = state.betSlip.filter(p => p.matchId !== matchId);
  saveState();
  updateHeaderUI();
  renderBetSlip();
  renderMainContent();
}

function clearSlip() {
  state.betSlip = [];
  saveState();
  updateHeaderUI();
  renderBetSlip();
  renderMainContent();
}

function placeBet() {
  if (!requireAuth('place a bet')) return;
  if (!state.betSlip.length) return showToast('Add at least one pick to your Bet Slip', 'error');
  const { totalOdds, stake, possibleWin } = calcSlip();
  const rules = state.betRules || defaultState.betRules;
  const minS = Number(rules.minStake) || 10;
  const maxS = Number(rules.maxStake) || 100000;
  if (stake < minS) return showToast(`Minimum stake is KES ${minS.toLocaleString()}`, 'error');
  if (stake > maxS) return showToast(`Maximum stake is KES ${maxS.toLocaleString()}`, 'error');
  if (stake > state.balanceKES) return showToast('Insufficient wallet balance', 'error');
  state.balanceKES -= stake;
  state.todayStakedKES += stake;
  const ticket = {
    id: 'AB' + Math.random().toString(36).substring(2, 8).toUpperCase(),
    picks: JSON.parse(JSON.stringify(state.betSlip)),
    stake,
    totalOdds: Number(totalOdds.toFixed(2)),
    possibleWin: Number(possibleWin.toFixed(2)),
    status: 'Open',
    userName: state.currentUser?.name || 'Guest',
    userEmail: state.currentUser?.email || 'unknown',
    userRole: state.currentUser?.role || 'user',
    createdAt: new Date().toLocaleString('en-KE'),
    ts: Date.now()
  };
  state.myBets.unshift(ticket);
  state.betSlip = [];
  addLedger('Bet', `Ticket ${ticket.id} (${ticket.picks.length} picks)`, -stake);
  addNotification(`Bet placed! Ticket ${ticket.id} • Potential win ${fmt(possibleWin)}`);
  saveState();
  updateHeaderUI();
  renderBetSlip();
  renderMainContent();
  showToast(`Ticket ${ticket.id} placed!`, 'success');
}

function renderBetSlip() {
  const { totalOdds, bonusPct, possibleWin } = calcSlip();
  const html = `
    <div class="p-3.5 border-b border-slate-200 dark:border-[#233148] flex items-center justify-between">
      <div class="font-black text-sm flex items-center gap-2">
        <span>🎫 Bet Slip</span>
        <span class="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-500 text-xs">${state.betSlip.length}</span>
      </div>
      ${state.betSlip.length ? `<button onclick="clearSlip()" class="text-[11px] font-bold text-red-500 hover:underline">Clear</button>` : ''}
    </div>
    <div class="flex-1 overflow-y-auto p-3 space-y-2">
      ${state.betSlip.map(p => `
        <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-[#162032] border border-slate-200 dark:border-[#233148]">
          <div class="flex items-start justify-between gap-2">
            <div class="text-xs">
              <div class="font-bold">${p.matchName}</div>
              <div class="text-[10px] text-slate-500">${p.league}</div>
            </div>
            <button onclick="removePick('${p.matchId}')" class="text-slate-400 hover:text-red-500 text-xs font-bold">✕</button>
          </div>
          <div class="mt-2 flex items-center justify-between text-xs">
            <span class="px-2 py-0.5 rounded bg-blue-600/15 text-blue-600 dark:text-blue-400 font-bold">${p.label}</span>
            <span class="font-black text-emerald-600 dark:text-emerald-400 tabular-nums">${p.odds.toFixed(2)}</span>
          </div>
        </div>
      `).join('') || `<div class="h-full flex flex-col items-center justify-center text-center py-12 text-slate-400 text-xs"><div class="text-3xl mb-2">🎟️</div><div>Your bet slip is empty.</div><div class="text-[11px] mt-1">Click any odd to add a selection.</div></div>`}
    </div>
    <div class="p-3.5 border-t border-slate-200 dark:border-[#233148] space-y-2.5 bg-slate-50/60 dark:bg-[#0b111d]">
      <div class="flex justify-between text-xs">
        <span class="text-slate-500">Total Odds</span>
        <span class="font-black tabular-nums">${state.betSlip.length ? totalOdds.toFixed(2) : '0.00'}</span>
      </div>
      ${bonusPct ? `<div class="flex justify-between text-xs text-emerald-500 font-bold"><span>Multi-Bet Bonus</span><span>+${bonusPct}%</span></div>` : ''}
      <div>
        <div class="flex items-center justify-between text-[11px] font-bold mb-1">
          <span>Stake (KES)</span>
          <div class="flex gap-1">
            ${[50, 100, 500, 1000].map(v => `<button onclick="state.stake=${v};saveState();renderBetSlip();" class="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-[#162032] hover:bg-blue-600 hover:text-white transition">${v}</button>`).join('')}
          </div>
        </div>
        <input type="number" min="10" value="${state.stake}" onchange="state.stake=Number(this.value)||0;saveState();renderBetSlip();" class="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#162032] border border-slate-200 dark:border-[#233148] text-sm font-black tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500" />
      </div>
      <div class="flex justify-between text-sm font-black">
        <span>Possible Win</span>
        <span class="text-emerald-600 dark:text-emerald-400 tabular-nums">${state.betSlip.length ? fmt(possibleWin) : fmt(0)}</span>
      </div>
      <button onclick="placeBet()" class="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white font-black text-sm shadow-lg shadow-emerald-600/25 active:scale-[0.99] transition">
        Place Bet
      </button>
    </div>
  `;
  const d = document.getElementById('desktopBetSlipContainer');
  const m = document.getElementById('mobileBetSlipContainer');
  if (d) d.innerHTML = html;
  if (m) m.innerHTML = html;
}

function oddBtn(m, marketKey, label, odds) {
  const selected = state.betSlip.some(p => p.matchId === m.id && p.marketKey === marketKey);
  return `
    <button onclick="togglePick('${m.id}','${marketKey}','${label}',${odds})" class="px-2 py-2 rounded-xl border text-center transition active:scale-95 ${selected ? 'bg-blue-600 border-blue-500 text-white shadow' : 'bg-slate-100 dark:bg-[#162032] border-slate-200 dark:border-[#233148] hover:border-emerald-500'}">
      <div class="text-[9px] font-bold opacity-75">${label}</div>
      <div class="text-xs font-black tabular-nums">${Number(odds).toFixed(2)}</div>
    </button>
  `;
}

function renderSportsbook(liveOnly = false) {
  const hidden = state.hiddenMatchIds || [];
  const isLiveFilter = liveOnly || filterLiveOnly;
  const q = (searchQuery || '').trim().toLowerCase();
  const list = matches.filter(m => {
    if (hidden.includes(m.id)) return false;
    if (isLiveFilter && !m.isLive) return false;
    if (!liveOnly && activeSport !== 'all' && m.sport !== activeSport) return false;
    if (q && !`${m.home} ${m.away} ${m.league}`.toLowerCase().includes(q)) return false;
    return true;
  });
  const sportPills = [
    { id: 'all', label: 'All', icon: '🔥' },
    { id: 'football', label: 'Football', icon: '⚽' },
    { id: 'basketball', label: 'Basketball', icon: '🏀' },
    { id: 'tennis', label: 'Tennis', icon: '🎾' },
    { id: 'rugby', label: 'Rugby', icon: '🏉' },
    { id: 'esports', label: 'eSports', icon: '🎮' }
  ];
  return `
    <div class="space-y-4">
      <div class="rounded-3xl p-5 bg-gradient-to-r from-blue-700 via-blue-600 to-emerald-600 text-white shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div class="text-[10px] font-black uppercase tracking-widest text-blue-100">${liveOnly ? 'In-Play Live Betting' : 'Acacia Bet Sportsbook'}</div>
          <h1 class="text-xl sm:text-2xl font-black mt-1">${liveOnly ? 'Live Matches Happening Now' : 'Today’s Top Fixtures & Live Odds'}</h1>
          <p class="text-xs text-white/85 mt-1">Status: <strong>${liveDataStatus === 'live' ? 'Live ESPN Feed Connected' : 'Ready'}</strong> • Instant M-Pesa payouts</p>
        </div>
        <button onclick="fetchLiveData()" class="px-4 py-2 rounded-xl bg-white text-blue-700 font-black text-xs hover:bg-blue-50 transition shrink-0">↻ Sync Live</button>
      </div>

      <!-- Sport Filter Pills, Search & Live Toggle -->
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
        <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          ${sportPills.map(s => {
            const active = !liveOnly && activeSport === s.id;
            return `<button onclick="activeSport='${s.id}';renderMainContent();" class="px-3.5 py-2 rounded-full text-xs font-extrabold whitespace-nowrap border transition flex items-center gap-1.5 ${active ? 'bg-emerald-600 border-emerald-500 text-white shadow-md shadow-emerald-600/25' : 'bg-white dark:bg-[#0f1623] border-slate-200 dark:border-[#233148] text-slate-700 dark:text-slate-200 hover:border-emerald-500/60'}"><span>${s.icon}</span><span>${s.label}</span></button>`;
          }).join('')}
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <input type="text" value="${searchQuery.replace(/"/g, '&quot;')}" oninput="searchQuery=this.value;renderMainContent();" placeholder="Search team..." class="w-40 sm:w-44 px-3.5 py-2 rounded-full bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148] text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500" />
          <button onclick="filterLiveOnly=!filterLiveOnly;renderMainContent();" class="px-3.5 py-2 rounded-full text-xs font-extrabold border transition flex items-center gap-1.5 whitespace-nowrap ${isLiveFilter ? 'bg-red-600 border-red-500 text-white shadow-md shadow-red-600/25' : 'bg-white dark:bg-[#0f1623] border-slate-200 dark:border-[#233148] text-slate-700 dark:text-slate-200 hover:border-red-500/60'}">
            <span class="w-2 h-2 rounded-full ${isLiveFilter ? 'bg-white animate-live-dot' : 'bg-white dark:bg-slate-200'}"></span>
            <span>Live</span>
          </button>
        </div>
      </div>

      <div class="space-y-2.5">
        ${list.map(m => `
          <div class="p-3.5 rounded-2xl bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148] flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-blue-500/50 transition">
            <div class="space-y-1">
              <div class="flex items-center gap-2 text-[10px] font-bold text-slate-500 dark:text-slate-400">
                <span>${m.country || '⚽'} ${m.league}</span>
                ${m.isLive ? `<span class="px-1.5 py-0.5 rounded bg-red-500/15 text-red-500 flex items-center gap-1"><span class="w-1.5 h-1.5 rounded-full bg-red-500 animate-live-dot"></span>${m.minute || 'LIVE'}</span>` : `<span>${m.time}</span>`}
              </div>
              <div class="text-sm font-black flex items-center gap-2">
                <span>${m.home}</span>
                ${m.isLive ? `<span class="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-[#162032] text-emerald-500 text-xs tabular-nums">${m.scoreH} - ${m.scoreA}</span>` : `<span class="text-xs text-slate-400">vs</span>`}
                <span>${m.away}</span>
              </div>
            </div>
            <div class="grid grid-cols-3 gap-1.5 w-full sm:w-52 shrink-0">
              ${oddBtn(m, '1', '1', m.markets['1'])}${oddBtn(m, 'X', 'X', m.markets['X'])}${oddBtn(m, '2', '2', m.markets['2'])}
            </div>
          </div>
        `).join('') || `<div class="p-8 text-center rounded-2xl bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148] text-xs text-slate-500">No matches available right now.</div>`}
      </div>
    </div>
  `;
}

function renderMyBets() {
  if (!state.currentUser) {
    return `
      <div class="p-10 text-center rounded-3xl bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148] space-y-3">
        <div class="text-4xl">🔐</div>
        <h2 class="font-black text-lg">Login Required</h2>
        <p class="text-xs text-slate-500 max-w-sm mx-auto">Sign in to view your active tickets, settled bets, and cash-out offers.</p>
        <button onclick="openAuthModal()" class="px-6 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-xs">Login to Acacia Bet</button>
      </div>
    `;
  }
  return `
    <div class="space-y-4">
      <h2 class="font-black text-lg">🎫 My Bets (${state.myBets.length})</h2>
      ${state.myBets.map(b => `
        <div class="p-4 rounded-2xl bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148] space-y-2">
          <div class="flex items-center justify-between">
            <span class="font-black text-xs text-blue-600 dark:text-blue-400">Ticket #${b.id}</span>
            ${statusPill(isOpenStatus(b.status) ? 'Open' : b.status)}
          </div>
          <div class="space-y-1 text-xs">
            ${b.picks.map(p => `<div class="flex justify-between"><span>${p.matchName} — <strong>${p.label}</strong></span><span class="font-bold">${p.odds.toFixed(2)}</span></div>`).join('')}
          </div>
          <div class="pt-2 border-t border-slate-200 dark:border-[#233148] flex justify-between text-xs">
            <span>Stake: <strong>${fmt(b.stake)}</strong> • Odds: <strong>${b.totalOdds}</strong></span>
            <span class="font-black ${b.status === 'Won' ? 'text-emerald-500' : b.status === 'Lost' ? 'text-red-500' : 'text-amber-500'}">${b.status === 'Won' ? 'Won: ' + fmt(b.payout) : b.status === 'Lost' ? 'Lost: ' + fmt(b.stake) : b.status === 'Void' ? 'Refunded' : 'Possible Win: ' + fmt(b.possibleWin)}</span>
          </div>
        </div>
      `).join('') || `<div class="p-8 text-center rounded-2xl bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148] text-xs text-slate-500">You haven’t placed any bets yet.</div>`}
    </div>
  `;
}

function renderAviator() {
  return `
    <div class="p-8 rounded-3xl bg-gradient-to-br from-slate-900 to-blue-950 text-white border border-blue-500/30 text-center space-y-3">
      <div class="text-5xl">✈️</div>
      <h2 class="text-2xl font-black">Acacia Aviator</h2>
      <p class="text-xs text-blue-100/80 max-w-md mx-auto">Crash game engine ready. Sign in and place your stake to fly with live multipliers.</p>
      <button onclick="requireAuth('play Aviator') && showToast('Aviator round starting soon!', 'success')" class="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-black text-xs">Play Aviator</button>
    </div>
  `;
}

function renderJackpots() {
  return `
    <div class="space-y-4">
      <h2 class="font-black text-lg">🏆 Acacia Jackpots</h2>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="p-5 rounded-3xl bg-gradient-to-br from-amber-500 to-orange-600 text-white space-y-2 shadow-lg">
          <div class="text-[10px] font-black uppercase tracking-wider opacity-90">17 Games • Stake KES 99</div>
          <div class="text-2xl font-black">Mega Jackpot — KES 204.5M</div>
          <button onclick="openJackpotModal('Mega Jackpot', 17, 'KES 204.5M', 99)" class="mt-2 px-4 py-2 rounded-xl bg-white text-orange-700 font-black text-xs hover:bg-orange-50 transition">Enter Now</button>
        </div>
        <div class="p-5 rounded-3xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white space-y-2 shadow-lg">
          <div class="text-[10px] font-black uppercase tracking-wider opacity-90">15 Games • Stake KES 50</div>
          <div class="text-2xl font-black">Midweek Jackpot — KES 15.0M</div>
          <button onclick="openJackpotModal('Midweek Jackpot', 15, 'KES 15.0M', 50)" class="mt-2 px-4 py-2 rounded-xl bg-white text-blue-700 font-black text-xs hover:bg-blue-50 transition">Enter Now</button>
        </div>
      </div>
    </div>
  `;
}

function openJackpotModal(name, games, prize, defaultStake) {
  if (!requireAuth(`enter ${name}`)) return;
  activeJackpot = { name, games, prize, defaultStake };
  const titleEl = document.getElementById('jackpotModalTitle');
  const subEl = document.getElementById('jackpotModalSubtitle');
  const prizeEl = document.getElementById('jackpotModalPrize');
  const stakeEl = document.getElementById('jackpotStakeInput');
  const balEl = document.getElementById('jackpotWalletBalance');
  const headerEl = document.getElementById('jackpotModalHeader');
  if (titleEl) titleEl.textContent = name;
  if (subEl) subEl.textContent = `${games} Games • Jackpot Entry`;
  if (prizeEl) prizeEl.textContent = prize;
  if (stakeEl) stakeEl.value = defaultStake;
  if (balEl) balEl.textContent = fmt(state.balanceKES);
  if (headerEl) {
    headerEl.className = name.includes('Mega')
      ? 'p-5 bg-gradient-to-r from-amber-500 to-orange-600 text-white flex items-center justify-between'
      : 'p-5 bg-gradient-to-r from-blue-600 to-indigo-700 text-white flex items-center justify-between';
  }
  const m = document.getElementById('jackpotModal');
  if (m) { m.classList.remove('hidden'); m.classList.add('flex'); }
}

function closeJackpotModal() {
  const m = document.getElementById('jackpotModal');
  if (m) { m.classList.add('hidden'); m.classList.remove('flex'); }
}

function submitJackpotEntry(e) {
  e.preventDefault();
  if (!requireAuth('save jackpot entry')) return;
  const stake = Number(document.getElementById('jackpotStakeInput')?.value) || 0;
  const rules = state.betRules || defaultState.betRules;
  const minS = Number(rules.minStake) || 10;
  const maxS = Number(rules.maxStake) || 100000;
  if (stake < minS) return showToast(`Minimum stake is KES ${minS.toLocaleString()}`, 'error');
  if (stake > maxS) return showToast(`Maximum stake is KES ${maxS.toLocaleString()}`, 'error');
  if (stake > state.balanceKES) return showToast('Insufficient wallet balance', 'error');

  state.balanceKES -= stake;
  state.todayStakedKES += stake;
  const ticket = {
    id: 'JP' + Math.random().toString(36).substring(2, 8).toUpperCase(),
    picks: [{
      matchId: activeJackpot.name.toLowerCase().replace(/\s+/g, '_'),
      matchName: `${activeJackpot.name} (${activeJackpot.games} Games)`,
      league: 'Jackpot Pool',
      label: `Entry • Prize ${activeJackpot.prize}`,
      odds: 1.00
    }],
    stake,
    totalOdds: 1.00,
    possibleWin: activeJackpot.name.includes('Mega') ? 204500000 : 15000000,
    status: 'Open (Jackpot)',
    userName: state.currentUser?.name || 'Guest',
    userEmail: state.currentUser?.email || 'unknown',
    userRole: state.currentUser?.role || 'user',
    createdAt: new Date().toLocaleString('en-KE'),
    ts: Date.now()
  };
  state.myBets.unshift(ticket);
  addLedger('Jackpot', `${activeJackpot.name} Entry (${ticket.id})`, -stake);
  addNotification(`Jackpot entry saved! Ticket #${ticket.id} • Stake ${fmt(stake)}`);
  saveState();
  closeJackpotModal();
  updateHeaderUI();
  renderBetSlip();
  renderMainContent();
  showToast(`${activeJackpot.name} entry #${ticket.id} saved!`, 'success');
}

function renderPromotions() {
  return `
    <div class="space-y-4">
      <h2 class="font-black text-lg">🎁 Promotions & Bonuses</h2>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="p-5 rounded-2xl bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148] space-y-1.5">
          <div class="text-xs font-black text-emerald-500">MULTI-BET BOOST</div>
          <div class="font-black text-base">Up to 20% Extra Win</div>
          <p class="text-xs text-slate-500">Add 3+ selections for 5%, 5+ for 10%, or 10+ selections for a 20% bonus boost on your Bet Slip.</p>
        </div>
        <div class="p-5 rounded-2xl bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148] space-y-1.5">
          <div class="text-xs font-black text-blue-500">INSTANT M-PESA</div>
          <div class="font-black text-base">Zero Deposit Fees</div>
          <p class="text-xs text-slate-500">Instant Safaricom Daraja STK Push deposits and 24/7 withdrawals directly to your phone.</p>
        </div>
      </div>
    </div>
  `;
}

function renderAnalytics() {
  const isAdmin = state.currentUser && state.currentUser.role === 'admin';
  const totalStakedAll = state.myBets.reduce((s, b) => s + (Number(b.stake) || 0), 0);
  const uniqueUsers = {};
  state.myBets.forEach(b => {
    const key = b.userEmail || 'unknown';
    if (!uniqueUsers[key]) {
      uniqueUsers[key] = { name: b.userName || 'Player', email: key, role: b.userRole || 'user', bets: 0, totalStake: 0 };
    }
    uniqueUsers[key].bets += 1;
    uniqueUsers[key].totalStake += Number(b.stake) || 0;
  });
  const userList = Object.values(uniqueUsers);

  return `
    <div class="space-y-4">
      <h2 class="font-black text-lg">📊 Wallet & Betting Analytics</h2>
      <div class="p-4 rounded-2xl bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148]">
        <canvas id="walletAnalyticsChart" height="120"></canvas>
      </div>

      ${isAdmin ? `
        <div class="p-5 rounded-2xl bg-white dark:bg-[#0f1623] border border-amber-500/40 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div class="text-[10px] font-black uppercase tracking-widest text-amber-500">Admin Console View</div>
              <h3 class="font-black text-base">Users & All Placed Bets</h3>
            </div>
            <div class="flex gap-2 text-xs">
              <span class="px-3 py-1 rounded-xl bg-slate-100 dark:bg-[#162032] font-bold">Users: ${userList.length}</span>
              <span class="px-3 py-1 rounded-xl bg-slate-100 dark:bg-[#162032] font-bold">Total Bets: ${state.myBets.length}</span>
              <span class="px-3 py-1 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-bold">Volume: ${fmt(totalStakedAll)}</span>
            </div>
          </div>

          <div class="space-y-1.5">
            <div class="text-xs font-black text-slate-600 dark:text-slate-300">Active Bettors</div>
            <div class="overflow-x-auto">
              <table class="w-full text-xs text-left border-collapse">
                <thead>
                  <tr class="border-b border-slate-200 dark:border-[#233148] text-slate-500">
                    <th class="py-2 pr-3">User</th>
                    <th class="py-2 pr-3">Email</th>
                    <th class="py-2 pr-3">Role</th>
                    <th class="py-2 pr-3">Bets</th>
                    <th class="py-2">Total Staked</th>
                  </tr>
                </thead>
                <tbody>
                  ${userList.map(u => `
                    <tr class="border-b border-slate-100 dark:border-[#162032]">
                      <td class="py-2 pr-3 font-bold">${u.name}</td>
                      <td class="py-2 pr-3 text-slate-500">${u.email}</td>
                      <td class="py-2 pr-3"><span class="px-2 py-0.5 rounded-full text-[10px] font-black ${u.role === 'admin' ? 'bg-amber-500/20 text-amber-500' : 'bg-blue-500/20 text-blue-500'}">${u.role.toUpperCase()}</span></td>
                      <td class="py-2 pr-3 font-bold">${u.bets}</td>
                      <td class="py-2 font-black text-emerald-600 dark:text-emerald-400">${fmt(u.totalStake)}</td>
                    </tr>
                  `).join('') || `<tr><td colspan="5" class="py-4 text-center text-slate-500">No bets placed yet.</td></tr>`}
                </tbody>
              </table>
            </div>
          </div>

          <div class="space-y-1.5 pt-2">
            <div class="text-xs font-black text-slate-600 dark:text-slate-300">Recent Tickets (Sportsbook & Jackpots)</div>
            <div class="max-h-60 overflow-y-auto space-y-1.5 pr-1">
              ${state.myBets.map(b => `
                <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-[#162032] border border-slate-200 dark:border-[#233148] text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span class="font-black text-blue-600 dark:text-blue-400">#${b.id}</span>
                    <span class="ml-1.5 font-bold">${b.userName || 'Player'}</span>
                    <span class="text-[10px] text-slate-500">(${b.userEmail || 'n/a'})</span>
                    <div class="text-[10px] text-slate-500 mt-0.5">${b.picks.map(p => `${p.matchName} [${p.label}]`).join(', ')}</div>
                  </div>
                  <div class="text-right shrink-0">
                    <div class="font-black">${fmt(b.stake)}</div>
                    <div class="text-[10px] text-emerald-500 font-bold">${b.status}</div>
                  </div>
                </div>
              `).join('') || `<div class="text-xs text-slate-500 py-2">No tickets recorded yet.</div>`}
            </div>
          </div>
        </div>
      ` : ''}
    </div>
  `;
}

function renderAnalyticsCharts() {
  const canvas = document.getElementById('walletAnalyticsChart');
  if (!canvas || typeof Chart === 'undefined') return;
  if (analyticsChart) {
    analyticsChart.destroy();
    analyticsChart = null;
  }
  const recent = [...state.ledger].slice(0, 10).reverse();
  const labels = recent.length ? recent.map(l => l.type) : ['Start'];
  let running = state.balanceKES;
  const values = recent.length ? recent.map(l => l.amountKES) : [state.balanceKES];

  analyticsChart = new Chart(canvas.getContext('2d'), {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Transactions (KES)',
        data: values,
        backgroundColor: values.map(v => v >= 0 ? 'rgba(16, 185, 129, 0.7)' : 'rgba(239, 68, 68, 0.7)'),
        borderRadius: 8
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false } },
      scales: {
        y: { grid: { color: 'rgba(148,163,184,0.15)' } },
        x: { grid: { display: false } }
      }
    }
  });
}

function renderSettings() {
  const isAdmin = state.currentUser && state.currentUser.role === 'admin';
  const algo = state.oddsAlgo || defaultState.oddsAlgo;
  const rules = state.betRules || defaultState.betRules;
  const leagues = state.adminLeagues || { 'eng.1': true };
  const hidden = state.hiddenMatchIds || [];
  const fonts = ['Aptos', 'Arial', 'Arial Black', 'Bahnschrift', 'Baskerville', 'Book Antiqua', 'Calibri', 'Cambria', 'Century Gothic', 'Dubai', 'Ebrima', 'Elephant', 'Engravers MT', 'Forte', 'Franklin Gothic', 'Freestyle Script', 'Garamond', 'Georgia', 'Gill Sans MT', 'Haettenschweiler', 'Helvetica', 'High Tower Text', 'Impact', 'Ink Free', 'Inter', 'Javanese Text', 'Jokerman', 'Juice ITC', 'Kristen ITC', 'Kunstler Script', 'Lato', 'Lucida Console', 'Lucida Sans', 'Merriweather', 'Microsoft Sans Serif', 'Montserrat', 'Noto Sans', 'Noto Serif', 'Nunito', 'OCR A Extended', 'Old English Text MT', 'Open Sans', 'Palatino Linotype', 'Playfair Display', 'Poppins', 'Quicksand', 'Roboto', 'Roboto Mono', 'Rockwell', 'Segoe UI', 'Sitka', 'Stencil', 'Tahoma', 'Times New Roman', 'Trebuchet MS', 'Verdana', 'Viner Hand ITC', 'Vivaldi', 'Wide Latin', 'Wingdings', 'Yu Gothic'];

  return `
    <div class="space-y-4">
      <h2 class="font-black text-lg">⚙️ Settings & Preferences</h2>

      <!-- Appearance Settings (All Users) -->
      <div class="p-5 rounded-2xl bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148] grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label class="block text-xs font-bold mb-1">Theme Mode</label>
          <select onchange="state.theme=this.value;saveState();applyAppearance();" class="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#162032] border border-slate-200 dark:border-[#233148] text-xs font-bold">
            <option value="dark" ${state.theme === 'dark' ? 'selected' : ''}>🌙 Dark</option>
            <option value="light" ${state.theme === 'light' ? 'selected' : ''}>☀️ Light</option>
            <option value="system" ${state.theme === 'system' ? 'selected' : ''}>🖥️ System</option>
          </select>
        </div>
        <div>
          <label class="block text-xs font-bold mb-1">Display Font</label>
          <select onchange="state.font=this.value;saveState();applyAppearance();" class="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#162032] border border-slate-200 dark:border-[#233148] text-xs font-bold">
            ${[...new Set(fonts.map(f => f[0].toUpperCase()))].map(L => `<optgroup label="${L}">${fonts.filter(f => f[0].toUpperCase() === L).map(f => `<option value="${f}" style="font-family:'${f}'" ${state.font === f ? 'selected' : ''}>${f}</option>`).join('')}</optgroup>`).join('')}
          </select>
        </div>
        <div>
          <label class="block text-xs font-bold mb-1">Daily Stake Limit (KES)</label>
          <input type="number" min="100" value="${state.dailyLimitKES}" onchange="state.dailyLimitKES=Number(this.value)||10000;saveState();updateHeaderUI();showToast('Daily limit updated','success');" class="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#162032] border border-slate-200 dark:border-[#233148] text-xs font-bold" />
        </div>
        <div class="flex items-end">
          <button onclick="state.sfx=!state.sfx;saveState();renderMainContent();showToast('Sound effects '+(state.sfx?'ON':'OFF'),'info');" class="w-full py-2 rounded-xl border text-xs font-bold ${state.sfx ? 'bg-emerald-600/15 border-emerald-500/40 text-emerald-500' : 'bg-slate-100 dark:bg-[#162032] border-slate-200 dark:border-[#233148] text-slate-500'}">
            🔊 Sound Effects: ${state.sfx ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      ${isAdmin ? `
        <!-- HIDDEN ADMIN CONSOLE -->
        <div class="p-5 rounded-3xl bg-white dark:bg-[#0f1623] border-2 border-amber-500/50 space-y-5 shadow-lg">
          <div class="flex items-center justify-between flex-wrap gap-2">
            <div>
              <div class="text-[10px] font-black uppercase tracking-widest text-amber-500">Private Admin Console</div>
              <h3 class="font-black text-base">Odds Algorithm, Live Sync & Rules</h3>
            </div>
            <button onclick="fetchLiveData()" class="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition">↻ Re-sync Live</button>
          </div>

          <!-- 1. Odds Algorithm & Port -->
          <div class="p-4 rounded-2xl bg-slate-50 dark:bg-[#162032] border border-slate-200 dark:border-[#233148] space-y-3">
            <div class="text-xs font-black text-amber-500">1. Odds Algorithm & Feed Port</div>
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label class="block text-[10px] font-bold text-slate-500 mb-1">House Margin (%)</label>
                <input type="number" step="0.5" value="${algo.marginPct}" onchange="updateOddsAlgo('marginPct', Number(this.value))" class="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148] font-bold" />
              </div>
              <div>
                <label class="block text-[10px] font-bold text-slate-500 mb-1">Home Bias</label>
                <input type="number" step="0.05" value="${algo.homeBias}" onchange="updateOddsAlgo('homeBias', Number(this.value))" class="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148] font-bold" />
              </div>
              <div>
                <label class="block text-[10px] font-bold text-slate-500 mb-1">Live Score Weight</label>
                <input type="number" step="0.05" value="${algo.scoreWeight}" onchange="updateOddsAlgo('scoreWeight', Number(this.value))" class="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148] font-bold" />
              </div>
              <div>
                <label class="block text-[10px] font-bold text-slate-500 mb-1">Draw Base Odds</label>
                <input type="number" step="0.1" value="${algo.drawBase}" onchange="updateOddsAlgo('drawBase', Number(this.value))" class="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148] font-bold" />
              </div>
              <div>
                <label class="block text-[10px] font-bold text-slate-500 mb-1">Min Odds Floor</label>
                <input type="number" step="0.01" value="${algo.minOdds}" onchange="updateOddsAlgo('minOdds', Number(this.value))" class="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148] font-bold" />
              </div>
              <div>
                <label class="block text-[10px] font-bold text-slate-500 mb-1">Feed Port</label>
                <input type="number" value="${algo.feedPort}" onchange="updateOddsAlgo('feedPort', Number(this.value))" class="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148] font-bold" />
              </div>
            </div>
          </div>

          <!-- 2. Bet Limits & Multi-Bet Bonus Rules -->
          <div class="p-4 rounded-2xl bg-slate-50 dark:bg-[#162032] border border-slate-200 dark:border-[#233148] space-y-3">
            <div class="text-xs font-black text-amber-500">2. Bet Limits & Multi-Bet Bonus Rules</div>
            <div class="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
              <div>
                <label class="block text-[10px] font-bold text-slate-500 mb-1">Min Stake</label>
                <input type="number" value="${rules.minStake}" onchange="updateBetRule('minStake', Number(this.value))" class="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148] font-bold" />
              </div>
              <div>
                <label class="block text-[10px] font-bold text-slate-500 mb-1">Max Stake</label>
                <input type="number" value="${rules.maxStake}" onchange="updateBetRule('maxStake', Number(this.value))" class="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148] font-bold" />
              </div>
              <div>
                <label class="block text-[10px] font-bold text-slate-500 mb-1">3+ Bonus (%)</label>
                <input type="number" value="${rules.bonus3Pct}" onchange="updateBetRule('bonus3Pct', Number(this.value))" class="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148] font-bold" />
              </div>
              <div>
                <label class="block text-[10px] font-bold text-slate-500 mb-1">5+ Bonus (%)</label>
                <input type="number" value="${rules.bonus5Pct}" onchange="updateBetRule('bonus5Pct', Number(this.value))" class="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148] font-bold" />
              </div>
              <div>
                <label class="block text-[10px] font-bold text-slate-500 mb-1">10+ Bonus (%)</label>
                <input type="number" value="${rules.bonus10Pct}" onchange="updateBetRule('bonus10Pct', Number(this.value))" class="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148] font-bold" />
              </div>
            </div>
          </div>

          <!-- 3. Live Sync League Toggles -->
          <div class="p-4 rounded-2xl bg-slate-50 dark:bg-[#162032] border border-slate-200 dark:border-[#233148] space-y-2.5">
            <div class="text-xs font-black text-amber-500">3. Live Sync Leagues</div>
            <div class="flex flex-wrap gap-2">
              ${[
                { id: 'eng.1', label: '🏴󠁧󠁢󠁥󠁮󠁧󠁿 EPL' },
                { id: 'esp.1', label: '🇪🇸 La Liga' },
                { id: 'ita.1', label: '🇮🇹 Serie A' },
                { id: 'nba', label: '🇺🇸 NBA' }
              ].map(lg => `
                <label class="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148] text-xs font-bold cursor-pointer">
                  <input type="checkbox" ${leagues[lg.id] ? 'checked' : ''} onchange="toggleAdminLeague('${lg.id}', this.checked)" class="accent-amber-500" />
                  <span>${lg.label}</span>
                </label>
              `).join('')}
            </div>
          </div>

          <!-- 4. Admin Profile & Password -->
          <div class="p-4 rounded-2xl bg-slate-50 dark:bg-[#162032] border border-slate-200 dark:border-[#233148] space-y-3">
            <div class="text-xs font-black text-amber-500">4. Admin Profile (Name, Email & Password)</div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <input id="cfgAdminName" type="text" value="${state.adminProfile?.name || 'Tech Guru Admin'}" placeholder="Admin Name" class="px-3 py-2 rounded-xl bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148] font-bold" />
              <input id="cfgAdminEmail" type="email" value="${state.adminProfile?.email || 'admin@acaciabet.ke'}" placeholder="Admin Email" class="px-3 py-2 rounded-xl bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148] font-bold" />
              <input id="cfgAdminPass" type="text" value="${state.adminPin || '1234'}" placeholder="Password / PIN" class="px-3 py-2 rounded-xl bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148] font-bold" />
            </div>
            <button onclick="saveAdminProfile()" class="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs">Save Admin Profile</button>
          </div>

          <!-- 5. Admin Log History -->
          <div class="p-4 rounded-2xl bg-slate-50 dark:bg-[#162032] border border-slate-200 dark:border-[#233148] space-y-2">
            <div class="flex items-center justify-between">
              <div class="text-xs font-black text-amber-500">5. Admin Log History (${(state.adminLogs || []).length})</div>
              <button onclick="clearAdminLogs()" class="text-[10px] font-bold text-red-500 hover:underline">Clear Logs</button>
            </div>
            <div class="max-h-48 overflow-y-auto space-y-1.5 pr-1">
              ${(state.adminLogs || []).map(l => `
                <div class="p-2 rounded-xl bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148] text-[11px] flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <div><strong>${l.name}</strong> <span class="text-slate-400">(${l.email})</span> — ${l.action}</div>
                  <span class="text-[10px] text-slate-500 shrink-0">${l.time}</span>
                </div>
              `).join('') || `<div class="text-xs text-slate-500 py-2">No admin actions logged yet.</div>`}
            </div>
          </div>
        </div>
      ` : ''}
    </div>
  `;
}
function logAdminAction(action, nameOverride, emailOverride) {
  if (!state.adminLogs) state.adminLogs = [];
  const name = nameOverride || state.currentUser?.name || state.adminProfile?.name || 'Admin';
  const email = emailOverride || state.currentUser?.email || state.adminProfile?.email || 'admin@acaciabet.ke';
  state.adminLogs.unshift({
    id: Date.now() + Math.random(),
    name,
    email,
    action,
    time: new Date().toLocaleString('en-KE')
  });
  if (state.adminLogs.length > 100) state.adminLogs.pop();
}

function saveAdminProfile() {
  const name = (document.getElementById('cfgAdminName')?.value || '').trim();
  const email = (document.getElementById('cfgAdminEmail')?.value || '').trim();
  const pass = (document.getElementById('cfgAdminPass')?.value || '').trim();
  if (!name || !email || !pass) return showToast('Name, email, and password are required', 'error');
  state.adminProfile = { name, email };
  state.adminPin = pass;
  if (state.currentUser && state.currentUser.role === 'admin') {
    state.currentUser.name = name;
    state.currentUser.email = email;
  }
  logAdminAction('Updated Admin Profile & Password', name, email);
  saveState();
  updateHeaderUI();
  renderMainContent();
  showToast('Admin profile & password saved', 'success');
}

function clearAdminLogs() {
  state.adminLogs = [];
  saveState();
  renderMainContent();
  showToast('Admin log history cleared', 'info');
}

function handleAdminLogin(e) {
  e.preventDefault();
  const name = (document.getElementById('adminName')?.value || '').trim() || 'Admin';
  const email = (document.getElementById('adminEmail')?.value || '').trim();
  const pin = (document.getElementById('adminSecretPin')?.value || '').trim();
  if (pin !== (state.adminPin || '1234')) {
    logAdminAction('Failed Admin Login Attempt', name, email);
    saveState();
    return showToast('Invalid Admin Password / PIN', 'error');
  }
  state.adminProfile = { name, email };
  state.currentUser = { email, name, role: 'admin' };
  state.adminUnlocked = true;
  logAdminAction('Admin Logged In', name, email);
  saveState();
  closeAdminLoginModal();
  updateHeaderUI();
  switchView('settings');
  showToast(`Welcome, ${name}! Admin Console unlocked.`, 'success');
}

function openAuthModal() {
  const m = document.getElementById('authModal');
  if (m) { m.classList.remove('hidden'); m.classList.add('flex'); }
}

function closeAuthModal() {
  const m = document.getElementById('authModal');
  if (m) { m.classList.add('hidden'); m.classList.remove('flex'); }
}

function openAdminLoginModal() {
  const m = document.getElementById('adminLoginModal');
  if (m) { m.classList.remove('hidden'); m.classList.add('flex'); }
}

function closeAdminLoginModal() {
  const m = document.getElementById('adminLoginModal');
  if (m) { m.classList.add('hidden'); m.classList.remove('flex'); }
}

function requireAuth(actionLabel = 'continue') {
  if (state.currentUser) return true;
  showToast(`Please log in to ${actionLabel}`, 'info');
  openAuthModal();
  return false;
}

function setAuthTab(tab) {
  const login = tab !== 'register';
  document.getElementById('authLoginForm')?.classList.toggle('hidden', !login);
  document.getElementById('authRegisterForm')?.classList.toggle('hidden', login);
  const on = 'bg-white shadow text-slate-900', off = 'text-slate-500';
  const tl = document.getElementById('authTabLogin'), tr = document.getElementById('authTabRegister');
  if (tl) tl.className = 'py-2 rounded-lg ' + (login ? on : off);
  if (tr) tr.className = 'py-2 rounded-lg ' + (login ? off : on);
}

function authReady() {
  if (window.AcaciaAuth) return true;
  showToast('Sign-in service not available. Open the app over https:// (not a file) and check your connection.', 'error');
  return false;
}

async function handleAuthLogin(e) {
  e.preventDefault();
  if (!authReady()) return;
  const btn = document.getElementById('authLoginBtn');
  if (btn) { btn.disabled = true; btn.textContent = 'Please wait…'; }
  try {
    await AcaciaAuth.login(document.getElementById('loginEmail').value, document.getElementById('loginPassword').value);
    closeAuthModal();
    showToast(`Welcome back, ${state.currentUser?.name || ''}!`, 'success');
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Login'; }
  }
}

async function handleAuthRegister(e) {
  e.preventDefault();
  if (!authReady()) return;
  const btn = document.getElementById('authRegisterBtn');
  if (btn) { btn.disabled = true; btn.textContent = 'Please wait…'; }
  try {
    const session = await AcaciaAuth.register({
      phone: document.getElementById('regPhone').value,
      password: document.getElementById('regPassword').value,
      dob: document.getElementById('regDob').value,
      ageOk: document.getElementById('regAge').checked
    });
    if (session) { closeAuthModal(); showToast('Account created. You are signed in.', 'success'); }
    else {
      showToast('Account created. Log in with your phone number and password.', 'success');
      document.getElementById('loginEmail').value = document.getElementById('regPhone').value;
      setAuthTab('login');
    }
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Create account'; }
  }
}

async function handleLogoutPrompt() {
  try { if (window.AcaciaAuth && state.currentUser?.supabase) await AcaciaAuth.logout(); } catch (e) {}
  state.currentUser = null;
  state.adminUnlocked = false;
  saveState();
  updateHeaderUI();
  renderMainContent();
  showToast('Signed out of Acacia Bet', 'info');
}

function togglePick(matchId, marketKey, label, odds) {
  const m = matches.find(x => x.id === matchId);
  if (!m) return;
  const existingIdx = state.betSlip.findIndex(p => p.matchId === matchId);
  if (existingIdx >= 0 && state.betSlip[existingIdx].marketKey === marketKey) {
    state.betSlip.splice(existingIdx, 1);
  } else {
    const pick = {
      matchId,
      marketKey,
      label,
      odds: Number(odds),
      matchName: `${m.home} vs ${m.away}`,
      league: m.league,
      sport: m.sport
    };
    if (existingIdx >= 0) state.betSlip[existingIdx] = pick;
    else state.betSlip.push(pick);
  }
  saveState();
  updateHeaderUI();
  renderBetSlip();
  renderMainContent();
}

function openMpesaModal(mode = 'deposit') {
  if (!requireAuth(mode === 'deposit' ? 'deposit funds' : 'withdraw funds')) return;
  mpesaMode = mode;
  setMpesaMode(mode);
  document.getElementById('mpesaStep1').classList.remove('hidden');
  document.getElementById('mpesaStep2').classList.add('hidden');
  document.getElementById('mpesaStep3').classList.add('hidden');
  const m = document.getElementById('mpesaModal');
  m.classList.remove('hidden');
  m.classList.add('flex');
}

function closeMpesaModal() {
  const m = document.getElementById('mpesaModal');
  m.classList.add('hidden');
  m.classList.remove('flex');
}

function setMpesaMode(mode) {
  mpesaMode = mode;
  const title = document.getElementById('mpesaModalTitle');
  const depTab = document.getElementById('mpesaTabDeposit');
  const witTab = document.getElementById('mpesaTabWithdraw');
  const btn = document.getElementById('mpesaContinueBtn');
  if (title) title.textContent = mode === 'deposit' ? 'Instant M-Pesa Deposit' : 'Instant M-Pesa Withdrawal';
  if (btn) btn.textContent = mode === 'deposit' ? 'Send STK Push Prompt' : 'Confirm Withdrawal';
  if (depTab) depTab.className = `py-2 rounded-lg text-xs font-bold transition ${mode === 'deposit' ? 'bg-white dark:bg-[#0f1623] text-emerald-600 shadow' : 'text-slate-500'}`;
  if (witTab) witTab.className = `py-2 rounded-lg text-xs font-bold transition ${mode === 'withdraw' ? 'bg-white dark:bg-[#0f1623] text-emerald-600 shadow' : 'text-slate-500'}`;
}

function mpesaGoToPinStep() {
  const amt = Number(document.getElementById('mpesaAmount')?.value) || 0;
  if (amt < 10) return showToast('Minimum amount is KES 10', 'error');
  if (mpesaMode === 'withdraw' && amt > state.balanceKES) return showToast('Insufficient wallet balance', 'error');
  const txt = document.getElementById('stkPromptText');
  if (txt) txt.innerHTML = mpesaMode === 'deposit'
    ? `Do you want to pay <strong>KES ${amt.toLocaleString()}</strong> to <strong>ACACIA BET (290290)</strong>?`
    : `Confirm withdrawal of <strong>KES ${amt.toLocaleString()}</strong> to your M-Pesa number?`;
  document.getElementById('mpesaStep1').classList.add('hidden');
  document.getElementById('mpesaStep2').classList.remove('hidden');
}

function mpesaConfirmTransaction() {
  const amt = Number(document.getElementById('mpesaAmount')?.value) || 0;
  document.getElementById('mpesaStep2').classList.add('hidden');
  document.getElementById('mpesaStep3').classList.remove('hidden');
  document.getElementById('mpesaSpinner').classList.remove('hidden');
  document.getElementById('mpesaResultIcon').classList.add('hidden');
  document.getElementById('mpesaReceiptBox').classList.add('hidden');
  document.getElementById('mpesaDoneBtn').classList.add('hidden');

  setTimeout(() => {
    if (mpesaMode === 'deposit') {
      state.balanceKES += amt;
      addLedger('Deposit', 'M-Pesa STK Push Deposit', amt);
      addNotification(`Deposit of ${fmt(amt)} confirmed via M-Pesa.`);
    } else {
      state.balanceKES -= amt;
      addLedger('Withdrawal', 'M-Pesa Withdrawal', -amt);
      addNotification(`Withdrawal of ${fmt(amt)} sent to M-Pesa.`);
    }
    saveState();
    updateHeaderUI();
    renderBetSlip();
    const ref = 'QH' + Math.random().toString(36).substring(2, 10).toUpperCase();
    document.getElementById('mpesaSpinner').classList.add('hidden');
    document.getElementById('mpesaResultIcon').classList.remove('hidden');
    document.getElementById('mpesaStatusTitle').textContent = mpesaMode === 'deposit' ? 'Deposit Confirmed!' : 'Withdrawal Sent!';
    document.getElementById('mpesaStatusDesc').textContent = `Safaricom Ref: ${ref}`;
    const box = document.getElementById('mpesaReceiptBox');
    box.innerHTML = `<div><strong>Ref:</strong> ${ref}</div><div><strong>Amount:</strong> KES ${amt.toLocaleString()}</div><div><strong>New Balance:</strong> ${fmt(state.balanceKES)}</div>`;
    box.classList.remove('hidden');
    document.getElementById('mpesaDoneBtn').classList.remove('hidden');
  }, 900);
}

function unlockAdminPanel() {
  const pin = (document.getElementById('adminPinInput')?.value || '').trim();
  if (pin === (state.adminPin || '1234')) {
    state.adminUnlocked = true;
    saveState();
    renderMainContent();
    showToast('Admin Odds Algorithm unlocked', 'success');
  } else {
    showToast('Invalid Admin PIN (default: 1234)', 'error');
  }
}

function updateOddsAlgo(key, val) {
  state.oddsAlgo[key] = val;
  logAdminAction(`Changed Odds Algorithm (${key} → ${val})`);
  saveState();
  recalculateAllOdds();
  renderMainContent();
}

function updateBetRule(key, val) {
  if (!state.betRules) state.betRules = { ...defaultState.betRules };
  state.betRules[key] = val;
  logAdminAction(`Updated Bet Rule (${key} → ${val})`);
  saveState();
  renderBetSlip();
  showToast(`Updated ${key} to ${val}`, 'success');
}

function toggleAdminLeague(leagueId, enabled) {
  if (!state.adminLeagues) state.adminLeagues = { 'eng.1': true };
  state.adminLeagues[leagueId] = enabled;
  logAdminAction(`${enabled ? 'Enabled' : 'Disabled'} League Sync (${leagueId.toUpperCase()})`);
  saveState();
  fetchLiveData();
  showToast(`${leagueId.toUpperCase()} ${enabled ? 'enabled' : 'disabled'} for live sync`, 'info');
}

function toggleMatchVisibility(matchId) {
  if (!state.hiddenMatchIds) state.hiddenMatchIds = [];
  const idx = state.hiddenMatchIds.indexOf(matchId);
  const m = matches.find(x => x.id === matchId);
  const label = m ? `${m.home} vs ${m.away}` : matchId;
  if (idx >= 0) {
    state.hiddenMatchIds.splice(idx, 1);
    logAdminAction(`Made Match Visible (${label})`);
  } else {
    state.hiddenMatchIds.push(matchId);
    logAdminAction(`Hid Match (${label})`);
  }
  saveState();
  renderMainContent();
}

function recalculateAllOdds() {
  const algo = state.oddsAlgo || defaultState.oddsAlgo;
  const marginFactor = 1 + (Number(algo.marginPct) || 5) / 100;
  const homeBias = Number(algo.homeBias) || 0.15;
  const scoreWeight = Number(algo.scoreWeight) || 0.35;
  const drawBase = Number(algo.drawBase) || 3.30;
  const minOdds = Number(algo.minOdds) || 1.08;

  const clamp = (v) => Math.max(minOdds, Number(v.toFixed(2)));

  matches.forEach((m) => {
    if (!m.markets) m.markets = {};
    const diff = (Number(m.scoreH) || 0) - (Number(m.scoreA) || 0);
    // Convert score difference + home bias into implied probabilities
    let pHome = 0.40 + homeBias * 0.25 + (m.isLive ? diff * scoreWeight * 0.22 : 0);
    let pDraw = Math.max(0.12, Math.min(0.36, 1 / Math.max(1.8, drawBase) - Math.abs(diff) * 0.04));
    let pAway = 1 - pHome - pDraw;

    // Normalize probabilities so they stay valid
    pHome = Math.max(0.08, pHome);
    pAway = Math.max(0.08, pAway);
    const total = pHome + pDraw + pAway;
    pHome /= total;
    pDraw /= total;
    pAway /= total;

    const o1 = clamp((1 / pHome) / marginFactor);
    const oX = clamp((1 / pDraw) / marginFactor);
    const o2 = clamp((1 / pAway) / marginFactor);

    m.markets['1'] = o1;
    m.markets['X'] = oX;
    m.markets['2'] = o2;
    m.markets['1X'] = clamp((1 / (pHome + pDraw)) / marginFactor);
    m.markets['12'] = clamp((1 / (pHome + pAway)) / marginFactor);
    m.markets['X2'] = clamp((1 / (pDraw + pAway)) / marginFactor);
  });
}

async function fetchLiveFX() {
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/USD');
    const data = await res.json();
    if (data && data.rates && data.rates.KES) {
      const kes = data.rates.KES;
      FX_RATES.USD.rate = 1 / kes;
      FX_RATES.EUR.rate = data.rates.EUR / kes;
      FX_RATES.GBP.rate = data.rates.GBP / kes;
      const fxEl = document.getElementById('topFxRate');
      if (fxEl) fxEl.textContent = `1 USD = ${kes.toFixed(2)} KES`;
      updateHeaderUI();
    }
  } catch (e) {}
}

async function fetchLiveData() {
  const leagueConfigs = [
    { id: 'eng.1', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/scoreboard', label: 'English Premier League', country: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', sport: 'football' },
    { id: 'esp.1', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/esp.1/scoreboard', label: 'La Liga', country: '🇪🇸', sport: 'football' },
    { id: 'ita.1', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/ita.1/scoreboard', label: 'Serie A', country: '🇮🇹', sport: 'football' },
    { id: 'nba', url: 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard', label: 'NBA', country: '🇺🇸', sport: 'basketball' }
  ];
  const activeLeagues = leagueConfigs.filter(l => (state.adminLeagues || { 'eng.1': true })[l.id]);
  if (!activeLeagues.length) {
    matches = [];
    liveDataStatus = 'live';
    updateHeaderUI();
    renderMainContent();
    return showToast('No leagues enabled for live sync', 'info');
  }

  showToast('Syncing live fixtures...', 'info');
  try {
    const results = await Promise.allSettled(activeLeagues.map(async lg => {
      const res = await fetch(lg.url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      return (data?.events || []).map((ev, i) => {
        const comp = ev.competitions?.[0];
        const h = comp?.competitors?.find(c => c.homeAway === 'home');
        const a = comp?.competitors?.find(c => c.homeAway === 'away');
        const isLive = ev.status?.type?.state === 'in';
        const scoreH = Number(h?.score || 0);
        const scoreA = Number(a?.score || 0);
        return {
          id: ev.id || `${lg.id}_${i}`,
          sport: lg.sport,
          league: lg.label,
          country: lg.country,
          home: h?.team?.shortDisplayName || 'Home',
          away: a?.team?.shortDisplayName || 'Away',
          isLive,
          finished: ev.status?.type?.state === 'post',
          minute: ev.status?.displayClock || (isLive ? "45'" : ''),
          time: ev.date ? new Date(ev.date).toLocaleString('en-KE', { weekday: 'short', hour: '2-digit', minute: '2-digit' }) : 'TBD',
          dateISO: ev.date ? ev.date.slice(0, 10) : new Date().toISOString().slice(0, 10),
          scoreH,
          scoreA,
          momentum: 50,
          cards: { h: 0, a: 0 },
          markets: { '1': 2.15, 'X': 3.30, '2': 3.25, '1X': 1.32, '12': 1.28, 'X2': 1.65, 'O2.5': 1.85, 'U2.5': 1.92, 'BTTS-Y': 1.72, 'BTTS-N': 2.05, 'CS-1-0': 6.50, 'CS-1-1': 6.00, 'CS-2-1': 8.20 }
        };
      });
    }));

    const combined = results.filter(r => r.status === 'fulfilled').flatMap(r => r.value);
    if (combined.length) {
      matches = combined;
      combined.filter(m => m.finished).forEach(m => {
        if (!state.finalScores[m.id]) state.finalScores[m.id] = { h: m.scoreH, a: m.scoreA, home: m.home, away: m.away, league: m.league, ts: Date.now() };
      });
      settleOpenTickets();
      recalculateAllOdds();
      liveDataStatus = 'live';
      updateHeaderUI();
      renderMainContent();
      showToast(`Synced ${combined.length} live fixtures!`, 'success');
      return;
    }
  } catch (e) {
    console.warn('Live sync error:', e);
  }
  if (!matches.length) {
    matches = JSON.parse(JSON.stringify(INITIAL_MATCHES));
  }
  recalculateAllOdds();
  liveDataStatus = 'fallback';
  updateHeaderUI();
  renderMainContent();
  showToast('Using backup fixtures (ESPN feed unavailable)', 'info');
}

function renderCalendar() {
  const year = calDate.getFullYear();
  const month = calDate.getMonth();
  const monthName = calDate.toLocaleString('en-US', { month: 'long', year: 'numeric' });
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayISO = new Date().toISOString().slice(0, 10);
  const dayMatches = matches.filter(m => (m.dateISO || todayISO) === calSelectedDate);

  let cells = '';
  for (let i = 0; i < firstDay; i++) cells += `<div class="h-14"></div>`;
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const count = matches.filter(m => (m.dateISO || todayISO) === iso).length;
    const selected = iso === calSelectedDate;
    cells += `
      <button onclick="calSelectedDate='${iso}';renderMainContent();" class="h-14 rounded-xl border p-1.5 flex flex-col justify-between items-start transition ${selected ? 'bg-blue-600 border-blue-500 text-white' : 'bg-slate-50 dark:bg-[#162032] border-slate-200 dark:border-[#233148] hover:border-blue-500'}">
        <span class="text-xs font-bold">${d}</span>
        ${count > 0 ? `<span class="text-[9px] px-1.5 py-0.5 rounded-full font-black ${selected ? 'bg-white text-blue-700' : 'bg-emerald-500/20 text-emerald-500'}">${count}</span>` : ''}
      </button>
    `;
  }

  return `
    <div class="space-y-4">
      <div class="flex items-center justify-between">
        <h2 class="font-black text-lg">📅 Fixture Calendar</h2>
        <div class="flex items-center gap-2">
          <button onclick="calDate.setMonth(calDate.getMonth()-1);renderMainContent();" class="px-3 py-1.5 rounded-xl bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148] text-xs font-bold">←</button>
          <span class="text-sm font-black px-2">${monthName}</span>
          <button onclick="calDate.setMonth(calDate.getMonth()+1);renderMainContent();" class="px-3 py-1.5 rounded-xl bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148] text-xs font-bold">→</button>
        </div>
      </div>
      <div class="p-4 rounded-2xl bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148]">
        <div class="grid grid-cols-7 gap-1.5 text-center text-[10px] font-bold text-slate-500 mb-2">
          <div>Sun</div><div>Mon</div><div>Tue</div><div>Wed</div><div>Thu</div><div>Fri</div><div>Sat</div>
        </div>
        <div class="grid grid-cols-7 gap-1.5">${cells}</div>
      </div>
      <div class="space-y-2">
        <div class="font-bold text-sm">Fixtures for ${calSelectedDate} (${dayMatches.length})</div>
        ${dayMatches.map(m => `
          <div class="p-3 rounded-2xl bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148] flex items-center justify-between gap-2">
            <div class="text-xs"><strong>${m.home} vs ${m.away}</strong><div class="text-[10px] text-slate-500">${m.league} • ${m.isLive ? `LIVE ${m.minute}` : m.time}</div></div>
            <div class="grid grid-cols-3 gap-1.5 w-44">
              ${oddBtn(m, '1', '1', m.markets['1'])}${oddBtn(m, 'X', 'X', m.markets['X'])}${oddBtn(m, '2', '2', m.markets['2'])}
            </div>
          </div>
        `).join('') || `<div class="p-6 text-center rounded-2xl bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148] text-xs text-slate-500">No fixtures on this date.</div>`}
      </div>
    </div>
  `;
}

// =========================================================
// MAIN VIEW ROUTER & LIVE SYNC LOOP
// =========================================================
// =========================================================
// RESULTS: bet history, game results, win / loss (user + admin)
// =========================================================
let resultsFilter = { game: 'All', status: 'All', scope: 'mine' };
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isOpenStatus = s => String(s || 'Open').startsWith('Open');
const isAdminUser = () => !!(state.currentUser && state.currentUser.role === 'admin');

function evalPick(marketKey, h, a) {
  switch (marketKey) {
    case '1': return h > a;
    case 'X': return h === a;
    case '2': return a > h;
    case '1X': return h >= a;
    case '12': return h !== a;
    case 'X2': return a >= h;
    case 'O2.5': return h + a > 2.5;
    case 'U2.5': return h + a < 2.5;
    case 'BTTS-Y': return h > 0 && a > 0;
    case 'BTTS-N': return !(h > 0 && a > 0);
    default: {
      const m = /^CS-(\d+)-(\d+)$/.exec(marketKey || '');
      return m ? (h === Number(m[1]) && a === Number(m[2])) : null; // unknown market: cannot settle automatically
    }
  }
}

function settleTicket(b, outcome) {
  if (!isOpenStatus(b.status)) return false;
  const stake = Number(b.stake) || 0;
  let payout = 0;
  if (outcome === 'Won') payout = Number(b.possibleWin) || 0;
  else if (outcome === 'Void') payout = stake;
  b.status = outcome;
  b.payout = payout;
  b.net = payout - stake;
  b.settledAt = new Date().toLocaleString('en-KE');
  b.settledTs = Date.now();
  if (payout > 0) {
    state.balanceKES += payout;
    addLedger(outcome === 'Won' ? 'Win' : 'Refund', `Ticket ${b.id} ${outcome.toLowerCase()}`, payout);
  }
  addNotification(outcome === 'Won' ? `🎉 Ticket ${b.id} WON! ${fmt(payout)} added to your wallet` : outcome === 'Lost' ? `Ticket ${b.id} lost` : `Ticket ${b.id} voided, stake refunded`);
  return true;
}

// Settles open sportsbook tickets from final scores seen in the live feed.
function settleOpenTickets() {
  let changed = false;
  (state.myBets || []).forEach(b => {
    if (!isOpenStatus(b.status) || String(b.id).startsWith('JP')) return;
    let allWon = true, anyLost = false;
    (b.picks || []).forEach(p => {
      const fs = (state.finalScores || {})[p.matchId];
      if (!fs) { allWon = false; return; }
      const ok = evalPick(p.marketKey, fs.h, fs.a);
      if (ok === null) { allWon = false; return; }
      p.result = ok ? 'won' : 'lost';
      p.finalScore = `${fs.h}-${fs.a}`;
      if (!ok) { anyLost = true; allWon = false; }
    });
    if (anyLost) { settleTicket(b, 'Lost'); changed = true; }
    else if (allWon && (b.picks || []).length) { settleTicket(b, 'Won'); changed = true; }
  });
  if (changed) {
    saveState();
    updateHeaderUI();
    if (activeView === 'results' || activeView === 'mybets') renderMainContent();
  }
}

function adminSettle(id, outcome) {
  if (!isAdminUser()) return showToast('Admin only', 'error');
  const b = (state.myBets || []).find(x => x.id === id);
  if (!b) return;
  if (outcome === 'Won' && String(b.id).startsWith('JP') && !confirm(`Pay jackpot win of ${fmt(b.possibleWin)} to ${b.userName}?`)) return;
  if (settleTicket(b, outcome)) {
    saveState(); updateHeaderUI(); renderMainContent();
    showToast(`Ticket ${id} marked ${outcome}`, 'success');
  }
}

function resultRows() {
  const rows = [];
  (state.myBets || []).forEach((b, i) => {
    const open = isOpenStatus(b.status);
    const stake = Number(b.stake) || 0;
    const payout = open ? 0 : Number(b.payout) || 0;
    rows.push({
      id: b.id, kind: 'ticket', game: String(b.id).startsWith('JP') ? 'Jackpot' : 'Sportsbook',
      userName: b.userName || 'Player', userEmail: b.userEmail || 'unknown',
      stake, status: open ? 'Open' : b.status, payout, net: open ? 0 : payout - stake,
      placed: b.createdAt || '', settled: b.settledAt || '', ts: b.ts || 0, order: i,
      picks: b.picks || [], odds: b.totalOdds, possibleWin: Number(b.possibleWin) || 0
    });
  });
  (state.trades || []).filter(t => !t.demo).forEach((t, i) => {
    const open = t.status === 'Open';
    const pnl = open ? 0 : Number(t.pnl) || 0;
    rows.push({
      id: t.id, kind: 'trade', game: 'Trading',
      userName: t.userName || 'Player', userEmail: t.userEmail || 'unknown',
      stake: Number(t.stake) || 0, status: open ? 'Open' : pnl > 0 ? 'Won' : pnl < 0 ? 'Lost' : 'Void',
      payout: open ? 0 : Math.max(0, (Number(t.stake) || 0) + pnl), net: pnl,
      placed: t.openedAtFull || t.openedAt || '', settled: t.closedAtFull || t.closedAt || '', ts: t.ts || 0, order: 1000 + i,
      picks: [], tradeLabel: `${t.side} ${t.symbol} @ ${formatMarketPrice(t.entryPrice)}`
    });
  });
  rows.forEach(r => { r.won = Math.max(r.net, 0); r.lost = Math.max(-r.net, 0); });
  return rows.sort((a, b) => (b.ts - a.ts) || (a.order - b.order));
}

function setResultsFilter(k, v) { resultsFilter[k] = v; renderMainContent(); }

const statusPill = s => {
  const cls = s === 'Won' ? 'bg-emerald-500/15 text-emerald-500' : s === 'Lost' ? 'bg-red-500/15 text-red-500' : s === 'Void' ? 'bg-slate-500/20 text-slate-400' : 'bg-amber-500/15 text-amber-500';
  return `<span class="px-2 py-0.5 rounded-full text-[10px] font-black ${cls}">${s.toUpperCase()}</span>`;
};
const money = n => `${n > 0 ? '+' : n < 0 ? '−' : ''}${fmt(Math.abs(n))}`;
const netCls = n => n > 0 ? 'text-emerald-500' : n < 0 ? 'text-red-500' : 'text-slate-500';

function filterChips(key, options) {
  return options.map(o => `<button onclick="setResultsFilter('${key}','${o}')" class="px-3 py-1.5 rounded-lg text-[11px] font-black transition ${resultsFilter[key] === o ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-[#162032] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[#1d2b42]'}">${o}</button>`).join('');
}

function recentGameResultsHTML() {
  const list = Object.entries(state.finalScores || {}).map(([id, f]) => ({ id, ...f })).sort((a, b) => (b.ts || 0) - (a.ts || 0)).slice(0, 12);
  return `
    <div class="p-4 rounded-2xl bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148] space-y-2">
      <div class="font-black text-sm">⚽ Game Results (final scores)</div>
      ${list.map(f => `
        <div class="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 dark:border-[#162032] last:border-0">
          <div><strong>${esc(f.home)}</strong> vs <strong>${esc(f.away)}</strong><div class="text-[10px] text-slate-500">${esc(f.league || '')}</div></div>
          <div class="font-black text-base tabular-nums">${f.h} - ${f.a}</div>
        </div>`).join('') || `<div class="text-xs text-slate-500 py-3 text-center">No finished games recorded yet. Final scores appear here after matches end and the live feed syncs.</div>`}
    </div>`;
}

function betCardHTML(r, adminControls) {
  return `
    <div class="p-4 rounded-2xl bg-white dark:bg-[#0f1623] border ${r.status === 'Won' ? 'border-emerald-500/40' : r.status === 'Lost' ? 'border-red-500/30' : 'border-slate-200 dark:border-[#233148]'} space-y-2">
      <div class="flex items-center justify-between gap-2">
        <div class="text-xs"><span class="font-black text-blue-600 dark:text-blue-400">${r.game} • #${esc(r.id)}</span>
          ${adminControls ? `<span class="ml-1.5 font-bold">${esc(r.userName)}</span> <span class="text-[10px] text-slate-500">(${esc(r.userEmail)})</span>` : ''}</div>
        ${statusPill(r.status)}
      </div>
      ${r.kind === 'trade' ? `<div class="text-xs font-bold">${esc(r.tradeLabel)}</div>` : `
      <div class="space-y-1 text-xs">
        ${r.picks.map(p => `<div class="flex justify-between gap-2"><span>${esc(p.matchName)} — <strong>${esc(p.label)}</strong>${p.finalScore ? ` <span class="text-slate-500">(FT ${esc(p.finalScore)})</span>` : ''}</span>
          <span class="font-bold shrink-0">${p.result === 'won' ? '✅' : p.result === 'lost' ? '❌' : '⏳'} ${Number(p.odds).toFixed(2)}</span></div>`).join('')}
      </div>`}
      <div class="pt-2 border-t border-slate-200 dark:border-[#233148] grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        <div><div class="text-[10px] text-slate-500">Stake</div><div class="font-black tabular-nums">${fmt(r.stake)}</div></div>
        <div><div class="text-[10px] text-slate-500">${r.status === 'Open' ? 'Possible Win' : 'Payout'}</div><div class="font-black tabular-nums">${fmt(r.status === 'Open' ? r.possibleWin || 0 : r.payout)}</div></div>
        <div><div class="text-[10px] text-slate-500">${r.net < 0 ? 'Amount Lost' : 'Amount Won'}</div><div class="font-black tabular-nums ${netCls(r.net)}">${r.status === 'Open' ? '—' : money(r.net)}</div></div>
        <div><div class="text-[10px] text-slate-500">Placed${r.settled ? ' / Settled' : ''}</div><div class="font-bold text-[10px] leading-tight">${esc(r.placed)}${r.settled ? `<br>${esc(r.settled)}` : ''}</div></div>
      </div>
      ${adminControls && r.status === 'Open' && r.kind === 'ticket' ? `
        <div class="flex gap-2 pt-1">
          <button onclick="adminSettle('${r.id}','Won')" class="px-3 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-black">Mark Won</button>
          <button onclick="adminSettle('${r.id}','Lost')" class="px-3 py-1 rounded-lg bg-red-600 text-white text-[11px] font-black">Mark Lost</button>
          <button onclick="adminSettle('${r.id}','Void')" class="px-3 py-1 rounded-lg bg-slate-600 text-white text-[11px] font-black">Void / Refund</button>
        </div>` : ''}
    </div>`;
}

function renderResults() {
  if (!state.currentUser) {
    return `
      <div class="p-10 text-center rounded-3xl bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148] space-y-3">
        <div class="text-4xl">📋</div><h2 class="font-black text-lg">Login Required</h2>
        <p class="text-xs text-slate-500 max-w-sm mx-auto">Sign in to see your bet history, wins and losses.</p>
        <button onclick="openAuthModal()" class="px-6 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-xs">Login to Acacia Bet</button>
      </div>`;
  }
  const admin = isAdminUser();
  const viewAll = admin && resultsFilter.scope === 'all';
  let rows = resultRows();
  if (!viewAll) rows = rows.filter(r => r.userEmail === state.currentUser.email || (!admin && r.userName === state.currentUser.name));
  const scoped = rows;
  rows = rows.filter(r => (resultsFilter.game === 'All' || r.game === resultsFilter.game) && (resultsFilter.status === 'All' || r.status === resultsFilter.status));

  const settled = scoped.filter(r => r.status !== 'Open');
  const sum = k => scoped.reduce((a, r) => a + r[k], 0);
  const totStake = scoped.reduce((a, r) => a + r.stake, 0);
  const totWon = sum('won'), totLost = sum('lost'), net = totWon - totLost;
  const card = (label, val, cls = '') => `<div class="p-3 rounded-2xl bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148]"><div class="text-[10px] font-bold uppercase text-slate-500">${label}</div><div class="font-black text-base tabular-nums ${cls}">${val}</div></div>`;

  let adminBlock = '';
  if (viewAll) {
    const by = {};
    scoped.forEach(r => {
      const k = r.userEmail;
      const u = by[k] || (by[k] = { name: r.userName, email: k, bets: 0, won: 0, lost: 0, open: 0, staked: 0, amtWon: 0, amtLost: 0 });
      u.bets++; u.staked += r.stake;
      if (r.status === 'Won') u.won++; else if (r.status === 'Lost') u.lost++; else if (r.status === 'Open') u.open++;
      u.amtWon += r.won; u.amtLost += r.lost;
    });
    const users = Object.values(by).sort((a, b) => b.staked - a.staked);
    const houseNet = -net; // what bettors lose, the house gains
    adminBlock = `
      <div class="p-4 rounded-2xl bg-white dark:bg-[#0f1623] border border-amber-500/40 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div><div class="text-[10px] font-black uppercase tracking-widest text-amber-500">Admin • All Bettors</div><h3 class="font-black text-base">Win / Loss by Bettor</h3></div>
          <button onclick="exportResultsCSV()" class="px-3 py-1.5 rounded-lg bg-slate-800 text-white text-[11px] font-black">⬇ Export CSV</button>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
          ${card('Total Bets', scoped.length)}
          ${card('Total Staked', fmt(totStake))}
          ${card('Total Won by Bettors', fmt(totWon), 'text-emerald-500')}
          ${card('Total Lost by Bettors', fmt(totLost), 'text-red-500')}
        </div>
        <div class="p-3 rounded-xl ${houseNet >= 0 ? 'bg-emerald-500/10' : 'bg-red-500/10'} text-xs font-black">House result (settled bets): <span class="${netCls(houseNet)}">${money(houseNet)}</span></div>
        <div class="overflow-x-auto">
          <table class="w-full text-xs text-left border-collapse">
            <thead><tr class="border-b border-slate-200 dark:border-[#233148] text-slate-500">
              <th class="py-2 pr-3">Bettor</th><th class="py-2 pr-3">Bets</th><th class="py-2 pr-3">W / L / Open</th><th class="py-2 pr-3">Staked</th><th class="py-2 pr-3">Amount Won</th><th class="py-2 pr-3">Amount Lost</th><th class="py-2">Net</th>
            </tr></thead>
            <tbody>${users.map(u => `
              <tr class="border-b border-slate-100 dark:border-[#162032]">
                <td class="py-2 pr-3"><div class="font-bold">${esc(u.name)}</div><div class="text-[10px] text-slate-500">${esc(u.email)}</div></td>
                <td class="py-2 pr-3 font-bold">${u.bets}</td>
                <td class="py-2 pr-3">${u.won} / ${u.lost} / ${u.open}</td>
                <td class="py-2 pr-3 font-bold tabular-nums">${fmt(u.staked)}</td>
                <td class="py-2 pr-3 font-black text-emerald-500 tabular-nums">${fmt(u.amtWon)}</td>
                <td class="py-2 pr-3 font-black text-red-500 tabular-nums">${fmt(u.amtLost)}</td>
                <td class="py-2 font-black tabular-nums ${netCls(u.amtWon - u.amtLost)}">${money(u.amtWon - u.amtLost)}</td>
              </tr>`).join('') || `<tr><td colspan="7" class="py-4 text-center text-slate-500">No bets yet.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>`;
  }

  return `
    <div class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="font-black text-lg">📋 ${viewAll ? 'All Results (Admin)' : 'My Results & Bet History'}</h2>
        ${admin ? `<div class="flex gap-1">${['mine', 'all'].map(s => `<button onclick="setResultsFilter('scope','${s}')" class="px-3 py-1.5 rounded-lg text-[11px] font-black ${resultsFilter.scope === s ? 'bg-amber-500 text-slate-900' : 'bg-slate-100 dark:bg-[#162032]'}">${s === 'all' ? 'All bettors' : 'My bets'}</button>`).join('')}</div>` : ''}
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
        ${card('Bets Placed', scoped.length)}
        ${card('Won / Lost', `${scoped.filter(r => r.status === 'Won').length} / ${scoped.filter(r => r.status === 'Lost').length}`)}
        ${card('Total Won', fmt(totWon), 'text-emerald-500')}
        ${card('Total Lost', fmt(totLost), 'text-red-500')}
      </div>
      <div class="p-3 rounded-xl bg-slate-100 dark:bg-[#162032] text-xs font-black flex justify-between"><span>Net result (${settled.length} settled)</span><span class="${netCls(net)}">${money(net)}</span></div>

      ${adminBlock}

      <div class="flex flex-wrap gap-1.5">
        ${filterChips('game', ['All', 'Sportsbook', 'Jackpot', 'Trading'])}
        <span class="w-px bg-slate-300 dark:bg-[#233148] mx-1"></span>
        ${filterChips('status', ['All', 'Open', 'Won', 'Lost', 'Void'])}
      </div>

      <div class="space-y-3">
        ${rows.map(r => betCardHTML(r, viewAll)).join('') || `<div class="p-8 text-center rounded-2xl bg-white dark:bg-[#0f1623] border border-slate-200 dark:border-[#233148] text-xs text-slate-500">No bets match this filter yet.</div>`}
      </div>

      ${recentGameResultsHTML()}
    </div>`;
}

function exportResultsCSV() {
  if (!isAdminUser()) return;
  const head = ['Date placed', 'Date settled', 'Bettor', 'Phone/Email', 'Game', 'Ticket', 'Stake', 'Status', 'Payout', 'Amount won', 'Amount lost'];
  const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [head.join(',')].concat(resultRows().map(r => [r.placed, r.settled, r.userName, r.userEmail, r.game, r.id, r.stake, r.status, r.payout, r.won, r.lost].map(q).join(',')));
  const blob = new Blob([lines.join('\n')], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `acacia-bet-results-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function renderMainContent() {
  const c = document.getElementById('mainContent');
  if (activeView === 'sportsbook') c.innerHTML = renderSportsbook(false);
  else if (activeView === 'live') c.innerHTML = renderSportsbook(true);
  else if (activeView === 'trading') { c.innerHTML = renderTrading(); requestAnimationFrame(bindTradeChart); }
  else if (activeView === 'calendar') c.innerHTML = renderCalendar();
  else if (activeView === 'aviator') c.innerHTML = renderAviator();
  else if (activeView === 'jackpots') c.innerHTML = renderJackpots();
  else if (activeView === 'promos') c.innerHTML = renderPromotions();
  else if (activeView === 'mybets') c.innerHTML = renderMyBets();
  else if (activeView === 'results') c.innerHTML = renderResults();
  else if (activeView === 'analytics') { c.innerHTML = renderAnalytics(); setTimeout(renderAnalyticsCharts, 40); }
  else if (activeView === 'settings') c.innerHTML = renderSettings();
}

function startLiveLoop() {
  // Refresh real live fixtures & FX every 60 seconds
  setInterval(() => {
    fetchLiveData();
    fetchLiveFX();
  }, 60000);
  // Tick simulated trading prices every second
  setInterval(tickTradingMarkets, 1000);
}

window.addEventListener('DOMContentLoaded', () => {
  applyAppearance();
  updateHeaderUI();
  renderBetSlip();
  renderMainContent();
  settleOpenTickets();
  fetchLiveFX();
  fetchLiveData();
  startLiveLoop();

  // Hidden Admin Shortcut: Ctrl + Shift + A
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'a') {
      e.preventDefault();
      openAdminLoginModal();
    }
  });

  // Hidden Admin Gesture: Click Acacia Bet logo 5 times quickly
  const logoBtn = document.querySelector('header button[onclick="switchView(\'sportsbook\')"]');
  if (logoBtn) {
    logoBtn.addEventListener('click', () => {
      logoTapCount++;
      clearTimeout(logoTapTimer);
      logoTapTimer = setTimeout(() => { logoTapCount = 0; }, 1800);
      if (logoTapCount >= 5) {
        logoTapCount = 0;
        openAdminLoginModal();
      }
    });
  }
});

// Let the Supabase module reach the app's state and helpers
window.state = state;
window.saveState = saveState;
window.updateHeaderUI = updateHeaderUI;
window.renderMainContent = renderMainContent;
window.addEventListener('DOMContentLoaded', () => setAuthTab('login'));
