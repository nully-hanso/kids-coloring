// 섞기 계산 검사: node test/mix.mjs
import fs from 'node:fs';import assert from 'node:assert/strict';
const{mix,part,share,rub}=new Function(fs.readFileSync(new URL('../mix.js',import.meta.url),'utf8')+';return{mix,part,share,rub}')();
const hue=h=>{const[r,g,b]=[1,3,5].map(i=>parseInt(h.substr(i,2),16)/255),M=Math.max(r,g,b),d=M-Math.min(r,g,b);return 60*(M===r?((g-b)/d+6)%6:M===g?(b-r)/d+2:(r-g)/d+4)};
const near=(a,b,w)=>Math.abs((a-b+540)%360-180)<=w;
// 두 색을 섞으면 물감처럼
for(const[s,h]of[['yb',132],['ry',25],['rb',284],['yyyb',98],['w',30]])assert.ok(near(hue(mix(part(s))),h,8),s+mix(part(s)));
// 노랑 → 연두 → 초록 → 청록 → 파랑이 차례로, 되돌아오지 않고. 구간마다 문지른 거리(반지름의 몇 배)
const walk=(a,b,step=.25)=>{let q=part(a);const o=[];for(let d=0;d<40&&share(q,part(b))<1;d+=step){q=rub(q,part(b),step,1000);o.push(q)}return o};
const go=walk('y','b'),H=go.map(q=>hue(mix(q))),zone=(a,b)=>H.filter(h=>h>=a&&h<b).length*.25;
assert.ok(H.every((h,i)=>!i||h>=H[i-1]-.5),'차례로');assert.ok(go.length*.25>14&&go.length*.25<18,'끝까지 '+go.length*.25);
const z={연두:zone(65,100),초록:zone(100,152),청록:zone(152,195),파랑:zone(195,360)};console.log('문지른 거리(반지름의 배):',JSON.stringify(z));
assert.ok(z.초록>=5&&z.초록>=2*z.청록&&z.연두>=1&&z.청록>=1,'초록이 넓음');
// 노랑을 다시 문지르면 되돌아옴, 세 색이 섞인 접시도 끝까지 감
assert.equal(mix(walk('b','y').at(-1)),mix(part('y')));assert.equal(mix(walk('rrb','w').at(-1)),mix(part('w')));
// 잘게 문지르든 크게 문지르든 같은 거리면 같은 색
let a=part('y'),b=part('y');for(let i=0;i<80;i++)a=rub(a,part('b'),.1,1000);b=rub(b,part('b'),8,10000);assert.ok(Math.abs(share(a,part('b'))-share(b,part('b')))<.01);
// 손이 아무리 빨라도 초록을 1초 넘게 지남
let q=part('y'),ms=0;for(let t=0;t<9000;t+=16){q=rub(q,part('b'),99,16);const h=hue(mix(q));if(h>=100&&h<152)ms+=16}console.log('가장 빨리 문질러도 초록에 머무는 시간:',ms+'ms');assert.ok(ms>1200);
assert.deepEqual(rub(part('y'),part('b'),5,0),part('y'));console.log('ok 섞기 계산');

