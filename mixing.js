// 섞는 화면: 튜브를 누르는 동안 접시에 치약처럼 길게 짜이고, 숟가락으로 떠내고, 손가락으로 문지른 자리만 섞인다. 저절로 끝나는 것은 없다
const $=s=>document.querySelector(s);
const K=[...ORDER],PLATE=1.5; // PLATE: 접시에 짤 수 있는 양(레시피 하나 = 1). 가장 긴 줄(3/4)도 이만큼까지는 접시 안에 들어간다
const state={goal:null,quiz:false,open:false,tool:'',rubbed:0,mixed:false,ready:false,done:false}; // goal = 만들 색의 이름, 없으면 내 마음대로. ready = 고루 섞여 가져갈 수 있음
const dish=new Dish,cv=$('#paint'),ctx=cv.getContext('2d'),two=$('#two').getContext('2d');cv.width=cv.height=N;
const goal=()=>state.goal?norm(RECIPES[state.goal][1]):{},tall=()=>matchMedia('(orientation:portrait)').matches;
// 줄 자리 L={x,y: 다음에 짤 곳, n: 이 줄에 짠 양}. 섞기 전에는 튜브와 같은 순서로 위에서 아래로, 왼쪽 끝을 맞춰 나란히. 쓰는 물감 줄이 가운데로 모이고 레시피에 없는 물감은 그 바깥에 놓인다. home은 처음 자리
// 섞은 뒤에는 모자란 만큼만 짜면 되므로, 그 길이가 들어갈 가장 빈 곳을 찾는다. 빈 곳이 없으면 섞은 물감 위에 짜고 밑의 물감은 옆으로 밀려난다
const GAP=.32;let lanes=[],home=[],busy=-1;
function rows(){const g=goal(),all=K.map((c,i)=>i),use=all.filter(i=>state.quiz||!state.goal||g[K[i]]),first=use[0],y={},top=(use.length-1)/2*GAP,side={[-1]:-top,1:top};use.forEach((i,r)=>y[i]=r*GAP-top);
  const rest=all.filter(i=>!use.includes(i));for(const i of[...rest.filter(i=>i<first).reverse(),...rest.filter(i=>i>first)]){let d=i<first?-1:1;if(Math.abs(side[d]+d*GAP)>.81)d=-d;y[i]=side[d]+=d*GAP}
  lanes=all.map(i=>({x:-Math.min(.66,edge(y[i])),y:y[i],n:0}));home=lanes.map(l=>({...l}))}
// 물감마다 필요한 양. 가장 앞서 나간 물감에 맞춰 나머지가 채울 양이 함께 늘어난다(접시에 다 담을 수 있는 데까지). 앞서 나간 물감은 나머지가 따라온 데까지만 늘어서 넘친 만큼이 보인다. 섞은 뒤에는 비율만 본다
function needs(){if(!state.goal)return[0,0,0,0,0];const g=goal(),sum=dish.sum,part=K.map((c,i)=>i).filter(i=>g[K[i]]).map(i=>sum[i]/g[K[i]]),lead=Math.max(...part),s=Math.min(PLATE,(state.quiz||state.mixed)&&lead||Math.max(1,lead)),even=Math.max(1,Math.min(...part));
  return K.map((c,i)=>g[c]*(state.mixed||g[c]*s-sum[i]>.004?s:Math.min(s,even)))}
