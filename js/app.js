(function () {
  const STORAGE_KEY = "kanvi-exam-results-v1";
  const STORAGE_SETTINGS = "kanvi-exam-settings-v1";
  const appEl = document.getElementById("app");

  const views = {
    home: "home",
    subject: "subject",
    chapter: "chapter",
    quiz: "quiz",
    result: "result",
    trophies: "trophies",
  };

  let state = {
    view: views.home,
    subjectId: null,
    chapterId: null,
    quizId: null,
    index: 0,
    answers: [],
    wrongAnswers: [],
    questionAttempts: [],
    firstAttemptAnswers: [],
    isRetried: [],
    practiceMode: true, // Instant feedback is active
    attempt: null,
    soundEnabled: true,
    speechActive: false,
  };

  // --- Sound Effects using Web Audio API ---
  let audioCtx = null;
  function getAudioContext() {
    if (!audioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) audioCtx = new AudioCtx();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume();
    }
    return audioCtx;
  }

  function playSound(type) {
    if (!state.soundEnabled) return;
    try {
      const ctx = getAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      if (type === "click") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(600, now);
        osc.frequency.exponentialRampToValueAtTime(800, now + 0.05);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.05);
        osc.start(now);
        osc.stop(now + 0.05);
      } else if (type === "correct") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(523.25, now); // C5
        osc.frequency.setValueAtTime(659.25, now + 0.1); // E5
        osc.frequency.setValueAtTime(783.99, now + 0.2); // G5
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);
        osc.start(now);
        osc.stop(now + 0.35);
      } else if (type === "wrong") {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.linearRampToValueAtTime(160, now + 0.2);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);
        osc.start(now);
        osc.stop(now + 0.25);
      } else if (type === "fanfare") {
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
          const noteOsc = ctx.createOscillator();
          const noteGain = ctx.createGain();
          noteOsc.type = "triangle";
          noteOsc.connect(noteGain);
          noteGain.connect(ctx.destination);
          const t = now + i * 0.12;
          noteOsc.frequency.setValueAtTime(freq, t);
          noteGain.gain.setValueAtTime(0.25, t);
          noteGain.gain.exponentialRampToValueAtTime(0.01, t + 0.4);
          noteOsc.start(t);
          noteOsc.stop(t + 0.45);
        });
      }
    } catch {
      // Fallback silent
    }
  }

  // --- Confetti Animation ---
  function fireConfetti() {
    try {
      if (window.confetti) {
        window.confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
          colors: ["#ec4899", "#8b5cf6", "#3b82f6", "#10b981", "#f59e0b"],
        });
      }
    } catch {
      // Fallback
    }
  }

  // --- Text-to-Speech (Read Aloud) ---
  function speakText(text) {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.9;
    utterance.pitch = 1.1;

    const btn = document.getElementById("tts-btn");
    if (btn) btn.classList.add("speaking");

    utterance.onend = () => {
      if (btn) btn.classList.remove("speaking");
    };
    utterance.onerror = () => {
      if (btn) btn.classList.remove("speaking");
    };

    window.speechSynthesis.speak(utterance);
  }

  // --- Storage & Results ---
  function loadResults() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || { attempts: [] };
    } catch {
      return { attempts: [] };
    }
  }

  function saveAttempt(attempt) {
    const data = loadResults();
    data.attempts.unshift(attempt);
    data.attempts = data.attempts.slice(0, 100);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  function bestFor(quizId) {
    const scores = loadResults()
      .attempts.filter((a) => a.quizId === quizId)
      .map((a) => a.score);
    return scores.length ? Math.max(...scores) : null;
  }

  function attemptsFor(quizId) {
    return loadResults().attempts.filter((a) => a.quizId === quizId);
  }

  function allAttempts() {
    return loadResults().attempts;
  }

  // --- Catalog Resolvers ---
  function getSubjects() {
    return window.getCompleteCatalog ? window.getCompleteCatalog() : window.KANVI_APP.subjects;
  }

  function subjectById(id) {
    return getSubjects().find((s) => s.id === id);
  }

  function quizById(id) {
    return window.KANVI_QUIZ_DATA[id];
  }

  function chapterById(subjectId, chapterId) {
    const subject = subjectById(subjectId);
    return subject && subject.chapters.find((c) => c.id === chapterId);
  }

  function escapeHtml(text) {
    return String(text || "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  function itemEmoji(item) {
    const map = {
      ball: "⚽",
      bat: "🏏",
      hairband: "🎀",
      chocolate: "🍫",
      notebook: "📓",
      ticket: "🎫",
      wallet: "👛",
      coin: "🪙",
      doll: "🧸",
      Doll: "🧸",
      eraser: "🧽",
      "ice cream": "🍦",
      bag: "🎒",
      Bag: "🎒",
      "skipping rope": "🪢",
      "Skipping rope": "🪢",
      crayons: "🖍️",
      Crayons: "🖍️",
      puzzle: "🧩",
      Puzzle: "🧩",
      lamp: "💡",
      Lamp: "💡",
      sandwich: "🥪",
      balloon: "🎈",
      kite: "🪁",
      pencil: "✏️",
      "movie ticket": "🎬",
      watch: "⌚",
      Watch: "⌚",
      shoes: "👟",
      Shoes: "👟",
      "colour box": "🎨",
      "Colour box": "🎨",
      juice: "🧃",
      "cookie jar": "🍪🏺",
      cookie: "🍪",
      "geometry box": "📐",
      "toy car": "🚗",
      "lunch box": "🍱",
      book: "📚",
      truck: "🚛",
      phone: "📱",
      stadium: "🏟️",
      school: "🏫",
    };
    return map[item] || "🎁";
  }

  // --- Visuals Rendering Engine ---
  function renderVisual(visual) {
    if (!visual) return "";

    if (visual.type === "price-item") {
      return `
        <div class="visual-row">
          <div class="item-card-box">
            <div class="item-big-icon">${itemEmoji(visual.item)}</div>
            <div style="font-weight:700;">${escapeHtml(visual.item)}</div>
            <div class="price-pill">${escapeHtml(visual.price)}</div>
          </div>
        </div>`;
    }

    if (visual.type === "wallet") {
      return `
        <div class="visual-row">
          <div class="item-card-box">
            <div class="item-big-icon">👛</div>
            <div style="font-weight:700;">Wallet Balance</div>
            <div class="price-pill">${escapeHtml(visual.amount)}</div>
          </div>
        </div>`;
    }

    if (visual.type === "notebook") {
      const item = visual.item || "notebook";
      return `
        <div class="visual-row">
          <div class="item-card-box">
            <div class="item-big-icon">${itemEmoji(item)}</div>
            <div style="font-weight:700;">${escapeHtml(item)} Price</div>
            <div class="price-pill">${escapeHtml(visual.price)}</div>
          </div>
          <div style="font-size:1.8rem; font-weight:800; color:var(--muted);">➔</div>
          <div class="item-card-box">
            <div class="item-big-icon">💸</div>
            <div style="font-weight:700;">You Pay</div>
            <div class="price-pill" style="background:#bbf7d0; color:#14532d;">${escapeHtml(visual.paid)}</div>
          </div>
        </div>`;
    }

    if (visual.type === "ticket") {
      const item = visual.item || "ticket";
      return `
        <div class="visual-row">
          <div class="item-card-box">
            <div class="item-big-icon">${itemEmoji(item)}</div>
            <div style="font-weight:700;">${escapeHtml(item)}</div>
            <div class="price-pill">${escapeHtml(visual.price)}</div>
          </div>
        </div>`;
    }

    if (visual.type === "shop") {
      const cards = visual.items
        .map(
          (item) => `
          <div class="item-card-box">
            <div style="font-weight:800; color:var(--primary); font-size:1.1rem;">Option ${escapeHtml(item.label)}</div>
            <div class="item-big-icon">${itemEmoji(item.name)}</div>
            <div style="font-weight:700;">${escapeHtml(item.name)}</div>
            <div class="price-pill">${escapeHtml(item.price)}</div>
          </div>`
        )
        .join("");
      return `
        <div style="text-align:center; font-weight:700; margin-bottom:12px; color:#a16207;">
          💰 Budget: ${escapeHtml(visual.budget)}
        </div>
        <div class="visual-row">${cards}</div>`;
    }

    if (visual.type === "notes") {
      const notes = visual.notes
        .map((n) => {
          let noteClass = "note-50";
          if (n.value.includes("10")) noteClass = "note-10";
          else if (n.value.includes("20")) noteClass = "note-20";
          else if (n.value.includes("50")) noteClass = "note-50";
          else if (n.value.includes("100")) noteClass = "note-100";
          else if (n.value.includes("200")) noteClass = "note-200";
          else if (n.value.includes("500")) noteClass = "note-500";

          return `
          <div style="text-align:center;">
            <div style="font-weight:800; margin-bottom:6px; color:var(--primary);">Option ${escapeHtml(n.label)}</div>
            <div class="inr-note ${noteClass}">
              <div class="note-val">${escapeHtml(n.value)}</div>
              <div class="note-lbl">RESERVE BANK OF INDIA</div>
            </div>
          </div>`;
        })
        .join("");
      return `<div class="visual-row">${notes}</div>`;
    }

    if (visual.type === "coin") {
      return `
        <div class="visual-row">
          <div class="inr-coin">${escapeHtml(visual.value)}</div>
        </div>`;
    }

    if (visual.type === "equation") {
      return `
        <div class="visual-row">
          <div class="equation-box">
            ${escapeHtml(visual.left)} &nbsp;= &nbsp;<span style="color:var(--primary);">${escapeHtml(visual.right)}</span>
          </div>
        </div>`;
    }

    if (visual.type === "fraction-bar") {
      const segments = Array.from({ length: visual.total }, (_, i) => {
        const isShaded = i < visual.shaded;
        return `<div class="fraction-segment ${isShaded ? "shaded" : ""}">${isShaded ? "★" : ""}</div>`;
      }).join("");

      return `
        <div style="text-align:center;">
          <div class="fraction-visual-bar" style="margin:0 auto 8px;">${segments}</div>
          <div class="meta-text" style="font-weight:700;">${escapeHtml(visual.label || "")}</div>
        </div>`;
    }

    if (visual.type === "fraction-box") {
      return `
        <div class="visual-row">
          <div class="equation-box" style="text-align:center;">
            <div style="color:var(--primary);">${escapeHtml(visual.top)}</div>
            <hr style="border:1px solid #94a3b8; margin:4px 0;" />
            <div style="color:var(--secondary);">${escapeHtml(visual.bottom)}</div>
          </div>
        </div>`;
    }

    if (visual.type === "item-card-art") {
      return `
        <div class="visual-row">
          <div class="item-card-box">
            <div class="item-big-icon">${escapeHtml(visual.icon || "🌟")}</div>
            <div style="font-weight:800; font-size:1.1rem; color:var(--ink);">${escapeHtml(visual.label || "")}</div>
            <div class="meta-text" style="margin-top:4px;">${escapeHtml(visual.detail || "")}</div>
          </div>
        </div>`;
    }

    return "";
  }

  // --- Views ---
  function renderHeader(backAction, backText) {
    return `
      <div class="topbar">
        <div class="brand" data-action="home">
          <div class="avatar">${escapeHtml(window.KANVI_APP.studentName[0])}</div>
          <div>
            <h1>Kanvi's Practice Zone</h1>
            <p>${escapeHtml(window.KANVI_APP.grade)} · Interactive Quizzes</p>
          </div>
        </div>
        <div class="top-actions">
          <button class="btn btn-icon" data-action="toggle-sound" title="${state.soundEnabled ? "Sound is ON" : "Sound is OFF"}">
            ${state.soundEnabled ? "🔊" : "🔇"}
          </button>
          <button class="btn btn-ghost" data-action="open-importer" title="Import Microsoft Form Text">
            ➕ Import MS Form
          </button>
          <button class="btn btn-ghost" data-action="open-trophies" title="View Trophies">
            🏆 Badges
          </button>
          ${
            backAction
              ? `<button class="btn btn-ghost" data-action="${backAction}">${escapeHtml(backText || "Back")}</button>`
              : ""
          }
        </div>
      </div>`;
  }

  function renderHome() {
    const subjects = getSubjects()
      .map((subject) => {
        const chapterCount = subject.chapters.length;
        let totalQuizzes = 0;
        let triedQuizzes = 0;

        subject.chapters.forEach((ch) => {
          ch.quizzes.forEach((q) => {
            totalQuizzes++;
            if (bestFor(q.quizId) !== null) triedQuizzes++;
          });
        });

        return `
        <button class="subject-card" data-action="open-subject" data-id="${subject.id}">
          <div class="subject-info">
            <div class="subject-icon-box" style="background:${subject.color}18; color:${subject.color};">
              ${subject.emoji}
            </div>
            <div>
              <div class="subject-title">${escapeHtml(subject.name)}</div>
              <div class="meta-text">${escapeHtml(subject.description)}</div>
              <div class="meta-text" style="margin-top:4px; font-weight:700; color:${subject.color};">
                ${chapterCount} chapter${chapterCount === 1 ? "" : "s"} · ${triedQuizzes}/${totalQuizzes} completed
              </div>
            </div>
          </div>
          <div class="arrow-bubble">▶</div>
        </button>`;
      })
      .join("");

    const attempts = allAttempts();
    const totalStars = attempts.reduce((acc, a) => {
      const pct = a.score / a.total;
      return acc + (pct >= 0.9 ? 3 : pct >= 0.7 ? 2 : pct >= 0.5 ? 1 : 0);
    }, 0);

    appEl.innerHTML = `
      ${renderHeader(null)}
      <section class="card hero">
        <h2>Hello, ${escapeHtml(window.KANVI_APP.studentName)}! 🌟</h2>
        <p>Choose a subject below to practise chapter quizzes, earn golden stars, and unlock master badges!</p>
        <div class="hero-stats">
          <div class="stat-chip">⭐ Total Stars: <strong>${totalStars}</strong></div>
          <div class="stat-chip">📝 Quizzes Taken: <strong>${attempts.length}</strong></div>
          <div class="stat-chip">💾 Saved on Local Storage</div>
        </div>
      </section>
      <div class="grid-container">${subjects}</div>
    `;
  }

  function renderSubject() {
    const subject = subjectById(state.subjectId);
    if (!subject) {
      state.view = views.home;
      render();
      return;
    }

    const chapters = subject.chapters
      .map((chapter) => {
        const quizzes = chapter.quizzes || [];
        const n = quizzes.length;
        const tried = quizzes.filter((q) => bestFor(q.quizId) !== null).length;

        return `
        <button class="subject-card" data-action="open-chapter" data-id="${chapter.id}">
          <div class="subject-info">
            <div class="subject-icon-box" style="background:${subject.color}15; color:${subject.color}; font-size:1.6rem;">
              📖
            </div>
            <div>
              <div class="subject-title">${escapeHtml(chapter.title)}</div>
              <div class="meta-text">${escapeHtml(chapter.topic)}</div>
              <div class="meta-text" style="margin-top:4px; font-weight:700; color:var(--primary);">
                ${n} sheet${n === 1 ? "" : "s"} · ${tried}/${n} completed
              </div>
            </div>
          </div>
          <div class="arrow-bubble">▶</div>
        </button>`;
      })
      .join("");

    appEl.innerHTML = `
      ${renderHeader("home", "All Subjects")}
      <div class="card" style="border-left:6px solid ${subject.color};">
        <div style="display:flex; align-items:center; gap:12px;">
          <span style="font-size:2rem;">${subject.emoji}</span>
          <div>
            <h2 style="margin:0; font-size:1.5rem;">${escapeHtml(subject.name)}</h2>
            <p class="meta-text" style="margin:2px 0 0;">Select a chapter to practice</p>
          </div>
        </div>
      </div>
      <div class="grid-container">${chapters}</div>
    `;
  }

  function renderChapter() {
    const subject = subjectById(state.subjectId);
    const chapter = chapterById(state.subjectId, state.chapterId);
    if (!chapter) {
      state.view = views.subject;
      render();
      return;
    }

    const sheets = (chapter.quizzes || [])
      .map((entry) => {
        const quiz = quizById(entry.quizId);
        const best = quiz ? bestFor(quiz.id) : null;
        const total = quiz ? quiz.questions.length : 0;
        const bestText = best === null ? "Not tried yet" : `Best: ${best}/${total} ⭐`;

        return `
        <button class="subject-card" data-action="start-quiz" data-id="${entry.quizId}">
          <div class="subject-info">
            <div class="subject-icon-box" style="background:#e0e7ff; color:var(--primary); font-size:1.6rem;">
              📄
            </div>
            <div>
              <div class="subject-title">${escapeHtml(entry.label)}</div>
              <div class="meta-text">${total} questions · ${bestText}</div>
              ${entry.isCustom ? `<span class="badge badge-success">Custom Imported</span>` : ""}
            </div>
          </div>
          <div class="btn btn-primary" style="padding:8px 18px;">Start Sheet</div>
        </button>`;
      })
      .join("");

    appEl.innerHTML = `
      ${renderHeader("open-subject", subject.name)}
      <div class="card">
        <h2 style="margin:0 0 6px;">${escapeHtml(chapter.title)}</h2>
        <p class="meta-text" style="margin:0 0 16px;">${escapeHtml(chapter.topic)}</p>

        <div style="background:#eff6ff; border:1px solid #bfdbfe; border-radius:16px; padding:12px 18px; display:flex; align-items:center; gap:10px;">
          <span style="font-size:1.4rem;">⚡</span>
          <div style="font-size:0.92rem; color:#1e3a8a;">
            <strong>Practice & Retry:</strong> Try each question. If an answer isn't right, the correct answer stays hidden so you can retry and master it!
          </div>
        </div>
      </div>
      <div class="grid-container">${sheets}</div>
    `;
  }

  function renderQuiz() {
    const quiz = quizById(state.quizId);
    if (!quiz) {
      state.view = views.home;
      render();
      return;
    }

    const q = quiz.questions[state.index];
    const chosen = state.answers[state.index];
    const wrongList = (state.wrongAnswers && state.wrongAnswers[state.index]) || [];
    const attempts = state.questionAttempts[state.index] || 0;
    const isRetried = Boolean(state.isRetried[state.index]);
    const percent = Math.round(((state.index + 1) / quiz.questions.length) * 100);
    const last = state.index === quiz.questions.length - 1;

    const hasAnswered = chosen !== null;
    const isCorrect = hasAnswered && chosen === q.answer;
    const hasWrongAttempt = wrongList.length > 0 || (hasAnswered && !isCorrect);

    const options = q.options
      .map((opt, i) => {
        let optClass = "option-btn";
        let icon = "";
        const isWrongChoice = wrongList.includes(i) || (hasAnswered && !isCorrect && chosen === i);

        if (isCorrect) {
          if (i === q.answer) {
            optClass += " correct-choice";
            icon = "<span style='font-size:1.2rem; font-weight:800;'>✓</span>";
          } else if (wrongList.includes(i)) {
            optClass += " wrong-choice disabled-choice";
            icon = "<span style='font-size:1.2rem; font-weight:800;'>✗</span>";
          }
        } else {
          // NOT solved correctly yet: Never show the correct answer!
          if (isWrongChoice) {
            optClass += " wrong-choice";
            icon = "<span style='font-size:1.2rem; font-weight:800;'>✗</span>";
          } else if (chosen === i) {
            optClass += " selected";
          }
        }

        return `
        <button class="${optClass}" data-action="choose" data-index="${i}">
          <span>${escapeHtml(opt)}</span>
          ${icon}
        </button>`;
      })
      .join("");

    let feedbackBox = "";
    if (isCorrect) {
      feedbackBox = `
        <div class="practice-feedback">
          <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px; margin-bottom:6px;">
            <div style="font-weight:800; font-size:1.15rem; color:#065f46;">
              🎉 Great job, Kanvi! Correct answer!
            </div>
            ${isRetried ? `<span class="badge badge-warning">🔄 Solved on Retry (Attempt ${attempts})</span>` : `<span class="badge badge-success">✓ Solved First Try</span>`}
          </div>
          <div style="font-size:0.95rem; color:#334155; line-height:1.5;">${escapeHtml(q.explain || "")}</div>
        </div>`;
    } else if (hasWrongAttempt) {
      feedbackBox = `
        <div class="practice-feedback wrong">
          <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px; margin-bottom:6px;">
            <div style="font-weight:800; font-size:1.15rem; color:#991b1b;">
              ❌ Not quite right! Try another option.
            </div>
            <span class="badge badge-danger">Attempt ${attempts || wrongList.length || 1}</span>
          </div>
          <div style="font-size:0.95rem; color:#334155; line-height:1.5; margin-bottom:12px;">
            💪 Don't give up! Read the question carefully and pick another answer to retry.
          </div>
          <div style="display:flex; gap:10px; flex-wrap:wrap;">
            <button class="btn btn-retry-q" data-action="retry-question">
              🔄 Try Again
            </button>
          </div>
        </div>`;
    }

    appEl.innerHTML = `
      <div class="topbar">
        <div class="brand">
          <div class="avatar">📝</div>
          <div>
            <h1 style="font-size:1.3rem;">${escapeHtml(quiz.title)}</h1>
            <p>Instant Practice & Retry Active</p>
          </div>
        </div>
        <div class="top-actions">
          <button class="btn btn-icon" data-action="toggle-sound" title="${state.soundEnabled ? "Sound is ON" : "Sound is OFF"}">
            ${state.soundEnabled ? "🔊" : "🔇"}
          </button>
          <button class="btn btn-ghost" data-action="open-chapter" data-id="${quiz.chapterId}">Exit</button>
        </div>
      </div>

      <div class="progress-container">
        <div class="progress-bar-bg">
          <div class="progress-bar-fill" style="width:${percent}%;"></div>
        </div>
        <div class="question-counter">
          <span>Question ${state.index + 1} of ${quiz.questions.length}</span>
          <span>${percent}% Completed</span>
        </div>
      </div>

      <div class="card">
        ${state.index === 0 && quiz.tip ? `<div class="tip">💡 <strong>Tip:</strong> ${escapeHtml(quiz.tip)}</div>` : ""}
        ${q.extra ? `<span class="badge badge-warning" style="margin-bottom:10px;">🌟 Bonus Practice</span>` : ""}
        ${isRetried ? `<span class="badge badge-warning" style="margin-bottom:10px;">🔄 Retried Question</span>` : ""}

        <div class="prompt-box">
          <h3 class="prompt-text">Q${state.index + 1}. ${escapeHtml(q.prompt)}</h3>
          <button id="tts-btn" class="tts-btn" data-action="read-aloud" title="Read question aloud">
            🔊
          </button>
        </div>

        ${q.visual ? `<div class="visual-stage">${renderVisual(q.visual)}</div>` : ""}

        <div class="options-grid">${options}</div>

        ${feedbackBox}

        <div class="actions" style="display:flex; justify-content:space-between; gap:12px; margin-top:20px; flex-wrap:wrap;">
          <button class="btn btn-ghost" data-action="prev" ${state.index === 0 ? "disabled" : ""}>
            ← Back
          </button>
          <div style="display:flex; gap:10px;">
            ${
              hasAnswered && !isCorrect
                ? `<button class="btn btn-retry-q" data-action="retry-question" title="Try answering again">🔄 Retry</button>`
                : hasAnswered && isCorrect
                ? `<button class="btn btn-ghost" data-action="retry-question" title="Try answering again">🔄 Try Again</button>`
                : ""
            }
            <button class="btn btn-primary" data-action="${last ? "finish" : "next"}" ${chosen === null ? "disabled" : ""}>
              ${last ? "See My Result 🎉" : "Next Question →"}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  function starsFor(score, total) {
    const pct = score / total;
    if (pct >= 0.95) return "⭐⭐⭐";
    if (pct >= 0.7) return "⭐⭐";
    if (pct >= 0.4) return "⭐";
    return "💫";
  }

  function messageFor(score, total, retriedCount) {
    const pct = score / total;
    if (pct === 1 && retriedCount === 0) return "Outstanding, Kanvi! Perfect Score on First Try! 🏆";
    if (pct === 1) return "Super persistence, Kanvi! You answered all questions correctly! 🌟";
    if (pct >= 0.8) return "Super work, Kanvi! You really understand this chapter! 🌟";
    if (pct >= 0.6) return "Good attempt! Review the steps below and practise once more! ✨";
    return "Great effort! Check the explanations below and let's try once more! 💪";
  }

  function finishQuiz() {
    const quiz = quizById(state.quizId);
    const review = quiz.questions.map((q, i) => {
      const chosen = state.answers[i];
      const firstChosen = state.firstAttemptAnswers[i];
      const isCorrect = chosen === q.answer;
      const firstTryOk = firstChosen === q.answer;
      const wasRetried = Boolean(state.isRetried[i]) || (state.questionAttempts[i] > 1);

      return {
        prompt: q.prompt,
        chosen: chosen !== null ? q.options[chosen] : "Not answered",
        firstChosen: firstChosen !== null ? q.options[firstChosen] : null,
        correct: q.options[q.answer],
        ok: isCorrect,
        firstTryOk,
        retried: wasRetried,
        attempts: state.questionAttempts[i] || 1,
        explain: q.explain || "Read the question carefully.",
      };
    });

    const finalScore = review.filter((r) => r.ok).length;
    const firstTryScore = review.filter((r) => r.firstTryOk).length;
    const retriedCount = review.filter((r) => r.retried).length;

    const attempt = {
      quizId: quiz.id,
      title: quiz.title,
      chapter: quiz.chapter,
      chapterId: quiz.chapterId || null,
      subject: quiz.subject,
      at: new Date().toISOString(),
      score: finalScore,
      firstTryScore,
      retriedCount,
      total: quiz.questions.length,
      answers: state.answers.slice(),
      review,
    };

    saveAttempt(attempt);
    state.attempt = attempt;
    state.view = views.result;

    if (finalScore / quiz.questions.length >= 0.7) {
      playSound("fanfare");
      fireConfetti();
    } else {
      playSound("click");
    }

    render();
  }

  function renderResult() {
    const attempt = state.attempt;
    if (!attempt) {
      state.view = views.home;
      render();
      return;
    }

    const history = attemptsFor(attempt.quizId)
      .slice(0, 5)
      .map((a) => {
        const when = new Date(a.at).toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        });
        const retryText = a.retriedCount ? ` · (${a.retriedCount} retried)` : "";
        return `<li><strong>${a.score}/${a.total}</strong>${retryText} · <span class="meta-text">${when}</span></li>`;
      })
      .join("");

    const items = attempt.review
      .map((r, i) => {
        let badgeHtml = "";
        let cardBorderClass = "wrong";

        if (r.ok && r.firstTryOk && !r.retried) {
          badgeHtml = `<span class="badge badge-success">✓ Solved First Try</span>`;
          cardBorderClass = "correct";
        } else if (r.ok && r.retried) {
          badgeHtml = `<span class="badge badge-warning">🔄 Solved on Retry (${r.attempts} tries)</span>`;
          cardBorderClass = "correct";
        } else {
          badgeHtml = `<span class="badge badge-danger">❌ Incorrect ${r.retried ? `(${r.attempts} tries)` : ""}</span>`;
          cardBorderClass = "wrong";
        }

        return `
        <article class="review-card ${cardBorderClass}">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:8px;">
            <h4 style="margin:0;">Q${i + 1}. ${escapeHtml(r.prompt)}</h4>
            ${badgeHtml}
          </div>
          <p style="margin:4px 0;">Your answer: <strong>${escapeHtml(r.chosen)}</strong></p>
          ${!r.ok ? `<p style="margin:4px 0; color:#15803d;">Correct answer: <strong>${escapeHtml(r.correct)}</strong></p>` : ""}
          <p style="margin:6px 0 0; font-size:0.92rem; color:var(--muted);">💡 ${escapeHtml(r.explain)}</p>
        </article>`;
      })
      .join("");

    const pct = attempt.score / attempt.total;
    const canGetCertificate = pct >= 0.7;

    const retriedIndices = attempt.review
      .map((r, i) => (r.retried ? `Q${i + 1}` : null))
      .filter(Boolean);

    appEl.innerHTML = `
      ${renderHeader("home", "Home")}
      <section class="score-hero-box card">
        <p class="score-big">${attempt.score}/${attempt.total}</p>
        <div class="stars-row">${starsFor(attempt.score, attempt.total)}</div>
        <div class="score-message">${messageFor(attempt.score, attempt.total, attempt.retriedCount || 0)}</div>

        <div style="display:flex; justify-content:center; gap:12px; flex-wrap:wrap; margin:16px 0;">
          <div class="stat-chip">⭐ First-Try Score: <strong>${attempt.firstTryScore || attempt.score}/${attempt.total}</strong></div>
          <div class="stat-chip">🔄 Questions Retried: <strong>${attempt.retriedCount || 0}</strong></div>
        </div>

        ${
          retriedIndices.length > 0
            ? `<div style="background:#fef3c7; border:1px solid #fde68a; border-radius:12px; padding:10px 16px; margin:12px auto; max-width:540px; font-size:0.95rem; color:#92400e;">
                🔄 <strong>Retried Questions Flagged:</strong> ${retriedIndices.join(", ")}. Great persistence working through them!
               </div>`
            : `<div style="background:#dcfce7; border:1px solid #bbf7d0; border-radius:12px; padding:10px 16px; margin:12px auto; max-width:540px; font-size:0.95rem; color:#166534;">
                🌟 <strong>Flawless run!</strong> All questions answered without needing any retries.
               </div>`
        }

        <div class="actions" style="display:flex; justify-content:center; gap:12px; flex-wrap:wrap; margin-top:20px;">
          <button class="btn btn-primary" data-action="retry">🔄 Retake Entire Sheet</button>
          ${
            canGetCertificate
              ? `<button class="btn btn-secondary" data-action="show-certificate">📜 View Certificate</button>`
              : ""
          }
          <button class="btn btn-ghost" data-action="open-chapter" data-id="${attempt.chapterId}">More Sheets</button>
        </div>
      </section>

      <div class="card">
        <h3>Detailed Answer Review (With Retry Flags)</h3>
        <div class="review-list">${items}</div>
      </div>

      <div class="card">
        <h3>Recent Attempts for This Sheet</h3>
        <ul style="padding-left:20px; margin:10px 0 0;">${history}</ul>
      </div>
    `;
  }

  function renderTrophies() {
    const attempts = allAttempts();
    const totalAttempts = attempts.length;
    const hasCentPercent = attempts.some((a) => a.score === a.total && a.total >= 5);
    const hasMoneyMaster = attempts.some(
      (a) => a.subject === "maths" && a.score === a.total && a.total >= 10
    );
    const subjectsAttempted = new Set(attempts.map((a) => a.subject)).size;
    const totalStars = attempts.reduce((acc, a) => {
      const pct = a.score / a.total;
      return acc + (pct >= 0.9 ? 3 : pct >= 0.7 ? 2 : pct >= 0.5 ? 1 : 0);
    }, 0);

    const trophies = [
      {
        id: "first_quiz",
        title: "First Steps",
        desc: "Complete your first quiz",
        icon: "🚀",
        unlocked: totalAttempts >= 1,
      },
      {
        id: "cent_percent",
        title: "Cent Percent",
        desc: "Score 100% on any quiz",
        icon: "💯",
        unlocked: hasCentPercent,
      },
      {
        id: "money_master",
        title: "Money Master",
        desc: "Score full marks in Money Conversions",
        icon: "💰",
        unlocked: hasMoneyMaster,
      },
      {
        id: "explorer",
        title: "Subject Explorer",
        desc: "Try quizzes across 2 or more subjects",
        icon: "🧭",
        unlocked: subjectsAttempted >= 2,
      },
      {
        id: "star_collector",
        title: "Star Collector",
        desc: "Earn 10 or more Golden Stars",
        icon: "⭐",
        unlocked: totalStars >= 10,
      },
      {
        id: "super_scholar",
        title: "Super Scholar",
        desc: "Complete 10 quiz attempts",
        icon: "🎓",
        unlocked: totalAttempts >= 10,
      },
    ];

    const cards = trophies
      .map(
        (t) => `
        <div class="trophy-card ${t.unlocked ? "unlocked" : "locked"}">
          <div class="trophy-icon">${t.icon}</div>
          <div class="trophy-title">${escapeHtml(t.title)}</div>
          <div class="meta-text" style="font-size:0.8rem; margin-top:2px;">${escapeHtml(t.desc)}</div>
          <div style="margin-top:6px; font-weight:800; font-size:0.75rem; color:${t.unlocked ? "#15803d" : "#94a3b8"};">
            ${t.unlocked ? "UNLOCKED ✨" : "LOCKED 🔒"}
          </div>
        </div>`
      )
      .join("");

    appEl.innerHTML = `
      ${renderHeader("home", "Home")}
      <div class="card">
        <h2>Kanvi's Trophy Room 🏆</h2>
        <p class="meta-text">Unlock special badges by taking quizzes and getting high scores!</p>
        <div class="trophy-grid">${cards}</div>
      </div>
    `;
  }

  // --- Modals ---
  function showCertificateModal() {
    const attempt = state.attempt;
    if (!attempt) return;

    const modal = document.createElement("div");
    modal.className = "modal-overlay";
    modal.id = "cert-modal";

    const dateStr = new Date(attempt.at).toLocaleDateString(undefined, {
      year: "numeric",
      month: "long",
      day: "numeric",
    });

    modal.innerHTML = `
      <div class="modal-content">
        <div class="certificate">
          <div class="cert-header">Certificate of Achievement</div>
          <div class="cert-subtitle">Kanvi's Class 4 Learning Program</div>
          <p style="margin:16px 0 6px; font-size:1.1rem; color:#78350f;">This is proudly presented to</p>
          <div class="cert-name">${escapeHtml(window.KANVI_APP.studentName)}</div>
          <p style="font-size:1.1rem; line-height:1.6; color:#78350f; max-width:480px; margin:0 auto 16px;">
            for outstanding performance and mastery in<br/>
            <strong>${escapeHtml(attempt.chapter || attempt.title)}</strong><br/>
            with an exceptional score of <strong>${attempt.score}/${attempt.total}</strong>!
          </p>
          <div class="meta-text" style="color:#a16207; font-weight:700;">Awarded on ${dateStr}</div>
          <div class="cert-seal">⭐</div>
        </div>
        <div class="actions" style="margin-top:20px; display:flex; justify-content:center; gap:12px;">
          <button class="btn btn-primary" onclick="window.print()">🖨️ Print Certificate</button>
          <button class="btn btn-ghost" data-action="close-modal">Close</button>
        </div>
      </div>`;

    document.body.appendChild(modal);
  }

  function showImporterModal() {
    const modal = document.createElement("div");
    modal.className = "modal-overlay";
    modal.id = "importer-modal";

    const subjects = getSubjects();
    const subjectOptions = subjects
      .map((s) => `<option value="${s.id}">${s.emoji} ${escapeHtml(s.name)}</option>`)
      .join("");

    modal.innerHTML = `
      <div class="modal-content">
        <h2 style="margin:0 0 6px;">➕ Import Microsoft Form Quiz</h2>
        <p class="meta-text" style="margin:0 0 16px;">
          Paste the raw text extract from your Microsoft Form. It will automatically parse questions, options, and points.
        </p>

        <div class="field-group">
          <div>
            <label class="field-label">Target Subject</label>
            <select id="import-subject" class="select-input">${subjectOptions}</select>
          </div>
          <div>
            <label class="field-label">Chapter Title</label>
            <input type="text" id="import-chapter" class="input-text" placeholder="e.g. Money — Conversions 2" />
          </div>
        </div>

        <div class="field-group">
          <div>
            <label class="field-label">Sheet Label / Title</label>
            <input type="text" id="import-title" class="input-text" placeholder="e.g. Sheet 4 (New)" />
          </div>
          <div>
            <label class="field-label">Helpful Tip for Kanvi</label>
            <input type="text" id="import-tip" class="input-text" placeholder="e.g. Remember to multiply by 100!" />
          </div>
        </div>

        <label class="field-label">Paste Microsoft Form Raw Extract</label>
        <textarea id="import-raw" class="import-textarea" placeholder="Paste your Form text here... (e.g. question numbers, prompts, points, and options)"></textarea>

        <div id="import-preview" style="margin:12px 0; max-height:220px; overflow-y:auto;"></div>

        <div class="actions" style="display:flex; justify-content:space-between; gap:12px; margin-top:20px;">
          <button class="btn btn-ghost" data-action="close-modal">Cancel</button>
          <div style="display:flex; gap:8px;">
            <button class="btn btn-secondary" id="import-export-btn" disabled>⬇️ Export .js File</button>
            <button class="btn btn-primary" id="import-save-btn" disabled>💾 Save & Practise</button>
          </div>
        </div>
      </div>`;

    document.body.appendChild(modal);

    const rawTextarea = modal.querySelector("#import-raw");
    const previewDiv = modal.querySelector("#import-preview");
    const saveBtn = modal.querySelector("#import-save-btn");
    const exportBtn = modal.querySelector("#import-export-btn");
    const chapterInput = modal.querySelector("#import-chapter");
    const titleInput = modal.querySelector("#import-title");

    let parsedResult = null;

    function updatePreview() {
      const text = rawTextarea.value;
      parsedResult = window.KANVI_IMPORTER.parseMicrosoftForm(text);

      if (parsedResult && parsedResult.questions.length > 0) {
        if (!chapterInput.value && parsedResult.title) {
          chapterInput.value = parsedResult.title;
        }
        if (!titleInput.value) {
          titleInput.value = `${parsedResult.title} · Practice Sheet`;
        }

        saveBtn.disabled = false;
        exportBtn.disabled = false;

        previewDiv.innerHTML = `
          <div style="background:#f0fdf4; border:1px solid #bbf7d0; border-radius:12px; padding:12px;">
            <div style="font-weight:800; color:#166534; margin-bottom:8px;">
              ✅ Successfully parsed ${parsedResult.questions.length} questions!
            </div>
            ${parsedResult.questions
              .map(
                (q, idx) => `
              <div style="margin-bottom:10px; border-bottom:1px dashed #cbd5e1; padding-bottom:6px;">
                <div style="font-weight:700;">Q${idx + 1}: ${escapeHtml(q.prompt)}</div>
                <div class="meta-text">Options: ${q.options.map(escapeHtml).join(" | ")}</div>
              </div>`
              )
              .join("")}
          </div>`;
      } else {
        saveBtn.disabled = true;
        exportBtn.disabled = true;
        previewDiv.innerHTML = text.trim()
          ? `<div style="color:#ef4444; font-weight:700;">Could not parse questions yet. Make sure text contains question numbers and options.</div>`
          : "";
      }
    }

    rawTextarea.addEventListener("input", updatePreview);

    saveBtn.addEventListener("click", () => {
      if (!parsedResult) return;
      const subject = modal.querySelector("#import-subject").value;
      const chapter = chapterInput.value || "Custom Chapter";
      const title = titleInput.value || "Custom Sheet";
      const tip = modal.querySelector("#import-tip").value || "Think carefully before picking an answer.";
      const chapterId = window.KANVI_IMPORTER.slugify(chapter);
      const quizId = `${subject}-${chapterId}-${Date.now()}`;

      const fullQuiz = {
        id: quizId,
        subject,
        chapterId,
        chapter,
        title,
        greeting: `Hi Kanvi! Let's practise ${chapter}!`,
        tip,
        questions: parsedResult.questions,
      };

      const customList = window.KANVI_IMPORTER.getCustomQuizzes();
      customList.push(fullQuiz);
      window.KANVI_IMPORTER.saveCustomQuizzes(customList);

      document.body.removeChild(modal);
      startQuiz(quizId);
    });

    exportBtn.addEventListener("click", () => {
      if (!parsedResult) return;
      const subject = modal.querySelector("#import-subject").value;
      const chapter = chapterInput.value || "Custom Chapter";
      const title = titleInput.value || "Custom Sheet";
      const tip = modal.querySelector("#import-tip").value || "Think carefully before picking an answer.";
      const chapterId = window.KANVI_IMPORTER.slugify(chapter);
      const quizId = `${subject}-${chapterId}`;

      const fullQuiz = {
        id: quizId,
        subject,
        chapterId,
        chapter,
        title,
        greeting: `Hi Kanvi! Let's practise ${chapter}!`,
        tip,
        questions: parsedResult.questions,
      };

      window.KANVI_IMPORTER.downloadQuizFile(fullQuiz);
    });
  }

  function startQuiz(quizId) {
    const quiz = quizById(quizId);
    if (!quiz) return;

    state.view = views.quiz;
    state.quizId = quizId;
    state.subjectId = quiz.subject;
    state.chapterId = quiz.chapterId || state.chapterId;
    state.index = 0;
    state.answers = Array(quiz.questions.length).fill(null);
    state.wrongAnswers = Array.from({ length: quiz.questions.length }, () => []);
    state.questionAttempts = Array(quiz.questions.length).fill(0);
    state.firstAttemptAnswers = Array(quiz.questions.length).fill(null);
    state.isRetried = Array(quiz.questions.length).fill(false);
    state.attempt = null;

    playSound("click");
    render();
  }

  function handleReadAloud() {
    const quiz = quizById(state.quizId);
    if (!quiz) return;
    const q = quiz.questions[state.index];
    const textToRead = `${q.prompt}. Option 1: ${q.options[0]}. Option 2: ${q.options[1]}. Option 3: ${
      q.options[2] || ""
    }. Option 4: ${q.options[3] || ""}`;
    speakText(textToRead);
  }

  // --- Event Handling ---
  function onClick(event) {
    const btn = event.target.closest("[data-action]");
    if (!btn) return;

    const action = btn.dataset.action;

    if (action === "home") {
      state.view = views.home;
      playSound("click");
      render();
    } else if (action === "open-subject") {
      state.subjectId = btn.dataset.id || state.subjectId;
      state.view = views.subject;
      playSound("click");
      render();
    } else if (action === "open-chapter") {
      state.chapterId = btn.dataset.id || state.chapterId;
      const quiz = quizById(state.quizId);
      if (state.attempt && state.attempt.subject) state.subjectId = state.attempt.subject;
      if (!state.subjectId && quiz) state.subjectId = quiz.subject;
      state.view = views.chapter;
      playSound("click");
      render();
    } else if (action === "start-quiz") {
      startQuiz(btn.dataset.id);
    } else if (action === "choose") {
      const idx = Number(btn.dataset.index);
      const quiz = quizById(state.quizId);
      const q = quiz.questions[state.index];

      // If already solved correctly, don't re-trigger
      if (state.answers[state.index] !== null && state.answers[state.index] === q.answer) {
        return;
      }

      if (!state.wrongAnswers[state.index]) {
        state.wrongAnswers[state.index] = [];
      }

      // If this option is already tested and found wrong, ignore click
      if (state.wrongAnswers[state.index].includes(idx)) {
        return;
      }

      state.questionAttempts[state.index] = (state.questionAttempts[state.index] || 0) + 1;
      if (state.firstAttemptAnswers[state.index] === null) {
        state.firstAttemptAnswers[state.index] = idx;
      }
      if (state.questionAttempts[state.index] > 1) {
        state.isRetried[state.index] = true;
      }

      state.answers[state.index] = idx;

      if (idx === q.answer) {
        playSound("correct");
      } else {
        if (!state.wrongAnswers[state.index].includes(idx)) {
          state.wrongAnswers[state.index].push(idx);
        }
        playSound("wrong");
      }
      render();
    } else if (action === "retry-question") {
      state.isRetried[state.index] = true;
      state.answers[state.index] = null;
      playSound("click");
      render();
    } else if (action === "next") {
      if (state.answers[state.index] == null) return;
      state.index += 1;
      playSound("click");
      render();
    } else if (action === "prev") {
      state.index = Math.max(0, state.index - 1);
      playSound("click");
      render();
    } else if (action === "finish") {
      if (state.answers[state.index] == null) return;
      finishQuiz();
    } else if (action === "retry") {
      startQuiz(state.quizId);
    } else if (action === "toggle-sound") {
      state.soundEnabled = !state.soundEnabled;
      playSound("click");
      render();
    } else if (action === "read-aloud") {
      handleReadAloud();
    } else if (action === "open-trophies") {
      state.view = views.trophies;
      playSound("click");
      render();
    } else if (action === "show-certificate") {
      showCertificateModal();
    } else if (action === "open-importer") {
      showImporterModal();
    } else if (action === "close-modal") {
      const modal = btn.closest(".modal-overlay");
      if (modal) document.body.removeChild(modal);
    }
  }

  function render() {
    if (state.view === views.home) renderHome();
    else if (state.view === views.subject) renderSubject();
    else if (state.view === views.chapter) renderChapter();
    else if (state.view === views.quiz) renderQuiz();
    else if (state.view === views.result) renderResult();
    else if (state.view === views.trophies) renderTrophies();
  }

  appEl.addEventListener("click", onClick);
  render();
})();
