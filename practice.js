const $=s=>document.querySelector(s),INK='#26302D',st=$('#stage'),NS='http://www.w3.org/2000/svg';
const add=(t,o={},p=st)=>{const e=document.createElementNS(NS,t);for(const k in o)e.setAttribute(k,o[k]);p.append(e);return e};
const line=(w=4)=>`stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
function blob(x,y,r,seed=1,k=.04,n=9){const p=[];for(let i=0;i<n;i++){const a=i/n*Math.PI*2,s=r*(1+k*Math.sin(i*2.4+seed*1.7));p.push([x+Math.cos(a)*s,y+Math.sin(a)*s])}
  const m=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];let d='M'+m(p[n-1],p[0]);p.forEach((v,i)=>d+='Q'+v+' '+m(v,p[(i+1)%n]));return d+'Z'}
const paintBlob=(x,y,r,fill,seed)=>`<path d="${blob(x,y,r,seed)}" fill="${fill}" ${line()}/><path d="M${x-r*.5} ${y-r*.28}q${r*.18} ${-r*.36} ${r*.52} ${-r*.4}" fill="none" stroke="#fff" stroke-width="${r*.12}" stroke-linecap="round" opacity=".75"/>`;

const SMILE=`<circle cx="-17" cy="6" r="4.500" fill="${INK}"/><circle cx="17" cy="6" r="4.500" fill="${INK}"/><path d="M-13 22Q0 34 13 22" fill="none" ${line()}/>`;
// 만들어 볼 것: 물감 색을 받아 그 색으로 그린다. 가운데가 0,0, 반지름 60쯤
const THING={
  잎:c=>`<path d="M-44 34C-54-18-14-50 46-46 52 14 16 50-34 38Z" fill="${c}" ${line()}/><path d="M-54 48Q-18 10 22-22M-22 18l-2-26M0-2l26 2" fill="none" ${line()}/>`,
  귤:c=>`<circle cy="6" r="46" fill="${c}" ${line()}/><path d="M0-40C6-62 30-64 42-54 32-40 14-36 0-40Z" fill="#5DA82E" ${line()}/><path d="M-26-10q4-12 16-17" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".8"/>`,
  포도:c=>`<path d="M0-34V-56M0-50q16-14 32-4" fill="none" ${line()}/>`+[[-32,-20],[0,-22],[32,-20],[-17,6],[17,6],[0,32]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="18" fill="${c}" ${line()}/>`).join(''),
  꽃:c=>[0,1,2,3,4].map(i=>`<circle cx="${Math.sin(i*1.257)*30}" cy="${-Math.cos(i*1.257)*30}" r="22" fill="${c}" ${line()}/>`).join('')+`<circle r="17" fill="#FCD202" ${line()}/>`,
  물방울:c=>`<path d="M0-56C22-26 42-4 42 18A42 40 0 0 1-42 18C-42-4-22-26 0-56Z" fill="${c}" ${line()}/><path d="M-24 18q2 18 18 22" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".85"/>`,
  곰:c=>`<circle cx="-34" cy="-32" r="17" fill="${c}" ${line()}/><circle cx="34" cy="-32" r="17" fill="${c}" ${line()}/><circle r="48" fill="${c}" ${line()}/><ellipse cy="17" rx="21" ry="16" fill="#fff" ${line()}/><path d="M-6 10h12L0 17Z" fill="${INK}" ${line(3)}/><path d="M0 17v7" ${line(3)}/><circle cx="-19" cy="-8" r="4.500" fill="${INK}"/><circle cx="19" cy="-8" r="4.500" fill="${INK}"/>`,
  복숭아:c=>`<path d="M0-34C20-54 56-38 52 2 48 34 18 52 0 52S-48 34-52 2C-56-38-20-54 0-34Z" fill="${c}" ${line()}/><path d="M0-34Q14 4 0 34M0-36C-4-56-26-62-40-54-32-38-14-34 0-36Z" fill="none" ${line()}/><path d="M0-36C-4-56-26-62-40-54-32-38-14-34 0-36Z" fill="#5DA82E" ${line()}/>`,
  얼굴:c=>`<circle cx="-46" cy="4" r="11" fill="${c}" ${line()}/><circle cx="46" cy="4" r="11" fill="${c}" ${line()}/><circle r="47" fill="${c}" ${line()}/><path d="M-47 0C-56-40-28-60 0-60S56-40 47 0C38-6 30-16 26-28 8-14-20-14-34-26-36-14-40-6-47 0Z" fill="#5A3A28" ${line()}/>`+SMILE,
  얼굴2:c=>`<circle cx="-46" cy="6" r="11" fill="${c}" ${line()}/><circle cx="46" cy="6" r="11" fill="${c}" ${line()}/><circle r="47" fill="${c}" ${line()}/><path d="M-45-12C-58-28-46-44-36-42-34-58-14-62-6-54 4-64 24-60 26-49 42-52 54-32 45-12 34-16 30-24 28-30 10-24-12-24-28-30-30-22-36-14-45-12Z" fill="#2E2E33" ${line()}/>`+SMILE,
};
const G=(name,thing,start,to,use,tail='')=>({kind:'rub',name,thing,start:norm(start),to:norm(to),use,say:tail});
const 초록=G('초록','잎',{y:1},{y:1,b:1},'yb'),주황=G('주황','귤',{y:1},{y:1,r:1},'yr'),보라=G('보라','포도',{r:1},{r:1,b:1},'rb'),분홍=G('분홍','꽃',{r:1},{r:1,w:2},'rw'),하늘=G('하늘색','물방울',{b:1},{b:1,w:4},'bw'),
  갈색=G('갈색','곰',{r:1,y:1},{r:2,y:2,b:1},'ryb'),살구=G('살구색','복숭아',{r:1,y:1},{r:1,y:1,w:3},'ryw');
