import { chromium } from 'playwright';
const pages=(process.argv[2]||'Main2,Work2,Case2,Writing2,Post2,About2,Uses2').split(',');
const w=+(process.argv[3]||1440);
const b=await chromium.launch({executablePath:process.env.HOME+'/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome'});
const ctx=await b.newContext({viewport:{width:w,height:900},reducedMotion:'reduce'});
for(const n of pages){const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  await p.goto(`http://localhost:8765/${n}.dc.html`,{waitUntil:'networkidle'});
  try{await p.waitForSelector('body[data-rendered]',{timeout:15000})}catch(e){errs.push('no render')}
  await p.waitForTimeout(1200);
  const h=await p.evaluate(()=>document.documentElement.scrollHeight);
  await p.screenshot({path:`../shots/board/${n}-${w}.png`,fullPage:true});
  console.log(n,w,'h='+h,'errors:',errs.length,errs.slice(0,2).join(' | ').slice(0,200));await p.close();}
await b.close();
