(()=>{
// CORE START — 나인 멘스 모리스 규칙. sim/mill.test.js가 이 구간을 읽는다
const ML_PIECES=9,ML_QUIET=60; // 잡기 없이 양쪽 합쳐 60수면 무승부
// 점 24개: 세 겹 네모(바깥 0~2,9,14,21~23 / 가운데 3~5,10,13,18~20 / 안 6~8,11,12,15~17). 화면 좌표는 7×7 칸
const ML_XY=[[0,0],[3,0],[6,0],[1,1],[3,1],[5,1],[2,2],[3,2],[4,2],[0,3],[1,3],[2,3],[4,3],[5,3],[6,3],[2,4],[3,4],[4,4],[1,5],[3,5],[5,5],[0,6],[3,6],[6,6]];
const ML_MILLS=[[0,1,2],[3,4,5],[6,7,8],[9,10,11],[12,13,14],[15,16,17],[18,19,20],[21,22,23],
  [0,9,21],[3,10,18],[6,11,15],[1,4,7],[16,19,22],[8,12,17],[5,13,20],[2,14,23]];
const ML_ADJ=Array.from({length:24},()=>[]),ML_OF=Array.from({length:24},()=>[]);
for(const m of ML_MILLS){for(const i of m)ML_OF[i].push(m);ML_ADJ[m[0]].push(m[1]);ML_ADJ[m[1]].push(m[0],m[2]);ML_ADJ[m[2]].push(m[1])}
// 판 b: 0 빈 점, 1 먼저 두는 쪽, 2 나중 쪽. hand[p]=아직 안 놓은 말, quiet=잡기 없이 흐른 수
function mlNew(){return{b:Array(24).fill(0),turn:1,hand:[0,ML_PIECES,ML_PIECES],on:[0,0,0],ply:0,quiet:0}}
const mlCount=(S,p)=>S.on[p]; // 판 위 말 수
const mlInMill=(b,i)=>b[i]>0&&ML_OF[i].some(m=>b[m[0]]===b[i]&&b[m[1]]===b[i]&&b[m[2]]===b[i]);
// 밀이 생겼을 때 잡을 수 있는 상대 말: 밀 밖의 말. 모두 밀 안이면 아무 말이나
function mlTakeable(b,q){const all=[],free=[];for(let i=0;i<24;i++)if(b[i]===q){all.push(i);if(!mlInMill(b,i))free.push(i)}return free.length?free:all}
// 수 {f:출발(-1=놓기), t:도착, x:잡는 상대 말(-1=없음)}. 밀이 생기는 수는 잡을 말마다 따로
function mlMoves(S){const b=S.b,p=S.turn,q=3-p,cap=[],quiet=[];let tk=null;
  const add=(f,t)=>{if(f>=0)b[f]=0;b[t]=p;const mill=mlInMill(b,t);b[t]=0;if(f>=0)b[f]=p; // 잠깐 두어 보고 되돌림
    if(!mill){quiet.push({f,t,x:-1});return}
    tk=tk||mlTakeable(b,q);if(tk.length)for(const x of tk)cap.push({f,t,x});else cap.push({f,t,x:-1})};
  if(S.hand[p]>0){for(let i=0;i<24;i++)if(!b[i])add(-1,i)}
  else{const fly=S.on[p]===3;
    for(let i=0;i<24;i++)if(b[i]===p){if(fly){for(let j=0;j<24;j++)if(!b[j])add(i,j)}else for(const j of ML_ADJ[i])if(!b[j])add(i,j)}}
  return cap.concat(quiet)} // 잡는 수를 앞에(탐색 순서)
function mlNext(S,m){const b=S.b.slice(),p=S.turn,hand=S.hand.slice(),on=S.on.slice();
  if(m.f<0){hand[p]--;on[p]++}else b[m.f]=0;
  b[m.t]=p;if(m.x>=0){b[m.x]=0;on[3-p]--}
  return{b,turn:3-p,hand,on,ply:S.ply+1,quiet:m.x>=0?0:S.quiet+1}}
// 끝: 1/2 이긴 쪽, 'D' 무승부, null 계속. 둘 차례인데 말이 2개 이하이거나 옮길 곳이 없으면 진다
function mlOver(S,ms){const p=S.turn;
  if(mlCount(S,p)+S.hand[p]<3)return 3-p;
  if(!(ms||mlMoves(S)).length)return 3-p;
  if(S.quiet>=ML_QUIET)return'D';
  return null}
const mlKey=S=>S.b.join('')+S.turn+S.hand[1]+S.hand[2];
function mlRep(seen,S){const k=mlKey(S),n=(seen.get(k)||0)+1;seen.set(k,n);return n>=3?'D':null}
// 이긴 쪽(1·2), 무승부면 0. 12-07 '무승부면 말 많은 쪽, 같으면 나중에 둔 쪽이 앞섬'을 뺌(후수가 판정만으로 이김). 결승에선 비긴 판을 세지 않는다(survival.js)
const mlWinner=(S,o)=>o==='D'?0:o;
// p 쪽에서 본 점수: 말 수, 한 칸 남은 밀, 옮길 곳
function mlEval(S,p){const b=S.b,q=3-p;
  let v=(mlCount(S,p)+S.hand[p]-mlCount(S,q)-S.hand[q])*100;
  for(const m of ML_MILLS){let a=0,c=0,e=0;for(const i of m)b[i]===p?a++:b[i]===q?c++:e++;
    if(e===1){if(a===2)v+=18;else if(c===2)v-=18}}
  {let mp=0,mq=0; // 옮길 곳(놓기 중에도 나중에 막히지 않게)
    for(let i=0;i<24;i++)if(b[i])for(const j of ML_ADJ[i])if(!b[j])b[i]===p?mp++:mq++;
    if(mlCount(S,p)>3)v+=mp*4;if(mlCount(S,q)>3)v-=mq*4}
  return v}
// 봇 실력: s 강함 / m 보통 / w 약함. noise=비슷한 수 중 무작위. 12-06 '생각하는 사람'(2수 앞, 실수 5%)이 봇 평균 55~70% 이기게 낮춤(전: 강함 12수 앞 → 47%)
const ML_LV={s:{d:3,n:4000,noise:15,err:.03},m:{d:2,n:2000,noise:40,err:.08},w:{d:2,n:1200,noise:50,err:.15}};
const mlLevel=t=>({calc:'s',fox:'s',safe:'w',coward:'w'})[t]||'m';
// 미니맥스(알파베타, 반복 깊이, 읽는 판 수 제한). seen=이 판에 나온 판 수(반복 무승부를 알고 피하거나 노림)
function mlThink(S,lv,R,k=1,seen=null){
  const L=ML_LV[lv]||ML_LV.m,root=mlMoves(S);
  if(root.length<2)return root[0];
  if(R()<L.err)return root[Math.floor(R()*root.length)];
  const STOP={},cap=L.n*k;let nodes=0;
  const nm=(S,d,a,be,h)=>{
    if(++nodes>cap)throw STOP;
    if(seen&&h<4&&(seen.get(mlKey(S))||0)>=2)return 0; // 세 번째 같은 판 = 무승부
    if(S.on[S.turn]+S.hand[S.turn]<3)return h-1e5; // 끝난 판은 늘 '방금 둔 쪽'이 이겼다
    if(S.quiet>=ML_QUIET)return 0;
    if(!d)return mlEval(S,S.turn)+(R()-.5)*L.noise; // 막힘은 수를 만들어 봐야 알아서 잎에선 생략
    const ms=mlMoves(S);if(!ms.length)return h-1e5;
    let v=-1e9;
    for(const m of ms){const x=-nm(mlNext(S,m),d-1,-be,-a,h+1);if(x>v){v=x;if(x>a){a=x;if(a>=be)break}}}
    return v};
  let best=root[0],order=root;
  for(let d=1;d<=L.d;d++){
    let bv=-1e9,bm=null;
    try{for(const m of order){const x=-nm(mlNext(S,m),d-1,-1e9,-bv,1);if(x>bv){bv=x;bm=m}}}catch(e){if(e!==STOP)throw e;if(bm)best=bm;break} // 못 다 읽어도 앞서 찾은 더 나은 수는 쓴다
    best=bm;order=[bm,...order.filter(m=>m!==bm)];
    if(Math.abs(bv)>5e4)break;
  }
  return best}
// 봇끼리 한 판. side={1:먼저 두는 쪽, 2:나중 쪽} {id,type}
function mlGame(R,side,k=1){
  let S=mlNew(),o=null;const seen=new Map();
  while(!(o=mlOver(S))){S=mlNext(S,mlThink(S,side[S.turn].lv||mlLevel(side[S.turn].type),R,k,seen));if((o=mlRep(seen,S)))break}
  return{S,o}}
// 끝 순위에서 무작위로 가른 동점 묶음 — 돌림판용(12-19). 비기면 순서를 무작위로 정하므로 두 사람이 한 묶음
const mlTie=(o,draw)=>draw?[{ids:o.slice()}]:[];
const EXPORT={mlTie,ML_PIECES,ML_QUIET,ML_MILLS,ML_ADJ,ML_LV,mlNew,mlCount,mlInMill,mlTakeable,mlMoves,mlNext,mlOver,mlKey,mlRep,mlWinner,mlEval,mlLevel,mlThink,mlGame};
// CORE END

const ML_TALK={
  greedy:['말 아홉 개, 전부 내 편이야.','하나 더 챙겼다!','이건 계산 밖이었어.'],
  safe:['천천히, 확실하게 두겠습니다.','좋아요, 한 걸음씩.','아이고, 잡혔네요.'],
  calc:['수는 이미 다 보입니다.','예상대로입니다.','흥미로운 수군요.'],
  bluff:['난 눈 감고도 이겨.','봤지? 이게 실력이야!','…일부러 내준 거야.'],
  loyal:['정정당당하게 두겠습니다.','한 수 얻었습니다.','좋은 수네요. 인정합니다.'],
  fox:['어디에 놓을지 다 보여.','걸려들었네.','흠, 이번만 봐준다.'],
  coward:['저, 저 잘 못해요…','어? 됐다!','으앗, 안 돼…'],
};
const ML_LINES='M.5 .5H6.5V6.5H.5ZM1.5 1.5H5.5V5.5H1.5ZM2.5 2.5H4.5V4.5H2.5ZM3.5 .5V2.5M3.5 4.5V6.5M.5 3.5H2.5M4.5 3.5H6.5';
const mlBoard=(inner='')=>`<svg viewBox="0 0 7 7" aria-hidden="true"><rect x=".05" y=".05" width="6.9" height="6.9" rx=".35" fill="#111015" stroke="rgba(201,164,92,.4)" stroke-width=".035"/><path d="${ML_LINES}" stroke="#c9a45c" stroke-opacity=".55" stroke-width=".05" fill="none"/>${ML_XY.map(([x,y])=>`<circle cx="${x+.5}" cy="${y+.5}" r=".09" fill="#c9a45c" fill-opacity=".75"/>`).join('')}${inner}</svg>`;
// 소개 그림용 돌(SVG): w 흰 말, k 검은 말
const mlS=(i,c)=>{const[x,y]=ML_XY[i];return`<circle cx="${x+.5}" cy="${y+.5}" r=".36" fill="${c==='w'?'#ddd5c2':'#26252c'}" stroke="${c==='w'?'#8f8572':'#c9a45c'}" stroke-width=".06"/><circle cx="${x+.38}" cy="${y+.38}" r=".12" fill="#fff" fill-opacity="${c==='w'?.7:.15}"/>`};
const mlLine=(a,b)=>{const[x1,y1]=ML_XY[a],[x2,y2]=ML_XY[b];return`<path d="M${x1+.5} ${y1+.5}L${x2+.5} ${y2+.5}" stroke="#ecd29a" stroke-width=".22" stroke-linecap="round" opacity=".35"/>`};
const mlArrow=(a,b)=>{const[x1,y1]=ML_XY[a],[x2,y2]=ML_XY[b],dx=x2-x1,dy=y2-y1,l=Math.hypot(dx,dy),ux=dx/l,uy=dy/l,sx=x1+.5+ux*.45,sy=y1+.5+uy*.45,ex=x2+.5-ux*.42,ey=y2+.5-uy*.42;
  return`<path d="M${sx} ${sy}L${ex} ${ey}" stroke="#ecd29a" stroke-width=".09" stroke-dasharray=".16 .1"/><path d="M${ex+ux*.16} ${ey+uy*.16}l${-uy*.16-ux*.2} ${ux*.16-uy*.2}l${uy*.32} ${-ux*.32}z" fill="#ecd29a"/>`};
const mlX=i=>{const[x,y]=ML_XY[i];return`<path d="M${x+.25} ${y+.25}l.5 .5M${x+.75} ${y+.25}l-.5 .5" stroke="#e0574d" stroke-width=".12" stroke-linecap="round"/>`};
const mlMini=(inner,d=0)=>`<div class="mill-mini" style="animation-delay:${d}ms">${mlBoard(inner)}</div>`;
const mlStone=(me,c)=>`<span class="mill-st ${me?'mill-w':'mill-k'}"${me?'':` style="--c:${c}"`}></span>`;

LS.register({
  id:'mill',title:'나인 멘스 모리스',cat:'final',players:2,range:[2,2],
  desc:'세 개를 한 줄로(밀) 만들 때마다 상대 말을 하나씩 잡는 유럽 전통 놀이.',
  sim(R,players){players=players.map(p=>({...p,type:p.type||'calc'})); // 나는 type이 없으면 calc
    const a=R()<.5,side={1:players[a?0:1],2:players[a?1:0]},{S,o}=mlGame(R,side,.35),w=mlWinner(S,o),f=w||(R()<.5?1:2); // 무승부면 순서는 무작위
    const order=[side[f].id,side[3-f].id];return{order,score:{[order[0]]:w?1:0,[order[1]]:0},draw:!w,tie:mlTie(order,!w)}},
  goal:"상대 말을 2개만 남기기",core:["번갈아 말 9개를 놓고, 다 놓으면 한 칸씩 옮겨요.","세 개를 한 줄로 만들면 상대 말 하나를 잡아요.","말이 3개만 남으면 아무 빈 점으로나 날아갈 수 있어요."],
  ref:`<h4>단계</h4><table><tr><td>놓기</td><td>번갈아 빈 점에 하나씩, ${ML_PIECES}개를 다 놓을 때까지</td></tr><tr><td>옮기기</td><td>선을 따라 이웃한 빈 점으로 한 칸</td></tr><tr><td>날기</td><td>말이 3개만 남은 쪽은 아무 빈 점으로</td></tr></table>
<h4>밀 = 선을 따라 한 줄 셋</h4><p>● ● ● 을 만들 때마다 상대 말 1개를 잡아요.</p>
<ul><li>밀 안의 상대 말은, 밀 밖에 다른 말이 있으면 못 잡아요.</li><li>밀을 열었다 다시 닫아도 밀이에요.</li><li>말이 2개가 되거나 옮길 곳이 없으면 져요.</li><li>잡기 없이 ${ML_QUIET}수, 또는 같은 판 세 번이면 무승부예요.</li></ul>`,
  rules:`<ol><li>각자 말 <b>9개</b>. 먼저 두는 쪽은 무작위예요. 번갈아 빈 점에 하나씩 놓아요.</li>
<li>선을 따라 <b>세 개를 한 줄</b>로 만들면 '밀'이에요. 밀을 만들 때마다 <b>상대 말 1개</b>를 골라 잡아요.</li>
<li>밀 안에 있는 상대 말은, 밀 밖에 다른 말이 있으면 잡을 수 없어요.</li>
<li>9개를 다 놓으면 선을 따라 <b>이웃한 빈 점</b>으로 한 칸씩 옮겨요. 밀을 열었다 다시 닫아도 밀이에요.</li>
<li>말이 <b>3개</b>만 남으면 아무 빈 점으로나 <b>날아갈</b> 수 있어요.</li>
<li>말이 <b>2개</b>가 되거나 옮길 곳이 없으면 져요.</li>
<li>잡기 없이 양쪽 합쳐 <b>${ML_QUIET}수</b>, 또는 같은 판이 세 번 나오면 무승부예요.</li></ol>`,
  intro:{kick:'FINAL 02',slides:[
    {art:`<div class="tcard"><div class="kick">FINAL 02</div><div class="tt serif">나인 멘스 모리스</div><div class="ts">FINAL · 1:1 BOARD</div><div class="ln2"></div></div>`,line:'결승 보드, 두 번째 게임을 소개하겠습니다.'},
    {art:`<div class="mill-introw">${mlMini('')}<div class="mill-hand"><div>${mlStone(1)}<b>×9</b></div><div>${mlStone(0,'#c9a45c')}<b>×9</b></div></div></div>`,
     line:'세 겹의 네모 판에, 각자 말 아홉 개를 번갈아 하나씩 놓습니다.',memo:'수백 년 전부터 유럽에서 즐겨 온 전통 놀이입니다.'},
    {art:mlMini(mlLine(0,2)+mlS(0,'w')+mlS(1,'w')+mlS(2,'w')+mlS(10,'k')+mlX(10)+mlS(4,'k')),
     line:'선을 따라 세 개를 한 줄로 만들면 밀입니다. 밀을 만들 때마다 상대 말 하나를 잡아 치웁니다.',memo:'밀 안에 있는 말은, 밀 밖에 다른 말이 있으면 잡을 수 없습니다.'},
    {art:mlMini(mlS(3,'w')+mlS(5,'w')+mlS(7,'w')+mlArrow(7,4)+mlS(10,'k')+mlS(13,'k')+mlS(19,'k')),
     line:'아홉 개를 다 놓으면, 선을 따라 이웃한 빈 점으로 한 칸씩 옮깁니다.',memo:'밀을 열었다가 다시 닫아도 다시 밀이 됩니다.'},
    {art:mlMini(mlS(21,'w')+mlS(22,'w')+mlS(9,'w')+mlArrow(9,23)+mlS(6,'k')+mlS(8,'k')+mlS(16,'k')+mlS(12,'k')),
     line:'말이 세 개만 남으면 아무 빈 점으로나 날아갈 수 있습니다.',memo:'말이 두 개가 되거나 옮길 곳이 없으면 패배입니다.'},
    {art:`<div class="mill-vs"><div>${mlStone(1)}<span>당신</span></div><b class="serif">VS</b><div>${mlStone(0,'#c9a45c')}<span>상대</span></div></div>`,
     line:'그럼, 게임을 시작하겠습니다.',memo:`잡기 없이 ${ML_QUIET}수가 지나거나 같은 판이 세 번 나오면 무승부입니다.`},
  ]},
  css:`
.mill-wrap{display:flex;flex-direction:column;gap:8px}
.mill-info{display:flex;align-items:stretch;gap:6px}
.mill-side{flex:1 1 0;min-width:0;display:flex;align-items:center;gap:6px;border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:4px 7px;transition:border-color .2s,box-shadow .2s}
.mill-side.mill-turn{border-color:var(--gold2);box-shadow:0 0 0 1px rgba(236,210,154,.25),0 0 14px -4px rgba(236,210,154,.5)}
.mill-side .mill-st{width:22px;height:22px;flex:none}
.mill-side div{min-width:0;line-height:1.2}
.mill-side b{display:block;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mill-side small{display:block;font-size:11px;color:var(--mu);white-space:nowrap}
.mill-mid{flex:none;display:grid;place-items:center;font-size:11px;font-weight:800;color:var(--gold2);min-width:40px}
.mill-st{display:block;border-radius:50%;box-shadow:0 2px 4px rgba(0,0,0,.6)}
.mill-w{background:radial-gradient(circle at 35% 30%,#fff,#ddd5c2 60%,#a89f8a);border:1.5px solid #8f8572}
.mill-k{background:radial-gradient(circle at 35% 30%,#55525e,#26252c 60%,#121116);border:2px solid var(--c,var(--gold))}
.mill-bd{position:relative;width:100%;max-width:calc(100vh - 330px);max-width:calc(100dvh - 330px);aspect-ratio:1;margin:0 auto}
.mill-bd>svg{position:absolute;inset:0;width:100%;height:100%}
.mill-pt{position:absolute;width:14.2857%;height:14.2857%;border:0;background:none;padding:0;display:grid;place-items:center;border-radius:50%;-webkit-tap-highlight-color:transparent}
.mill-pt .mill-st{width:74%;height:74%;transition:transform .15s}
.mill-pt.mill-mv .mill-st{box-shadow:0 0 0 2px rgba(236,210,154,.35),0 2px 4px rgba(0,0,0,.6)}
.mill-pt.mill-sel .mill-st{transform:scale(1.12);box-shadow:0 0 0 3px var(--gold2),0 0 12px var(--gold2)}
.mill-pt.mill-can::after{content:"";width:30%;height:30%;border-radius:50%;background:var(--gold2);box-shadow:0 0 10px var(--gold2);animation:fin .25s}
.mill-place .mill-pt.mill-can::after{width:22%;height:22%;background:none;border:2px solid rgba(236,210,154,.6);box-shadow:none}
.mill-pt.mill-take .mill-st{box-shadow:0 0 0 3px var(--red),0 0 12px var(--red);animation:mill-shake .8s infinite}
.mill-pt.mill-last .mill-st{animation:mill-pop .35s}
.mill-pt.mill-last::before{content:"";position:absolute;inset:6%;border-radius:50%;border:2px solid rgba(236,210,154,.75)}
.mill-pt.mill-from::after{content:"";width:34%;height:34%;border-radius:50%;border:2px dashed rgba(236,210,154,.55)}
.mill-pt.mill-x::after{content:"✕";color:var(--red);font-weight:900;font-size:20px;text-shadow:0 0 8px #000;animation:fin .3s}
.mill-pt.mill-in .mill-st{box-shadow:0 0 0 2px var(--grn),0 0 10px var(--grn)}
@keyframes mill-pop{0%{transform:scale(.6)}70%{transform:scale(1.12)}100%{transform:scale(1)}}
@keyframes mill-shake{0%,100%{transform:scale(1)}50%{transform:scale(.9)}}
.mill-mini{width:min(240px,64vw);aspect-ratio:1;animation:fin .5s backwards}.mill-mini svg{width:100%;height:100%}
.mill-introw{display:flex;align-items:center;gap:14px}.mill-introw .mill-mini{width:180px;height:180px}
.mill-hand{display:grid;gap:14px}.mill-hand div{display:flex;align-items:center;gap:6px}.mill-hand .mill-st{width:34px;height:34px}.mill-hand b{color:var(--gold2);font-size:17px}
.mill-vs{display:flex;align-items:center;gap:22px}.mill-vs div{display:grid;justify-items:center;gap:8px;font-size:13px;color:var(--mu);font-weight:700}
.mill-vs .mill-st{width:64px;height:64px;animation:fin .5s backwards}.mill-vs b{font-size:24px;color:var(--gold)}
@media (max-height:700px){.mill-wrap{gap:6px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    // 온라인(docs/online-practice.md): 자리 순서는 모든 기기가 같고 '나'만 다르다. 판을 바꾸는 값은 ctx.act — 첫 자리 색은 심판(null), 수는 둘 차례인 사람
    const P0=ctx.players,me=P0.find(p=>p.me)||P0[0],op=P0.find(p=>p!==me),lv=op.lv||mlLevel(op.type),line=k=>(ML_TALK[op.type]||ML_TALK.calc)[k];
    const c0=await ctx.act(null,'c',()=>ctx.R()<.5?1:2,{ok:v=>v===1||v===2}),mine=me===P0[0]?c0:3-c0,who=p=>p===mine?me:op;
    let S=mlNew(),view=S,last=null,sel=-1,mv=new Set(),can=new Set(),take=new Set(),hot=new Set(),o=null,myCap=0,myMills=0;const seen=new Map();
    ctx.body.innerHTML=`<div class="mill-wrap"><div class="mill-info"></div><div class="mill-bd">${mlBoard()}<div class="mill-pts"></div></div></div>`;
    const wrap=ctx.body.firstChild,info=wrap.querySelector('.mill-info'),pts=wrap.querySelector('.mill-pts');
    wrap.appendChild(ctx.talk);
    // 대사는 앞 줄을 읽을 시간(0.9초 + 글자당 0.04초)을 두고, 봇은 차례 띠에 '생각 중…'을 띄운 채 0.7~2초(계산 시간 포함) 뒤에 둔다
    let sayT=0,tip=0;
    const say=async(id,t)=>{const w=sayT-Date.now();if(w>0)await ctx.wait(w);ctx.say(id,t);sayT=Date.now()+900+40*t.length};
    const think=async f=>{const w=ctx.think(op.id);await ctx.wait(30);const m=f();await w;return m};
    const phase=p=>S.hand[p]?'놓기':mlCount(S,p)===3?'날기':'옮기기';
    const side=p=>{const q=who(p);return`<div class="mill-side${S.turn===p&&!o?' mill-turn':''}">${mlStone(p===mine,op.c)}<div><b>${esc(q.name)}</b><small>${S.hand[p]?`놓을 말 ${S.hand[p]}`:`말 ${mlCount(S,p)}개`}</small></div></div>`};
    const draw=()=>{
      info.innerHTML=side(mine)+`<div class="mill-mid">${o?'끝':phase(S.turn)}</div>`+side(3-mine);
      pts.innerHTML=view.b.map((v,i)=>{let c='mill-pt';const[x,y]=ML_XY[i];
        if(last&&last.t===i&&v)c+=' mill-last';else if(last&&last.x===i&&!v)c+=' mill-x';else if(last&&last.f===i&&!v)c+=' mill-from';
        if(i===sel)c+=' mill-sel';else if(take.has(i))c+=' mill-take';else if(can.has(i))c+=' mill-can';else if(hot.has(i))c+=' mill-in';else if(mv.has(i))c+=' mill-mv';
        return`<button class="${c}" data-p="${i}" style="left:${x/7*100}%;top:${y/7*100}%" aria-label="${i+1}번 점 ${v?v===mine?'내 말':'상대 말':'빈 점'}">${v?mlStone(v===mine,op.c):''}</button>`}).join('');
      ctx.pill(o?'끝':S.hand[1]||S.hand[2]?`놓기 ${S.ply+1}/${ML_PIECES*2}`:`잡기 없이 ${S.quiet}/${ML_QUIET}`);
    };
    // 수 하나 = [어디서(-1=놓기), 어디로, 잡은 말(-1=없음)]. 받은 수는 지금 둘 수 있는 수인지 보고 쓴다
    const same=(m,v)=>m.f===v[0]&&m.t===v[1]&&m.x===v[2];
    const ask=(pid,f)=>ctx.act(pid,'m'+S.ply,async()=>{const m=await f();return[m.f,m.t,m.x]},{ok:v=>Array.isArray(v)&&v.length===3&&mlMoves(S).some(m=>same(m,v))}).then(v=>mlMoves(S).find(m=>same(m,v)));
    const millAt=(b,t)=>{const s=new Set();for(const m of ML_MILLS)if(m.includes(t)&&m.every(j=>b[j]===b[t]))m.forEach(j=>s.add(j));return s};
    const myMove=()=>ctx.input(res=>{
      const ms=mlMoves(S),froms=new Set(ms.filter(m=>m.f>=0).map(m=>m.f));let base=null;
      const tip=()=>ctx.hint(base?'잡을 상대 말을 누르세요. 밀을 만들었어요.':S.hand[mine]?'빈 점을 눌러 말을 놓으세요.':phase(mine)==='날기'?'말을 누르고 아무 빈 점으로 날아가세요.':'옮길 말을 누르고, 갈 곳을 누르세요.');
      const show=()=>{
        if(base){view=mlNext(S,{...base,x:-1});hot=millAt(view.b,base.t);take=new Set(ms.filter(m=>m.f===base.f&&m.t===base.t).map(m=>m.x));can=new Set();mv=new Set()}
        else{view=S;hot=new Set();take=new Set();can=new Set(ms.filter(m=>m.f===sel).map(m=>m.t));mv=sel<0?froms:new Set()}
        pts.classList.toggle('mill-place',S.hand[mine]>0&&!base);draw();tip()};
      sel=-1;show();
      pts.onclick=e=>{const t=e.target.closest('[data-p]');if(!t)return;const p=+t.dataset.p;if(!(p>=0&&p<24))return;
        if(base){const m=ms.find(m=>m.f===base.f&&m.t===base.t&&m.x===p);
          if(m){pts.onclick=null;base=null;sel=-1;view=S;take=new Set();hot=new Set();can=new Set();mv=new Set();res(m)}
          else if(p===base.t){base=null;sel=-1;show()} // 다시 누르면 취소
          return}
        const hit=ms.filter(m=>m.f===sel&&m.t===p);
        if(hit.length){if(hit[0].x<0){pts.onclick=null;sel=-1;can=new Set();mv=new Set();res(hit[0])}else{base={f:sel,t:p};show()}return}
        sel=froms.has(p)&&sel!==p?p:-1;show()};
    });
    draw();
    ctx.card({kick:'FINAL 02',big:'나인 멘스 모리스',sm:`${mine===1?'당신이':jo(op.name,'이','가')} 먼저 둡니다 · 말 ${ML_PIECES}개씩`});
    await ctx.wait(1900);
    await say(null,`${mine===1?'당신이':jo(op.name,'이','가')} 먼저 둡니다.`);
    await say(op.id,line(0));
    while(!o){
      let m;const p=S.turn;
      if(p===mine){
        if(!tip++&&!ctx.auto)await say(null,'금색 동그라미 빈 점을 눌러 말을 놓으십시오.'); // 첫 차례 한 번
        m=await ask(me.id,async()=>{if(ctx.auto){await ctx.wait(150);return mlThink(S,mlLevel(me.type),ctx.R,1,seen)}return myMove()})} // 관전: 내 자리 봇도 제 성격대로(12-18 점검 17번)
      else{
        ctx.hint('');can=new Set();mv=new Set();draw();
        m=await ask(op.id,()=>think(()=>mlThink(S,lv,ctx.R,1,seen)));
        if(m.f>=0){sel=m.f;draw();await ctx.wait(350);sel=-1}
      }
      ctx.hint('');
      const pre=mlNext(S,{...m,x:-1});S=mlNext(S,m);last=m;o=mlOver(S)||mlRep(seen,S);
      if(m.x>=0||mlInMill(pre.b,m.t)){
        view=pre;hot=millAt(pre.b,m.t);draw();await ctx.wait(450);hot=new Set();
        if(p===mine){myMills++;if(m.x>=0)myCap++}
        if(m.x>=0&&!o)ctx.flash('밀!',p===mine?'good':'bad',p===mine?'상대 말 하나 잡음':'내 말 하나 잡힘'); // 끝나는 수면 아래 승패 알림 하나만
        const fly=m.x>=0&&!S.hand[3-p]&&mlCount(S,3-p)===3;
        await say(null,m.x>=0?`밀! ${p===mine?'당신이':jo(op.name,'이','가')} 상대 말을 하나 잡았습니다.`:'밀! 잡을 상대 말이 없습니다.');
        if(m.x>=0&&!fly&&!o&&S.ply!==ML_PIECES*2&&op.type!=='human'&&TK(1,S.ply)()<.6)await say(op.id,line(p===mine?2:1)); // 한 차례 대사 3줄 이하
        if(fly)await say(null,`${3-p===mine?'당신의':op.name+'의'} 말이 셋 남았습니다. 이제 날 수 있습니다.`);
      }
      view=S;draw();
      if(S.ply===ML_PIECES*2&&!o)await say(null,'말을 모두 놓았습니다. 이제 선을 따라 옮깁니다.');
      await ctx.wait(200);
    }
    const w=mlWinner(S,o),win=w===mine,dr=o==='D';
    sel=-1;can=new Set();mv=new Set();view=S;draw();ctx.turn(null,dr?'무승부':`${who(w).name} 승리`);
    const loser=3-w,lp=who(loser);
    ctx.flash(dr?'무승부':win?'승리':'패배',dr?'':win?'good':'bad',dr?'':mlCount(S,loser)+S.hand[loser]<3?'말이 둘만 남음':'옮길 곳이 없음');
    await say(null,dr?(S.quiet>=ML_QUIET?`잡기 없이 ${ML_QUIET}수가 지났습니다. 무승부입니다.`:'같은 판이 세 번 나왔습니다. 무승부입니다.'):
      mlCount(S,loser)+S.hand[loser]<3?`${lp===me?'당신의':lp.name+'의'} 말이 둘만 남았습니다.`:`${lp===me?'당신은':jo(lp.name,'은','는')} 더 옮길 곳이 없습니다.`);
    if(!dr)await say(op.id,line(win?2:1));
    ctx.card({kick:'FINAL 02',big:dr?'무승부':win?'승리':'패배',sm:`남은 말 ${mlCount(S,mine)+S.hand[mine]} : ${mlCount(S,3-mine)+S.hand[3-mine]}`});
    await ctx.wait(1900);
    if(!ctx.auto)await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()});
    ctx.bar.innerHTML='';
    const order=win||(dr&&(await ctx.rs('dr'))()<.5)?['me',op.id]:[op.id,'me'];
    ctx.done({order,tie:mlTie(order,dr),score:dr?{}:{[order[0]]:1,[order[1]]:0},unit:'승',draw:dr,
      mine:[['남은 내 말',mlCount(S,mine)+S.hand[mine]],['잡은 말',myCap],['만든 밀',myMills],['결과',dr?'무승부':win?'승리':'패배']]});
  }
});
})();
