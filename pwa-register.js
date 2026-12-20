/* Registers the service worker and powers the "Install app" button. */
(function () {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(err => console.warn('Offline install unavailable', err));
    });
  }

  let deferred = null;
  const standalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const btns = () => document.querySelectorAll('[data-install-btn]');
  const setVisible = v => btns().forEach(b => b.classList.toggle('hidden', !v));

  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; setVisible(true); });
  window.addEventListener('appinstalled', () => { deferred = null; setVisible(false); if (window.showToast) showToast('Acacia Bet installed!', 'success'); });
  window.addEventListener('DOMContentLoaded', () => {
    if (standalone()) return setVisible(false);
    if (isIOS) setVisible(true); // iOS has no install prompt, so we show the Share → Add to Home Screen tip
  });

  window.installAcaciaApp = async function () {
    if (deferred) {
      deferred.prompt();
      await deferred.userChoice.catch(() => {});
      deferred = null;
      setVisible(false);
    } else if (isIOS) {
      if (window.showToast) showToast('On iPhone: tap Share, then "Add to Home Screen".', 'info');
    } else if (window.showToast) {
      showToast('Use your browser menu → Install app / Add to Home screen.', 'info');
    }
  };
})();
