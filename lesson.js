// 튜토리얼: 처음에는 초록 하나만 함께 만들고(짜기 시범 → 네 차례 → 섞기 시범 → 네 차례 → 고르기), 나머지는 그 일이 처음 생겼을 때 한 가지씩 알려 준다.
// 시범은 진짜 단추를 눌러서 한다(press/rub). 물감은 섞는 화면의 것 그대로다
const GREEN='c10',stage=$('#stage'),teach=$('#teach'),btn=c=>$(`#tubes [data-c=${c}]`),amount=c=>dish.sum[K.indexOf(c)];
const need=g=>K.filter(c=>g[c]); // 레시피에 있는 물감만(없는 것은 0이라 나누면 안 된다)
const{once,made}=shelf.all,remember=()=>shelf.put({once,made});let gen=0,now='',held=null; // once: 한 번 알려 준 것. made: 색마다 만든 횟수
const STOP=Symbol();

// 기다리기: 장면이 바뀌면(gen) 하던 장면은 그 자리에서 끝난다
const alive=g=>{if(g!==gen)throw STOP};
const until=(f,g=gen)=>new Promise((ok,no)=>{const t=()=>{if(g!==gen)return no(STOP);if(paused())return setTimeout(t,100);const v=f();v?ok(v):setTimeout(t,30)};t()});
const wait=ms=>{const t=performance.now();return until(()=>performance.now()-t>=ms)};

// 말풍선: 한 번에 한 문장. tap이면 화면 어디든 눌러야 넘어간다. 짜던 손이 닿아 그냥 넘어가지 않게 0.4초는 받지 않는다
let tapped=false,openAt=0;$('#shield').addEventListener('pointerdown',e=>{e.preventDefault();if(performance.now()-openAt>400)tapped=true});
function say(text){$('#say').textContent=text;teach.classList.toggle('talk',!!text);teach.classList.remove('next')}
async function tell(text){say(text);teach.classList.add('next');stage.classList.add('shut');tapped=false;openAt=performance.now();await until(()=>tapped);teach.classList.remove('next')}
function skip(label,to){const b=$('#skip');b.textContent=label||'';b.hidden=!label;b.onclick=()=>scene(to)}

// 지금 누를 것만 또렷하게: 나머지는 흐리게 하고 받지 않는다. 고리는 화면을 바꾸지 않고 자리만 짚는다
const parts=()=>[...document.querySelectorAll('#tubes button,#tools button,#dish')];
function only(...on){const set=on.map(q=>typeof q==='string'?$(q):q);parts().forEach(e=>e.classList.toggle('off',!set.includes(e)))}
const free=()=>parts().forEach(e=>e.classList.remove('off'));
let ringed=null;function ring(el){ringed=el||null;const r=$('#ring');r.hidden=!el;if(!el)return;const a=el.getBoundingClientRect(),s=stage.getBoundingClientRect(),p=el.id==='dish'?-a.width*.06:4;Object.assign(r.style,{left:a.x-s.x-p+'px',top:a.y-s.y-p+'px',width:a.width+2*p+'px',height:a.height+2*p+'px',borderRadius:el.id==='dish'?'50%':'22px'})}
addEventListener('resize',()=>setTimeout(()=>ring(ringed),50));

// 선생님 손: 손가락 끝이 (x,y)로 간다
const hand=$('#hand');let hx,hy;
const mid=(el,fx=.5,fy=.5)=>{const r=el.getBoundingClientRect();return[r.x+r.width*fx,r.y+r.height*fy]},on=(x,y)=>{const r=cv.getBoundingClientRect();return[r.x+r.width*(x+1)/2,r.y+r.height*(y+1)/2]};
const put_=(x,y,ms=0)=>{const s=stage.getBoundingClientRect();hx=x;hy=y;hand.style.transition=ms?`transform ${ms}ms cubic-bezier(.4,0,.2,1),opacity .25s`:'opacity .25s';hand.style.transform=`translate(${x-s.x}px,${y-s.y}px)`};
async function go([x,y],ms=800){if(!hand.classList.contains('in')){const s=stage.getBoundingClientRect();put_(s.right+40,s.bottom);hand.offsetWidth;hand.classList.add('in')}put_(x,y,ms);await wait(ms+80)}
const fire=(el,t,x=hx,y=hy)=>el.dispatchEvent(new PointerEvent(t,{bubbles:true,pointerId:99,clientX:x,clientY:y}));
const down=el=>{hand.classList.add('press');held=el;fire(el,'pointerdown')},up=()=>{hand.classList.remove('press');if(held){const e=held;held=null;fire(e,'pointerup')}};
const away=()=>{up();hand.classList.remove('in','press')};