const 피부=(thing,mid,to,last)=>({...G('피부색',thing,{y:1},to,'yr'+last),mid:norm(mid),last}),밝은=피부('얼굴',{r:1,y:1},{r:1,y:1,w:8},'w'),짙은=피부('얼굴2',{r:1.3,y:1},{r:1.3,y:1,b:.4},'b');
const C=(i,n)=>({kind:'cell',i,name:n});
// 단계: 장면 차례. say 말, demo 시범, lead 한 동작씩 이끌기, solo 혼자
const STEPS=[null,
  {who:'I',icon:'잎',acts:[['say','노랑에 파랑을 문지르면 어떻게 될까?'],['demo',초록,'문지를수록 색이 변해.'],['lead',초록,'이제 네 차례야. 초록 잎을 만들어 보자.'],['solo',초록,'이번엔 혼자 만들어 봐.']]},
  {who:'I',icon:'귤',acts:[['say','이번엔 빨강이야.'],['demo',주황,'노랑에 빨강을 문질러.'],['lead',주황,'네 차례야. 주황 귤을 만들어 보자.'],['solo',주황,'혼자 한 번 더.'],['lead',보라,'빨강에 파랑은 무슨 색일까?'],['solo',보라,'혼자 한 번 더.']]},
  {who:'I',icon:'꽃',acts:[['say','하양을 넣으면 색이 연해져.'],['demo',분홍,'빨강에 하양을 문질러.'],['lead',분홍,'네 차례야. 분홍 꽃을 만들어 보자.'],['solo',분홍,'혼자 한 번 더.'],['lead',하늘,'파랑에 하양은 무슨 색일까?'],['solo',하늘,'혼자 한 번 더.']]},
  {who:'I',icon:'셋',ring:[2,6,10],acts:[['say','이번엔 물감을 한 방울씩 떨어뜨려.'],['demo',C(2,'주황'),'빈 방울을 보고 똑같이 채워.'],['lead',C(2,'주황'),'네 차례야. 빈 방울을 채워 보자.'],['solo',C(6,'보라'),'다음 칸은 혼자 채워 봐.'],['solo',C(10,'초록'),'마지막 칸이야.']]},
  {who:'I',icon:'열둘',ring:[1,3,5,7,9,11],full:[2,6,10],acts:[['say','한 색을 더 많이 넣으면 어떻게 될까?'],['demo',C(1,'노란 주황'),'노랑 세 방울, 빨강 한 방울.'],['lead',C(1,'노란 주황'),'네 차례야.'],...[[3,'빨간 주황'],[5,'빨간 보라'],[7,'파란 보라'],[9,'청록'],[11,'연두']].map(([i,n],k)=>['solo',C(i,n),k?'이 칸도 채워 봐.':'나머지는 혼자 채워 봐.'])]},
  {who:'I',icon:'곰',acts:[['say','주황에 파랑을 조금 넣으면 갈색이 돼.'],['demo',갈색,'파랑은 조금만.'],['lead',갈색,'네 차례야. 갈색 곰을 만들어 보자.'],['solo',갈색,'혼자 한 번 더.'],['solo',살구,'복숭아와 똑같은 색을 만들어 봐.']]},
  {who:'S',icon:'점',acts:[['say','나는 쇠라야. 점을 찍어서 그림을 그렸어.'],['demo',{kind:'dot',name:'주황'},'빨강 점을 찍으면 멀리서는 무슨 색일까?'],['lead',{kind:'dot',name:'주황'},'네 차례야. 왼쪽 귤을 콕콕 눌러 봐.'],['solo',{kind:'dot',name:'빨강',all:true},'더 많이 찍으면 무슨 색일까?']]},
  {who:'I',icon:'얼굴',acts:[['say','피부색은 사람마다 달라. 만들어 볼까?'],['demo',밝은,'노랑에 빨강, 그다음 하양.'],['lead',밝은,'네 차례야. 노랑에 빨강부터 문질러 봐.'],['solo',밝은,'혼자 한 번 더.'],['lead',짙은,'이번엔 빨강 다음에 파랑을 조금만.'],['solo',짙은,'혼자 한 번 더.']]}];
// 보여 주는 차례. 단계 번호는 기록에 남으므로 새 단계는 뒤에 붙이고 여기서 자리만 정한다. 점 찍기가 마지막
const WAY=[1,2,3,4,5,6,8,7],after=s=>WAY[WAY.indexOf(s)+1];

