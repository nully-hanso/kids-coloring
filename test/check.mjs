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
    const until=async s=>{for(let i=0;i<300;i++){try{if(await js(s))return}catch{}await wait(50)}await shot('멈춘곳').catch(()=>{});throw new Error('기다려도 안 됨: '+s+' '+errors)};
    const size=(width,height)=>cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:2,mobile:true});
    const touch=(type,...p)=>cdp('Input.dispatchTouchEvent',{type,touchPoints:p.map(([x,y],id)=>({x,y,id}))});
    const pen=(type,[x,y],force)=>cdp('Input.dispatchMouseEvent',type==='Hover'?{type:'mouseMoved',x,y,pointerType:'pen'}:{type:'mouse'+type,x,y,force,pointerType:'pen',button:'left',buttons:type==='Released'?0:1,clickCount:1});
    const go=async(url=URL0,first=false)=>{await cdp('Page.navigate',{url:'about:blank'});await until(`location.href==='about:blank'`);await cdp('Page.navigate',{url});await until(`document.readyState==='complete'&&typeof items==='object'&&ready`);if(!first)await js(`$('#to-picture').click()`)};
    const tap=async s=>{await until(`typeof inkAt==='undefined'||performance.now()-inkAt>=300`);const[x,y]=await js(`(()=>{const e=document.querySelector(${JSON.stringify(s)});if(e.closest('#pick'))e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]})()`);await touch('touchStart',[x,y]);await touch('touchEnd')};
    const opened=async i=>{await until(`cur===${i-1}&&cells&&!$('#draw').hidden`);await js(`tour&&(shelf.put({guided:true}),endTour())`)}; // 첫 안내는 '안내' 묶음에서만 본다
    // 처음 화면의 i번 자리 → (칠한 것이 있으면 벽) → 새 종이, 또는 벽에서 k번째로 걸린 그림
    const enter=async i=>{if(await js(`!$('#first').hidden`))await tap('#to-picture');if(await js('room>=0'))await tap('#up');await tap(`.spot:nth-child(${i})>button`)};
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

// 색 섞기 화면을 손으로 하는 데 쓰는 것들
function mixing({js,until,cdp,touch,tap}){
    const lab=async()=>{await cdp('Page.navigate',{url:root+'/kids-coloring/mix.html?mock=1'});await until(`document.readyState==='complete'&&typeof picker==='function'&&!$('#pick').hidden&&$('#pick').children.length===8`)};
    const at=(x,y)=>js(`(()=>{const p=new DOMPoint(${x},${y}).matrixTransform(st.getScreenCTM());return[p.x,p.y]})()`);
    const poke=async(x,y)=>{await touch('touchStart',await at(x,y));await touch('touchEnd')},grab=async c=>poke(...await js(`SPOT.${c}`));
    const see=()=>js(`location.pathname.endsWith('mix.html')?{here:true,step,act,mine,wait:!!pressed&&now()>shown+520,kind:goal?.kind,held,next:mine&&goal?next():null,reached:!!(mine&&reached())}:{here:false}`);
    // 가운데를 문지르기. until가 참이 되면 손을 뗌
    const smear=async(stop,turns=40)=>{const c=[];for(let i=0;i<12;i++)c.push(await at(400+Math.cos(i*.524)*85,372+Math.sin(i*.524)*85));await touch('touchStart',c[0]);for(let i=1;i<turns*12;i++){await touch('touchMove',c[i%12]);await wait(12);if(await js(stop))break}await touch('touchEnd')};
    const go2=async s=>{await tap(`#pick button:nth-child(${await js(`WAY.indexOf(${s})+1`)})`);await until(`step===${s}&&!!goal`)};
    // 이끌어 주는 대로 한 동작
    const once=async()=>{const v=await see();if(!v.here)return v;if(v.wait)await tap('#words');else if(v.mine&&v.next){if(v.held!==v.next)await grab(v.next);else if(v.kind==='rub')await smear(`!mine||same(p,goal.to)||next()!==held`);else if(v.kind==='cell')await poke(400,372);else await poke(150+Math.random()*130,190+Math.random()*120)}else await wait(40);return v};
    const drive=async stop=>{for(let i=0;i<900;i++){if(await js(stop).catch(()=>false))return;const v=await once();if(v.here&&!v.mine&&!v.wait&&v.act<2&&v.step&&await js(`act<STEPS[step].acts.findIndex(a=>a[0]==='lead')`))await tap('#skip')}throw new Error('색 섞기가 안 끝남 '+JSON.stringify(await see()))};
    return{lab,at,grab,poke,smear,go2,drive}}

// 문·멈춤·도구·종이가 서로 겹치지 않고, 칠하는 화면은 모두 화면 안에 있는지
const layoutOf=js=>async(what,inside)=>assert.deepEqual(await js(`(()=>{const e=[...document.querySelectorAll('button,a,#paper')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'),bad=[];
      const wall=$('#wall').getBoundingClientRect(),R=e.map(x=>{const r=x.getBoundingClientRect();return x.closest('#wall')?{left:r.left,right:r.right,top:r.top,bottom:Math.min(r.bottom,wall.bottom)}:r}),name=x=>x.id||x.getAttribute('aria-label');
      if(!e.some(x=>x.className==='tt-home')||!e.some(x=>x.className==='tt-stop'))bad.push('문이나 멈춤이 없음');
      R.forEach((a,i)=>{if(${inside}&&(a.left<-1||a.top<-1||a.right>innerWidth+1||a.bottom>innerHeight+1))bad.push(name(e[i])+' 화면 밖');
        R.forEach((b,j)=>{if(j>i&&a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1)bad.push(name(e[i])+' × '+name(e[j]))})});return bad})()`),[],what);