// 접시를 잠깐 치웠다가 그대로 돌려놓기
const keep=()=>({a:dish.a.slice(),t:dish.t.slice(),sum:[...dish.sum],lanes:structuredClone(lanes),goal:state.goal,quiz:state.quiz,rubbed:state.rubbed,mixed:state.mixed,ready:state.ready,done:state.done});
function back(k){state.goal=k.goal;state.quiz=k.quiz;fresh();dish.a.set(k.a);dish.t.set(k.t);dish.sum=[...k.sum];dish.dirty=[0,0,N,N];lanes=structuredClone(k.lanes);const{goal,quiz,rubbed,mixed,ready,done}=k;set({goal,quiz,rubbed,mixed,ready,done})}
const clean=()=>{state.goal=GREEN;state.quiz=false;fresh()};
const lines=()=>{clean();put(K.indexOf('y'),.5);put(K.indexOf('b'),.5);show()};

// ── 시범 ──
function show_(...els){stage.classList.add('demo');document.querySelectorAll('.lit').forEach(e=>e.classList.remove('lit'));els.forEach(e=>e.classList.add('lit'))}
async function squeezeDemo(){const y=btn('y');clean();free();show_(y);await tell('꾹 누르고 있으면 물감이 나와.');await go(mid(y,tall()?.5:.45,tall()?.45:.5));down(y);await until(()=>amount('y')>=.49);up();await wait(900);await tell('줄 끝에 닿으면 손을 떼는 거야.');away()}
async function mixDemo(){const k=$('#rub'),d=$('#dish'),at=(x,y)=>on(x*R/C,y*R/C);lines();free();show_(k);await tell('이제 문질러서 섞는 거야.');await go(mid(k));hand.classList.add('press');await wait(220);set({tool:'rub'});hand.classList.remove('press');await wait(350);await go(at(.1,0),900);
  // 손가락 끝이 동그라미 가운데에 있다. 물감 오른쪽 끝에서 위아래로 오가며 왼쪽으로, 다시 오른쪽으로. 아이가 따라 할 수 있는 빠르기
  down(d);let last=performance.now(),t=0;await until(()=>{const n=performance.now();t+=Math.min(.1,(n-last)/1000);last=n;const u=(t*.32)%2;put_(...at(.1-.72*(u<1?u:2-u),.24*Math.sin(t*6.5)));fire(d,'pointermove');return t>6.2});
  up();await wait(300);hand.classList.remove('in');await wait(300);await tell('문지른 자리만 섞여.');away()}

// ── 네 차례 ──
async function yours(){stage.classList.remove('demo');away();document.querySelectorAll('.lit').forEach(e=>e.classList.remove('lit'));stage.classList.remove('shut');const y=$('#yours');y.classList.remove('pop');y.offsetWidth;y.classList.add('pop')}
// 물감 하나를 줄 끝까지: 저절로 멈추지 않는다. 닿으면 떼라고 말하고, 떼야 다음으로 간다
async function squeezeTurn(c,first,more){const b=btn(c),i=K.indexOf(c),end=()=>{const g=goal(),lead=Math.max(1,...need(g).filter(k=>k!==c).map(k=>amount(k)/g[k]));return g[c]*Math.min(PLATE,lead)},at=()=>amount(c)>=Math.min(most-.01,end()*.94);
  only(b,$('#dish'));$('#dish').classList.add('still');say(first);ring(b);
  for(;;){await until(()=>b.classList.contains('out'));ring();let told=false;await until(()=>{if(at()&&!told&&b.classList.contains('hold')){told=true;say('줄 끝에 닿았어! 이제 손을 떼.')}return!b.classList.contains('out')});if(at())break;say(more);ring(b)}$('#dish').classList.remove('still')}
