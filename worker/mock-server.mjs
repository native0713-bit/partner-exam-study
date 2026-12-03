/* Local mock of the progress API. ADMIN_KEY comes from the environment only. */
import http from "node:http";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(__dirname, "src/index.js"), "utf8");
// Worker module can't be imported in Node without transpiling `export default`.
// Duplicate a thin KV + fetch shim by dynamically importing via data URL after rewrite.
const rewritten =
  src.replace("export default {", "const Worker = {") +
  "\nexport { Worker };\n";
const { Worker } = await import("data:text/javascript;charset=utf-8," + encodeURIComponent(rewritten));

const store = new Map();
const dataFile = join(__dirname, "local-data.json");
if (existsSync(dataFile)) {
  const obj = JSON.parse(readFileSync(dataFile, "utf8"));
  Object.keys(obj).forEach((k) => store.set(k, obj[k]));
}
function persist() {
  const obj = {};
  store.forEach((v, k) => (obj[k] = v));
  writeFileSync(dataFile, JSON.stringify(obj));
}

const env = {
  ADMIN_KEY: process.env.ADMIN_KEY || "",
  CORS_ORIGIN: process.env.CORS_ORIGIN || "*",
  PROGRESS: {
    async get(key) {
      return store.has(key) ? store.get(key) : null;
    },
    async put(key, val) {
      store.set(key, val);
      persist();
    },
    async delete(key) {
      store.delete(key);
      persist();
    },
    async list({ prefix, cursor, limit }) {
      const keys = [...store.keys()].filter((k) => k.startsWith(prefix || "")).sort();
      const start = cursor ? Number(cursor) : 0;
      const slice = keys.slice(start, start + (limit || 100));
      return {
        keys: slice.map((name) => ({ name })),
        cursor: String(start + slice.length),
        list_complete: start + slice.length >= keys.length
      };
    }
  }
};

if (!env.ADMIN_KEY) {
  console.error("ADMIN_KEY env is required for the mock server. Not printing a key.");
  process.exit(1);
}

const port = Number(process.env.PORT || 8787);
const server = http.createServer(async (req, res) => {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const body = Buffer.concat(chunks);
  const url = "http://127.0.0.1:" + port + req.url;
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (v) headers.set(k, Array.isArray(v) ? v.join(",") : v);
  }
  const request = new Request(url, { method: req.method, headers, body: body.length ? body : undefined });
  const out = await Worker.fetch(request, env);
  res.writeHead(out.status, Object.fromEntries(out.headers.entries()));
  res.end(Buffer.from(await out.arrayBuffer()));
});
server.listen(port, "127.0.0.1", () => {
  console.log("mock progress API on 127.0.0.1:" + port);
});
