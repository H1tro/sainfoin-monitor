// Спокойные эффекты публичных страниц: появление блоков при прокрутке, запасной фон
// для фото, которых ещё нет в img/, переключатель вкладок в превью продукта.
const SiteEffects = (() => {
  const REVEAL_THRESHOLD = 0.15;

  function revealOnScroll() {
    const targets = document.querySelectorAll('.reveal, .reveal-image');
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      targets.forEach((target) => target.classList.add('is-visible'));
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.filter(({ isIntersecting }) => isIntersecting).forEach(({ target }) => {
        target.classList.add('is-visible');
        observer.unobserve(target);
      });
    }, { threshold: REVEAL_THRESHOLD });
    targets.forEach((target) => observer.observe(target));
  }

  // Если фото не загрузилось (файл ещё не положен), рамка показывает градиент-заглушку.
  function handleMissingPhotos() {
    document.querySelectorAll('.photo-frame img').forEach((image) => {
      const markMissing = () => {
        console.warn(`Фото не найдено: ${image.getAttribute('src')} — показана заглушка`);
        image.closest('.photo-frame').classList.add('is-missing');
      };
      if (image.complete && image.naturalWidth === 0) {
        markMissing();
      } else {
        image.addEventListener('error', markMissing);
      }
    });
    document.querySelectorAll('[data-photo-background]').forEach((element) => {
      const source = element.dataset.photoBackground;
      const probe = new Image();
      probe.addEventListener('load', () => {
        element.style.backgroundImage = `url("${source}")`;
        element.classList.add('has-photo');
      });
      probe.src = source;
    });
  }

  function bindProductShotTabs() {
    document.querySelectorAll('[data-shot]').forEach((shot) => {
      const tabs = shot.querySelectorAll('[data-shot-tab]');
      tabs.forEach((tab) => tab.addEventListener('click', () => {
        tabs.forEach((other) => other.setAttribute('aria-selected', String(other === tab)));
        shot.querySelectorAll('[data-shot-view]').forEach((view) => {
          view.hidden = view.dataset.shotView !== tab.dataset.shotTab;
        });
      }));
    });
  }

  function init() {
    revealOnScroll();
    handleMissingPhotos();
    bindProductShotTabs();
  }

  return { init };
})();

document.addEventListener('DOMContentLoaded', SiteEffects.init);
