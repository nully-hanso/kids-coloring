const W=1200,H=896,$=s=>document.querySelector(s);
const PICS=['1-기덕쿵-호랑이','2-이순신-장군','3-체스','4-타지마할','5-기차','6-요리'];
const NAMES=['기덕쿵 호랑이','이순신 장군','체스','타지마할','기차','요리'];
const COLORS=[['빨강','#E0352B'],['주황','#FF7F11'],['노랑','#FFD000'],['연두','#8FCB2E'],['초록','#1F8A4C'],['하늘','#5BBCEB'],['파랑','#1F5FC4'],['보라','#8B3FB0'],['분홍','#F5779F'],['살구','#FFC79A'],['갈색','#8A5230'],['검정','#2E2E33']];
const SIZE=[28,12,5,30],DOTS=3; // 화면 pt. 넷째(DOTS)는 점 붓이 점을 흩는 폭
const mk=(w=W,h=H)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const paint=$('#c').getContext('2d'),tmp=mk().getContext('2d'),mask=mk().getContext('2d');
let cur=0,color=1,brush=1,erase=false,sip=false,aim=null,tour=null,cells=null,maskId=0,undo=[],stroke=null,view={s:1,x:0,y:0},base=1,loading=0,linePic=null;

// 크레용 결: 같은 자리는 늘 같은 결이라 여러 번 문질러도 얼룩지지 않는다
const pat=hex=>{
  const c=mk(256,256),x=c.getContext('2d'),d=x.createImageData(256,256),rgb=[1,3,5].map(i=>parseInt(hex.substr(i,2),16));
  let r=7;const rnd=()=>(r=r*16807%2147483647)/2147483647;
  const g=Array.from({length:256*256},rnd);
  for(let y=0;y<256;y++)for(let i=0;i<256;i++){
    const n=(g[y*256+i]+g[y*256+(i+1)%256]+g[((y+1)%256)*256+i]+g[((y+1)%256)*256+(i+2)%256])/4;
    const t=Math.max(0,n-.5)*.22,k=(y*256+i)*4;for(let j=0;j<3;j++)d.data[k+j]=rgb[j]+(255-rgb[j])*t;d.data[k+3]=255}
  x.putImageData(d,0,0);return paint.createPattern(c,'repeat')},pats=COLORS.map(([,hex])=>pat(hex));
const setColor=(i,name,hex)=>{if(COLORS[i]?.[1]!==hex)pats[i]=hex&&pat(hex);COLORS[i]=[name,hex]}; // 열두 색 뒤에 섞은 색을 더하거나 바꾼다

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
function save(){if(tour)return; // 안내에서 칠한 것은 남기지 않는다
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
  const[rest,live]=await Promise.all([store('readonly',(l,a)=>a.getAll(mine())),store('readonly',l=>l.getAll(mine()))]),lines=await Promise.all(live.map(v=>load(`art/l${v.pic+1}.png`)));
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
  $('#pick').hidden=true;$('#draw').hidden=false;$('#line').src=$('#sheetprint img').src=`art/l${i+1}.png`;
  paint.clearRect(0,0,W,H);seat();
  try{
    const [m,l,s]=await Promise.all([load(`art/c${i+1}.png`),load(`art/l${i+1}.png`),t&&!raw&&store('readonly',(l,a)=>a.get([me,t.id])).then(v=>picture(v.png))]);if(n!==loading)return;
    const x=mk().getContext('2d',{willReadFrequently:true});x.drawImage(m,0,0);
    if(raw)paint.putImageData(raw,0,0);else if(s)paint.drawImage(s,0,0);
    const d=x.getImageData(0,0,W,H).data,c=new Uint16Array(W*H);for(let k=0;k<c.length;k++)c[k]=d[k*4]*256+d[k*4+1];cells=c;linePic=l;if(mixing&&!shelf.all.guided)startTour();
  }catch(e){console.warn('그림을 못 엶',e);if(n===loading)pick()}} // 빈 종이로 열면 옛 그림을 덮게 되므로 돌아간다
