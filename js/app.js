(function () {
  const DATA = window.PW_JAM_DATA;

  function detectAppUrl() {
    const ua = navigator.userAgent || '';
    const uadPlatform = (navigator.userAgentData && navigator.userAgentData.platform) || '';
    const platform = navigator.platform || '';
    const isAndroid = /Android/i.test(ua) || /Android/i.test(uadPlatform);
    if (isAndroid) return DATA.appUrls.android;
    const isIOS =
      /iPad|iPhone|iPod/i.test(ua) ||
      /iOS/i.test(uadPlatform) ||
      (/Mac/i.test(platform || uadPlatform) && navigator.maxTouchPoints > 1);
    if (isIOS) return DATA.appUrls.ios;
    return DATA.appUrls.web;
  }

  function mountYoutubePlayer(iframeEl, videoId, startSec = 0) {
    if (!iframeEl || !videoId) return;
    iframeEl.style.display = 'block';
    iframeEl.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    iframeEl.referrerPolicy = 'strict-origin-when-cross-origin';
    iframeEl.setAttribute(
      'allow',
      'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share'
    );
    iframeEl.src = `https://www.youtube.com/embed/${videoId}?rel=0&playsinline=1${
      startSec > 0 ? `&start=${startSec}&autoplay=1` : ''
    }`;
  }

  function sanitizeIndianPhone(raw) {
    let d = String(raw || '').replace(/\D/g, '');
    if (d.length > 10 && d.startsWith('91')) d = d.slice(2);
    if (d.length > 10 && d.startsWith('0')) d = d.slice(1);
    return d.slice(0, 10);
  }

  function getInitials(name) {
    return String(name || '')
      .replace(/^(Dr\.|Mr\.|Ms\.)\s+/i, '')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0] || '')
      .join('')
      .toUpperCase();
  }

  function initSharedShell(activePage) {
    const appHref = detectAppUrl();
    const isMobileApp = appHref === DATA.appUrls.onelink;
    document.querySelectorAll('[data-pw-app-link]').forEach((el) => {
      el.setAttribute('href', appHref);
      if (isMobileApp) el.removeAttribute('target');
      else {
        el.setAttribute('target', '_blank');
        el.setAttribute('rel', 'noopener noreferrer');
      }
    });

    document.querySelectorAll('[data-nav-page]').forEach((el) => {
      if (el.getAttribute('data-nav-page') === activePage) el.classList.add('active');
    });

    const menuBtn = document.getElementById('mobile-menu-toggle');
    const drawer = document.getElementById('mobile-drawer');
    if (menuBtn && drawer) {
      menuBtn.addEventListener('click', () => drawer.classList.toggle('open'));
    }

    const yearSpan = document.getElementById('footer-year');
    if (yearSpan) yearSpan.textContent = String(new Date().getFullYear());

    const popup = document.getElementById('lead-popup-backdrop');
    if (popup) {
      const KEY = 'pw_jam_lead_popup_dismissed';
      const closeBtn = document.getElementById('lead-popup-close');
      const closePopup = () => {
        popup.classList.remove('open');
        try { sessionStorage.setItem(KEY, '1'); } catch {}
      };
      if (closeBtn) closeBtn.addEventListener('click', closePopup);
      popup.addEventListener('click', (e) => { if (e.target === popup) closePopup(); });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && popup.classList.contains('open')) closePopup();
      });

      let dismissed = false;
      try { dismissed = sessionStorage.getItem(KEY) === '1'; } catch {}
      if (!dismissed) window.setTimeout(() => popup.classList.add('open'), 20000);
      initCounselingForm(popup.querySelector('form'), closePopup);
    }
  }

  function initAutoSlidingRow(wrapEl, speed = 34, scrollStep = 280) {
    if (!wrapEl) return;
    const track = wrapEl.querySelector('.slider-track');
    const leftBtn = wrapEl.querySelector('[data-slide="left"]');
    const rightBtn = wrapEl.querySelector('[data-slide="right"]');
    if (!track) return;

    let paused = false;
    let inView = true;
    let maxScroll = 0;
    let dir = 1;
    let accum = 0;
    let last = performance.now();

    const updateBounds = () => { maxScroll = Math.max(0, track.scrollWidth - track.clientWidth); };
    updateBounds();
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(updateBounds).observe(track);
    if (typeof IntersectionObserver !== 'undefined') {
      new IntersectionObserver(([e]) => { inView = e.isIntersecting; }, { rootMargin: '80px' }).observe(wrapEl);
    }

    wrapEl.addEventListener('mouseenter', () => (paused = true));
    wrapEl.addEventListener('mouseleave', () => (paused = false));
    wrapEl.addEventListener('touchstart', () => (paused = true), { passive: true });
    wrapEl.addEventListener('touchend', () => (paused = false), { passive: true });
    if (leftBtn) leftBtn.addEventListener('click', () => track.scrollBy({ left: -scrollStep, behavior: 'smooth' }));
    if (rightBtn) rightBtn.addEventListener('click', () => track.scrollBy({ left: scrollStep, behavior: 'smooth' }));
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    function tick(now) {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (!paused && inView && !document.hidden && maxScroll > 2) {
        accum += speed * dt * dir;
        const step = Math.trunc(accum);
        if (step !== 0) {
          accum -= step;
          track.scrollLeft += step;
          if (track.scrollLeft >= maxScroll - 1) dir = -1;
          else if (track.scrollLeft <= 1) dir = 1;
        }
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  function initCounselingForm(formTarget, onDone) {
    const forms =
      typeof formTarget === 'string'
        ? Array.from(document.querySelectorAll(`form#${formTarget}`))
        : formTarget
          ? [formTarget]
          : [];
    forms.forEach((form) => {
      if (!form || form.dataset.counselingInit === '1') return;
      form.dataset.counselingInit = '1';
      bindSingleCounselingForm(form, onDone);
    });
  }

  function bindSingleCounselingForm(form, onDone) {
    const nameInput = form.querySelector('[data-field="name"]');
    const phoneInput = form.querySelector('[data-field="phone"]');
    const phoneHint = form.querySelector('[data-field="phone-hint"]');
    const phoneCount = form.querySelector('[data-field="phone-count"]');
    const subjectSelect = form.querySelector('[data-field="subject"]');
    const yearSelect = form.querySelector('[data-field="year"]');
    const submitBtn = form.querySelector('[type="submit"]');
    const formBody = form.querySelector('[data-form-body]');
    const successBody = form.querySelector('[data-form-success]');
    const resetBtn = form.querySelector('[data-form-reset]');

    if (phoneInput) {
      phoneInput.addEventListener('input', () => {
        const cleaned = sanitizeIndianPhone(phoneInput.value);
        phoneInput.value = cleaned;
        if (phoneCount) phoneCount.textContent = `${cleaned.length}/10`;
        if (phoneHint && cleaned.length === 10) {
          phoneHint.textContent = 'Enter 10 digits only (no leading 0 or +91).';
          phoneHint.style.color = '#71717a';
        }
      });
    }

    if (yearSelect && submitBtn) {
      yearSelect.addEventListener('change', () => {
        submitBtn.textContent = `Get Free IIT JAM ${yearSelect.value} Roadmap →`;
      });
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = (nameInput?.value || '').trim();
      const phone = phoneInput?.value || '';
      if (!name) return;
      if (phone.length !== 10) {
        if (phoneHint) {
          phoneHint.textContent = 'Please enter a valid 10-digit mobile number (without 0 or +91).';
          phoneHint.style.color = '#f87171';
        }
        return;
      }
      const nameOut = form.querySelector('[data-success-name]');
      const subjOut = form.querySelector('[data-success-subject]');
      const phoneOut = form.querySelector('[data-success-phone]');
      if (nameOut) nameOut.textContent = name;
      if (subjOut) subjOut.textContent = subjectSelect?.value || 'IIT JAM';
      if (phoneOut) phoneOut.textContent = phone;
      if (formBody) formBody.style.display = 'none';
      if (successBody) successBody.style.display = 'block';
    });

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        form.reset();
        if (phoneCount) phoneCount.textContent = '0/10';
        if (submitBtn) submitBtn.textContent = 'Get Free IIT JAM 2028 Roadmap →';
        if (successBody) successBody.style.display = 'none';
        if (formBody) formBody.style.display = 'block';
        if (onDone) onDone();
      });
    }
  }

  function initHomePage() {
    let selectedCategory = 'ALL';
    let searchQuery = '';
    const expanded = {};

    const quickTrack = document.getElementById('subject-highlights-track');
    const pillsTrack = document.getElementById('category-pills-track');
    const playlistsGrid = document.getElementById('playlists-grid');
    const searchInput = document.getElementById('playlist-search');
    const searchClear = document.getElementById('playlist-search-clear');

    function renderQuickSelect() {
      if (!quickTrack) return;
      quickTrack.innerHTML = DATA.subjectHighlights
        .map(
          (item) => `
        <button type="button" class="subject-card ${selectedCategory === item.category ? 'active' : ''}" data-cat="${item.category}">
          <div class="subject-icon"><span class="font-mono-tech" style="font-size:10px;font-weight:700;">${item.code}</span></div>
          <div>
            <div class="font-mono-tech" style="font-size:10px;color:#71717a;font-weight:700;">IIT JAM ${item.code}</div>
            <div style="font-size:13px;font-weight:600;white-space:nowrap;">${item.name}</div>
          </div>
        </button>`
        )
        .join('');
      quickTrack.querySelectorAll('[data-cat]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const cat = btn.getAttribute('data-cat');
          selectedCategory = selectedCategory === cat ? 'ALL' : cat;
          renderQuickSelect();
          renderPills();
          renderPlaylists();
          document.getElementById('playlists')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      });
    }

    function renderPills() {
      if (!pillsTrack) return;
      pillsTrack.innerHTML = DATA.categories
        .map((c) => `<button type="button" class="filter-pill ${selectedCategory === c.id ? 'active' : ''}" data-pill="${c.id}">${c.label}</button>`)
        .join('');
      pillsTrack.querySelectorAll('[data-pill]').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedCategory = btn.getAttribute('data-pill');
          renderQuickSelect();
          renderPills();
          renderPlaylists();
        });
      });
    }

    function renderPlaylists() {
      if (!playlistsGrid) return;
      const q = searchQuery.trim().toLowerCase();
      const filtered = DATA.playlists.filter((pl) => {
        if (selectedCategory !== 'ALL' && pl.category !== selectedCategory) return false;
        if (!q) return true;
        return (
          pl.title.toLowerCase().includes(q) ||
          pl.subject.toLowerCase().includes(q) ||
          pl.instructor.toLowerCase().includes(q) ||
          pl.videos.some((v) => v.title.toLowerCase().includes(q))
        );
      });

      if (filtered.length === 0) {
        playlistsGrid.innerHTML = `
          <div style="width:100%;border:1px solid #111111;background:#f8f9fa;border-radius:1rem;padding:2.5rem;text-align:center;">
            <p class="font-display" style="font-size:1.1rem;margin:0;">No matching IIT JAM playlists or chapters found.</p>
            <button type="button" id="reset-playlist-filters" class="btn btn-secondary btn-sm" style="margin-top:1rem;">Reset Filters</button>
          </div>`;
        document.getElementById('reset-playlist-filters')?.addEventListener('click', () => {
          selectedCategory = 'ALL';
          searchQuery = '';
          if (searchInput) searchInput.value = '';
          if (searchClear) searchClear.style.display = 'none';
          renderQuickSelect();
          renderPills();
          renderPlaylists();
        });
        return;
      }

      playlistsGrid.innerHTML = filtered
        .map((pl) => {
          const first = pl.videos[0];
          const isExp = Boolean(expanded[pl.id]) || q.length > 0;
          const totalChapters = pl.videos.reduce((acc, v) => acc + v.chapters.length, 0);
          const chaptersHtml = isExp
            ? `<div class="chapters-drawer">
                ${pl.videos
                  .map(
                    (v) => `
                  <div style="padding-bottom:0.75rem;margin-bottom:0.75rem;border-bottom:1px solid #e4e4e7;">
                    <a href="playlists.html?playlist=${pl.id}&video=${v.id}" style="display:flex;justify-content:space-between;gap:0.5rem;font-size:12px;font-weight:600;color:#111111;">
                      <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${v.title}</span>
                      <span class="font-mono-tech" style="color:#71717a;flex-shrink:0;">${v.duration}</span>
                    </a>
                    <div style="margin-top:0.5rem;display:flex;flex-wrap:wrap;gap:0.35rem;">
                      ${v.chapters
                        .map(
                          (ch) => `<a href="playlists.html?playlist=${pl.id}&video=${v.id}&t=${ch.seconds}" class="chapter-chip"><span style="color:#0f766e;">${ch.timeLabel}</span> ${ch.title}</a>`
                        )
                        .join('')}
                    </div>
                  </div>`
                  )
                  .join('')}
              </div>`
            : '';

          return `
          <article class="playlist-card">
            <div>
              <a href="playlists.html?playlist=${pl.id}&video=${first.id}" class="playlist-thumb-link">
                <img src="https://i.ytimg.com/vi/${first.youtubeVideoId}/hqdefault.jpg" alt="${pl.title}" loading="lazy" decoding="async" class="playlist-thumb" />
                <div style="position:absolute;inset:0;background:linear-gradient(to top,rgba(0,0,0,0.85),rgba(0,0,0,0.15));"></div>
                <div style="position:absolute;top:10px;left:10px;display:flex;gap:6px;z-index:2;">
                  <span class="font-mono-tech" style="background:#0f766e;color:#ffffff;border:1px solid rgba(2,132,199,0.55);padding:3px 10px;border-radius:9999px;font-size:10px;font-weight:700;">${pl.category}</span>
                  <span class="font-mono-tech" style="background:rgba(17,19,24,0.92);color:#ffffff;border:1px solid rgba(255,255,255,0.32);padding:3px 10px;border-radius:9999px;font-size:10px;font-weight:600;">${pl.level}</span>
                </div>
                <div style="position:absolute;bottom:10px;left:10px;background:rgba(17,19,24,0.92);border:1px solid rgba(255,255,255,0.22);padding:3px 9px;border-radius:6px;font-size:10px;color:#ffffff;font-weight:600;z-index:2;" class="font-mono-tech">
                  ${pl.totalHours} · ${pl.videos.length} Lectures
                </div>
              </a>
              <div style="padding:1.125rem 1.125rem 0;">
                <h3 class="font-display playlist-title-clamp">${pl.title}</h3>
                <div class="font-mono-tech playlist-meta-line">
                  <span style="color:#111111;font-weight:600;">${pl.instructor}</span> · <span>${totalChapters} Chapters</span>
                </div>
                ${chaptersHtml}
              </div>
            </div>
            <div style="margin:1rem 1.125rem 1.125rem;padding-top:0.875rem;border-top:1px solid #e4e4e7;display:flex;justify-content:space-between;align-items:center;gap:0.5rem;">
              <a href="playlists.html?playlist=${pl.id}&video=${first.id}" class="btn btn-primary btn-sm">▶ Watch</a>
              <button type="button" data-toggle-ch="${pl.id}" class="btn btn-secondary btn-sm font-mono-tech">
                ${isExp ? 'Hide Chapters ▲' : `Chapters (${totalChapters}) ▼`}
              </button>
            </div>
          </article>`;
        })
        .join('');

      playlistsGrid.querySelectorAll('[data-toggle-ch]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-toggle-ch');
          expanded[id] = !expanded[id];
          renderPlaylists();
        });
      });
    }

    if (searchInput) {
      searchInput.addEventListener('input', () => {
        searchQuery = searchInput.value;
        if (searchClear) searchClear.style.display = searchQuery ? 'block' : 'none';
        renderPlaylists();
      });
    }
    if (searchClear) {
      searchClear.addEventListener('click', () => {
        searchQuery = '';
        if (searchInput) searchInput.value = '';
        searchClear.style.display = 'none';
        renderPlaylists();
      });
    }

    renderQuickSelect();
    renderPills();
    renderPlaylists();
    initAutoSlidingRow(document.getElementById('subject-slider-wrap'), 34, 240);
    initAutoSlidingRow(document.getElementById('playlists-slider-wrap'), 30, 360);

    // Student-POV Target Score & Institute Estimator
    const estStream = document.getElementById('est-stream');
    const estGoal = document.getElementById('est-goal');
    const estStage = document.getElementById('est-stage');
    const estOut = document.getElementById('jam-est-output');
    const EST_TABLE = {
      iisc: { air: 'AIR 1 – 60', marks: { PH: '68–76 / 100', CY: '66–74 / 100', MA: '62–72 / 100', BT: '74–82 / 100' }, tip: 'Zero-negative MSQ (20 marks) + NAT (40 marks) accuracy is the difference between AIR 250 and IISc/IITB.' },
      top4: { air: 'AIR 61 – 220', marks: { PH: '56–67 / 100', CY: '55–65 / 100', MA: '50–61 / 100', BT: '62–73 / 100' }, tip: 'Master past 10 years PYQs and virtual scientific calculator speed to lock 55+ marks cleanly.' },
      oldiit: { air: 'AIR 221 – 500', marks: { PH: '46–55 / 100', CY: '45–54 / 100', MA: '41–49 / 100', BT: '52–61 / 100' }, tip: 'High-weightage core chapters + DPPs give a reliable 45+ score even alongside college semester exams.' },
      nit: { air: 'AIR 501 – 1,400', marks: { PH: '36–45 / 100', CY: '35–44 / 100', MA: '32–40 / 100', BT: '42–51 / 100' }, tip: 'Focus on Section A accuracy and scoring NAT chapters to secure top NITs via CCMN.' },
    };
    const BATCH_LINKS = {
      saakaar: {
        PH: { name: 'Saakaar 2028 Physics', url: 'https://physicswallah.onelink.me/ZAZB/6rbqbbyp' },
        CY: { name: 'Saakaar 2028 Chemistry', url: 'https://physicswallah.onelink.me/ZAZB/5r7imxy4' },
        MA: { name: 'Saakaar 2028 Mathematics', url: 'https://physicswallah.onelink.me/ZAZB/tudkuptw' },
        BT: { name: 'Saakaar 2028 Biotechnology', url: 'https://physicswallah.onelink.me/ZAZB/vu74g35l' },
      },
      foundation: {
        PH: { name: 'Saakaar Foundation 2028 Physics', url: 'https://physicswallah.onelink.me/ZAZB/fzynr21q' },
        CY: { name: 'Saakaar Foundation 2028 Chemistry', url: 'https://physicswallah.onelink.me/ZAZB/vcx9nvz2' },
        MA: { name: 'Saakaar Foundation 2028 Maths', url: 'https://physicswallah.onelink.me/ZAZB/7beaphq9' },
        BT: { name: 'Saakaar Foundation 2028 Biotech', url: 'https://physicswallah.onelink.me/ZAZB/a0j66l02' },
      },
    };
    function renderEstimator() {
      if (!estOut || !estStream || !estGoal || !estStage) return;
      const st = estStream.value;
      const gl = estGoal.value;
      const sg = estStage.value;
      const row = EST_TABLE[gl];
      const batch = BATCH_LINKS[sg][st];
      estOut.innerHTML = `
        <div class="font-mono-tech" style="font-size:10px;font-weight:700;color:#0f766e;text-transform:uppercase;">Recommended Target · ${st}</div>
        <div class="jam-est-stats">
          <div class="jam-est-stat">
            <div class="font-mono-tech" style="font-size:10px;color:#52525b;">TARGET MARKS</div>
            <div class="font-display" style="font-size:1.25rem;font-weight:700;color:#0f766e;margin-top:2px;">${row.marks[st]}</div>
          </div>
          <div class="jam-est-stat">
            <div class="font-mono-tech" style="font-size:10px;color:#52525b;">SAFE AIR RANGE</div>
            <div class="font-display" style="font-size:1.25rem;font-weight:700;color:#111111;margin-top:2px;">${row.air}</div>
          </div>
        </div>
        <p style="margin:0.75rem 0 0;font-size:12.5px;line-height:1.5;color:#52525b;">${row.tip}</p>
        <div style="margin-top:0.9rem;">
          <a href="${batch.url}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm" style="width:100%;">Join ${batch.name} ↗</a>
        </div>`;
    }
    [estStream, estGoal, estStage].forEach((el) => el && el.addEventListener('change', renderEstimator));
    renderEstimator();

    // Why PW IIT JAM
    const whyTabs = document.getElementById('why-tabs-list');
    const whyDetail = document.getElementById('why-detail-card');
    let whyIdx = 0;

    function renderWhy() {
      if (whyTabs) {
        whyTabs.innerHTML = DATA.whyItems
          .map(
            (item, i) => `
          <button type="button" class="why-tab-btn ${i === whyIdx ? 'active' : ''}" data-why-idx="${i}">
            <div>
              <div class="font-mono-tech" style="font-size:10px;color:#71717a;font-weight:700;">${item.num} · ${item.tag}</div>
              <div class="font-display" style="font-size:1rem;font-weight:700;margin-top:2px;color:#111111;">${item.title}</div>
            </div>
            ${i === whyIdx ? '<span style="color:#0f766e;font-size:12px;">▶</span>' : ''}
          </button>`
          )
          .join('');
        whyTabs.querySelectorAll('[data-why-idx]').forEach((btn) => {
          btn.addEventListener('click', () => {
            whyIdx = Number(btn.getAttribute('data-why-idx'));
            renderWhy();
          });
        });
      }
      if (whyDetail) {
        const item = DATA.whyItems[whyIdx];
        whyDetail.innerHTML = `
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;">
              <span class="font-mono-tech" style="font-size:11px;font-weight:700;color:#0f766e;">${item.num} · ${item.tag}</span>
              <span class="font-mono-tech" style="border:1px solid rgba(15,118,110,0.28);background:#f0fdfa;color:#0f766e;padding:2px 10px;border-radius:9999px;font-size:10px;">IIT JAM + CUET PG</span>
            </div>
            <h3 class="font-display" style="margin:0.85rem 0 0;font-size:1.5rem;font-weight:700;color:#111318;">${item.title}</h3>
            <p style="margin:0.6rem 0 0;font-size:14px;line-height:1.6;color:#52525b;">${item.description}</p>
            <div class="why-nodes-grid">
              ${item.nodes
                .map(
                  (n, ni) => `
                <div class="why-node-card">
                  <span class="font-mono-tech" style="width:22px;height:22px;border-radius:9999px;background:#f0fdfa;color:#0f766e;font-size:10px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${ni + 1}</span>
                  <div>
                    <div style="font-size:12.5px;font-weight:700;color:#111318;">${n.title}</div>
                    <div style="font-size:11px;color:#52525b;margin-top:2px;">${n.sub}</div>
                  </div>
                </div>`
                )
                .join('')}
            </div>
          </div>
          <div style="margin-top:1.5rem;padding-top:1rem;border-top:1px solid #e4e4e7;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0.75rem;">
            <span class="font-mono-tech" style="font-size:11px;color:#52525b;">PW IIT JAM · Saakaar 2028 Ecosystem</span>
            <a href="start.html" class="btn btn-primary btn-sm">Talk to IIT JAM Counselor →</a>
          </div>`;
      }
    }
    renderWhy();

    // 20 Faculty with Subject Filter + Horizontal Slideshow + Hover Expand
    const facPills = document.getElementById('faculty-subject-pills');
    const facWrap = document.getElementById('faculty-accordion');
    const facDots = document.getElementById('faculty-dots');
    const facSubjects = ['All', 'Physics', 'Chemistry', 'Mathematics', 'Biotechnology'];
    let activeFacSubj = 'All';
    let activeFac = 0;

    function setActiveFaculty(idx, shouldScroll = false) {
      if (!facWrap || idx === activeFac) return;
      activeFac = idx;
      facWrap.querySelectorAll('[data-fac-idx]').forEach((el) => {
        const isAct = Number(el.getAttribute('data-fac-idx')) === activeFac;
        el.classList.toggle('active', isAct);
        el.setAttribute('aria-expanded', String(isAct));
      });
      if (facDots) {
        facDots.querySelectorAll('[data-fac-dot]').forEach((dot) => {
          const isAct = Number(dot.getAttribute('data-fac-dot')) === activeFac;
          dot.style.width = isAct ? '24px' : '7px';
          dot.style.background = isAct ? '#0f766e' : '#d4d4d8';
        });
      }
      if (shouldScroll) {
        setTimeout(() => {
          facWrap.querySelectorAll('[data-fac-idx]')[activeFac]?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        }, 60);
      }
    }

    function renderFaculty() {
      const list = activeFacSubj === 'All' ? DATA.faculty : DATA.faculty.filter((f) => f.subject === activeFacSubj);
      if (activeFac >= list.length) activeFac = 0;

      if (facPills) {
        facPills.innerHTML = facSubjects
          .map((s) => `<button type="button" class="filter-pill ${s === activeFacSubj ? 'active' : ''}" data-fac-subj="${s}">${s === 'All' ? 'All (20)' : s}</button>`)
          .join('');
        facPills.querySelectorAll('[data-fac-subj]').forEach((btn) => {
          btn.addEventListener('click', () => {
            activeFacSubj = btn.getAttribute('data-fac-subj');
            activeFac = 0;
            renderFaculty();
            if (facWrap) facWrap.scrollLeft = 0;
          });
        });
      }

      if (!facWrap) return;
      facWrap.innerHTML = list
        .map((f, idx) => {
          const isActive = idx === activeFac;
          return `
        <div role="button" tabindex="0" class="faculty-acc-item ${isActive ? 'active' : ''}" data-fac-idx="${idx}" aria-expanded="${isActive}">
          <div class="faculty-acc-collapsed">
            <img src="${f.photoUrl}" alt="${f.name}" loading="lazy" decoding="async" />
            <div class="faculty-acc-collapsed-label">
              <div class="faculty-acc-collapsed-name">${f.name}</div>
              <div class="faculty-acc-collapsed-sub">${f.subject}</div>
            </div>
          </div>
          <div class="faculty-acc-expanded">
            <div class="faculty-acc-info">
              <div style="display:inline-flex;align-self:flex-start;background:#0f766e;color:#ffffff;padding:3px 11px;border-radius:9999px;font-size:10px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;" class="font-mono-tech">
                ${f.subject}
              </div>
              <h3 class="font-display" style="margin:0.6rem 0 0;font-size:1.55rem;font-weight:700;line-height:1.15;color:#111318;">${f.name}</h3>
              <p class="font-mono-tech" style="margin:0.3rem 0 0;font-size:11px;color:#0f766e;font-weight:600;">${f.role}</p>
              <ul style="margin:0.7rem 0 0;padding:0;list-style:none;display:flex;flex-direction:column;gap:0.35rem;font-size:12.5px;color:#3f3f46;line-height:1.45;">
                ${f.highlights.map((b) => `<li style="display:flex;gap:0.45rem;"><span style="color:#0284c7;font-weight:700;">•</span><span>${b}</span></li>`).join('')}
              </ul>
            </div>
            <div class="faculty-acc-portrait">
              <img src="${f.photoUrl}" alt="${f.name}" loading="lazy" decoding="async" />
            </div>
          </div>
        </div>`;
        })
        .join('');

      if (facDots) {
        facDots.innerHTML = list
          .map(
            (_, idx) => `
          <button type="button" data-fac-dot="${idx}" aria-label="Show faculty ${idx + 1}"
            style="height:7px;border-radius:9999px;border:none;padding:0;cursor:pointer;transition:width 0.3s ease,background 0.3s ease;width:${idx === activeFac ? '24px' : '7px'};background:${idx === activeFac ? '#0f766e' : '#d4d4d8'};"></button>`
          )
          .join('');
        facDots.querySelectorAll('[data-fac-dot]').forEach((dot) => {
          dot.addEventListener('click', () => {
            setActiveFaculty(Number(dot.getAttribute('data-fac-dot')), true);
          });
        });
      }

      facWrap.querySelectorAll('[data-fac-idx]').forEach((card) => {
        const idx = Number(card.getAttribute('data-fac-idx'));
        card.addEventListener('mouseenter', () => setActiveFaculty(idx, false));
        card.addEventListener('focusin', () => setActiveFaculty(idx, false));
        card.addEventListener('click', () => setActiveFaculty(idx, window.innerWidth < 1024));
      });
    }
    renderFaculty();
    initAutoSlidingRow(document.getElementById('faculty-slider-wrap'), 44, 340);

    // Home Result Photo Crossfade
    const homeResBg = document.getElementById('home-result-photo-bg');
    if (homeResBg && Array.isArray(DATA.resultPhotos) && DATA.resultPhotos.length) {
      let resPhotoIdx = 0;
      homeResBg.innerHTML = DATA.resultPhotos
        .map(
          (p, i) =>
            `<img src="${p.src}" alt="${p.alt}" loading="lazy" decoding="async" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:opacity 0.7s ease;opacity:${i === 0 ? 1 : 0};" />`
        )
        .join('');
      const imgs = homeResBg.querySelectorAll('img');
      if (imgs.length > 1) {
        setInterval(() => {
          imgs[resPhotoIdx].style.opacity = '0';
          resPhotoIdx = (resPhotoIdx + 1) % imgs.length;
          imgs[resPhotoIdx].style.opacity = '1';
        }, 3500);
      }
    }

    // Home Toppers Mini Grid
    const toppersStrip = document.getElementById('home-toppers-strip');
    if (toppersStrip) {
      toppersStrip.innerHTML = DATA.rankers
        .slice(0, 6)
        .map(
          (r) => `
        <a href="results.html" style="border:1px solid #e4e4e7;background:#ffffff;border-radius:1rem;padding:0.65rem 0.5rem;text-align:center;display:block;min-width:0;">
          <div style="width:48px;height:48px;margin-inline:auto;border-radius:9999px;border:1.5px solid rgba(15,118,110,0.3);background:#f0fdfa;display:flex;align-items:center;justify-content:center;">
            <span class="font-display" style="font-weight:700;font-size:13px;color:#0f766e;">${getInitials(r.name)}</span>
          </div>
          <div class="font-display" style="margin-top:6px;font-size:11px;font-weight:700;color:#111318;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${r.name}</div>
          <div class="font-mono-tech" style="margin-top:2px;font-size:10px;font-weight:700;color:#0f766e;">${r.rank}</div>
          <div style="margin-top:1px;font-size:10px;color:#52525b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${r.branch}</div>
        </a>`
        )
        .join('');
    }

    // Community Channels (display-only, no YouTube redirection)
    const chanList = document.getElementById('community-channels-list');
    if (chanList) {
      chanList.innerHTML = DATA.channels
        .map(
          (ch) => `
        <div class="channel-row" style="cursor:default;">
          <div style="min-width:0;">
            <div style="font-size:13px;font-weight:700;color:#111111;">${ch.name}</div>
            <div class="font-mono-tech" style="font-size:11px;color:#52525b;">${ch.handle}</div>
          </div>
          <span class="font-mono-tech" style="font-size:11px;font-weight:700;color:#0f766e;">${ch.subs}</span>
        </div>`
        )
        .join('');
    }

    initCounselingForm('iit-jam-counseling-form');
  }

  function initResultsPage() {
    const resGallery = document.getElementById('results-photo-gallery');
    if (resGallery && Array.isArray(DATA.resultPhotos)) {
      resGallery.innerHTML = DATA.resultPhotos
        .map((p) => `<div class="results-photo-card"><img src="${p.src}" alt="${p.alt}" loading="lazy" decoding="async" /></div>`)
        .join('');
    }

    const rankTrack = document.getElementById('rankers-slider-track');
    if (rankTrack) {
      rankTrack.innerHTML = DATA.rankers
        .map(
          (r) => `
        <div style="width:240px;flex-shrink:0;border:1px solid #e4e4e7;background:#ffffff;border-radius:1rem;padding:1.1rem;display:flex;flex-direction:column;justify-content:space-between;">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;">
              <span class="font-mono-tech" style="background:#0f766e;color:#ffffff;padding:2px 9px;border-radius:9999px;font-size:11px;font-weight:700;">${r.rank}</span>
              <span class="font-mono-tech" style="font-size:10px;color:#52525b;">${r.batch}</span>
            </div>
            <h3 class="font-display" style="margin:0.75rem 0 0;font-size:1.05rem;font-weight:700;color:#111318;">${r.name}</h3>
            <p class="font-mono-tech" style="margin:2px 0 0;font-size:11px;color:#0f766e;font-weight:600;">${r.branch}</p>
            <p style="margin:0.65rem 0 0;font-size:12.5px;line-height:1.5;color:#52525b;">“${r.quote}”</p>
          </div>
        </div>`
        )
        .join('');
      initAutoSlidingRow(document.getElementById('rankers-slider-wrap'), 38, 260);
    }

    const resVideos = Array.isArray(DATA.resultVideos) && DATA.resultVideos.length ? DATA.resultVideos : DATA.officialVideos;
    let activeVid = resVideos[0];
    const playerIframe = document.getElementById('results-video-iframe');
    const playerTitle = document.getElementById('results-video-title');
    const playerDesc = document.getElementById('results-video-desc');
    const playerMeta = document.getElementById('results-video-meta');
    const vidGrid = document.getElementById('results-videos-grid');

    function renderVideos() {
      if (playerIframe) mountYoutubePlayer(playerIframe, activeVid.youtubeVideoId, 0);
      if (playerTitle) playerTitle.textContent = activeVid.title;
      if (playerDesc) playerDesc.textContent = activeVid.description;
      if (playerMeta) {
        playerMeta.innerHTML = `${activeVid.channelName} · ${activeVid.tag} · <a href="https://www.youtube.com/watch?v=${activeVid.youtubeVideoId}" target="_blank" rel="noopener noreferrer" style="color:#0f766e;font-weight:700;text-decoration:underline;">Watch on YouTube ↗</a>`;
      }
      if (vidGrid) {
        vidGrid.innerHTML = resVideos
          .map(
            (v) => `
          <button type="button" data-res-vid="${v.id}" style="width:min(78vw,255px);flex-shrink:0;text-align:left;overflow:hidden;border-radius:1rem;border:1.5px solid ${v.id === activeVid.id ? '#0f766e' : '#e4e4e7'};background:#ffffff;padding:0;color:#111111;display:flex;flex-direction:column;justify-content:space-between;">
            <div style="position:relative;aspect-ratio:16/9;background:#111111;width:100%;">
              <img src="https://i.ytimg.com/vi/${v.youtubeVideoId}/hqdefault.jpg" alt="${v.title}" loading="lazy" decoding="async" style="width:100%;height:100%;object-fit:cover;" />
            </div>
            <div style="padding:0.875rem;flex:1;display:flex;flex-direction:column;justify-content:space-between;gap:0.4rem;">
              <div class="font-display playlist-title-clamp" style="font-size:13px;">${v.title}</div>
              <div class="font-mono-tech playlist-meta-line" style="margin-top:0;font-size:11px;">${v.channelName}</div>
            </div>
          </button>`
          )
          .join('');
        vidGrid.querySelectorAll('[data-res-vid]').forEach((btn) => {
          btn.addEventListener('click', () => {
            activeVid = resVideos.find((x) => x.id === btn.getAttribute('data-res-vid')) || activeVid;
            renderVideos();
          });
        });
      }
    }
    renderVideos();
    initAutoSlidingRow(document.getElementById('results-videos-slider-wrap'), 32, 275);

    const storiesTrack = document.getElementById('stories-track');
    if (storiesTrack) {
      storiesTrack.innerHTML = DATA.stories
        .map(
          (s) => `
        <div style="width:min(82vw,340px);flex-shrink:0;border:1px solid #e4e4e7;background:#f8f9fa;border-radius:1rem;padding:1.25rem;display:flex;flex-direction:column;justify-content:space-between;">
          <div>
            <span class="font-mono-tech" style="display:inline-block;border:1px solid rgba(15,118,110,0.28);background:#f0fdfa;color:#0f766e;padding:2px 10px;border-radius:9999px;font-size:11px;">${s.highlight}</span>
            <p style="margin:0.85rem 0 0;font-size:13.5px;line-height:1.65;color:#3f3f46;">“${s.quote}”</p>
          </div>
          <div style="margin-top:1rem;padding-top:0.75rem;border-top:1px solid #e4e4e7;">
            <div class="font-display" style="font-weight:700;font-size:14px;">${s.name}</div>
            <div class="font-mono-tech" style="font-size:11px;color:#52525b;">${s.meta}</div>
          </div>
        </div>`
        )
        .join('');
      initAutoSlidingRow(document.getElementById('stories-slider-wrap'), 30, 320);
    }
  }

  function initPlaylistsPage() {
    const params = new URLSearchParams(window.location.search);
    let activePl = DATA.playlists.find((p) => p.id === params.get('playlist')) || DATA.playlists[0];
    let activeVid = activePl.videos.find((v) => v.id === params.get('video')) || activePl.videos[0];
    let startSec = Number(params.get('t') || 0);

    const switcher = document.getElementById('player-playlist-switcher');
    const iframe = document.getElementById('player-iframe');
    const vidTitle = document.getElementById('player-video-title');
    const vidMeta = document.getElementById('player-video-meta');
    const chaptersBox = document.getElementById('player-chapters');
    const listBox = document.getElementById('player-lecture-list');

    function renderPlayer() {
      if (switcher) {
        switcher.innerHTML = DATA.playlists
          .map((pl) => `<button type="button" class="filter-pill ${pl.id === activePl.id ? 'active' : ''}" data-pl="${pl.id}">[${pl.category}] ${pl.subject}</button>`)
          .join('');
        switcher.querySelectorAll('[data-pl]').forEach((btn) => {
          btn.addEventListener('click', () => {
            activePl = DATA.playlists.find((p) => p.id === btn.getAttribute('data-pl')) || activePl;
            activeVid = activePl.videos[0];
            startSec = 0;
            renderPlayer();
          });
        });
      }
      if (iframe) mountYoutubePlayer(iframe, activeVid.youtubeVideoId, startSec);
      if (vidTitle) vidTitle.textContent = activeVid.title;
      if (vidMeta) {
        vidMeta.innerHTML = `${activePl.channelName} · ${activeVid.instructor} · ${activeVid.duration} · <a href="https://www.youtube.com/watch?v=${activeVid.youtubeVideoId}" target="_blank" rel="noopener noreferrer" style="color:#0f766e;font-weight:700;text-decoration:underline;">Watch on YouTube ↗</a>`;
      }
      if (chaptersBox) {
        chaptersBox.innerHTML = activeVid.chapters
          .map((ch) => `<button type="button" class="chapter-chip" data-seek="${ch.seconds}"><span style="color:#0f766e;">${ch.timeLabel}</span> ${ch.title}</button>`)
          .join('');
        chaptersBox.querySelectorAll('[data-seek]').forEach((btn) => {
          btn.addEventListener('click', () => {
            startSec = Number(btn.getAttribute('data-seek') || 0);
            renderPlayer();
          });
        });
      }
      if (listBox) {
        listBox.innerHTML = activePl.videos
          .map(
            (v, idx) => `
          <button type="button" data-vid="${v.id}" style="width:100%;text-align:left;padding:0.75rem;border-radius:0.75rem;border:1px solid ${v.id === activeVid.id ? '#0f766e' : '#111111'};background:${v.id === activeVid.id ? '#f0fdfa' : '#f8f9fa'};color:#111111;">
            <div class="font-mono-tech" style="font-size:10px;color:#71717a;">Lecture ${idx + 1} · ${v.duration}</div>
            <div style="font-size:13px;font-weight:600;margin-top:3px;">${v.title}</div>
          </button>`
          )
          .join('');
        listBox.querySelectorAll('[data-vid]').forEach((btn) => {
          btn.addEventListener('click', () => {
            activeVid = activePl.videos.find((v) => v.id === btn.getAttribute('data-vid')) || activeVid;
            startSec = 0;
            renderPlayer();
          });
        });
      }
    }
    renderPlayer();
  }

  function initFaqsPage() {
    const pills = document.getElementById('faq-category-pills');
    const list = document.getElementById('faq-accordion-list');
    const cats = ['All', ...new Set(DATA.faqs.map((f) => f.category))];
    let activeCat = 'All';
    let openId = DATA.faqs[0]?.id || null;

    function renderFaqs() {
      if (pills) {
        pills.innerHTML = cats
          .map((c) => `<button type="button" class="filter-pill ${c === activeCat ? 'active' : ''}" data-faq-cat="${c}">${c}</button>`)
          .join('');
        pills.querySelectorAll('[data-faq-cat]').forEach((btn) => {
          btn.addEventListener('click', () => {
            activeCat = btn.getAttribute('data-faq-cat');
            renderFaqs();
          });
        });
      }
      if (list) {
        const items = activeCat === 'All' ? DATA.faqs : DATA.faqs.filter((f) => f.category === activeCat);
        list.innerHTML = items
          .map((f) => {
            const isOpen = openId === f.id;
            return `
            <div style="border-radius:1rem;border:1px solid ${isOpen ? '#0f766e' : '#111111'};background:#ffffff;overflow:hidden;">
              <button type="button" data-faq-id="${f.id}" style="width:100%;display:flex;justify-content:space-between;align-items:flex-start;gap:1rem;padding:1.25rem;text-align:left;background:transparent;border:none;color:#111111;">
                <div>
                  <span style="display:inline-block;border:1px solid rgba(15,118,110,0.28);background:#f0fdfa;color:#0f766e;padding:2px 10px;border-radius:9999px;font-size:11px;margin-bottom:6px;">${f.category}</span>
                  <h2 class="font-display" style="margin:0;font-size:1.05rem;font-weight:600;">${f.question}</h2>
                </div>
                <span style="color:#71717a;font-size:14px;">${isOpen ? '▲' : '▼'}</span>
              </button>
              ${isOpen ? `<div style="border-top:1px solid #e4e4e7;padding:1rem 1.25rem 1.25rem;font-size:14px;line-height:1.6;color:#3f3f46;">${f.answer}</div>` : ''}
            </div>`;
          })
          .join('');
        list.querySelectorAll('[data-faq-id]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const id = btn.getAttribute('data-faq-id');
            openId = openId === id ? null : id;
            renderFaqs();
          });
        });
      }
    }
    renderFaqs();
  }

  document.addEventListener('DOMContentLoaded', () => {
    const page = document.body.getAttribute('data-page') || 'home';
    initSharedShell(page);
    if (page === 'home') initHomePage();
    else if (page === 'results') initResultsPage();
    else if (page === 'playlists') initPlaylistsPage();
    else if (page === 'faqs') initFaqsPage();
    else if (page === 'start') initCounselingForm('iit-jam-counseling-form');
  });
})();
