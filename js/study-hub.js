/* 핵심 요점정리 + 시험 전 체크 / 합격 관리 */
(function () {
  const FREQ_LABEL = (n) => (n ? "자주 출제 (" + n + "개 회차)" : "자주 출제");

  function api() {
    return window.__EXAM_APP || {};
  }
  function data() {
    return window.SUMMARY_DATA || { sheets: { life: [], nonlife: [] }, sections: [], review: [] };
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

  function setHash(h) {
    if (location.hash !== h) {
      if (history.replaceState) history.replaceState(null, "", h || ".");
      else location.hash = h.replace(/^#/, "");
    }
  }


  const CARD_ICOS = ["📌","⏱️","💡","⚠️","📘","💰","🛡️","🔍","✏️","⭐","🧩","📋"];

  function oneLiner(text) {
    const s = String(text || "").trim();
    const m = s.match(/^[\s\S]*?다[\.．]/);
    if (m && m[0].length <= 90) return m[0];
    return s.length > 70 ? s.slice(0, 70) + "…" : s;
  }

  function renderDeck(list, title) {
    if (!list || !list.length) return "";
    const cards = list.map((p, i) => {
      const ico = CARD_ICOS[i % CARD_ICOS.length];
      const line = oneLiner(p.text);
      const trap = p.trap ? `<div class="trap">함정: ${esc(p.trap)}</div>` : "";
      return `<article class="news-card" data-i="${i}" ${i===0?"":"hidden"}>
        <div class="n-ico">${ico}</div>
        <div class="n-kicker">${esc(title)} · ${i+1}/${list.length}</div>
        <p class="n-line">${esc(line)}</p>
        ${trap}
        <details><summary>자세히 보기</summary>
          <div class="pt-text">${esc(p.text)}</div>
          ${p.note ? `<div class="tiny pt-note">${esc(p.note)}</div>` : ""}
          ${p.freq ? `<span class="badge-freq">${esc(FREQ_LABEL(p.freqN))}</span>` : ""}
        </details>
      </article>`;
    }).join("");
    return `<div class="card-deck no-print" data-deck>
      <div class="deck-stage">${cards}</div>
      <div class="deck-nav">
        <button type="button" class="btn btn-ghost" data-prev>이전</button>
        <div class="dots">${list.map((_,i)=>`<i class="${i===0?"on":""}"></i>`).join("")}</div>
        <button type="button" class="btn btn-soft" data-next>다음</button>
      </div>
    </div>`;
  }

  function bindDeck(root) {
    root.querySelectorAll("[data-deck]").forEach((deck) => {
      const cards = [...deck.querySelectorAll(".news-card")];
      const dots = [...deck.querySelectorAll(".dots i")];
      let i = 0;
      const show = (n) => {
        i = (n + cards.length) % cards.length;
        cards.forEach((c, k) => {
          if (k === i) c.removeAttribute("hidden");
          else c.setAttribute("hidden", "");
        });
        dots.forEach((d, k) => d.classList.toggle("on", k === i));
      };
      const prev = deck.querySelector("[data-prev]");
      const next = deck.querySelector("[data-next]");
      if (prev) prev.addEventListener("click", () => show(i - 1));
      if (next) next.addEventListener("click", () => show(i + 1));
      let x0 = null;
      deck.addEventListener("touchstart", (e) => { x0 = e.changedTouches[0].clientX; }, { passive: true });
      deck.addEventListener("touchend", (e) => {
        if (x0 == null) return;
        const dx = e.changedTouches[0].clientX - x0;
        x0 = null;
        if (dx > 40) show(i - 1);
        else if (dx < -40) show(i + 1);
      }, { passive: true });
    });
  }

  function pointHtml(p, i) {
    const links = (p.links || [])
      .map(
        (l) =>
          `<button type="button" class="q-link" data-qid="${esc(l.id)}">${esc(l.label)}</button>`
      )
      .join("");
    let table = "";
    if (p.table && p.table.headers) {
      const head = "<tr>" + p.table.headers.map((h) => "<th>" + esc(h) + "</th>").join("") + "</tr>";
      const rows = (p.table.rows || [])
        .map((r) => "<tr>" + r.map((c) => "<td>" + esc(c) + "</td>").join("") + "</tr>")
        .join("");
      table = `<div class="table-wrap"><table class="cmp">${head}${rows}</table></div>`;
    }
    return `<li class="pt">
      <div class="pt-text">${esc(p.text)}</div>
      ${p.trap ? `<div class="trap">함정: ${esc(p.trap)}</div>` : ""}
      ${p.freq ? `<span class="badge-freq">${esc(FREQ_LABEL(p.freqN))}</span>` : ""}
      ${p.note ? `<div class="tiny pt-note">${esc(p.note)}</div>` : ""}
      ${table}
      ${links ? `<div class="q-links">관련 문제 ${links}</div>` : ""}
    </li>`;
  }

  function bindLinks(root) {
    root.querySelectorAll(".q-link").forEach((b) => {
      b.addEventListener("click", () => {
        const A = api();
        const q = (A.qs ? A.qs() : (window.QUESTION_BANK || {}).questions || []).find((x) => x.id === b.dataset.qid);
        if (!q) return alert("문항을 찾지 못했습니다.");
        if (A.startStudy) A.startStudy([q], "관련 문제 연습", false, 0);
      });
    });
  }

  function renderSheet(kind) {
    const d = data();
    const list = (d.sheets && d.sheets[kind]) || [];
    const title = kind === "life" ? "생명보험 시험 직전 한 장 요약" : "손해보험 시험 직전 한 장 요약";
    const sub = kind === "life" ? "공통·생명·제3보험에서 꼭 다시 볼 포인트입니다." : "손해보험·제3보험에서 꼭 다시 볼 포인트입니다.";
    return `<section class="card sheet-card" data-sheet="${kind}">
      <div class="sheet-head">
        <h2>${title}</h2>
        <p class="tiny">${sub} 카드로 한 장씩 넘기거나, 아래에서 전체를 펼쳐 보세요. 인쇄하면 전체 요점이 나옵니다.</p>
      </div>
      ${renderDeck(list, kind==="life"?"생명":"손해")}
      <details class="sum-full"><summary>전체 요점 펼쳐 보기</summary>
      <ol class="pts sheet-pts">${list.map((p, i) => pointHtml(p, i)).join("")}</ol>
      </details>
    </section>`;
  }

  function renderSummary(tab) {
    const A = api();
    if (A.setView) A.setView("summary");
    tab = tab || "sheet";
    const d = data();
    const tabs = [
      ["sheet", "시험 직전 한 장"],
      ["life", "생명 한 장만"],
      ["nonlife", "손해 한 장만"],
      ["detail", "과목별 더 보기"],
      ["review", "확인이 필요한 점"],
    ];
    const tabHtml = tabs
      .map((t) => `<button type="button" class="chip ${t[0] === tab ? "on" : ""}" data-tab="${t[0]}">${t[1]}</button>`)
      .join("");

    let body = "";
    if (tab === "sheet") {
      body = renderSheet("life") + renderSheet("nonlife");
    } else if (tab === "life") body = renderSheet("life");
    else if (tab === "nonlife") body = renderSheet("nonlife");
    else if (tab === "review") {
      body = `<section class="card"><h2>확인이 필요한 점</h2><ul class="pts">${(d.review || [])
        .map((t) => `<li class="pt"><div class="pt-text">${esc(t)}</div></li>`)
        .join("")}</ul></section>`;
    } else {
      body = (d.sections || [])
        .map((s) => {
          const tag = s.exam ? `<span class="badge-exam">${esc(s.exam)}</span>` : "";
          return `<section class="card"><h2>${tag}${esc(s.title)}</h2><ol class="pts">${(s.points || [])
            .map((p, i) => pointHtml(p, i))
            .join("")}</ol></section>`;
        })
        .join("");
    }

    const app = document.getElementById("app");
    app.innerHTML = `
      <section class="card no-print">
        <h2>핵심 요점정리</h2>
        <p class="muted">모의고사 해설에서 반복되거나, 숫자·기한·함정이 분명한 내용만 모았습니다.</p>
        <p class="tiny">${esc(d.guideNote || "")}</p>
        <div class="chip-row" id="sumTabs">${tabHtml}</div>
        <div class="hero-actions" style="margin-top:8px">
          <button type="button" class="btn btn-soft" id="btnPrint">시험 직전 한 장 인쇄</button>
        </div>
      </section>
      <div id="sumBody">${body}</div>
      <p class="disclaimer">${esc(d.disclaimer)}</p>
      ${A.footer ? A.footer() : ""}`;
    bindLinks(app);
    bindDeck(app);
    app.querySelectorAll("#sumTabs [data-tab]").forEach((b) => {
      b.addEventListener("click", () => {
        const t = b.dataset.tab;
        const h = t === "sheet" ? "#summary" : "#summary-" + t;
        if (history.replaceState) history.replaceState(null, "", h);
        renderSummary(t);
      });
    });
    const pr = document.getElementById("btnPrint");
    if (pr)
      pr.addEventListener("click", () => {
        document.body.classList.add("print-sheet"); document.querySelectorAll("details.sum-full").forEach((d)=>{d.open=true});
        if (tab !== "sheet" && tab !== "life" && tab !== "nonlife") renderSummary("sheet");
        setTimeout(() => {
          window.print();
          document.body.classList.remove("print-sheet");
        }, 50);
      });
  }

  const CHECKS = [
    { id: "apply", text: "시험 접수를 확인했습니다. (등록은 회사·대리점을 통해 신청하며, 개인이 협회에 직접 신청할 수는 없습니다.)" },
    { id: "notice", text: "시험 일시·장소·수험 안내(신분증 등 준비물)를 다시 확인했습니다." },
    { id: "rules", text: "시험 시간·배점·합격선(과목별 60점)을 다시 봤습니다." },
    { id: "weak", text: "약점 단원(아래에서 나온 약한 주제)을 요점정리와 오답으로 복습했습니다." },
    { id: "mock", text: "마지막 모의시험 점수를 확인하고, 합격선에 못 미친 과목을 한 번 더 풀었습니다." },
    { id: "wrong", text: "오답노트를 다시 풀어 비웠거나, 남은 문항을 표시해 두었습니다." },
    { id: "sheet", text: "시험 직전 한 장 요약을 끝까지 읽었습니다." },
  ];

  function rangeLabel(q) {
    if (!q) return "기타";
    if (q.과목영역) return q.과목 + " · " + q.과목영역;
    if (q.과목 === "생명") {
      if (q.번호 <= 10) return "생명 · 공통1";
      if (q.번호 <= 20) return "생명 · 공통2";
      if (q.번호 <= 30) return "생명 · 생명보험";
      return "생명 · 제3보험";
    }
    if (q.번호 < 18) return "손해 · 손해보험(전반)";
    if (q.번호 === 18) return "손해 · 18번(두 과목 공통)";
    if (q.번호 <= 33) return "손해 · 손해보험";
    return "손해 · 제3보험";
  }

  function daysUntil(iso) {
    if (!iso) return null;
    const t = new Date(iso + "T00:00:00");
    if (isNaN(t.getTime())) return null;
    const now = new Date();
    const a = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((t - a) / 86400000);
  }

  function subjectScores(rec) {
    const d = rec.detail || {};
    const out = [];
    if (rec.subject === "생명" || d.life != null) {
      if (rec.kind === "life" || rec.kind === "both" || rec.both) out.push({ name: "생명보험", score: d.life != null ? d.life : rec.total });
      if (rec.kind === "third" || rec.kind === "both" || rec.both) out.push({ name: "제3보험(생명)", score: d.third });
      if (rec.kind !== "life" && rec.kind !== "third" && rec.kind !== "both" && !rec.both) out.push({ name: rec.title || "생명", score: rec.total });
    } else {
      if (rec.kind === "property" || rec.kind === "both" || rec.both) out.push({ name: "손해보험", score: d.property != null ? d.property : rec.total });
      if (rec.kind === "third" || rec.kind === "both" || rec.both) out.push({ name: "제3보험(손해)", score: d.third });
      if (rec.kind !== "property" && rec.kind !== "third" && rec.kind !== "both" && !rec.both) out.push({ name: rec.title || "손해", score: rec.total });
    }
    return out.filter((x) => typeof x.score === "number");
  }

  function guidelineText(hist) {
    const by = {};
    hist.forEach((rec) => {
      subjectScores(rec).forEach((s) => {
        (by[s.name] || (by[s.name] = [])).push({ score: s.score, at: rec.at });
      });
    });
    const lines = [];
    Object.keys(by).forEach((name) => {
      const arr = by[name].sort((a, b) => b.at - a.at).slice(0, 3);
      if (arr.length < 3) {
        lines.push(`${name}: 최근 모의가 ${arr.length}회입니다. 같은 과목을 3회 채워 보면 여유 기준을 가늠할 수 있습니다.`);
        return;
      }
      const scores = arr.map((x) => x.score);
      const all70 = scores.every((s) => s >= 70);
      const all60 = scores.every((s) => s >= 60);
      if (all70) lines.push(`${name}: 최근 3회가 ${scores.join("점, ")}점으로, 앱의 여유 기준(3회 연속 70점 이상)에 들어 있습니다. 합격을 단정하거나 예측하는 표시가 아닙니다.`);
      else if (all60) lines.push(`${name}: 최근 3회가 ${scores.join("점, ")}점으로 합격선(60점)은 넘겼지만, 여유 기준(3회 연속 70점)에는 아직 못 미쳤습니다.`);
      else lines.push(`${name}: 최근 3회가 ${scores.join("점, ")}점입니다. 60점에 못 미친 기록이 있으니 약점부터 다시 보세요.`);
    });
    if (!lines.length) return "아직 시험 모드로 제출한 기록이 없습니다. 한 회차를 시간 맞춰 풀어 보세요.";
    return lines.join(" ");
  }

  function todayPlan(dDay, weak, wrongN) {
    const items = [];
    if (dDay == null) {
      return ["시험일을 넣으면, 남은 날에 맞춰 오늘 할 일을 나눠 드립니다. (날짜는 이 기기에만 저장됩니다.)"];
    }
    if (dDay < 0) return ["입력하신 시험일이 지났습니다. 날짜를 수정해 주세요."];
    if (dDay === 0) {
      return [
        "오늘은 시험일입니다. 새 회차를 풀기보다 준비물·시간·장소를 확인하고, 한 장 요약만 가볍게 훑으세요.",
        "체크리스트의 접수·준비물 항목을 마지막로 확인하세요.",
      ];
    }
    if (dDay <= 2) {
      items.push("시험 직전 한 장 요약을 처음부터 끝까지 읽으세요.");
      if (wrongN) items.push("오답노트에 남은 " + wrongN + "문항만 다시 푸세요.");
      items.push("체크리스트(준비물·시간·합격선)를 점검하세요.");
      return items;
    }
    if (dDay <= 7) {
      items.push("시험 모드로 한 회차를 시간 맞춰 풀어 점수를 확인하세요.");
      if (weak[0]) items.push("약한 주제 「" + weak[0].name + "」을 요점정리와 오답으로 복습하세요.");
      items.push("해당 과목의 한 장 요약을 한 바퀴 읽으세요.");
      return items;
    }
    if (dDay <= 14) {
      if (wrongN) items.push("오답노트를 한 바퀴 다시 푸세요. (" + wrongN + "문항)");
      if (weak[0]) items.push("약한 주제 「" + weak[0].name + "」 관련 문제를 연습하세요.");
      items.push("공부 모드로 아직 안 푼 회차 하나를 끝까지 푸세요.");
      return items;
    }
    items.push("핵심 요점정리에서 과목 하나를 읽고, 관련 문제로 바로 연습하세요.");
    items.push("공부 모드로 한 회차를 풀어 오답노트에 약점을 쌓으세요.");
    if (wrongN) items.push("이미 쌓인 오답 " + wrongN + "문항도 조금씩 비우세요.");
    return items;
  }

  function renderReady() {
    const A = api();
    if (A.setView) A.setView("ready");
    const s = A.state ? A.state() : {};
    const checks = s.checklist || {};
    const examDate = s.examDate || "";
    const hist = s.history || [];
    const wrong = s.wrong || [];
    const dDay = daysUntil(examDate);
    const bankQs = A.qs ? A.qs() : (window.QUESTION_BANK || {}).questions || [];
    const byId = {};
    bankQs.forEach((q) => (byId[q.id] = q));

    const weakMap = {};
    wrong.forEach((w) => {
      const q = byId[w.id];
      const name = rangeLabel(q);
      weakMap[name] = (weakMap[name] || 0) + 1;
    });
    const weak = Object.keys(weakMap)
      .map((name) => ({ name, n: weakMap[name] }))
      .sort((a, b) => b.n - a.n)
      .slice(0, 5);

    const recent = hist.slice(0, 5);
    const trend = hist.slice(0, 8).map((r) => {
      const ss = subjectScores(r);
      return { at: r.at, title: r.title, scores: ss, total: r.total, pass: r.pass };
    });

    const contact = (window.YY_PLAY && window.YY_PLAY.contactCard)
      ? window.YY_PLAY.contactCard()
      : `<aside class="contact-card"><div class="contact-ico" aria-hidden="true">📞</div><div><div class="contact-label">시험접수 문의 담당자</div><a class="contact-tel" href="tel:010-7470-7972">010-7470-7972</a></div></aside>`;
    const checkHtml = CHECKS.map((c) => {
      const on = !!checks[c.id];
      const row = `<label class="check-row"><input type="checkbox" data-ck="${c.id}" ${on ? "checked" : ""}><span>${esc(c.text)}</span></label>`;
      return c.id === "apply" ? row + contact : row;
    }).join("");

    const doneN = CHECKS.filter((c) => checks[c.id]).length;
    const dLabel =
      dDay == null ? "시험일을 아직 넣지 않았습니다." : dDay === 0 ? "오늘이 시험일입니다." : dDay > 0 ? "시험일까지 D-" + dDay + "일입니다." : "시험일이 지났습니다.";

    const recentHtml = recent.length
      ? `<ul class="score-list">${recent
          .map((r) => {
            const ss = subjectScores(r);
            const when = new Date(r.at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });
            const bits = ss
              .map((x) => {
                const ok = x.score >= 60;
                return `<span class="${ok ? "pass" : "fail"}">${esc(x.name)} ${x.score}점</span>`;
              })
              .join(" · ");
            return `<li><div class="tiny">${esc(when)}</div><div>${esc(r.title || "모의시험")} · ${bits || r.total + "점"}</div></li>`;
          })
          .join("")}</ul>`
      : `<p class="muted">아직 시험 모드 기록이 없습니다. ‘시험 보기’에서 한 회차를 제출하면 여기에 점수가 쌓입니다.</p>`;

    const weakHtml = weak.length
      ? `<ol class="pts">${weak
          .map(
            (w) =>
              `<li class="pt"><div class="pt-text">${esc(w.name)} <b>${w.n}문항</b></div></li>`
          )
          .join("")}</ol>`
      : `<p class="muted">오답노트에 쌓인 문항이 있으면, 과목·문항 범위별로 약한 주제를 보여 줍니다.</p>`;

    const plan = todayPlan(dDay, weak, wrong.length);

    const app = document.getElementById("app");
    app.innerHTML = `
      <section class="card">
        <h2>시험 전 필수 체크</h2>
        <p class="muted">시험 보기 전에 이것만은 꼭 확인하세요. 체크는 이 기기에만 저장됩니다. (${doneN}/${CHECKS.length})</p>
        <div class="check-list">${checkHtml}</div>
        <div class="hero-actions" style="margin-top:10px">
          <button type="button" class="btn btn-ghost" data-go="guide">시간·배점·합격선 다시 보기</button>
          <button type="button" class="btn btn-ghost" data-go="wrong">오답노트 열기</button>
          <button type="button" class="btn btn-soft" data-go="summary">한 장 요약 보기</button>
        </div>
      </section>
      <section class="card">
        <h2>합격 관리</h2>
        <p class="muted">${esc(dLabel)}</p>
        <label class="field" for="examDate">시험일 (선택, 이 기기에만 저장)</label>
        <input id="examDate" type="date" value="${esc(examDate)}">
        <h3 class="subh">오늘 할 일</h3>
        <ol class="plan-list">${plan.map((t) => `<li>${esc(t)}</li>`).join("")}</ol>
        <h3 class="subh">최근 모의시험과 합격선(60점)</h3>
        ${recentHtml}
        <h3 class="subh">약한 주제 TOP 5</h3>
        ${weakHtml}
        <h3 class="subh">합격 안정권 기준 (공부 가이드라인)</h3>
        <p>이 앱이 스스로 정한 여유 기준은 <b>최근 모의 3회 연속, 과목별 70점 이상</b>입니다. 공식 합격선은 과목별 60점입니다.</p>
        <p class="guideline">${esc(guidelineText(hist))}</p>
        <p class="disclaimer">이 기준은 합격을 예측하거나 보장하지 않습니다. 점수는 이 기기에서 푼 모의고사 기록일 뿐이며, 실제 시험 결과와는 다를 수 있습니다.</p>
      </section>
      ${A.footer ? A.footer() : ""}`;

    app.querySelectorAll("[data-ck]").forEach((inp) => {
      inp.addEventListener("change", () => {
        const cur = (A.state && A.state().checklist) || {};
        cur[inp.dataset.ck] = !!inp.checked;
        if (A.save) A.save({ checklist: cur });
        const n = CHECKS.filter((c) => (A.state().checklist || {})[c.id]).length;
        const p = app.querySelector(".card .muted");
        if (p && p.textContent.indexOf("체크는") >= 0) p.textContent = p.textContent.replace(/\(\d+\/\d+\)/, "(" + n + "/" + CHECKS.length + ")");
      });
    });
    const date = document.getElementById("examDate");
    if (date)
      date.addEventListener("change", () => {
        if (A.save) A.save({ examDate: date.value });
        renderReady();
      });
    app.querySelectorAll("[data-go]").forEach((b) => {
      b.addEventListener("click", () => {
        const go = b.dataset.go;
        if (go === "summary") return renderSummary("sheet");
        if (A.route) A.route(go);
      });
    });
  }


  function renderVariable(tab) {
    const A = api();
    if (A.setView) A.setView("variable");
    tab = tab || "overview";
    const V = window.VARIABLE_DATA || {};
    const tabs = [
      ["overview", "시험 개요"],
      ["sheet", "한 장 요약"],
      ["detail", "주제별 요점"],
      ["review", "확인이 필요한 점"],
    ];
    const tabHtml = tabs
      .map((x) => `<button type="button" class="chip ${x[0]===tab?"on":""}" data-vtab="${x[0]}">${x[1]}</button>`)
      .join("");

    let body = "";
    if (tab === "overview") {
      const facts = (V.overview && V.overview.facts) || [];
      const res = (V.overview && V.overview.resources) || [];
      const book = (V.overview && V.overview.textbookLink) || {};
      body = `<section class="card">
        <h2>${esc((V.overview&&V.overview.title)||"변액보험 판매자격시험 개요")}</h2>
        <p class="muted">${esc(V.overview&&V.overview.officialNote||"")}</p>
        ${facts.map((f)=>`<div class="fact"><h3 class="subh">${esc(f.label)}</h3><p>${esc(f.text)}</p><p class="tiny">출처: ${esc(f.source||"")}${ (f.urls||[]).map((u)=>` · <a href="${esc(u)}" target="_blank" rel="noopener">바로가기</a>`).join("")}</p></div>`).join("")}
        <h3 class="subh">공식 교재</h3>
        <p><a href="${esc(book.url||"#")}" target="_blank" rel="noopener">${esc(book.title||"교재 PDF")}</a></p>
        <p class="tiny">${esc(book.note||"")}</p>
        <h3 class="subh">공식·공개 자료 링크</h3>
        <ul>${res.map((r)=>`<li><a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.title)}</a></li>`).join("")}</ul>
      </section>`;
    } else if (tab === "sheet") {
      body = `<section class="card sheet-card">
        <h2>변액보험 판매자격 시험 직전 한 장 요약</h2>
        <p class="tiny">공개된 공식 자료를 바탕으로 다시 쓴 요점입니다. 교재 원문을 옮긴 것이 아닙니다. 카드로 넘기거나 아래에서 전체를 펼쳐 보세요.</p>
        ${renderDeck(V.sheet||[], "변액")}
        <details class="sum-full"><summary>전체 요점 펼쳐 보기</summary>
        <ol class="pts sheet-pts">${((V.sheet)||[]).map((pt,i)=>pointHtml(pt,i)).join("")}</ol>
        </details>
      </section>`;
    } else if (tab === "detail") {
      body = ((V.sections)||[]).map((s)=>`<section class="card"><h2>${esc(s.title)}</h2><ol class="pts">${(s.points||[]).map((pt,i)=>pointHtml(pt,i)).join("")}</ol></section>`).join("");
    } else {
      body = `<section class="card"><h2>확인이 필요한 점</h2><ul class="pts">${((V.review)||[]).map((x)=>`<li class="pt"><div class="pt-text">${esc(x)}</div></li>`).join("")}</ul></section>`;
    }

    const app = document.getElementById("app");
    app.innerHTML = `
      <section class="card no-print">
        <h2>변액보험 판매자격</h2>
        <p class="muted">생명보험협회 변액보험판매자격시험을 위한 개요와 요점, 연습문제입니다.</p>
        <div class="chip-row" id="varTabs">${tabHtml}</div>
        <div class="hero-actions" style="margin-top:10px">
          <button type="button" class="btn btn-main" id="varStudy">연습문제 공부하기</button>
          <button type="button" class="btn btn-navy" id="varExam">연습 시험(40문항·60분)</button>
          <button type="button" class="btn btn-soft" id="varPrint">한 장 요약 인쇄</button>
        </div>
        <p class="tiny">아래 모의고사는 제공된 공통 모의고사 PDF를 넣은 것입니다. 요점 연습문제는 <b>자작 문항이며 실제 기출이 아닙니다.</b> 협회는 시험문제·정답표를 비공개로 합니다. 최신 일정·규정은 공식 사이트에서 확인해 주세요.</p>
        <div id="varMocks"></div>
      </section>
      <div id="varBody">${body}</div>
      <p class="disclaimer">${esc(V.disclaimer||"")}</p>
      ${A.footer ? A.footer() : ""}`;
    app.querySelectorAll("#varTabs [data-vtab]").forEach((b)=>{
      b.addEventListener("click", ()=>{
        const tb=b.dataset.vtab;
        const h = tb==="overview" ? "#variable" : "#variable-"+tb;
        if (history.replaceState) history.replaceState(null,"",h);
        renderVariable(tb);
      });
    });
    const startVar=(mode)=>{
      const list=(A.byExam && A.byExam("variable-practice-1")) || [];
      if(!list.length) return alert("연습문제를 찾지 못했습니다.");
      if(mode==="exam") A.startExam(list,"변액","all", A.examMeta ? A.examMeta("variable-practice-1") : {회차:"연습", 시험시간_분:60});
      else A.startStudy(list,"변액 요점 연습 (기출 아님)", false, 0);
    };
    const st=document.getElementById("varStudy");
    const ex=document.getElementById("varExam");
    const pr=document.getElementById("varPrint");
    if(st) st.addEventListener("click",()=>startVar("study"));
    if(ex) ex.addEventListener("click",()=>startVar("exam"));
    if(pr) pr.addEventListener("click",()=>{
      if(tab!=="sheet") renderVariable("sheet");
      document.body.classList.add("print-sheet"); document.querySelectorAll("details.sum-full").forEach((d)=>{d.open=true});
      setTimeout(()=>{ window.print(); document.body.classList.remove("print-sheet"); }, 50);
    });
    const box=document.getElementById("varMocks");
    if(box && A.exams){
      const mocks=A.exams().filter((e)=>e.과목==="변액");
      const note=(V.mocksNote)||"";
      box.innerHTML = `<h3 class="subh">변액 모의고사·연습</h3><p class="tiny">${esc(note)}</p>
        <ul class="exam-list">` + mocks.map((e)=>`
          <li>
            <span>${esc(e.회차)} · ${e.문항수||40}문항 · ${e.시험시간_분||60}분 · 합격선 ${e.합격선||70}점</span>
            <button type="button" class="btn btn-soft" data-vid="${e.회차_id}" data-mode="study">공부</button>
            <button type="button" class="btn btn-navy" data-vid="${e.회차_id}" data-mode="exam">시험</button>
          </li>`).join("") + `</ul>`;
      box.querySelectorAll("[data-vid]").forEach((b)=>{
        b.addEventListener("click",()=>{
          const list=(A.byExam && A.byExam(b.dataset.vid))||[];
          if(!list.length) return alert("문항을 찾지 못했습니다.");
          if(b.dataset.mode==="exam") A.startExam(list,"변액","all", A.examMeta ? A.examMeta(b.dataset.vid) : {회차:"모의", 시험시간_분:60});
          else A.startStudy(list, (A.examMeta && A.examMeta(b.dataset.vid) && A.examMeta(b.dataset.vid).회차) || "변액 모의고사", false, 0);
        });
      });
    }
    bindLinks(app);
    bindDeck(app);
  }

  function applyHash() {

    const h = (location.hash || "").replace(/^#/, "");
    if (h === "summary" || h === "summary-sheet") return renderSummary("sheet");
    if (h === "summary-life") return renderSummary("life");
    if (h === "summary-nonlife") return renderSummary("nonlife");
    if (h === "summary-detail") return renderSummary("detail");
    if (h === "summary-review") return renderSummary("review");
    if (h === "ready" || h === "checklist") return renderReady();
    if (h === "variable" || h === "variable-overview") return renderVariable("overview");
    if (h === "variable-sheet" || h === "variable-points") return renderVariable("sheet");
    if (h === "variable-detail") return renderVariable("detail");
    if (h === "variable-review") return renderVariable("review");
    return false;
  }

  window.STUDY_HUB = { renderSummary, renderReady, renderVariable, applyHash };
})();
