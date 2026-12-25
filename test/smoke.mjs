/* ============================================================
   Smoke test — โหลดทุกหน้า ตรวจ JS error, ตะกร้า, สลับภาษา,
   จำค่า, overflow แนวนอน (มือถือ), ขนาดไอคอน, toast/CTA
   รันด้วย: npm test
   ============================================================ */
import pw from "playwright";
const { chromium } = pw;
import http from "http";
import { readFileSync, existsSync, statSync, readdirSync } from "fs";
import { execSync } from "child_process";
import { extname, join, resolve } from "path";
import { useLocalFonts } from "./fonts.mjs";

const ROOT = resolve(process.argv[2] || ".");
const MIME = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript",
  ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".mp4": "video/mp4", ".webm": "video/webm", ".xml": "application/xml", ".txt": "text/plain", ".json": "application/json" };
const IGNORE = [/fonts\.g/i, /_vercel/i, /favicon\.ico/i, /net::ERR/i, /Failed to load resource/i];
const ignorable = (t) => IGNORE.some((r) => r.test(t));

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split("?")[0]).replace(/^\/en\/assets\//, "/assets/"); // vercel.json rewrite
  if (p.endsWith("/")) p += "index.html";
  let f = join(ROOT, p);
  if (existsSync(f) && statSync(f).isDirectory()) f = join(f, "index.html"); // /products → products/index.html เหมือน Vercel
  if (existsSync(f) && statSync(f).isFile()) {
    res.writeHead(200, { "Content-Type": MIME[extname(f)] || "text/plain" });
    res.end(readFileSync(f));
  } else { res.writeHead(404); res.end("not found"); }
});
await new Promise((r) => server.listen(0, r));
const port = server.address().port;
const base = "http://localhost:" + port;

const fails = [];
const log = (m) => console.log("  " + m);
// บน GitHub Actions ข้อที่ไม่ผ่านขึ้นเป็น annotation ด้วย (เห็นในหน้า PR/commit โดยไม่ต้องเปิด log)
const GHA = !!process.env.GITHUB_ACTIONS;
const ghaEsc = (m) => String(m).replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
function assert(cond, msg) { if (cond) log("✓ " + msg); else { fails.push(msg); log("✗ " + msg); if (GHA) console.log("::error title=smoke::" + ghaEsc(msg)); } }

process.on("unhandledRejection", (e) => { console.error("\n❌ UNHANDLED: " + (e && e.message || e)); process.exit(1); });

// ตั้ง CHROMIUM_PATH ได้ ถ้าเครื่องมี Chromium อยู่แล้วแต่เวอร์ชันไม่ตรงกับที่ Playwright ดาวน์โหลด
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
// ฟอนต์จริงแบบออฟไลน์ (test/fonts.mjs) — เลย์เอาต์ตรงกับเว็บจริงทุกเครื่อง ไม่ขึ้นกับว่าต่อ Google Fonts ได้ไหม
console.log(useLocalFonts(browser) ? "ฟอนต์: Kanit/Anuphan จาก @fontsource (ออฟไลน์)" : "ฟอนต์: ไม่พบ @fontsource — ใช้ฟอนต์จากเน็ต/ฟอนต์สำรอง");
async function newPage(vp) {
  const page = await browser.newPage(vp ? { viewport: vp } : undefined);
  page.setDefaultNavigationTimeout(30000);      // การโหลดหน้า (cold start ช้าได้)
  page.setDefaultTimeout(10000);                // action (click/fill) — ล้มเร็วถ้า element ไม่โผล่
  const errs = [];
  page.on("pageerror", (e) => errs.push("PAGEERROR: " + e.message));
  page.on("console", (m) => { if (m.type() === "error" && !ignorable(m.text())) errs.push("CONSOLE: " + m.text()); });
  page.__errs = errs;
  return page;
}

const ALL_PAGES = ["/", "/products", "/index.html", "/products/index.html", "/products/tools.html", "/products/tools-holding.html", "/products/tools-automotive.html", "/products/tools-wrenches.html", "/products/tools-electrical.html", "/products/tools-screwdrivers.html", "/products/tools-cutting.html", "/products/tools-cutter.html", "/products/tools-padlock.html", "/products/tools-striking.html", "/products/tools-garden.html", "/products/tools-upholster.html", "/products/tools-measuring.html", "/products/tools-blades.html", "/products/tools-soldering.html", "/products/tools-hydraulic.html", "/products/mtt-brand.html", "/products/safety-pins.html", "/products/safety-pins-wholesale.html", "/products/safety-pins-canvas.html", "/products/safety-pins-running.html", "/products/safety-pins-tags.html", "/products/safety-pins-lion-brand.html", "/products/safety-pins-diaper.html", "/products/safety-pins-laundry.html", "/products/safety-pins-craft.html", "/articles/which-safety-pin-size.html", "/products/safety-pins-000.html", "/products/safety-pins-00.html", "/products/safety-pins-0.html", "/products/safety-pins-1.html", "/products/safety-pins-2.html", "/products/safety-pins-3.html", "/products/safety-pins-4.html", "/products/safety-pins-5.html", "/products/safety-pins-6.html", "/products/safety-pins-7.html", "/products/jet-lighter.html", "/articles/jet-lighter-compact-or-large.html","/articles/jet-lighter-wholesale-margin.html","/articles/which-jet-lighter-brand.html", "/articles/jet-lighter-wont-light.html", "/articles/safety-pins-how-many-boxes.html", "/articles", "/privacy.html", "/404.html"];
/* บทความทุกชิ้นใน data/articles.json ต้องอยู่ในการตรวจด้วย (เดิมรายการมือขาดบทความใหม่) */
for (const a of JSON.parse(readFileSync(join(ROOT, "data/articles.json"), "utf8")).articles) {
  const u = `/articles/${a.slug}.html`; if (!ALL_PAGES.includes(u)) ALL_PAGES.push(u);
}
/* หน้าสินค้ารายตระกูลของเครื่องมือ (data/tool-families.json) */
const TOOL_FAMILIES = JSON.parse(readFileSync(join(ROOT, "data/tool-families.json"), "utf8")).families;
for (const f of TOOL_FAMILIES) ALL_PAGES.push(`/products/tool-${f.slug}.html`);
ALL_PAGES.push("/quote.html", "/wholesale.html");

/* ---- header/footer อยู่ใน HTML ดิบ (บอตที่ไม่รัน JS เห็น) และตรงกับ _chrome.mjs ---- */
console.log("\n[ header/footer ฝังใน HTML ]");
const { bakeChrome, SHOP } = await import(new URL("../_chrome.mjs", import.meta.url));
const count = (s, needle) => s.split(needle).length - 1;
for (const path of ALL_PAGES) {
  const raw = await (await fetch(base + path)).text();
  const ok = count(raw, '<header class="site-header"') === 1 && count(raw, '<footer class="site-footer"') === 1 &&
    count(raw, '<nav class="tabbar"') === 1 && !raw.includes('id="site-header"></div>') && !raw.includes('id="site-footer"></div>');
  assert(ok, path + " HTML ดิบมี header/footer/แถบล่าง อย่างละหนึ่ง");
  assert(bakeChrome(raw) === raw, path + " ตรงกับ _chrome.mjs (ไม่ค้างเวอร์ชันเก่า)");
  assert(raw.includes('href="' + SHOP.LINE_URL + '"') && raw.includes('href="tel:' + SHOP.PHONE_TEL + '"') && !/data-shop="(line-url|phone-tel)" href="#"/.test(raw),
    path + " ลิงก์ LINE/โทร เป็นค่าจริงตั้งแต่ HTML");
}

/* ---- ข้อมูลโครงสร้าง + บทความ (อ่านจาก HTML ดิบ ไม่ต้องเปิดเบราว์เซอร์) ---- */
console.log("\n[ JSON-LD / บทความ ]");
const ARTS = JSON.parse(readFileSync(join(ROOT, "data/articles.json"), "utf8")).articles;
const SITEMAP = readFileSync(join(ROOT, "sitemap.xml"), "utf8");
const untag = (h) => h.replace(/<[^>]+>/g, "").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const ldBlocks = (raw) => [...raw.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
let badLd = [], askHash = [];
for (const path of ALL_PAGES) {
  const raw = await (await fetch(base + path)).text();
  for (const b of ldBlocks(raw)) { try { JSON.parse(b); } catch (e) { badLd.push(path); } }
  if (/<a\b[^>]*data-line-ask="[^"]*"[^>]*href="#"|<a\b[^>]*href="#"[^>]*data-line-ask=/.test(raw)) askHash.push(path);
}
assert(badLd.length === 0, "JSON-LD ทุกบล็อกทุกหน้า parse ได้" + (badLd.length ? " → " + badLd.join(", ") : ""));
assert(askHash.length === 0, "ปุ่ม/ลิงก์ถาม LINE (data-line-ask) มีลิงก์จริงตั้งแต่ HTML ไม่มี href=\"#\"" + (askHash.length ? " → " + askHash.join(", ") : ""));
for (const a of ARTS) {
  const path = "/articles/" + a.slug + ".html", url = "https://mtthardware.com" + path;
  const raw = await (await fetch(base + path)).text();
  const lds = ldBlocks(raw).map((b) => JSON.parse(b));
  const art = lds.find((o) => o["@type"] === "Article"), crumbs = lds.find((o) => o["@type"] === "BreadcrumbList"), faq = lds.find((o) => o["@type"] === "FAQPage");
  const qa = (raw.match(/<div class="qa">([\s\S]*?)<\/div>/) || [])[1] || "";
  const shown = [...qa.matchAll(/<h3\b[^>]*>([\s\S]*?)<\/h3>\s*<p\b[^>]*>([\s\S]*?)<\/p>/g)].map((m) => [untag(m[1]), untag(m[2])]);
  const inLd = faq ? faq.mainEntity.map((q) => [q.name, q.acceptedAnswer.text]) : [];
  assert(shown.length > 0 && JSON.stringify(shown) === JSON.stringify(inLd), `${a.slug}: คำถาม-คำตอบใน FAQPage ตรงกับที่แสดงบนหน้า (${shown.length}/${inLd.length} ข้อ)`);
  const canon = (raw.match(/<link rel="canonical" href="([^"]+)"/) || [])[1], ogUrl = (raw.match(/property="og:url" content="([^"]+)"/) || [])[1];
  assert(canon === url && ogUrl === url && art && art.mainEntityOfPage === url && crumbs && crumbs.itemListElement.at(-1).item === url, `${a.slug}: canonical = og:url = mainEntityOfPage = breadcrumb`);
  const times = [...raw.matchAll(/<time datetime="([^"]+)"/g)].map((m) => m[1]);
  const lastmod = (SITEMAP.match(new RegExp(url.replace(/[.]/g, "\\.") + "</loc>\\s*<lastmod>([^<]+)")) || [])[1];
  assert(art && art.dateModified === a.modified && times.at(-1) === a.modified && lastmod === a.modified, `${a.slug}: วันที่อัปเดตตรงกันทั้งบนหน้า / schema / sitemap (${a.modified})`);
  const title = (raw.match(/<title>([^<]*)<\/title>/) || [])[1] || "";
  const ogImg = (raw.match(/property="og:image" content="([^"]+)"/) || [])[1] || "";
  assert(title.length <= 60 && title.endsWith("| MTT Hardware") && /og:image:width" content="1200"/.test(raw) && /og:image:height" content="630"/.test(raw) && existsSync(join(ROOT, ogImg.replace("https://mtthardware.com/", ""))),
    `${a.slug}: title ≤60 มีชื่อร้าน · รูป OG 1200×630 มีไฟล์จริง`);
}
{
  const raw = await (await fetch(base + "/products/jet-lighter.html")).text();
  const faq = ldBlocks(raw).map((b) => JSON.parse(b)).find((o) => o["@type"] === "FAQPage");
  const ans = (q) => faq.mainEntity.find((x) => x.name === q).acceptedAnswer.text;
  const { SHOP: S } = await import(new URL("../_chrome.mjs", import.meta.url));
  assert(ans("การจัดส่ง") === S.SHIPPING_TH && ans("เลือกสีในกล่องเองได้ไหม") === S.COLORS_TH && ans("ไฟฟู่จุดไม่ติด เปลี่ยนได้ไหม") === S.RETURNS_TH, "หน้าไฟฟู่: คำตอบเรื่องจัดส่ง/เลือกสี/เปลี่ยนสินค้าใน schema ตรงกับ shop-config");
  let mismatch = [];
  for (const path of ["/products/jet-lighter.html", ...ARTS.filter((a) => a.cat === "jet").map((a) => "/articles/" + a.slug + ".html")]) {
    const r = await (await fetch(base + path)).text();
    for (const m of r.matchAll(/data-shop-text="(\w+)" data-th="([^"]*)"/g)) {
      const want = { shipping: S.SHIPPING_TH, colors: S.COLORS_TH, returns: S.RETURNS_TH }[m[1]];
      if (untag(m[2]) !== want) mismatch.push(path + ":" + m[1]);
    }
  }
  assert(mismatch.length === 0, "ข้อความจัดส่ง/เลือกสี/เปลี่ยนสินค้า เหมือนกันทุกหน้า (มาจาก shop-config)" + (mismatch.length ? " → " + mismatch.join(", ") : ""));
}

