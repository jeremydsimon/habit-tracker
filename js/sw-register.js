// Service Worker registration with update support
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js')
      .then(reg => {
        console.log('SW registered:', reg.scope);

        // Check for updates immediately, then periodically
        reg.update();
        setInterval(() => reg.update(), 60 * 60 * 1000);

        // When a new SW is waiting, activate it and reload
        function promptUpdate() {
          if (reg.waiting) {
            reg.waiting.postMessage({ type: 'SKIP_WAITING' });
          }
        }

        if (reg.waiting) promptUpdate();
        reg.addEventListener('updatefound', () => {
          const newWorker = reg.installing;
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              promptUpdate();
            }
          });
        });
      })
      .catch(err => {
        console.warn('SW registration failed:', err);
      });
  });

  // Reload when the new SW takes over
  let refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!refreshing) {
      refreshing = true;
      location.reload();
    }
  });
}
