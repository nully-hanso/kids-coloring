// 물감 섞기: mix([빨강,노랑,파랑,하양,검정]의 양) → '#RRGGBB'. 양은 비율만 뜻이 있다
// 쿠벨카-뭉크: 물감마다 빛(빨강·초록·파랑)을 먹는 정도 K 셋, 되돌리는 정도 S 셋. 양만큼 더한 K/S로 겉에 보이는 빛을 구한다
const PAINT=[[.321,9.68,5.16,13.3,.407,.162],[.000742,.312,36.9,2.04,3.13,.0347],[22.6,3.99,.908,.188,1,6.25],[.00321,.00188,.00545,13.1,5.83,8.83],[10,4.5,6.8,.58,.26,.48]];
const light=amount=>[0,1,2].map(c=>{let k=0,s=0;amount.forEach((n,i)=>{k+=n*PAINT[i][c];s+=n*PAINT[i][c+3]});const q=k/s;return 1+q-Math.sqrt(q*q+2*q)});
const mix=amount=>'#'+light(amount).map(v=>Math.round(255*(v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055)).toString(16).padStart(2,'0')).join('').toUpperCase();
// 여기부터는 양을 이름표 {r,y,b,w,k}로 적는다
const ORDER='rybwk',PAINTS={r:'빨강',y:'노랑',b:'파랑',w:'하양',k:'검정'},blend=q=>mix([...ORDER].map(c=>q[c]||0));
const TUBE=Object.fromEntries([...ORDER].map(c=>[c,blend({[c]:1})]));
const norm=q=>{const s=[...ORDER].reduce((a,c)=>a+(q[c]||0),0);return Object.fromEntries([...ORDER].map(c=>[c,(q[c]||0)/s]))};
// 눈에 보이는 색 차이(OKLab, 100배)
const eyes=([r,g,b])=>{const l=Math.cbrt(.4122*r+.5363*g+.0515*b),m=Math.cbrt(.2119*r+.6807*g+.1074*b),n=Math.cbrt(.0883*r+.2817*g+.63*b);
  return[21.05*l+79.36*m-.41*n,197.8*l-242.86*m+45.06*n,2.59*l+78.28*m-80.87*n]},eye=q=>eyes(light([...ORDER].map(c=>q[c]||0)));
const linear=h=>[1,3,5].map(i=>{const v=parseInt(h.substr(i,2),16)/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}),seen=h=>eyes(linear(h));
// 문지르기: 접시 색 q에 물감 c를 d(접시 반지름의 몇 배)만큼 문지른다. 물감 양이 아니라 눈에 보이는 색이 문지른 거리만큼 고르게 변한다
const PACE=1.5,FAST=4.5/1000; // PACE: 반지름 한 번에 변하는 색. FAST: 손이 아무리 빨라도 1ms에 이만큼(반지름의 배)까지만 섞인다. 부르는 쪽이 d를 줄여서 준다
// c는 물감 하나의 이름표이거나 섞어 둔 내 색
function rub(q,c,d){const to=typeof c==='string'?norm({[c]:1}):c;
  for(;d>1e-9;d-=.5){const from=eye(q),step=Math.min(d,.5)*PACE,at=k=>Object.fromEntries([...ORDER].map(o=>[o,q[o]+(to[o]-q[o])*k])),gone=k=>Math.hypot(...eye(at(k)).map((v,i)=>v-from[i]));
    if(gone(1)<=step)return{...to};let lo=0,hi=1;for(let i=0;i<24;i++){const k=(lo+hi)/2;gone(k)<step?lo=k:hi=k}q=at(hi)}
  return q}
const lab=h=>{const[r,g,b]=linear(h),f=t=>t>.008856?Math.cbrt(t):7.787*t+16/116,
  x=f((.4124*r+.3576*g+.1805*b)/.9505),y=f(.2126*r+.7152*g+.0722*b),z=f((.0193*r+.1192*g+.9505*b)/1.089);return[116*y-16,500*(x-y),200*(y-z)]};
