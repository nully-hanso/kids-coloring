// 얀의 물감 검사: node test/check.mjs [kids-hub 폴더] [화면을 담을 폴더]   (Mac의 Chrome을 화면 없이 여러 개 띄워 같이 돌림)
// kids-hub의 shared/tt.js가 kids-coloring을 알아야 통과한다.
import http from 'node:http';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';import {spawn} from 'node:child_process';
const app=path.join(import.meta.dirname,'..'),hub=path.resolve(process.argv[2]||path.join(app,'../kids-hub')),shots=process.argv[3];
const TYPE={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',png:'image/png'};
const server=http.createServer((q,r)=>{const p=decodeURIComponent(q.url.split('?')[0]).replace(/\/$/,'/index.html'),m=p.match(/^\/kids-(hub|coloring)\/(.*)/),f=m&&path.join(m[1]==='hub'?hub:app,m[2]);
  if(!f||!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':TYPE[path.extname(f).slice(1)]||'application/octet-stream'});r.end(fs.readFileSync(f))});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const root=`http://127.0.0.1:${server.address().port}`,URL0=root+'/kids-coloring/?mock=1';
const wait=ms=>new Promise(r=>setTimeout(r,ms));

async function session(part){
  const home=fs.mkdtempSync(path.join(os.tmpdir(),'coloring-'));
  const chrome=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new','--remote-debugging-port=0','--no-first-run','--user-data-dir='+home,'about:blank'],{stdio:['ignore','ignore','pipe']});
  try{
    const port=await new Promise((ok,no)=>{let s='';chrome.stderr.on('data',d=>{s+=d;const m=s.match(/127\.0\.0\.1:(\d+)/);if(m)ok(m[1])});chrome.on('exit',()=>no(new Error('Chrome이 안 뜸'+s)))});
    const page=(await(await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t=>t.type==='page'),ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
    let n=0;const calls=new Map,errors=[];
    ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const[ok,no]=calls.get(m.id);m.error?no(new Error(m.error.message)):ok(m.result)}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description)};
    const cdp=(method,params={})=>new Promise((ok,no)=>{calls.set(++n,[ok,no]);ws.send(JSON.stringify({id:n,method,params}))});
    const js=async s=>{const r=await cdp('Runtime.evaluate',{expression:s,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw new Error(s+'\n'+r.exceptionDetails.exception?.description);return r.result.value};
    const shot=async name=>{if(shots)fs.writeFileSync(path.join(shots,name+'.png'),Buffer.from((await cdp('Page.captureScreenshot')).data,'base64'))};
    const until=async s=>{for(let i=0;i<100;i++){try{if(await js(s))return}catch{}await wait(50)}await shot('멈춘곳').catch(()=>{});throw new Error('기다려도 안 됨: '+s+' '+errors)};
    const size=(width,height)=>cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:2,mobile:true});
    const touch=(type,...p)=>cdp('Input.dispatchTouchEvent',{type,touchPoints:p.map(([x,y],id)=>({x,y,id}))});
    const pen=(type,[x,y],force)=>cdp('Input.dispatchMouseEvent',type==='Hover'?{type:'mouseMoved',x,y,pointerType:'pen'}:{type:'mouse'+type,x,y,force,pointerType:'pen',button:'left',buttons:type==='Released'?0:1,clickCount:1});
    const go=async(url=URL0)=>{await cdp('Page.navigate',{url:'about:blank'});await until(`location.href==='about:blank'`);await cdp('Page.navigate',{url});await until(`document.readyState==='complete'&&typeof items==='object'&&ready`)};
    const tap=async s=>{const[x,y]=await js(`(()=>{const e=document.querySelector(${JSON.stringify(s)});if(e.closest('#pick'))e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]})()`);await touch('touchStart',[x,y]);await touch('touchEnd')};
    const opened=i=>until(`cur===${i-1}&&cells&&!$('#draw').hidden`);
    // 처음 화면의 i번 자리 → (칠한 것이 있으면 벽) → 새 종이, 또는 벽에서 k번째로 걸린 그림
    const enter=async i=>{if(await js('room>=0'))await tap('#up');await tap(`.spot:nth-child(${i})>button`)};
    const openPic=async i=>{await enter(i);if(await js('room>=0'))await tap('#kept .pad');await opened(i)};
    const openMine=async(k,i)=>{await enter(i);await tap(`.hang:nth-child(${k}) .sheet`);await opened(i)};
    const back=async()=>{await tap('#back');await until(`!$('#pick').hidden`)};
    const rested=()=>until(`items.every(t=>!t.raw)`);
    const spot=(x,y)=>js(`(()=>{const r=$('#paper').getBoundingClientRect();return[r.x+r.width*${x},r.y+r.height*${y}]})()`);
    const rub=async(lift=true,y=.5)=>{for(let i=0;i<=20;i++)await touch(i?'touchMove':'touchStart',await spot(.1+i*.04,y));if(lift)await touch('touchEnd')};
    // 칠한 점 수, 그 점들이 든 칸, 그림 전체 해시
    const ink=()=>js(`(()=>{const d=paint.getImageData(0,0,W,H).data,s=new Set;let n=0,h=0;for(let i=0;i<cells.length;i++){if(d[i*4+3]){n++;s.add(cells[i])}h=(h*31+d[i*4]+d[i*4+3])|0}return{n,cells:[...s],h}})()`);
    // 붓 굵기: 하늘(넓은 칸)에 짧은 줄을 긋고 세로로 칠해진 화면 pt. 그림에 남기지 않음
    const thick=()=>js(`(()=>{const d=paint.getImageData(0,0,W,H).data;let a=H,b=-1;for(let i=0;i<W*H;i++)if(d[i*4+3]>127){const y=i/W|0;a=Math.min(a,y);b=Math.max(b,y)}return(b-a+1)*base*view.s})()`);
    const person=id=>js(`localStorage.setItem('tt.profile',JSON.stringify({id:'${id}',name:'${id}',kind:'child',daily_minutes:40}))`);
    await cdp('Page.enable');await cdp('Runtime.enable');await cdp('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});await size(1180,820);await go();
    await part({cdp,js,shot,until,size,touch,pen,go,tap,enter,openPic,openMine,back,rested,spot,rub,ink,thick,person});
    assert.deepEqual(errors,[]);
  }finally{chrome.removeAllListeners('exit');chrome.kill();await wait(500);fs.rmSync(home,{recursive:true,force:true,maxRetries:5})}
}

const parts={
  async 화면({js,shot,size,go,enter,openPic,rub,back,tap,cdp,until}){
    // 문·멈춤·도구·종이가 서로 겹치지 않고, 칠하는 화면은 모두 화면 안에 있는지
    const layout=async(what,inside)=>assert.deepEqual(await js(`(()=>{const e=[...document.querySelectorAll('button,a,#paper')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'),bad=[];
      const wall=$('#wall').getBoundingClientRect(),R=e.map(x=>{const r=x.getBoundingClientRect();return x.closest('#wall')?{left:r.left,right:r.right,top:r.top,bottom:Math.min(r.bottom,wall.bottom)}:r}),name=x=>x.id||x.getAttribute('aria-label');
      if(!e.some(x=>x.className==='tt-home')||!e.some(x=>x.className==='tt-stop'))bad.push('문이나 멈춤이 없음');
      R.forEach((a,i)=>{if(${inside}&&(a.left<-1||a.top<-1||a.right>innerWidth+1||a.bottom>innerHeight+1))bad.push(name(e[i])+' 화면 밖');
        R.forEach((b,j)=>{if(j>i&&a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1)bad.push(name(e[i])+' × '+name(e[j]))})});return bad})()`),[],what);
    for(const[w,h]of[[1180,820],[1133,670],[390,844]]){await size(w,h);await go();await wait(200);await layout(`고르기 ${w}`,true);await shot(`고르기-${w}`);await openPic(1);await wait(200);await layout(`칠하기 ${w}`,true);await shot(`칠하기-${w}`)}
    await go();for(let i=1;i<=5;i++){await size(1180,820);await openPic(5);await rub(true,.1+i*.15);await back();if(i<3){await openPic(i);await rub();await back()}
      for(const[w,h]of[[1180,820],[1133,670],[390,844]]){await size(w,h);await wait(150);await enter(5);await layout(`벽 ${i}장 ${w}`,true);await shot(`벽-${i}장-${w}`);
        if(i===2){await tap('#box');await tap('.hang .sheet');await wait(500);await layout(`바구니 ${w}`,true);await shot(`바구니-${w}`);await tap('#kept .sheet');await wait(500)}
        await tap('#up');await layout(`처음 ${i}장 ${w}`,true);await shot(`처음-${i}장-${w}`)}}
    await size(1180,820);await go(URL0+'&ttfake=20');await until(`document.querySelector('.tt-veil')`);
    await go();await openPic(5);await until(`$('#sheetprint img').complete`);
    await cdp('Emulation.setEmulatedMedia',{media:'print'});assert.ok(await js(`(()=>{const a=$('#sheetprint').getBoundingClientRect(),b=$('#sheetprint img').getBoundingClientRect();return a.width>0&&['left','top','right','bottom'].every(k=>Math.abs(a[k]-b[k])<2)})()`),'그림이 잘리지 않음');await cdp('Emulation.setEmulatedMedia',{media:''});
    const pdf=Buffer.from((await cdp('Page.printToPDF',{preferCSSPageSize:true,printBackground:true})).data,'base64');
    if(shots)fs.writeFileSync(path.join(shots,'인쇄.pdf'),pdf);const s=pdf.toString('latin1');
    assert.equal(s.match(/\/Type\s*\/Page\b/g).length,1,'한 장');const[,pw,ph]=s.match(/\/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)/);assert.ok(Math.abs(pw-595)<2&&Math.abs(ph-842)<2,'A4');
  },
  async 칠하기({js,touch,tap,openPic,spot,rub,ink}){
    await openPic(1);
    for(const y of [.15,.35,.6,.7,.8,.93]){await rub(true,y);const k=await ink();assert.ok(k.n>50,'호랑이 칠해짐 '+y);assert.equal(k.cells.length,1,'호랑이 한 칸 안에만 '+y);await tap('#undo')}
    // 그림과 칸이 짝인지: 칸이 바뀌는 자리에는 검은 선이 있어야 함
    for(let i=1;i<=6;i++){const off=await js(`(async()=>{const a=mk().getContext('2d'),b=mk().getContext('2d');a.fillStyle='#fff';a.fillRect(0,0,W,H);a.drawImage(await load('art/l${i}.png'),0,0,W,H);b.drawImage(await load('art/c${i}.png'),0,0);
      const l=a.getImageData(0,0,W,H).data,c=b.getImageData(0,0,W,H).data;let n=0,bad=0;for(let k=0;k<W*H-1;k++)if((k+1)%W&&(c[k*4]!==c[k*4+4]||c[k*4+1]!==c[k*4+5])){n++;if(Math.min(l[k*4],l[k*4+4])>128)bad++}return bad/n})()`);assert.ok(off<.02,i+'번 그림과 칸이 어긋남 '+off)}
    await rub();const one=await ink();assert.equal(one.cells.length,1,'한 칸 안에만');
    assert.ok(await js(`new Set(Array.from({length:960},(_,x)=>cells[448*W+120+x])).size>3`),'여러 칸을 지나가며 문질렀음');
    await tap('#rub');await rub();await rub();assert.equal(await js(`paint.getImageData(0,0,W,H).data.filter((v,i)=>i%4===3&&v>40).length`),0,'지우개');
    await tap('#undo');await tap('#undo');assert.equal((await ink()).h,one.h,'되돌리기');await tap('#rub');
    const[cx,cy]=await spot(.5,.5);await touch('touchStart',[cx-50,cy]);await touch('touchStart',[cx-50,cy],[cx+50,cy]);
    for(let i=1;i<=5;i++)await touch('touchMove',[cx-50-i*20,cy],[cx+50+i*20,cy]);await touch('touchEnd');
    assert.ok(await js('view.s>2'),'확대');assert.equal((await ink()).h,one.h,'확대할 때는 안 칠해짐');
  },
  async '붓과 펜슬'({js,touch,pen,tap,openPic,spot,ink,thick}){
    await openPic(3);const A=await spot(.05,.05),B=await spot(.12,.05); // 하늘
    const near=(a,b,what)=>assert.ok(Math.abs(a-b)<=1.6,`${what}: ${a.toFixed(1)}pt (바라는 값 ${b})`);
    const undo=async()=>{await tap('#undo');assert.equal((await ink()).n,0,'되돌리면 빈 종이')};
    assert.equal(await js('brush'),1,'처음은 중간 붓');
    for(const[b,w]of[[0,28],[1,12],[2,5]]){await tap(`.b[data-b="${b}"]`);await touch('touchStart',A);await touch('touchMove',B);await touch('touchEnd');near(await thick(),w,'붓 '+b);await undo()}
    await tap('.b[data-b="0"]');
    const draw=async p=>{await pen('Pressed',A,p);await pen('Moved',B,p);await pen('Released',B,0)};
    for(const p of [0,.5]){await draw(p);near(await thick(),28,'힘을 모르는 펜 '+p);await undo()}
    // 힘마다 굵기(배): 살살과 보통이 뚜렷이 다르고, 가는 붓을 아주 살살 그어도 보임
    for(const b of [0,1,2]){await tap(`.b[data-b="${b}"]`);const w=[];for(const p of [.02,.1,.25,.5001,1]){await draw(p);w.push(await thick());await undo()}
      console.log(`   붓 ${[28,12,5][b]}pt, 힘 0.02 0.1 0.25 0.5 1.0 → ${w.map(v=>v.toFixed(1)).join(' ')}`);near(w[2],[28,12,5][b]*1.04,'보통 힘');
      assert.ok(w[0]>=1&&w[1]<w[2]*.75&&w[3]>w[2]*1.4&&w[4]>w[3]*1.15,'세게 누르면 굵어짐 '+w)}
    // 힘이 떨려도 굵기는 조금씩만 바뀜
    await tap('.b[data-b="0"]');await pen('Pressed',A,.3);let was=await js('stroke.w'),jump=0;for(let i=1;i<=10;i++){await pen('Moved',[A[0]+i*5,A[1]],i%2?.4:.2);const now=await js('stroke.w');jump=Math.max(jump,Math.abs(now/was-1));was=now}await pen('Released',B,0);assert.ok(jump<.2,'매끈함 '+jump);await undo();
    // 펜슬을 떼면 손가락으로 바로 칠해지고, 두 손가락은 확대
    const finger=async what=>{await touch('touchStart',A);await touch('touchMove',B);await touch('touchEnd');assert.ok((await ink()).n>0,what);await undo()};
    await draw(.4);await undo();await finger('펜슬 뒤 바로 손가락');
    const[cx,cy]=await spot(.5,.5);await touch('touchStart',[cx-50,cy]);await touch('touchStart',[cx-50,cy],[cx+50,cy]);await touch('touchMove',[cx-90,cy],[cx+90,cy]);await touch('touchEnd');
    assert.ok(await js('view.s>1.5'),'펜슬을 쓴 바로 뒤에도 확대');assert.equal((await ink()).n,0);await js('fit()');
    await draw(.4);await undo();for(let i=0;i<5;i++){await pen('Hover',B,0);await wait(20)}await finger('펜슬을 띄운 채 손가락');
    const ev=(t,type,id,x,o={})=>js(`desk.dispatchEvent(new PointerEvent('pointer${t}',{pointerType:'${type}',pointerId:${id},clientX:${A[0]}+${x},clientY:${A[1]},pressure:.4,bubbles:true,...${JSON.stringify(o)}}))`);
    const none=async what=>assert.equal((await ink()).n,0,what),palm={width:120,height:90};
    // 펜슬이 닿아 있는 동안 내려온 손은 펜슬을 뗀 뒤에 움직여도 안 칠함. up이 안 와도 다음 손가락은 칠함
    await ev('down','pen',22,200);await ev('down','touch',31,0);await ev('move','touch',31,30);await ev('up','pen',22,200);await undo();await ev('move','touch',31,60);await none('펜슬과 함께 내려온 손');
    await finger('up이 안 온 손바닥 뒤 손가락');
    // 넓은 손바닥은 펜슬이 떨어져 있어도 안 칠하고, 손가락과 짝지어 확대되지도 않음. 닿은 뒤에 넓어져도 같음
    await ev('down','touch',32,0,palm);await ev('move','touch',32,60,palm);await none('넓은 손바닥');await finger('손바닥을 댄 채 손가락');await ev('up','touch',32,60,palm);
    await ev('down','touch',33,0);await ev('move','touch',33,30,palm);await none('넓어진 손바닥');await finger('넓어진 손바닥 뒤 손가락');
    await ev('down','touch',34,0);await ev('cancel','touch',34,0);await none('iPad가 거둔 손바닥');
    // 손가락처럼 좁은 손이 up 없이 남아도 1초 뒤에는 안 막음
    await ev('down','touch',35,0);await wait(1100);await touch('touchStart',A);await touch('touchMove',B);await touch('touchEnd');assert.equal(await js('view.s'),1);assert.ok((await ink()).n>0,'남은 손가락 기록');await tap('#undo');await tap('#undo');await none();
    // 손을 댄 채 나갔다가 다시 들어와도 안 막음
    await ev('down','touch',36,0);await js('pick()');await openPic(3);await finger('손을 댄 채 나갔다 온 뒤');await tap('.b[data-b="0"]');
    // 손바닥이 먼저: 칠하던 자국은 펜슬이 닿는 순간 사라짐. 손바닥이 막 떨어졌거나 cancel로 끝난 바로 뒤도 같음. 펜슬을 처음 쓸 때도 같음
    for(const seen of [true,false])for(const end of ['','up','cancel']){await js(`penSeen=${seen}`);await ev('down','touch',21,0);await ev('move','touch',21,60);assert.ok((await ink()).n>0);
      if(end)await ev(end,'touch',21,60);await ev('down','pen',22,200);await ev('up','pen',22,200);if(!end){await ev('move','touch',21,90);await ev('up','touch',21,90)}
      assert.ok(await js(`(()=>{const d=paint.getImageData(0,0,W,H).data;let n=0,left=0;for(let i=0;i<W*H;i++)if(d[i*4+3]){n++;if(i%W<150)left++}return n>0&&left===0})()`),'손바닥 자국은 없고 펜슬만 남음 '+end);await undo()}
    // 손가락으로 오래 칠한 것은 바로 뒤에 펜슬이 닿아도 남음
    await ev('down','touch',23,0);await wait(600);await ev('move','touch',23,60);await ev('up','touch',23,60);const kept=(await ink()).n;await ev('down','pen',22,200);await ev('up','pen',22,200);assert.ok((await ink()).n>kept,'손가락 그림이 남음')},
  async 갤러리({cdp,js,shot,until,touch,go,tap,enter,openPic,openMine,back,rested,spot,rub,ink,person}){
    const count=()=>js(`items.filter(t=>t.thumb&&!t.gone).length`),hung=()=>js(`document.querySelectorAll('#wall .sheet').length`);
    // 여섯 장: 손을 떼자마자 나가도, 문지르는 중에 문을 눌러 나가도 남는지
    await person('A');const A=[];
    for(let i=1;i<=6;i++){await go();await openPic(i);await rub(i%2===1);if(i%2===0)await wait(100);A.push(await ink());assert.equal(A.at(-1).cells.length,1,i+'번 한 칸 안에만');
      if(i%2===0)await touch('touchStart',await spot(.9,.5),await js(`(()=>{const r=$('.tt-home').getBoundingClientRect();return[r.x+30,r.y+30]})()`)); // 칠하던 손은 그대로, 다른 손가락이 문에 닿음
      await cdp('Page.navigate',{url:'about:blank'});await until(`location.href==='about:blank'`);if(i%2===0)await touch('touchEnd').catch(()=>{})}
    const all=async()=>{await go();await rested();assert.equal(await js('items.map(t=>t.pic+1).sort().join()'),'1,2,3,4,5,6');const o=[];for(let i=1;i<=6;i++){await openMine(1,i);o.push(await ink());await back()}return o};
    assert.deepEqual(await all(),A,'여섯 장이 그대로');await shot('갤러리');
    // 빈 새 종이는 안 남고, 칠했다가 모두 되돌린 새 종이도 안 남음
    await openPic(1);await back();assert.equal(await count(),6);await openPic(1);await rub();await tap('#undo');await back();assert.equal(await count(),6,'빈 종이는 안 남음');
    // 같은 그림 새 종이, 옛 그림 이어 칠하기
    await openPic(1);assert.equal((await ink()).n,0,'새 종이는 비어 있음');await rub(true,.15);await back();assert.equal(await count(),7);
    assert.equal(await hung(),2,'그 그림만 걸린 벽으로 돌아옴');await openMine(2,1);assert.deepEqual(await ink(),A[0],'옛 호랑이가 그대로');await rub(true,.8);const more=await ink();await back();await rested();await go();await rested();assert.equal(await count(),7);
    await openMine(1,1);assert.deepEqual(await ink(),more,'이어 칠한 것이 남음');
    // 첫 판(그림마다 한 장, 사람/그림이름)에서 칠한 것이 갤러리로 옮겨짐
    await js(`(async()=>{(await db).close();await new Promise(r=>indexedDB.deleteDatabase('kids-coloring').onsuccess=r);const d=await new Promise(ok=>{const r=indexedDB.open('kids-coloring',1);r.onupgradeneeded=()=>r.result.createObjectStore('p');r.onsuccess=()=>ok(r.result)});
      paint.fillRect(9,9,99,99);const t=d.transaction('p','readwrite');t.objectStore('p').put(paint.getImageData(0,0,W,H),'A/2-이순신-장군');await new Promise(r=>t.oncomplete=r);d.close()})()`);
    await go();await rested();assert.equal(await count(),1,'첫 판 그림이 옮겨짐');await openMine(1,2);assert.ok((await ink()).n>=99*99);await rub();await back();await rested();for(let i=0;i<3;i++){await openPic(i+1);await rub();await back();await shot('갤러리-'+(i+2))}
    // 바구니: 넣으면 벽에서 빠지고, 앱을 다시 열어도 바구니에 남아 되걸 수 있음. 원래 자리로 돌아감
    const settle=()=>wait(500);await openPic(3);await rub(true,.15);await back();await rested();assert.equal(await hung(),2);const n0=await count(),ids=await js(`of(2,false).map(t=>t.id)`);await openMine(2,3);const lost=await ink();await back();await rested();
    await tap('#box');await js(`{const b=document.querySelectorAll('#wall .sheet')[1];b.click();b.click();document.querySelector('#wall .sheet').click()}`);await settle();assert.deepEqual([await hung(),await count()],[1,n0-1],'잇달아 눌러도 한 장만');
    await go();assert.equal(await count(),n0-1,'다시 열어도 바구니에');await enter(3);await tap('.hang .sheet');await until('cells');assert.ok(await js(`!$('#draw').hidden`),'다시 들어오면 평소 모습');await back();
    await tap('#box');await tap('.hang .sheet');await settle();assert.equal(await hung(),0);await go();await enter(3);assert.ok(await js('room===2'),'다 넣어도 벽으로 들어가 되찾음');
    await tap('#box');await tap('#kept .sheet');await settle();await tap('#kept .sheet');await settle();await go();assert.equal(await count(),n0,'되걸림');assert.deepEqual(await js(`of(2,false).map(t=>t.id)`),ids,'원래 자리');await openMine(2,3);assert.deepEqual(await ink(),lost,'되건 그림이 그대로');
    // 아직 PNG로 못 담은 그림을 바로 넣어도
    await rub(true,.8);const fresh=await ink();await js(`pick();trash(of(2,false)[0])`);await go();assert.equal(await count(),n0-1);await enter(3);await tap('#box');await tap('#kept .sheet');await settle();await go();await openMine(1,3);assert.deepEqual(await ink(),fresh,'막 칠한 그림도 되걸림');await back();await rested();
    // 서른 날이 안 지난 것은 남고, 지난 것만 정말로 지움
    for(const[days,left]of[[29,1],[31,0]]){await js(`(async()=>{const t=of(2,true)[0]||of(2,false)[0];await trash(t);const v=await store('readonly',(l,a)=>a.get([me,t.id]));await store('readwrite',(l,a)=>a.put({...v,gone:Date.now()-${days}*864e5},[me,t.id]))})()`);await go();await wait(100);
      assert.equal(await js(`store('readonly',(l,a)=>a.getAll(mine())).then(v=>v.filter(t=>t.gone).length)`),left,days+'일');assert.equal(await count(),n0-1)}
    const kept=await count();
    // 사람 바꾸기
    await person('B');await go();assert.equal(await count(),0,'다른 사람은 빈 갤러리');await openPic(2);await rub();await back();await rested();
    await person('A');await go();assert.equal(await count(),kept);await person('B');await go();assert.equal(await count(),1);
  },
  async 음악({js,until,go,tap,openPic,rub,ink}){
    const on=()=>until('MUSIC.state.on'),off=()=>until('!MUSIC.state.on'),still=async what=>{const t=await js('MUSIC.state.time');await wait(300);assert.equal(await js('MUSIC.state.time'),t,what)};
    assert.equal(await js('MUSIC.state.on'),false,'손이 닿기 전에는 조용함');await openPic(1);await on();
    // 칠하는 동안 끊기지 않음
    const a=await js('MUSIC.state.time'),t=Date.now();for(let i=0;i<4;i++)await rub(true,.2+i*.1);const b=await js('MUSIC.state.time');assert.ok(Math.abs(b-a-(Date.now()-t)/1000)<.3,'칠하는 동안 이어짐');
    // 멈춤 → 돌아왔어
    await tap('#draw .tt-stop');await off();await still('멈추면 그 자리');await tap('.tt-go');await on();assert.ok(await js('MUSIC.state.time')>=b,'이어서');
    // 나갔다 오면 듣던 데서
    const was=await js('MUSIC.state');await go();await tap('.spot button');await on();const now=await js('MUSIC.state');assert.equal(now.at,was.at);assert.ok(now.time>=was.time-.1&&now.time<was.time+5,'듣던 데서 '+[was.time,now.time]);
    // 쉬는 덮개가 떠 있으면 조용하고, 엄마 아빠가 껐으면 안 나옴
    await go(URL0+'&ttfake=20');await until(`document.querySelector('.tt-veil')`);await tap('.tt-veil h2');await wait(300);assert.equal(await js('MUSIC.state.on'),false,'덮개 뒤에서는 조용함');
    await js(`localStorage.setItem('tt.music','off')`);await go();await openPic(1);await wait(300);assert.equal(await js('MUSIC.state.on'),false,'끄면 안 나옴');
    // 곡이 끝나면 다음 곡, 못 받은 곡은 건너뜀. 하나도 못 받아도 칠하기는 그대로
    await js(`localStorage.removeItem('tt.music');sessionStorage.setItem('yan.music','[0,92]')`);await go();await js(`{const f=fetch;window.fetch=u=>/yan-2/.test(u)?Promise.resolve(new Response('',{status:404})):f(u)}`);
    await openPic(2);await on();assert.equal(await js('MUSIC.state.at'),0);await until('MUSIC.state.at===2&&MUSIC.state.on');
    await js(`sessionStorage.removeItem('yan.music')`);await go();await js(`window.fetch=()=>Promise.reject(new Error('안 받아짐'))`);await openPic(3);await rub();await until('MUSIC.state.left===0');assert.ok((await ink()).n>0);
  },
  async '서른 장과 저장 실패'({cdp,js,until,go,enter,openPic,openMine,back,rested,rub,ink}){
    // 온통 칠한 그림 서른 장
    await js(`(async()=>{const c=mk(),x=c.getContext('2d');for(let i=0;i<12;i++){x.fillStyle=pats[i];x.fillRect(i*100,0,100,H)}const png=await new Promise(r=>c.toBlob(r)),line=await load('art/l1.png');
      for(let i=1;i<=30;i++)await store('readwrite',(l,a)=>a.put({id:i,pic:0,at:i,thumb:thumb(c,line),png},[me,i]))})()`);
    const t0=Date.now();await go();await enter(1);await until(`document.querySelectorAll('#wall img').length===30&&[...document.querySelectorAll('#wall img')].every(i=>i.complete)`);const open=Date.now()-t0;
    const{usage}=await cdp('Storage.getUsageAndQuota',{origin:root});console.log(`   서른 장: 목록까지 ${open}ms, 저장 공간 ${(usage/1e6).toFixed(0)}MB`);assert.ok(open<3000,'목록이 빠름');
    // 저장 공간이 꽉 참: 옛 그림도 지금 그림도 잃지 않고, 자리가 나면 담김
    await openMine(30,1);const old=await ink();await back();
    await js(`{const P=IDBObjectStore.prototype;P.put0=P.put;P.put=function(...a){const q=this.put0(...a);this.transaction.abort();return q}}`); // 꽉 찬 저장 공간처럼 넣다가 통째로 물러남
    await openPic(2);await rub();const now=await ink();await back();await wait(500);assert.ok(await js(`items.some(t=>t.raw)`),'아직 못 담음');
    await openMine(1,2);assert.deepEqual(await ink(),now,'못 담아도 이어 칠할 수 있음');await back();
    await openMine(30,1);assert.deepEqual(await ink(),old);await rub();await back();await wait(300);
    assert.deepEqual(await js(`store('readonly',(l,a)=>a.count(mine()))`),30,'옛 그림 서른 장이 그대로');
    await js(`IDBObjectStore.prototype.put=IDBObjectStore.prototype.put0`);await openPic(3);await back();await rested();await go();assert.equal(await js(`items.length`),31,'자리가 나면 담김');
  },
};
const only=process.env.PART,t0=Date.now();
const done=await Promise.allSettled(Object.entries(parts).filter(([k])=>!only||k===only).map(async([k,f])=>{await session(f).catch(e=>{console.log('안 됨',k,'\n',e.message,(e.stack.match(/check\.mjs:\d+/g)||[]).join(' '));throw e});console.log('ok',k)}));
console.log(((Date.now()-t0)/1000).toFixed(0)+'초');process.exit(done.some(d=>d.status==='rejected')?1:0); // 열린 연결이 남아 있어도 바로 끝냄
