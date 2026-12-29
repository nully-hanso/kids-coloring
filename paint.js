const W=1200,H=896,$=s=>document.querySelector(s);
const PICS=['1-기덕쿵-호랑이','2-이순신-장군','3-체스','4-타지마할','5-기차','6-요리'];
const NAMES=['기덕쿵 호랑이','이순신 장군','체스','타지마할','기차','요리'];
const COLORS=[['빨강','#E2463B'],['주황','#F28C2B'],['노랑','#F9D03F'],['연두','#A3CF52'],['초록','#3F9A58'],['하늘','#86CBEA'],['파랑','#2F6DBE'],['보라','#8560B5'],['분홍','#F295B4'],['살구','#F8CDA6'],['갈색','#935F3D'],['검정','#48484D']];
const SIZE=[46,18]; // 화면 pt
const mk=(w=W,h=H)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const paint=$('#c').getContext('2d'),tmp=mk().getContext('2d'),mask=mk().getContext('2d');
let cur=0,color=1,brush=0,erase=false,cells=null,maskId=0,undo=[],stroke=null,view={s:1,x:0,y:0},base=1,loading=0;

// 크레용 결: 같은 자리는 늘 같은 결이라 여러 번 문질러도 얼룩지지 않는다
const pats=COLORS.map(([,hex])=>{
  const c=mk(256,256),x=c.getContext('2d'),d=x.createImageData(256,256),rgb=[1,3,5].map(i=>parseInt(hex.substr(i,2),16));
  let r=7;const rnd=()=>(r=r*16807%2147483647)/2147483647;
  const g=Array.from({length:256*256},rnd);
  for(let y=0;y<256;y++)for(let i=0;i<256;i++){
    const n=(g[y*256+i]+g[y*256+(i+1)%256]+g[((y+1)%256)*256+i]+g[((y+1)%256)*256+(i+2)%256])/4;
    const t=Math.max(0,n-.5)*.62,k=(y*256+i)*4;for(let j=0;j<3;j++)d.data[k+j]=rgb[j]+(255-rgb[j])*t;d.data[k+3]=255}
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

// 저장: tt.js는 localStorage만 사람마다 바꿔 끼우므로, 그림은 이름 앞에 사람을 붙여 나눈다
const person=()=>{try{return JSON.parse(localStorage.getItem('tt.profile')).id}catch{return''}};
const me=person(),key=i=>`${me}/${PICS[i]}`;
const openDb=()=>new Promise((ok,no)=>{const r=indexedDB.open('kids-coloring',1);r.onupgradeneeded=()=>r.result.createObjectStore('p');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
let db=openDb();db.catch(()=>{});
// iPad는 앱이 뒤에 오래 있으면 연결이 끊기기도 해서, 안 되면 한 번 새로 열어 다시 한다
const store=(mode,f,again=true)=>db.then(d=>new Promise((ok,no)=>{const t=d.transaction('p',mode),q=f(t.objectStore('p'));t.oncomplete=()=>ok(q.result);t.onabort=()=>no(t.error);if(mode==='readwrite')t.commit?.()}))
  .catch(e=>{if(!again)throw e;db=openDb();return store(mode,f,false)});
const kept=new Map; // 이번에 칠한 것: 저장이 안 될 때도 바로 보인다
// PNG로 줄이면 그 사이에 앱을 나갈 때 잃으므로 점 그대로 바로 넣는다(한 장 약 4MB)
const save=()=>{const i=cur;kept.set(i,paint.getImageData(0,0,W,H));store('readwrite',s=>s.put(kept.get(i),key(i))).catch(e=>console.warn('저장 못 함',e))};
const saved=async i=>kept.get(i)||store('readonly',s=>s.get(key(i))).catch(()=>null);
const finish=()=>{if(stroke){stroke=null;save()}};
addEventListener('tt:pause',finish);addEventListener('pagehide',finish);document.addEventListener('visibilitychange',finish);
// iPad는 떠나는 순간(pagehide)에 시작한 저장을 버린다. 그래서 문에 손이 닿을 때 먼저 저장한다
document.addEventListener('pointerdown',e=>{if(e.target.closest('.tt-home'))finish()},true);
addEventListener('pageshow',e=>{if(e.persisted&&person()!==me)location.reload()}); // 뒤로 가기로 돌아왔는데 사람이 바뀌었으면

async function open(i){
  const n=++loading;cur=i;cells=null;undo=[];stroke=null;maskId=0;
  $('#pick').hidden=true;$('#draw').hidden=false;$('#line').src=$('#sheetprint img').src=`art/l${i+1}.png`;
  paint.clearRect(0,0,W,H);fit();state();
  const [m,s]=await Promise.all([load(`art/c${i+1}.png`),saved(i)]);if(n!==loading)return;
  const x=mk().getContext('2d',{willReadFrequently:true});x.drawImage(m,0,0);
  const d=x.getImageData(0,0,W,H).data;cells=new Uint16Array(W*H);for(let k=0;k<cells.length;k++)cells[k]=d[k*4]*256+d[k*4+1];
  if(s)paint.putImageData(s,0,0)}
const cards=PICS.map((_,i)=>{const b=document.createElement('button'),c=mk(),l=new Image;b.className='sheet';b.setAttribute('aria-label',NAMES[i]);b.onclick=()=>open(i);
  l.src=`art/l${i+1}.png`;l.alt='';b.append(c,l);$('#six').append(b);return c.getContext('2d')});
const show=i=>saved(i).then(s=>s&&cards[i].putImageData(s,0,0));
function pick(){loading++;$('#draw').hidden=true;$('#pick').hidden=false;show(cur)}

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
desk.onpointerdown=e=>{if(e.button)return;try{desk.setPointerCapture(e.pointerId)}catch{}
  fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(fingers.size===2){if(stroke){back1();stroke=null}const t=two();pinch={...t,v:{...view}};return}
  if(fingers.size>2||pinch||!cells)return;
  const[x,y]=at(e);if(x<0||y<0||x>=W||y>=H)return;
  // shortcut: 되돌리기는 그림 전체를 12번까지 보관(한 장 약 4MB), 더 필요하면 칠한 부분만 보관
  undo.push(paint.getImageData(0,0,W,H));if(undo.length>12)undo.shift();
  setMask(cells[(y|0)*W+(x|0)]);stroke={id:e.pointerId,x,y,w:SIZE[brush]/base/view.s};line(x,y,x,y,stroke.w);state()};
desk.onpointermove=e=>{if(!fingers.has(e.pointerId))return;fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pinch){if(fingers.size<2)return;const t=two(),s=Math.min(5,Math.max(1,pinch.v.s*t.d/pinch.d)),k=s/pinch.v.s;view={s,x:t.x-(pinch.x-pinch.v.x)*k,y:t.y-(pinch.y-pinch.v.y)*k};apply();return}
  if(stroke?.id!==e.pointerId)return;
  for(const p of e.getCoalescedEvents?.().length?e.getCoalescedEvents():[e]){const[x,y]=at(p);line(stroke.x,stroke.y,x,y,stroke.w);stroke.x=x;stroke.y=y}};
desk.onpointerup=desk.onpointercancel=e=>{fingers.delete(e.pointerId);if(!fingers.size)pinch=null;if(stroke?.id===e.pointerId)finish();state()};

// 도구
function scribble(c,i,w){const x=c.getContext('2d');x.clearRect(0,0,128,116);x.strokeStyle=pats[i];x.lineCap=x.lineJoin='round';x.lineWidth=w;x.beginPath();
  w>20?[[24,36],[92,22],[24,62],[104,46],[32,90],[104,74]].forEach(([a,b],k)=>k?x.lineTo(a,b):x.moveTo(a,b)):0;x.stroke()}
function dab(c,i,w){const x=c.getContext('2d');x.clearRect(0,0,128,116);x.strokeStyle=pats[i];x.lineCap='round';x.lineWidth=w;x.beginPath();x.moveTo(26,78);x.bezierCurveTo(48,18,74,100,102,38);x.stroke()}
COLORS.forEach(([n],i)=>{const b=document.createElement('button'),c=mk(128,116);b.setAttribute('aria-label',n);b.append(c);scribble(c,i,32);b.onclick=()=>{color=i;erase=false;state()};$('#colors').append(b)});
document.querySelectorAll('.b').forEach(b=>b.onclick=()=>{brush=+b.dataset.b;state()});
$('#rub').onclick=()=>{erase=!erase;state()};$('#undo').onclick=()=>{if(back1())save();state()};
$('#back').onclick=pick;$('#print').onclick=()=>print();
function state(){[...$('#colors').children].forEach((b,i)=>b.setAttribute('aria-pressed',!erase&&i===color));
  document.querySelectorAll('.b').forEach(b=>{b.setAttribute('aria-pressed',+b.dataset.b===brush);dab(b.firstChild,color,+b.dataset.b?12:38)});
  $('#rub').setAttribute('aria-pressed',erase);$('#undo').style.opacity=undo.length?1:.42}
state();PICS.forEach((_,i)=>show(i));
