/* ============================================================
   _gen-richmenu.mjs — รูปและ JSON ของริชเมนู LINE OA (docs/line-rich-menu/)
   รูป 2500×1686 แบ่ง 6 ช่อง (3×2) ตามเทมเพลตมาตรฐานของ LINE · ทุกช่องเป็นลิงก์ไปหน้าเว็บ
   รัน: node _gen-richmenu.mjs (ไม่อยู่ใน npm run gen) · วิธีตั้งค่าอยู่ใน docs/line-rich-menu.md
   แก้ปุ่มที่ BUTTONS แล้วรันใหม่ ทั้งรูป JSON และตารางในเอกสารอ่านจากรายการเดียวกัน
   ============================================================ */
import pw from "playwright"; const { chromium } = pw;
import { writeFileSync, statSync } from "fs";
import { resolve } from "path";
import { fileURLToPath } from "url";

const SITE = "https://mtthardware.com";
const UTM = "utm_source=line&utm_medium=richmenu&utm_campaign=menu-v1";
const url = (path, hash = "") => `${SITE}${path}?${UTM}${hash}`;
const I = {
  wrench: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L3 17.8V21h3.2l6.3-6.3a4 4 0 0 0 5.2-5.4l-2.6 2.6-2.1-.6-.6-2.1z"/>',
  pin: '<path d="M7 4a2 2 0 1 1 2 2v9a3 3 0 0 0 6 0V8"/><path d="M15 8V5.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-12 0v-2"/>',
  flame: '<path d="M12 3c1 3-2 4.5-2 7a2 2 0 0 0 4 0c2 1.5 3 3.5 3 5.5A5 5 0 0 1 7 15.5C7 11 11 9 12 3z"/>',
  pdf: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M12 11v6m0 0-2.5-2.5M12 17l2.5-2.5"/>',
  list: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 3h6v3H9z"/><path d="M8.5 11h7M8.5 14.5h7M8.5 18h4"/>',
  shop: '<path d="M4 9 5.5 4h13L20 9"/><path d="M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0A2.7 2.7 0 0 0 20 9"/><path d="M5 12v8h14v-8"/><path d="M10 20v-5h4v5"/>',
};
/* เรียงตามช่อง A–F ของเทมเพลต 6 ช่อง: แถวบนซ้าย→ขวา แล้วแถวล่างซ้าย→ขวา */
export const BUTTONS = [
  { th: "เครื่องมือช่าง", sub: "กว่า 700 รายการ", icon: "wrench", uri: url("/products/tools.html") },
  { th: "เข็มกลัด", sub: "ครบ 10 เบอร์", icon: "pin", uri: url("/products/safety-pins.html") },
  { th: "ไฟฟู่", sub: "ปลีกและยกกล่อง", icon: "flame", uri: url("/products/jet-lighter.html") },
  { th: "แคตตาล็อก PDF", sub: "ดาวน์โหลดรายหมวด", icon: "pdf", uri: url("/products/tools.html", "#pdf") },
  { th: "ขอราคาหลายรายการ", sub: "รวมรหัสแล้วส่งครั้งเดียว", icon: "list", uri: url("/quote.html"), hero: true },
  { th: "สำหรับร้านค้า", sub: "สั่งยกลัง ขอราคาส่ง", icon: "shop", uri: url("/wholesale.html") },
];
const W = 2500, H = 1686, COLS = [[0, 833], [833, 834], [1667, 833]], ROWS = [[0, 843], [843, 843]];
export const AREAS = BUTTONS.map((b, i) => ({ bounds: { x: COLS[i % 3][0], y: ROWS[Math.floor(i / 3)][0], width: COLS[i % 3][1], height: ROWS[Math.floor(i / 3)][1] }, action: { type: "uri", label: b.th, uri: b.uri } }));
export const MENU = { size: { width: W, height: H }, selected: false, name: "mtt-menu-v1", chatBarText: "เมนูสินค้า", areas: AREAS };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const ROOT = resolve(".");
  const font = (pkg, name, w) => ["thai", "latin"].map((s) => `@font-face{font-family:"${name}";font-weight:${w};src:url("file://${ROOT}/node_modules/@fontsource/${pkg}/files/${pkg}-${s}-${w}-normal.woff2") format("woff2")}`).join("");
  const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><style>${font("kanit", "Kanit", 600)}${font("anuphan", "Anuphan", 500)}
*{box-sizing:border-box;margin:0}body{width:${W}px;height:${H}px;background:#101a30;position:relative;overflow:hidden;font-family:"Kanit",sans-serif}
.c{position:absolute;padding:26px}
.b{width:100%;height:100%;border-radius:56px;background:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 50px;box-shadow:0 10px 0 rgba(0,0,0,.28)}
.b svg{width:250px;height:250px;stroke:#0b7a3b;fill:none;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;margin-bottom:34px}
.b b{font-size:112px;font-weight:600;line-height:1.15;color:#101a30}
.b span{font-family:"Anuphan",sans-serif;font-weight:500;font-size:62px;color:#4a5670;margin-top:16px;line-height:1.25}
.b.hero{background:#12b24c}.b.hero svg{stroke:#fff}.b.hero b{color:#fff;font-size:104px}.b.hero span{color:#eafff1}
</style></head><body>
${BUTTONS.map((b, i) => { const a = AREAS[i].bounds; return `<div class="c" style="left:${a.x}px;top:${a.y}px;width:${a.width}px;height:${a.height}px"><div class="b${b.hero ? " hero" : ""}"><svg viewBox="0 0 24 24">${I[b.icon]}</svg><b>${b.th}</b><span>${b.sub}</span></div></div>`; }).join("\n")}
</body></html>`;
  const tmp = resolve("docs/line-rich-menu/.tmp.html"); writeFileSync(tmp, html);
  const br = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const p = await br.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await p.goto("file://" + tmp); await p.evaluate(() => document.fonts.ready);
  const over = await p.$$eval(".b", (els) => els.filter((e) => e.scrollWidth > e.clientWidth || [...e.children].some((c) => c.getBoundingClientRect().width > e.clientWidth - 60)).length);
  await p.screenshot({ path: "docs/line-rich-menu/richmenu-v1.png" }); await br.close();
  (await import("fs")).unlinkSync(tmp);
  writeFileSync("docs/line-rich-menu/richmenu-v1.json", JSON.stringify(MENU, null, 2) + "\n");
  const kb = Math.round(statSync("docs/line-rich-menu/richmenu-v1.png").size / 1024);
  console.log(`docs/line-rich-menu/richmenu-v1.png ${W}×${H} ${kb} KB${kb > 1000 ? " — เกิน 1 MB ต้องบีบก่อนอัปโหลด" : ""} · ปุ่มที่ข้อความล้น: ${over} · chatBarText ${MENU.chatBarText.length} ตัวอักษร`);
}
