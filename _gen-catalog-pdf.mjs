/* ============================================================
   _gen-catalog-pdf.mjs — แคตตาล็อก PDF รายหมวด (assets/catalog/mtt-<หมวด>.pdf) จาก data/wynn-tools.json
   รัน: npm run catalog   (ไม่อยู่ใน npm run gen เพราะใช้เวลานานและไฟล์ PDF ไม่จำเป็นต้องสร้างใหม่ทุกครั้ง)
   ต้องรันใหม่เมื่อ data/wynn-tools.json เปลี่ยน — smoke test เทียบแฮชข้อมูลกับ assets/catalog/manifest.json แล้วเตือนให้
   ไม่มีราคาในไฟล์ (ร้านแจ้งราคาทาง LINE) · ภาษาไทย · A4 แนวตั้ง · รูปใช้ไฟล์ย่อ -sm.webp
   หลังรันแล้วให้รัน npm run gen ต่อ เพื่อให้หน้าหมวดและหน้ารวมเครื่องมือแสดงลิงก์ดาวน์โหลดพร้อมขนาดไฟล์ล่าสุด
   ============================================================ */
import pw from "playwright"; const { chromium } = pw;
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync } from "fs";
import { createHash } from "crypto";
import { resolve, join } from "path";
import { execFileSync } from "child_process";
import { tmpdir } from "os";
import { DATA, mergeGroups, families, esc } from "./_gen-lib.mjs";
import { SHOP } from "./_chrome.mjs";

export const CATALOG_VERSION = 1; // เปลี่ยนเลขนี้เมื่อแก้หน้าตา PDF เพื่อบังคับให้สร้างใหม่
export const catHash = (cat) => createHash("sha1").update(JSON.stringify([CATALOG_VERSION, cat])).digest("hex").slice(0, 12);

const ROOT = resolve(".");
const CATS = Object.fromEntries(JSON.parse(readFileSync("assets/search/tools-index.json", "utf8")).cats.map(([file, th, en]) => [file, { th, en }]));
const font = (pkg, name, w) => ["thai", "latin"].map((sub) => `@font-face{font-family:"${name}";font-weight:${w};src:url("file://${ROOT}/node_modules/@fontsource/${pkg}/files/${pkg}-${sub}-${w}-normal.woff2") format("woff2")}`).join("\n");
const CSS = `${font("anuphan", "Anuphan", 400)}\n${font("anuphan", "Anuphan", 600)}\n${font("kanit", "Kanit", 600)}
@page{size:A4;margin:14mm 12mm 16mm}
*{box-sizing:border-box}
body{font-family:"Anuphan",sans-serif;font-size:9pt;color:#101a30;margin:0;line-height:1.45}
h1{font-family:"Kanit",sans-serif;font-size:19pt;margin:0 0 2pt}
.cover{border-bottom:2pt solid #101a30;padding-bottom:8pt;margin-bottom:10pt}
.cover p{margin:1pt 0;color:#3d4a5f}
.cover .how{margin-top:5pt;color:#101a30}
h2{font-family:"Kanit",sans-serif;font-size:12pt;margin:14pt 0 2pt;break-after:avoid}
h2 small{font-family:"Anuphan",sans-serif;font-weight:400;font-size:8pt;color:#5b6678;margin-left:6pt}
.mat{margin:0 0 2pt;color:#3d4a5f}
ul.notes{margin:0 0 4pt 12pt;padding:0;color:#3d4a5f;font-size:8pt}
table{width:100%;border-collapse:collapse;margin-top:3pt}
thead{display:table-header-group}
th{font-family:"Kanit",sans-serif;font-weight:600;text-align:left;background:#101a30;color:#fff;padding:4pt 6pt;font-size:8.5pt;white-space:nowrap}
td{padding:4pt 6pt;border-bottom:.5pt solid #d5dbe5;vertical-align:top}
tr{break-inside:avoid}
tr.lead td{border-top:1pt solid #9aa5b8}
td.pic{width:62pt;padding:3pt}
td.pic img{width:56pt;height:42pt;object-fit:contain;display:block}
td.code{font-family:"Kanit",sans-serif;font-weight:600;white-space:nowrap;color:#0b7a3b}
td.nm b{font-weight:600;display:block}
td.nm small{color:#5b6678;font-size:7.5pt;display:block}
td.nm .note{color:#3d4a5f;font-size:7.5pt}
td.sz,td.pcs{white-space:nowrap}
td.mt{font-size:8pt;color:#3d4a5f}
.end{margin-top:14pt;padding-top:6pt;border-top:.5pt solid #9aa5b8;color:#3d4a5f;font-size:8pt}`;

