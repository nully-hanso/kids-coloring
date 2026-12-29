// 물감 섞기: mix([빨강,노랑,파랑,하양,검정]의 양) → '#RRGGBB'. 양은 비율만 뜻이 있다
// 쿠벨카-뭉크: 물감마다 빛(빨강·초록·파랑)을 먹는 정도 K 셋, 되돌리는 정도 S 셋. 양만큼 더한 K/S로 겉에 보이는 빛을 구한다
const PAINT=[[.321,9.68,5.16,13.3,.407,.162],[.000742,.312,36.9,2.04,3.13,.0347],[22.6,3.99,.908,.188,1,6.25],[.00321,.00188,.00545,13.1,5.83,8.83],[10,4.5,6.8,.58,.26,.48]];
function mix(amount){return'#'+[0,1,2].map(c=>{let k=0,s=0;amount.forEach((n,i)=>{k+=n*PAINT[i][c];s+=n*PAINT[i][c+3]});
  const q=k/s,v=1+q-Math.sqrt(q*q+2*q);return Math.round(255*(v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055)).toString(16).padStart(2,'0')}).join('').toUpperCase()}
// 물감 이름표로 적은 양 'yyyb' → [0,3,1,0,0]의 비율
const LETTERS='rybwk',part=s=>[...LETTERS].map(c=>[...s].filter(v=>v===c).length/s.length);
// 접시 q에 색 to가 얼마나 들었는지(0~1)
const share=(q,to)=>1-q.reduce((n,v,i)=>n+Math.abs(v-to[i]),0)/2;
// 문지르기: 문지른 거리 d(접시 반지름의 몇 배)와 걸린 시간 ms만큼 접시가 집은 색으로 옮겨 간다
// 끝에서 끝까지 반지름의 16배. 가운데(초록)는 느리게, 양 끝은 빠르게 지나 가운데에서 멈추기 쉽다. 손이 아무리 빨라도 1초에 반지름 4.5배까지만 섞인다
const RUB=16,FAST=4.5/1000;
function rub(q,to,d,ms){d=Math.min(d,Math.max(ms,0)*FAST);let p=share(q,to);
  for(;d>1e-9&&p<1;d-=.1){const n=Math.min(1,p+Math.min(d,.1)*1.86/RUB*(.35+3.2*(p-.5)**2)),k=p<1?(n-p)/(1-p):1;q=q.map((v,i)=>v+(to[i]-v)*k);p=n>1-1e-6?1:n;if(p===1)q=[...to]}
  return q}
