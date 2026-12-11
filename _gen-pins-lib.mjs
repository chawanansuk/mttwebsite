/* ============================================================
   _gen-pins-lib.mjs — โค้ดร่วมของทุกหน้าเข็มกลัดตราสิงโต อ่านข้อมูลจาก data/pins.json ที่เดียว
   - หน้ารายเบอร์ (_gen-pin-pages.mjs) เรียกฟังก์ชันตรง ๆ
   - หน้าที่เขียนมือ (หน้ารวม ขายส่ง งานวิ่ง แบรนด์ ฯลฯ) ใช้ marker <!--pins:xxx-->…<!--/pins:xxx-->
     แล้ว _gen-pins-shared.mjs เติมให้ (รันซ้ำได้ ผลเท่าเดิม)
   กติกา: ช่องที่เป็น null ใน pins.json = ไม่แสดง ห้ามใส่ตัวเลขเดา
   ============================================================ */
import { readFileSync, existsSync } from "fs";
import vm from "vm";

/* ข้อมูลร้าน (ที่อยู่) จากไฟล์เดียวกับหน้าเว็บ — ใส่ค่าจริงลง HTML ให้ตรงกับที่ _chrome.mjs ฝัง */
const sandbox = { window: {} };
vm.runInNewContext(readFileSync(new URL("./assets/js/shop-config.js", import.meta.url), "utf8"), sandbox);
const SHOP = sandbox.window.SHOP || {};

export const SITE = "https://mtthardware.com";
export const DATA = JSON.parse(readFileSync(new URL("./data/pins.json", import.meta.url), "utf8"));
export const PINS = DATA.sizes;
export const BRAND = DATA.brand;
const TESTI_FILE = new URL("./data/testimonials.json", import.meta.url);
export const TESTIMONIALS = existsSync(TESTI_FILE) ? JSON.parse(readFileSync(TESTI_FILE, "utf8")) : [];

export const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/* ข้อความสองภาษา: ค่าใน attribute escape เสมอ ส่วนเนื้อในเป็นไทย (ถ้า html=true เนื้อในมี tag ได้) */
export const bi = (th, en, html = false) => `data-th="${esc(th)}" data-en="${esc(en)}">${html ? th : esc(th)}`;
const num = (n) => Number(n).toLocaleString("en-US");
const baht = (n) => "฿" + num(n);

/* ---------- จำนวนต่อกล่อง ---------- */
export const packStr = (p) => p.pack.min === p.pack.max ? num(p.pack.min) : `${num(p.pack.min)}–${num(p.pack.max)}`;
export const packMin = (p) => p.pack.min;
export const packCell = (p) => packStr(p) + (p.pack.min === 144 && p.pack.max === 144 ? ' <span data-th="(1 กุรุส)" data-en="(1 gross)">(1 กุรุส)</span>' : "");
export const bySize = (no) => PINS.find((p) => p.no === String(no));

/* ---------- ราคา ---------- */
const UNIT = {
  box:    { th: "ยกกล่อง", en: "Per box",   qty: (p) => packStr(p), per: (p) => p.pack.min },
  gross:  { th: "กุรุส",   en: "Per gross", qty: () => "144",        per: () => 144 },
  bunch:  { th: "พวง",     en: "Per bunch", qty: () => "12",         per: () => 12 },
  packet: { th: "ซอง",     en: "Per packet", qty: () => "—",         per: () => null },
};
export const hasPrice = (p) => Object.values(p.price || {}).some((v) => typeof v === "number");
export const anyPrice = () => PINS.some(hasPrice);
const perPiece = (price, n) => n ? (price / n).toFixed(2) : null;
/* ราคาต่อตัวของกล่อง: ถ้าล็อตไหนจำนวนต่อกล่องเป็นช่วง (pack.min < pack.max) จะหารด้วยจำนวนขั้นต่ำ
   ได้ "ราคาสูงสุดต่อตัว" — ต้องบอกว่า "ไม่เกิน" ไม่ให้คนซื้อเข้าใจว่าเป็นตัวเลขแน่นอน */
