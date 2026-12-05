// Разделы приложения по хэшу (#overview, #monitoring …): так работают прямые ссылки,
// кнопка «назад» и запуск двойным кликом через file://.
const AppRouter = (() => {
  const DEFAULT_ROUTE = 'overview';
  // Старые адреса прототипа (вкладки на index.html) ведут в новые разделы.
  const LEGACY_ROUTES = { home: 'overview', field: 'monitoring', calculator: 'economics' };
  const listeners = [];

  function getRouteNames() {
    return [...document.querySelectorAll('[data-panel]')].map((panel) => panel.dataset.panel);
  }

  function resolveRoute(rawRoute) {
    const route = LEGACY_ROUTES[rawRoute] || rawRoute;
    return getRouteNames().includes(route) ? route : DEFAULT_ROUTE;
  }

  function show(rawRoute) {
    const route = resolveRoute(rawRoute);
    let title = '';
    document.querySelectorAll('[data-panel]').forEach((panel) => {
      const isActive = panel.dataset.panel === route;
      panel.hidden = !isActive;
      if (isActive) {
        title = panel.dataset.title;
      }
    });
    document.querySelectorAll('[data-route]').forEach((link) => {
      const isCurrent = link.dataset.route === route;
      if (isCurrent) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    });
    document.getElementById('app-title').textContent = title;
    document.title = `${title} — Sainfoin AI`;
    if (window.location.hash !== `#${route}`) {
      history.replaceState(null, '', `#${route}`);
    }
    document.body.classList.remove('is-nav-open');
    listeners.forEach((listener) => listener(route));
  }

  /** Перейти в раздел и, если нужно, прокрутить к элементу. */
  function go(route, scrollTargetId) {
    show(route);
    const target = scrollTargetId && document.getElementById(scrollTargetId);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0 });
    }
  }

  function onChange(listener) {
    listeners.push(listener);
  }

  function bindNavigationToggle() {
    const toggle = document.getElementById('nav-toggle');
    toggle.addEventListener('click', () => {
      const isOpen = document.body.classList.toggle('is-nav-open');
      toggle.setAttribute('aria-expanded', String(isOpen));
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        document.body.classList.remove('is-nav-open');
      }
    });
  }

  function init() {
    document.querySelectorAll('[data-go]').forEach((button) => {
      button.addEventListener('click', () => go(button.dataset.go, button.dataset.scroll));
    });
    window.addEventListener('hashchange', () => go(window.location.hash.slice(1)));
    bindNavigationToggle();
    show(window.location.hash.slice(1));
  }

  return { init, go, onChange };
})();
