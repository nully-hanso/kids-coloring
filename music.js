// 배경음악: 첫 터치 뒤에 곡을 차례로 이어서 되풀이. 허브(kids-hub/index.html의 MUSIC)와 같은 방식
// 곡 파일에 이미 작게 담겨 있어 음량은 건드리지 않음
// 멈춤: 엄마 아빠 화면에서 끔(tt.music), 가려짐, 멈춤·쉬는 덮개, 나감. 돌아오면 그 자리에서 이어짐. ambient라 아이패드 무음 모드를 따름
const MUSIC=(()=>{
  const SONGS=['yan-1-drop','yan-2-window','yan-3-parade-slow'],HERE='yan.music';
  let ctx=null,node=null,busy=false,left=SONGS.length,at=0,from=0,t0=0;
  try{[at,from]=JSON.parse(sessionStorage.getItem(HERE))||[0,0]}catch{}
  const want=()=>localStorage.getItem('tt.music')!=='off'&&!document.hidden&&!document.querySelector('.tt-veil');
  async function next(){busy=true;let buf=null;
    try{const r=await fetch(`audio/${SONGS[at]}.m4a`);if(r.ok)buf=await ctx.decodeAudioData(await r.arrayBuffer())}catch{}
    busy=false;if(!buf){left--;at=(at+1)%SONGS.length;from=0;return sync()} // 못 받은 곡은 건너뛰고, 모두 못 받으면 조용히 그만
    left=SONGS.length;node=ctx.createBufferSource();node.buffer=buf;node.connect(ctx.destination);
    node.onended=()=>{node=null;at=(at+1)%SONGS.length;from=0;sync()};
    if(from>=buf.duration)from=0;t0=ctx.currentTime-from;node.start(0,from);sync()}
  function sync(){if(!ctx)return;if(!want())return stop();if(ctx.state!=='running')ctx.resume();if(!node&&!busy&&left>0)next()}
  function stop(){if(ctx?.state==='running')ctx.suspend();if(node)sessionStorage.setItem(HERE,JSON.stringify([at,ctx.currentTime-t0]))}
  // iOS는 손을 뗀 그 순간에만 소리를 열어 줌
  const unlock=()=>{if(!ctx&&want()){try{if(navigator.audioSession)navigator.audioSession.type='ambient'}catch{}
    const C=window.AudioContext||window.webkitAudioContext;if(!C)return;ctx=new C}sync()};
  addEventListener('pointerup',unlock);addEventListener('keydown',unlock);addEventListener('click',sync); // click: 덮개의 단추를 눌러 돌아온 바로 뒤
  addEventListener('tt:pause',stop);addEventListener('tt:resume',sync);addEventListener('pagehide',stop);addEventListener('pageshow',sync);document.addEventListener('visibilitychange',sync);
  return{sync,get state(){return{on:ctx?.state==='running'&&!!node,at,time:ctx&&node?ctx.currentTime-t0:0,left}}}})(); // state: 검사용
