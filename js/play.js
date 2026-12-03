/* 양양이 마스코트 + 기기 안 학습 응원 (기존 기록 키는 유지) */
(function () {
  const BADGES = [
    { id: "first_q", name: "첫 발걸음", desc: "첫 문제를 풀었어요", icon: "🌱" },
    { id: "streak3", name: "3일 연속", desc: "3일 동안 꾸준히 공부했어요", icon: "🔥" },
    { id: "streak7", name: "일주일 친구", desc: "7일 연속으로 만났어요", icon: "🏆" },
    { id: "mock70", name: "70점 돌파", desc: "모의시험에서 70점 이상을 냈어요", icon: "⭐" },
    { id: "passLine", name: "합격선 터치", desc: "합격선 이상의 점수를 냈어요", icon: "🎯" },
    { id: "wrong10", name: "오답 정복", desc: "오답 10개를 다시 맞춰 냈어요", icon: "💪" },
    { id: "combo5", name: "5연속 정답", desc: "다섯 문제를 연속으로 맞혔어요", icon: "⚡" },
    { id: "today10", name: "오늘의 목표", desc: "하루에 10문제를 채웠어요", icon: "🌈" }
  ];

  const LINES = [
    "오늘 10문제만 풀어도 한 걸음이에요.",
    "틀려도 괜찮아요. 오답이 곧 다음 점수예요.",
    "양양이가 옆에서 응원할게요!",
    "한 장 요점만 훑어도 든든해져요.",
    "조금씩이면 충분해요. 오늘도 가볍게 시작해요.",
    "연속으로 오면 불꽃이 켜져요. 오늘도 들러 주세요.",
    "모르는 문제는 해설을 천천히 보면 돼요.",
    "시험은 컨디션에 따라 달라져요. 지금은 한 문제씩만요.",
    "휴식도 공부예요. 졸리면 잠깐 쉬어도 좋아요.",
    "오답노트는 나만의 보물 상자예요."
  ];

  function seoulDate(d) {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Seoul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(d || new Date());
  }
  function addDays(iso, n) {
    const [y, m, da] = iso.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, da + n));
    return dt.toISOString().slice(0, 10);
  }
  function weekStart(iso) {
    const [y, m, da] = iso.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, da));
    const dow = dt.getUTCDay(); // 0 Sun
    const back = (dow + 6) % 7;
    dt.setUTCDate(dt.getUTCDate() - back);
    return dt.toISOString().slice(0, 10);
  }

  function api() {
    return window.__EXAM_APP || {};
  }
  function emptyPlay() {
    return {
      xp: 0,
      streak: 0,
      lastStudyDate: "",
      today: { date: "", solved: 0, correct: 0 },
      comboBest: 0,
      badges: {},
      week: { start: "", solved: 0, correct: 0 },
      wrongCleared: 0
    };
  }
  function play() {
    const s = (api().state && api().state()) || {};
    return Object.assign(emptyPlay(), s.play || {});
  }
  function savePlay(partial) {
    const next = Object.assign(play(), partial);
    if (api().save) api().save({ play: next });
    return next;
  }
  function rollover(p) {
    const today = seoulDate();
    const p2 = Object.assign({}, p);
    p2.today = Object.assign({}, p.today || {});
    p2.week = Object.assign({}, p.week || {});
    if (p2.today.date !== today) {
      p2.today = { date: today, solved: 0, correct: 0 };
    }
    const ws = weekStart(today);
    if (p2.week.start !== ws) {
      p2.week = { start: ws, solved: 0, correct: 0 };
    }
    return p2;
  }
  function levelOf(xp) {
    return 1 + Math.floor((xp || 0) / 40);
  }
  function xpInto(xp) {
    return (xp || 0) % 40;
  }

  function dailyLine() {
    const i = parseInt(seoulDate().replace(/-/g, ""), 10);
    return LINES[i % LINES.length];
  }

  const MASCOT_SRC = {
    happy: "img/mascot/happy.webp",
    thumbs: "img/mascot/thumbs.webp",
    wink: "img/mascot/wink.webp",
    point: "img/mascot/point.webp",
    think: "img/mascot/think.webp",
    worry: "img/mascot/worry.webp",
    shock: "img/mascot/shock.webp"
  };
  const EXPR_ALIAS = { joy: "happy", cheer: "wink", sad: "worry", sleepy: "think" };
  const EXPR_LABEL = {
    happy: "기뻐하는 양양이",
    thumbs: "칭찬하는 양양이",
    wink: "응원하는 양양이",
    point: "안내하는 양양이",
    think: "생각하는 양양이",
    worry: "아쉬워하는 양양이",
    shock: "놀란 양양이"
  };
  function resolveExpr(expr) {
    return MASCOT_SRC[expr] ? expr : (EXPR_ALIAS[expr] || "happy");
  }
  function mascot(expr, opts) {
    opts = opts || {};
    const e = resolveExpr(expr);
    const size = opts.size || 140;
    const h = Math.round(size * 1.32);
    const cls = "yy-mascot yy-" + e + (opts.className ? " " + opts.className : "");
    return `<img class="${cls}" src="${MASCOT_SRC[e]}" width="${size}" height="${h}" alt="${EXPR_LABEL[e] || "양양이"}" decoding="async">`;
  }

  function bubble(text) {
    return `<div class="yy-bubble"><p>${escape(text)}</p></div>`;
  }
  function escape(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function grantBadge(p, id) {
    if (p.badges && p.badges[id]) return false;
    p.badges = Object.assign({}, p.badges || {});
    p.badges[id] = Date.now();
    return true;
  }

  function recordAnswer(ok, extra) {
    extra = extra || {};
    let p = rollover(play());
    const today = seoulDate();
    if (p.lastStudyDate === today) {
      /* streak stays */
    } else if (p.lastStudyDate && addDays(p.lastStudyDate, 1) === today) {
      p.streak = (p.streak || 0) + 1;
    } else {
      p.streak = 1;
    }
    p.lastStudyDate = today;
    p.today.solved += 1;
    if (ok) p.today.correct += 1;
    p.week.solved += 1;
    if (ok) p.week.correct += 1;
    const gain = ok ? 4 : 1;
    p.xp = (p.xp || 0) + gain;
    const prevLv = levelOf((p.xp || 0) - gain);
    const newLv = levelOf(p.xp);
    const newBadges = [];
    if (grantBadge(p, "first_q")) newBadges.push("first_q");
    if (p.streak >= 3 && grantBadge(p, "streak3")) newBadges.push("streak3");
    if (p.streak >= 7 && grantBadge(p, "streak7")) newBadges.push("streak7");
    if (p.today.solved >= 10 && grantBadge(p, "today10")) newBadges.push("today10");
    if (ok && extra.combo >= 5 && grantBadge(p, "combo5")) newBadges.push("combo5");
    if (ok && extra.clearedWrong) {
      p.wrongCleared = (p.wrongCleared || 0) + 1;
      if (p.wrongCleared >= 10 && grantBadge(p, "wrong10")) newBadges.push("wrong10");
    }
    savePlay(p);
    return {
      gain,
      levelUp: newLv > prevLv ? newLv : 0,
      newBadges,
      play: p,
      combo: extra.combo || 0
    };
  }

  function recordExam(rec) {
    let p = rollover(play());
    const today = seoulDate();
    if (p.lastStudyDate === today) {
    } else if (p.lastStudyDate && addDays(p.lastStudyDate, 1) === today) {
      p.streak = (p.streak || 0) + 1;
    } else {
      p.streak = 1;
    }
    p.lastStudyDate = today;
    const n = rec.answered || rec.n || 0;
    p.today.solved += n;
    p.week.solved += n;
    /* 시험은 문항별 정답을 여기서 세지 않고 경험치만 조금 더함 */
    p.xp = (p.xp || 0) + 8 + (rec.pass ? 8 : 0);
    const newBadges = [];
    if ((rec.total || 0) >= 70 && grantBadge(p, "mock70")) newBadges.push("mock70");
    if (rec.pass && grantBadge(p, "passLine")) newBadges.push("passLine");
    if (p.streak >= 3 && grantBadge(p, "streak3")) newBadges.push("streak3");
    if (p.streak >= 7 && grantBadge(p, "streak7")) newBadges.push("streak7");
    savePlay(p);
    return { newBadges, play: p };
  }

  function badgeMeta(id) {
    return BADGES.find((b) => b.id === id);
  }

  function toastBadges(ids, levelUp) {
    const parts = [];
    if (levelUp) parts.push(`레벨 ${levelUp}이 되었어요!`);
    (ids || []).forEach((id) => {
      const b = badgeMeta(id);
      if (b) parts.push(`${b.icon} ${b.name} 배지를 받았어요`);
    });
    if (!parts.length) return;
    toast(parts.join(" · "));
  }

  function toast(msg) {
    let el = document.querySelector(".yy-toast");
    if (!el) {
      el = document.createElement("div");
      el.className = "yy-toast";
      el.setAttribute("role", "status");
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove("show"), 2600);
  }

  function confetti() {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.createElement("div");
    root.className = "yy-confetti";
    root.setAttribute("aria-hidden", "true");
    const colors = ["#4FB3E8", "#F5C518", "#FF8A65", "#7ED8C3", "#C9A0FF", "#fff"];
    for (let i = 0; i < 18; i++) {
      const s = document.createElement("i");
      s.style.left = Math.random() * 100 + "%";
      s.style.background = colors[i % colors.length];
      s.style.animationDelay = Math.random() * 0.2 + "s";
      s.style.transform = "rotate(" + Math.random() * 180 + "deg)";
      root.appendChild(s);
    }
    document.body.appendChild(root);
    setTimeout(() => root.remove(), 1100);
  }

  function ring(value, max, label, color) {
    const pct = max ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
    const r = 36, c = 2 * Math.PI * r, dash = (pct / 100) * c;
    return `<div class="yy-ring">
      <svg viewBox="0 0 90 90" width="90" height="90" aria-hidden="true">
        <circle cx="45" cy="45" r="${r}" fill="none" stroke="#E3F3FC" stroke-width="8"/>
        <circle cx="45" cy="45" r="${r}" fill="none" stroke="${color || "#4FB3E8"}" stroke-width="8"
          stroke-linecap="round" stroke-dasharray="${dash} ${c}" transform="rotate(-90 45 45)"/>
      </svg>
      <div class="yy-ring-label"><b>${escape(String(label != null ? label : value))}</b></div>
    </div>`;
  }

  function weekReport(p) {
    p = p || play();
    p = rollover(p);
    const s = p.week.solved || 0;
    const ok = p.week.correct || 0;
    const rate = s ? Math.round((ok / s) * 100) : 0;
    return { solved: s, correct: ok, rate };
  }

  function subjectProgress() {
    const s = (api().state && api().state()) || {};
    const hist = s.history || [];
    const out = {};
    ["생명", "손해", "변액"].forEach((sub) => {
      const recs = hist.filter((h) => h.subject === sub);
      const best = recs.reduce((m, h) => Math.max(m, Number(h.total) || 0), 0);
      const line = sub === "변액" ? 70 : 60;
      out[sub] = { n: recs.length, best, line, last: recs[0] ? recs[0].total : null, passed: recs.some((r) => r.pass) };
    });
    return out;
  }

  function homeExpr(p) {
    p = rollover(p || play());
    if ((p.today.solved || 0) >= 10) return "happy";
    if (!(p.today.solved || 0) && (p.streak || 0) === 0) return "think";
    return "happy";
  }

  function greeting(name) {
    const h = Number(
      new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Seoul", hour: "2-digit", hour12: false }).format(new Date())
    );
    const who = name ? escape(name) + "님" : "안녕하세요";
    if (h < 6) return `${who}, 늦은 밤에도 와 주셨네요.`;
    if (h < 12) return `${who}, 좋은 아침이에요.`;
    if (h < 18) return `${who}, 오늘도 화이팅이에요.`;
    return `${who}, 저녁에도 한 문제면 충분해요.`;
  }

  function contactCard(kind) {
    const compact = kind === "compact" ? " compact" : "";
    return `<aside class="contact-card${compact}">
      <div class="contact-ico" aria-hidden="true">📞</div>
      <div>
        <div class="contact-label">시험접수 문의 담당자</div>
        <a class="contact-tel" href="tel:010-7470-7972">010-7470-7972</a>
      </div>
    </aside>`;
  }

  window.YY_PLAY = {
    BADGES,
    seoulDate,
    play,
    savePlay,
    rollover,
    levelOf,
    xpInto,
    dailyLine,
    mascot,
    resolveExpr,
    bubble,
    recordAnswer,
    recordExam,
    badgeMeta,
    toast,
    toastBadges,
    confetti,
    ring,
    weekReport,
    subjectProgress,
    homeExpr,
    greeting,
    weekStart,
    contactCard
  };
})();
