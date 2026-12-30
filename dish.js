// 접시: 작은 칸마다 물감 다섯의 양(빨강·노랑·파랑·하양·검정)을 둔다. 색은 mix.js의 식 그대로.
// 넷만 한다: 짜기(line), 떠내기(scoop), 문지르기(smear), 그리기(draw). 짜기와 떠내기 말고는 물감 양이 변하지 않는다
const N=176,C=N/2,R=C-1.5,CELLS=[];for(let y=1;y<N-1;y++)for(let x=1;x<N-1;x++)if(Math.hypot(x+.5-C,y+.5-C)<R)CELLS.push(y*N+x);
const IN=new Uint8Array(N*N);for(const c of CELLS)IN[c]=1;
const UNIT=CELLS.length*.34; // 레시피 하나만큼(1)을 고르게 펴면 접시의 34%를 덮는다
const WIDE=.125,LEN=1.333; // 치약처럼 짠 줄: 반폭, 물감 1만큼의 길이(접시 반지름의 몇 배)
// 짠 줄의 겉모양(자리.js로 잰 값에서 1px쯤 안쪽): 시작점에서 왼끝, 마지막 점에서 오른끝, 굵기의 반. 빈 자리를 이 크기로 그리면 다 짰을 때 물감에 꼭 덮인다
const SLOT={l:-.076,r:.107,h:.121};
// 문지르기: r 동그라미의 반지름(가장자리는 약하게 섞인다. 보이는 동그라미도 이 값으로 그린다). step 한 번에 끄는 칸, drag 끌리는 정도, melt 손가락과 접시가 물감을 바꾸는 빠르기, carry 손가락에 묻는 양
const RUB={r:.24,step:1.6,drag:.3,melt:.03,carry:1};
const edge=y=>Math.sqrt(Math.max(0,.93**2-(Math.abs(y)+.1)**2)); // 그 높이의 줄이 닿을 수 있는 오른쪽 끝
class Dish{
  constructor(){this.a=new Float32Array(N*N*5);this.d=new Float32Array(N*N*5);this.t=new Float32Array(N*N);this.clear()}
  clear(){this.a.fill(0);this.t.fill(0);this.sum=[0,0,0,0,0];this.dirty=[0,0,N,N]}
  mark(x0,y0,x1,y1){const d=this.dirty;this.dirty=d?[Math.min(d[0],x0),Math.min(d[1],y0),Math.max(d[2],x1),Math.max(d[3],y1)]:[x0,y0,x1,y1]}
  count(){const s=[0,0,0,0,0];for(const c of CELLS)for(let k=0;k<5;k++)s[k]+=this.a[c*5+k];return this.sum=s.map(v=>v/UNIT)}
  // 물감 p를 q만큼 줄 L={x,y,n}의 끝에 이어 짠다. 짠 만큼 줄 끝(x)이 오른쪽으로 간다
  line(p,q,L){for(let left=q;left>1e-9;){const s=Math.min(.004,left);left-=s;L.n+=s;L.x=Math.min(L.x+s*LEN,edge(L.y));this.stamp(p,s,L.x,L.y,WIDE*Math.min(1,Math.cbrt(L.n/.025)))}}
  // 이미 섞인 물감을 n만큼 가운데에 고인 모양으로 놓는다. q = 물감 다섯의 비율(더해서 1)
  pool(q,n,r=.42){const at=[];let W=0;for(const c of CELLS){const x=(c%N+.5-C)/R,y=((c/N|0)+.5-C)/R,a=Math.atan2(y,x),u=1-(x*x+y*y)/(r*(1+.07*Math.sin(3*a+1)+.04*Math.sin(5*a)))**2;if(u>0){const w=Math.sqrt(u);at.push([c,w]);W+=w}}
    for(const[c,w]of at){const v=n*UNIT*w/W;q.forEach((p,k)=>this.a[c*5+k]+=v*p);this.t[c]+=v}q.forEach((p,k)=>this.sum[k]+=n*p);this.dirty=[0,0,N,N]}
  // 입구 바로 아래에 볼록하게 내려놓는다. 자리에 다른 물감이 있으면 섞지 않고 줄의 위아래로 밀어낸다
  stamp(p,q,x,y,r){const cx=C+x*R,cy=C+y*R,b=r*R,{a,t}=this,at=[];let W=0;
    for(let j=Math.max(1,cy-b|0);j<Math.min(N-1,cy+b+1);j++)for(let i=Math.max(1,cx-b|0);i<Math.min(N-1,cx+b+1);i++){const c=j*N+i,u=1-((i+.5-cx)**2+(j+.5-cy)**2)/b/b;if(u<=0||!IN[c])continue;
      if(t[c]-a[c*5+p]>.03*t[c]){const go=b+1+c*7%13;let e=(cy+(j+.5<cy?-go:go)|0)*N+i;if(!IN[e])e=(cy+(j+.5<cy?go:-go)|0)*N+i;if(IN[e]){for(let k=0;k<5;k++){a[e*5+k]+=a[c*5+k];a[c*5+k]=0}t[e]+=t[c];t[c]=0}}
      const w=Math.sqrt(u);at.push(c,w);W+=w}
    for(let i=0;i<at.length;i+=2){const v=q*UNIT*at[i+1]/W;a[at[i]*5+p]+=v;t[at[i]]+=v}this.sum[p]+=q;this.mark(cx-b-2|0,cy-b-8|0,cx+b+3|0,cy+b+9|0)}
  // (x,y)에 있는 물감을 q만큼 떠낸다. 섞인 곳을 뜨면 섞인 채로 덜어진다
  // 누르고 있어 그 자리가 비면 둘레까지 넓혀 뜬다
  scoop(q,x,y,r=.2){const cx=C+x*R,cy=C+y*R;let b,at,have;
    for(;;r+=.05){b=r*R;at=[];have=0;for(let j=Math.max(1,cy-b|0);j<Math.min(N-1,cy+b+1);j++)for(let i=Math.max(1,cx-b|0);i<Math.min(N-1,cx+b+1);i++){const c=j*N+i,w=1-((i+.5-cx)**2+(j+.5-cy)**2)/b/b;if(w>0&&this.t[c]>0){at.push([c,w]);have+=w*this.t[c]}}
      if(have>q*UNIT*8||r>.5)break}
    if(!have)return 0;const k=q*UNIT/have;let got=0;
    for(const[c,w]of at){const f=Math.min(1,k*w);for(let p=0;p<5;p++){const v=this.a[c*5+p]*f;this.a[c*5+p]-=v;this.sum[p]=Math.max(0,this.sum[p]-v/UNIT);got+=v}this.t[c]*=1-f}
    this.mark(cx-b-2|0,cy-b-2|0,cx+b+3|0,cy+b+3|0);return got/UNIT}
  // 손가락이 지나간 길만 섞인다: 닿은 물감을 손 가는 쪽으로 한 칸씩 끌고(줄무늬), 손가락에 묻은 물감(load)과 조금씩 바꿔 가며 멀리 옮긴다. 손을 떼면 lay로 묻은 것을 내려놓는다
  smear(x0,y0,x1,y1,load,o=RUB){const X=C+x0*R,Y=C+y0*R,dx=(x1-x0)*R,dy=(y1-y0)*R,n=Math.ceil(Math.hypot(dx,dy)/o.step);if(!n)return;
    const b=o.r*R,{a,d,t}=this,P=[0,1,2,3,4].filter(k=>this.sum[k]>1e-6||load[k]>1e-6),sx=dx/n,sy=dy/n,sp=Math.hypot(sx,sy),ox=Math.floor(sx),oy=Math.floor(sy),fx=sx-ox,fy=sy-oy,to=[[oy*N+ox,(1-fx)*(1-fy)],[oy*N+ox+1,fx*(1-fy)],[(oy+1)*N+ox,(1-fx)*fy],[(oy+1)*N+ox+1,fx*fy]],e=1-Math.exp(-o.melt*sp),drag=o.drag;
    for(let s=0;s<n;s++){const cx=X+sx*s,cy=Y+sy*s,i0=Math.max(2,cx-b|0),i1=Math.min(N-2,cx+b+1|0),j0=Math.max(2,cy-b|0),j1=Math.min(N-2,cy+b+1|0);let took=0,held=0;for(const k of P)held+=load[k];
      const at=[];for(let j=j0;j<j1;j++)for(let i=i0;i<i1;i++){const c=j*N+i;if(!IN[c]||t[c]<1e-5)continue;const u=Math.min(1,2-2*((i+.5-cx)**2+(j+.5-cy)**2)/b/b);if(u<=0)continue;const w=u*u*(3-2*u);at.push(c,w);took+=w*e*t[c]}
      if(!took)continue;for(let q=0;q<at.length;q+=2)for(const k of P)load[k]+=at[q+1]*e*a[at[q]*5+k];
      const keep=Math.min(took/e*o.carry,held+took*.5),all=held+took,back=(all-keep)/all/took; // 손에는 닿은 만큼의 일부만 묻는다
      for(let q=0;q<at.length;q+=2){const c=at[q],w=at[q+1],g=w*e*t[c]*back;for(const k of P){const v=a[c*5+k];d[c*5+k]+=load[k]*g-w*e*v;if(v>0)for(const[f,m]of to)if(IN[c+f]){const z=v*w*drag*m;d[c*5+k]-=z;d[(c+f)*5+k]+=z}}}
      for(const k of P)load[k]*=keep/all;
      const m=Math.ceil(o.step)+1;for(let j=j0-m;j<j1+m;j++)for(let i=i0-m;i<i1+m;i++){const c=j*N+i;if(!IN[c])continue;let s=0;for(const k of P){const q=c*5+k;if(d[q]){a[q]=Math.max(0,a[q]+d[q]);d[q]=0}s+=a[q]}t[c]=s}
      this.mark(i0-4,j0-4,i1+4,j1+4)}}
  lay(x,y,load){const v=load.reduce((a,b)=>a+b,0);if(!v)return;const{t}=this,at=[],b=RUB.r*R;let W=0;for(const c of CELLS){const w=t[c]*(1-((c%N+.5-C-x*R)**2+((c/N|0)+.5-C-y*R)**2)/b/b);if(w>0){at.push([c,w]);W+=w}} // 물감이 있는 곳에만 내려놓아 동그란 자국이 남지 않는다
    if(!W)return this.sum.forEach((s,k)=>this.sum[k]=Math.max(0,s-load[k]/UNIT)); // 접시 밖에서 뗐으면 손에 묻은 만큼은 없어진다
    for(const[c,w]of at)for(let k=0;k<5;k++){this.a[c*5+k]+=load[k]*w/W;this.t[c]+=load[k]*w/W}load.fill(0);this.dirty=[0,0,N,N]}
  // 칸의 색(물감 비율만 본다). mix.js light()와 같은 식을 새 배열 없이
  color(c,out){const q=c*5,a=this.a;for(let v=0;v<3;v++){let k=0,s=0;for(let i=0;i<5;i++){const n=a[q+i];if(n){k+=n*PAINT[i][v];s+=n*PAINT[i][v+3]}}const e=k/s,l=1+e-Math.sqrt(e*e+2*e);out[v]=255*(l<=.0031308?l*12.92:1.055*l**(1/2.4)-.055)}return out}
  // 칸마다 칠한 다음 둘레 다섯 칸과 고르게 해 계단을 없애고, 가장자리는 다시 또렷하게 한다. 물감이 아니라 보이는 빛만 고르게 하므로 노랑 옆 파랑의 경계가 초록이 되지 않는다
  draw(ctx){if(!this.dirty)return false;let[x0,y0,x1,y1]=this.dirty;this.dirty=null;x0=Math.max(2,x0-2);y0=Math.max(2,y0-2);x1=Math.min(N-2,x1+2);y1=Math.min(N-2,y1+2);
    const{t}=this,P=this.rgb??=new Float32Array(N*N*4),H=this.row??=new Float32Array(N*N*4),o=[0,0,0],h=c=>Math.min(4,t[c]),w=x1-x0;
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const c=y*N+x,i=c*4;if(!IN[c]||t[c]<.02){P[i]=P[i+1]=P[i+2]=P[i+3]=0;continue}this.color(c,o);
      const up=Math.max(-24,Math.min(30,(h(c+1+N)+h(c+2+2*N)-h(c-1-N)-h(c-2-2*N))*11)),al=Math.min(1,(t[c]-.02)/.2); // 왼쪽 위 빛: 두께가 바뀌는 곳만 밝거나 어둡다
      P[i]=(o[0]+up)*al;P[i+1]=(o[1]+up)*al;P[i+2]=(o[2]+up)*al;P[i+3]=al}
    for(let y=y0-2;y<y1+2;y++)for(let x=x0;x<x1;x++){const i=(y*N+x)*4;for(let k=0;k<4;k++)H[i+k]=(P[i+k-8]+P[i+k+8]+4*(P[i+k-4]+P[i+k+4])+6*P[i+k])/16}
    const im=ctx.createImageData(w,y1-y0),px=im.data,L=N*4;
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=(y*N+x)*4,j=((y-y0)*w+x-x0)*4,g=k=>(H[i+k-2*L]+H[i+k+2*L]+4*(H[i+k-L]+H[i+k+L])+6*H[i+k])/16,al=g(3),e=Math.min(1,Math.max(0,(al-.25)/.45));if(!e)continue;px[j]=g(0)/al;px[j+1]=g(1)/al;px[j+2]=g(2)/al;px[j+3]=255*e*e*(3-2*e)}
    ctx.putImageData(im,x0,y0);return true}
}
