const W=1200,H=896,$=s=>document.querySelector(s);
const PICS=['1-기덕쿵-호랑이','2-이순신-장군','3-체스','4-타지마할','5-기차','6-요리','7-세종과-자격루','8-경복궁','9-설날','10-바닷속','11-우주','12-공룡'];
const NAMES=['기덕쿵 호랑이','이순신 장군','체스','타지마할','기차','요리','세종대왕과 자격루','경복궁','설날','바닷속','우주','공룡'];
const COLORS=[['빨강','#E0352B'],['주황','#FF7F11'],['노랑','#FFD000'],['연두','#8FCB2E'],['초록','#1F8A4C'],['하늘','#5BBCEB'],['파랑','#1F5FC4'],['보라','#8B3FB0'],['분홍','#F5779F'],['살구','#FFC79A'],['갈색','#8A5230'],['검정','#2E2E33']];
const SIZE=[28,12,5,30],DOTS=3; // 화면 pt. 넷째(DOTS)는 점 붓이 점을 흩는 폭
const mk=(w=W,h=H)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const paint=$('#c').getContext('2d'),tmp=mk().getContext('2d'),mask=mk().getContext('2d');
let cur=0,color=1,brush=1,erase=false,sip=false,aim=null,cells=null,maskId=0,undo=[],stroke=null,view={s:1,x:0,y:0},base=1,loading=0,linePic=null;

// 크레용 결: 같은 자리는 늘 같은 결이라 여러 번 문질러도 얼룩지지 않는다
const pat=hex=>{
  const c=mk(256,256),x=c.getContext('2d'),d=x.createImageData(256,256),rgb=[1,3,5].map(i=>parseInt(hex.substr(i,2),16));
  let r=7;const rnd=()=>(r=r*16807%2147483647)/2147483647;
  const g=Array.from({length:256*256},rnd);
  for(let y=0;y<256;y++)for(let i=0;i<256;i++){
    const n=(g[y*256+i]+g[y*256+(i+1)%256]+g[((y+1)%256)*256+i]+g[((y+1)%256)*256+(i+2)%256])/4;
    const t=Math.max(0,n-.5)*.22,k=(y*256+i)*4;for(let j=0;j<3;j++)d.data[k+j]=rgb[j]+(255-rgb[j])*t;d.data[k+3]=255}
  x.putImageData(d,0,0);return paint.createPattern(c,'repeat')},pats=COLORS.map(([,hex])=>pat(hex));
const setColor=(i,name,hex)=>{if(COLORS[i]?.[1]!==hex)pats[i]=hex&&pat(hex);COLORS[i]=[name,hex]}; // 열두 색(빨래집게와 옛 판의 색) 뒤에 튜브와 만든 색을 더한다

function setMask(id){if(id===maskId)return;maskId=id;const d=mask.createImageData(W,H),a=d.data;
  for(let i=0;i<cells.length;i++)if(cells[i]===id)a[i*4+3]=255;mask.putImageData(d,0,0)}
// 점 붓: 지나간 자리에 점을 흩어 찍는다. 겹쳐 찍을수록 나중 색으로 쏠린다. w = 흩는 폭
// n = 점 수. 간 거리만큼만 찍고 나머지는 확률로 넘겨, 천천히 그어도 빽빽해지지 않는다
function dots(x0,y0,x1,y1,w,n=Math.floor(Math.hypot(x1-x0,y1-y0)/w*7+Math.random())){const d=w*.27;
  for(let i=1;i<=n;i++){const a=Math.random()*6.3,r=Math.sqrt(Math.random())*(w-d)/2,x=x0+(x1-x0)*i/n+Math.cos(a)*r,y=y0+(y1-y0)*i/n+Math.sin(a)*r;line(x,y,x,y,d)}}
const mark=(x0,y0,x1,y1,w,n)=>brush===DOTS&&!erase?dots(x0,y0,x1,y1,w,n):line(x0,y0,x1,y1,w);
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
const mine=()=>IDBKeyRange.bound([me],[me,[]]);
function grow(r,old){const d=r.result,live=d.createObjectStore('live');d.createObjectStore('art');if(old!==1)return;
  r.transaction.objectStore('p').openCursor().onsuccess=e=>{const c=e.target.result;if(!c)return d.deleteObjectStore('p'); // 첫 판에서 칠한 그림(사람/그림이름)을 옮김
    const[who,name]=c.key.split('/'),pic=PICS.indexOf(name),id=pic+1;live.put({id,pic,at:id,raw:c.value},[who,id]);c.continue()}}
