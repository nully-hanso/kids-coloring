const W=1200,H=896,$=s=>document.querySelector(s);
const PICS=['1-기덕쿵-호랑이','2-이순신-장군','3-체스','4-타지마할','5-기차','6-요리'];
const NAMES=['기덕쿵 호랑이','이순신 장군','체스','타지마할','기차','요리'];
const COLORS=[['빨강','#E0352B'],['주황','#FF7F11'],['노랑','#FFD000'],['연두','#8FCB2E'],['초록','#1F8A4C'],['하늘','#5BBCEB'],['파랑','#1F5FC4'],['보라','#8B3FB0'],['분홍','#F5779F'],['살구','#FFC79A'],['갈색','#8A5230'],['검정','#2E2E33']];
const SIZE=[28,12,5]; // 화면 pt
const mk=(w=W,h=H)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const paint=$('#c').getContext('2d'),tmp=mk().getContext('2d'),mask=mk().getContext('2d');
let cur=0,color=1,brush=1,erase=false,cells=null,maskId=0,undo=[],stroke=null,view={s:1,x:0,y:0},base=1,loading=0,linePic=null;

// 크레용 결: 같은 자리는 늘 같은 결이라 여러 번 문질러도 얼룩지지 않는다
const pats=COLORS.map(([,hex])=>{
  const c=mk(256,256),x=c.getContext('2d'),d=x.createImageData(256,256),rgb=[1,3,5].map(i=>parseInt(hex.substr(i,2),16));
  let r=7;const rnd=()=>(r=r*16807%2147483647)/2147483647;
  const g=Array.from({length:256*256},rnd);
  for(let y=0;y<256;y++)for(let i=0;i<256;i++){
    const n=(g[y*256+i]+g[y*256+(i+1)%256]+g[((y+1)%256)*256+i]+g[((y+1)%256)*256+(i+2)%256])/4;
    const t=Math.max(0,n-.5)*.22,k=(y*256+i)*4;for(let j=0;j<3;j++)d.data[k+j]=rgb[j]+(255-rgb[j])*t;d.data[k+3]=255}
  x.putImageData(d,0,0);return paint.createPattern(c,'repeat')});

function setMask(id){if(id===maskId)return;maskId=id;const d=mask.createImageData(W,H),a=d.data;
  for(let i=0;i<cells.length;i++)if(cells[i]===id)a[i*4+3]=255;mask.putImageData(d,0,0)}
function line(x0,y0,x1,y1,w,er=erase,c=color){
  const l=Math.max(0,Math.floor(Math.min(x0,x1)-w)),t=Math.max(0,Math.floor(Math.min(y0,y1)-w)),
    r=Math.min(W,Math.ceil(Math.max(x0,x1)+w)),b=Math.min(H,Math.ceil(Math.max(y0,y1)+w));if(r<=l||b<=t)return;
  tmp.save();tmp.beginPath();tmp.rect(l,t,r-l,b-t);tmp.clip();tmp.clearRect(l,t,r-l,b-t);
  tmp.strokeStyle=pats[c];tmp.lineWidth=w;tmp.lineCap='round';tmp.beginPath();tmp.moveTo(x0,y0);tmp.lineTo(x1,y1+.01);tmp.stroke();
  tmp.globalCompositeOperation='destination-in';tmp.drawImage(mask.canvas,0,0);tmp.restore();
  paint.globalCompositeOperation=er?'destination-out':'source-over';paint.drawImage(tmp.canvas,l,t,r-l,b-t,l,t,r-l,b-t);paint.globalCompositeOperation='source-over'}
const load=src=>new Promise((ok,no)=>{const i=new Image;i.onload=()=>ok(i);i.onerror=no;i.src=src});

// 저장: tt.js는 localStorage만 사람마다 바꿔 끼우므로, 그림은 열쇠 앞에 사람을 붙여 나눈다: [사람, 번호]
// live = 칠하는 중인 그림의 점 그대로(약 4MB, 손을 뗄 때마다 바로). PNG로 줄이는 사이에 앱을 나가면 잃기 때문
// art = 쉬는 그림(PNG와 작은 그림). 여기 담긴 것이 확인되는 한 번의 저장에서만 live를 지운다
const person=()=>{try{return JSON.parse(localStorage.getItem('tt.profile')).id}catch{return''}};
const me=person(),mine=()=>IDBKeyRange.bound([me],[me,[]]);
function grow(r,old){const d=r.result,live=d.createObjectStore('live');d.createObjectStore('art');if(old!==1)return;
  r.transaction.objectStore('p').openCursor().onsuccess=e=>{const c=e.target.result;if(!c)return d.deleteObjectStore('p'); // 첫 판에서 칠한 그림(사람/그림이름)을 옮김
    const[who,name]=c.key.split('/'),pic=PICS.indexOf(name),id=pic+1;live.put({id,pic,at:id,raw:c.value},[who,id]);c.continue()}}