const boxPerPiece = (p, price) => {
  const v = perPiece(price, p.pack.min);
  if (!v) return "—";
  return p.pack.max > p.pack.min ? `<span ${bi(`ไม่เกิน ฿${v}`, `up to ฿${v}`)}</span>` : `฿${v}`;
};

/* ตารางราคาของเบอร์เดียว (หน้ารายเบอร์) — ว่างถ้ายังไม่มีราคา */
export function priceTableOne(p, from) {
  if (!hasPrice(p)) return "";
  const rows = p.units.filter((u) => typeof p.price[u] === "number").map((u) => {
    const U = UNIT[u], pp = perPiece(p.price[u], U.per(p));
    const cell = u === "box" ? boxPerPiece(p, p.price[u]) : (pp ? `฿${pp}` : "—");
    return `          <tr><td ${bi(U.th, U.en)}</td><td ${bi(U.qty(p) + " ตัว", U.qty(p) + " pcs")}</td><td><b>${baht(p.price[u])}</b></td><td>${cell}</td></tr>`;
  });
  if (p.tier && typeof p.tier.box === "number") {
    rows.push(`          <tr class="tier"><td ${bi(`สั่ง ${p.tier.min_boxes} กล่องขึ้นไป`, `${p.tier.min_boxes}+ boxes`)}</td><td ${bi(packStr(p) + " ตัว/กล่อง", packStr(p) + " pcs/box")}</td><td><b>${baht(p.tier.box)}</b> <span ${bi("ต่อกล่อง", "per box")}</span></td><td>${boxPerPiece(p, p.tier.box)}</td></tr>`);
  }
  const ask = `สั่งเข็มกลัดเบอร์ ${p.no} ยกกล่อง จำนวน ... กล่อง (จากหน้า${from})`;
  return `    <h2 class="sec-h" id="price" ${bi(`ราคาเข็มกลัดเบอร์ ${p.no}`, `Size ${p.no} prices`)}</h2>
    <div class="tblwrap" tabindex="0" role="region" aria-label="ราคาเข็มกลัดเบอร์ ${p.no}" data-th-aria-label="ราคาเข็มกลัดเบอร์ ${p.no}" data-en-aria-label="Size ${p.no} prices">
      <table class="cmp price">
        <thead><tr><th ${bi("หน่วย", "Unit")}</th><th ${bi("จำนวน", "Count")}</th><th ${bi("ราคา", "Price")}</th><th ${bi("ตกตัวละ", "Per pin")}</th></tr></thead>
        <tbody>
${rows.join("\n")}
        </tbody>
      </table>
    </div>
    <p class="price-note" ${bi("ราคาของร้าน ยังไม่รวมค่าส่ง สั่งจำนวนมากทักมาคุยได้", "Our prices before shipping. Message us for larger quantities.")}</p>
    <p><a class="btn btn-primary" data-line-ask="${esc(ask)}" href="#" target="_blank" rel="noopener" ${bi(`สั่งเบอร์ ${p.no} ทาง LINE`, `Order size ${p.no} on LINE`)}</a></p>
`;
}

