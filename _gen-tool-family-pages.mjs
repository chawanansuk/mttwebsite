/* ============================================================
   _gen-tool-family-pages.mjs — หน้าสินค้ารายตระกูลของเครื่องมือ (products/tool-<slug>.html)
   รายการตระกูลอยู่ที่ data/tool-families.json · ตัวเลข/ขนาด/รูปมาจาก data/wynn-tools.json ทั้งหมด
   ทำไมต้องมี: 739 รายการอยู่ใน 15 หน้าหมวด คนที่ค้นชื่อเครื่องมือเฉพาะ (เช่น "ประแจปากตายแหวนข้าง")
   เจอแต่ตารางยาวของทั้งหมวด หน้านี้ให้คำตอบของตระกูลเดียว: ใช้ทำอะไร มีกี่แบบ ช่วงขนาด รูป และตารางครบ
   รัน: node _gen-tool-family-pages.mjs (อยู่ใน npm run gen ต่อจาก _gen-tool-pages.mjs ซึ่งสร้างชื่อหมวดอังกฤษให้)
   - อัปเดต title/description ภาษาอังกฤษของหน้าพวกนี้ใน data/en-meta.json ให้เอง
   - ลบหน้า tool-*.html ที่ไม่อยู่ในรายการแล้ว
   ============================================================ */
import { readFileSync, writeFileSync, readdirSync, unlinkSync } from "fs";
import { bakeChrome } from "./_chrome.mjs";
import { SITE, DATA, ARTICLE_DATA, FAMILIES, esc, bi, tr, assertTranslated, mergeGroups, families, groupHTML, headHTML, scriptsHTML, crumbsHTML, ctaBandHTML, guideCardsHTML } from "./_gen-lib.mjs";

const CATS = Object.fromEntries(JSON.parse(readFileSync("assets/search/tools-index.json", "utf8")).cats.map(([file, th, en]) => [file, { th, en }]));
const GUIDES = {
  wrenches: ["which-wrench-for-which-job", "adjustable-wrench-sizes", "tool-rust-care"],
  holding: ["which-pliers-for-which-job", "circlip-pliers-internal-external", "tool-rust-care"],
  cutting: ["bolt-cutter-sizes", "tool-rust-care"],
  cutter: ["hss-drill-bit-guide", "tool-rust-care"],
  screwdrivers: ["screwdriver-tip-types", "tool-rust-care"],
  padlock: ["how-to-choose-padlock", "brass-padlock"],
};
const DEFAULT_GUIDES = ["tool-rust-care", "hardware-shop-starter-list"];
const BRAND_EN = { "WYNNTOOLS": "WYNNTOOLS", "ตรา M.T.T.": "M.T.T. brand", "": "" };
const fit = (cands, max) => cands.find((s) => s.length <= max) || cands.at(-1);
const uniq = (a) => [...new Set(a)];

const STYLE = `.fam-facts{list-style:none;margin:10px 0 0;padding:0;display:grid;gap:8px;max-width:820px}
.fam-facts li{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:10px 14px;font-size:.9rem}
.fam-facts b{font-family:var(--font-head)}
.fam-gallery{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px;margin:12px 0 4px;max-width:900px}
.fam-gallery figure{margin:0}
.fam-gallery img{width:100%;height:auto;display:block;background:#fff;border:1px solid var(--line);border-radius:var(--radius-sm)}
.fam-gallery a:hover img{border-color:var(--amber)}
.fam-gallery figcaption{font-size:.78rem;color:var(--ink-mute);margin-top:6px}
.fam-more{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 0}
.fam-more a{display:inline-flex;align-items:center;min-height:40px;padding:6px 14px;border:1px solid var(--line-strong);border-radius:var(--radius-full);background:var(--surface);color:var(--ink);text-decoration:none;font-size:.875rem}
.fam-more a:hover{border-color:var(--amber);color:var(--amber-dark)}`;

