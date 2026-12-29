// 색 섞기 일곱 단계: 규칙과 자료만(그리는 일은 하지 않음). 모든 단계가 말 → 시범 → 네 차례 → 칭찬 → 도움 없이 한 번 더의 한 벌을 쓴다
// 과제(task) 종류: rub = 접시를 문질러 goal 안에서 멈추기, drop = 칸(cells)에 레시피대로 방울 놓기, dot = 점을 겹쳐 찍어 goal 안에서 멈추기
// goal = 접시에 to가 든 정도(0~1)의 범위. show = 시범을 보여 주는 과제. 말: say 시범 전, turn 네 차례, nice 칭찬, over 지나쳤을 때
const WHEEL=['y','yyyr','yr','yrrr','r','rrrb','rb','rbbb','b','bbby','by','byyy']; // 색 동그라미 열두 칸의 레시피, 위에서 시계 방향
const twice=(t,again)=>[{...t,show:true},{...t,say:null,turn:again}]; // 시범과 함께 한 번, 도움 없이 한 번 더
const STEPS=[
  {who:'itten',tasks:twice({kind:'rub',from:'y',to:'b',goal:[.34,.62],say:'파랑을 집어서 노랑에 문질문질. 색이 변하는 걸 봐.',turn:'네 차례야. 초록이 되면 손을 떼 봐.',nice:'초록이다!',over:'파랑이 됐네. 노랑을 다시 문질러 볼까?'},'한 번 더. 초록에서 멈춰 봐.')},
  {who:'itten',tasks:[...twice({kind:'rub',from:'y',to:'r',goal:[.3,.74],say:'이번엔 노랑에 빨강이야.',turn:'네 차례야. 주황에서 멈춰 봐.',nice:'주황이다!',over:'빨강이 됐네. 노랑을 다시 문질러 볼까?'},'주황을 한 번 더.'),
    ...twice({kind:'rub',from:'r',to:'b',goal:[.35,.68],say:'빨강에 파랑을 문지르면?',turn:'네 차례야. 보라에서 멈춰 봐.',nice:'보라다!',over:'파랑이 됐네. 빨강을 다시 문질러 볼까?'},'보라를 한 번 더.')]},
  {who:'itten',tasks:[...twice({kind:'rub',from:'r',to:'w',goal:[.42,.86],say:'하양을 문지르면 색이 연해져.',turn:'네 차례야. 분홍을 만들어 봐.',nice:'분홍이다!',over:'하얘졌네. 빨강을 다시 문질러 볼까?'},'분홍을 한 번 더.'),
    ...twice({kind:'rub',from:'b',to:'w',goal:[.5,.94],say:'파랑도 연하게 해 볼게.',turn:'하늘색을 만들어 봐.',nice:'하늘색이다!',over:'하얘졌네. 파랑을 다시 문질러 볼까?'},'하늘색을 한 번 더.')]},
  {who:'itten',tasks:[{kind:'drop',cells:[2],show:true,say:'빈 방울 수만큼 물감을 놓을게.',turn:'네 차례야. 노랑 하나, 빨강 하나.',nice:'주황이 태어났네!'},
    {kind:'drop',cells:[6,10],turn:'남은 두 칸도 채워 봐.',nice:'색 동그라미가 반쯤 찼어!'}]},
  {who:'itten',tasks:[{kind:'drop',cells:[1],show:true,say:'이번엔 노랑 셋, 빨강 하나.',turn:'네 차례야.',nice:'노랑에 가까운 주황이네!'},
    {kind:'drop',cells:[3,5,7,9,11],turn:'나머지 칸도 채워 봐.',nice:'색 동그라미를 다 채웠어!'}]},
  {who:'itten',tasks:[...twice({kind:'drop',cells:['rryyb'],say:'세 가지 색을 다 넣으면?',turn:'네 차례야.',nice:'갈색이다!'},'갈색을 한 번 더.'),
    {kind:'rub',from:'y',to:'b',goal:[.1,.34],like:'yyyyb',turn:'이 색이랑 똑같이 만들어 봐.',nice:'똑같다!',over:'조금 지나갔네. 노랑을 다시 문질러 볼까?'}]},
  {who:'seurat',tasks:twice({kind:'dot',from:'y',to:'r',goal:[.28,.68],say:'노랑 점 위에 빨강 점을 콕콕. 멀리서 보면?',turn:'네 차례야. 멀리서 주황이 되게 콕콕.',nice:'점들이 모여 주황이 됐네!',over:'빨강이 됐네. 노랑 점을 찍어 볼까?'},'한 번 더 콕콕.')},
];
const OPENS={palette:3,dots:7}; // 이만큼 마치면 열림: 다섯 색 팔레트, 점 붓
const DOT=.13; // 한 번 누를 때 점이 덮는 넓이

