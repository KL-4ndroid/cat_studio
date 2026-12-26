// ART-DIRECTOR FIXES 1/3/5/7: presentation only. No artwork, order or storage logic.
(() => {
  if (!document.documentElement.classList.contains('cat-clay')) return;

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

// HOME hero markup, nav and premium entrance now render in index.html's
// initial script (first paint = current hero, Owner 2026-12-24); this
// file only adds the hero video over the poster base.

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
  // V5.45 stall protection: only fade in while frames actually advance.
  // If playback stalls/pauses unexpectedly, drop is-playing so the poster
  // picture underneath shows again instead of a black video frame.
  let stallTimer = 0;
  const showVideo = () => { clearTimeout(stallTimer); video.classList.add('is-playing'); };
  const hideVideo = () => { clearTimeout(stallTimer); video.classList.remove('is-playing'); };
  const armStallGuard = () => {
    clearTimeout(stallTimer);
    stallTimer = setTimeout(() => { if (!video.paused && video.readyState < 3) hideVideo(); }, 2500);
  };
  video.addEventListener('playing', showVideo);
  video.addEventListener('canplay', showVideo);
  video.addEventListener('stalled', armStallGuard);
  video.addEventListener('waiting', armStallGuard);
  video.addEventListener('pause', () => {
    // Intentional pauses (off-screen / designer open / tab hidden) also
    // reveal the poster; sync() replays and 'playing' fades back in.
    hideVideo();
  });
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

// DESIGNER ATELIER (Owner 2026-12-24): presentation shell only, after the
// Konva layer has pinned its floating controls. No drawing/order logic:
// existing nodes are re-parented, ids and event bindings are untouched.
document.addEventListener('DOMContentLoaded', () => {
  const editor = document.getElementById('v42Editor');
  if (!editor || !document.documentElement.classList.contains('cat-clay')) return;
  const $ = (id) => document.getElementById(id);
  const controls = editor.querySelector('.v42-controls');
  const canvasCol = editor.querySelector('.v42-canvas');
  const toolGroup = $('v42ToolGroup');
  if (!controls || !canvasCol || !toolGroup) return;
  document.body.classList.add('cat-atelier');

  // Atelier heading at the top of the right rail (desktop).
  if (!controls.querySelector('.atelier-head')) {
    const head = document.createElement('div');
    head.className = 'atelier-head';
    head.innerHTML = '<p class="atelier-eyebrow">Atelier</p><h3 class="atelier-title">調色與筆觸</h3>';
    const mainTitle = $('v42EditorTitle'); if (mainTitle) mainTitle.textContent = '畫一隻你的貓';
    const canvasName = $('catEditorCanvasName'); const editorHead = editor.querySelector('.v42-editor-head'); if (canvasName && editorHead && canvasName.parentElement !== editorHead) editorHead.append(canvasName);
    controls.prepend(head);
  }
  // Palette heading follows the reference wording.
  const paletteTitle = editor.querySelector('.cph-title');
  if (paletteTitle) paletteTitle.textContent = '調色盤';
  const toolHeading = toolGroup.querySelector(':scope > h3');
  if (toolHeading) toolHeading.textContent = '調色盤';
  // Bucket tool reads as 填色 in the reference toolbar.
  const bucket = editor.querySelector('#drawTool [data-tool="bucket"]');
  if (bucket && bucket.textContent.trim() === '油漆') {
    bucket.innerHTML = '<svg class="lab45-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 11l7-7 7 7-7 7z"/><path d="M5 11v7a2 2 0 0 0 2 2h3"/><path d="M19 15c1.2 1.6 2 2.8 2 4a2 2 0 1 1-4 0c0-1.2.8-2.4 2-4z"/></svg><span>填色</span>';
    bucket.setAttribute('aria-label', '填色');
  }
  // Primary CTA wording (same finish action, no spec selection here).
  const done = $('v42Done');
  if (done) done.textContent = '預覽成品 →';
  const confirm = document.querySelector('.cat-confirm-bar .ccb-confirm');
  if (confirm) confirm.textContent = '預覽成品 →';
  const confirmSave = document.querySelector('.cat-confirm-bar .ccb-save');
  if (confirmSave) confirmSave.textContent = '收藏';

  // 更多 button removed (Owner 2026-12-24: only showed a black mask);
  // symmetry is the fourth toolbar cell on mobile (right of 填色).
  const staleMore = $('atelierMore');
  if (staleMore) staleMore.remove();

  const mq = matchMedia('(min-width:900px)');
  const place = () => {
    const toolsMount = $('v42ToolsMount');
    const sizeMount = $('v42SizeMount');
    const paletteMount = $('v42PaletteMount');
    const appearanceBar = $('v42AppearanceBar');
    const options = $('clayEditorOptions');
    const dock = controls.querySelector('.v42-mobile-dock');
    const recent = $('c1PaletteAssist');
    if (mq.matches) {
      // Desktop: tools become the canvas bottom toolbar; texture/pearl
      // float at the canvas bottom-right (owner direction 2026-12-24),
      // not in the right rail; recent colours under palette.
      if (toolsMount && toolsMount.parentElement !== canvasCol) canvasCol.append(toolsMount);
      if (appearanceBar && appearanceBar.parentElement !== canvasCol) {
        appearanceBar.removeAttribute('style');
        canvasCol.append(appearanceBar);
      }
      if (recent && recent.parentElement !== toolGroup) toolGroup.append(recent);
      if (sizeMount && sizeMount.parentElement !== toolGroup) toolGroup.append(sizeMount);
      const symBtn = $('lab46Sym');
      if (symBtn && options && symBtn.parentElement !== options) options.prepend(symBtn);
    } else {
      // Mobile: tools back into the tool group (fixed bottom bar via CSS),
      // brush slider resident under the palette, texture/pearl and the
      // symmetry toggle inside the 更多 sheet, focus floats on canvas.
      if (toolsMount && toolsMount.parentElement !== toolGroup) toolGroup.append(toolsMount);
      if (sizeMount && paletteMount && sizeMount.parentElement !== toolGroup) {
        paletteMount.after(sizeMount);
      }
      // Texture/pearl stay pinned to the canvas bottom-right on mobile
      // too (Owner 2026-12-24 reference mockup); Konva pinned them into
      // the stage, the shell swap had moved them into the 更多 sheet.
      const stage = editor.querySelector('.draw-stage');
      if (appearanceBar && stage && appearanceBar.parentElement !== stage) {
        stage.append(appearanceBar);
      }
      if (appearanceBar) {
        appearanceBar.style.cssText = 'position:absolute;right:8px;bottom:8px;z-index:6;display:flex;gap:6px';
      }
      const symBtn = $('lab46Sym');
      const drawTool = editor.querySelector('#drawTool');
      if (symBtn && drawTool && symBtn.parentElement !== drawTool) drawTool.append(symBtn);
      const focusBtn = $('lab46Focus');
      const toolbar = editor.querySelector('.v42-canvas-toolbar');
      if (focusBtn && toolbar && focusBtn.parentElement !== toolbar) toolbar.append(focusBtn);
    }
    if (appearanceBar) {
      for (const id of ['nprEditorSwitch', 'b02EditorPearl']) {
        const node = $(id);
        if (node && node.parentElement !== appearanceBar) appearanceBar.append(node);
      }
    }
    // 收藏/預覽成品 sit in page flow after the workspace (Owner
    // 2026-12-24: not fixed to the bottom), before the draft panel.
    const confirmBar = document.querySelector('.cat-confirm-bar');
    const draftPanel = editor.querySelector('.c1-draft-panel');
    if (confirmBar && confirmBar.parentElement !== editor) {
      if (draftPanel) draftPanel.before(confirmBar);
      else editor.append(confirmBar);
    }
    // Canvas container changed size: Konva observes the stage box itself,
    // this nudge covers the SVG viewBox listeners.
    window.dispatchEvent(new Event('resize'));
  };
  place();
  mq.addEventListener('change', place);
});
