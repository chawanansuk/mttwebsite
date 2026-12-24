/* ============================================================
   _gen-search.mjs — ดัชนีค้นหาทั้งเว็บ (assets/search/site-index.json) สำหรับปุ่มค้นหาบนแถบบน (assets/js/layout.js)
   หนึ่งแถวต่อหน้าไทยใน sitemap: [url, ชื่อไทย, ชื่ออังกฤษ, ชนิด, คำค้นเพิ่ม(ตัวพิมพ์เล็ก)]
   ชื่อ = <title> ตัดชื่อร้านท้ายออก · ชื่ออังกฤษจาก data/en-meta.json · คำค้นเพิ่ม = h1 + keywords + description
   รายการเครื่องมือรายรหัส 739 รายการอยู่ใน assets/search/tools-index.json (สร้างโดย _gen-tool-pages.mjs) — หน้าเว็บโหลดทั้งสองไฟล์ตอนเปิดช่องค้นหา
   รัน: node _gen-search.mjs (อยู่ใน npm run gen หลัง _gen-sitemap.mjs)
   ============================================================ */
import { readFileSync, writeFileSync } from "fs";
import { urlToFile } from "./_gen-en.mjs";

const SITE = "https://mtthardware.com";
const EN = JSON.parse(readFileSync("data/en-meta.json", "utf8"));
const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, "&");
const strip = (t) => t.replace(/\s*\|\s*(MTT Hardware|MTT|WYNNTOOLS|M\.T\.T\. brand)\s*$/, "").trim();
const kind = (u) => u.startsWith("/articles") ? "guide" : /^\/products\/tools?[-.]/.test(u) || u === "/products/mtt-brand.html" ? "tools" : u.includes("safety-pins") ? "pins" : u.includes("jet-lighter") ? "jet" : "page";

const urls = [...readFileSync("sitemap.xml", "utf8").matchAll(/<loc>https:\/\/mtthardware\.com(\/[^<]*)<\/loc>/g)].map((m) => m[1]).filter((u) => !u.startsWith("/en"));
const rows = [];
for (const u of urls) {
  if (u === "/privacy.html") continue;
  const html = readFileSync(urlToFile(u), "utf8");
  const get = (re) => unesc(((html.match(re) || [])[1] || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
  const th = strip(get(/<title>([^<]*)<\/title>/));
  const en = EN[u] ? strip(EN[u].title) : "";
  const extra = [get(/<h1\b[^>]*>([\s\S]*?)<\/h1>/), get(/<meta name="keywords" content="([^"]*)"/), get(/<meta name="description" content="([^"]*)"/), EN[u] ? EN[u].desc : ""].join(" ").toLowerCase();
  if (!th) throw new Error(`_gen-search: ${u} ไม่มี <title>`);
  rows.push([u, th, en, kind(u), extra]);
}
const out = JSON.stringify(rows);
writeFileSync("assets/search/site-index.json", out);
console.log(`assets/search/site-index.json: ${rows.length} หน้า · ${(out.length / 1024).toFixed(0)} KB`);
