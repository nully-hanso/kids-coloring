// 그림 캐릭터 둘. 실제 사진을 고친 것이 아니라 새로 그린 것. 이텐의 민머리와 깃 선 옷, 쇠라의 수염·곱슬머리·검은 양복은 자료로 확인. 이텐의 둥근 안경은 한 곳에서만 확인
const FACE=(cx,cy)=>`<g fill="#26302D"><ellipse cx="${cx-34}" cy="${cy}" rx="7" ry="9.500"/><ellipse cx="${cx+34}" cy="${cy}" rx="7" ry="9.500"/></g><g fill="#fff"><circle cx="${cx-32}" cy="${cy-4}" r="2.600"/><circle cx="${cx+36}" cy="${cy-4}" r="2.600"/></g>`;
const L='stroke="#26302D" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"';
const BRUSH=(c)=>`<g class="tip" transform="translate(252 236) rotate(18)"><path d="M-5-20h10L7 84h-14z" fill="#C98B4B" ${L}/><path d="M-9-42h18v24H-9z" fill="#C9D2D4" ${L}/><path d="M-9-42C-16-62-6-74 0-90 6-74 16-62 9-42Z" fill="${c}" ${L}/></g>`;
const FIST=(c)=>`<path d="M224 288c-8-20 6-32 20-30 20-6 38 6 34 26 2 20-14 30-30 28-14 0-22-8-24-24z" fill="#FFE0C2" ${L}/><path d="M232 280h22M233 292h20" fill="none" ${L} stroke-width="3.500"/>`;
const ITTEN=`<svg viewBox="0 0 300 372" role="img" aria-label="이텐">
<path d="M24 372C24 300 60 262 112 252h64c40 8 60 30 70 60l22-6 14 40-22 26z" fill="#8C3B4A" ${L}/>
<path d="M108 250c8 26 66 26 76 0l6 22c-18 30-72 30-88 0z" fill="#A9505F" ${L}/>
<path d="M144 290v82M206 330l6 42" fill="none" ${L} stroke-width="4"/>
<path d="M120 214h52v36c-10 18-42 18-52 0z" fill="#F7CFAA" ${L}/>
<path d="M62 150c-20-8-28 14-20 30 6 12 16 16 26 10zM230 150c20-8 28 14 20 30-6 12-16 16-26 10z" fill="#FFE0C2" ${L}/>
<path d="M146 28c58 0 88 44 88 100 0 62-38 106-88 106s-88-44-88-106c0-56 30-100 88-100z" fill="#FFE0C2" ${L}/>
<path d="M96 66q14-16 34-20" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"/>
${FACE(146,148)}
<g fill="none" ${L} stroke-width="4.500"><circle cx="112" cy="148" r="27"/><circle cx="180" cy="148" r="27"/><path d="M139 144q7-6 14 0M85 144l-22-4M207 144l22-4"/></g>
<path d="M94 110q16-10 32-3M166 107q16-7 32 3" fill="none" ${L}/>
<path d="M146 160q-9 14 2 18" fill="none" ${L} stroke-width="4"/><path d="M122 196q24 20 48 0" fill="none" ${L}/>
<g fill="#F5779F" opacity=".35"><ellipse cx="86" cy="186" rx="13" ry="8"/><ellipse cx="206" cy="186" rx="13" ry="8"/></g>
<g class="hold">${BRUSH('#FF7F11')}${FIST()}</g></svg>`;
const SEURAT=`<svg viewBox="0 0 300 372" role="img" aria-label="쇠라">
<path d="M22 372c0-70 36-108 88-118h72c38 8 58 28 66 56l20-4 14 40-22 26z" fill="#3A3D44" ${L}/>
<path d="M112 252l34 60 36-60z" fill="#fff" ${L}/><path d="M112 250l-20 24 36 52 18-14zM182 250l20 24-38 52-18-14z" fill="#50545D" ${L}/>
<path d="M124 268l22 12 24-12v28l-24-12-22 12z" fill="#E0352B" ${L}/>
<path d="M120 220h52v34c-10 16-42 16-52 0z" fill="#F7CFAA" ${L}/>
<path d="M66 146c-18-6-26 12-18 28 6 12 14 14 24 8zM226 146c18-6 26 12 18 28-6 12-14 14-24 8z" fill="#FFE0C2" ${L}/>
<path d="M146 44c54 0 82 38 82 92 0 58-34 96-82 96s-82-38-82-96c0-54 28-92 82-92z" fill="#FFE0C2" ${L}/>
<path d="M64 156c-14-34-10-62 6-78 2-28 30-44 54-38 22-18 60-12 70 8 26 2 42 28 36 52 8 18 6 38-2 56-6-20-12-36-24-46-20 10-44 8-60-4-14 14-38 18-56 10-12 10-20 22-24 40z" fill="#5A3A28" ${L}/>
<path d="M66 160c4 14 14 22 28 20 14 0 24-10 52-10s38 10 52 10c14 2 24-6 28-20 6 56-22 100-80 100S60 216 66 160z" fill="#5A3A28" ${L}/>
<path d="M146 184c-12-12-34-8-42 10 14 6 32 4 42-4 10 8 28 10 42 4-8-18-30-22-42-10z" fill="#7A5138" ${L} stroke-width="4"/>
<path d="M128 206q18 14 36 0z" fill="#E88A7E" ${L} stroke-width="4"/>
${FACE(146,146)}
<path d="M98 122q14-9 28-2M166 120q14-7 28 2" fill="none" ${L}/><path d="M146 150q-8 12 2 16" fill="none" ${L} stroke-width="4"/>
<g class="hold">${BRUSH('#FFD000')}${FIST()}</g></svg>`;
// 가리키는 손: 손끝이 (0,0)이고, 팔은 어깨(dx,dy)에서 뻗는다. w = 어깨 쪽 팔 굵기의 반, s = 손 크기. 손목은 좁고 어깨로 갈수록 w에 맞는다
const HAND=(dx,dy,w,s=.9,coat='#8C3B4A',cuff='#A9505F')=>{const l=w=>`stroke="#26302D" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`,a=Math.atan2(-dx,dy),c=Math.cos(a),n=Math.sin(a),f=(u,v)=>[(-c*u-n*v)*s,(c*v-n*u)*s];
  return`<path class="arm" d="M${f(-20,186)}L${dx+c*w} ${dy+n*w}L${dx-c*w} ${dy-n*w}L${f(82,176)}Z" fill="${coat}" ${l(4.5*s/.9)}/><g transform="scale(${-s} ${s}) rotate(${-a*57.3})"><path d="M-15 8V96C-24 92-46 88-56 100-64 110-56 122-44 134L-18 166Q-8 178 10 178H42Q66 178 72 152L78 112Q80 92 62 90 58 78 44 82 38 70 15 76V8Q14-8 0-8T-15 8Z" fill="#FFE9CF" ${l(4.5)}/><path d="M15 76V104M44 84V106M-9 4Q0-4 9 4" fill="none" ${l(3.5)}/><path d="M-30 160Q28 138 88 148L94 194Q28 186-30 208Z" fill="${cuff}" ${l(4.5)}/></g>`};
// 도는 고리: 어느 물감 위에서도 보이게 흰 고리에 짙은 테. 흰 종이 위에서는 c로 색을 준다
const ring=(r=34,c='#fff')=>`<circle r="${r}" fill="none" stroke="#26302D" stroke-width="${r*.3+8}"/><circle r="${r}" fill="none" stroke="${c}" stroke-width="${r*.3+2}"/>`;
const DROP='M0-30C10-14 20-4 20 9A20 20 0 0 1-20 9C-20-4-10-14 0-30Z';