const far=(p,q)=>{const a=lab(blend(p)),b=lab(blend(q));return Math.hypot(...a.map((v,i)=>v-b[i]))};
// 목표와 같은 색으로 보이는지. 노랑과 빨강이 든 목표는 문지르는 폭이 좁으니 조금 더 넉넉하게 본다
const same=(p,goal)=>far(p,goal)<(goal.r&&goal.y?21:15);
// 다음에 집을 물감: 목표에 가장 가까이 데려가는 것. 지금 집은 것(held)으로 아직 가까워지면 바꾸라고 하지 않는다
function advise(p,goal,use,held){const now=far(p,goal),best={};for(const c of use){best[c]=now;for(let q=p,i=0;i<100&&q[c]<1;i++)best[c]=Math.min(best[c],far(q=rub(q,c,.5),goal))}
  const min=Math.min(...Object.values(best));if(min>now-.3)return null;return best[held]<Math.max(min+3,now-2)?held:[...use].find(c=>best[c]===min)}

// 물감 셋을 차례로 섞는 목표(g.mid = 처음 두 물감을 섞은 색, g.last = 마지막 물감): 바탕이 되는 두 색을 먼저 맞추고 마지막 물감을 넣는다
const based=(p,g,near=9)=>far(norm({...p,[g.last]:1e-9}),g.mid)<near;
function toward(p,g,held){if(!g.mid)return advise(p,g.to,g.use,held);const two=g.use.replace(g.last,'');if(p[g.last]>=g.to[g.last])return advise(p,g.to,two,held);
  return based(p,g,held===g.last?15:9)?g.last:advise(norm({...p,[g.last]:1e-9}),g.mid,two,held)}

// 색만 보고 가장 가까운 물감 양 찾기(스포이드). 거친 조합에서 가장 가까운 셋을 골라, 한 물감씩 늘리고 줄이며 다가간다
function find(h){const to=seen(h),off=a=>Math.hypot(...eyes(light(a)).map((v,i)=>v-to[i])),all=[];
  for(let n=1;n<1024;n++){const a=[0,2,4,6,8].map(s=>[0,.05,.3,1][n>>s&3]);all.push([off(a),a])}
  const best=all.sort((a,b)=>a[0]-b[0]).slice(0,3).map(([d,a])=>{for(let s=.5;s>.002;){let moved=false;for(let i=0;i<5;i++)for(const v of[a[i]*(1+s)+s*.01,Math.max(0,a[i]*(1-s)-s*.01)]){const b=a.map((x,j)=>j===i?v:x);if(b.some(x=>x)){const e=off(b);if(e<d){d=e;a=b;moved=true}}}if(!moved)s/=2}return[d,a]}).sort((a,b)=>a[0]-b[0])[0][1];
  return norm(Object.fromEntries([...ORDER].map((c,i)=>[c,best[i]])))}

// 사람마다 어디까지 했는지와 내 색. 그림처럼 열쇠에 사람을 붙인다. done = 마친 단계(단계 번호의 뜻은 바꾸지 않는다: 7 점 찍기, 8 피부색), at = [하던 단계, 장면], open = 새 팔레트가 열림, dots = 점 붓이 생김, mine = 내 색, bowl = 접시
const person=()=>{try{return JSON.parse(localStorage.getItem('tt.profile')).id}catch{return''}},me=person();
// 그리는 손: 틈틈의 세계의 프로필 고치기가 tt.hand에 {사람:'left'}로 적는다. 여기서는 읽기만 하고, 없거나 이상하면 오른손
const lefty=(()=>{try{return JSON.parse(localStorage.getItem('tt.hand'))[me]==='left'}catch{return false}})();
const shelf={get all(){const o={done:[],at:[1,0],open:false,dots:false,mine:[],bowl:null};try{Object.assign(o,JSON.parse(localStorage.getItem('yan.mix.'+me)))}catch{}return o},
  put(o){try{localStorage.setItem('yan.mix.'+me,JSON.stringify({...shelf.all,...o}))}catch(e){console.warn('저장 못 함',e)}}};
addEventListener('pageshow',e=>{if(e.persisted&&person()!==me)location.reload()}); // 뒤로 가기로 돌아왔는데 사람이 바뀌었으면
