(() => {
  const storageKey = 'mim-theme';
  const root = document.documentElement;

  function getSavedTheme() {
    try {
      return localStorage.getItem(storageKey) === 'light' ? 'light' : 'dark';
    } catch (error) {
      console.error('Unable to load the saved theme preference.', error);
      return 'dark';
    }
  }

  function applyTheme(theme, save = false) {
    const isLight = theme === 'light';
    root.dataset.theme = isLight ? 'light' : 'dark';
    const themeColor = document.querySelector('meta[name="theme-color"]');
    const toggle = document.getElementById('themeToggle');

    if (themeColor) themeColor.setAttribute('content', isLight ? '#f8fafc' : '#0f172a');
    if (toggle) {
      toggle.setAttribute('aria-pressed', String(isLight));
      toggle.setAttribute('aria-label', `Switch to ${isLight ? 'dark' : 'light'} theme`);
      toggle.querySelector('.theme-toggle-label').textContent = isLight ? 'Dark theme' : 'Light theme';
      toggle.querySelector('.theme-toggle-icon').textContent = isLight ? '🌙' : '☀️';
    }

    if (save) {
      try {
        localStorage.setItem(storageKey, root.dataset.theme);
      } catch (error) {
        console.error('Unable to save the theme preference.', error);
      }
    }
  }

  applyTheme(getSavedTheme());

  document.addEventListener('DOMContentLoaded', () => {
    const toggle = document.getElementById('themeToggle');
    if (!toggle) return;

    toggle.addEventListener('click', () => {
      applyTheme(root.dataset.theme === 'dark' ? 'light' : 'dark', true);
    });
  });
})();
