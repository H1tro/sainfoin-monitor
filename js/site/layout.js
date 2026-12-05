// Общая шапка и подвал публичных страниц. Одна разметка на 10 страниц вместо копий,
// без сборки и без fetch, чтобы сайт открывался и с file://.
const SiteLayout = (() => {
  const NAV_LINKS = [
    { href: 'product.html', label: 'Продукт' },
    { href: 'technology.html', label: 'AI-технологии' },
    { href: 'how-it-works.html', label: 'Как работает' },
    { href: 'farmers.html', label: 'Фермерам' },
    { href: 'beekeepers.html', label: 'Пасечникам' },
    { href: 'research.html', label: 'Исследование' },
    { href: 'pricing.html', label: 'Цены' },
  ];

  const FOOTER_COLUMNS = [
    { title: 'Продукт', links: [
      { href: 'product.html', label: 'Модули платформы' },
      { href: 'technology.html', label: 'AI-технологии' },
      { href: 'how-it-works.html', label: 'Как работает' },
      { href: 'pricing.html', label: 'Цены' },
      { href: 'app.html#overview', label: 'Демо-кабинет' },
    ] },
    { title: 'Решения', links: [
      { href: 'farmers.html', label: 'Фермерам' },
      { href: 'beekeepers.html', label: 'Пасечникам' },
      { href: 'research.html', label: 'Исследовательским организациям' },
    ] },
    { title: 'Компания', links: [
      { href: 'about.html', label: 'О нас' },
      { href: 'research.html#sources', label: 'Источники' },
      { href: 'contact.html', label: 'Контакты и заявка' },
    ] },
  ];

  function getCurrentPage() {
    const fileName = window.location.pathname.split('/').pop();
    return fileName === '' ? 'index.html' : fileName;
  }

  function renderNavLink({ href, label }, currentPage) {
    const current = href === currentPage ? ' aria-current="page"' : '';
    return `<a href="${href}"${current}>${label}</a>`;
  }

  function renderHeader(header) {
    const currentPage = getCurrentPage();
    header.innerHTML = `
      <div class="container site-header-inner">
        <a class="logo" href="index.html">
          <img src="img/logo.svg" alt="">
          <span>Sainfoin AI<small>Аналитика опыления и семян</small></span>
        </a>
        <button class="menu-button" type="button" aria-expanded="false"
                aria-controls="site-nav">Меню</button>
        <nav class="site-nav" id="site-nav" aria-label="Основная навигация">
          ${NAV_LINKS.map((link) => renderNavLink(link, currentPage)).join('')}
        </nav>
        <div class="site-actions">
          <a class="button button-ghost" href="app.html#overview">Открыть демо</a>
          <a class="button button-primary" href="contact.html">Заявка на пилот</a>
        </div>
      </div>`;
    bindMobileMenu(header);
  }

  function bindMobileMenu(header) {
    const menuButton = header.querySelector('.menu-button');
    const setOpen = (isOpen) => {
      header.classList.toggle('is-open', isOpen);
      menuButton.setAttribute('aria-expanded', String(isOpen));
      menuButton.textContent = isOpen ? 'Закрыть' : 'Меню';
    };
    menuButton.addEventListener('click', () => setOpen(!header.classList.contains('is-open')));
    header.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => setOpen(false)));
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    });
  }

  function renderFooterColumn({ title, links }) {
    const items = links.map(({ href, label }) => `<li><a href="${href}">${label}</a></li>`);
    return `<div><h3>${title}</h3><ul>${items.join('')}</ul></div>`;
  }

  function renderFooter(footer) {
    footer.innerHTML = `
      <div class="container">
        <div class="footer-grid">
          <div>
            <span class="logo-plate"><img src="img/logo.svg" alt="" width="36" height="36"></span>
            <p><strong class="footer-brand">Sainfoin AI</strong> — аналитика опыления и
              семеноводства эспарцета. Мёд — пасечнику, семена — фермеру, данные — всем.</p>
            <p>Основатель и автор идеи — Бакытов Адильхан.<br>
              Продукт и техническая часть — Суйумбеков Амантай.</p>
          </div>
          ${FOOTER_COLUMNS.map(renderFooterColumn).join('')}
        </div>
        <p class="footer-bottom">Прототип. Полевых данных пока нет: первый пилот — цветение
          эспарцета 2027 года. Все цифры на сайте помечены: измерено, демо, оценка, модель
          или гипотеза.</p>
      </div>`;
  }

  function init() {
    const header = document.querySelector('[data-site-header]');
    const footer = document.querySelector('[data-site-footer]');
    if (header) {
      renderHeader(header);
    }
    if (footer) {
      renderFooter(footer);
    }
  }

  return { init };
})();

document.addEventListener('DOMContentLoaded', SiteLayout.init);
