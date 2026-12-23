// ART-DIRECTOR FIXES 1/3/5/7: presentation only. No artwork, order or storage logic.
(() => {
  if (!document.documentElement.classList.contains('cat-clay')) return;

  // 1 — manual headline break (two balanced lines on phones, same words).
  const title = document.getElementById('catB02Title');
  if (title && title.textContent.trim() === '設計你的專屬貓咪耳環。') {
    title.innerHTML = '設計你的專屬<br>貓咪耳環。';
  }

  // 3 — footer: brand / positioning / CTA / IG contact / making, shipping, returns / copyright.
  const footer = document.querySelector('footer.footer');
  if (footer && !footer.querySelector('.cat-art-footer')) {
    const box = document.createElement('div');
    box.className = 'cat-art-footer';
    box.innerHTML =
      '<div class="caf-brand">麋鹿斑斑 · CAT LAB</div>' +
      '<p class="caf-pos">無耳洞也能戴的手作耳夾。<br>畫出心裡的那隻貓，由工作室手工上色，變成耳邊的小小陪伴。</p>' +
      '<a class="caf-cta" href="#catB02Home" data-caf-start>開始設計我的耳環　→</a>' +
      '<nav class="caf-links" aria-label="聯絡與更多">' +
      '<a href="https://www.instagram.com/milubanban/" target="_blank" rel="noopener noreferrer">Instagram @milubanban</a>' +
      '<a href="./gallery.html">貓咪故事藝廊</a>' +
      '<a href="https://milubanban.com" target="_blank" rel="noopener noreferrer">麋鹿斑斑官網</a></nav>' +
      '<p class="caf-note">製作與出貨：單支 NT$450 · 一副 NT$880（免運）。確認設計並付款後，由工作室手工上色製作，3–7 天出貨（視訂單量），僅限 7-ELEVEN 取貨。訂製商品無七天鑑賞期；線上正式付款尚未開放，可先透過 Instagram 洽詢工作室訂製。</p>' +
      '<p class="caf-copy">© 2026 麋鹿斑斑 MILU BANBAN</p>';
    footer.replaceChildren(box);
    box.querySelector('[data-caf-start]').addEventListener('click', (e) => {
      const start = document.getElementById('catB02Start');
      const home = document.getElementById('catB02Home');
      if (start && home && !home.hidden) { e.preventDefault(); start.click(); }
    });
  }

  // 5 — texture switch label states on/off in words, matching the pearl switch.
  const syncTexture = (btn) => {
    const label = btn.querySelector('.npr-switch-label');
    if (!label) return;
    const want = '自然紋理 ' + (btn.getAttribute('aria-checked') === 'true' ? '開' : '關');
    if (label.textContent !== want) label.textContent = want;
  };
  document.querySelectorAll('.npr-display-switch').forEach((btn) => {
    syncTexture(btn);
    new MutationObserver(() => syncTexture(btn)).observe(btn, { attributes: true, attributeFilter: ['aria-checked'] });
  });

  // 7 — palette title row (current colour moves up), scroll fade/arrow wrapper, hint.
  const palette = document.getElementById('drawPalette');
  const colorName = document.getElementById('drawColorName');
  if (palette && colorName && !palette.closest('.cat-palette-scroll')) {
    const head = document.createElement('div');
    head.className = 'cat-palette-head';
    const name = document.createElement('span');
    name.className = 'cph-title';
    name.textContent = '選顏色';
    head.append(name, colorName);
    const wrap = document.createElement('div');
    wrap.className = 'cat-palette-scroll';
    palette.before(head, wrap);
    wrap.append(palette);
    const hint = document.createElement('p');
    hint.className = 'cat-palette-hint';
    hint.textContent = '左右滑動看更多顏色';
    wrap.after(hint);
    const syncEnd = () => {
      const atEnd = palette.scrollLeft + palette.clientWidth >= palette.scrollWidth - 4;
      wrap.dataset.atEnd = String(atEnd || palette.scrollWidth <= palette.clientWidth + 4);
      hint.hidden = wrap.dataset.atEnd === 'true';
    };
    palette.addEventListener('scroll', syncEnd, { passive: true });
    new ResizeObserver(syncEnd).observe(palette);
    requestAnimationFrame(syncEnd);
  }
  // Round2-4 — mobile fixed confirm bar (儲存 / 確認設計), editor view only.
  // Buttons proxy the existing actions; no order/storage logic is duplicated.
  const editor = document.getElementById('v42Editor');
  if (editor && !document.querySelector('.cat-confirm-bar')) {
    const bar = document.createElement('div');
    bar.className = 'cat-confirm-bar';
    bar.dataset.show = 'false';
    bar.innerHTML =
      '<span class="ccb-hint">確認後可再修改左右耳</span>' +
      '<button type="button" class="ccb-save">儲存</button>' +
      '<button type="button" class="ccb-confirm">確認設計 →</button>';
    document.body.append(bar);
    bar.querySelector('.ccb-save').addEventListener('click', () => {
      const save = document.getElementById('v42SaveQuick');
      if (save) save.click();
    });
    bar.querySelector('.ccb-confirm').addEventListener('click', () => {
      const done = document.getElementById('v42DoneTop') || document.getElementById('v42Done');
      if (done) done.click();
    });
    const sync = () => {
      bar.dataset.show = String(!editor.hidden && document.body.dataset.catView !== 'home');
    };
    new MutationObserver(sync).observe(editor, { attributes: true, attributeFilter: ['hidden'] });
    new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['data-cat-view'] });
    sync();
  }
})();

