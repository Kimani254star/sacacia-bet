/* Removes the old hard-coded sample fixtures, odds and snapshot prices (they are out of date) so only live data is shown.
   Live sports come from flashscore-feed.js, live prices from paper-trading.js. */
(function () {
  function clean() {
    document.querySelectorAll('.match, .fixture, .live-card, .fixture-skel, .snap-row, .mt-row, .market-row, .snapshot-card').forEach(n => n.remove());
    document.querySelectorAll('.odds-btn, .odd-btn, .trade-btn').forEach(n => n.remove());
    document.querySelectorAll('[data-odds], .odds-row, .live-odds, #marketTable, #matches, #liveCard, #liveMatches, #fixtures').forEach(n => { if (n) n.replaceChildren(); });
    document.querySelectorAll('#accountName').forEach(n => { const m = document.getElementById('accountMenu'); if (!m || m.style.display === 'none') n.textContent = 'Guest'; });
    /* old banners that mention out-of-date snapshots or fixtures get a plain demo notice */
    document.querySelectorAll('.demo-banner').forEach(n => {
      if (/snapshot|fixture|live-priced|not connected/i.test(n.textContent)) {
        n.textContent = document.body.className.indexOf('page-trading') >= 0
          ? 'DEMO TRADING — virtual money only · no real orders or funds'
          : 'DEMO PLATFORM — virtual money only · no real wagers, deposits or payouts';
      }
    });
    document.querySelectorAll('.eyebrow').forEach(n => { if (/snapshot/i.test(n.textContent)) n.innerHTML = '<span class="live-pip"></span> Live prices · demo trading'; });
    document.querySelectorAll('.hero-sub').forEach(n => { n.innerHTML = n.innerHTML.replace(/real snapshot data/gi, 'live price data'); });
    document.querySelectorAll('.wallet-balance, #walletBalance, #availableBalance').forEach(n => n.textContent = 'KES 0.00');
    document.querySelectorAll('button').forEach(btn => {
      if (/deposit|withdraw/i.test(btn.textContent || '')) { btn.disabled = true; btn.title = 'Disabled: no payment provider is connected'; }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', clean, { once: true });
  else clean();
})();
