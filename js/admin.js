/* 숨은 관리 화면(#admin). 관리 키는 소스에 넣지 않고, 서버가 확인합니다. */
(function () {
  const KEY_SS = "yy_admin_key";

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
  function base() {
    return String(window.YY_API_BASE || "").replace(/\/$/, "");
  }
  function key() {
    try {
      return sessionStorage.getItem(KEY_SS) || "";
    } catch (e) {
      return "";
    }
  }
  function setKey(v) {
    try {
      if (v) sessionStorage.setItem(KEY_SS, v);
      else sessionStorage.removeItem(KEY_SS);
    } catch (e) {}
  }

  async function adminFetch(path, opt) {
    opt = opt || {};
    const headers = Object.assign({ "X-Admin-Key": key() }, opt.headers || {});
    const res = await fetch(base() + path, Object.assign({}, opt, { headers }));
    return res;
  }

  function seoulDay(ts) {
    if (!ts) return "—";
    return new Date(ts).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });
  }
  function daysSince(ts) {
    if (!ts) return 999;
    const a = new Date(new Date(ts).toLocaleString("en-US", { timeZone: "Asia/Seoul" }));
    const b = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Seoul" }));
    const a0 = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
    const b0 = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
    return Math.round((b0 - a0) / 86400000);
  }

  function flags(row) {
    const out = [];
    const idle = daysSince(row.lastActive);
    if (idle >= 3) out.push({ type: "warn", text: "주의 · " + idle + "일 미접속" });
    const imminent = row.examDate && (function () {
      const p = String(row.examDate).split("-").map(Number);
      if (p.length !== 3) return null;
      const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
      const t = today.split("-").map(Number);
      const n = Math.round((Date.UTC(p[0], p[1] - 1, p[2]) - Date.UTC(t[0], t[1] - 1, t[2])) / 86400000);
      return n;
    })();
    const low = (row.latest || []).some((x) => x.n && x.last < x.line);
    if (imminent != null && imminent >= 0 && imminent <= 7 && low) {
      out.push({ type: "focus", text: "집중관리 · 시험 " + (imminent === 0 ? "오늘" : "D-" + imminent) });
    }
    if (!out.length) out.push({ type: "ok", text: "관찰" });
    return out;
  }

  function evalComment(row) {
    const name = row.name || "후보자";
    const idle = daysSince(row.lastActive);
    const weak = (row.weak || []).slice(0, 3).map((w) => w.name).join(", ");
    const scores = (row.latest || [])
      .map((x) => x.subject + " 최근 " + (x.n ? x.last + "점" : "기록 없음"))
      .join(", ");
    const bits = [];
    bits.push(name + "님은 최근 " + (row.weekSolved || 0) + "문제를 풀었고, 연속 학습은 " + (row.streak || 0) + "일이에요.");
    if (scores) bits.push("모의시험: " + scores + ".");
    if (weak) bits.push("약한 주제는 " + weak + " 쪽이 보이니, 오답부터 다시 보면 도움이 됩니다.");
    if (idle >= 3) bits.push("마지막 접속이 " + idle + "일 전이라, 오늘 10문제만 다시 열어 보시면 좋겠어요.");
    bits.push("점수는 연습 결과일 뿐이고, 실제 합격을 보장하거나 예측하지는 않습니다.");
    return bits.join(" ");
  }

  function kakaoDraft(row) {
    const name = row.name || "후보자";
    const weak = (row.weak || [])[0];
    const line = [];
    line.push(name + "님, 안녕하세요. 착한보험파트너스입니다.");
    line.push("요즘 학습 진도를 보니 " + (row.streak ? row.streak + "일 동안 꾸준히 오셨어요." : "조금 쉬신 뒤라 오늘 가볍게 다시 시작해도 좋아요."));
    if (weak) line.push("지금은 「" + weak.name + "」 오답만 다시 풀어 보시면 다음 모의에서 느낌이 달라질 거예요.");
    const low = (row.latest || []).find((x) => x.n && x.last < x.line);
    if (low) line.push(low.subject + " 최근 점수가 합격선(" + low.line + "점)보다 아래여서, 요점 카드 한 장과 오답부터 보시면 좋겠습니다.");
    else line.push("모의 점수는 참고용이에요. 컨디션에 따라 달라질 수 있으니, 시험 전 한 장 요약만 훑어도 든든합니다.");
    if (row.examDate) line.push("입력하신 시험일은 " + row.examDate + "입니다. 일정은 공식 안내를 다시 확인해 주세요.");
    line.push("오늘 10문제만 풀어도 충분합니다. 궁금한 점은 이 톡으로 남겨 주세요.");
    return line.join("\n");
  }

  function trendSvg(row) {
    const pts = (row.trend || []).slice().reverse();
    if (pts.length < 2) return `<p class="tiny">모의시험 기록이 두 번 이상이면 추이를 그려 줍니다.</p>`;
    const w = 320, h = 120, pad = 18;
    const ys = pts.map((p) => Number(p.total) || 0);
    const min = 0, max = 100;
    const path = pts
      .map((p, i) => {
        const x = pad + (i * (w - pad * 2)) / (pts.length - 1);
        const y = h - pad - ((Number(p.total) || 0) - min) / (max - min) * (h - pad * 2);
        return (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
      })
      .join(" ");
    return `<svg class="trend" viewBox="0 0 ${w} ${h}" width="100%" height="120" aria-label="모의 점수 추이">
      <line x1="${pad}" x2="${w - pad}" y1="${h - pad}" y2="${h - pad}" stroke="#D7E6F2"/>
      <path d="${path}" fill="none" stroke="#4FB3E8" stroke-width="3" stroke-linecap="round"/>
    </svg>`;
  }

  function loginView(msg) {
    const A = api();
    if (A.setView) A.setView("admin");
    const app = document.getElementById("app");
    const ready = !!base();
    app.innerHTML = `<section class="card">
      <h2>관리 페이지</h2>
      <p class="muted">후보자 진도는 관리 키로만 볼 수 있습니다. 키는 이 화면에 입력하며, 앱 소스에는 들어 있지 않습니다.</p>
      ${ready ? "" : `<p class="notice">진도 서버가 아직 연결되지 않았습니다. 서버 주소를 설정한 뒤 이용해 주세요.</p>`}
      <label class="field" for="admKey">관리 키</label>
      <input id="admKey" type="password" autocomplete="current-password" placeholder="서버에 등록한 관리 키">
      ${msg ? `<p class="fail">${esc(msg)}</p>` : ""}
      <div class="hero-actions"><button type="button" class="btn btn-navy" id="admGo" ${ready ? "" : "disabled"}>들어가기</button></div>
    </section>`;
    const go = document.getElementById("admGo");
    if (go) go.onclick = async () => {
      const v = document.getElementById("admKey").value.trim();
      if (!v) return alert("관리 키를 넣어 주세요.");
      setKey(v);
      document.getElementById("admKey").value = "";
      await renderAdmin();
    };
  }

  let cacheRows = [];
  let currentId = null;

  async function renderAdmin(detailHash) {
    const A = api();
    if (A.setView) A.setView("admin");
    if (history.replaceState) history.replaceState(null, "", "#admin");
    if (!base()) return loginView();
    if (!key()) return loginView();
    const app = document.getElementById("app");
    app.innerHTML = `<section class="card"><h2>후보자 진도</h2><p class="muted">불러오는 중…</p></section>`;
    let res;
    try {
      res = await adminFetch("/v1/admin/candidates");
    } catch (e) {
      setKey("");
      return loginView("서버에 연결하지 못했습니다.");
    }
    if (res.status === 401 || res.status === 403) {
      setKey("");
      return loginView("관리 키가 올바르지 않습니다.");
    }
    if (!res.ok) return loginView("목록을 불러오지 못했습니다.");
    const data = await res.json();
    cacheRows = data.candidates || [];
    if (detailHash) return renderDetail(detailHash);
    paintList(cacheRows, "");
  }

  function paintList(rows, filter) {
    const A = api();
    const Yy = window.YY_PLAY || {};
    const q = (filter || "").trim();
    const filtered = rows.filter((r) => {
      if (!q) return true;
      const bag = [r.name, r.last4, (r.exams || []).join(" "), (r.weak || []).map((w) => w.name).join(" ")].join(" ");
      return bag.indexOf(q) >= 0;
    });
    const body = filtered
      .map((r) => {
        const fl = flags(r)
          .map((f) => `<span class="flag-${f.type}">${esc(f.text)}</span>`)
          .join(" ");
        const scores = (r.latest || [])
          .map((x) => esc(x.subject) + " " + (x.n ? x.last + "점" : "—"))
          .join("<br>");
        const weak = (r.weak || []).slice(0, 3).map((w) => esc(w.name)).join(", ") || "—";
        const rate = r.accuracy != null ? r.accuracy + "%" : "—";
        return `<tr data-id="${esc(r.idHash)}">
          <td>${esc(r.name || "—")}<div class="tiny">*${esc(r.last4 || "")}</div></td>
          <td>${esc((r.exams || []).join(", ") || "—")}<div class="tiny">진도 ${r.progressRate != null ? r.progressRate + "%" : "—"}</div></td>
          <td>${scores}</td>
          <td>${rate}</td>
          <td>${weak}</td>
          <td>${esc(seoulDay(r.lastActive))}<div class="tiny">연속 ${r.streak || 0}일</div></td>
          <td>${fl}</td>
        </tr>`;
      })
      .join("");
    const app = document.getElementById("app");
    app.innerHTML = `<section class="card">
      <h2>후보자 진도</h2>
      <p class="tiny">이 페이지는 메뉴에 노출되지 않습니다. 기록은 동의한 후보자만 서버에 있습니다.</p>
      <div class="admin-toolbar">
        <input id="admFilter" type="text" placeholder="이름·번호·과목 검색" value="${esc(q)}" style="max-width:240px">
        <button type="button" class="btn btn-soft" id="admCsv" style="width:auto">CSV 내려받기</button>
        <button type="button" class="btn btn-ghost" id="admOut" style="width:auto">키 지우기</button>
      </div>
      <div class="admin-wrap">
        <table class="admin-table">
          <thead><tr>
            <th>이름</th><th>시험·진도</th><th>최근 모의</th><th>정답률</th><th>약한 주제 TOP3</th><th>마지막 접속</th><th>상태</th>
          </tr></thead>
          <tbody>${body || `<tr><td colspan="7">조건에 맞는 후보자가 없습니다.</td></tr>`}</tbody>
        </table>
      </div>
    </section>${A.footer ? A.footer() : ""}`;
    app.querySelectorAll("[data-id]").forEach((tr) => {
      tr.onclick = () => renderDetail(tr.dataset.id);
    });
    document.getElementById("admFilter").onchange = (e) => paintList(cacheRows, e.target.value);
    document.getElementById("admFilter").onkeydown = (e) => {
      if (e.key === "Enter") paintList(cacheRows, e.target.value);
    };
    document.getElementById("admOut").onclick = () => {
      setKey("");
      loginView();
    };
    document.getElementById("admCsv").onclick = async () => {
      const res = await adminFetch("/v1/admin/export.csv");
      if (!res.ok) return alert("CSV를 만들지 못했습니다.");
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "candidates.csv";
      a.click();
    };
  }

  async function renderDetail(idHash) {
    currentId = idHash;
    const A = api();
    const Yy = window.YY_PLAY || {};
    const app = document.getElementById("app");
    app.innerHTML = `<section class="card"><p class="muted">불러오는 중…</p></section>`;
    const res = await adminFetch("/v1/admin/candidates/" + encodeURIComponent(idHash));
    if (!res.ok) {
      app.innerHTML = `<section class="card"><p>상세를 불러오지 못했습니다.</p><button class="btn btn-ghost" id="backList">목록</button></section>`;
      document.getElementById("backList").onclick = () => renderAdmin();
      return;
    }
    const row = await res.json();
    const fl = flags(row).map((f) => `<span class="flag-${f.type}">${esc(f.text)}</span>`).join(" ");
    const comment = evalComment(row);
    const draft = kakaoDraft(row);
    app.innerHTML = `<section class="card">
      <button type="button" class="btn btn-ghost" id="backList" style="width:auto">← 목록</button>
      <h2>${esc(row.name || "후보자")} <span class="tiny">*${esc(row.last4 || "")}</span></h2>
      <p>${fl}</p>
      <p class="tiny">시험 ${esc((row.exams || []).join(", ") || "미입력")} · 시험일 ${esc(row.examDate || "미입력")} · 마지막 접속 ${esc(seoulDay(row.lastActive))} · 연속 ${row.streak || 0}일</p>
      ${trendSvg(row)}
      <h3 class="subh">평가 코멘트</h3>
      <div class="eval-card">
        ${Yy.mascot ? Yy.mascot("think", { size: 80 }) : ""}
        <p>${esc(comment)}</p>
      </div>
      <h3 class="subh">카톡 응원 초안 (복사용, 자동 발송 없음)</h3>
      <div class="kakao-draft" id="draft">${esc(draft)}</div>
      <div class="hero-actions">
        <button type="button" class="btn btn-main" id="copyDraft">초안 복사</button>
      </div>
      <p class="tiny">이 문구는 연습 진도를 바탕으로 한 응원이며, 합격을 보장하거나 예측하지 않습니다. 보내기 전에 내용을 확인해 주세요.</p>
    </section>${A.footer ? A.footer() : ""}`;
    document.getElementById("backList").onclick = () => renderAdmin();
    document.getElementById("copyDraft").onclick = async () => {
      try {
        await navigator.clipboard.writeText(draft);
        if (Yy.toast) Yy.toast("초안을 복사했어요. 카톡에는 직접 붙여 넣어 주세요.");
        else alert("복사했습니다.");
      } catch (e) {
        alert("복사에 실패했습니다. 글을 직접 선택해 복사해 주세요.");
      }
    };
  }

  function apply() {
    const h = (location.hash || "").replace(/^#/, "");
    if (h !== "admin") return false;
    renderAdmin(currentId);
    return true;
  }

  function hook() {
    const prev = window.addEventListener;
    window.addEventListener("hashchange", () => {
      if ((location.hash || "").replace(/^#/, "") === "admin") apply();
    });
    const boot = () => {
      if (apply()) return;
    };
    /* wrap STUDY_HUB.applyHash once ready */
    const wrap = () => {
      if (!window.STUDY_HUB || window.STUDY_HUB.__adminHook) return;
      const orig = window.STUDY_HUB.applyHash;
      window.STUDY_HUB.applyHash = function () {
        if (apply()) return true;
        return orig ? orig() : false;
      };
      window.STUDY_HUB.__adminHook = true;
    };
    wrap();
    setTimeout(wrap, 0);
    setTimeout(boot, 0);
  }
  hook();

  window.YY_ADMIN = { renderAdmin, apply };
})();
