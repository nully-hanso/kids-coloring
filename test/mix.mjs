// 섞기 계산 검사: node test/mix.mjs
import fs from 'node:fs';import assert from 'node:assert/strict';
const{blend,norm,rub,same,advise,eye,PACE,FAST}=new Function('localStorage','addEventListener',fs.readFileSync(new URL('../mix.js',import.meta.url),'utf8')+';return{blend,norm,rub,same,advise,eye,PACE,FAST}')({getItem:()=>null},()=>{});
const hue=q=>{const h=blend(q),[r,g,b]=[1,3,5].map(i=>parseInt(h.substr(i,2),16)/255),M=Math.max(r,g,b),d=M-Math.min(r,g,b);return 60*(M===r?((g-b)/d+6)%6:M===g?(b-r)/d+2:(r-g)/d+4)};
// 노랑 → 연두 → 초록 → 청록 → 파랑이 차례로, 되돌아오지 않고
const walk=(q,c,step=.25)=>{const o=[];q=norm(q);while(q[c]<1&&o.length<400)o.push(q=rub(q,c,step));return o},H=walk({y:1},'b').map(hue),zone=(a,b)=>H.filter(h=>h>=a&&h<b).length*.25;
assert.ok(H.every((h,i)=>!i||h>=H[i-1]-.5),'차례로');const z={연두:zone(65,100),초록:zone(100,152),청록:zone(152,195),파랑:zone(195,360)};console.log('문지른 거리(반지름의 배):',JSON.stringify(z));
assert.ok(Object.values(z).every(d=>d>=5),'네 색을 모두 넉넉히 지남');
// 어느 물감끼리든 처음, 가운데, 끝이 같은 빠르기로 변한다
for(const a of 'rybwk')for(const b of 'rybwk')if(a!==b){let q=norm({[a]:1}),at=[],k=0,from=eye(q),sum=0;while(q[b]<1){q=rub(q,b,.1);const e=eye(q);sum+=Math.hypot(...e.map((v,i)=>v-from[i]));from=e;if(++k%30===0){at.push(sum);sum=0}}
  if(a+b==='yb')console.log('노랑에 파랑, 3배마다 변한 정도:',at.map(v=>v.toFixed(1)).join(' '));assert.ok(at.every(v=>Math.abs(v/(3*PACE)-1)<.05),a+b+' 고르게 '+at)}
// 다른 물감을 끝까지 문지르면 그 물감만 남는다. 세 색이 섞인 접시도
assert.deepEqual(walk({b:1},'y').at(-1),norm({y:1}));assert.deepEqual(walk({r:2,b:1},'w').at(-1),norm({w:1}));
// 잘게 문지르든 크게 문지르든 같은 거리면 거의 같은 색
let a=norm({y:1});for(let i=0;i<80;i++)a=rub(a,'b',.1);assert.ok(Math.abs(a.b-rub(norm({y:1}),'b',8).b)<.01);
// 가장 빠른 손으로도 초록을 1초 넘게 지남
let q=norm({y:1}),ms=0;for(let t=0;t<20000;t+=16){q=rub(q,'b',16*FAST);if(same(q,norm({y:1,b:1})))ms+=16}console.log('가장 빨리 문질러도 초록에 머무는 시간:',ms+'ms');assert.ok(ms>1000);
// 목표마다: 알려 주는 물감만 문지르면 닿고, 왔다 갔다 하지 않고, 멈출 폭이 첫 판(맨 뒤 숫자)보다 좁지 않다. 지나쳐도 되돌아온다
for(const[n,s,g,use,min]of[['초록',{y:1},{y:1,b:1},'yb',5.7],['주황',{y:1},{y:1,r:1},'yr',9.7],['보라',{r:1},{r:1,b:1},'rb',7.5],['분홍',{r:1},{r:1,w:2},'rw',7.9],['하늘',{b:1},{b:1,w:4},'bw',5.7],['갈색',{r:1,y:1},{r:2,y:2,b:1},'ryb',3.9],['살구',{r:1,y:1},{r:1,y:1,w:3},'ryw',9.1]]){
  const to=norm(g),reach=q=>{let path='',k=0;while(!same(q,to)){assert.ok(k++<200,n+' 못 닿음');const c=advise(q,to,use,path.at(-1));assert.ok(c,n+' 길 없음');if(path.at(-1)!==c)path+=c;q=rub(q,c,.25)}return[q,path,k*.25]};
  let[q,path,d]=reach(norm(s)),w=0;const last=path.at(-1);assert.ok(path.length<4,n+' 왔다 갔다 '+path);while(same(q,to)&&w<60){q=rub(q,last,.1);w+=.1}
  const back=reach(rub(q,last,9));console.log(n,'길',path,'거리',d,'폭',w.toFixed(1),'지나친 뒤',back[1],back[2]);assert.ok(w>=min,n+' 폭 좁음')}
console.log('ok 섞기 계산');