/* ตารางราคาทุกเบอร์ (หน้ารวม/ขายส่ง/แบรนด์) — ว่างถ้าไม่มีเบอร์ไหนมีราคา */
export function priceTableAll(from) {
  if (!anyPrice()) return "";
  const units = ["box", "gross", "bunch", "packet"].filter((u) => PINS.some((p) => typeof (p.price || {})[u] === "number"));
  const tier = PINS.some((p) => p.tier && typeof p.tier.box === "number");
  const head = [`<th ${bi("เบอร์", "Size")}</th>`, `<th ${bi("บรรจุ/กล่อง", "Per box")}</th>`]
    .concat(units.map((u) => `<th ${bi(UNIT[u].th, UNIT[u].en)}</th>`), [`<th ${bi("ตกตัวละ (ยกกล่อง)", "Per pin (by box)")}</th>`], tier ? [`<th ${bi("10 กล่องขึ้นไป", "10+ boxes")}</th>`] : []);
  const rows = PINS.map((p) => {
    const cells = [`<td><b><a href="safety-pins-${p.no}.html" ${bi(`เบอร์ ${p.no}`, `Size ${p.no}`)}</a></b></td>`, `<td>${packStr(p)}</td>`]
      .concat(units.map((u) => `<td>${typeof (p.price || {})[u] === "number" ? baht(p.price[u]) : "—"}</td>`))
      .concat([`<td>${typeof (p.price || {}).box === "number" ? boxPerPiece(p, p.price.box) : "—"}</td>`])
      .concat(tier ? [`<td>${p.tier && typeof p.tier.box === "number" ? `${baht(p.tier.box)} <span ${bi(`(ตั้งแต่ ${p.tier.min_boxes} กล่อง)`, `(from ${p.tier.min_boxes})`)}</span>` : "—"}</td>`] : []);
    return `          <tr>${cells.join("")}</tr>`;
  });
  return `    <h2 class="sec-h" id="price" ${bi("ราคาเข็มกลัดตราสิงโต ทุกเบอร์", "Lion-brand safety pin prices, every size")}</h2>
    <div class="tblwrap" tabindex="0" role="region" aria-label="ราคาเข็มกลัดทุกเบอร์" data-th-aria-label="ราคาเข็มกลัดทุกเบอร์" data-en-aria-label="Prices for every size">
      <table class="box price">
        <thead><tr>${head.join("")}</tr></thead>
        <tbody>
${rows.join("\n")}
        </tbody>
      </table>
    </div>
    <p class="price-note" ${bi("ราคาของร้าน ยังไม่รวมค่าส่ง สั่งคละเบอร์ในออเดอร์เดียวได้", "Our prices before shipping. Mix sizes in one order.")}</p>
    <p><a class="btn btn-primary" data-line-ask="${esc(`สั่งเข็มกลัดตราสิงโต เบอร์ ... จำนวน ... กล่อง (จากหน้า${from})`)}" href="#" target="_blank" rel="noopener" ${bi("สั่งทาง LINE ระบุเบอร์และจำนวน", "Order on LINE with size and quantity")}</a></p>
`;
}

/* ---------- สถานะสต็อก ---------- */
export function stockBadge(p) {
  if (p.in_stock === true) return `<span class="badge green stock" ${bi("พร้อมส่ง", "In stock")}</span>`;
  if (p.in_stock === false) return `<span class="badge gray stock" ${bi("สินค้าหมด รอรอบใหม่", "Out of stock")}</span>`;
  return "";
}

/* ---------- ค่าส่ง ---------- */
export function shippingHTML() {
  const s = DATA.shipping;
  if (!s) return "";
  if (s.type === "flat") return `    <p class="ship-note" ${bi(`ค่าส่งเหมา ${baht(s.amount)} ต่อออเดอร์ สั่งกี่กล่องก็ได้`, `Flat shipping of ${baht(s.amount)} per order, any number of boxes`)}</p>\n`;
  if (s.type === "table" && Array.isArray(s.rows) && s.rows.length) {
    const rows = s.rows.map((r) => `          <tr><td ${bi(`${r.boxes_min}–${r.boxes_max} กล่อง`, `${r.boxes_min}–${r.boxes_max} boxes`)}</td><td>${baht(r.bkk)}</td><td>${baht(r.upcountry)}</td></tr>`);
    return `    <div class="tblwrap" tabindex="0" role="region" aria-label="ค่าส่ง" data-th-aria-label="ค่าส่ง" data-en-aria-label="Shipping">
      <table class="cmp ship">
        <thead><tr><th ${bi("จำนวนกล่อง", "Boxes")}</th><th ${bi("กรุงเทพฯ และปริมณฑล", "Bangkok area")}</th><th ${bi("ต่างจังหวัด", "Upcountry")}</th></tr></thead>
        <tbody>
${rows.join("\n")}
        </tbody>
      </table>
    </div>
`;
  }
  return "";
}