// 자리: 어느 단계에서나 같다. 노랑 12시, 빨강 4시, 파랑 8시, 하양 2시, 목표 6시, 섞는 접시는 한가운데
const CX=400,CY=372,at=(i,r=262)=>[CX+Math.sin(i*Math.PI/6)*r,CY-Math.cos(i*Math.PI/6)*r],SPOT={y:at(0),r:at(4),b:at(8),w:at(2)},PR=66,WR=150;
// 선생님 손: 그림 속 선생님의 오른팔이 그대로 뻗는다. 어깨 자리는 그림에서 재므로 휴대폰에서도 맞는다. 뻗는 동안 붓 든 손(.hold)은 감춘다
const shoulder=()=>{const r=$('#who svg').getBoundingClientRect(),m=st.getScreenCTM(),q=new DOMPoint(r.left+r.width*.7,r.top+r.height*.88).matrixTransform(m.inverse());return[q.x,q.y,r.width/300/m.a]};
const hand=(x,y)=>{const[sx,sy,k]=shoulder();return HAND(sx-x,sy-y,36*k,.9,...STEPS[step].who==='S'?['#3A3D44','#fff']:[])};
let step=0,act=0,run=0,goal=null,p=null,held=null,trail=[],busy=false,filled={},drops=[],recipe=[],put=null,lastTouch=0,settle=()=>{},there=false; // there = 이끌 때 이번 붓질로 목표 색에 닿음
let gBase,gPaint,gCells,gWork,gGoal,gDim,gHalo,gBrush,gHand;
const lerp=(a,b,t)=>a+(b-a)*t,ga=w=>w+((w.charCodeAt(w.length-1)-44032)%28?'이':'가');
// 시계: 멈춤·쉬는 덮개가 뜨거나 화면이 가려진 동안에는 가지 않는다. 시범도 도움도 이 시계로 돈다
let stopped=0,skew=0;const now=()=>(stopped||performance.now())-skew;
const clock=()=>{const off=document.hidden||!!$('.tt-veil');if(off&&!stopped){stopped=performance.now();if(down){down=there=false;put=null;trail=[]}}else if(!off&&stopped){skew+=performance.now()-stopped;stopped=0;if(mine&&!down)judge()}}; // 붓질이 끊겼으면 손을 뗀 것으로 보고 이어 간다
for(const t of['tt:pause','tt:resume','pageshow','click'])addEventListener(t,clock);document.addEventListener('visibilitychange',clock);
// 장면이 바뀌면 옛 장면은 거기서 멈춘다
const frame=()=>{const id=run;return new Promise(r=>{const f=()=>{if(id===run)stopped?requestAnimationFrame(f):r()};requestAnimationFrame(f)})};
const wait=async ms=>{const end=now()+ms;while(now()<end)await frame()};
const tell=(t,press=false)=>{$('#words span').textContent=t;$('#words').classList.toggle('wait',press)};
let pressed=null,shown=0,from=0;const press=t=>{tell(t,true);shown=now();const id=run;return new Promise(r=>pressed=()=>{pressed=null;$('#words').classList.remove('wait');id===run&&r()})};
// 화면 어디를 눌러도 넘어간다(다시 보기, 건너뛰기만 빼고). 말이 뜬 지 0.5초 안에 닿았거나 그 전부터 대고 있던 손은 세지 않는다. 누름의 맨 끝(click)에 넘기니 뒤의 단추나 칠하기로 이어지지 않는다
$('#play').addEventListener('pointerdown',()=>from=now(),true);
$('#play').onclick=e=>{if(e.target.closest('#row')||e.detail&&from<shown+500)return;pressed?.()};

function build(){st.replaceChildren();gBase=add('g');gPaint=add('g');gCells=add('g');gWork=add('g');gGoal=add('g');gDim=add('g',{'pointer-events':'none'});gHalo=add('g',{'pointer-events':'none'});gBrush=add('g',{'pointer-events':'none'});gHand=add('g',{'pointer-events':'none'});
  gBase.innerHTML=`<circle cx="${CX}" cy="${CY}" r="352" fill="#FBFAF6" ${line(5)}/>`;
  gDim.innerHTML=`<mask id="m" maskUnits="userSpaceOnUse" x="-60" y="-60" width="920" height="870"><rect x="-60" y="-60" width="920" height="870" fill="#fff"/><g id="holes"></g></mask><path d="M44 372a356 356 0 1 1 712 0a356 356 0 1 1-712 0Z" fill="#AEBFB7" mask="url(#m)" opacity="0"/>`}
// 돋보이게: 선생님 차례에는 볼 곳만 밝게 남기고, 내 차례에는 어둡게 하지 않고 할 곳에 빛나는 고리만 둔다
const teach=on=>document.body.classList.toggle('teach',on),teaching=()=>document.body.classList.contains('teach');
function look(...spots){const r=gDim.lastChild,disk='M44 372a356 356 0 1 1 712 0a356 356 0 1 1-712 0Z',dim=spots.length&&teaching();r.setAttribute('d',goal.kind==='dot'?disk+'M34 41H766V423H34Z':disk);r.setAttribute('opacity',dim?.62:0);if(dim)$('#holes').innerHTML=spots.map(([x,y,s])=>`<circle cx="${x}" cy="${y}" r="${s}" fill="#000"/>`).join('');
  gHalo.innerHTML=spots.length&&!dim?(([x,y,s])=>[[22,.35],[9,1]].map(([w,o])=>`<circle cx="${x}" cy="${y}" r="${s}" fill="none" stroke="#FFB020" stroke-width="${w}" opacity="${o}"><animate attributeName="r" values="${s-2};${s+10};${s-2}" dur="1.4s" repeatCount="indefinite"/></circle>`).join(''))(spots[0]):''}
