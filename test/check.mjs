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
    const opened=async i=>{await until(`cur===${i-1}&&cells&&!$('#draw').hidden`);};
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
    await cdp('Page.enable');await cdp('Runtime.enable');
    // 새해 인트로(tt.js, 하루 한 번 3초)는 첫 누름을 받아 넘어가므로 오늘 본 것으로 해 둔다
    await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`if(location.protocol==='http:'){const d=new Date,day=[d.getFullYear(),d.getMonth()+1,d.getDate()].map(v=>String(v).padStart(2,'0')).join('-');localStorage.setItem('tt.newyear',JSON.stringify({coloring:day}))}`});await cdp('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});await size(1180,820);await go();
    await part({cdp,js,shot,until,size,touch,pen,go,tap,enter,openPic,openMine,back,rested,spot,rub,ink,thick,person});
    assert.deepEqual(errors,[]);
  }finally{chrome.removeAllListeners('exit');chrome.kill();await wait(500);fs.rmSync(home,{recursive:true,force:true,maxRetries:5})}
}

// 섞는 화면을 손으로 하는 데 쓰는 것들
function mixing({js,until,cdp,touch,tap}){
  const loaded=()=>until(`location.pathname.endsWith('mix.html')&&typeof leave==='function'&&(!$('#book').hidden||!$('#pick').hidden||!$('#stage').hidden)`),
    // 색 모음을 연다. at=''면 연습장, '&at=…'이면 칠하다가 섞으러 온 접시
    lab=async(o={start:true,over:true},at)=>{if(o)await js(`shelf.put({once:${JSON.stringify(o)}})`);await cdp('Page.navigate',{url:'about:blank'});await until(`location.href==='about:blank'`);await cdp('Page.navigate',{url:root+'/kids-coloring/mix.html?mock=1'+(at||'')});await loaded();if(at===undefined)await js('colors()')},
    mid=s=>js(`(()=>{const r=$('${s}').getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]})()`),
    // 튜브를 누르고 있다가 stop이 참이면 뗀다
    squeeze=async(c,stop)=>{const p=await mid(`#tubes [data-c=${c}]`);await touch('touchStart',p);await until(stop);await touch('touchEnd');await until(`!$('#tubes .out')`)},
    fill=(c,q)=>squeeze(c,`dish.sum[K.indexOf('${c}')]>=${q}`),
    on=(x,y)=>js(`(()=>{const r=cv.getBoundingClientRect();return[r.x+r.width*(${x}+1)/2,r.y+r.height*(${y}+1)/2]})()`),
    // 작은 동그라미를 그리며, 가장 덜 섞인 데와 물감 한가운데를 오가는 손(떨어진 물감도 끌어다 섞는다)
    stir=async(stop='even()',n=1500)=>{let to=[-.2,0],p=[-.2,0];await touch('touchStart',await on(...p));for(let i=1;i<n;i++){if(i%12===0){if(await js(stop))break;to=await js(i%24?`(()=>{let s=0,x=0,y=0;for(const c of CELLS){const t=dish.t[c];s+=t;x+=t*(c%N);y+=t*(c/N|0)}return[(x/s-C)/C,(y/s-C)/C]})()`:`(()=>{const all=dish.sum.reduce((a,v)=>a+v),m={};for(const c of CELLS){const t=dish.t[c];if(t<.15||c%3)continue;const g=m[(c%N>>4)+','+((c/N|0)>>4)]??=[0,0,0,0];for(let k=0;k<5;k++)g[0]+=Math.abs(dish.a[c*5+k]/t-dish.sum[k]/all);g[1]+=c%N;g[2]+=c/N|0;g[3]++}const b=Object.values(m).filter(g=>g[3]>8).sort((a,b)=>b[0]/b[3]-a[0]/a[3])[0];if(!b)return[0,0];const q=[(b[1]/b[3]-C)/C,(b[2]/b[3]-C)/C],l=Math.hypot(...q);return l>.72?q.map(v=>v*.72/l):q})()`)}
      p=p.map((v,k)=>v+(to[k]-v)*.12);await touch('touchMove',await on(p[0]+.22*Math.cos(i*.5),p[1]+.22*Math.sin(i*.5)))}const e=await js('even()');await touch('touchEnd');await paint();if(e&&stop==='even()')assert.equal(await js('state.ready'),true,'떼기 전에 다 섞였으면 뗀 뒤에도')},
    paint=()=>js(`new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))`), // 한 번 그려질 때까지
    // 움직이는 것(sel)이 접시와 겹치는 동안 늘 그 앞에 있는지 프레임마다 잰다. 돌려주는 값: [접시와 겹친 프레임, 그중 뒤에 있던 프레임, 손을 뗀 뒤(out 없음) 겹친 프레임]
    watch=(sel,under='#mid,#pair,#tubes,#tools')=>js(`(()=>{if(!$('#hits')){const s=document.createElement('style');s.id='hits';s.textContent='#stage *{pointer-events:auto!important}';document.head.append(s);s.sheet.disabled=true}
      const el=document.querySelector('${sel}'),n=[0,0,0];window.seen=n;const id=window.watching=(window.watching||0)+1,mine=e=>e===el||el.contains(e);
      const step=()=>{if(window.watching!==id)return;const css=$('#hits').sheet;css.disabled=false;const d=cv.getBoundingClientRect();let on=0,bad=0;for(const e of[el,...el.querySelectorAll('i,img')]){if(getComputedStyle(e).visibility==='hidden'||+getComputedStyle(el).opacity<.05)continue;const q=e.getBoundingClientRect();if(!q.width)continue;
        for(let i=1;i<6;i++)for(let j=1;j<6;j++){const x=q.x+q.width*i/6,y=q.y+q.height*j/6;if(Math.hypot(x-d.x-d.width/2,y-d.y-d.height/2)>d.width/2)continue;const l=document.elementsFromPoint(x,y),a=l.findIndex(mine);if(a<0)continue;on++;if(l.slice(0,a).some(o=>o.closest('${under}')))bad++}}
        css.disabled=true;if(on){n[0]++;if(bad)n[1]++;if(!el.classList.contains('out'))n[2]++}requestAnimationFrame(step)};requestAnimationFrame(step)})()`),
    seen=()=>js(`(()=>{window.watching++;$('#hits').remove();return window.seen})()`),
    // 만들 색을 눌러 섞는 화면으로
    to=async id=>{if(/^[ckwm]/.test(id)){const b=+id.slice(1);if(await js('fan')!==b)await tap(`#wheel>.dab:nth-child(${b+1})`);await until(`!$('#fan').getAnimations({subtree:true}).some(a=>a.playState==='running')`)}await tap(`#pick [data-id=${id}]`);await until(`!$('#stage').hidden`);await paint()},
    make=async(id,k=1)=>{for(const[c,q]of await js(`Object.entries(norm(RECIPES['${id}'][1])).filter(e=>e[1])`))await fill(c,q*k*.97);await stir()};
  return{watch,seen,lab,loaded,mid,fill,squeeze,stir,on,to,make,paint}}

