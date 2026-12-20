(()=>{
// CORE START — 숫자 결투 규칙(화면과 상관없음, sim/duel9.test.js가 이 구간을 읽는다). 전통 카드놀이 GOPS
// 12-07 규칙 고침(대표 승인): 낸 두 카드를 매 판 공개(전엔 승패만·3판마다 1장 → '작은 상금은 버리고 나머지는 상금+2'가 버릇을 안 들켜 리그 평균 59%·최저 45%로 안 졌다)
const D9_N=9;
// H: 상금 순서를 섞을 무작위(기본 R). 온라인은 방장만 아는 ctx.hs — 공개 시드로 섞으면 친구 기기가 앞으로 나올 상금을 다 알았음(12-18 점검)
function d9New(R,players,H=R){
  if(players.length!==2)throw new Error('숫자 결투는 2명');
  return{R,round:0,carry:0,lost:0,hist:[],prizes:shuffle([1,2,3,4,5,6,7,8,9],H),
    P:players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,hand:[1,2,3,4,5,6,7,8,9],used:[],known:[],score:0,won:0,mood:R()}))}; // mood: 이 판의 성격 세기(봇마다 판마다 다름)
}
const d9Val=S=>S.prizes[S.round]+S.carry;
// 한 판: a=P[0]의 카드, b=P[1]의 카드. 큰 수가 상금, 같으면 다음 판으로 이월(마지막 판이면 사라짐)
function d9Play(S,ca,cb){
  if(S.round>=D9_N)throw new Error('이미 끝남');
  const[a,b]=S.P,V=d9Val(S);
  for(const[p,c]of[[a,ca],[b,cb]]){const i=p.hand.indexOf(c);if(i<0)throw new Error(p.id+' 없는 카드 '+c);p.hand.splice(i,1);p.used.push(c)}
  const w=ca>cb?a:cb>ca?b:null;
  if(w){w.score+=V;w.won++;S.carry=0}else S.carry=V;
  a.known.push(ca);b.known.push(cb); // 낸 두 카드는 매 판 공개(known = 상대도 아는 내 카드)
  S.round++;
  if(!w&&S.round===D9_N){S.lost=S.carry;S.carry=0}
  const r={round:S.round,V,prize:S.prizes[S.round-1],cards:{[a.id]:ca,[b.id]:cb},winner:w?w.id:null};
  S.hist.push(r);return r;
}
// 남은 상금 중 이번 상금의 순위만큼 내 패에서 같은 순위 카드(이월이 있으면 한두 칸 위)
function d9RankCard(S,p){
  const rest=S.prizes.slice(S.round).sort((x,y)=>x-y),h=p.hand.slice().sort((x,y)=>x-y);
  let r=rest.indexOf(S.prizes[S.round]);if(S.carry)r+=Math.ceil(S.carry/3);
  return h[Math.min(h.length-1,r)];
}
// 봇: 그 자리 사람이 아는 것만 쓴다(공개된 상대 카드, 상대 남은 카드). 지난 판에 상대가 낸 카드로 버릇을 짐작한다.
// 사람이 쉽게 떠올리는 버릇 후보(D9_EX) 중 지금까지 결과와 잘 맞는 쪽을 믿고, 카드마다 (이길 확률×상금 − 카드 아까움)을 매겨
// 좋은 것들 중 무작위로 고른다 → 늘 같은 수(큰 수부터, 상금+1 등)는 읽힌다
// 12-07: 무작위(t)가 크면 '상금 그대로' 같은 단순 전략에 졌다 → t를 낮추고 성격은 아끼는 정도(cost)로 주로 낸다
const D9_STY={greedy:{cost:.85,t:.55},safe:{cost:1.15,t:.5},bluff:{cost:1,t:.7},loyal:{cost:1,t:.55},fox:{cost:.9,t:.4},coward:{cost:1.25,t:.55},calc:{cost:1,t:.4}};
const D9_K={sig:.8,cost:.5,temp:.2,tie:.2,rnd:.2,hit:.97}; // 12-07: 버릇을 더 빨리 확신(rnd .4→.2, hit .92→.97), 같은 수 가치 .45→.2(비김 고리 줄임)// 짐작 폭·카드 아까움·무작위 정도·같을 때 가치·처음엔 '그때그때'로 볼 확률·버릇이 맞을 확률
// 상대가 지금 들고 있는 패: 낸 카드가 모두 공개되니 1~9에서 공개된 카드를 뺀 것(한 가지). 시험의 '생각하는 사람'도 같은 함수를 쓴다
function d9Hands(S,p){const o=S.P.find(x=>x!==p);return[[1,2,3,4,5,6,7,8,9].filter(x=>!o.known.includes(x))]}
// 상대 버릇 후보: (이월 포함) 상금−2~+2를 낸다, 늘 가장 작은/큰 카드, 큰 상금엔 가장 큰·작은 상금엔 가장 작은 카드, 남은 상금 중 순위대로, 그때그때 다름(무작위). 공개된 상대 카드로 어느 버릇이 맞는지 확률을 매긴다
const D9_EX={m2:-2,m1:-1,p0:0,p1:1,p2:2,lo:'lo',hi:'hi',half:'half',rk:'rk',rnd:'rnd'};
function d9ExCard(e,prize,H,rest,carry){const k=D9_EX[e];
  if(k==='rk'){const r=rest.slice().sort((x,y)=>x-y).indexOf(prize-carry)+(carry?Math.ceil(carry/3):0);return H[Math.max(0,Math.min(H.length-1,r))]}
  if(k==='half')return prize>=5?H[H.length-1]:H[0];if(k==='lo')return H[0];if(k==='hi')return H[H.length-1];return H.find(x=>x>=Math.max(1,Math.min(9,prize+k)))??H[H.length-1]}
