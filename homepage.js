(() => {
  const root = document.documentElement;
  const theme = document.querySelector('.theme-toggle');
  function updateTheme() {
    const dark = root.dataset.theme === 'dark';
    theme.setAttribute('aria-pressed', String(dark));
    theme.querySelector('use').setAttribute('href', dark ? '#icon-sun' : '#icon-moon');
    document.querySelector('meta[name="theme-color"]').content = getComputedStyle(root).getPropertyValue('--page').trim();
  }
  theme.hidden = false;
  updateTheme();
  theme.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    updateTheme();
    try { localStorage.setItem('yu-mi-theme', root.dataset.theme); } catch {}
  });

  const avatar = document.querySelector('.avatar');
  avatar.addEventListener('click', () => {
    avatar.setAttribute('aria-pressed', String(avatar.getAttribute('aria-pressed') !== 'true'));
  });
  avatar.addEventListener('blur', () => avatar.setAttribute('aria-pressed', 'false'));

  const copy = document.querySelector('.copy-email');
  const status = document.querySelector('.email-line [role="status"]');
  const email = document.querySelector('.email-line a');
  let timer;
  copy.hidden = false;
  copy.addEventListener('click', async () => {
    clearTimeout(timer);
    try {
      await navigator.clipboard.writeText(email.textContent);
      copy.querySelector('use').setAttribute('href', '#icon-check');
      status.textContent = 'Copied';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(email);
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = 'Email selected';
    }
    timer = setTimeout(() => {
      copy.querySelector('use').setAttribute('href', '#icon-copy');
      status.textContent = '';
    }, 2000);
  });

  const papers = [...document.querySelectorAll('.publication')];
  const filters = document.querySelector('.paper-filters');
  const summary = document.querySelector('.filter-summary');
  const buttons = filters.querySelectorAll('button');
  buttons.forEach(button => {
    const category = button.dataset.filter;
    const matches = papers.filter(paper => category === 'all' || paper.dataset.topics?.split(' ').includes(category));
    const count = document.createElement('small');
    count.textContent = matches.length;
    button.append(count);
    button.addEventListener('click', () => {
      buttons.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      papers.forEach(paper => { paper.hidden = !matches.includes(paper); });
      summary.textContent = button.dataset.detail || '';
    });
  });
  filters.hidden = false;

  const back = document.querySelector('.back-top');
  function trackScroll() {
    const height = root.scrollHeight - innerHeight;
    root.style.setProperty('--progress', height > 0 ? scrollY / height : 0);
    back.classList.toggle('visible', scrollY > 460);
  }
  window.addEventListener('scroll', trackScroll, { passive: true });
  new ResizeObserver(trackScroll).observe(document.body);
  trackScroll();
})();

// Use Busuanzi's site-wide visitor count without loading a third-party script.
(async () => {
  const badge = document.querySelector('.visitor-badge');
  badge.hidden = false;
  if (location.origin !== 'https://miyu0403.github.io') {
    badge.title = 'Visitor counting is disabled in previews';
    return;
  }

  const headers = { 'x-bsz-referer': location.origin + '/' };
  try {
    const id = localStorage.getItem('bsz-id');
    if (id) headers.Authorization = 'Bearer ' + id;
  } catch {}

  try {
    const response = await fetch('https://bsz.iirose.cn/api', {
      method: 'POST', headers, credentials: 'omit', referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(6000)
    });
    if (!response.ok) throw new Error('Counter unavailable');
    const { success, data } = await response.json();
    if (!success || !Number.isSafeInteger(data?.site_uv) || data.site_uv < 0) {
      throw new Error('Invalid visitor count');
    }
    badge.querySelector('span').textContent = data.site_uv.toLocaleString('en-US');
    const id = response.headers.get('Set-Bsz-Identity');
    if (id) {
      try { localStorage.setItem('bsz-id', id); } catch {}
    }
  } catch {
    badge.hidden = true;
  }
})();

// Animate only when content enters the viewport. It stays readable without JS.
if ('IntersectionObserver' in window) {
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  function reveal(item) {
    if (motion.matches) item.classList.add('arrive');
  }
  function finish(event) {
    if (event.animationName === 'arrive') event.target.classList.remove('arrive');
  }
  document.addEventListener('animationend', finish);
  document.addEventListener('animationcancel', finish);
  const entrances = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      reveal(entry.target);
      entrances.unobserve(entry.target);
    }
  }, { rootMargin: '0px 0px 24px' });
  const items = document.querySelectorAll(
    '#about-title, .profile, .bio > *, section > h2, .section-heading, .news-item, ' +
    '.paper-filters, .publication, .timeline-entry, .honors-list li, .footer-motto'
  );
  // Start above-the-fold elements together, before the first observer callback.
  const visible = [...items].filter(item => item.getBoundingClientRect().top < innerHeight);
  items.forEach(item => visible.includes(item) ? reveal(item) : entrances.observe(item));
}

// The browser positions the pointer itself. Only the outer ring trails behind.
(() => {
  const enabled = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) and (forced-colors: none)');
  const ring = document.createElement('span');
  ring.className = 'cursor-ring';
  ring.setAttribute('aria-hidden', 'true');
  let listeners;

  function updatePointer() {
    listeners?.abort();
    ring.remove();
    if (!enabled.matches) return;

    listeners = new AbortController();
    const options = { signal: listeners.signal };
    const hide = () => { ring.hidden = true; };
    hide();
    document.body.append(ring);
    function follow(event) {
      if (event.pointerType !== 'mouse' || event.buttons) return hide();
      ring.style.translate = event.clientX + 'px ' + event.clientY + 'px';
      ring.classList.toggle('on-control', !!event.target.closest('button, a'));
      ring.hidden = false;
    }
    document.addEventListener('pointermove', follow, options);
    document.addEventListener('pointerover', follow, options);
    document.addEventListener('pointerup', follow, options);
    document.documentElement.addEventListener('pointerleave', hide, options);
    window.addEventListener('blur', hide, options);
    document.addEventListener('keydown', hide, options);
    document.addEventListener('pointerdown', event => {
      if (event.pointerType !== 'mouse' || event.button !== 0) return;
      ring.animate([
        { scale: .68, opacity: 1 },
        { scale: 1.5, opacity: .3 },
        { scale: 1, opacity: 1 }
      ], { duration: 340, easing: 'ease-out' });
    }, options);
  }
  enabled.addEventListener('change', updatePointer);
  updatePointer();
})();
