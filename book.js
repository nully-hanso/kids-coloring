// 연습장: 색 하나를 섞어 그림 하나를 칠한다. 그림 = AREAS(칠이 남는 면) + img/p-이름.webp(선과 미리 칠한 곳). 칠은 면 안에만 남고 그림이 그 위에 얹힌다
const BOOK=(()=>{
const PW=1000,PH=860,WHAT=['나뭇잎','귤','포도','애벌레','벚꽃','고래','밤하늘','살구','나비','아이스크림'];
const NAME={c10:'초록',c2:'주황',c6:'보라'},PICS=BOOK10.map((id,i)=>({id,name:NAME[id]||RECIPES[id][0],what:WHAT[i],area:AREAS[id]}));
document.body.classList.toggle('lefty',lefty);

// 저장: 그림마다 {q: 섞은 양, s: 붓 자국들, done: 연습장에 남긴 것, old: 다시 하기 전의 그림}. 열쇠 = [사람, 색]. 작품 그림(kids-coloring)과 따로 둔다
// 다시 칠한 그림을 남기기 전까지는 앞의 그림(old)을 버리지 않는다
let works={};
const openDb=()=>new Promise((ok,no)=>{const r=indexedDB.open('kids-coloring-book',1);r.onupgradeneeded=()=>r.result.createObjectStore('works');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
let db=openDb();db.catch(()=>{});
// iPad는 앱이 뒤에 오래 있으면 연결이 끊기기도 해서, 안 되면 한 번 새로 열어 다시 한다
const store=(mode,f,again=true)=>db.then(d=>new Promise((ok,no)=>{const t=d.transaction('works',mode),q=f(t.objectStore('works'));t.oncomplete=()=>ok(q.result);t.onabort=()=>no(t.error);if(mode==='readwrite')t.commit?.()})).catch(e=>{if(!again)throw e;db=openDb();return store(mode,f,false)});
const oops=e=>console.warn('저장 못 함',e);
const save=id=>{navigator.storage?.persist?.().catch(()=>{});return store('readwrite',s=>works[id]?s.put({id,...works[id]},[me,id]):s.delete([me,id])).catch(oops)};
const begin=()=>store('readonly',s=>s.getAll(IDBKeyRange.bound([me],[me,[]]))).then(l=>l.forEach(({id,...w})=>works[id]=w)).catch(oops);

// ── 칠 ── 붓 자국 = {e: 지우개, w: 굵기, p: [x,y,…]}. 점들만 적어 두므로 큰 화면과 작은 그림에 같은 것을 다시 그린다
const make=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c},grain={};
// 크레용 결: paint.js pat()과 같다
const crayon=hex=>grain[hex]||=(()=>{const c=make(256,256),x=c.getContext('2d'),d=x.createImageData(256,256),rgb=[1,3,5].map(i=>parseInt(hex.substr(i,2),16));let r=7;const g=Array.from({length:65536},()=>(r=r*16807%2147483647)/2147483647);
  for(let y=0;y<256;y++)for(let i=0;i<256;i++){const n=(g[y*256+i]+g[y*256+(i+1)%256]+g[((y+1)%256)*256+i]+g[((y+1)%256)*256+(i+2)%256])/4,t=Math.max(0,n-.5)*.22,k=(y*256+i)*4;for(let j=0;j<3;j++)d.data[k+j]=rgb[j]+(255-rgb[j])*t;d.data[k+3]=255}x.putImageData(d,0,0);return x.createPattern(c,'repeat')})();
function mark(x,s,ink,from=0){x.globalCompositeOperation=s.e?'destination-out':'source-over';x.strokeStyle=ink;x.lineWidth=s.w;x.lineCap=x.lineJoin='round';x.beginPath();x.moveTo(s.p[from],s.p[from+1]);for(let i=from;i<s.p.length;i+=2)x.lineTo(s.p[i],s.p[i+1]+.01);x.stroke()}
// 그림 c의 면 안에만 칠이 남게 자르고 붓 자국을 모두 다시 그린다
function ready(cv,c){const x=cv.getContext('2d',{willReadFrequently:cv.width<200});x.setTransform(cv.width/PW,0,0,cv.height/PH,0,0);x.clip(new Path2D(c.area));return x}
const replay=(x,w)=>{x.globalCompositeOperation='source-over';x.clearRect(0,0,PW,PH);const ink=crayon(blend(w.q));w.s.forEach(s=>mark(x,s,ink))};
function picture(c,w,width){const d=document.createElement('div');d.className='pic';d.innerHTML=`<img src="img/p-${c.id}.webp" alt="" draggable="false">`;const cv=make(width,Math.round(width*.86));d.prepend(cv);const x=ready(cv,c);if(w)replay(x,w);return Object.assign(d,{x})}

// ── 연습장 ── 아직 안 남긴 그림 가운데 첫째만 따뜻하게 돋보인다. 다른 그림도 바로 고른다
let doing=null;
function open(){finish();doing=c0=null;screen('book');const n=PICS.find(c=>!works[c.id]?.done);
  $('#grid').replaceChildren(...PICS.map(c=>{const w=works[c.id],b=document.createElement('button'),d=document.createElement('div'),q=w?w.q:RECIPES[c.id][1];b.className='one'+(c===n?' next':'');b.dataset.id=c.id;b.ariaLabel=`${c.name} ${c.what}`+(w?.done?', 칠한 그림':w?', 칠하던 그림':c===n?', 다음 그림':'');
    d.append(picture(c,w,Math.round(Math.min(700,innerWidth*.45*Math.min(2,devicePixelRatio)))));d.insertAdjacentHTML('beforeend',`<div class="tag"><u style="--c:${blend(q)}"></u><em>${c.name}</em>${w?.done?bars(q):''}</div>`);b.append(d);b.onclick=()=>enter(c);return b}))}
// 칠하던 그림은 이어 칠하고, 새 그림과 남긴 그림은 섞기부터. 초록은 처음 한 번 선생님이 시범을 보인다
function enter(c){const w=works[c.id];doing=c;if(w&&!w.done)return paper(w.q);screen('stage');c.id===GREEN&&!once.start?scene('s1'):start(c.id)}

// ── 칠하기 ── 만든 색 하나, 붓 셋, 지우개, 되돌리기
const SIZE=[28,12,5];let c0=null,w0=null,x0=null,small=null,brush=0,wipe=false,line=null,penSeen=false;
function paper(q,again=false){const c=c0=doing,w=works[c.id];if(!again){w0=w&&!w.done?w:{q,s:[],done:false,...w&&{old:w}};if(!w){works[c.id]=w0;save(c.id)}brush=0;wipe=false}line=null;screen('color');
  const p=picture(c,w0,Math.round(Math.min(2000,$('#desk').clientWidth*Math.min(2,devicePixelRatio))));x0=p.x;$('#page').replaceChildren(p);small=ready(make(100,86),c);if(!again)$('#keep').hidden=true;
  $('#mineone span').innerHTML=bars(w0.q);$('#mineone').ariaLabel=c.name+', 네가 만든 색';kit();enough()}
const spot=e=>{const r=$('#page').getBoundingClientRect();return[Math.round((e.clientX-r.x)/r.width*PW),Math.round((e.clientY-r.y)/r.height*PH)]},desk=$('#desk');
// 펜슬이 닿으면 손으로 그은 것은 손바닥으로 보고 거둔다. 펜슬을 쓰는 동안 넓게 닿은 손은 칠하지 않는다(paint.js와 같은 80)
desk.addEventListener('pointerdown',e=>{if(e.button)return;const pen=e.pointerType==='pen';if(pen){penSeen=true;if(line&&!line.pen){w0.s.pop();line=null;replay(x0,w0)}}else if(penSeen&&Math.max(e.width,e.height)>80)return;if(line)return;
  try{desk.setPointerCapture(e.pointerId)}catch{}const s={w:Math.round(SIZE[brush]*PW/$('#page').clientWidth),p:spot(e)};if(wipe)s.e=1;w0.s.push(s);line={id:e.pointerId,pen,s};mark(x0,s,crayon(blend(w0.q)))});
desk.addEventListener('pointermove',e=>{if(line?.id!==e.pointerId)return;const p=line.s.p,from=p.length-2;for(const m of e.getCoalescedEvents?.().length?e.getCoalescedEvents():[e]){const[x,y]=spot(m);if(Math.hypot(x-p.at(-2),y-p.at(-1))>=3)p.push(x,y)}if(p.length>from+2)mark(x0,line.s,crayon(blend(w0.q)),from)});
for(const k of['pointerup','pointercancel'])desk.addEventListener(k,e=>{if(line?.id===e.pointerId)finish()});
function finish(){if(!line)return;line=null;works[c0.id]=w0;save(c0.id);enough();kit()}
// 멈춤, 나감, 사라진 up. iPad는 떠나는 순간의 저장을 버리므로 문에 손이 닿으면 먼저 저장한다(paint.js와 같다)
for(const t of['tt:pause','pagehide'])addEventListener(t,finish);document.addEventListener('visibilitychange',finish);document.addEventListener('pointerdown',e=>{if(line&&e.target.closest('.tt-home'))finish()},true);
for(const t of['touchend','touchcancel'])document.addEventListener(t,e=>{if(!e.touches.length)finish()});
document.addEventListener('touchstart',()=>{},{passive:true}); // 시안에서 iPad Safari가 길게 칠한 뒤 첫 단추 누름을 버렸는데 이 빈 듣기로 나았다. 손을 뗀 지 0.03초 만의 누름은 이래도 버린다(0.2초면 됨)
// 면의 7할이 칠해지면 "연습장에 남기기"가 나온다. 나온 뒤에는 조금 지워도 그대로 있고, 거의 다 지우면 들어간다. 저절로 넘어가지 않는다
const inked=x=>{const d=x.getImageData(0,0,100,86).data;let n=0;for(let i=3;i<d.length;i+=4)n+=d[i]>127;return n};
function enough(){const all=ready(make(100,86),c0);all.fillRect(0,0,PW,PH);replay(small,w0);$('#keep').hidden=inked(small)<inked(all)*($('#keep').hidden?.7:.3)}
// 남기기: 그림이 연습장의 제자리로 날아가 꽂힌다
$('#keep').onclick=()=>{if(line)return;w0.done=true;delete w0.old;works[c0.id]=w0;save(c0.id);const id=c0.id,a=$('#page').getBoundingClientRect(),f=$('#page').firstChild;f.classList.add('fly');Object.assign(f.style,{left:a.x+'px',top:a.y+'px',width:a.width+'px',height:a.height+'px'});document.body.append(f);open();
  const to=$(`.one[data-id="${id}"] .pic`),b=to.getBoundingClientRect();to.style.opacity=0;requestAnimationFrame(()=>requestAnimationFrame(()=>{f.style.transform=`translate(${b.x-a.x}px,${b.y-a.y}px) scale(${b.width/a.width})`;f.style.boxShadow='none';f.style.background='#FFFDF700'}));setTimeout(()=>{f.remove();to.style.opacity=''},760)};
// 다시 하던 그림을 다 되돌리면 앞의 그림이 돌아온다
$('#undo').onclick=()=>{if(line||!w0.s.length)return;w0.s.pop();replay(x0,w0);works[c0.id]=w0.s.length?w0:w0.old||w0;save(c0.id);enough();kit()};
document.querySelectorAll('.b').forEach(b=>b.onclick=()=>{brush=+b.dataset.b;wipe=false;kit()});$('#wipe').onclick=()=>{wipe=!wipe;kit()};

// 물감, 붓, 지우개 그리기: paint.js의 것과 같은 그림과 테
const RIM='#5B3218',IMG={};for(const n of['dab','shine','rubber','brush','bristle'])(IMG[n]=new Image).onload=()=>{if(c0)kit()};for(const n in IMG)IMG[n].src=`img/${n}.png`;
const got=(...l)=>l.every(n=>IMG[n].complete&&IMG[n].naturalWidth);
function tint(i,hex){const c=make(i.naturalWidth,i.naturalHeight),x=c.getContext('2d');x.drawImage(i,0,0);x.globalCompositeOperation='multiply';x.fillStyle=hex;x.fillRect(0,0,c.width,c.height);x.globalCompositeOperation='destination-in';x.drawImage(i,0,0);return c}
const wash=c=>{const x=c.getContext('2d');x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,c.width,c.height);x.translate(c.width/2,c.height/2);return x},shade=(x,on)=>{x.shadowColor=on?'#4b3a2470':'transparent';x.shadowBlur=on?6:0;x.shadowOffsetX=on?2:0;x.shadowOffsetY=on?4:0};
function blob(c,r,hex){const x=wash(c);shade(x,true);x.beginPath();x.arc(0,0,r-2,0,7);x.fillStyle=hex;x.fill();shade(x,false);if(got('dab','shine')){x.drawImage(tint(IMG.dab,hex),-r,-r,2*r,2*r);x.drawImage(IMG.shine,-r,-r,2*r,2*r)}}
function tool(x,i,w,h,on){const put=()=>x.drawImage(i,-w/2,-h/2,w,h);if(!on){shade(x,true);put();shade(x,false);return}for(const[p,c]of[[8,RIM],[5,'#fff']]){const k=make(w+40,h+40),t=k.getContext('2d');for(let a=0;a<6.28;a+=.3)t.drawImage(i,20+Math.cos(a)*p,20+Math.sin(a)*p,w,h);t.globalCompositeOperation='source-in';t.fillStyle=c;t.fillRect(0,0,w+40,h+40);x.drawImage(k,-w/2-20,-h/2-20)}put()}
function kit(){const own=blend(w0.q),hex=wipe?'#FFFFFF':own;blob($('#mineone canvas'),62,own);document.querySelectorAll('.b').forEach((b,n)=>{const on=!wipe&&n===brush,x=wash(b.firstChild),k=make(80,234),t=k.getContext('2d');b.ariaPressed=on;b.style.opacity=wipe&&n!==brush?.4:1;if(!got('brush','bristle'))return;t.drawImage(IMG.brush,0,-170);t.drawImage(tint(IMG.bristle,hex),0,-170);t.globalCompositeOperation='destination-in';t.beginPath();t.roundRect(0,0,80,254,16);t.fill();x.translate(0,-2);tool(x,k,...[[78,96],[54,92],[34,84]][n],on)});
  const x=wash($('#wipe canvas'));$('#wipe').ariaPressed=wipe;if(got('rubber'))tool(x,IMG.rubber,76,72,wipe);$('#undo').style.opacity=w0.s.length?1:.42}
let wide=innerWidth;addEventListener('resize',()=>{if(innerWidth===wide)return;wide=innerWidth;if(document.body.dataset.at==='book')open();else if(c0){finish();paper(w0.q,true)}});
return{begin,open,paper,home:!new URLSearchParams(location.search).has('at'),get doing(){return doing},set doing(v){doing=v},get works(){return works},get now(){return w0}}})();