// 과제 하나를 하는 상태. 시범도 아이도 같은 동작(pick, rub, lift, drop, press)을 쓴다
function play(task,filled=[]){
  const rubs=task.kind!=='drop',cells=task.cells||[],recipe=c=>WHEEL[c]||c;
  const g={task,hand:null,q:rubs?part(task.from):null,filled:cells.map((c,i)=>filled[i]||''),done:false};
  const left=i=>[...g.filled[i]].reduce((s,c)=>s.replace(c,''),recipe(cells[i]));
  const at=()=>share(g.q,part(task.to)),inside=()=>at()>=task.goal[0]&&at()<=task.goal[1];
  return Object.assign(g,{left,
    pick(c){g.hand=c},
    rub(d,ms){if(g.hand&&!g.done)g.q=rub(g.q,part(g.hand),d,ms)},
    press(){if(!g.hand||g.done)return false;const to=part(g.hand);g.q=g.q.map((v,i)=>v+(to[i]-v)*DOT);return true},
    // 손을 뗌: 'done' 목표에서 멈춤, 'over' 지나침, '' 아직
    lift(){if(!rubs||g.done||!g.hand)return'';if(inside()){g.done=true;return'done'}return at()>task.goal[1]?'over':''},
    // 칸에 한 방울: 레시피에 남은 색일 때만 들어간다. 'full' 그 칸이 참, 'done' 모두 참, 'in' 들어감, '' 안 들어감
    drop(i){if(!g.hand||g.done||!left(i).includes(g.hand))return'';g.filled[i]+=g.hand;if(left(i))return'in';g.done=cells.every((_,k)=>!left(k));return g.done?'done':'full'},
    // 지금 이끌어 줄 동작 하나: {pick:'b'} 그 물감을 집기, {rub:true}, {press:true}, {drop:칸}
    next(){if(g.done)return null;
      if(rubs){const c=at()>task.goal[1]?task.from:task.to;return g.hand!==c?{pick:c}:task.kind==='dot'?{press:true}:{rub:true}}
      const open=cells.map((_,i)=>i).filter(left),i=open.find(i=>left(i).includes(g.hand))??open[0];return left(i).includes(g.hand)?{drop:i}:{pick:left(i)[0]}}})}

// 사람마다 어디까지 했는지와 내 색: 그림처럼 열쇠에 사람을 붙인다. step = 마친 단계 수, task = 그 단계에서 할 과제, filled = 놓던 방울, mine = 내 색, bowl = 접시
const shelf={key:()=>'yan.mix.'+me,
  read(){const o={step:0,task:0,filled:[],mine:[],bowl:null};try{Object.assign(o,JSON.parse(localStorage.getItem(shelf.key())))}catch{}return o},
  write(o){const s={...shelf.read(),...o};try{localStorage.setItem(shelf.key(),JSON.stringify(s))}catch(e){oops(e)}return s}};
const opened=k=>shelf.read().step>=OPENS[k];
// 과제를 마치거나 건너뛰면 다음 자리로. 이미 마친 단계를 다시 해도 마친 단계 수는 줄지 않는다
function after(step,task){const last=task+1>=STEPS[step].tasks.length,to=last?[step+1,0]:[step,task+1],s=shelf.read();
  if(to[0]>s.step||to[0]===s.step&&to[1]>s.task)shelf.write({step:to[0],task:to[1],filled:[]});return to}