async function picture(b){const u=URL.createObjectURL(b);try{return await load(u)}finally{URL.revokeObjectURL(u)}}
// 갤러리: 처음은 그림 여섯 자리, 누르면 그 그림을 칠한 것만 걸린 벽. 바구니를 연 동안에는 누르면 넣고 되건다
let room=-1,tidy=false,moving=false;
const el=(t,o={},...k)=>{const e=Object.assign(document.createElement(t),o);e.append(...k);return e};
const btn=(className,name,onclick,...k)=>{const b=el('button',{className,onclick},...k);b.setAttribute('aria-label',name);return b};
const img=src=>el('img',{src,alt:''}),art=i=>`art/l${i+1}.png`,tilt=t=>[-.8,.6,-.3,.9,-.6][t.id%5];
const html=(e,s)=>(e.insertAdjacentHTML('beforeend',s),e);
const PEG=t=>`<svg class="peg" viewBox="0 0 20 38"><path d="M4 2h12l1.500 14L16 36h-4.500L10 26 8.500 36H4L2.500 16z" fill="${COLORS[[0,2,5,4,8,1][t.id%6]][1]}" stroke="#26302D" stroke-width="1.800" stroke-linejoin="round"/><path d="M3 15.500h14" stroke="#26302D" stroke-width="1.800"/></svg>`;
const ARROW=up=>`<span class="go"><svg class="i" viewBox="0 0 24 24"><path d="${up?'M12 19V5M6 11l6-6 6 6':'M12 5v14M6 13l6 6 6-6'}"/></svg></span>`;
const of=(i,gone)=>items.filter(t=>t.thumb&&t.pic===i&&!!t.gone===gone).sort((a,b)=>gone?b.gone-a.gone:b.at-a.at);
function home(){$('#mix').hidden=false;room=-1;tidy=false;$('#home').hidden=false;$('#room').hidden=$('#up').hidden=true;
  $('#home').replaceChildren(...NAMES.map((name,i)=>{const mine=of(i,false),s=el('div',{className:'spot'+(mine.length?' rope':'')});
    if(!mine.length){s.append(btn('pad',(of(i,true).length?'':'새 종이, ')+name,()=>of(i,true).length?enter(i):open(i),img(art(i))));return s}
    const b=btn('',name+' 묶음',()=>enter(i));
    mine.slice(0,4).reverse().forEach((t,k,a)=>{const back=a.length-1-k,p=el('span',{className:'sheet'},img(t.thumb));p.style.setProperty('--r',(back?[0,3.2,-3.4,6][back]:tilt(t))+'deg');b.append(p)});
    s.append(b);html(s,PEG(mine[0]));return s}));
  if(innerWidth<innerHeight)document.querySelectorAll('.spot.rope').forEach(s=>{const y=(s.clientHeight-28-s.firstChild.offsetHeight)/2;s.style.backgroundPosition=`0 ${y}px`;s.lastChild.style.top=y+1+'px'})}
