/* ============================================================
   docs/clips/build-pin-sizes.mjs — คลิป "เข็มกลัด 10 เบอร์ ต่างกันแค่ไหน" 1080×1920 30fps 14.5 วินาที ไม่มีเสียง
   ทุกเฟรมเป็นฟังก์ชันของเวลา t (seek(t)) จับเฟรมด้วย Playwright แล้วรวมด้วย ffmpeg
   ความยาวเข็มในคลิปย่อตามมิลลิเมตรจริงจาก data/pins.json · รูปจาก assets/img/products/pin-*.webp
   pin-bbox.json = กรอบตัวเข็มในแต่ละรูป (วัดจากพิกเซล) ใช้ตัดเส้นบอกขนาดและป้ายออก
   โซนปลอดภัย: ของสำคัญอยู่ใน x 6–87% และ y 10–78% (ปุ่มและคำบรรยายของแอปทับส่วนที่เหลือ)
   รัน: node docs/clips/build-pin-sizes.mjs render   (ต้องมี ffmpeg) · ดูภาพนิ่ง: node docs/clips/build-pin-sizes.mjs stills 0,5,12
   ============================================================ */
import { createRequire } from "module";
import { readFileSync, writeFileSync, mkdirSync, rmSync } from "fs";
import { execFileSync } from "child_process";
const HERE = new URL(".", import.meta.url).pathname;
const ROOT = process.env.MTT_ROOT || new URL("../..", import.meta.url).pathname.replace(/\/$/, "");
const { chromium } = createRequire(ROOT + "/package.json")("playwright");
const BB = JSON.parse(readFileSync(HERE + "pin-bbox.json", "utf8"));
const PINS = JSON.parse(readFileSync(ROOT + "/data/pins.json", "utf8")).sizes.map((s) => ({ no: s.no, mm: s.mm, bb: BB[s.no] }));
const FPS = 30, DUR = 14.5, W = 1080, H = 1920;
const font = (pkg, name, w) => ["thai", "latin"].map((s) => `@font-face{font-family:"${name}";font-weight:${w};src:url("file://${ROOT}/node_modules/@fontsource/${pkg}/files/${pkg}-${s}-${w}-normal.woff2") format("woff2")}`).join("");
const pinDiv = (id, no) => `<div class="abs pin" id="${id}"><img src="file://${ROOT}/assets/img/products/pin-${no}.webp"></div>`;
const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><style>${font("kanit", "Kanit", 600)}${font("kanit", "Kanit", 500)}${font("anuphan", "Anuphan", 600)}
*{box-sizing:border-box;margin:0;padding:0}
body{width:${W}px;height:${H}px;background:#f6f5f0;isolation:isolate;overflow:hidden;position:relative;font-family:"Kanit",sans-serif;color:#101a30}
#bg{position:absolute;inset:0;background:#f6f5f0}
.abs{position:absolute;left:0;top:0}
.pin{overflow:hidden;mix-blend-mode:multiply;transform-origin:0 0;-webkit-mask-image:linear-gradient(to right,transparent 0,#000 7%,#000 95%,transparent 100%)}
.pin img{position:absolute;display:block;max-width:none;filter:brightness(1.05) contrast(1.12)}
.ctr{width:${W}px;text-align:center;line-height:1.18;white-space:nowrap}
.g{color:#0a8a43}
.num{font-size:42px;font-weight:600;text-align:center;width:120px;line-height:1}
.bar{height:10px;border-radius:5px;background:#12a150;width:60px}
.hl{font-family:"Anuphan",sans-serif;font-weight:600;font-size:54px;text-align:center;width:420px;line-height:1.25;color:#33405c}
.hl b{font-family:"Kanit";font-weight:600;font-size:66px;color:#101a30;display:block}
.base{height:6px;background:#101a30;border-radius:3px}
.dash{height:0;border-top:6px dashed #12a150}
.brk{width:8px;background:#12a150;border-radius:4px}
#mult{font-size:92px;font-weight:600;line-height:1;white-space:nowrap;transform-origin:0 50%}
#note{font-family:"Anuphan",sans-serif;font-weight:600;font-size:44px;color:#5b6680}
#gap{font-size:44px;font-weight:600;line-height:1;white-space:nowrap}
#uline{height:8px;border-radius:4px;background:#12a150}
</style></head><body>
<div id="bg"></div>
<div class="abs ctr" id="hook1" style="font-size:128px;font-weight:600">เข็มกลัด 10 เบอร์</div>
<div class="abs ctr g" id="hook2" style="font-size:112px;font-weight:600">ต่างกันแค่ไหน?</div>
<div class="abs ctr g" id="ro1" style="font-size:168px;font-weight:600"></div>
<div class="abs ctr" id="ro2" style="font-size:116px;font-weight:500"></div>
<div class="abs ctr" id="pay1" style="font-size:112px;font-weight:600">เบอร์ 7 ยาวกว่าเบอร์ 000</div>
<div class="abs ctr g" id="pay2" style="font-size:164px;font-weight:600">กว่า 4 เท่า</div>
<div class="abs ctr" id="end1" style="font-size:132px;font-weight:600">ครบ 10 เบอร์</div>
<div class="abs ctr g" id="end2" style="font-size:88px;font-weight:600">ขายยกกล่อง ส่งทั่วไทย</div>
<div class="abs ctr" id="end3" style="font-size:80px;font-weight:600">mtthardware.com</div>
<div class="abs ctr" id="end4" style="font-size:60px;font-weight:500;color:#33405c">LINE @wynnstools</div>
<div class="abs ctr" id="note">รูปย่อตามสัดส่วนความยาวจริง</div>
<div class="abs hl" id="hlA"><b>เบอร์ 000</b>19 มม.</div>
<div class="abs hl" id="hlB"><b>เบอร์ 7</b>85 มม.</div>
<div class="abs base" id="base"></div><div class="abs dash" id="dash"></div><div class="abs bar" id="bar"></div>
<div class="abs brk" id="brkA"></div><div class="abs brk" id="brkB"></div>
<div class="abs g" id="mult"></div><div class="abs g" id="gap">+9 มม.</div><div class="abs" id="uline"></div>
${PINS.map((p, i) => pinDiv("p" + i, p.no) + `<div class="abs num" id="n${i}">${p.no}</div>`).join("\n")}
${[1, 2, 3].map((j) => pinDiv("c" + j, PINS[0].no)).join("\n")}
<script>
const PINS=${JSON.stringify(PINS)}, W=${W}, DUR=${DUR}, FPS=${FPS};
// โซนปลอดภัยแนวนอน 62–938 px · เส้นฐานของแถวเข็มอยู่ที่ y=1180 (ทุกอย่างที่ต้องอ่านจบก่อน y≈1500)
const KB=8, KH=7.8, XL=62, XR=938, GAP=10, BASE=1180, HBASE=1330;
const T_TRANS=2.2, BEAT=[2.75,3.65,4.2,4.7,5.2,5.65,6.1,6.5,6.9,7.3], T_PAY=8.5, T_COPY=[8.9,9.25,9.6], T_X4=9.7, T_DASH=10.0, T_END=11.7;
const cl=(x,a,b)=>Math.max(a,Math.min(b,x)), seg=(t,a,b)=>cl((t-a)/(b-a),0,1);
const out=(u)=>1-Math.pow(1-u,3), io=(u)=>u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2, back=(u)=>{const c=1.70158;return 1+(c+1)*Math.pow(u-1,3)+c*Math.pow(u-1,2)};
const lerp=(a,b,u)=>a+(b-a)*u, $=(id)=>document.getElementById(id);
function set(el,x,y,o,s){el.style.transform="translate("+x.toFixed(2)+"px,"+y.toFixed(2)+"px) scale("+(s==null?1:s).toFixed(4)+")";el.style.opacity=(o==null?1:o).toFixed(3)}
// ขนาดเข็มที่ KB px/มม. — ตัวเข็มสูงเท่าความยาวจริง (bbox มีขอบเผื่อบนล่างรวม 8px)
function sizePin(el,p){const b=p.bb, s=KB*p.mm/(b.h-8), im=el.firstChild; el.style.width=b.w*s+"px"; el.style.height=b.h*s+"px"; im.style.width=b.W*s+"px"; im.style.left=-b.x*s+"px"; im.style.top=-b.y*s+"px"; return [b.w*s,b.h*s]}
PINS.forEach((p,i)=>{[p.w,p.h]=sizePin($("p"+i),p); p.lw=p.no.length===3?98:p.no.length===2?72:44});
[1,2,3].forEach((j)=>sizePin($("c"+j),PINS[0]));
// หาสเกล K ที่ทำให้ทั้งแถวพอดีโซนปลอดภัย (ช่องของแต่ละเบอร์กว้างเท่าตัวเข็มหรือเท่าป้ายเลข แล้วแต่อะไรกว้างกว่า)
let K=7.2; const slots=(k)=>PINS.map((p)=>Math.max(p.w*k/KB,p.lw));
while(slots(K).reduce((a,b)=>a+b,0)+GAP*9>XR-XL) K-=0.02;
{const s=slots(K); let x=XL+(XR-XL-(s.reduce((a,b)=>a+b,0)+GAP*9))/2; PINS.forEach((p,i)=>{p.cx=x+s[i]/2; x+=s[i]+GAP})}
function place(el,p,cx,base,k,o,dy){k=k/KB; el.style.transform="translate("+(cx-p.w*k/2).toFixed(2)+"px,"+(base-p.h*k+(dy||0)).toFixed(2)+"px) scale("+k.toFixed(4)+")"; el.style.opacity=o.toFixed(3)}
window.LAYOUT={K,cx:PINS.map(p=>Math.round(p.cx)),right:Math.round(PINS[9].cx+PINS[9].w*K/KB/2)};
window.seek=function(t){
  const tr=io(seg(t,T_TRANS,T_TRANS+0.7)), hookOut=seg(t,T_TRANS-0.05,T_TRANS+0.22);
  const push=1+0.05*seg(t,0,T_TRANS); // ดันกล้องเข้าช้า ๆ ช่วงฮุก
  set($("hook1"),0,270-30*hookOut,1-hookOut,1); set($("hook2"),0,430-30*hookOut,1-hookOut,1);
  const hA=330, hB=740;
  set($("hlA"),hA-210,HBASE+22,1-hookOut,1); set($("hlB"),hB-210,HBASE+22,1-hookOut,1);
  // ฮุก: แถบเขียววัดความสูงข้างเข็มทั้งสองตัว งอกจากฐานขึ้นไป (ตัวเล็กเสร็จก่อน ตัวใหญ่ลากยาวกว่า)
  [["brkA",0,hA,0.05,0.45],["brkB",9,hB,0.05,1.25]].forEach(([id,i,hx,a,b])=>{const u=out(seg(t,a,b)), full=PINS[i].mm*KH*push, el=$(id); el.style.height=(full*u).toFixed(1)+"px"; set(el,hx+PINS[i].w*KH*push/KB/2+10,HBASE-full*u,(u>0?1:0)*(1-hookOut),1)});
  // เข็มหัวท้าย (000 และ 7): จากตำแหน่งฮุก → ช่องของตัวเองในแถว
  const kk=lerp(KH*push,K,tr);
  place($("p0"),PINS[0],lerp(hA,PINS[0].cx,tr),lerp(HBASE,BASE,tr),kk,1);
  place($("p9"),PINS[9],lerp(hB,PINS[9].cx,tr),lerp(HBASE,BASE,tr),kk,1);
  // เข็มตัวกลาง 00..6 ตกลงมาทีละตัวตามจังหวะ
  for(let i=1;i<9;i++){const u=seg(t,BEAT[i]-0.02,BEAT[i]+0.28); place($("p"+i),PINS[i],PINS[i].cx,BASE,K*lerp(0.93,1,out(u)),cl(u*3,0,1),-110*(1-back(u)))}
  // เส้นฐาน หมายเหตุ และเลขเบอร์
  const baseIn=seg(t,T_TRANS+0.25,T_TRANS+0.7); $("base").style.width=(XR-XL+16)*out(baseIn)+"px"; set($("base"),XL-8,BASE+6,baseIn>0?1:0,1);
  let cur=-1; for(let i=0;i<10;i++) if(t>=BEAT[i]) cur=i;
  const inPay=t>=T_PAY, inEnd=t>=T_END, pout=seg(t,T_END-0.05,T_END+0.2);
  set($("note"),0,BASE+118,seg(t,T_TRANS+0.5,T_TRANS+0.8)*(1-pout),1);
  for(let i=0;i<10;i++){const n=$("n"+i), u=seg(t,BEAT[i],BEAT[i]+0.2), on=(i===cur&&!inPay)||(inPay&&!inEnd&&(i===0||i===9)); n.style.color=on?"#0a8a43":"#101a30"; set(n,PINS[i].cx-60,BASE+30+18*(1-out(u)),u,1)}
  // แถบเขียวใต้เบอร์ปัจจุบัน เลื่อนตามจังหวะ
  if(cur>=0&&!inPay){const prev=Math.max(cur-1,0), u=out(seg(t,BEAT[cur],BEAT[cur]+0.22)); set($("bar"),lerp(PINS[prev].cx,PINS[cur].cx,cur?u:1)-30,BASE+86,1,1)} else set($("bar"),0,BASE+86,0,1);
  // ตัวอ่านค่า: เบอร์ + มม. ของเข็มปัจจุบัน (เบอร์ 000 และเบอร์ 7 เด้งเข้าแรงกว่าตัวกลาง)
  if(cur>=0&&!inPay){const big=cur===0||cur===9, u=seg(t,BEAT[cur],BEAT[cur]+(big?0.3:0.16)); $("ro1").textContent="เบอร์ "+PINS[cur].no; $("ro2").textContent=PINS[cur].mm+" มม."; set($("ro1"),0,250+22*(1-out(u)),1,big?lerp(0.88,1,back(u)):1); set($("ro2"),0,450+22*(1-out(u)),1,1)} else {set($("ro1"),0,250,0,1); set($("ro2"),0,450,0,1)}
  // payoff: เอาเข็มเบอร์ 000 มาต่อกันทีละตัว ×1 → ×4 แล้วยังไม่ถึงหัวเข็มเบอร์ 7 (85 ÷ 19 = 4.47)
  const pv=inPay?(1-pout):0, pu=seg(t,T_PAY,T_PAY+0.35);
  set($("pay1"),0,246+26*(1-out(pu)),pv*cl(pu*3,0,1),0.66);
  set($("pay2"),0,366,pv*cl(seg(t,T_X4,T_X4+0.2)*3,0,1),lerp(0.88,1,back(seg(t,T_X4,T_X4+0.4))));
  let nx=1; T_COPY.forEach((tc,j)=>{const u=seg(t,tc-0.02,tc+0.26); if(t>=tc) nx=j+2; place($("c"+(j+1)),PINS[0],PINS[0].cx,BASE-(j+1)*PINS[0].mm*K,K*lerp(0.93,1,out(u)),pv*cl(u*3,0,1),-70*(1-back(u)))});
  const lastT=T_COPY[Math.max(nx-2,0)], mu=seg(t,lastT,lastT+0.22); $("mult").textContent="×"+Math.max(nx,2);
  set($("mult"),PINS[0].cx+44,BASE-3.5*PINS[0].mm*K-46,pv*seg(t,T_COPY[0],T_COPY[0]+0.12),lerp(0.8,1,back(mu)));
  const yTop=BASE-PINS[9].mm*K, xR=PINS[9].cx-PINS[9].w*K/KB/2-8, xL=PINS[0].cx-26, du=out(seg(t,T_DASH,T_DASH+0.5)), dw=(xR-xL)*du;
  $("dash").style.width=dw.toFixed(1)+"px"; set($("dash"),xR-dw,yTop-3,pv*(du>0?1:0),1);
  // ช่องว่างที่เหลือเหนือเข็ม 4 ตัว: 85 − (4 × 19) = 9 มม.
  const gu=seg(t,T_DASH+0.5,T_DASH+0.75); set($("gap"),PINS[0].cx+44,yTop+(PINS[9].mm-4*PINS[0].mm)*K/2-22+10*(1-out(gu)),pv*gu,1);
  // ปิดท้าย
  const e1=seg(t,T_END+0.1,T_END+0.45), e2=seg(t,T_END+0.4,T_END+0.75), e3=seg(t,T_END+0.8,T_END+1.15), e4=seg(t,T_END+1.05,T_END+1.4);
  set($("end1"),0,268+26*(1-out(e1)),cl(e1*3,0,1),1); set($("end2"),0,446+22*(1-out(e2)),cl(e2*3,0,1),1);
  set($("end3"),0,BASE+112+22*(1-out(e3)),cl(e3*3,0,1),1); set($("end4"),0,BASE+232+22*(1-out(e4)),cl(e4*3,0,1),1);
  const uu=out(seg(t,T_END+1.5,T_END+2.1)), uw=640*uu; $("uline").style.width=uw.toFixed(1)+"px"; set($("uline"),(W-640)/2,BASE+214,uu>0?1:0,1);
};
window.READY=Promise.all([document.fonts.ready,...[...document.images].map(i=>i.decode())]).then(()=>seek(0));
</script></body></html>`;
const TMP = HERE + ".clip.html"; writeFileSync(TMP, html);
const mode = process.argv[2] || "stills";
const b = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}); const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
await p.goto("file://" + TMP); await p.evaluate(() => window.READY);
console.log("layout", JSON.stringify(await p.evaluate(() => window.LAYOUT)));
if (mode === "stills") {
  const ts = (process.argv[3] || "0,1.2,2.5,3,5.2,7.6,9.0,9.9,11,12.4,14.5").split(",").map(Number);
  mkdirSync(HERE + ".stills", { recursive: true });
  for (const t of ts) { await p.evaluate((t) => seek(t), t); await p.screenshot({ path: `${HERE}.stills/t${String(t).replace(".", "_")}.png` }); }
  console.log("stills", ts.join(" "));
} else {
  rmSync(HERE + ".frames", { recursive: true, force: true }); mkdirSync(HERE + ".frames");
  const N = Math.round(DUR * FPS);
  for (let f = 0; f < N; f++) { await p.evaluate((t) => seek(t), f / FPS); await p.screenshot({ path: `${HERE}.frames/${String(f).padStart(5, "0")}.jpg`, type: "jpeg", quality: 96 }); }
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", HERE + ".frames/%05d.jpg", "-vf", "format=yuv420p", "-c:v", "libx264", "-profile:v", "high", "-preset", "slow", "-crf", "18", "-r", String(FPS), "-movflags", "+faststart", HERE + "safety-pin-10-sizes.mp4"]);
  rmSync(HERE + ".frames", { recursive: true, force: true });
  console.log("rendered", N, "frames");
}
console.log("errors", errs); await b.close(); rmSync(TMP, { force: true });
