import pw from "playwright"; const { chromium } = pw;
import http from 'http'; import { readFileSync, existsSync, statSync } from 'fs'; import { extname, join, resolve } from 'path';
const root=resolve(process.argv[2] || process.cwd()); // รับ root จาก argv หรือ cwd — รันใน CI/เครื่องไหนก็ได้ (เลิก hardcode path)
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.xml':'application/xml','.txt':'text/plain','.json':'application/json'};
const server=http.createServer((req,res)=>{let p=decodeURIComponent(req.url.split('?')[0]).replace(/^\/en\/assets\//,'/assets/');if(p.endsWith('/'))p+='index.html';let f=join(root,p);if(existsSync(f)&&statSync(f).isDirectory())f=join(f,'index.html');if(existsSync(f)&&statSync(f).isFile()){res.writeHead(200,{'Content-Type':mime[extname(f)]||'text/plain'});res.end(readFileSync(f));}else{res.writeHead(404);res.end('nf');}});
await new Promise(r=>server.listen(0,r));const port=server.address().port;const base='http://localhost:'+port;
// ตั้ง CHROMIUM_PATH ได้ ถ้าเครื่องมี Chromium อยู่แล้วแต่เวอร์ชันไม่ตรงกับที่ Playwright ดาวน์โหลด
const b=await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const pages=['/', '/products', '/index.html','/products/index.html','/products/tools.html', '/products/tools-holding.html', '/products/tools-automotive.html', '/products/tools-wrenches.html', '/products/tools-electrical.html', '/products/tools-screwdrivers.html','/products/tools-cutting.html','/products/tools-cutter.html','/products/tools-padlock.html','/products/tools-striking.html','/products/tools-garden.html','/products/tools-upholster.html','/products/tools-measuring.html','/products/tools-blades.html','/products/tools-soldering.html','/products/tools-hydraulic.html','/products/mtt-brand.html','/products/safety-pins.html', '/products/safety-pins-wholesale.html', '/products/safety-pins-canvas.html','/products/safety-pins-running.html','/products/safety-pins-tags.html','/products/safety-pins-lion-brand.html','/products/safety-pins-diaper.html', '/products/safety-pins-laundry.html', '/products/safety-pins-craft.html','/articles/which-safety-pin-size.html','/products/safety-pins-000.html','/products/safety-pins-00.html','/products/safety-pins-0.html','/products/safety-pins-1.html','/products/safety-pins-2.html','/products/safety-pins-3.html','/products/safety-pins-4.html','/products/safety-pins-5.html','/products/safety-pins-6.html','/products/safety-pins-7.html','/products/jet-lighter.html','/articles/jet-lighter-compact-or-large.html','/articles/jet-lighter-wholesale-margin.html','/articles/which-jet-lighter-brand.html','/articles/jet-lighter-wont-light.html','/articles/safety-pins-how-many-boxes.html','/articles','/privacy.html','/404.html'];
// หน้าอังกฤษ (/en/...) ทุกหน้าใน sitemap
pages.push(...[...readFileSync(join(root,'sitemap.xml'),'utf8').matchAll(/<loc>https:\/\/mtthardware\.com(\/en[^<]*)<\/loc>/g)].map(m=>m[1]));
// หน้าไทยทุกหน้าใน sitemap ที่ยังไม่อยู่ในรายการข้างบน (หน้าที่ generator สร้างเพิ่มจะถูกตรวจเองโดยไม่ต้องมาแก้รายการ)
for(const m of readFileSync(join(root,'sitemap.xml'),'utf8').matchAll(/<loc>https:\/\/mtthardware\.com(\/[^<]*)<\/loc>/g)){ if(!m[1].startsWith('/en')&&!pages.includes(m[1])) pages.push(m[1]); }
const seen=new Set(); const broken=[]; const anchors=[];
/* ทำงานพร้อมกันทีละ N หน้า — เดิมเปิดทีละหน้าเรียงกัน และเปิดหน้าปลายทางใหม่ทุก anchor (1,400+ ครั้ง) ใช้ราว 15 นาที
   ตอนนี้เปิดหน้าปลายทางครั้งเดียวแล้วตรวจ anchor ของหน้านั้นทั้งชุด ผลตรวจเท่าเดิม */
const N=Number(process.env.LINKS_CONCURRENCY||6);
async function pool(items,fn){let i=0;await Promise.all(Array.from({length:Math.min(N,items.length)},async()=>{while(i<items.length){const k=i++;await fn(items[k]);}}));}
await pool(pages,async path=>{
  const p=await b.newPage();
  await p.goto(base+path,{waitUntil:'domcontentloaded',timeout:30000}); await p.waitForTimeout(400);
  const links=await p.evaluate(()=>[...document.querySelectorAll('a[href]')].map(a=>a.getAttribute('href')));
  for(const href of links){
    if(!href||href.startsWith('http')||href.startsWith('tel:')||href.startsWith('mailto:')||href==='#') continue;
    const [file,frag]=href.split('#');
    if(file){
      const url=new URL(file, base+path).pathname;
      if(!seen.has(url)){ seen.add(url);
        const res=await p.evaluate(async u=>{const r=await fetch(u);return r.status;},url);
        if(res!==200) broken.push(path+' → '+href+' ('+res+')');
      }
    }
    if(frag) anchors.push({from:path, to:file?new URL(file,base+path).pathname:path, frag});
  }
  await p.close();
});
// ตรวจ anchor targets: รวมตามหน้าปลายทาง เปิดหน้าละครั้ง
const byTarget=new Map();
for(const a of anchors){ if(!byTarget.has(a.to)) byTarget.set(a.to,[]); byTarget.get(a.to).push(a); }
await pool([...byTarget.keys()],async to=>{
  const p=await b.newPage();
  await p.goto(base+to,{waitUntil:'domcontentloaded',timeout:30000}); await p.waitForTimeout(500);
  const list=byTarget.get(to);
  const ok=await p.evaluate(ids=>ids.map(id=>!!document.getElementById(id)),list.map(a=>a.frag));
  list.forEach((a,k)=>{ if(!ok[k]) broken.push(a.from+' → '+a.to+'#'+a.frag+' (anchor missing)'); });
  await p.close();
});
const brokenList=[...new Set(broken)].sort();
console.log(brokenList.length?('BROKEN:\n'+brokenList.join('\n')):'ลิงก์ภายในทุกตัว OK ('+seen.size+' ไฟล์, '+anchors.length+' anchors)');
if(process.env.GITHUB_ACTIONS) brokenList.forEach(b=>console.log('::error title=linkcheck::'+b));
await b.close();server.close();
process.exit(brokenList.length ? 1 : 0); // ให้ CI fail เมื่อเจอลิงก์/anchor เสีย
