(()=>{
// CORE START — 호랑이와 염소(네팔 바그찰) 규칙. sim/tiger.test.js가 이 구간을 읽는다
// 수 제한: 양쪽 합쳐 100수(놓기 포함). 12-07 무승부(=염소 쪽 앞섬)를 없애고, 수 제한·반복으로 끝나면 잡힌 염소가 TG_JUDGE마리 이상이면 호랑이 승
const TG_GOATS=20,TG_WIN=5,TG_LIMIT=100,TG_JUDGE=1;
// 5×5 교차점(i=행*5+열). 가로·세로는 어디서나, 대각선은 (행+열)이 짝수인 점에만 선이 있다
const TG_ADJ=[],TG_JMP=[];
for(let i=0;i<25;i++){const r=i/5|0,c=i%5,a=[],j=[];
  for(const[dr,dc]of[[0,1],[1,0],[0,-1],[-1,0],[1,1],[1,-1],[-1,1],[-1,-1]]){
    if(dr&&dc&&(r+c)%2)continue;
    const r1=r+dr,c1=c+dc,r2=r1+dr,c2=c1+dc;
    if(r1<0||r1>4||c1<0||c1>4)continue;
    a.push(r1*5+c1);if(r2>=0&&r2<=4&&c2>=0&&c2<=4)j.push([r1*5+c1,r2*5+c2]);
  }
  TG_ADJ.push(a);TG_JMP.push(j);
}
// 판 b: 0 빈 점, 1 염소, 2 호랑이. turn: 1 염소 차례, 2 호랑이 차례. hand=아직 안 놓은 염소, cap=잡힌 염소
function tgNew(){const b=Array(25).fill(0);for(const i of[0,4,20,24])b[i]=2;return{b,turn:1,hand:TG_GOATS,cap:0,ply:0}}
// 수 {f:출발(-1=놓기), t:도착, x:잡힌 염소 자리(-1=없음)}. 잡는 수를 먼저(탐색 순서)
function tgMoves(S){const b=S.b,ms=[];
  if(S.turn===1){
    if(S.hand>0){for(let i=0;i<25;i++)if(!b[i])ms.push({f:-1,t:i,x:-1});return ms}
    for(let i=0;i<25;i++)if(b[i]===1)for(const j of TG_ADJ[i])if(!b[j])ms.push({f:i,t:j,x:-1});
    return ms}
  for(let i=0;i<25;i++)if(b[i]===2)for(const[o,t]of TG_JMP[i])if(b[o]===1&&!b[t])ms.push({f:i,t,x:o});
  for(let i=0;i<25;i++)if(b[i]===2)for(const j of TG_ADJ[i])if(!b[j])ms.push({f:i,t:j,x:-1});
  return ms}
function tgNext(S,m){const b=S.b.slice();
  if(m.f<0)b[m.t]=1;else{b[m.t]=b[m.f];b[m.f]=0}
  if(m.x>=0)b[m.x]=0;
  return{b,turn:3-S.turn,hand:S.hand-(m.f<0?1:0),cap:S.cap+(m.x>=0?1:0),ply:S.ply+1}}
// 끝: 'T' 호랑이 승, 'G' 염소 승, null 계속. 둘 곳이 없는 쪽이 진다. 수 제한이면 잡힌 염소 수로 판정(무승부 없음)
function tgOver(S,ms=tgMoves(S)){
  if(S.cap>=TG_WIN)return'T';
  if(!ms.length)return S.turn===2?'G':'T';
  if(S.ply>=TG_LIMIT)return tgJudge(S);
  return null}
const tgJudge=S=>S.cap>=TG_JUDGE?'T':'G';
// 같은 판(차례 포함)이 세 번 나오면 끝, 수 제한과 같은 판정
const tgKey=S=>S.b.join('')+S.turn+S.hand;
function tgRep(seen,S){const k=tgKey(S),n=(seen.get(k)||0)+1;seen.set(k,n);return n>=3?tgJudge(S):null}
// 호랑이 쪽에서 본 점수: 잡은 염소, 당장 잡힐 염소, 호랑이가 움직일 곳, 갇힌 호랑이
function tgEval(S){const b=S.b;let mob=0,stuck=0;const ex=new Set();
  for(let i=0;i<25;i++)if(b[i]===2){let m=0;
    for(const j of TG_ADJ[i])if(!b[j])m++;
    for(const[o,t]of TG_JMP[i])if(b[o]===1&&!b[t]){m++;ex.add(o)}
    mob+=m;if(!m)stuck++}
  return S.cap*120+ex.size*35+mob*4-stuck*40} // 12-07 움직임 3·갇힘 25 → 레오끼리 염소가 77% 가둬 이김(편 운). 4·40이면 49%
// 봇 실력: s 강함 / m 보통 / w 약함(얕게 + 실수). n=한 수에 볼 수 있는 판 수(폰에서 1초 안). noise=비슷한 수 중 무작위
// 12-06 '생각하는 사람'(3수 앞, 실수 4%)이 봇 평균 상대 55~70% 이기게 낮춤(전: 강함 9수 앞 → 사람 평균 33%)
// 12-07 무승부가 없어지자 생각하는 사람이 약한 봇에 77% → 약한 봇 실수 .2 → .15
const TG_LV={s:{d:3,n:5000,noise:10,err:0},m:{d:2,n:2500,noise:40,err:.1},w:{d:2,n:1350,noise:52,err:.15}};
const tgLevel=t=>({calc:'s',fox:'s',safe:'w',coward:'w'})[t]||'m';
// 미니맥스(알파베타, 반복 깊이). k=읽는 양 배율(봇끼리 빠른 판은 줄임). seen=이 판에 나온 판 수(반복 무승부를 알고 피하거나 노림)
function tgThink(S,lv,R,k=1,seen=null){
  const L=TG_LV[lv]||TG_LV.m,root=tgMoves(S);
  if(root.length<2)return root[0];
  if(R()<L.err)return root[Math.floor(R()*root.length)];
  const STOP={},cap=L.n*k;let nodes=0;
  const nm=(S,d,a,be,h)=>{
    if(++nodes>cap)throw STOP;
    const ms=tgMoves(S),o=seen&&h<4&&(seen.get(tgKey(S))||0)>=2?tgJudge(S):tgOver(S,ms); // 세 번째 같은 판 = 수 제한과 같은 판정
    if(o)return tgWinner(o)===S.turn?1e5-h:h-1e5;
    if(!d){const v=tgEval(S)+(R()-.5)*L.noise;return S.turn===2?v:-v}
    let v=-1e9;
    for(const m of ms){const x=-nm(tgNext(S,m),d-1,-be,-a,h+1);if(x>v){v=x;if(x>a){a=x;if(a>=be)break}}}
    return v};
  let best=root[0],order=root;
  for(let d=1;d<=L.d;d++){
    let bv=-1e9,bm=null;
    try{for(const m of order){const x=-nm(tgNext(S,m),d-1,-1e9,-bv,1);if(x>bv){bv=x;bm=m}}}catch(e){if(e!==STOP)throw e;if(bm)best=bm;break} // 못 다 읽어도 앞서 찾은 더 나은 수는 쓴다
    best=bm;order=[bm,...order.filter(m=>m!==bm)];
    if(Math.abs(bv)>5e4)break; // 승부가 보이면 그만 읽는다
  }
  return best}
// 봇끼리 한 판. side={1:염소 쪽, 2:호랑이 쪽} {id,type}
function tgGame(R,side,k=1){
  let S=tgNew(),o=null;const seen=new Map();
  while(!(o=tgOver(S))){S=tgNext(S,tgThink(S,side[S.turn].lv||tgLevel(side[S.turn].type),R,k,seen));o=tgRep(seen,S);if(o)break}
  return{S,o}}
const tgWinner=o=>o==='T'?2:1;
const EXPORT={TG_GOATS,TG_WIN,TG_LIMIT,TG_JUDGE,tgJudge,TG_ADJ,TG_JMP,TG_LV,tgNew,tgMoves,tgNext,tgOver,tgKey,tgRep,tgEval,tgLevel,tgThink,tgGame,tgWinner};
// CORE END

const TG_TALK={
  greedy:['전부 다 가져가 주지.','하나 더 챙겼다!','이건 계산 밖이었어.'],
  safe:['천천히, 확실하게 두겠습니다.','좋아요, 한 걸음씩.','아이고, 놓쳤네요.'],
  calc:['수는 이미 다 보입니다.','예상대로입니다.','흥미로운 수군요.'],
  bluff:['난 눈 감고도 이겨.','봤지? 이게 실력이야!','…일부러 내준 거야.'],
  loyal:['정정당당하게 두겠습니다.','한 수 얻었습니다.','좋은 수네요. 인정합니다.'],
  fox:['어디로 갈지 다 보여.','걸려들었네.','흠, 이번만 봐준다.'],
  coward:['저, 저 잘 못해요…','어? 됐다!','으앗, 안 돼…'],
};
const TG_T='<circle cx="20" cy="20" r="17" fill="#e08a2e" stroke="#2a1606" stroke-width="2"/><path d="M5.5 15l6 2.5M4.5 21.5h7M5.5 28l6-2.5M34.5 15l-6 2.5M35.5 21.5h-7M34.5 28l-6-2.5M20 5v5" stroke="#2a1606" stroke-width="2.2" stroke-linecap="round"/><circle cx="15" cy="17.5" r="2.1" fill="#2a1606"/><circle cx="25" cy="17.5" r="2.1" fill="#2a1606"/><path d="M17 24.5l3 2.4 3-2.4" stroke="#2a1606" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>';
const TG_G='<path d="M13 12C9 8 9 4 13 3M27 12c4-4 4-8 0-9" stroke="#b9ad92" stroke-width="2.6" fill="none" stroke-linecap="round"/><circle cx="20" cy="22" r="14.5" fill="#ece6d8" stroke="#6e6a60" stroke-width="1.6"/><circle cx="15.5" cy="20.5" r="1.8" fill="#2a2620"/><circle cx="24.5" cy="20.5" r="1.8" fill="#2a2620"/><path d="M18 27.5h4" stroke="#2a2620" stroke-width="1.8" stroke-linecap="round"/>';
const tgPc=v=>`<svg class="tiger-pc" viewBox="0 0 40 40" aria-hidden="true">${v===2?TG_T:TG_G}</svg>`;
const TG_LINES=(()=>{let d='';for(let k=0;k<5;k++)d+=`M.5 ${k+.5}H4.5M${k+.5} .5V4.5`;return d+'M.5 .5L4.5 4.5M4.5 .5L.5 4.5M2.5 .5L4.5 2.5L2.5 4.5L.5 2.5Z'})();
// 판 그림(SVG). inner: 판 위에 더 그릴 것(소개 그림용)
const tgBoard=(inner='',cls='')=>`<svg class="${cls}" viewBox="0 0 5 5" aria-hidden="true"><rect x=".06" y=".06" width="4.88" height="4.88" rx=".28" fill="#111015" stroke="rgba(201,164,92,.4)" stroke-width=".03"/><path d="${TG_LINES}" stroke="#c9a45c" stroke-opacity=".5" stroke-width=".035" fill="none" stroke-linecap="round"/>${Array.from({length:25},(x,i)=>`<circle cx="${i%5+.5}" cy="${(i/5|0)+.5}" r=".055" fill="#c9a45c" fill-opacity=".7"/>`).join('')}${inner}</svg>`;
// 소개 그림용: 판 위의 말과 표시
const tgAt=(i,v,o='')=>`<svg x="${i%5+.08}" y="${(i/5|0)+.08}" width=".84" height=".84" viewBox="0 0 40 40" ${o}>${v===2?TG_T:TG_G}</svg>`;
const tgDot=(i,c='#ecd29a')=>`<circle cx="${i%5+.5}" cy="${(i/5|0)+.5}" r=".13" fill="${c}"/>`;
const tgArrow=(a,b,c='#ecd29a')=>{const x1=a%5+.5,y1=(a/5|0)+.5,x2=b%5+.5,y2=(b/5|0)+.5,dx=x2-x1,dy=y2-y1,l=Math.hypot(dx,dy),ux=dx/l,uy=dy/l,ex=x2-ux*.3,ey=y2-uy*.3;
  return`<path d="M${x1+ux*.36} ${y1+uy*.36}L${ex} ${ey}" stroke="${c}" stroke-width=".07" stroke-dasharray=".12 .08"/><path d="M${ex+ux*.12} ${ey+uy*.12}l${-uy*.12-ux*.14} ${ux*.12-uy*.14}l${uy*.24} ${-ux*.24}z" fill="${c}"/>`};
const tgMini=(inner,d=0)=>`<div class="tiger-mini" style="animation-delay:${d}ms">${tgBoard(inner)}</div>`;

LS.register({
  id:'tiger',title:'호랑이와 염소',cat:'final',players:2,range:[2,2],
  desc:'네팔 전통 놀이 바그찰. 호랑이 넷과 염소 스물, 잡느냐 가두느냐.',
  sim(R,players){players=players.map(p=>({...p,type:p.type||'calc'})); // 나는 type이 없으면 calc
    const a=R()<.5,side={2:players[a?0:1],1:players[a?1:0]},{o}=tgGame(R,side,.35),w=tgWinner(o);
    const order=[side[w].id,side[3-w].id];return{order,score:{[order[0]]:1,[order[1]]:0},draw:false}}, // 12-07 무승부 없음
  goal:"호랑이는 5마리 잡기, 염소는 가두기",core:["맡을 편은 무작위예요. 염소는 20마리를 다 놓은 뒤에 움직여요.","모두 선을 따라 한 칸씩. 호랑이는 염소를 뛰어넘어 잡아요.","호랑이를 모두 가두면 염소 승. 100수 뒤 잡힌 염소가 있으면 호랑이 승."],
  ref:`<h4>움직임</h4><table><tr><td>모두</td><td>선을 따라 이웃한 빈 점으로 한 칸. 대각선은 선이 그어진 점에서만</td></tr><tr><td>염소</td><td>${TG_GOATS}마리를 다 놓기 전엔 놓기만 해요</td></tr><tr><td>호랑이 잡기</td><td>▲ ● □ → □ □ ▲<br>이웃한 염소를 한 줄로 뛰어넘어 건너편 빈 점에(한 번에 한 마리)</td></tr></table>
<p class="mu">▲ 호랑이 · ● 염소 · □ 빈 점</p>
<h4>승패</h4><table><tr><td>염소 ${TG_WIN}마리 잡힘</td><td>호랑이 승</td></tr><tr><td>호랑이가 모두 못 움직임</td><td>염소 승</td></tr><tr><td>${TG_LIMIT}수 또는 같은 판 세 번</td><td>잡힌 염소가 ${TG_JUDGE}마리라도 있으면 호랑이, 없으면 염소 승</td></tr></table>`,
  rules:`<ol><li>네팔 전통 놀이 <b>바그찰</b>이에요. 나는 호랑이 4마리 또는 염소 20마리 중 하나를 맡아요(무작위).</li>
<li>호랑이는 네 귀에서 시작해요. <b>염소가 먼저</b>, 한 번에 한 마리씩 빈 점에 놓아요. 20마리를 다 놓은 뒤에야 염소도 움직여요.</li>
<li>모두 <b>선을 따라 이웃한 빈 점</b>으로 한 칸씩 움직여요. 대각선은 선이 그어진 점에서만 가요.</li>
<li>호랑이는 이웃한 염소를 한 줄로 <b>뛰어넘어</b> 건너편 빈 점에 내려앉으며 잡아요(한 번에 한 마리).</li>
<li>염소 <b>5마리</b>를 잡으면 호랑이 승. 호랑이가 <b>모두 못 움직이게</b> 가두면 염소 승이에요(염소 차례에 염소가 움직일 곳이 없으면 호랑이 승).</li>
<li>양쪽 합쳐 <b>${TG_LIMIT}수</b>가 지나거나 같은 판이 세 번 나오면 끝나요. 그때 염소가 <b>${TG_JUDGE}마리라도</b> 잡혔으면 호랑이 승, 하나도 안 잡혔으면 염소 승이에요. 무승부는 없어요.</li>
<li>상대 실력은 성격 따라 달라요. 레오·루나는 더 멀리 읽고, 노아·코코는 가끔 실수해요.</li></ol>`,
  intro:{kick:'FINAL 01',slides:[
    {art:`<div class="tcard"><div class="kick">FINAL 01</div><div class="tt serif">호랑이와 염소</div><div class="ts">FINAL · 1:1 BOARD</div><div class="ln2"></div></div>`,line:'결승 보드, 첫 번째 게임을 소개하겠습니다.'},
    {art:`<div class="tiger-introw">${tgMini([0,4,20,24].map(i=>tgAt(i,2)).join(''))}<div class="tiger-stack">${tgPc(1)}<b>×20</b></div></div>`,
     line:'호랑이 넷은 판의 네 귀에서, 염소 스물은 판 밖에서 시작합니다.',memo:'네팔의 전통 놀이 바그찰입니다. 한 사람은 호랑이, 한 사람은 염소를 맡습니다.'},
    {art:tgMini([0,4,20,24].map(i=>tgAt(i,2)).join('')+[7,12,11].map(i=>tgAt(i,1)).join('')+tgDot(13)+tgDot(17)+tgDot(6)),
     line:'염소가 먼저, 한 마리씩 빈 점에 놓습니다. 스무 마리를 다 놓아야 염소도 움직입니다.',memo:'그동안 호랑이는 선을 따라 한 칸씩 움직입니다.'},
    {art:tgMini(tgAt(10,2)+tgAt(11,1)+tgArrow(10,12)+`<circle cx="2.5" cy="2.5" r=".3" fill="none" stroke="#ecd29a" stroke-width=".05" stroke-dasharray=".1 .07"/>`+tgAt(6,1)+tgAt(16,1)+tgAt(4,2)),
     line:'호랑이는 이웃한 염소를 한 줄로 뛰어넘어 잡습니다. 다섯 마리를 잡으면 호랑이의 승리입니다.',memo:'건너편 점이 비어 있어야 뛸 수 있습니다. 한 번에 한 마리만 잡습니다.'},
    {art:tgMini(tgAt(0,2)+tgAt(24,2)+[1,2,5,6,10,12,14,18,19,22,23].map(i=>tgAt(i,1)).join('')),
     line:'염소는 호랑이가 하나도 움직이지 못하게 가두면 승리합니다.',memo:`양쪽 합쳐 ${TG_LIMIT}수가 지나면, 염소가 한 마리라도 잡혔을 때 호랑이가 이깁니다. 무승부는 없습니다.`},
    {art:`<div class="tiger-vs"><div>${tgPc(2)}<span>호랑이</span></div><b class="serif">VS</b><div>${tgPc(1)}<span>염소</span></div></div>`,
     line:'그럼, 게임을 시작하겠습니다.',memo:'어느 쪽을 맡을지는 시작할 때 정해집니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.tiger-wrap{display:flex;flex-direction:column;gap:8px}
.tiger-info{display:flex;align-items:stretch;gap:6px}
.tiger-side{flex:1 1 0;min-width:0;display:flex;align-items:center;gap:6px;border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:4px 7px;transition:border-color .2s,box-shadow .2s}
.tiger-side.tiger-turn{border-color:var(--gold2);box-shadow:0 0 0 1px rgba(236,210,154,.25),0 0 14px -4px rgba(236,210,154,.5)}
.tiger-side .tiger-pc{width:24px;height:24px;flex:none}
.tiger-side div{min-width:0;line-height:1.2}
.tiger-side b{display:block;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tiger-side small{display:block;font-size:11px;color:var(--mu);white-space:nowrap}
.tiger-mid{flex:none;text-align:center;font-size:11px;color:var(--mu);line-height:1.25;display:grid;align-content:center;min-width:58px}
.tiger-mid b{color:var(--gold2);font-size:15px}
.tiger-mid b.tiger-hot{color:var(--red)}
.tiger-bd{position:relative;width:100%;max-width:calc(100vh - 330px);max-width:calc(100dvh - 330px);aspect-ratio:1;margin:0 auto}
.tiger-bd>svg{position:absolute;inset:0;width:100%;height:100%}
.tiger-pt{position:absolute;width:20%;height:20%;border:0;background:none;padding:0;display:grid;place-items:center;border-radius:50%;-webkit-tap-highlight-color:transparent}
.tiger-pt .tiger-pc{width:72%;height:72%;transition:transform .15s;filter:drop-shadow(0 2px 3px rgba(0,0,0,.6))}
.tiger-pt.tiger-mv .tiger-pc{filter:drop-shadow(0 0 5px rgba(236,210,154,.55))}
.tiger-pt.tiger-sel .tiger-pc{transform:scale(1.12);filter:drop-shadow(0 0 7px #ecd29a) drop-shadow(0 0 2px #ecd29a)}
.tiger-pt.tiger-can::after{content:"";width:22%;height:22%;border-radius:50%;background:var(--gold2);box-shadow:0 0 10px var(--gold2);animation:fin .25s}
.tiger-place .tiger-pt.tiger-can::after{width:16%;height:16%;background:none;border:2px solid rgba(236,210,154,.6);box-shadow:none}
.tiger-pt.tiger-last .tiger-pc{animation:tiger-pop .35s}
.tiger-pt.tiger-last::before{content:"";position:absolute;inset:9%;border-radius:50%;border:2px solid rgba(236,210,154,.75)}
.tiger-pt.tiger-from::after{content:"";width:30%;height:30%;border-radius:50%;border:2px dashed rgba(236,210,154,.55)}
.tiger-pt.tiger-x::after{content:"✕";color:var(--red);font-weight:900;font-size:22px;text-shadow:0 0 8px #000;animation:fin .3s}
@keyframes tiger-pop{0%{transform:scale(.6)}70%{transform:scale(1.12)}100%{transform:scale(1)}}
.tiger-mini{width:min(240px,64vw);aspect-ratio:1;animation:fin .5s backwards}.tiger-mini svg{width:100%;height:100%}
.tiger-introw{display:flex;align-items:center;gap:14px}.tiger-introw .tiger-mini{width:180px;height:180px}
.tiger-stack{display:grid;justify-items:center;gap:4px}.tiger-stack .tiger-pc{width:44px;height:44px}.tiger-stack b{color:var(--gold2);font-size:18px}
.tiger-vs{display:flex;align-items:center;gap:22px}.tiger-vs div{display:grid;justify-items:center;gap:6px;font-size:13px;color:var(--mu);font-weight:700}
.tiger-vs .tiger-pc{width:72px;height:72px;animation:fin .5s backwards}.tiger-vs b{font-size:24px;color:var(--gold)}
@media (max-height:700px){.tiger-wrap{gap:6px}.tiger-side .tiger-pc{width:20px;height:20px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    const PL=ctx.players,me=PL.find(p=>p.me)||PL[0],op=PL.find(p=>p!==me),lv=op.lv||tgLevel(op.type),line=(k)=>(TG_TALK[op.type]||TG_TALK.calc)[k];
    // 역할: 심판 값(자리 0의 역할, 온라인이면 방장 기기가 정함) → 내 역할. 수는 [f,t,x]로 주고받고 지금 둘 수 있는 수인지 검사
    const c0=await ctx.act(null,'c',()=>ctx.R()<.5?2:1,{ok:v=>v===1||v===2}),mine=me===PL[0]?c0:3-c0,role=r=>r===2?'호랑이':'염소',who=r=>r===mine?me:op;
    const same=(m,v)=>m.f===v[0]&&m.t===v[1]&&m.x===v[2];
    const ask=(pid,f)=>ctx.act(pid,'m'+S.ply,async()=>{const m=await f();return[m.f,m.t,m.x]},{ok:v=>Array.isArray(v)&&v.length===3&&tgMoves(S).some(m=>same(m,v))}).then(v=>tgMoves(S).find(m=>same(m,v)));
    let S=tgNew(),last=null,sel=-1,mv=new Set(),can=new Set(),o=null,myN=0;const seen=new Map();
    ctx.body.innerHTML=`<div class="tiger-wrap"><div class="tiger-info"></div><div class="tiger-bd">${tgBoard()}<div class="tiger-pts"></div></div></div>`;
    const wrap=ctx.body.firstChild,info=wrap.querySelector('.tiger-info'),pts=wrap.querySelector('.tiger-pts');
    wrap.appendChild(ctx.talk);
    // 대사는 앞 줄을 읽을 시간(0.9초 + 글자당 0.04초)을 두고, 봇은 차례 띠에 '생각 중…'을 띄운 채 0.7~2초(계산 시간 포함) 뒤에 둔다
    let sayT=0,tip=0;
    const say=async(id,t)=>{const w=sayT-Date.now();if(w>0)await ctx.wait(w);ctx.say(id,t);sayT=Date.now()+900+40*t.length};
    const think=async f=>{const w=ctx.think(op.id);await ctx.wait(30);const m=f();await w;return m};
    const side=(r)=>{const p=who(r);return`<div class="tiger-side${S.turn===r&&!o?' tiger-turn':''}">${tgPc(r)}<div><b>${esc(p.name)}</b><small>${role(r)}</small></div></div>`};
    const draw=()=>{
      info.innerHTML=side(mine)+`<div class="tiger-mid"><span>잡힌 염소</span><span><b class="${S.cap>=3?'tiger-hot':''}">${S.cap}</b>/${TG_WIN}</span>${S.hand?`<span>놓을 염소 ${S.hand}</span>`:''}</div>`+side(3-mine);
      pts.innerHTML=S.b.map((v,i)=>{let c='tiger-pt';
        if(last&&last.t===i)c+=' tiger-last';else if(last&&last.f===i&&!v)c+=' tiger-from';else if(last&&last.x===i&&!v)c+=' tiger-x';
        if(i===sel)c+=' tiger-sel';else if(can.has(i))c+=' tiger-can';else if(mv.has(i))c+=' tiger-mv';
        return`<button class="${c}" data-p="${i}" style="left:${i%5*20}%;top:${(i/5|0)*20}%" aria-label="${(i/5|0)+1}행 ${i%5+1}열 ${v?role(v):'빈 점'}">${v?tgPc(v):''}</button>`}).join('');
      ctx.pill(S.hand?`놓기 ${TG_GOATS-S.hand}/${TG_GOATS}`:`${S.ply}/${TG_LIMIT}수`);
    };
    const myMove=()=>ctx.input(res=>{
      const ms=tgMoves(S),froms=new Set(ms.filter(m=>m.f>=0).map(m=>m.f));
      const show=()=>{can=new Set(ms.filter(m=>m.f===sel).map(m=>m.t));mv=sel<0?froms:new Set();pts.classList.toggle('tiger-place',S.hand>0&&mine===1);draw()};
      sel=-1;show();
      ctx.hint(mine===1&&S.hand?'빈 점을 눌러 염소를 놓으세요.':mine===1?'움직일 염소를 누르고, 갈 곳을 누르세요.':'호랑이를 누르고 갈 곳을 누르세요. 염소를 뛰어넘으면 잡아요.');
      pts.onclick=e=>{const t=e.target.closest('[data-p]');if(!t)return;const p=+t.dataset.p;if(!(p>=0&&p<25))return;
        const m=ms.find(m=>m.f===sel&&m.t===p);
        if(m){pts.onclick=null;sel=-1;can=new Set();mv=new Set();res(m);return}
        sel=froms.has(p)&&sel!==p?p:-1;show()};
    });
    draw();
    ctx.card({kick:'FINAL 01',big:'호랑이와 염소',sm:`당신은 ${role(mine)} · ${jo(op.name,'은','는')} ${role(3-mine)}`});
    await ctx.wait(1900);
    await say(null,`당신은 ${role(mine)}, ${jo(op.name,'은','는')} ${role(3-mine)}입니다. 염소가 먼저 둡니다.`);
    await say(op.id,line(0));
    while(!o){
      let m;
      if(S.turn===mine){
        // 첫 차례 한 번: 무엇을 누를지 판 옆 대화로(폰에선 아래 안내 줄이 숨겨짐)
        if(!tip++&&!ctx.auto)await say(null,mine===1?'금색 동그라미 빈 점을 눌러 염소를 놓으십시오.':'빛나는 호랑이를 누르고, 갈 곳을 누르십시오.');
        m=await ask(me.id,async()=>{if(ctx.auto){await ctx.wait(150);return tgThink(S,tgLevel(me.type),ctx.R,1,seen)}return myMove()}); // 관전: 내 자리 봇도 제 성격대로(12-18 점검 17번)
        myN++;
      }else{
        ctx.hint('');can=new Set();mv=new Set();draw();
        m=await ask(op.id,()=>think(()=>tgThink(S,lv,ctx.R,1,seen)));
        if(m.f>=0){sel=m.f;draw();await ctx.wait(350);sel=-1}
      }
      ctx.hint('');
      const before=S;S=tgNext(S,m);last=m;draw();
      o=tgOver(S)||tgRep(seen,S);
      if(m.x>=0){
        if(!o)ctx.flash('염소 잡힘!',mine===2?'good':'bad',`${S.cap}/${TG_WIN}마리`); // 끝나는 수면 아래 승패 알림 하나만
        await say(null,`호랑이가 염소를 잡았습니다. ${S.cap}마리째입니다.`);
        if(!o&&op.type!=='human'&&TK(1,S.ply)()<.6)await say(op.id,line(mine===2?2:1));
      }
      if(before.hand===1&&!S.hand&&!o){await say(null,'염소를 모두 놓았습니다. 이제 염소도 움직입니다.');await say(null,`${TG_LIMIT}수가 지나면, 잡힌 염소가 있을 때 호랑이가 이깁니다.`)}
      if(!o&&S.ply===TG_LIMIT-10)await say(null,`10수 남았습니다. 이대로 끝나면 ${S.cap>=TG_JUDGE?'호랑이':'염소'}의 승리입니다.`);
      await ctx.wait(200);
    }
    // 끝난 까닭: 다섯 마리 · 갇힘 · 수 제한(또는 같은 판 세 번)이면 잡힌 염소 수로 판정
    const w=tgWinner(o),win=w===mine,five=S.cap>=TG_WIN,trap=!five&&!tgMoves(S).length;
    const how=five?'염소 다섯 마리 잡힘':trap?(w===1?'호랑이 포위':'염소가 움직일 곳 없음'):`${S.ply>=TG_LIMIT?'수 제한':'같은 판 세 번'} · 잡힌 염소 ${S.cap}`;
    sel=-1;can=new Set();mv=new Set();draw();ctx.turn(null,`${who(w).name} 승리`);
    ctx.flash(win?'승리':'패배',win?'good':'bad',how);
    await say(null,five?'염소 다섯 마리가 잡혔습니다. 호랑이의 승리입니다.':trap?(w===1?'호랑이가 더는 움직일 수 없습니다. 염소의 승리입니다.':'염소가 더는 움직일 수 없습니다. 호랑이의 승리입니다.'):
      `${S.ply>=TG_LIMIT?TG_LIMIT+'수가 지났습니다':'같은 판이 세 번 나왔습니다'}. ${w===2?`잡힌 염소 ${S.cap}마리, 호랑이의 승리입니다.`:'잡힌 염소가 없어 염소의 승리입니다.'}`);
    await say(op.id,line(win?2:1));
    ctx.card({kick:'FINAL 01',big:win?'승리':'패배',sm:`${who(w).name}(${role(w)}) 승리`});
    await ctx.wait(1900);
    if(!ctx.auto)await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()});
    ctx.bar.innerHTML='';
    const order=win?[me.id,op.id]:[op.id,me.id];
    ctx.done({order,score:{[order[0]]:1,[order[1]]:0},unit:'승',draw:false,
      mine:[['내 역할',role(mine)],['잡힌 염소',`${S.cap}/${TG_WIN}`],['내가 둔 수',myN+'수'],['결과',win?'승리':'패배']]});
  }
});
})();
