/* ============================================================
   _live-check.mjs — ตรวจเว็บจริงหลัง deploy (รันใน GitHub Actions: .github/workflows/live-check.yml)
   ทำไมต้องมี: npm test ตรวจจากไฟล์ในเครื่อง จึงไม่เห็นของที่พังเฉพาะบนเว็บจริง เช่น
     - ไฟล์ที่ .vercelignore ตัดออก (ดัชนีค้นหาเคยเป็น 404)
     - redirect ใน vercel.json ที่ดักหน้าที่มีอยู่จริง (หน้าเครื่องมือภาษาอังกฤษเคยเด้งไปหน้าไทย)
   ตรวจอะไร (อ่านรายการจาก sitemap.xml ของ commit ที่ deploy):
     1. ทุก URL ใน sitemap ตอบ 200 โดยไม่ redirect, canonical ชี้ตัวเอง, <html lang> ตรงกับ /en หรือไม่
     2. ไฟล์ CSS/JS ที่หน้าอ้าง และไฟล์ที่ JS ไป fetch() ตอบ 200
     3. รูปใน image sitemap (สุ่มตรวจ) ตอบ 200
   รัน: node _live-check.mjs [base]   (base เริ่มต้น https://mtthardware.com — ใส่ http://localhost:PORT เพื่อลองในเครื่อง)
   ============================================================ */
import { readFileSync } from "fs";

const SITE = "https://mtthardware.com";
const BASE = (process.argv[2] || process.env.LIVE_BASE || SITE).replace(/\/$/, "");
const RETRIES = Number(process.env.LIVE_RETRIES || 3), WAIT = Number(process.env.LIVE_WAIT_MS || 20000);
const sm = readFileSync(new URL("./sitemap.xml", import.meta.url), "utf8");
const pages = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(SITE, "") || "/");
const images = [...new Set([...sm.matchAll(/<image:loc>([^<]+)<\/image:loc>/g)].map((m) => m[1].replace(SITE, "")))];

const get = (path, opt = {}) => fetch(BASE + path, { redirect: "manual", headers: { "user-agent": "mtt-live-check" }, ...opt });
async function pool(items, n, fn) {
  const out = []; let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]).catch((e) => `${items[k]}: ${e.message}`); } }));
  return out.filter(Boolean);
}

async function run() {
  const fails = [], assets = new Set();
  fails.push(...await pool(pages, 8, async (u) => {
    const r = await get(u);
    if (r.status !== 200) return `${u}: HTTP ${r.status}${r.headers.get("location") ? " → " + r.headers.get("location") : ""}`;
    const html = await r.text();
    const canon = (html.match(/<link rel="canonical" href="([^"]*)"/) || [])[1];
    if (canon !== SITE + (u === "/" ? "/" : u)) return `${u}: canonical ชี้ ${canon}`;
    const lang = (html.match(/<html lang="([a-z]+)"/) || [])[1], want = u === "/en" || u.startsWith("/en/") ? "en" : "th";
    if (lang !== want) return `${u}: <html lang="${lang}"> ควรเป็น ${want}`;
    for (const m of html.matchAll(/\s(?:href|src)="([^"]*assets\/(?:css|js)\/[^"]+)"/g)) assets.add(new URL(m[1], SITE + (u.endsWith("/") ? u : u + (u.includes(".") ? "" : "/"))).pathname + new URL(m[1], SITE + u).search);
  }));
  /* ไฟล์ที่ JS ไป fetch ตอนใช้งาน (เช่น ดัชนีค้นหา) — อ่านจากซอร์สใน repo */
  for (const f of ["assets/js/tools-search.js", "assets/js/layout.js"]) for (const m of readFileSync(new URL("./" + f, import.meta.url), "utf8").matchAll(/fetch\("(\/[^"]+)"\)/g)) assets.add(m[1]);
  /* แคตตาล็อก PDF ทุกไฟล์ใน manifest + ใบขอราคา (ไม่อยู่ใน sitemap เพราะ noindex) */
  try { for (const m of Object.values(JSON.parse(readFileSync(new URL("./assets/catalog/manifest.json", import.meta.url), "utf8")))) assets.add("/assets/catalog/" + m.file); } catch (e) {}
  assets.add("/quote.html");
  const step = Math.max(1, Math.floor(images.length / 40));
  const sample = images.filter((_, k) => k % step === 0);
  fails.push(...await pool([...assets, ...sample], 8, async (a) => {
    const r = await get(a, { method: "HEAD" });
    if (r.status !== 200) return `${a}: HTTP ${r.status}`;
  }));
  return { fails, counts: `${pages.length} หน้า · ${assets.size} ไฟล์ CSS/JS/ข้อมูล · ${sample.length} รูป` };
}

let res;
for (let t = 1; t <= RETRIES; t++) {
  res = await run();
  if (!res.fails.length) break;
  /* deploy อาจยังสลับเวอร์ชันไม่เสร็จ — รอแล้วลองใหม่ ถ้ายังพังครบทุกรอบถือว่าพังจริง */
  if (t < RETRIES) { console.log(`รอบ ${t}: พบ ${res.fails.length} จุด รอ ${WAIT / 1000} วิ แล้วลองใหม่`); await new Promise((r) => setTimeout(r, WAIT)); }
}
if (res.fails.length) {
  console.error(`❌ เว็บจริง ${BASE} มีปัญหา ${res.fails.length} จุด (ตรวจ ${res.counts}):\n  ` + res.fails.slice(0, 40).join("\n  "));
  process.exit(1);
}
console.log(`✅ เว็บจริง ${BASE} ปกติ — ตรวจ ${res.counts}`);