function enter(i){$('#mix').hidden=true;room=i;tidy=false;$('#home').hidden=true;$('#room').hidden=$('#up').hidden=false;show();$('#wall').scrollTop=0}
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
// 색 섞기 입구: 물감 자리가 단계(보여 주는 차례대로). 마친 단계만 색이 찬다
{const d=shelf.all.done,C=[[1,'#3B8B4C'],[2,'#E8650F'],[3,'#F196B7'],[4,'#FCD202'],[5,'#0D5AC9'],[6,'#8A5230'],[8,'#F7C2A0'],[7,'#E82721']],P=[[19,45],[24,26],[40,14],[59,12],[78,16],[93,29],[97,47],[82,60]];
$('#mix').innerHTML=`<svg viewBox="0 0 112 80"><path d="M56 3C88 3 109 20 109 41 109 62 90 76 72 75 60 74 62 62 53 60 43 58 40 68 28 66 12 63 3 53 3 40 3 18 26 3 56 3Z" fill="#FBFAF6" stroke="#26302D" stroke-width="3" stroke-linejoin="round"/><ellipse cx="55" cy="40" rx="9" ry="7" fill="#D9E3DE" stroke="#26302D" stroke-width="2.500"/>${P.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="8" fill="${d.includes(C[i][0])?C[i][1]:'#fff'}" stroke="#26302D" stroke-width="2.500"/>`).join('')}</svg>`;$('#mix').onclick=()=>location.href='mix.html'+location.search}
$('#box').onclick=()=>{tidy=!tidy;show()};$('#up').onclick=home;
function pick(){loading++;endTour();finish();const t=item;item=null;
  if(t?.raw&&cells){if(blank(t.raw))drop(t);else t.thumb=thumb($('#c'),linePic)}
  $('#draw').hidden=true;$('#pick').hidden=false;if(of(cur,false).length+of(cur,true).length)enter(cur);else home();packAll()}

// 자리: 오른손이고 가로면 팔레트가 오른쪽. 되돌리기는 다시 하기가 없어서, 그리는 손이 스치지 않게 그림의 왼쪽에 둔다
document.body.classList.toggle('right',!lefty);
const right=()=>!lefty&&innerWidth>innerHeight;
function seat(){$(right()?'#top':'#fix').append($('#undo'));fit();state()}
// 종이 놓기, 두 손가락 확대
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
  let i=COLORS.findIndex((c,i)=>c?.[1]===h&&(mixing?i>=TUBES:i<TUBES));if(i<0){i=MINE[0];const q=find(h);push(blend(q)===h?q:{...q,hex:h});if(mixing)put()}choose(i);drip(e.clientX,e.clientY)}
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
  if(pinch){if(fingers.size<2)return;const t=two(),s=Math.min(5,Math.max(1,pinch.v.s*t.d/pinch.d)),k=s/pinch.v.s;view={s,x:t.x-(pinch.x-pinch.v.x)*k,y:t.y-(pinch.y-pinch.v.y)*k};apply();return}
  if(stroke?.id!==e.pointerId)return;
  if(palm(e)&&e.timeStamp-stroke.t<SOON){back1();stroke=null;fingers.delete(e.pointerId);return state()} // 닿자마자 넓어진 손바닥
  for(const p of e.getCoalescedEvents?.().length?e.getCoalescedEvents():[e]){const[x,y]=at(p),w=width(p);mark(stroke.x,stroke.y,x,y,w);Object.assign(stroke,{x,y,w})}};
desk.onpointerup=desk.onpointercancel=e=>{fingers.delete(e.pointerId);if(!fingers.size)pinch=null;if(aim===e.pointerId){aim=null;if(e.type==='pointerup')sipUp(e)}
  if(stroke?.id===e.pointerId){const cancel=e.type==='pointercancel';
    if(!stroke.pen&&cancel&&penSeen&&e.timeStamp-stroke.t<SOON){back1();stroke=null} // iPad가 스스로 거둔 손바닥
    else{if(!stroke.pen)palmAt=cancel?e.timeStamp:stroke.t;finish()}}state()};
// up이 어디론가 사라져도, 화면에 닿은 손이 하나도 없으면 남은 기록을 비운다
for(const t of['touchend','touchcancel'])document.addEventListener(t,e=>{if(!e.touches.length){forget();finish()}});

// 펜을 쥔 손의 옆면이 단추나 접시에 닿아도 눌리지 않게: 칠하는 동안과 손을 뗀 뒤 0.3초. 그때 닿은 손은 나중에 떼도 누른 것이 아니다. 안내의 가짜 누르기는 세지 않는다
let inkAt=-1e4,brushed=false;const busy=()=>!tour&&(!!stroke||performance.now()-inkAt<300);
for(const t of['pointermove','pointerup','pointercancel'])desk.addEventListener(t,e=>{if(e.isTrusted&&(stroke||t!=='pointermove'))inkAt=performance.now()});
for(const t of['pointerdown','click'])$('#tools').addEventListener(t,e=>{if(!e.isTrusted)return;if(t==='pointerdown')brushed=busy();if(t==='click'&&!e.detail||!brushed&&!busy())return;e.stopPropagation();e.preventDefault()},true);

// 도구: 스티커처럼. 모두 진한 테를 두르고, 고른 것은 더 크고 흰 테와 진한 테를 한 겹 더 두른다
const INK='#26302D',WHITE='#FFFFFF';
function sticker(c,path,w,fill,on,big=1,small=big){const x=c.getContext('2d'),k=on?big:small;x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,c.width,c.height);
  x.setTransform(k,0,0,k,c.width/2,c.height/2);x.lineCap=x.lineJoin='round';
  for(const[s,p]of on?[[INK,24],[WHITE,17],[INK,6],[fill,0]]:[[INK,6],[fill,0]]){x.strokeStyle=s;x.lineWidth=w+p/k;x.stroke(path)}}
const BLOB=new Path2D('M-34-20 30-32-34 3 38-9-28 29 38 15'),
  SWISH=new Path2D('M-2-15C9-8-9 8 2 15');
// 지우개: 종이 띠를 두른 네모. 스포이드와 헷갈리지 않게 반대쪽으로 기울인다
const RUB=new Path2D('M-19-24Q-19-33-10-33H10Q19-33 19-24V33H-19Z');
function rubber(c,on){const x=c.getContext('2d'),k=on?1:.88;x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,c.width,c.height);x.setTransform(k,0,0,k,c.width/2,c.height/2);x.rotate(-.3);x.lineJoin='round';x.lineCap='butt';
  for(const[s,p]of on?[[INK,24],[WHITE,17],[INK,6]]:[[INK,6]]){x.strokeStyle=s;x.lineWidth=p/k;x.stroke(RUB)}
  x.fillStyle='#F4F1EA';x.fill(RUB);x.fillStyle='#5C9FD0';x.fillRect(-19,-8,38,41);x.fillStyle=WHITE;x.fillRect(-19,6,38,12);
  x.strokeStyle=INK;x.lineWidth=3;x.beginPath();x.moveTo(-19,-8);x.lineTo(19,-8);x.stroke()}
// 스포이드: 유리관에 지금 붓의 색이 담겨 있다
const GLASS=new Path2D('M-17 17 8-8'),BULB=new Path2D('M13-13 20-20'),COLLAR=new Path2D('M0-14 14 0');
function dropper(c,on){const x=c.getContext('2d'),k=on?1:.88;x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,c.width,c.height);x.setTransform(k,0,0,k,c.width/2,c.height/2);x.lineCap=x.lineJoin='round';
  for(const[s,p]of on?[[INK,24],[WHITE,17],[INK,6]]:[[INK,6]])for(const[d,w]of[[GLASS,13],[BULB,20],[COLLAR,7]]){x.strokeStyle=s;x.lineWidth=w+p/k;x.stroke(d)}
  for(const[d,w,f]of[[GLASS,13,'#F4F1EA'],[new Path2D('M-17 17-3 3'),9,COLORS[color][1]],[BULB,20,'#F0869F'],[COLLAR,7,'#C9D2D4']]){x.strokeStyle=f;x.lineWidth=w;x.stroke(d)}}
const shelfNow=shelf.all,mixing=shelfNow.open; // 색 섞기 3단계까지 마친 사람은 다섯 물감과 접시, 그 전에는 열두 색
const paintButton=(i,box,w,h)=>{const b=document.createElement('button');b.dataset.c=i;b.setAttribute('aria-label',COLORS[i][0]);b.append(mk(w,h));b.onclick=()=>choose(i);$(box).append(b)};
const TUBES=12,PLATE=17,MINE=[18,19,20],MIX={}; // COLORS에서 열두 색 다음 자리: 물감 다섯, 접시, 내 색 셋. MIX = 그 색의 섞은 양
const plate=$('#plate');let bowl=null,dip=TUBES+1,held=null,trail=[]; // dip = 접시에 문지를 물감(마지막에 집은 것)
const choose=i=>{color=i;erase=sip=false;if(mixing&&i!==PLATE)dip=i;state()};
const pour=(i,name,q)=>{MIX[i]=q;setColor(i,name,q&&(q.hex||blend(q)))}; // hex = 스포이드로 집은 색 그대로(물감으로 똑같이 낼 수 없는 색). 양은 가장 가까운 것이라 접시에서 섞으면 그때부터 섞은 색
const push=q=>{for(const i of[20,19])pour(i,'내 색 '+(i-17),MIX[i-1]);pour(18,'내 색 1',q)}; // 내 색 첫 자리에 넣고 나머지는 한 칸씩 민다
$('#plate').hidden=$('#mine').hidden=!mixing;$('#low').classList.toggle('mixing',mixing);$('.b[data-b="3"]').hidden=!shelfNow.dots;
if(!mixing)for(let i=0;i<12;i++)paintButton(i,'#colors',136,124);
else{[...ORDER].forEach((c,k)=>{pour(TUBES+k,PAINTS[c],norm({[c]:1}));paintButton(TUBES+k,'#colors',136,124)});
  const b=btn('','접시 씻기',()=>{if(!bowl)return;keep();bowl=null;pour(PLATE,'접시',null);put();state()},mk(136,124));b.id='wash';$('#colors').append(b); // 씻으면 섞은 색은 내 색으로 옮겨 남는다
  MINE.forEach((i,k)=>{pour(i,'내 색 '+(k+1),shelfNow.mine[k]||null);paintButton(i,'#mine',92,84)});
  bowl=shelfNow.bowl;pour(PLATE,'접시',bowl);color=bowl?PLATE:dip}
function put(){if(!tour)shelf.put({bowl,mine:MINE.map(i=>MIX[i]).filter(Boolean)})}
function keep(){const h=COLORS[PLATE][1],at=MINE.find(i=>COLORS[i][1]===h);if(!at)push(bowl);if(color===PLATE)color=at||18;if(dip>=PLATE)dip=TUBES+1}
// 접시: 문지르면 마지막에 집은 물감이 섞이고, 톡 누르면 그 색을 집는다. 빈 접시는 톡 누르면 물감이 놓인다
const onPlate=e=>{const r=plate.getBoundingClientRect(),k=Math.min(r.width/280,r.height/268);return[(e.clientX-r.left-r.width/2)/k,(e.clientY-r.top-r.height/2)/k,performance.now()]};
plate.onpointerdown=e=>{if(held)return;try{plate.setPointerCapture(e.pointerId)}catch{}if(!bowl){bowl=MIX[dip];pour(PLATE,'접시',bowl)}held=onPlate(e);held.id=e.pointerId;trail=[held];drawPlate()};
plate.onpointermove=e=>{if(held?.id!==e.pointerId)return;const n=onPlate(e),d=Math.hypot(n[0]-held[0],n[1]-held[1]);if(d<3)return;n.id=e.pointerId;
  if(Math.hypot(n[0],n[1])<118&&!(tour&&dip===TUBES+2&&same(bowl,GREEN))){bowl=rub(bowl,MIX[dip],Math.min(d/100,(n[2]-held[2])*FAST));MIX[PLATE]=bowl;trail.push(n);if(trail.length>8)trail.shift()}held=n;drawPlate()};
plate.onpointerup=plate.onpointercancel=e=>{if(held?.id===e.pointerId)rubbed()};addEventListener('tt:pause',()=>held&&rubbed());
function rubbed(){held=null;trail=[];pour(PLATE,'접시',bowl);color=PLATE;erase=sip=false;put();state();const r=plate.getBoundingClientRect();drip(r.x+r.width/2,r.y+r.height/2)}
// 붓에 색이 묻는다: 방울이 (x,y)에서 고른 붓으로 옮겨 간다. 보여 주기만 할 뿐, 색은 이미 바뀌어 있어 바로 칠할 수 있다
function drip(x,y){if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;$('#drip')?.remove();const b=$(`.b[data-b="${brush}"] canvas`),r=b.getBoundingClientRect(),d=html(el('div',{id:'drip'}),`<svg viewBox="-26 -36 52 72"><path d="${DROP}" fill="${COLORS[color][1]}" stroke="${INK}" stroke-width="4"/></svg>`),X=r.x+r.width/2,Y=r.y+r.height/2;document.body.append(d);
  d.animate([{transform:`translate(${x}px,${y}px) scale(.5)`},{transform:`translate(${(x+X)/2+26}px,${Math.min(y,Y)-20}px) scale(1)`,offset:.45},{transform:`translate(${X}px,${Y}px) scale(.55)`}],{duration:520,easing:'ease-in-out'}).onfinish=()=>{d.remove();b.animate([{transform:'none'},{transform:'scale(1.3)'},{transform:'none'}],240)}}
document.querySelectorAll('.b').forEach(b=>b.onclick=()=>{brush=+b.dataset.b;sip=false;state()});
$('#rub').onclick=()=>{erase=!erase;sip=false;state()};$('#sip').onclick=()=>{sip=!sip;erase=false;state()};$('#undo').onclick=()=>{if(back1())save();state()};
$('#back').onclick=pick;$('#print').onclick=()=>print();
const DAB=new Path2D('M-3-2 3 2'),SPECK=new Path2D('M-9-20v.1M9-12v.1M-10 2v.1M10 10v.1M-7 22v.1');
const shine=(c,s)=>{const x=c.getContext('2d');x.strokeStyle='#ffffffb0';x.lineWidth=6*s;x.beginPath();x.arc(0,0,22*s,3.5,4.5);x.stroke()};
function drawPlate(){const x=plate.getContext('2d'),wet=MIX[dip]&&blend(MIX[dip]);x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,280,268);x.translate(140,134);x.lineJoin=x.lineCap='round';
  const o=(a,b,f,s,w)=>{x.beginPath();x.ellipse(0,0,a,b,0,0,7);x.fillStyle=f;x.fill();x.strokeStyle=s;x.lineWidth=w;x.stroke()};o(134,128,'#FBFAF6',INK,5);o(108,103,'#EFEDE4','#C9CBC0',3);
  const p=new Path2D('M-26-22 30-26 34 18-22 26Z');
  if(bowl){for(const[s,w]of!erase&&!sip&&color===PLATE?[[INK,98],[WHITE,90],[INK,78],[blend(bowl),71]]:[[INK,78],[blend(bowl),71]]){x.strokeStyle=x.fillStyle=s;x.lineWidth=w;x.stroke(p);x.fill(p)}
    if(!held){x.strokeStyle='#ffffffb0';x.lineWidth=7;x.beginPath();x.arc(0,0,46,3.5,4.5);x.stroke()}}
  if(trail.length>1){x.globalAlpha=.45;x.strokeStyle=wet;x.lineWidth=22;x.beginPath();trail.forEach(([a,b])=>x.lineTo(a,b));x.stroke();x.globalAlpha=1}
  // 붓: 지금 문지르면 무슨 물감이 섞이는지 붓 끝이 알려 준다
  const[a,b]=held||[52,44];x.save();x.translate(a,b);x.rotate(.66);x.scale(.62,.62);x.strokeStyle=INK;x.lineWidth=7;for(const[d,f]of[['M-9-66H9L6-150Q0-158-6-150Z','#C98B4B'],['M-14-86h28v26h-28z','#C9D2D4'],['M-14-60C-26-34-10-18 0 0 10-18 26-34 14-60Z',wet]]){const g=new Path2D(d);x.fillStyle=f;x.fill(g);x.stroke(g)}x.restore()}
function cup(c){const x=c.getContext('2d');x.setTransform(1,0,0,1,68,62);x.clearRect(-68,-62,136,124);x.lineJoin=x.lineCap='round';x.strokeStyle=INK;x.lineWidth=5;x.fillStyle='#fff';const g=new Path2D('M-34-34H34L26 34Q25 40 18 40H-18Q-25 40-26 34Z');x.fill(g);
  x.fillStyle='#BFE3F5';x.fill(new Path2D('M-31-12Q-16-20 0-12T31-12L26 34Q25 40 18 40H-18Q-25 40-26 34Z'));x.stroke(new Path2D('M-31-12Q-16-20 0-12T31-12'));x.stroke(g)}
function state(){for(const b of document.querySelectorAll('[data-c]')){const i=+b.dataset.c,on=!erase&&!sip&&i===color,h=COLORS[i][1],m=i>=MINE[0];b.setAttribute('aria-pressed',on);
    if(!mixing){sticker(b.firstChild,BLOB,30,h,on,.95,.84);continue}
    b.style.visibility=h?'':'hidden';if(h){sticker(b.firstChild,DAB,m?52:74,h,on,m?.92:.95,m?.9:.88);shine(b.firstChild,m?.7:1)}}
  if(mixing){cup($('#wash canvas'));$('#wash').style.opacity=bowl?1:.42;drawPlate()}
  const four=shelfNow.dots&&!right();document.querySelectorAll('.b').forEach(b=>{const n=+b.dataset.b,on=n===brush;b.setAttribute('aria-pressed',on);sticker(b.firstChild,n===DOTS?SPECK:SWISH,n===DOTS?13:SIZE[n]*2*(four?.82:1),erase?WHITE:COLORS[color][1],on,four?.86:1)});
  $('#rub').setAttribute('aria-pressed',erase);rubber($('#rub canvas'),erase);$('#sip').setAttribute('aria-pressed',sip);dropper($('#sip canvas'),sip);$('#undo').style.opacity=undo.length?1:.42}
let ready=false;state();begin().catch(oops).then(()=>{ready=true;list();packAll()});
addEventListener('resize',()=>$('#pick').hidden||list());