/* ---------- แถบ "ซื้อตรงจากต้นทาง" ---------- */
export function originStrip(base) {
  const th = `ตราสิงโตเป็นแบรนด์ของ MTT Hardware สั่งที่นี่คือซื้อตรงจากต้นทาง ไม่ผ่านคนขายต่อ <a href="${base}products/safety-pins-lion-brand.html">รู้จักเข็มกลัดตราสิงโต</a>`;
  const en = `Lion brand belongs to MTT Hardware. Ordering here means buying straight from the source, not a reseller. <a href="${base}products/safety-pins-lion-brand.html">About Lion-brand pins</a>`;
  return `    <p class="origin-strip" ${bi(th, en, true)}</p>`;
}

/* ---------- ซื้อที่ไหนได้บ้าง (หน้าแบรนด์) ---------- */
export function whereToBuy() {
  const items = [
    [`เว็บนี้และ LINE @wynnstools ร้านออนไลน์ ไม่มีหน้าร้าน ส่งทั่วไทย ออกใบกำกับภาษีได้`, `This site and LINE @wynnstools: we sell online only, with no walk-in shop, ship nationwide and issue tax invoices`],
  ];
  /* ลิงก์ร้านทางการติด UTM ไว้แยกยอดใน Analytics ของแพลตฟอร์ม และ layout.js ส่ง event marketplace_click */
  const utm = (u) => u + (u.includes("?") ? "&" : "?") + "utm_source=mtthardware.com&utm_medium=referral&utm_campaign=lion_brand_page";
  for (const m of DATA.marketplaces || []) if (m && m.url && m.name) items.push([`ร้านทางการบน ${esc(m.name)}: <a href="${esc(utm(m.url))}" target="_blank" rel="noopener">${esc(m.url)}</a>`, `Official ${esc(m.name)} store: <a href="${esc(utm(m.url))}" target="_blank" rel="noopener">${esc(m.url)}</a>`]);
  const rs = (DATA.resellers || []).filter((r) => r && r.name && r.consent);
  let resellers = "";
  if (rs.length) {
    resellers = `    <h3 ${bi("ตัวแทนจำหน่าย", "Authorised resellers")}</h3>\n    <ul class="use-list">\n` +
      rs.map((r) => `      <li ${bi(`${r.name}${r.area ? " · " + r.area : ""}`, `${r.name}${r.area ? " · " + r.area : ""}`, false)}${r.url ? ` <a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.url)}</a>` : ""}</li>`).join("\n") + "\n    </ul>\n";
  }
  return `    <ul class="use-list">\n` + items.map(([t, e]) => `      <li ${bi(t, e, true)}</li>`).join("\n") + `\n    </ul>\n` + resellers;
}

/* ---------- รีวิวลูกค้า (เฉพาะที่มีคำยินยอม) ---------- */
export function reviewsHTML() {
  const list = (TESTIMONIALS || []).filter((t) => t && t.text_th && t.consent);
  if (!list.length) return "";
  return `    <h2 class="sec-h" id="reviews" ${bi("เสียงจากลูกค้า", "What customers say")}</h2>
    <div class="reviews">
` + list.map((t) => `      <blockquote class="review"><p ${bi(t.text_th, t.text_en || t.text_th)}</p><footer ${bi(t.who_th || "ลูกค้า MTT Hardware", t.who_en || t.who_th || "MTT Hardware customer")}</footer></blockquote>`).join("\n") + `
    </div>
`;
}

/* ---------- ข้อมูลให้สคริปต์ในหน้า (เครื่องคำนวณ/การ์ด) ---------- */
export function pinsDataScript() {
  const sizes = Object.fromEntries(PINS.map((p) => [p.no, { pack: p.pack, price: p.price, tier: p.tier, in_stock: p.in_stock }]));
  return `<script>window.PINS_DATA=${JSON.stringify({ sizes, shipping: DATA.shipping })};</script>`;
}
/* อาร์เรย์ PINS สำหรับการ์ดหน้ารวม (ชื่อฟิลด์เดิมของสคริปต์หน้ารวม) */
export function hubPinsJS() {
  const arr = PINS.map((p) => ({ no: p.no, mm: p.mm, cm: p.cm, pack: packStr(p), uth: p.short_th, uen: p.short_en, flag_th: p.flag_th || undefined, flag_en: p.flag_en || undefined, in_stock: p.in_stock, price_box: (p.price || {}).box ?? null }));
  return "const PINS = " + JSON.stringify(arr, null, 0).replace(/\},\{/g, "},\n  {").replace(/^\[/, "[\n  ").replace(/\]$/, "\n];");
}