async function mixTurn(){const d=$('#dish'),k=$('#rub');only(k,d);
  if(state.tool!=='rub'){say('문질러 섞기를 눌러 봐.');ring(k);await until(()=>state.tool==='rub')}
  const rest='아직 안 섞인 데를 문질러 봐.';
  for(let was=0,done=false,text='노랑과 파랑을 문질러 봐.';!done;text=rest){say(text);ring(d);await until(()=>touch);ring();let told=false,since=performance.now();await until(()=>{const n=performance.now();if(!told&&n-was>350){was=n;if(even()){told=true;say('초록이 됐어! 이제 손을 떼.')}else if(n-since>9000&&$('#say').textContent!==rest)say(rest)}return!touch});done=told||even()}}

// ── 장면 ──
let mine=null; // 아이가 짠 접시. 섞기 시범 동안 치워 둔다
const SCENES={
  async s1(){clean();show_();skip('시범 건너뛰기','t1');await tell('같이 초록을 만들어 보자.');await squeezeDemo();return't1'},
  async t1(){clean();mine=null;yours();skip('건너뛰기','s2');await squeezeTurn('y','노랑을 꾹 눌러 봐.','노랑을 줄 끝까지 더 짜 봐.');await squeezeTurn('b','이번에는 파랑이야.','파랑을 줄 끝까지 더 짜 봐.');only();skip();await wait(500);mine=keep();await tell('잘 짰어!');return's2'},
  async s2(){show_();skip('시범 건너뛰기','t2');await mixDemo();return't2'},
  async t2(){if(mine)back(mine);else lines();yours();skip('건너뛰기','end');await mixTurn();only();skip();made[GREEN]=(made[GREEN]||0)+1;remember();await wait(700);await tell('네가 초록을 만들었어!');return'end'},
  async end(){if(!even()){lines();await quick()}only($('#dish'));$('#dish').classList.add('still');set({tool:''});if(BOOK.doing){say('네가 만든 초록으로 나뭇잎을 칠해 봐.');await ask(['칠하러 가기']);return take()}say('이제 뭐 할까?');const a=await ask(['칠하러 가기','다른 색 만들기']);a?colors():take()}};
// 건너뛰어 온 접시는 이미 섞인 것으로 채운다
async function quick(){const load=[0,0,0,0,0];let p=[-.6,0];for(let i=0;i<900&&!(i%60===59&&even());i++){const a=i*.2,q=[-.2+.36*Math.cos(i*.023),0].map((v,j)=>v+.26*(j?Math.sin(a):Math.cos(a)));dish.smear(...p,...q,load);p=q}dish.lay(...p,load);Object.assign(state,{rubbed:9,mixed:true,ready:true});show()}

function reset(){gen++;up();away();skip();say('');ring();free();stage.classList.remove('demo','shut','lesson','asking');$('#ask').replaceChildren();document.querySelectorAll('.lit').forEach(e=>e.classList.remove('lit'));$('#dish').classList.remove('still');$('#yours').classList.remove('pop')}
async function scene(id){reset();now=id;stage.classList.add('lesson');most=PLATE/2;try{const run=SCENES[id]();const next=await run;if(next)scene(next)}catch(e){if(e!==STOP)throw e}}
// 접시 위에 나무 단추 몇 개를 놓고 고른 차례를 돌려준다
function ask(names){stage.classList.add('asking');let got=null;$('#ask').replaceChildren(...names.map((n,i)=>{const b=document.createElement('button');b.textContent=n;b.onclick=()=>got=[i];return b}));return until(()=>got).then(([i])=>{stage.classList.remove('asking');$('#ask').replaceChildren();return i})}

