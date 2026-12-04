import { chromium } from 'playwright';
const pages=(process.argv[2]||'Main2,Work2,Case2,Writing2,Post2,About2,Uses2').split(',');
const modes=(process.argv[3]||'d,m').split(',');
const b=await chromium.launch({executablePath:process.env.HOME+'/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome'});
for (const [w,h,tag] of [[1440,900,'d'],[390,844,'m']].filter(m=>modes.includes(m[2]))) {
  const ctx=await b.newContext({viewport:{width:w,height:h}});
  for(const n of pages){const p=await ctx.newPage();
    await p.goto(`http://localhost:8765/${n}.dc.html`,{waitUntil:'networkidle'});await p.waitForSelector('body[data-rendered]');
    await p.waitForTimeout(n==='Main2'?5200:2600);
    const total=await p.evaluate(()=>document.documentElement.scrollHeight);
    const over=await p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
    let i=0;for(let y=0;y<total;y+=h-60){await p.evaluate(v=>window.scrollTo(0,v),y);await p.waitForTimeout(450);await p.screenshot({path:`../shots/review/${n}-${tag}-${String(i).padStart(2,'0')}.png`});i++}
    console.log(n,tag,'height',total,'frames',i,'h-overflow',over);await p.close();}
  await ctx.close();}
await b.close();
