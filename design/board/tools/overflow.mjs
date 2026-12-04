import { chromium } from 'playwright';
const b=await chromium.launch({executablePath:process.env.HOME+'/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome'});
const p=await b.newPage({viewport:{width:390,height:844}});
await p.goto('http://localhost:8765/'+process.argv[2]+'.dc.html',{waitUntil:'networkidle'});await p.waitForSelector('body[data-rendered]');await p.waitForTimeout(2500);
const r=await p.evaluate(()=>{const W=document.documentElement.clientWidth;const out=[];for(const el of document.querySelectorAll('body *')){const b=el.getBoundingClientRect();if(b.right>W+1&&b.width>0&&b.width<2000){let sc=false;for(let e=el.parentElement;e;e=e.parentElement){const o=getComputedStyle(e).overflowX;if(o==='auto'||o==='scroll'||o==='hidden'||o==='clip'){sc=true;break}}if(!sc)out.push(el.tagName.toLowerCase()+' style='+(el.getAttribute('style')||'').slice(0,120)+' | parent='+(el.parentElement.getAttribute('style')||el.parentElement.className).slice(0,80)+' right='+Math.round(b.right))}}return out.slice(0,6)});
console.log(r.join('\n'));await b.close();