/* Chrome ฝังรูป WebP ลง PDF แบบไม่บีบอัด (ไฟล์หมวดประแจหนัก 3 MB) — แปลงเป็น JPEG ก่อน รูปละราว 7 KB
   ต้องมี ffmpeg ในเครื่อง ถ้าไม่มีจะใช้ WebP ตามเดิม (ไฟล์ใหญ่ขึ้นแต่ยังใช้ได้) */
const JPG_DIR = join(tmpdir(), "mtt-catalog-jpg");
let ffmpegOk = null;
const jpgCache = new Map();
function pic(rel) {
  const src = `${ROOT}/${rel.replace(".webp", "-sm.webp")}`;
  if (ffmpegOk === false) return src;
  if (jpgCache.has(src)) return jpgCache.get(src);
  const out = join(JPG_DIR, createHash("sha1").update(src).digest("hex").slice(0, 16) + ".jpg");
  try {
    mkdirSync(JPG_DIR, { recursive: true });
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", src, "-q:v", "4", out]);
    ffmpegOk = true; jpgCache.set(src, out); return out;
  } catch (e) {
    if (ffmpegOk === null) { ffmpegOk = false; console.warn("ไม่พบ ffmpeg — ใช้รูป WebP ตามเดิม ไฟล์ PDF จะใหญ่ขึ้น"); }
    return src;
  }
}