// HOME REDESIGN (Owner reference 2026-12-23): editorial hero, presentation only.
(() => {
  const home = document.getElementById('catB02Home');
  const hero = home && home.querySelector('.clay-hero');
  if (!hero || hero.querySelector('.cat-home-hero2')) return;
  const start = document.getElementById('catB02Start');
  const links = hero.querySelector('.b02-links');
  const wrap = document.createElement('div');
  wrap.className = 'cat-home-hero2';
  wrap.innerHTML =
    '<figure class="ch2-media"><picture><source media="(min-width:900px)" srcset="./assets/hero-scene-desktop.svg"><img src="./assets/hero-scene-mobile.svg" alt="女子抱著三花貓，耳垂戴黑黃三花貓咪耳環" data-hero-slot="person-cat-scene"></picture><figcaption>黑黃三花 · 手工上色實品</figcaption></figure>' +
    '<div class="ch2-copy"><p class="ch2-en">My cat, my muse.</p>' +
    '<h1 id="catB02Title"><span class="ch2-line ch2-line-1">把牠的花色<span class="ch2-punct">，</span></span><br><span class="ch2-line ch2-line-2">畫進日常<span class="ch2-punct">。</span></span></h1>' +
    '<p class="ch2-sub">親手畫一副貓咪耳環</p>' +
    '<p class="ch2-meta"><span class="ch2-meta-type">耳針／耳夾可選</span><span class="ch2-price ch2-price-single">單支 <span class="ch2-num">NT$450</span></span><span class="ch2-price ch2-price-pair">一副 <strong class="ch2-num">NT$880</strong><span class="ch2-paren">（</span><span class="ch2-free">免運</span><span class="ch2-paren ch2-paren-close">）</span></span></p><div class="ch2-earrings" aria-hidden="true"><img src="./assets/cat-finished-calico.webp" alt=""><img src="./assets/cat-finished-calico.webp" alt=""></div></div>' +
    '<div class="ch2-palette"><span class="ch2-cat"><img src="./assets/cat-finished-calico.webp" alt="" aria-hidden="true">小福 / 三花</span><span class="ch2-palette-mid"><span class="ch2-try">試試配色</span>' +
    ['#e8a06a','#f3e2cf','#7d97a8','#b7c2b2','#c3b8c9'].map((c,i)=>'<button type="button" class="ch2-dot" style="--dot:'+c+'" aria-label="配色 '+(i+1)+'" aria-pressed="'+(i===0)+'"></button>').join('') +
    '</span><span class="ch2-arrow" aria-hidden="true"><i></i>→</span></div>';
  hero.replaceChildren(wrap);
  const header=document.querySelector('.site-header');
  if(header && !header.querySelector('.ch2-nav')){
    const nav=document.createElement('nav');nav.className='ch2-nav';nav.setAttribute('aria-label','主要導覽');
    nav.innerHTML='<a href="#catB02Home">首頁</a><a href="#" data-ch2-studio>畫室</a><a href="./gallery.html">貓咪畫廊</a>';
    const icons=document.createElement('div');icons.className='ch2-icons';
    icons.innerHTML='<a href="./gallery.html" aria-label="收藏"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.5C7 16.5 3.5 13.3 3.5 9.6 3.5 7 5.4 5 7.8 5c1.7 0 3.3 1 4.2 2.4C12.9 6 14.5 5 16.2 5c2.4 0 4.3 2 4.3 4.6 0 3.7-3.5 6.9-8.5 10.9z"/></svg></a><a href="./account.html" aria-label="帳號"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="3.6"/><path d="M5 20c1.2-3.4 3.8-5 7-5s5.8 1.6 7 5"/></svg></a>';
    const bag=document.createElement('a');bag.className='ch2-bag';bag.href='./account.html';bag.setAttribute('aria-label','購物袋');bag.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 8h14l-1.2 12H6.2L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>';header.append(nav,icons,bag);
    nav.querySelector('[data-ch2-studio]').addEventListener('click',e=>{e.preventDefault();const st=document.getElementById('catB02Start');if(st)st.click();});
  }
  if (start) { start.textContent = '開始畫貓咪　→'; wrap.querySelector('.ch2-copy').append(start); }
  if (links) wrap.after(links);
  wrap.querySelectorAll('.ch2-dot').forEach(d => d.addEventListener('click', () => {
    wrap.querySelectorAll('.ch2-dot').forEach(x => x.setAttribute('aria-pressed','false'));
    d.setAttribute('aria-pressed','true');
    wrap.style.setProperty('--ch2-accent', d.style.getPropertyValue('--dot'));
  }));
})();

