// До редизайна разделы жили во вкладках главной (index.html#field и т.п.). Старые ссылки
// из презентаций и README ведут теперь в соответствующие разделы приложения.
(() => {
  const LEGACY_ROUTES = {
    field: 'monitoring',
    simulation: 'simulation',
    vision: 'vision',
    calculator: 'economics',
    budget: 'budget',
    sources: 'sources',
  };
  const route = LEGACY_ROUTES[window.location.hash.slice(1)];
  if (route) {
    window.location.replace(`app.html#${route}`);
  }
})();
