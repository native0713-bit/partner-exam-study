/* 후보자 진도 API. 관리 키는 env.ADMIN_KEY 만 사용하고 소스에 두지 않습니다. */
const PREFIX = "yangyang:v1:";

const buckets = new Map();

function cors(env, extra) {
  const origin = (env && env.CORS_ORIGIN) || "https://native0713-bit.github.io";
  const h = {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "Content-Type, X-Admin-Key",
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store"
  };
  return Object.assign(h, extra || {});
}

function json(env, status, obj) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: cors(env, { "Content-Type": "application/json; charset=utf-8" })
  });
}

function text(env, status, body, type) {
  return new Response(body, {
    status,
    headers: cors(env, { "Content-Type": type || "text/plain; charset=utf-8" })
  });
}

function rateLimit(ip, limit, windowMs) {
  const now = Date.now();
  const k = ip || "unknown";
  let b = buckets.get(k);
  if (!b || now - b.start > windowMs) {
    b = { start: now, n: 0 };
    buckets.set(k, b);
  }
  b.n += 1;
  return b.n <= limit;
}

function safeEqual(a, b) {
  const x = String(a || "");
  const y = String(b || "");
  if (x.length !== y.length) return false;
  let out = 0;
  for (let i = 0; i < x.length; i++) out |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return out === 0;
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

function validSync(body) {
  if (!body || typeof body !== "object") return "본문이 없습니다.";
  if (!body.idHash || !/^[a-f0-9]{64}$/.test(body.idHash)) return "식별 값이 올바르지 않습니다.";
  const name = normalizeName(body.name);
  const last4 = normalizeLast4(body.last4);
  if (!name || name.length > 20) return "이름을 확인해 주세요.";
  if (last4.length !== 4) return "휴대폰 뒷 4자리를 확인해 주세요.";
  if (body.exams && !Array.isArray(body.exams)) return "시험 종류가 올바르지 않습니다.";
  if (body.examDate && !/^\d{4}-\d{2}-\d{2}$/.test(body.examDate) && body.examDate !== "") {
    return "시험일 형식을 확인해 주세요.";
  }
  const raw = JSON.stringify(body);
  if (raw.length > 120000) return "자료가 너무 큽니다.";
  return null;
}

function toRow(rec) {
  const st = rec.stats || {};
  const bySub = st.bySub || {};
  const exams = rec.exams || [];
  const latest = (exams.length ? exams : Object.keys(bySub)).map((sub) => {
    const g = bySub[sub] || { n: 0, best: 0, last: 0, line: sub === "변액" ? 70 : 60 };
    return { subject: sub, n: g.n || 0, last: g.last || 0, best: g.best || 0, line: g.line || 60, pass: !!g.pass };
  });
  const planned = exams.length || latest.length || 1;
  const passed = latest.filter((x) => x.pass).length;
  const activity = Math.min(40, (st.weekSolved || 0) * 2 + Math.min(20, ((rec.progress && rec.progress.history) || []).length * 2));
  const progressRate = Math.max(0, Math.min(100, Math.round((passed / planned) * 60 + activity)));
  const hist = (rec.progress && rec.progress.history) || [];
  return {
    idHash: rec.idHash,
    name: rec.name,
    last4: rec.last4,
    exams,
    examDate: rec.examDate || "",
    lastActive: rec.lastActive || rec.updatedAt || 0,
    streak: st.streak || (rec.progress && rec.progress.play && rec.progress.play.streak) || 0,
    weak: (st.weak || []).slice(0, 3),
    accuracy: st.weekRate != null ? st.weekRate : null,
    weekSolved: st.weekSolved || 0,
    latest,
    progressRate,
    trend: hist.slice(0, 12).map((h) => ({ at: h.at, total: h.total, subject: h.subject, title: h.title }))
  };
}

async function handleSync(req, env, ip) {
  if (!rateLimit(ip, 30, 60 * 1000)) return json(env, 429, { error: "잠시 후 다시 시도해 주세요." });
  let body;
  try {
    body = await req.json();
  } catch (e) {
    return json(env, 400, { error: "형식이 올바르지 않습니다." });
  }
  const err = validSync(body);
  if (err) return json(env, 400, { error: err });
  const expect = await idHash(body.name, body.last4);
  if (expect !== body.idHash) return json(env, 400, { error: "식별 값이 일치하지 않습니다." });
  const rec = {
    idHash: body.idHash,
    name: normalizeName(body.name),
    last4: normalizeLast4(body.last4),
    exams: Array.isArray(body.exams) ? body.exams.filter((x) => ["생명", "손해", "변액"].indexOf(x) >= 0) : [],
    examDate: body.examDate || "",
    consentAt: body.consentAt || Date.now(),
    lastActive: Date.now(),
    updatedAt: Date.now(),
    progress: body.progress || {},
    stats: body.stats || {}
  };
  await env.PROGRESS.put("cand:" + rec.idHash, JSON.stringify(rec));
  return json(env, 200, { ok: true, updatedAt: rec.updatedAt });
}

async function handleRestore(req, env, ip) {
  if (!rateLimit("restore:" + ip, 15, 60 * 1000)) return json(env, 429, { error: "잠시 후 다시 시도해 주세요." });
  let body;
  try {
    body = await req.json();
  } catch (e) {
    return json(env, 400, { error: "형식이 올바르지 않습니다." });
  }
  const name = normalizeName(body.name);
  const last4 = normalizeLast4(body.last4);
  if (!name || last4.length !== 4) return json(env, 400, { error: "이름과 뒷 4자리를 확인해 주세요." });
  const hash = await idHash(name, last4);
  const raw = await env.PROGRESS.get("cand:" + hash);
  if (!raw) return json(env, 404, { error: "저장된 진도가 없습니다." });
  const rec = JSON.parse(raw);
  return json(env, 200, rec);
}

function requireAdmin(req, env) {
  const sent = req.headers.get("X-Admin-Key") || "";
  const need = env.ADMIN_KEY || "";
  if (!need || !safeEqual(sent, need)) return false;
  return true;
}

async function listAll(env) {
  const out = [];
  let cursor;
  do {
    const page = await env.PROGRESS.list({ prefix: "cand:", cursor, limit: 100 });
    for (const k of page.keys || []) {
      const raw = await env.PROGRESS.get(k.name);
      if (!raw) continue;
      try {
        out.push(JSON.parse(raw));
      } catch (e) {}
    }
    cursor = page.list_complete ? null : page.cursor;
  } while (cursor);
  return out;
}

async function handleAdminList(env) {
  const recs = await listAll(env);
  recs.sort((a, b) => (b.lastActive || 0) - (a.lastActive || 0));
  return json(env, 200, { candidates: recs.map(toRow) });
}

async function handleAdminOne(env, hash) {
  if (!/^[a-f0-9]{64}$/.test(hash)) return json(env, 400, { error: "식별 값이 올바르지 않습니다." });
  const raw = await env.PROGRESS.get("cand:" + hash);
  if (!raw) return json(env, 404, { error: "없습니다." });
  return json(env, 200, toRow(JSON.parse(raw)));
}

async function handleAdminDelete(env, hash) {
  if (!/^[a-f0-9]{64}$/.test(hash)) return json(env, 400, { error: "식별 값이 올바르지 않습니다." });
  await env.PROGRESS.delete("cand:" + hash);
  return json(env, 200, { ok: true });
}

function csvEscape(s) {
  const t = String(s == null ? "" : s);
  if (/[",\n]/.test(t)) return '"' + t.replace(/"/g, '""') + '"';
  return t;
}

async function handleExport(env) {
  const recs = await listAll(env);
  const rows = recs.map(toRow);
  const head = ["이름", "뒷4자리", "시험", "시험일", "진도율", "최근모의", "정답률", "약한주제", "마지막접속", "연속일", "상태"];
  const lines = [head.join(",")];
  for (const r of rows) {
    const scores = (r.latest || []).map((x) => x.subject + " " + (x.n ? x.last + "점" : "없음")).join(" / ");
    const weak = (r.weak || []).map((w) => w.name).join(" / ");
    const last = r.lastActive ? new Date(r.lastActive).toISOString() : "";
    lines.push(
      [
        csvEscape(r.name),
        csvEscape(r.last4),
        csvEscape((r.exams || []).join(" ")),
        csvEscape(r.examDate),
        r.progressRate,
        csvEscape(scores),
        r.accuracy != null ? r.accuracy : "",
        csvEscape(weak),
        csvEscape(last),
        r.streak || 0,
        ""
      ].join(",")
    );
  }
  return text(env, 200, "\uFEFF" + lines.join("\n"), "text/csv; charset=utf-8");
}

export default {
  async fetch(req, env) {
    if (req.method === "OPTIONS") return new Response("", { status: 204, headers: cors(env) });
    const url = new URL(req.url);
    const ip = req.headers.get("CF-Connecting-IP") || req.headers.get("x-forwarded-for") || "local";
    if (url.pathname === "/v1/health") return json(env, 200, { ok: true });
    if (url.pathname === "/v1/sync" && req.method === "POST") return handleSync(req, env, ip);
    if (url.pathname === "/v1/restore" && req.method === "POST") return handleRestore(req, env, ip);
    if (url.pathname.startsWith("/v1/admin/")) {
      if (!requireAdmin(req, env)) return json(env, 401, { error: "관리 권한이 없습니다." });
      if (url.pathname === "/v1/admin/candidates" && req.method === "GET") return handleAdminList(env);
      if (url.pathname === "/v1/admin/export.csv" && req.method === "GET") return handleExport(env);
      const m = url.pathname.match(/^\/v1\/admin\/candidates\/([a-f0-9]{64})$/);
      if (m && req.method === "GET") return handleAdminOne(env, m[1]);
      if (m && req.method === "DELETE") return handleAdminDelete(env, m[1]);
    }
    return json(env, 404, { error: "없는 경로입니다." });
  }
};