/* ---------- ตาราง ---------- */
/* แถวตารางขนาดในหน้ารวม */
export function hubTableRows() {
  return PINS.map((p) => {
    const aka = p.aka_th && p.aka_th !== "—" ? `<td ${bi(p.aka_th, p.aka_en)}</td>` : "<td>—</td>";
    return `          <tr><td><a href="safety-pins-${p.no}.html"><b>${p.no}</b></a></td><td>${p.mm}</td><td>${p.cm}</td><td>${esc(p.inch)}</td><td>${packStr(p)}</td>${aka}</tr>`;
  }).join("\n");
}
/* แถวตารางหน้าขายส่ง */
export function wholesaleRows() {
  return PINS.map((p) => `          <tr><td><b><a href="safety-pins-${p.no}.html">${p.no}</a></b>${p.in_stock == null ? "" : " " + stockBadge(p)}</td><td ${bi(`${p.mm} มม.`, `${p.mm} mm`)}</td><td ${bi(`${p.wire} มม.`, `${p.wire} mm`)}</td><td>${packCell(p)}</td><td ${bi(p.packing_th, p.packing_en)}</td><td ${bi(p.typical_th, p.typical_en)}</td></tr>`).join("\n");
}
/* ตารางเบอร์ครบในหน้าแบรนด์ */
export function brandSizesTable() {
  return `    <div class="tblwrap" tabindex="0" role="region" aria-label="เข็มกลัดตราสิงโตทุกเบอร์" data-th-aria-label="เข็มกลัดตราสิงโตทุกเบอร์" data-en-aria-label="Every Lion-brand size">
      <table class="box">
        <thead><tr><th ${bi("เบอร์", "Size")}</th><th ${bi("ความยาว", "Length")}</th><th ${bi("ขนาดลวด", "Wire")}</th><th ${bi("บรรจุ/กล่อง", "Per box")}</th><th ${bi("บรรจุแบบ", "Packed as")}</th><th ${bi("ใช้บ่อย", "Typical use")}</th></tr></thead>
        <tbody>
${PINS.map((p) => `          <tr><td><b><a href="safety-pins-${p.no}.html" ${bi(`เบอร์ ${p.no}`, `Size ${p.no}`)}</a></b></td><td ${bi(`${p.mm} มม.`, `${p.mm} mm`)}</td><td ${bi(`${p.wire} มม.`, `${p.wire} mm`)}</td><td>${packCell(p)}</td><td ${bi(p.packing_th, p.packing_en)}</td><td ${bi(p.short_th, p.short_en)}</td></tr>`).join("\n")}
        </tbody>
      </table>
    </div>
`;
}

/* ---------- schema ---------- */
export const brandRef = () => ({ "@type": "Brand", "@id": BRAND.id, name: `${BRAND.name_th} M.T.T.`, alternateName: [BRAND.name_en, "M.T.T."] });
export function offerFor(p, url) {
  if (!p.price || typeof p.price.box !== "number") return null;
  const o = { "@type": "Offer", url, price: p.price.box, priceCurrency: "THB", itemCondition: "https://schema.org/NewCondition",
    seller: { "@id": `${SITE}/#store` }, eligibleQuantity: { "@type": "QuantitativeValue", value: 1, unitText: "box" } };
  if (p.in_stock === true) o.availability = "https://schema.org/InStock";
  if (p.in_stock === false) o.availability = "https://schema.org/OutOfStock";
  return o;
}

/* ---------- รูปประกอบของหน้าตามการใช้งาน (<!--pins:figs-->) ----------
   หน้าพวกนี้เดิมไม่มีรูปเลย — ใช้รูปเบอร์ที่มีอยู่ (pin-<เบอร์>.webp) กดแล้วไปหน้าเบอร์นั้น
   ถ้าร้านส่งรูปใช้งานจริงมา เปลี่ยนที่ PAGE_FIGS ที่เดียว */
