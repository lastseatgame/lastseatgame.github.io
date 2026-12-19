(()=>{
// CORE START — 몰래 응원 경주 규칙(화면과 상관없음, sim/race.test.js가 이 구간을 읽는다)
// 말 6마리가 결승선(12칸)으로 달린다. 각자 응원할 말 2마리를 몰래 정하고, 차례마다 아무 말 하나 +2칸, 다른 말 하나 −1칸.
// 끝나면 응원한 말의 등수로 점수(1등 +5, 2등 +2, 꼴찌 −3).
// (예전엔 말 카드 3장 중 2장을 냈는데 카드 운이 거의 다 정해 읽어도 못 이겼다 → 카드 없이 고르기, 2026-12-06)
const RC_H=6,RC_LEN=12,RC_PTS=[5,2,0,0,0,-3];
const rcHorse=S=>Math.floor(S.R()*RC_H);
function rcNew(R,players){
  const S={R,n:players.length,pos:Array(RC_H).fill(0),at:Array(RC_H).fill(0),tick:0,turn:0,log:[],over:false};
  S.P=players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,back:[],pl:Array(RC_H).fill(0),mi:Array(RC_H).fill(0)}));
  S.turn=Math.floor(R()*S.n);
  S.tb=shuffle([...Array(RC_H).keys()],R); // 같은 칸·같은 차례면 이 순서로(판마다 공개 무작위 — 온라인 기기도 같음). 예전엔 번호 작은 말이 앞이라 6번 말 꼴찌 23.5%·1번 12.5%(12-18 점검 16번)
  return S;
}
const rcCur=S=>S.P[S.turn];
// 응원할 말 고르기: 봇은 아무 두 마리(같은 무게 사이 무작위)
function rcBotBack(S,p){const a=rcHorse(S);let b=rcHorse(S);while(b===a)b=rcHorse(S);return[a,b]}
function rcSetBack(S,p,back){
  const b=[...new Set((Array.isArray(back)?back:[]).map(Number).filter(h=>Number.isInteger(h)&&h>=0&&h<RC_H))].slice(0,2);
  while(b.length<2){const h=rcHorse(S);if(!b.includes(h))b.push(h)}
  p.back=b;
}
// 말 등수(앞선 칸, 같은 칸이면 먼저 도착한 말이 앞, 그것도 같으면 판마다 섞은 순서 S.tb)
const rcOrder=S=>[...Array(RC_H).keys()].sort((a,b)=>S.pos[b]-S.pos[a]||S.at[a]-S.at[b]||S.tb[a]-S.tb[b]);
const rcScore=(S,p)=>{const o=rcOrder(S);return p.back.reduce((s,h)=>s+RC_PTS[o.indexOf(h)],0)};
// q가 말 h를 응원한다고 보이는 정도(공개된 기록으로 어림)
const rcGuess=(q,h)=>q.pl[h]-q.mi[h]*1.5;
// 봇 수: (+2 줄 말, −1 줄 말). 내 말은 밀고, 남들이 미는(응원하는 듯한) 앞선 말은 끈다.
// 허세·여우는 가끔 남의 말을 밀어 눈속임, 의리는 같이 민 사람의 말은 안 건드리고(내 말을 끈 적 있으면 더는 편이 아님), 겁쟁이는 선두를 덜 건드린다
// 욕심은 결승이 가까울 때(선두 10칸 이상)만 앞선 내 말을 몰아준다. 2026-12-07: 늘 몰아주면 뒤진 말이 꼴찌(−3)로 처져
// '내 뒤진 말 밀고 앞선 남의 말 끌기'가 욕심 셋 판 46%, 의리는 그 사람을 끝까지 편으로 봐서 의리 셋 판 40%였다
// 신중은 뒤진 내 말이 꼴찌 말과 같은 칸일 때만 챙긴다(늘 5·6등 내 말만 밀면 굴려 보는 사람이 신중 셋 판 54%로 읽었다).
// 남의 응원 기록은 계산·여우가 가장, 신중이 조금 따지고 나머지는 거의 안 따진다(.05). 모두 .15일 땐 8명 판 fixed 19.8%·생각 27%로 시험 기준을 넘었다
function rcBotMove(S,p){
  const R=S.R,t=p.type,o=rcOrder(S),mine=h=>p.back.includes(h),lead=Math.max(...S.pos);
  const others=S.P.filter(q=>q!==p),allyOf=h=>others.some(q=>q.pl[p.back[0]]+q.pl[p.back[1]]>0&&q.mi[p.back[0]]+q.mi[p.back[1]]===0&&rcGuess(q,h)>0);
  const threat=h=>{let x=(S.pos[h]+1)/(lead+1)+others.reduce((s,q)=>s+Math.max(0,rcGuess(q,h)),0)*(t==='calc'||t==='fox'?.35:t==='safe'?.15:.05);
    if(t==='loyal'&&allyOf(h))x*=.2;if(t==='coward'&&S.pos[h]===lead)x*=.4;return x};
  const val=h=>{if(!mine(h))return -threat(h);const r=o.indexOf(h);
    return 1+(t==='greedy'&&r<2&&lead>=RC_LEN-2?1:0)+(t==='safe'&&r>=RC_H-2&&S.pos[h]===S.pos[o[RC_H-1]]?1.2:0)+(r===RC_H-1?.6:0)};
  const fake=(t==='bluff'&&R()<.35)||(t==='fox'&&R()<.15); // 이번엔 남의 뒤처진 말을 밀어 눈속임
  let best=null,bv=-1e9;
  for(let hp=0;hp<RC_H;hp++)for(let hm=0;hm<RC_H;hm++){if(hp===hm)continue;
    let v=(fake&&!mine(hp)?2*(1-S.pos[hp]/(lead+1)):2*val(hp))-(S.pos[hm]>0?val(hm):0)+R()*.3; // 같은 값 사이는 무작위
    if(v>bv){bv=v;best=[hp,hm]}}
  return best;
}
// 한 차례: hp 말 +2칸, hm 말 −1칸(0칸이면 그대로)
function rcPlay(S,hp,hm){
  const p=rcCur(S);hp=+hp;hm=+hm;
  if(hp===hm||!(Number.isInteger(hp)&&Number.isInteger(hm)&&hp>=0&&hm>=0&&hp<RC_H&&hm<RC_H))throw new Error('잘못된 말');
  S.tick++;
  S.pos[hp]+=2;S.at[hp]=S.tick;
  if(S.pos[hm]>0){S.pos[hm]--;S.at[hm]=S.tick}
  p.pl[hp]++;p.mi[hm]++;
  const r={id:p.id,plus:hp,minus:hm};S.log.push(r);
  if(Math.max(...S.pos)>=RC_LEN)S.over=true;else S.turn=(S.turn+1)%S.n;
  return r;
}
const rcRank=S=>shuffle(S.P.slice(),S.R).sort((a,b)=>rcScore(S,b)-rcScore(S,a)||(S.pos[b.back[0]]+S.pos[b.back[1]])-(S.pos[a.back[0]]+S.pos[a.back[1]])).map(p=>p.id);
function rcSim(R,players){
  const S=rcNew(R,players);for(const p of S.P)rcSetBack(S,p,rcBotBack(S,p));
  while(!S.over){const p=rcCur(S),[i,j]=rcBotMove(S,p);rcPlay(S,i,j)}
  return S;
}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const rcTie=(S,o)=>{const c=(a,b)=>rcScore(S,b)-rcScore(S,a)||(S.pos[b.back[0]]+S.pos[b.back[1]])-(S.pos[a.back[0]]+S.pos[a.back[1]]),P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
const EXPORT={rcTie,RC_H,RC_LEN,RC_PTS,rcNew,rcCur,rcBotBack,rcSetBack,rcOrder,rcScore,rcGuess,rcBotMove,rcPlay,rcRank,rcSim};
// CORE END

const RC_NM=['빨강','파랑','노랑','초록','보라','하양'],RC_C=['#e0574d','#5b9bea','#e3c24a','#5bbf8a','#a291f2','#e8e4da'];
const RC_SAY={greedy:'앞으로! 더 앞으로!',safe:'꼴찌만은 피해야죠.',calc:'이 수가 제일 남는 장사입니다.',bluff:'내 말? 글쎄, 이건 아닐걸?',loyal:'같이 밀어 준 분 말은 안 건드려요.',fox:'선두는 좀 쉬어 가야겠어.',coward:'저, 조금만 밀게요…'};
const rcTok=(h,cls='')=>`<span class="race-tok ${cls}" style="--h:${RC_C[h]}">${h+1}</span>`;

LS.register({
  id:'race',title:'몰래 응원 경주',cat:'main',players:8,range:[3,8],
  sim(R,players){const S=rcSim(R,players),score={};for(const p of S.P)score[p.id]=rcScore(S,p);const o=rcRank(S);return{order:o,tie:rcTie(S,o),score}},
  desc:'응원할 말을 숨기고 밀어 주고 끌어내리기.',
  goal:"응원한 말 두 마리가 앞서게",core:["처음에 응원할 말 2마리를 몰래 정해요.","내 차례엔 말 하나를 +2칸, 다른 말 하나를 −1칸 움직여요.","누가 무엇을 움직였는지는 보여요. 응원한 말은 끝까지 비밀이에요."],
  rules:`<ol><li>말 ${RC_H}마리가 ${RC_LEN}칸 결승선으로 달려요.</li>
<li>시작할 때 <b>응원할 말 2마리</b>를 몰래 정해요.</li>
<li>내 차례에 아무 말 하나를 <b>+2칸</b>, 다른 말 하나를 <b>−1칸</b> 움직여요(0칸인 말은 그대로).</li>
<li>누가 어떤 말을 밀고 끌었는지는 모두가 봐요. 응원한 말은 끝까지 비밀이에요.</li>
<li>한 마리가 결승선에 닿으면 끝. 응원한 말이 <b>1등 +5, 2등 +2, 꼴찌 −3</b>. 같은 칸이면 먼저 온 말이 앞, 그것도 같으면 판마다 정한 무작위 순서예요.</li>
<li>두 말의 점수 합이 가장 큰 사람이 1위예요(같으면 두 말이 더 멀리 간 사람, 그래도 같으면 무작위).</li></ol>`,
  intro:{kick:'GAME 13',slides:[
    {art:`<div class="tcard"><div class="kick">GAME 13</div><div class="tt serif">몰래 응원 경주</div><div class="ts">MAIN GAME · 참가자 8인</div><div class="ln2"></div></div>`,line:'열세 번째 게임을 소개하겠습니다.'},
    {art:`<div class="race-mini">${[5,8,3,6,1,4].map((v,h)=>`<div class="race-ml"><i style="width:${v/RC_LEN*100}%"></i>${rcTok(h)}</div>`).join('')}</div>`,
     line:`말 여섯 마리가 ${RC_LEN}칸 결승선을 향해 달립니다.`},
    {art:`<div class="race-demo">${rcTok(1,'race-big')}${rcTok(4,'race-big')}<div class="tlb">몰래 응원 ★★</div></div>`,
     line:'시작할 때 응원할 말 두 마리를 몰래 정합니다.',memo:'누구의 말인지는 끝날 때까지 비밀입니다.'},
    {art:`<div class="race-demo">${[[0,'+2'],[3,'−1']].map(([h,t],i)=>`<div class="race-cd race-${t==='+2'?'up':'dn'}" style="--h:${RC_C[h]};animation-delay:${i*100}ms"><b>${h+1}</b><span>${RC_NM[h]}</span><i>${t}</i></div>`).join('')}</div>`,
     line:'차례마다 아무 말 하나를 두 칸 앞으로, 다른 말 하나를 한 칸 뒤로 보냅니다.',memo:'누가 어떤 말을 밀고 끌었는지는 모두가 봅니다.'},
    {art:`<div class="tlw"><div class="tl"><span>1등 +5</span><span>2등 +2</span><span>꼴찌 −3</span></div><div class="tlb">응원한 두 마리 점수 합 = 내 점수</div></div>`,
     line:'한 마리가 결승선에 닿으면 끝납니다. 응원한 말이 1등이면 다섯 점, 2등이면 두 점을 얻고, 꼴찌면 세 점을 잃습니다.'},
    {art:`<div class="tlw"><div class="castrow">${CAST.map(p=>mono(p)).join('')}</div><div class="kick">PLAYERS 8</div></div>`,line:'내 말은 들키지 않게 밀고, 남이 미는 말은 끌어내리십시오. 그럼, 게임을 시작하겠습니다.',memo:'일부러 엉뚱한 말을 미는 참가자도 있습니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.race-track{border:1px solid var(--line);border-radius:12px;padding:6px 8px 6px 6px;margin:2px 0 8px;background:rgba(0,0,0,.2)}
.race-lane{display:flex;align-items:center;gap:6px;height:25px}
.race-lane+.race-lane{border-top:1px dashed rgba(255,255,255,.06)}
.race-lb{flex:none;width:30px;font-size:11px;color:var(--mu);text-align:right;white-space:nowrap}
.race-lb.race-my{color:var(--gold2);font-weight:900}
.race-run{position:relative;flex:1;height:100%;background:repeating-linear-gradient(90deg,transparent 0,transparent calc(100%/${RC_LEN} - 1px),rgba(255,255,255,.07) calc(100%/${RC_LEN} - 1px),rgba(255,255,255,.07) calc(100%/${RC_LEN}));border-right:2px solid var(--gold)}
.race-run .race-tok{position:absolute;top:50%;transform:translate(-50%,-50%);transition:left .5s ease}
.race-tok{display:inline-grid;place-items:center;width:20px;height:20px;border-radius:50%;background:var(--h);color:#141414;font-size:11px;font-weight:900;box-shadow:0 0 0 2px rgba(0,0,0,.5)}
.race-tok.race-big{width:44px;height:44px;font-size:20px;box-shadow:0 0 0 3px rgba(236,210,154,.45)}
.race-fl{position:absolute;top:50%;font-size:11px;font-weight:900;transform:translate(-50%,-50%);pointer-events:none}
.race-me{display:flex;justify-content:space-between;align-items:center;font-size:12px;color:var(--mu);margin:0 2px 6px;min-height:20px}
.race-me b{color:var(--gold2)}
.race-hand{display:grid;grid-template-columns:repeat(${RC_H},minmax(0,1fr));gap:5px;margin-top:8px}
.race-hand .race-cd{min-height:50px;animation:none}
.race-cd{position:relative;border:1px solid var(--line);border-radius:12px;background:linear-gradient(180deg,#1b1b21,#101014);min-height:58px;display:grid;place-items:center;align-content:center;gap:1px;color:inherit;font:inherit;padding:4px 2px;width:100%;animation:fin .3s backwards}
.race-cd b{width:24px;height:24px;border-radius:50%;background:var(--h);color:#141414;display:grid;place-items:center;font-size:13px}
.race-cd span{font-size:11.5px;color:var(--mu)}
.race-cd i{position:absolute;top:-8px;right:4px;font-style:normal;font-size:12px;font-weight:900;border-radius:6px;padding:0 6px;line-height:18px;background:#3a3a40;color:var(--mu)}
.race-cd.race-up{border-color:var(--grn);box-shadow:0 0 0 2px rgba(91,191,138,.3)}.race-cd.race-up i{background:var(--grn);color:#1a140a}
.race-cd.race-dn{border-color:var(--red);box-shadow:0 0 0 2px rgba(224,87,77,.3)}.race-cd.race-dn i{background:var(--red);color:#fff}
.race-cd.race-st{border-color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.4)}.race-cd.race-st i{background:var(--gold2);color:#1a140a}
.race-fin{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 10px;margin-top:8px;font-size:12.5px}
.race-fin div{display:flex;align-items:center;gap:5px;min-width:0}
.race-fin span.race-n{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.race-fin b{color:var(--gold2)}
.race-mini{display:grid;gap:6px;width:240px}
.race-ml{position:relative;height:22px;border-bottom:1px dashed rgba(255,255,255,.1)}
.race-ml i{position:absolute;left:0;top:10px;height:2px;background:linear-gradient(90deg,transparent,rgba(236,210,154,.4))}
.race-ml .race-tok{position:absolute;top:0}
.race-mini .race-ml:nth-child(1) .race-tok{left:calc(5/12*100% - 10px)}.race-mini .race-ml:nth-child(2) .race-tok{left:calc(8/12*100% - 10px)}.race-mini .race-ml:nth-child(3) .race-tok{left:calc(3/12*100% - 10px)}
.race-mini .race-ml:nth-child(4) .race-tok{left:calc(6/12*100% - 10px)}.race-mini .race-ml:nth-child(5) .race-tok{left:calc(1/12*100% - 10px)}.race-mini .race-ml:nth-child(6) .race-tok{left:calc(4/12*100% - 10px)}
.race-demo{display:flex;gap:14px;align-items:center;justify-content:center;flex-wrap:wrap;max-width:320px}
.race-demo .race-cd{width:80px}
@media (max-height:740px){.race-lane{height:22px}.race-track{margin-bottom:6px}.race-hand .race-cd{min-height:44px}.race-hand{margin-top:6px}}`,
  async play(ctx){
    const S=rcNew(ctx.R,ctx.players),me=S.P.find(p=>p.me),info=id=>ctx.players.find(p=>p.id===id);
    // 온라인: 응원 말은 숨긴 값. 봇 응원·봇 수는 방장 기기만 아는 무작위(DR, 혼자면 ctx.R 그대로)로, 사람은 자기 기기에서 정해 방장에게만(hide).
    //  남의 응원은 [](모름), 끝에 심판 값으로 모두 공개. 첫 차례(rcNew)는 공개 무작위라 첫 줄 ctx.R 그대로
    const DR=await ctx.hs('bk');if(DR)S.R=DR;
    const call=id=>{const n=info(id).name;return n==='나'?'당신':n},hu=id=>(S.P.find(p=>p.id===id)||{}).type==='human';
    const line=async(id,t)=>{const h=id&&hu(id);ctx.say(h?null:id,h?`${info(id).name}: ${t}`:t);await ctx.wait(900+t.length*40)}; // 줄 간격 0.9초 + 글자당 0.04초. 온라인 사람 자리 말은 딜러 줄로
    const two=v=>Array.isArray(v)&&v.length===2&&v[0]!==v[1]&&v.every(h=>Number.isInteger(h)&&h>=0&&h<RC_H); // 응원 두 마리·한 수(+2 말, −1 말) 모두
    ctx.body.innerHTML=`<div class="race-track"></div><div class="race-me"></div>`;
    ctx.body.appendChild(ctx.talk);
    const hand=document.createElement('div');ctx.body.appendChild(hand);
    const track=ctx.body.querySelector('.race-track'),meBox=ctx.body.querySelector('.race-me');
    const left=h=>Math.min(S.pos[h],RC_LEN)/RC_LEN*100;
    const drawTrack=(mv)=>{track.innerHTML=[...Array(RC_H).keys()].map(h=>{const my=me.back.includes(h),o=rcOrder(S).indexOf(h);
      const x=left(h),c=`(100% - 20px)*${x/100} + 10px`,at=x>80?`calc(${c} - 22px)`:`calc(${c} + 22px)`; // 토큰이 칸 밖으로 안 나가게, 표시는 토큰 옆(오른끝이면 왼쪽)
      const fl=!mv?'':mv.plus===h?`<span class="race-fl" style="left:${at};color:var(--grn)">+2</span>`:mv.minus===h&&mv.plus!==h?`<span class="race-fl" style="left:${at};color:var(--red)">−1</span>`:'';
      return`<div class="race-lane"><span class="race-lb${my?' race-my':''}">${my?'★':''}${o+1}등</span><div class="race-run">${fl}<span class="race-tok" style="--h:${RC_C[h]};left:calc(${c})">${h+1}</span></div></div>`}).join('')};
    const drawMe=()=>{if(!me.back.length){meBox.innerHTML='<span>응원할 말 2마리를 고르세요</span>';return}
      const o=rcOrder(S),pts=me.back.map(h=>RC_PTS[o.indexOf(h)]);
      meBox.innerHTML=`<span>내 응원 ${me.back.map(h=>rcTok(h)).join(' ')}</span><span>지금이면 <b>${fmt(pts[0]+pts[1])}</b>점</span>`};
    // 말 여섯 마리 판: mk(h)는 붙일 표시(+2·−1·★), on이면 누를 수 있다
    const drawPick=(mk=()=>'',on=false)=>{hand.className='race-hand';hand.innerHTML=[...Array(RC_H).keys()].map(h=>{const t=mk(h),cls='race-cd'+(t==='+2'?' race-up':t==='−1'?' race-dn':t?' race-st':'');
      const inner=`<b>${h+1}</b><span>${RC_NM[h]}</span>${t?`<i>${t}</i>`:''}`;
      return on?`<button class="${cls}" style="--h:${RC_C[h]}" data-h="${h}" aria-pressed="${!!t}" aria-label="${RC_NM[h]} 말${t?' '+t:''}">${inner}</button>`:`<div class="${cls}" style="--h:${RC_C[h]}">${inner}</div>`}).join('')};
    drawTrack();drawMe();drawPick();
    ctx.card({kick:'GAME 13',big:'몰래 응원 경주',sm:`말 ${RC_H}마리 · ${RC_LEN}칸 결승선`});
    await ctx.wait(1900);
    // 1) 응원할 말 고르기
    ctx.pill('응원 정하기');
    ctx.say(null,'응원할 말 두 마리를 몰래 고르십시오. 끝날 때까지 아무도 모릅니다.');
    ctx.picked(null);
    const back=await ctx.act(me.id,'b',ctx.auto?async()=>{await ctx.wait(100);return rcBotBack(S,me)}:()=>ctx.input(res=>{const sel=[];
      const draw=()=>{drawPick(h=>sel.includes(h)?'★':'',true);const b=ctx.bar.firstChild;b.disabled=sel.length<2;b.textContent=sel.length<2?`응원할 말 ${2-sel.length}마리 더`:'응원 정하기'};
      hand.onclick=e=>{const b=e.target.closest('button[data-h]');if(!b)return;const h=+b.dataset.h,k=sel.indexOf(h);
        if(k>=0)sel.splice(k,1);else{if(sel.length>=2)sel.shift();sel.push(h)}draw()};
      ctx.hint('응원 말을 고르세요. 2마리를 누르면 돼요. 내 말만 대놓고 밀면 남들이 눈치채고 끌어내려요.');
      ctx.bar.innerHTML='<button class="btn"></button>';ctx.bar.firstChild.onclick=()=>{if(sel.length===2)res(sel.slice())};draw()}),{hide:true,ok:two});
    hand.onclick=null;ctx.hint('');ctx.bar.innerHTML='';
    // 다들 몰래 응원 말을 고르는 모습: 나부터 ✓, 봇은 한 명씩(생각 시간은 f를 부를 때 먼저 뽑아 혼자 할 때 무작위 순서가 예전과 같음).
    //  온라인 친구 기기는 남의 응원을 모름(null, 바로 ✓), 방장은 남의 사람 응원을 기다림
    ctx.picked('me');const backs={};let ch=Promise.resolve();
    await Promise.all(S.P.filter(p=>!p.me).map(p=>ctx.act(p.id,'b',()=>{const ms=600+ctx.R()*400;return ch=ch.then(()=>ctx.think(p.id,ms)).then(()=>rcBotBack(S,p))},{hide:true,ok:two})
      .then(v=>{backs[p.id]=v;ctx.picked(p.id)})));
    ctx.picked(null);
    for(const p of S.P)if(p.me||backs[p.id])rcSetBack(S,p,p.me?back:backs[p.id]);
    drawTrack();drawMe();drawPick();
    await line(null,'응원이 모두 정해졌습니다. 출발!');
    // 2) 경주
    let first=true;
    while(!S.over){
      const p=rcCur(S);
      ctx.pill(`선두 ${Math.max(...S.pos)}/${RC_LEN}칸`);
      const mv=await ctx.act(p.id,'m'+S.tick,p.me?ctx.auto?async()=>{await ctx.wait(100);return rcBotMove(S,me)}:()=>ctx.input(res=>{let pl=null,mi=null;
          const draw=()=>{drawPick(h=>h===pl?'+2':h===mi?'−1':'',true);const b=ctx.bar.children[1];b.disabled=pl==null||mi==null;
            b.textContent=pl==null?'+2칸 갈 말 고르기':mi==null?'−1칸 갈 말 고르기':'이대로 움직이기'};
          hand.onclick=e=>{const b=e.target.closest('button[data-h]');if(!b)return;const h=+b.dataset.h;
            if(h===pl)pl=null;else if(h===mi)mi=null;else if(pl==null)pl=h;else mi=h;draw()};
          ctx.say(null,first?`${call(me.id)} 차례입니다. 처음 누른 말은 두 칸 앞으로, 다음 말은 한 칸 뒤로 갑니다.`:`${call(me.id)} 차례입니다.`);
          ctx.hint('말을 고르세요. 처음 누른 말은 2칸 앞으로, 두 번째 말은 1칸 뒤로(0칸이면 그대로) 가요. 다시 누르면 취소돼요.');
          ctx.bar.innerHTML='<button class="btn ghost">다시</button><button class="btn"></button>';
          ctx.bar.children[0].onclick=()=>{pl=mi=null;draw()};ctx.bar.children[1].onclick=()=>{if(pl!=null&&mi!=null)res([pl,mi])};draw()})
        :async()=>{await ctx.think(p.id);return rcBotMove(S,p)},{ok:two}); // 봇 생각 0.7~2초(온라인 남의 사람 자리는 그 사람 수를 기다림)
      if(p.me){hand.onclick=null;ctx.hint('');ctx.bar.innerHTML='';first=false}
      const r=rcPlay(S,mv[0],mv[1]);
      drawTrack(r);drawMe();drawPick(h=>h===r.plus?'+2':h===r.minus?'−1':'');
      await line(p.me?'me':p.id,`${RC_NM[r.plus]} +2칸 · ${RC_NM[r.minus]} −1칸`+(!p.me&&!hu(p.id)&&Math.random()<.25?` — ${RC_SAY[p.type]}`:''));
    }
    // 3) 공개: 모두의 응원 말을 심판 값으로(자리마다 앞 말×6+뒤 말). 아는 응원은 같은지 확인
    const bv=await ctx.act(null,'v',()=>S.P.map(p=>p.back[0]*RC_H+p.back[1]),{ok:v=>Array.isArray(v)&&v.length===S.n&&v.every((x,i)=>Number.isInteger(x)&&x>=0&&x<RC_H*RC_H&&
      x%RC_H!==Math.floor(x/RC_H)&&(!S.P[i].back.length||x===S.P[i].back[0]*RC_H+S.P[i].back[1]))});
    S.P.forEach((p,i)=>p.back=[Math.floor(bv[i]/RC_H),bv[i]%RC_H]);
    const o=rcOrder(S);
    ctx.pill('결승');ctx.turn(null,'결승');
    ctx.flash(`${RC_NM[o[0]]} 우승`,me.back.includes(o[0])?'good':me.back.includes(o[RC_H-1])?'bad':'',me.back.includes(o[0])?'내 응원 말이 1등!':'결승선 통과');
    await line(null,`${RC_NM[o[0]]} 말이 결승선에 닿았습니다! 2등 ${RC_NM[o[1]]}, 꼴찌 ${RC_NM[o[RC_H-1]]}.`);
    hand.className='race-fin';
    hand.innerHTML=S.P.map(p=>`<div>${mono(info(p.id),1)}<span class="race-n">${esc(info(p.id).name)}</span>${p.back.map(h=>rcTok(h)).join('')}<b>${fmt(rcScore(S,p))}</b></div>`).join('');
    if(ctx.auto)await ctx.wait(1200);
    else await ctx.input(res=>{ctx.hint('결과 보기를 누르세요. 모두의 응원 말이 공개됐어요.');ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()});
    ctx.hint('');ctx.bar.innerHTML='';
    const score={};for(const p of S.P)score[p.id]=rcScore(S,p);
    const rk=me.back.map(h=>o.indexOf(h)+1);
    // 판 기록: 결승 순서, 각자 몰래 고른 응원 말(★)·점수, 그 사람이 +2로 민 말과 −1로 끈 말(여러 번이면 반복)
    const RN=id=>id==='me'?'나':info(id).name,hs=a=>a.flatMap((c,i)=>Array(c).fill(RC_NM[i])).join(' ')||'−';
    const review=[`결승 순서: ${o.map(h=>RC_NM[h]).join(' > ')}`,...S.P.flatMap(p=>[`${RN(p.id)} ★${p.back.map(h=>RC_NM[h]).join('·')} → ${p.back.map(h=>o.indexOf(h)+1).join('·')}등 ${fmt(rcScore(S,p))}점`,`   +2: ${hs(p.pl)} / −1: ${hs(p.mi)}`])];
    // 끝 순위(동점은 무작위)는 심판 값으로 — 온라인 기기마다 같게. 남이 보낸 순서는 점수·응원 말 칸 순서가 맞는지 검사
    const bs=p=>S.pos[p.back[0]]+S.pos[p.back[1]],cmp=(a,b)=>rcScore(S,b)-rcScore(S,a)||bs(b)-bs(a),o0=rcRank(S),ix=await ctx.act(null,'rk',()=>o0.map(id=>S.P.findIndex(p=>p.id===id)),
      {ok:v=>Array.isArray(v)&&v.length===S.n&&new Set(v).size===v.length&&v.every((i,j)=>Number.isInteger(i)&&i>=0&&i<S.n&&(!j||cmp(S.P[v[j-1]],S.P[i])<=0))});
    ctx.done({order:ix.map(i=>S.P[i].id),tie:rcTie(S,ix.map(i=>S.P[i].id)),score,unit:'점',review,mine:[['점수',fmt(rcScore(S,me))],['응원 말',me.back.map(h=>RC_NM[h]).join('·')],['응원 등수',rk.join('·')+'등'],['내 차례',S.log.filter(x=>x.id===me.id).length+'번']]});
  }
});
})();
