(()=>{
// CORE START — 만칼라(칼라 6구멍×3씨앗, 선후를 바꿔 두 판 합산) 규칙(화면과 상관없음, sim/kalah.test.js가 이 구간을 읽는다)
// 칸 번호: 0~5 = 0번 사람 구멍(뿌리는 차례대로), 6 = 0번 창고, 7~12 = 1번 사람 구멍, 13 = 1번 창고. 이 순서로 돈다.
// 구멍 i의 맞은편은 12-i.
// 12-07 한 판이면 레오끼리 선수가 75% 이겨서 선후를 바꿔 두 판, 창고는 이어서 합산. 시간이 두 배가 되지 않게 구멍당 4→3알
const KA_SEEDS=3;
// 봇 실력: 3=강함(9수 앞) 2=보통(4수 앞) 1=약함(2수 앞 + 가끔 아무 데나 — 12-07부터 안 씀: 조금만 약해도 생각하는 사람에게 80~98% 져서 노아·코코도 보통)
const KA_LV={calc:3,fox:3,greedy:2,bluff:2,loyal:2,safe:2,coward:2};
const KA_LVN=['','약함','보통','강함'],KA_DEPTH=[0,2,4,9];
const kaStore=p=>p?13:6;
function kaNew(R,players){const b=Array(14).fill(KA_SEEDS);b[6]=b[13]=0;const first=R()<.5?0:1;
  return{R,b,first,turn:first,game:1,over:false,moves:0,P:players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,caps:0,extra:0}))}}
function kaSide(b,p){let s=0;for(let k=0;k<6;k++)s+=b[p*7+k];return s}
// p가 자기 k번 구멍(0~5)을 뿌린다(b를 바꾼다). path=씨앗이 떨어진 칸 차례, extra=한 번 더, cap=잡기, end=끝(남은 씨앗 정리 전 양쪽 합)
function kaSow(b,p,k){
  let i=p*7+k,n=b[i];b[i]=0;const path=[];
  while(n>0){i=(i+1)%14;if(i===kaStore(1-p))continue;b[i]++;n--;path.push(i)}
  let extra=i===kaStore(p),cap=null,end=null;
  if(!extra&&i>=p*7&&i<p*7+6&&b[i]===1&&b[12-i]>0){cap={at:i,opp:12-i,n:b[12-i]+1};b[kaStore(p)]+=cap.n;b[i]=b[12-i]=0}
  const s0=kaSide(b,0),s1=kaSide(b,1);
  if(!s0||!s1){end=[s0,s1];extra=false;for(let j=0;j<6;j++){b[6]+=b[j];b[j]=0;b[13]+=b[7+j];b[7+j]=0}}
  return{path,extra,cap,end,last:i};
}
function kaPlay(S,k){
  if(S.over||!Number.isInteger(k)||k<0||k>5||!S.b[S.turn*7+k])return null;
  const p=S.turn,r=kaSow(S.b,p,k);r.p=p;r.k=k;S.moves++;
  if(r.cap)S.P[p].caps++;if(r.extra)S.P[p].extra++;
  // 첫 판이 끝나면 창고는 그대로 두고 구멍만 다시 채워, 이번엔 상대가 먼저 둔다
  if(r.end){if(S.game===1){r.half=true;S.game=2;for(let j=0;j<6;j++)S.b[j]=S.b[7+j]=KA_SEEDS;S.first^=1;S.turn=S.first}else S.over=true}
  else if(!r.extra)S.turn^=1;
  return r;
}
function kaMoves(b,p){const r=[];for(let k=0;k<6;k++)if(b[p*7+k])r.push(k);return r}
const kaDiff=(b,p)=>b[kaStore(p)]-b[kaStore(1-p)];
const kaFinal=(b,p)=>{const d=kaDiff(b,p);return d>0?1000+d:d<0?d-1000:0};
// fin=이 판 끝이 경기 끝(두 번째 판)인지. 첫 판 끝은 승부가 아니라 창고 차이만
const kaEnd=(b,p,fin)=>fin?kaFinal(b,p):kaDiff(b,p);
// 미니맥스(알파베타): p 쪽에서 본 값. 한 번 더면 같은 사람이 이어서 둔다
function kaNega(b,p,d,a,bt,fin=true){
  if(d<=0)return kaDiff(b,p);
  let best=-Infinity;
  for(let k=5;k>=0;k--){if(!b[p*7+k])continue;
    const nb=b.slice(),r=kaSow(nb,p,k);
    const v=r.end?kaEnd(nb,p,fin):r.extra?kaNega(nb,p,d-1,a,bt,fin):-kaNega(nb,1-p,d-1,-bt,-a,fin);
    if(v>best){best=v;if(v>a){a=v;if(a>=bt)break}}}
  return best}
