/* acacia-sync.js - keeps one signed-in user's app data in the shared Supabase project (table app_data).
   Money fields are deliberately NOT synced: a browser must never be the source of truth for balances. */
(function (w) {
  'use strict';
  var URL_ = 'https://dvyboakfwecqnjqjczur.supabase.co';
  var KEY_ = 'sb_publishable__bL-cHZPo4AejqQXtf0HTg_x5TjXPDe';
  var cfg = null, uid = null, getToken = null, busy = null, timer = 0;

  function canon(v) {
    if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ':' + canon(v[k]); }).join(',') + '}';
    return String(JSON.stringify(v));
  }
  function ownerKey() { return 'acsync_owner_' + cfg.app; }
  function baseKey() { return 'acsync_base_' + cfg.app; }
  function readBase() { try { return JSON.parse(localStorage.getItem(baseKey())); } catch (e) { return null; } }

  async function run(apply) {
    var token = await getToken();
    var head = { apikey: KEY_, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
    var r = await fetch(URL_ + '/rest/v1/app_data?select=data&app=eq.' + cfg.app + '&user_id=eq.' + uid, { headers: head });
    if (!r.ok) throw new Error('read ' + r.status);
    var rows = await r.json(), remote = (rows[0] && rows[0].data) || {};
    var local = cfg.read(), base = readBase(), merged = Object.assign({}, remote);
    Object.keys(local).forEach(function (k) {
      var takeRemote = k in remote && (!base || canon(local[k]) === canon(base[k]));
      if (!takeRemote) merged[k] = local[k];
    });
    if (!rows[0] || canon(merged) !== canon(remote)) {
      var p = await fetch(URL_ + '/rest/v1/app_data', { method: 'POST', keepalive: canon(merged).length < 60000,
        headers: Object.assign({ Prefer: 'resolution=merge-duplicates,return=minimal' }, head),
        body: JSON.stringify({ user_id: uid, app: cfg.app, data: merged, updated_at: new Date().toISOString() }) });
      if (!p.ok) throw new Error('write ' + p.status);
    }
    var differs = canon(Object.assign({}, local, merged)) !== canon(local);
    var next = Object.assign({}, base || {});
    Object.keys(merged).forEach(function (k) { if (apply || canon(local[k]) === canon(merged[k])) next[k] = merged[k]; });
    if (apply && differs) cfg.write(merged);
    localStorage.setItem(baseKey(), JSON.stringify(next));
    return apply && differs;
  }
  /* apply=true pulls the cloud copy into this device (and reloads); apply=false only uploads */
  async function sync(apply) {
    if (!uid) return false;
    while (busy) await busy;
    var done;
    busy = new Promise(function (res) { done = res; });
    try {
      if (await run(apply)) location.reload();
      return true;
    } catch (e) { console.warn('Sync failed:', e.message); return false; }
    finally { busy = null; done(); }
  }
  function forget() { cfg.clear(); localStorage.removeItem(baseKey()); localStorage.removeItem(ownerKey()); }

  async function start(userId, tokenFn) {
    if (uid === userId) return;
    var owner = localStorage.getItem(ownerKey()), switched = !!owner && owner !== userId;
    if (switched) {                  // never mix one person's data into another's
      forget(); localStorage.setItem(ownerKey(), userId); location.reload(); return;
    }
    uid = userId; getToken = tokenFn;
    localStorage.setItem(ownerKey(), userId);
    await sync(true);
    clearInterval(timer); timer = setInterval(function () { sync(false); }, 10000);
  }
  async function signOut() {
    if (!uid) return true;
    if (!(await sync(false)) && !confirm('Your latest changes could not be saved. Log out anyway?')) return false;
    clearInterval(timer); uid = null; forget();
    return true;
  }
  document.addEventListener('visibilitychange', function () { sync(!document.hidden); });
  w.addEventListener('online', function () { sync(false); });

  w.AcaciaSync = { init: function (c) { cfg = c; }, start: start, signOut: signOut, sync: sync, URL: URL_, KEY: KEY_ };
})(window);