const cover=(x,y,len)=>{let s=0,n=0;for(let u=x-.1;u<=x+len+.1;u+=.07)for(const v of[-.12,0,.12]){const c=(C+(y+v)*R|0)*N+(C+u*R|0);n++;s+=!IN[c]||dish.t[c]>.12}return s/n};
function room(i,q){const len=Math.min(1.2,Math.max(.25,q*LEN)),old=lanes[i],hit=(x,y)=>lanes.some((l,j)=>l&&j!==i&&l.lack&&Math.abs(l.y-y)<.32&&x<l.x+l.lack*LEN+.3&&l.x<x+len+.3);let best;
  for(let y=-.72;y<.73;y+=.09)for(let x=-edge(y);x+len<=edge(y);x+=.12){const s=cover(x,y,len)+(hit(x,y)?2:0)+.02*(y+x);if(!best||s<best.s)best={s,x,y}}
  // 짠 줄의 끝이 아직 그대로면 거기에 잇는다
  if(old&&old.x+len<=edge(old.y)&&!hit(old.x,old.y)){const c=(C+old.y*R|0)*N+(C+old.x*R|0),keep=dish.t[c]>.5&&dish.a[c*5+i]>.9*dish.t[c];if(cover(old.x+(keep?.24:0),old.y,len)<best.s+.1)return old}return lanes[i]={x:best.x,y:best.y,n:0,on:cover(best.x,best.y,len)>.3}} // on: 섞은 물감 위에 놓인 자리
// 물감 i를 q만큼 짠다. 줄이 접시 끝에 닿으면 빈 곳에 새 줄을 잇는다
let most=PLATE; // 물감 하나가 나올 수 있는 양. 튜토리얼에서는 절반: 노랑으로 접시를 다 채워도 파랑 자리가 남는다
function put(i,q){const free=Math.min(most-dish.sum[i],PLATE-dish.sum.reduce((a,v)=>a+v));if(free<=0)return false;if(!lanes[i]||lanes[i].x>=edge(lanes[i].y)-.001&&lanes[i].n){lanes[i]=null;room(i,.2)}dish.line(i,Math.min(free,q),lanes[i]);return true}

K.forEach(c=>{const b=document.createElement('button');b.ariaLabel=PAINTS[c]+' 짜기';b.dataset.c=c;b.innerHTML=`<span><i style="background-image:url(img/tube-${c}.png)"></i><i style="background-image:url(img/tube-${c}-in.png)"></i></span>`;$('#tubes').append(b);
  tube(b,c)});

// 튜브를 누르면 접시까지 와서(0.6초) 입구를 대고, 짠 만큼 줄을 따라 움직인다. 떼면 바로 멈추고 돌아간다. 오기 전에 떼면 아주 조금만 짜고 돌아간다
const paused=()=>document.hidden||!!$('.tt-veil'); // 멈춤이나 쉬는 덮개가 떠 있는 동안에는 짜지도 덜지도 않는다
const COME=.6;function tube(b,c){const n=K.indexOf(c),body=b.firstChild;let down=false,out=false,t0,last,there;
  let fx,fy,px,py;const to=()=>{const s=$('#stage').getBoundingClientRect(),d=cv.getBoundingClientRect();return[d.x+d.width*(lanes[n].x+1)/2-s.x-fx,d.y+d.height*(lanes[n].y+1)/2-s.y-fy]},move=()=>{body.style.transform=`translate(${px}px,${py}px) rotate(${tall()?-25:65}deg)`};
  const add=q=>{b.classList.toggle('on',put(n,q));show()};
  const home=()=>{out=false;if(busy===n)busy=-1;b.classList.remove('on','out');body.style.transition=body.style.transform=''};b.home=home;
  const land=()=>{there=true;body.style.transition='none';t0=performance.now()-COME*1000;add(.008)};body.addEventListener('transitionend',e=>{if(e.target===body&&out&&!there)land()}); // 시간이 아니라 실제로 닿은 때: 화면이 버벅여도 물감이 먼저 나오지 않는다
  const tick=t=>{if(!out)return;if(paused()){t0+=t-last;last=t;return requestAnimationFrame(tick)}const s=(t-t0)/1000-COME,dt=Math.max(0,Math.min(.1,(t-last)/1000));last=t;
    if(there||s>COME){if(!there)land();const[X,Y]=to(),far=Math.hypot(X-px,Y-py)>cv.clientWidth*.03;px+=(X-px)*(far?.15:.6);py+=(Y-py)*(far?.15:.6);move(); // 새 줄로 옮겨 가는 동안에는 짜지 않는다
      if(down){if(!far)add(dt*(.06+.165*Math.min(1,Math.max(0,s)/1.2)))}else if(s>.2)return home()}requestAnimationFrame(tick)};
  b.addEventListener('pointerdown',e=>{if(e.button||down)return;e.preventDefault();if(e.isTrusted)b.setPointerCapture(e.pointerId);down=true;b.classList.add('hold');set({tool:'',ready:false});
    if(out){if(there)land();return}
    out=true;there=false;busy=n;t0=last=performance.now();if(state.mixed||!lanes[n])room(n,lanes[n]?.lack||(TRIP&&!lanes[n]?.n?.5:0)); // 칠하다 온 접시에서는 놓여 있는 색 옆에 한 줄 짤 자리를 찾는다
    const s=$('#stage').getBoundingClientRect(),r=b.getBoundingClientRect();[fx,fy]=tall()?[r.x+r.width/2-s.x,r.y+2-s.y]:[r.x+2-s.x,r.y+r.height/2-s.y];[px,py]=to();b.classList.add('out');move();requestAnimationFrame(tick)});
  for(const k of['pointerup','pointercancel','lostpointercapture'])b.addEventListener(k,()=>{down=false;b.classList.remove('hold');if(there)b.classList.remove('on')})}

