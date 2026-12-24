/* รายการขอราคา: เก็บหลายรายการแล้วส่งทาง LINE ทีเดียว ใช้ร่วมกันทั้งเครื่องมือและเข็มกลัด
   - ตารางแคตตาล็อกเครื่องมือ: ปุ่ม + ข้างรหัส (สร้างด้วย JS — ไม่เพิ่มน้ำหนัก HTML)
   - หน้าอื่น (เช่น หน้าเบอร์เข็มกลัด): ปุ่มที่มี data-quote-add พร้อม data-code / data-name-th / data-name-en / data-size / data-unit-th / data-unit-en
   - แถบลอยด้านล่างแสดงจำนวน เปิดดู/แก้จำนวน/ลบ ส่งทาง LINE หรือเปิดใบขอราคาสำหรับพิมพ์ (/quote.html)
   เก็บใน localStorage (mtt_quote_v1) ไม่มีราคาในระบบ — ร้านตอบราคาทาง LINE
   ไฟฟู่ไม่อยู่ในรายการนี้ เพราะมีราคาและตะกร้าสั่งซื้อของตัวเองในหน้าไฟฟู่แล้ว
   window.MTTQuote ให้หน้า /quote.html ใช้อ่าน/แก้รายการ */
(function () {
  var KEY = "mtt_quote_v1", MAX = 30, list = [];
  function load(raw) {
    var l = [];
    try { l = JSON.parse(raw) || []; } catch (e) {}
    if (!Array.isArray(l)) l = [];
    return l.filter(function (x) { return x && typeof x.c === "string"; }).slice(0, MAX);
  }
  try { list = load(localStorage.getItem(KEY)); } catch (e) {}

  function en() { return document.documentElement.lang === "en"; }
  function t(th, e) { return en() ? e : th; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {} document.dispatchEvent(new CustomEvent("quotechange")); }
  function find(code) { for (var i = 0; i < list.length; i++) if (list[i].c === code) return i; return -1; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function toast(msg) { var x = document.getElementById("toast"); if (!x) return; x.textContent = msg; x.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(function () { x.classList.remove("show"); }, 2200); }
  function unit(x) { return en() ? (x.ue || "") : (x.u || ""); }

  /* ข้อความที่ส่งเข้า LINE: รายการน้อยใส่ชื่อด้วย รายการเยอะใส่แค่รหัส+ขนาด ให้ลิงก์ไม่ยาวเกิน */
  function message() {
    var withName = list.length <= 8;
    var lines = list.map(function (x, i) {
      return (i + 1) + ". " + x.c + (withName && x.n && x.n !== x.c ? " " + x.n : "") + (x.s ? " (" + x.s + ")" : "") + " x " + x.q + (x.u ? " " + x.u : "");
    });
    return "ขอราคาสินค้า " + list.length + " รายการ\n" + lines.join("\n");
  }
  function lineHref() { return window.CATALOG ? CATALOG.lineAsk(message()) : ((window.SHOP && SHOP.LINE_URL) || "#"); }

  window.MTTQuote = {
    items: function () { return list.map(function (x) { return Object.assign({}, x); }); },
    setQty: function (code, q) { var i = find(code); if (i < 0) return; var v = Math.floor(Number(q)); list[i].q = v >= 1 ? Math.min(v, 99999) : 1; save(); render(); },
    remove: function (code) { var i = find(code); if (i >= 0) { list.splice(i, 1); save(); render(); } },
    clear: function () { list = []; save(); render(); },
    message: message, lineHref: lineHref, max: MAX
  };

  /* ---------- ปุ่มเพิ่ม ---------- */
  /* ตารางเครื่องมือ: สร้างปุ่ม + ข้างลิงก์รหัส */
  [].slice.call(document.querySelectorAll("table.tools td.code a")).forEach(function (a) {
    var b = el("button", "ql-add"); b.type = "button"; b.dataset.code = a.textContent.trim();
    a.parentNode.appendChild(b);
  });
  function paintBtn(b) {
    var code = b.dataset.code, on = find(code) >= 0;
    b.setAttribute("aria-pressed", on ? "true" : "false");
    if (b.classList.contains("ql-add")) {
      b.textContent = on ? "✓" : "+";
      b.setAttribute("aria-label", on ? t("เอา " + code + " ออกจากรายการขอราคา", "Remove " + code + " from quote list") : t("เพิ่ม " + code + " ในรายการขอราคา", "Add " + code + " to quote list"));
    } else {
      var th = on ? "✓ อยู่ในรายการขอราคาแล้ว" : "+ เพิ่มในรายการขอราคา", e = on ? "✓ In your quote list" : "+ Add to quote list";
      b.setAttribute("data-th", th); b.setAttribute("data-en", e); b.textContent = en() ? e : th;
    }
  }
  function buttons() { return [].slice.call(document.querySelectorAll(".ql-add,[data-quote-add]")); }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".ql-add,[data-quote-add]"); if (!b) return;
    var code = b.dataset.code, i = find(code);
    if (i >= 0) list.splice(i, 1);
    else {
      if (list.length >= MAX) { toast(t("รายการขอราคาเต็มแล้ว (" + MAX + " รายการ) กรุณาส่งชุดนี้ก่อน", "Quote list is full (" + MAX + " items). Send this batch first.")); return; }
      var item;
      if (b.hasAttribute("data-quote-add")) {
        item = { c: code, n: b.dataset.nameTh || "", e: b.dataset.nameEn || "", s: b.dataset.size || "", u: b.dataset.unitTh || "", ue: b.dataset.unitEn || "", q: 1 };
      } else {
        var tr = b.closest("tr"), sz = tr.querySelector(".sz");
        item = { c: code, n: tr.dataset.nth || "", e: tr.dataset.nen || "", s: sz ? (sz.getAttribute("data-th") || sz.textContent).trim() : "", q: 1 };
      }
      list.push(item);
      toast(t("เพิ่ม " + code + " ในรายการขอราคาแล้ว", code + " added to quote list"));
    }
    save(); render();
  });

  /* ---------- แถบลอย + แผงรายการ (หน้า /quote.html แสดงรายการเต็มอยู่แล้ว ไม่ต้องมีแถบ) ---------- */
  var noBar = !!document.querySelector("[data-quote-page]");
  var bar = el("div", "qbar"); bar.hidden = true;
  bar.setAttribute("role", "region");
  var panel = el("div", "qpanel"); panel.id = "qpanel"; panel.hidden = true;
  var row = el("div", "qrow");
  var toggle = el("button", "qtoggle"); toggle.type = "button"; toggle.setAttribute("aria-expanded", "false"); toggle.setAttribute("aria-controls", "qpanel");
  var send = el("a", "btn btn-line btn-sm qsend"); send.target = "_blank"; send.rel = "noopener";
  send.href = (window.SHOP && SHOP.LINE_URL) || "#"; /* มี href ตั้งแต่สร้าง (ลิงก์ที่ไม่มี href = ลิงก์ที่ crawler/โปรแกรมอ่านจอข้าม) */
  row.appendChild(toggle); row.appendChild(send);
  bar.appendChild(panel); bar.appendChild(row);
  if (!noBar) document.body.appendChild(bar);

  toggle.addEventListener("click", function () {
    panel.hidden = !panel.hidden;
    toggle.setAttribute("aria-expanded", panel.hidden ? "false" : "true");
    render();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !panel.hidden) { panel.hidden = true; toggle.setAttribute("aria-expanded", "false"); render(); toggle.focus(); }
  });

  function render() {
    buttons().forEach(paintBtn);
    if (noBar) return;
    bar.hidden = !list.length;
    document.documentElement.classList.toggle("has-qbar", !!list.length);
    if (!list.length) { panel.hidden = true; toggle.setAttribute("aria-expanded", "false"); return; }
    bar.setAttribute("aria-label", t("รายการขอราคา", "Quote list"));
    toggle.textContent = t("ขอราคา " + list.length + " รายการ ", "Quote: " + list.length + " item(s) ") + (panel.hidden ? "▴" : "▾");
    send.textContent = t("ส่งขอราคาทาง LINE", "Send on LINE");
    send.href = lineHref();
    if (panel.hidden) return;
    panel.textContent = "";
    var ul = el("ul");
    list.forEach(function (x) {
      var li = el("li");
      var name = el("span", "qn"); name.appendChild(el("b", "", x.c));
      var nm = en() && x.e ? x.e : x.n;
      name.appendChild(document.createTextNode((nm && nm !== x.c ? " " + nm : "") + (x.s ? " · " + x.s : "")));
      var qty = el("input"); qty.type = "number"; qty.min = "1"; qty.max = "99999"; qty.value = x.q; qty.inputMode = "numeric";
      qty.setAttribute("aria-label", t("จำนวน " + x.c, "Quantity of " + x.c) + (unit(x) ? " (" + unit(x) + ")" : ""));
      qty.addEventListener("change", function () {
        var v = Math.floor(Number(qty.value)); x.q = v >= 1 ? Math.min(v, 99999) : 1; qty.value = x.q;
        save(); send.href = lineHref();
      });
      var rm = el("button", "qrm", "×"); rm.type = "button";
      rm.setAttribute("aria-label", t("ลบ " + x.c, "Remove " + x.c));
      rm.addEventListener("click", function () { list.splice(find(x.c), 1); save(); render(); toggle.focus(); });
      li.appendChild(name); li.appendChild(qty);
      if (unit(x)) li.appendChild(el("span", "qu", unit(x)));
      li.appendChild(rm); ul.appendChild(li);
    });
    panel.appendChild(ul);
    var foot = el("div", "qfoot");
    var sheet = el("a", "qsheet", t("เปิดใบขอราคา (พิมพ์ได้)", "Open quote sheet (printable)")); sheet.href = "/quote.html";
    foot.appendChild(sheet);
    var clr = el("button", "qclear", t("ล้างรายการ", "Clear list")); clr.type = "button";
    clr.addEventListener("click", function () { list = []; save(); render(); });
    foot.appendChild(clr); panel.appendChild(foot);
  }
  document.addEventListener("langchange", render);
  /* แท็บอื่นแก้รายการ → หน้านี้ตามให้ตรง */
  window.addEventListener("storage", function (e) {
    if (e.key !== KEY) return;
    list = load(e.newValue);
    document.dispatchEvent(new CustomEvent("quotechange"));
    render();
  });
  render();
})();