const IMG = (base, f) => `${base}assets/img/products/${f}`;
const PAGE_FIGS = {
  "safety-pins-running.html": { pins: ["0", "2"] },
  "safety-pins-tags.html": { pins: ["000", "00"] },
  "safety-pins-diaper.html": { pins: ["4"] },
  "safety-pins-canvas.html": { pins: ["5", "6", "7"] },
  "safety-pins-laundry.html": { pins: ["0", "1", "4"] },
  "safety-pins-craft.html": { pins: ["000", "5", "7"] },
  "safety-pins-wholesale.html": { wide: ["safety-pin-sizes", 1535, 1024, "เข็มกลัดซ่อนปลาย ตราสิงโต ครบ 10 เบอร์ 000–7 เรียงจากเล็กไปใหญ่ พร้อมความยาวและขนาดลวด", "Lion-brand safety pins in all ten sizes, 000 to 7, smallest to largest, with length and wire gauge", "ครบ 10 เบอร์ 000–7 ยาว 19–85 มม.", "All ten sizes, 000 to 7, 19–85 mm"] },
  "safety-pins-lion-brand.html": { posters: [
    ["safety-pins-hero", "เข็มกลัดซ่อนปลาย ตราสิงโต 10 ขนาด 19–85 มม. เทียบเบอร์ 000 เบอร์ 1 เบอร์ 4 และเบอร์ 7", "Lion-brand safety pins, ten sizes from 19 to 85 mm: sizes 000, 1, 4 and 7 side by side", "10 ขนาด ตั้งแต่เบอร์ 000 ถึงเบอร์ 7", "Ten sizes, 000 to 7"],
    ["safety-pin-wire", "ขนาดลวดของเข็มกลัดซ่อนปลาย ตราสิงโต ตั้งแต่ 0.65 มม. ของเบอร์ 000 ถึง 1.35 มม. ของเบอร์ 7", "Wire gauge of Lion-brand safety pins, from 0.65 mm on size 000 to 1.35 mm on size 7", "ลวดหนาขึ้นตามเบอร์ 0.65–1.35 มม.", "Wire gets heavier with size, 0.65–1.35 mm"],
  ] },
};
export function figsHTML(page, base = "../") {
  const c = PAGE_FIGS[page];
  if (!c) throw new Error(`pins:figs — ไม่มีรายการรูปของ ${page}`);
  const fig = (cls, href, src, srcset, w, h, altTh, altEn, capTh, capEn) => {
    const img = `<img src="${src}"${srcset} alt="${esc(altTh)}" data-th-alt="${esc(altTh)}" data-en-alt="${esc(altEn)}" width="${w}" height="${h}" loading="lazy">`;
    return `      <figure class="pinfig${cls}">${href ? `<a href="${href}">${img}</a>` : img}<figcaption ${bi(capTh, capEn)}</figcaption></figure>`;
  };
  const out = [];
  for (const no of c.pins || []) {
    const p = bySize(no);
    out.push(fig("", `safety-pins-${no}.html`, IMG(base, `pin-${no}.webp`), "", 450, 600,
      `เข็มกลัดซ่อนปลาย เบอร์ ${no} ยาว ${p.mm} มม. ลวด ${p.wire} มม.`, `Safety pin size ${no}, ${p.mm} mm long on ${p.wire} mm wire`,
      `เบอร์ ${no} · ${p.mm} มม.`, `Size ${no} · ${p.mm} mm`));
  }
  if (c.wide) {
    const [f, w, h, altTh, altEn, capTh, capEn] = c.wide;
    out.push(fig(" wide", "", IMG(base, f + ".webp"), ` srcset="${IMG(base, f + "-sm.webp")} 768w, ${IMG(base, f + ".webp")} ${w}w" sizes="(max-width:760px) calc(100vw - 44px), 720px"`, w, h, altTh, altEn, capTh, capEn));
  }
  for (const [f, altTh, altEn, capTh, capEn] of c.posters || []) {
    out.push(fig(" poster", "", IMG(base, f + "-sm.webp"), ` srcset="${IMG(base, f + "-sm.webp")} 640w, ${IMG(base, f + ".webp")} 1024w" sizes="(max-width:640px) 45vw, 300px"`, 640, 800, altTh, altEn, capTh, capEn));
  }
  return `    <div class="pinfigs">\n${out.join("\n")}\n    </div>`;
}