// 누르는 동안 dt만큼씩 흘려 준다. 처음에는 천천히, 1.2초에 걸쳐 빨라진다(짧게 누르면 아주 조금)
function hold(el,start,flow,end){el.addEventListener('pointerdown',e=>{if(e.button||el.dataset.held)return;e.preventDefault();if(e.isTrusted)el.setPointerCapture(e.pointerId);el.dataset.held=1;start(e);flow(.008);const t0=performance.now();let last=t0,on=true;
  const tick=t=>{if(!on)return;const s=(t-t0)/1000;if(!paused())flow(Math.max(0,Math.min(.1,(t-last)/1000))*(.05+.2*Math.min(1,Math.max(0,s)/1.2)));last=t;requestAnimationFrame(tick)};requestAnimationFrame(tick);
  const stop=()=>{if(!on)return;on=false;delete el.dataset.held;end()};for(const k of['pointerup','pointercancel','lostpointercapture'])el.addEventListener(k,stop,{once:true})})}

// 접시 위의 손가락: 숟가락을 골랐으면 누른 자리를 떠내고, 아니면 문질러 섞는다(고르지 않고 문질러도 섞기가 골라진다)
const at=e=>{const r=cv.getBoundingClientRect();return[((e.clientX-r.x)/r.width*2-1)*C/R,((e.clientY-r.y)/r.height*2-1)*C/R]};let spot=[0,0],touch=null;
// 문지르기: 동그라미 하나가 닿은 자리에 뜬다. 보이는 크기와 섞이는 크기는 둘 다 RUB.r이다
const lift=e=>{const s=$('#stage').getBoundingClientRect(),l=$('#ladle').style;l.left=e.clientX-s.x+'px';l.top=e.clientY-s.y+'px';l.display='block';spot=at(e)};
// 다 섞였나: 물감 비율이 전체 비율과 뚜렷이 다른 칸이 4%보다 적은가
function even(){const all=dish.sum.reduce((a,v)=>a+v),m=dish.sum.map(v=>v/all);if(all<.05||dish.sum.filter(v=>v>.01).length<2)return false;let n=0,bad=0;
  for(const c of CELLS){const t=dish.t[c];if(t<.15)continue;n++;for(let k=0;k<5;k++)if(Math.abs(dish.a[c*5+k]/t-m[k])>.11){bad++;break}}return bad<n*.04}