// 12-06 가장 좋은 수와 1알 차이 안의 수 중 무작위: 늘 같은 응수면 사람이 이긴 수순을 되풀이할 수 있다
function kaBot(S,type,L){ // L: 이 판만 단계(1~3, 일곱 밤 결승) — 없으면 성격대로
  const R=S.R,p=S.turn,lv=L||KA_LV[type]||2,mv=shuffle(kaMoves(S.b,p),R);
  if(mv.length===1||(lv===1&&R()<.25))return mv[0]; // 약한 봇의 실수: 아무 구멍
  const D=KA_DEPTH[lv],vs=[],fin=S.game===2;let a=-Infinity;
  for(const k of mv){const nb=S.b.slice(),r=kaSow(nb,p,k),lo=a-1.5; // 1알 차이 안이면 정확한 값(점수는 정수라 .5를 둬야 경계값이 안 섞인다)
    const v=r.end?kaEnd(nb,p,fin):r.extra?kaNega(nb,p,D-1,lo,Infinity,fin):-kaNega(nb,1-p,D-1,-Infinity,-lo,fin);
    vs.push([k,v]);if(v>a)a=v}
  const ok=vs.filter(x=>x[1]>=a-1);return ok[Math.floor(R()*ok.length)][0]}
// 결과: 두 판 합친 창고가 많은 쪽 승, 같으면 무승부(-1). 12-07 '동점이면 후수 승'은 순서가 이기는 판정이라 뺌
function kaWinner(S){const s0=S.b[6],s1=S.b[13];return s0>s1?0:s1>s0?1:-1}
// R: 비겼을 때 순서를 가를 공개 무작위(없으면 예전처럼 고정). tie는 돌림판용(12-19)
function kaResult(S,R){const w=kaWinner(S),score={};score[S.P[0].id]=S.b[6];score[S.P[1].id]=S.b[13];
  const order=w===1||(w<0&&R&&R()<.5)?[S.P[1].id,S.P[0].id]:[S.P[0].id,S.P[1].id];return{order,tie:kaTie(order,w<0),score,draw:w<0}}
const kaTie=(o,draw)=>draw?[{ids:o.slice()}]:[];
const EXPORT={kaTie,KA_SEEDS,KA_LV,KA_DEPTH,kaStore,kaNew,kaSow,kaPlay,kaMoves,kaNega,kaEnd,kaBot,kaWinner,kaResult};
// CORE END