/* ---- ปิด JS แล้วยังเห็นเมนู/ท้ายเว็บ (เหมือนบอตที่ไม่รัน JS) ---- */
console.log("\n[ ปิด JavaScript ]");
for (const w of [390, 1280]) {
  const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: w, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(base + "/products/tools.html", { waitUntil: "domcontentloaded" });
  const r = await page.evaluate(() => {
    const vis = (q) => { const el = document.querySelector(q); return !!el && el.getBoundingClientRect().height > 0 && getComputedStyle(el).visibility !== "hidden"; };
    return { header: vis(".site-header .brand"), nav: vis(".nav-links"), tab: vis(".tabbar"), foot: document.querySelectorAll(".site-footer a[href]").length };
  });
  assert(r.header && r.foot >= 15 && (w < 901 ? r.tab : r.nav), `ปิด JS @${w}: เห็นโลโก้ ${w < 901 ? "แถบล่าง" : "เมนู"} และลิงก์ท้ายเว็บ ${r.foot} ลิงก์`);
  await ctx.close();
}

/* ---- โหลดได้ ไม่มี JS error ทุกหน้า ---- */
console.log("\n[ โหลดทุกหน้า ]");
for (const path of ALL_PAGES) {
  const page = await newPage();
  await page.goto(base + path, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(180);
  assert(page.__errs.length === 0, path + " ไม่มี JS error" + (page.__errs.length ? " → " + page.__errs.join(" | ") : ""));
  const n = await page.evaluate(() => [".site-header", ".site-footer", ".tabbar", ".skip"].map((q) => document.querySelectorAll(q).length).join(","));
  assert(n === "1,1,1,1", path + " header/footer/แถบล่าง/skip ไม่ซ้ำหลัง JS ทำงาน (" + n + ")");
  await page.close();
}

/* ---- รูปไม่ยืดผิดสัดส่วน (aspect-ratio guard) ---- */
console.log("\n[ รูปไม่ยืดผิดสัดส่วน ]");
for (const [path, w] of [["/products/jet-lighter.html", 1280], ["/products/jet-lighter.html", 390], ["/index.html", 1280], ["/articles/jet-lighter-compact-or-large.html", 390], ["/articles/jet-lighter-wholesale-margin.html", 1280], ["/articles/which-jet-lighter-brand.html", 390]]) {
  const page = await newPage({ width: w, height: 900 });
  await page.goto(base + path, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(400);
  const bad = await page.evaluate(() =>
    [...document.querySelectorAll("img")].map((im) => {
      if (!im.naturalWidth) return null;
      const r = im.getBoundingClientRect();
      if (r.width < 10 || r.height < 10) return null;
      const fit = getComputedStyle(im).objectFit;
      if (fit === "cover" || fit === "contain" || fit === "scale-down") return null; // cover = ตั้งใจ crop, contain = ย่อทั้งรูปไม่บิดสัดส่วน
      const natAR = im.naturalWidth / im.naturalHeight, renAR = r.width / r.height;
      return Math.abs(natAR - renAR) / natAR > 0.02
        ? im.src.split("/").pop() + " " + natAR.toFixed(2) + "→" + renAR.toFixed(2) : null;
    }).filter(Boolean));
  assert(bad.length === 0, `${path} @${w}px ไม่มีรูปยืด${bad.length ? " → " + bad.join(", ") : ""}`);
  await page.close();
}

/* ---- SEO guard: title/description ยาวพอดี SERP + ลำดับหัวข้อไม่ข้ามชั้น ---- */
console.log("\n[ SEO: title/desc/heading ]");
for (const path of ALL_PAGES) {
  const page = await newPage({ width: 1280, height: 900 });
  await page.goto(base + path, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(200);
  const seo = await page.evaluate(() => {
    const t = document.title;
    const d = (document.querySelector("meta[name=description]") || {}).content || "";
    const jumps = [];
    let prev = 0;
    document.querySelectorAll("h1,h2,h3,h4").forEach((h) => {
      const l = +h.tagName[1];
      if (prev && l > prev + 1) jumps.push("h" + prev + "->h" + l);
      prev = l;
    });
    const robots = (document.querySelector("meta[name=robots]") || {}).content || "";
    return { t: t.length, d: d.length, h1: document.querySelectorAll("h1").length, jumps, noindex: /noindex/i.test(robots) };
  });
  // หน้า noindex (เช่น 404) ไม่ขึ้นผลค้นหา จึงไม่ต้องมี title/description ตามเกณฑ์ SERP
  if (!seo.noindex) {
    assert(seo.t > 0 && seo.t <= 62, `${path} title ${seo.t} ตัวอักษร (ต้อง 1-62)`);
    assert(seo.d > 0 && seo.d <= 155, `${path} meta description ${seo.d} ตัวอักษร (ต้อง 1-155)`);
  }
  assert(seo.h1 === 1, `${path} มี h1 เดียว (พบ ${seo.h1})`);
  assert(seo.jumps.length === 0, `${path} ลำดับหัวข้อไม่ข้ามชั้น${seo.jumps.length ? " → " + seo.jumps.join(",") : ""}`);
  await page.close();
}

/* ---- ไม่มี overflow แนวนอน (BUG-1 guard) ----
   เดิมตรวจแค่ 360/390 จึงไม่เคยจับการล้น 102px ของหน้าเข็มกลัดที่ 1024px
   เพิ่ม 768 กับ 1024 ให้ครอบคลุมแท็บเล็ตและโน้ตบุ๊กจอเล็กด้วย */
console.log("\n[ ไม่มี overflow แนวนอน @360/390/768/1024 ]");
for (const w of [360, 390, 768, 1024]) {
  for (const path of ALL_PAGES) {
    const page = await newPage({ width: w, height: 780 });
    await page.goto(base + path, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(180);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(over <= 1, `${path} @${w}px ไม่ล้นแนวนอน (เกิน ${over}px)`);
    await page.close();
  }
}

/* ---- หน้าแรก ---- */
console.log("\n[ index.html ]");
{
  const page = await newPage({ width: 1280, height: 900 });
  await page.goto(base + "/index.html", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(200);
  // นับจาก CATALOG ตรง ๆ — เพิ่มสินค้า/หมวดใหม่แล้วเทสต์ไม่ล้าสมัย
  const nProds = await page.evaluate(() => CATALOG.products.length);
  assert((await page.$$eval("#featGrid .prod", (e) => e.length)) === nProds, `แสดงสินค้าใน hero ครบ ${nProds} กลุ่มตาม catalog`);
  assert((await page.$eval("#featGrid .price:not(.ask)", (e) => e.textContent)).includes("฿"), "ราคาในการ์ดสินค้ามาจาก catalog");
  const iconW = await page.$eval("#why .a svg", (e) => Math.round(e.getBoundingClientRect().width));
  assert(iconW > 0 && iconW < 40, `ไอคอนแถบความมั่นใจขนาดปกติ (${iconW}px, ต้อง < 40)`);
  /* หน้าแรก V3: ส่วนที่ซ้ำกันถูกรวมแล้ว ต้องไม่กลับมา */
  assert(!(await page.$("#catGrid")) && (await page.$$eval(".cta-band", (e) => e.length)) === 0, "หน้าแรกไม่มีหมวดหมู่ซ้ำกับสินค้า และไม่มีแถบ CTA ซ้อนกัน");
  const nGuides = await page.$$eval("#guides .gcard", (e) => e.length);
  const nGuideCats = await page.evaluate(async () => Object.keys((await (await fetch("/data/articles.json")).json()).categories).length);
  assert(nGuides === nGuideCats, `คู่มือหน้าแรกหมวดละ 1 ชิ้น (${nGuides}/${nGuideCats})`);
  assert(await page.$eval("#races a[href$='safety-pins-running.html']", () => true).catch(() => false), "หน้าแรกยังมีทางไปเครื่องคำนวณงานวิ่ง");
  assert((await page.$eval(".hero-cta a[href='/products']", (a) => !!a)), "ปุ่ม 'ดูสินค้าทั้งหมด' ไปหน้า /products");
  await page.click(".lang button[data-lang=en]");
  await page.waitForTimeout(200);
  assert((await page.$eval('.nav-links a[data-nav=home]', (e) => e.textContent)) === "Home", "สลับเป็น EN ได้");
  await page.close();
}

/* ---- ไม่มี flash ภาษา (UP-1): บันทึก EN แล้วเปิดใหม่ ต้องไม่โผล่ TH ค้าง ---- */
console.log("\n[ ไม่มี flash TH→EN ]");
{
  const ctx = await browser.newContext();
  const p1 = await ctx.newPage();
  await p1.goto(base + "/index.html", { waitUntil: "domcontentloaded" });
  await p1.evaluate(() => localStorage.setItem("mtt_lang", "en"));
  await p1.close();
  const p2 = await ctx.newPage();
  await p2.goto(base + "/index.html", { waitUntil: "domcontentloaded" });
  await p2.waitForTimeout(180);
  assert((await p2.$eval(".hero h1", (e) => e.textContent)).includes("jet lighters and safety pins"), "เปิดหน้าใหม่แสดง EN ถูกต้อง (จำภาษาได้)");
  await p2.close();
  await ctx.close();
}

/* ---- หน้ารวมสินค้า ---- */
console.log("\n[ products/index.html ]");
{
  const page = await newPage({ width: 1280, height: 900 });
  await page.goto(base + "/products/index.html", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(200);
  const nAll = await page.evaluate(() => CATALOG.products.length);
  assert((await page.$$eval("#pgrid .prod", (e) => e.length)) === nAll, `แสดงสินค้าทั้งหมด ${nAll} ตาม catalog (ก่อนกรอง)`);
  await page.click('.fchip:has-text("ไฟฟู่")').catch(() => {});
  await page.waitForTimeout(200);
  assert((await page.$$eval("#pgrid .prod", (e) => e.length)) === 1, "กรองหมวดไฟฟู่เหลือ 1");
  await page.close();
}

/* ---- หน้าไฟฟู่: ตะกร้า + ขั้นตอนชำระเงิน + จำค่า + toast ---- */
console.log("\n[ products/jet-lighter.html ]");
{
  const page = await newPage({ width: 1280, height: 900 });
  await page.goto(base + "/products/jet-lighter.html", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(200);
  assert((await page.$eval("#heroFrom", (e) => e.textContent)).includes("฿"), "ราคาเริ่มต้นจาก catalog");
  /* schema อยู่ใน HTML ตรงๆ แล้ว (ไม่ได้สร้างด้วย JS) — ราคาต้องตรงกับ catalog.js เสมอ
     ถ้าแก้ราคาใน catalog.js แต่ลืมแก้ JSON-LD ใน <head> ข้อนี้จะตก */
  {
    const r = await page.evaluate(() => {
      const P = CATALOG.byId("jet-lighter");
      const want = { low: CATALOG.boxMinPerPiece(P), high: CATALOG.unitPriceRange(P).max };
      const blocks = [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent));
      const prod = blocks.filter((b) => b["@type"] === "Product");
      return { want, count: prod.length, got: prod[0] && prod[0].offers,
               types: blocks.map((b) => b["@type"]).sort().join(",") };
    });
    assert(r.count === 1, `Product schema มีก้อนเดียว (พบ ${r.count})`);
    assert(r.got && r.got.lowPrice === r.want.low && r.got.highPrice === r.want.high,
      `ราคาใน schema ตรง catalog.js (schema ${r.got && r.got.lowPrice}–${r.got && r.got.highPrice} · catalog ${r.want.low}–${r.want.high})`);
    assert(/BreadcrumbList/.test(r.types) && /FAQPage/.test(r.types), "มี FAQPage และ BreadcrumbList ใน HTML");
  }
  assert(!!(await page.$('#heroVideo source[src$=".mp4"]')) && !!(await page.$('#heroVideo[poster]')), "คลิป hero มี source mp4 + poster");
  /* ปุ่มหยิบด่วนในตะกร้าว่าง ใช้คลาส .qadd ของหน้านี้เอง — เคยโดน CSS ปุ่ม + ของรายการขอราคา (ชื่อคลาสชนกัน) บีบเหลือวงกลม 32px */
  const quick = await page.$$eval(".qadds .qadd", (e) => e.map((x) => x.getBoundingClientRect().width));
  assert(quick.length >= 2 && quick.every((w) => w > 110), `ปุ่มหยิบด่วนในตะกร้าว่างกว้างพอแสดงข้อความ (${quick.map((w) => Math.round(w)).join(", ")}px)`);
  assert((await page.$$eval("video", (v) => v.every((x) => x.getAttribute("preload") === "none" && !x.hasAttribute("autoplay")))), "คลิปไม่ถูกดึงตอนเปิดหน้า (preload=none ไม่มี autoplay ใน HTML)");
  assert((await page.$$eval(".pcard .save", (e) => e.length)) >= 2, "มี badge ประหยัด % อย่างน้อย 2");
  await page.click(".add");
  await page.waitForTimeout(180);
  assert((await page.$eval("#cartAmt", (e) => e.textContent)) === "฿59", "เพิ่มลงตะกร้า ยอด ฿59");
  assert((await page.$$eval(".pay .paysteps li", (e) => e.length)) === 3, "มีขั้นตอนสั่งซื้อ/ชำระเงิน 3 ขั้น");
  assert((await page.$eval("#cartBadge", (e) => e.textContent)) === "1", "badge ตะกร้า = 1");
  assert(await page.$eval("#orderForm", (e) => getComputedStyle(e).display !== "none"), "ฟอร์มที่อยู่แสดงเมื่อมีของ");
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForTimeout(200);
  assert((await page.$eval("#cartAmt", (e) => e.textContent)) === "฿59", "ตะกร้าจำค่าไว้หลัง reload");
  await page.close();
}

/* ---- ฟอร์มที่อยู่จำค่า (UF-4) ---- */
console.log("\n[ ฟอร์มที่อยู่จำค่า ]");
{
  const page = await newPage({ width: 1280, height: 900 });
  await page.goto(base + "/products/jet-lighter.html", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(200);
  await page.click(".add"); // ต้องมีของในตะกร้าก่อน ฟอร์มถึงจะแสดง
  await page.waitForTimeout(150);
  await page.fill("#ofName", "คุณทดสอบ");
  await page.waitForTimeout(100);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForTimeout(200);
  assert((await page.$eval("#ofName", (e) => e.value)) === "คุณทดสอบ", "ชื่อในฟอร์มจำค่าไว้หลัง reload");
  await page.close();
}

/* ---- นับ funnel การสั่งซื้อ (Vercel Analytics custom events) ---- */
console.log("\n[ event หยิบลงตะกร้า / ส่งออเดอร์ ]");
{
  const page = await newPage({ width: 1280, height: 900 });
  await page.addInitScript(() => { window.__ev = []; window.va = (t, d) => window.__ev.push(d); window.open = () => null; });
  await page.goto(base + "/products/jet-lighter.html", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(200);
  await page.click(".add"); await page.click(".add");
  await page.waitForTimeout(150);
  await page.fill("#ofName", "คุณทดสอบ"); await page.fill("#ofPhone", "0812345678"); await page.fill("#ofAddr", "บางรัก กรุงเทพฯ");
  await page.click("#lineOrder");
  await page.waitForTimeout(150);
  const ev = await page.evaluate(() => window.__ev);
  const sent = ev.find((e) => e.name === "order_sent");
  assert(ev.filter((e) => e.name === "add_to_cart").length === 2, "หยิบลงตะกร้า 2 ครั้ง → event add_to_cart 2 ครั้ง");
  assert(sent && sent.pieces === 2 && sent.lines === 1 && sent.value === 118, `ส่งออเดอร์ → event order_sent จำนวน/ยอดถูก (${JSON.stringify(sent)})`);
  assert(ev.some((e) => e.name === "line_click"), "ปุ่มส่งออเดอร์ยังนับเป็น line_click ด้วย");
  await page.close();
}

/* ---- สรุปออเดอร์ EN (UF-4) ---- */
console.log("\n[ สรุปออเดอร์ EN ]");
{
  const page = await newPage({ width: 1280, height: 900 });
  await page.goto(base + "/products/jet-lighter.html", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(200);
  await page.click(".lang button[data-lang=en]");
  await page.waitForTimeout(200);
  await page.click(".add");
  await page.waitForTimeout(150);
  const txt = await page.evaluate(() => buildOrderText());
  assert(txt.split("\n")[0].includes("MTT Hardware order"), "หัวออเดอร์ EN ถูกต้อง");
  assert(/Large 1 pc/.test(txt), "รายการ EN ถูกต้อง");
  await page.close();
}

/* ---- toast ไม่บังแถบสั่งซื้อมือถือ (BUG-3 guard) ---- */
console.log("\n[ toast ไม่ทับ CTA มือถือ ]");
{
  const page = await newPage({ width: 390, height: 844 });
  await page.goto(base + "/products/jet-lighter.html", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(200);
  await page.click(".add");
  await page.waitForTimeout(200);
  const m = await page.evaluate(() => {
    const t = document.querySelector(".toast").getBoundingClientRect();
    const c = document.querySelector(".mobile-cta").getBoundingClientRect();
    return !(t.bottom < c.top || t.top > c.bottom);
  });
  assert(m === false, "toast ไม่ทับแถบ CTA");
  await page.close();
}

/* ตารางเครื่องมือ: ชื่อสินค้าพิมพ์ครั้งเดียวต่อตระกูล แต่ช่องค้นหาต้องยังหาเจอทุกแถว
   และถ้าแถวหัวตระกูลโดนซ่อน ชื่อต้องถูกยกมาให้แถวแรกที่ยังโชว์ ไม่งั้นตารางจะไร้ชื่อ */
console.log("\n[ ตารางแบบจัดตระกูล + ช่องค้นหา ]");
{
  const page = await browser.newPage();
  await page.goto(base + "/products/tools-wrenches.html", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(500);
  const visible = () => page.$$eval("table.tools tbody tr", (rs) => rs.filter((r) => !r.hidden).length);
  const leadNamed = () => page.$$eval("table.tools tbody tr", (rs) => { const v = rs.filter((r) => !r.hidden); return v.length ? !!v[0].querySelector(".nmtxt b") : false; });

  const all = await visible();
  assert(all === 179, "โชว์ครบทุกแถวตอนยังไม่ค้นหา");
  const named = await page.$$eval("table.tools tbody tr", (rs) => rs.filter((r) => r.querySelector(".nmtxt b")).length);
  assert(named < all, "ชื่อสินค้าไม่ได้พิมพ์ซ้ำทุกแถว (" + named + " จาก " + all + ")");
  assert((await page.$$eval("table.tools tbody tr", (rs) => rs.filter((r) => r.dataset.nth).length)) === all, "ทุกแถวมี data-nth ไว้ให้ค้นหา");

  await page.fill("#findInput", "ลูกบล็อกสั้น");
  await page.waitForTimeout(300);
  assert((await visible()) >= 11, "ค้นชื่อตระกูลแล้วเจอแถวลูกที่ไม่ได้พิมพ์ชื่อด้วย");
  assert(await leadNamed(), "แถวแรกที่โชว์มีชื่อกำกับ");

  await page.fill("#findInput", "WS005L");
  await page.waitForTimeout(300);
  assert((await visible()) === 1, "ค้นรหัสเจาะจงเจอแถวเดียว");
  assert(await leadNamed(), "แถวลูกที่ถูกค้นเจอได้ชื่อตระกูลคืนมา");

  await page.fill("#findInput", "");
  await page.waitForTimeout(300);
  assert((await visible()) === all, "ล้างคำค้นแล้วกลับมาครบ");
  assert((await page.$$eval("table.tools tbody tr", (rs) => rs.filter((r) => r.querySelector(".nmtxt b")).length)) === named, "ล้างคำค้นแล้วชื่อกลับไปพิมพ์ครั้งเดียวเท่าเดิม");
  await page.close();
}

/* ---- เข็มกลัด: เนื้อหาเฉพาะเบอร์ รูปในหน้าตามการใช้งาน และลิงก์ภายในของกลุ่ม ---- */
console.log("\n[ เข็มกลัด: เนื้อหาเฉพาะเบอร์ + รูป + ลิงก์ภายใน ]");
{
  const rd = (f) => readFileSync(join(ROOT, f), "utf8");
  const PINS = JSON.parse(rd("data/pins.json")).sizes, by = Object.fromEntries(PINS.map((p) => [p.no, p]));
  /* ตัวเลขที่ข้อความ fit/swap อ้างถึงเบอร์อื่น ต้องตรงกับข้อมูลของเบอร์นั้น (กันแก้ pins.json แล้วข้อความค้างเลขเก่า) */
  const wrong = [];
  for (const p of PINS) {
    for (const m of (p.fit_th + " " + p.swap_th).matchAll(/เบอร์ (\d+) \((\d+) มม\.(?: ลวด ([\d.]+) มม\.)?\)/g)) {
      const q = by[m[1]]; if (!q || q.mm !== Number(m[2]) || (m[3] && q.wire !== m[3])) wrong.push(`${p.no}: ${m[0]}`);
    }
    for (const m of (p.fit_en + " " + p.swap_en).matchAll(/size (\d+) \((\d+) mm(?:, ([\d.]+) mm wire)?\)/g)) {
      const q = by[m[1]]; if (!q || q.mm !== Number(m[2]) || (m[3] && q.wire !== m[3])) wrong.push(`${p.no} EN: ${m[0]}`);
    }
    for (const m of p.swap_th.matchAll(/เบอร์ (\d+)[^เ]*?กล่องละ ([\d,]+) ตัว/g)) {
      const q = by[m[1]]; if (!q || q.pack.min !== Number(m[2].replace(/,/g, ""))) wrong.push(`${p.no}: ${m[0]}`);
    }
  }
  assert(PINS.every((p) => p.ref_mm > 0 && p.ref_th && p.ref_en && p.fit_th && p.fit_en && p.swap_th && p.swap_en) && !wrong.length,
    "ทุกเบอร์มีข้อความเทียบขนาด/ผ้าที่เหมาะ/เลือกเบอร์ข้างเคียง และตัวเลขที่อ้างเบอร์อื่นตรงกับ pins.json" + (wrong.length ? " → " + wrong.slice(0, 4).join(" | ") : ""));
  const noBlock = PINS.filter((p) => { const h = rd(`products/safety-pins-${p.no}.html`); return !(h.includes('class="reflen"') && h.includes(p.fit_th.slice(0, 30)) && h.includes('id="read-next"')); }).map((p) => p.no);
  assert(!noBlock.length, "หน้าเบอร์ทั้ง 10 หน้ามีแถบเทียบความยาว เนื้อหาเฉพาะเบอร์ และบล็อกอ่านต่อ" + (noBlock.length ? " → " + noBlock.join(", ") : ""));
  const mainOf = (f) => rd(f).replace(/<!--chrome:header-->[\s\S]*?<!--\/chrome:header-->|<!--chrome:footer-->[\s\S]*?<!--\/chrome:footer-->/g, "");
  const USE = ["running", "tags", "diaper", "canvas", "laundry", "craft"].map((n) => `safety-pins-${n}.html`);
  const noImg = [...USE, "safety-pins-wholesale.html", "safety-pins-lion-brand.html"].filter((f) => !/<img\b[^>]*assets\/img\/products\/[^"]+\.webp/.test(mainOf("products/" + f)));
  assert(!noImg.length, "หน้าเข็มกลัดตามการใช้งาน หน้าขายส่ง และหน้าตราสิงโต มีรูปสินค้าทุกหน้า" + (noImg.length ? " → " + noImg.join(", ") : ""));
  const lonely = USE.flatMap((f) => USE.filter((g) => g !== f && !mainOf("products/" + f).includes(`href="${g}"`)).map((g) => `${f}→${g}`));
  assert(!lonely.length, "หน้าเข็มกลัดตามการใช้งานลิงก์หากันครบ" + (lonely.length ? " → " + lonely.slice(0, 4).join(", ") : ""));
  const pinPages = readdirSync(join(ROOT, "products")).filter((f) => /^safety-pins.*\.html$/.test(f));
  const few = ["which-safety-pin-size", "safety-pins-how-many-boxes", "how-to-pin-race-bib", "race-kit-bib-pickup-checklist", "lion-pins-direct-or-reseller"]
    .map((a) => [a, pinPages.filter((f) => mainOf("products/" + f).includes(`articles/${a}.html`)).length]).filter(([a, n]) => n < 2);
  assert(!few.length, "บทความเข็มกลัดทุกชิ้นมีหน้าเข็มกลัดลิงก์เข้าอย่างน้อย 2 หน้า" + (few.length ? " → " + few.map((x) => x.join(":")).join(", ") : ""));
  /* ตัวเลขที่พิมพ์ตายตัวในหน้างานฝีมือ หน้าซักรีด และบทความตารางขนาด ต้องตรง pins.json */
  const craft = rd("products/safety-pins-craft.html"), chart = rd("articles/safety-pin-size-chart-printable.html"), laundry = rd("products/safety-pins-laundry.html");
  const stale = PINS.filter((p) => !craft.includes(`<td data-th="เบอร์ ${p.no}" data-en="Size ${p.no}">เบอร์ ${p.no}</td><td data-th="${p.mm} มม." data-en="${p.mm} mm">${p.mm} มม.</td><td data-th="${p.wire} มม."`)
    || !chart.includes(`${p.mm} มม. (${p.cm} ซม.)`) || !new RegExp(`<rect x="[\\d.]+" y="[\\d.]+" width="[\\d.]+" height="${p.mm}\\.0"`).test(chart)).map((p) => p.no);
  assert(!stale.length && laundry.includes(`กล่องละ ${by["0"].pack.min} ตัว`) && by["0"].pack.min === by["1"].pack.min,
    "หน้างานฝีมือ หน้าซักรีด และตารางขนาดเท่าของจริง ใช้ตัวเลขตรง pins.json ทุกเบอร์" + (stale.length ? " → " + stale.join(", ") : ""));
  assert(/<svg class="chart"[^>]*width="[\d.]+mm"[^>]*viewBox="0 0 ([\d.]+) /.test(chart) && chart.match(/<svg class="chart"[^>]*width="([\d.]+)mm"[^>]*viewBox="0 0 ([\d.]+) /).slice(1, 3).every((v, k, a) => v === a[0]) && chart.includes('x1="4" y1="109" x2="54"'),
    "ตารางขนาดเท่าของจริง: SVG 1 หน่วย = 1 มม. และมีเส้นตรวจสอบยาว 50 มม.");
  const page = await newPage({ width: 390, height: 844 });
  await page.goto(base + "/products/safety-pins-2.html", { waitUntil: "domcontentloaded" });
  const bars = await page.$$eval(".reflen .bar", (b) => b.map((x) => x.getBoundingClientRect().width));
  assert(bars.length === 2 && bars[0] > 0 && Math.abs(bars[0] / bars[1] - 38 / 40) < 0.02, `แถบเทียบความยาวเบอร์ 2 วาดตามสัดส่วนจริง 38:40 (${bars.map((x) => Math.round(x)).join(":")})`);
  assert((await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)), "หน้าเบอร์บนมือถือไม่ล้นจอแนวนอน");
  await page.close();
}

/* ---- หน้าสินค้ารายตระกูลของเครื่องมือ (products/tool-*.html) ---- */
console.log("\n[ หน้าตระกูลเครื่องมือ ]");
{
  const LIB = await import(new URL("../_gen-lib.mjs", import.meta.url));
  const rd = (f) => readFileSync(join(ROOT, f), "utf8");
  const onDisk = readdirSync(join(ROOT, "products")).filter((f) => /^tool-[a-z0-9-]+\.html$/.test(f)).sort();
  const want = TOOL_FAMILIES.map((f) => `tool-${f.slug}.html`).sort();
  assert(want.length >= 20 && JSON.stringify(onDisk) === JSON.stringify(want), `หน้าตระกูลบนดิสก์ตรงกับ data/tool-families.json (${onDisk.length}/${want.length} หน้า)`);
  const bad = [];
  for (const f of TOOL_FAMILIES) {
    const cat = LIB.DATA.categories.find((c) => c.id === f.cat), groups = cat ? LIB.mergeGroups(cat.groups) : [], gi = groups.findIndex((g) => g.th === f.group), g = groups[gi];
    if (!g) { bad.push(f.slug + ": ไม่พบกลุ่มในข้อมูล"); continue; }
    const h = rd(`products/tool-${f.slug}.html`), catPage = rd(`products/tools-${f.cat}.html`);
    const rows = (h.match(/<tr[^>]*data-fam=/g) || []).length;
    if (rows !== g.items.length) bad.push(`${f.slug}: ตาราง ${rows} แถว ข้อมูล ${g.items.length}`);
    if (!g.items.every((x) => h.includes(`>${x.code.replace(/&/g, "&amp;")}</a>`))) bad.push(f.slug + ": รหัสในตารางไม่ครบ");
    if (!h.includes(`href="tools-${f.cat}.html#g${gi}"`)) bad.push(f.slug + ": ไม่มีลิงก์กลับหมวดที่ถูกกลุ่ม");
    if (!catPage.includes(`href="tool-${f.slug}.html"`)) bad.push(f.slug + ": หน้าหมวดไม่ลิงก์มา");
    if (!h.includes(`<link rel="canonical" href="https://mtthardware.com/products/tool-${f.slug}.html">`) || !h.includes(`hreflang="en" href="https://mtthardware.com/en/products/tool-${f.slug}.html"`) || !existsSync(join(ROOT, "en/products", `tool-${f.slug}.html`))) bad.push(f.slug + ": canonical/hreflang/หน้าอังกฤษ");
    if (/"offers"/.test(h)) bad.push(f.slug + ": มี offers ทั้งที่ไม่มีราคา");
    if (!f.brand && /WYNNTOOLS|ตรา M\.T\.T\./.test((h.match(/<h1>[\s\S]*?<\/h1>/) || [""])[0])) bad.push(f.slug + ": h1 ใส่ตราที่ไม่ได้ระบุ");
  }
  assert(!bad.length, "หน้าตระกูลทุกหน้า: แถวและรหัสครบตามข้อมูล ลิงก์กับหน้าหมวดสองทาง มีฉบับอังกฤษ ไม่มีราคาปลอม" + (bad.length ? " → " + bad.slice(0, 4).join(" | ") : ""));
  const titles = TOOL_FAMILIES.map((f) => (rd(`products/tool-${f.slug}.html`).match(/<title>([^<]*)/) || [])[1]);
  assert(new Set(titles).size === titles.length && titles.every((t) => t && t.length <= 60), "หน้าตระกูลมี title ไม่ซ้ำกันและยาวไม่เกิน 60 ตัวอักษร");
  const page = await newPage({ width: 390, height: 844 });
  await page.goto(base + "/products/tool-adjustable-wrenches.html", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(300);
  await page.locator(".ql-add").first().click();
  assert(!(await page.locator(".qbar").isHidden()) && (await page.getAttribute("table.tools td.code a", "href")).startsWith("https://line.me/R/oaMessage/"), "หน้าตระกูล: กดรหัสถามราคาทาง LINE ได้ และเพิ่มเข้ารายการขอราคาได้");
  await page.click(".qtoggle"); await page.click(".qclear");
  assert((await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)), "หน้าตระกูลบนมือถือไม่ล้นจอแนวนอน");
  await page.close();
}

/* ---- ค้นหาเครื่องมือข้ามหมวด + รายการขอราคาหลายรหัส ---- */
console.log("\n[ ค้นหาข้ามหมวด + รายการขอราคา ]");
{
  const idx = JSON.parse(readFileSync(join(ROOT, "assets/search/tools-index.json"), "utf8"));
  const total = JSON.parse(readFileSync(join(ROOT, "data/wynn-tools.json"), "utf8")).categories.reduce((n, c) => n + c.groups.reduce((m, g) => m + g.items.length, 0), 0);
  assert(idx.items.length === total && idx.cats.every((c) => existsSync(join(ROOT, "products", c[0]))), `ดัชนีค้นหามีครบทุกรายการ (${idx.items.length}/${total}) และชี้หน้าหมวดที่มีจริง`);
  /* .vercelignore ใช้รูปแบบ gitignore: "data/" ตัดโฟลเดอร์ชื่อ data ทุกระดับ (เคยทำดัชนีใน assets/data/ หายจากเว็บจริง) */
  const ignored = readFileSync(join(ROOT, ".vercelignore"), "utf8").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#") && l.endsWith("/")).map((l) => l.slice(0, -1));
  const fetched = ["assets/js/tools-search.js", "assets/js/layout.js"].flatMap((f) => [...readFileSync(join(ROOT, f), "utf8").matchAll(/fetch\("(\/[^"]+)"\)/g)].map((m) => m[1]));
  const badFetch = fetched.filter((u) => !existsSync(join(ROOT, u)) || u.split("/").some((seg) => ignored.includes(seg)));
  assert(fetched.length >= 3 && !badFetch.length, `ไฟล์ข้อมูลที่หน้าเว็บ fetch (${[...new Set(fetched)].join(", ")}) มีจริงและไม่โดน .vercelignore ตัดออก` + (badFetch.length ? " → " + badFetch.join(", ") : ""));
  /* แคตตาล็อก PDF: ทุกหมวดมีไฟล์ และสร้างจากข้อมูลชุดปัจจุบัน (แฮชใน manifest ตรงกับ data/wynn-tools.json) */
  {
    const CAT = await import(new URL("../_gen-catalog-pdf.mjs", import.meta.url));
    const MF = JSON.parse(readFileSync(join(ROOT, "assets/catalog/manifest.json"), "utf8"));
    const cats = JSON.parse(readFileSync(join(ROOT, "data/wynn-tools.json"), "utf8")).categories.filter((c) => existsSync(join(ROOT, "products", `tools-${c.id}.html`)));
    const stalePdf = cats.filter((c) => !MF[c.id] || MF[c.id].hash !== CAT.catHash(c) || !existsSync(join(ROOT, "assets/catalog", MF[c.id].file)) || statSync(join(ROOT, "assets/catalog", MF[c.id].file)).size < 20000).map((c) => c.id);
    assert(cats.length === 15 && !stalePdf.length, "แคตตาล็อก PDF ครบ 15 หมวดและตรงกับข้อมูลล่าสุด" + (stalePdf.length ? " → " + stalePdf.join(", ") + " · รัน npm run catalog แล้ว npm run gen" : ""));
    const noLink = cats.filter((c) => !readFileSync(join(ROOT, "products", `tools-${c.id}.html`), "utf8").includes(`assets/catalog/${MF[c.id] && MF[c.id].file}"`)).map((c) => c.id);
    assert(!noLink.length && (readFileSync(join(ROOT, "products/tools.html"), "utf8").match(/assets\/catalog\/mtt-[a-z]+\.pdf/g) || []).length === 15, "หน้าหมวดและหน้ารวมเครื่องมือมีลิงก์ดาวน์โหลด PDF ครบ" + (noLink.length ? " → " + noLink.join(", ") : ""));
  }
  const page = await newPage({ width: 390, height: 844 });
  await page.goto(base + "/products/tools.html", { waitUntil: "domcontentloaded" });
  await page.fill("#allFind", "WS005L");
  await page.waitForSelector("#allFindOut li a");
  const href = await page.getAttribute("#allFindOut li a", "href");
  assert((await page.$$eval("#allFindOut li", (e) => e.length)) === 1 && /^\/products\/tools-[a-z]+\.html\?q=WS005L$/.test(href), "ค้นรหัสจากหน้ารวมเจอ 1 รายการ และลิงก์ไปหน้าหมวดพร้อม ?q= (" + href + ")");
  await page.goto(base + href, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(400);
  const vis = () => page.$$eval("table.tools tbody tr", (rs) => rs.filter((r) => !r.hidden).length);
  assert((await vis()) === 1 && (await page.inputValue("#findInput")) === "WS005L", "เปิดหน้าหมวดด้วย ?q= แล้วกรองเหลือแถวที่ค้น");
  await page.fill("#findInput", "ไม่มีสินค้านี้แน่");
  await page.waitForTimeout(300);
  assert((await page.getAttribute("#findHit a", "href")).startsWith("tools.html?q="), "ค้นไม่เจอในหมวด มีลิงก์ไปค้นทุกหมวด");
  await page.fill("#findInput", "");
  await page.waitForTimeout(300);
  assert(await page.locator(".qbar").isHidden(), "ยังไม่เลือกสินค้า แถบรายการขอราคาไม่ขึ้น");
  await page.locator(".ql-add").nth(0).click();
  await page.locator(".ql-add").nth(2).click();
  const codes = await page.$$eval(".ql-add", (b) => [b[0].dataset.code, b[2].dataset.code]);
  await page.click(".qtoggle");
  await page.locator(".qpanel input").first().fill("24");
  await page.locator(".qpanel input").first().dispatchEvent("change");
  const msg = decodeURIComponent(await page.getAttribute(".qsend", "href"));
  assert(msg.startsWith("https://line.me/R/oaMessage/") && msg.includes("ขอราคาสินค้า 2 รายการ") && msg.includes("1. " + codes[0]) && msg.includes(" x 24") && msg.includes("2. " + codes[1]),
    "เลือก 2 รหัส ใส่จำนวน แล้วลิงก์ LINE มีครบทั้งสองรหัสและจำนวน");
  assert((await page.getAttribute(".ql-add >> nth=0", "aria-pressed")) === "true", "ปุ่ม + ของรหัสที่เลือกแสดงสถานะเลือกแล้ว");
  await page.goto(base + "/products/tools-padlock.html", { waitUntil: "domcontentloaded" });
  assert(/2/.test(await page.textContent(".qtoggle")), "รายการขอราคาตามไปหน้าหมวดอื่น");
  await page.click(".qtoggle");
  await page.click(".qclear");
  assert(await page.locator(".qbar").isHidden(), "ล้างรายการแล้วแถบหาย");
  await page.close();
}

/* ---- รายการขอราคารวมเข็มกลัด + ใบขอราคา (/quote.html) + ค้นหาทั้งเว็บ ---- */
console.log("\n[ ใบขอราคา + ค้นหาทั้งเว็บ ]");
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const perr = []; page.on("pageerror", (e) => perr.push(e.message));
  await page.goto(base + "/quote.html", { waitUntil: "domcontentloaded" });
  assert(await page.locator("#qsEmpty").isVisible() && await page.locator("#qsSheet").isHidden(), "ใบขอราคา: ยังไม่มีรายการ แสดงข้อความแนะนำ ไม่แสดงตารางเปล่า");
  await page.goto(base + "/products/safety-pins-2.html", { waitUntil: "domcontentloaded" });
  await page.click("[data-quote-add]");
  assert((await page.getAttribute("[data-quote-add]", "aria-pressed")) === "true" && /1/.test(await page.textContent(".qtoggle")), "หน้าเบอร์เข็มกลัด: กดเพิ่มในรายการขอราคาได้ และแถบรายการขึ้น");
  await page.goto(base + "/products/tools-wrenches.html", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(300);
  await page.locator(".ql-add").nth(1).click();
  await page.goto(base + "/quote.html", { waitUntil: "domcontentloaded" });
  await page.locator("#qsBody input").first().fill("7");
  await page.locator("#qsBody input").first().dispatchEvent("change");
  await page.fill("#qsName", "ร้านทดสอบ");
  const qmsg = decodeURIComponent(await page.getAttribute("#qsLine", "href"));
  assert((await page.locator("#qsBody tr").count()) === 2 && qmsg.includes("ขอราคาสินค้า 2 รายการ") && qmsg.includes("เข็มกลัดเบอร์ 2") && qmsg.includes("x 7 กล่อง") && qmsg.includes("จาก: ร้านทดสอบ"),
    "ใบขอราคา: รวมเข็มกลัดกับเครื่องมือในใบเดียว แก้จำนวนได้ และข้อความ LINE มีครบพร้อมชื่อผู้ขอ");
  assert((await page.locator(".qbar").count()) === 0 && (await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)), "ใบขอราคา: ไม่มีแถบลอยซ้อน และไม่ล้นจอมือถือ");
  await page.emulateMedia({ media: "print" });
  const printed = await page.evaluate(() => ({ header: getComputedStyle(document.querySelector(".site-header")).display, acts: getComputedStyle(document.getElementById("qsActs")).display, blank: getComputedStyle(document.querySelector("table.qs-t th.blank")).display }));
  assert(printed.header === "none" && printed.acts === "none" && printed.blank !== "none", "ใบขอราคา: ตอนพิมพ์ซ่อนเมนูและปุ่ม เหลือใบขอราคาพร้อมช่องราคาว่าง");
  await page.emulateMedia({ media: "screen" });
  await page.click("#qsClear");
  assert(await page.locator("#qsEmpty").isVisible(), "ใบขอราคา: ล้างรายการแล้วกลับเป็นหน้าว่าง");
  /* ค้นหาทั้งเว็บ: มือถือเปิดจากแท็บล่าง (ปุ่มบน header ซ่อน) */
  await page.goto(base + "/", { waitUntil: "domcontentloaded" });
  assert(await page.locator("#siteSearchBtn").isHidden() && await page.locator("#tabSearchBtn").isVisible() && (await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)), "มือถือ: ปุ่มค้นหาอยู่ในแถบล่าง header ไม่ล้นจอ");
  await page.click("#tabSearchBtn");
  await page.fill("#siteSearchInput", "เข็มกลัดเป็นสนิม");
  await page.waitForSelector(".ssearch-out li a");
  assert((await page.getAttribute(".ssearch-out li a", "href")) === "/articles/safety-pin-rust-care.html", "ค้นหาทั้งเว็บ: พิมพ์เรื่องที่อยากอ่านแล้วเจอบทความ");
  await page.fill("#siteSearchInput", "WS005L");
  await page.waitForFunction(() => { const a = document.querySelector(".ssearch-out li a"); return a && a.getAttribute("href").includes("q=WS005L"); });
  assert(/^\/products\/tools-wrenches\.html\?q=WS005L$/.test(await page.getAttribute(".ssearch-out li a", "href")), "ค้นหาทั้งเว็บ: พิมพ์รหัสแล้วได้ลิงก์ไปหน้าหมวดพร้อม ?q=");
  await page.keyboard.press("Escape");
  assert(await page.locator(".ssearch").isHidden() && (await page.evaluate(() => document.activeElement.id)) === "tabSearchBtn", "ค้นหาทั้งเว็บ: กด Esc ปิดและโฟกัสกลับที่ปุ่ม");
  await ctx.close();
  const d = await newPage({ width: 1280, height: 900 });
  await d.goto(base + "/en/products/tools.html", { waitUntil: "domcontentloaded" });
  await d.click("#siteSearchBtn");
  await d.fill("#siteSearchInput", "safety pin");
  await d.waitForSelector(".ssearch-out li a");
  const enHref = await d.getAttribute(".ssearch-out li a", "href");
  assert(enHref.startsWith("/en/") && /result/.test(await d.textContent(".ssearch-hit")), "ค้นหาทั้งเว็บ: หน้าอังกฤษได้ผลลัพธ์และลิงก์ไปหน้า /en (" + enHref + ")");
  await d.close();
  assert(!perr.length, "ใบขอราคาและค้นหา: ไม่มี JS error" + (perr.length ? " → " + perr[0] : ""));
  const SI = JSON.parse(readFileSync(join(ROOT, "assets/search/site-index.json"), "utf8"));
  const thPages = [...SITEMAP.matchAll(/<loc>https:\/\/mtthardware\.com(\/[^<]*)<\/loc>/g)].map((m) => m[1]).filter((u) => !u.startsWith("/en") && u !== "/privacy.html");
  assert(SI.length === thPages.length && thPages.every((u) => SI.some((r) => r[0] === u)), `ดัชนีค้นหาทั้งเว็บมีครบทุกหน้าไทยใน sitemap (${SI.length}/${thPages.length})`);
}

/* ---- ไฟล์สินค้า Google Merchant: มีเฉพาะสินค้าที่มีราคาจริง ---- */
{
  const MF = await import(new URL("../_gen-merchant-feed.mjs", import.meta.url));
  const pinsData = JSON.parse(readFileSync(join(ROOT, "data/pins.json"), "utf8")).sizes;
  const feed = existsSync(join(ROOT, "merchant-feed.xml")) ? readFileSync(join(ROOT, "merchant-feed.xml"), "utf8") : "";
  const priced = pinsData.filter((p) => p.price && typeof p.price.box === "number").length;
  const pinItems = (feed.match(/<g:id>PIN-/g) || []).length;
  const prices = [...feed.matchAll(/<g:price>([\d.]+) THB<\/g:price>/g)].map((m) => +m[1]);
  const imgs = [...feed.matchAll(/<g:image_link>https:\/\/mtthardware\.com\/([^<]+)<\/g:image_link>/g)].map((m) => m[1]);
  assert(pinItems === priced && prices.length === (feed.match(/<item>/g) || []).length && prices.every((n) => n > 0) && imgs.every((f) => existsSync(join(ROOT, f))),
    `merchant-feed.xml: ${prices.length} รายการ ทุกรายการมีราคาและรูปจริง เข็มกลัดเข้าไฟล์เท่าจำนวนเบอร์ที่มีราคา (${pinItems}/${priced})`);
  const fake = MF.feedItems([], [{ no: "2", mm: 38, wire: "0.90", pack: { min: 864, max: 864 }, price: { box: 123 } }, { no: "3", mm: 46, wire: "1.0", pack: { min: 576, max: 576 }, price: { box: null } }]);
  assert(fake.length === 1 && fake[0].id === "PIN-2" && fake[0].price === 123 && /safety-pins-2\.html$/.test(fake[0].link) && MF.feedXML(fake).includes("<g:price>123.00 THB</g:price>"),
    "merchant feed: เบอร์ที่ใส่ราคาแล้วเข้าไฟล์ เบอร์ที่ราคายังว่างไม่เข้า (ทดสอบด้วยข้อมูลสมมุติ)");
}

/* ---- หน้าเข็มกลัดหลัก: มือถือไม่โหลดรูปตารางแนวนอนที่ซ่อนอยู่ (เคยโหลดทิ้ง 95 KB) ---- */
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage(); const got = [];
  page.on("request", (r) => { if (/safety-pin-sizes[^/]*\.webp|\.mp4/.test(r.url())) got.push(r.url().split("/").pop()); });
  await page.goto(base + "/products/safety-pins.html", { waitUntil: "load" });
  await page.waitForTimeout(400);
  assert(got.length === 1 && /^safety-pin-sizes-tall/.test(got[0]), "หน้าเข็มกลัดบนมือถือ: โหลดรูปตารางขนาดแนวตั้งรูปเดียว ไม่โหลดรูปแนวนอนหรือคลิปที่ซ่อนอยู่ (" + got.join(", ") + ")");
  await ctx.close();
  const d = await newPage({ width: 1280, height: 900 });
  await d.goto(base + "/products/safety-pins.html", { waitUntil: "load" });
  assert(/safety-pin-sizes\.webp$/.test(await d.$eval("#sizeVideo", (v) => v.poster)), "หน้าเข็มกลัดบนจอคอม: คลิปตารางขนาดมี poster");
  await d.close();
}

/* ---- เครื่องคำนวณเข็มกลัดงานวิ่ง: เลือกเบอร์ 0/2 ---- */
console.log("\n[ เครื่องคำนวณงานวิ่ง ]");
{
  const page = await newPage({ width: 390, height: 844 });
  await page.addInitScript(() => { window.__ev = []; window.va = (t, d) => window.__ev.push(d); });
  await page.goto(base + "/products/safety-pins-running.html", { waitUntil: "load" });
  await page.waitForTimeout(150);
  assert(/4,400 ตัว ≈ 6 กล่อง/.test(await page.textContent("#calcRes")), "ค่าเริ่มต้นเบอร์ 2 · 1,000 คน = 4,400 ตัว ≈ 6 กล่อง");
  await page.click('.calc .seg button[data-size="0"]');
  await page.fill("#runners", "20000");
  await page.waitForTimeout(100);
  const res = await page.textContent("#calcRes"), href = decodeURIComponent(await page.getAttribute("#calcAsk", "href"));
  assert(/88,000 ตัว ≈ 102 กล่อง/.test(res) && /เบอร์ 0 งานวิ่ง 20,000 คน/.test(href), `เลือกเบอร์ 0 · 20,000 คน → ≈ 102 กล่อง (กล่องละ 864 เท่าเบอร์ 2) และข้อความ LINE ระบุเบอร์ 0 (${res})`);
  await page.evaluate(() => document.getElementById("calcAsk").addEventListener("click", (e) => e.preventDefault(), true));
  await page.click("#calcAsk");
  const ev = (await page.evaluate(() => window.__ev)).find((e) => e.name === "race_quote");
  assert(ev && ev.size === "0" && ev.runners === 20000 && ev.boxes === 102, "กดขอราคา → event race_quote บันทึกเบอร์ จำนวนคน และจำนวนกล่อง");
  assert(await page.$eval("table.run-cmp", (t) => t.parentElement.scrollWidth <= t.parentElement.clientWidth + 1), "ตารางเทียบเบอร์ 0 กับ 2 พอดีจอมือถือ 390px");
  await page.close();
}

/* ---- เข็มกลัดตราสิงโต: ทุกหน้าอ่านจาก data/pins.json และส่วนที่ไม่มีข้อมูลต้องไม่แสดง ---- */
console.log("\n[ ข้อมูลเข็มกลัด data/pins.json ]");
{
  const L = await import(new URL("../_gen-pins-lib.mjs", import.meta.url));
  const read = (f) => readFileSync(join(ROOT, f), "utf8");
  const hub = read("products/safety-pins.html"), whole = read("products/safety-pins-wholesale.html"), run = read("products/safety-pins-running.html");
  const bad = [];
  for (const p of L.PINS) {
    const pg = read(`products/safety-pins-${p.no}.html`), ps = L.packStr(p);
    if (!pg.includes(`>${ps} ตัว<`)) bad.push(`หน้าเบอร์ ${p.no} ไม่มี "${ps}"`);
    if (!new RegExp(`safety-pins-${p.no}\\.html"><b>${p.no}</b></a></td><td>${p.mm}</td><td>${p.cm}</td><td>[^<]*</td><td>${ps}</td>`).test(hub)) bad.push(`ตารางหน้ารวม เบอร์ ${p.no}`);
    if (!new RegExp(`safety-pins-${p.no}\\.html">${p.no}</a></b>[^<]*(<span[^>]*>[^<]*</span>)?</td><td[^>]*>${p.mm} มม\\.</td><td[^>]*>${p.wire} มม\\.</td><td>${ps}`).test(whole)) bad.push(`ตารางขายส่ง เบอร์ ${p.no}`);
    if (!pg.includes(`"@id":"${L.BRAND.id}"`)) bad.push(`หน้าเบอร์ ${p.no} ไม่อ้าง Brand @id`);
  }
  assert(!bad.length, "จำนวนต่อกล่อง/ขนาดทุกหน้าตรง data/pins.json และหน้าเบอร์อ้าง Brand" + (bad.length ? " → " + bad.slice(0, 4).join(" | ") : ""));
  const pdm = run.match(/window\.PINS_DATA=(\{[\s\S]*?\});<\/script>/);
  const pd = pdm ? JSON.parse(pdm[1]) : null;
  assert(pd && L.PINS.every((p) => pd.sizes[p.no] && pd.sizes[p.no].pack.min === p.pack.min), "เครื่องคำนวณงานวิ่งได้จำนวนต่อกล่องจาก data/pins.json");
  /* ไม่มีราคาใน pins.json → ห้ามมีตารางราคา/Offer โผล่ */
  const priced = L.PINS.filter(L.hasPrice).map((p) => p.no);
  const pinFiles = execSync("git ls-files 'products/safety-pins*.html'", { cwd: ROOT, encoding: "utf8" }).split("\n").filter(Boolean);
  const leak = pinFiles.filter((f) => { const h = read(f); const no = (f.match(/safety-pins-(\w+)\.html/) || [])[1];
    return (/class="(cmp|box) price"/.test(h) && !priced.length) || (/"offers"/.test(h) && !priced.includes(no)); });
  assert(!leak.length, `ไม่มีตารางราคาหรือ Offer ในหน้าที่ pins.json ยังไม่มีราคา (เบอร์ที่มีราคา: ${priced.length ? priced.join(",") : "ไม่มี"})` + (leak.length ? " → " + leak.join(", ") : ""));
  const noStrip = pinFiles.filter((f) => !f.includes("lion-brand") && !read(f).includes('class="origin-strip"'));
  assert(!noStrip.length, "ทุกหน้าเข็มกลัดมีแถบซื้อตรงจากต้นทาง" + (noStrip.length ? " → " + noStrip.join(", ") : ""));
  const brandPage = read("products/safety-pins-lion-brand.html");
  assert(brandPage.includes(`"@type": "Brand"`) && brandPage.includes(`"@id": "${L.BRAND.id}"`), "หน้าแบรนด์มี Brand schema พร้อม @id");
  assert(read("index.html").includes(`"brand": { "@id": "${L.BRAND.id}" }`) || read("index.html").includes(`"brand": {"@id": "${L.BRAND.id}"}`), "Store schema หน้าแรกอ้าง Brand ตราสิงโต");
  for (const f of ["products/safety-pins.html", "products/safety-pins-wholesale.html", "products/safety-pins-running.html", "products/safety-pins-lion-brand.html"])
    assert(L.fillPinMarkers(read(f), { base: "../", from: "x", page: f.split("/").pop() }).replace(/\(จากหน้า[^)]*\)/g, "") === read(f).replace(/\(จากหน้า[^)]*\)/g, ""), `${f} ตรง data/pins.json (ไม่ค้างเวอร์ชันเก่า)`);
  /* ท่อราคาทำงานเมื่อมีข้อมูล (ทดสอบด้วยค่าสมมติในหน่วยความจำ ไม่แตะไฟล์) */
  const fake = { ...L.PINS[4], price: { box: 500, gross: null, bunch: null, packet: null }, tier: { min_boxes: 10, box: 450 }, in_stock: true };
  const t = L.priceTableOne(fake, "ทดสอบ");
  assert(/฿500/.test(t) && /฿0\.58/.test(t) && /tier/.test(t) && /฿450/.test(t), "ตารางราคารายเบอร์คำนวณราคาต่อตัวและราคาขั้นบันไดถูกต้อง");
  /* ถ้าล็อตไหนจำนวนต่อกล่องเป็นช่วง ราคาต่อตัวคิดจากจำนวนขั้นต่ำ ต้องขึ้นว่า "ไม่เกิน" (ทดสอบด้วยล็อตสมมติในหน่วยความจำ) */
  const fr = { ...L.PINS[0], pack: { min: 720, max: 1500 }, price: { box: 500, gross: null, bunch: null, packet: null }, tier: null };
  const tr = L.priceTableOne(fr, "ทดสอบ");
  assert(tr.includes(`ไม่เกิน ฿${(500 / fr.pack.min).toFixed(2)}`), `ราคาต่อตัวของเบอร์ที่จำนวนต่อกล่องเป็นช่วงบอกว่า "ไม่เกิน" (เบอร์ ${fr.no})`);
  const of = L.offerFor(fake, "https://x/"); const none = L.offerFor(L.PINS[4], "https://x/");
  assert(of && of.price === 500 && of.availability === "https://schema.org/InStock" && none === null, "Offer schema มีเฉพาะเมื่อมีราคา และบอกสถานะสต็อก");
  assert(L.stockBadge(L.PINS[4]) === "" && /พร้อมส่ง/.test(L.stockBadge(fake)), "ป้ายสต็อกแสดงเฉพาะเมื่อ in_stock ไม่ใช่ null");
  assert(L.shippingHTML() === "" || L.DATA.shipping, "ไม่มีนโยบายค่าส่งใน pins.json → ไม่แสดงบล็อกค่าส่ง");
}

/* ---- SEO: คำค้นเป้าหมาย sitemap ลิงก์ภายใน และไฟล์ภายในไม่ขึ้นเว็บ ---- */
console.log("\n[ SEO เป้าหมายและโครงสร้าง ]");
{
  const read = (f) => readFileSync(join(ROOT, f), "utf8");
  const seo = await import(new URL("../_seo-report.mjs", import.meta.url));
  const bad = seo.runAll().filter((r) => !r.ok);
  assert(!bad.length, `หน้าเป้าหมายพร้อมทุกคำค้นใน data/seo-targets.json (npm run seo)` + (bad.length ? " → " + bad.slice(0, 3).map((r) => `${r.kw}: ${r.fails[0]}`).join(" | ") : ""));
  let docOk = true; try { execSync("node _gen-docs.mjs --check", { cwd: ROOT, stdio: "pipe" }); } catch { docOk = false; }
  assert(docOk, "docs/marketplace-listing.md ตรงกับ data/pins.json และ catalog.js");
  const locs = [...read("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const fileOf = (u) => { const p = u.replace("https://mtthardware.com", "") || "/"; if (p === "/") return "index.html"; if (p === "/en") return "en/index.html";
    if (/^(\/en)?\/(products|articles)$/.test(p)) return p.slice(1) + "/index.html"; return p.slice(1); };
  const wrongCanon = locs.filter((u) => { const h = read(fileOf(u)); return (h.match(/<link rel="canonical" href="([^"]+)"/) || [])[1] !== u; });
  assert(new Set(locs).size === locs.length && !wrongCanon.length, `sitemap ไม่มี URL ซ้ำ และทุก URL ตรงกับ canonical ของหน้านั้น (${locs.length} URL)` + (wrongCanon.length ? " → " + wrongCanon.slice(0, 3).join(", ") : ""));
  /* ทุกบทความต้องมีลิงก์ในเนื้อหา (ไม่นับ header/footer) จากหน้าอื่นอย่างน้อย 1 หน้า นอกจากหน้ารวมบทความ */
  const arts = JSON.parse(read("data/articles.json")).articles.map((a) => a.slug);
  const pages = execSync("git ls-files 'products/*.html' 'articles/*.html' index.html", { cwd: ROOT, encoding: "utf8" }).split("\n").filter((f) => f && f !== "articles/index.html");
  const mains = pages.map((f) => [f, (read(f).match(/<main[\s\S]*?<\/main>/) || [""])[0]]);
  const orphan = arts.filter((s) => !mains.some(([f, m]) => f !== `articles/${s}.html` && m.includes(`${s}.html`)));
  assert(!orphan.length, "ทุกบทความมีลิงก์ในเนื้อหาจากหน้าอื่น" + (orphan.length ? " → " + orphan.join(", ") : ""));
  const vi = existsSync(join(ROOT, ".vercelignore")) ? read(".vercelignore") : "";
  assert(["docs/", "data/", "test/", "_*.mjs"].every((x) => vi.split("\n").includes(x)), ".vercelignore กันไฟล์ภายใน (docs data test _*.mjs) ไม่ให้ขึ้นเว็บจริง");
  /* ชื่อร้านคือ MTT Hardware ชื่อเดิมต้องไม่เหลือที่ไหนเลย รวมถึง schema (สะกดแยกคำไว้ ไฟล์นี้จะได้ไม่มีชื่อเดิมด้วย) */
  const OLD = ["ทวี", "ภัณฑ์"].join("");
  const served = execSync("git ls-files '*.html' '*.js' '*.webmanifest' '*.xml' '*.json' '*.md' '*.csv'", { cwd: ROOT, encoding: "utf8" }).split("\n").filter(Boolean);
  const oldName = served.filter((f) => read(f).includes(OLD) || read(f).includes(["M.T.T.", "Hardware"].join(" ")));
  assert(!oldName.length && /"name": "MTT Hardware",/.test(read("index.html")), "ชื่อร้านเป็น MTT Hardware ทุกไฟล์ ไม่มีชื่อเดิมเหลือ" + (oldName.length ? " → " + oldName.slice(0, 5).join(", ") : ""));
  /* ร้านออนไลน์ ไม่มีหน้าร้าน: ไม่มีที่อยู่ ย่าน หรือเบอร์เดิมในไฟล์ไหน และ schema ร้านเป็น OnlineStore ไม่มี address */
  const gone = [["เยาว", "พานิช"], ["สัมพันธ", "วงศ์"], ["สำ", "เพ็ง"], ["Samp", "heng"], ["2221", "-7712"], ["0222", "17712"]].map((p) => p.join(""));
  const leftover = served.filter((f) => gone.some((g) => read(f).includes(g)));
  const store = (read("index.html").match(/"@type": "OnlineStore",[\s\S]*?\n\}\n<\/script>/) || [""])[0];
  assert(!leftover.length && store && !/"address"|PostalAddress|"geo"/.test(store) && store.includes('"telephone": "+66616629659"') && SHOP.PHONE === "061-662-9659" && !("ADDRESS_TH" in SHOP),
    "ร้านออนไลน์ ไม่มีที่อยู่หรือเบอร์เดิมเหลือ เบอร์ใหม่ 061-662-9659 และ schema เป็น OnlineStore" + (leftover.length ? " → " + leftover.slice(0, 5).join(", ") : ""));
}

/* ---- tag ใดก็ตามต้องไม่มีแอตทริบิวต์ซ้ำ (เบราว์เซอร์ใช้ตัวแรก ตัวหลังหายเงียบ) ---- */
console.log("\n[ แอตทริบิวต์ซ้ำ ]");
{
  // execSync import ที่หัวไฟล์
  const files = execSync("git ls-files '*.html'", { cwd: ROOT, encoding: "utf8" }).split("\n").filter(Boolean);
  const dup = [];
  for (const f of files) {
    const html = readFileSync(join(ROOT, f), "utf8").replace(/<script\b[\s\S]*?<\/script>/g, "");
    for (const m of html.matchAll(/<[a-zA-Z][a-zA-Z0-9]*((?:\s+[^\s=>/]+(?:="[^"]*"|='[^']*')?)*)\s*\/?>/g)) {
      const names = [...m[1].matchAll(/\s+([^\s=>/]+)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?/g)].map((x) => x[1].toLowerCase());
      const d = names.find((n, i) => names.indexOf(n) !== i);
      if (d) { dup.push(`${f}: ${d}`); break; }
    }
  }
  assert(!dup.length, `ไม่มีแอตทริบิวต์ซ้ำใน tag (${files.length} ไฟล์)` + (dup.length ? " → " + dup.slice(0, 5).join(" | ") : ""));
}

/* ---- หน้าอังกฤษ /en (สร้างโดย _gen-en.mjs) ---- */
console.log("\n[ หน้าอังกฤษ /en ]");
{
  const EN = await import(new URL("../_gen-en.mjs", import.meta.url));
  const META = JSON.parse(readFileSync(join(ROOT, "data/en-meta.json"), "utf8"));
  const sitemap = readFileSync(join(ROOT, "sitemap.xml"), "utf8");
  const enLocs = [...sitemap.matchAll(/<loc>https:\/\/mtthardware\.com(\/en[^<]*)<\/loc>/g)].map((m) => m[1]);
  const thPages = EN.enPages();
  assert(enLocs.length === thPages.length && thPages.length >= 25, `sitemap มีหน้าอังกฤษครบคู่กับหน้าไทย (${enLocs.length}/${thPages.length})`);
  const stale = [], leftover = [], noAlt = [];
  for (const u of thPages) {
    const thRaw = readFileSync(join(ROOT, EN.urlToFile(u)), "utf8");
    const enRaw = readFileSync(join(ROOT, "en", EN.urlToFile(u)), "utf8");
    if (EN.buildEn(EN.thHead(thRaw, u), u, META) !== enRaw || EN.thHead(thRaw, u) !== thRaw) stale.push(u);
    if (EN.thaiLeft(enRaw).length) leftover.push(u);
    if (!thRaw.includes(`hreflang="en" href="https://mtthardware.com${EN.enUrl(u)}"`)) noAlt.push(u);
  }
  assert(!stale.length, "หน้าอังกฤษตรงกับหน้าไทยล่าสุด (ไม่ค้างเวอร์ชันเก่า)" + (stale.length ? " → " + stale.join(", ") + " · รัน npm run bake" : ""));
  assert(!leftover.length, "หน้าอังกฤษไม่มีข้อความไทยที่ยังไม่แปล" + (leftover.length ? " → " + leftover.join(", ") : ""));
  assert(!noAlt.length, "หน้าไทยมี hreflang ชี้หน้าอังกฤษ" + (noAlt.length ? " → " + noAlt.join(", ") : ""));
  const toolEn = ["products/mtt-brand.html", ...readdirSync(join(ROOT, "products")).filter((f) => /^tools-.+\.html$/.test(f)).map((f) => "products/" + f)];
  const toolNoEn = toolEn.filter((f) => !existsSync(join(ROOT, "en", f)) || !readFileSync(join(ROOT, f), "utf8").includes(`hreflang="en" href="https://mtthardware.com/en/${f}"`));
  assert(toolEn.length === 16 && !toolNoEn.length, `แคตตาล็อกเครื่องมือ 15 หมวด + หน้าตรา M.T.T. มีฉบับอังกฤษและ hreflang ครบ` + (toolNoEn.length ? " → " + toolNoEn.join(", ") : ""));
  /* redirect ใน vercel.json ต้องไม่ดักหน้าอังกฤษที่มีไฟล์จริง (เคยมี redirect ชั่วคราว /en/products/tools-* → หน้าไทย ค้างอยู่) */
  const VJ = JSON.parse(readFileSync(join(ROOT, "vercel.json"), "utf8"));
  const toRe = (src) => new RegExp("^" + src.replace(/\./g, "\\.").replace(/:[a-z]+\(([^)]*)\)/g, "($1)").replace(/:[a-z]+\*?/g, "[^/]+") + "$");
  const shadowed = enLocs.filter((u) => (VJ.redirects || []).some((r) => toRe(r.source).test(u)));
  assert(!shadowed.length, "ไม่มี redirect ใน vercel.json ดักหน้า /en ที่มีอยู่จริง" + (shadowed.length ? " → " + shadowed.slice(0, 5).join(", ") : ""));
  /* image sitemap: รูปทุกรูปที่ประกาศมีไฟล์จริง */
  const imgLocs = [...readFileSync(join(ROOT, "sitemap.xml"), "utf8").matchAll(/<image:loc>https:\/\/mtthardware\.com([^<]+)<\/image:loc>/g)].map((m) => decodeURI(m[1]));
  const imgMissing = imgLocs.filter((p) => !existsSync(join(ROOT, p)));
  assert(imgLocs.length >= 400 && !imgMissing.length, `image sitemap มีรูป ${imgLocs.length} รายการ และทุกรูปมีไฟล์จริง` + (imgMissing.length ? " → " + imgMissing.slice(0, 3).join(", ") : ""));

  /* เปิดจริงทุกหน้า: ไม่มี JS error, รูปทุกรูปโหลดได้, ลิงก์ภายในไม่หลุดไปโฟลเดอร์ /en ที่ไม่มีไฟล์ */
  const errs = [], badImg = [], badLink = [];
  for (const u of enLocs) {
    const page = await newPage({ width: 390, height: 844 });
    page.on("pageerror", (e) => errs.push(u + ": " + e.message));
    await page.goto(base + u, { waitUntil: "load" });
    await page.waitForTimeout(250);
    const r = await page.evaluate(async () => {
      const imgs = [...document.images].map((i) => i.currentSrc || i.src).filter((s) => s.startsWith(location.origin));
      const links = [...document.querySelectorAll("a[href]")].map((a) => a.href).filter((h) => h.startsWith(location.origin + "/en"));
      const st = async (x) => (await fetch(x, { method: "HEAD" })).status;
      const bi = []; for (const x of [...new Set(imgs)]) if (await st(x) !== 200) bi.push(x);
      const bl = []; for (const x of [...new Set(links.map((h) => h.split("#")[0]))]) if (await st(x) !== 200) bl.push(x);
      return { lang: document.documentElement.lang, bi, bl };
    });
    if (r.lang !== "en") errs.push(u + ": lang=" + r.lang);
    badImg.push(...r.bi.map((x) => u + " → " + x)); badLink.push(...r.bl.map((x) => u + " → " + x));
    await page.close();
  }
  assert(!errs.length, `เปิดหน้าอังกฤษ ${enLocs.length} หน้า ไม่มี JS error และ lang=en` + (errs.length ? " → " + errs.slice(0, 3).join(" | ") : ""));
  assert(!badImg.length, "รูปในหน้าอังกฤษโหลดได้ทุกรูป" + (badImg.length ? " → " + badImg.slice(0, 3).join(" | ") : ""));
  assert(!badLink.length, "ลิงก์ /en ทุกตัวมีหน้าจริง" + (badLink.length ? " → " + badLink.slice(0, 3).join(" | ") : ""));

  /* ปุ่มภาษา: หน้าที่มีคู่ → ไปอีก URL · หน้าที่ไม่มีคู่ → สลับในหน้าเดิม */
  {
    const page = await newPage({ width: 1280, height: 900 });
    await page.goto(base + "/products/jet-lighter.html", { waitUntil: "load" });
    await Promise.all([page.waitForURL("**/en/products/jet-lighter.html"), page.click(".lang button[data-lang=en]")]);
    assert(page.url().endsWith("/en/products/jet-lighter.html"), "กด EN ในหน้าไทย → ไปหน้า /en/products/jet-lighter.html");
    await page.waitForTimeout(200);
    await page.click(".add");
    await page.waitForTimeout(150);
    assert(/Large 1 pc/.test(await page.evaluate(() => buildOrderText())), "ตะกร้าในหน้าอังกฤษสรุปออเดอร์เป็นภาษาอังกฤษ");
    await page.goto(base + "/products/safety-pins.html", { waitUntil: "load" });
    assert(page.url().endsWith("/en/products/safety-pins.html"), "เคยเลือก EN ไว้ → เปิดหน้าไทยแล้วพาไปหน้าอังกฤษ");
    await Promise.all([page.waitForURL("**/products/safety-pins.html"), page.click(".lang button[data-lang=th]")]);
    assert(!page.url().includes("/en/"), "กด TH ในหน้าอังกฤษ → กลับหน้าไทย");
    await page.close();
  }
  {
    const page = await newPage({ width: 1280, height: 900 });
    await page.goto(base + "/products/tools-wrenches.html", { waitUntil: "load" });
    await Promise.all([page.waitForURL("**/en/products/tools-wrenches.html"), page.click(".lang button[data-lang=en]")]);
    assert(page.url().endsWith("/en/products/tools-wrenches.html") && (await page.evaluate(() => document.documentElement.lang)) === "en",
      "แคตตาล็อกเครื่องมือ: กด EN แล้วไปหน้า /en/products/tools-wrenches.html");
    await page.close();
  }
  {
    const page = await newPage({ width: 1280, height: 900 });
    await page.goto(base + "/en", { waitUntil: "load" });
    const hrefs = await page.$$eval("#featGrid a", (as) => as.map((a) => a.getAttribute("href")));
    assert(hrefs.length >= 4 && hrefs.every((h) => h.startsWith("/en/")),
      "การ์ดหน้าแรกอังกฤษ (วาดด้วย JS) ชี้หน้า /en ทุกใบ รวมหน้าตรา M.T.T.");
    await page.close();
  }
}

await browser.close();
server.close();

console.log("\n" + (fails.length ? "❌ FAILED: " + fails.length + " ข้อ\n - " + fails.join("\n - ") : "✅ ผ่านทั้งหมด"));
process.exit(fails.length ? 1 : 0);