// 손을 떼면 모자란 물감이 들어갈 자리를 다시 살핀다
const settle=()=>{lanes.forEach(l=>{if(l)l.lack=l.n=0});state.mixed=true;state.ready=even();$('#dish').classList.remove('busy')};
$('#dish').addEventListener('pointermove',e=>{if(state.tool==='spoon'&&$('#dish').dataset.held)lift(e)});
hold($('#dish'),e=>{if(state.tool==='spoon'){lift(e);$('#dish').classList.add('busy')}},dt=>{if(state.tool==='spoon'&&dish.scoop(dt,...spot))show()},()=>{$('#ladle').style.display='none';if(state.tool==='spoon'){settle();show()}});
const ball=()=>{const b=$('#ball'),s=b.style;b.classList.toggle('in',!!touch);if(!touch)return;s.width=78*2*RUB.r*R/N+'%';s.left=10.5+39*(touch.p[0]*R/C+1)+'%';s.top=10.5+39*(touch.p[1]*R/C+1)+'%'};
$('#dish').addEventListener('pointerdown',e=>{if(state.tool==='spoon'||touch)return;touch={id:e.pointerId,p:at(e),load:[0,0,0,0,0]};set({tool:'rub'});ball()});
$('#dish').addEventListener('pointermove',e=>{if(touch?.id!==e.pointerId)return;for(const m of e.getCoalescedEvents?.().length?e.getCoalescedEvents():[e]){const q=at(m);dish.smear(...touch.p,...q,touch.load);state.rubbed+=Math.hypot(q[0]-touch.p[0],q[1]-touch.p[1]);touch.p=q}ball();if(state.rubbed>.1)$('#dish').classList.add('busy');show()});
for(const k of['pointerup','pointercancel','lostpointercapture'])$('#dish').addEventListener(k,e=>{if(touch?.id!==e.pointerId)return;dish.lay(...touch.p,touch.load);touch=null;ball();if(state.rubbed>.1)settle();show()});

for(const t of['rub','spoon'])$('#'+t).onclick=()=>set({tool:state.tool===t?'':t});$('#look').onclick=()=>set({open:!state.open});
$('#fresh').onclick=()=>{keepMix();fresh()};
document.addEventListener('contextmenu',e=>e.preventDefault());addEventListener('resize',()=>show());
function set(o){Object.assign(state,o);show()}
function fresh(){document.querySelectorAll('#tubes button').forEach(b=>b.home());dish.clear();$('#dish').classList.remove('busy');set({open:false,tool:'',rubbed:0,mixed:false,ready:false,done:false});rows()}

