(() => {
  'use strict';

  const storageKey = 'breghin-portfolio-language';
  const valid = (lang) => lang === 'ru' || lang === 'en';
  const normalize = (value) => value.trim().replace(/\s+/g, ' ');
  const english = (value) => portfolioEnglish.get(normalize(value)) ?? value;
  const ui = {
    ru: {
      switchLabel: 'Язык сайта', view: 'Просмотр изображения', close: 'Закрыть увеличенное изображение',
      open: 'Открыть крупнее', image: 'Изображение',
    },
    en: {
      switchLabel: 'Site language', view: 'Image viewer', close: 'Close enlarged image',
      open: 'Open full size', image: 'Image',
    },
  };

  // Add locally captured variants here, keyed by the original path, e.g.
  // 'media/lastclue_map.png': { en: 'media/en/lastclue_map.png' },
  // A video can also use a localized graphic via its original poster's entry.
  const localizedMedia = {};

  const textNodes = [];
  for (const region of document.querySelectorAll('header, main, footer')) {
    const walker = document.createTreeWalker(region, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const source = normalize(node.data);
      if (portfolioEnglish.has(source) || portfolioRussian.has(source)) {
        const replace = (translation) => node.data.replace(/^(\s*)[\s\S]*?(\s*)$/, (_, before, after) => before + translation + after);
        textNodes.push([node, portfolioRussian.has(source) ? replace(portfolioRussian.get(source)) : node.data, replace(english(source))]);
      }
    }
  }
  const attributes = [...document.querySelectorAll('main img[alt], meta[name="description"]')]
    .map((element) => {
      const attr = element.tagName === 'IMG' ? 'alt' : 'content';
      return [element, attr, element.getAttribute(attr)];
    });
  const media = [...document.querySelectorAll('main img, main video')].map((element) => {
    const isVideo = element.tagName === 'VIDEO';
    const original = element.querySelector('source[src]') || element;
    const path = original.getAttribute('src');
    const poster = element.getAttribute('poster');
    return { element, isVideo, original, path, poster };
  }).filter(Boolean);

  const switcher = document.createElement('div');
  switcher.className = 'language-switcher';
  switcher.setAttribute('role', 'group');
  switcher.innerHTML = `
    <button type="button" data-language="ru" lang="ru" aria-label="Русский">RU</button>
    <button type="button" data-language="en" lang="en" aria-label="English">EN</button>`;
  document.querySelector('.topbar').append(switcher);

  const dialog = document.createElement('dialog');
  dialog.className = 'language-dialog';
  dialog.setAttribute('aria-labelledby', 'language-dialog-title');
  dialog.setAttribute('aria-describedby', 'language-dialog-subtitle');
  dialog.innerHTML = `
    <h2 id="language-dialog-title" lang="en">Choose your language</h2>
    <p id="language-dialog-subtitle" lang="ru">Выберите язык сайта</p>
    <div class="language-options">
      <button class="button" type="button" data-language="ru" lang="ru">RU <span>Русский</span></button>
      <button class="button" type="button" data-language="en" lang="en">EN <span>English</span></button>
    </div>`;
  document.body.append(dialog);

  const buttons = [...document.querySelectorAll('button[data-language]')];
  const refreshLightbox = (lang) => {
    const labels = ui[lang];
    document.querySelector('.image-lightbox')?.setAttribute('aria-label', labels.view);
    document.querySelector('.image-lightbox__close')?.setAttribute('aria-label', labels.close);
    for (const img of document.querySelectorAll('.lightbox-enabled')) {
      img.setAttribute('aria-label', `${img.alt || labels.image}. ${labels.open}`);
    }
  };

  const render = (lang) => {
    document.documentElement.lang = lang;
    document.documentElement.dataset.portfolioLanguage = lang;
    for (const [node, source, translated] of textNodes) node.data = lang === 'en' ? translated : source;
    for (const [element, attr, source] of attributes) {
      element.setAttribute(attr, lang === 'en' ? english(source) : source);
    }
    for (const { element, isVideo, original, path, poster } of media) {
      const variant = localizedMedia[path]?.[lang];
      const next = variant || path;
      if (poster) {
        const nextPoster = localizedMedia[poster]?.[lang] || poster;
        if (element.getAttribute('poster') !== nextPoster) element.setAttribute('poster', nextPoster);
      }
      if (original.getAttribute('src') !== next) {
        original.setAttribute('src', next);
        if (isVideo) element.load();
      }
    }
    switcher.setAttribute('aria-label', ui[lang].switchLabel);
    for (const button of switcher.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.language === lang));
    }
    refreshLightbox(lang);
  };

  let saved;
  try { saved = localStorage.getItem(storageKey); } catch {}
  const url = new URL(location.href);
  const explicit = url.searchParams.get('lang');
  const startingLanguage = valid(explicit) ? explicit : valid(saved) ? saved : 'ru';
  const choose = (lang) => {
    if (dialog.open) dialog.close();
    render(lang);
    try { localStorage.setItem(storageKey, lang); } catch {}
    if (url.searchParams.has('lang') && url.searchParams.get('lang') !== lang) {
      url.searchParams.set('lang', lang);
      url.hash = location.hash;
      try { history.replaceState(null, '', url); } catch {}
    }
  };
  buttons.forEach((button) => button.addEventListener('click', () => {
    const fromDialog = dialog.open;
    const lang = button.dataset.language;
    choose(lang);
    if (fromDialog) switcher.querySelector(`[data-language="${lang}"]`).focus({ preventScroll: true });
  }));
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    choose(navigator.language.toLowerCase().startsWith('ru') ? 'ru' : 'en');
  });
  if (valid(explicit)) choose(explicit);
  else render(startingLanguage);
  if (!valid(saved) && !valid(explicit) && typeof dialog.showModal === 'function') dialog.showModal();
})();
