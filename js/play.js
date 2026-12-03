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

  /* —— 양양이 SVG (공식 양양이: 크림색 털, 남색 후드, 금색 별) —— */
  function mascot(expr, opts) {
    opts = opts || {};
    const size = opts.size || 140;
    const label =
      expr === "joy" ? "기뻐하는 양양이" :
      expr === "sad" ? "아쉬워하는 양양이" :
      expr === "sleepy" ? "졸린 양양이" : "응원하는 양양이";
    const cap = expr === "sleepy" || expr === "cheer";
    let eyes, mouth, brows, extra = "", arms;

    if (expr === "joy") {
      brows = "";
      eyes = `<path d="M68 92 q12 -10 24 0" fill="none" stroke="#2A1A12" stroke-width="4" stroke-linecap="round"/>
        <path d="M108 92 q12 -10 24 0" fill="none" stroke="#2A1A12" stroke-width="4" stroke-linecap="round"/>`;
      mouth = `<path d="M88 112 q12 16 24 0" fill="#F06A7A" stroke="#2A1A12" stroke-width="2"/>
        <ellipse cx="100" cy="116" rx="6" ry="4" fill="#E24B62"/>`;
      arms = `<g class="arm-l up">
          <rect x="28" y="118" width="22" height="36" rx="11" fill="#163A63"/>
          <circle cx="39" cy="112" r="12" fill="#FFF3E0"/>
        </g>
        <g class="arm-r up">
          <rect x="150" y="118" width="22" height="36" rx="11" fill="#163A63"/>
          <circle cx="161" cy="112" r="12" fill="#FFF3E0"/>
        </g>`;
    } else if (expr === "sad") {
      brows = `<path d="M70 80 q14 8 24 2" fill="none" stroke="#2A1A12" stroke-width="3" stroke-linecap="round"/>
        <path d="M106 82 q10 6 24 -2" fill="none" stroke="#2A1A12" stroke-width="3" stroke-linecap="round"/>`;
      eyes = `<circle cx="80" cy="96" r="9" fill="#2A1A12"/><circle cx="83" cy="93" r="3" fill="#fff"/>
        <circle cx="120" cy="96" r="9" fill="#2A1A12"/><circle cx="123" cy="93" r="3" fill="#fff"/>
        <path d="M74 108 q6 6 10 0" fill="none" stroke="#7EC8EE" stroke-width="3" stroke-linecap="round"/>
        <path d="M114 108 q6 6 10 0" fill="none" stroke="#7EC8EE" stroke-width="3" stroke-linecap="round"/>`;
      mouth = `<path d="M90 124 q10 -8 20 0" fill="none" stroke="#2A1A12" stroke-width="3" stroke-linecap="round"/>`;
      arms = `<g class="arm-together">
          <rect x="78" y="150" width="18" height="28" rx="9" fill="#163A63"/>
          <rect x="104" y="150" width="18" height="28" rx="9" fill="#163A63"/>
          <circle cx="87" cy="148" r="9" fill="#FFF3E0"/>
          <circle cx="113" cy="148" r="9" fill="#FFF3E0"/>
        </g>`;
    } else if (expr === "sleepy") {
      brows = "";
      eyes = `<path d="M68 96 q12 6 24 0" fill="none" stroke="#2A1A12" stroke-width="4" stroke-linecap="round"/>
        <path d="M108 96 q12 6 24 0" fill="none" stroke="#2A1A12" stroke-width="4" stroke-linecap="round"/>`;
      mouth = `<ellipse cx="100" cy="118" rx="7" ry="5" fill="#2A1A12"/>`;
      extra = `<g class="zzz" fill="#4FB3E8" font-family="ui-rounded, system-ui, sans-serif" font-weight="800">
          <text x="158" y="70" font-size="16">z</text>
          <text x="170" y="56" font-size="20">z</text>
          <text x="184" y="40" font-size="24">z</text>
        </g>`;
      arms = `<g>
          <rect x="36" y="148" width="22" height="34" rx="11" fill="#163A63"/>
          <circle cx="47" cy="184" r="11" fill="#FFF3E0"/>
          <rect x="142" y="148" width="22" height="34" rx="11" fill="#163A63"/>
          <circle cx="153" cy="184" r="11" fill="#FFF3E0"/>
        </g>`;
    } else {
      /* cheer */
      brows = `<path d="M68 80 q12 -6 24 0" fill="none" stroke="#2A1A12" stroke-width="3" stroke-linecap="round"/>
        <path d="M108 80 q12 -6 24 0" fill="none" stroke="#2A1A12" stroke-width="3" stroke-linecap="round"/>`;
      eyes = `<circle cx="80" cy="96" r="10" fill="#2A1A12"/><circle cx="83" cy="92" r="3.4" fill="#fff"/><circle cx="77" cy="98" r="1.6" fill="#fff"/>
        <circle cx="120" cy="96" r="10" fill="#2A1A12"/><circle cx="123" cy="92" r="3.4" fill="#fff"/><circle cx="117" cy="98" r="1.6" fill="#fff"/>`;
      mouth = `<path d="M88 112 q12 14 24 0" fill="#F06A7A" stroke="#2A1A12" stroke-width="2"/>`;
      arms = `<g class="thumb">
          <rect x="148" y="132" width="22" height="36" rx="11" fill="#163A63"/>
          <circle cx="170" cy="128" r="11" fill="#FFF3E0"/>
          <rect x="166" y="108" width="9" height="18" rx="4.5" fill="#FFF3E0"/>
          <rect x="36" y="148" width="22" height="34" rx="11" fill="#163A63"/>
          <circle cx="47" cy="184" r="11" fill="#FFF3E0"/>
        </g>`;
    }

    const capSvg = cap
      ? `<g class="cap">
          <rect x="64" y="28" width="72" height="10" rx="2" fill="#0B2A4A"/>
          <polygon points="100,8 148,30 52,30" fill="#163A63"/>
          <circle cx="100" cy="8" r="4" fill="#F5C518"/>
          <path d="M148 30 q16 10 8 28" fill="none" stroke="#F5C518" stroke-width="3"/>
          <circle cx="154" cy="60" r="5" fill="#F5C518"/>
        </g>`
      : "";

    return `<svg class="yy-mascot yy-${expr} ${opts.className || ""}" viewBox="0 0 200 240" width="${size}" height="${Math.round(size * 1.2)}" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="100" cy="226" rx="46" ry="8" fill="rgba(11,42,74,.12)"/>
      <ellipse cx="44" cy="108" rx="22" ry="28" fill="#FFF3E0" transform="rotate(-18 44 108)"/>
      <ellipse cx="44" cy="108" rx="12" ry="16" fill="#FFC6C8" transform="rotate(-18 44 108)"/>
      <ellipse cx="156" cy="108" rx="22" ry="28" fill="#FFF3E0" transform="rotate(18 156 108)"/>
      <ellipse cx="156" cy="108" rx="12" ry="16" fill="#FFC6C8" transform="rotate(18 156 108)"/>
      <g class="wool" fill="#FFF8EE" stroke="#F0E2CC" stroke-width="1">
        <circle cx="100" cy="52" r="22"/>
        <circle cx="74" cy="58" r="18"/>
        <circle cx="126" cy="58" r="18"/>
        <circle cx="60" cy="78" r="16"/>
        <circle cx="140" cy="78" r="16"/>
        <circle cx="86" cy="44" r="14"/>
        <circle cx="114" cy="44" r="14"/>
        <circle cx="100" cy="38" r="12"/>
      </g>
      <ellipse cx="100" cy="102" rx="46" ry="40" fill="#FFF3E0"/>
      <circle cx="72" cy="112" r="10" fill="#FFC6C8" opacity=".85"/>
      <circle cx="128" cy="112" r="10" fill="#FFC6C8" opacity=".85"/>
      ${brows}${eyes}
      <ellipse cx="100" cy="108" rx="7" ry="5.5" fill="#5A3A28"/>
      ${mouth}
      ${capSvg}
      <path d="M58 148 q0 -28 42 -28 q42 0 42 28 v46 q0 16 -42 16 q-42 0 -42 -16z" fill="#163A63"/>
      <path d="M78 124 q22 -8 44 0" fill="none" stroke="#0B2A4A" stroke-width="6" stroke-linecap="round"/>
      <circle cx="90" cy="136" r="3" fill="#F5C518"/>
      <circle cx="110" cy="136" r="3" fill="#F5C518"/>
      <path d="M90 136 q10 14 20 0" fill="none" stroke="#F7F1E6" stroke-width="2"/>
      <rect x="86" y="154" width="28" height="18" rx="6" fill="#0B2A4A"/>
      <polygon points="128,150 138,156 128,162" fill="#F5C518" stroke="#C49212" stroke-width="1"/>
      ${arms}
      <ellipse cx="78" cy="206" rx="16" ry="12" fill="#FFF3E0"/>
      <ellipse cx="122" cy="206" rx="16" ry="12" fill="#FFF3E0"/>
      <ellipse cx="76" cy="218" rx="16" ry="9" fill="#163A63"/>
      <ellipse cx="124" cy="218" rx="16" ry="9" fill="#163A63"/>
      <ellipse cx="148" cy="190" rx="14" ry="10" fill="#FFF8EE"/>
      ${extra}
    </svg>`;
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
    if ((p.today.solved || 0) >= 10) return "joy";
    if (!(p.today.solved || 0) && (p.streak || 0) === 0) return "sleepy";
    return "cheer";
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