const openDb=()=>new Promise((ok,no)=>{const r=indexedDB.open('kids-coloring',2);r.onupgradeneeded=e=>grow(r,e.oldVersion);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
let db=openDb();db.catch(()=>{});
// iPad는 앱이 뒤에 오래 있으면 연결이 끊기기도 해서, 안 되면 한 번 새로 열어 다시 한다
const store=(mode,f,again=true)=>db.then(d=>new Promise((ok,no)=>{const t=d.transaction(['live','art'],mode),q=f(t.objectStore('live'),t.objectStore('art'));t.oncomplete=()=>ok(q.result);t.onabort=()=>no(t.error);if(mode==='readwrite')t.commit?.()}))
  .catch(e=>{if(!again)throw e;db=openDb();return store(mode,f,false)});
const oops=e=>console.warn('저장 못 함',e);
const items=[]; // 내 그림: {id, pic, at, thumb, raw, gone}. gone = 지운 때(그림은 그대로 두어 되돌릴 수 있음). raw = 아직 art에 못 담은 점들(저장이 안 될 때도 여기 남아 바로 보인다)
let item=null; // 지금 칠하는 그림. 새 종이는 처음 칠할 때 생긴다
function save(){
  if(!item){item={id:Math.max(Date.now(),...items.map(t=>t.id+1)),pic:cur};items.push(item);navigator.storage?.persist?.().catch(()=>{})}
  const{id,pic}=item,at=item.at=Date.now(),raw=item.raw=paint.getImageData(0,0,W,H);
  store('readwrite',l=>l.put({id,pic,at,raw},[me,id])).catch(oops)}
const blank=d=>!new Uint32Array(d.data.buffer).some(v=>v);
const still=d=>{const x=mk().getContext('2d');x.putImageData(d,0,0);return x.canvas};
function thumb(c,l){const x=mk(W/2,H/2).getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,W,H);x.drawImage(c,0,0,W/2,H/2);x.globalCompositeOperation='multiply';x.drawImage(l,0,0,W/2,H/2);return x.canvas.toDataURL('image/jpeg',.85)}
const drop=t=>{items.splice(items.indexOf(t),1);store('readwrite',(l,a)=>{l.delete([me,t.id]);return a.delete([me,t.id])}).catch(oops)};
async function pack(t){const{id,pic,at,thumb,raw,gone}=t,png=await new Promise(ok=>still(raw).toBlob(ok));if(!png||t.raw!==raw||!items.includes(t))return; // 그 사이 더 칠했으면 다음에, 지웠으면 그만
  await store('readwrite',(l,a)=>{const q=a.put({id,pic,at,thumb,png,gone},[me,id]);l.delete([me,id]);return q});if(t.raw===raw)t.raw=null}
async function packAll(){for(const t of items.filter(t=>t.raw&&t!==item))await pack(t).catch(oops)}
// 지우기 trash(t), 되돌리기 trash(t,false). shortcut: 지운 그림도 자리(한 장 약 2MB)를 차지함, 자리가 모자라면 오래된 것부터 비우기
async function trash(t,off=true){t.gone=off?Date.now():undefined;
  try{if(t.raw)await pack(t);const v=await store('readonly',(l,a)=>a.get([me,t.id]));if(v)await store('readwrite',(l,a)=>a.put({...v,gone:t.gone},[me,t.id]))}catch(e){oops(e)}}
async function begin(){
  const[rest,live]=await Promise.all([store('readonly',(l,a)=>a.getAll(mine())),store('readonly',l=>l.getAll(mine()))]),lines=await Promise.all(live.map(v=>load(`art/l${v.pic+1}.png`)));
  live.forEach((v,k)=>{v.empty=blank(v.raw);v.thumb=thumb(still(v.raw),lines[k])}); // 칠하다가 앱이 꺼진 그림. rest보다 새것
  items.push(...live,...rest.filter(t=>!live.some(v=>v.id===t.id)).map(({id,pic,at,thumb,gone})=>({id,pic,at,thumb,gone})));
  live.filter(v=>v.empty).forEach(drop)}
const finish=()=>{if(stroke){stroke=null;save()}};
addEventListener('tt:pause',finish);addEventListener('pagehide',finish);document.addEventListener('visibilitychange',finish);
// iPad는 떠나는 순간(pagehide)에 시작한 저장을 버린다. 그래서 문에 손이 닿을 때 먼저 저장한다
document.addEventListener('pointerdown',e=>{if(e.target.closest('.tt-home'))finish()},true);
addEventListener('pageshow',e=>{if(e.persisted&&person()!==me)location.reload()}); // 뒤로 가기로 돌아왔는데 사람이 바뀌었으면

// i번 그림의 새 종이, 또는 칠하던 그림 t
async function open(i,t=null){
  const n=++loading,raw=t?.raw;cur=i;item=t;cells=null;undo=[];stroke=null;maskId=0;forget();
  $('#pick').hidden=true;$('#draw').hidden=false;$('#line').src=$('#sheetprint img').src=`art/l${i+1}.png`;
  paint.clearRect(0,0,W,H);fit();state();
  try{
    const [m,l,s]=await Promise.all([load(`art/c${i+1}.png`),load(`art/l${i+1}.png`),t&&!raw&&store('readonly',(l,a)=>a.get([me,t.id])).then(v=>picture(v.png))]);if(n!==loading)return;
    const x=mk().getContext('2d',{willReadFrequently:true});x.drawImage(m,0,0);
    if(raw)paint.putImageData(raw,0,0);else if(s)paint.drawImage(s,0,0);
    const d=x.getImageData(0,0,W,H).data,c=new Uint16Array(W*H);for(let k=0;k<c.length;k++)c[k]=d[k*4]*256+d[k*4+1];cells=c;linePic=l;
  }catch(e){console.warn('그림을 못 엶',e);if(n===loading)pick()}} // 빈 종이로 열면 옛 그림을 덮게 되므로 돌아간다
async function picture(b){const u=URL.createObjectURL(b);try{return await load(u)}finally{URL.revokeObjectURL(u)}}
const el=(t,o={},...k)=>{const e=Object.assign(document.createElement(t),o);e.append(...k);return e};
const button=(className,name,src,onclick)=>{const b=el('button',{className,onclick},el('img',{src,alt:''}));b.setAttribute('aria-label',name);return b};
PICS.forEach((_,i)=>$('#pads').append(button('pad','새 종이, '+NAMES[i],`art/l${i+1}.png`,()=>open(i))));
const PEG=c=>`<svg class="peg" viewBox="0 0 20 38"><path d="M4 2h12l1.5 14L16 36h-4.5L10 26 8.500 36H4L2.500 16z" fill="${c}" stroke="#26302D" stroke-width="1.8" stroke-linejoin="round"/><path d="M3 15.500h14" stroke="#26302D" stroke-width="1.8"/></svg>`;
function list(){const all=items.filter(t=>t.thumb&&!t.gone).sort((a,b)=>b.at-a.at),n=all.length,wide=innerWidth>innerHeight,wall=$('#wall');
  $('#pick').classList.toggle('empty',!n);wall.classList.toggle('few',n<(wide?4:3));
  wall.style.setProperty('--n',wide?(n<4?3:4):n<2?1:2);wall.style.setProperty('--w',wide?(n<4?'360px':'300px'):n<2?'300px':'100%');
  wall.replaceChildren(...all.map(t=>{const h=el('div',{className:'hang'},button('sheet','이어 칠하기, '+NAMES[t.pic],t.thumb,()=>open(t.pic,t)));
    h.style.setProperty('--r',[-.8,.6,-.3,.9,-.6][t.id%5]+'deg');h.insertAdjacentHTML('beforeend',PEG(COLORS[[0,2,5,4,8,1][t.id%6]][1]));return h}))}
function pick(){loading++;finish();const t=item;item=null;
  if(t?.raw&&cells){if(blank(t.raw))drop(t);else t.thumb=thumb($('#c'),linePic)}
  $('#draw').hidden=true;$('#pick').hidden=false;list();$('#wall').scrollTop=0;packAll()}

// 종이 놓기, 두 손가락 확대
function apply(){const d=$('#desk'),w=W*base*view.s,h=H*base*view.s,lim=(v,p,q)=>q<=p?(p-q)/2:Math.min(12,Math.max(p-q-12,v));
  view.x=lim(view.x,d.clientWidth,w);view.y=lim(view.y,d.clientHeight,h);
  $('#paper').style.cssText=`width:${W*base}px;height:${H*base}px;transform:translate(${view.x}px,${view.y}px) scale(${view.s})`}
function fit(){const d=$('#desk'),p=innerWidth>innerHeight?24:0;base=Math.min((d.clientWidth-p)/W,(d.clientHeight-p)/H);view={s:1,x:0,y:0};apply()}
addEventListener('resize',()=>$('#draw').hidden||fit());
const fingers=new Map;let pinch=null;const desk=$('#desk');
const at=e=>{const r=desk.getBoundingClientRect();return[(e.clientX-r.left-view.x)/base/view.s,(e.clientY-r.top-view.y)/base/view.s]};
const two=()=>{const[a,b]=[...fingers.values()],r=desk.getBoundingClientRect();return{d:Math.hypot(a.x-b.x,a.y-b.y)||1,x:(a.x+b.x)/2-r.left,y:(a.y+b.y)/2-r.top}};
function back1(){const u=undo.pop();if(u)paint.putImageData(u,0,0);return u}
// 손바닥 가리기: 펜슬이 닿아 있을 때 내려온 손과 넓게 닿은 손은 칠하지 않는다. 좁게 닿아 칠해 버린 손바닥은 펜슬이 닿으면 되돌린다
const PALM=80,SOON=500,STALE=1000; // 닿은 폭(pt), 손바닥 뒤에 펜슬이 곧 닿는 사이(ms), up이 안 온 손가락을 잊는 때(ms)
let penSeen=false,palmAt=-SOON,force=false;
const palm=e=>penSeen&&Math.max(e.width,e.height)>PALM; // 펜슬을 안 쓰는 집에서는 넓은 손가락도 칠한다
// 펜슬: 누르는 힘으로 굵기가 0.25~2.2배. 보통 쓰는 힘(0.1~0.5)에서 가장 빨리 굵어지고, 0.25쯤이 고른 굵기다. 힘을 모르는 펜은 늘 0이나 0.5만 주므로 고른 굵기 그대로
const press=p=>{const q=p**1.6;return .25+2.379*q/(q+.22)};
const width=e=>{const p=e.pressure,w=SIZE[brush]/base/view.s;if(e.pointerType!=='pen')return w;if(p&&p!==.5)force=true;if(!force)return w;
  const to=p||!stroke?Math.max(w*press(p),1.5/base/view.s,1.5):stroke.w; // 가는 붓을 살살 그어도 보이게
  return stroke?stroke.w+(to-stroke.w)*.3:to}; // 힘이 떨려도 매끈하게
function start(e){const[x,y]=at(e);if(!cells||x<0||y<0||x>=W||y>=H)return;
  // shortcut: 되돌리기는 그림 전체를 12번까지 보관(한 장 약 4MB), 더 필요하면 칠한 부분만 보관
  undo.push(paint.getImageData(0,0,W,H));if(undo.length>12)undo.shift();
  setMask(cells[(y|0)*W+(x|0)]);const w=width(e);stroke={id:e.pointerId,pen:e.pointerType==='pen',t:e.timeStamp,x,y,w};line(x,y,x,y,w);state()}
const forget=()=>{fingers.clear();pinch=null};
desk.onpointerdown=e=>{if(e.button)return;try{desk.setPointerCapture(e.pointerId)}catch{}
  const now=e.timeStamp;
  if(e.pointerType==='pen'){
    if(stroke?.pen)finish();else if(stroke)back1();else if(now-palmAt<SOON&&back1())save();
    palmAt=-SOON;stroke=null;penSeen=true;forget();return start(e)}
  if(stroke?.pen||palm(e))return;
  for(const[id,f]of fingers)if(now-f.t>STALE)fingers.delete(id);
  if(!fingers.size){pinch=null;finish()}
  fingers.set(e.pointerId,{x:e.clientX,y:e.clientY,t:now});
  if(fingers.size===2){if(stroke){back1();stroke=null}const t=two();pinch={...t,v:{...view}};return}
  if(fingers.size>2||pinch)return;start(e)};
desk.onpointermove=e=>{if(e.pointerType!=='pen'){if(!fingers.has(e.pointerId))return;fingers.set(e.pointerId,{x:e.clientX,y:e.clientY,t:e.timeStamp})}
  if(pinch){if(fingers.size<2)return;const t=two(),s=Math.min(5,Math.max(1,pinch.v.s*t.d/pinch.d)),k=s/pinch.v.s;view={s,x:t.x-(pinch.x-pinch.v.x)*k,y:t.y-(pinch.y-pinch.v.y)*k};apply();return}
  if(stroke?.id!==e.pointerId)return;
  if(palm(e)&&e.timeStamp-stroke.t<SOON){back1();stroke=null;fingers.delete(e.pointerId);return state()} // 닿자마자 넓어진 손바닥
  for(const p of e.getCoalescedEvents?.().length?e.getCoalescedEvents():[e]){const[x,y]=at(p),w=width(p);line(stroke.x,stroke.y,x,y,w);Object.assign(stroke,{x,y,w})}};
desk.onpointerup=desk.onpointercancel=e=>{fingers.delete(e.pointerId);if(!fingers.size)pinch=null;
  if(stroke?.id===e.pointerId){const cancel=e.type==='pointercancel';
    if(!stroke.pen&&cancel&&penSeen&&e.timeStamp-stroke.t<SOON){back1();stroke=null} // iPad가 스스로 거둔 손바닥
    else{if(!stroke.pen)palmAt=cancel?e.timeStamp:stroke.t;finish()}}state()};
// up이 어디론가 사라져도, 화면에 닿은 손이 하나도 없으면 남은 기록을 비운다
for(const t of['touchend','touchcancel'])document.addEventListener(t,e=>{if(!e.touches.length){forget();finish()}});

// 도구: 스티커처럼. 모두 진한 테를 두르고, 고른 것은 더 크고 흰 테와 진한 테를 한 겹 더 두른다
const INK='#26302D',WHITE='#FFFFFF';
function sticker(c,path,w,fill,on,big=1,small=big){const x=c.getContext('2d'),k=on?big:small;x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,c.width,c.height);
  x.setTransform(k,0,0,k,c.width/2,c.height/2);x.lineCap=x.lineJoin='round';
  for(const[s,p]of on?[[INK,24],[WHITE,17],[INK,6],[fill,0]]:[[INK,6],[fill,0]]){x.strokeStyle=s;x.lineWidth=w+p/k;x.stroke(path)}}
