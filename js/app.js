// App initialization, routing, global utilities

// ===== Utility functions (global) =====
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function showToast(message, duration = 2000) {
  let toast = document.querySelector('.toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), duration);
}

function showConfirm(title, message, onConfirm) {
  const overlay = document.createElement('div');
  overlay.className = 'dialog-overlay';
  overlay.innerHTML = `
    <div class="dialog">
      <h3>${escapeHtml(title)}</h3>
      <p>${escapeHtml(message)}</p>
      <div class="dialog-actions">
        <button class="btn btn-secondary btn-sm cancel-btn">Cancel</button>
        <button class="btn btn-danger btn-sm confirm-btn">Delete</button>
      </div>
    </div>
  `;

  overlay.querySelector('.cancel-btn').addEventListener('click', () => overlay.remove());
  overlay.querySelector('.confirm-btn').addEventListener('click', () => {
    overlay.remove();
    onConfirm();
  });
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) overlay.remove();
  });

  document.body.appendChild(overlay);
}

// ===== View Routing =====
const App = (() => {
  const VIEW_CONFIG = {
    today:   { title: 'Today',   render: () => Checklist.render() },
    history: { title: 'History', render: () => History.render() },
    manage:  { title: 'Manage',  render: () => Habits.render() },
    about:   { title: 'About',   render: () => {} },
  };

  let currentView = null;

  function switchView(viewName) {
    const config = VIEW_CONFIG[viewName];
    if (!config) return switchView('today');

    const viewTitle = document.getElementById('view-title');
    const navTabs = document.querySelectorAll('.nav-tab');

    // Hide all views
    Object.keys(VIEW_CONFIG).forEach(name => {
      document.getElementById('view-' + name).classList.remove('active');
    });

    // Show target
    document.getElementById('view-' + viewName).classList.add('active');
    viewTitle.textContent = config.title;

    // Update nav
    navTabs.forEach(tab => {
      tab.classList.toggle('active', tab.dataset.view === viewName);
    });

    currentView = viewName;
    config.render();
  }

  function handleRoute() {
    const hash = location.hash.replace('#', '') || 'today';
    switchView(hash);
  }

  // ===== About page: Export / Import =====
  function initAbout() {
    document.getElementById('btn-export').addEventListener('click', async () => {
      const data = await DB.exportData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `habits-backup-${DB.todayDate()}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 100);
      showToast('Data exported');
    });

    document.getElementById('btn-import').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;

      try {
        const text = await file.text();
        const data = JSON.parse(text);
        await DB.importData(data);
        showToast('Data imported successfully');
        // Re-render current view
        handleRoute();
      } catch (err) {
        showToast('Import failed: ' + err.message);
      }

      // Reset file input
      e.target.value = '';
    });
  }

  // ===== Init =====
  async function init() {
    await DB.initDB();

    Habits.init();
    History.init();
    initAbout();

    window.addEventListener('hashchange', handleRoute);
    handleRoute();
  }

  return { init };
})();

// Boot
document.addEventListener('DOMContentLoaded', () => App.init());