let asked=false;function show(){if(!asked){asked=true;requestAnimationFrame(()=>{asked=false;paint()})}}
function paint(){dish.draw(ctx);const g=goal(),sum=dish.sum,want=needs();
  // 접시 위의 빈 자리: 무채색 홈. 다 짜면 물감에 꼭 덮이고, 넘치면 자리의 끝(ends)이 물감 위에 얇게 비쳐 넘친 만큼이 보인다. 시작하는 곳의 점이 어느 물감인지 알려 주고, 짜기 시작하면 물감에 덮인다. 섞은 뒤에는 모자란 만큼만 다시 나온다
  let html='',ends='',on=false;if(!state.quiz&&!$('#dish').classList.contains('busy'))K.forEach((c,i)=>{if(!g[c])return;const l=lanes[i],lack=want[i]-sum[i],h=SLOT.h;let x,y,to,dot=true;
    if(!state.mixed){l.lack=Math.max(0,lack);x=home[i].x;y=home[i].y;to=x+LEN*want[i]}
    else{if(lack<.035){if(l)l.lack=0;return}if(busy!==i&&!l?.lack)room(i,lack);const L=lanes[i];L.lack=lack;on||=L.on;dot=!(L.on&&L.n);x=dot?L.x-L.n*LEN:L.x+SLOT.r-SLOT.l;y=L.y;to=L.x+LEN*lack}
    const a=x+SLOT.l+h,b=Math.max(a,Math.min(edge(y),to)+SLOT.r-h),line=(w,o)=>`<line x1="${a}" x2="${b+1e-3}" y1="${y+o}" y2="${y+o}" stroke-width="${w}"/>`;if(!state.mixed&&lack<-.02)ends+=`<path d="M${b} ${y-h}a${h} ${h} 0 0 1 0 ${2*h}"/>`;html+=`<g class="slot">${line(2*h,0)}${line(2*h-.018,.004)}</g>`+(dot?`<circle cx="${a}" cy="${y}" r=".05" fill="${TUBE[c]}"/>`:'')});
  const tr=$('#tracks');if(tr.dataset.h!==html){tr.dataset.h=html;tr.innerHTML=html}if($('#ends').dataset.h!==ends)$('#ends').innerHTML=$('#ends').dataset.h=ends;tr.classList.toggle('over',on);tr.classList.toggle('done',state.mixed);
  // 섞은 양 보기: 물감마다 막대 하나. 빈 막대의 높이가 필요한 양, 그 안에 짠 물감이 차오르고 넘치면 위로 솟는다. 가장 많이 드는 물감이 접시 가득일 때가 막대의 끝
  const used=K.filter((c,i)=>g[c]||sum[i]>.004),box=$('#amount'),most=Math.max(...Object.values(g).map(v=>v*PLATE),...sum)||1,pc=v=>v/most*100+'%';if(box.dataset.key!==used.join('')){box.dataset.key=used.join('');box.innerHTML=used.map(c=>`<div data-c="${c}" style="--c:${TUBE[c]}"><span><u></u><i></i><s></s></span><b></b></div>`).join('')}
  for(const el of box.children){const i=K.indexOf(el.dataset.c),[u,p,o]=el.firstChild.children,n=want[i],over=sum[i]-n>.006&&n>0;u.style.height=pc(n);u.hidden=!n;p.style.height=pc(over?n:sum[i]);p.hidden=sum[i]<.004;o.hidden=!over;o.style.bottom=pc(n);o.style.height=pc(sum[i]-n)}
  box.ariaLabel=used.map(c=>`${PAINTS[c]}: ${state.goal?`필요한 양 ${Math.round(want[K.indexOf(c)]*100)}, `:''}짠 양 ${Math.round(sum[K.indexOf(c)]*100)}`).join(', ');
  // 만들 색 | 내 색: 내 쪽은 접시를 그대로 비춘다(줄무늬가 남았으면 줄무늬로)
  const wide=state.goal?160:320;two.fillStyle='#EFEDE8';two.fillRect(0,0,320,320);if(state.goal){two.fillStyle=blend(RECIPES[state.goal][1]);two.fillRect(0,0,160,320)}
  let n=0,mx=0,my=0;for(const c of CELLS)if(dish.t[c]>.15){n++;mx+=c%N;my+=c/N|0}
  if(n){const h=Math.min(N*.6,Math.sqrt(n/Math.PI)*1.5),w=h*wide/320;two.drawImage(cv,mx/n-w/2,my/n-h/2,w,h,320-wide,0,wide,320)}
  for(const t of['rub','spoon'])$('#'+t).ariaPressed=state.tool===t;
  // 레시피 없이 만들 때는 섞어 본 다음에야 견줄 수 있다
  $('#look').style.visibility=!state.quiz||state.rubbed>4?'visible':'hidden';$('#look').ariaExpanded=state.open;$('#sum').style.visibility=state.open?'visible':'hidden';$('#stage').classList.toggle('open',state.open);
  $('#pair figcaption span').hidden=!state.goal;$('#go').hidden=!state.ready}
// 지금 접시의 색. 가져가거나 접시를 비울 때 만든 색에 남는다(만들 색과 다르게 나온 접시를 비우는 것은 다시 하려는 것이라 남기지 않는다)
const mixNow=()=>norm(Object.fromEntries(K.map((c,i)=>[c,dish.sum[i]>.004?dish.sum[i]:0]))),hit=()=>state.ready&&(!state.goal||made1(mixNow(),state.goal));
// 칠하다 온 접시가 들고 온 색 그대로면 새로 만든 것이 아니다
const keepMix=()=>{if(!hit()||$('#stage').classList.contains('lesson'))return;const q=mixNow();if(TRIP?.q&&alike(q,TRIP.q))return;addMix(q);TRIP?.follow()};addEventListener('pagehide',keepMix);
