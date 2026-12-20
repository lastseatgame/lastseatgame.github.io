(()=>{
// CORE START — 정면 승부 규칙(화면과 상관없음, sim/chicken.test.js가 이 구간을 읽는다)
// 12-07 규칙 고침(대표 승인): 무게를 매번 뽑던 것을 1~6 무게 카드 한 벌로. 승부마다 한 장을 몰래 골라 쓰고, 쓴 카드는 승부 뒤 모두에게 공개
// (전엔 '무게 3 이상이면 끝까지 버티고 아니면 바로 피하기'가 리그 평균 75%·최저 47%로 아무에게도 안 졌다)
const CK_ROUNDS=6,CK_START=20,CK_STAKE=[1,2,3],CK_CRASH=8,CK_TURNS=3,CK_W=6;
const CK_ALL=Array.from({length:CK_W},(x,i)=>i+1);
// 대진표: 2명은 같은 짝 6번, 3명은 세 짝을 두 바퀴(한 명은 쉼), 4명은 두 짝씩 세 판을 두 바퀴
function ckPairs(n){
  const lap={2:[[[0,1]]],3:[[[0,1]],[[0,2]],[[1,2]]],4:[[[0,1],[2,3]],[[0,2],[1,3]],[[0,3],[1,2]]]}[n];
  if(!lap)throw new Error('정면 승부는 2~4명');
  return Array.from({length:CK_ROUNDS},(x,i)=>lap[i%lap.length]);
}
function ckNew(R,players){
  return{R,round:0,bank:0,pairs:ckPairs(players.length),hist:[],
    P:players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,chips:CK_START,win:0,lose:0,crash:0,acts:0,holds:0,late:0,lateHold:0,peace:{},seen:{},hand:CK_ALL.slice(),shown:[],mood:R()}))}; // hand: 남은 무게 카드(나만 앎), shown: 쓴 카드(모두 앎), mood: 이 판의 성격 세기
}
// 상대가 지금 낸 무게일 수 있는 것 = 아직 공개 안 된 카드(모두가 셀 수 있음)
const ckLeft=o=>CK_ALL.filter(w=>!o.shown.includes(w));
// 두 사람이 고른 무게 카드로 승부 시작(카드는 손에서 빠지고, 끝나면 공개)
function ckMatch(S,a,b,wa,wb){
  for(const[p,w]of[[a,wa],[b,wb]])if(!p.hand.includes(w))throw new Error(p.id+' 없는 무게 '+w);
  a.hand.splice(a.hand.indexOf(wa),1);b.hand.splice(b.hand.indexOf(wb),1);
  return{a,b,w:{[a.id]:wa,[b.id]:wb},t:0,log:[],res:null};
}
// 한 턴: ha/hb = 버티면 true. 끝나면 결과를, 둘 다 버텨 한 칸 가까워지면 null
function ckStep(S,M,ha,hb){
  if(M.res)throw new Error('이미 끝난 승부');
  const{a,b}=M,k=M.t;ha=!!ha;hb=!!hb;
  for(const[p,h]of[[a,ha],[b,hb]]){p.acts++;if(h)p.holds++;if(k===CK_TURNS-1){p.late++;if(h)p.lateHold++}}
  M.log.push([ha,hb]);
  if(ha&&hb&&k<CK_TURNS-1){M.t++;return null}
  let res;
  if(ha&&hb){
    const wa=M.w[a.id],wb=M.w[b.id];
    a.crash++;b.crash++;
    if(wa===wb){const x=ckPay(S,a,CK_CRASH/2)+ckPay(S,b,CK_CRASH/2);res={kind:'crash',winner:null,loser:null,lost:x}}
    else{const L=wa<wb?a:b,W=L===a?b:a;W.win++;L.lose++;res={kind:'crash',winner:W.id,loser:L.id,lost:ckPay(S,L,CK_CRASH)}}
  }else if(!ha&&!hb){res={kind:'both',winner:null,loser:null};a.peace[b.id]=b.peace[a.id]=k===0}
  else{const W=ha?a:b,L=ha?b:a,amt=Math.min(CK_STAKE[k],L.chips);L.chips-=amt;W.chips+=amt;W.win++;L.lose++;res={kind:'swerve',winner:W.id,loser:L.id,amt}}
  // 끝난 뒤 두 무게 카드 공개(모두가 남은 카드를 센다) → 직접 붙은 상대가 무게 몇으로 몇 턴 버텼는지도 기억
  a.shown.push(M.w[a.id]);b.shown.push(M.w[b.id]);
  for(const[p,o,i]of[[a,b,1],[b,a,0]])(p.seen[o.id]=p.seen[o.id]||[]).push({w:M.w[o.id],acts:M.log.map(x=>x[i])});
  res.t=k;M.res=res;S.hist.push({r:S.round,M});return res;
}
function ckPay(S,p,x){const v=Math.min(x,p.chips);p.chips-=v;S.bank+=v;return v}
// 봇: 이 상대와 지난 승부(끝나면 무게 공개)로 상대 버릇 = 턴마다 '무게 몇 이상이면 버티나'(문턱 3개)를 짐작하고,
// 상대 무게는 아직 공개 안 된 카드 중 하나로 보고 지금 피할 때와 버틸 때(몇 턴 더 갈지)의 칩 차이 기대값을 따진다.
// 성격은 버티기 쪽 덤(칩): 욕심은 더 버티고 겁쟁이·짠돌이는 더 피한다. 덤의 세기는 판마다 mood로 흔들린다
const CK_PRI=[3,.5,4.5],CK_U=[2,5]; // 처음 믿음: 턴마다 문턱이 비슷하고(3) 무게 4~5 근처(.5, 4.5)인 상대 · 점수 상황 휨 세기
const CK_POL=[];for(let x=1;x<=CK_W+1;x++)for(let y=x;y<=CK_W+1;y++)for(let z=y;z<=CK_W+1;z++)CK_POL.push([x,y,z,Math.exp(-CK_PRI[0]*(z-x)-CK_PRI[1]*Math.abs(x-CK_PRI[2]))]); // CK_W+1 = 그 턴엔 안 버팀, [3]=처음 믿음
const CK_EPS=.05,CK_BIAS={greedy:[1.5,.5,0],safe:[-.5,-.5,-.5],calc:[0,0,0],bluff:[1.2,.5,0],loyal:[0,0,0],fox:[.3,.3,.3],coward:[-.5,-1,-1.5]};
const CK_POST=new WeakMap();
const ckH=(pol,w,k)=>w>=pol[k]?1-CK_EPS:CK_EPS; // 문턱 pol인 상대가 무게 w로 k턴에 버틸 확률
// [지금 피하기, 가장 좋은 '버티다 피하기/끝까지']의 값. 값 = 칩 차이를 점수 상황으로 휜 것: 앞서면 안전하게, 뒤지면 모험(남은 승부가 적을수록 세게)
// 상대가 이번에 낸 무게 카드 어림: 아직 공개 안 된 카드 중에서, 공개된 순서로 짐작한 버릇(큰 것부터·작은 것부터·섞어서)대로
const CK_ORDK={rnd:.5,hit:.9};
function ckOppW(o){
  const lw={hi:Math.log((1-CK_ORDK.rnd)/2),lo:Math.log((1-CK_ORDK.rnd)/2),rnd:Math.log(CK_ORDK.rnd)};
  for(let i=0;i<o.shown.length;i++){const L=CK_ALL.filter(w=>!o.shown.slice(0,i).includes(w)),x=o.shown[i],n=L.length;if(n<2)continue;
    lw.rnd-=Math.log(n);for(const[e,t]of[['hi',L[n-1]],['lo',L[0]]])lw[e]+=Math.log(x===t?CK_ORDK.hit:(1-CK_ORDK.hit)/(n-1))}
  const mx=Math.max(lw.hi,lw.lo,lw.rnd),pe={hi:Math.exp(lw.hi-mx),lo:Math.exp(lw.lo-mx),rnd:Math.exp(lw.rnd-mx)},z=pe.hi+pe.lo+pe.rnd,L=ckLeft(o),n=L.length;
  return L.map((w,i)=>[w,(pe.rnd/n+(n<2?pe.hi+pe.lo:pe.hi*(i===n-1?CK_ORDK.hit:(1-CK_ORDK.hit)/(n-1))+pe.lo*(i===0?CK_ORDK.hit:(1-CK_ORDK.hit)/(n-1))))/z]);
}
function ckEV(S,M,p){
  const o=M.a.id===p.id?M.b:M.a,w=M.w[p.id],k=M.t,seen=p.seen[o.id]||[],ev=new Array(CK_TURNS+1-k).fill(0),cand=ckOppW(o),
    L=p.chips-o.chips,sc=CK_U[0]+CK_U[1]*Math.sqrt(Math.max(0,CK_ROUNDS-1-S.round)),U={},u=d=>U[d]??=sc*Math.tanh((L+d)/sc);let Z=0;
  let post=CK_POST.get(seen);
  if(!post||post.n!==seen.length){ // 상대 버릇 믿음은 승부가 끝날 때만 바뀌니 한 번만 센다
    const pw=CK_POL.map(pol=>{let pp=pol[3];for(const r of seen)r.acts.forEach((h,j)=>{const q=ckH(pol,r.w,j);pp*=h?q:1-q});return pp}),mx=Math.max(...pw);
    post={n:seen.length,P:CK_POL.map((pol,i)=>[pol,pw[i]]).filter(x=>x[1]>mx*1e-3)};if(p.seen[o.id])CK_POST.set(seen,post);
  }
  for(const[pol,pp]of post.P){
    for(const[wo,pw]of cand){
      let q=pp*pw;for(let j=0;j<k;j++)q*=ckH(pol,wo,j); // 상대는 지금까지 버텼다
      Z+=q;
      for(let s=k;s<=CK_TURNS;s++){let v=0,alive=1; // s턴에 피함(CK_TURNS=끝까지)
        for(let j=k;j<CK_TURNS&&alive;j++){const h=ckH(pol,wo,j);
          if(j===s){v+=alive*(h*u(-2*CK_STAKE[j])+(1-h)*u(0));alive=0}else{v+=alive*(1-h)*u(2*CK_STAKE[j]);alive*=h}}
        if(alive)v+=alive*u(w>wo?CK_CRASH:w<wo?-CK_CRASH:0);
        ev[s-k]+=q*v}
    }
  }
  return[ev[0]/Z,Math.max(...ev.slice(1))/Z];
}
function ckBot(S,M,p){
  const o=M.a.id===p.id?M.b:M.a,w=M.w[p.id],k=M.t,R=S.R,t=p.type in CK_BIAS?p.type:'calc',md=p.mood??.5;
  if(t==='loyal'&&k===0&&(w<=2||p.peace[o.id]))return w>=4; // 말한 대로: 가벼우면 처음에 피하고, 함께 피해 준 상대에겐 먼저 양보
  if(R()<.06)return R()<.5; // 가끔 마음대로
  const[sw,hd]=ckEV(S,M,p),bias=CK_BIAS[t][k]*(.5+md)+(md-.5); // 욕심·허풍선은 앞 턴에 세게 버티고, 겁쟁이는 갈수록 겁낸다
  return hd+bias>sw;
}
// 봇의 무게 카드 고르기: 성격마다 쓰는 차례 버릇이 다르다(욕심은 무거운 것부터, 겁쟁이·짠돌이는 무거운 걸 아껴 둠, 나머지는 섞어서)
const CK_ORD={greedy:.4,safe:-.3,coward:-.5};
function ckCard(S,p){
  const h=p.hand,b=(CK_ORD[p.type]||0)*(.5+(p.mood??.5)),ws=h.map(w=>Math.exp(b*w));
  let r=S.R()*ws.reduce((x,y)=>x+y,0);for(let i=0;i<h.length;i++){r-=ws[i];if(r<=0)return h[i]}return h[h.length-1];
}
// 같은 판의 다른 짝(봇끼리)은 끝까지 한 번에
function ckAuto(S,M,f){let r=null;while(!r)r=ckStep(S,M,f(M.a),f(M.b));return r}
function ckRank(S){return shuffle(S.P.slice(),S.R).sort((a,b)=>b.chips-a.chips||b.win-a.win).map(p=>p.id)}
function ckSim(R,players){
  const S=ckNew(R,players);
  for(const pr of S.pairs){for(const[x,y]of pr){const a=S.P[x],b=S.P[y],M=ckMatch(S,a,b,ckCard(S,a),ckCard(S,b));ckAuto(S,M,p=>ckBot(S,M,p))}S.round++}
  const score={};for(const p of S.P)score[p.id]=p.chips;const o=ckRank(S);return{order:o,tie:ckTie(S,o),score};
}
// 판 기록: 승부마다 두 사람의 무게 카드와 턴별 행동(버=버팀, 피=피함), 결과. N(id)=보일 이름
function ckReview(S,N){
  const act=(M,i)=>M.log.map(x=>x[i]?'버':'피').join(''),o=['승부. 이름 무게 행동(버=버팀 피=피함) → 결과'];
  for(const{r,M}of S.hist){const{a,b,res:x}=M;
    o.push(`${r+1}. ${N(a.id)} ${M.w[a.id]} ${act(M,0)} : ${N(b.id)} ${M.w[b.id]} ${act(M,1)} → `+
      (x.kind==='both'?'둘 다 피함':x.kind==='swerve'?`${N(x.winner)} +${x.amt}칩`:x.winner?`충돌, ${N(x.loser)} −${x.lost}칩`:`충돌, 둘 다 −${CK_CRASH/2}칩`))}
  return o;
}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const ckTie=(S,o)=>{const c=(a,b)=>b.chips-a.chips||b.win-a.win,P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
const EXPORT={ckTie,CK_ROUNDS,CK_START,CK_STAKE,CK_CRASH,CK_TURNS,CK_W,ckPairs,ckNew,ckLeft,ckOppW,ckMatch,ckStep,ckEV,ckBot,ckCard,ckAuto,ckRank,ckSim,ckReview};
// CORE END

const CAR=c=>`<svg viewBox="0 0 44 22" aria-hidden="true"><path d="M2 16v-4.5l6-1.5 6-6h13l8 6 7 1.5v4.5z" fill="${c}"/><path d="M15.5 6h5v4h-9zM22.5 6h4l5 4h-9z" fill="#0d0d11" opacity=".55"/><circle cx="12" cy="17" r="3.4" fill="#0d0d11" stroke="${c}" stroke-width="1.4"/><circle cx="33" cy="17" r="3.4" fill="#0d0d11" stroke="${c}" stroke-width="1.4"/></svg>`;
const PIPS=w=>`<span class="chicken-pip">${[1,2,3,4,5,6].map(i=>`<i class="${i<=w?'chicken-f':''}"></i>`).join('')}</span>`;
// 승부 전 봇 한마디(의리는 무게를 정직하게, 허풍선은 늘 무겁다고, 여우는 반반)
function ckLine(p,w,R){
  switch(p.type){
    case'greedy':return'비켜. 난 안 피해.';
    case'safe':return w>=4?'오늘은 차가 좀 묵직하네요.':'조심히 갑시다.';
    case'bluff':return R()<.5?'내 차는 탱크야. 무게 6!':'끝까지 밟는다!';
    case'loyal':return w>=4?'제 차 무거워요. 피하세요.':w<=2?'제 차 가벼워요. 같이 피해요.':'보통 무게예요. 정직하게 갈게요.';
    case'fox':return R()<.5?'가벼운 차야… 믿어?':'이번엔 무거운 차지.';
    case'coward':return w>=4?'…이번엔 안 피할지도 몰라요.':'저, 저는 피할 거예요…';
    default:return'확률대로 갑니다.';
  }
}
const WIN={greedy:'역시 내가 이긴다.',safe:'이 정도면 충분해요.',calc:'예상대로입니다.',bluff:'봤지? 탱크라니까.',loyal:'정직하게 이겼어요.',fox:'속았지?',coward:'어, 어쩌다 이겼네요…'};
const LF=(used,now)=>CK_ALL.map(w=>`<i class="${used.includes(w)?'chicken-u':w===now?'chicken-n':''}">${w}</i>`).join('');
const POS=[0,.2,.38,.47]; // 차 가운데가 길 양끝에서 안쪽으로 들어오는 비율

LS.register({
  id:'chicken',title:'정면 승부',cat:'cliff',players:2,range:[2,4],sim:ckSim,
  desc:'무게 카드 1~6을 한 장씩 골라 마주 달려요. 피할지 버틸지, 둘 다 버티면 가벼운 차가 크게 잃어요.',
  goal:"무게 카드를 골라 쓰며 칩 지키기",core:["승부마다 무게 카드(1~6) 한 장을 몰래 내요. 쓴 카드는 공개돼요.","매 턴 버티기·피하기를 골라요. 먼저 피하면 판돈을 줘요.","끝까지 둘 다 버티면 충돌, 가벼운 차가 수리비 8칩을 내요."],
  rules:`<ol><li>둘이 마주 달리며 매 턴 <b>버티기/피하기</b>를 몰래 골라 동시에 공개해요. 한 승부는 최대 3턴.</li>
<li>한 명만 피하면 피한 사람이 <b>판돈</b>을 상대에게 줘요. 1턴 1칩 · 2턴 2칩 · 3턴 3칩.</li>
<li>둘 다 피하면 주고받는 게 없어요.</li>
<li>3턴에도 둘 다 버티면 <b>충돌</b>: 수리비 8칩을 <b>가벼운 차</b>가 다 내요. 무게가 같으면 4칩씩.</li>
<li>모두 <b>무게 카드 1~6</b>을 한 벌씩 가져요. 승부마다 한 장을 몰래 골라 내고, 쓴 카드는 다시 못 써요.</li>
<li>승부가 끝나면 두 사람이 낸 카드를 <b>모두에게 공개</b>해요.</li>
<li>모두 칩 20개로 승부 6번(3명이면 한 사람 4번). 여럿이면 짝을 바꿔 가며 해요. 칩이 가장 많은 사람이 1위, 같으면 이긴 승부가 많은 쪽이에요.</li></ol>`,
  intro:{kick:'CLIFF 01',slides:[
    {art:`<div class="tcard"><div class="kick">CLIFF 01</div><div class="tt serif">정면 승부</div><div class="ts">CLIFF MATCH · 2~4인</div><div class="ln2"></div></div>`,line:'벼랑 끝 첫 번째 게임을 소개하겠습니다.'},
    {art:`<div class="chicken-demo"><div class="chicken-dcar">${CAR('#e3b84a')}</div><div class="chicken-dd"><b>3</b>칸</div><div class="chicken-dcar chicken-flip">${CAR('#e0566f')}</div></div>`,
     line:'두 대의 차가 마주 보고 달립니다. 매 턴, 버틸지 피할지 몰래 고릅니다.',memo:'두 사람의 선택은 동시에 공개됩니다.'},
    {art:`<div class="chicken-stk chicken-big">${[1,2,3].map(k=>`<div class="chicken-sb" style="animation-delay:${k*90}ms"><small>${k}턴</small><b>${k}</b></div>`).join('')}</div>`,
     line:'먼저 피한 사람은 판돈을 상대에게 줍니다. 늦게 피할수록 판돈이 커집니다.',memo:'둘 다 피하면 주고받는 칩이 없습니다.'},
    {art:`<div class="chicken-demo"><div class="chicken-dcar">${CAR('#e3b84a')}<small>무게 4</small></div><div class="chicken-bang">충돌</div><div class="chicken-dcar chicken-flip">${CAR('#e0566f')}<small>무게 2</small></div></div>`,
     line:'셋째 턴에도 둘 다 버티면 충돌입니다. 수리비 8칩은 가벼운 차가 모두 냅니다.',memo:'무게가 같으면 4칩씩 나눠 냅니다.'},
    {art:`<div class="tlw"><div class="chicken-lf chicken-big"><span>${LF([6,2],3)}</span></div><div class="tlb">쓴 카드 6·2 공개 · 이번엔 3을 냄</div></div>`,
     line:'모두 무게 카드 1부터 6까지 한 벌을 가집니다. 승부마다 한 장을 몰래 골라 냅니다.',memo:'쓴 카드는 승부가 끝나면 모두에게 공개되고, 다시 쓸 수 없습니다.'},
    {art:`<div class="tlw"><div class="castrow">${CAST.slice(0,4).map(p=>mono(p)).join('')}</div><div class="kick">CLIFF</div></div>`,line:'그럼, 게임을 시작하겠습니다.',memo:'모두 칩 스무 개로 승부 여섯 번을 합니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.chicken-ps{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:6px;margin-bottom:8px}
.chicken-p{border:1px solid rgba(255,255,255,.07);border-radius:10px;padding:5px 4px;display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:5px;align-items:center;background:rgba(255,255,255,.02);opacity:.55;transition:opacity .2s,border-color .2s}
.chicken-p .mono{grid-row:span 2}
.chicken-p b{font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.chicken-p span{font-size:11px;color:var(--mu);white-space:nowrap}.chicken-p span em{font-style:normal;color:var(--gold2);font-weight:800}
.chicken-p.chicken-on{opacity:1;border-color:var(--line)}.chicken-p.chicken-me{border-color:rgba(236,210,154,.4)}
.chicken-road{position:relative;height:100px;border-radius:12px;border:1px solid var(--line);background:linear-gradient(180deg,#121217,#0c0c10);overflow:hidden;margin-bottom:8px}
.chicken-road::before{content:"";position:absolute;left:0;right:0;top:50%;border-top:2px dashed rgba(224,193,128,.22)}
.chicken-car{position:absolute;top:50%;transform:translate(-50%,-50%);width:66px;text-align:center;transition:left .55s ease,transform .5s ease,opacity .5s}
.chicken-car svg{width:44px;height:22px;display:block;margin:0 auto}
.chicken-car.chicken-r svg{transform:scaleX(-1)}
.chicken-car small{display:block;font-size:11px;color:var(--mu);white-space:nowrap;line-height:1.3}
.chicken-car small b{color:var(--tx)}
.chicken-car .chicken-tag{display:inline-block;font-size:11px;font-weight:900;border-radius:6px;padding:0 6px;line-height:17px;height:17px;white-space:nowrap;color:#1a140a;background:var(--gold2)}
.chicken-car .chicken-tag:empty{visibility:hidden}
.chicken-car .chicken-tag.chicken-no{background:#3a3a44;color:var(--tx)}
.chicken-car.chicken-l.chicken-sw{transform:translate(-50%,-68%) rotate(-14deg);opacity:.5}
.chicken-car.chicken-r.chicken-sw{transform:translate(-50%,-32%) rotate(14deg);opacity:.5}
.chicken-boom{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) scale(.3);opacity:0;font-weight:900;font-size:20px;color:#fff;background:var(--crim);border-radius:10px;padding:2px 10px;transition:transform .3s,opacity .3s;z-index:2}
.chicken-boom.chicken-go{transform:translate(-50%,-50%) scale(1);opacity:1}
.chicken-stk{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:8px}
.chicken-sb{border:1px solid var(--line);border-radius:9px;text-align:center;padding:3px 2px;opacity:.45}
.chicken-sb small{display:block;font-size:11px;color:var(--mu)}.chicken-sb b{font-size:16px;color:var(--gold2);line-height:1.2}
.chicken-sb.chicken-now{opacity:1;border-color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.25)}
.chicken-sb.chicken-x b{color:var(--red)}
.chicken-stk.chicken-big{grid-template-columns:repeat(3,64px);gap:10px}.chicken-big .chicken-sb{opacity:1;padding:8px 2px;animation:fin .4s backwards}.chicken-big .chicken-sb b{font-size:24px}
.chicken-lf{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px}
.chicken-lf>div{min-width:0}.chicken-lf small{display:block;font-size:11px;color:var(--mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-bottom:2px}
.chicken-lf span{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:3px}
.chicken-lf i{font-style:normal;text-align:center;font-size:12px;font-weight:900;line-height:20px;border:1px solid var(--line);border-radius:5px;color:var(--gold2)}
.chicken-lf i.chicken-u{color:var(--red);text-decoration:line-through;border-color:rgba(224,87,77,.4);opacity:.6}
.chicken-lf i.chicken-n{background:var(--gold2);color:#1a140a;border-color:var(--gold2)}
.chicken-lf.chicken-big{display:block}.chicken-lf.chicken-big span{grid-template-columns:repeat(6,30px);gap:6px}.chicken-big i{font-size:16px;line-height:38px}
.chicken-pip{display:inline-flex;gap:3px;vertical-align:-1px}.chicken-pip i{width:7px;height:9px;border-radius:2px;background:rgba(255,255,255,.14)}.chicken-pip i.chicken-f{background:var(--gold2)}
.tlw .chicken-pip{gap:6px}.tlw .chicken-pip i{width:18px;height:24px;border-radius:4px}
.chicken-demo{display:flex;align-items:center;gap:14px}
.chicken-dcar{text-align:center}.chicken-dcar svg{width:84px;height:42px;display:block}.chicken-dcar small{font-size:12px;color:var(--mu)}
.chicken-flip svg{transform:scaleX(-1)}
.chicken-dd{font-size:12px;color:var(--mu)}.chicken-dd b{font-size:24px;color:var(--gold2);margin-right:2px}
.chicken-bang{font-weight:900;color:#fff;background:var(--crim);border-radius:10px;padding:3px 10px;animation:thud .5s}
@media (max-height:740px){.chicken-road{height:94px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    const S=ckNew(ctx.R,ctx.players),me=S.P.find(p=>p.me),info=id=>ctx.players.find(p=>p.id===id),nm=p=>info(p.id).name,who=id=>id===me.id?'당신':info(id).name;
    ctx.body.innerHTML=`<div class="chicken-ps"></div><div class="chicken-road"><div class="chicken-car chicken-l"></div><div class="chicken-car chicken-r"></div><div class="chicken-boom">충돌!</div></div><div class="chicken-stk"></div><div class="chicken-lf"></div>`;
    ctx.body.appendChild(ctx.talk);
    const q=s=>ctx.body.querySelector(s),ps=q('.chicken-ps'),cl=q('.chicken-l'),cr=q('.chicken-r'),boom=q('.chicken-boom'),stk=q('.chicken-stk'),lf=q('.chicken-lf');
    let hot=[];
    const line=async(id,t)=>{ctx.say(id,t);await ctx.wait(900+40*t.length)}; // 다음 줄까지 읽을 시간(0.9초 + 글자당 0.04초)
    const think=id=>ctx.think(id,700+ctx.R()*900); // 봇 생각 0.7~1.6초(차례 띠에 '생각 중…')
    const pick=(id,n)=>{ctx.picked(id);if(S.P.length>2)ctx.turn(null,`${n}/2명 골랐어요`)}; // 3~4명이면 이 승부의 두 명만 센다
    const drawPs=()=>{ps.innerHTML=S.P.map(p=>`<div class="chicken-p${p.me?' chicken-me':''}${hot.includes(p.id)?' chicken-on':''}">${mono(info(p.id),1)}<b>${esc(nm(p))}</b><span>${ctx.ico('chip',null,'칩')} <em>${p.chips}</em> · ${p.win}승</span></div>`).join('')};
    // 무게 카드 줄: 왼쪽·오른쪽 차 주인의 카드 1~6(쓴 카드는 지움, 내가 이번에 낸 카드는 칠함)
    const drawLf=(a,b,M)=>{lf.innerHTML=[a,b].map(p=>`<div><small>${esc(p.me?'내':nm(p))} 무게 카드</small><span>${LF(p.shown,p.me&&M?M.w[p.id]:0)}</span></div>`).join('')};
    const car=(el,p,M,open)=>{const w=M?M.w[p.id]:0;el.innerHTML=`<span class="chicken-tag"></span>${CAR(info(p.id).c)}<small><b>${esc(nm(p))}</b></small><small>무게 ${(p.me||open)&&w?`<b>${w}</b>`:'?'}</small>`};
    const drawStk=(k,res)=>{stk.innerHTML=[1,2,3].map(i=>`<div class="chicken-sb${!res&&i-1===k?' chicken-now':''}"><small>${i}턴 판돈</small><b>${i}</b></div>`).join('')+`<div class="chicken-sb chicken-x${res&&res.kind==='crash'?' chicken-now':''}"><small>충돌 수리비</small><b>${CK_CRASH}</b></div>`};
    const place=(k)=>{cl.style.left=`calc(40px + (100% - 80px) * ${POS[k]})`;cr.style.left=`calc(100% - 40px - (100% - 80px) * ${POS[k]})`}; // 40px: 꺾여 기울어도 길 밖으로 안 나감
    const tag=(el,h)=>{const t=el.querySelector('.chicken-tag');t.className='chicken-tag'+(h?'':' chicken-no');t.textContent=h?'버팀':'피함'};
    // 온라인: 무게 카드·버티기는 정한 사람과 방장만 아는 숨긴 값(hide). 짝 두 명만 내는 값이라 secret(모든 자리가 냄)은 못 쓴다.
    //  턴마다 두 사람 것을 심판 값으로 함께 공개하고, 승부가 끝나는 턴엔 카드도 공개(그 전엔 남의 카드 = null, 손에서 빼기도 공개 때)
    const cAct=(p,key,f)=>ctx.act(p.id,key,f,{hide:true,ok:v=>p.hand.includes(v)});
    const hAct=(p,key,f)=>ctx.act(p.id,key,f,{hide:true,ok:v=>typeof v==='boolean'});
    const got=(p,n,v)=>v!=null?pick(p.id,n):ctx.turn(p.id,`${nm(p)} 고르는 중`);
    const mk=(a,b,wa,wb)=>{const M={a,b,w:{[a.id]:wa,[b.id]:wb},t:0,log:[],res:null};for(const p of[a,b])if(M.w[p.id]!=null)p.hand.splice(p.hand.indexOf(M.w[p.id]),1);return M}; // ckMatch와 같되 모르는 카드(null)는 둠
    // 한 턴 공개: 자리 순서로 [버팀, 버팀] + 끝나는 턴이면 [카드, 카드]. 받은 값은 내가 아는 값과 같은지·카드가 그 사람 손에 있는지 검사
    const open=async(M,key,ha,hb)=>{
      const pr=[M.a,M.b].sort((x,y)=>S.P.indexOf(x)-S.P.indexOf(y)),h={[M.a.id]:ha,[M.b.id]:hb},end=v=>!(v[0]&&v[1]&&M.t<CK_TURNS-1);
      const v=await ctx.act(null,key,()=>{const v=pr.map(p=>h[p.id]);return end(v)?[...v,...pr.map(p=>M.w[p.id])]:v},
        {ok:v=>Array.isArray(v)&&v.length===(end(v)?4:2)&&pr.every((p,i)=>typeof v[i]==='boolean'&&(h[p.id]==null||h[p.id]===v[i])&&(v.length<4||(M.w[p.id]!=null?M.w[p.id]===v[i+2]:p.hand.includes(v[i+2]))))});
      if(v.length>2)pr.forEach((p,i)=>{if(M.w[p.id]==null){M.w[p.id]=v[i+2];p.hand.splice(p.hand.indexOf(v[i+2]),1)}});
      return pr[0]===M.a?[v[0],v[1]]:[v[1],v[0]];
    };
    drawPs();place(0); // 첫 승부 전에도 차 자리를 잡아 둔다(안 잡으면 길 왼쪽 밖에 걸침)
    ctx.card({kick:'CLIFF 01',big:'정면 승부',sm:`승부 ${CK_ROUNDS}번 · 칩 ${CK_START}개로 시작`});
    await ctx.wait(1900);
    for(let r=0;r<CK_ROUNDS;r++){
      ctx.pill(`${r+1}/${CK_ROUNDS} 승부`);
      const pairs=S.pairs[r].map(([x,y])=>[S.P[x],S.P[y]]),mine=pairs.find(pr=>pr.includes(me)),showP=mine||pairs[0];
      const[a,b]=showP[1]===me?[me,showP[0]]:showP;
      hot=[a.id,b.id];drawPs();
      cl.className='chicken-car chicken-l';cr.className='chicken-car chicken-r';boom.classList.remove('chicken-go');
      car(cl,a,null,false);car(cr,b,null,false);place(0);drawStk(0);drawLf(a,b,null);ctx.picked(null);
      await line(null,mine?`${r+1}번째 승부, 상대는 ${nm(b)}입니다.`:`${r+1}번째 승부는 ${nm(a)} 대 ${nm(b)}. 이번엔 쉬십시오.`);
      // 무게 카드 고르기: 나(또는 왼쪽 봇) → 상대 봇이 잠깐 고민한 뒤 고름(둘 다 몰래). 값 이름은 승부·짝(앞 자리 번호)마다 하나
      const x0=Math.min(S.P.indexOf(a),S.P.indexOf(b)),ck=r+'p'+x0;
      const wa=await cAct(a,'c'+ck,a.me&&!ctx.auto?async()=>{
        const w=await ctx.input(done=>{
          ctx.hint('이번 승부에 낼 무게 카드를 고르세요. 쓴 카드는 승부 뒤 공개돼요.');
          ctx.bar.innerHTML=a.hand.map(w=>`<button class="btn" aria-label="무게 ${w} 카드 내기">${w}</button>`).join('');
          [...ctx.bar.children].forEach((x,i)=>{const w=a.hand[i];x.onclick=()=>done(w)});
        });
        ctx.bar.innerHTML='';ctx.hint('');return w;
      }:async()=>{await(a.me?ctx.wait(150):think(a.id));return ckCard(S,a.me?{...a,type:a.type||'calc'}:a)});
      got(a,1,wa);
      const wb=await cAct(b,'c'+ck,async()=>{await think(b.id);return ckCard(S,b)}),M=mk(a,b,wa,wb);got(b,2,wb);
      car(cl,a,M,false);car(cr,b,M,false);drawLf(a,b,M);
      const bt=mine?b:TK(1,r,x0)()<.5?a:b,tk=bt.type!=='human',taunt=tk?ckLine(bt,M.w[bt.id],TK(2,r,x0)):''; // 사람 자리(온라인)는 봇 대사 없음
      if(mine&&r===0){if(tk)await line(bt.id,taunt);ctx.say(null,`당신은 무게 ${M.w[me.id]} 카드를 냈습니다. 피할지 버틸지 고르십시오.`)}
      else if(tk&&(mine||TK(3,r,x0)()<.5))ctx.say(bt.id,taunt);
      let res=null;
      while(!res){
        const k=M.t,hk=ck+'t'+k;drawStk(k);ctx.picked(null);
        const ha0=await hAct(a,'h'+hk,a.me&&!ctx.auto?async()=>{
          const v=await ctx.input(done=>{
            ctx.hint(`피할지 버틸지 고르세요. 내 차 무게 ${M.w[me.id]}, 지금 피하면 상대에게 ${CK_STAKE[k]}칩.`);
            ctx.bar.innerHTML='<button class="btn ghost">피하기</button><button class="btn">버티기</button>';
            const[x,y]=ctx.bar.children;x.onclick=()=>done(false);y.onclick=()=>done(true);
          });
          ctx.bar.innerHTML='';ctx.hint('');return v;
        }:async()=>{await(a.me?ctx.wait(150):think(a.id));return ckBot(S,M,a.me?{...a,type:a.type||'calc'}:a)});
        got(a,1,ha0);
        const hb0=await hAct(b,'h'+hk,async()=>{await think(b.id);return ckBot(S,M,b)});got(b,2,hb0); // 상대도 몰래 고른 뒤 함께 공개
        const[ha,hb]=await open(M,'v'+hk,ha0,hb0);
        res=ckStep(S,M,ha,hb);
        tag(cl,ha);tag(cr,hb);
        if(!res){place(M.t);drawStk(M.t);await line(null,`둘 다 버팁니다. 거리 ${3-M.t}칸.`);continue}
        if(res.kind==='crash'){place(3);await ctx.wait(450);boom.classList.add('chicken-go')}
        else{if(!ha)cl.classList.add('chicken-sw');if(!hb)cr.classList.add('chicken-sw')}
      }
      car(cl,a,M,true);car(cr,b,M,true);tag(cl,M.log.at(-1)[0]);tag(cr,M.log.at(-1)[1]);drawStk(M.t,res);drawLf(a,b,null);
      const W=res.winner&&info(res.winner),Lo=res.loser&&info(res.loser);
      await ctx.wait(600);
      // 결과 알림: 결과 한 줄 + (이긴 봇 한마디 또는 옆 승부) — 합쳐 3줄 이하
      const side=pairs.filter(pr=>pr!==showP);
      // 내 승부의 승패는 화면 가운데에 크게(한 승부에 한 번)
      if(mine&&res.kind!=='both')ctx.flash(!W?'무승부':W.id===me.id?'승리':'패배',W&&W.id===me.id?'good':'bad',
        res.kind==='swerve'?`판돈 ${res.amt}칩`:!W?'충돌 · 무게가 같습니다':W.id===me.id?'충돌 · 상대 차가 더 가벼웠습니다':'충돌 · 내 차가 더 가벼웠습니다');
      if(res.kind==='both')await line(null,`둘 다 피했습니다. 주고받는 칩은 없습니다.`);
      else if(res.kind==='swerve')await line(null,`${jo(who(Lo.id),'이','가')} 피했습니다. 판돈 ${res.amt}칩은 ${who(W.id)}에게 갑니다.`);
      else if(W)await line(null,`충돌! 무게 ${M.w[res.winner]} 대 ${M.w[res.loser]}. ${jo(who(Lo.id),'이','가')} 수리비 ${res.lost}칩을 냅니다.`);
      else await line(null,`충돌! 무게가 같아 둘 다 수리비 ${CK_CRASH/2}칩을 냅니다.`);
      if(W&&W.id!==me.id&&!side.length){const wb=S.P.find(p=>p.id===W.id);if(wb.type!=='human')await line(wb.id,WIN[wb.type]||'…')}
      for(const[x,y]of side){ // 옆 승부(화면 없이 끝까지): 혼자면 봇끼리 ckAuto와 같은 순서, 온라인이면 사람 자리는 그 사람 값을 같은 이름으로 기다림
        const sk=r+'p'+S.P.indexOf(x),M2=mk(x,y,await cAct(x,'c'+sk,()=>ckCard(S,x)),await cAct(y,'c'+sk,()=>ckCard(S,y)));let r2=null;
        while(!r2){const hk=sk+'t'+M2.t,h=[await hAct(x,'h'+hk,()=>ckBot(S,M2,x)),await hAct(y,'h'+hk,()=>ckBot(S,M2,y))];r2=ckStep(S,M2,...await open(M2,'v'+hk,...h))}
        await line(null,`옆 승부 ${nm(x)} ${M2.w[x.id]} 대 ${nm(y)} ${M2.w[y.id]}: `+(r2.kind==='both'?'둘 다 피함':r2.kind==='swerve'?`${nm(S.P.find(p=>p.id===r2.loser))} ${r2.t+1}턴에 피함`:r2.winner?`충돌, ${nm(S.P.find(p=>p.id===r2.loser))} 수리비 ${r2.lost}칩`:'충돌, 무게 같음'));
      }
      S.round++;drawPs();
      if(ctx.auto)await ctx.wait(150);
      else if(r+1<CK_ROUNDS)await ctx.input(done=>{ctx.bar.innerHTML='<button class="btn">다음 승부</button>';ctx.bar.firstChild.onclick=()=>done()});
      ctx.bar.innerHTML='';
    }
    // 끝 순위(칩·이긴 승부가 같으면 무작위)는 심판 값으로 — 온라인 기기마다 같게. 남이 보낸 순서는 자리 번호 순열이고 칩·승 순서가 맞는지 검사
    const n=S.P.length,cmp=(x,y)=>y.chips-x.chips||y.win-x.win,ix=await ctx.act(null,'rk',()=>ckRank(S).map(id=>S.P.findIndex(p=>p.id===id)),
      {ok:v=>Array.isArray(v)&&v.length===n&&new Set(v).size===n&&v.every((i,j)=>Number.isInteger(i)&&i>=0&&i<n&&(!j||cmp(S.P[v[j-1]],S.P[i])<=0))});
    const order=ix.map(i=>S.P[i].id),score={};for(const p of S.P)score[p.id]=p.chips;
    const pos=order.indexOf(me.id)+1,top=info(order[0]),dr=n===2&&!cmp(S.P[0],S.P[1]); // 1:1 칩·이긴 승부까지 같으면 무승부(12-18 점검 19번)
    ctx.turn(null,`${top.name} 1위`);
    ctx.flash(S.P.length>2?`최종 ${pos}위`:dr?'무승부':pos===1?'최종 승리':'최종 패배',dr?'':pos===1?'good':'bad',`남은 칩 ${me.chips}개`);
    await ctx.wait(1600);
    if(!ctx.auto)await ctx.input(done=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>done()});
    ctx.bar.innerHTML='';
    ctx.done({order,tie:ckTie(S,order),score,unit:'칩',draw:dr,mine:[['남은 칩',me.chips],['이긴 승부',me.win],['진 승부',me.lose],['충돌',me.crash]],review:ckReview(S,id=>id===me.id?'나':info(id).name)});
  }
});
})();
