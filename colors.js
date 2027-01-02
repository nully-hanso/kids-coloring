// 만들 색 고르기와 화면 오가기. 열두 색 가운데 하나를 누르면 그 색과, 하양·검정·마주 보는 색을 섞은 색이 가운데에 펼쳐진다
let fan=-1; // 펼쳐 둔 색
const dab=(id,x=0,y=0)=>{const[n,q]=RECIPES[id],b=document.createElement('button');b.className='dab';b.dataset.id=id;b.ariaLabel=n+(made[id]?', 만들어 본 색':'');b.style.cssText=`--c:${blend(q)};--x:${x};--y:${y}`;if(made[id])b.innerHTML=bars(q);b.onclick=()=>start(id);return b};
function draw(){const w=$('#wheel');w.replaceChildren(...WHEEL.map((n,i)=>{const a=i*Math.PI/6,b=document.createElement('button');b.className='dab';const own=made['c'+i];b.ariaLabel=n+(own?', 만들어 본 색':'');b.ariaPressed=i===fan;if(own)b.innerHTML=bars(mixOf(i));b.style.cssText=`--c:${blend(mixOf(i))};--x:${Math.sin(a)*33};--y:${-Math.cos(a)*33}`;b.onclick=()=>{fan=fan===i?-1:i;draw()};return b}));
  if(fan>=0){const f=document.createElement('div'),l=[...fan%4?['c'+fan]:[],'w'+fan,'m'+fan%6,'k'+fan];f.id='fan';f.append(...l.map((id,k)=>{const a=(k+(l.length<4?.5:0))/l.length*2*Math.PI;return dab(id,Math.sin(a)*13.5,-Math.cos(a)*13.5)}));w.append(f)}
  $('#extra').replaceChildren(...['brown','apricot','skin1','skin2'].map(id=>dab(id)))}
// 화면 넷: 연습장, 색 모음, 섞기, 연습장의 그림 칠하기
function screen(id){document.body.dataset.at=id;for(const s of['book','pick','stage','color'])$('#'+s).hidden=s!==id}
// 섞기에서 뒤로: 칠하다 왔으면 칠하던 그림으로, 연습장의 그림에서 왔으면 연습장으로, 아니면 색 모음으로
function colors(){keepMix();if(TRIP){state.ready=false;return leave()}reset();fresh();if(BOOK.doing)return BOOK.open();screen('pick');draw()}
$('#all').onclick=colors;
$('#free').onclick=()=>start(null);
// 칠하는 화면으로: 주소의 at = 칠하던 그림(paint.js가 적고 읽는다). 색을 가져가면 new를 붙인다
function leave(take){const p=new URLSearchParams(location.search);if(take){p.set('new',1);if(!p.has('at'))p.set('at','[]')}const s=p.toString();location.href='./'+(s&&'?'+s)}
function take(){const q=mixNow();if(state.ready)addMix(q);if(!TRIP&&(!BOOK.doing||BOOK.doing.id===GREEN))once.start=true;remember();state.ready=false;if(!BOOK.doing)return leave(true);reset();BOOK.paper(q)}
$('#go').onclick=take;$('#out').onclick=()=>({stage:colors,book:()=>leave(),color:BOOK.open,pick:BOOK.open})[document.body.dataset.at]();
// 칠하던 그림에서 섞으러 왔을 때(주소의 at): 고른 색이 놓인 접시가 바로 열리고, 칠하던 그림이 옆에 작게 보인다. q = 들고 온 색
const TRIP=(()=>{const p=new URLSearchParams(location.search);if(!p.has('at'))return null;let at;try{at=JSON.parse(p.get('at'))}catch{}if(!Array.isArray(at))at=[];const c=at[3],q=c>=PAN?shelf.all.mixes[c-PAN]:ORDER[c-TUBES]&&{[ORDER[c-TUBES]]:1};
  // 접시를 비울 때 만든 색이 늘거나 자리가 바뀌어도, 뒤로 가면 들고 온 색이 골라져 있게 번호를 맞춘다
  const follow=()=>{if(!q||c<PAN)return;at[3]=PAN+shelf.all.mixes.findIndex(m=>hue(m)===hue(q));p.set('at',JSON.stringify(at));history.replaceState(null,'','?'+p)};
  // 칠하던 그림: 그림 저장(kids-coloring)을 읽기만 한다. 새 종이(번호 0)는 선만
  async function picture(){const[pic,id]=at;if(!(Number.isInteger(pic)&&pic>=0&&pic<12))return;$('#work img').src=`art/l${pic+1}.svg`;$('#work').hidden=false;if(!id)return;
    const d=await new Promise((ok,no)=>{const r=indexedDB.open('kids-coloring');r.onupgradeneeded=()=>r.transaction.abort();r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}),get=n=>new Promise((ok,no)=>{const r=d.transaction(n).objectStore(n).get([me,id]);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
    try{const x=$('#work canvas').getContext('2d'),live=await get('live');if(live)x.putImageData(live.raw,0,0);else{const v=await get('art');if(v)x.drawImage(await createImageBitmap(v.png),0,0)}}finally{d.close()}}
  // 튜브 색은 짠 줄로, 만든 색은 섞인 채로. 한 번도 안 섞어 본 사람에게만 할 일을 한마디로
  function open(){document.body.classList.add('trip');picture().catch(e=>console.warn('그림을 못 읽음',e));reset();most=PLATE;state.goal=null;state.quiz=false;screen('stage');fresh();
    if(q&&c<PAN)put(c-TUBES,.3);else if(q){dish.pool([...ORDER].map(k=>q[k]||0),.4);state.mixed=true}show();
    if(!once.start&&!Object.keys(made).length&&!shelf.all.mixes.some(m=>!m.hex)){say('물감을 더 짜서 문질러 봐.');stage.addEventListener('pointerdown',()=>say(''),{once:true})}}
  return{q,follow,open}})();
// 글씨체가 늦게 바뀌어 보이지 않게 받아 온 뒤 연다. 못 받아도 1초면 연다
// 연습하기로 오면 연습장, 칠하던 그림에서 섞으러 오면 접시
Promise.all([TRIP||BOOK.begin(),Promise.race([document.fonts.load('20px Jua','칠하러가기').catch(()=>{}),new Promise(r=>setTimeout(r,1000))])]).then(()=>TRIP?TRIP.open():BOOK.open());