/* ---------- บล็อก "อ่านต่อ" (<!--pins:related--> และหน้ารายเบอร์) ----------
   ลิงก์ภายในของกลุ่มเข็มกลัด: หน้าตามการใช้งานลิงก์หากัน และทุกหน้าลิงก์ไปคู่มือที่เกี่ยว
   เดิมหน้าตามการใช้งานไม่ลิงก์หากันเลย และบทความ 4 ใน 5 ชิ้นมีลิงก์เข้าแค่ 2–4 หน้า */
const ARTS = Object.fromEntries(JSON.parse(readFileSync(new URL("./data/articles.json", import.meta.url), "utf8")).articles.map((a) => [a.slug, a]));
const USE_PAGES = {
  "safety-pins-running.html": ["เข็มกลัดงานวิ่ง", "Race-bib pins", "เบอร์ 0 และเบอร์ 2 พร้อมเครื่องคำนวณจำนวนกล่อง", "Sizes 0 and 2, with a box calculator"],
  "safety-pins-tags.html": ["เข็มกลัดติดป้ายราคา", "Tag pins", "เบอร์ 000 และ 00 สำหรับแท็กสินค้าและป้ายเสื้อผ้า", "Sizes 000 and 00 for product and garment tags"],
  "safety-pins-diaper.html": ["เข็มกลัดผ้าอ้อม", "Diaper pins", "เบอร์ 4 สำหรับผ้าอ้อม ผ้าห่ม และผ้าขนหนู", "Size 4 for diapers, blankets and towels"],
  "safety-pins-canvas.html": ["เข็มกลัดผ้าใบ เต็นท์", "Canvas & tent pins", "เบอร์ใหญ่ 5–7 สำหรับผ้าใบ ผ้าเวที และงานหนัก", "Large sizes 5–7 for canvas, stage fabric and heavy work"],
  "safety-pins-laundry.html": ["เข็มกลัดร้านซักรีด โรงแรม", "Laundry & hotel pins", "เบอร์ 0 และ 1 ติดป้ายหมายเลขผ้า เบอร์ 4 กลัดผ้าห่ม", "Sizes 0 and 1 for number tags, size 4 for blankets"],
  "safety-pins-craft.html": ["เข็มกลัดงานฝีมือ", "Craft pins", "เบอร์ 000 ร้อยลูกปัด เบอร์ 7 ทำพวงกุญแจ", "Size 000 for beading, size 7 for keychains"],
  "safety-pins-wholesale.html": ["เข็มกลัดขายส่งยกกล่อง", "Wholesale by the box", "จำนวนต่อกล่องของทุกเบอร์ และวิธีสั่ง", "Per-box counts for every size, and how to order"],
};
const A_SIZE = "which-safety-pin-size", A_BOX = "safety-pins-how-many-boxes", A_BIB = "how-to-pin-race-bib", A_KIT = "race-kit-bib-pickup-checklist", A_SRC = "lion-pins-direct-or-reseller", A_RUST = "safety-pin-rust-care", A_CHART = "safety-pin-size-chart-printable";
const RELATED = {
  "safety-pins.html": { cards: [A_CHART, A_BOX, A_RUST, A_BIB, A_KIT, A_SRC] },
  "safety-pins-running.html": { cards: [A_SIZE, A_BOX], uses: true },
  "safety-pins-tags.html": { cards: [A_SIZE, A_BOX], uses: true },
  "safety-pins-diaper.html": { cards: [A_SIZE, A_BOX], uses: true },
  "safety-pins-canvas.html": { cards: [A_SIZE, A_BOX], uses: true },
  "safety-pins-laundry.html": { cards: [A_RUST, A_SIZE, A_BOX], uses: true },
  "safety-pins-craft.html": { cards: [A_CHART, A_SIZE, A_RUST], uses: true },
  "safety-pins-wholesale.html": { cards: [A_SIZE, A_SRC], uses: true },
  "safety-pins-lion-brand.html": { cards: [A_BOX, A_SIZE, A_RUST], uses: true },
};
const SIZE_USE = { "000": "safety-pins-tags.html", "00": "safety-pins-tags.html", "0": "safety-pins-running.html", "1": "safety-pins-laundry.html", "2": "safety-pins-running.html", "4": "safety-pins-diaper.html", "5": "safety-pins-canvas.html", "6": "safety-pins-canvas.html", "7": "safety-pins-canvas.html" };
const gcard = (href, tagTh, tagEn, th, en, subTh, subEn) => `      <a class="gcard" href="${href}">
        <span class="tag" ${bi(tagTh, tagEn)}</span>
        <h3 ${bi(th, en)}</h3>
        <p ${bi(subTh, subEn)}</p>
      </a>`;