function html(cat, name, today) {
  const groups = mergeGroups(cat.groups);
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  const body = groups.map((g) => {
    const hasPic = g.items.some((x) => x.img), hasMat = g.items.some((x) => x.mat);
    const shown = new Set();
    const rows = families(g.items).map((f) => {
      const sharedNote = f.items.length > 1 && f.items.every((x) => x.notes_th && x.notes_th === f.items[0].notes_th);
      return f.items.map((x, xi) => {
        const lead = xi === 0, showPic = !!x.img && !shown.has(x.img); if (x.img) shown.add(x.img);
        const note = x.notes_th && (!sharedNote || lead) ? `<div class="note">${esc(x.notes_th)}</div>` : "";
        return `<tr${lead ? ' class="lead"' : ""}>${hasPic ? `<td class="pic">${showPic ? `<img src="file://${pic(x.img)}">` : ""}</td>` : ""}<td class="code">${esc(x.code)}</td><td class="nm">${lead ? `<b>${esc(x.th)}</b><small>${esc(x.en || "")}</small>` : ""}${note}</td><td class="sz">${esc(x.size || "")}</td><td class="pcs">${esc(x.pcs || "")}</td>${hasMat ? `<td class="mt">${esc(x.mat || "")}</td>` : ""}</tr>`;
      }).join("\n");
    }).join("\n");
    return `<h2>${esc(g.th)}<small>${esc(g.en || "")} · ${g.items.length} รายการ</small></h2>
${g.mat ? `<p class="mat">วัสดุ: ${esc(g.mat)}</p>` : ""}${(g.notes_th || []).length ? `<ul class="notes">${g.notes_th.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>` : ""}
<table><thead><tr>${hasPic ? "<th>รูป</th>" : ""}<th>รหัส</th><th>ชื่อสินค้า</th><th>ขนาด</th><th>จำนวน/ลัง</th>${hasMat ? "<th>วัสดุ</th>" : ""}</tr></thead><tbody>
${rows}
</tbody></table>`;
  }).join("\n");
  return { total, html: `<!DOCTYPE html><html lang="th"><head><meta charset="UTF-8"><title>แคตตาล็อก ${esc(cat.th)} | MTT Hardware</title><style>${CSS}</style></head><body>
<div class="cover">
  <h1>แคตตาล็อก${esc(cat.th)}</h1>
  <p>${esc(name.en)} · ${total} รายการ · ${groups.length} กลุ่ม · ข้อมูล ณ ${today}</p>
  <p>MTT Hardware · บริษัท วินส์ทูลส์ ฮาร์ดแวร์ (ประเทศไทย) จำกัด · LINE ${esc(SHOP.LINE_ID)} · โทร ${esc(SHOP.PHONE)} · mtthardware.com</p>
  <p class="how">ขายปลีกและขายส่ง ส่งทั่วไทย ราคาแจ้งทาง LINE ส่งรหัสสินค้าและจำนวนที่ต้องการมาได้เลย คอลัมน์ "จำนวน/ลัง" คือจำนวนต่อแพ็ก/ต่อลัง</p>
</div>
${body}
<p class="end">MTT Hardware · LINE ${esc(SHOP.LINE_ID)} · โทร ${esc(SHOP.PHONE)} · mtthardware.com/products/tools-${esc(cat.id)}.html · ข้อมูลและรูปจากแคตตาล็อกผู้ผลิต ขนาดจริงอาจคลาดเคลื่อนได้เล็กน้อย</p>
</body></html>` };
}

if (process.argv[1] && process.argv[1].endsWith("_gen-catalog-pdf.mjs")) {
  mkdirSync("assets/catalog", { recursive: true });
  const MF = "assets/catalog/manifest.json";
  const old = existsSync(MF) ? JSON.parse(readFileSync(MF, "utf8")) : {};
  const force = process.argv.includes("--force");
  const d = new Date(), today = `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear() + 543}`;
  const b = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const page = await b.newPage();
  const manifest = {};
  for (const cat of DATA.categories) {
    const file = `tools-${cat.id}.html`, name = CATS[file];
    if (!name) continue;
    const out = `assets/catalog/mtt-${cat.id}.pdf`, hash = catHash(cat);
    if (!force && old[cat.id] && old[cat.id].hash === hash && existsSync(out)) { manifest[cat.id] = old[cat.id]; console.log(`  ${out} ไม่เปลี่ยน ข้าม`); continue; }
    const h = html(cat, name, today);
    const tmp = resolve(`assets/catalog/.tmp-${cat.id}.html`); writeFileSync(tmp, h.html);
    await page.goto("file://" + tmp, { waitUntil: "load" }); await page.evaluate(() => document.fonts.ready);
    await page.pdf({ path: out, format: "A4", printBackground: true, displayHeaderFooter: true, headerTemplate: "<span></span>",
      footerTemplate: `<div style="font-size:7pt;color:#5b6678;width:100%;padding:0 12mm;display:flex;justify-content:space-between;font-family:sans-serif"><span>MTT Hardware · mtthardware.com · LINE ${SHOP.LINE_ID}</span><span><span class="pageNumber"></span>/<span class="totalPages"></span></span></div>`,
      margin: { top: "14mm", bottom: "16mm", left: "12mm", right: "12mm" } });
    (await import("fs")).unlinkSync(tmp);
    manifest[cat.id] = { file: `mtt-${cat.id}.pdf`, items: h.total, kb: Math.round(statSync(out).size / 1024), hash, date: today };
    console.log(`  ${out}  ${h.total} รายการ  ${manifest[cat.id].kb} KB`);
  }
  await b.close();
  writeFileSync(MF, JSON.stringify(manifest, null, 1) + "\n");
  console.log(`แคตตาล็อก PDF ${Object.keys(manifest).length} ไฟล์ รวม ${Object.values(manifest).reduce((n, m) => n + m.kb, 0)} KB — รัน npm run gen ต่อเพื่ออัปเดตลิงก์ในหน้าเว็บ`);
}
