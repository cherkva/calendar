/*!
 * The "Share" button of cherkva.org. On a phone it opens the phone's own list of apps; elsewhere, or where there is no such
 * list, a short menu. Nothing is loaded from Facebook or Viber: their entries are plain links, followed only when chosen.
 *
 *   <details class="share" hidden><summary class="i i-share">Сподели</summary></details>
 *   shareButton(details, () => ({ title, text, url }));
 *
 * The page's own styles have .share and the icons.
 */
(function () {
  'use strict';
  const T = {
    bg: { copy: 'Копирай връзката', done: 'Връзката е копирана', failed: 'Връзката не можа да се копира' },
    en: { copy: 'Copy the link', done: 'The link is copied', failed: 'The link could not be copied' }
  };
  const words = () => T[document.documentElement.lang] || T.bg;

  window.shareButton = function (box, what) {
    const button = box.querySelector('summary'), menu = document.createElement('div');
    menu.innerHTML = '<ul><li><a class="i i-facebook" target="_blank" rel="noopener">Facebook</a></li><li><a class="i i-viber">Viber</a></li>' +
      '<li><button type="button" class="i i-link"></button></li></ul><p role="status"></p>';
    box.append(menu); box.hidden = false;
    const [facebook, viber] = menu.querySelectorAll('a'), copy = menu.querySelector('button'), said = menu.querySelector('p');
    let url = '', timer;
    const plain = () => { clearTimeout(timer); copy.className = 'i i-link'; said.textContent = ''; };
    const open = d => {
      url = d.url; plain(); copy.textContent = words().copy;
      facebook.href = 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url);
      viber.href = 'viber://forward?text=' + encodeURIComponent(`${d.text} ${url}`);
    };

    button.addEventListener('click', e => {
      if (box.open) return;
      const d = what();
      open(d);
      if (!navigator.share || !matchMedia('(pointer: coarse)').matches) return;
      e.preventDefault();
      navigator.share(d).catch(err => { if (err.name !== 'AbortError') box.open = true; }); // AbortError: the list was closed without a choice
    });
    copy.addEventListener('click', async () => {
      plain();
      try { await navigator.clipboard.writeText(url); copy.className = 'i i-check'; said.textContent = words().done; } catch { said.textContent = words().failed; }
      timer = setTimeout(plain, 4000);
    });
    document.addEventListener('click', e => { if (!box.contains(e.target)) box.open = false; });
    box.addEventListener('keydown', e => { if (e.key === 'Escape' && box.open) { box.open = false; button.focus(); } });
  };
})();