const paintSpot=c=>[...SPOT[c],PR+14],workSpot=()=>goal.kind==='dot'?[215,234,172]:[CX,CY,WR+14],goalSpot=[...at(6),84];

function drawPaints(){const use=goal.use||'';gPaint.innerHTML=[...use].map(c=>{const[x,y]=SPOT[c],on=held===c;return(on?`<path d="${blob(x,y,PR+10,x)}" fill="#fff" ${line()}/>`:'')+paintBlob(x,y,on?PR:PR-4,TUBE[c],x)}).join('')}
// 붓: 지금 집은 물감이 늘 묻어 있다. 손가락이 닿은 곳에 붓끝이 온다
function brush(x,y){gBrush.innerHTML=held?`<g transform="translate(${x} ${y}) rotate(38)"><path d="M-9-66H9L6-190Q0-198-6-190Z" fill="#C98B4B" ${line()}/><path d="M-14-86h28v26h-28z" fill="#C9D2D4" ${line()}/><path d="M-14-60C-26-34-10-18 0 0 10-18 26-34 14-60Z" fill="${TUBE[held]}" ${line()}/></g>`:'';
  const tip=$('#who .tip path:last-child');if(tip&&held)tip.setAttribute('fill',TUBE[held])}
function grab(c){held=c;drawPaints();const[x,y]=SPOT[c];brush(x,y);put=null}

function drawWork(){if(goal.kind==='rub'){const c=blend(p);
    gWork.innerHTML=`<circle cx="${CX}" cy="${CY}" r="${WR}" fill="#EFEDE4" stroke="#C9CBC0" stroke-width="4"/><path id="pud" d="${blob(CX,CY,WR-22,3,.04,11)}" fill="${c}" ${line()}/>`+
      (trail.length>1?`<polyline points="${trail.map(t=>t.slice(0,2)).join(' ')}" fill="none" stroke="${TUBE[held]}" stroke-width="30" stroke-linecap="round" stroke-linejoin="round" opacity=".45"/>`:`<path d="M${CX-66} ${CY-54}q20-44 62-50" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round" opacity=".7"/>`)}
  if(goal.kind==='cell')drawCell();if(goal.kind==='dot')drawDots()}
function drawGoal(hop){if(goal.kind!=='rub'){gGoal.innerHTML='';return}const[x,y]=at(6);gGoal.innerHTML=`<g transform="translate(${x} ${y})"><g>${hop?'<animateTransform attributeName="transform" type="rotate" values="0;-9;9;0" dur=".5s" repeatCount="indefinite"/>':''}${THING[goal.thing](blend(goal.to))}</g></g>`}

// 색 동그라미: 가운데 접시는 지금 채우는 칸을 크게 본 것
const ARC=[['y','r'],['r','b'],['b','y']],rec=i=>{const[a,b]=ARC[i/4|0],t=i%4;return t===2?[a,b]:t===1?[a,a,a,b]:[a,b,b,b]},sum=l=>l.reduce((o,c)=>({...o,[c]:(o[c]||0)+1}),{});
function drawCells(){const S=STEPS[step],all=[...S.ring||[],...S.full||[]],r=S.ring.length>3?46:58;gCells.innerHTML=all.map(i=>{const[x,y]=at(i),now=goal.i===i;return filled[i]?paintBlob(x,y,r,blend(sum(rec(i))),i):
  (now?`<path d="M${x} ${y}L${CX+(x-CX)*.6} ${CY+(y-CY)*.6}" ${line(4)} stroke-dasharray="2 11"/>`:'')+`<path d="${blob(x,y,r,i)}" fill="#fff" ${line(now?5:3)} ${now?'':'stroke-dasharray="2 11"'}/>`}).join('')}
const dropAt=(k,n)=>n===2?[CX-52+k*104,CY+6]:[CX-54+(k%2)*108,CY-54+(k/2|0)*116];
function drawCell(merge){const n=recipe.length,big=n===2?1.75:1.45;if(merge){gWork.innerHTML=paintBlob(CX,CY,WR-14,blend(sum(recipe)),4);return}
  gWork.innerHTML=`<path d="${blob(CX,CY,WR,4)}" fill="#fff" ${line(5)}/>`+recipe.map((c,k)=>{const[x,y]=dropAt(k,n);return`<g transform="translate(${x} ${y}) scale(${big})"><path d="${DROP}" fill="${drops[k]?TUBE[c]:'#fff'}" stroke="${drops[k]?INK:TUBE[c]}" stroke-width="${drops[k]?2.6:5}" stroke-linejoin="round" ${drops[k]?'':'stroke-dasharray="7 6" stroke-linecap="round"'}/>${drops[k]?'<path d="M-10 8q1 9 8 11" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/>':''}</g>`}).join('')}
