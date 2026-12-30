// 만들 색 고르기와 화면 오가기. 열두 색 가운데 하나를 누르면 그 색과, 하양·검정·마주 보는 색을 섞은 색이 가운데에 펼쳐진다
let fan=-1; // 펼쳐 둔 색
const dab=(id,x=0,y=0)=>{const[n,q]=RECIPES[id],b=document.createElement('button');b.className='dab';b.dataset.id=id;b.ariaLabel=n+(made[id]?', 만들어 본 색':'');b.style.cssText=`--c:${blend(q)};--x:${x};--y:${y}`;if(made[id])b.innerHTML=bars(q);b.onclick=()=>start(id);return b};
function draw(){const w=$('#wheel');w.replaceChildren(...WHEEL.map((n,i)=>{const a=i*Math.PI/6,b=document.createElement('button');b.className='dab';const own=made['c'+i];b.ariaLabel=n+(own?', 만들어 본 색':'');b.ariaPressed=i===fan;if(own)b.innerHTML=bars(mixOf(i));b.style.cssText=`--c:${blend(mixOf(i))};--x:${Math.sin(a)*33};--y:${-Math.cos(a)*33}`;b.onclick=()=>{fan=fan===i?-1:i;draw()};return b}));
  if(fan>=0){const f=document.createElement('div'),l=[...fan%4?['c'+fan]:[],'w'+fan,'m'+fan%6,'k'+fan];f.id='fan';f.append(...l.map((id,k)=>{const a=(k+(l.length<4?.5:0))/l.length*2*Math.PI;return dab(id,Math.sin(a)*13.5,-Math.cos(a)*13.5)}));w.append(f)}
  $('#extra').replaceChildren(...['brown','apricot','skin1','skin2'].map(id=>dab(id)))}
// 화면 넷: 연습장, 색 모음, 섞기, 연습장의 그림 칠하기
function screen(id){document.body.dataset.at=id;for(const s of['book','pick','stage','color'])$('#'+s).hidden=s!==id}
// 섞기에서 뒤로: 연습장에서 왔으면 연습장으로, 아니면 색 모음으로
function colors(){keepMix();if(stage.classList.contains('lesson')&&now&&!BOOK.doing){once.start=true;remember()}reset();fresh();if(BOOK.doing)return BOOK.open();screen('pick');draw()}
$('#all').onclick=colors;
$('#free').onclick=()=>start(null);
// 칠하는 화면으로: 주소의 at = 칠하던 그림(paint.js가 적고 읽는다). 색을 가져가면 new를 붙인다
function leave(take){const p=new URLSearchParams(location.search);if(take){p.set('new',1);if(!p.has('at'))p.set('at','[]')}const s=p.toString();location.href='./'+(s&&'?'+s)}
function take(){const q=mixNow();if(state.ready)addMix(q);if(!BOOK.doing||BOOK.doing.id===GREEN)once.start=true;remember();state.ready=false;if(!BOOK.doing)return leave(true);reset();BOOK.paper(q)}
$('#go').onclick=take;$('#out').onclick=()=>({stage:colors,book:()=>leave(),color:()=>BOOK.open(),pick:()=>BOOK.home?BOOK.open():leave()})[document.body.dataset.at]();
// 글씨체가 늦게 바뀌어 보이지 않게 받아 온 뒤 연다. 못 받아도 1초면 연다
// 연습하기로 오면 연습장, 칠하던 그림에서 섞으러 오면(at) 바로 색 모음
Promise.all([BOOK.begin(),Promise.race([document.fonts.load('20px Jua','칠하러가기').catch(()=>{}),new Promise(r=>setTimeout(r,1000))])]).then(()=>{if(BOOK.home)return BOOK.open();if(once.start)return colors();screen('stage');scene('s1')});
