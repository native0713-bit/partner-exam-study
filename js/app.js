/* 착한보험파트너스 자격시험 모의고사 */
(function () {
  const LS = "yangyang_exam_v1";
  const CIRC = { "1": "①", "2": "②", "3": "③", "4": "④", "5": "⑤" };
  const app = document.getElementById("app");
  const btnBack = document.getElementById("btnBack");

  function loadBank() {
    if (window.QUESTION_BANK) return Promise.resolve(window.QUESTION_BANK);
    return fetch("data/bank.json").then((r) => r.json());
  }

  function state() {
    try {
      return JSON.parse(localStorage.getItem(LS) || "{}");
    } catch (e) {
      return {};
    }
  }
  function save(partial) {
    const s = Object.assign(state(), partial);
    localStorage.setItem(LS, JSON.stringify(s));
    return s;
  }

  let BANK = null;
  let view = "home";
  let session = null;
  let tick = null;

  function exams() {
    return BANK.exams;
  }
  function qs() {
    return BANK.questions;
  }
  function byExam(id) {
    return qs()
      .filter((q) => q.회차_id === id)
      .sort((a, b) => a.번호 - b.번호);
  }
  function examMeta(id) {
    return exams().find((e) => e.회차_id === id);
  }

  function scoreLife(list, answers, kind) {
    // kind: 'life' | 'third' | 'both'
    let life = 0,
      third = 0;
    list.forEach((q) => {
      const ok = String(answers[q.id] || "") === String(q.정답);
      if (!ok) return;
      if (q.번호 <= 20) {
        life += 3;
        third += 3;
      } else if (q.번호 <= 30) life += 4;
      else third += 4;
    });
    const res = { life, third, passLife: life >= 60, passThird: third >= 60 };
    if (kind === "life") return { total: life, pass: res.passLife, detail: res };
    if (kind === "third") return { total: third, pass: res.passThird, detail: res };
    return { total: life, pass: res.passLife, detail: res, both: true };
  }

  function scoreNonlife(list, answers, kind) {
    let property = 0,
      third = 0;
    list.forEach((q) => {
      const ok = String(answers[q.id] || "") === String(q.정답);
      if (!ok) return;
      const pts = q.번호 === 18 ? 4 : 3;
      if (q.번호 <= 33) property += pts;
      if (q.번호 >= 18) third += pts;
    });
    const res = { property, third, passP: property >= 60, passT: third >= 60 };
    if (kind === "property") return { total: property, pass: res.passP, detail: res };
    if (kind === "third") return { total: third, pass: res.passT, detail: res };
    return { total: property, pass: res.passP, detail: res, both: true };
  }

  function scoreVariable(list, answers) {
    let total = 0;
    list.forEach((q) => {
      if (String(answers[q.id] || "") === String(q.정답)) total += Number(q.배점 || 2.5);
    });
    total = Math.round(total * 10) / 10;
    return { total, pass: total >= 70, detail: { variable: total }, passLine: 70 };
  }

  function grade(list, answers, subject, kind) {
    if (subject === "변액") return scoreVariable(list, answers);
    return subject === "생명" ? scoreLife(list, answers, kind) : scoreNonlife(list, answers, kind);
  }

  function filterRange(list, subject, kind) {
    if (subject === "변액") return list;
    if (subject === "생명") {
      if (kind === "life") return list.filter((q) => q.번호 <= 30);
      if (kind === "third") return list.filter((q) => q.번호 <= 20 || q.번호 >= 31);
      return list;
    }
    if (kind === "property") return list.filter((q) => q.번호 <= 33);
    if (kind === "third") return list.filter((q) => q.번호 >= 18);
    return list;
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function setView(name) {
    view = name;
    btnBack.classList.toggle("hidden", name === "home");
  }

  function footer() {
    return `<div class="footer-cta">
      <a href="https://open.kakao.com/o/sMyXlTCf" target="_blank" rel="noopener">설계사 입문·시험 상담 문의 (1:1 카톡)</a>
      <div class="tiny" style="margin-top:8px">기록은 이 기기에만 저장됩니다. 로그인·회원가입은 없습니다.</div>
    </div>`;
  }

  function home() {
    setView("home");
    if (history.replaceState) history.replaceState(null, "", location.pathname + location.search);
    const s = state();
    const name = (s.profile && s.profile.name) || s.nickname || "";
    const hist = s.history || [];
    const wrong = (s.wrong || []).length;
    const marks = (s.bookmarks || []).length;
    const Y = window.YY_PLAY || {};
    const p = Y.rollover ? Y.rollover(Y.play()) : { today: { solved: 0 }, streak: 0, xp: 0, badges: {} };
    const expr = Y.homeExpr ? Y.homeExpr(p) : "cheer";
    const line = Y.dailyLine ? Y.dailyLine() : "오늘도 한 걸음이면 충분해요.";
    const greet = Y.greeting ? Y.greeting(name) : (name ? name + "님, 안녕하세요." : "안녕하세요.");
    const dDay = (function () {
      if (!s.examDate) return "";
      const iso = s.examDate;
      const parts = iso.split("-").map(Number);
      if (parts.length !== 3) return "";
      const today = Y.seoulDate ? Y.seoulDate() : new Date().toISOString().slice(0, 10);
      const a = Date.UTC(parts[0], parts[1] - 1, parts[2]);
      const tp = today.split("-").map(Number);
      const b = Date.UTC(tp[0], tp[1] - 1, tp[2]);
      const n = Math.round((a - b) / 86400000);
      if (n > 0) return `<span class="dday">시험일 D-${n}</span>`;
      if (n === 0) return `<span class="dday">오늘이 시험일이에요</span>`;
      return "";
    })();
    const goal = Math.min(10, p.today.solved || 0);
    const ring = Y.ring ? Y.ring(goal, 10, goal + "/10", "#4FB3E8") : "";
    const lv = Y.levelOf ? Y.levelOf(p.xp) : 1;
    const into = Y.xpInto ? Y.xpInto(p.xp) : 0;
    const week = Y.weekReport ? Y.weekReport(p) : { solved: 0, rate: 0 };
    const prog = Y.subjectProgress ? Y.subjectProgress() : {};
    const progHtml = ["생명", "손해", "변액"].map((sub) => {
      const g = prog[sub] || { n: 0, best: 0, line: sub === "변액" ? 70 : 60 };
      const pct = g.line ? Math.min(100, Math.round(((g.best || 0) / 100) * 100)) : 0;
      const tag = sub === "생명" ? "tag-life" : sub === "손해" ? "tag-nonlife" : "tag-var";
      const best = g.n ? (g.best + "점") : "아직 없음";
      return `<div class="prog-item"><span class="tag ${tag}">${sub}</span>
        <div class="prog-meter ${tag.replace("tag-","")}"><span style="width:${pct}%"></span></div>
        <span class="tiny">${best}${g.n ? " · " + g.n + "회" : ""}</span></div>`;
    }).join("");
    const badgeHtml = (Y.BADGES || []).map((b) => {
      const on = p.badges && p.badges[b.id];
      return `<span class="mini-badge ${on ? "" : "off"}" title="${escapeHtml(b.desc)}">${b.icon} ${escapeHtml(b.name)}</span>`;
    }).join("");
    app.innerHTML = `
      <section class="card">
        <p class="home-greet">${greet} ${dDay}</p>
        <div class="yy-hero">
          ${Y.mascot ? Y.mascot(expr, { size: 112 }) : ""}
          ${Y.bubble ? Y.bubble(line) : `<p class="muted">${escapeHtml(line)}</p>`}
        </div>
        <div class="stat-row">
          <div class="stat flame"><div class="k">연속 학습</div><div class="v">${p.streak || 0}일 🔥</div></div>
          <div class="stat"><div class="k">레벨</div><div class="v">Lv.${lv}</div></div>
          <div class="stat"><div class="k">이번 주</div><div class="v">${week.solved}문제</div></div>
        </div>
        <div class="xp-wrap">
          <div class="xp-top"><span>경험치</span><span>${into}/40</span></div>
          <div class="xp-bar" role="img" aria-label="레벨 ${lv} 경험치 ${into} / 40"><span style="width:${(into/40)*100}%"></span></div>
        </div>
        <div class="goal-row">
          ${ring}
          <div>
            <b>오늘의 목표 10문제</b>
            <p class="tiny" style="margin:4px 0 0">지금 ${goal}문제 풀었어요. 조금 더 하면 목표에 닿아요.</p>
          </div>
        </div>
        <div class="grid grid-2">
          <button class="btn btn-main btn-go" data-go="today10"><span class="go-ico">🎯</span>오늘의 10문제<span class="go-sub">섞어서 가볍게</span></button>
          <button class="btn btn-navy btn-go" data-go="exam"><span class="go-ico">📝</span>모의시험<span class="go-sub">시간 맞춰 한 회차</span></button>
          <button class="btn btn-soft btn-go" data-go="wrong"><span class="go-ico">💪</span>오답 다시풀기<span class="go-sub">${wrong ? wrong + "문항 남음" : "비어 있어요"}</span></button>
          <button class="btn btn-var btn-go" data-go="summary"><span class="go-ico">📘</span>요점정리<span class="go-sub">카드로 한 장씩</span></button>
        </div>
        ${Y.contactCard ? Y.contactCard("compact") : ""}
        <h3 class="subh">과목별 최고 점수</h3>
        <div class="prog-list">${progHtml}</div>
        <p class="week-note">이번 주 푼 문제 ${week.solved}개 · 공부 모드 정답률 ${week.solved ? week.rate + "%" : "—"} · 점수는 참고용이며 합격을 보장하지 않습니다.</p>
        ${window.YY_SYNC && window.YY_SYNC.evalCard ? window.YY_SYNC.evalCard() : ""}
        ${resumeCard()}
        <div class="more-links">
          <button class="btn btn-ghost" data-go="study">회차 공부</button>
          <button class="btn btn-ghost" data-go="variable">변액</button>
          <button class="btn btn-ghost" data-go="ready">시험 전 체크</button>
          <button class="btn btn-ghost" data-go="history">기록 ${hist.length ? "(" + hist.length + ")" : ""}</button>
          <button class="btn btn-ghost" data-go="marks">북마크 ${marks ? "(" + marks + ")" : ""}</button>
          <button class="btn btn-ghost" data-go="guide">시험 개요</button>
          <button class="btn btn-ghost" data-go="profile">내 프로필</button>
        </div>
        <label class="field" for="nick">호칭 또는 별명 (선택, 기기에만 저장)</label>
        <input id="nick" type="text" maxlength="20" placeholder="예: 김후보" value="${escapeHtml(name)}">
        <p class="install-tip">링크만 열면 바로 공부할 수 있고, 기록은 이 기기에만 남습니다. 휴대폰에서는 ‘홈 화면에 추가’를 누르면 앱처럼 열립니다.</p>
        <div class="badge-row">${badgeHtml}</div>
      </section>
      <section class="card">
        <h2>학습 자료</h2>
        <p class="tiny">아래 영상은 참고 강의입니다. 영상 속 문제는 저작권이 있어 이 앱 문제은행에 넣지 않았습니다.</p>
        <p><a href="https://www.youtube.com/watch?v=ZxlFTAh0PXY" target="_blank" rel="noopener">김토리쌤 · 26년 손해보험시험 쪽집게 모의고사 1~4편 몰아보기</a></p>
        <p class="tiny">제목의 ‘2시간’은 강의 길이(실제 영상 2시간 30분 55초)이며, 시험 시간이 아닙니다.</p>
      </section>
      ${footer()}
    `;
    document.getElementById("nick").addEventListener("change", (e) => save({ nickname: e.target.value.trim() }));
    app.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => route(b.dataset.go)));
    const r = app.querySelector("[data-resume]");
    if (r) r.addEventListener("click", resumeStudy);
  }

  function resumeCard() {
    const s = state();
    if (!s.resume || !s.resume.ids || s.resume.idx == null) return "";
    const left = s.resume.ids.length - (s.resume.idx || 0);
    if (left <= 0) return "";
    return `<section class="card"><h2>이어 풀기</h2>
      <p class="muted">${s.resume.title || "공부"} · 남은 문항 ${left}개</p>
      <button class="btn btn-soft" data-resume>이어서 공부하기</button></section>`;
  }

  function guide() {
    setView("guide");
    app.innerHTML = `
      <section class="card">
        <h2>시험은 이렇게 봅니다</h2>
        <p>보험설계사 등록자격시험은 회사(대리점)를 통해 신청합니다. 개인이 협회에 직접 신청할 수는 없습니다.</p>
        <p><b>생명보험협회 시험</b> 한 문제지 40문항, <b>50분</b>. 합격은 100점 만점에 60점 이상이며, 생명보험과 제3보험을 따로 채점합니다.<br>
        생명보험: 1~20번(각 3점)+21~30번(각 4점).<br>
        제3보험: 1~20번(각 3점)+31~40번(각 4점).</p>
        <p class="tiny">출처: <a href="https://exam.insure.or.kr/lp/schd/overview" target="_blank" rel="noopener">생명보험협회 자격시험센터 시험개요</a></p>
        <p><b>손해보험협회 시험</b> 한 문제지 50문항. 합격은 과목별 100점 만점에 60점 이상입니다.<br>
        손해보험: 1~33번(18번만 4점, 나머지 3점).<br>
        제3보험: 18~50번(18번만 4점, 나머지 3점).<br>
        이 앱의 시험 시간은 <b>60분</b>입니다. 협회 지침은 ‘문항당 1분 이상, 협회장이 정한다’이고, 2026년 차수 공지·보도는 차수당 60분으로 운영된 사례가 있습니다.</p>
        <p class="tiny">출처: <a href="https://isi.knia.or.kr/qualification/qualTestInfo.do" target="_blank" rel="noopener">손해보험협회 자격시험 안내</a></p>
      </section>
      <section class="card">
        <h2>추천 공부 순서</h2>
        <div class="plan">
          <b>1주 플랜 (시간이 빠를 때)</b>
          <ol>
            <li>1~2일: 공부 모드로 한 회차를 끝까지 풀고, 틀린 문항만 해설을 읽습니다.</li>
            <li>3~4일: 오답노트를 두 바퀴 반복합니다. 외우기보다 ‘왜 틀렸는지’를 한 줄로 적어 보세요.</li>
            <li>5일: 시험 모드로 같은 회차를 시간 맞춰 풀어 점수를 확인합니다.</li>
            <li>6~7일: 다른 회차 한 벌을 공부 모드로 풀고, 약했던 영역(공통·생명·제3보험 등)만 다시 봅니다.</li>
          </ol>
        </div>
        <div class="plan">
          <b>2주 플랜 (여유 있게)</b>
          <ol>
            <li>1주차: 공부 모드로 2~3회차를 풉니다. 하루 20~30문항이면 충분합니다.</li>
            <li>주말: 시험 모드로 실전처럼 한 회차를 한 번에 풉니다. 합격선은 60점입니다.</li>
            <li>2주: 오답노트와 북마크만 다시 풉니다. 같은 유형이 반복되면 거의 합격권입니다.</li>
          </ol>
        </div>
        <p class="tiny">이 앱의 문제는 제공해 주신 모의고사 PDF를 바탕으로 구성했습니다. 실제 시험 문항과는 다를 수 있습니다.</p>
      </section>
      ${footer()}`;
  }

  function picker(kind) {
    setView(kind);
    const life = exams().filter((e) => e.과목 === "생명");
    const non = exams().filter((e) => e.과목 === "손해");
    const opts = (arr) =>
      arr
        .map((e) => `<option value="${e.회차_id}">${e.회차} · ${e.문항수}문항</option>`)
        .join("");
    app.innerHTML = `
      <section class="card">
        <h2>${kind === "exam" ? "시험 보기" : "공부하기"}</h2>
        <label class="field">과목</label>
        <div class="chip-row" id="subj">
          <button class="chip on" data-s="생명">생명보험</button>
          <button class="chip" data-s="손해">손해보험</button>
          <button class="chip" data-s="변액">변액보험 판매자격</button>
        </div>
        <p class="tiny hidden" id="varHint">2026년 모의고사(공통) 19회차와, 요점 기반 <b>자작 연습문제</b>를 고를 수 있습니다. 자작 문항은 실제 기출이 아닙니다. 합격선은 70점, 시험 시간은 60분(IBT 기준)입니다.</p>
        <label class="field" for="examSel">회차</label>
        <select id="examSel">${opts(life)}</select>
        <div id="randWrap" class="${kind === "exam" ? "hidden" : ""}">
          <label class="field">범위</label>
          <div class="chip-row" id="scope">
            <button class="chip on" data-sc="one">선택한 회차</button>
            <button class="chip" data-sc="all">해당 과목 전체</button>
            <button class="chip" data-sc="random">랜덤 20문항</button>
          </div>
        </div>
        <label class="field">응시 범위 (채점 기준)</label>
        <div class="chip-row" id="kind">
          <button class="chip on" data-k="both" id="kBoth">둘 다 풀기</button>
          <button class="chip" data-k="life" id="kA">생명보험만 (1~30)</button>
          <button class="chip" data-k="third">제3보험만</button>
        </div>
        <p class="tiny" id="timeHint">시험 시간은 50분입니다. 합격선은 과목별 60점입니다.</p>
        <button class="btn btn-main" id="start" style="margin-top:12px">${kind === "exam" ? "시험 시작" : "공부 시작"}</button>
      </section>
      ${footer()}`;

    let subj = "생명",
      scope = "one",
      knd = "both";
    const sel = document.getElementById("examSel");
    function refresh() {
      const list = exams().filter((e) => e.과목 === subj);
      sel.innerHTML = opts(list);
      const kindBox = document.getElementById("kind");
      const varHint = document.getElementById("varHint");
      if (subj === "변액") {
        kindBox.classList.add("hidden");
        if (varHint) varHint.classList.remove("hidden");
        document.getElementById("timeHint").textContent = "변액은 40문항·문항당 2.5점, 100점 만점에 합격선 70점, 시험 시간은 IBT 기준 60분입니다. 모의고사는 제공된 공통 모의고사이며, 요점 연습문제는 자작 문항으로 실제 기출이 아닙니다.";
      } else {
        kindBox.classList.remove("hidden");
        if (varHint) varHint.classList.add("hidden");
        document.getElementById("kA").textContent = subj === "생명" ? "생명보험만 (1~30)" : "손해보험만 (1~33)";
        document.getElementById("kBoth").textContent = "둘 다 풀기";
        document.getElementById("timeHint").textContent =
          subj === "생명"
            ? "시험 시간은 50분입니다. 합격선은 과목별 60점입니다."
            : "시험 시간은 60분입니다. 합격선은 과목별 60점입니다.";
      }
    }
    app.querySelectorAll("#subj .chip").forEach((c) =>
      c.addEventListener("click", () => {
        app.querySelectorAll("#subj .chip").forEach((x) => x.classList.remove("on"));
        c.classList.add("on");
        subj = c.dataset.s;
        refresh();
      })
    );
    app.querySelectorAll("#scope .chip").forEach((c) =>
      c.addEventListener("click", () => {
        app.querySelectorAll("#scope .chip").forEach((x) => x.classList.remove("on"));
        c.classList.add("on");
        scope = c.dataset.sc;
      })
    );
    app.querySelectorAll("#kind .chip").forEach((c) =>
      c.addEventListener("click", () => {
        app.querySelectorAll("#kind .chip").forEach((x) => x.classList.remove("on"));
        c.classList.add("on");
        knd = c.dataset.k;
      })
    );
    document.getElementById("start").addEventListener("click", () => {
      let list = [];
      if (kind !== "exam" && scope === "all") {
        list = qs().filter((q) => q.과목 === subj);
      } else if (kind !== "exam" && scope === "random") {
        list = shuffle(qs().filter((q) => q.과목 === subj)).slice(0, subj === "변액" ? 20 : 20);
      } else {
        list = byExam(sel.value);
      }
      list = filterRange(list, subj, knd);
      if (!list.length) return alert("문항이 없습니다.");
      if (kind === "exam") startExam(list, subj, knd, examMeta(sel.value) || { 회차: "연습", 시험시간_분: subj === "생명" ? 50 : 60 });
      else startStudy(list, `${subj} 공부`, false);
    });
  }

  function startStudy(list, title, fromResume, resumeIdx) {
    session = {
      mode: "study",
      list,
      idx: resumeIdx || 0,
      answers: {},
      revealed: {},
      scored: {},
      combo: 0,
      title,
    };
    save({
      resume: { ids: list.map((q) => q.id), idx: session.idx, title, mode: "study" },
    });
    renderStudy();
  }

  function startToday10() {
    const pool = shuffle(qs().slice());
    const list = pool.slice(0, 10);
    if (!list.length) return alert("문항이 없습니다.");
    startStudy(list, "오늘의 10문제", false, 0);
  }

  function resumeStudy() {
    const r = state().resume;
    if (!r) return home();
    const list = r.ids.map((id) => qs().find((q) => q.id === id)).filter(Boolean);
    startStudy(list, r.title || "이어 풀기", true, r.idx || 0);
  }

  function isMarked(id) {
    return (state().bookmarks || []).indexOf(id) >= 0;
  }
  function toggleMark(id) {
    const s = state();
    const arr = s.bookmarks || [];
    const i = arr.indexOf(id);
    if (i >= 0) arr.splice(i, 1);
    else arr.push(id);
    save({ bookmarks: arr });
  }

  function addWrong(q) {
    const s = state();
    const arr = s.wrong || [];
    if (!arr.find((x) => x.id === q.id)) {
      arr.unshift({ id: q.id, at: Date.now() });
      save({ wrong: arr.slice(0, 500) });
    }
  }
  function removeWrong(id) {
    save({ wrong: (state().wrong || []).filter((x) => x.id !== id) });
  }

  function renderStudy() {
    setView("study");
    const q = session.list[session.idx];
    if (!q) {
      save({ resume: null });
      const Y = window.YY_PLAY || {};
      app.innerHTML = `<section class="card score-box result-hero">
        ${Y.mascot ? Y.mascot("happy", { size: 132 }) : ""}
        <h2>공부를 마쳤습니다</h2>
        <p>오답노트에서 틀린 문제만 다시 풀 수 있습니다.</p>
        <div class="next-steps">
          <button class="btn btn-soft" id="toWrong">오답 다시 풀기</button>
          <button class="btn btn-main" id="toHome">처음으로</button>
        </div></section>`;
      document.getElementById("toHome").onclick = home;
      const w=document.getElementById("toWrong");
      if(w) w.onclick=()=>route("wrong");
      return;
    }
    const n = session.idx + 1,
      tot = session.list.length;
    const revealed = !!session.revealed[q.id];
    const pick = session.answers[q.id];
    const combo = session.combo || 0;
    app.innerHTML = `
      <div class="topbar">
        <div style="display:flex;align-items:center;gap:8px">
          ${window.YY_PLAY && window.YY_PLAY.mascot ? window.YY_PLAY.mascot(revealed ? (pick && pick === String(q.정답) ? "happy" : "worry") : "think", { size: 48, className: "yy-top-mascot" }) : ""}
          <div><b>${escapeHtml(q.회차)}</b><div class="tiny">${escapeHtml(q.과목영역 || "")} · ${n}/${tot}</div></div>
        </div>
        <div style="display:flex;align-items:center;gap:6px">
          ${combo >= 2 ? `<span class="combo-pill">🔥 ${combo}연속</span>` : ""}
          <button class="star ${isMarked(q.id) ? "on" : ""}" id="star" aria-label="북마크">★</button>
        </div>
      </div>
      <div class="progress"><span style="width:${(n / tot) * 100}%"></span></div>
      <section class="card">
        <div class="tiny">문 ${q.번호}</div>
        ${q.이미지 ? `<img class="q-img" alt="문항 이미지" src="${q.이미지}">` : `<p class="q-stem">${q.번호}. ${escapeHtml(q.문제)}</p>`}
        <div class="choices" id="choices">${choiceBtns(q, pick, revealed)}</div>
        <div id="fb"></div>
        <div class="nav-row">
          <button class="btn btn-ghost" id="prev" ${session.idx === 0 ? "disabled" : ""}>이전</button>
          <button class="btn btn-soft" id="show">정답 보기</button>
          <button class="btn btn-main" id="next">${n === tot ? "마치기" : "다음"}</button>
        </div>
      </section>`;
    if (revealed) showFeedback(q, pick);
    document.getElementById("star").onclick = () => {
      toggleMark(q.id);
      document.getElementById("star").classList.toggle("on");
    };
    document.getElementById("prev").onclick = () => {
      session.idx = Math.max(0, session.idx - 1);
      save({ resume: Object.assign(state().resume || {}, { idx: session.idx }) });
      renderStudy();
    };
    document.getElementById("next").onclick = () => {
      session.idx++;
      save({ resume: Object.assign(state().resume || {}, { idx: session.idx }) });
      renderStudy();
    };
    document.getElementById("show").onclick = () => {
      session.revealed[q.id] = true;
      showFeedback(q, session.answers[q.id]);
      document.getElementById("choices").innerHTML = choiceBtns(q, session.answers[q.id], true);
      bindChoices(q, true);
    };
    bindChoices(q, revealed);
  }

  function choiceBtns(q, pick, revealed) {
    const n = q.보기수 || (q.보기 && q.보기.length) || 4;
    const labels = q.보기 && q.보기.length
      ? q.보기
      : Array.from({ length: n }, (_, i) => ({ key: String(i + 1), text: "" }));
    return labels
      .map((c) => {
        let cls = "choice";
        if (pick === c.key) cls += " pick";
        if (revealed && c.key === String(q.정답)) cls += " right";
        if (revealed && pick && pick === c.key && pick !== String(q.정답)) cls += " wrong";
        const body = c.text ? ` ${escapeHtml(c.text)}` : "";
        return `<button type="button" class="${cls}" data-k="${c.key}"><b>${CIRC[c.key] || c.key}</b>${body}</button>`;
      })
      .join("");
  }

  function bindChoices(q, revealed) {
    document.querySelectorAll("#choices .choice").forEach((b) => {
      b.onclick = () => {
        session.answers[q.id] = b.dataset.k;
        if (session.mode === "study") {
          session.revealed[q.id] = true;
          const ok = b.dataset.k === String(q.정답);
          const hadWrong = ok && (state().wrong || []).some((x) => x.id === q.id);
          if (!ok) addWrong(q);
          else removeWrong(q.id);
          if (!session.scored) session.scored = {};
          if (!session.scored[q.id]) {
            session.scored[q.id] = true;
            const prevCombo = session.combo || 0;
            session.combo = ok ? prevCombo + 1 : 0;
            session._brokeCombo = ok ? 0 : prevCombo;
            const Y = window.YY_PLAY;
            if (Y && Y.recordAnswer) {
              const ev = Y.recordAnswer(ok, { combo: session.combo, clearedWrong: hadWrong });
              if (ok) Y.confetti && Y.confetti();
              if (ev && (ev.levelUp || (ev.newBadges && ev.newBadges.length))) Y.toastBadges(ev.newBadges, ev.levelUp);
            }
          }
          document.getElementById("choices").innerHTML = choiceBtns(q, b.dataset.k, true);
          bindChoices(q, true);
          showFeedback(q, b.dataset.k);
        } else {
          document.getElementById("choices").innerHTML = choiceBtns(q, b.dataset.k, false);
          bindChoices(q, false);
        }
      };
    });
  }

  function showFeedback(q, pick) {
    const box = document.getElementById("fb");
    if (!box) return;
    const ok = pick && pick === String(q.정답);
    const msg = !pick
      ? `정답은 <b>${CIRC[q.정답] || q.정답}</b>번입니다.`
      : ok
      ? `정답입니다. (${CIRC[q.정답] || q.정답}번)`
      : `오답입니다. 정답은 <b>${CIRC[q.정답] || q.정답}</b>번입니다.`;
    const Y = window.YY_PLAY || {};
    const broken = session && !ok && pick && (session._brokeCombo || 0) >= 3;
    const expr = !pick ? "think" : ok ? "happy" : broken ? "shock" : "worry";
    const cheer = !pick ? "정답을 확인해 볼까요?" : ok
      ? (session && session.combo >= 3 ? "연속 정답! 이 리듬 좋아요." : "잘했어요! 이 느낌 그대로예요.")
      : broken ? "연속이 끊겼어요. 해설 보고 다시 이어가면 돼요." : "아쉬워요. 해설을 보면 다음엔 더 가까워져요.";
    box.innerHTML = `<div class="feedback ${ok ? "ok" : !pick ? "" : "bad"}">${Y.mascot ? Y.mascot(expr, { size: 64 }) : ""}<div><b>${cheer}</b><div>${msg}</div></div></div>
      ${q.해설 ? `<div class="expl"><b>해설</b><br>${escapeHtml(q.해설)}</div>` : `<p class="tiny">이 문항의 짧은 해설 문구가 없는 경우, 아래 해설 원문에서 해당 번호를 찾아 보세요.</p>`}
      ${q.해설이미지 ? `<details class="tiny" style="margin-top:8px"><summary>해설 원문 페이지 보기</summary><img class="q-img" alt="해설 페이지" src="${q.해설이미지}" style="margin-top:8px"></details>` : ""}`;
  }

  function startExam(list, subject, kind, meta) {
    const minutes = meta.시험시간_분 || (subject === "생명" ? 50 : 60);
    session = {
      mode: "exam",
      list,
      idx: 0,
      answers: {},
      subject,
      kind,
      meta,
      endsAt: Date.now() + minutes * 60 * 1000,
      title: (meta.회차 || "") + " 시험",
    };
    renderExam();
  }

  function renderExam() {
    setView("exam");
    clearInterval(tick);
    const q = session.list[session.idx];
    const n = session.idx + 1,
      tot = session.list.length;
    const remain = () => Math.max(0, session.endsAt - Date.now());
    app.innerHTML = `
      <div class="topbar">
        <div><b>${escapeHtml(session.meta.회차 || "시험")}</b>
          <div class="tiny">${escapeHtml(q.과목영역 || "")} · ${n}/${tot} · 시험 중에는 정답이 보이지 않습니다</div></div>
        <div class="timer" id="timer"></div>
      </div>
      <div class="progress"><span style="width:${(n / tot) * 100}%"></span></div>
      <section class="card">
        <div class="tiny">문 ${q.번호}</div>
        ${q.이미지 ? `<img class="q-img" alt="문항 이미지" src="${q.이미지}">` : `<p class="q-stem">${q.번호}. ${escapeHtml(q.문제)}</p>`}
        <div class="choices" id="choices">${choiceBtns(q, session.answers[q.id], false)}</div>
        <div class="nav-row">
          <button class="btn btn-ghost" id="prev" ${session.idx === 0 ? "disabled" : ""}>이전</button>
          <button class="btn btn-soft" id="grid">문항 목록</button>
          <button class="btn btn-main" id="next">${n === tot ? "제출하기" : "다음"}</button>
        </div>
      </section>`;
    bindChoices(q, false);
    document.getElementById("prev").onclick = () => {
      session.idx--;
      renderExam();
    };
    document.getElementById("next").onclick = () => {
      if (session.idx + 1 >= tot) confirmSubmit();
      else {
        session.idx++;
        renderExam();
      }
    };
    document.getElementById("grid").onclick = examGrid;
    function paint() {
      const t = remain();
      const el = document.getElementById("timer");
      if (!el) return;
      const m = Math.floor(t / 60000),
        s = Math.floor((t % 60000) / 1000);
      el.textContent = `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
      el.classList.toggle("warn", t < 5 * 60 * 1000);
      if (t <= 0) {
        clearInterval(tick);
        finishExam(true);
      }
    }
    paint();
    tick = setInterval(paint, 250);
  }

  function examGrid() {
    const tot = session.list.length;
    const items = session.list
      .map((q, i) => {
        const done = session.answers[q.id] ? "on" : "";
        return `<button class="chip ${done}" data-i="${i}">${q.번호}</button>`;
      })
      .join("");
    app.innerHTML = `<section class="card"><h2>문항 목록</h2>
      <p class="tiny">색이 있는 번호는 답을 고른 문항입니다.</p>
      <div class="chip-row">${items}</div>
      <div class="nav-row" style="grid-template-columns:1fr 1fr">
        <button class="btn btn-ghost" id="backQ">문항으로</button>
        <button class="btn btn-navy" id="submit">제출하기</button>
      </div></section>`;
    app.querySelectorAll("[data-i]").forEach((b) => (b.onclick = () => { session.idx = +b.dataset.i; renderExam(); }));
    document.getElementById("backQ").onclick = renderExam;
    document.getElementById("submit").onclick = confirmSubmit;
  }

  function confirmSubmit() {
    const left = session.list.filter((q) => !session.answers[q.id]).length;
    const msg = left
      ? `아직 ${left}문항을 풀지 않았습니다. 제출할까요?`
      : "시험을 제출할까요? 제출 후에는 답을 고칠 수 없습니다.";
    if (confirm(msg)) finishExam(false);
  }

  function finishExam(auto) {
    clearInterval(tick);
    const g = grade(session.list, session.answers, session.subject, session.kind);
    const rec = {
      at: Date.now(),
      title: session.title,
      subject: session.subject,
      kind: session.kind,
      total: g.total,
      pass: g.pass,
      detail: g.detail,
      both: !!g.both,
      n: session.list.length,
      answered: session.list.filter((q) => session.answers[q.id]).length,
      auto: !!auto,
      answers: session.answers,
      ids: session.list.map((q) => q.id),
    };
    const hist = state().history || [];
    hist.unshift(rec);
    save({ history: hist.slice(0, 50) });
    session.list.forEach((q) => {
      const pick = session.answers[q.id];
      if (pick && pick !== String(q.정답)) addWrong(q);
    });
    const Y = window.YY_PLAY;
    if (Y && Y.recordExam) {
      const ev = Y.recordExam(rec);
      if (rec.pass && Y.confetti) Y.confetti();
      if (ev && ev.newBadges && ev.newBadges.length) Y.toastBadges(ev.newBadges);
    }
    showResult(rec);
  }

  function showResult(rec) {
    setView("result");
    session = session || { list: rec.ids.map((id) => qs().find((q) => q.id === id)).filter(Boolean), answers: rec.answers, subject: rec.subject, kind: rec.kind };
    const d = rec.detail || {};
    let extra = "";
    const line = rec.subject === "변액" ? 70 : 60;
    const Y = window.YY_PLAY || {};
    if (rec.subject === "변액") {
      const first = (session.list || [])[0];
      const practice = first && first.회차_id === "variable-practice-1";
      extra = practice
        ? `<p class="tiny">요점 기반 연습문제이며 실제 기출이 아닙니다. 합격선은 100점 만점에 70점(문항당 2.5점)입니다.</p>`
        : `<p class="tiny">제공된 변액보험 모의고사(공통)입니다. 협회 공식 기출·정답표가 아닙니다. 합격선은 100점 만점에 70점(문항당 2.5점)입니다.</p>`;
    } else if (rec.subject === "생명") {
      extra = `<p>생명보험 ${d.life}점 ${d.passLife ? "<span class='pass'>합격선 통과</span>" : "<span class='fail'>합격선 미달</span>"}
        · 제3보험 ${d.third}점 ${d.passThird ? "<span class='pass'>합격선 통과</span>" : "<span class='fail'>합격선 미달</span>"}</p>
        <p class="tiny">응시 범위에 따라 해당 과목만 보면 됩니다. 합격선은 각 100점 만점에 60점입니다.</p>`;
    } else {
      extra = `<p>손해보험 ${d.property}점 ${d.passP ? "<span class='pass'>합격선 통과</span>" : "<span class='fail'>합격선 미달</span>"}
        · 제3보험 ${d.third}점 ${d.passT ? "<span class='pass'>합격선 통과</span>" : "<span class='fail'>합격선 미달</span>"}</p>
        <p class="tiny">응시 범위에 따라 해당 과목만 보면 됩니다. 합격선은 각 100점 만점에 60점입니다.</p>`;
    }
    const encourage = rec.both
      ? "과목별로 합격선을 확인해 보세요. 부족한 쪽만 다시 보면 좋아요."
      : rec.pass
      ? "합격선에 닿았어요. 컨디션에 따라 결과는 달라질 수 있으니, 약한 부분만 한 번 더 봐 주세요."
      : "조금 아쉬워요. 오답부터 다시 보면 점수가 쌓여요. 한 문제씩이면 충분해요.";
    const expr = rec.pass ? "happy" : rec.both ? "point" : "worry";
    const ring = Y.ring && !rec.both ? Y.ring(rec.total || 0, 100, (rec.total || 0) + "점", rec.pass ? "#0F8A4B" : "#4FB3E8") : "";
    const week = Y.weekReport ? Y.weekReport() : null;
    const weekHtml = week ? `<p class="week-note">이번 주 푼 문제 ${week.solved}개 · 공부 모드 정답률 ${week.solved ? week.rate + "%" : "—"}</p>` : "";
    const next = rec.pass
      ? `<button class="btn btn-main" id="nextExam">다른 회차 모의시험</button>
         <button class="btn btn-soft" id="nextWrong">오답 복습</button>
         <button class="btn btn-ghost" id="home">처음으로</button>`
      : `<button class="btn btn-main" id="nextWrong">오답부터 다시 풀기</button>
         <button class="btn btn-soft" id="nextSum">요점 카드 보기</button>
         <button class="btn btn-ghost" id="home">처음으로</button>`;
    const rows = (session.list || [])
      .map((q) => {
        const pick = rec.answers[q.id] || "—";
        const ok = String(pick) === String(q.정답);
        return `<div class="list-item"><span>문 ${q.번호} ${ok ? "○" : "×"} (내 답 ${CIRC[pick] || pick} / 정답 ${CIRC[q.정답]})</span>
          <button class="chip" data-id="${q.id}">해설</button></div>`;
      })
      .join("");
    app.innerHTML = `<section class="card score-box result-hero">
        ${Y.mascot ? Y.mascot(expr, { size: 132 }) : ""}
        <div class="tiny">${escapeHtml(rec.title)} ${rec.auto ? "· 시간 종료로 자동 제출" : ""}</div>
        ${ring}
        <div class="big">${rec.both ? "" : ""}</div>
        <div>${rec.both ? "" : (rec.pass ? "<span class='pass'>합격선 통과</span>" : "<span class='fail'>합격선 미달</span>")+" ("+line+"점)"}</div>
        <p>${encourage}</p>
        ${extra}
        ${weekHtml}
        <p class="tiny">이 점수는 연습 결과이며, 실제 합격을 보장하거나 예측하지 않습니다.</p>
        <button class="btn btn-soft" id="rev">문항별 해설 보기</button>
        <div class="next-steps">${next}</div>
      </section>
      <section class="card hidden" id="revBox"><h2>문항 리뷰</h2>${rows}</section>`;
    document.getElementById("home").onclick = home;
    document.getElementById("rev").onclick = () => document.getElementById("revBox").classList.remove("hidden");
    const nw=document.getElementById("nextWrong");
    if(nw) nw.onclick=()=>route("wrong");
    const ne=document.getElementById("nextExam");
    if(ne) ne.onclick=()=>route("exam");
    const ns=document.getElementById("nextSum");
    if(ns) ns.onclick=()=>route("summary");
    app.querySelectorAll("[data-id]").forEach((b) => {
      b.onclick = () => openOne(b.dataset.id, rec.answers[b.dataset.id], true);
    });
  }

  function openOne(id, pick, review) {
    const q = qs().find((x) => x.id === id);
    if (!q) return;
    session = session || { mode: "study", list: [q], idx: 0, answers: {}, revealed: {} };
    setView("one");
    app.innerHTML = `<section class="card">
      <div class="tiny">${escapeHtml(q.회차)} · 문 ${q.번호} · ${escapeHtml(q.과목영역 || "")}</div>
      ${q.이미지 ? `<img class="q-img" alt="문항" src="${q.이미지}">` : `<p class="q-stem">${q.번호}. ${escapeHtml(q.문제)}</p>`}
      <div class="choices">${choiceBtns(q, pick, true)}</div>
      <div id="fb"></div>
      <button class="btn btn-ghost" id="back">뒤로</button>
    </section>`;
    session.answers[q.id] = pick;
    showFeedback(q, pick);
    document.getElementById("back").onclick = () => {
      if (review && state().history && state().history[0]) showResult(state().history[0]);
      else route("wrong");
    };
  }

  function wrongView() {
    setView("wrong");
    const items = (state().wrong || [])
      .map((w) => qs().find((q) => q.id === w.id))
      .filter(Boolean);
    app.innerHTML = `<section class="card"><h2>오답노트</h2>
      <p class="muted">${items.length}문항이 쌓여 있습니다. 틀린 문항은 자동으로 모입니다.</p>
      ${items.length ? `<button class="btn btn-main" id="practice">오답만 다시 풀기</button>` : "<p>아직 오답이 없습니다. 공부나 시험을 먼저 해보세요.</p>"}
      <div style="margin-top:12px">${items
        .map(
          (q) =>
            `<div class="list-item"><span>${escapeHtml(q.회차)} 문 ${q.번호}</span><span>
              <button class="chip" data-id="${q.id}">보기</button>
              <button class="chip" data-del="${q.id}">삭제</button></span></div>`
        )
        .join("")}</div>
    </section>${footer()}`;
    const p = document.getElementById("practice");
    if (p) p.onclick = () => startStudy(items, "오답노트", false);
    app.querySelectorAll("[data-id]").forEach((b) => (b.onclick = () => openOne(b.dataset.id, null, false)));
    app.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => { removeWrong(b.dataset.del); wrongView(); }));
  }

  function marksView() {
    setView("marks");
    const items = (state().bookmarks || []).map((id) => qs().find((q) => q.id === id)).filter(Boolean);
    app.innerHTML = `<section class="card"><h2>북마크</h2>
      ${items.length ? `<button class="btn btn-main" id="practice">북마크만 풀기</button>` : "<p>별표(★)를 눌러 표시한 문항이 여기에 모입니다.</p>"}
      <div style="margin-top:12px">${items
        .map((q) => `<div class="list-item"><span>${escapeHtml(q.회차)} 문 ${q.번호}</span><button class="chip" data-id="${q.id}">보기</button></div>`)
        .join("")}</div>
    </section>${footer()}`;
    const p = document.getElementById("practice");
    if (p) p.onclick = () => startStudy(items, "북마크", false);
    app.querySelectorAll("[data-id]").forEach((b) => (b.onclick = () => openOne(b.dataset.id, null, false)));
  }

  function historyView() {
    setView("history");
    const hist = state().history || [];
    app.innerHTML = `<section class="card"><h2>기록</h2>
      ${
        hist.length
          ? hist
              .map((h, i) => {
                const dt = new Date(h.at);
                const t = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")} ${String(dt.getHours()).padStart(2, "0")}:${String(dt.getMinutes()).padStart(2, "0")}`;
                return `<div class="list-item"><span>${escapeHtml(h.title)} · ${h.total}점 ${h.pass ? "합격선 통과" : "미달"}<br><span class="tiny">${t} (한국 시간)</span></span>
                  <button class="chip" data-h="${i}">보기</button></div>`;
              })
              .join("")
          : "<p>아직 시험 기록이 없습니다.</p>"
      }
    </section>${footer()}`;
    app.querySelectorAll("[data-h]").forEach((b) => (b.onclick = () => {
      const rec = (state().history || [])[+b.dataset.h];
      if (rec) {
        session = { list: rec.ids.map((id) => qs().find((q) => q.id === id)).filter(Boolean), answers: rec.answers, subject: rec.subject, kind: rec.kind };
        showResult(rec);
      }
    }));
  }

  function escapeHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function route(name) {
    if (name === "home") {
      if (history.replaceState) history.replaceState(null, "", location.pathname + location.search);
      return home();
    }
    if (name === "guide") return guide();
    if (name === "study") return picker("study");
    if (name === "exam") return picker("exam");
    if (name === "wrong") return wrongView();
    if (name === "profile") return window.YY_SYNC && window.YY_SYNC.renderProfile();
    if (name === "today10") return startToday10();
    if (name === "marks") return marksView();
    if (name === "history") return historyView();
    if (name === "summary") {
      if (history.replaceState) history.replaceState(null, "", "#summary");
      return window.STUDY_HUB && window.STUDY_HUB.renderSummary("sheet");
    }
    if (name === "ready") {
      if (history.replaceState) history.replaceState(null, "", "#ready");
      return window.STUDY_HUB && window.STUDY_HUB.renderReady();
    }
    if (name === "variable") {
      if (history.replaceState) history.replaceState(null, "", "#variable");
      return window.STUDY_HUB && window.STUDY_HUB.renderVariable("overview");
    }
  }

  btnBack.addEventListener("click", () => {
    if (session && session.mode === "exam" && view === "exam") {
      if (!confirm("시험을 끝내고 처음으로 갈까요? 제출하지 않으면 점수가 저장되지 않습니다.")) return;
      clearInterval(tick);
      session = null;
    }
    home();
  });

  loadBank().then((b) => {
    BANK = b;
    const start = () => {
      const opened = window.STUDY_HUB && window.STUDY_HUB.applyHash();
      if (opened === false || opened == null) {
        if (window.YY_ADMIN && window.YY_ADMIN.apply && window.YY_ADMIN.apply()) return;
        if (window.YY_SYNC && window.YY_SYNC.needsProfile()) return window.YY_SYNC.renderProfile();
        home();
      }
    };
    setTimeout(start, 0);
  }).catch((err) => {
    app.innerHTML = `<section class="card"><h2>문제은행을 불러오지 못했습니다</h2><p class="muted">${escapeHtml(err.message)}</p></section>`;
  });

  window.addEventListener("hashchange", () => {
    if (window.YY_ADMIN && window.YY_ADMIN.apply && window.YY_ADMIN.apply()) return;
    const h = (location.hash || "").replace(/^#/, "");
    if (h === "profile" && window.YY_SYNC) return window.YY_SYNC.renderProfile();
    if (window.STUDY_HUB && window.STUDY_HUB.applyHash()) return;
  });

  // expose for tests
  window.__EXAM_APP = {
    grade, filterRange, scoreLife, scoreNonlife, scoreVariable, shuffle, CIRC,
    startStudy, startExam, startToday10, state, save, footer, escapeHtml, setView, home, qs, exams, byExam, examMeta, route, showResult, grade
  };
})();
