// 물감 계산, 접시, 기록 옮기기 검사: node test/mix.mjs
import fs from 'node:fs';import assert from 'node:assert/strict';
const src=['mix.js','dish.js'].map(f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8')).join('\n');
const open=(saved={})=>new Function('localStorage','addEventListener',src+';return{ORDER,RECIPES,WIDE43,BOOK10,blend,norm,far,made1,seen,find,shelf,addMix,alike,hue,Dish,CELLS,N,C,R,edge}')({getItem:k=>saved[k]??null,setItem:(k,v)=>saved[k]=v},()=>{});
const{ORDER,RECIPES,WIDE43,BOOK10,blend,norm,far,made1,seen,find,Dish,CELLS,N,C,R,edge}=open(),K=[...ORDER],E=WIDE43.map(id=>[id,RECIPES[id]]);
// 만들 색 서른아홉과 따로 남긴 넷: 물감은 셋까지, 서른아홉은 서로 뚜렷이 다르다
assert.equal(E.length,43);assert.ok(E.every(([,[,q]])=>Object.keys(q).length<=3));const main=E.filter(([id])=>/\d/.test(id)&&!id.startsWith('skin')),near=main.flatMap(([a,[,p]],i)=>main.slice(0,i).map(([b,[,q]])=>[far(p,q),a,b])).sort((a,b)=>a[0]-b[0])[0];
console.log('가장 가까운 두 색',near.join(' '));assert.equal(main.length,39);assert.ok(near[0]>8);
// 물감 하나를 10% 많거나 적게 짜도 만든 색으로 친다. 다른 만들 색을 만든 것은 아니다
for(const[id,[n,q]]of E){assert.ok(made1(norm(q),id));for(const c in q)for(const k of[.9,1.1])assert.ok(made1(norm({...q,[c]:q[c]*k}),id),n+' '+c+' '+k);assert.ok(E.every(([o,[,p]])=>o===id||!made1(norm(p),id)),n)}
// 연습장의 열 색: 물감은 셋까지. 하나를 10% 많거나 적게 짜도 그 색이고, 서로 뚜렷이 다르다
assert.equal(BOOK10.length,10);for(const id of BOOK10){const q=RECIPES[id][1];assert.ok(Object.keys(q).length<=3);for(const c in q)for(const k of[.9,1.1])assert.ok(made1(norm({...q,[c]:q[c]*k}),id),'연습장 '+id+c+k);for(const o of BOOK10)assert.ok(o===id||far(q,RECIPES[o][1])>20&&!made1(norm(RECIPES[o][1]),id),'연습장 '+id+' '+o)}
// 접시: 짜고 문질러도 물감이 새지 않고, 고루 섞이면 그 비율의 색. 2초로는 다 안 섞이고 15초면 섞인다
const hex=o=>'#'+o.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('').toUpperCase();
for(const id of['c1','c10','w4','k0','m2','skin1']){const d=new Dish,q=norm(RECIPES[id][1]),use=K.filter(c=>q[c]);use.forEach((c,r)=>{const y=(r-(use.length-1)/2)*.32;d.line(K.indexOf(c),q[c],{x:-Math.min(.66,edge(y)),y,n:0})});const was=[...d.sum];
  // 물감 비율이 접시 전체와 .11 넘게 다른 칸이 4% 아래면 고루 섞인 것
  const wet=()=>CELLS.filter(c=>d.t[c]>.15),share=v=>v/d.sum.reduce((a,b)=>a+b),off=c=>Math.max(...d.sum.map((v,k)=>Math.abs(d.a[c*5+k]/d.t[c]-share(v)))),rough=()=>{const v=wet();return v.filter(c=>off(c)>.11).length/v.length};
  // 손은 가장 덜 섞인 데와 물감 한가운데를 오간다
  const worst=()=>{const m={};for(const c of wet()){const g=m[(c%N>>4)+','+((c/N|0)>>4)]??=[0,0,0,0];g[0]+=off(c);g[1]+=c%N;g[2]+=c/N|0;g[3]++}const g=Object.values(m).filter(g=>g[3]>24).sort((a,b)=>b[0]/b[3]-a[0]/a[3])[0];return[(g[1]/g[3]-C)/R,(g[2]/g[3]-C)/R]},middle=()=>{let s=0,x=0,y=0;for(const c of wet()){const t=d.t[c];s+=t;x+=t*(c%N);y+=t*(c/N|0)}return[(x/s-C)/R,(y/s-C)/R]};
  let p=[-.2,0],to=p,from=null,a=0,sec=0,two=0;const load=[0,0,0,0,0];
  for(let f=0;f<900&&!sec;f++){if(f%30===0)to=f%60?middle():worst();
    p=p.map((v,i)=>v+(to[i]-v)*.06);a+=.25;const h=[p[0]+.22*Math.cos(a),p[1]+.22*Math.sin(a)];if(from)d.smear(...from,...h,load);from=h;if(f===60)two=rough();if(f>60&&f%15===0&&rough()<.04)sec=f/60}
  d.lay(...from,load);d.count();was.forEach((v,i)=>assert.ok(Math.abs(v-d.sum[i])<.004,id+' 물감이 샘'));console.log(RECIPES[id][0],'고루 섞이는 데',sec+'초');assert.ok(two>.04,id+' 너무 빨리 섞임');assert.ok(sec,id+' 안 섞임')}
{const d=new Dish;d.line(1,.75,{x:-.66,y:-.16,n:0});d.line(0,.25,{x:-.66,y:.16,n:0});let g=0;for(let i=0;i<20;i++)g+=d.scoop(.005,-.3,-.16);assert.ok(Math.abs(d.sum[1]-.65)<.002&&Math.abs(g-.1)<.002,'뜬 만큼만 줄어듦')}
// 스포이드: 색만 보고 물감 양을 찾는다
{let r=7,worst=0;const rnd=()=>(r=r*16807%2147483647)/2147483647,off=h=>Math.hypot(...seen(blend(find(h))).map((v,i)=>v-seen(h)[i]));for(let i=0;i<60;i++)worst=Math.max(worst,off(blend(norm({r:rnd()**3,y:rnd()**3,b:rnd()**3,w:rnd()**3,k:i%4?0:rnd()**3}))));console.log('섞은 색 60개에서 가장 크게 다른 정도',worst.toFixed(2));assert.ok(worst<1.5)}
// 옛 기록: 읽기만 하고 고치지 않는다. 만든 색을 더해도 옛 값은 그대로
{const green=norm({y:1,b:1}),odd=norm({r:3,k:1,w:9}),old={done:[1,2,3],at:[6,3],open:true,dots:true,guided:true,mine:[odd,green],bowl:odd},box={'yan.mix.':JSON.stringify(old)},m=open(box),v=m.shelf.all;
  assert.deepEqual(Object.keys(v.made).sort(),['brown','c10','c2','c6','w4','w8']);assert.equal(box['yan.mix.'],JSON.stringify(old));assert.ok(m.alike(v.mixes.at(-1),odd));assert.equal(v.mixes.length,7,'같은 색은 하나로');
  m.addMix(norm({k:1,w:1}));const now=JSON.parse(box['yan.mix.']);for(const k in old)assert.deepEqual(now[k],old[k],k);assert.equal(now.mixes.length,8);assert.deepEqual(open().shelf.all,{once:{},made:{},mixes:[]});assert.deepEqual(open({'yan.mix.':'{'}).shelf.all.mixes,[])}
console.log('ok 물감 계산');