const TALK={
  greedy:{hi:'씨앗은 전부 내 창고로.',cap:'이것도 내 거!',extra:'한 번 더! 욕심내도 되지?',win:'창고가 넘치네.',lose:'다음엔 다 쓸어 담는다.'},
  safe:{hi:'한 알씩 차근차근 모으겠습니다.',cap:'조금 가져갈게요.',extra:'한 번 더 두겠습니다.',win:'아껴 모은 보람이 있네요.',lose:'모으는 속도가 늦었네요.'},
  calc:{hi:'아홉 수 앞까지 세어 두었습니다.',cap:'계산된 잡기입니다.',extra:'창고 직행. 한 번 더.',win:'예상 점수 그대로입니다.',lose:'…계산에 없던 수군요.'},
  bluff:{hi:'씨앗 세는 거? 감으로 해.',cap:'봐, 감이 맞지?',extra:'또 내 차례야!',win:'감이 이렇게 무섭다니까.',lose:'오늘은 감이 좀 쉬네.'},
  loyal:{hi:'정직하게 한 알씩 뿌리겠습니다.',cap:'죄송합니다, 가져가겠습니다.',extra:'한 번 더 두겠습니다.',win:'좋은 승부였습니다.',lose:'졌습니다. 깔끔했어요.'},
  fox:{hi:'빈 구멍 하나면 충분해.',cap:'그 구멍, 노리던 거야.',extra:'한 번 더. 몰랐지?',win:'처음부터 다 세어 뒀어.',lose:'이번엔 내가 세다 말았네.'},
  coward:{hi:'저, 저는 조심조심할게요…',cap:'어, 잡았어요!',extra:'또 제 차례예요?',win:'제, 제가 이겼어요?',lose:'역시 무서웠어요…'},
};
const BC=['#e9c46a','#e76f51','#4fb3a5','#8ab17d','#b9a0f5','#7fbcd0','#ee8c5a'];
const beads=(n,i,max)=>{let s='';for(let j=0;j<Math.min(n,max);j++)s+=`<i style="background:${BC[(i*5+j*3)%7]}"></i>`;return s};
const pitIn=(b,i)=>`<b>${b[i]}</b><span class="kalah-sd">${beads(b[i],i,12)}</span>`;
const storeIn=(b,i,lab)=>`<span class="kalah-sl">${lab}</span><span class="kalah-sd">${beads(b[i],i,30)}</span><b>${b[i]}</b>`;
// 세로 판: 위 = 상대 창고, 왼쪽 줄 = 내 구멍(위→아래), 아래 = 내 창고, 오른쪽 줄 = 상대 구멍(아래→위). lab=[내 창고, 상대 창고, 내 줄, 상대 줄]
function boardHTML(b,lab,o={}){const c=i=>o.cls&&o.cls[i]?' '+o.cls[i]:'',tg=o.sm?'div':'button';
  return`<div class="kalah-bd${o.sm?' kalah-sm':''}"><div class="kalah-store${c(13)}" data-c="13">${storeIn(b,13,lab[1])}</div>
<div class="kalah-lab"><span>${lab[2]} ↓</span><span>↑ ${lab[3]}</span></div>
<div class="kalah-grid">${[0,1,2,3,4,5].map(r=>`<${tg} class="kalah-pit${c(r)}" data-c="${r}">${pitIn(b,r)}</${tg}><div class="kalah-pit kalah-opp${c(12-r)}" data-c="${12-r}">${pitIn(b,12-r)}</div>`).join('')}</div>
<div class="kalah-store kalah-mys${c(6)}" data-c="6">${storeIn(b,6,lab[0])}</div></div>`}
const DL=['내 창고','상대 창고','내 구멍','상대 구멍'];