// HERO MOBILE PREMIUM ENTRANCE (Owner 2026-12-24): copy appears early on
// its own clock — never gated on video progress, so a stalled or blocked
// video cannot leave the first screen wordless. Mobile only; desktop copy
// is always visible exactly as before. Reduced motion / no-JS: visible.
(() => {
  const hero2 = document.querySelector('#catB02Home .cat-home-hero2');
  if (!hero2) return;
  const mq = matchMedia('(min-width:900px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const start = document.getElementById('catB02Start');
  // Arrow as its own span on mobile so its gap can be set precisely;
  // desktop keeps the original full-width-space label untouched.
  const syncCta = () => {
    if (!start) return;
    if (!mq.matches && !start.querySelector('.ch2-cta-arrow')) {
      start.innerHTML = '<span class="ch2-cta-label">開始畫貓咪</span><span class="ch2-cta-arrow" aria-hidden="true">→</span>';
    } else if (mq.matches && start.querySelector('.ch2-cta-arrow')) {
      start.textContent = '開始畫貓咪　→';
    }
  };
  syncCta();
  if (reduced) return;
  let timer = 0;
  const arm = () => {
    syncCta();
    if (mq.matches) { hero2.classList.remove('premium-waiting', 'premium-in'); return; }
    if (hero2.classList.contains('premium-in')) return;
    hero2.classList.add('premium-waiting');
    clearTimeout(timer);
    // 0.7s eyebrow; CSS stagger lands title lines ~1.0s/1.15s and the
    // sub + price group ~1.45s. Independent of the video entirely.
    timer = setTimeout(() => {
      hero2.classList.remove('premium-waiting');
      hero2.classList.add('premium-in');
    }, 700);
  };
  arm();
  mq.addEventListener('change', arm);
})();

// HERO VIDEO (Owner 2026-12-24): crossfade-loop scene video over the hero
// picture. Native HTML5 video only. Presentation only; no order/storage logic.
// Append to cat-art-fixes.js. Assets expected in ./assets/:
//   hero-loop-desktop-1280.mp4, hero-loop-mobile-540x720.mp4, hero-loop-poster.jpg
(() => {
  const media = document.querySelector('#catB02Home .ch2-media');
  if (!media || media.querySelector('.ch2-video')) return;

  // Reduced motion or data saver: keep the still hero picture, load nothing.
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const saveData = !!(navigator.connection && navigator.connection.saveData);
  if (reduced || saveData) return;

  const video = document.createElement('video');
  video.className = 'ch2-video';
  video.muted = true;
  video.loop = true;
  video.autoplay = true;
  video.playsInline = true;
  video.setAttribute('muted', '');
  video.setAttribute('playsinline', '');
  video.setAttribute('aria-hidden', 'true');
  video.tabIndex = -1;
  // preload="auto": this is the hero itself and the file is already
  // size-optimised; metadata-only would delay the fade-in for no saving.
  video.preload = 'auto';
  video.poster = './assets/hero-loop-poster.jpg';

  // Pick exactly one source by the existing 900px breakpoint so the other
  // file is never downloaded. Re-pick only if the breakpoint is crossed.
  const mq = matchMedia('(min-width:900px)');
  const pick = () => mq.matches
    ? './assets/hero-loop-desktop-1280.mp4'
    : './assets/hero-loop-mobile-540x720.mp4';
  video.src = pick();

  // Fade in over the still picture only once frames can actually play;
  // on any error the picture simply stays.
  video.addEventListener('canplay', () => video.classList.add('is-playing'), { once: true });
  video.addEventListener('error', () => { video.remove(); }, true);

  // Pause when the hero leaves the viewport or the designer opens
  // (home section hidden / view switch), resume when it returns.
  let inView = true;
  const sync = () => {
    const home = document.getElementById('catB02Home');
    const view = document.body.dataset.catView;
    const homeVisible = !!home && !home.hidden && (!view || view === 'home');
    if (inView && homeVisible && !document.hidden) {
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  };
  new IntersectionObserver((entries) => {
    inView = entries[0].isIntersecting;
    sync();
  }, { threshold: 0.05 }).observe(media);
  const home = document.getElementById('catB02Home');
  if (home) new MutationObserver(sync).observe(home, { attributes: true, attributeFilter: ['hidden'] });
  new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['data-cat-view'] });
  document.addEventListener('visibilitychange', sync);

  mq.addEventListener('change', () => {
    const next = pick();
    if (!video.src.endsWith(next.replace('./', '/'))) {
      video.classList.remove('is-playing');
      video.src = next;
      video.load();
      sync();
    }
  });

  media.append(video);
  sync();
})();