async function drop(x,y){if(!held)return;const k=recipe.findIndex((c,j)=>c===held&&!drops[j]);if(k<0){ // 레시피에 없는 색, 넘치는 방울: 들어가지 않고 톡 튄다
    $('#hop')?.remove();const e=add('path',{id:'hop',d:DROP,fill:TUBE[held],stroke:INK,'stroke-width':3},gHalo.parentNode);for(let t=0;t<=1;t+=.06){e.setAttribute('transform',`translate(${x+t*70} ${y-Math.sin(t*3)*70}) scale(${1.2-t})`);await new Promise(r=>requestAnimationFrame(r))}e.remove();return false}
  drops[k]=true;drawCell();return true}
const cellLeft=()=>recipe.find((c,j)=>!drops[j]);

// 점: 노랑 점은 이미 있다. 빨강을 누를 때마다 열 개쯤이 겹쳐 찍힌다. 오른쪽은 같은 그림을 멀리서 본 것
const FR=138,sites=(()=>{const a=[];let s=7;const rnd=()=>(s=s*16807%2147483647)/2147483647;for(let y=-FR;y<=FR;y+=17)for(let x=-FR;x<=FR;x+=19){const X=x+(((y+FR)/17)%2)*9.5+rnd()*5-2.5,Y=y+rnd()*5-2.5;if(Math.hypot(X,Y)<FR-9)a.push([X,Y,rnd()])}return a})();
let red=new Set,farBox=null;const share=()=>red.size/sites.length;
const LEAF='<path d="M0-138C8-176 52-182 78-166 60-136 26-130 0-138Z" fill="#5DA82E" '+line(5)+'/>';
function drawDots(){const f=(x,inner,c)=>`<rect x="${x-178}" y="44" width="356" height="376" fill="#fff" ${line(5)}/><g transform="translate(${x} 250)">${inner}</g>`,dot=on=>sites.map(([x,y],i)=>red.has(i)===on?`<circle cx="${x}" cy="${y}" r="10.500" fill="${on?TUBE.r:TUBE.y}"/>`:'').join(''),dots=dot(false)+dot(true);
  gWork.innerHTML=f(215,`<circle r="${FR}" fill="${TUBE.y}" opacity=".35"/>${dots}<circle r="${FR}" fill="none" ${line(6)}/>${LEAF}`)+f(585,`<g transform="scale(.8)"><g filter="url(#melt)"><circle r="${FR+4}" fill="${TUBE.y}"/>${dots}</g><path d="M-200-200H200V200H-200ZM${FR} 0A${FR} ${FR} 0 1 0-${FR} 0 ${FR} ${FR} 0 1 0 ${FR} 0" fill="#fff" fill-rule="evenodd"/><circle r="${FR}" fill="none" ${line(8)}/>${LEAF}</g>`)+'<filter id="melt" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="17"/></filter>'}
function stamp(x,y){const X=x-215,Y=y-250;if(Math.hypot(X,Y)>FR+30)return false;const left=sites.map((s,i)=>[i,Math.hypot(s[0]-X,s[1]-Y)+s[2]*190]).filter(([i])=>!red.has(i)).sort((a,b)=>a[1]-b[1]).slice(0,15);left.forEach(([i])=>red.add(i));drawDots();return true}

// 손: 시범은 실제 물감으로 한다
async function glide(pts,ms,f,art=hand){const t0=now();for(;;){const t=Math.min(1,(now()-t0)/ms),e=ms<200?t:t<.5?2*t*t:1-2*(1-t)*(1-t),u=e*(pts.length-1),i=Math.min(pts.length-2,u|0),x=pts[i][0]+(pts[i+1][0]-pts[i][0])*(u-i),y=pts[i][1]+(pts[i+1][1]-pts[i][1])*(u-i);
  gHand.innerHTML=art(x,y);gHand.setAttribute('transform',`translate(${x} ${y})`);f?.(x,y);hx=x;hy=y;if(t===1)return;await frame()}}