// 이미 채운 색 동그라미 칸(칸 번호 → 레시피): 마친 과제는 레시피대로 차 있고, 하던 과제는 놓은 만큼
function wheel(step,task,g){const o={};STEPS.forEach((s,i)=>s.tasks.forEach((t,k)=>(t.cells||[]).forEach((c,j)=>{if(typeof c==='number'){if(i<step||i===step&&k<task)o[c]=WHEEL[c];else if(t===g?.task)o[c]=g.filled[j]}})));return o}

// 진행: 말 → 시범 → 처음으로 되돌림 → 네 차례(한 동작씩 이끎) → 칭찬 → 다음 과제. 화면(view)이 할 일은 넷뿐이다
//   open(step,task) 과제가 바뀜 · say(말, 눌러야 넘어가나) · draw(g, 돋보일 동작) · act(동작, g) 앱 손가락이 한 동작을 함. g가 없으면 흉내만 내고, 있으면 g에 실제로 한다
// sleep(ms)은 덮개가 떠 있는 동안 멈추는 시계여야 한다
function course(view,sleep){
  const STOP={},IDLE=6000;let run=0,at=[0,0],g=null,mine=false,moved=0,tapped=null,skipped=null;
  const tap=()=>new Promise(ok=>tapped=ok);
  async function begin(step,task,demo){const n=++run,ok=async p=>{const v=await p;if(n!==run)throw STOP;return v};
    const t=STEPS[step]?.tasks[task];at=[step,task];mine=false;g=null;if(!t)return view.end?.();view.open(step,task);
    const s=shelf.read(),filled=s.step===step&&s.task===task?s.filled:[];
    try{
      if(demo??t.show){const d=play(t);let on=true;const go=async p=>{await ok(p);if(!on)throw STOP};view.draw(d,null);
        const show=async()=>{if(t.say){view.say(t.say,true);await go(tap())}view.say(t.say||t.turn,false);while(!d.done){const a=d.next();view.draw(d,a);await go(view.act(a,d))}await go(sleep(1200))};
        await ok(Promise.race([show().catch(e=>{if(e!==STOP)throw e}),new Promise(r=>skipped=r)]));on=false;view.hush()} // 건너뛰면 하던 시범도 멈춘다
      skipped=null;g=play(t,filled);mine=true;moved=0;view.say(t.turn,false);view.draw(g,g.next());
      for(;;){await ok(sleep(500));if(g.done)return;if((moved+=500)>=IDLE){moved=0;await ok(view.act(g.next(),null))}} // 가만히 있으면 그 한 동작만 다시 보여 줌
    }catch(e){if(e!==STOP)throw e}}
  function did(r){moved=0;view.hush();view.draw(g,g.next());
    if(r==='over')view.say(g.task.over,false);
    if(r!=='done')return;
    mine=false;const n=run,t=g.task;view.say(t.nice,true);tap().then(()=>{if(n===run)begin(...after(...at))})}
  const turn=f=>(...a)=>{if(mine)did(f(...a))};
  return{begin,resume(){const s=shelf.read();return begin(s.step,s.task)},stop(){run++;mine=false;view.hush()},
    tap(){const f=tapped;tapped=null;f?.()},skip(){tapped=null;skipped?.()},again:()=>begin(...at,true),
    pick:turn(c=>g.pick(c)),rub:turn((d,ms)=>{g.rub(d,ms)}),lift:turn(()=>g.lift()),
    press:turn(()=>g.press()?g.lift():''),drop:turn(i=>{const r=g.drop(i);if(r)shelf.write(r==='done'?{filled:[]}:shelf.read().step===at[0]&&shelf.read().task===at[1]?{filled:g.filled}:{});return r}),
    get state(){return{at,mine,g}}}}
