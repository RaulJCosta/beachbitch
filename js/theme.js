/* Shared, dark-by-default theme. Runs before the stylesheet to avoid a bright flash. */
(function () {
  'use strict';
  const root = document.documentElement;
  const storageKey = 'little-difference-theme';
  const valid = value => value === 'dark' || value === 'light';
  let preferred = null;
  let requested = null;
  try { preferred = window.localStorage.getItem(storageKey); } catch (_) {}
  try { requested = new URLSearchParams(window.location.search).get('theme'); } catch (_) {}
  let theme = valid(requested) ? requested : valid(preferred) ? preferred : 'dark';

  const sun = '<svg class="theme-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="3.8"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.5 1.5m11.2 11.2 1.5 1.5m0-14.2-1.5 1.5M6.4 17.6l-1.5 1.5"/></svg>';
  const moon = '<svg class="theme-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.7 14.2A8.8 8.8 0 0 1 9.8 3.3a8.8 8.8 0 1 0 10.9 10.9Z"/></svg>';

  function updateControls() {
    const target = theme === 'dark' ? 'light' : 'dark';
    document.querySelectorAll('[data-theme-toggle]').forEach(button => {
      button.innerHTML = (target === 'light' ? sun : moon) + `<span class="theme-label">${target === 'light' ? 'Light' : 'Dark'} mode</span>`;
      button.setAttribute('aria-label', `Switch to ${target} mode`);
      button.setAttribute('title', `Switch to ${target} mode`);
    });
    // The query parameter also carries the choice between file:// pages,
    // where some browsers give each local file a separate storage area.
    document.querySelectorAll('a[href]').forEach(link => {
      const href = link.getAttribute('href');
      if (!/^(?:index|credits)\.html(?:[?#]|$)/.test(href)) return;
      const [beforeHash, hash = ''] = href.split('#');
      const [page, search = ''] = beforeHash.split('?');
      const params = new URLSearchParams(search);
      params.set('theme', theme);
      link.setAttribute('href', page + '?' + params.toString() + (hash ? '#' + hash : ''));
    });
  }

  function apply(next, remember, updateAddress) {
    theme = valid(next) ? next : 'dark';
    root.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#171b2a' : '#6654ca');
    if (remember) {
      try { window.localStorage.setItem(storageKey, theme); } catch (_) {}
    }
    if (updateAddress) {
      try {
        const address = new URL(window.location.href);
        address.searchParams.set('theme', theme);
        window.history.replaceState(null, '', address.href);
      } catch (_) {}
    }
    updateControls();
  }

  apply(theme, false, false);
  function initialize() {
    updateControls();
    document.querySelectorAll('[data-theme-toggle]').forEach(button => {
      button.addEventListener('click', () => apply(theme === 'dark' ? 'light' : 'dark', true, true));
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, { once: true });
  else initialize();
  window.addEventListener('storage', event => {
    if (event.key === storageKey && valid(event.newValue)) apply(event.newValue, false, true);
  });
})();