LS.register({
  id:'kalah',title:'만칼라',cat:'final',players:2,range:[2,2],
  sim(R,players){const S=kaNew(R,players);while(!S.over)kaPlay(S,kaBot(S,S.P[S.turn].type));return kaResult(S,R)},
  desc:'구멍의 씨앗을 뿌려 내 창고에 더 많이 모으는 전통 놀이(칼라). 선후를 바꿔 두 판 합산.',
  goal:"두 판 합쳐 내 창고에 씨앗을 더 많이",core:["선후를 바꿔 두 판. 내 구멍을 누르면 씨앗을 한 알씩 뿌려요.","마지막 씨앗이 내 창고에 들어가면 한 번 더 둬요.","마지막 씨앗이 내 빈 구멍에 떨어지면 맞은편 씨앗까지 잡아요."],
  // 연습 한 판(공용 틀: index.html prStep — 「?」 규칙 창에서 시작, 기록 안 남음). 시드 3 = 내가 먼저(상대 노아). 한 번 더 → 잡기
  practice:{seed:3,steps:[
    ['.kalah-pit[data-c="3"]','이 구멍을 누르면 씨앗 3개를 아래로 한 알씩 뿌려요. 마지막 알은 내 창고로 가요.'],
    ['.kalah-pit[data-c="0"]','창고에서 끝나 한 번 더! 맨 위 구멍을 누르면 마지막 알이 빈 구멍에 떨어져요.']],
    end:'빈 구멍에서 끝나 맞은편 씨앗까지 잡았어요. 두 판 합쳐 내 창고에 더 많이 모으면 이겨요.'},
  ref:`<h4>뿌리기</h4><p>씨앗 3개 구멍을 누르면 → 다음 칸부터 1 · 1 · 1</p><p class="mu">내 줄은 아래로, 상대 줄은 위로 돌아요. 상대 창고는 건너뛰어요.</p>
<table><tr><td>마지막 씨앗이 내 창고</td><td>한 번 더 둬요</td></tr><tr><td>마지막 씨앗이 내 쪽 빈 구멍 + 맞은편에 씨앗</td><td>그 1알과 맞은편 씨앗을 모두 내 창고로</td></tr><tr><td>한쪽 구멍 6개가 모두 빔</td><td>그 판 끝. 남은 씨앗은 각자 창고로</td></tr></table>
<p class="mu">처음엔 구멍마다 ${KA_SEEDS}개. 두 판 합친 창고가 많은 쪽 승, 둘째 판은 먼저 두는 쪽을 바꿔요.</p>`,
  rules:`<ol><li>구멍 6개씩, 구멍마다 씨앗 ${KA_SEEDS}개로 시작해요. <b>왼쪽 줄과 아래 창고</b>가 내 것이에요. <b>두 판</b>을 두고, 첫 판에 먼저 둘 쪽은 무작위예요.</li>
<li>내 구멍 하나를 누르면 씨앗을 모두 집어 <b>다음 칸부터 한 알씩</b> 뿌려요(내 줄은 아래로, 상대 줄은 위로). 상대 창고는 건너뛰어요.</li>
<li>마지막 씨앗이 <b>내 창고</b>에 들어가면 한 번 더 둬요.</li>
<li>마지막 씨앗이 <b>내 쪽 빈 구멍</b>에 떨어지고 맞은편에 씨앗이 있으면, 둘 다 잡아 내 창고에 넣어요.</li>
<li>어느 한쪽 구멍 6개가 모두 비면 그 판이 끝나요. 남은 씨앗은 각자 창고로 가요.</li>
<li>두 번째 판은 창고를 그대로 두고 구멍만 다시 채워, <b>먼저 두는 쪽을 바꿔</b> 둬요. 두 판 합친 창고가 많은 쪽이 이기고, 같으면 무승부예요.</li>
<li>상대 실력은 성격 따라 달라요. 레오·루나는 강함, 나머지는 보통이에요.</li></ol>`,
  intro:{kick:'FINAL 04',slides:[
    {art:`<div class="tcard"><div class="kick">FINAL 04</div><div class="tt serif">만칼라</div><div class="ts">FINAL · 1:1 대결</div><div class="ln2"></div></div>`,line:'결승 네 번째 보드, 만칼라를 소개하겠습니다.'},
    {art:boardHTML([0,4,4,4,3,3,0,3,3,3,3,3,3,0],DL,{sm:1,cls:{0:'kalah-src',1:'kalah-hot',2:'kalah-hot',3:'kalah-hot'}}),
     line:'구멍마다 씨앗 셋. 내 구멍 하나를 골라 씨앗을 모두 집고, 다음 칸부터 한 알씩 뿌립니다.',memo:'왼쪽 줄과 아래 창고가 당신의 것입니다. 상대 창고는 건너뜁니다.'},
    {art:boardHTML([3,3,3,0,4,4,1,3,3,3,3,3,3,0],DL,{sm:1,cls:{3:'kalah-src',6:'kalah-hot'}}),
     line:'마지막 씨앗이 내 창고에 들어가면, 한 번 더 둡니다.',memo:'창고에서 끝나면 차례가 넘어가지 않습니다.'},
    {art:boardHTML([1,0,4,4,3,3,2,3,4,3,0,5,3,1],DL,{sm:1,cls:{0:'kalah-src',1:'kalah-cap',11:'kalah-cap'}}),
     line:'마지막 씨앗이 내 쪽 빈 구멍에 떨어지면, 맞은편 씨앗까지 모두 잡아 창고에 넣습니다.',memo:'맞은편이 비어 있으면 잡지 않습니다.'},
    {art:`<div class="tlw"><div class="tl"><span>내 창고</span>vs<span>상대 창고</span></div><div class="tlb">한쪽 구멍이 모두 비면 끝</div></div>`,
     line:'한쪽 구멍 여섯 개가 모두 비면 그 판이 끝납니다. 남은 씨앗은 각자의 창고로 갑니다.'},
    {art:`<div class="tlw"><div class="kalah-pile">${beads(18,1,18)}</div><div class="kick">SEEDS 36 × 2</div></div>`,line:'두 번째 판은 먼저 두는 쪽을 바꾸고, 창고는 이어 갑니다. 그럼, 게임을 시작하겠습니다.',memo:'두 판 합친 창고가 더 많은 쪽이 이깁니다. 같으면 무승부입니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.kalah-bd{border-radius:18px;padding:7px;background:linear-gradient(160deg,#5b3e22,#3a2613);border:1px solid rgba(224,193,128,.35);box-shadow:0 12px 30px -12px #000,inset 0 1px 0 rgba(255,255,255,.08);margin-top:6px}
.kalah-store{display:flex;align-items:center;gap:6px;height:42px;border-radius:21px;padding:0 14px;background:radial-gradient(ellipse at 50% 40%,#1b120a,#2c1d10);box-shadow:inset 0 2px 6px rgba(0,0,0,.7);transition:box-shadow .2s}
.kalah-store>b{font-size:21px;font-weight:900;color:var(--gold2);min-width:26px;text-align:right}
.kalah-sl{flex:none;font-size:11px;font-weight:800;color:var(--gold);max-width:44%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.kalah-store .kalah-sd{flex:1;justify-content:center;max-height:24px}
.kalah-store.kalah-on{box-shadow:inset 0 2px 6px rgba(0,0,0,.7),0 0 0 2px var(--gold2),0 0 14px rgba(236,210,154,.4)}
.kalah-lab{display:flex;justify-content:space-between;font-size:11px;font-weight:800;color:var(--gold);padding:3px 10px 2px;letter-spacing:.04em}
.kalah-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px 8px;margin-bottom:5px}
.kalah-pit{display:flex;align-items:center;gap:6px;height:40px;min-width:0;border:1px solid transparent;border-radius:20px;padding:0 12px;color:var(--tx);background:radial-gradient(ellipse at 50% 40%,#1b120a,#2c1d10);box-shadow:inset 0 2px 6px rgba(0,0,0,.7);transition:border-color .15s,background .15s,box-shadow .15s;font:inherit}
.kalah-pit>b{flex:none;min-width:18px;font-size:15px;font-weight:900;color:var(--gold2)}
.kalah-opp{flex-direction:row-reverse}.kalah-opp>b{text-align:right}
.kalah-sd{display:flex;flex-wrap:wrap;gap:2px;align-content:center;overflow:hidden;max-height:30px;min-width:0}
.kalah-opp .kalah-sd{justify-content:flex-end}
.kalah-sd i{width:8px;height:8px;border-radius:50%;box-shadow:inset -1px -1px 2px rgba(0,0,0,.45),inset 1px 1px 1px rgba(255,255,255,.4)}
.kalah-store .kalah-sd i{width:7px;height:7px}
button.kalah-pit:disabled{cursor:default}
.kalah-pit.kalah-can{border-color:var(--gold2);box-shadow:inset 0 2px 6px rgba(0,0,0,.7),0 0 0 1px rgba(236,210,154,.35),0 0 12px rgba(236,210,154,.35)}
.kalah-pit.kalah-can:active{background:#3a2814}
.kalah-hot{border-color:var(--gold2)!important;background:radial-gradient(ellipse at 50% 40%,#4a3517,#2c1d10)!important}
.kalah-src{border:1px dashed var(--gold)!important}
.kalah-cap{border-color:var(--crim)!important;box-shadow:inset 0 2px 6px rgba(0,0,0,.7),0 0 12px rgba(210,58,72,.6)!important}
.kalah-sm{width:178px;padding:5px;border-radius:12px;margin:0}
.kalah-sm .kalah-store{height:26px;border-radius:13px;padding:0 8px;gap:4px}.kalah-sm .kalah-store>b{font-size:13px;min-width:14px}
.kalah-sm .kalah-sl{font-size:8.5px}.kalah-sm .kalah-lab{font-size:8.5px;padding:2px 4px 1px}
.kalah-sm .kalah-grid{gap:3px 5px;margin-bottom:3px}
.kalah-sm .kalah-pit{height:22px;padding:0 6px;gap:3px;border-radius:11px}.kalah-sm .kalah-pit>b{font-size:11px;min-width:10px}
.kalah-sm .kalah-sd{max-height:16px;gap:1px}.kalah-sm .kalah-sd i{width:5px;height:5px}
.kalah-pile{display:flex;flex-wrap:wrap;gap:4px;width:150px;justify-content:center}.kalah-pile i{width:16px;height:16px;border-radius:50%;box-shadow:inset -2px -2px 3px rgba(0,0,0,.45),inset 2px 2px 2px rgba(255,255,255,.4);animation:fin .4s backwards}
/* 누를 곳 40px 이상: 짧은 폰에서 38→40 */@media (max-height:740px){.kalah-pit{height:40px}.kalah-store{height:40px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    const PL=ctx.players,me=PL.find(p=>p.me)||PL[0],op=PL.find(p=>p!==me),fl=me===PL[0]?0:1;
    const S=kaNew(ctx.R,[me,op]),lv=({s:3,m:2,w:1})[op.lv]||KA_LV[op.type]||2,T=TALK[op.type]||TALK.calc,on=esc(op.name);
    // 선: 심판 값(자리 0 기준, 온라인이면 방장 기기가 정함). 혼자면 kaNew가 정한 그대로
    S.first=S.turn=fl^await ctx.act(null,'c',()=>S.first^fl,{ok:v=>v===0||v===1});
    const lab=['내 창고',`${on} 창고${op.type==='human'?'':' · '+KA_LVN[lv]}`,'내 구멍',`${on} 구멍`];
    ctx.body.innerHTML=boardHTML(S.b,lab);ctx.body.appendChild(ctx.talk);
    const bd=ctx.body.querySelector('.kalah-bd'),cells=[];bd.querySelectorAll('[data-c]').forEach(e=>{cells[+e.dataset.c]=e});
    let V=S.b.slice(),sayT=0;
    // 대사는 앞 줄을 읽을 시간(0.9초 + 글자당 0.04초)을 두고, 봇은 차례 띠에 '생각 중…'을 띄운 채 0.7~2초(계산 시간 포함) 뒤에 둔다
    const say=async(id,t)=>{const w=sayT-Date.now();if(w>0)await ctx.wait(w);ctx.say(id,t);sayT=Date.now()+900+40*t.length};
    const think=async f=>{const w=ctx.think(op.id);await ctx.wait(30);const m=f();await w;return m};
    const draw=(cls={},can=false)=>{for(let i=0;i<14;i++){const e=cells[i],st=i===6||i===13;
      e.innerHTML=st?storeIn(V,i,lab[i===6?0:1]):pitIn(V,i);
      e.className=(st?'kalah-store'+(i===6?' kalah-mys':'')+(!S.over&&kaStore(S.turn)===i?' kalah-on':''):'kalah-pit'+(i>6?' kalah-opp':''))+(i<6&&can&&V[i]?' kalah-can':'')+(cls[i]?' '+cls[i]:'');
      if(i<6){e.disabled=!(can&&V[i]);e.setAttribute('aria-label',`내 ${i+1}번 구멍, 씨앗 ${V[i]}개`)}}};
    const anim=async r=>{
      const src=r.p*7+r.k,per=ctx.auto?40:Math.max(55,Math.min(120,650/r.path.length));
      V[src]=0;draw({[src]:'kalah-src'});await ctx.wait(per);
      for(const i of r.path){V[i]++;draw({[src]:'kalah-src',[i]:'kalah-hot'});await ctx.wait(per)}
      if(r.cap){await ctx.wait(200);draw({[r.cap.at]:'kalah-cap',[r.cap.opp]:'kalah-cap'});
        if(!r.end)ctx.flash('잡기!',r.p===0?'good':'bad',`씨앗 ${r.cap.n}개`); // 끝나는 수면 아래 승패 알림 하나만
        await say(null,`잡기! 씨앗 ${r.cap.n}개가 ${r.p===0?'당신':op.name} 창고로 갑니다.`);await ctx.wait(700);
        V[kaStore(r.p)]+=r.cap.n;V[r.cap.at]=V[r.cap.opp]=0;draw({[kaStore(r.p)]:'kalah-hot'});await ctx.wait(350)}
      if(r.end){await say(null,`${!r.end[0]&&!r.end[1]?'양쪽':r.end[0]?op.name+' 쪽':'당신 쪽'} 구멍이 비었습니다. 남은 씨앗은 각자 창고로 갑니다.`);await ctx.wait(800)}
      // 첫 판 끝: 창고만 남긴 판을 보여 주고, 두 번째 판(선후 바꿈)을 알린 뒤 구멍을 다시 채운다
      if(r.half){V=S.b.map((x,i)=>i===6||i===13?x:0);draw();
        await say(null,`첫 판 끝, 창고 ${S.b[6]} : ${S.b[13]}. 창고는 그대로 이어 갑니다.`);
        ctx.card({kick:'FINAL 04',big:'두 번째 판',sm:`${S.first===0?'당신이':jo(op.name,'이','가')} 먼저 둡니다 · 창고는 이어서`});await ctx.wait(1900)}
      V=S.b.slice();draw()};
    draw();
    ctx.card({kick:'FINAL 04',big:'만칼라',sm:`두 판 합산 · 첫 판은 ${S.first===0?'당신이':jo(op.name,'이','가')} 먼저`});
    await ctx.wait(1900);
    await say(null,S.first===0?'첫 판은 당신이 먼저 둡니다. 빛나는 왼쪽 구멍을 누르십시오.':`첫 판은 ${jo(op.name,'이','가')} 먼저 둡니다.`);
    await say(op.id,T.hi);
    let spoke=-9,extras=0,tip=S.first===0;
    while(!S.over){
      const p=S.turn,mine=p===0;
      ctx.pill(`${S.game}/2판 · ${mine?'내 차례':op.name+' 차례'}`);
      let k;
      if(mine&&!ctx.auto&&!tip++)await say(null,'빛나는 왼쪽 구멍을 누르면 씨앗을 뿌립니다.'); // 나중에 둘 때 첫 차례 한 번
      // 둔 수(내 구멍 번호 0~5)는 ctx.act로: 온라인이면 그 차례 기기만 정하고 남의 값은 ok로 검사
      const ok={ok:v=>Number.isInteger(v)&&v>=0&&v<6&&S.b[p*7+v]>0},key='m'+S.moves;
      if(mine&&!ctx.auto)k=await ctx.act(me.id,key,()=>ctx.input(res=>{draw({},true);ctx.hint('뿌릴 내 구멍(왼쪽 줄)을 누르세요.');
        bd.onclick=e=>{const t=e.target.closest('button.kalah-pit');if(!t||t.disabled)return;const k=+t.dataset.c;
          if(!Number.isInteger(k)||k<0||k>5||!S.b[k])return;bd.onclick=null;ctx.hint('');res(k)}}),ok);
      else if(mine){draw();k=await ctx.act(me.id,key,async()=>{await ctx.wait(150);return kaBot(S,S.P[p].type)},ok)} // 관전: 내 자리 봇도 제 성격대로(12-18 점검 17번)
      else{draw();k=await ctx.act(op.id,key,()=>think(()=>kaBot(S,op.type,lv)),ok)}
      const r=kaPlay(S,k);if(!r)continue;
      await anim(r);
      // 한 번 더: 처음엔 딜러가 규칙을 짚고, 그 뒤엔 내 차례일 때만 짧게
      if(r.extra&&(extras++<1||mine))await say(null,extras===1?'창고에서 끝나 한 번 더 둡니다.':'한 번 더 두십시오.');
      if(!mine&&(r.cap||r.extra)&&S.moves-spoke>4&&op.type!=='human'&&TK(1,S.moves)()<.55){spoke=S.moves;await say(op.id,r.cap?T.cap:T.extra)}
    }
    ctx.pill('끝');
    const s0=S.b[6],s1=S.b[13],w=kaWinner(S),iWin=w===0,dr=w<0;
    ctx.turn(null,dr?'무승부':`${iWin?me.name:op.name} 승리`);ctx.flash(dr?'무승부':iWin?'승리':'패배',dr?'':iWin?'good':'bad',`두 판 합계 ${s0} : ${s1}`);
    await say(null,dr?`두 판 합계 ${s0} : ${s1}, 무승부입니다.`:`두 판 합계 ${s0} : ${s1}. ${iWin?'당신':op.name}의 승리입니다.`);
    if(!dr)await say(op.id,iWin?T.lose:T.win);
    if(ctx.auto)await ctx.wait(300);
    else await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()});
    ctx.bar.innerHTML='';
    const P0=S.P[0];
    ctx.done({...kaResult(S,dr?await ctx.rs('dr'):null),unit:'개',mine:[['내 창고(두 판)',s0+'개'],[op.name+' 창고',s1+'개'],['잡기',P0.caps+'번'],['한 번 더',P0.extra+'번']],
      note:dr?'두 판 합계가 같습니다.':iWin?'창고에 더 많이 모았습니다.':'상대 창고가 더 많았습니다.'});
  }
});
})();