// ── 혼자 만들 때: 그 일이 처음 생겼을 때 한 가지씩 ──
const guard=f=>async(...a)=>{try{await f(...a)}catch(e){if(e!==STOP)throw e}};
const idle=()=>!stage.matches('.lesson,.asking,.shut')&&(coaching||!teach.classList.contains('talk'));
const hint=async(el,text)=>{gen++;set({open:false});await tell(text);say('');stage.classList.remove('shut');ring(el)};
const over=guard(async()=>{const g=goal();if(once.over||state.quiz||state.mixed||!idle())return;const p=need(g).map(c=>amount(c)/g[c]),base=Math.max(1,Math.min(...p));if(!need(g).some(c=>amount(c)-g[c]*base>.12))return;once.over=true;remember();await hint($('#spoon'),'많이 나왔네. 덜어내거나, 다른 물감을 더 짜면 돼.')});
const mixed=guard(async()=>{if(!idle()||!state.goal||!hit()||state.done)return;state.done=true;made[state.goal]=(made[state.goal]||0)+1;remember();const all=Object.values(made).reduce((a,v)=>a+v,0);if(once.look||state.quiz||all<2)return;once.look=true;remember();await hint($('#look'),'섞은 양을 보면 레시피와 견줄 수 있어.')});
// 연습장의 주황: 손 시범 없이 말로만 돕는다. 접시를 보고 지금 할 일을 한 문장으로. 다른 안내가 나오는 동안에는 비켜 선다
let coaching=0;function coach(){clearInterval(coaching);coaching=setInterval(()=>{if(!stage.hidden&&stage.matches('.lesson,.asking,.shut'))return;if(stage.hidden||state.goal!=='c2')return coaching=void clearInterval(coaching);
  const w=needs(),more=need(goal()).some(c=>w[K.indexOf(c)]-amount(c)>.06),s=hit()?'네가 만든 주황으로 귤을 칠해 봐.':more?'노랑과 빨강을 같은 양만큼 짜 봐.':'이제 문질러 봐.';if($('#say').textContent!==s)say(s)},150)}
// 섞기 시작: 만들어 본 색이면 레시피를 볼지 아이가 고른다(고르기 전에는 가려 둔다). id가 없으면 내 마음대로
const start=guard(async id=>{reset();most=PLATE;now='';state.goal=id;state.quiz=!!made[id];screen('stage');fresh();const help=()=>{if(BOOK.doing&&id==='c2')coach()};if(!made[id])return help();$('#dish').classList.add('still');say('이번엔 레시피 없이 해 볼래?');const a=await ask(['레시피 없이','레시피 보고']);$('#dish').classList.remove('still');if(a){state.quiz=false;fresh()}say('');if(a)help()});
// 튜브가 돌아간 뒤와 문지르던 손을 뗀 뒤에 살핀다
document.querySelectorAll('#tubes button').forEach(b=>new MutationObserver(()=>{if(!b.classList.contains('out')&&!document.querySelector('#tubes .out'))over()}).observe(b,{attributes:true,attributeFilter:['class']}));
for(const t of['pointerup','pointercancel'])$('#dish').addEventListener(t,()=>{if(state.tool==='rub')mixed()});
// 고리는 무엇이든 누르면 사라진다
stage.addEventListener('pointerdown',()=>{if(ringed&&!stage.classList.contains('lesson')&&!stage.classList.contains('shut'))ring()},true);

// 선생님을 누르면 다시 보기: 시범은 다른 접시에서 하고, 하던 접시는 그대로 돌려놓는다
$('#sir').onclick=guard(async()=>{if(!idle())return;reset();set({open:false});say('무엇을 다시 볼까?');const list=[['짜기',squeezeDemo],['섞기',mixDemo]];if(once.over)list.push(['덜어내기',()=>hint($('#spoon'),'많이 나오면 덜어내거나, 다른 물감을 더 짜면 돼.')]);if(once.look)list.push(['섞은 양',()=>hint($('#look'),'섞은 양을 보면 레시피와 견줄 수 있어.')]);
  const k=keep(),i=await ask([...list.map(v=>v[0]),'그만 보기']);if(!list[i])return say('');if(i>1)return list[i][1]();stage.classList.add('lesson');const end=()=>{reset();back(k)};skip('그만 보기');$('#skip').onclick=end;await list[i][1]();end()});