let hx=120,hy=800;const poke=async()=>{await wait(90);await glide([[hx,hy],[hx,hy-10],[hx,hy]],240)};
// 손이 쉬는 자리: 선생님 어깨 바로 앞. 시범은 여기서 나와 여기로 돌아온다
const home=()=>{if(!$('#who svg'))return[120,800];const[x,y]=shoulder();return[x+110,y-170]};
const off=()=>{gHand.innerHTML='';[hx,hy]=home()};
const loops=(n,r=70)=>Array.from({length:n*12+1},(_,i)=>[CX+Math.cos(i*.524)*r*(1+.25*Math.sin(i*.37)),CY+Math.sin(i*.524)*r]);
async function showPick(c,real=true){look(paintSpot(c));await glide([[hx,hy],SPOT[c]],700);await poke();if(real)grab(c)}
// 거의 닿았으면 나머지는 저절로 옮겨 가서 목표와 똑같은 색이 된다
async function land(){const a=p;for(let t=0;t<1;){t=Math.min(1,t+.06);p=norm(Object.fromEntries([...ORDER].map(k=>[k,lerp(a[k],goal.to[k],t)])));trail=[];drawWork();await frame()}}
async function demo(){
  if(goal.kind==='rub'){for(let c;!same(p,goal.to)&&(c=toward(p,goal,held));){await showPick(c);await wait(350);look(workSpot(),goalSpot);await glide([[hx,hy],loops(1,95)[0]],600,brush);trail=[];put=[hx,hy,now()];
    const L1=loops(9,95);for(let i=1;i<L1.length&&!same(p,goal.to)&&toward(p,goal,held)===c;i++){await glide([L1[i-1],L1[i]],80,(x,y)=>{smear(x,y);brush(x,y)})}
    }for(let i=0;i<3;i++)await glide([[hx,hy],[hx+22,hy-10]],160,(x,y)=>{smear(x,y);brush(x,y)});await land();drawGoal(true)}
  if(goal.kind==='cell'){let c;while(c=cellLeft()){if(held!==c){await showPick(c);await wait(250)}look(workSpot());const k=recipe.findIndex((r,j)=>r===c&&!drops[j]);await glide([[hx,hy],dropAt(k,recipe.length)],600,brush);await poke();await drop(hx,hy);await wait(300)}await finishCell()}
  if(goal.kind==='dot'){await showPick('r');await wait(250);look(workSpot(),[585,234,150]);for(const[x,y]of[[160,210],[270,290],[230,180],[160,300],[280,210]]){if(share()>.36)break;await glide([[hx,hy],[x,y]],420,brush);await poke();stamp(x,y);await wait(420)}}
  await wait(900);look();await glide([[hx,hy],home()],500)}
async function finishCell(){await wait(350);drawCell(true);await wait(650);filled[goal.i]=true;drawCells()}

function smear(x,y){if(!held||Math.hypot(x-CX,y-CY)>WR*1.15){put=null;return}if(put){const d=Math.hypot(x-put[0],y-put[1]);if(d<2)return;if(!there)p=rub(p,held,Math.min(d/WR,(now()-put[2])*FAST));if(goal.kind==='rub'){trail.push([x,y]);if(trail.length>9)trail.shift();drawWork();drawGoal(!there&&same(p,goal.to))}}put=[x,y,now()]}

// 이끌 때 목표 색(물감 셋이면 가운데 색도)에 닿으면 붓을 떼라고 말한다. 뗄 때까지 색은 거기 머물고, 고리는 다 된 목표나 다음 물감에 뜬다
function arrive(){if(there||!guide)return;const end=same(p,goal.to);if(!end&&!(goal.mid&&held!==goal.last&&p[goal.last]<goal.to[goal.last]&&based(p,goal)))return;
  there=true;tell(ga(end?goal.name:'주황')+' 됐어! 이제 붓을 떼.');drawGoal();look(end?goalSpot:paintSpot(goal.last))}

function reset(){there=false;held=null;trail=[];put=null;drops=[];if(goal.kind==='dot'){red=new Set;goal.use='r'}if(goal.kind==='rub')p=goal.start;if(goal.kind==='cell'){recipe=rec(goal.i);goal.use='yrb';filled[goal.i]=false;drawCells()}else gCells.innerHTML='';drawPaints();drawWork();drawGoal();brush();off()}
const reached=()=>goal.kind==='rub'?same(p,goal.to):goal.kind==='cell'?!cellLeft():goal.all?share()>.95:share()>.3;
const next=()=>goal.kind==='rub'?toward(p,goal,held):goal.kind==='cell'?(recipe.some((c,j)=>c===held&&!drops[j])?held:cellLeft()):'r';
// 이끌기: 집을 물감이 먼저 돋보이고, 집으면 문지를 곳이 돋보인다
function lead(){if(!guide)return look();const c=next();if(!c||reached())return look();held===c?look(...goal.kind==='rub'?[workSpot(),goalSpot]:goal.kind==='dot'?[workSpot(),[585,234,150]]:[workSpot()]):look(paintSpot(c))}
let guide=false,mine=false,settled=null;
function judge(){if(!mine)return;if(reached()){mine=false;settled?.();return}const c=next();
  if(goal.kind==='rub'&&held&&c&&c!==held&&!same(p,goal.start)){const one=[...ORDER].find(k=>p[k]>.93);tell((c===goal.last&&p[c]<goal.to[c]?'이제':one?PAINTS[one]+'이 됐네.':guide?'이제':'조금 지나갔네.')+` ${PAINTS[c]}을 문질러 볼까?`);look(paintSpot(c));return}lead()}
// 가만히 있으면 할 곳에 고리가 뜬다. 문지를 차례면 고리가 문지르는 길을 따라 돈다. 손은 시범에서만 나온다
async function nudge(){const id=run;for(;;){await wait(500);if(id!==run||!mine)return;if(down||now()-lastTouch<(guide?4500:9000))continue;const c=next();if(!c)continue;const t=lastTouch;
  if(goal.kind==='rub'&&held===c){look();await glide(loops(2),2400,null,()=>ring());off();if(t===lastTouch&&mine)lead()}else look(held===c?workSpot():paintSpot(c));
  if(t===lastTouch)lastTouch=now()}}