const enMeta = {};
const made = [];
for (const f of FAMILIES) {
  const cat = DATA.categories.find((c) => c.id === f.cat);
  if (!cat) throw new Error(`tool-families: ไม่มีหมวด ${f.cat} (${f.slug})`);
  const groups = mergeGroups(cat.groups);
  const gi = groups.findIndex((g) => g.th === f.group);
  if (gi < 0) throw new Error(`tool-families: ไม่มีกลุ่ม "${f.group}" ในหมวด ${f.cat} (${f.slug})`);
  const g = groups[gi], n = g.items.length;
  if (!g.items.every((x) => x.size && x.pcs) || !g.items.some((x) => x.img)) throw new Error(`tool-families: ${f.slug} ข้อมูลไม่ครบ (ทุกแถวต้องมีขนาดและจำนวนต่อลัง และมีรูปอย่างน้อย 1 รูป)`);
  const catFile = `tools-${f.cat}.html`, catName = CATS[catFile];
  if (!catName) throw new Error(`tool-families: ไม่พบ ${catFile} ใน assets/search/tools-index.json — รัน _gen-tool-pages.mjs ก่อน`);
  const brand = f.brand || "", brandEn = BRAND_EN[brand] ?? brand;
  const file = `tool-${f.slug}.html`, url = `${SITE}/products/${file}`;
  const fams = families(g.items), single = fams.length === 1;
  const first = g.items[0], last = g.items.at(-1);
  const mat = g.mat || uniq(g.items.map((x) => x.mat).filter(Boolean)).join(" / ");
  const base = `${g.th}${brand ? " " + brand : ""}`, baseEn = `${f.name_en}${brandEn ? ", " + brandEn : ""}`;

  /* ---- title / description ---- */
  const title = fit([`${base} ${n} รายการ ราคาส่ง | MTT Hardware`, `${base} ${n} รายการ | MTT Hardware`, `${base} | MTT Hardware`, `${g.th} | MTT Hardware`, g.th], 60);
  const descParts = [`${base} ${n} รายการ`, single ? `ขนาด ${first.size} ถึง ${last.size}` : `${fams.length} แบบ`, mat ? `วัสดุ ${mat}` : "", "พร้อมรหัส ขนาด และจำนวนต่อลัง", "ขายปลีกและขายส่ง", "ส่งทั่วไทย"].filter(Boolean);
  const desc = descParts.reduce((acc, p) => (acc ? acc + " " + p : p).length <= 155 ? (acc ? acc + " " + p : p) : acc, "");
  const enTitle = fit([`${baseEn} | MTT Hardware`, `${f.name_en} | MTT Hardware`, `${f.name_en} | MTT`, f.name_en], 60);
  const enParts = [`${baseEn}: ${n} items${single ? `, ${tr(first.size)} to ${tr(last.size)}` : ` in ${fams.length} types`}.`, "Item numbers, sizes and carton counts for every model.", "Retail and wholesale.", "Shipped nationwide."];
  const enDesc = enParts.reduce((acc, p) => (acc ? acc + " " + p : p).length <= 160 ? (acc ? acc + " " + p : p) : acc, "");
  enMeta[`/products/${file}`] = { title: enTitle, desc: enDesc };

  /* ---- schema ---- */
  const crumbs = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: "หน้าแรก", item: `${SITE}/` },
    { "@type": "ListItem", position: 2, name: "เครื่องมือช่าง", item: `${SITE}/products/tools.html` },
    { "@type": "ListItem", position: 3, name: cat.th, item: `${SITE}/products/${catFile}` },
    { "@type": "ListItem", position: 4, name: g.th, item: url },
  ] };
  const itemList = { "@context": "https://schema.org", "@type": "ItemList", name: base, description: desc, numberOfItems: n,
    itemListElement: g.items.map((x, i) => ({ "@type": "ListItem", position: i + 1, name: `${x.code} ${x.th}${x.size ? " " + x.size : ""}` })) };

  /* ---- สรุปตระกูล ---- */
  const facts = [
    `<li><b ${bi2("มีอะไรบ้าง", "What's in the range")}</b> ${bi(`${n} รายการ${single ? "" : ` ใน ${fams.length} แบบ`}`, `${n} items${single ? "" : ` in ${fams.length} types`}`)}</li>`,
    single ? `<li><b ${bi2("ช่วงขนาด", "Size range")}</b> ${bi(`${first.size} ถึง ${last.size}`, `${tr(first.size)} to ${tr(last.size)}`)}</li>` : "",
    mat ? `<li><b ${bi2("วัสดุ", "Material")}</b> ${bi(mat, tr(mat))}</li>` : "",
    `<li><b ${bi2("การสั่งซื้อ", "Ordering")}</b> ${bi("ขายปลีกและขายส่งยกลัง ราคาแจ้งทาง LINE กดที่รหัสสินค้าในตาราง หรือกด + เพื่อรวมหลายรหัสแล้วส่งขอราคาครั้งเดียว", "Retail and wholesale by the carton. Prices are quoted on LINE: tap an item number in the table, or tap + to collect several and ask once.")}</li>`,
  ].filter(Boolean).join("\n      ");
  const typeRows = single ? "" : `
    <div class="tblwrap" tabindex="0" role="region" aria-label="แบบที่มีในตระกูลนี้" data-th-aria-label="แบบที่มีในตระกูลนี้" data-en-aria-label="Types in this range">
      <table class="tools">
        <thead><tr><th scope="col">${bi("แบบ", "Type")}</th><th scope="col">${bi("จำนวนขนาด", "Sizes")}</th><th scope="col">${bi("ขนาด", "Size")}</th></tr></thead>
        <tbody>
${fams.map((x) => { const a = x.items[0].size, b = x.items.at(-1).size, k = x.items.length;
    return `          <tr><td><b data-th="${esc(x.th)}" data-en="${esc(x.en || x.th)}">${esc(x.th)}</b></td><td>${k}</td>${bi(k > 1 ? `${a} ถึง ${b}` : a, k > 1 ? `${tr(a)} to ${tr(b)}` : tr(a), "td")}</tr>`; }).join("\n")}
        </tbody>
      </table>
    </div>`;

  /* ---- รูป: ไฟล์ที่ไม่ซ้ำกัน สูงสุด 8 รูป ---- */
  const seen = new Set(), shots = [];
  for (const x of g.items) if (x.img && !seen.has(x.img)) { seen.add(x.img); shots.push(x); }
  const gallery = shots.slice(0, 8).map((x) => {
    const altTh = `${x.th}${brand ? " " + brand : ""}`, altEn = `${x.en || x.th}${brandEn ? " " + brandEn : ""}`;
    return `      <figure><a href="../${x.img}" target="_blank" rel="noopener"><img src="../${x.img.replace(".webp", "-sm.webp")}" alt="${esc(altTh)}" data-th-alt="${esc(altTh)}" data-en-alt="${esc(altEn)}" width="320" height="240" loading="lazy"></a><figcaption data-th="${esc(x.th)}" data-en="${esc(x.en || x.th)}">${esc(x.th)}</figcaption></figure>`;
  }).join("\n");

  /* ---- ลิงก์: กลับหมวด + ตระกูลอื่นในหมวด + คู่มือ ---- */
  const after = `\n    <p class="srcline"><a href="${catFile}#g${gi}" data-th="ดูทั้งหมวด${esc(cat.th)} →" data-en="See the whole ${esc(catName.en)} category →">ดูทั้งหมวด${esc(cat.th)} →</a></p>`;
  const sibs = FAMILIES.filter((o) => o.cat === f.cat && o.slug !== f.slug);
  const sibHTML = sibs.length ? `
    <h2 class="sec-h" data-th="ตระกูลอื่นในหมวด${esc(cat.th)}" data-en="Other ranges in ${esc(catName.en)}">ตระกูลอื่นในหมวด${esc(cat.th)}</h2>
    <div class="fam-more">
${sibs.map((o) => `      <a href="tool-${o.slug}.html" data-th="${esc(o.group)}" data-en="${esc(o.name_en)}">${esc(o.group)}</a>`).join("\n")}
    </div>` : "";
  const guideList = (GUIDES[f.cat] || DEFAULT_GUIDES).map((s) => ARTICLE_DATA.articles.find((a) => a.slug === s)).filter(Boolean);
  const guides = guideList.length ? `
    <h2 class="sec-h" id="guides" data-th="คู่มือที่เกี่ยวข้อง" data-en="Related guides">คู่มือที่เกี่ยวข้อง</h2>
    <div class="guide-grid">
${guideCardsHTML("../articles/", guideList)}
    </div>` : "";
  const ask = `สอบถามราคา ${base} รหัส ... จำนวน ...`;

  const html = `${headHTML({ title, desc, kw: uniq([g.th, base, cat.th, ...fams.map((x) => x.th)]).slice(0, 8).join(", "), url, ogTitle: `${base} — ${n} รายการ พร้อมรหัสและขนาด`, ogDesc: desc.slice(0, 110), ogImage: `${SITE}/${shots[0].img}`, ld: [crumbs, itemList], style: STYLE })}
<body>
<div id="site-header"></div>
<main id="main">
<section class="t-hero${brand === "ตรา M.T.T." ? " mtt" : ""}">
  <div class="wrap">
${crumbsHTML(`<a href="tools.html" data-th="เครื่องมือช่าง" data-en="Hand tools">เครื่องมือช่าง</a> › <a href="${catFile}" data-th="${esc(cat.th)}" data-en="${esc(catName.en)}">${esc(cat.th)}</a>`, g.th, f.name_en)}
    <span class="eyebrow" data-th="${esc(cat.th)}" data-en="${esc(catName.en)}">${esc(cat.th)}</span>
    <h1>${bi(g.th, f.name_en)}${brand ? ` ${bi(brand, brandEn)}` : ""}</h1>
    <p class="muted" data-th="${esc(f.use_th)}" data-en="${esc(f.use_en)}">${esc(f.use_th)}</p>
    <div class="trust">
      <span class="badge">${n} ${bi("รายการ", "items")}</span>
      <span class="badge" data-th="ราคาปลีก-ส่ง" data-en="Retail &amp; wholesale">ราคาปลีก-ส่ง</span>
      <span class="badge" data-th="ส่งทั่วไทย" data-en="Nationwide">ส่งทั่วไทย</span>
    </div>
  </div>
</section>

<section style="padding-top:10px">
  <div class="wrap">
    <h2 class="sec-h" data-th="สรุป${esc(g.th)}" data-en="${esc(f.name_en)} at a glance">สรุป${esc(g.th)}</h2>
    <ul class="fam-facts">
      ${facts}
    </ul>${typeRows}

    <h2 class="sec-h" data-th="รูปสินค้า" data-en="Photos">รูปสินค้า</h2>
    <div class="fam-gallery">
${gallery}
    </div>

    <h2 class="sec-h" data-th="รหัส ขนาด และจำนวนต่อลัง" data-en="Item numbers, sizes and carton counts">รหัส ขนาด และจำนวนต่อลัง</h2>
${groupHTML(g, 0, brand, after)}
${sibHTML}
${guides}

${ctaBandHTML("เจอรหัสที่ต้องการแล้ว? กดที่รหัสเพื่อถามราคา", "Found your item number? Tap it to ask price", ask)}
  </div>
</section>
</main>

<div id="site-footer"></div>

${scriptsHTML("tools")}
</body>
</html>
`;
  writeFileSync("products/" + file, bakeChrome(html));
  made.push(`  products/${file}  ${n} รายการ · ${fams.length} แบบ · ${shots.length} รูป (title ${title.length} · desc ${desc.length} · en ${enTitle.length}/${enDesc.length})`);
}
assertTranslated("หน้าตระกูลเครื่องมือ");

function bi2(th, en) { return `data-th="${esc(th)}" data-en="${esc(en)}">${esc(th)}`; }

/* ลบหน้าตระกูลที่ไม่อยู่ในรายการแล้ว */
const keep = new Set(FAMILIES.map((f) => `tool-${f.slug}.html`));
for (const x of readdirSync("products")) if (/^tool-[a-z0-9-]+\.html$/.test(x) && !keep.has(x)) { unlinkSync("products/" + x); console.log("ลบ products/" + x); }

/* title/description อังกฤษ → data/en-meta.json (เขียนเมื่อมีอะไรเปลี่ยนเท่านั้น) */
const EM = "data/en-meta.json", cur = JSON.parse(readFileSync(EM, "utf8"));
const next = Object.fromEntries(Object.entries(cur).filter(([k]) => !/^\/products\/tool-[a-z0-9-]+\.html$/.test(k)));
Object.assign(next, enMeta);
const outJson = JSON.stringify(next, null, 1) + "\n";
if (outJson !== readFileSync(EM, "utf8")) { writeFileSync(EM, outJson); console.log("อัปเดต data/en-meta.json"); }
console.log("สร้างหน้าตระกูลเครื่องมือ " + made.length + " หน้า:\n" + made.join("\n"));
