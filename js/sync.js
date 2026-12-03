/* 후보 프로필·진도 동기화. 동의 전에는 이 기기에서만 동작합니다. */
(function () {
  const EXAM_KINDS = ["생명", "손해", "변액"];
  const KAKAO = "https://open.kakao.com/o/sMyXlTCf";
  const PREFIX = "yangyang:v1:";

  function api() {
    return window.__EXAM_APP || {};
  }
  function esc(s) {
    return (api().escapeHtml || function (t) {
      return String(t || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    })(s);
  }
  function Y() {
    return window.YY_PLAY || {};
  }
  function base() {
    return String(window.YY_API_BASE || "").replace(/\/$/, "");
  }
  function hasServer() {
    return !!base();
  }

  function normalizeName(name) {
    return String(name || "").normalize("NFC").trim().replace(/\s+/g, " ");
  }
  function normalizeLast4(v) {
    return String(v || "").replace(/\D/g, "").slice(0, 4);
  }
  async function idHash(name, last4) {
    const n = normalizeName(name);
    const d = normalizeLast4(last4);
    const enc = new TextEncoder().encode(PREFIX + n + ":" + d);
    const buf = await crypto.subtle.digest("SHA-256", enc);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }

  function profile() {
    const s = (api().state && api().state()) || {};
    return s.profile || null;
  }
  function needsProfile() {
    const p = profile();
    if (!p) return true;
    if (p.skipped && !p.name) return false;
    return !p.name;
  }
  function canSync() {
    const p = profile();
    return !!(hasServer() && p && p.consent && p.name && p.last4);
  }

  function rangeLabel(q) {
    if (!q) return "기타";
    if (q.과목 === "변액") return "변액";
    if (q.과목 === "생명") {
      if (q.번호 <= 20) return "생명 공통";
      if (q.번호 <= 30) return "생명보험";
      return "생명 제3보험";
    }
    if (q.번호 < 18) return "손해보험";
    if (q.번호 === 18) return "손해 공통";
    if (q.번호 <= 33) return "손해보험";
    return "손해 제3보험";
  }

  function compactHistory(hist) {
    return (hist || []).slice(0, 20).map((h) => ({
      at: h.at,
      title: h.title,
      subject: h.subject,
      kind: h.kind,
      total: h.total,
      pass: h.pass,
      detail: h.detail,
      both: h.both,
      n: h.n,
      answered: h.answered
    }));
  }

  function snapshot() {
    const s = (api().state && api().state()) || {};
    const p = s.profile || {};
    const play = s.play || {};
    return {
      name: p.name || "",
      last4: p.last4 || "",
      exams: p.exams || [],
      examDate: p.examDate || s.examDate || "",
      consentAt: p.consentAt || 0,
      lastActive: Date.now(),
      progress: {
        history: compactHistory(s.history),
        wrong: (s.wrong || []).slice(0, 200).map((w) => ({ id: w.id, at: w.at })),
        play: {
          xp: play.xp || 0,
          streak: play.streak || 0,
          lastStudyDate: play.lastStudyDate || "",
          today: play.today || {},
          comboBest: play.comboBest || 0,
          badges: play.badges || {},
          week: play.week || {},
          wrongCleared: play.wrongCleared || 0
        },
        checklist: s.checklist || {},
        nickname: s.nickname || p.name || ""
      },
      stats: buildStats(s)
    };
  }

  function buildStats(s) {
    s = s || ((api().state && api().state()) || {});
    const weak = weakTopics(5);
    const week = Y().weekReport ? Y().weekReport() : { solved: 0, rate: 0 };
    const hist = s.history || [];
    const exams = (s.profile && s.profile.exams) || [];
    const kinds = exams.length ? exams : ["생명", "손해", "변액"];
    const bySub = {};
    kinds.forEach((sub) => {
      const recs = hist.filter((h) => h.subject === sub);
      const line = sub === "변액" ? 70 : 60;
      const best = recs.reduce((m, h) => Math.max(m, Number(h.total) || 0), 0);
      const last = recs[0] ? Number(recs[0].total) || 0 : 0;
      bySub[sub] = { n: recs.length, best, last, line, pass: recs.some((r) => r.pass) };
    });
    const play = s.play || {};
    return {
      weak,
      weekSolved: week.solved || 0,
      weekRate: week.rate || 0,
      bySub,
      streak: play.streak || 0
    };
  }

  function queue() {
    const s = (api().state && api().state()) || {};
    return s.syncQueue || [];
  }
  function setQueue(q) {
    if (api().save) api().save({ syncQueue: q });
  }

  let timer = null;
  function schedule() {
    if (!canSync()) return;
    clearTimeout(timer);
    timer = setTimeout(flush, 2000);
  }

  async function flush() {
    if (!canSync()) return { ok: false, reason: "no-sync" };
    const p = profile();
    let hash = p.idHash;
    try {
      if (!hash) hash = await idHash(p.name, p.last4);
    } catch (e) {
      return { ok: false, reason: "hash" };
    }
    if (p.idHash !== hash && api().save) {
      api().save({ profile: Object.assign({}, p, { idHash: hash }) });
    }
    const body = Object.assign({ idHash: hash }, snapshot());
    const q = queue().concat([{ at: Date.now(), body }]);
    /* keep last 5 pending */
    const pending = q.slice(-5);
    setQueue(pending);
    try {
      const res = await fetch(base() + "/v1/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      if (!res.ok) throw new Error("sync " + res.status);
      setQueue([]);
      if (api().save) api().save({ lastSyncAt: Date.now(), lastSyncOk: true });
      return { ok: true };
    } catch (err) {
      if (api().save) api().save({ lastSyncOk: false });
      return { ok: false, reason: "network" };
    }
  }

  async function restore() {
    if (!canSync()) return null;
    const p = profile();
    try {
      const res = await fetch(base() + "/v1/restore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: p.name, last4: p.last4 })
      });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error("restore " + res.status);
      const data = await res.json();
      if (data && data.progress) applyRemote(data);
      return data;
    } catch (e) {
      return null;
    }
  }

  function applyRemote(data) {
    const A = api();
    if (!A.save || !A.state) return;
    const cur = A.state();
    const rem = data.progress || {};
    const localHist = cur.history || [];
    const remoteHist = rem.history || [];
    const seen = {};
    const hist = [];
    localHist.concat(remoteHist).forEach((h) => {
      const k = (h.at || 0) + ":" + (h.title || "") + ":" + (h.total || "");
      if (seen[k]) return;
      seen[k] = 1;
      hist.push(h);
    });
    hist.sort((a, b) => (b.at || 0) - (a.at || 0));
    const wrongMap = {};
    (cur.wrong || []).concat(rem.wrong || []).forEach((w) => {
      if (w && w.id && !wrongMap[w.id]) wrongMap[w.id] = w;
    });
    const lp = cur.play || {};
    const rp = rem.play || {};
    const play = Object.assign({}, lp, {
      xp: Math.max(lp.xp || 0, rp.xp || 0),
      streak: (lp.lastStudyDate || "") >= (rp.lastStudyDate || "") ? lp.streak || 0 : rp.streak || 0,
      lastStudyDate: (lp.lastStudyDate || "") >= (rp.lastStudyDate || "") ? lp.lastStudyDate : rp.lastStudyDate,
      comboBest: Math.max(lp.comboBest || 0, rp.comboBest || 0),
      badges: Object.assign({}, rp.badges || {}, lp.badges || {}),
      wrongCleared: Math.max(lp.wrongCleared || 0, rp.wrongCleared || 0),
      today: lp.today && rp.today && (lp.today.date || "") >= (rp.today.date || "") ? lp.today : rp.today || lp.today,
      week: lp.week && rp.week && (lp.week.start || "") === (rp.week.start || "")
        ? { start: lp.week.start, solved: Math.max(lp.week.solved || 0, rp.week.solved || 0), correct: Math.max(lp.week.correct || 0, rp.week.correct || 0) }
        : ((lp.week && lp.week.start) || "") >= ((rp.week && rp.week.start) || "") ? lp.week : rp.week || lp.week
    });
    const examDate = (cur.profile && cur.profile.examDate) || cur.examDate || data.examDate || "";
    A.save({
      history: hist.slice(0, 50),
      wrong: Object.keys(wrongMap).map((k) => wrongMap[k]).slice(0, 500),
      play,
      checklist: Object.assign({}, rem.checklist || {}, cur.checklist || {}),
      examDate,
      lastRestoreAt: Date.now()
    });
  }

  function weakTopics(limit) {
    const A = api();
    const wrong = ((A.state && A.state().wrong) || []);
    const qs = (A.qs && A.qs()) || (window.QUESTION_BANK || {}).questions || [];
    const byId = {};
    qs.forEach((q) => (byId[q.id] = q));
    const map = {};
    wrong.forEach((w) => {
      const name = rangeLabel(byId[w.id]);
      map[name] = (map[name] || 0) + 1;
    });
    return Object.keys(map)
      .map((name) => ({ name, n: map[name] }))
      .sort((a, b) => b.n - a.n)
      .slice(0, limit || 5);
  }

  function evalData() {
    const A = api();
    const s = (A.state && A.state()) || {};
    const p = s.profile || {};
    const hist = s.history || [];
    const exams = p.exams && p.exams.length ? p.exams : ["생명", "손해", "변액"];
    const weak = weakTopics(5);
    const bySub = {};
    exams.forEach((sub) => {
      const recs = hist.filter((h) => h.subject === sub);
      const line = sub === "변액" ? 70 : 60;
      const best = recs.reduce((m, h) => Math.max(m, Number(h.total) || 0), 0);
      const last = recs[0] ? Number(recs[0].total) || 0 : 0;
      bySub[sub] = { n: recs.length, best, last, line, pass: recs.some((r) => r.pass) };
    });
    const strong = exams.filter((sub) => bySub[sub] && bySub[sub].n && bySub[sub].best >= bySub[sub].line);
    const week = Y().weekReport ? Y().weekReport() : { solved: 0, rate: 0 };
    const play = Y().rollover ? Y().rollover(Y().play ? Y().play() : {}) : s.play || {};
    const next = [];
    if ((play.today && play.today.solved || 0) < 10) next.push("오늘의 10문제를 이어서 풀어 보세요.");
    if (weak[0]) next.push("약한 주제 「" + weak[0].name + "」 오답부터 다시 보면 좋아요.");
    if (exams.some((sub) => !bySub[sub] || !bySub[sub].n)) next.push("아직 모의시험을 안 본 과목이 있어요. 한 회차만 시간 맞춰 풀어 보세요.");
    else if (exams.some((sub) => bySub[sub].best < bySub[sub].line)) next.push("합격선에 못 미친 과목의 요점 카드와 오답을 먼저 봐 주세요.");
    else next.push("합격선에 닿은 과목도 컨디션에 따라 달라질 수 있어요. 한 장 요약만 훑어도 든든해요.");
    if (!next.length) next.push("오늘 10문제만 풀어도 한 걸음이에요.");
    return { name: p.name || s.nickname || "", exams, bySub, weak, strong, week, play, next };
  }

  function evalCard() {
    const ev = evalData();
    const Yy = Y();
    const name = ev.name ? esc(ev.name) + "님, " : "";
    const weakHtml = ev.weak.length
      ? ev.weak.slice(0, 3).map((w) => esc(w.name) + " " + w.n + "문항").join(" · ")
      : "아직 오답이 많이 쌓이지 않았어요.";
    const strongHtml = ev.strong.length ? ev.strong.map(esc).join(" · ") : "모의시험 기록이 조금 더 쌓이면 보여 드려요.";
    const pos = ev.exams
      .map((sub) => {
        const g = ev.bySub[sub] || {};
        const bit = g.n ? "최고 " + g.best + "점 / 합격선 " + g.line + "점" : "아직 기록 없음";
        return `<li>${esc(sub)} · ${bit}</li>`;
      })
      .join("");
    const weekLine = ev.week.solved
      ? "이번 주 " + ev.week.solved + "문제, 공부 모드 정답률 " + ev.week.rate + "%예요."
      : "이번 주 기록이 아직 없어요. 가볍게 시작해도 좋아요.";
    return `<div class="eval-block">
      <h2>나의 학습 평가</h2>
      <div class="eval-card">
        ${Yy.mascot ? Yy.mascot("think", { size: 88 }) : ""}
        <div>
          <p><b>${name}지금 이 위치예요.</b></p>
          <p class="tiny">${esc(weekLine)} 점수는 연습 결과이며 합격을 보장하지 않습니다.</p>
        </div>
      </div>
      <h3 class="subh">강점</h3>
      <p>${strongHtml}</p>
      <h3 class="subh">약점 주제</h3>
      <p>${weakHtml}</p>
      <h3 class="subh">합격선 대비</h3>
      <ul class="eval-list">${pos}</ul>
      <h3 class="subh">다음 할 일</h3>
      <div class="eval-card">
        ${Yy.mascot ? Yy.mascot("point", { size: 80 }) : ""}
        <ul class="eval-list">${ev.next.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
      </div>
    </div>`;
  }

  function consentHtml() {
    return `<div class="consent-box">
      <p><b>개인정보 수집·이용 안내</b></p>
      <p>수집 항목: 이름, 휴대폰 뒷 4자리, 학습기록(푼 문제 수, 정답률, 모의시험 점수, 오답, 약한 주제, 연속 학습·경험치, 마지막 접속).</p>
      <p>이용 목적: 학습 진도 관리와 응원. 다른 용도로는 쓰지 않습니다.</p>
      <p>보관 기간: 진도 관리에 필요한 동안 보관하며, 삭제를 원하시면 카톡으로 요청해 주세요.
        <a href="${KAKAO}" target="_blank" rel="noopener">1:1 카톡으로 삭제 요청</a></p>
      <label><input type="checkbox" id="pfConsent"><span>위 내용에 동의합니다. 동의해야 다른 기기에서도 진도를 불러올 수 있습니다.</span></label>
    </div>`;
  }

  function renderProfile(opts) {
    opts = opts || {};
    const A = api();
    if (A.setView) A.setView("profile");
    const s = (A.state && A.state()) || {};
    const p = s.profile || {};
    const name = p.name || s.nickname || "";
    const last4 = p.last4 || "";
    const exams = p.exams || [];
    const examDate = p.examDate || s.examDate || "";
    const Yy = Y();
    const app = document.getElementById("app");
    app.innerHTML = `
      <section class="card profile-card">
        <div class="yy-hero">
          ${Yy.mascot ? Yy.mascot("wink", { size: 120 }) : ""}
          ${Yy.bubble ? Yy.bubble("이름과 번호 뒷자리만 알려 주시면, 진도를 챙겨 응원할게요.") : ""}
        </div>
        <h2>내 학습 프로필</h2>
        <p class="muted">후보자를 이름과 휴대폰 뒷 4자리로 구분합니다. 동의 전에도 이 기기에서는 바로 공부할 수 있습니다.</p>
        <label class="field" for="pfName">이름</label>
        <input id="pfName" type="text" maxlength="20" autocomplete="name" value="${esc(name)}" placeholder="예: 김후보">
        <label class="field" for="pfLast4">휴대폰 뒷 4자리</label>
        <input id="pfLast4" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="4" value="${esc(last4)}" placeholder="1234">
        <p class="field">응시 예정 시험 (여러 개 가능)</p>
        <div class="chip-row" id="pfExams">
          ${EXAM_KINDS.map((k) => `<button type="button" class="chip ${exams.indexOf(k) >= 0 ? "on" : ""}" data-ex="${k}">${k}</button>`).join("")}
        </div>
        <label class="field" for="pfDate">시험일 (선택)</label>
        <input id="pfDate" type="date" value="${esc(examDate)}">
        ${consentHtml()}
        <div class="profile-actions">
          <button type="button" class="btn btn-main" id="pfSaveSync">동의하고 진도 저장</button>
          <button type="button" class="btn btn-ghost" id="pfLocal">동의 없이 이 기기에서만 쓰기</button>
        </div>
        <p class="tiny">동의 없이 쓰면 기록은 이 휴대폰·컴퓨터에만 남습니다. 서버가 아직 연결되지 않은 경우에도 이 기기 학습은 그대로 됩니다.</p>
      </section>
      ${A.footer ? A.footer() : ""}`;
    const picked = new Set(exams);
    app.querySelectorAll("#pfExams .chip").forEach((b) => {
      b.addEventListener("click", () => {
        const k = b.dataset.ex;
        if (picked.has(k)) picked.delete(k);
        else picked.add(k);
        b.classList.toggle("on", picked.has(k));
      });
    });
    async function commit(withConsent) {
      const nm = normalizeName(document.getElementById("pfName").value);
      const d = normalizeLast4(document.getElementById("pfLast4").value);
      const date = document.getElementById("pfDate").value;
      const consentBox = document.getElementById("pfConsent");
      if (withConsent) {
        if (!nm || d.length !== 4) return alert("이름과 휴대폰 뒷 4자리를 넣어 주세요.");
        if (!consentBox.checked) return alert("진도를 저장하려면 수집·이용에 동의해 주세요. 동의 없이 이 기기에서만 쓸 수도 있습니다.");
      } else if (nm && d && d.length !== 4) {
        return alert("휴대폰 뒷 4자리는 숫자 4자리로 넣어 주세요.");
      }
      const ex = EXAM_KINDS.filter((k) => picked.has(k));
      const hash = nm && d.length === 4 ? await idHash(nm, d) : "";
      const next = {
        name: nm,
        last4: d,
        exams: ex,
        examDate: date,
        consent: !!withConsent,
        consentAt: withConsent ? Date.now() : 0,
        skipped: !nm,
        idHash: hash,
        localOnly: !withConsent
      };
      A.save({
        profile: next,
        nickname: nm || s.nickname || "",
        examDate: date || s.examDate || ""
      });
      if (withConsent && hasServer()) {
        const got = await restore();
        await flush();
        if (got && Y().toast) Y().toast("다른 기기의 진도를 불러왔어요.");
        else if (Y().toast) Y().toast("프로필을 저장했어요.");
      } else if (Y().toast) {
        Y().toast(nm ? nm + "님, 이 기기에서 응원할게요." : "이 기기에서 바로 공부할 수 있어요.");
      }
      if (A.home) A.home();
    }
    document.getElementById("pfSaveSync").onclick = () => commit(true);
    document.getElementById("pfLocal").onclick = () => commit(false);
  }

  function hookSave() {
    const A = api();
    if (!A.save || A.save.__yyHooked) return;
    const orig = A.save;
    const wrapped = function (partial) {
      const s = orig(partial);
      schedule();
      return s;
    };
    wrapped.__yyHooked = true;
    A.save = wrapped;
    if (window.__EXAM_APP) window.__EXAM_APP.save = wrapped;
  }

  function boot() {
    hookSave();
    const p = profile();
    if (p && p.consent && hasServer()) {
      restore().then(() => schedule());
    }
    window.addEventListener("online", () => {
      if (canSync()) flush();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(boot, 0));
  } else {
    setTimeout(boot, 0);
  }

  window.YY_SYNC = {
    idHash,
    normalizeName,
    normalizeLast4,
    needsProfile,
    canSync,
    schedule,
    flush,
    restore,
    renderProfile,
    evalCard,
    evalData,
    weakTopics,
    snapshot,
    rangeLabel,
    hasServer,
    profile
  };
})();