async function praise(){const good=goal.kind==='dot'?'멀리서 보니 '+(goal.all?'이제 빨강이야!':'주황이야! 점들이 섞여 보여.'):ga(goal.name)+' 됐어!'+(step===1&&guide?' 노랑이랑 파랑이 만났네.':'');tell(good);look();off();held=null;brush();drawPaints();
  if(goal.kind==='rub'){await land();gGoal.innerHTML='';const c=blend(p);const g=add('g',{class:'big'},gWork);for(let t=0;t<=1;t+=.05){const e=1-(1-t)**3,[x,y]=at(6),k=1+e*1.35;g.setAttribute('transform',`translate(${x+(CX-x)*e} ${y+(CY-y)*e}) scale(${k})`);if(!t)g.innerHTML=`<circle r="${WR/2.35}" fill="#EFEDE4"/>`+THING[goal.thing](c);await frame()}}
  if(goal.kind==='cell')await finishCell();await wait(200);
  await press(good)}

// 선생님 차례 뒤의 첫 내 차례: 손이 나가고, 밝아지고, 가운데에 '네 차례!'가 한 번
async function mineNow(){if(gHand.innerHTML)await glide([[hx,hy],home()],450);off();teach(false);const e=$('#turn');e.hidden=true;void e.offsetWidth;e.hidden=false}
async function turn(g,text,led){if(teaching())await mineNow();goal=g;reset();guide=led;mine=true;lastTouch=now();tell(text);lead();nudge();const id=run;await new Promise(r=>settled=()=>id===run&&r());await praise()}
async function play(s,a=0,showAgain=false){run++;pressed=null;mine=false;down=false;const id=run,S=STEPS[s];if(step!==s){step=s;filled={}}act=a;
  teach(true);$('#turn').hidden=true;$('#pick').hidden=true;$('#play').hidden=false;$('#who').innerHTML=S.who==='S'?SEURAT:ITTEN;build();
  S.full?.forEach(i=>filled[i]=true);for(const[k,g]of S.acts.slice(0,a))if(k!=='say'&&k!=='demo'&&g.kind==='cell')filled[g.i]=true;
  if(showAgain){goal=S.acts[a][1];reset();tell('다시 볼까?');await wait(500);await demo()}
  for(;act<S.acts.length;act++){const[k,g,t]=S.acts[act];shelf.put({at:[s,act]});
    if(k==='say'){goal=S.acts[1][1];reset();await press(g)}
    if(k==='demo'){goal=g;reset();tell(t);await wait(500);await demo();if(g.kind==='cell')filled[g.i]=false;await press(g.kind==='rub'?ga(g.name)+' 됐지?':'봤지?')}
    if(k==='lead'||k==='solo')await turn(g,t,k==='lead')}
  if(id!==run)return;finish(s)}
function finish(s){const v=shelf.all,done=[...new Set([...v.done,s])],open=!v.open&&[1,2,3].every(k=>done.includes(k));shelf.put({done,at:[after(s)||1,0],open:v.open||open,dots:v.dots||s===7});if(open)return opening();after(s)?play(after(s)):picker()}
$('#again').onclick=()=>{if(step)act<2?play(step,1):play(step,act,true)};
$('#skip').onclick=()=>{if(!step)return leave();const S=STEPS[step],k=S.acts[act][0];const i=S.acts.findIndex(a=>a[0]==='lead');k==='say'||k==='demo'?play(step,i):after(step)?play(after(step)):picker()}; // 시범이면 내 차례로, 내 차례면 다음 단계로

let down=false;const pt=e=>{const q=new DOMPoint(e.clientX,e.clientY).matrixTransform(st.getScreenCTM().inverse());return[q.x,q.y]};
st.onpointerdown=e=>{if(!mine||down)return;down=e.pointerId;lastTouch=now();off();try{st.setPointerCapture(e.pointerId)}catch{}const[x,y]=pt(e);
  e.target.ontouchend=e.target.ontouchcancel=t=>{if(down!==false&&!t.touches.length)lift()}; // up이 안 와도 손이 다 떨어지면 뗀 것이다. 문지르면 닿은 그림이 새로 그려져 사라지므로 그 그림에서 바로 듣는다
  const c=[...goal.use].find(c=>Math.hypot(SPOT[c][0]-x,SPOT[c][1]-y)<PR+18);if(c){grab(c);lead();return}
  if(goal.kind==='cell'){const[a,b]=at(goal.i);if(held&&(Math.hypot(x-CX,y-CY)<WR+16||Math.hypot(x-a,y-b)<74)){brush(x,y);const c=held;setTimeout(()=>mine&&held===c&&brush(...SPOT[c]),260);drop(x,y).then(ok=>{if(ok===false)tell(`빈 방울은 ${PAINTS[cellLeft()]}이야.`);judge()})}return}
  if(goal.kind==='dot'){if(held&&stamp(x,y)){brush(x,y);judge()}return}
  if(held){trail=[];smear(x,y);brush(x,y);look();arrive()}};
st.onpointermove=e=>{if(down!==e.pointerId||!mine)return;const[x,y]=pt(e);if(goal.kind==='rub'&&held){smear(x,y);if(put)brush(x,y);arrive()}};
const lift=()=>{down=there=false;lastTouch=now();put=null;trail=[];if(mine&&goal.kind==='rub'){drawWork();judge()}}; // 다 됐는지는 손을 떼야 본다
st.onpointerup=st.onpointercancel=e=>{if(down===e.pointerId)lift()};