// 일곱 단계를 이끌어 주는 동작만 따라 해도 끝까지 마침. 지나쳐도 되돌아오고, 더 눌러도 막히지 않음
const store={};const L=(who='A')=>new Function('localStorage','me','oops',fs.readFileSync(new URL('../mix.js',import.meta.url),'utf8')+fs.readFileSync(new URL('../lesson.js',import.meta.url),'utf8')+';return{STEPS,play,after,shelf,opened,WHEEL,course,wheel}')({getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v}},who,e=>{throw e});
const follow=(g,n=400)=>{while(!g.done&&n-->0){const a=g.next();if(a.pick)g.pick(a.pick);else if(a.rub){g.rub(.5,1000);g.lift()}else if(a.press){g.press();g.lift()}else g.drop(a.drop)}return g.done};
{const{STEPS,play,after,shelf,opened,WHEEL}=L();assert.equal(STEPS.length,7);let at=[0,0],n=0;
  while(at[0]<7){assert.equal(opened('palette'),at[0]>=3);assert.equal(opened('dots'),false);const t=STEPS[at[0]].tasks[at[1]];assert.ok(follow(play(t)),at+' 마침');
    for(const k of['say','turn','nice','over'])if(t[k])assert.ok(t[k].length<=34&&!/쉬|어려|난이도|도전|틀/.test(t[k]),t[k]);
    if(t.kind!=='drop'){const g=play(t);g.pick(t.to);for(let i=0;i<200;i++)t.kind==='dot'?g.press():g.rub(1,1000);assert.equal(g.lift(),'over',at+' 지나침');assert.deepEqual(g.next(),{pick:t.from});assert.ok(follow(g),at+' 되돌아옴')}
    else{const g=play(t);for(const c of 'krybwkrybwrybrybryb')for(let k=0;k<9;k++)for(let i=0;i<t.cells.length;i++){g.pick(c);g.drop(i)}assert.ok(g.done,at+' 마구 눌러도 참');g.filled.forEach((f,i)=>assert.equal([...f].sort().join(''),[...(WHEEL[t.cells[i]]||t.cells[i])].sort().join(''),'레시피만큼만'))}
    at=after(...at);n++}
  assert.ok(opened('palette')&&opened('dots'));console.log('ok 일곱 단계, 과제',n);
  // 마친 뒤 첫 단계를 다시 해도 그대로 열려 있음
  after(0,0);after(0,1);assert.equal(shelf.read().step,7);}
{const b=L('B');assert.equal(b.shelf.read().step,0,'다른 사람은 처음부터');b.after(0,0);b.shelf.write({mine:[[0,1,1,0,0]]});const c=L('B').shelf.read();assert.deepEqual([c.step,c.task,c.mine],[0,1,[[0,1,1,0,0]]]);
  store['yan.mix.B']='깨진 글';assert.equal(L('B').shelf.read().step,0,'깨져도 열림');
  // 방울을 놓다 나가도 이어서
  const t=b.STEPS[4].tasks[1],g=b.play(t);for(let i=0;i<7;i++){const a=g.next();a.pick?g.pick(a.pick):g.drop(a.drop)}b.shelf.write({filled:g.filled});const h=L('B').play(t,L('B').shelf.read().filled);assert.deepEqual(h.filled,g.filled);assert.ok(follow(h))}
console.log('ok 진도와 내 색');

// 진행: 가짜 화면과 빠른 시계로 처음부터 끝까지
{const late=setTimeout(()=>{console.error('진행이 멈춤');process.exit(1)},9000);const X=L('C'),log=[];let last=null,ghost=0;const tick=()=>new Promise(r=>setImmediate(r));
  const view={open(){},say(t,tap){assert.ok(t);last=[t,tap];log.push(t)},draw(){},hush(){},end(){last='끝'},async act(a,g){assert.ok(a);await tick();if(!g){ghost++;return}if(a.pick)g.pick(a.pick);else if(a.rub){g.rub(.5,1000);g.lift()}else if(a.press){g.press();g.lift()}else g.drop(a.drop)}};
  const c=X.course(view,tick);c.resume();await tick();
  const child=()=>{const{g}=c.state,a=g.next();if(a.pick)c.pick(a.pick);else if(a.rub){c.rub(.5,1000);c.lift()}else if(a.press)c.press();else c.drop(a.drop)};
  // 시범 동안에는 아이 손이 안 먹고, 시범 뒤 접시는 처음 모습
  c.pick('b');assert.equal(c.state.mine,false);c.tap();for(let i=0;!c.state.mine;i++){assert.ok(i<2000,'차례가 안 옴 '+JSON.stringify([c.state.at,last]));await tick()};assert.equal(c.state.g.q[1],1);assert.equal(last[0],X.STEPS[0].tasks[0].turn);
  for(let i=0;i<60;i++)await tick();assert.ok(ghost>0,'가만히 있으면 앱 손가락');
  // 지나치면 되돌아갈 길을 말해 줌
  c.pick('b');for(let i=0;i<40;i++)c.rub(1,1000);c.lift();assert.equal(last[0],X.STEPS[0].tasks[0].over);
  // 시범 다시 보기와 건너뛰기
  c.again();await tick();c.skip();for(let i=0;!c.state.mine;i++){assert.ok(i<2000,'차례가 안 옴 '+JSON.stringify([c.state.at,last]));await tick()};assert.equal(c.state.g.q[1],1);
  let n=0;while(last!=='끝'&&n++<20000){if(c.state.mine)child();else if(last[1])c.tap();await tick()}
  assert.equal(last,'끝');assert.equal(X.shelf.read().step,7);assert.deepEqual(X.wheel(7,0),Object.fromEntries(X.WHEEL.map((r,i)=>[i,r]).filter(([i])=>i%4||0)));
  // 나갔다 오면 하던 과제에서
  const D=L('D');D.after(0,0);const d=D.course({...view},tick);d.resume();await tick();assert.deepEqual(d.state.at,[0,1]);d.stop();c.stop()}
console.log('ok 시범과 따라 하기');process.exit(0);
