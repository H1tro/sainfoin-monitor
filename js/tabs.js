// Переключение вкладок. Активная вкладка хранится в адресе (#field и т.п.),
// чтобы на презентации можно было открыть нужный раздел ссылкой.
const Tabs = (() => {
  const DEFAULT_TAB = 'home';

  function getTabNames() {
    return [...document.querySelectorAll('[data-panel]')].map((panel) => panel.dataset.panel);
  }

  function showTab(tabName) {
    const isKnownTab = getTabNames().includes(tabName);
    const activeTab = isKnownTab ? tabName : DEFAULT_TAB;

    document.querySelectorAll('[data-panel]').forEach((panel) => {
      panel.hidden = panel.dataset.panel !== activeTab;
    });
    document.querySelectorAll('[data-tab]').forEach((tab) => {
      tab.setAttribute('aria-selected', String(tab.dataset.tab === activeTab));
    });
    if (window.location.hash !== `#${activeTab}`) {
      history.replaceState(null, '', `#${activeTab}`);
    }
  }

  function scrollToElement(elementId) {
    const target = document.getElementById(elementId);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function init() {
    document.querySelectorAll('[data-tab]').forEach((tab) => {
      tab.addEventListener('click', () => {
        showTab(tab.dataset.tab);
        window.scrollTo({ top: 0 });
      });
    });
    document.querySelectorAll('[data-go]').forEach((button) => {
      button.addEventListener('click', () => {
        showTab(button.dataset.go);
        scrollToElement(button.dataset.scroll);
      });
    });
    window.addEventListener('hashchange', () => showTab(window.location.hash.slice(1)));
    showTab(window.location.hash.slice(1));
  }

  return { init };
})();
