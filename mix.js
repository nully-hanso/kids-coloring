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
  return[21.05*l+79.36*m-.41*n,197.8*l-242.86*m+45.06*n,2.59*l+78.28*m-80.87*n]};
const linear=h=>[1,3,5].map(i=>{const v=parseInt(h.substr(i,2),16)/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}),seen=h=>eyes(linear(h));
const lab=h=>{const[r,g,b]=linear(h),f=t=>t>.008856?Math.cbrt(t):7.787*t+16/116,
  x=f((.4124*r+.3576*g+.1805*b)/.9505),y=f(.2126*r+.7152*g+.0722*b),z=f((.0193*r+.1192*g+.9505*b)/1.089);return[116*y-16,500*(x-y),200*(y-z)]};
const apart=(a,b)=>Math.hypot(...lab(a).map((v,i)=>v-lab(b)[i])),far=(p,q)=>apart(blend(p),blend(q));

// 만들 색: 열두 색 동그라미(c0 노랑부터 시계 방향), 거기에 하양 w, 검정 k, 마주 보는 색 m(0~5)을 반씩, 그리고 따로 남긴 넷. 이름은 기록에 남으므로 바꾸지 않는다
const WHEEL=['노랑','노란 주황','주황','빨간 주황','빨강','빨간 보라','보라','파란 보라','파랑','청록','초록','연두'];
const mixOf=i=>{const[a,b]=['yr','rb','by'][i/4|0],n=i%4;return n?{[a]:4-n,[b]:n}:{[a]:4}},plus=(p,q)=>Object.fromEntries([...ORDER].map(c=>[c,(p[c]||0)+(q[c]||0)]).filter(e=>e[1]));
const RECIPES={brown:['갈색',{r:2,y:2,b:1}],apricot:['살구색',{r:1,y:1,w:3}],skin1:['밝은 피부색',{r:1,y:1,w:8}],skin2:['짙은 피부색',{r:1.3,y:1,b:.4}]};
WHEEL.forEach((n,i)=>{if(i%4)RECIPES['c'+i]=[n,mixOf(i)];RECIPES['w'+i]=[n+'에 하양',plus(mixOf(i),{w:4})];RECIPES['k'+i]=[n+'에 검정',plus(mixOf(i),{k:4})];if(i<6)RECIPES['m'+i]=[n+'에 '+WHEEL[i+6],plus(mixOf(i),mixOf(i+6))]});
// 연습장의 열 색(차례대로). 앞의 색 모음에 없는 여섯은 여기서 더한다
const BOOK10=['c10','c2','c6','yy','pp','sk','nv','apricot','lv','mt'],ADDED={yy:['연두',{y:5,b:1}],pp:['분홍',{r:1,w:2}],sk:['하늘색',{b:1,w:2}],nv:['남색',{b:1,k:2}],lv:['연보라',{r:2,b:1,w:6}],mt:['민트색',{y:1,b:3,w:8}]};
const WIDE43=Object.keys(RECIPES);Object.assign(RECIPES,ADDED);
// 만든 색으로 치는 때: 견줄 색들 가운데 그 색에 가장 가까울 때. 색 모음의 색은 색 모음끼리, 연습장에만 있는 색은 연습장의 열 색과 튜브 다섯끼리 견준다
const made1=(q,id)=>{const d=far(q,RECIPES[id][1]);return ADDED[id]?BOOK10.every(o=>far(q,RECIPES[o][1])>=d)&&[...ORDER].every(c=>far(q,{[c]:1})>=d):WIDE43.every(o=>far(q,RECIPES[o][1])>=d)};
const hue=q=>q.hex||blend(q); // hex = 스포이드로 집은 색 그대로(물감으로 똑같이 낼 수 없는 색). 양은 가장 가까운 것
// 레시피를 작게: 물감마다 막대 하나
const bars=q=>{const l=[...ORDER].filter(c=>q[c]>.004),m=Math.max(...l.map(c=>q[c]));return`<span class="bars">${l.map(c=>`<i style="height:${Math.max(9,q[c]/m*100)}%;background:${TUBE[c]}"></i>`).join('')}</span>`};