const BLOB=new Path2D('M-34-20 30-32-34 3 38-9-28 29 38 15'),RUB=new Path2D('M-17 15 17-15'),
  SWISH=new Path2D('M-2-15C9-8-9 8 2 15');
function rubber(c,on){sticker(c,RUB,38,'#F4F1EA',on,1,.88);const x=c.getContext('2d');x.lineCap='butt';x.strokeStyle='#F0869F';x.lineWidth=38;x.beginPath();x.moveTo(-17,15);x.lineTo(-3,2.6);x.stroke();
  x.lineCap='round';x.beginPath();x.moveTo(-17,15);x.lineTo(-16,14.1);x.stroke();x.strokeStyle=INK;x.lineCap='butt';x.lineWidth=4;x.beginPath();x.moveTo(-15.6,-11.7);x.lineTo(9.6,16.9);x.stroke()}
COLORS.forEach(([n],i)=>{const b=document.createElement('button'),c=mk(136,124);b.setAttribute('aria-label',n);b.append(c);b.onclick=()=>{color=i;erase=false;state()};$('#colors').append(b)});
document.querySelectorAll('.b').forEach(b=>b.onclick=()=>{brush=+b.dataset.b;state()});
$('#rub').onclick=()=>{erase=!erase;state()};$('#undo').onclick=()=>{if(back1())save();state()};
$('#back').onclick=pick;$('#print').onclick=()=>print();
function state(){[...$('#colors').children].forEach((b,i)=>{const on=!erase&&i===color;b.setAttribute('aria-pressed',on);sticker(b.firstChild,BLOB,30,COLORS[i][1],on,.95,.84)});
  document.querySelectorAll('.b').forEach(b=>{const n=+b.dataset.b,on=n===brush;b.setAttribute('aria-pressed',on);sticker(b.firstChild,SWISH,SIZE[n]*2,erase?WHITE:COLORS[color][1],on)});
  $('#rub').setAttribute('aria-pressed',erase);rubber($('#rub canvas'),erase);$('#undo').style.opacity=undo.length?1:.42}
let ready=false;state();begin().catch(oops).then(()=>{ready=true;list();packAll()});
addEventListener('resize',()=>$('#pick').hidden||list());
