/* ============================================================
   _gen-merchant-feed.mjs — ไฟล์สินค้าสำหรับ Google Merchant Center (merchant-feed.xml ที่รากเว็บ)
   ใส่เฉพาะสินค้าที่มีราคาจริงในข้อมูล:
     - ไฟฟู่: ทุกแพ็กใน assets/js/catalog.js (มีราคาอยู่แล้ว)
     - เข็มกลัด: เบอร์ที่ data/pins.json มี price.box เป็นตัวเลข (ตอนนี้ยังเป็น null ทุกเบอร์ → ยังไม่เข้าไฟล์)
   เครื่องมือช่างไม่มีราคาบนเว็บ จึงไม่เข้าไฟล์
   ถ้าไม่มีสินค้าที่มีราคาเลย จะไม่เขียนไฟล์ (และลบไฟล์เก่าทิ้ง) ไม่มีการเดาราคา
   รัน: node _gen-merchant-feed.mjs (อยู่ใน npm run gen) · วิธีส่งให้ Google อยู่ใน docs/google-merchant.md
   ============================================================ */
import { readFileSync, writeFileSync, existsSync, unlinkSync } from "fs";
import vm from "vm";
import { fileURLToPath } from "url";

const SITE = "https://mtthardware.com";
const x = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function loadCatalog() {
  const sb = { window: {}, document: { documentElement: { lang: "th" } }, localStorage: { getItem: () => null } };
  sb.window.SHOP = {}; sb.SHOP = sb.window.SHOP;
  vm.runInNewContext(readFileSync(new URL("./assets/js/shop-config.js", import.meta.url), "utf8"), sb);
  sb.SHOP = sb.window.SHOP;
  vm.runInNewContext(readFileSync(new URL("./assets/js/catalog.js", import.meta.url), "utf8") + "\n;this.__C = typeof CATALOG !== 'undefined' ? CATALOG : window.CATALOG;", sb);
  return sb.__C;
}

/* คืนรายการสินค้าที่มีราคา — แยกเป็นฟังก์ชันเพื่อให้ทดสอบกับข้อมูลสมมุติได้ */
export function feedItems(products, pins) {
  const items = [];
  for (const p of products || []) {
    if (!p.live || !p.variants) continue;
    for (const v of p.variants) for (const o of v.options || []) {
      if (typeof o.price !== "number" || !(o.price > 0)) continue;
      items.push({
        id: `${v.code || p.id}-${o.id}`, group: v.code || p.id,
        title: `${p.name_th} ${v.name_th}${o.qty > 1 ? ` ${o.label_th}` : ""}`.trim(),
        description: `${p.name_th} ${v.name_th} ${p.tagline_th}${v.height_cm ? ` สูง ${v.height_cm} ซม.` : ""}${o.qty > 1 ? ` แพ็ก ${o.qty} ชิ้น` : ""}`,
        link: `${SITE}/${p.url}`, image: `${SITE}/${v.img_colors || p.image}`, price: o.price, multipack: o.qty > 1 ? o.qty : null, brand: "M.T.T.",
      });
    }
  }
  for (const s of pins || []) {
    const box = s.price && s.price.box;
    if (typeof box !== "number" || !(box > 0)) continue;
    const pack = s.pack.min === s.pack.max ? `${s.pack.min}` : `${s.pack.min}–${s.pack.max}`;
    items.push({
      id: `PIN-${s.no}`, group: "PIN",
      title: `เข็มกลัดซ่อนปลาย ตราสิงโต เบอร์ ${s.no} ยาว ${s.mm} มม. กล่องละ ${pack} ตัว`,
      description: `เข็มกลัดซ่อนปลาย ตราสิงโต เบอร์ ${s.no} ยาว ${s.mm} มม. ลวด ${s.wire} มม. เหล็กสปริงชุบนิกเกิล ขายยกกล่อง กล่องละ ${pack} ตัว`,
      link: `${SITE}/products/safety-pins-${s.no}.html`, image: `${SITE}/assets/img/products/pin-${s.no}.webp`, price: box, multipack: null, brand: "ตราสิงโต M.T.T.",
    });
  }
  return items;
}

export function feedXML(items) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
<channel>
<title>MTT Hardware</title>
<link>${SITE}/</link>
<description>สินค้าที่มีราคาบนเว็บ MTT Hardware</description>
${items.map((i) => `<item>
  <g:id>${x(i.id)}</g:id>
  <g:title>${x(i.title)}</g:title>
  <g:description>${x(i.description)}</g:description>
  <g:link>${x(i.link)}</g:link>
  <g:image_link>${x(i.image)}</g:image_link>
  <g:availability>in_stock</g:availability>
  <g:price>${i.price.toFixed(2)} THB</g:price>
  <g:condition>new</g:condition>
  <g:brand>${x(i.brand)}</g:brand>
  <g:identifier_exists>no</g:identifier_exists>${i.multipack ? `\n  <g:multipack>${i.multipack}</g:multipack>` : ""}
</item>`).join("\n")}
</channel>
</rss>
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const pins = JSON.parse(readFileSync("data/pins.json", "utf8")).sizes;
  const items = feedItems(loadCatalog().products, pins);
  const OUT = "merchant-feed.xml";
  if (!items.length) { if (existsSync(OUT)) unlinkSync(OUT); console.log("merchant-feed.xml: ไม่มีสินค้าที่มีราคา ไม่เขียนไฟล์"); }
  else {
    writeFileSync(OUT, feedXML(items));
    const nPin = items.filter((i) => i.group === "PIN").length;
    console.log(`merchant-feed.xml: ${items.length} รายการ (ไฟฟู่ ${items.length - nPin} · เข็มกลัด ${nPin}${nPin ? "" : " — ยังไม่มีราคาใน data/pins.json"})`);
  }
}