// 색만 보고 가장 가까운 물감 양 찾기(스포이드). 거친 조합에서 가장 가까운 셋을 골라, 한 물감씩 늘리고 줄이며 다가간다
function find(h){const to=seen(h),off=a=>Math.hypot(...eyes(light(a)).map((v,i)=>v-to[i])),all=[];
  for(let n=1;n<1024;n++){const a=[0,2,4,6,8].map(s=>[0,.05,.3,1][n>>s&3]);all.push([off(a),a])}
  const best=all.sort((a,b)=>a[0]-b[0]).slice(0,3).map(([d,a])=>{for(let s=.5;s>.002;){let moved=false;for(let i=0;i<5;i++)for(const v of[a[i]*(1+s)+s*.01,Math.max(0,a[i]*(1-s)-s*.01)]){const b=a.map((x,j)=>j===i?v:x);if(b.some(x=>x)){const e=off(b);if(e<d){d=e;a=b;moved=true}}}if(!moved)s/=2}return[d,a]}).sort((a,b)=>a[0]-b[0])[0][1];
  return norm(Object.fromEntries([...ORDER].map((c,i)=>[c,best[i]])))}

// 칠하는 화면의 색 번호: 0~11은 옛 열두 색, 그 다음 튜브 다섯, 그 뒤로 만든 색(옛것부터)
const PAN=17,TUBES=12;

// 사람마다의 기록 yan.mix.<사람>. 그림처럼 열쇠에 사람을 붙인다. made = 만들 색마다 만든 횟수, once = 한 번 알려 준 것, mixes = 칠할 때 쓰는 만든 색(옛것부터)
// 옛 판의 값은 지우지 않고 읽기만 한다: done = 마친 단계, at = [하던 단계, 장면], mine = 내 색 셋(새것부터), bowl = 접시의 색, open·dots·guided. OLD = 단계마다 [장면, 그때 만든 색]
const OLD={1:[[2,'c10']],2:[[2,'c2'],[4,'c6']],3:[[2,'w4'],[4,'w8']],4:[[2,'c2'],[3,'c6'],[4,'c10']],5:[[2,'c1'],[3,'c3'],[4,'c5'],[5,'c7'],[6,'c9'],[7,'c11']],6:[[2,'brown'],[4,'apricot']],8:[[2,'skin1'],[4,'skin2']]};
const person=()=>{try{return JSON.parse(localStorage.getItem('tt.profile')).id}catch{return''}},me=person();
// 그리는 손: 틈틈의 세계의 프로필 고치기가 tt.hand에 {사람:'left'}로 적는다. 여기서는 읽기만 하고, 없거나 이상하면 오른손
const lefty=(()=>{try{return JSON.parse(localStorage.getItem('tt.hand'))[me]==='left'}catch{return false}})();
const shelf={get raw(){try{return JSON.parse(localStorage.getItem('yan.mix.'+me))||{}}catch{return{}}},
  get all(){const o=shelf.raw,{done=[],at=[1,0],mine=[],bowl}=o,was=Object.entries(OLD).flatMap(([s,l])=>l.filter(([act])=>done.includes(+s)||at[0]==s&&at[1]>act).map(v=>v[1]));
    return{...o,once:o.once||{},made:{...Object.fromEntries(was.map(id=>[id,1])),...o.made},mixes:o.mixes||[...was.map(id=>norm(RECIPES[id][1])),...[...mine].reverse(),bowl].reduce((l,q)=>q?fresher(l,q):l,[])}},
  put(o){try{localStorage.setItem('yan.mix.'+me,JSON.stringify({...shelf.raw,...o}))}catch(e){console.warn('저장 못 함',e)}}};
// 만든 색을 맨 뒤(가장 새것)에 넣는다. 눈으로 구별되지 않는 색이 이미 있으면 그 자리를 새것으로 옮긴다
const alike=(a,b)=>apart(hue(a),hue(b))<3,fresher=(l,q)=>[...l.filter(m=>!alike(m,q)),q],addMix=q=>shelf.put({mixes:fresher(shelf.all.mixes,q)});
addEventListener('pageshow',e=>{if(e.persisted&&person()!==me)location.reload()}); // 뒤로 가기로 돌아왔는데 사람이 바뀌었으면
