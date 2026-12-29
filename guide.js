// 섞은 색 쓰기 안내: 새 팔레트가 열린 사람이 그림을 처음 열 때 한 번. 노랑을 접시에 놓고, 파랑을 문지르고, 만든 초록으로 칠한다
// 선생님 손이 먼저 하고 아이가 따라 한다. 시범도 진짜 단추·접시·그림을 누른다. 끝나거나 도중에 나가면 그림·되돌리기·접시·고른 색을 안내 전으로 돌려놓는다
const GREEN=norm({y:1,b:1}),YELLOW=TUBES+1,BLUE=TUBES+2;
const mid=s=>{const r=$(s).getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2,Math.max(r.width,r.height)/2+4]};
// 칠해 볼 곳: 위아래로도 넉넉한 칸에서 가장 긴 가로줄의 가운데. [x, y, 반지름] 화면 pt
function field(){let n=0,X=0,Y=0;for(let y=60;y<H-60;y+=12)for(let x=6,k=0;x<W;x+=6){const q=cells[y*W+x];k=[-42,-21,21,42].every(d=>cells[(y+d)*W+x]===q)&&cells[y*W+x-6]===q?k+1:0;if(k>n){n=k;X=x-k*3;Y=y}}
  const r=$('#paper').getBoundingClientRect();return[r.x+X*base,r.y+Y*base,Math.min(n*3,150)*base]}
const fire=(e,type,x,y)=>e.dispatchEvent(new PointerEvent(type,{pointerId:99,pointerType:'touch',button:0,width:20,height:20,clientX:x,clientY:y}));
// 차례: at = 볼 곳, ok = 내 차례에 누를 수 있는 곳, done = 해냈는지, act = 선생님이 하는 것, way = 고리가 도는 길
const STOPS=[
  {at:()=>mid('[data-c="13"]'),ok:'[data-c="13"]',done:()=>dip===YELLOW,act:()=>$('[data-c="13"]').click()},
  {at:()=>mid('#plate'),ok:'#plate',done:()=>bowl&&!held,act:([x,y])=>{fire(plate,'pointerdown',x,y);fire(plate,'pointerup',x,y)}},
  {at:()=>mid('[data-c="14"]'),ok:'[data-c="14"]',done:()=>dip===BLUE,act:()=>$('[data-c="14"]').click()},
  {at:()=>mid('#plate'),ok:'#plate',done:()=>same(bowl,GREEN)&&!held,way:r=>`M${r*.42} 0A${r*.42} ${r*.42} 0 1 1 ${-r*.42} 0A${r*.42} ${r*.42} 0 1 1 ${r*.42} 0`,
    act:async([x,y,r])=>{const t0=performance.now(),q=()=>{const a=(performance.now()-t0)*.0072;return[x+Math.cos(a)*r*.42,y+Math.sin(a)*r*.42]};fire(plate,'pointerdown',...q());while(!same(bowl,GREEN)){await tick();finger(...q());fire(plate,'pointermove',...q())}fire(plate,'pointerup',...q())}},
  {at:field,ok:'#desk',done:()=>undo.length&&!stroke&&performance.now()-tour.up>900,way:r=>`M${-r*.7} 0L${r*.7} 0Z`,
    act:async([x,y,r])=>{fire(desk,'pointerdown',x,y);const pts=[[0,0],[-.7,-.15],[.7,-.1],[-.7,.1],[.7,.15]].map(([a,b])=>[x+a*r,y+b*r]);await glide(pts,1700,(...p)=>fire(desk,'pointermove',...p));fire(desk,'pointerup',...pts[4])}}];

