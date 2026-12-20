(()=>{
// CORE START — 흑백 뒤집기(전통 리버시, 6×6) 규칙. sim/reversi.test.js가 이 구간을 읽는다
// 칸 번호 i = 줄*6 + 칸(0~35). 판 b: 0 빈 칸, 1 검은 돌(먼저 둠), 2 흰 돌
const RV_N=6,RV_SZ=36;
const RV_DIR=[[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
// 칸마다 8방향으로 뻗은 칸 목록(두 칸 이상만: 끼우려면 상대 돌 하나 + 내 돌 하나가 필요)
const RV_RAYS=Array.from({length:RV_SZ},(_,i)=>RV_DIR.map(([dr,dc])=>{const ray=[];for(let y=(i/RV_N|0)+dr,x=i%RV_N+dc;y>=0&&y<RV_N&&x>=0&&x<RV_N;y+=dr,x+=dc)ray.push(y*RV_N+x);return ray}).filter(r=>r.length>1));
// 자리 점수(봇용): 모서리는 아주 좋고, 모서리 옆 칸은 모서리를 내주기 쉬워 나쁘다(그 모서리가 비어 있을 때만)
const RV_Q=[[100,-25,10],[-25,-50,-2],[10,-2,1]];
const RV_W=Array.from({length:RV_SZ},(_,i)=>{const r=i/RV_N|0,c=i%RV_N;return RV_Q[Math.min(r,5-r)][Math.min(c,5-c)]});
const RV_CORNER=[0,5,30,35],RV_NEAR={0:[1,6,7],5:[4,10,11],30:[24,25,31],35:[28,29,34]};
const RV_ORDER=Array.from({length:RV_SZ},(_,i)=>i).sort((a,b)=>RV_W[b]-RV_W[a]); // 좋은 자리부터 읽으면 가지치기가 잘 된다
// 가운데 네 칸에 엇갈려 시작: 왼쪽 위·오른쪽 아래 흰 돌, 나머지 둘 검은 돌. 검은 돌이 먼저
function rvNew(){const b=Array(RV_SZ).fill(0);b[14]=b[21]=2;b[15]=b[20]=1;return{b,turn:1,ply:0,over:false,pass:[0,0,0],log:[],cnt:[[2,2]]}}
// p가 i에 두면 뒤집히는 상대 돌(없으면 둘 수 없는 칸)
function rvFlips(b,p,i){const f=[];if(b[i])return f;const q=3-p;
  for(const ray of RV_RAYS[i]){let k=0;while(k<ray.length&&b[ray[k]]===q)k++;if(k&&k<ray.length&&b[ray[k]]===p)for(let j=0;j<k;j++)f.push(ray[j])}
  return f}
function rvOk(b,p,i){if(b[i])return false;const q=3-p;
  for(const ray of RV_RAYS[i]){let k=0;while(k<ray.length&&b[ray[k]]===q)k++;if(k&&k<ray.length&&b[ray[k]]===p)return true}
  return false}
function rvMoves(b,p){const ms=[];for(let i=0;i<RV_SZ;i++)if(rvOk(b,p,i))ms.push(i);return ms}
function rvCan(b,p){for(let i=0;i<RV_SZ;i++)if(rvOk(b,p,i))return true;return false}
const rvCount=b=>{const c=[0,0,0];for(const v of b)c[v]++;return c};
const rvPut=(b,p,i)=>{const nb=b.slice(),f=rvFlips(b,p,i);nb[i]=p;for(const j of f)nb[j]=p;return nb};
// 한 수 두기. 다음 사람이 둘 곳이 없으면 넘기고(pass=넘긴 쪽), 둘 다 없으면 끝
function rvPlay(S,i){
  if(S.over||!Number.isInteger(i)||i<0||i>=RV_SZ)return null;
  const p=S.turn,f=rvFlips(S.b,p,i);if(!f.length)return null;
  S.b[i]=p;for(const j of f)S.b[j]=p;S.ply++;S.log.push(i);
  const c=rvCount(S.b),q=3-p;S.cnt.push([c[1],c[2]]);let pass=0;
  if(rvCan(S.b,q))S.turn=q;else if(rvCan(S.b,p)){pass=q;S.pass[q]++}else S.over=true;
  return{i,p,f,pass,over:S.over}}
// 이긴 쪽 돌 색(1·2), 같으면 0
const rvWinner=S=>{const c=rvCount(S.b);return c[1]>c[2]?1:c[2]>c[1]?2:0};
// p 쪽에서 본 판 점수: 자리 + 둘 곳 수(봇용)
function rvEval(b,p){const q=3-p;let v=0,mp=0,mq=0;
  for(let i=0;i<RV_SZ;i++){if(b[i])v+=b[i]===p?RV_W[i]:-RV_W[i];else{if(rvOk(b,p,i))mp++;if(rvOk(b,q,i))mq++}}
  for(const c of RV_CORNER)if(b[c])for(const j of RV_NEAR[c])if(b[j]&&RV_W[j]<0)v+=b[j]===p?-RV_W[j]:RV_W[j];
  return v+6*(mp-mq)}
// 끝난 판: 돌 차이(크게). 빨리 이길수록·늦게 질수록 조금 낫게는 안 둔다(돌 수가 곧 점수)
const rvFinal=(b,p)=>{const c=rvCount(b);return(c[p]-c[3-p])*1000};
// 미니맥스(알파베타). 둘 곳이 없으면 넘김(깊이는 그대로)
function rvNega(b,p,d,a,be){
  const ms=[];for(const i of RV_ORDER)if(rvOk(b,p,i))ms.push(i);
  if(!ms.length){if(!rvCan(b,3-p))return rvFinal(b,p);return-rvNega(b,3-p,d,-be,-a)}
  if(d<=0)return rvEval(b,p);
  let best=-1e9;
  for(const i of ms){const v=-rvNega(rvPut(b,p,i),3-p,d-1,-be,-a);if(v>best){best=v;if(v>a){a=v;if(a>=be)break}}}
  return best}
// 봇 실력: d 몇 수 앞, end 빈 칸이 이만큼 남으면 끝까지 읽음, tol 가장 좋은 수와 이만큼 차이 안이면 무작위, err 아무 데나 둘 확률
const RV_LV={s:{d:3,end:8,tol:10,err:.03},m:{d:2,end:6,tol:16,err:.06},w:{d:2,end:4,tol:25,err:.1}};
const rvLevel=t=>({calc:'s',fox:'s',safe:'w',coward:'w'})[t]||'m';
function rvThink(S,lv,R){
  const L=RV_LV[lv]||RV_LV.m,b=S.b,p=S.turn,root=shuffle(rvMoves(b,p),R);
  if(root.length<2)return root[0];
  if(R()<L.err)return root[0];
  // 끝까지 읽을 땐 값이 돌 차이×1000이라 tol 안 = 돌 차이가 같은 수만(끝내기는 정확히)
  const e=b.filter(x=>!x).length,d=e<=L.end?e:L.d,tol=L.tol,vs=[];let a=-1e9;
  for(const i of root){const v=-rvNega(rvPut(b,p,i),3-p,d-1,-1e9,-(a-tol-1));vs.push([i,v]);if(v>a)a=v}
  const ok=vs.filter(x=>x[1]>=a-tol);return ok[Math.floor(R()*ok.length)][0]}
// 봇끼리 한 판. side={1:검은 돌(먼저), 2:흰 돌} {id,type}
function rvGame(R,side){const S=rvNew();while(!S.over)rvPlay(S,rvThink(S,side[S.turn].lv||rvLevel(side[S.turn].type||'calc'),R));return S}
// 판 기록(결과 화면 '정답·숨은 수' 칸): 끝 판 글자 격자 + 4수마다 돌 수(320폭에서 안 꺾이게 줄당 2개 — 3개면 32자라 꺾임). nm={1:검은 돌 이름, 2:흰 돌 이름}
function rvReview(S,nm){const c=rvCount(S.b),L=[`● ${nm[1]}(먼저) · ○ ${nm[2]}`,`끝 판 ● ${c[1]} : ○ ${c[2]}${c[0]?` · 빈 칸 ${c[0]}`:''}`,'   a b c d e f'];
  for(let r=0;r<RV_N;r++)L.push(` ${r+1} `+S.b.slice(r*RV_N,r*RV_N+RV_N).map(v=>'·●○'[v]).join(' '));
  const n=S.cnt.length-1,ks=[];for(let k=4;k<=n;k+=4)ks.push(k);if(n%4)ks.push(n);
  L.push('돌 수 변화(● : ○)');for(let j=0;j<ks.length;j+=2)L.push(ks.slice(j,j+2).map(k=>`${k}수 ${S.cnt[k][0]}:${S.cnt[k][1]}`).join(' · '));
  L.push(`넘김 ● ${S.pass[1]}번 · ○ ${S.pass[2]}번`);return L}
// 끝 순위에서 무작위로 가른 동점 묶음 — 돌림판용(12-19). 비기면 순서를 무작위로 정하므로 두 사람이 한 묶음
const rvTie=(o,draw)=>draw?[{ids:o.slice()}]:[];
const EXPORT={rvTie,RV_N,RV_SZ,RV_W,RV_CORNER,RV_LV,rvNew,rvFlips,rvOk,rvMoves,rvCan,rvCount,rvPut,rvPlay,rvWinner,rvEval,rvNega,rvLevel,rvThink,rvGame,rvReview};
// CORE END

const RV_TALK={
  greedy:{hi:'판 위 돌은 전부 내 색으로.',big:'한꺼번에 와르르!',pass:'둘 데가 없지? 내 차례!',win:'판이 온통 내 색이네.',lose:'다음엔 다 뒤집는다.'},
  safe:{hi:'한 칸씩 차근차근 두겠습니다.',big:'이만큼이나 뒤집혔네요.',pass:'그럼 제가 이어서 둘게요.',win:'차근차근 둔 보람이 있네요.',lose:'조금 늦었네요.'},
  calc:{hi:'수는 끝까지 세어 두었습니다.',big:'계산대로 뒤집힙니다.',pass:'둘 곳이 없군요. 예상대로입니다.',win:'예상한 돌 수 그대로입니다.',lose:'…계산에 없던 수군요.'},
  bluff:{hi:'뒤집기? 감으로 하는 거야.',big:'봐, 감이 맞지?',pass:'어라, 둘 데가 없네?',win:'감이 이렇게 무섭다니까.',lose:'오늘은 감이 좀 쉬네.'},
  loyal:{hi:'정정당당하게 두겠습니다.',big:'죄송합니다, 많이 뒤집었네요.',pass:'제가 이어서 두겠습니다.',win:'좋은 승부였습니다.',lose:'졌습니다. 깔끔했어요.'},
  fox:{hi:'판은 한순간에 뒤집혀.',big:'이 줄, 노리던 거야.',pass:'어디에도 못 두지?',win:'처음부터 다 보였어.',lose:'이번엔 내가 뒤집혔네.'},
  coward:{hi:'저, 저는 조심조심 둘게요…',big:'어, 이렇게 많이요?',pass:'제, 제가 또 둬요?',win:'제, 제가 이겼어요?',lose:'역시 무서웠어요…'},
};
const RV_LVN={s:'강함',m:'보통',w:'약함'};
const rvSt=v=>v?`<span class="reversi-st ${v===1?'reversi-b':'reversi-w'}"></span>`:'';
// 소개용 작은 판(누를 수 없음). cls={칸:클래스}
const rvMini=(b,cls={})=>`<div class="reversi-bd reversi-sm">${b.map((v,i)=>`<div class="reversi-c${cls[i]?' '+cls[i]:''}">${rvSt(v)}</div>`).join('')}</div>`;
const rvBoard=(set1,set2)=>{const b=Array(36).fill(0);set1.forEach(i=>b[i]=1);set2.forEach(i=>b[i]=2);return b};

LS.register({
  id:'reversi',title:'흑백 뒤집기',cat:'final',players:2,range:[2,2],
  desc:'상대 돌을 내 돌 사이에 끼워 뒤집는 전통 놀이(리버시). 6×6 판, 돌이 많은 쪽 승.',
  sim(R,players){players=players.map(p=>({...p,type:p.type||'calc'})); // 나는 type이 없으면 calc
    const a=R()<.5,side={1:players[a?0:1],2:players[a?1:0]},S=rvGame(R,side),w=rvWinner(S),f=w||(R()<.5?1:2),c=rvCount(S.b); // 무승부면 순서는 무작위
    const o=[side[f].id,side[3-f].id];return{order:o,tie:rvTie(o,!w),score:{[side[1].id]:c[1],[side[2].id]:c[2]},draw:!w}},
  goal:"끝날 때 내 돌을 더 많이",core:["내 돌 두 개 사이에 상대 돌을 끼우면 모두 뒤집어요.","상대 돌을 하나라도 뒤집는 칸에만 둘 수 있어요.","둘 곳이 없으면 넘기고, 둘 다 못 두면 끝나요."],
  ref:`<h4>뒤집기</h4><p>● ○ ○ □ → □에 ● → ● ● ● ●</p><p class="mu">● 내 돌 · ○ 상대 돌(실제 색과 상관없이) · □ 빈 칸</p>
<ul><li>가로·세로·대각선 모두 돼요. 여러 줄이 한꺼번에 뒤집히기도 해요.</li><li>상대 돌을 하나라도 뒤집는 칸(금색 점)에만 둘 수 있어요.</li><li>둘 곳이 없으면 넘기고, 둘 다 둘 곳이 없으면 끝나요.</li><li>${RV_N}×${RV_N} 판, 검은 돌이 먼저. 끝날 때 돌이 많은 쪽이 이기고, 같으면 무승부예요.</li></ul>`,
  rules:`<ol><li>6×6 판 가운데 네 칸에 검은 돌·흰 돌을 두 개씩 <b>엇갈려</b> 놓고 시작해요. <b>검은 돌이 먼저</b> 두고, 누가 검은 돌일지는 무작위예요.</li>
<li>빈 칸에 내 돌을 놓아, 그 돌과 이미 있는 내 돌 사이에 <b>한 줄로 끼인 상대 돌</b>을 모두 내 색으로 뒤집어요. 가로·세로·대각선 모두 되고, 여러 줄을 한꺼번에 뒤집기도 해요.</li>
<li>상대 돌을 <b>하나라도 뒤집는 칸</b>에만 둘 수 있어요. 둘 수 있는 칸에는 금색 점이 보여요.</li>
<li>둘 곳이 없으면 차례를 <b>넘겨요</b>. 둘 곳이 있으면 꼭 둬야 해요.</li>
<li>둘 다 둘 곳이 없으면(판이 다 차도) 끝나요. <b>돌이 많은 쪽</b>이 이기고, 같으면 무승부예요.</li>
<li>상대 실력은 성격 따라 달라요. 레오·루나는 강함, 노아·코코는 약함, 나머지는 보통이에요.</li></ol>`,
  intro:{kick:'FINAL 08',slides:[
    {art:`<div class="tcard"><div class="kick">FINAL 08</div><div class="tt serif">흑백 뒤집기</div><div class="ts">FINAL · 1:1 BOARD</div><div class="ln2"></div></div>`,line:'결승 보드, 흑백 뒤집기를 소개하겠습니다.'},
    {art:rvMini(rvBoard([15,20],[14,21])),
     line:'가로세로 여섯 칸 판. 가운데 네 칸에 검은 돌과 흰 돌을 엇갈려 놓고 시작합니다.',memo:'검은 돌이 먼저 둡니다. 누가 검은 돌일지는 무작위입니다.'},
    {art:rvMini(rvBoard([12,13,14,15,18,24,20],[21,9,27]),{12:'reversi-last',13:'reversi-hot',14:'reversi-hot',18:'reversi-hot'}),
     line:'빈 칸에 돌을 놓아, 내 돌 사이에 한 줄로 끼인 상대 돌을 모두 뒤집습니다.',memo:'가로·세로·대각선 모두 됩니다. 여러 줄을 한꺼번에 뒤집기도 합니다.'},
    {art:rvMini(rvBoard([15,20],[14,21]),{8:'reversi-can',13:'reversi-can',22:'reversi-can',27:'reversi-can'}),
     line:'상대 돌을 하나라도 뒤집는 칸에만 둘 수 있습니다.',memo:'둘 수 있는 칸에는 금색 점이 보입니다.'},
    {art:`<div class="tlw"><div class="tl"><span>둘 곳 없음</span>›<span>차례 넘김</span></div><div class="tlb">둘 다 못 두면 끝 · 돌이 많은 쪽 승</div></div>`,
     line:'둘 곳이 없으면 차례를 넘깁니다. 둘 다 둘 곳이 없으면 끝납니다.',memo:'끝날 때 돌이 많은 쪽이 이깁니다. 같으면 무승부입니다.'},
    {art:`<div class="reversi-vs"><div>${rvSt(1)}<span>검은 돌 · 먼저</span></div><b class="serif">VS</b><div>${rvSt(2)}<span>흰 돌</span></div></div>`,
     line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`
.reversi-wrap{display:flex;flex-direction:column;gap:8px}
.reversi-info{display:flex;align-items:stretch;gap:6px}
.reversi-side{flex:1 1 0;min-width:0;display:flex;align-items:center;gap:6px;border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:4px 7px;transition:border-color .2s,box-shadow .2s}
.reversi-side.reversi-turn{border-color:var(--gold2);box-shadow:0 0 0 1px rgba(236,210,154,.25),0 0 14px -4px rgba(236,210,154,.5)}
.reversi-side .reversi-st{width:22px;height:22px;flex:none}
.reversi-side div{min-width:0;line-height:1.2}
.reversi-side b{display:block;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.reversi-side .reversi-lv{font-style:normal;font-weight:600;font-size:10.5px;color:var(--mu);margin-left:5px}
.reversi-side small{display:block;font-size:11px;color:var(--mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.reversi-mid{flex:none;display:grid;place-items:center;text-align:center;min-width:40px;line-height:1.1}
.reversi-mid b{font-size:18px;color:var(--gold2);font-weight:900}.reversi-mid small{font-size:11px;color:var(--mu)}
.reversi-st{display:block;border-radius:50%;box-shadow:0 2px 4px rgba(0,0,0,.6)}
.reversi-b{background:radial-gradient(circle at 35% 30%,#5d5a66,#1f1e25 60%,#0c0b10);border:1px solid #000}
.reversi-w{background:radial-gradient(circle at 35% 30%,#fff,#e6dfcf 60%,#b3a993);border:1px solid #8f8572}
.reversi-bd{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:2px;padding:5px;width:100%;max-width:min(340px,calc(100vh - 330px));max-width:min(340px,calc(100dvh - 330px));aspect-ratio:1;margin:0 auto;border-radius:12px;background:#0b0a0d;border:1px solid rgba(201,164,92,.45);box-shadow:0 12px 30px -12px #000}
.reversi-c{position:relative;display:grid;place-items:center;min-width:0;min-height:0;border:0;padding:0;border-radius:4px;background:radial-gradient(ellipse at 50% 40%,#1d5a43,#12402f);box-shadow:inset 0 0 0 1px rgba(0,0,0,.35);-webkit-tap-highlight-color:transparent;font:inherit;color:inherit}
button.reversi-c:disabled{cursor:default}
.reversi-c .reversi-st{width:80%;height:80%}
.reversi-can::after{content:"";width:24%;height:24%;border-radius:50%;background:var(--gold2);box-shadow:0 0 8px var(--gold2);animation:fin .25s}
button.reversi-can{cursor:pointer}button.reversi-can:active{background:#2a6e55}
.reversi-last::before{content:"";position:absolute;inset:8%;border-radius:50%;border:2px solid rgba(236,210,154,.85);z-index:1;pointer-events:none}
.reversi-hot{box-shadow:inset 0 0 0 2px var(--gold2)}
.reversi-new{animation:reversi-pop .3s}
.reversi-flip{animation:reversi-flip .42s backwards}
@keyframes reversi-pop{0%{transform:scale(.5)}70%{transform:scale(1.1)}100%{transform:scale(1)}}
@keyframes reversi-flip{0%{transform:scaleX(1);filter:invert(.9)}49%{transform:scaleX(.08);filter:invert(.9)}51%{transform:scaleX(.08);filter:none}100%{transform:scaleX(1)}}
.reversi-sm{width:min(210px,58vw);max-width:none;gap:1.5px;padding:4px;border-radius:9px;animation:fin .5s backwards}
.reversi-sm .reversi-c{border-radius:3px}
.reversi-vs{display:flex;align-items:center;gap:22px}.reversi-vs div{display:grid;justify-items:center;gap:8px;font-size:13px;color:var(--mu);font-weight:700}
.reversi-vs .reversi-st{width:64px;height:64px;animation:fin .5s backwards}.reversi-vs b{font-size:24px;color:var(--gold)}
@media (max-height:700px){.reversi-wrap{gap:6px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    const PL=ctx.players,me=PL.find(p=>p.me)||PL[0],op=PL.find(p=>p!==me),lv=op.lv||rvLevel(op.type),T=RV_TALK[op.type]||RV_TALK.calc;
    // 돌 색: 심판 값(자리 0의 색, 온라인이면 방장 기기가 정함) → 내 색
    const c0=await ctx.act(null,'c',()=>ctx.R()<.5?1:2,{ok:v=>v===1||v===2}),mine=me===PL[0]?c0:3-c0,who=p=>p===mine?me:op,S=rvNew();
    const ask=(pid,f)=>ctx.act(pid,'m'+S.ply,f,{ok:v=>rvMoves(S.b,S.turn).includes(v)});
    let last=-1,sayT=0,tip=0,spoke=-9,myFlips=0,passTalk=0;
    // 대사는 앞 줄을 읽을 시간(0.9초 + 글자당 0.04초)을 두고, 봇은 차례 띠에 '생각 중…'을 띄운 채 0.7~2초(계산 시간 포함) 뒤에 둔다
    const say=async(id,t)=>{const w=sayT-Date.now();if(w>0)await ctx.wait(w);ctx.say(id,t);sayT=Date.now()+900+40*t.length};
    const think=async f=>{const w=ctx.think(op.id);await ctx.wait(30);const m=f();await w;return m};
    const subj=p=>p===mine?'당신이':jo(op.name,'이','가');
    ctx.body.innerHTML=`<div class="reversi-wrap"><div class="reversi-info"></div><div class="reversi-bd"></div></div>`;
    const wrap=ctx.body.firstChild,info=wrap.querySelector('.reversi-info'),bd=wrap.querySelector('.reversi-bd');
    wrap.appendChild(ctx.talk);
    const side=p=>{const c=rvCount(S.b);return`<div class="reversi-side${S.turn===p&&!S.over?' reversi-turn':''}">${rvSt(p)}<div><b>${esc(who(p).name)}${p===mine||op.type==='human'?'':`<i class="reversi-lv">${RV_LVN[lv]}</i>`}</b><small>${p===1?'검은 돌':'흰 돌'} ${c[p]}개</small></div></div>`};
    const lab=(i,v,can)=>`${'abcdef'[i%6]}${(i/6|0)+1} ${v?v===mine?'내 돌':'상대 돌':can?'둘 수 있는 빈 칸':'빈 칸'}`;
    // o.can=둘 수 있는 칸(내 차례), o.put=방금 놓은 칸, o.f=뒤집힌 칸(차례대로 뒤집힘)
    const draw=(o={})=>{const can=o.can||new Set();
      info.innerHTML=side(mine)+`<div class="reversi-mid"><b>${S.ply}</b><small>수</small></div>`+side(3-mine);
      bd.innerHTML=S.b.map((v,i)=>{const k=o.f?o.f.indexOf(i):-1;
        const st=v?`<span class="reversi-st ${v===1?'reversi-b':'reversi-w'}${i===o.put?' reversi-new':''}${k>=0?' reversi-flip':''}"${k>=0?` style="animation-delay:${k*70}ms"`:''}></span>`:'';
        return`<button class="reversi-c${can.has(i)?' reversi-can':''}${i===last?' reversi-last':''}"${can.has(i)?'':' disabled'} data-i="${i}" aria-label="${lab(i,v,can.has(i))}">${st}</button>`}).join('');
      ctx.pill(S.over?'끝':`${S.ply}수 · ${S.turn===mine?'내 차례':op.name+' 차례'}`)};
    const myMove=()=>ctx.input(res=>{
      const ms=new Set(rvMoves(S.b,mine));draw({can:ms});ctx.hint('금색 점이 있는 칸을 누르세요.');
      bd.onclick=e=>{const t=e.target.closest('button.reversi-c');if(!t||t.disabled)return;const i=+t.dataset.i;
        if(!Number.isInteger(i)||!ms.has(i))return;bd.onclick=null;ctx.hint('');res(i)}});
    draw();
    ctx.card({kick:'FINAL 08',big:'흑백 뒤집기',sm:`${subj(1)} 검은 돌 · 먼저 둡니다`});
    await ctx.wait(1900);
    await say(null,`${subj(1)} 검은 돌로 먼저 둡니다.${mine===1&&!ctx.auto?' 금색 점이 있는 칸을 누르십시오.':''}`);
    if(mine===1)tip=1;
    await say(op.id,T.hi);
    while(!S.over){
      const p=S.turn;let i;
      if(p===mine){
        if(!tip++&&!ctx.auto)await say(null,'금색 점이 있는 칸을 누르면 돌을 놓습니다.'); // 나중에 둘 때 첫 차례 한 번
        if(ctx.auto){draw();i=await ask(me.id,async()=>{await ctx.wait(150);return rvThink(S,rvLevel(me.type),ctx.R)})}else i=await ask(me.id,myMove)} // 관전: 내 자리 봇도 제 성격대로(12-18 점검 17번)
      else{ctx.hint('');draw();i=await ask(op.id,()=>think(()=>rvThink(S,lv,ctx.R)))}
      const r=rvPlay(S,i);if(!r)continue;
      if(p===mine)myFlips+=r.f.length;
      last=i;draw({put:i,f:r.f});await ctx.wait(450+70*r.f.length);
      if(p!==mine&&r.f.length>=4&&S.ply-spoke>6&&op.type!=='human'&&TK(1,S.ply)()<.5){spoke=S.ply;await say(op.id,T.big)}
      if(r.pass){draw();await say(null,`${r.pass===mine?'당신은':jo(op.name,'은','는')} 둘 곳이 없어 차례를 넘깁니다.`);
        if(r.pass===mine&&!passTalk++)await say(op.id,T.pass);await ctx.wait(400)}
    }
    draw();
    const c=rvCount(S.b),mc=c[mine],oc=c[3-mine],w=rvWinner(S),dr=!w,win=w===mine;
    ctx.turn(null,dr?'무승부':`${who(w).name} 승리`);
    ctx.flash(dr?'무승부':win?'승리':'패배',dr?'':win?'good':'bad',`돌 ${mc} : ${oc}`);
    if(c[0])await say(null,'둘 다 둘 곳이 없어 판이 끝났습니다.');
    await say(null,dr?`돌 ${mc} 대 ${oc}, 무승부입니다.`:`돌 ${mc} 대 ${oc}. ${win?'당신':op.name}의 승리입니다.`);
    if(!dr)await say(op.id,win?T.lose:T.win);
    if(ctx.auto)await ctx.wait(300);
    else await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()});
    ctx.bar.innerHTML='';
    const order=win||(dr&&(await ctx.rs('dr'))()<.5)?[me.id,op.id]:[op.id,me.id];
    ctx.done({order,tie:rvTie(order,dr),score:{[me.id]:mc,[op.id]:oc},unit:'개',draw:dr,
      mine:[['내 돌',mc+'개'],['상대 돌',oc+'개'],['내가 뒤집은 돌',myFlips+'개'],['넘김',S.pass[mine]+'번']],
      note:dr?'돌 수가 같습니다.':win?'판 위에 내 돌이 더 많습니다.':'상대 돌이 더 많았습니다.',
      review:rvReview(S,{[mine]:'나',[3-mine]:op.name})});
  }
});
})();
