(function () {
  const STORAGE_KEY = 'social_studies_3tech_progress_v1';
  const LESSONS = window.LESSONS_DATA || [];

  const RANKS = [
    { minXp: 0, title: 'مستكشف مبتدئ', icon: '🌱' },
    { minXp: 150, title: 'باحث المعادن', icon: '⛏️' },
    { minXp: 350, title: 'مهندس الطاقة', icon: '⚡' },
    { minXp: 600, title: 'خبير النقل والتجارة', icon: '🚢' },
    { minXp: 950, title: 'بطل الدراسات', icon: '🏆' },
    { minXp: 1400, title: 'أسطورة المنهج', icon: '👑' }
  ];

  const TYPE_LABELS = {
    mcq: 'اختر الإجابة الصحيحة',
    tf: 'صح أم خطأ',
    correct: 'صوّب ما تحته خط',
    fill: 'أكمل العبارة',
    essay: 'سؤال مقالي وتطبيقي'
  };

  // ==================== STATE ====================
  let state = loadState();
  let session = {
    mode: 'lesson', // 'lesson' | 'marathon' | 'mistakes'
    lessonId: null,
    filterType: 'all',
    questions: [],
    currentIndex: 0,
    combo: 0,
    sessionXp: 0,
    results: {} // { [qId]: { status: 'correct'|'partial'|'wrong', userAnswer: any, xp: number } }
  };

  function defaultState() {
    return {
      studentName: 'بطل الدراسات',
      darkMode: false,
      soundEnabled: true,
      xp: 0,
      bestStreak: 0,
      currentStreak: 0,
      solved: {}, // { [qId]: 'correct' | 'partial' | 'wrong' }
      mistakes: [], // array of qId
      lessonBest: {} // { [lessonId]: { percent: number, stars: number } }
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      return { ...defaultState(), ...JSON.parse(raw) };
    } catch {
      return defaultState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota issues
    }
  }

  // ==================== ARABIC NORMALIZATION & SMART EVALUATION ====================
  function normalizeArabic(text) {
    if (!text) return '';
    const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
    let s = String(text).trim().toLowerCase();
    // Convert Arabic-Indic digits to Western digits
    s = s.replace(/[٠-٩]/g, (d) => String(arabicDigits.indexOf(d)));
    // Remove diacritics / tashkeel & tatweel
    s = s.replace(/[\u064B-\u065F\u0670\u0640]/g, '');
    // Normalize Alef, Teh Marbuta, Alef Maksura, Waw/Yeh Hamza
    s = s
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .replace(/ؤ/g, 'و')
      .replace(/ئ/g, 'ي');
    // Remove punctuation except digits and dots inside numbers
    s = s.replace(/[^\w\u0600-\u06FF.%/-]+/g, ' ');
    s = s.replace(/\s+/g, ' ').trim();
    return s;
  }

  function matchesAccepted(userInput, acceptedList) {
    const normUser = normalizeArabic(userInput);
    if (!normUser) return false;
    // Also strip leading "ال" for flexibility
    const normUserNoAl = normUser.replace(/\bال/g, '');
    return acceptedList.some((ans) => {
      const normAns = normalizeArabic(ans);
      const normAnsNoAl = normAns.replace(/\bال/g, '');
      return (
        normUser === normAns ||
        normUserNoAl === normAnsNoAl ||
        (normAns.length >= 3 && normUser.includes(normAns))
      );
    });
  }

  function evaluateEssay(userText, concepts) {
    const normUser = normalizeArabic(userText);
    const normUserNoAl = normUser.replace(/\bال/g, '');
    const breakdown = concepts.map((c) => {
      const matched = c.keywords.some((kw) => {
        const nkw = normalizeArabic(kw);
        const nkwNoAl = nkw.replace(/\bال/g, '');
        return normUser.includes(nkw) || normUserNoAl.includes(nkwNoAl);
      });
      return { label: c.label, matched };
    });
    const hitCount = breakdown.filter((b) => b.matched).length;
    const ratio = concepts.length ? hitCount / concepts.length : 0;
    return { breakdown, hitCount, total: concepts.length, ratio };
  }

  // ==================== DOM HELPERS ====================
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function getQuestionById(qId) {
    for (const lesson of LESSONS) {
      const found = lesson.questions.find((q) => q.id === qId);
      if (found) return { lesson, question: found };
    }
    return null;
  }

  function getRank(xp) {
    let current = RANKS[0];
    for (const r of RANKS) {
      if (xp >= r.minXp) current = r;
    }
    return current;
  }

  function formatPromptHtml(q) {
    let html = escapeHtml(q.prompt);
    if (q.type === 'correct') {
      html = html.replace(/\{\{err:([^}]+)\}\}/g, '<span class="underlined-err">$1</span>');
    } else if (q.type === 'fill') {
      let idx = 0;
      html = html.replace(/\{\{blank\}\}/g, () => {
        idx += 1;
        return `<span class="blank-slot">(${idx}) ........</span>`;
      });
    }
    return html;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ==================== HUD & HOME RENDERING ====================
  function updateHud() {
    $('#hud-xp').textContent = state.xp;
    $('#hud-streak').textContent = state.currentStreak;
    const rank = getRank(state.xp);
    $('#hud-rank').textContent = rank.title;
    $('#hud-rank-icon').textContent = rank.icon;

    $('#btn-sound').textContent = state.soundEnabled ? '🔊' : '🔇';
    $('#btn-theme').textContent = state.darkMode ? '☀️' : '🌙';
    document.body.classList.toggle('dark', state.darkMode);
    if (window.SoundFX) window.SoundFX.setEnabled(state.soundEnabled);
  }

  function renderHome() {
    updateHud();
    $('#student-name-display').textContent = state.studentName;
    $('#mistakes-count').textContent = state.mistakes.length;

    const totalQuestions = LESSONS.reduce((acc, l) => acc + l.questions.length, 0);
    const solvedIds = Object.keys(state.solved);
    const correctCount = solvedIds.filter((id) => state.solved[id] === 'correct').length;
    const partialCount = solvedIds.filter((id) => state.solved[id] === 'partial').length;
    const masteryPct = totalQuestions
      ? Math.round(((correctCount + partialCount * 0.6) / totalQuestions) * 100)
      : 0;

    const circumference = 2 * Math.PI * 56; // 351.86
    const offset = circumference - (masteryPct / 100) * circumference;
    $('#overall-ring').style.strokeDashoffset = offset.toFixed(2);
    $('#overall-percent').textContent = `${masteryPct}%`;
    $('#stat-answered').textContent = solvedIds.length;
    $('#stat-correct').textContent = correctCount;

    let badgesEarned = 0;
    const grid = $('#lessons-grid');
    grid.innerHTML = '';

    LESSONS.forEach((lesson) => {
      const qCount = lesson.questions.length;
      const doneCorrect = lesson.questions.filter((q) => state.solved[q.id] === 'correct').length;
      const doneAny = lesson.questions.filter((q) => Boolean(state.solved[q.id])).length;
      const pct = Math.round((doneCorrect / qCount) * 100);
      const best = state.lessonBest[lesson.id];
      const stars = best ? best.stars : (pct >= 90 ? 3 : pct >= 70 ? 2 : pct >= 40 ? 1 : 0);
      if (stars >= 2) badgesEarned += 1;

      const starsHtml = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);

      const card = document.createElement('article');
      card.className = `lesson-card${stars === 3 ? ' mastered' : ''}`;
      card.innerHTML = `
        <div class="lesson-card-top">
          <div style="display:flex;gap:12px;align-items:flex-start;">
            <div class="lesson-icon-box">${lesson.icon}</div>
            <div>
              <span class="lesson-num-badge">${lesson.number}</span>
              <h3>${escapeHtml(lesson.title)}</h3>
            </div>
          </div>
          <div class="lesson-stars" title="التقييم">${starsHtml}</div>
        </div>
        <p class="lesson-teaser">${escapeHtml(lesson.teaser)}</p>
        <div>
          <div class="lesson-meta-row">
            <span>تم حل ${doneAny} من ${qCount} سؤال</span>
            <span>إتقان ${pct}%</span>
          </div>
          <div class="progress-track" style="margin-top:6px;">
            <div class="progress-fill" style="width:${pct}%"></div>
          </div>
        </div>
        <div class="lesson-card-actions">
          <button class="btn btn-primary btn-start-lesson" data-id="${lesson.id}">
            <span>🎯</span> ابدأ التحدي والأسئلة
          </button>
          <button class="btn btn-amber btn-summary-lesson" data-id="${lesson.id}" title="تلخيص سريع للدرس">
            📖 ملخص
          </button>
          ${LESSON_MAPS[lesson.id] ? `<button class="btn btn-map btn-map-lesson" data-id="${lesson.id}" title="عرض خريطة الدرس">
            <img class="map-thumb" src="${LESSON_MAPS[lesson.id][0].src}" alt="" loading="lazy" />
            <span class="map-btn-text"><strong>🗺️ خريطة الدرس</strong><small>اضغط للعرض والتكبير</small></span>
            <span class="map-btn-arrow" aria-hidden="true">‹</span>
          </button>` : ''}
        </div>
      `;
      grid.appendChild(card);
    });

    $('#stat-badges').textContent = `${badgesEarned}/${LESSONS.length}`;
  }

  function showView(viewId) {
    $$('.view').forEach((v) => v.classList.remove('active'));
    $(`#${viewId}`).classList.add('active');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }


  // ==================== LESSON MAPS ====================
  const LESSON_MAPS = {
    1: [{ src: 'assets/maps/lesson-1-mining-regions.jpg', label: 'المناطق التعدينية', title: 'خريطة أهم المناطق التعدينية الثلاث في مصر', caption: 'المناطق التعدينية الثلاث ومواضع المعادن الرئيسية في كل منطقة.' }],
    2: [{ src: 'assets/maps/lesson-2-iron-phosphate.jpg', label: 'الحديد والفوسفات', title: 'خريطة توزيع خام الحديد والفوسفات في مصر', caption: 'مقارنة بين مناطق الحديد ومناطق الفوسفات.' }],
    3: [{ src: 'assets/maps/lesson-3-phosphate-manganese.jpg', label: 'الفوسفات والمنجنيز', title: 'خريطة توزيع أهم مناطق الفوسفات والمنجنيز', caption: 'مناجم الفوسفات ومناجم المنجنيز.' }],
    4: [{ src: 'assets/maps/lesson-4-gypsum-salt.jpg', label: 'الجبس والملح', title: 'خريطة توزيع أهم مناطق الجبس وملح الطعام', caption: 'مناطق استخراج الجبس والملاحات.' }],
    5: [{ src: 'assets/maps/lesson-5-energy-sources.jpg', label: 'مصادر الطاقة', title: 'خريطة مصادر الطاقة المتجددة وغير المتجددة', caption: 'أمثلة على مواقع الطاقة المتجددة والوقود الأحفوري في مصر.' }],
    6: [{ src: 'assets/maps/lesson-6-petroleum.jpg', label: 'البترول والتكرير', title: 'خريطة حقول البترول ومعامل التكرير في مصر', caption: 'حقول البترول ومعامل التكرير وخط سوميد.' }],
    7: [{ src: 'assets/maps/lesson-7-natural-gas.jpg', label: 'الغاز الطبيعي', title: 'خريطة أهم حقول الغاز الطبيعي في مصر', caption: 'حقول الغاز القديمة والاكتشافات الحديثة.' }],
    8: [{ src: 'assets/maps/lesson-8-electricity.jpg', label: 'الكهرباء', title: 'خريطة توليد الكهرباء في مصر', caption: 'الكهرباء المائية والنووية ومنخفض القطارة والمناطق الكهربية.' }],
    9: [{ src: 'assets/maps/lesson-9-land-water-transport.jpg', label: 'النقل البري والمائي', title: 'خريطة النقل البري والمائي في مصر', caption: 'السكك الحديدية والطرق وقناة السويس والترع الملاحية.' }],
    10: [{ src: 'assets/maps/lesson-10-airports.jpg', label: 'المطارات', title: 'خريطة النقل الجوي وأهم المطارات المصرية', caption: 'أهم المطارات المصرية المذكورة في الدرس.' }, { src: 'assets/maps/lesson-10-sea-ports.jpg', label: 'الموانئ', title: 'خريطة النقل البحري وأهم الموانئ البحرية في مصر', caption: 'أهم الموانئ البحرية المصرية ودور قناة السويس.' }],
  };
  const MAP_LIST = Object.keys(LESSON_MAPS).flatMap((id) => LESSON_MAPS[id].map((m) => ({ ...m, lessonId: Number(id) })));
  let mapIndex = 0;

  const mapViewer = { zoom: 1, min: 1, max: 3.5 };

  function applyMapZoom(z) {
    mapViewer.zoom = Math.min(mapViewer.max, Math.max(mapViewer.min, z));
    const stage = $('#map-stage');
    const img = $('#lesson-map-image');
    // zoom 100% = the whole map fits inside the viewer (map ratio 864:1152)
    const fitW = Math.max(180, Math.min(stage.clientWidth - 8, (stage.clientHeight - 8) * 0.75));
    img.style.width = `${Math.round(fitW * mapViewer.zoom)}px`;
    $('#map-zoom-label').textContent = `${Math.round(mapViewer.zoom * 100)}%`;
    stage.classList.toggle('zoomed', mapViewer.zoom > 1);
    $('#btn-map-zoom-out').disabled = mapViewer.zoom <= mapViewer.min;
    $('#btn-map-zoom-in').disabled = mapViewer.zoom >= mapViewer.max;
  }

  function showMap(index) {
    mapIndex = (index + MAP_LIST.length) % MAP_LIST.length;
    const map = MAP_LIST[mapIndex];
    const lesson = LESSONS.find((l) => l.id === map.lessonId);
    $('#map-modal-lesson').textContent = `${lesson.number} • ${lesson.title}`;
    $('#map-modal-title').textContent = map.title;
    $('#map-caption').textContent = map.caption;
    const img = $('#lesson-map-image');
    img.src = map.src;
    img.alt = map.title;
    $('#btn-download-map').href = map.src;
    $$('.map-chip').forEach((chip, i) => {
      chip.classList.toggle('active', i === mapIndex);
      chip.setAttribute('aria-current', i === mapIndex ? 'true' : 'false');
    });
    applyMapZoom(1);
    $('#map-stage').scrollTop = 0;
    $('#map-stage').scrollLeft = 0;
    const strip = $('#map-strip');
    const chip = strip.children[mapIndex];
    const s = strip.getBoundingClientRect();
    const c = chip.getBoundingClientRect();
    strip.scrollLeft += (c.left + c.width / 2) - (s.left + s.width / 2);
    strip.scrollTop += (c.top + c.height / 2) - (s.top + s.height / 2);
  }

  function openMapModal(lessonId) {
    const index = MAP_LIST.findIndex((m) => m.lessonId === lessonId);
    if (index < 0) return;
    $('#map-modal').hidden = false;
    showMap(index);
  }

  function initMapViewer() {
    $('#map-strip').innerHTML = MAP_LIST.map((m, i) => `
      <button type="button" class="map-chip" data-index="${i}">
        <img src="${m.src}" alt="" loading="lazy" />
        <span><b>الدرس ${m.lessonId}</b>${m.label}</span>
      </button>`).join('');
    $('#map-strip').addEventListener('click', (e) => {
      const chip = e.target.closest('.map-chip');
      if (chip) showMap(Number(chip.dataset.index));
    });
    $('#btn-map-prev').addEventListener('click', () => showMap(mapIndex - 1));
    $('#btn-map-next').addEventListener('click', () => showMap(mapIndex + 1));
    $('#btn-atlas').addEventListener('click', () => { $('#map-modal').hidden = false; showMap(0); });
    document.addEventListener('keydown', (e) => {
      if ($('#map-modal').hidden) return;
      if (e.key === 'ArrowLeft') showMap(mapIndex + 1);
      if (e.key === 'ArrowRight') showMap(mapIndex - 1);
    });
  }

  // ==================== SUMMARY MODAL ====================
  function openSummaryModal(lessonId) {
    const lesson = LESSONS.find((l) => l.id === lessonId);
    if (!lesson) return;

    $('#summary-modal-title').textContent = `${lesson.number}: ${lesson.title}`;
    const body = $('#summary-modal-body');
    const branchIcons = ['🧭', '📍', '⛏️', '📚', '🌍', '⚙️'];
    const branchColors = ['blue', 'purple', 'orange', 'green', 'pink', 'teal'];

    body.innerHTML = `
      <div class="mindmap-wrap" dir="rtl">
        <div class="mindmap-center">
          <span class="mindmap-center-icon">💡</span>
          <span class="mindmap-center-label">الفكرة الرئيسية</span>
          <h3>${escapeHtml(lesson.title)}</h3>
        </div>
        <div class="mindmap-branches">
          ${lesson.summary.sections.map((sec, index) => `
            <section class="mindmap-branch ${branchColors[index % branchColors.length]}">
              <div class="mindmap-branch-heading">
                <span class="mindmap-branch-icon">${branchIcons[index % branchIcons.length]}</span>
                <h4>${escapeHtml(sec.heading)}</h4>
              </div>
              <div class="mindmap-leaves">
                ${sec.points.map((point, pointIndex) => `
                  <article class="mindmap-leaf">
                    <span class="mindmap-leaf-dot">${pointIndex + 1}</span>
                    <p>${escapeHtml(point)}</p>
                  </article>
                `).join('')}
              </div>
            </section>
          `).join('')}
        </div>
        ${lesson.summary.keyFacts && lesson.summary.keyFacts.length ? `
          <section class="mindmap-facts">
            <div class="mindmap-facts-heading">
              <span>⭐</span>
              <h4>أرقام وحقائق ذهبية للمراجعة السريعة</h4>
            </div>
            <div class="mindmap-facts-grid">
              ${lesson.summary.keyFacts.map((fact) => `<span class="mindmap-fact">${escapeHtml(fact)}</span>`).join('')}
            </div>
          </section>
        ` : ''}
      </div>
    `;

    $('#btn-start-from-summary').dataset.lessonId = lesson.id;
    $('#summary-modal').hidden = false;
  }

  // ==================== QUIZ ENGINE ====================
  function startLessonQuiz(lessonId, filterType = 'all') {
    const lesson = LESSONS.find((l) => l.id === lessonId);
    if (!lesson) return;

    session = {
      mode: 'lesson',
      lessonId,
      filterType,
      questions: filterType === 'all'
        ? [...lesson.questions]
        : lesson.questions.filter((q) => q.type === filterType),
      currentIndex: 0,
      combo: 0,
      sessionXp: 0,
      results: {}
    };

    $('#quiz-mode-badge').textContent = lesson.number;
    $('#btn-open-map').hidden = !LESSON_MAPS[lesson.id];
    $('#quiz-lesson-title').textContent = lesson.title;
    $('#btn-open-summary').hidden = false;
    $('#type-filters').hidden = false;
    updateFilterChips();

    $('#completion-card').hidden = true;
    $('#question-stage').hidden = false;
    showView('view-quiz');
    renderQuestion();
  }

  function startMarathon() {
    // Pick 20 diverse questions shuffled across all 10 lessons
    const pool = [];
    LESSONS.forEach((l) => {
      const shuffled = [...l.questions].sort(() => Math.random() - 0.5);
      pool.push(...shuffled.slice(0, 2));
    });
    pool.sort(() => Math.random() - 0.5);

    session = {
      mode: 'marathon',
      lessonId: null,
      filterType: 'all',
      questions: pool,
      currentIndex: 0,
      combo: 0,
      sessionXp: 0,
      results: {}
    };

    $('#quiz-mode-badge').textContent = '⚡ الماراثون الشامل';
    $('#quiz-lesson-title').textContent = 'تحدي الـ 10 دروس (20 سؤالاً متنوعاً)';
    $('#btn-open-summary').hidden = true;
    $('#type-filters').hidden = true;

    $('#completion-card').hidden = true;
    $('#question-stage').hidden = false;
    showView('view-quiz');
    renderQuestion();
  }

  function startMistakesReview() {
    if (!state.mistakes.length) {
      alert('رائع! لا توجد لديك أخطاء مسجلة في بنك الأخطاء حالياً 🎉');
      return;
    }
    const questions = [];
    state.mistakes.forEach((id) => {
      const item = getQuestionById(id);
      if (item) questions.push(item.question);
    });

    session = {
      mode: 'mistakes',
      lessonId: null,
      filterType: 'all',
      questions,
      currentIndex: 0,
      combo: 0,
      sessionXp: 0,
      results: {}
    };

    $('#quiz-mode-badge').textContent = '🎯 بنك الأخطاء';
    $('#quiz-lesson-title').textContent = `مراجعة وتصحيح الأخطاء (${questions.length} سؤال)`;
    $('#btn-open-summary').hidden = true;
    $('#type-filters').hidden = true;

    $('#completion-card').hidden = true;
    $('#question-stage').hidden = false;
    showView('view-quiz');
    renderQuestion();
  }

  function updateFilterChips() {
    $$('#type-filters .filter-chip').forEach((chip) => {
      chip.classList.toggle('active', chip.dataset.type === session.filterType);
    });
  }

  function renderDots() {
    const dotsWrap = $('#q-dots');
    dotsWrap.innerHTML = '';
    session.questions.forEach((q, idx) => {
      const btn = document.createElement('button');
      btn.className = 'q-dot';
      btn.textContent = idx + 1;
      if (idx === session.currentIndex) btn.classList.add('current');
      const res = session.results[q.id];
      if (res) {
        if (res.status === 'correct') btn.classList.add('is-correct');
        else if (res.status === 'partial') btn.classList.add('is-partial');
        else btn.classList.add('is-wrong');
      }
      btn.addEventListener('click', () => {
        session.currentIndex = idx;
        renderQuestion();
      });
      dotsWrap.appendChild(btn);
    });
    const cur = dotsWrap.querySelector('.current');
    if (cur) dotsWrap.scrollTop += cur.getBoundingClientRect().top - dotsWrap.getBoundingClientRect().top - 40;
  }

  function renderQuestion() {
    const total = session.questions.length;
    if (!total) {
      $('#q-prompt').textContent = 'لا توجد أسئلة مطابقة لهذا الفلتر.';
      $('#q-input-area').innerHTML = '';
      return;
    }

    const q = session.questions[session.currentIndex];
    const existing = session.results[q.id];

    $('#q-current-num').textContent = session.currentIndex + 1;
    $('#q-total-num').textContent = total;
    const answeredInSession = Object.keys(session.results).length;
    $('#quiz-progress-fill').style.width = `${Math.round((answeredInSession / total) * 100)}%`;

    if (session.combo >= 2) {
      $('#combo-badge').hidden = false;
      $('#combo-val').textContent = session.combo;
    } else {
      $('#combo-badge').hidden = true;
    }

    renderDots();

    const typeTag = $('#q-type-tag');
    typeTag.className = `q-type-tag type-${q.type}`;
    typeTag.textContent = q.subType || TYPE_LABELS[q.type];
    $('#q-points-tag').textContent = `+${q.points} نقطة`;

    // Show lesson origin badge during marathon/mistakes
    if (session.mode !== 'lesson') {
      const origin = getQuestionById(q.id);
      if (origin) {
        typeTag.textContent = `${q.subType} • ${origin.lesson.number}`;
      }
    }

    $('#q-prompt').innerHTML = formatPromptHtml(q);

    // Hint setup
    const hintWrap = $('#q-hint-wrap');
    const hintBox = $('#hint-box');
    if (q.hint && !existing) {
      hintWrap.hidden = false;
      hintBox.hidden = true;
      hintBox.textContent = q.hint;
    } else {
      hintWrap.hidden = true;
    }

    // Input Area
    const inputArea = $('#q-input-area');
    inputArea.innerHTML = '';

    const btnCheck = $('#btn-check-q');
    const btnNext = $('#btn-next-q');
    const feedbackBox = $('#feedback-box');

    if (q.type === 'mcq') {
      btnCheck.hidden = true;
      const list = document.createElement('div');
      list.className = 'options-list';
      const letters = ['أ', 'ب', 'ج', 'د'];
      q.options.forEach((opt, idx) => {
        const btn = document.createElement('button');
        btn.className = 'option-btn';
        btn.innerHTML = `<span class="option-letter">${letters[idx]}</span><span>${escapeHtml(opt)}</span>`;
        if (existing) {
          btn.disabled = true;
          if (idx === q.answer) btn.classList.add('selected-correct');
          else if (idx === existing.userAnswer) btn.classList.add('selected-wrong');
        } else {
          btn.addEventListener('click', () => handleObjectiveChoice(q, idx));
        }
        list.appendChild(btn);
      });
      inputArea.appendChild(list);
    } else if (q.type === 'tf') {
      btnCheck.hidden = true;
      const list = document.createElement('div');
      list.className = 'options-list tf-grid';
      [
        { val: true, label: '✔️ العبارة صحيحة (صح)', icon: '✓' },
        { val: false, label: '✖️ العبارة خاطئة (خطأ)', icon: '✕' }
      ].forEach((item) => {
        const btn = document.createElement('button');
        btn.className = 'option-btn';
        btn.innerHTML = `<span class="option-letter">${item.icon}</span><span>${item.label}</span>`;
        if (existing) {
          btn.disabled = true;
          if (item.val === q.answer) btn.classList.add('selected-correct');
          else if (item.val === existing.userAnswer) btn.classList.add('selected-wrong');
        } else {
          btn.addEventListener('click', () => handleObjectiveChoice(q, item.val));
        }
        list.appendChild(btn);
      });
      inputArea.appendChild(list);
    } else if (q.type === 'correct') {
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.className = 'text-input';
      inp.id = 'input-correct-answer';
      inp.placeholder = 'اكتب التصويب الصحيح للكلمة التي تحتها خط...';
      if (existing) {
        inp.value = existing.userAnswer || '';
        inp.disabled = true;
      } else {
        inp.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') handleCorrectCheck(q);
        });
      }
      inputArea.appendChild(inp);
      btnCheck.hidden = Boolean(existing);
    } else if (q.type === 'fill') {
      const grid = document.createElement('div');
      grid.className = 'fill-multi-grid';
      q.blanks.forEach((b, idx) => {
        const row = document.createElement('div');
        row.className = 'fill-input-row';
        row.innerHTML = `<label for="fill-inp-${idx}">(${idx + 1}) ${escapeHtml(b.label)}:</label>`;
        const inp = document.createElement('input');
        inp.type = 'text';
        inp.className = 'text-input fill-inp';
        inp.id = `fill-inp-${idx}`;
        inp.placeholder = 'اكتب الإجابة المناسبة...';
        if (existing && Array.isArray(existing.userAnswer)) {
          inp.value = existing.userAnswer[idx] || '';
          inp.disabled = true;
        } else {
          inp.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') handleFillCheck(q);
          });
        }
        row.appendChild(inp);
        grid.appendChild(row);
      });
      inputArea.appendChild(grid);
      btnCheck.hidden = Boolean(existing);
    } else if (q.type === 'essay') {
      const ta = document.createElement('textarea');
      ta.className = 'essay-textarea';
      ta.id = 'input-essay-answer';
      ta.placeholder = 'اكتب إجابتك هنا بأسلوبك، وسيقوم النظام بتقييم النقاط الأساسية التي ذكرتها وعرض الإجابة النموذجية...';
      if (existing) {
        ta.value = existing.userAnswer || '';
        ta.disabled = true;
      }
      inputArea.appendChild(ta);
      btnCheck.hidden = Boolean(existing);
    }

    // Navigation Buttons
    $('#btn-prev-q').disabled = session.currentIndex === 0;
    if (existing) {
      btnNext.hidden = false;
      btnNext.textContent = session.currentIndex === total - 1 ? '🏁 عرض النتيجة النهائية' : 'السؤال التالي ⬅️';
      renderFeedback(q, existing);
    } else {
      btnNext.hidden = true;
      feedbackBox.hidden = true;
    }
  }

  // ==================== EVALUATION HANDLERS ====================
  function recordEvaluation(q, status, userAnswer, extra = {}) {
    let earnedXp = 0;
    if (status === 'correct') {
      session.combo += 1;
      const bonus = session.combo >= 3 ? 5 : 0;
      earnedXp = q.points + bonus;
      state.currentStreak += 1;
      if (state.currentStreak > state.bestStreak) state.bestStreak = state.currentStreak;
      if (window.SoundFX) window.SoundFX.correct();
    } else if (status === 'partial') {
      earnedXp = Math.round(q.points * 0.6);
      if (window.SoundFX) window.SoundFX.partial();
    } else {
      session.combo = 0;
      state.currentStreak = 0;
      if (window.SoundFX) window.SoundFX.wrong();
    }

    // Only award XP if not previously solved as 'correct' OR if upgrading from wrong/partial
    const prevSolved = state.solved[q.id];
    if (!prevSolved) {
      state.xp += earnedXp;
      session.sessionXp += earnedXp;
    } else if (prevSolved !== 'correct' && status === 'correct') {
      const diff = Math.round(q.points * 0.5);
      state.xp += diff;
      session.sessionXp += diff;
    }

    state.solved[q.id] = status;

    // Mistakes bank management
    if (status === 'wrong') {
      if (!state.mistakes.includes(q.id)) state.mistakes.push(q.id);
    } else if (status === 'correct') {
      state.mistakes = state.mistakes.filter((id) => id !== q.id);
    }

    session.results[q.id] = { status, userAnswer, xp: earnedXp, ...extra };
    saveState();
    updateHud();
    renderQuestion();
  }

  function handleObjectiveChoice(q, chosenVal) {
    const isCorrect = chosenVal === q.answer;
    recordEvaluation(q, isCorrect ? 'correct' : 'wrong', chosenVal);
  }

  function handleCorrectCheck(q) {
    const inp = $('#input-correct-answer');
    const val = inp ? inp.value.trim() : '';
    if (!val) {
      inp.focus();
      return;
    }
    const ok = matchesAccepted(val, q.accepted);
    recordEvaluation(q, ok ? 'correct' : 'wrong', val);
  }

  function handleFillCheck(q) {
    const inputs = $$('.fill-inp');
    const values = inputs.map((i) => i.value.trim());
    if (values.some((v) => !v)) {
      const empty = inputs.find((i) => !i.value.trim());
      if (empty) empty.focus();
      return;
    }
    const perBlankOk = q.blanks.map((b, idx) => matchesAccepted(values[idx], b.accepted));
    const hits = perBlankOk.filter(Boolean).length;
    let status = 'wrong';
    if (hits === q.blanks.length) status = 'correct';
    else if (hits > 0) status = 'partial';

    recordEvaluation(q, status, values, { perBlankOk });
  }

  function handleEssayCheck(q) {
    const ta = $('#input-essay-answer');
    const val = ta ? ta.value.trim() : '';
    if (!val) {
      ta.focus();
      return;
    }
    const evalRes = evaluateEssay(val, q.concepts);
    let status = 'wrong';
    if (evalRes.ratio >= 0.7) status = 'correct';
    else if (evalRes.ratio >= 0.35) status = 'partial';

    recordEvaluation(q, status, val, { essayEval: evalRes });
  }

  function renderFeedback(q, res) {
    const box = $('#feedback-box');
    box.hidden = false;
    box.className = `feedback-box ${res.status}`;

    const titles = {
      correct: '🎉 أحسنت! إجابة صحيحة وممتازة',
      partial: '✨ إجابة جزئية جيدة — راجع النقاط المتبقية',
      wrong: '💡 إجابة غير دقيقة — تعلّم الصواب الآن'
    };

    let bodyHtml = `
      <div class="feedback-title">
        <span>${titles[res.status]}</span>
        <span>${res.xp > 0 ? `+${res.xp} نقطة` : '0 نقطة'}</span>
      </div>
    `;

    if (q.type === 'mcq' || q.type === 'tf') {
      bodyHtml += `<p class="feedback-detail">${escapeHtml(q.explanation)}</p>`;
    } else if (q.type === 'correct' || q.type === 'fill') {
      bodyHtml += `
        <div class="model-answer-box">
          <strong>✔️ الإجابة الصحيحة:</strong>
          <div>${escapeHtml(q.displayAnswer)}</div>
        </div>
        <p class="feedback-detail" style="margin-top:8px;">${escapeHtml(q.explanation)}</p>
      `;
    } else if (q.type === 'essay') {
      const ev = res.essayEval;
      const pct = ev ? Math.round(ev.ratio * 100) : 0;
      bodyHtml += `
        <p class="feedback-detail">نسبة تطابق أفكارك مع عناصر الإجابة النموذجية: <strong>${pct}%</strong> (${ev.hitCount} من ${ev.total} عناصر)</p>
        <div class="concept-checklist">
          ${ev.breakdown.map((c) => `
            <span class="concept-pill ${c.matched ? 'hit' : 'miss'}">
              ${c.matched ? '✅' : '❌'} ${escapeHtml(c.label)}
            </span>
          `).join('')}
        </div>
        <div class="model-answer-box">
          <strong>📘 الإجابة النموذجية الكاملة:</strong>
          <div>${escapeHtml(q.modelAnswer)}</div>
        </div>
      `;
      if (res.status !== 'correct') {
        bodyHtml += `
          <div class="self-accept-row">
            <span style="font-size:0.84rem;color:var(--text-muted);">هل عبرت عن نفس المعنى بكلمات مختلفة؟</span>
            <button class="btn btn-amber" id="btn-accept-essay" style="padding:6px 12px;font-size:0.82rem;">✔️ إجابتي مطابقة للمعنى — اعتمدها</button>
          </div>
        `;
      }
    }

    box.innerHTML = bodyHtml;

    const acceptBtn = $('#btn-accept-essay');
    if (acceptBtn) {
      acceptBtn.addEventListener('click', () => {
        res.status = 'correct';
        state.solved[q.id] = 'correct';
        state.mistakes = state.mistakes.filter((id) => id !== q.id);
        state.xp += 10;
        session.sessionXp += 10;
        saveState();
        updateHud();
        renderQuestion();
      });
    }
  }

  // ==================== COMPLETION & CONFETTI ====================
  function finishSession() {
    $('#question-stage').hidden = true;
    $('#completion-card').hidden = false;

    const total = session.questions.length;
    const vals = Object.values(session.results);
    const correctCount = vals.filter((r) => r.status === 'correct').length;
    const partialCount = vals.filter((r) => r.status === 'partial').length;
    const pct = total ? Math.round(((correctCount + partialCount * 0.6) / total) * 100) : 0;

    $('#comp-score').textContent = `${correctCount} / ${total}`;
    $('#comp-percent').textContent = `${pct}%`;
    $('#comp-xp').textContent = `+${session.sessionXp}`;

    if (pct >= 85) {
      $('#completion-emoji').textContent = '🏆';
      $('#completion-title').textContent = 'أداء أسطوري يا بطل! سيطرت على الدرس!';
      launchConfetti();
      if (window.SoundFX) window.SoundFX.celebrate();
    } else if (pct >= 60) {
      $('#completion-emoji').textContent = '🌟';
      $('#completion-title').textContent = 'عمل رائع! خطوة ممتازة نحو التفوق!';
      launchConfetti();
      if (window.SoundFX) window.SoundFX.celebrate();
    } else {
      $('#completion-emoji').textContent = '💪';
      $('#completion-title').textContent = 'محاولة جيدة! راجع بطاقة التلخيص وجرّب مجدداً';
    }

    if (session.mode === 'lesson' && session.filterType === 'all' && session.lessonId) {
      const stars = pct >= 90 ? 3 : pct >= 70 ? 2 : pct >= 40 ? 1 : 0;
      const prev = state.lessonBest[session.lessonId];
      if (!prev || pct > prev.percent) {
        state.lessonBest[session.lessonId] = { percent: pct, stars };
        saveState();
      }
      const hasNext = session.lessonId < LESSONS.length;
      $('#btn-next-lesson').hidden = !hasNext;
    } else {
      $('#btn-next-lesson').hidden = true;
    }
  }

  function launchConfetti() {
    const canvas = $('#confetti-canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const colors = ['#f59e0b', '#10b981', '#0ea5e9', '#ec4899', '#8b5cf6'];
    const particles = Array.from({ length: 110 }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * 200,
      w: 7 + Math.random() * 6,
      h: 10 + Math.random() * 6,
      vx: (Math.random() - 0.5) * 4,
      vy: 3 + Math.random() * 4,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.2,
      color: colors[Math.floor(Math.random() * colors.length)]
    }));

    let frame = 0;
    function step() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });
      frame += 1;
      if (frame < 130) requestAnimationFrame(step);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    requestAnimationFrame(step);
  }

  // ==================== EVENT LISTENERS ====================
  function bindEvents() {
    $('#btn-home').addEventListener('click', () => {
      renderHome();
      showView('view-home');
    });

    $('#btn-back-home').addEventListener('click', () => {
      renderHome();
      showView('view-home');
    });

    $('#btn-comp-home').addEventListener('click', () => {
      renderHome();
      showView('view-home');
    });

    $('#btn-theme').addEventListener('click', () => {
      state.darkMode = !state.darkMode;
      saveState();
      updateHud();
    });

    $('#btn-sound').addEventListener('click', () => {
      state.soundEnabled = !state.soundEnabled;
      saveState();
      updateHud();
    });

    $('#btn-marathon').addEventListener('click', startMarathon);
    $('#btn-mistakes').addEventListener('click', startMistakesReview);

    // Edit Name Modal
    $('#btn-edit-name').addEventListener('click', () => {
      $('#input-student-name').value = state.studentName;
      $('#name-modal').hidden = false;
      $('#input-student-name').focus();
    });
    $('#btn-close-name').addEventListener('click', () => {
      $('#name-modal').hidden = true;
    });
    $('#btn-save-name').addEventListener('click', () => {
      const v = $('#input-student-name').value.trim();
      if (v) {
        state.studentName = v;
        saveState();
        renderHome();
      }
      $('#name-modal').hidden = true;
    });

    // Reset progress
    $('#btn-reset-progress').addEventListener('click', () => {
      if (confirm('هل أنت متأكد من إعادة ضبط جميع النقاط والإجابات المحفوظة؟')) {
        const keepName = state.studentName;
        const keepDark = state.darkMode;
        state = defaultState();
        state.studentName = keepName;
        state.darkMode = keepDark;
        saveState();
        renderHome();
      }
    });

    // Lessons Grid delegation
    $('#lessons-grid').addEventListener('click', (e) => {
      const startBtn = e.target.closest('.btn-start-lesson');
      if (startBtn) {
        startLessonQuiz(Number(startBtn.dataset.id));
        return;
      }
      const sumBtn = e.target.closest('.btn-summary-lesson');
      if (sumBtn) {
        openSummaryModal(Number(sumBtn.dataset.id));
        return;
      }
      const mapBtn = e.target.closest('.btn-map-lesson');
      if (mapBtn) openMapModal(Number(mapBtn.dataset.id));
    });

    // Lesson map modal
    initMapViewer();
    $('#btn-close-map').addEventListener('click', () => { $('#map-modal').hidden = true; });
    $('#map-modal').addEventListener('click', (e) => { if (e.target.id === 'map-modal') $('#map-modal').hidden = true; });
    $('#btn-map-zoom-in').addEventListener('click', () => applyMapZoom(mapViewer.zoom + 0.5));
    $('#btn-map-zoom-out').addEventListener('click', () => applyMapZoom(mapViewer.zoom - 0.5));
    $('#btn-map-zoom-reset').addEventListener('click', () => applyMapZoom(1));
    $('#lesson-map-image').addEventListener('dblclick', () => applyMapZoom(mapViewer.zoom > 1 ? 1 : 2));
    // drag to pan when zoomed
    (function enableMapPan() {
      const stage = $('#map-stage');
      let down = false, sx = 0, sy = 0, sl = 0, st = 0;
      stage.addEventListener('pointerdown', (e) => {
        if (mapViewer.zoom <= 1 || e.pointerType === 'touch') return;
        down = true; sx = e.clientX; sy = e.clientY; sl = stage.scrollLeft; st = stage.scrollTop;
        stage.classList.add('dragging'); stage.setPointerCapture(e.pointerId);
      });
      stage.addEventListener('pointermove', (e) => {
        if (!down) return;
        stage.scrollLeft = sl - (e.clientX - sx);
        stage.scrollTop = st - (e.clientY - sy);
      });
      const end = () => { down = false; stage.classList.remove('dragging'); };
      stage.addEventListener('pointerup', end);
      stage.addEventListener('pointercancel', end);
    })();
    window.addEventListener('resize', () => { if (!$('#map-modal').hidden) applyMapZoom(mapViewer.zoom); });
    $('#btn-open-map').addEventListener('click', () => { if (session.lessonId) openMapModal(session.lessonId); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        ['#map-modal', '#summary-modal'].forEach((id) => { if (!$(id).hidden) $(id).hidden = true; });
      }
    });

    // Summary Modal
    $('#btn-open-summary').addEventListener('click', () => {
      if (session.lessonId) openSummaryModal(session.lessonId);
    });
    $('#btn-close-summary').addEventListener('click', () => {
      $('#summary-modal').hidden = true;
    });
    $('#btn-start-from-summary').addEventListener('click', () => {
      const lid = Number($('#btn-start-from-summary').dataset.lessonId);
      $('#summary-modal').hidden = true;
      if (session.mode !== 'lesson' || session.lessonId !== lid || $('#view-home').classList.contains('active')) {
        startLessonQuiz(lid);
      }
    });

    // Close modals on backdrop click
    $$('.modal-overlay').forEach((overlay) => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) overlay.hidden = true;
      });
    });

    // Type filters inside lesson
    $('#type-filters').addEventListener('click', (e) => {
      const chip = e.target.closest('.filter-chip');
      if (!chip || !session.lessonId) return;
      startLessonQuiz(session.lessonId, chip.dataset.type);
    });

    // Hint toggle
    $('#btn-show-hint').addEventListener('click', () => {
      $('#hint-box').hidden = !$('#hint-box').hidden;
    });

    // Check answer button
    $('#btn-check-q').addEventListener('click', () => {
      const q = session.questions[session.currentIndex];
      if (!q) return;
      if (q.type === 'correct') handleCorrectCheck(q);
      else if (q.type === 'fill') handleFillCheck(q);
      else if (q.type === 'essay') handleEssayCheck(q);
    });

    // Prev / Next question
    $('#btn-prev-q').addEventListener('click', () => {
      if (session.currentIndex > 0) {
        session.currentIndex -= 1;
        renderQuestion();
      }
    });

    $('#btn-next-q').addEventListener('click', () => {
      if (session.currentIndex < session.questions.length - 1) {
        session.currentIndex += 1;
        renderQuestion();
      } else {
        finishSession();
      }
    });

    // Completion buttons
    $('#btn-retry-lesson').addEventListener('click', () => {
      if (session.mode === 'lesson') startLessonQuiz(session.lessonId, session.filterType);
      else if (session.mode === 'marathon') startMarathon();
      else startMistakesReview();
    });

    $('#btn-next-lesson').addEventListener('click', () => {
      if (session.lessonId && session.lessonId < LESSONS.length) {
        startLessonQuiz(session.lessonId + 1);
      }
    });
  }

  // ==================== INIT ====================
  bindEvents();
  renderHome();
})();