const parts={
  async '첫 화면'({js,shot,size,go,tap,until,openPic,rub,back,rested}){const layout=layoutOf(js),
    // 고른 표시(진한 테)가 그려진 도구들. 화면 읽기에 알리는 것과도 같아야 한다
    marked=()=>js(`(()=>{const id=b=>b.id||'붓'+b.dataset.b,all=[...document.querySelectorAll('.b,#rub,#sip')].filter(b=>b.getClientRects().length),rim=all.filter(b=>{const c=b.firstChild,d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i]===91&&d[i+1]===50&&d[i+2]===24&&d[i+3]===255)n++;return n>120}).map(id);return rim.join()===all.filter(b=>b.getAttribute('aria-pressed')==='true').map(id).join()?rim:['그림과 알림이 다름',...rim]})()`),
    drawn=()=>until(`got(...Object.keys(IMG))&&[...document.images].filter(i=>i.src&&i.getClientRects().length).every(i=>i.complete&&i.naturalWidth)`);
    // 두 갈래
    await go(undefined,true);assert.deepEqual(await js(`['#first','#pick','#draw'].map(s=>$(s).hidden)`),[false,true,true],'첫 화면만 보임');
    await tap('#to-picture');assert.deepEqual(await js(`[$('#first').hidden,$('#pick').hidden,document.querySelectorAll('.spot').length]`),[true,false,6]);await tap('#up');assert.equal(await js(`$('#first').hidden`),false,'뒤로 누르면 첫 화면');
    await tap('#to-practice');await until(`location.pathname.endsWith('mix.html')&&typeof picker==='function'&&!$('#pick').hidden`);assert.equal(await js('location.search'),'?mock=1');await tap('#out');await until(`location.pathname.endsWith('/kids-coloring/')&&typeof items==='object'&&ready`);assert.equal(await js(`$('#first').hidden`),false,'연습에서 나오면 첫 화면');
    await openPic(1);await rub();await back();await rested();assert.equal(await js('room'),0,'칠하고 나오면 그 그림의 벽');await tap('#up');assert.equal(await js('room'),-1);await tap('#up');assert.equal(await js(`$('#first').hidden`),false);
    await go(URL0+'&ttfake=20',true);await until(`document.querySelector('.tt-veil')`);assert.ok(await js(`['#to-practice','#to-picture'].every(s=>{const r=$(s).getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2).closest('.tt-veil')})`),'쉬는 덮개가 두 갈래를 가림');
    // 고른 도구 표시는 늘 하나
    await js(`shelf.put({open:true,dots:true,guided:true,bowl:norm({b:1,w:4}),mine:[norm({y:1,b:1}),norm({y:1,r:1}),norm({r:1,w:2})]})`);await go();await openPic(1);await drawn();
    for(const[s,m]of[['[data-b="0"]','붓0'],['#rub','rub'],['[data-b="2"]','rub'],['#sip','sip'],['#rub','rub'],['[data-c="13"]','붓2'],['[data-b="3"]','붓3'],['#sip','sip'],['[data-b="1"]','붓1']]){await tap(s);assert.deepEqual(await marked(),[m],s);if(s==='[data-b="0"]'){await tap('[data-c="12"]');await rub(true,.8);await tap('[data-c="13"]');await rub(true,.1);await wait(350);await shot('칠하는-화면')}}
    await tap('#rub');assert.deepEqual(await js(`[...document.querySelectorAll('.b')].map(b=>b.style.opacity)`),['0.4','1','0.4','0.4'],'지우개는 고른 굵기의 붓만 또렷');await shot('칠하는-화면-지우개');
    // 크기, 손, 팔레트마다 넘치거나 겹치는 단추가 없음
    for(const open of[true,false]){await js(`shelf.put({open:${open},dots:${open}})`);for(const hand of['right','left']){await js(`localStorage.setItem('tt.hand',JSON.stringify({[me]:'${hand}'}))`);
      for(const[w,h]of[[1180,820],[1180,734],[1133,660],[1024,768],[1366,1024],[820,1180],[390,844],[844,390]]){const n=`${w}-${hand}${open?'':'-열두색'}`;await size(w,h);await go(undefined,true);await drawn();await wait(150);
        await layout('첫 화면 '+n,true);if(open&&hand==='right')await shot('새첫화면-'+w+'x'+h);await tap('#to-picture');await wait(150);await layout('그림 여섯 '+n,true);if(open&&hand==='right')await shot('새고르기-'+w+'x'+h);await openPic(2);await drawn();await tap('#rub');await wait(150);await shot(`새칠하기-${n}-${h}`);await layout('칠하기 '+n,true)}}}
  },
  async 화면({js,shot,size,go,enter,openPic,rub,back,tap,cdp,until}){
    const layout=layoutOf(js);
    for(const[w,h]of[[1180,820],[1133,670],[390,844]]){await size(w,h);await go();await wait(200);await layout(`고르기 ${w}`,true);await shot(`고르기-${w}`);await openPic(1);await wait(200);await layout(`칠하기 ${w}`,true);await shot(`칠하기-${w}`)}
    await go();for(let i=1;i<=5;i++){await size(1180,820);await openPic(5);await rub(true,.1+i*.15);await back();if(i<3){await openPic(i);await rub();await back()}
      for(const[w,h]of[[1180,820],[1133,670],[390,844]]){await size(w,h);await wait(150);await enter(5);await layout(`벽 ${i}장 ${w}`,true);await shot(`벽-${i}장-${w}`);
        if(i===2){await tap('#box');await tap('.hang .sheet');await wait(500);await layout(`바구니 ${w}`,true);await shot(`바구니-${w}`);await tap('#kept .sheet');await wait(500)}
        await tap('#up');await layout(`처음 ${i}장 ${w}`,true);await shot(`처음-${i}장-${w}`)}}
    await size(1180,820);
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
  async '색 섞기'(t){const{js,shot,until,size,touch,pen,tap,go,openPic,openMine,back,rested,rub,ink,person}=t;
    const HUES=()=>js(`[...document.querySelectorAll('[data-c]')].filter(b=>b.style.visibility!=='hidden').length`);
    await person('A');await go();assert.equal(await HUES(),12,'처음에는 열두 색');assert.ok(await js(`$('#plate').hidden&&$('.b[data-b="3"]').hidden`));
    await openPic(1);await rub();const old=await ink();await back();await rested();
    const{lab,at,grab,poke,smear,go2,drive}=mixing(t);
    await lab();await shot('섞기-고르기');await go2(1);
    // 말은 눌러야 넘어가고, 시범 동안 아이 손은 안 먹고, 멈춤이 뜨면 시범도 멈춘다
    await until('!!pressed');assert.equal(await js('teaching()'),true,'선생님 차례는 어두움');
    // 뜨자마자 닿은 손과 그 전부터 대고 있던 손은 안 넘기고, 그 뒤에는 빈 바탕을 눌러도 넘어간다
    await touch('touchStart',[1170,410]);await wait(700);await touch('touchEnd');await wait(100);assert.equal(await js('act'),0,'먼저 닿은 손은 안 셈');await touch('touchStart',[1170,410]);await touch('touchEnd');await until(`act===1&&gHand.innerHTML`);await grab('b');await until(`held==='b'`);await until(`trail.length>3`);await shot('섞기-시범');assert.equal(await js('teaching()'),true);
    await tap('.tt-stop');await until(`document.querySelector('.tt-veil')`);await wait(100);const h1=await js(`gHand.getAttribute('transform')`);await wait(500);assert.equal(await js(`gHand.getAttribute('transform')`),h1,'멈추면 시범도 멈춤');
    await tap('.tt-go');await until(`!document.querySelector('.tt-veil')&&gHand.getAttribute('transform')!==${JSON.stringify(h1)}`);
    {const t0=Date.now();await wait(4000);for(let i=0;i<100&&!await js('!!pressed');i++)await wait(100);console.log('   시범이 이어진 뒤 끝나기까지',Date.now()-t0+'ms')}assert.ok(await js('same(p,goal.to)'),'시범이 초록에서 끝남');await wait(600);await shot('섞기-시범끝');
    // 파랑 물감 위를 눌러 넘겨도 그 누름으로 파랑이 집히지 않는다. 손이 나가고 밝아지며 '네 차례!'가 한 번
    await grab('b');await until('mine');await wait(350);await shot('섞기-네차례');assert.deepEqual(await js(`[teaching(),gHand.innerHTML,$('#turn').hidden,getComputedStyle($('#turn')).pointerEvents]`),[false,'',false,'none']);assert.deepEqual(await js('[p.y,act,held]'),[1,2,null],'처음 모습에서 내 차례');await wait(1500);await shot('섞기-내차례');
    // 집고 가만히 있으면 손이 아니라 고리가 문지르는 길을 돈다
    await grab('b');await wait(4600);await until(`gHand.innerHTML.includes('circle')`);assert.equal(await js(`gHand.innerHTML.includes('path')`),false,'손은 시범에서만');await shot('섞기-도움');
    await smear('!mine');await until('!!pressed');await shot('섞기-칭찬');await wait(600);await tap('#words');
    // 혼자: 파랑까지 지나쳐도 되돌아오는 길을 알려 줌. 가장 빠른 손으로도 초록을 건너뛰지 않음
    await until('act===3&&mine');await grab('b');await js(`window.greens=0;{const o=drawWork;drawWork=()=>{if(same(p,goal.to))greens++;o()}}`);await smear('p.b>.999');assert.ok(await js('greens>10'),'빨라도 초록이 보임');
    assert.ok(/노랑/.test(await js(`$('#words').textContent`)),'되돌아갈 길');assert.equal(await js('mine'),true);
    // 하다가 나갔다 오면 그 장면부터
    await tap('#out');assert.equal(await js(`$('#pick').hidden`),false);await lab();await go2(1);await until('act===3&&mine');await smear('false',1);assert.equal(await js('p.y'),1,'물감을 안 집으면 안 섞임');
    // 펜슬로도 됨
    {const[x,y]=await at(...await js('SPOT.b'));await pen('Pressed',[x,y],.3);await pen('Released',[x,y],0);assert.equal(await js('held'),'b');const c=[];for(let i=0;i<12;i++)c.push(await at(400+Math.cos(i*.524)*85,372+Math.sin(i*.524)*85));await pen('Pressed',c[0],.3);for(let i=1;i<600&&!await js('same(p,goal.to)');i++){await pen('Moved',c[i%12],.3);await wait(12)}await pen('Released',c[0],0);await until('!!pressed')}
    await drive('step===2');assert.deepEqual(await js('shelf.all.done'),[1])},
  async '새 팔레트'(t){const{js,shot,until,size,touch,tap,go,openPic,openMine,back,rested,rub,ink,person}=t,{lab,at,go2,drive}=mixing(t),HUES=()=>js(`[...document.querySelectorAll('[data-c]')].filter(b=>b.style.visibility!=='hidden').length`);
    await person('A');await go();await openPic(1);await rub();const old=await ink();await back();await rested();
    await lab();await js('shelf.put({done:[1],at:[2,0]})');await go2(2);await drive('step===3');assert.equal(await js('shelf.all.open'),false,'셋째를 마치기 전');
    await drive(`location.pathname.endsWith('/kids-coloring/')&&typeof items==='object'&&ready`);
    // 새 팔레트가 열리고, 열두 색으로 칠하던 그림이 그대로 있고, 섞은 색으로 이어 칠해짐
    assert.equal(await js('mixing'),true);await openMine(1,1);assert.deepEqual(await ink(),old,'칠하던 그림이 그대로');assert.equal(await HUES(),5);
    const plate=async(turns,stop='false')=>{const r=await js(`(()=>{const r=plate.getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2,r.height*.25]})()`),q=i=>[r[0]+Math.cos(i*.6)*r[2],r[1]+Math.sin(i*.6)*r[2]];await touch('touchStart',q(0));for(let i=1;i<turns*10;i++){await touch('touchMove',q(i));await wait(12);if(await js(stop))break}await touch('touchEnd')};
    await tap('[aria-label="노랑"]');await plate(.2);await tap('[aria-label="파랑"]');await plate(30,'same(bowl,norm({y:1,b:1}))');const green=await js('COLORS[PLATE][1]');assert.equal(await js('color===PLATE'),true);
    await rub(true,.8);const both=await ink();const dots=()=>js(`[...paint.getImageData(0,0,W,H).data].filter((v,i,d)=>d[(i&~3)+3])`),was=await dots();assert.ok(both.n>old.n);assert.ok(await js(`(()=>{const d=paint.getImageData(0,0,W,H).data,c=[1,3,5].map(i=>parseInt(COLORS[PLATE][1].substr(i,2),16));for(let i=0;i<d.length;i+=4)if(d[i+3]>250&&c.every((v,k)=>d[i+k]>=v-2&&d[i+k]<v+45))return true})()`),'초록이 칠해짐');
    await shot('팔레트');for(const[w,h,n]of[[1133,670,'낮은'],[390,844,'휴대폰']]){await size(w,h);await wait(200);await shot('팔레트-'+n);
      assert.deepEqual(await js(`[...document.querySelectorAll('#tools button,#plate,#paper')].filter(e=>e.getClientRects().length).map(e=>[e.getAttribute('aria-label')||e.id,e.getBoundingClientRect()]).filter(([,r])=>r.left<-1||r.top<-1||r.right>innerWidth+1||r.bottom>innerHeight+1).map(v=>v[0])`),[],'화면 안 '+n)}await size(1180,820);await wait(200);
    await tap('#wash');assert.deepEqual(await js('[bowl,COLORS[18][1]]'),[null,green],'씻으면 내 색으로');await back();await rested();await go();assert.equal(await js('COLORS[18][1]'),green,'내 색이 남음');await openMine(1,1);const is=await dots();assert.equal(is.length,was.length);console.log('   다시 연 그림에서 가장 크게 달라진 색값',is.reduce((m,v,i)=>Math.max(m,was[i|3]>250?Math.abs(v-was[i]):0),0),'옅은 가장자리',is.reduce((m,v,i)=>Math.max(m,Math.abs(v-was[i])*was[i|3]/255),0).toFixed(1));assert.ok(is.every((v,i)=>Math.abs(v-was[i])*was[i|3]/255<=2),'다시 열어도 같은 그림');await back();
    // 다른 사람은 열두 색, 처음부터
    await person('B');await go();assert.equal(await HUES(),12);assert.deepEqual(await js('shelf.all.done'),[]);await person('A');
  },
  // 스포이드: 칠한 색을 그대로 집는다. 자국도 되돌리기 기록도 안 남는다
  async '스포이드'(t){const{js,shot,until,size,touch,pen,tap,go,openPic,spot,rub,ink}=t,{lab}=mixing(t),
      sip=async(x,y,how='손')=>{await tap('#sip');assert.equal(await js('sip'),true);const p=await spot(x,y);if(how==='펜'){await pen('Pressed',p,.3);await pen('Released',p,0)}else{await touch('touchStart',p);await touch('touchEnd')}return js('sip?null:COLORS[color][1]')},
      put=(hex,y,b=0)=>js(`(()=>{setColor(99,'시험','${hex}');color=99;brush=${b};erase=sip=false;for(let x=60;x<1100;x+=8){maskId=1;mask.fillStyle='#000';mask.fillRect(0,0,W,H);${b===3?`dots(x,${y},x+8,${y},60,3)`:`line(x,${y},x+8,${y},40)`}}maskId=0;delete COLORS[99];color=mixing?TUBES:0;state()})()`);
    const near=()=>js(`(()=>{const d=paint.getImageData(0,0,W,H).data,y=.12*H|0;for(let k=0;k<500;k++)for(const x of[600+k,600-k])if([-6,0,6].every(q=>d[(y*W+x+q)*4+3]===255))return[(x+.5)/W,(y+.5)/H]})()`);
    const OLD=['#E0352B','#FF7F11','#FFD000','#8FCB2E','#1F8A4C','#5BBCEB','#1F5FC4','#8B3FB0','#F5779F','#FFC79A','#8A5230','#2E2E33','#E2463B','#86CBEA','#48484D'];
    // 열두 색만 쓰는 사람
    await openPic(1);await tap('[aria-label="초록"]');await rub(true,.12);await tap('[aria-label="빨강"]');const was=await ink(),n=await js('undo.length');
    assert.equal(await sip(.5,.6),null,'안 칠한 곳은 기다림');await tap('#sip');assert.equal(await js('sip'),false,'다시 누르면 그만');await tap('#sip');await tap('#rub');assert.deepEqual(await js('[sip,erase]'),[false,true]);
    for(const how of['손','펜']){await tap('[aria-label="빨강"]');assert.equal(await sip(...await near(),how),'#1F8A4C');assert.equal(await js('color'),4,'있던 초록 단추')}
    await tap('#sip');await shot('스포이드-열둘');await tap('#sip');assert.deepEqual(await ink(),was);assert.equal(await js('undo.length'),n);
    await put('#E2463B',500);for(let i=0;i<2;i++)assert.equal(await sip(.5,500/896),'#E2463B','첫 판에서 칠한 빨강');
    // 두 손가락 확대는 색을 집지 않고, 확대한 채로도 누른 자리의 색
    await tap('#sip');const c=await spot(...await near()),a=[c[0]-40,c[1]],b=[c[0]+40,c[1]];await touch('touchStart',a);await touch('touchStart',a,b);for(let i=1;i<6;i++)await touch('touchMove',[a[0]-i*8,a[1]],[b[0]+i*8,b[1]]);await touch('touchEnd',[a[0]-40,a[1]]);await touch('touchEnd');assert.ok(await js('sip&&view.s>1.2'));await tap('#sip');
    await tap('[aria-label="노랑"]');assert.equal(await sip(...await near()),'#1F8A4C','확대한 채로');
    // 새 팔레트를 쓰는 사람: 옛 색, 섞은 색, 점, 색 경계
    await js(`shelf.put({done:[1,2,3],at:[4,0],open:true,guided:true,dots:true})`);await go();await openPic(2);let got=[];
    const MIXED=await js(`[{y:1,b:1},{r:1,y:1},{r:1,b:1,w:3},{r:1,y:1,w:8},{r:1.3,y:1,b:.4},{w:1,b:.02},{k:1,w:4}].map(q=>blend(norm(q)))`);
    for(const h of[...OLD,...MIXED])for(const b of[0,3]){await js('paint.clearRect(0,0,W,H)');await put(h,300,b);const spots=await js(`(()=>{const d=paint.getImageData(0,0,W,H).data,r=[];for(let i=0;r.length<12&&i<4e5;i++){const x=80+Math.random()*1000|0,y=275+Math.random()*50|0;if(d[(y*W+x)*4+3]===255)r.push([x+.5,y+.5])}return r.map(p=>hueAt(...p))})()`);got.push(...spots.map(s=>s===h));assert.ok(spots.length===12&&spots.every(s=>s===h),h+' '+b+' '+spots)}
    console.log('   스포이드',got.length+'번 모두 같은 색');
    await js('paint.clearRect(0,0,W,H)');await put('#1F8A4C',300);await put('#FFD000',340);assert.deepEqual(await js('[hueAt(500.5,314.5),hueAt(500.5,326.5)]'),['#1F8A4C','#FFD000'],'경계의 두 쪽');
    // 물감에 없는 색은 내 색 첫 자리로 밀려 들어가고, 칠하면 똑같은 색, 접시에서 다시 섞임. 물감 색이면 그 물감
    await js(`for(const q of[{y:1,b:1},{r:1,y:1},{r:1,b:1}])push(norm(q));put()`);const three=await js('MINE.map(i=>COLORS[i][1])');await js('paint.clearRect(0,0,W,H)');await put('#5BBCEB',300);assert.equal(await sip(.5,300/896),'#5BBCEB');assert.deepEqual(await js('MINE.map(i=>COLORS[i][1])'),['#5BBCEB',three[0],three[1]]);assert.equal(await js('color'),18);
    await js('paint.clearRect(0,0,W,H)');await rub(true,.12);assert.equal(await sip(...await near()),'#5BBCEB','집은 색으로 칠한 자리');assert.deepEqual(await js('MINE.map(i=>COLORS[i][1])'),['#5BBCEB',three[0],three[1]],'있는 색은 다시 넣지 않음');
    await js('paint.clearRect(0,0,W,H)');await put(await js('TUBE.b'),300);await sip(.5,300/896);assert.equal(await js('color'),14,'파랑 물감');
    await tap('[data-c="18"]');const mid=await js(`(()=>{const r=plate.getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]})()`);await touch('touchStart',mid);await touch('touchEnd');assert.equal(await js('COLORS[PLATE][1]'),'#5BBCEB');await tap('[aria-label="노랑"]');await touch('touchStart',mid);for(let i=1;i<20;i++){await touch('touchMove',[mid[0]+(i%2?14:-14),mid[1]]);await new Promise(r=>setTimeout(r,16))}await touch('touchEnd');assert.ok(await js(`bowl.y>find('#5BBCEB').y+.02&&!bowl.hex`),'다시 섞임');
    await go();assert.equal(await js('COLORS[18][1]'),'#5BBCEB','앱을 다시 열어도');await openPic(3);
    for(const[w,h,n]of[[1180,820,'넓은'],[1133,670,'낮은'],[390,844,'휴대폰']]){await size(w,h);await tap('#sip');await new Promise(r=>setTimeout(r,200));await shot('스포이드-'+n);await tap('#sip');
      assert.deepEqual(await js(`[...document.querySelectorAll('#tools button,#plate')].filter(e=>e.getClientRects().length).map(e=>[e.id,e.getBoundingClientRect()]).filter(([,r])=>r.left<-1||r.top<-1||r.right>innerWidth+1||r.bottom>innerHeight+1).map(v=>v[0])`),[],n)}},
  // 선생님 팔은 늘 하나: 시범이 시작되어 내 차례로 넘어갈 때까지 매 화면마다 뻗은 팔과 붓 든 손 가운데 꼭 하나만 보인다
  async '선생님 팔'(t){const{js,shot,until,size,tap}=t,{lab,go2,grab}=mixing(t),wait=ms=>new Promise(r=>setTimeout(r,ms)),long=s=>until(s).catch(()=>until(s)).catch(()=>until(s));
    for(const[w,h,n]of[[1180,820,'넓은'],[390,844,'휴대폰']])for(const s of[1,7]){await size(w,h);await lab();await go2(s);
      await js(`window.bad=0;window.all=0;window.out=0;{const f=()=>{const arm=!!$('.arm'),hold=getComputedStyle($('#who .hold')).visibility==='visible';all++;out+=arm;if(arm===hold)bad++;requestAnimationFrame(f)};requestAnimationFrame(f)}`);
      await until('!!pressed&&now()>shown+520');await tap('#words');await until(`$('.arm')`);await wait(150);await shot('팔-나옴-'+s+n);await long('held');await wait(1500);await shot('팔-시범-'+s+n);
      await long('act===1&&!!pressed&&now()>shown+520');await wait(300);await tap('#words');await until('mine');await wait(300);
      const r=await js('[bad,all,out]');console.log('   단계',s,n,'화면',r[1],'팔이 나온 화면',r[2],'둘 다/둘 다 아님',r[0]);assert.equal(r[0],0);assert.ok(r[2]>100);assert.equal(await js(`!!$('.arm')`),false);
      if(s===1){await grab('b');await wait(4600);await until(`gHand.innerHTML.includes('circle')`);const p=await js(`gHand.getAttribute('transform')`);await shot('팔-고리-'+n);await wait(300);assert.notEqual(await js(`gHand.getAttribute('transform')`),p,'고리가 돎')}}},
  // 오른손·왼손 배치: 단추가 화면 안에 있고 서로도 종이와도 안 겹치고, 시계 줄에 안 걸린다. 칠하는 동안과 그 뒤 0.3초는 단추가 안 눌린다
  async '그리는 손'(t){const{js,shot,until,size,touch,tap,go,openPic,back,spot,rub,ink,person,cdp}=t,hand=v=>js(`localStorage.setItem('tt.hand',${JSON.stringify(v)})`);
    await js(`shelf.put({done:[1,2,3],at:[4,0],open:true,dots:true,mine:[norm({y:3,b:1}),norm({r:1,w:6,y:1}),norm({r:1,y:2})],bowl:norm({b:1,w:4})})`);const me=await js('me');
    const bad=()=>js(`(()=>{const e=[...document.querySelectorAll('#tools button,#tools a,#plate,#paper')].filter(e=>e.getClientRects().length),n=e=>e.getAttribute('aria-label')||e.id,r=e.map(e=>e.getBoundingClientRect()),o=[];
      r.forEach((a,i)=>{if(a.left<-1||a.right>innerWidth+1||a.bottom>innerHeight+1||a.top<(e[i].id==='paper'?0:innerWidth>innerHeight?67:27))o.push(n(e[i])+' 밖 '+[a.left,a.top,a.right,a.bottom].map(Math.round));if(e[i].id!=='paper'&&(a.width<34||a.height<38))o.push(n(e[i])+' 작음 '+Math.round(a.width)+'x'+Math.round(a.height));
        r.slice(i+1).forEach((b,k)=>{if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)o.push(n(e[i])+' 겹침 '+n(e[i+1+k]))})});return o})()`);
    for(const open of[true,false]){await js(`shelf.put({open:${open}})`);for(const[v,right]of[['{"'+me+'":"right"}',true],['{"'+me+'":"left"}',false]]){await hand(v);await size(1180,820);await go();await openPic(1);
      for(const[w,h]of[[1180,820],[1180,734],[1366,1024],[1133,660],[390,844],[820,1180]]){await size(w,h);await wait(120);assert.deepEqual(await bad(),[],[w,h,v,open].join());const wide=w>h;
        assert.deepEqual(await js(`[plate.hidden?$('#colors').getBoundingClientRect().left>innerWidth/2:plate.getBoundingClientRect().left>innerWidth/2,$('#undo').parentNode.id]`).then(a=>wide?a:a[1]),wide?[right,right?'top':'fix']:'fix');if(wide)assert.ok(await js(`innerHeight-$('#rub').getBoundingClientRect().bottom>=35`),'아래 여백');await shot(`손-${right?'오른':'왼'}-${w}${open?'':'-열두색'}`)}}}
    // 값이 없거나 이상하면 오른손. 다른 사람의 값은 안 섞이고, 사람을 바꿔도 이 열쇠는 그대로
    await size(1180,820);for(const v of['left','null','[]','{"다른사람":"left"}','{"'+me+'":"LEFT"}','{'])  {await hand(v);await go();assert.equal(await js('lefty'),false,v)}
    await js(`localStorage.removeItem('tt.hand')`);await go();assert.equal(await js('lefty'),false);
    const two='{"가":"left","나":"right"}';await hand(two);for(const[p,l]of[['가',true],['나',false],['가',true]]){await person(p);await go();assert.equal(await js('lefty'),l,p);assert.equal(await js(`localStorage.getItem('tt.hand')`),two)}
    // 다른 화면의 문도 같은 높이
    await person('나');await go();for(const u of[null,root+'/kids-coloring/mix.html?mock=1']){if(u){await cdp('Page.navigate',{url:u});await until(`location.pathname.endsWith('mix.html')&&$('.tt-home')`)}for(const[w,h]of[[1180,820],[820,1180]]){await size(w,h);await wait(100);assert.ok(await js(`$('.tt-home').getBoundingClientRect().top>=(innerWidth>innerHeight?67:27)`))}}
    // 눌림 막기: 손이나 펜이 칠하는 동안, 뗀 뒤 0.3초. 그동안 닿은 손을 나중에 떼도 안 눌림
    await size(1180,820);await js(`shelf.put({open:true,dots:true,guided:true,bowl:norm({b:1,w:4})})`);await go();await openPic(1);const at=s=>js(`mid(${JSON.stringify(s)}).slice(0,2)`),quick=async s=>{const p=await at(s);await touch('touchStart',p);await touch('touchEnd')},now=()=>js('[undo.length,erase,color,JSON.stringify(bowl)]');
    await rub(true,.3);const n=await now();await quick('#undo');await quick('#rub');await quick('#wash');await quick('#plate');assert.deepEqual(await now(),n,'뗀 바로 뒤');await wait(350);await quick('#undo');assert.equal(await js('undo.length'),n[0]-1,'0.3초 뒤에는 눌림');
    const a=await spot(.3,.3),b=await spot(.4,.3),r=await at('#rub'),d=await at('.tt-home');await touch('touchStart',a);await touch('touchMove',b);await touch('touchStart',b,d);await wait(30);assert.ok(await js(`!!stroke&&!$('#draw').hidden`),'문에 스쳐도 계속 칠해짐');await touch('touchEnd');await wait(350);assert.equal(await js(`location.pathname.includes('kids-coloring')`),true);
    await touch('touchStart',a);await touch('touchMove',b);await touch('touchEnd');await touch('touchStart',r);await wait(400);await touch('touchEnd');assert.equal(await js('erase'),false,'칠하던 때 닿은 손');await wait(50);await quick('#rub');assert.equal(await js('erase'),true)},
  // 이끌 때: 목표 색에 닿으면 말해 주고, 손을 떼야 칭찬. 그동안 색은 그대로. 손가락과 펜슬, 물감 셋인 피부색, 끼어드는 멈춤
  async '붓을 뗄 때'(t){const{js,shot,until,size,touch,pen,tap}=t,{lab,at,grab,poke,go2}=mixing(t),said=()=>js(`$('#words span').textContent`),ring=[];
    const lead=async(s,a=2)=>{await js(`shelf.put({at:[${s},${a}]})`);await lab();await go2(s);await until(`act===${a}&&mine`);ring.length=0;for(let i=0;i<12;i++)ring.push(await at(400+Math.cos(i*.524)*85,372+Math.sin(i*.524)*85))};
    const by={손가락:{down:q=>touch('touchStart',q),move:q=>touch('touchMove',q),up:()=>touch('touchEnd')},펜슬:{down:q=>pen('Pressed',q,.3),move:q=>pen('Moved',q,.3),up:()=>pen('Released',ring[0],0)}};
    const draw=async(w,stop,n=600)=>{await w.down(ring[0]);for(let i=1;i<n;i++){await w.move(ring[i%12]);await wait(12);if(stop&&await js(stop))return}},on=async(w,n)=>{for(let i=0;i<n;i++){await w.move(ring[i%12]);await wait(12)}};
    for(const[n,w]of Object.entries(by)){await lead(1);if(n==='손가락'){await grab('b');await draw(w,'p.b>.05');assert.equal(await js('there'),false);await w.up();assert.deepEqual(await js('[mine,!!pressed]'),[true,false],'닿기 전에 떼면 이어서');assert.ok(!/지나/.test(await said()))}else await grab('b');
      await draw(w,'there');assert.equal(await said(),'초록이 됐어! 이제 붓을 떼.');const q=await js('p');await on(w,250);assert.deepEqual(await js('p'),q,'오래 문질러도 그 색');assert.deepEqual(await js('[mine,!!pressed,down!==false]'),[true,false,true],'손이 닿아 있으면 칭찬이 안 나옴');assert.equal(await said(),'초록이 됐어! 이제 붓을 떼.');await shot('붓떼기-'+n);
      await w.up();await until('!!pressed');assert.ok(/^초록이 됐어! 노랑이랑/.test(await said()));await until('now()>shown+520');await tap('#words');await until('act===3&&mine')}
    // 혼자 할 때는 안 멈추고 지나갈 수 있음
    await grab('b');await draw(by.손가락,'p.b>.99');assert.equal(await js('there'),false);await touch('touchEnd');assert.equal(await js('mine'),true);
    // 피부색 둘: 가운데 색에서도 말하고, 떼면 다음 물감으로. 떼지 않고 또 문질러도 그대로
    for(const[a,c,last]of[[2,'w','하양'],[4,'b','파랑']]){await lead(8,a);await grab('r');await draw(by.손가락,'there');assert.equal(await said(),'주황이 됐어! 이제 붓을 떼.');const q=await js('p');await on(by.손가락,80);assert.deepEqual(await js('p'),q);await shot('붓떼기-가운데'+a);await touch('touchEnd');assert.equal(await said(),`이제 ${last}을 문질러 볼까?`);assert.equal(await js('mine'),true);
      await draw(by.손가락,'there');await touch('touchEnd');assert.deepEqual(await js('p'),q,'같은 물감을 다시 대도 그대로');await grab(c);await draw(by.손가락,'there');assert.equal(await said(),'피부색이 됐어! 이제 붓을 떼.');await touch('touchEnd');await until('!!pressed')}
    // 끼어들기: 닿은 채 멈춤, 화면 가림, 사라진 up, 취소. 어느 것도 멈춰 버리지 않고 칭찬으로 간다
    const veil=v=>js(`Object.defineProperty(document,'hidden',{configurable:true,get:()=>${v}});document.dispatchEvent(new Event('visibilitychange'))`);
    for(const how of['가림','멈춤','up 없음','취소'])for(const s of[1,8]){await lead(s);await grab(s===1?'b':'r');await draw(by.손가락,'there');
      if(how==='가림'){await veil(true);await touch('touchEnd');await wait(200);assert.equal(await js('!!pressed'),false);await veil(false)}
      if(how==='멈춤'){await js(`TT.pause?TT.pause():document.querySelector('.tt-stop').click()`);await until(`$('.tt-veil')&&stopped`);await touch('touchEnd');await tap('.tt-go')}
      if(how==='up 없음'){await js('st.onpointerup=st.onpointercancel=null');await touch('touchEnd')}
      if(how==='취소')await touch('touchCancel');
      if(s===1)await until('!!pressed');else{await until(`/이제 하양/.test($('#words span').textContent)`);assert.deepEqual(await js('[mine,down]'),[true,false],how);await grab('w');assert.equal(await js('held'),'w')}}
    // 휴대폰에서도 두 줄 안쪽
    await size(390,844);await lead(8);await grab('r');await draw(by.손가락,'there');await shot('붓떼기-휴대폰');assert.ok(await js(`(()=>{const e=$('#words span');return e.getClientRects()[0].height<=2.2*parseFloat(getComputedStyle(e).lineHeight)})()`));await touch('touchEnd')},
  // 섞은 색 쓰기 안내: 한 번만 나오고, 끝까지 하든 도중에 나가든 그림·되돌리기·접시·내 색·고른 색이 그대로
  async '안내'(t){const{js,shot,until,size,touch,tap,go,enter,openPic,openMine,back,rested,spot,rub}=t,wait=ms=>new Promise(r=>setTimeout(r,ms)),long=s=>until(s).catch(()=>until(s)).catch(()=>until(s)), // 시범은 5초보다 길다
      all=()=>js(`(()=>{const d=paint.getImageData(0,0,W,H).data;let h=0;for(let i=0;i<d.length;i++)h=(h*31+d[i])|0;return JSON.stringify([h,undo.length,bowl,MINE.map(i=>MIX[i]),MIX[PLATE],color,dip,brush,erase,!!item,items.length,{...shelf.all,guided:0}])})()`),
      stored=()=>js(`Promise.all([store('readonly',l=>l.getAll(mine())),store('readonly',(l,a)=>a.getAll(mine()))]).then(v=>v.flat().map(o=>[o.id,o.at,!!o.raw]).join())`),
      start=()=>js(`shelf.put({guided:false});startTour()`),seen=()=>js('!!shelf.all.guided'),press=async()=>{const p=await spot(.5,.5);await touch('touchStart',p);await touch('touchEnd')},
      turn=()=>until('tour&&tour.mine&&performance.now()>tour.quiet'),drag=async(p,f,n,stop)=>{await touch('touchStart',f(0));for(let i=1;i<n;i++){await touch('touchMove',f(i));await wait(12);if(stop&&await js(stop))break}await touch('touchEnd')},
      mineTurn=async()=>{await tap('[aria-label="노랑"]');await until('tour.stop===STOPS[1]');await tap('#plate');await until('tour.stop===STOPS[2]');await tap('[aria-label="파랑"]');await until('tour.stop===STOPS[3]');const[x,y,r]=await js(`mid('#plate')`);await drag(0,i=>[x+Math.cos(i*.6)*r*.4,y+Math.sin(i*.6)*r*.4],900,'same(bowl,GREEN)');await until('tour.stop===STOPS[4]')};
    await js(`shelf.put({done:[1,2,3],at:[4,0],open:true,mine:[norm({r:1,y:1})],bowl:norm({r:1,w:3})})`);await go();
    // 처음 여는 새 종이에서 저절로 시작. 시범을 끝까지 보고 따라 함
    await enter(1);await until('tour');const t0=Date.now();await until('dip===13');await until('bowl');await until('dip===14');await until('held&&bowl.b>.05');await wait(300);await shot('안내-시범');await long('stroke');await wait(700);await shot('안내-칠하기');await long('tour.mine');console.log('   시범',((Date.now()-t0)/1000).toFixed(1)+'초');assert.ok(await seen());assert.equal(await js('undo.length+items.length'),0);await wait(500);await shot('안내-네차례');
    await tap('[aria-label="빨강"]');await tap('#wash');await tap('#rub');assert.deepEqual(await js('[dip,erase,!!bowl]'),[12,false,false],'할 곳만 눌림');await mineTurn();await wait(250);await shot('안내-내칠하기');await rub(true,.5);assert.equal(await js('undo.length'),1);await until('!tour');await wait(200);await shot('안내-끝');
    assert.deepEqual(await js('[undo.length,item,items.length,blank(paint.getImageData(0,0,W,H)),blend(bowl)===COLORS[PLATE][1],color===PLATE]'),[0,null,0,true,true,true]);assert.equal(await stored(),'');await back();await openPic(1);assert.equal(await js('tour'),null,'한 번만');
    // 칠하던 그림이 있을 때: 끝까지, 시범 도중 뒤로, 문지르다 쉬는 시간, 칠하다 뒤로, 화면이 가려질 때
    await tap('[data-c="18"]');await rub(true,.12);await rub(true,.8);await back();await rested();await openMine(1,1);await tap('[aria-label="파랑"]');await rub(true,.3);await tap('[data-b="2"]');await wait(300);const was=await all(),disk=await stored();
    for(const how of['끝까지','시범','문지르다','칠하다','가림']){await start();await wait(600);if(how==='시범'||how==='가림'){await long(how==='시범'?'stroke':'held&&bowl.b>.03')}else{await press();await turn();await mineTurn();if(how!=='끝까지'){const p=await spot(.4,.5);await touch('touchStart',p);await touch('touchMove',[p[0]+60,p[1]])}else await rub(true,.5)}
      if(how==='끝까지')await until('!tour');else if(how==='문지르다')await js(`dispatchEvent(new Event('tt:pause'))`);else if(how==='가림')await js(`dispatchEvent(new Event('pagehide'))`);else{await js('endTour()')}
      await touch('touchEnd').catch(()=>{});await wait(100);assert.equal(await all(),was,how);assert.equal(await stored(),disk,how+' 저장된 것')}
    // 뒤로 단추로 나갔다 와도 저장된 그림은 바이트까지 그대로, 다시 연 그림도 그대로(PNG를 다시 읽을 때 옅은 가장자리 값은 안내와 상관없이 조금 흔들린다)
    const png=()=>js(`store('readonly',(l,a)=>a.getAll(mine())).then(async v=>{let h=0;for(const o of v)for(const b of new Uint8Array(await o.png.arrayBuffer()))h=(h*31+b)|0;return[v.length,h]})`),dots=()=>js(`[...paint.getImageData(0,0,W,H).data]`),
      off=(a,b)=>a.reduce((m,v,i)=>Math.max(m,Math.abs(v-b[i])*a[i|3]/255),0),again=async()=>{await back();await rested();await go();await openMine(1,1);return dots()};
    const one=await again(),two=await again(),file=await png(),mineWas=await js('JSON.stringify([bowl,MINE.map(i=>MIX[i])])');await start();await wait(600);await press();await turn();await mineTurn();{const p=await spot(.4,.5);await touch('touchStart',p);await touch('touchMove',[p[0]+60,p[1]]);await touch('touchEnd')}
    const three=await again();console.log('   다시 연 그림의 흔들림: 안내 없이',off(one,two).toFixed(2),'안내 뒤',off(two,three).toFixed(2));assert.deepEqual(await png(),file);assert.ok(off(two,three)<=2);assert.equal(await js('JSON.stringify([bowl,MINE.map(i=>MIX[i])])'),mineWas)},
  async '안내 화면과 방울'(t){const{js,shot,until,size,touch,tap,go,enter,openPic,openMine,back,rested,spot,rub}=t,wait=ms=>new Promise(r=>setTimeout(r,ms)),long=s=>until(s).catch(()=>until(s)).catch(()=>until(s)), // 시범은 5초보다 길다
      all=()=>js(`(()=>{const d=paint.getImageData(0,0,W,H).data;let h=0;for(let i=0;i<d.length;i++)h=(h*31+d[i])|0;return JSON.stringify([h,undo.length,bowl,MINE.map(i=>MIX[i]),MIX[PLATE],color,dip,brush,erase,!!item,items.length,{...shelf.all,guided:0}])})()`),
      stored=()=>js(`Promise.all([store('readonly',l=>l.getAll(mine())),store('readonly',(l,a)=>a.getAll(mine()))]).then(v=>v.flat().map(o=>[o.id,o.at,!!o.raw]).join())`),
      start=()=>js(`shelf.put({guided:false});startTour()`),seen=()=>js('!!shelf.all.guided'),press=async()=>{const p=await spot(.5,.5);await touch('touchStart',p);await touch('touchEnd')},
      turn=()=>until('tour&&tour.mine&&performance.now()>tour.quiet'),drag=async(p,f,n,stop)=>{await touch('touchStart',f(0));for(let i=1;i<n;i++){await touch('touchMove',f(i));await wait(12);if(stop&&await js(stop))break}await touch('touchEnd')},
      mineTurn=async()=>{await tap('[aria-label="노랑"]');await until('tour.stop===STOPS[1]');await tap('#plate');await until('tour.stop===STOPS[2]');await tap('[aria-label="파랑"]');await until('tour.stop===STOPS[3]');const[x,y,r]=await js(`mid('#plate')`);await drag(0,i=>[x+Math.cos(i*.6)*r*.4,y+Math.sin(i*.6)*r*.4],900,'same(bowl,GREEN)');await until('tour.stop===STOPS[4]')};
    await js(`shelf.put({done:[1,2,3],at:[4,0],open:true,guided:true})`);await go();await openPic(1);await tap('[aria-label="노랑"]');
    // 너무 일찍 닿은 손은 넘기지 않음. 열두 색만 쓰는 사람에게는 안 나옴
    await start();await wait(100);await press();await wait(200);assert.equal(await js('tour.mine'),false);await js('endTour()');assert.equal(await seen(),false,'시범을 다 못 봤으면 다음에 다시');
    // 방울: 섞을 때마다 나오고, 그동안에도 바로 칠해짐
    await tap('[aria-label="노랑"]');{const[x,y,r]=await js(`mid('#plate')`);await drag(0,i=>[x+Math.cos(i*.6)*r*.4,y+Math.sin(i*.6)*r*.4],12)}assert.ok(await js(`!!$('#drip')`));await wait(120);await shot('방울');const n=await js('undo.length');{const p=await spot(.5,.5);await touch('touchStart',p);assert.ok(await js('!!stroke'));await touch('touchEnd')}assert.equal(await js('undo.length'),n+1);await until(`!$('#drip')`);
    for(const[w,h,n]of[[1133,670,'낮은'],[390,844,'휴대폰']]){await size(w,h);await wait(300);await start();await until('dip===13');await wait(250);await shot('안내-노랑-'+n);await long('held&&bowl.b>.05');await shot('안내-문지르기-'+n);await long('stroke');await wait(500);await shot('안내-칠하기-'+n);await long('tour.mine');await wait(500);await shot('안내-네차례-'+n);await wait(1200);await mineTurn();await wait(200);await shot('안내-내칠하기-'+n);await js('endTour()')}
    await js(`shelf.put({open:false,guided:false})`);await go();await enter(2);await until(`cells&&!$('#draw').hidden`);await wait(200);assert.equal(await js('tour'),null)},
  // 순서와 상관없이 1~3단계를 다 마친 때 열리고, 건너뛴 단계는 세지 않는다. 열리는 장면 도중에 나가도 열려 있다
  async '팔레트가 열리는 때'(t){const{js,until,tap,go,openPic}=t,{lab,go2,drive}=mixing(t),done=()=>js('[shelf.all.done,shelf.all.open]');
    await lab();await go2(3);await drive('step===4');assert.deepEqual(await done(),[[3],false]);
    await tap('#out');await go2(2);await until('goal');await tap('#skip');await until('mine');await tap('#skip');await until('step===3');assert.deepEqual(await done(),[[3],false],'건너뛰면 안 셈');
    await tap('#out');await go2(1);await drive('step===2');assert.deepEqual(await done(),[[3,1],false]);await drive('step===0');await until('!!pressed');assert.deepEqual(await done(),[[3,1,2],true]);
    await go();assert.equal(await js('mixing'),true,'도중에 나가도 열려 있음');await openPic(1);assert.equal(await js(`$('#plate').getClientRects().length`),1)},
  // 옛 기록(번호 1~7)으로 열어도 마친 단계, 하던 단계, 점 붓이 그대로. 피부색(8번)은 점 찍기 앞에 새로 나온다
  async '피부색'(t){const{js,until,tap,go,shot}=t,{lab,go2,drive}=mixing(t),
      set=o=>js(`localStorage.setItem('yan.mix.'+me,${JSON.stringify(JSON.stringify(o))})`),
      filled=()=>js('shelf.all.done'),
      brushy=()=>js(`!$('.b[data-b="3"]').hidden`);
    const old={done:[1,2,3,4,5,6,7],at:[1,0],open:true,dots:true,mine:[{r:0,y:.5,b:.5,w:0,k:0}],bowl:null};await set(old);await go();assert.deepEqual(await filled(),[1,2,3,4,5,6,7]);assert.equal(await brushy(),true);assert.deepEqual(await js('shelf.all'),old);
    await lab();await shot('피부-고르기');assert.deepEqual(await js(`WAY.filter((s,k)=>{const x=document.createElement('div');x.innerHTML='<svg>'+icon(s,true)+'</svg>';return $('#pick').children[k].innerHTML.includes(x.firstChild.innerHTML)})`),[1,2,3,4,5,6,7]);
    const half={...old,done:[1,2,3,4],at:[5,3],dots:false};await set(half);await go();assert.deepEqual(await filled(),[1,2,3,4]);assert.equal(await brushy(),false);await lab();await go2(5);assert.deepEqual(await js('[step,act]'),[5,3],'하던 장면부터');
    // 시범은 빨강, 하양 차례로 집고, 처음부터 끝까지 해내면 점 찍기로 이어진다
    await tap('#out');await go2(8);await js(`window.picked='';{const g=grab;grab=c=>{picked+=c;g(c)}}`);await until('!!pressed&&now()>shown+520');await tap('#words');await until(`act===1`);for(let i=0;i<300&&!await js('!!pressed');i++)await wait(100);assert.equal(await js('picked'),'rw');assert.ok(await js('same(p,goal.to)'));await wait(550);await shot('피부-시범끝');
    await tap('#words');await until('mine');await drive(`act===5&&mine`);await shot('피부-짙은');await drive('step===7');assert.deepEqual(await js('shelf.all.done'),[1,2,3,4,8]);assert.equal(await js('shelf.all.dots'),false)},
  async '색 동그라미와 점'(t){const{js,shot,until,size,tap,go,openPic,rub,ink}=t,{lab,grab,poke,go2,drive}=mixing(t);await js(`shelf.put({done:[1,2,3],at:[4,0],open:true})`); // 앞 세 단계는 '색 섞기'에서
    // 색 동그라미: 레시피에 없는 색, 넘치는 방울을 마구 눌러도 막히지 않음
    await lab();assert.equal(await js(`[...document.fonts].some(f=>/Jua/.test(f.family)&&f.status==='loaded')`),true,'글씨체를 받은 뒤 열림');await go2(4);
    for(const[w,h]of[[1180,820],[390,844]]){await size(w,h);await wait(100);assert.deepEqual(await js(`(()=>{const e=$('#words span'),was=e.textContent,all=[...STEPS.slice(1).flatMap(s=>s.acts.flatMap(([k,a,b])=>[k==='say'?a:b,...(a.name?[ga(a.name)+' 됐어!']:[])])),...['초록이 됐어! 노랑이랑 파랑이 만났네.','파랑이 됐네. 노랑을 문질러 볼까?','조금 지나갔네. 노랑을 문질러 볼까?','멀리서 보니 주황이야! 점들이 섞여 보여.','멀리서 보니 이제 빨강이야!','이제 섞을 줄 아니까, 이만큼만 있으면 돼.','없는 색은 섞으면 돼. 칠하러 가자!']],r=[];for(const t of all){e.textContent=t;const g=document.createRange();g.selectNodeContents(e);if(new Set([...g.getClientRects()].map(q=>Math.round(q.top))).size>2)r.push(t)}e.textContent=was;return r})()`),[],'두 줄 안쪽 '+w)}await size(1180,820);await drive('act===2&&mine');await grab('b');for(let i=0;i<4;i++)await poke(400,372);assert.ok(await js(`document.querySelectorAll('#hop').length`)<2,'튀는 방울은 하나만');assert.equal(await js('drops.filter(Boolean).length'),0);await grab('y');for(let i=0;i<4;i++)await poke(400,372);assert.equal(await js('drops.filter(Boolean).length'),1);assert.ok(/빨강/.test(await js(`$('#words').textContent`)));await shot('섞기-방울');
    await until('MUSIC.state.on');await drive('step===5');await drive('step===6');await shot('섞기-갈색');await drive('step===7&&mine');await shot('섞기-점');await drive(`!$('#pick').hidden&&$('#play').hidden`);assert.deepEqual(await js('shelf.all.done'),[1,2,3,4,5,6,8,7]);await shot('섞기-다함');
    // 점 붓: 흩어진 점이고, 겹칠수록 나중 색으로 쏠림
    await tap('#out');await until(`typeof items==='object'&&ready`);assert.equal(await js('shelf.all.done.length'),8);await tap('#to-practice');await until(`typeof picker==='function'&&!$('#pick').hidden`);await tap('#out');await until(`typeof items==='object'&&ready`);await openPic(5);await tap('[data-b="3"]');await tap('[aria-label="노랑"]');await rub(true,.12);const d1=await ink();assert.ok(d1.n>200);assert.equal(d1.cells.length,1);
    // 같은 길은 천천히 그어도 빨리 그어도 덮이는 넓이가 비슷하고, 제자리에 대고 있어도 더 찍히지 않음
    {const cover=k=>js(`(()=>{let sum=0;for(let t=0;t<6;t++){paint.clearRect(0,0,W,H);const r=desk.getBoundingClientRect(),p=$('#paper').getBoundingClientRect(),y=p.y+p.height*.06,x=i=>p.x+p.width*(.1+.5*i/${k}),ev=(t,i)=>desk.dispatchEvent(new PointerEvent(t,{pointerId:9,pointerType:'touch',button:0,width:20,height:20,clientX:x(i),clientY:y}));ev('pointerdown',0);for(let i=1;i<=${k};i++){ev('pointermove',i);ev('pointermove',i)}ev('pointerup',${k});const d=paint.getImageData(0,0,W,H).data;for(let i=3;i<d.length;i+=4)sum+=d[i]>127}paint.clearRect(0,0,W,H);return sum/6})()`);
      const a=await cover(5),b=await cover(200);console.log('   점 붓이 덮은 넓이: 5번에',a|0,'200번에',b|0);assert.ok(Math.abs(a/b-1)<.2,'긋는 빠르기와 상관없음')}
    await rub(true,.12);
    const reds=()=>js(`(()=>{const d=paint.getImageData(0,0,W,H).data;let r=0,n=0;for(let i=0;i<d.length;i+=4)if(d[i+3]>200){n++;if(d[i+1]<120)r++}return r/n})()`);await tap('[aria-label="빨강"]');await rub(true,.12);const r1=await reds();for(let i=0;i<4;i++)await rub(true,.12);const r2=await reds();console.log('   점 붓 빨강',r1.toFixed(2),'→',r2.toFixed(2));assert.ok(r1>.1&&r1<.9&&r2>r1);await shot('점붓');
  },
  async '서른 장과 저장 실패'({cdp,js,until,go,enter,openPic,openMine,back,rested,rub,ink}){
    // 온통 칠한 그림 서른 장
    await js(`(async()=>{const c=mk(),x=c.getContext('2d');for(let i=0;i<12;i++){x.fillStyle=pats[i];x.fillRect(i*100,0,100,H)}const png=await new Promise(r=>c.toBlob(r)),line=await load('art/l1.png');
      for(let i=1;i<=30;i++)await store('readwrite',(l,a)=>a.put({id:i,pic:0,at:i,thumb:thumb(c,line),png},[me,i]))})()`);
    let open=1e9;for(let k=0;k<3&&open>=3000;k++){const t0=Date.now();await go();await enter(1);await until(`document.querySelectorAll('#wall img').length===30&&[...document.querySelectorAll('#wall img')].every(i=>i.complete)`);open=Date.now()-t0} // 맥이 바쁠 때 한 번 느린 것은 다시 잰다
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