function d9Guess(S,p){
  const o=S.P.find(x=>x!==p),all=[1,2,3,4,5,6,7,8,9],pr=d9Val(S),lw={},hy={};
  for(const e in D9_EX){
    lw[e]=Math.log(e==='rnd'?D9_K.rnd:(1-D9_K.rnd)/(Object.keys(D9_EX).length-1));let H=all.slice();
    for(const h of S.hist){const oc=h.cards[o.id];
      if(e==='rnd')lw[e]-=Math.log(H.length);
      else{const x=d9ExCard(e,h.V,H,S.prizes.slice(h.round-1),h.V-h.prize);lw[e]+=Math.log(x===oc?D9_K.hit:(1-D9_K.hit)/Math.max(1,H.length-1))}
      H=H.filter(y=>y!==oc)}
    hy[e]=H;
  }
  const mx=Math.max(...Object.values(lw)),post={};let z=0;for(const e in lw){post[e]=Math.exp(lw[e]-mx);z+=post[e]}
  const wt={},hs=d9Hands(S,p),add=(x,v)=>{wt[x]=(wt[x]||0)+v};
  // 무작위 버릇: 지금까지 결과와 맞는 상대 패 후보에서 고르게
  for(const H of hs)for(const x of H)add(x,post.rnd/z/hs.length/H.length);
  for(const e in D9_EX)if(e!=='rnd'){const x=d9ExCard(e,pr,hy[e],S.prizes.slice(S.round),S.carry),v=post[e]/z;
    const ws=all.map(y=>o.known.includes(y)?0:Math.exp(-((y-x)**2)/D9_K.sig)),t=ws.reduce((a,c)=>a+c,0)||1;all.forEach((y,i)=>{if(ws[i])add(y,v*ws[i]/t)})}
  const C=Object.keys(wt).map(Number);
  return{C,w:C.map(x=>wt[x]),post};
}
// 아끼는 정도·무작위 정도는 판마다 mood로 ±15~20% 흔들린다
function d9Bot(S,p){
  const st0=D9_STY[p.type]||D9_STY.calc,md=p.mood??.5,st={cost:st0.cost*(.85+.3*md),t:st0.t*(.8+.4*md)},h=p.hand.slice().sort((x,y)=>x-y),V=d9Val(S),g=d9Guess(S,p),tw=g.w.reduce((a,b)=>a+b,0),
    rest=S.prizes.slice(S.round),avg=rest.reduce((a,b)=>a+b,0)/rest.length,n=h.length,
    // 이미 비긴 뒤거나 마지막 판이면 또 비기는 건 값어치 0: 큰 수부터 내는 상대를 계속 따라 하다 0:0으로 끝나는 고리를 끊는다
    tieV=S.carry>0||S.round===D9_N-1?0:D9_K.tie;
  const val=h.map((c,i)=>{let win=0,tie=0;g.C.forEach((x,j)=>{if(x<c)win+=g.w[j];else if(x===c)tie+=g.w[j]});
    return(win/tw)*V+(tie/tw)*V*tieV-st.cost*(n>1?i/(n-1):0)*avg*D9_K.cost});
  const top=Math.max(...val),ws=val.map(v=>Math.exp((v-top)/(st.t*Math.max(1.5,avg*D9_K.temp))));
  let r=S.R()*ws.reduce((a,b)=>a+b,0);for(let i=0;i<n;i++){r-=ws[i];if(r<=0)return h[i]}return h[n-1];
}
function d9Rank(S){return shuffle(S.P.slice(),S.R).sort((a,b)=>b.score-a.score||b.won-a.won).map(p=>p.id)}
function d9Sim(R,players){const S=d9New(R,players);while(S.round<D9_N)d9Play(S,d9Bot(S,S.P[0]),d9Bot(S,S.P[1]));const score={};for(const p of S.P)score[p.id]=p.score;const o=d9Rank(S);return{order:o,tie:d9Tie(S,o),score}}
// 판 기록(결과 화면 '판 기록 보기'): 판마다 상금과 두 사람이 낸 카드. N(id)=보일 이름(나는 '나')
function d9Review(S,N){
  const[a,b]=S.P;
  return[...S.hist.map(h=>`${h.round}판 상금${String(h.V).padStart(3)}  ${N(a.id)} ${h.cards[a.id]} : ${N(b.id)} ${h.cards[b.id]}  → ${h.winner?N(h.winner):'같은 수'}`),
    `상금 합 ${N(a.id)} ${a.score} : ${N(b.id)} ${b.score}`];
}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const d9Tie=(S,o)=>{const c=(a,b)=>b.score-a.score||b.won-a.won,P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
const EXPORT={d9Tie,D9_N,D9_STY,D9_K,d9New,d9Val,d9Play,d9RankCard,d9Bot,d9Guess,d9Hands,d9Rank,d9Sim,d9Review};
// CORE END

const LINES={greedy:['큰 상금은 내 거야.','다 이길 거야.'],safe:['작은 건 양보할게요.','아껴 두는 중이에요.'],calc:['남은 카드를 세고 있습니다.','순서대로 갑니다.'],
  bluff:['이번엔 9 낸다!','큰 카드 아직 많아.'],loyal:['정직하게 갑니다.','숨길 것도 없네요.'],fox:['네가 뭘 낼지 알 것 같은데.','한 끗 차이로 가져갈게.'],coward:['저, 이번엔 작은 거…','큰 건 무서워요…']};
const CARD=(v,c='')=>`<span class="duel9-cd ${c}">${v}</span>`;

LS.register({
  id:'duel9',title:'숫자 결투',cat:'cliff',players:2,range:[2,2],sim:d9Sim,
  desc:'1~9 카드를 몰래 내 상금 카드를 따는 1:1 수읽기. 낸 두 카드는 매 판 공개.',
  goal:"상금 합을 상대보다 크게",core:["둘 다 1~9 카드를 한 벌씩 가져요. 상금 카드가 한 장씩 펼쳐져요.","몰래 한 장씩 내서 큰 수가 상금을 가져가요. 낸 카드는 다시 못 써요.","판이 끝나면 낸 두 카드를 공개해요. 상대가 쓴 카드가 보여요."],
  // 연습 한 판(공용 틀: index.html prStep — 「?」 규칙 창에서 시작, 기록 안 남음). 늘 같은 시드로 두 판
  practice:{seed:5,steps:[
    ['.duel9-c[data-v="9"]','카드 1~9는 한 번씩만 써요. 가장 큰 「9」를 골라 보세요.'],
    ['#pbar .btn','「9 내기」를 누르세요. 상대도 몰래 한 장을 내요.'],
    ['#pbar .btn','두 카드가 공개됐어요. 큰 수가 상금을 가져가요. 「다음 판」을 누르세요.'],
    ['.duel9-c[data-v="1"]','이번엔 「1」을 골라 보세요. 이미 쓴 9는 꺼졌어요.'],
    ['#pbar .btn','「1 내기」를 누르세요.']],
    end:'9판 동안 상금 합이 큰 쪽이 이겨요. 상대가 이미 쓴 카드는 위 줄에 표시돼요.'},
  ref:`<h4>한 판 결과</h4><table><tr><td>내 카드가 큼</td><td>상금(+이월)이 내 점수</td></tr><tr><td>같은 수</td><td>상금이 다음 판에 더해져요(마지막 판이면 사라져요)</td></tr></table>
<p class="mu">카드 1~${D9_N} 한 벌씩, 상금 1~${D9_N} 한 장씩(합 ${D9_N*(D9_N+1)/2}). 끝나면 상금 합이 큰 쪽, 같으면 이긴 판이 많은 쪽이에요.</p>
<h4>판 위 표시</h4><table><tr><td>기록 칸 큰 숫자</td><td>그 판 상금</td></tr><tr><td>작은 a:b</td><td>내 카드 : 상대 카드</td></tr><tr><td>칸 색</td><td>초록 내가 땀 · 빨강 상대가 땀 · 금색 비김</td></tr><tr><td>줄 그은 숫자</td><td>상대가 이미 쓴 카드</td></tr></table>`,
  rules:`<ol><li>둘 다 1~9 숫자 카드를 한 벌씩 가져요. 상금 카드 1~9도 섞어서 한 장씩 펼쳐요.</li>
<li>매 판 몰래 카드 한 장을 내요. <b>큰 수</b>를 낸 사람이 상금 점수를 가져가요. 낸 카드는 다시 못 써요.</li>
<li>같은 수면 아무도 못 가져가고 상금은 <b>다음 판에 더해져요</b>(마지막 판이면 사라져요).</li>
<li>판이 끝나면 두 사람이 낸 카드를 <b>모두 공개</b>해요. 상대가 쓴 카드는 지워져 보여요.</li>
<li>9판 뒤 상금 합이 큰 사람이 1위. 같으면 이긴 판이 많은 쪽이에요.</li></ol>`,
  intro:{kick:'CLIFF 02',slides:[
    {art:`<div class="tcard"><div class="kick">CLIFF 02</div><div class="tt serif">숫자 결투</div><div class="ts">CLIFF MATCH · 1:1</div><div class="ln2"></div></div>`,line:'벼랑 끝 두 번째 게임을 소개하겠습니다.'},
    {art:`<div class="duel9-fan">${[1,2,3,4,5,6,7,8,9].map((v,i)=>`<span class="duel9-cd" style="animation-delay:${i*60}ms">${v}</span>`).join('')}</div>`,
     line:'두 분 모두 1부터 9까지 숫자 카드를 한 벌씩 가집니다.',memo:'한 번 낸 카드는 다시 쓸 수 없습니다.'},
    {art:`<div class="duel9-demo"><span class="duel9-cd duel9-back">?</span><div class="duel9-pz"><small>상금</small><b>7</b></div><span class="duel9-cd duel9-back">?</span></div>`,
     line:'가운데에 상금 카드가 한 장씩 펼쳐집니다. 몰래 한 장씩 내서, 큰 수를 낸 쪽이 상금을 가져갑니다.',memo:'같은 수면 상금은 다음 판에 더해집니다.'},
    {art:`<div class="tlw"><div class="tl"><span>나 5</span>vs<span>상대 7</span></div><div class="tlb">→ 패배 · 두 카드 공개</div></div>`,
     line:'두 사람이 카드를 내면, 판이 끝날 때 두 카드를 모두 공개합니다.',memo:'상대가 어느 상금에 어떤 카드를 냈는지 볼 수 있습니다.'},
    {art:`<div class="duel9-fan">${[1,2,3,4,5,6,7,8,9].map(v=>CARD(v,v===7||v===2?'duel9-x':'')).join('')}</div>`,
     line:'상대가 쓴 카드는 지워져 보입니다. 다시 쓸 수 없습니다.',memo:'상대에게 남은 카드를 셀 수 있습니다.'},
    {art:`<div class="tlw"><div class="castrow">${mono(CAST[0])}<span class="duel9-vs">VS</span>${mono(CAST[6])}</div><div class="kick">1 : 1</div></div>`,line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.duel9-sc{display:grid;grid-template-columns:1fr auto 1fr;gap:8px;align-items:center;margin-bottom:8px}
.duel9-pl{display:flex;align-items:center;gap:7px;border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:5px 8px;min-width:0}
.duel9-pl.duel9-me{border-color:rgba(236,210,154,.4)}
.duel9-pl div{min-width:0;line-height:1.25}.duel9-pl b{display:block;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.duel9-pl span{font-size:11px;color:var(--mu)}.duel9-pl em{font-style:normal;font-size:18px;font-weight:900;color:var(--gold2);margin-left:auto}
.duel9-vs{font-size:11px;font-weight:900;color:var(--gold);letter-spacing:.1em}
.duel9-mid{display:flex;align-items:center;gap:10px;margin-bottom:8px}
.duel9-pz{flex:none;width:64px;height:76px;border:1px solid var(--gold2);border-radius:10px;display:grid;place-items:center;align-content:center;background:linear-gradient(180deg,#221d12,#121014);box-shadow:0 0 18px rgba(201,164,92,.25)}
.duel9-pz small{font-size:11px;color:var(--mu)}.duel9-pz b{font-size:30px;font-weight:900;color:var(--gold2);line-height:1.1}.duel9-pz i{font-style:normal;font-size:11px;color:var(--gold)}
.duel9-hs{flex:1;min-width:0;display:grid;grid-template-columns:repeat(9,minmax(0,1fr));gap:3px}
.duel9-h{border:1px solid rgba(255,255,255,.08);border-radius:6px;text-align:center;padding:3px 0;font-size:12px;font-weight:800;color:var(--mu);line-height:1.3;min-height:38px}
.duel9-h small{display:block;font-size:11px;font-weight:700;letter-spacing:-.5px;white-space:nowrap}
.duel9-h.duel9-w{border-color:var(--grn);color:var(--grn)}.duel9-h.duel9-l{border-color:var(--red);color:var(--red)}.duel9-h.duel9-t{border-color:var(--gold);color:var(--gold)}
.duel9-h.duel9-now{border-color:var(--gold2);color:var(--gold2)}
.duel9-op{display:flex;align-items:center;gap:6px;margin-bottom:8px;font-size:11.5px;color:var(--mu)}
.duel9-op>span:first-child{flex:none;white-space:nowrap;line-height:1.25;max-width:76px;overflow:hidden;text-overflow:ellipsis}.duel9-op small{display:block;font-size:11px}
.duel9-oc{flex:1;display:grid;grid-template-columns:repeat(9,minmax(0,1fr));gap:3px}
.duel9-cd{display:grid;place-items:center;height:26px;border:1px solid var(--line);border-radius:6px;font-weight:900;font-size:13px;color:var(--gold2);background:#15151a;animation:fin .4s backwards}
.duel9-cd.duel9-x{color:var(--red);text-decoration:line-through;border-color:rgba(224,87,77,.5);background:#1a1012}
.duel9-cd.duel9-dim{opacity:.35}
.duel9-hand{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;margin-top:8px}
.duel9-c{min-height:44px;border:1px solid var(--line);border-radius:10px;background:linear-gradient(180deg,#1b1b22,#111116);font-size:20px;font-weight:900;color:var(--gold2);position:relative}
.duel9-c:disabled{opacity:.6;cursor:default}.duel9-c.duel9-used{opacity:.16}
.duel9-c[aria-pressed="true"]{border-color:var(--gold2);background:#2a2314;box-shadow:0 0 0 2px rgba(236,210,154,.35)}
.duel9-fan{display:grid;grid-template-columns:repeat(9,30px);gap:5px}.duel9-fan .duel9-cd{height:42px;font-size:17px}
.duel9-demo{display:flex;align-items:center;gap:16px}.duel9-demo .duel9-cd{width:46px;height:62px;font-size:22px}
.duel9-back{color:#b9a0f5!important;background:repeating-linear-gradient(45deg,#17151f,#17151f 4px,#1d1a27 4px,#1d1a27 8px)!important}
@media (max-width:359px){.duel9-fan{grid-template-columns:repeat(9,26px);gap:4px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    const S=d9New(await ctx.rs('s'),ctx.players,(await ctx.hs('pz'))||(()=>0)),me=S.P.find(p=>p.me),op=S.P.find(p=>!p.me),oi=ctx.players.find(p=>p.id===op.id),mi=ctx.players.find(p=>p.me);
    // 참고표 창: 아직 안 가져간 상금(지금 판 포함). 1~9 중 지난 상금을 뺀 것이라 순서 없이 숫자만 보여 준다
    ctx.live(()=>{const r=S.prizes.slice(S.round).sort((a,b)=>a-b);return r.length?`<h4>남은 상금 (지금 판 포함)</h4><p>${r.join(' · ')} → 합 ${r.reduce((a,b)=>a+b,0)}${S.carry?` + 이월 ${S.carry}`:''}</p>`:''});
    ctx.body.innerHTML=`<div class="duel9-sc"></div><div class="duel9-mid"><div class="duel9-pz"></div><div class="duel9-hs"></div></div><div class="duel9-op"><span>${esc(oi.name)}<small></small></span><div class="duel9-oc"></div></div>`;
    ctx.body.appendChild(ctx.talk);
    const hand=document.createElement('div');hand.className='duel9-hand';ctx.body.appendChild(hand);
    const q=s=>ctx.body.querySelector(s);
    const drawSc=()=>{q('.duel9-sc').innerHTML=[me,null,op].map(p=>p?`<div class="duel9-pl${p.me?' duel9-me':''}">${mono(p.me?mi:oi,1)}<div><b>${esc((p.me?mi:oi).name)}</b><span>${p.won}승</span></div><em>${p.score}</em></div>`:'<span class="duel9-vs">VS</span>').join('')};
    const drawMid=()=>{
      const done=S.round>=D9_N;
      q('.duel9-pz').innerHTML=done?'<small>끝</small><b>—</b>':`<small>${S.round+1}판 상금</small><b>${d9Val(S)}</b>${S.carry?`<i>이월 +${S.carry}</i>`:'<i>&nbsp;</i>'}`;
      q('.duel9-hs').innerHTML=Array.from({length:D9_N},(x,i)=>{const h=S.hist[i];
        if(h)return`<div class="duel9-h ${h.winner===me.id?'duel9-w':h.winner?'duel9-l':'duel9-t'}" aria-label="상금 ${h.V}, 나 ${h.cards[me.id]} 상대 ${h.cards[op.id]}">${h.V}<small>${h.cards[me.id]}:${h.cards[op.id]}</small></div>`;
        return`<div class="duel9-h${i===S.round?' duel9-now':''}">${i===S.round?S.prizes[i]:'·'}<small>${i===S.round?'지금':''}</small></div>`}).join('');
      q('.duel9-op small').textContent=`쓴 카드 ${op.used.length}장`;
      q('.duel9-oc').innerHTML=[1,2,3,4,5,6,7,8,9].map(v=>CARD(v,op.known.includes(v)?'duel9-x':'')).join('');
    };
    let sel=null;
    const drawHand=(on)=>{hand.innerHTML=[1,2,3,4,5,6,7,8,9].map(v=>`<button class="duel9-c${me.hand.includes(v)?'':' duel9-used'}" data-v="${v}" aria-pressed="${sel===v}"${!on||!me.hand.includes(v)?' disabled':''} aria-label="${v} 카드">${v}</button>`).join('')};
    // 이번 판 상금만 심판이 공개. 친구 기기는 그 값을 지금 자리로 바꿔 넣는다(남은 상금 묶음은 그대로라 봇·참고표 계산은 같음)
    const pz=async()=>{const v=await ctx.act(null,'p'+S.round,()=>S.prizes[S.round],{ok:v=>S.prizes.slice(S.round).includes(v)}),j=S.prizes.indexOf(v,S.round);S.prizes[j]=S.prizes[S.round];S.prizes[S.round]=v};
    await pz();drawSc();drawMid();drawHand(false);
    ctx.card({kick:'CLIFF 02',big:'숫자 결투',sm:`${D9_N}판 · 큰 수가 상금을 가져갑니다`});
    await ctx.wait(1900);
    while(S.round<D9_N){
      const V=d9Val(S),k=S.round+1;
      ctx.pill(`${k}/${D9_N}판`);drawMid();ctx.picked(null);
      const dl=`${k}번째 상금은 ${S.prizes[S.round]}점입니다.`+(S.carry?` 이월을 더해 ${V}점.`:'');ctx.say(null,dl);
      // 말 사이엔 읽을 시간(0.9초+글자당 0.04초)
      if(op.type!=='human'&&TK(1,k)()<.4){await ctx.wait(900+40*dl.length);const L=LINES[op.type]||LINES.calc;ctx.say(op.id,L[Math.floor(TK(2,k)()*L.length)])}
      // 몰래 동시에: 내 카드부터(온라인이면 방장이 둘 다 낸 뒤 공개), 그다음 상대 카드
      let mine;const ck='c'+S.round;
      if(ctx.auto)mine=await ctx.act(me.id,ck,async()=>{await ctx.wait(150);return d9Bot(S,{...me,type:me.type||'calc'})},{secret:true,ok:v=>me.hand.includes(v)});
      else{
        sel=null;
        mine=await ctx.act(me.id,ck,()=>ctx.input(res=>{
          drawHand(true);ctx.hint('낼 카드를 고르세요. 판이 끝나면 두 카드가 공개돼요.');
          ctx.bar.innerHTML='<button class="btn" disabled>카드를 고르세요</button>';const go=ctx.bar.firstChild;
          hand.onclick=e=>{const t=e.target.closest('button');if(!t||t.disabled)return;const v=+t.dataset.v;if(!me.hand.includes(v))return;
            sel=v;drawHand(true);go.disabled=false;go.textContent=`${v} 내기`};
          go.onclick=()=>{if(sel!=null&&me.hand.includes(sel))res(sel)};
        }),{secret:true,ok:v=>me.hand.includes(v)});
        hand.onclick=null;ctx.hint('');
        ctx.bar.innerHTML=`<button class="btn" disabled>${esc(jo(oi.name,"이","가"))} 고르는 중…</button>`;drawHand(false);
      }
      // 상대도 바로 내지 않고 잠깐 고민한다(0.7~1.6초, 차례 띠에 '생각 중…') → 둘 다 고르면 공개
      ctx.picked(me.id);const oc0=await ctx.act(op.id,ck,async()=>{await ctx.think(op.id,700+ctx.R()*900);return d9Bot(S,op)},{secret:true,ok:v=>op.hand.includes(v)});
      ctx.picked(op.id);ctx.bar.innerHTML='';
      const r=me===S.P[0]?d9Play(S,mine,oc0):d9Play(S,oc0,mine);
      if(S.round<D9_N)await pz();
      sel=null;drawHand(false);drawSc();drawMid();
      await ctx.wait(300);
      ctx.flash(r.winner===me.id?'승리':r.winner?'패배':'무승부',r.winner===me.id?'good':r.winner?'bad':'',r.winner===me.id?`상금 ${r.V}점을 얻었습니다`:r.winner?`${jo(oi.name,'이','가')} 상금 ${r.V}점을 가져갑니다`:S.round<D9_N?'상금은 다음 판으로':'상금이 사라집니다');
      const oc=r.cards[op.id];
      if(r.winner===me.id)ctx.say(null,`당신 ${mine}, ${oi.name} ${oc}. 당신의 승리, 상금 ${r.V}점.`);
      else if(r.winner)ctx.say(null,`당신 ${mine}, ${oi.name} ${oc}. ${oi.name}의 승리, 상금 ${r.V}점.`);
      else ctx.say(null,`둘 다 ${mine}, 같은 수입니다. 상금은 ${S.round<D9_N?'다음 판으로 넘어갑니다':'사라집니다'}.`);
      if(ctx.auto)await ctx.wait(120);
      else if(S.round<D9_N)await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">다음 판</button>';ctx.bar.firstChild.onclick=()=>res()});
      ctx.bar.innerHTML='';
    }
    // 순위: 동점이면 무작위라 1위 자리를 심판 값으로(두 기기가 같게). 남이 보낸 값은 점수·이긴 판이 뒤지지 않는지 검사
    const w0=await ctx.act(null,'rk',()=>{const top=d9Rank(S)[0];return S.P.findIndex(p=>p.id===top)},{ok:v=>(v===0||v===1)&&(S.P[1-v].score-S.P[v].score||S.P[1-v].won-S.P[v].won)<=0}); // 동점이면 d9Rank가 부를 때마다 다시 섞여 -1이 나와 판이 멈췄음 → 한 번만 부름(12-18)
    const order=[S.P[w0].id,S.P[1-w0].id],score={};for(const p of S.P)score[p.id]=p.score;
    const win=order[0]===me.id,dr=me.score===op.score&&me.won===op.won; // 상금·이긴 판까지 같으면 무승부(12-18 점검 19번)
    await ctx.wait(1900); // 마지막 판 알림(1.5초)과 대사를 읽은 뒤 최종 결과
    ctx.turn(null,dr?'무승부':`${win?mi.name:oi.name} 승리`);
    ctx.flash(dr?'무승부':win?'최종 승리':'최종 패배',dr?'':win?'good':'bad',`상금 ${me.score} 대 ${op.score}`);
    await ctx.wait(1600);
    if(!ctx.auto)await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()});
    ctx.bar.innerHTML='';
    ctx.done({order,tie:d9Tie(S,order),score,unit:'점',draw:dr,mine:[['상금',me.score],['이긴 판',me.won+'판'],['상대 상금',op.score]],note:`${oi.name}의 카드: ${op.used.join(' · ')}`,review:d9Review(S,id=>id===me.id?'나':oi.name)});
  }
});
})();