let tip=[0,0];
// 장면이 바뀌거나 안내가 끝나면 기다리던 것은 거기서 멈춘다
const tick=(t=tour,id=t.run)=>new Promise(ok=>requestAnimationFrame(()=>tour===t&&t.run===id&&ok()));
const rest=async ms=>{const end=performance.now()+ms;while(performance.now()<end)await tick()};
// 팔은 팔레트 반대쪽 아래에서 뻗어 팔레트를 덮지 않는다. 세로에서는 팔레트가 아래라 오른쪽 아래에서
function finger(x,y){tip=[x,y];const s=Math.max(.5,Math.min(innerWidth,innerHeight)/900);$('#tour .hand').innerHTML=`<g transform="translate(${x} ${y})">${HAND(innerWidth*(right()?.28:.72)-x,innerHeight*1.25-y,60*s,s)}</g>`}
async function glide(pts,ms,f){const t0=performance.now();for(;;){const t=Math.min(1,(performance.now()-t0)/ms),u=(t<.5?2*t*t:1-2*(1-t)*(1-t))*(pts.length-1),i=Math.min(pts.length-2,u|0),p=[0,1].map(k=>pts[i][k]+(pts[i+1][k]-pts[i][k])*(u-i));finger(...p);f?.(...p);if(t===1)return;await tick()}}
const dim=(...spots)=>$('#tour .dim').innerHTML=spots.length?`<mask id="holes"><rect width="100%" height="100%" fill="#fff"/>${spots.map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r+6}" fill="#000"/>`).join('')}</mask><rect width="100%" height="100%" fill="#AEBFB7" opacity=".62" mask="url(#holes)"/>`:'';
function halo(s){const[x,y,r]=s.at();$('#tour .halo').innerHTML=`<g transform="translate(${x} ${y})">${s.way?`<g>${ring(Math.max(12,r*.24),s.ok==='#desk'?'#FFB020':undefined)}<animateMotion dur="1.8s" repeatCount="indefinite" path="${s.way(r)}"/></g>`:[[r*.3+6,.35],[6,1]].map(([w,o])=>`<circle r="${r}" fill="none" stroke="#FFB020" stroke-width="${w}" opacity="${o}"><animate attributeName="r" values="${r-2};${r+6};${r-2}" dur="1.4s" repeatCount="indefinite"/></circle>`).join('')}</g>`}
const shout=t=>{document.querySelectorAll('.turn').forEach(e=>e.remove());const e=el('div',{className:'turn',textContent:t});document.body.append(e);setTimeout(()=>e.remove(),1500)};

function blankTour(){paint.putImageData(tour.pic,0,0);undo=[];stroke=held=null;trail=[];forget();bowl=null;pour(PLATE,'접시',null);color=dip=TUBES;brush=0;erase=sip=false;state()}
function startTour(){tour={run:0,mine:false,up:0,quiet:0,stop:null,pic:paint.getImageData(0,0,W,H),undo,bowl,color,dip,brush};
  if(!$('#jua'))document.head.append(el('link',{id:'jua',rel:'stylesheet',href:'https://fonts.googleapis.com/css2?family=Jua&display=swap'}));
  document.body.insertAdjacentHTML('beforeend','<svg id="tour" aria-hidden="true"><g class="dim"></g><g class="halo"></g><g class="hand"></g></svg>');show1()}
async function show1(){tour.run++;tour.mine=false;tour.since=performance.now();blankTour();tip=[innerWidth*(right()?.4:.6),innerHeight+60];await rest(500);
  for(const s of STOPS){const at=s.at();dim(at,...s.way&&s.ok==='#plate'?[mid(`.b[data-b="${brush}"]`)]:[]);const from=s===STOPS[4]||s===STOPS[3]?[at[0]+(s===STOPS[3]?at[2]*.42:0),at[1]]:at;await glide([tip,from],700);await glide([tip,[tip[0],tip[1]-10],tip],240);await s.act(at);await rest(s.way?800:450)}
  mine1()}
async function mine1(){tour.run++;tour.mine=true;$('#tour .hand').innerHTML='';dim();blankTour();shelf.put({guided:true});shout('네 차례!');
  for(const s of STOPS){tour.stop=s;halo(s);while(!s.done()){await tick();$('#tour .halo').style.opacity=held||stroke?0:1}}
  shout('이제 마음껏 칠해!');endTour(true)}
// soft = 연습한 자국이 스르르 사라진다
function endTour(soft){const t=tour;if(!t)return;tour=null;$('#tour').remove();
  if(soft){const c=mk();c.className='fade';c.getContext('2d').drawImage($('#c'),0,0);$('#c').after(c);setTimeout(()=>c.remove(),700)}else document.querySelectorAll('.turn').forEach(e=>e.remove());
  paint.putImageData(t.pic,0,0);stroke=held=null;trail=[];forget();({undo,bowl,color,dip,brush}=t);pour(PLATE,'접시',bowl);erase=sip=false;fit();state()}
// 선생님 차례에는 어디를 눌러도 내 차례로 넘어가고(0.5초 안에 닿은 손은 세지 않는다), 내 차례에는 지금 할 곳만 눌린다. 문·멈춤·뒤로는 늘 된다
for(const type of['pointerdown','pointerup','click'])addEventListener(type,e=>{if(!tour||!e.isTrusted||!e.target.closest('#draw')||e.target.closest('#top')&&!e.target.closest('#print,#undo'))return;const now=performance.now();
  if(tour.mine&&now>tour.quiet){if(type==='pointerup')tour.up=now;else if(!e.target.closest(tour.stop.ok))e.stopPropagation();return}
  e.stopPropagation();if(tour.mine)return;if(type==='pointerdown')tour.down=now;if(type==='pointerup'&&tour.down>tour.since+500){tour.quiet=now+400;mine1()}},true);
for(const t of['tt:pause','pagehide'])addEventListener(t,()=>endTour());document.addEventListener('visibilitychange',()=>document.hidden&&endTour());
addEventListener('resize',()=>{if(tour)tour.mine?halo(tour.stop):show1()});
