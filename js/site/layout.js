// Общая шапка и подвал публичных страниц. Одна разметка на все страницы вместо копий,
// без сборки и без fetch, чтобы сайт открывался и с file://.
const SiteLayout = (() => {
  const NAV_LINKS = [
    { href: 'product.html', label: 'Платформа' },
    { href: 'technology.html', label: 'AI-технологии' },
    { href: 'research.html', label: 'Исследование' },
  ];
  const SOLUTION_LINKS = [
    { href: 'farmers.html', label: 'Фермерам', hint: 'Окупятся ли ульи у семенного участка' },
    { href: 'beekeepers.html', label: 'Пасечникам', hint: 'Стоянки и данные о пользе пчёл' },
    { href: 'research.html', label: 'Исследователям', hint: 'Единый протокол и данные' },
  ];
  const PRICING_LINK = { href: 'pricing.html', label: 'Цены' };
  // Порог прокрутки, после которого у шапки появляется нижняя линия.
  const SCROLLED_OFFSET_PX = 8;

  const FOOTER_COLUMNS = [
    { title: 'Продукт', links: [
      { href: 'product.html', label: 'Платформа' },
      { href: 'technology.html', label: 'AI-технологии' },
      { href: 'how-it-works.html', label: 'Как работает' },
      { href: 'pricing.html', label: 'Цены' },
      { href: 'app.html#overview', label: 'Демо-кабинет' },
    ] },
    { title: 'Решения', links: SOLUTION_LINKS },
    { title: 'Исследование', links: [
      { href: 'research.html', label: 'Гипотеза и методика' },
      { href: 'research.html#sources', label: 'Источники' },
      { href: 'research.html#limits', label: 'Ограничения' },
    ] },
    { title: 'Компания', links: [
      { href: 'about.html', label: 'О нас' },
      { href: 'contact.html', label: 'Контакты' },
      { href: 'privacy.html', label: 'Конфиденциальность' },
      { href: 'https://github.com/H1tro/sainfoin-monitor', label: 'GitHub', isExternal: true },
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

  function renderSolutionsMenu() {
    const items = SOLUTION_LINKS.map(({ href, label, hint }) =>
      `<a href="${href}">${label}<small>${hint}</small></a>`).join('');
    return `<div class="nav-group">
      <button type="button" aria-expanded="false" aria-controls="nav-solutions">Решения</button>
      <div class="nav-menu" id="nav-solutions">${items}</div>
    </div>`;
  }

  function renderHeader(header) {
    const currentPage = getCurrentPage();
    header.innerHTML = `
      <div class="container site-header-inner">
        <a class="logo" href="index.html"><img src="img/logo.svg" alt="">SAINFOIN AI</a>
        <button class="menu-button" type="button" aria-expanded="false"
                aria-controls="site-nav">Меню</button>
        <nav class="site-nav" id="site-nav" aria-label="Основная навигация">
          ${NAV_LINKS.map((link) => renderNavLink(link, currentPage)).join('')}
          ${renderSolutionsMenu()}
          ${renderNavLink(PRICING_LINK, currentPage)}
        </nav>
        <div class="site-actions">
          <a class="link-quiet" href="app.html#overview">Войти в демо</a>
          <a class="button button-primary" href="contact.html">Начать</a>
        </div>
      </div>`;
    bindMobileMenu(header);
    bindSolutionsMenu(header);
    bindScrollState(header);
  }

  function bindMobileMenu(header) {
    const menuButton = header.querySelector('.menu-button');
    const setOpen = (isOpen) => {
      header.classList.toggle('is-open', isOpen);
      menuButton.setAttribute('aria-expanded', String(isOpen));
      menuButton.textContent = isOpen ? 'Закрыть' : 'Меню';
    };
    menuButton.addEventListener('click', () => setOpen(!header.classList.contains('is-open')));
    header.querySelectorAll('a').forEach((link) =>
      link.addEventListener('click', () => setOpen(false)));
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    });
  }

  // Меню «Решения» открывается по клику и по наведению, закрывается кликом мимо и по Esc.
  function bindSolutionsMenu(header) {
    const group = header.querySelector('.nav-group');
    const button = group.querySelector('button');
    const setOpen = (isOpen) => {
      group.classList.toggle('is-open', isOpen);
      button.setAttribute('aria-expanded', String(isOpen));
    };
    button.addEventListener('click', () => setOpen(!group.classList.contains('is-open')));
    group.addEventListener('mouseenter', () => setOpen(true));
    group.addEventListener('mouseleave', () => setOpen(false));
    document.addEventListener('click', (event) => {
      if (!group.contains(event.target)) {
        setOpen(false);
      }
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    });
  }

  function bindScrollState(header) {
    const update = () => header.classList.toggle('is-scrolled', window.scrollY > SCROLLED_OFFSET_PX);
    window.addEventListener('scroll', update, { passive: true });
    update();
  }

  function renderFooterLink({ href, label, isExternal }) {
    const externalAttributes = isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `<li><a href="${href}"${externalAttributes}>${label}</a></li>`;
  }

  function renderFooterColumn({ title, links }) {
    return `<div><h3>${title}</h3><ul>${links.map(renderFooterLink).join('')}</ul></div>`;
  }

  function renderFooter(footer) {
    footer.innerHTML = `
      <div class="container">
        <div class="footer-grid">
          <div>
            <a class="logo" href="index.html"><img src="img/logo.svg" alt="">SAINFOIN AI</a>
            <p>Аналитика опыления и семеноводства эспарцета.<br>
              Мёд — пасечнику, семена — фермеру, данные — всем.</p>
          </div>
          ${FOOTER_COLUMNS.map(renderFooterColumn).join('')}
        </div>
        <div class="footer-bottom">
          <span>Прототип. Полевых данных пока нет: первый пилот — цветение эспарцета 2027 года.</span>
          <span>Бакытов Адильхан · Суйумбеков Амантай</span>
        </div>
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
