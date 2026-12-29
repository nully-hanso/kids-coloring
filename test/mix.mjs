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
