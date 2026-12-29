// 색칠공부 검사: node test/check.mjs [kids-hub 폴더] [화면을 담을 폴더]   (Mac의 Chrome을 화면 없이 띄움)
// kids-hub의 shared/tt.js가 kids-coloring을 알아야 통과한다.
import http from 'node:http';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';import {spawn} from 'node:child_process';
const app=path.join(import.meta.dirname,'..'),hub=path.resolve(process.argv[2]||path.join(app,'../kids-hub')),shots=process.argv[3];
const TYPE={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',png:'image/png'};
const server=http.createServer((q,r)=>{const p=decodeURIComponent(q.url.split('?')[0]).replace(/\/$/,'/index.html'),m=p.match(/^\/kids-(hub|coloring)\/(.*)/),f=m&&path.join(m[1]==='hub'?hub:app,m[2]);
  if(!f||!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':TYPE[path.extname(f).slice(1)]||'application/octet-stream'});r.end(fs.readFileSync(f))});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const root=`http://127.0.0.1:${server.address().port}`,URL0=root+'/kids-coloring/?mock=1',home=fs.mkdtempSync(path.join(os.tmpdir(),'coloring-'));
const chrome=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new','--remote-debugging-port=0','--no-first-run','--user-data-dir='+home,'about:blank'],{stdio:['ignore','ignore','pipe']});
const port=await new Promise((ok,no)=>{let s='';chrome.stderr.on('data',d=>{s+=d;const m=s.match(/127\.0\.0\.1:(\d+)/);if(m)ok(m[1])});chrome.on('exit',()=>no(new Error('Chrome이 안 뜸'+s)))});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
try{
  const page=(await(await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t=>t.type==='page'),ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
  let n=0;const calls=new Map,errors=[];
  ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const[ok,no]=calls.get(m.id);m.error?no(new Error(m.error.message)):ok(m.result)}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description)};
  const cdp=(method,params={})=>new Promise((ok,no)=>{calls.set(++n,[ok,no]);ws.send(JSON.stringify({id:n,method,params}))});
  const js=async s=>{const r=await cdp('Runtime.evaluate',{expression:s,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw new Error(s+'\n'+r.exceptionDetails.exception?.description);return r.result.value};
  const until=async s=>{for(let i=0;i<100;i++){try{if(await js(s))return}catch{}await wait(50)}await shot('멈춘곳').catch(()=>{});throw new Error('기다려도 안 됨: '+s+' / '+await js(`JSON.stringify([location.href,cur,!!cells,$('#draw').hidden,!!document.querySelector('.tt-veil'),document.hidden])`).catch(e=>e.message)+errors)};
  const size=(width,height)=>cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:2,mobile:true});
  const touch=(type,...p)=>cdp('Input.dispatchTouchEvent',{type,touchPoints:p.map(([x,y],id)=>({x,y,id}))});
  const go=async(url=URL0)=>{await cdp('Page.navigate',{url});await until(`location.href===${JSON.stringify(url)}&&document.readyState==='complete'&&typeof cards==='object'`)};
  const tap=async s=>{const[x,y]=await js(`(()=>{const r=document.querySelector(${JSON.stringify(s)}).getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]})()`);await touch('touchStart',[x,y]);await touch('touchEnd')};
  const openPic=async i=>{await tap(`#six button:nth-child(${i})`);await until(`cur===${i-1}&&cells&&!$('#draw').hidden`)};
  const spot=(x,y)=>js(`(()=>{const r=$('#paper').getBoundingClientRect();return[r.x+r.width*${x},r.y+r.height*${y}]})()`);
  const rub=async(lift=true,y=.5)=>{for(let i=0;i<=20;i++)await touch(i?'touchMove':'touchStart',await spot(.1+i*.04,y));if(lift)await touch('touchEnd')};
  // 칠한 점 수, 그 점들이 든 칸, 그림 전체 해시
  const ink=()=>js(`(()=>{const d=paint.getImageData(0,0,W,H).data,s=new Set;let n=0,h=0;for(let i=0;i<cells.length;i++){if(d[i*4+3]){n++;s.add(cells[i])}h=(h*31+d[i*4]+d[i*4+3])|0}return{n,cells:[...s],h}})()`);
  const person=id=>js(`localStorage.setItem('tt.profile',JSON.stringify({id:'${id}',name:'${id}',kind:'child',daily_minutes:40}))`);
  const shot=async name=>{if(shots)fs.writeFileSync(path.join(shots,name+'.png'),Buffer.from((await cdp('Page.captureScreenshot')).data,'base64'))};
  // 문·멈춤·도구·종이가 서로 겹치지 않고 화면 안에 있는지
  const layout=async what=>assert.deepEqual(await js(`(()=>{const e=[...document.querySelectorAll('button,a,#paper')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'),bad=[];
    const R=e.map(x=>x.getBoundingClientRect()),name=x=>x.id||x.getAttribute('aria-label');
    if(!e.some(x=>x.className==='tt-home')||!e.some(x=>x.className==='tt-stop'))bad.push('문이나 멈춤이 없음');
    R.forEach((a,i)=>{if(a.left<-1||a.top<-1||a.right>innerWidth+1||a.bottom>innerHeight+1)bad.push(name(e[i])+' 화면 밖');
      R.forEach((b,j)=>{if(j>i&&a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1)bad.push(name(e[i])+' × '+name(e[j]))})});return bad})()`),[],what);

  await cdp('Page.enable');await cdp('Runtime.enable');await cdp('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
  for(const[w,h]of[[1180,820],[1133,670],[390,844]]){await size(w,h);await go();await wait(200);await layout(`고르기 ${w}`);await shot(`고르기-${w}`);await openPic(1);await wait(200);await layout(`칠하기 ${w}`);await shot(`칠하기-${w}`)}
  console.log('ok 화면: 문·멈춤·도구·종이가 안 겹침 (1180×820, 1133×670, 390×844)');

  await size(1180,820);await go();await openPic(1);
  for(const y of [.15,.35,.6,.7,.8,.93]){await rub(true,y);const k=await ink();assert.ok(k.n>50,'호랑이 칠해짐 '+y);assert.equal(k.cells.length,1,'호랑이 한 칸 안에만 '+y);await tap('#undo')}
  // 그림과 칸이 짝인지: 칸이 바뀌는 자리에는 검은 선이 있어야 함
  for(let i=1;i<=6;i++){const off=await js(`(async()=>{const a=mk().getContext('2d'),b=mk().getContext('2d');a.fillStyle='#fff';a.fillRect(0,0,W,H);a.drawImage(await load('art/l${i}.png'),0,0,W,H);b.drawImage(await load('art/c${i}.png'),0,0);
    const l=a.getImageData(0,0,W,H).data,c=b.getImageData(0,0,W,H).data;let n=0,bad=0;for(let k=0;k<W*H-1;k++)if((k+1)%W&&(c[k*4]!==c[k*4+4]||c[k*4+1]!==c[k*4+5])){n++;if(Math.min(l[k*4],l[k*4+4])>128)bad++}return bad/n})()`);console.log('   그림과 칸',i,'어긋남',(off*100).toFixed(2)+'%');assert.ok(off<.02,i+'번 그림과 칸이 어긋남')}
  await rub();const one=await ink();
  assert.ok(one.n>500,'칠해짐');assert.equal(one.cells.length,1,'한 칸 안에만');
  assert.ok(await js(`new Set(Array.from({length:960},(_,x)=>cells[448*W+120+x])).size>3`),'여러 칸을 지나가며 문질렀음');
  await tap('#rub');await rub();await rub();assert.ok((await ink()).n<one.n*.02,'지우개');
  await tap('#undo');await tap('#undo');assert.equal((await ink()).h,one.h,'되돌리기');await tap('#rub');
  const[cx,cy]=await spot(.5,.5);await touch('touchStart',[cx-50,cy]);await touch('touchStart',[cx-50,cy],[cx+50,cy]);
  for(let i=1;i<=5;i++)await touch('touchMove',[cx-50-i*20,cy],[cx+50+i*20,cy]);await touch('touchEnd');
  assert.ok(await js('view.s>2'),'확대');assert.equal((await ink()).h,one.h,'확대할 때는 안 칠해짐');
  console.log('ok 칠하기, 칸 밖으로 안 샘, 지우개, 되돌리기, 확대');

  // 여섯 장: 손을 떼자마자 나가도, 문지르는 중에 나가도 남는지
  await person('A');const A=[];
  for(let i=1;i<=6;i++){await go();await openPic(i);await rub(i%2===1);if(i%2===0)await wait(100);A.push(await ink());assert.equal(A.at(-1).cells.length,1,i+'번 한 칸 안에만');await cdp('Page.navigate',{url:'about:blank'});await until(`location.href==='about:blank'`);if(i%2===0)await touch('touchEnd').catch(()=>{})}
  const all=async()=>{const o=[];for(let i=1;i<=6;i++){await go();await openPic(i);o.push(await ink())}return o};
  assert.deepEqual(await all(),A,'여섯 장이 그대로');
  await go();await until(`cards.every(c=>c.getImageData(0,0,W,H).data.some(v=>v))`);await shot('고르기-칠한것');
  console.log('ok 여섯 장 저장: 바로 나가도 남음');
  await person('B');assert.ok((await all()).every(x=>x.n===0),'다른 사람은 빈 그림');
  await tap('.b[data-b="1"]');await rub();const b=(await ink()).h;await person('A');assert.deepEqual(await all(),A,'앞 사람 그림이 그대로');
  await person('B');assert.equal((await all())[5].h,b,'둘째 사람 것도 남음');
  console.log('ok 사람 바꾸기: 안 섞이고 안 덮임');

  await cdp('Page.navigate',{url:'about:blank'});await until(`location.href==='about:blank'`);
  await cdp('Page.navigate',{url:URL0+'&ttfake=20'});await until(`document.querySelector('.tt-veil')`);console.log('ok 20분 놀면 쉬어 가자고 함');
  await go();await openPic(5);await until(`$('#sheetprint img').complete`);
  await cdp('Emulation.setEmulatedMedia',{media:'print'});assert.ok(await js(`(()=>{const a=$('#sheetprint').getBoundingClientRect(),b=$('#sheetprint img').getBoundingClientRect();return a.width>0&&['left','top','right','bottom'].every(k=>Math.abs(a[k]-b[k])<2)})()`),'그림이 잘리지 않음');await cdp('Emulation.setEmulatedMedia',{media:''});
  const pdf=Buffer.from((await cdp('Page.printToPDF',{preferCSSPageSize:true,printBackground:true})).data,'base64');
  if(shots)fs.writeFileSync(path.join(shots,'인쇄.pdf'),pdf);const s=pdf.toString('latin1');
  assert.equal(s.match(/\/Type\s*\/Page\b/g).length,1,'한 장');const[,pw,ph]=s.match(/\/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)/);assert.ok(Math.abs(pw-595)<2&&Math.abs(ph-842)<2,'A4');
  console.log('ok 인쇄: 옆으로 돌린 그림이 A4 한 장에');
  assert.deepEqual(errors,[]);
}finally{chrome.removeAllListeners('exit');chrome.kill();server.close();await wait(500);fs.rmSync(home,{recursive:true,force:true,maxRetries:5})}
process.exit(); // 열린 연결이 남아 있어도 바로 끝냄