// 문·멈춤·도구·종이가 서로 겹치지 않고, 칠하는 화면은 모두 화면 안에 있는지
const layoutOf=js=>async(what,inside)=>assert.deepEqual(await js(`(()=>{const e=[...document.querySelectorAll('button,a,#paper,#mine')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'&&!e.closest('#mine button')),bad=[];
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
    await tap('#to-picture');assert.deepEqual(await js(`[$('#first').hidden,$('#pick').hidden,document.querySelectorAll('.spot').length]`),[true,false,12]);await tap('#up');assert.equal(await js(`$('#first').hidden`),false,'뒤로 누르면 첫 화면');
    await tap('#to-practice');await until(`location.pathname.endsWith('mix.html')&&typeof colors==='function'&&!$('#book').hidden`);assert.equal(await js('location.search'),'?mock=1');await tap('#all');await until(`!$('#pick').hidden`);await tap('#out');await until(`!$('#book').hidden`);await tap('#out');await until(`location.pathname.endsWith('/kids-coloring/')&&typeof items==='object'&&ready`);assert.equal(await js(`$('#first').hidden`),false,'연습에서 나오면 첫 화면');
    await openPic(1);await rub();await back();await rested();assert.equal(await js('room'),0,'칠하고 나오면 그 그림의 벽');await tap('#up');assert.equal(await js('room'),-1);await tap('#up');assert.equal(await js(`$('#first').hidden`),false);
    await go(URL0+'&ttfake=20',true);await until(`document.querySelector('.tt-veil')`);assert.ok(await js(`['#to-practice','#to-picture'].every(s=>{const r=$(s).getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2).closest('.tt-veil')})`),'쉬는 덮개가 두 갈래를 가림');
    // 고른 도구 표시는 늘 하나
    await go();await openPic(1);await drawn();
    for(const[s,m]of[['[data-b="0"]','붓0'],['#rub','rub'],['[data-b="2"]','rub'],['#sip','sip'],['#rub','rub'],['[data-c="13"]','붓2'],['[data-b="3"]','붓3'],['#sip','sip'],['[data-b="1"]','붓1']]){await tap(s);assert.deepEqual(await marked(),[m],s);if(s==='[data-b="0"]'){await tap('[data-c="12"]');await rub(true,.8);await tap('[data-c="13"]');await rub(true,.1);await wait(350);await shot('칠하는-화면')}}
    await tap('#rub');assert.deepEqual(await js(`[...document.querySelectorAll('.b')].map(b=>b.style.opacity)`),['0.4','1','0.4','0.4'],'지우개는 고른 굵기의 붓만 또렷');await shot('칠하는-화면-지우개');
    // 크기, 손, 만든 색 수마다 넘치거나 겹치는 단추가 없음
    for(const open of[true,false]){await js(`shelf.put({mixes:${open}?Object.values(RECIPES).map(r=>norm(r[1])):[]})`);for(const hand of['right','left']){await js(`localStorage.setItem('tt.hand',JSON.stringify({[me]:'${hand}'}))`);
      for(const[w,h]of[[1180,820],[1180,734],[1133,660],[1024,768],[1366,1024],[820,1180],[390,844],[844,390]]){const n=`${w}-${hand}${open?'':'-튜브만'}`;await size(w,h);await go(undefined,true);await drawn();await wait(150);
        await layout('첫 화면 '+n,true);if(open&&hand==='right')await shot('새첫화면-'+w+'x'+h);await tap('#to-picture');await wait(150);await layout('그림 열둘 '+n,true);if(open&&hand==='right')await shot('새고르기-'+w+'x'+h);await openPic(2);await drawn();await tap('#rub');await wait(150);await shot(`새칠하기-${n}-${h}`);await layout('칠하기 '+n,true)}}}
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
    for(let i=1;i<=12;i++){const off=await js(`(async()=>{const a=mk().getContext('2d'),b=mk().getContext('2d');a.fillStyle='#fff';a.fillRect(0,0,W,H);a.drawImage(await load('art/l${i}.svg'),0,0,W,H);b.drawImage(await load('art/c${i}.png'),0,0);
      const l=a.getImageData(0,0,W,H).data,c=b.getImageData(0,0,W,H).data;let n=0,bad=0;for(let k=0;k<W*H-1;k++)if((k+1)%W&&(c[k*4]!==c[k*4+4]||c[k*4+1]!==c[k*4+5])){n++;if(Math.min(l[k*4],l[k*4+4])>128)bad++}return bad/n})()`);assert.ok(off<.02,i+'번 그림과 칸이 어긋남 '+off)}
    await rub();const one=await ink();assert.equal(one.cells.length,1,'한 칸 안에만');
    assert.ok(await js(`new Set(Array.from({length:960},(_,x)=>cells[448*W+120+x])).size>3`),'여러 칸을 지나가며 문질렀음');
    await tap('#rub');await rub();await rub();assert.equal(await js(`paint.getImageData(0,0,W,H).data.filter((v,i)=>i%4===3&&v>40).length`),0,'지우개');
    await tap('#undo');await tap('#undo');assert.equal((await ink()).h,one.h,'되돌리기');await tap('#rub');
    const[cx,cy]=await spot(.5,.5);await touch('touchStart',[cx-50,cy]);await touch('touchStart',[cx-50,cy],[cx+50,cy]);
    for(let i=1;i<=5;i++)await touch('touchMove',[cx-50-i*20,cy],[cx+50+i*20,cy]);await touch('touchEnd');
    assert.ok(await js('view.s>2'),'확대');assert.equal((await ink()).h,one.h,'확대할 때는 안 칠해짐');
  },
  // 휴대폰에서도 가는 칸을 칠할 만큼 커진다: 그림의 점 하나가 4pt까지. 섞고 와도 그 자리
  async 확대(t){const{js,shot,size,touch,tap,openPic,spot,ink,until}=t,{loaded}=mixing(t);
    const spread=async(x,y,n)=>{for(let k=0;k<n;k++){await touch('touchStart',[x-20,y]);await touch('touchStart',[x-20,y],[x+20,y]);for(let i=1;i<=6;i++)await touch('touchMove',[x-20-i*20,y],[x+20+i*20,y]);await touch('touchEnd')}};
    for(const[w,h]of[[390,844],[844,390],[1180,820]]){await size(w,h);await js(`$('#draw').hidden||fit()`);if(w===390)await openPic(2);else await js('open(1)').then(()=>until('cells'));
      const p=await spot(.36,.235);await spread(...p,1);if(w===390)await shot('한-번-벌림');await spread(...p,3);const[s,b]=await js('[view.s,base]');assert.ok(Math.abs(s-Math.max(5,4/b))<.01,w+' 가장 크게 '+s);assert.ok(s*b>=3.99,w+' 점 하나가 4pt');
      const v=await js('[view.s,view.x,view.y].map(Math.round)');await shot(`확대-${w}`);assert.equal((await ink()).n,0,'확대할 때는 안 칠해짐');
      await touch('touchStart',p);await touch('touchMove',[p[0]+12,p[1]+4]);await touch('touchEnd');const k=await ink();assert.ok(k.n>0&&k.cells.length===1,w+' 확대한 채로 한 칸에만');await shot(`확대-칠-${w}`);
      if(w===390){await wait(400);await tap('#mix');await loaded();await tap('#out');await until(`location.pathname.endsWith('/kids-coloring/')&&typeof items==='object'&&ready&&cells&&!$('#draw').hidden`);await wait(200);assert.deepEqual(await js('[view.s,view.x,view.y].map(Math.round)'),v,'섞고 와도 크게 본 자리 그대로')}}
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
  // 나중에 더한 여섯 장: 칠하고 다시 열어도 그대로, 섞으러 갔다 와도 그 그림, 열두 자리가 모두 걸려도 넘치지 않음
  async '열두 장'({js,shot,size,go,tap,until,cdp,openPic,openMine,back,rested,rub,ink,person}){
    const layout=layoutOf(js),A=[];await person('열둘');await go();
    for(let i=1;i<=12;i++){await openPic(i);await rub();A.push(await ink());assert.ok(A.at(-1).n>50,i+'번 칠해짐');assert.equal(A.at(-1).cells.length,1,i+'번 한 칸 안에만');await back()}
    await go();await rested();assert.equal(await js('items.length'),12);
    for(const i of[7,8,9,10,11,12]){await openMine(1,i);assert.deepEqual(await ink(),A[i-1],i+'번 그대로');await back()}
    await openMine(1,12);await tap('#mix');await until(`location.pathname.endsWith('mix.html')&&!$('#work').hidden`);assert.match(await js(`$('#work img').src`),/art\/l12\.svg$/);await tap('#out');await until(`location.pathname.endsWith('/kids-coloring/')&&typeof items==='object'&&ready&&!$('#draw').hidden&&cells`);assert.equal(await js('cur'),11);assert.deepEqual(await ink(),A[11],'섞고 와도 그대로');
    for(const[w,h]of[[1180,820],[1180,734],[1133,660],[1024,768],[1366,1024],[820,1180],[390,844],[375,667],[844,390]]){await size(w,h);await go();await rested();await wait(250);await layout(`모두 걸림 ${w}x${h}`,true);assert.ok(await js(`$('#pick').scrollHeight<=innerHeight&&[...document.querySelectorAll('.spot>button')].every(b=>{const r=b.getBoundingClientRect();return r.width>=64&&r.height>=60&&r.bottom<=innerHeight})`),`열두 장이 한 화면에 ${w}x${h}`);await shot(`열두장-${w}x${h}`)}
  },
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
  // 스포이드: 칠한 색을 그대로 집는다. 자국도 되돌리기 기록도 안 남는다
  async '스포이드'(t){const{js,shot,until,size,touch,pen,tap,go,openPic,spot,rub,ink}=t,
      sip=async(x,y,how='손')=>{await tap('#sip');assert.equal(await js('sip'),true);const p=await spot(x,y);if(how==='펜'){await pen('Pressed',p,.3);await pen('Released',p,0)}else{await touch('touchStart',p);await touch('touchEnd')}return js('sip?null:COLORS[color][1]')},
      put=(hex,y,b=0)=>js(`(()=>{setColor(99,'시험','${hex}');color=99;brush=${b};erase=sip=false;for(let x=60;x<1100;x+=8){maskId=1;mask.fillStyle='#000';mask.fillRect(0,0,W,H);${b===3?`dots(x,${y},x+8,${y},60,3)`:`line(x,${y},x+8,${y},40)`}}maskId=0;COLORS.length=pats.length=PAN+mixes.length;color=TUBES;state()})()`);
    const near=()=>js(`(()=>{const d=paint.getImageData(0,0,W,H).data,y=.12*H|0;for(let k=0;k<500;k++)for(const x of[600+k,600-k])if([-6,0,6].every(q=>d[(y*W+x+q)*4+3]===255))return[(x+.5)/W,(y+.5)/H]})()`);
    const OLD=['#E0352B','#FF7F11','#FFD000','#8FCB2E','#1F8A4C','#5BBCEB','#1F5FC4','#8B3FB0','#F5779F','#FFC79A','#8A5230','#2E2E33','#E2463B','#86CBEA','#48484D'];
    await openPic(1);await tap('[aria-label="파랑"]');await rub(true,.12);const blue=await js('TUBE.b');await tap('[aria-label="빨강"]');const was=await ink(),n=await js('undo.length');
    assert.equal(await sip(.5,.6),null,'안 칠한 곳은 기다림');await tap('#sip');assert.equal(await js('sip'),false,'다시 누르면 그만');await tap('#sip');await tap('#rub');assert.deepEqual(await js('[sip,erase]'),[false,true]);
    for(const how of['손','펜']){await tap('[aria-label="빨강"]');assert.equal(await sip(...await near(),how),blue);assert.equal(await js('color'),14,'있던 파랑 튜브')}
    assert.deepEqual(await ink(),was);assert.equal(await js('undo.length'),n);
    await put('#E2463B',500);for(let i=0;i<2;i++)assert.equal(await sip(.5,500/896),'#E2463B','첫 판에서 칠한 빨강');await js('shelf.put({mixes:[]});palette();choose(TUBES)');
    // 두 손가락 확대는 색을 집지 않고, 확대한 채로도 누른 자리의 색
    await tap('#sip');const c=await spot(...await near()),a=[c[0]-40,c[1]],b=[c[0]+40,c[1]];await touch('touchStart',a);await touch('touchStart',a,b);for(let i=1;i<6;i++)await touch('touchMove',[a[0]-i*8,a[1]],[b[0]+i*8,b[1]]);await touch('touchEnd',[a[0]-40,a[1]]);await touch('touchEnd');assert.ok(await js('sip&&view.s>1.2'));await tap('#sip');
    await tap('[aria-label="노랑"]');assert.equal(await sip(...await near()),blue,'확대한 채로');
    // 옛 색, 섞은 색, 점, 색 경계
    await go();await openPic(2);let got=[];
    const MIXED=await js(`[{y:1,b:1},{r:1,y:1},{r:1,b:1,w:3},{r:1,y:1,w:8},{r:1.3,y:1,b:.4},{w:1,b:.02},{k:1,w:4}].map(q=>blend(norm(q)))`);
    for(const h of[...OLD,...MIXED])for(const b of[0,3]){await js('paint.clearRect(0,0,W,H)');await put(h,300,b);const spots=await js(`(()=>{const d=paint.getImageData(0,0,W,H).data,r=[];for(let i=0;r.length<12&&i<4e5;i++){const x=80+Math.random()*1000|0,y=275+Math.random()*50|0;if(d[(y*W+x)*4+3]===255)r.push([x+.5,y+.5])}return r.map(p=>hueAt(...p))})()`);got.push(...spots.map(s=>s===h));assert.ok(spots.length===12&&spots.every(s=>s===h),h+' '+b+' '+spots)}
    console.log('   스포이드',got.length+'번 모두 같은 색');
    await js('paint.clearRect(0,0,W,H)');await put('#1F8A4C',300);await put('#FFD000',340);assert.deepEqual(await js('[hueAt(500.5,314.5),hueAt(500.5,326.5)]'),['#1F8A4C','#FFD000'],'경계의 두 쪽');
    // 튜브에도 만든 색에도 없는 색은 만든 색 맨 앞에 들어가고, 칠하면 똑같은 색. 있는 색은 다시 넣지 않는다. 섞은 색이 아니면 레시피도 없다
    await js(`for(const q of[{y:1,b:1},{r:1,y:1},{r:1,b:1}])addMix(norm(q));palette();state()`);await js('paint.clearRect(0,0,W,H)');await put('#5BBCEB',300);assert.equal(await sip(.5,300/896),'#5BBCEB');assert.deepEqual(await js('[mixes.length,color===COLORS.length-1,$("#mine button").getAttribute("aria-pressed"),$("#ratio").innerHTML]'),[4,true,'true','']);
    await js('paint.clearRect(0,0,W,H)');await rub(true,.12);assert.equal(await sip(...await near()),'#5BBCEB','집은 색으로 칠한 자리');assert.equal(await js('mixes.length'),4);
    await js('paint.clearRect(0,0,W,H)');await put(blue,300);await sip(.5,300/896);assert.equal(await js('color'),14,'파랑 튜브');
    await go();assert.equal(await js('COLORS.at(-1)[1]'),'#5BBCEB','앱을 다시 열어도');await openPic(3);
    for(const[w,h,n]of[[1180,820,'넓은'],[1133,670,'낮은'],[390,844,'휴대폰']]){await size(w,h);await tap('#sip');await new Promise(r=>setTimeout(r,200));await shot('스포이드-'+n);await tap('#sip');
      assert.deepEqual(await js(`[...document.querySelectorAll('#tools button')].filter(e=>e.getClientRects().length&&!e.closest('#mine')).map(e=>[e.id,e.getBoundingClientRect()]).filter(([,r])=>r.left<-1||r.top<-1||r.right>innerWidth+1||r.bottom>innerHeight+1).map(v=>v[0])`),[],n)}},
  // 오른손·왼손 배치: 단추가 화면 안에 있고 서로도 종이와도 안 겹치고, 시계 줄에 안 걸린다. 칠하는 동안과 그 뒤 0.3초는 단추가 안 눌린다
  async '그리는 손'(t){const{js,shot,until,size,touch,tap,go,openPic,back,spot,rub,ink,person,cdp}=t,hand=v=>js(`localStorage.setItem('tt.hand',${JSON.stringify(v)})`);
    const me=await js('me');
    const bad=()=>js(`(()=>{const e=[...document.querySelectorAll('#tools button,#tools a,#mine,#ratio,#paper')].filter(e=>e.getClientRects().length&&!e.closest('#mine button')),n=e=>e.getAttribute('aria-label')||e.id,r=e.map(e=>e.getBoundingClientRect()),o=[];
      r.forEach((a,i)=>{if(a.left<-1||a.right>innerWidth+1||a.bottom>innerHeight+1||a.top<(e[i].id==='paper'?0:innerWidth>innerHeight?67:27))o.push(n(e[i])+' 밖 '+[a.left,a.top,a.right,a.bottom].map(Math.round));if(!['paper','ratio'].includes(e[i].id)&&(a.width<34||a.height<38))o.push(n(e[i])+' 작음 '+Math.round(a.width)+'x'+Math.round(a.height));
        r.slice(i+1).forEach((b,k)=>{if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)o.push(n(e[i])+' 겹침 '+n(e[i+1+k]))})});return o})()`);
    for(const open of[true,false]){await js(`shelf.put({mixes:${open}?Object.values(RECIPES).map(r=>norm(r[1])):[norm({y:3,b:1})]})`);for(const[v,right]of[['{"'+me+'":"right"}',true],['{"'+me+'":"left"}',false]]){await hand(v);await size(1180,820);await go();await openPic(1);
      for(const[w,h]of[[1180,820],[1180,734],[1366,1024],[1133,660],[390,844],[820,1180]]){await size(w,h);await wait(120);assert.deepEqual(await bad(),[],[w,h,v,open].join());assert.deepEqual(await js(`(()=>{const m=$('#mine').getBoundingClientRect(),b=$('#mine button').getBoundingClientRect(),r=$('#mine canvas').getBoundingClientRect();return[b.width>=44&&b.height>=44,r.width>=54,m.height>=b.height,m.width>=b.width]})()`),[true,true,true,true],'만든 색이 크고 한 줄은 다 보임 '+[w,h,v]);const wide=w>h;
        // 보이는 동그라미의 지름: 테 없는 물감의 칠한 점으로 잰다
        const big=await js(`['#colors [aria-pressed=false] canvas','#mine [aria-pressed=false] canvas'].map(s=>{const c=$(s),r=c.getBoundingClientRect(),k=Math.min(r.width/c.width,r.height/c.height),d=c.getContext('2d').getImageData(0,c.height/2,c.width,1).data;let n=0;for(let i=3;i<d.length;i+=4)n+=d[i]>250;return Math.round(n*k)})`);assert.ok(big[0]>=(w<400?46:h<700?42:52)&&big[1]>=50,'물감이 큼 '+[w,h,v,big]);if(open)console.log('   물감 지름',w,h,right?'오른손':'왼손',big.join(' '));
        assert.deepEqual(await js(`[$('#colors').getBoundingClientRect().left>innerWidth/2,$('#undo').parentNode.id]`).then(a=>wide?a:a[1]),wide?[right,right?'top':'fix']:'fix');if(wide)assert.ok(await js(`innerHeight-$('#rub').getBoundingClientRect().bottom>=35`),'아래 여백');await shot(`손-${right?'오른':'왼'}-${w}${open?'':'-하나'}`)}}}
    // 값이 없거나 이상하면 오른손. 다른 사람의 값은 안 섞이고, 사람을 바꿔도 이 열쇠는 그대로
    await size(1180,820);for(const v of['left','null','[]','{"다른사람":"left"}','{"'+me+'":"LEFT"}','{'])  {await hand(v);await go();assert.equal(await js('lefty'),false,v)}
    await js(`localStorage.removeItem('tt.hand')`);await go();assert.equal(await js('lefty'),false);
    const two='{"가":"left","나":"right"}';await hand(two);for(const[p,l]of[['가',true],['나',false],['가',true]]){await person(p);await go();assert.equal(await js('lefty'),l,p);assert.equal(await js(`localStorage.getItem('tt.hand')`),two)}
    // 다른 화면의 문도 같은 높이
    await person('나');await go();for(const u of[null,root+'/kids-coloring/mix.html?mock=1']){if(u){await cdp('Page.navigate',{url:u});await until(`location.pathname.endsWith('mix.html')&&$('.tt-home')`)}for(const[w,h]of[[1180,820],[820,1180]]){await size(w,h);await wait(100);assert.ok(await js(`$('.tt-home').getBoundingClientRect().top>=(innerWidth>innerHeight?67:27)`))}}
    // 눌림 막기: 손이나 펜이 칠하는 동안, 뗀 뒤 0.3초. 그동안 닿은 손을 나중에 떼도 안 눌림
    await size(1180,820);await go();await openPic(1);const at=s=>js(`(()=>{const r=$(${JSON.stringify(s)}).getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]})()`),quick=async s=>{const p=await at(s);await touch('touchStart',p);await touch('touchEnd')},now=()=>js('[undo.length,erase,color,location.pathname]');
    await rub(true,.3);const n=await now();await quick('#undo');await quick('#rub');await quick('#mix');await quick('[data-c="12"]');assert.deepEqual(await now(),n,'뗀 바로 뒤');await wait(350);await quick('#undo');assert.equal(await js('undo.length'),n[0]-1,'0.3초 뒤에는 눌림');
    const a=await spot(.3,.3),b=await spot(.4,.3),r=await at('#rub'),d=await at('.tt-home');await touch('touchStart',a);await touch('touchMove',b);await touch('touchStart',b,d);await wait(30);assert.ok(await js(`!!stroke&&!$('#draw').hidden`),'문에 스쳐도 계속 칠해짐');await touch('touchEnd');await wait(350);assert.equal(await js(`location.pathname.includes('kids-coloring')`),true);
    await touch('touchStart',a);await touch('touchMove',b);await touch('touchEnd');await touch('touchStart',r);await wait(400);await touch('touchEnd');assert.equal(await js('erase'),false,'칠하던 때 닿은 손');await wait(50);await quick('#rub');assert.equal(await js('erase'),true)},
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
  // 점 붓은 누구에게나 있다. 흩어진 점이고, 겹칠수록 나중 색으로 쏠림
  async '점 붓'({js,shot,tap,openPic,rub,ink}){await openPic(5);await tap('[data-b="3"]');await tap('[aria-label="노랑"]');await rub(true,.12);const d1=await ink();assert.ok(d1.n>200);assert.equal(d1.cells.length,1);
    // 같은 길은 천천히 그어도 빨리 그어도 덮이는 넓이가 비슷하고, 제자리에 대고 있어도 더 찍히지 않음
    {const cover=k=>js(`(()=>{let sum=0;for(let t=0;t<6;t++){paint.clearRect(0,0,W,H);const r=desk.getBoundingClientRect(),p=$('#paper').getBoundingClientRect(),y=p.y+p.height*.06,x=i=>p.x+p.width*(.1+.5*i/${k}),ev=(t,i)=>desk.dispatchEvent(new PointerEvent(t,{pointerId:9,pointerType:'touch',button:0,width:20,height:20,clientX:x(i),clientY:y}));ev('pointerdown',0);for(let i=1;i<=${k};i++){ev('pointermove',i);ev('pointermove',i)}ev('pointerup',${k});const d=paint.getImageData(0,0,W,H).data;for(let i=3;i<d.length;i+=4)sum+=d[i]>127}paint.clearRect(0,0,W,H);return sum/6})()`);
      const a=await cover(5),b=await cover(200);console.log('   점 붓이 덮은 넓이: 5번에',a|0,'200번에',b|0);assert.ok(Math.abs(a/b-1)<.2,'긋는 빠르기와 상관없음')}
    await rub(true,.12);
    const reds=()=>js(`(()=>{const d=paint.getImageData(0,0,W,H).data;let r=0,n=0;for(let i=0;i<d.length;i+=4)if(d[i+3]>200){n++;if(d[i+1]<120)r++}return r/n})()`);await tap('[aria-label="빨강"]');await rub(true,.12);const r1=await reds();for(let i=0;i<4;i++)await rub(true,.12);const r2=await reds();console.log('   점 붓 빨강',r1.toFixed(2),'→',r2.toFixed(2));assert.ok(r1>.1&&r1<.9&&r2>r1);await shot('점붓');
  },
  // 고르기 → 짜기 → 섞기 → 칠하러 가기
  async '섞는 화면'(t){const{js,shot,until,size,touch,tap,cdp}=t,{lab,mid,fill,stir,on,to,make}=mixing(t),sum=()=>js('dish.sum.map(v=>+v.toFixed(3))');
    await lab({start:true,look:true,over:true});await to('c1');assert.deepEqual(await js(`[state.goal,state.quiz,$('#go').hidden,document.querySelectorAll('.slot').length]`),['c1',false,true,2]);await wait(200);await shot('섞기-처음');
    // 톡 누르면 아주 조금. 누르는 동안만 나오고, 멈춤이 떠 있는 동안에는 안 나온다
    {const p=await mid('#tubes [data-c=y]');await touch('touchStart',p);await touch('touchEnd');await until(`dish.sum[1]>0&&!$('#tubes .out')`);assert.ok((await sum())[1]<.03,'톡 누르면 조금');
      await touch('touchStart',p);await until('dish.sum[1]>.2');await js(`$('.tt-stop').click()`);await until(`$('.tt-veil')`);await wait(100);const a=await sum();await wait(500);assert.deepEqual(await sum(),a,'멈추면 안 나옴');await touch('touchEnd');await tap('.tt-go');await until(`!$('.tt-veil')&&!$('#tubes .out')`)}
    await fill('y',.74);await shot('섞기-짠-뒤');
    // 섞기 전에는 가져갈 수 없고, 고루 섞으면 단추가 나온다. 저절로 넘어가지 않는다
    await fill('r',.24);await stir('false',12);assert.equal(await js(`$('#go').hidden`),true,'덜 섞임');assert.equal((await sum()).reduce((a,v)=>a+v).toFixed(1),'1.0');await stir();assert.deepEqual(await js(`[$('#go').hidden,made.c1,shelf.all.made.c1]`),[false,1,1]);await wait(200);await shot('섞기-다-됨');
    await tap('#look');assert.deepEqual(await js(`[...document.querySelectorAll('#amount>div')].map(e=>e.dataset.c)`),['r','y']);await wait(100);await shot('섞은-양-보기');
    // 더 짜면 다시 섞어야 가져간다. 덜어내기는 물감을 줄인다
    await fill('y',.85);assert.equal(await js(`$('#go').hidden`),true);{const a=(await sum())[1];await tap('#spoon');await touch('touchStart',await on(-.3,0));await wait(500);await touch('touchEnd');assert.ok((await sum())[1]<a)}
    // 손에 묻은 채 접시 밖으로 나가도 이어 섞이고, 레시피에 없는 물감을 넣어도 멈추지 않는다
    await fill('k',.4);await stir();assert.equal(await js('needs().every(Number.isFinite)'),true);
  },
  // 접시를 비우거나 나갈 때 만든 색에 남는 것
  async '만든 색 남기기'(t){const{js,until,tap}=t,{lab,fill,stir,to,make}=mixing(t),sum=()=>js('dish.sum.map(v=>+v.toFixed(3))');
    await lab({start:true,look:true,over:true});await to('c1');await fill('y',.3);await fill('b',.4);await stir();
    // 만들 색과 다르게 나온 접시를 비우면 안 남고, 만들 색이 된 접시는 남는다
    const n=await js('shelf.all.mixes.length');await tap('#fresh');assert.deepEqual(await sum(),[0,0,0,0,0]);assert.equal(await js('shelf.all.mixes.length'),n);await make('c1');await tap('#fresh');assert.equal(await js('shelf.all.mixes.length'),n+1);
    // 살짝 다르게 다시 만든 같은 색은 두 개가 되지 않는다
    await make('c1');await tap('#out');await until(`!$('#pick').hidden`);assert.equal(await js('shelf.all.mixes.length'),n+1);
    // 다른 색이 됐어도 틀렸다고 하지 않고, 원하면 가져간다
    await to('c10');await fill('y',.3);await fill('b',.8);await stir();assert.equal(await js('!!made.c10'),false);assert.equal(await js(`$('#go').hidden||$('#say').textContent`),'');const q=await js('blend(mixNow())');await tap('#go');await until(`location.pathname.endsWith('/kids-coloring/')&&typeof items==='object'&&ready&&!$('#pick').hidden`);assert.deepEqual(await js('[COLORS[color][1],location.search]'),[q,'?mock=1'],'그 색을 들고 그림 고르기로');
  },
  // 크기마다: 단추가 화면 안에 있고 서로 겹치지 않는다
  async '섞는 화면 크기'(t){const{js,shot,size,until,touch,tap}=t,{lab,mid,on,watch,seen}=mixing(t);
    const bad=()=>js(`(()=>{const e=[...document.querySelectorAll('#bar button,#bar a,#tubes button,#tools button,#look,#sir,#go,#two,#work,#pair figcaption,#say,#ask button,.dab,#free')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'),R=e.map(e=>e.getBoundingClientRect()),n=e=>e.id||e.ariaLabel||e.textContent,o=[];R.forEach((a,i)=>{if(a.left<-1||a.top<20||a.right>innerWidth+1||a.bottom>innerHeight+1)o.push(n(e[i])+' 밖');R.forEach((b,j)=>{const x=Math.min(a.right,b.right)-Math.max(a.left,b.left),y=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);if(j>i&&x>2&&y>2&&!(e[i].className==='dab'&&e[j].className==='dab'&&Math.hypot(a.x+a.width/2-b.x-b.width/2,a.y+a.height/2-b.y-b.height/2)>(a.width+b.width)/2+4))o.push(n(e[i])+' × '+n(e[j]))})});return o})()`);
    for(const[w,h]of[[1180,820],[1180,734],[1133,660],[1024,768],[1366,1024],[820,1180],[1024,1366],[390,844],[844,390]]){await size(w,h);await lab();await js('fan=1;draw()');await wait(400);await shot(`색모음-${w}x${h}`);assert.deepEqual(await bad(),[],`색 모음 ${w}x${h}`);
      await js(`void start('c9');put(1,.25);put(2,.76);quick()`);await wait(200);await shot(`섞기-${w}x${h}`);assert.deepEqual(await bad(),[],`섞기 ${w}x${h}`);
      await js(`made.c2=1;void start('c2')`);await wait(200);assert.deepEqual(await bad(),[],`레시피 묻기 ${w}x${h}`);await shot(`묻기-${w}x${h}`);
      for(const o of[{},{start:true}]){await js(`shelf.put({made:{},mixes:[]})`);await lab(o,'&at=[1,0,1,13]');await until(`$('#work img').complete`);if(o.start)await js('put(0,.2);quick()');await wait(200);assert.deepEqual(await bad(),[],`칠하다 온 접시 ${w}x${h}`);await shot(`칠하다-온-접시-${w}x${h}${o.start?'-섞음':''}`);
        assert.deepEqual(await js(`[$('#say').scrollWidth<=$('#say').clientWidth,$('#sir').getBoundingClientRect().height>=40,$('#work').getBoundingClientRect().width>=120]`),[true,true,true]);
        if(o.start)assert.ok(await js(`(()=>{const r=$('#go').getBoundingClientRect(),x=r.x+r.width/2;return[r.bottom-1,r.bottom-63].every(y=>document.elementFromPoint(x,y)?.id==='go')})()`),'가져가는 단추 높이 64')}}
    // 튜브는 집어서 짜고 돌아갈 때까지, 숟가락과 동그라미는 움직이는 동안 늘 접시 앞에 있다
    const front=(n,what)=>{assert.ok(n[0]>5,what+' 접시 위에 온 적이 있음 '+n);assert.equal(n[1],0,what+' 접시 뒤로 감 '+n)};
    for(const[k,w,h]of[['가로',1180,820],['세로',820,1180],['휴대폰',390,844],['눕힌-휴대폰',844,390]]){await size(w,h);await lab();await js(`void start(null)`);await wait(200);
      for(const c of'rybwk'){const p=await mid(`#tubes [data-c=${c}]`);await watch(`#tubes [data-c=${c}]`);await touch('touchStart',p);await until(`dish.sum[K.indexOf('${c}')]>.12`);await shot(`짜는-중-${k}-${c}`);await touch('touchEnd');await until(`!$('#tubes .out')`);await wait(650);const n=await seen();front(n,k+' 튜브 '+c);assert.ok(n[2]>2,k+' 튜브 '+c+' 돌아갈 때도 잼 '+n)}
      // 떼자마자 튜브가 아직 접시 위에 있을 때 그 자리를 문질러도 접시가 받는다
      {const was=await js('dish.sum[0]');await js(`$('#tubes [data-c=r]').addEventListener('pointerup',()=>requestAnimationFrame(()=>requestAnimationFrame(()=>{const r=$('#tubes [data-c=r] span').getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,d=cv.getBoundingClientRect();window.under=[Math.hypot(x-d.x-d.width/2,y-d.y-d.height/2)<d.width/2,!!document.elementFromPoint(x,y).closest('#dish')]})),{once:true})`);
        await touch('touchStart',await mid('#tubes [data-c=r]'));await until(`dish.sum[0]>${was}+.05`);await touch('touchEnd');await until('window.under');assert.deepEqual(await js('under'),[true,true],k+' 돌아가는 튜브가 손을 가로채지 않음');await until(`!$('#tubes .out')`);await wait(650)}
      await tap('#spoon');await watch('#ladle');await touch('touchStart',await on(-.1,0));await touch('touchMove',await on(-.2,.1));await wait(300);await shot(`덜어내는-중-${k}`);await touch('touchEnd');front(await seen(),k+' 숟가락');
      await tap('#rub');await watch('#ball','#paint,#tracks,#ends');await touch('touchStart',await on(-.2,0));for(let i=0;i<8;i++){await touch('touchMove',await on(-.2+i*.03,.1));await wait(30)}await shot(`섞는-중-${k}`);await touch('touchEnd');front(await seen(),k+' 동그라미')}
  },
  async '색 모음'(t){const{js,shot,until,tap,size}=t,{lab,fill,stir,to,make,paint}=mixing(t);
    await lab();assert.deepEqual(await js(`[document.querySelectorAll('#wheel .dab').length,document.querySelectorAll('#extra .dab').length,Object.keys(RECIPES).length]`),[12,4,49],'열두 색, 따로 남긴 넷, 서른아홉과 넷, 연습장의 여섯');
    // 열두 색을 하나씩 펼치면 만들 색 서른아홉이 모두 나온다
    const seen=new Set;for(let i=1;i<=12;i++){await tap(`#wheel>.dab:nth-child(${i})`);const l=await js(`[...document.querySelectorAll('#fan .dab')].map(b=>b.dataset.id)`);assert.equal(l.length,i%4===1?3:4);l.forEach(v=>seen.add(v))}assert.equal(seen.size,39);await wait(400);await shot('색모음-펼침');
    assert.equal(await js(`document.querySelectorAll('.bars').length`),0,'안 만든 색에는 레시피가 없음');
    await to('w4');await make('w4');await tap('#out');await until(`!$('#pick').hidden`);assert.equal(await js(`document.querySelectorAll('#fan [data-id=w4] .bars i').length`),2,'만든 색에는 레시피가 붙음');
    // 열두 색에도 붙는다. 다 만들어도 막대가 제 색에 걸치고, 다른 색과는 떨어지고, 서로 겹치지 않는다
    const clash=()=>js(`(()=>{const R=e=>e.getBoundingClientRect(),B=[...document.querySelectorAll('#pick .bars')],D=[...document.querySelectorAll('#pick .dab,#free')],o=[];for(const b of B){const a=R(b),p=R(b.parentNode);if(Math.hypot((a.left+a.right-p.left-p.right)/2,(a.top+a.bottom-p.top-p.bottom)/2)>p.width*.56)o.push('제 색에서 떨어짐 '+b.parentNode.ariaLabel);if(a.left<0||a.right>innerWidth||a.bottom>innerHeight||a.height<9)o.push('밖이나 작음 '+b.parentNode.ariaLabel);for(const e of[...D,...B])if(e!==b&&e!==b.parentNode){const c=R(e),x=(a.left+a.right)/2-(c.left+c.right)/2,y=(a.top+a.bottom)/2-(c.top+c.bottom)/2;if(e.className==='dab'?Math.hypot(Math.max(0,Math.abs(x)-a.width/2),Math.max(0,Math.abs(y)-a.height/2))<c.width/2+8:Math.abs(x)<(a.width+c.width)/2&&Math.abs(y)<(a.height+c.height)/2)o.push(b.parentNode.ariaLabel+' × '+(e.ariaLabel||e.id||e.parentNode.ariaLabel))}}return o})()`);
    await js(`for(const id in RECIPES)made[id]=1;draw()`);assert.equal(await js(`document.querySelectorAll('#wheel>.dab>.bars').length`),9,'물감 그대로인 셋에는 없음');
    for(const[w,h]of[[1180,820],[1133,660],[820,1180],[390,844],[844,390]]){await size(w,h);for(const i of[0,1,2,4]){await js(`fan=${i};draw()`);await wait(380);assert.deepEqual(await clash(),[],w+' '+i);if(i===1)await shot('색모음-만든색-'+w)}}
    await js(`for(const id in RECIPES)if(!'w4 c1 c2 c6 k6 brown'.split(' ').includes(id))delete made[id];fan=6;draw()`);for(const[k,w,h]of[['iPad',1180,820],['휴대폰',390,844]]){await size(w,h);for(const m6 of[0,1]){await js(`made.c6=1;${m6?'made.m0=1':'delete made.m0'};fan=6;draw()`);await wait(400);assert.deepEqual(await clash(),[]);await shot('막대-'+k+(m6?'-둘다':'-보라만'))}}await js('delete made.m0;draw()');await size(1180,820);await wait(400);await shot('색모음-몇개');await size(390,844);await wait(300);await shot('색모음-몇개-390');await size(1180,820);await js(`for(const id in made)if(id!=='w4')delete made[id];fan=4;draw()`);await wait(400);
    // 만들어 본 색은 레시피를 볼지 고른다. 레시피 없이는 자리와 양이 안 보이고, 다 섞은 뒤에 견줘 본다
    await to('w4');await until(`document.querySelectorAll('#ask button').length===2`);await paint();assert.equal(await js(`document.querySelectorAll('.slot').length`),0,'고르기 전에 레시피가 보이면 안 됨');await shot('색모음-레시피-없이');await tap('#ask button:nth-child(1)');await until(`$('#say').textContent===''`);await paint();assert.deepEqual(await js(`[document.querySelectorAll('.slot').length,getComputedStyle($('#look')).visibility]`),[0,'hidden']);
    await make('w4');await paint();assert.equal(await js(`getComputedStyle($('#look')).visibility`),'visible');assert.equal(await js('made.w4'),2);await tap('#out');
    await to('w4');await until(`document.querySelectorAll('#ask button').length===2`);await tap('#ask button:nth-child(2)');await until(`$('#say').textContent===''`);await paint();assert.equal(await js(`document.querySelectorAll('.slot').length`),2);await tap('#out');
    // 내 마음대로: 만들 색 없이 섞고, 쓴 비율이 레시피로 남는다
    await tap('#free');await until(`!$('#stage').hidden`);await wait(200);await fill('r',.3);await fill('w',.6);await fill('b',.1);await stir();await tap('#look');await wait(150);await shot('내-마음대로');assert.deepEqual(await js(`[$('#go').hidden,$('#pair span').hidden,$('#amount u').hidden,document.querySelectorAll('#amount>div').length]`),[false,true,true,3]);
    await tap('#go');await until(`location.pathname.endsWith('/kids-coloring/')&&typeof items==='object'&&ready&&!$('#pick').hidden`);const q=await js('mixes.at(-1)');assert.ok(Math.abs(q.r-.3)<.05&&Math.abs(q.w-.6)<.05&&!q.y,JSON.stringify(q));
    assert.ok(!/쉬움|쉬워|어려|난이도|도전|성장|살색|틀렸/.test(await js(`Promise.all(['mix.html','book.js','lesson.js','mixing.js','colors.js','mix.js','index.html','paint.js'].map(f=>fetch(f).then(r=>r.text()))).then(l=>l.join(' ').replace(/\\/\\/.*/g,''))`)),'쓰지 않는 말');
  },
  // 처음 한 번: 시범과 네 차례를 끝까지. 시범의 건너뛰기는 시범만, 네 차례의 건너뛰기는 네 차례만
  async '튜토리얼'(t){const{js,shot,until,touch,tap,go,person}=t,{lab,loaded,fill,squeeze,stir,watch,seen}=mixing(t),long=s=>until(s).catch(()=>until(s)),said=s=>long(`$('#say').textContent==='${s}'`),
      next=async s=>{await said(s);await until(`$('#teach').classList.contains('next')&&performance.now()-openAt>420`);await touch('touchStart',[600,400]);await touch('touchEnd')};
    const first=async()=>{await lab(null,'');await tap('.one[data-id=c10]')};await person('가');await go();await first();await until(`now==='s1'`);await said('같이 초록을 만들어 보자.');await wait(700);assert.equal(await js(`$('#say').textContent`),'같이 초록을 만들어 보자.','눌러야 넘어감');await shot('튜토리얼-처음');
    await next('같이 초록을 만들어 보자.');await said('꾹 누르고 있으면 물감이 나와.');const front=async what=>{const n=await seen();assert.ok(n[0]>5&&!n[1],what+' 접시 앞 '+n)};await watch('#tubes [data-c=y]');await next('꾹 누르고 있으면 물감이 나와.');await until('dish.sum[1]>.1');await shot('튜토리얼-짜기-시범');await until('dish.sum[1]>.3');await front('시범 튜브');
    await js(`$('.tt-stop').click()`);await until(`$('.tt-veil')`);await wait(100);const v=await js('dish.sum[1]');await wait(500);assert.equal(await js('dish.sum[1]'),v,'멈추면 시범도 멈춤');await tap('.tt-go');
    await next('줄 끝에 닿으면 손을 떼는 거야.');await said('노랑을 꾹 눌러 봐.');assert.equal(await js('dish.sum[1]'),0,'빈 접시에서 내 차례');await wait(400);await shot('튜토리얼-네차례');
    await fill('y',.2);await said('노랑을 줄 끝까지 더 짜 봐.');await squeeze('y',`$('#say').textContent.includes('이제 손을 떼')`);await said('이번에는 파랑이야.');await squeeze('b',`$('#say').textContent.includes('이제 손을 떼')`);await next('잘 짰어!');
    await next('이제 문질러서 섞는 거야.');await until('touch');await watch('#hand');await wait(1500);await shot('튜토리얼-섞기-시범');await front('시범 손');await next('문지른 자리만 섞여.');await said('문질러 섞기를 눌러 봐.');await tap('#rub');await said('노랑과 파랑을 문질러 봐.');
    await stir(`$('#say').textContent==='초록이 됐어! 이제 손을 떼.'`);await next('네가 초록을 만들었어!');await until(`document.querySelectorAll('#ask button').length===1`);await wait(150);await shot('튜토리얼-고르기');assert.equal(await js('shelf.all.made.c10'),1);
    await tap('#ask button');await until(`!$('#color').hidden`);assert.deepEqual(await js('[shelf.all.mixes.length,shelf.all.once.start]'),[1,true],'만든 초록을 들고 감');
    // 사람마다 처음 한 번
    await first();assert.equal(await js(`$('#color').hidden`),false,'두 번째에는 안 나옴');await person('나');await first();await until(`now==='s1'`);assert.deepEqual(await js('[made,once]'),[{},{}],'다른 사람의 기록은 안 섞임');
    await tap('#skip');await until(`now==='t1'`);await tap('#skip');await until(`now==='s2'`);await tap('#skip');await until(`now==='t2'`);await tap('#skip');await until(`now==='end'&&document.querySelectorAll('#ask button').length===1`);assert.equal(await js('!!made.c10'),false,'건너뛴 것은 만든 것이 아님');await tap('#ask button');await until(`!$('#color').hidden`);await lab(null);
    // 선생님을 누르면 다시 보고, 하던 접시는 그대로 돌아온다
    await js(`void start('c2')`);await fill('r',.3);const was=await js('JSON.stringify(dish.sum)');await tap('#sir');await until(`document.querySelectorAll('#ask button').length===3`);await tap('#ask button:nth-child(2)');await until(`$('#stage').classList.contains('demo')`);await tap('#skip');await until(`!$('#stage').classList.contains('lesson')`);assert.deepEqual(await js('[JSON.stringify(dish.sum),state.goal]'),[was,'c2']);
    // 처음 많이 짰을 때 한 번, 두 번째로 다 섞었을 때 한 번
    await fill('r',.75);await next('많이 나왔네. 덜어내거나, 다른 물감을 더 짜면 돼.');await until(`ringed?.id==='spoon'`);await tap('#fresh');
    for(const id of['c2','w0']){await js(`void start('${id}')`);await js(`for(const[c,q]of Object.entries(norm(RECIPES['${id}'][1])))if(q)put(K.indexOf(c),q)`);await stir()}await next('섞은 양을 보면 레시피와 견줄 수 있어.');await until(`ringed?.id==='look'`);
    await lab(null);assert.deepEqual(await js('[once.over,once.look,made.c2,made.w0]'),[true,true,1,1],'다시 열어도 기억함');
  },
  // 연습장: 열 색을 차례로 섞고, 그 색으로 그림을 칠해 남긴다. 껐다 켜도 그대로
  async '연습장'(t){const{js,shot,until,tap,touch,person,go}=t,{lab,stir,squeeze,make}=mixing(t),book=()=>lab(null,''),said=s=>until(`$('#say').textContent==='${s}'`),one=id=>`.one[data-id=${id}]`;
    // 굵은 붓으로 그림을 좌우로 훑는다. to까지만 훑을 수도 있다
    const color=async(to=1,stop=true)=>{const r=await js(`(r=>[r.x,r.y,r.width,r.height])($('#page').getBoundingClientRect())`),p=(x,y)=>[r[0]+r[2]*x,r[1]+r[3]*y];for(let y=.05;y<to;y+=.035){await touch('touchStart',p(.03,y));for(let x=.1;x<1;x+=.08)await touch('touchMove',p(x,y));await touch('touchEnd');if(stop&&await js(`!$('#keep').hidden`))break}};
    const keep=async id=>{await until(`!$('#keep').hidden&&!$('#keep').getAnimations().some(a=>a.playState==='running')`);await tap('#keep');await until(`!$('#book').hidden&&!$('.fly')`);assert.equal(await js(`BOOK.works['${id}'].done`),true)};
    await person('가');await go();await book();assert.deepEqual(await js(`[document.querySelectorAll('.one').length,document.querySelectorAll('.next').length,$('.next').dataset.id]`),[10,1,'c10']);await until(`[...document.images].every(i=>i.complete)`);await wait(300);await shot('연습장-처음');
    const ids=await js('BOOK10');for(const[i,id]of ids.entries()){assert.equal(await js(`$('.next').dataset.id`),id);await tap(one(id));
      if(id==='c10'){await until(`now==='s1'`);await tap('#skip');await until(`now==='t1'`);await said('노랑을 꾹 눌러 봐.');await squeeze('y',`$('#say').textContent.includes('이제 손을 떼')`);await said('이번에는 파랑이야.');await squeeze('b',`$('#say').textContent.includes('이제 손을 떼')`);await said('잘 짰어!');await until(`performance.now()-openAt>420`);await touch('touchStart',[600,400]);await touch('touchEnd');await until(`now==='s2'`);await tap('#skip');await said('문질러 섞기를 눌러 봐.');await tap('#rub');await stir(`$('#say').textContent==='초록이 됐어! 이제 손을 떼.'`);await said('네가 초록을 만들었어!');await until(`performance.now()-openAt>420`);await touch('touchStart',[600,400]);await touch('touchEnd');await said('네가 만든 초록으로 나뭇잎을 칠해 봐.');await until(`document.querySelectorAll('#ask button').length===1`);await wait(150);await shot('연습장-초록-다-됨');await tap('#ask button')}
      else{await until(`!$('#stage').hidden`);assert.equal(await js('state.goal'),id);
        if(id==='c2'){await said('노랑과 빨강을 같은 양만큼 짜 봐.');await wait(200);await shot('연습장-주황-짜기');assert.equal(await js(`$('#stage').classList.contains('demo')||!$('#ring').hidden`),false,'말로만')}
        else{await wait(300);assert.equal(await js(`$('#say').textContent`),'','혼자 '+id)}
        const q=await js(`Object.entries(norm(RECIPES['${id}'][1])).filter(e=>e[1])`);for(const[c,v]of q){await squeeze(c,`dish.sum[K.indexOf('${c}')]>=${v*.97}`);if(id==='c2'&&c===q[0][0])await said('노랑과 빨강을 같은 양만큼 짜 봐.')}
        if(id==='c2'){await said('이제 문질러 봐.');await wait(200);await shot('연습장-주황-문지르기')}if(id==='c6'){await stir('false',90);await wait(200);await shot('연습장-보라-섞기')}
        await stir();if(await js(`$('#stage').classList.contains('lesson')||$('#teach').classList.contains('next')`)){await until(`performance.now()-openAt>420`);await touch('touchStart',[600,400]);await touch('touchEnd');await until(`idle()`)}
        assert.equal(await js(`!!made['${id}']`),true,'만든 색 '+id);if(id==='c2'){await said('네가 만든 주황으로 귤을 칠해 봐.');await wait(200);await shot('연습장-주황-다-됨')}await until(`!$('#go').hidden`);await tap('#go')}
      await until(`!$('#color').hidden`);assert.equal(await js(`$('#keep').hidden`),true);const n=await js('shelf.all.mixes.length');assert.equal(n,i+1,'만든 색 칸에도 '+id);
      if(id==='c2'){ // 칠하다 나가도 이어서 칠한다
        await color(.4,false);await shot('연습장-칠하는-중');const s=await js('JSON.stringify(BOOK.now)');await book();assert.equal(await js(`JSON.stringify(BOOK.works.c2)`),s,'칠하던 그림');await tap(one(id));await until(`!$('#color').hidden`)}
      await color();if(id==='c10'){await until(`!$('#keep').hidden`);await wait(500);await shot('연습장-남기기');const k=await js('BOOK.now.s.length');await tap('#undo');assert.equal(await js('BOOK.now.s.length'),k-1);await tap('#wipe');await color(.1,false);await tap('[data-b="2"]')}
      if(await js(`$('#keep').hidden`))await color();await keep(id);if(i===3)await shot('연습장-네-장')}
    await wait(200);await shot('연습장-다-칠함');assert.equal(await js(`document.querySelectorAll('.next').length`),0);
    const all=await js('JSON.stringify(BOOK10.map(id=>BOOK.works[id]))');await book();assert.equal(await js('JSON.stringify(BOOK10.map(id=>BOOK.works[id]))'),all,'껐다 켜도');assert.equal(await js(`document.querySelectorAll('.one .bars').length`),10);
    // 다시 하면 레시피를 볼지 묻는다. 새로 남기기 전에는 앞의 그림이 그대로 있다
    await tap(one('c6'));await until(`document.querySelectorAll('#ask button').length===2`);assert.equal(await js(`$('#say').textContent`),'이번엔 레시피 없이 해 볼래?');await tap('#ask button:nth-child(2)');await until(`$('#say').textContent===''`);await make('c6');await tap('#go');await until(`!$('#color').hidden`);await tap('#out');await until(`!$('#book').hidden`);assert.equal(await js('JSON.stringify(BOOK10.map(id=>BOOK.works[id]))'),all,'안 칠하고 나오면 앞의 그림');
    await js(`BOOK.doing={id:'c6',name:'보라',what:'포도',area:AREAS.c6};BOOK.paper(norm({r:1,b:1}))`);await color(.2,false);const u=await js('BOOK.now.s.length');assert.ok(u);for(let i=0;i<u;i++)await tap('#undo');await tap('#out');await book();assert.equal(await js('JSON.stringify(BOOK10.map(id=>BOOK.works[id]))'),all,'다 되돌리면 앞의 그림');
    // 모든 색 보기. 다른 사람의 연습장은 비어 있고, 작품 그림은 건드리지 않는다
    await tap('#all');await until(`!$('#pick').hidden`);assert.equal(await js(`document.querySelectorAll('#wheel>.dab').length`),12);await tap('#out');await until(`!$('#book').hidden`);await tap('#out');await until(`location.pathname.endsWith('/kids-coloring/')&&typeof items==='object'&&ready`);assert.deepEqual(await js('[items.length,mixes.length,$("#first").hidden]'),[0,10,false]);
    await person('나');await book();assert.deepEqual(await js('[Object.keys(BOOK.works).length,$(".next").dataset.id]'),[0,'c10']);await person('가');await book();assert.equal(await js('Object.keys(BOOK.works).length'),10);
  },
  // 크기와 손마다: 단추가 화면 안에 있고 서로도 그림과도 겹치지 않는다
  async '연습장 크기'(t){const{js,shot,size,until}=t,{lab}=mixing(t),me=await js('me'),
      bad=()=>js(`(()=>{const e=[...document.querySelectorAll('#bar button,#bar a,#all,#page,#kit button,#mineone,#undo,#keep,.one>div')].filter(e=>e.getClientRects().length),R=e.map(e=>e.getBoundingClientRect()),n=e=>e.id||e.ariaLabel||e.parentNode.dataset.id||e.className,o=[];R.forEach((a,i)=>{if(a.left<-1||a.top<0||a.right>innerWidth+1||a.bottom>innerHeight+1)o.push(n(e[i])+' 밖');if(e[i].tagName==='BUTTON'&&(a.width<44||a.height<40))o.push(n(e[i])+' 작음 '+[a.width,a.height].map(Math.round));R.forEach((b,j)=>{const x=Math.min(a.right,b.right)-Math.max(a.left,b.left),y=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);if(j>i&&x>2&&y>2)o.push(n(e[i])+' × '+n(e[j]))})});return o})()`);
    const wrong=[];for(const hand of['right','left']){await js(`localStorage.setItem('tt.hand','{"${me}":"${hand}"}')`);for(const[w,h]of[[1180,820],[1180,734],[1133,660],[1024,768],[1366,1024],[820,1180],[1024,1366],[390,844],[844,390]]){await size(w,h);await lab(undefined,'');await until(`[...document.images].every(i=>i.complete)`);await wait(300);const at=`${w}x${h} ${hand}`;for(const b of await bad())wrong.push(`연습장 ${at}: ${b}`);if(hand==='right')await shot(`연습장-${w}x${h}`);
      await js(`BOOK.doing={id:'pp',name:'분홍',what:'벚꽃',area:AREAS.pp};BOOK.paper(norm({r:1,w:2}));$('#keep').hidden=false`);await until(`[...document.images].every(i=>i.complete)`);await wait(500);for(const b of await bad())wrong.push(`칠하기 ${at}: ${b}`);await shot(`연습장칠하기-${w}x${h}-${hand}`)}}
    assert.deepEqual(wrong,[]);
  },
  // 칠하다가 섞기: 고른 색이 놓인 접시가 바로 열리고, 새 색을 들고 칠하던 자리로 돌아온다
  async '그리며 섞기'(t){const{js,shot,until,touch,tap,go,openPic,openMine,back,rested,rub,person}=t,{lab,loaded,mid,fill,stir}=mixing(t),home=()=>until(`location.pathname.endsWith('/kids-coloring/')&&typeof items==='object'&&ready&&cells&&!$('#draw').hidden`),
      sum=()=>js('dish.sum.map(v=>+v.toFixed(3))'),twice=async(a,b=a,gap=120)=>{for(const s of[a,b]){const p=await mid(s);await touch('touchStart',p);await touch('touchEnd');await new Promise(r=>setTimeout(r,gap))}},here=()=>js(`location.pathname.endsWith('/kids-coloring/')&&!document.body.inert`),
      dishOnly=async()=>assert.deepEqual(await js(`[$('#stage').hidden,$('#pick').hidden,$('#book').hidden,stage.classList.contains('lesson'),now,state.goal,document.querySelectorAll('.slot').length,...['#pair','#look','#sum'].map(s=>$(s).getClientRects().length),$('#ask').children.length,$('#go').hidden]`),[false,true,true,false,'',null,0,0,0,0,0,true],'접시만'),
      inked=()=>until(`(()=>{const d=$('#work canvas').getContext('2d').getImageData(0,0,1200,896).data;let n=0;for(let i=3;i<d.length;i+=4)n+=d[i]>99;return $('#work').getClientRects().length&&n>500})()`);
    // 한 번도 안 섞어 본 사람: 시범 없이 접시. 말 한마디는 첫 누름을 막지 않고, 연습장의 시범은 그대로 남아 있다
    await person('가');await go();await openPic(1);await tap('[aria-label="파랑"]');await rub(true,.3);await tap('#mix');await loaded();await dishOnly();assert.deepEqual(await sum(),[0,0,.3,0,0],'파랑이 짜여 있음');await inked();
    assert.equal(await js(`$('#say').textContent`),'물감을 더 짜서 문질러 봐.');await shot('그리며-처음');assert.equal(await js(`stage.classList.contains('shut')`),false,'말이 떠 있어도 막지 않음');
    await fill('y',.3);assert.equal(await js(`$('#say').textContent`),'','첫 누름이 바로 짜고, 말은 사라짐');assert.equal(await js(`$('#go').hidden`),true,'섞기 전');await stir();await shot('그리며-섞음');const c=await js('blend(mixNow())');await tap('#go');await home();
    assert.deepEqual(await js('[COLORS[color][1],mixes.length,item.pic,undo.length,location.search,JSON.stringify(shelf.all.once)]'),[c,1,0,1,'?mock=1','{}'],'새 색을 고른 채 칠하던 그림으로');
    await rub(true,.8);assert.equal(await js(`hueAt(...(()=>{const d=paint.getImageData(0,0,W,H).data;for(let y=H-1;y>H*.6;y--)for(let x=200;x<900;x++)if(d[(y*W+x)*4+3]===255&&d[((y-6)*W+x)*4+3]===255)return[x+.5,y-2.5]})())`),c,'그 색으로 칠해짐');await shot('그리며-돌아옴');
    // 만든 색으로: 섞인 채 놓이고, 그대로 나오면 아무것도 바뀌지 않는다. 조금만 문질러도 새 색이 되지 않는다
    await tap('#mix');await loaded();await dishOnly();assert.equal(await js(`$('#say').textContent`),'','섞어 본 사람에게는 말도 없음');assert.ok(await js('alike(mixNow(),TRIP.q)&&state.mixed'),'만든 색이 섞인 채');await shot('그리며-만든색');await stir('false',20);await tap('#out');await home();await tap('#mix');await loaded();for(const k of'wk'){await fill(k,.3);assert.ok(await js(`(()=>{const i=K.indexOf('${k}'),l=lanes[i];return Math.abs(l.y)>.5&&CELLS.every(c=>!(dish.t[c]-dish.a[c*5+i]>.3&&dish.a[c*5+i]>.3))})()`),'놓인 색을 덮지 않고 옆에 짬 '+k)}await shot('그리며-옆에-짬');await tap('#out');await home();assert.deepEqual(await js('[COLORS[color][1],mixes.length]'),[c,1]);
    // 두 번 누르기: 누른 그 색으로. 다른 색을 빨리 바꾸는 것, 천천히 두 번, 칠한 바로 뒤는 두 번 누르기가 아니다
    const A='[aria-label="빨강"]',B='[aria-label="노랑"]';await new Promise(r=>setTimeout(r,400));await twice(A,B);await twice(A,B);assert.equal(await here(),true,'빨리 바꾸기');assert.equal(await js('color'),13);await new Promise(r=>setTimeout(r,450));await twice(A,A,520);assert.equal(await here(),true,'천천히 두 번');
    await new Promise(r=>setTimeout(r,450));await rub(true,.7);await twice(B,B,60);assert.deepEqual([await here(),await js('color')],[true,12],'칠한 바로 뒤');await new Promise(r=>setTimeout(r,450));
    await twice(B);await loaded();await dishOnly();assert.deepEqual(await sum(),[0,.3,0,0,0],'두 번 누른 노랑');await tap('#out');await home();assert.equal(await js('color'),13);
    await new Promise(r=>setTimeout(r,400));await twice('#mine button');await loaded();assert.ok(await js('alike(mixNow(),TRIP.q)'),'두 번 누른 만든 색');
    // 새 접시는 비우고, 선생님을 누르면 시범을 보고 하던 접시로 돌아온다
    await tap('#fresh');assert.deepEqual(await sum(),[0,0,0,0,0]);await fill('r',.2);const r=await sum();await tap('#sir');await until(`document.querySelectorAll('#ask button').length===3`);await tap('#ask button:nth-child(1)');await until(`stage.classList.contains('demo')`);await tap('#skip');await until(`!stage.classList.contains('lesson')`);assert.deepEqual([await sum(),await js('state.goal')],[r,null]);await tap('#out');await home();
    // 다 섞은 색을 두고 뒤로: 색은 남고, 골라져 있던 색은 그대로. 이미 있는 색과 같아 자리가 바뀌어도 마찬가지
    await js(`shelf.put({mixes:[{r:1,w:1},{y:1,b:1},{r:1,y:1}].map(norm)});palette();choose(PAN+1)`);const mid2=await js('COLORS[color][1]');for(const way of['#out','#fresh'])  {await tap('#mix');await loaded();await js(`fresh();put(0,.4);put(3,.4)`);await stir();assert.equal(await js('state.ready'),true);await tap(way);if(way==='#fresh')await tap('#out');await home();assert.deepEqual(await js('[COLORS[color][1],mixes.length]'),[mid2,3],way)}
    // 스포이드로 집은 색은 가장 가까운 양으로. 쉬던 그림도 옆에 보인다
    await js(`addMix({...find('#5BBCEB'),hex:'#5BBCEB'});palette();choose(COLORS.length-1)`);await back();await rested();await openMine(1,1);await tap('#mine button');await tap('#mix');await loaded();await inked();assert.ok(await js(`apart(blend(mixNow()),blend(find('#5BBCEB')))<3&&state.mixed`));await tap('#out');await home();assert.equal(await js('COLORS[color][1]'),'#5BBCEB');
    // 이상한 주소로 열어도 빈 접시, 그림 저장은 건드리지 않는다
    for(const at of['x','[99]','[12]','[1,77,1,99]','{}','null','[0,"a"]']){await lab({start:true},'&at='+encodeURIComponent(at));await dishOnly();assert.deepEqual(await sum(),[0,0,0,0,0],at)}await go();assert.equal(await js('items.length'),1)},
  // 칠하다가 섞으러 갔다 오면 그림, 확대, 붓이 그대로이고 만든 색을 들고 있다
  async '섞고 돌아오기'(t){const{js,shot,until,size,touch,tap,go,openPic,back,rested,spot,rub,ink}=t,{loaded,fill,stir}=mixing(t),home=()=>until(`location.pathname.endsWith('/kids-coloring/')&&typeof items==='object'&&ready&&cells&&!$('#draw').hidden`);
    await js(`shelf.put({once:{start:true,over:true}})`);await openPic(4);await tap('[data-b="0"]');await tap('[aria-label="빨강"]');await rub(true,.12);
    const[cx,cy]=await spot(.5,.5);await touch('touchStart',[cx-50,cy]);await touch('touchStart',[cx-50,cy],[cx+50,cy]);await touch('touchMove',[cx-90,cy],[cx+90,cy]);await touch('touchEnd');const was=await js(`[...paint.getImageData(0,0,W,H).data]`),n0=(await ink()).n,same=async what=>{const b=await js(`[...paint.getImageData(0,0,W,H).data]`),d=was.reduce((m,v,i)=>Math.max(m,Math.abs(v-b[i])*was[i|3]/255),0);assert.ok(d<=1.01,what+' '+d)},view=await js('[view.s,view.x,view.y].map(Math.round)'),id=await js('item.id');assert.ok(await js('view.s>1.5'));
    await tap('#mix');await loaded();await tap('#out');await home();await wait(200);await same('그냥 돌아와도 그림이 그대로');assert.deepEqual(await js('[[view.s,view.x,view.y].map(Math.round),brush,color,item.id,location.search]'),[view,0,12,id,'?mock=1']);
    await tap('#mix');await loaded();await fill('w',.5);await stir();await tap('#go');await home();await wait(200);await same('색을 들고 와도');assert.deepEqual(await js('[brush,item.id,COLORS[color][1]===hue(mixes.at(-1)),document.querySelectorAll("#ratio i").length]'),[0,id,true,2],'만든 색을 들고, 레시피가 작게 보임');await js('fit()');await rub(true,.8);assert.ok((await ink()).n>n0);await shot('돌아와-칠하기');
    // 되돌리기도 그대로: 돌아와 칠한 한 번, 그 전에 칠한 한 번이 차례로 되돌려지고, 되돌린 것이 저장된다
    assert.equal(await js('undo.length'),2);await wait(400);await tap('#undo');await same('돌아와 칠한 것만 되돌림');await tap('#undo');assert.deepEqual([(await ink()).n,await js('undo.length')],[0,0],'가기 전에 칠한 것도 되돌림');
    // 다 지운 채 다녀와도 새 종이로 돌아오고, 지우기 전으로 되돌릴 수 있다. 다른 그림의 되돌리기는 섞이지 않는다
    await rub(true,.3);const red=await ink();await js('fit()');await tap('#rub');await js('brush=0');for(const y of[.25,.28,.3,.32,.35])await rub(true,y);if((await ink()).n){await js('undo.push(paint.getImageData(0,0,W,H));paint.clearRect(0,0,W,H);save()')}const n1=await js('undo.length');assert.ok(red.n&&n1>1);await tap('#mix');await loaded();await tap('#out');await home();await until(`undo.length===${n1}`);assert.deepEqual(await js('[item,cur]'),[null,3]);
    for(let i=1;i<n1;i++)await tap('#undo');assert.deepEqual(await ink(),red,'지우기 전으로');assert.equal(await js('items.length'),1);
    await tap('#mix');await loaded();await js(`(()=>{const p=new URLSearchParams(location.search);p.set('at','[0,0,1,13]');history.replaceState(null,'','?'+p)})()`);await tap('#out');await home();await wait(300);assert.deepEqual(await js('[cur,undo.length]'),[0,0],'다른 그림');await back();await rested();
    // 새 종이는 새 종이로. 나갔다 와도 같은 그림이 두 장이 되지 않는다
    await back();await rested();assert.equal(await js('items.length'),1);await openPic(2);await tap('#mix');await loaded();await tap('#out');await home();assert.deepEqual(await js('[cur,item,items.length]'),[1,null,1]);
    // 되돌리기를 못 담아도 그림은 그대로 다녀온다
    await rub(true,.12);const kept=await ink();await js(`{const o=indexedDB.open.bind(indexedDB);IDBFactory.prototype.open=function(n,v){if(n==='kids-coloring-undo')throw Error('막음');return o(n,v)}}`);await tap('#mix');await loaded();await tap('#out');await home();await wait(200);assert.deepEqual([await ink(),await js('undo.length')],[kept,0]);
    // 그림을 담지 못하면 떠나지 않는다
    await rub(true,.12);const now=await ink();await js(`{const P=IDBObjectStore.prototype;P.put0=P.put;P.put=function(...a){const q=this.put0(...a);this.transaction.abort();return q}}`);await tap('#mix');await wait(800);assert.equal(await js(`!$('#draw').hidden&&location.pathname.endsWith('/kids-coloring/')`),true);assert.deepEqual(await ink(),now);
    // 이상한 주소로 열어도 그림 고르기
    for(const at of['x','[99]','[12]','[1,77]','{}','null']){await go(URL0+'&at='+encodeURIComponent(at),true);await until(`!$('#pick').hidden`);assert.equal(await js('location.search'),'?mock=1',at)}
  },
  // 이미 쓰던 사람: 옛 판이 적어 둔 값 그대로에서 새 판을 연다. 그림, 만든 색, 내 색, 점 붓, 진행 기록이 하나도 지워지지 않는다
  async '옛 기록'(t){const{js,shot,until,tap,go,openMine,openPic,back,rested,rub,ink,person}=t,{lab,to,make,paint}=mixing(t);
    // 옛 판(a5ca83c)이 남기는 모양: 셋째 단계까지 마치고 다섯째 단계의 여섯째 장면에 있음
    const old={done:[1,2,3,4,7],at:[5,5],open:true,dots:true,guided:true,mine:[{r:.1,y:.2,b:0,w:.7,k:0},{r:0,y:0,b:.2,w:.8,k:0,hex:'#5BBCEB'},{r:.5,y:0,b:.5,w:0,k:0}],bowl:{r:0,y:.7,b:.3,w:0,k:0}},kept=()=>js(`(o=>Object.fromEntries(${JSON.stringify(Object.keys(old))}.map(k=>[k,o[k]])))(JSON.parse(localStorage.getItem('yan.mix.가')))`);
    await person('가');await js(`localStorage.setItem('yan.mix.가',${JSON.stringify(JSON.stringify(old))});localStorage.setItem('yan.mix.나','{"done":[],"at":[1,2]}')`);await go();
    // 옛 판의 그림 둘: 칠하다 꺼진 것(live)과 쉬는 것(art)
    await js(`(async()=>{const x=mk().getContext('2d');x.fillStyle='#1F8A4C';x.fillRect(50,60,300,200);const raw=x.getImageData(0,0,W,H),png=await new Promise(r=>x.canvas.toBlob(r)),l=await load('art/l3.png');await store('readwrite',(v,a)=>{v.put({id:11,pic:0,at:11,raw},['가',11]);return a.put({id:22,pic:2,at:22,thumb:thumb(x.canvas,l),png},['가',22])})})()`);
    await go();await rested();assert.equal(await js('items.length'),2);await openMine(1,1);assert.equal((await ink()).n,60000,'칠하다 꺼진 그림');await back();await openMine(1,3);assert.equal((await ink()).n,60000,'쉬던 그림');
    // 만든 색과 내 색이 모두 있다. 접시의 색이 맨 앞, 그다음 내 색 셋
    const m=await js(`[...document.querySelectorAll('#mine button')].map(b=>COLORS[b.dataset.c][1])`);assert.deepEqual(m.slice(0,4),await js(`[blend(${JSON.stringify(old.bowl)}),blend(${JSON.stringify(old.mine[0])}),'#5BBCEB',blend(${JSON.stringify(old.mine[2])})]`));
    const was=['c10','c2','w4','w8','c1','c3','c5'];assert.ok(await js(`${JSON.stringify([...was,'c6'])}.every(id=>mixes.some(q=>alike(q,norm(RECIPES[id][1]))))`));assert.ok(await js(`$('.b[data-b="3"]').getClientRects().length===1`),'점 붓');await shot('옛기록-칠하기');
    await rub(true,.8);await back();await rested();await lab({start:true,over:true});assert.deepEqual(await js('Object.keys(made).sort()'),[...was,'c6'].sort(),'색 모음에 만든 것으로');await js('fan=4;draw()');await wait(400);await shot('옛기록-색모음');assert.equal(await js(`document.querySelectorAll('#fan [data-id=w4] .bars').length`),1);
    // 새 판에서 만들고 칠한 뒤에도 옛 값은 그대로
    await js('once.look=true');await to('m0');await make('m0');await paint();await tap('#go');await until(`typeof items==='object'&&ready`);assert.deepEqual(await kept(),old);assert.equal(await js('mixes.length'),m.length+1);await go();assert.equal(await js('mixes.length'),m.length+1);assert.equal(await js('items.length'),2);
    // 하던 단계의 첫 장면까지만 한 사람, 값이 깨진 사람도 열린다
    await person('나');await go();assert.equal(await js('mixes.length+Object.keys(shelf.all.made).length'),0);await js(`localStorage.setItem('yan.mix.나','{')`);await go();await openPic(1);assert.equal(await js('mixes.length'),0);
  },
};
const only=process.env.PART,t0=Date.now();
const done=await Promise.allSettled(Object.entries(parts).filter(([k])=>!only||k===only).map(async([k,f])=>{await session(f).catch(e=>{console.log('안 됨',k,'\n',e.message,(e.stack.match(/check\.mjs:\d+/g)||[]).join(' '));throw e});console.log('ok',k)}));
console.log(((Date.now()-t0)/1000).toFixed(0)+'초');process.exit(done.some(d=>d.status==='rejected')?1:0); // 열린 연결이 남아 있어도 바로 끝냄