// 새 팔레트가 열리는 장면: 열두 색 가운데 일곱이 접시로 모여 섞이고, 다섯이 남는다
async function opening(){run++;step=0;$('#pick').hidden=true;$('#play').hidden=false;$('#who').innerHTML=ITTEN;goal={kind:'none',use:''};build();
  const OLD=['#E82721','#FF7F11','#FCD202','#8FCB2E','#1F8A4C','#5BBCEB','#0D5AC9','#8B3FB0','#F5779F','#FFC79A','#8A5230','#2E2E33'],KEEP={0:4,2:0,6:8,11:10};
  gWork.innerHTML=`<circle cx="${CX}" cy="${CY}" r="${WR}" fill="#EFEDE4" stroke="#C9CBC0" stroke-width="4"/>`;const g=OLD.map((c,i)=>{const[x,y]=at(i),e=add('g',{},gPaint);e.innerHTML=paintBlob(0,0,50,c,i);return{e,x,y,i,keep:KEEP[i]}});const put=(o,x,y,s)=>o.e.setAttribute('transform',`translate(${x} ${y}) scale(${s})`);g.forEach(o=>put(o,o.x,o.y,1));
  await press('이제 섞을 줄 아니까, 이만큼만 있으면 돼.');
  for(let t=0;t<=1;t+=.012){g.forEach(o=>{const d=o.keep==null?Math.max(0,Math.min(1,(t*1.5-o.i*.035))):Math.max(0,Math.min(1,t*1.8-.8)),e=d*d*(3-2*d);if(o.keep==null)put(o,o.x+(CX-o.x)*e,o.y+(CY-o.y)*e,1-e*.75);else{const a=o.i+(o.keep-o.i)*e,[x,y]=at(a);put(o,x,y,1+.24*e)}if(d===1&&o.keep==null)o.e.style.opacity=0});await frame()}
  const w=add('g',{},gPaint);const[wx,wy]=SPOT.w;for(let t=0;t<=1;t+=.08){w.innerHTML=paintBlob(0,0,62,TUBE.w,2);w.setAttribute('transform',`translate(${wx} ${wy}) scale(${t})`);await frame()}
  gWork.innerHTML+=paintBlob(CX,CY,WR-26,blend({y:1,b:1}),3);await press('없는 색은 섞으면 돼. 칠하러 가자!');leave()}

// 단계 고르기: 만들어 본 것은 색이 있고, 아직인 것은 선만 있다. 하던 단계에 붓이 놓인다
function icon(s,on){const S=STEPS[s],c=x=>on?x:'#fff';if(THING[S.icon]){const g=S.acts.find(a=>a[1].thing===S.icon)[1];let h=THING[S.icon](c(blend(g.to)));if(!on)h=h.replace(/fill="#(FCD202|5DA82E|5A3A28)"/g,'fill="#fff"');return h}
  if(S.icon==='점')return`<circle r="50" fill="#fff" ${line()}/>`+sites.filter((_,i)=>i%3===0).map(([x,y],i)=>`<circle cx="${x*.33}" cy="${y*.33}" r="4.200" fill="${on?(i%3?TUBE.y:TUBE.r):'#fff'}" stroke="${on?'none':INK}" stroke-width="1.200"/>`).join('');
  const all=S.icon==='셋'?[0,2,4,6,8,10]:[...Array(12).keys()];return all.map(i=>{const r=S.icon==='셋'?15:11.5,a=i*Math.PI/6;return`<circle cx="${Math.sin(a)*46}" cy="${-Math.cos(a)*46}" r="${r}" fill="${c(i%4?blend(sum(rec(i))):TUBE['yrb'[i/4]])}" ${line(3.5)}/>`}).join('')}
function picker(){run++;teach(false);$('#play').hidden=true;$('#pick').hidden=false;const v=shelf.all,d=new Set(v.done),[cur,scene]=v.at;$('#pick').replaceChildren(...WAY.map((s,k)=>{const b=document.createElement('button');b.setAttribute('aria-label',k+1+'번째 색 섞기');
  b.innerHTML=`<svg viewBox="-80 -80 160 160"><circle r="76" fill="#FBFAF6" ${line(4)}/>${icon(s,d.has(s))}${s===cur?`<g transform="translate(46 58) rotate(38) scale(.4)"><path d="M-9-66H9L6-190Q0-198-6-190Z" fill="#C98B4B" ${line(6)}/><path d="M-14-86h28v26h-28z" fill="#C9D2D4" ${line(6)}/><path d="M-14-60C-26-34-10-18 0 0 10-18 26-34 14-60Z" fill="#E82721" ${line(6)}/></g>`:''}</svg>`;b.onclick=()=>play(s,s===cur?scene:0);return b}))}
$('#out').onclick=()=>$('#play').hidden?leave():picker();
const leave=()=>location.href='./'+location.search;
clock();
// 글씨체가 늦게 바뀌어 보이지 않게 받아 온 뒤 연다. 못 받아도 1초면 연다
Promise.race([document.fonts.load('19px Jua','다시보기건너뛰기').catch(()=>{}),new Promise(r=>setTimeout(r,1000))]).then(picker);