const openDb=()=>new Promise((ok,no)=>{const r=indexedDB.open('kids-coloring',2);r.onupgradeneeded=e=>grow(r,e.oldVersion);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
let db=openDb();db.catch(()=>{});
// iPad는 앱이 뒤에 오래 있으면 연결이 끊기기도 해서, 안 되면 한 번 새로 열어 다시 한다
const store=(mode,f,again=true)=>db.then(d=>new Promise((ok,no)=>{const t=d.transaction(['live','art'],mode),q=f(t.objectStore('live'),t.objectStore('art'));t.oncomplete=()=>ok(q.result);t.onabort=()=>no(t.error);if(mode==='readwrite')t.commit?.()}))
  .catch(e=>{if(!again)throw e;db=openDb();return store(mode,f,false)});
const oops=e=>console.warn('저장 못 함',e);
const items=[]; // 내 그림: {id, pic, at, thumb, raw, gone}. gone = 바구니에 넣은 때. raw = 아직 art에 못 담은 점들(저장이 안 될 때도 여기 남아 바로 보인다)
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
// 바구니에 넣기 trash(t), 되걸기 trash(t,false). 바구니에 서른 날 둔 그림만 앱을 열 때 정말로 지운다
const KEEP=30*864e5;
async function trash(t,off=true){t.gone=off?Date.now():undefined;
  try{if(t.raw)await pack(t);const v=await store('readonly',(l,a)=>a.get([me,t.id]));if(v)await store('readwrite',(l,a)=>a.put({...v,gone:t.gone},[me,t.id]))}catch(e){oops(e)}}
async function begin(){
  const[rest,live]=await Promise.all([store('readonly',(l,a)=>a.getAll(mine())),store('readonly',l=>l.getAll(mine()))]),lines=await Promise.all(live.map(v=>load(`art/l${v.pic+1}.svg`)));
  live.forEach((v,k)=>{v.empty=blank(v.raw);v.thumb=thumb(still(v.raw),lines[k])}); // 칠하다가 앱이 꺼진 그림. rest보다 새것
  items.push(...live,...rest.filter(t=>!live.some(v=>v.id===t.id)).map(({id,pic,at,thumb,gone})=>({id,pic,at,thumb,gone})));
  items.filter(t=>t.empty||t.gone&&Date.now()-t.gone>KEEP).forEach(drop)}
const finish=()=>{if(stroke){stroke=null;save()}};
addEventListener('tt:pause',finish);addEventListener('pagehide',finish);document.addEventListener('visibilitychange',finish);
// iPad는 떠나는 순간(pagehide)에 시작한 저장을 버린다. 그래서 칠하는 중에 문에 손이 닿으면 먼저 저장해 둔다. 스친 손일 수도 있어 칠은 끊지 않는다
document.addEventListener('pointerdown',e=>{if(stroke&&e.target.closest('.tt-home'))save()},true);

// i번 그림의 새 종이, 또는 칠하던 그림 t
async function open(i,t=null){
  const n=++loading,raw=t?.raw;cur=i;item=t;cells=null;undo=[];stroke=null;sip=false;maskId=0;forget();
  $('#pick').hidden=true;$('#draw').hidden=false;$('#line').src=$('#sheetprint img').src=`art/l${i+1}.svg`;
  paint.clearRect(0,0,W,H);seat();
  try{
    const [m,l,s]=await Promise.all([load(`art/c${i+1}.png`),load(`art/l${i+1}.svg`),t&&!raw&&store('readonly',(l,a)=>a.get([me,t.id])).then(v=>picture(v.png))]);if(n!==loading)return;
    const x=mk().getContext('2d',{willReadFrequently:true});x.drawImage(m,0,0);
    if(raw)paint.putImageData(raw,0,0);else if(s)paint.drawImage(s,0,0);
    const d=x.getImageData(0,0,W,H).data,c=new Uint16Array(W*H);for(let k=0;k<c.length;k++)c[k]=d[k*4]*256+d[k*4+1];cells=c;linePic=l;
  }catch(e){console.warn('그림을 못 엶',e);if(n===loading)pick()}} // 빈 종이로 열면 옛 그림을 덮게 되므로 돌아간다
async function picture(b){const u=URL.createObjectURL(b);try{return await load(u)}finally{URL.revokeObjectURL(u)}}
// 갤러리: 처음은 그림 열두 자리, 누르면 그 그림을 칠한 것만 걸린 벽. 바구니를 연 동안에는 누르면 넣고 되건다
let room=-1,tidy=false,moving=false;
const el=(t,o={},...k)=>{const e=Object.assign(document.createElement(t),o);e.append(...k);return e};
const btn=(className,name,onclick,...k)=>{const b=el('button',{className,onclick},...k);b.setAttribute('aria-label',name);return b};
const img=src=>el('img',{src,alt:''}),art=i=>`art/l${i+1}.svg`,tilt=t=>[-.8,.6,-.3,.9,-.6][t.id%5];
const html=(e,s)=>(e.insertAdjacentHTML('beforeend',s),e);
const PEG=t=>`<svg class="peg" viewBox="0 0 20 38"><path d="M4 2h12l1.500 14L16 36h-4.500L10 26 8.500 36H4L2.500 16z" fill="${COLORS[[0,2,5,4,8,1][t.id%6]][1]}" stroke="#26302D" stroke-width="1.800" stroke-linejoin="round"/><path d="M3 15.500h14" stroke="#26302D" stroke-width="1.800"/></svg>`;
const ARROW=up=>`<span class="go"><svg class="i" viewBox="0 0 24 24"><path d="${up?'M12 19V5M6 11l6-6 6 6':'M12 5v14M6 13l6 6 6-6'}"/></svg></span>`;
const of=(i,gone)=>items.filter(t=>t.thumb&&t.pic===i&&!!t.gone===gone).sort((a,b)=>gone?b.gone-a.gone:b.at-a.at);
function home(){room=-1;tidy=false;$('#home').hidden=false;$('#room').hidden=true;$('#up').setAttribute('aria-label','첫 화면으로');
  $('#home').replaceChildren(...NAMES.map((name,i)=>{const mine=of(i,false),s=el('div',{className:'spot'+(mine.length?' rope':'')});
    if(!mine.length){s.append(btn('pad',(of(i,true).length?'':'새 종이, ')+name,()=>of(i,true).length?enter(i):open(i),img(art(i))));return s}
    const b=btn('',name+' 묶음',()=>enter(i));
    mine.slice(0,4).reverse().forEach((t,k,a)=>{const back=a.length-1-k,p=el('span',{className:'sheet'},img(t.thumb));p.style.setProperty('--r',(back?[0,3.2,-3.4,6][back]:tilt(t))+'deg');b.append(p)});
    s.append(b);html(s,PEG(mine[0]));return s}));
  if(innerWidth<innerHeight)document.querySelectorAll('.spot.rope').forEach(s=>{const y=(s.clientHeight-22-s.firstChild.offsetHeight)/2;s.style.backgroundPosition=`0 ${y}px`;s.lastChild.style.top=y+1+'px'})}
function enter(i){room=i;tidy=false;$('#home').hidden=true;$('#room').hidden=false;$('#up').setAttribute('aria-label','그림 고르기로');show();$('#wall').scrollTop=0}
function show(){const mine=of(room,false),gone=of(room,true),n=mine.length,wide=innerWidth>innerHeight,wall=$('#wall');
  $('#room').classList.toggle('tidy',tidy);wall.classList.toggle('many',n>(wide?6:4));
  wall.style.setProperty('--n',wide?(n<4?Math.max(n,1):n<7?3:4):n<2?1:2);wall.style.setProperty('--w',n<2?(wide?'min(600px,(100dvh - 302px - var(--top))*1.339)':'330px'):n<3&&wide?'min(470px,(100dvh - 302px - var(--top))*1.339)':n<7&&wide?'322px':'100%');
  wall.replaceChildren(...mine.map(t=>{const b=btn('sheet',(tidy?'바구니에 넣기, ':'이어 칠하기, ')+NAMES[t.pic],()=>tidy?move(t,b):open(t.pic,t),img(t.thumb)),h=el('div',{className:'hang rope'},b);
    b.dataset.id=t.id;h.style.setProperty('--r',tilt(t)+'deg');if(tidy)html(b,ARROW(false));return html(h,PEG(t))}));
  $('#kept').replaceChildren(...(tidy?gone.map(t=>{const b=btn('sheet','다시 걸기, '+NAMES[t.pic],()=>move(t,b),img(t.thumb));b.dataset.id=t.id;return html(b,ARROW(true))}):[btn('pad','새 종이, '+NAMES[room],()=>open(room),img(art(room)))]));
  $('#box').setAttribute('aria-pressed',tidy);$('#box').hidden=!n&&!gone.length;$('#box').innerHTML=basket(gone.length,tidy)}
// 바구니: 넣은 그림이 있으면 종이가 삐죽 보인다. 고르면 색 단추처럼 흰 테와 진한 테
function basket(n,on){const body='M18 58h96l-11 58a8 8 0 0 1-8 6H37a8 8 0 0 1-8-6z',rim='M14 48h104a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4v-8a4 4 0 0 1 4-4z',ink='#26302D';
  const p=(d,f,w=2.500,s=ink)=>`<path d="${d}" fill="${f}" stroke="${s}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
  return `<svg viewBox="0 0 132 132">${on?p(body+rim,'none',17)+p(body+rim,'none',11,'#fff'):''}${n>1?p('M66 52 74 14l40 9-7 33z','#fff'):''}${n?p('M24 52 20 20l46-6 5 40z','#fff')+p('M30 27l26-3M31 35l18-2','none',3,'#5BBCEB'):''}${p(body,'#D9A566')}${p('M22 78h88M26 97h80M44 64l5 57M66 64v57M88 64l-5 57','none',2,'#8A5230')}${p(body,'none')}${p(rim,'#E8BD84')}</svg>`}
// 넣고 거는 움직임: 그 종이가 실제로 옮겨 간다
function move(t,b){if(moving)return;moving=true; // 두 번 눌러 옆 그림까지 넣지 않게
  const from=b.getBoundingClientRect(),f=el('div',{className:'fly sheet'},img(t.thumb));Object.assign(f.style,{left:from.left+'px',top:from.top+'px',width:from.width+'px'});
  trash(t,!t.gone);show();document.body.append(f);
  const to=document.querySelector(`#room [data-id="${t.id}"]`),r=to.getBoundingClientRect();to.style.opacity=0;
  requestAnimationFrame(()=>requestAnimationFrame(()=>{f.style.transformOrigin='0 0';f.style.transform=`translate(${r.left-from.left}px,${r.top-from.top}px) scale(${r.width/from.width})`}));
  setTimeout(()=>{f.remove();to.style.opacity='';moving=false},440)}
const list=()=>room<0?home():show();
$('#box').onclick=()=>{tidy=!tidy;show()};$('#up').onclick=()=>room<0?lobby(true):home();
function pick(){loading++;finish();const t=item;item=null;
  if(t?.raw&&cells){if(blank(t.raw))drop(t);else t.thumb=thumb($('#c'),linePic)}
  $('#draw').hidden=true;$('#pick').hidden=false;if(of(cur,false).length+of(cur,true).length)enter(cur);else home();packAll()}

// 자리: 오른손이고 가로면 팔레트가 오른쪽. 되돌리기는 다시 하기가 없어서, 그리는 손이 스치지 않게 그림의 왼쪽에 둔다
document.body.classList.toggle('right',!lefty);
const right=()=>!lefty&&innerWidth>innerHeight;
function seat(){$(right()?'#top':'#fix').append($('#undo'));fit();state()}
// 종이 놓기, 두 손가락 확대
// 가장 크게: 그림의 점 하나가 화면의 4pt. 화면이 작을수록 배율이 커져서, 휴대폰에서도 작은 칸이 iPad만큼 커진다(적어도 5배)
const most=()=>Math.max(5,4/base);
function apply(){const d=$('#desk'),w=W*base*view.s,h=H*base*view.s,lim=(v,p,q)=>q<=p?(p-q)/2:Math.min(12,Math.max(p-q-12,v));
  view.x=lim(view.x,d.clientWidth,w);view.y=lim(view.y,d.clientHeight,h);
  $('#paper').style.cssText=`width:${W*base}px;height:${H*base}px;transform:translate(${view.x}px,${view.y}px) scale(${view.s})`}
function fit(){const d=$('#desk'),p=innerWidth>innerHeight?24:0;base=Math.min((d.clientWidth-(right()?12:p))/W,(d.clientHeight-p)/H);view={s:1,x:0,y:0};apply()}
addEventListener('resize',()=>$('#draw').hidden||seat());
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
function start(e){const[x,y]=at(e);if(sip){aim=e.pointerId;return}if(!cells||x<0||y<0||x>=W||y>=H)return;
  // shortcut: 되돌리기는 그림 전체를 12번까지 보관(한 장 약 4MB), 더 필요하면 칠한 부분만 보관
  // 칸을 바꾸기(setMask) 전에 그림을 꼭 읽는다: iPad는 그리기를 미뤄 두어서, 안 읽고 칸을 바꾸면 앞에 칠한 칸이 빠진다
  undo.push(paint.getImageData(0,0,W,H));if(undo.length>12)undo.shift();
  setMask(cells[(y|0)*W+(x|0)]);const w=width(e);stroke={id:e.pointerId,pen:e.pointerType==='pen',t:e.timeStamp,x,y,w};mark(x,y,x,y,w,4);state()}
const forget=()=>{fingers.clear();pinch=aim=null};
// 스포이드: 손을 뗀 자리의 색. 두 손가락으로 확대하려던 손은 집지 않는다. 크레용 결은 흰색 쪽으로만 밝아지므로, 누른 점이 될 수 있는 색 가운데 둘레에 가장 많은 것이 칠한 색 그대로다
function hueAt(x,y){if(x<0||y<0||x>=W||y>=H)return;const R=10,d=paint.getImageData((x|0)-R,(y|0)-R,2*R+1,2*R+1).data,mid=(R*(2*R+1)+R)*4,p=d.slice(mid,mid+4),n=new Map;if(p[3]<128)return;
  for(let i=0;i<d.length;i+=4)if(d[i+3]===255){const v=d[i]<<16|d[i+1]<<8|d[i+2];n.set(v,(n.get(v)||0)+1)}
  const from=v=>{const c=[v>>16,v>>8&255,v&255],k=c.indexOf(Math.min(...c)),t=Math.max(0,(p[k]-c[k])/(256-c[k]));return t<.13&&c.every((a,k)=>Math.abs(a+(255-a)*t-p[k])<4)};
  const all=[...n].sort((a,b)=>b[1]-a[1]),v=(p[3]===255&&all.find(([v])=>from(v))||all[0])?.[0];return v===undefined?v:'#'+v.toString(16).padStart(6,'0').toUpperCase()}
function sipUp(e){const h=hueAt(...at(e));if(!h)return;
  let i=COLORS.findIndex((c,i)=>c[1]===h&&i>=TUBES);if(i<0){const q=find(h);addMix(blend(q)===h?q:{...q,hex:h});palette();i=COLORS.length-1}choose(i);drip(e.clientX,e.clientY)}
desk.onpointerdown=e=>{if(e.button)return;try{desk.setPointerCapture(e.pointerId)}catch{}
  const now=e.timeStamp;
  if(e.pointerType==='pen'){
    if(stroke?.pen)finish();else if(stroke)back1();else if(now-palmAt<SOON&&back1())save();
    palmAt=-SOON;stroke=null;penSeen=true;forget();return start(e)}
  if(stroke?.pen||palm(e))return;
  for(const[id,f]of fingers)if(now-f.t>STALE)fingers.delete(id);
  if(!fingers.size){pinch=null;finish()}
  fingers.set(e.pointerId,{x:e.clientX,y:e.clientY,t:now});
  if(fingers.size===2){aim=null;if(stroke){back1();stroke=null}const t=two();pinch={...t,v:{...view}};return}
  if(fingers.size>2||pinch)return;start(e)};
desk.onpointermove=e=>{if(e.pointerType!=='pen'){if(!fingers.has(e.pointerId))return;fingers.set(e.pointerId,{x:e.clientX,y:e.clientY,t:e.timeStamp})}
  if(pinch){if(fingers.size<2)return;const t=two(),s=Math.min(most(),Math.max(1,pinch.v.s*t.d/pinch.d)),k=s/pinch.v.s;view={s,x:t.x-(pinch.x-pinch.v.x)*k,y:t.y-(pinch.y-pinch.v.y)*k};apply();return}
  if(stroke?.id!==e.pointerId)return;
  if(palm(e)&&e.timeStamp-stroke.t<SOON){back1();stroke=null;fingers.delete(e.pointerId);return state()} // 닿자마자 넓어진 손바닥
  for(const p of e.getCoalescedEvents?.().length?e.getCoalescedEvents():[e]){const[x,y]=at(p),w=width(p);mark(stroke.x,stroke.y,x,y,w);Object.assign(stroke,{x,y,w})}};
desk.onpointerup=desk.onpointercancel=e=>{fingers.delete(e.pointerId);if(!fingers.size)pinch=null;if(aim===e.pointerId){aim=null;if(e.type==='pointerup')sipUp(e)}
  if(stroke?.id===e.pointerId){const cancel=e.type==='pointercancel';
    if(!stroke.pen&&cancel&&penSeen&&e.timeStamp-stroke.t<SOON){back1();stroke=null} // iPad가 스스로 거둔 손바닥
    else{if(!stroke.pen)palmAt=cancel?e.timeStamp:stroke.t;finish()}}state()};
// up이 어디론가 사라져도, 화면에 닿은 손이 하나도 없으면 남은 기록을 비운다
for(const t of['touchend','touchcancel'])document.addEventListener(t,e=>{if(!e.touches.length){forget();finish()}});

// 펜을 쥔 손의 옆면이 단추나 접시에 닿아도 눌리지 않게: 칠하는 동안과 손을 뗀 뒤 0.3초. 그때 닿은 손은 나중에 떼도 누른 것이 아니다.
let inkAt=-1e4,brushed=false;const busy=()=>!!stroke||performance.now()-inkAt<300;
for(const t of['pointermove','pointerup','pointercancel'])desk.addEventListener(t,e=>{if(e.isTrusted&&(stroke||t!=='pointermove'))inkAt=performance.now()});
for(const t of['pointerdown','click'])$('#tools').addEventListener(t,e=>{if(!e.isTrusted)return;if(t==='pointerdown')brushed=busy();if(t==='click'&&!e.detail||!brushed&&!busy())return;e.stopPropagation();e.preventDefault()},true);

// 도구는 그림(img/)이다. 물감과 붓털은 흑백 그림에 지금 색을 입힌다. 고른 것은 흰 테와 진한 테를 두른다
const INK='#26302D',WHITE='#FFFFFF',RIM='#5B3218';
const IMG={};for(const n of['dab','shine','rub','dish','rubber','dropper','brush','bristle'])(IMG[n]=new Image).onload=()=>state();for(const n in IMG)IMG[n].src=`img/${n}.${n==='dish'?'webp':'png'}`;
const got=(...l)=>l.every(n=>IMG[n].complete&&IMG[n].naturalWidth); // 덜 받은 그림도 너비는 먼저 알려 주므로 다 받았는지까지 본다
const pads=[0,1,2].map(()=>mk(1,1).getContext('2d')),pad=(k,w,h)=>{const x=pads[k];x.canvas.width=w;x.canvas.height=h;return x}; // 칠할 때마다 다시 그리므로 밑그림 판은 돌려 쓴다
function tint(i,hex){const w=i.naturalWidth,h=i.naturalHeight,x=pad(0,w,h);x.drawImage(i,0,0);x.globalCompositeOperation='multiply';x.fillStyle=hex;x.fillRect(0,0,w,h);x.globalCompositeOperation='destination-in';x.drawImage(i,0,0);return x.canvas}
const clean=c=>{const x=c.getContext('2d');x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,c.width,c.height);x.translate(c.width/2,c.height/2);return x};
const disc=(x,r,f)=>{x.beginPath();x.arc(0,0,r,0,7);x.fillStyle=f;x.fill()},rim=(x,r)=>{disc(x,r+9,RIM);disc(x,r+5,WHITE)};
const shade=(x,on)=>{x.shadowColor=on?'#4b3a2470':'transparent';x.shadowBlur=on?6:0;x.shadowOffsetX=on?2:0;x.shadowOffsetY=on?4:0};
function dab(c,r,hex,on){const x=clean(c);if(on)rim(x,r);shade(x,!on);disc(x,r-2,hex);shade(x,false);if(got('dab','shine')){x.drawImage(tint(IMG.dab,hex),-r,-r,2*r,2*r);x.drawImage(IMG.shine,-r,-r,2*r,2*r)}}
// 그림 i를 가운데에. 고르면 그림 모양을 따라 테를 두른다
function tool(x,i,w,h,on){const put=()=>x.drawImage(i,-w/2,-h/2,w,h);if(!on){shade(x,true);put();shade(x,false);return}
  for(const[p,c]of[[8,RIM],[5,WHITE]]){const t=pad(2,w+40,h+40);for(let a=0;a<6.28;a+=.3)t.drawImage(i,20+Math.cos(a)*p,20+Math.sin(a)*p,w,h);t.globalCompositeOperation='source-in';t.fillStyle=c;t.fillRect(0,0,w+40,h+40);x.drawImage(t.canvas,-w/2-20,-h/2-20)}put()}
// 붓 셋과 점 붓: [너비, 높이]. 지우개는 고른 붓의 굵기로 지우므로, 그동안 나머지 붓은 흐리게 두고 테는 지우개에만 두른다
const BRUSH_AT=[[78,96],[54,92],[34,84],[40,80]];
function brushOn(c,n,fill,on){const x=clean(c),[w,h]=BRUSH_AT[n];if(!got('brush','bristle'))return;
  const t=pad(1,80,234);t.drawImage(IMG.brush,0,-170);t.drawImage(tint(IMG.bristle,fill),0,-170);t.globalCompositeOperation='destination-in';t.beginPath();t.roundRect(0,0,80,254,16);t.fill();
  const l=n===DOTS?-15:0;x.translate(l,-2);tool(x,t.canvas,w,h,on);x.translate(-l,2);if(n!==DOTS)return;
  x.strokeStyle=RIM+'55';x.lineWidth=1.5;for(const[a,b,r]of[[10,-26,6],[25,-8,6.5],[11,8,5.5],[27,24,6],[10,34,5]]){x.beginPath();x.arc(a,b,r,0,7);x.fillStyle=fill;x.fill();x.stroke()}}
const rubber=(c,on)=>{const x=clean(c);if(got('rubber'))tool(x,IMG.rubber,76,72,on)};
// 스포이드: 유리관에 지금 붓의 색이 담겨 있다
function dropper(c,on){const x=clean(c);if(!got('dropper'))return;const t=pad(1,268,324),l=(w,...p)=>{t.lineWidth=w;t.beginPath();p.forEach(q=>t.lineTo(...q));t.stroke()};t.drawImage(IMG.dropper,0,0);t.globalCompositeOperation='source-atop';t.lineCap='round';
  t.globalAlpha=.82;t.strokeStyle=COLORS[color][1];l(38,[50,262],[96,190]);l(20,[24,300],[50,262]);t.globalAlpha=.55;t.strokeStyle=WHITE;l(5,[46,250],[82,194]);tool(x,t.canvas,72,87,on)}
const choose=i=>{color=i;erase=sip=false;state()};
// 같은 물감을 이어서 두 번 누르면 그 색을 들고 섞으러 간다. 다른 색을 빨리 바꿔 누르는 것은 두 번이 아니다
let hitAt=[-1,0];const pickUp=(i,t)=>{const two=hitAt[0]===i&&t-hitAt[1]<400;hitAt=[i,t];choose(i);if(two)toMix()};
const swatch=(i,box,w,h)=>{const b=btn('',COLORS[i][0],e=>pickUp(i,e.timeStamp),mk(w,h));b.dataset.c=i;$(box).prepend(b)};
let mixes=[];function palette(){mixes=shelf.all.mixes;COLORS.length=pats.length=PAN;$('#mine').replaceChildren();mixes.forEach((q,k)=>{setColor(PAN+k,'만든 색 '+(mixes.length-k),hue(q));swatch(PAN+k,'#mine',140,132)})} // 새것이 맨 앞
[...ORDER].map((c,k)=>[c,TUBES+k]).reverse().forEach(([c,i])=>{setColor(i,PAINTS[c],TUBE[c]);swatch(i,'#colors',152,140)});palette();color=TUBES+1;
// 되돌리기도 들고 다녀온다: 사람마다 한 벌, 앞뒤 그림에서 달라진 점들만. 그림 저장(kids-coloring)을 건드리지 않게 따로 둔다. 못 담아도 그림은 그대로라 그냥 간다
const undoDb=(mode,f)=>new Promise((ok,no)=>{const r=indexedDB.open('kids-coloring-undo',1);r.onupgradeneeded=()=>r.result.createObjectStore('undo');r.onerror=()=>no(r.error);
  r.onsuccess=()=>{const d=r.result;try{const t=d.transaction('undo',mode),q=f(t.objectStore('undo'));t.oncomplete=()=>{d.close();ok(q.result)};t.onabort=()=>{d.close();no(t.error)}}catch(e){d.close();no(e)}}});
const px=d=>new Uint32Array(d.data.buffer),shot=()=>paint.getImageData(0,0,W,H);
const steps=()=>{const l=[...undo,shot()].map(px);return l.slice(0,-1).map((a,k)=>{const b=l[k+1];let s=0,e=a.length;while(s<e&&a[s]===b[s])s++;while(e>s&&a[e-1]===b[e-1])e--;return{s,d:a.slice(s,e)}})};
const unstep=l=>{let b=px(shot());return l.reduceRight((o,{s,d})=>{b=b.slice();b.set(d,s);return[new ImageData(new Uint8ClampedArray(b.buffer),W,H),...o]},[])};
const keepUndo=(id,at)=>undoDb('readwrite',s=>undo.length?s.put({pic:cur,id,at,steps:steps()},me):s.delete(me)).catch(oops);
const takeUndo=()=>undoDb('readwrite',s=>{const q=s.get(me);s.delete(me);return q}).catch(oops); // 한 번 꺼내면 지운다
// 섞으러 갔다가 칠하던 그림으로: 주소의 at = [그림, 번호(새 종이면 0), 붓, 색, 확대]. 저장이 끝난 것을 보고 간다. 담지 못하면 그림을 잃으므로 가지 않는다
// 다 지운 그림은 돌아올 때 없어지므로(begin) 새 종이로 적는다. 가는 사이에는 칠하지 못하게 한다
async function toMix(){finish();const n=++loading,t=item,id=t&&!(t.raw&&blank(t.raw))?t.id:0;document.body.inert=true;addEventListener('pagehide',()=>document.body.inert=false,{once:true});
  try{await Promise.all([t?.raw&&store('readwrite',l=>l.put({id:t.id,pic:t.pic,at:t.at,raw:t.raw},[me,t.id])),keepUndo(id,id&&t.at)])}catch(e){document.body.inert=false;return oops(e)}if(n!==loading)return document.body.inert=false;
  const p=new URLSearchParams(location.search);p.set('at',JSON.stringify([cur,id,brush,color,[view.s,view.x,view.y].map(v=>+v.toFixed(3))]));location.href='mix.html?'+p}
async function fromMix(){const was=await takeUndo(),p=new URLSearchParams(location.search),at=p.get('at'),fresh=p.has('new');if(!at)return;p.delete('at');p.delete('new');history.replaceState(null,'','./'+(p.size?'?'+p:''));
  let v;try{v=JSON.parse(at)}catch{}const[pic,id,b,c,z]=Array.isArray(v)?v:[];if(COLORS[c]&&c>=TUBES)color=c;if(fresh&&mixes.length)color=COLORS.length-1;state();const t=items.find(t=>t.id===id&&t.pic===pic&&!t.gone);lobby(false);
  if(!PICS[pic]||id&&!t)return;if(b>=0&&b<SIZE.length)brush=b;await open(pic,t);if(item===(t||null)&&!undo.length&&!stroke&&was&&was.pic===pic&&was.id===id&&was.at===(t?t.at:0)){undo=unstep(was.steps);state()}if(z?.every(Number.isFinite)&&z[0]>=1){view={s:Math.min(z[0],most()),x:z[1],y:z[2]};apply()}}
// 붓에 색이 묻는다: 방울이 (x,y)에서 고른 붓으로 옮겨 간다. 보여 주기만 할 뿐, 색은 이미 바뀌어 있어 바로 칠할 수 있다
const DROP='M0-30C10-14 20-4 20 9A20 20 0 0 1-20 9C-20-4-10-14 0-30Z';
function drip(x,y){if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;$('#drip')?.remove();const b=$(`.b[data-b="${brush}"] canvas`),r=b.getBoundingClientRect(),d=html(el('div',{id:'drip'}),`<svg viewBox="-26 -36 52 72"><path d="${DROP}" fill="${COLORS[color][1]}" stroke="${INK}" stroke-width="4"/></svg>`),X=r.x+r.width/2,Y=r.y+r.height/2;document.body.append(d);
  d.animate([{transform:`translate(${x}px,${y}px) scale(.5)`},{transform:`translate(${(x+X)/2+26}px,${Math.min(y,Y)-20}px) scale(1)`,offset:.45},{transform:`translate(${X}px,${Y}px) scale(.55)`}],{duration:520,easing:'ease-in-out'}).onfinish=()=>{d.remove();b.animate([{transform:'none'},{transform:'scale(1.3)'},{transform:'none'}],240)}}
document.querySelectorAll('.b').forEach(b=>b.onclick=()=>{brush=+b.dataset.b;sip=false;state()});
$('#rub').onclick=()=>{erase=!erase;sip=false;state()};$('#sip').onclick=()=>{sip=!sip;erase=false;state()};$('#undo').onclick=()=>{if(back1())save();state()};$('#mix').onclick=toMix;
$('#back').onclick=pick;$('#print').onclick=()=>print();
function state(){const free=!erase&&!sip; // 고른 도구 표시는 붓, 지우개, 스포이드 가운데 하나에만
  for(const b of document.querySelectorAll('[data-c]')){const i=+b.dataset.c,on=free&&i===color,h=COLORS[i][1],m=i>=PAN,key=[h,on,got('dab','shine')].join();b.setAttribute('aria-pressed',on);if(b.key!==key){b.key=key;dab(b.firstChild,m?on?55:54:on?59:57,h,on)}} // 만든 색이 많아도 바뀐 것만 다시 그린다
  const q=mixes[color-PAN];$('#ratio').innerHTML=q&&!q.hex?bars(q):'';if(got('rub','dish')){const x=clean($('#mix canvas'));tool(x,IMG.dish,132,132);x.drawImage(IMG.rub,-42,-42,84,84)}
  for(const b of document.querySelectorAll('.b')){const n=+b.dataset.b,on=free&&n===brush;b.setAttribute('aria-pressed',on);b.style.opacity=erase&&n!==brush?.4:1;brushOn(b.firstChild,n,erase?WHITE:COLORS[color][1],on)}
  $('#rub').setAttribute('aria-pressed',erase);rubber($('#rub canvas'),erase);$('#sip').setAttribute('aria-pressed',sip);dropper($('#sip canvas'),sip);$('#undo').style.opacity=undo.length?1:.42}
// 첫 화면: 연습하기는 mix.html, 작품 그리기는 그림 열둘. 거기서 뒤로 누르면 다시 여기로
const lobby=on=>{$('#first').hidden=!on;$('#pick').hidden=on;if(!on)home()};
$('#to-practice').onclick=()=>location.href='mix.html'+location.search;$('#to-picture').onclick=()=>lobby(false);
let ready=false;state();begin().catch(oops).then(()=>{ready=true;$('#pick').hidden||list();return fromMix()}).then(packAll);
addEventListener('resize',()=>$('#pick').hidden||list());