const artCard = (slug, base) => { const a = ARTS[slug]; if (!a) throw new Error(`pins:related — ไม่มีบทความ ${slug}`); return gcard(`${base}articles/${slug}.html`, "คู่มือ", "Guide", a.short_th, a.short_en, a.card_th, a.card_en); };
const useCard = (f) => { const u = USE_PAGES[f]; return gcard(f, "ตามการใช้งาน", "By use", u[0], u[1], u[2], u[3]); };
function relatedWrap(cards, page) {
  const others = Object.keys(USE_PAGES).filter((f) => f !== page && f !== "safety-pins-wholesale.html");
  const more = `    <p class="pinrel"><span ${bi("เข็มกลัดสำหรับงานอื่น:", "Pins for other jobs:")}</span> ` + others.map((f) => `<a href="${f}" ${bi(USE_PAGES[f][0], USE_PAGES[f][1])}</a>`).join(" · ") + `</p>`;
  return { more, html: `    <h2 class="sec-h" id="read-next" ${bi("อ่านต่อ", "Read next")}</h2>\n    <div class="guide-grid">\n${cards.join("\n")}\n    </div>` };
}
export function relatedHTML(page, base = "../") {
  const c = RELATED[page];
  if (!c) throw new Error(`pins:related — ไม่มีรายการลิงก์ของ ${page}`);
  const r = relatedWrap(c.cards.map((s) => artCard(s, base)), page);
  return r.html + (c.uses ? "\n" + r.more : "");
}
/* หน้ารายเบอร์: หน้าการใช้งานของเบอร์นั้น (ถ้ามี) + คู่มือเลือกเบอร์ + คู่มือคิดจำนวนกล่อง (+ วิธีติดเบอร์วิ่งสำหรับเบอร์ 0 และ 2) */
export function relatedForSize(no, base = "../") {
  const cards = [];
  if (SIZE_USE[no]) cards.push(useCard(SIZE_USE[no]));
  cards.push(artCard(A_SIZE, base), artCard(A_BOX, base));
  cards.push(artCard(no === "0" || no === "2" ? A_BIB : A_CHART, base));
  return relatedWrap(cards, "").html;
}

/* ---------- เติม marker ในหน้าที่เขียนมือ ---------- */
export function fillPinMarkers(html, { base = "../", size = null, from = "", page = "" } = {}) {
  const parts = {
    figs: () => figsHTML(page, base),
    related: () => relatedHTML(page, base),
    origin: () => originStrip(base),
    prices: () => size ? priceTableOne(bySize(size), from) : priceTableAll(from),
    shipping: () => shippingHTML(),
    data: () => pinsDataScript(),
    hubjs: () => hubPinsJS(),
    table: () => hubTableRows(),
    wholesale: () => wholesaleRows(),
    sizes: () => brandSizesTable(),
    buy: () => whereToBuy(),
    reviews: () => reviewsHTML(),
  };
  return html.replace(/<!--pins:([a-z]+)-->[\s\S]*?<!--\/pins:\1-->/g, (m, name) => {
    if (!parts[name]) throw new Error(`ไม่รู้จัก marker pins:${name}`);
    const inner = parts[name]().replace(/\s+$/, "");
    return `<!--pins:${name}-->\n${inner}\n<!--/pins:${name}-->`;
  });
}
