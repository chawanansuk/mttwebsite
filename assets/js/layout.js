/* ============================================================
   MTT Hardware — layout.js
   header/footer ฝังในไฟล์ HTML แล้ว (แก้ที่ _chrome.mjs แล้วรัน npm run bake)
   ไฟล์นี้: สลับภาษา TH/EN (จำค่า) + เติมข้อมูลร้านจาก SHOP + เมนูมือถือ + badge ตะกร้า + toast
   ต้องโหลด "หลัง" shop-config.js, catalog.js, cart.js
   ============================================================ */
(function () {
  var S = window.SHOP || {};

  /* ลิงก์ "ข้ามไปเนื้อหา" พาโฟกัสเข้า <main id="main"> ได้ */
  var mainEl = document.getElementById("main");
  if (mainEl && !mainEl.hasAttribute("tabindex")) mainEl.setAttribute("tabindex", "-1");
  if (!document.querySelector(".toast")) {
    document.body.insertAdjacentHTML("beforeend", '<div class="toast" id="toast" role="status" aria-live="polite"></div>');
  }

  /* ---------- fill shop data ---------- */
  function fill(sel, val, attr) {
    document.querySelectorAll(sel).forEach(function (el) {
      if (attr) el.setAttribute(attr, val); else el.textContent = val;
    });
  }
  window.mttFillShop = function () {
    fill("[data-shop=line-url]", S.LINE_URL || "#", "href");
    fill("[data-shop=line-id]", S.LINE_ID || "");
    fill("[data-shop=phone]", S.PHONE || "");
    fill("[data-shop=phone-tel]", "tel:" + (S.PHONE_TEL || ""), "href");
    fill("[data-shop=phone-more]", S.PHONE_MORE || "");
    fill("[data-shop=email]", S.EMAIL || "");
    // ไม่มีอีเมล = ไม่ต้องใส่ href (กันลิงก์ mailto: เปล่าค้างใน DOM)
    if (S.EMAIL) fill("[data-shop=email-href]", "mailto:" + S.EMAIL, "href");
    fill("[data-shop=hours]", S.HOURS_TH || "");
    // เวลาทำการยังไม่มีข้อมูลจริง → ซ่อนแถวไว้ก่อน (เดิมโชว์ "โทรสอบถามเวลาทำการ" ในช่องเวลาทำการ)
    if (!S.HOURS_TH) document.querySelectorAll("[data-shop=hours]").forEach(function (el) { var row = el.closest(".row") || el; row.style.display = "none"; });
    fill("[data-shop=bank]", S.BANK_ACCOUNT || "");
    // ค่าไหนว่าง → ซ่อนแถวนั้นทั้งแถว (กันโชว์ช่องเปล่า/ข้อมูลปลอม)
    [["email", S.EMAIL], ["phone-more", S.PHONE_MORE], ["bank", S.BANK_ACCOUNT]].forEach(function (pair) {
      if (!pair[1]) document.querySelectorAll("[data-shop=" + pair[0] + "]").forEach(function (el) {
        var row = el.closest(".row") || el.closest(".pay-alt") || el;
        row.style.display = "none";
      });
    });
  };
  window.mttFillShop();

  /* ---------- mobile nav ---------- */
  var toggle = document.querySelector(".nav-toggle");
  var links = document.querySelector(".nav-links");
  if (toggle && links) {
    var closeNav = function () { links.classList.remove("open"); toggle.setAttribute("aria-expanded", "false"); };
    toggle.addEventListener("click", function () {
      var open = links.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      // เปิดแล้วพาโฟกัสเข้าเมนู (nav-links อยู่ก่อน nav-right ใน DOM กด Tab ต่อจะหลุดไปเนื้อหา)
      if (open) { var first = links.querySelector("a"); if (first) setTimeout(function () { first.focus(); }, 260); }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && links.classList.contains("open")) { closeNav(); toggle.focus(); }
    });
    document.addEventListener("click", function (e) {
      if (links.classList.contains("open") && !e.target.closest(".nav-links,.nav-toggle")) closeNav();
    });
    links.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", function () {
        links.classList.remove("open"); toggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  /* ---------- language ---------- */
  /* หน้าที่มีทั้งฉบับไทยและอังกฤษ (data-page-lang) ภาษาตายตัวตาม URL
     ปุ่ม TH/EN จะพาไปอีก URL (rel=alternate hreflang) แทนการสลับข้อความในหน้า */
  var pageLang = document.documentElement.getAttribute("data-page-lang");
  var lang = pageLang || "th";
  if (!pageLang) try { lang = localStorage.getItem("mtt_lang") || "th"; } catch (e) {}

  function applyLang(l, persist) {
    lang = l;
    document.documentElement.lang = l;
    document.documentElement.classList.remove("pending-lang"); // UP-1: เผยข้อความหลังสลับภาษาเสร็จ
    document.querySelectorAll("[data-th]").forEach(function (el) {
      var v = el.getAttribute("data-" + l);
      if (v != null) el.innerHTML = v;
    });
    /* แอตทริบิวต์ที่ผู้ใช้เห็น (placeholder/aria-label) สลับภาษาแยกจาก innerHTML */
    ["placeholder", "aria-label", "title", "alt"].forEach(function (at) {
      document.querySelectorAll("[data-th-" + at + "]").forEach(function (el) {
        var v = el.getAttribute("data-" + l + "-" + at);
        if (v != null) el.setAttribute(at, v);
      });
    });
    document.querySelectorAll(".lang button").forEach(function (b) {
      var on = b.getAttribute("data-lang") === l;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    if (persist !== false) try { localStorage.setItem("mtt_lang", l); } catch (e) {}
    document.dispatchEvent(new CustomEvent("langchange", { detail: l }));
  }
  document.querySelectorAll(".lang button").forEach(function (b) {
    b.addEventListener("click", function () {
      var l = b.getAttribute("data-lang");
      var alt = pageLang && l !== pageLang && document.querySelector('link[rel="alternate"][hreflang="' + l + '"]');
      if (alt) {
        try { localStorage.setItem("mtt_lang", l); } catch (e) {}
        location.href = alt.getAttribute("href").replace(/^https?:\/\/[^/]+/, "") + location.hash;
        return;
      }
      applyLang(l);
    });
  });
  window.MTT = { getLang: function () { return lang; }, applyLang: applyLang };

  /* ---------- cart badge ---------- */
  // ล้างรายการค้างที่ id ไม่มีใน catalog แล้ว (เช่นเปลี่ยนรหัสแพ็กเกจ)
  // ไม่งั้น badge จะนับของที่มองไม่เห็น/ลบไม่ได้ในหน้าตะกร้า
  if (window.Cart && window.CATALOG) {
    var validIds = {};
    CATALOG.products.forEach(function (p) {
      CATALOG.allOptions(p).forEach(function (o) { validIds[o.id] = true; });
    });
    Cart.ids().forEach(function (id) { if (!validIds[id]) Cart.set(id, 0); });
  }
  function updateBadge() {
    if (!window.Cart) return;
    var n = window.Cart.count();
    ["cartBadge", "tabCartBadge"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) { el.textContent = n; el.hidden = n <= 0; }
    });
  }
  document.addEventListener("cartchange", updateBadge);
  updateBadge();

  /* ---------- toast ---------- */
  var toastEl, toastTimer;
  window.mttToast = function (msg) {
    if (!toastEl) toastEl = document.querySelector(".toast");
    if (!toastEl) return;
    toastEl.innerHTML = msg; toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("show"); }, 2000);
  };

  /* ---------- conversion tracking (Vercel Web Analytics custom events) ----------
     วัดว่าลูกค้ากด "ทัก LINE" / "โทร" จากตำแหน่งไหน — รู้ conversion จริง
     ปลอดภัยแม้ยังไม่เปิด Analytics: window.va ไม่มี → no-op เงียบ ๆ */
  function track(name, data) {
    try { if (typeof window.va === "function") window.va("event", data ? Object.assign({ name: name }, data) : { name: name }); } catch (e) {}
  }
  window.mttTrack = track;
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest ? e.target.closest("a,button") : null;
    if (!a) return;
    var href = a.getAttribute("href") || "";
    if (a.matches("[data-shop=line-url], .btn-line") || href.indexOf("line.me") >= 0) {
      track("line_click", { where: (a.id || a.getAttribute("data-shop") || a.className || "").toString().slice(0, 60) });
    } else if (href.indexOf("tel:") === 0 || a.matches("[data-shop=phone-tel]")) {
      track("phone_click");
    } else if (/(^|\.)(shopee|lazada)\./i.test((a.hostname || ""))) {
      /* กดไปร้านทางการบนแพลตฟอร์ม (data/pins.json marketplaces) — แยกยอดว่าคนจากเว็บไปซื้อในแอปกี่ครั้ง */
      track("marketplace_click", { to: a.hostname.replace(/^www\./, ""), page: location.pathname.slice(0, 60) });
    }
  }, true);

  /* ---------- ค้นหาทั้งเว็บ (ปุ่มแว่นขยายบนแถบบน) ----------
     ดัชนีโหลดเมื่อกดปุ่มครั้งแรกเท่านั้น: หน้าเว็บ (site-index.json จาก _gen-search.mjs) + เครื่องมือรายรหัส (tools-index.json)
     ผลลัพธ์: หน้าเว็บที่ตรงก่อน แล้วตามด้วยรหัสเครื่องมือ (ลิงก์ไปหน้าหมวดพร้อม ?q=รหัส) */
  (function () {
    var btns = [document.getElementById("siteSearchBtn"), document.getElementById("tabSearchBtn")].filter(Boolean); if (!btns.length) return;
    var box, inp, out, hit, opener = null, data = null, failed = false, loading = false;
    function expanded(v) { btns.forEach(function (b) { b.setAttribute("aria-expanded", v ? "true" : "false"); }); }
    var KIND = { guide: ["บทความ", "Guide"], tools: ["เครื่องมือ", "Tools"], pins: ["เข็มกลัด", "Safety pins"], jet: ["ไฟฟู่", "Jet lighters"], page: ["หน้าเว็บ", "Page"] };
    function en() { return document.documentElement.lang === "en"; }
    function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
    function href(u) { return window.CATALOG && CATALOG.pageHref ? CATALOG.pageHref(u) : u; }
    function load() {
      if (data || loading) return; loading = true;
      Promise.all([fetch("/assets/search/site-index.json"), fetch("/assets/search/tools-index.json")])
        .then(function (rs) { if (!rs[0].ok || !rs[1].ok) throw 0; return Promise.all([rs[0].json(), rs[1].json()]); })
        .then(function (d) {
          d[0].forEach(function (p) { p[5] = (p[1] + " " + p[2]).toLowerCase(); });
          d[1].items.forEach(function (x) { x[5] = (x[0] + " " + x[1] + " " + x[2] + " " + x[3]).toLowerCase(); });
          data = { pages: d[0], tools: d[1] }; loading = false; render();
        }).catch(function () { failed = true; loading = false; render(); });
    }
    function row(u, main, sub, tag) {
      var a = el("a"); a.href = u;
      a.appendChild(el("b", "", main));
      if (sub) a.appendChild(el("span", "", sub));
      a.appendChild(el("small", "", tag));
      var li = el("li"); li.appendChild(a); return li;
    }
    function render() {
      if (!box) return;
      var q = inp.value.trim().toLowerCase(); out.textContent = "";
      if (!q) { hit.textContent = en() ? "Type a product name, item number or topic" : "พิมพ์ชื่อสินค้า รหัส หรือเรื่องที่อยากอ่าน"; return; }
      if (failed) { hit.textContent = en() ? "Search could not load. Please try again later." : "โหลดข้อมูลค้นหาไม่สำเร็จ ลองใหม่อีกครั้ง"; return; }
      if (!data) { hit.textContent = en() ? "Loading…" : "กำลังโหลด…"; return; }
      var toks = q.split(/\s+/), all = function (h) { return toks.every(function (t) { return h.indexOf(t) >= 0; }); };
      var pages = data.pages.filter(function (p) { return all(p[5] + " " + p[4]); })
        .sort(function (a, b) { return (all(b[5]) ? 1 : 0) - (all(a[5]) ? 1 : 0); });
      var tools = data.tools.items.filter(function (x) { return all(x[5]); });
      var n = pages.length + tools.length;
      if (!n) { hit.textContent = en() ? "No match. Try a shorter word or an item number." : "ไม่พบที่ตรงกับคำค้น ลองพิมพ์คำสั้นลงหรือพิมพ์รหัสสินค้า"; return; }
      hit.textContent = en() ? n + " result(s)" + (n > 26 ? ", showing the first 26" : "") : "พบ " + n + " รายการ" + (n > 26 ? " แสดง 26 รายการแรก" : "");
      pages.slice(0, 8).forEach(function (p) { var k = KIND[p[3]] || KIND.page; out.appendChild(row(href(p[0]), en() && p[2] ? p[2] : p[1], "", en() ? k[1] : k[0])); });
      tools.slice(0, 26 - Math.min(8, pages.length)).forEach(function (x) {
        var c = data.tools.cats[x[4]];
        out.appendChild(row(href("/products/" + c[0]) + "?q=" + encodeURIComponent(x[0]), x[0], (en() && x[2] ? x[2] : x[1]) + (x[3] ? " · " + x[3] : ""), en() ? c[2] : c[1]));
      });
    }
    function close(noFocus) { if (!box || box.hidden) return; box.hidden = true; expanded(false); if (!noFocus && opener) opener.focus(); }
    function open() {
      if (!box) {
        box = el("div", "ssearch"); box.id = "siteSearch"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "false");
        var inner = el("div", "ssearch-in");
        var lab = el("label", "vh"); lab.htmlFor = "siteSearchInput";
        inp = el("input"); inp.id = "siteSearchInput"; inp.type = "search"; inp.autocomplete = "off";
        var x = el("button", "ssearch-x", "×"); x.type = "button";
        hit = el("div", "ssearch-hit"); hit.setAttribute("role", "status");
        out = el("ul", "ssearch-out");
        var top = el("div", "ssearch-top"); top.appendChild(inp); top.appendChild(x);
        inner.appendChild(lab); inner.appendChild(top); inner.appendChild(hit); inner.appendChild(out); box.appendChild(inner);
        document.querySelector(".site-header").appendChild(box);
        inp.addEventListener("input", render);
        x.addEventListener("click", function () { close(); });
        box._lab = lab; box._x = x;
      }
      var e = en();
      box.setAttribute("aria-label", e ? "Search the site" : "ค้นหาในเว็บ");
      box._lab.textContent = e ? "Search the site" : "ค้นหาในเว็บ";
      box._x.setAttribute("aria-label", e ? "Close search" : "ปิดช่องค้นหา");
      inp.placeholder = e ? "Search products, item numbers, guides" : "ค้นหาสินค้า รหัส หรือบทความ";
      box.hidden = false; expanded(true); load(); render(); inp.focus();
    }
    btns.forEach(function (b) { b.addEventListener("click", function () { if (box && !box.hidden) close(); else { opener = b; open(); } }); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
    document.addEventListener("click", function (e) { if (box && !box.hidden && !e.target.closest(".ssearch,#siteSearchBtn,#tabSearchBtn")) close(true); });
    document.addEventListener("langchange", function () { if (box && !box.hidden) open(); });
  })();

  /* fire once so pages render in the saved language (หน้าที่ภาษาตาม URL ไม่บันทึกทับค่าที่ผู้ใช้เลือก) */
  applyLang(lang, !pageLang);
})();
