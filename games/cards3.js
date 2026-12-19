(()=>{
// CORE START — 사라진 카드 3장 규칙(화면과 상관없음, sim/cards3.test.js가 이 구간을 읽는다)
// 카드 15장 = 해·달·별 × 1~5. 무늬마다 한 장씩 3장을 숨기고 나머지를 똑같이 나눠 준다(남는 카드는 모두에게 공개).
// 질문은 거래: 한 사람에게 카드 3장을 짚어 "이 중 가진 카드"를 묻는다. 받은 사람은 거절하거나, 받아 주고 하나 되묻는다.
// 답은 늘 참(게임이 대신 답함). 질문 카드는 모두가 보고, 답은 두 사람만 안다.
const C3_SUIT=['해','달','별'],C3_N=5,C3_Q=3,C3_ROUNDS=10,C3_PTS=[10,7,5,3,2,1],C3_MISS=5;
const C3_OK={loyal:1,greedy:.95,bluff:.9,calc:.85,fox:.75,safe:.5,coward:.6}; // 거래를 받아 줄 확률(정보 공개 성향). 신중한 짠돌이 .7→.5(2026-12-07)
const C3_ALL=[...Array(15).keys()];
const c3Name=c=>C3_SUIT[Math.floor(c/C3_N)]+(c%C3_N+1);
const c3Suit=s=>C3_ALL.slice(s*C3_N,s*C3_N+C3_N);
const c3Bits=m=>{let k=0;for(;m;m&=m-1)k++;return k};
// D(온라인 친구 기기): 방장이 알려 준 판 {hid:null, open, first, hands} — 모르는 남의 패(null)는 장수만 맞춘 빈 카드(-1)로 둔다
function c3New(R,players,D){
  const n=players.length,h=Math.floor(12/n);
  if(!D){const hid=C3_SUIT.map((x,s)=>s*C3_N+Math.floor(R()*C3_N)),rest=shuffle(C3_ALL.filter(c=>!hid.includes(c)),R);
    D={hid,open:rest.slice(n*h).sort((a,b)=>a-b),first:Math.floor(R()*n),hands:players.map((p,i)=>rest.slice(i*h,i*h+h).sort((a,b)=>a-b))}}
  const S={R,n,hid:D.hid,open:D.open,round:1,turn:D.first,first:D.first,solved:[],
    P:players.map((p,i)=>({id:p.id,type:p.type||'calc',me:!!p.me,hand:D.hands[i]||Array(h).fill(-1),done:0,pts:0,miss:0,asks:0,last:-1,log:[]}))};
  S.P.forEach((p,i)=>{const all=(((1<<n)-1)&~(1<<i))|(1<<n); // 나 빼고 모두 + 숨김
    p.K={lv:2,cons:[],wrong:[],poss:C3_ALL.map(c=>p.hand.includes(c)?1<<i:S.open.includes(c)?1<<(n+1):all)};
    c3Prop(S,p.K)});
  return S;
}
// 확실한 것만 메모에 반영(틀린 결론은 절대 내지 않는다). poss[c] = 카드 c가 있을 수 있는 곳(사람 비트 + 숨김 비트 n)
function c3Prop(S,K){
  const H=1<<S.n,P=K.poss;let ch=1,g=0;
  const put=(c,m)=>{if(P[c]!==m){P[c]=m;ch=1}};
  const fit=(cards,b,k)=>{const def=cards.filter(c=>P[c]===b),pos=cards.filter(c=>P[c]&b);
    if(def.length===k)pos.forEach(c=>{if(P[c]!==b)put(c,P[c]&~b)});else if(pos.length===k)pos.forEach(c=>put(c,b))};
  while(ch&&g++<40){ch=0;
    for(const q of K.cons)if(K.lv>1||q.k===0||q.k===q.cards.length)fit(q.cards,1<<q.p,q.k);
    if(K.lv>1)S.P.forEach((p,j)=>fit(C3_ALL,1<<j,p.hand.length));
    for(let s=0;s<3;s++){const hs=c3Suit(s).filter(c=>P[c]&H);
      if(hs.length===1)put(hs[0],H);
      if(hs.some(c=>P[c]===H))hs.forEach(c=>{if(P[c]!==H)put(c,P[c]&~H)});}
  }
}
const c3Cands=(S,K)=>[0,1,2].map(s=>c3Suit(s).filter(c=>K.poss[c]&(1<<S.n)));
const c3Partners=(S,i)=>S.P.map((p,j)=>j).filter(j=>j!==i&&!S.P[j].done);
// 물을 사람과 카드 3장. 잘하는 봇은 '숨김일 수도 있고, 그 사람이 가졌을 수도 있는' 카드 중 갈 곳이 적은 것을 짚는다
function c3Ask(S,i,js){
  const p=S.P[i],P=p.K.poss,H=1<<S.n,R=S.R,dumb=p.type==='bluff'&&R()<.35; // 허세는 가끔 아무렇게나(.5→.35, 2026-12-07)
  const val=(c,j)=>(P[c]&H)&&(P[c]&(1<<j))&&P[c]!==(1<<j)?1/c3Bits(P[c]):0;
  const top=j=>shuffle(C3_ALL.slice(),R).sort((a,b)=>val(b,j)-val(a,j));
  let j;
  // 의리는 같은 사람에게 계속 묻되, 그 사람에게서 더 알아낼 게 없으면 바꾼다(예전엔 끝까지 같은 사람만 물어 케이 셋 판 71%, 2026-12-07)
  if(p.type==='loyal'&&js.includes(p.last)&&top(p.last).slice(0,C3_Q).some(c=>val(c,p.last)>0))j=p.last;
  else if(dumb||p.type==='coward')j=js[Math.floor(R()*js.length)]; // 겁쟁이는 아무에게나 묻는다
  else j=shuffle(js.slice(),R).map(j=>[j,top(j).slice(0,C3_Q).reduce((a,c)=>a+val(c,j),0)]).sort((a,b)=>b[1]-a[1])[0][0];
  const unk=C3_ALL.filter(c=>!p.hand.includes(c)&&!S.open.includes(c));
  const cards=dumb?shuffle(unk,R).slice(0,C3_Q):top(j).slice(0,C3_Q);
  return{p:j,cards:cards.sort((a,b)=>a-b)};
}
// 맞히기 할지: 확실하면 모두, 덜 확실해도 욕심·허세·여우는 운에 건다. 막판엔 모두 조금 무리한다
function c3Plan(S,i,risk){
  const p=S.P[i],R=S.R,cs=c3Cands(S,p.K),k=cs.reduce((a,x)=>a*x.length,1);
  // 후보가 이만큼 이하면 찍는다. 예전엔 대부분 확실할 때만 찍어서, 물음만 잘하고 4가지 이하에서 찍는 사람이 5~6명에서 상한을 넘겼다(2026-12-06)
  if(risk==null)risk={greedy:3,bluff:R()<.5?3:1,fox:S.solved.length?3:2,calc:2,safe:2,loyal:2}[p.type]||1;
  if(!k||k>Math.max(risk,S.round>=C3_ROUNDS-1?4:1))return null;
  for(let t=0;t<30;t++){const g=cs.map(x=>x[Math.floor(R()*x.length)]);if(!p.K.wrong.includes(g.join()))return g}
  return null;
}
const c3Accept=(S,j)=>S.R()<(C3_OK[S.P[j].type]||.8);
// a가 b에게 카드 3장을 묻고, b가 그중 가진 카드를 참으로 답한다(a의 메모에만 남는다)
// has: 답(안 주면 b의 패로 계산). 온라인에서 답을 모르는 기기(남끼리 거래)는 null — 질문만 남기고 판 끝 공개 때 채운다
function c3Q(S,a,b,cards,has=cards.filter(c=>S.P[b].hand.includes(c))){
  const A=S.P[a];(S.ev=S.ev||[]).push({a:A.id,b:S.P[b].id,cards,has});A.asks++;A.last=b;
  if(has){cards.forEach(c=>A.K.cons.push({p:b,cards:[c],k:has.includes(c)?1:0}));A.log.push({p:b,cards,has});c3Prop(S,A.K)}
  return has;
}
// ok: 맞았나(안 주면 S.hid로). 온라인 친구 기기는 사라진 카드를 몰라 심판 값을 넘긴다
function c3Guess(S,i,g,ok=g.join()===S.hid.join()){
  const p=S.P[i];(S.ev=S.ev||[]).push({g:g.slice(),i:p.id,ok});
  if(ok){S.solved.push(i);p.done=S.solved.length;p.pts+=C3_PTS[p.done-1];
    S.P.forEach(q=>{if(q!==p){p.hand.forEach(c=>q.K.poss[c]=1<<i);c3Prop(S,q.K)}})} // 맞힌 사람은 패를 공개하고 일어난다
  else{p.pts-=C3_MISS;p.miss++;p.K.wrong.push(g.join())}
  return ok;
}
const c3Live=S=>S.P.filter(p=>!p.done).length;
const c3Over=S=>c3Live(S)<=1||S.round>C3_ROUNDS;
function c3Next(S){do{S.turn=(S.turn+1)%S.n;if(S.turn===S.first)S.round++}while(S.P[S.turn].done&&!c3Over(S))}
// 봇 한 차례(사람 대신 두는 자동 시험에도 쓴다). ask/accept를 넘기면 그걸 쓴다(규칙 시험의 사람 전략)
function c3Turn(S,i,o={}){
  const g=o.plan?o.plan(S,i):c3Plan(S,i);if(g)return{type:'guess',g,ok:c3Guess(S,i,g)};
  const q=(o.ask||c3Ask)(S,i,c3Partners(S,i)),acc=o.accept||c3Accept;
  if(!acc(S,q.p,i))return{type:'no',q};
  const k1=c3Q(S,i,q.p,q.cards),back=(o.back||c3Ask)(S,q.p,[i]),k2=c3Q(S,q.p,i,back.cards);
  return{type:'trade',q,k1,back,k2};
}
const c3Rank=S=>shuffle(S.P.slice(),S.R).sort((a,b)=>b.pts-a.pts||(a.done||99)-(b.done||99)).map(p=>p.id);
// 판 기록(12-08): 숨긴 카드, 모두의 패, 차례대로 누가 누구에게 무엇을 물었고 답이 무엇이었는지(두 사람만 알던 것)·맞히기. nm(id)=부를 이름
// 40줄이 넘으면 맞히기는 모두 남기고 질문을 앞에서부터 남긴다
function c3Review(S,nm){
  const cn=cs=>cs.map(c3Name).join(' '),H=[`사라진 카드: ${cn(S.hid)}`,...S.P.map(p=>`${nm(p.id)} 패: ${cn(p.hand)}`)];
  if(S.open.length)H.push(`공개 카드: ${cn(S.open)}`);
  const ev=S.ev||[],gs=ev.filter(e=>e.g).length,room=40-H.length-1-gs,L=[...H];let q=0,cut=0;
  for(const e of ev){if(e.g)L.push(`${nm(e.i)} 맞히기 ${cn(e.g)} → ${e.ok?'정답':'틀림'}`);
    else if(q<room){q++;L.push(`${nm(e.a)}→${nm(e.b)} ${cn(e.cards)} 중 가짐: ${e.has.length?cn(e.has):'없음'}`)}else cut++}
  if(cut)L.push(`(질문 ${cut}개 생략)`);
  return L.slice(0,40);
}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const c3Tie=(S,o)=>{const c=(a,b)=>b.pts-a.pts||(a.done||99)-(b.done||99),P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
const EXPORT={c3Tie,C3_N,c3Review,C3_Q,C3_ROUNDS,C3_PTS,C3_MISS,c3New,c3Prop,c3Cands,c3Partners,c3Ask,c3Plan,c3Accept,c3Q,c3Guess,c3Over,c3Next,c3Turn,c3Rank,c3Name};
// CORE END

const SC=['#e3b84a','#9fc0e0','#b9a0f5'];
const ASKL={greedy:'빨리 말해. 뭐 갖고 있어?',safe:'조심스럽게 하나만 여쭐게요.',calc:'후보를 좁혀 보죠.',bluff:'이 질문엔 숨은 뜻이 있지.',loyal:'솔직하게 주고받아요.',fox:'너만 알려 주면 돼.',coward:'저, 하나만 물어봐도 될까요…'};
const NOL={greedy:'싫어. 내가 먼저 맞힐 거야.',safe:'이번엔 넘어갈게요.',calc:'지금 거래는 손해입니다.',bluff:'비밀이야, 하하.',loyal:'…다음에 해요.',fox:'너한텐 안 알려 줘.',coward:'저, 저는 말 안 할래요…'};
const GOL={greedy:'감 왔다. 맞힌다!',safe:'둘 중 하나까진 좁혔습니다.',calc:'계산 끝났습니다.',bluff:'느낌이 왔어!',loyal:'정답이라 믿어요.',fox:'다들 늦었네.',coward:'마, 맞겠죠…?'};
const ans=has=>has.length?`${has.map(c3Name).join('·')} 있어요.`:'하나도 없어요.';
const cardEl=(c,cls='')=>`<span class="cards3-k ${cls}" style="--s:${SC[Math.floor(c/C3_N)]}">${C3_SUIT[Math.floor(c/C3_N)]}<b>${c%C3_N+1}</b></span>`;

LS.register({
  id:'cards3',title:'사라진 카드 3장',cat:'main',players:5,range:[3,6],
  sim(R,players){const S=c3New(R,players);while(!c3Over(S)){c3Turn(S,S.turn);c3Next(S)}
    const o=c3Rank(S);return{order:o,tie:c3Tie(S,o),score:Object.fromEntries(S.P.map(p=>[p.id,p.pts]))}},
  desc:'사라진 카드 3장을 질문을 주고받으며 맞혀요. 질문을 받아 주면 하나 되물을 수 있어요.',
  goal:"사라진 카드 3장을 먼저 맞히기",core:["내 차례엔 한 사람에게 카드 3장을 짚어 \"이 중 가진 건?\" 하고 물어요.","질문받은 사람은 답해 주고 나에게 하나 되물을 수 있어요.","알겠으면 \"맞히기\". 먼저 맞힐수록 점수가 크고, 틀리면 −5점."],
  // 참고표 창(index.html이 띄움). 한 명만 남으면 끝나서 6명 판도 5번째까지만 맞힌다(C3_PTS의 6번째 1점은 안 쓰임, sim/cards3.test.js가 확인)
  ref:`<h4>맞히기 점수</h4><table><tr><th>맞힌 순서</th><th>점수</th></tr>${C3_PTS.slice(0,5).map((v,i)=>`<tr><td>${i+1}번째</td><td>+${v}점</td></tr>`).join('')}<tr><td>틀린 맞히기</td><td>−${C3_MISS}점 (몇 번이든)</td></tr></table>
<p class="mu">한 명만 남으면 끝나서, 마지막 한 사람은 맞힐 차례가 없어요. ${C3_ROUNDS}바퀴가 지나도 끝나요.</p>
<h4>카드 구성</h4><p>해·달·별 × 1~${C3_N}, 모두 15장. 무늬마다 1장씩 3장이 사라져요. 나머지 12장을 똑같이 나누고, 남는 카드는 모두에게 공개해요.</p>`,
  rules:`<ol><li>해·달·별 × 1~5, 카드 15장. 무늬마다 한 장씩 <b>3장이 사라졌어요</b>. 나머지는 나눠 갖고, 남는 카드는 공개해요.</li>
<li>내 차례엔 한 사람을 골라 <b>카드 3장</b>을 짚고 "이 중 가진 카드는?" 하고 물어요.</li>
<li>질문은 <b>거래</b>예요. 받은 사람은 거절하거나, 답하고 나에게 <b>하나 되물어요</b>.</li>
<li>답은 늘 <b>참</b>이에요(게임이 대신 답해요). 질문 카드는 모두 보지만, 답은 두 사람만 알아요.</li>
<li>질문 대신 <b>맞히기</b>를 선언할 수 있어요. 먼저 맞힐수록 10·7·5·3·2점. 틀리면 −5점.</li>
<li>맞힌 사람은 패를 공개하고 일어나요. 10바퀴가 지나거나 한 명만 남으면 끝, 점수 1위가 이겨요.</li></ol>`,
  intro:{kick:'GAME 06',slides:[
    {art:`<div class="tcard"><div class="kick">GAME 06</div><div class="tt serif">사라진 카드 3장</div><div class="ts">MAIN GAME · 참가자 5인</div><div class="ln2"></div></div>`,line:'여섯 번째 게임을 소개하겠습니다.'},
    {art:`<div class="cards3-deck">${C3_ALL.map((c,i)=>cardEl(c).replace('style="','style="animation-delay:'+i*40+'ms;')).join('')}</div>`,
     line:'해, 달, 별 세 무늬에 숫자 1부터 5까지. 카드는 모두 열다섯 장입니다.',memo:'이 중 무늬마다 한 장씩, 세 장이 사라졌습니다.'},
    {art:`<div class="tlw"><div class="cards3-hide">${[0,1,2].map(s=>`<span class="cards3-k cards3-back" style="--s:${SC[s]}">${C3_SUIT[s]}<b>?</b></span>`).join('')}</div><div class="tlb">나머지 12장은 모두에게 똑같이 나눕니다</div></div>`,
     line:'나머지 카드는 참가자에게 나눠 드립니다. 사라진 세 장을 맞히십시오.',memo:'똑같이 나누고 남는 카드는 모두에게 공개합니다.'},
    {art:`<div class="annv"><div class="bub">${mono(BOTS.find(b=>b.id==='fox'),1)}<span>${cardEl(1)}${cardEl(7)}${cardEl(13)} 중 가진 카드는?</span></div><div class="bub">${mono(CAST[0],1)}<span>${cardEl(7)} 있어요. 그럼 저도 하나.</span></div></div>`,
     line:'질문은 거래입니다. 카드 세 장을 짚어 그중 가진 카드를 묻고, 상대도 하나 되묻습니다.',memo:'답은 늘 참이며 게임이 대신 답합니다. 거래를 거절할 수도 있습니다.'},
    {art:`<div class="tlw"><div class="cards3-hide">${[2,8,11].map(c=>cardEl(c,'cards3-ok')).join('')}</div><div class="tl"><span>+10</span><span>+7</span><span>+5</span><span>…</span></div><div class="tlb">틀리면 −5점</div></div>`,
     line:'내 차례에 질문 대신 맞히기를 선언할 수 있습니다. 먼저 맞힐수록 점수가 큽니다.',memo:'맞힌 사람은 패를 공개하고 자리에서 일어납니다.'},
    {art:`<div class="tlw"><div class="castrow">${CAST.map(p=>mono(p)).join('')}</div><div class="kick">PLAYERS 5</div></div>`,line:'열 바퀴가 지나거나 한 명만 남으면 끝납니다. 그럼, 게임을 시작하겠습니다.',memo:'메모장에는 확실한 것만 자동으로 표시됩니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.cards3-k{display:inline-flex;align-items:baseline;gap:1px;font-size:12px;font-weight:800;color:var(--s);border:1px solid var(--s);border-radius:6px;padding:0 4px;margin:0 1px;line-height:18px;background:#15151a;animation:fin .4s backwards}
.cards3-k b{font-size:14px;color:var(--tx)}
.cards3-deck{display:grid;grid-template-columns:repeat(5,auto);gap:8px}
.cards3-deck .cards3-k{font-size:14px;padding:4px 8px}.cards3-deck .cards3-k b{font-size:18px}
.cards3-hide{display:flex;gap:10px;justify-content:center}
.cards3-hide .cards3-k{font-size:15px;padding:10px 12px;border-radius:10px}.cards3-hide .cards3-k b{font-size:24px}
.cards3-back{border-style:dashed}.cards3-back b{color:var(--mu)}
.cards3-ok{box-shadow:0 0 0 2px rgba(91,191,138,.5)}
.cards3-no{opacity:.45}
.cards3-ps{display:grid;gap:5px;margin-bottom:6px}
.cards3-p{border:1px solid rgba(255,255,255,.07);border-radius:10px;padding:4px 2px;text-align:center;background:rgba(255,255,255,.02);min-height:40px;min-width:0;color:var(--tx)}
.cards3-p .mono{margin:0 auto 1px}
.cards3-p .nm{display:block;font-size:11px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cards3-p .st{display:block;font-size:11px;color:var(--mu);white-space:nowrap}
@media (max-width:359px){.cards3-p .st{white-space:normal;line-height:1.25}}
.cards3-p .st b{color:var(--gold2)}
.cards3-p:disabled{cursor:default}
.cards3-p.cards3-turn{border-color:var(--gold)}
.cards3-p.cards3-pick{border-color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.35)}
.cards3-p.cards3-done{opacity:.55}
.cards3-p.cards3-can{border-color:rgba(236,210,154,.4)}
.cards3-pad{display:grid;grid-template-columns:40px repeat(5,minmax(0,1fr));gap:5px}
.cards3-rl{display:grid;place-items:center;align-content:center;font-weight:900;font-size:15px;line-height:1.1;color:var(--s)}
.cards3-rl small{display:block;font-size:11px;color:var(--mu);font-weight:700}
.cards3-c{min-height:54px;min-width:0;border:1px solid var(--line);border-radius:9px;background:linear-gradient(180deg,#18181e,#0f0f13);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:2px 0;color:var(--tx);position:relative}
.cards3-c b{font-size:18px;font-weight:900;line-height:1.1;color:var(--s)}
.cards3-c i{font-style:normal;font-size:11px;color:var(--mu);height:16px;line-height:16px;display:flex;align-items:center}
/* 글씨 11px가 들어가게 14→16px */.cards3-c i .mono{width:16px;height:16px;font-size:11px;border-width:1px}
.cards3-c.cards3-x{opacity:.35}
.cards3-c.cards3-star{border-color:var(--gold2);box-shadow:0 0 12px -2px rgba(236,210,154,.6)}
.cards3-c.cards3-star i{color:var(--gold2);font-weight:900}
.cards3-c.cards3-hit{border-color:var(--grn);box-shadow:0 0 0 2px rgba(91,191,138,.45)}
.cards3-c[aria-pressed="true"]{border-color:var(--gold2);box-shadow:0 0 0 2px var(--gold2);opacity:1}
.cards3-c:disabled{cursor:default}
.cards3-act{margin-top:8px;min-height:54px;border:1px solid rgba(255,255,255,.07);border-radius:12px;padding:6px 8px;display:flex;gap:8px;align-items:center}
.cards3-act .cards3-lg{flex:1;min-width:0;font-size:12px;line-height:1.5;color:var(--mu)}
.cards3-act .cards3-lg div{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cards3-act .cards3-lg b{color:var(--gold2)}
.cards3-act .cards3-lg .cards3-k{font-size:11px;line-height:16px;padding:0 3px;animation:none}
.cards3-act .cards3-lg .cards3-k b{font-size:12px}
.cards3-act .cards3-lg .cards3-do{color:var(--tx);font-weight:700;font-size:12.5px;white-space:normal;overflow:visible}
.cards3-all{flex:none;border:1px solid var(--line);background:transparent;border-radius:9px;min-height:40px;padding:0 10px;font-size:12px;font-weight:700;color:var(--gold2)}
.cards3-full{font-size:13px;line-height:1.7;max-height:50vh;overflow:auto}
.cards3-full .cards3-k{animation:none}
@media (max-height:740px){.cards3-c{min-height:46px}.cards3-c b{font-size:17px}}`,
  async play(ctx){
    // 사라진 카드·남의 패는 숨긴 값: 판은 방장 기기만 아는 무작위(ctx.hs — 혼자 하기는 ctx.R 그대로)로 나누고, 첫 차례·공개 카드는 심판 값,
    //  각자 패는 그 사람에게만(see — 친구는 자기 열쇠로 잠가 방 문서에). 카드는 16진 한 글자씩(패 길이가 모두 같아 잠근 값 길이로 안 샘)
    const DR=await ctx.hs('ds'),S0=DR&&c3New(DR,ctx.players),hx=cs=>cs.map(c=>c.toString(16)).join(''),xh=s=>[...s].map(x=>parseInt(x,16));
    const hOk=k=>v=>typeof v==='string'&&v.length===k&&/^[0-9a-e]*$/.test(v)&&new Set(v).size===k,h=Math.floor(12/ctx.players.length);
    const [f0,o0]=await ctx.act(null,'dp',()=>[S0.first,hx(S0.open)],{ok:v=>Array.isArray(v)&&v.length===2&&Number.isInteger(v[0])&&v[0]>=0&&v[0]<ctx.players.length&&hOk(12-ctx.players.length*h)(v[1])});
    const hs=[];for(const[i,p]of ctx.players.entries())hs.push(await ctx.act(null,'h'+i,()=>hx(S0.P[i].hand),{hide:true,see:p.id,ok:v=>hOk(h)(v)&&!xh(v).some(c=>o0.includes(c.toString(16)))}));
    const S=S0||c3New(ctx.R,ctx.players,{hid:null,open:xh(o0),first:f0,hands:hs.map(x=>x&&xh(x))}),n=S.n,me=S.P.findIndex(p=>p.me),M=S.P[me],H=1<<n;
    const info=i=>ctx.players.find(p=>p.id===S.P[i].id),nm=i=>info(i).name,cn=cs=>cs.map(c3Name).join('·');
    const call=i=>{const x=nm(i);return x==='나'?'당신':x}; // 딜러가 부르는 이름(닉네임이 있으면 닉네임)
    const ga=i=>jo(call(i),'이','가');
    ctx.body.innerHTML=`<div class="cards3-ps" style="grid-template-columns:repeat(${n},minmax(0,1fr))"></div><div class="cards3-pad"></div><div class="cards3-act"><div class="cards3-lg"></div><button class="cards3-all">기록</button></div>`;
    ctx.body.appendChild(ctx.talk);
    const ps=ctx.body.querySelector('.cards3-ps'),pad=ctx.body.querySelector('.cards3-pad'),lg=ctx.body.querySelector('.cards3-lg');
    // ui: mode=null(보기)|'ask'|'back'(되묻기)|'guess', sel=고른 카드, to=고른 사람, reveal=끝나고 정답 표시
    const ui={mode:null,sel:[],to:-1,reveal:false,cb:null};
    const drawPs=()=>{ps.innerHTML=S.P.map((p,i)=>{const q=info(i),can=ui.mode==='ask'&&i!==me&&!p.done;
      const cls='cards3-p'+(S.turn===i&&!c3Over(S)?' cards3-turn':'')+(p.done?' cards3-done':'')+(can?' cards3-can':'')+(ui.to===i&&ui.mode?' cards3-pick':'');
      const st=p.done?`✓${p.done}등 <b>${p.pts}</b>`:`카드 ${p.hand.length}`+(p.pts?` <b>${p.pts}</b>`:'');
      return`<button class="${cls}" data-p="${i}"${can?'':' disabled'} aria-label="${esc(q.name)}">${mono(q,1)}<span class="nm">${esc(q.name)}</span><span class="st">${st}</span></button>`}).join('')};
    const drawPad=()=>{const P=M.K.poss,cs=c3Cands(S,M.K);
      pad.innerHTML=[0,1,2].map(s=>`<div class="cards3-rl" style="--s:${SC[s]}">${C3_SUIT[s]}<small>후보 ${cs[s].length}</small></div>`+
        [0,1,2,3,4].map(x=>{const c=s*C3_N+x,m=P[c];let cls='cards3-c',mk='';
          if(ui.reveal&&S.hid.includes(c)){cls+=' cards3-hit';mk='정답'}
          else if(M.hand.includes(c)){cls+=' cards3-x';mk='내 패'}
          else if(S.open.includes(c)){cls+=' cards3-x';mk='공개'}
          else if(m===H){cls+=' cards3-star';mk='★ 확실'}
          else if(!(m&H)){cls+=' cards3-x';const o=[...Array(n).keys()].filter(j=>m===1<<j);mk=o.length?mono(info(o[0]),1):'✕'}
          const on=ui.sel.includes(c),ok=ui.mode&&(ui.mode!=='guess'||(m&H));
          return`<button class="${cls}" style="--s:${SC[s]}" data-c="${c}" aria-pressed="${on}"${ok?'':' disabled'} aria-label="${c3Name(c)}"><b>${x+1}</b><i>${mk}</i></button>`}).join('')).join('')};
    const drawLog=(msg)=>{lg.innerHTML=msg?`<div class="cards3-do">${msg}</div>`:
      (M.log.length?M.log.slice(-2).reverse().map(e=>`<div>${esc(nm(e.p))} ${qa(e)}</div>`).join(''):'<div>내가 받은 답이 여기에 쌓입니다.</div>')};
    const qa=e=>e.cards.map(c=>cardEl(c,e.has.includes(c)?'cards3-ok':'cards3-no')).join('')+(e.has.length?'':' <b>없음</b>');
    const draw=()=>{drawPs();drawPad()};
    ctx.body.querySelector('.cards3-all').onclick=()=>ctx.dlg(`<h3>내가 받은 답</h3><div class="cards3-full">${M.log.length?M.log.map((e,k)=>`<div>${k+1}. ${esc(nm(e.p))} ${qa(e)}</div>`).join(''):'<p class="mu">아직 없습니다.</p>'}</div><p class="mu" style="font-size:12.5px">내 패: ${M.hand.map(c=>cardEl(c)).join('')}${S.open.length?'<br>공개: '+S.open.map(c=>cardEl(c)).join(''):''}</p><button class="btn" data-close>닫기</button>`);
    // 내 입력: 사람·카드 고르기. 단추 문구와 가능 여부는 매번 다시 그린다
    const setBar=()=>{const m=ui.mode;
      const need=m==='guess'?3:C3_Q,full=ui.sel.filter(c=>c!=null).length===need&&(m!=='ask'||ui.to>=0);
      let msg;
      if(m==='guess')msg=`무늬마다 한 장씩, 사라진 카드 3장을 고르세요. <b>틀리면 −5점</b>`;
      else if(m==='back')msg=`${esc(nm(ui.to))}에게 되물을 카드 3장을 고르세요.`;
      else msg=(ui.to<0?'① 위에서 물어볼 사람':'① '+esc(nm(ui.to)))+' · ② 물어볼 카드 3장을 고르세요.';
      drawLog(msg);ctx.hint(m==='guess'?'정답 3장을 고르세요. 무늬마다 한 장, 틀리면 5점을 잃어요.':m==='back'?'되물을 카드를 고르세요. 3장을 고르면 돼요.':'질문할 카드를 고르세요. 물어볼 사람 하나와 카드 3장을 누르고, 맞힐 자신이 있으면 맞히기를 누르세요.');
      ctx.bar.innerHTML=(m==='ask'?'<button class="btn ghost">맞히기</button>':m==='guess'?'<button class="btn ghost">질문으로</button>':'')+
        `<button class="btn"${full?'':' disabled'}>${m==='guess'?'맞히기 선언':'질문하기'}</button>`;
      const bs=ctx.bar.querySelectorAll('.btn');
      if(bs.length>1)bs[0].onclick=()=>{ui.mode=m==='ask'?'guess':'ask';ui.sel=[];setBar();draw()};
      bs[bs.length-1].onclick=()=>{if(!full)return;const cb=ui.cb;ui.cb=null;cb(m==='guess'?{guess:ui.sel.slice()}:{cards:ui.sel.slice().sort((a,b)=>a-b),p:ui.to})}};
    ctx.body.onclick=e=>{const t=e.target.closest('button');if(!t||!ui.mode||!ui.cb)return;
      if(t.dataset.p!=null&&ui.mode==='ask'){ui.to=+t.dataset.p}
      else if(t.dataset.c!=null){const c=+t.dataset.c;
        if(ui.mode==='guess'){const s=Math.floor(c/C3_N);ui.sel[s]=ui.sel[s]===c?null:c}
        else ui.sel=ui.sel.includes(c)?ui.sel.filter(x=>x!==c):[...ui.sel,c].slice(-C3_Q)}
      else return;
      setBar();draw()};
    const ask=(mode,to)=>ctx.input(res=>{ui.mode=mode;ui.sel=mode==='guess'?[null,null,null]:[];ui.to=to;ui.cb=res;setBar();draw()});
    const endInput=()=>{ui.mode=null;ui.sel=[];ui.to=-1;ctx.bar.innerHTML='';ctx.hint('');drawLog();draw()};
    const accept=from=>ctx.input(res=>{ctx.hint('거래를 받을지 고르세요. 받으면 서로 하나씩 묻고 답해요.');drawLog(`${esc(ga(from))} 거래를 청합니다. 받으면 서로 하나씩 묻고 답합니다.`);
      ctx.bar.innerHTML='<button class="btn ghost">거절</button><button class="btn">거래하기</button>';
      const [a,b]=ctx.bar.querySelectorAll('.btn');a.onclick=()=>res(false);b.onclick=()=>res(true)});
    const solvedSay=async i=>{const p=S.P[i];draw();
      ctx.flash('정답',i===me?'good':'',`${call(i)} · ${C3_PTS[p.done-1]}점`);
      await line(null,`정답입니다. ${ga(i)} ${['첫','두','세','네','다섯','여섯'][p.done-1]} 번째로 맞혀 ${C3_PTS[p.done-1]}점을 받습니다. 패는 ${cn(p.hand)}입니다.`)};
    draw();drawLog();
    ctx.card({kick:'GAME 06',big:'사라진 카드 3장',sm:`카드 15장 · 사라진 카드 3장 · 참가자 ${n}명`});
    await ctx.wait(1900);
    let fast=false;
    const W=ms=>ctx.wait(fast?Math.min(ms,180):ms);
    const line=async(id,t)=>{ctx.say(id,t);await W(900+t.length*40)}; // 줄 간격 0.9초 + 글자당 0.04초(내가 맞힌 뒤엔 빠르게)
    await line(null,`${call(me)}의 패는 ${cn(M.hand)}입니다.`+(S.open.length?` 공개 카드는 ${cn(S.open)}.`:'')+' 차례가 오면 한 사람에게 카드 3장을 짚어 묻습니다.');
    // 한 차례 대사는 3줄까지. 온라인: 차례인 자리가 [물을 자리, 카드 3장] 또는 [-1, 맞힐 카드 3장]을, 질문받은 자리가 거래·되물을 카드를 정한다(봇은 방장 기기).
    //  답은 두 사람만 알아서 심판이 묻는 사람에게만(see), 맞히기 판정도 심판 값. 남의 사람 자리는 봇 대사 대신 딜러가 전한다
    const hu=k=>S.P[k].type==='human',cOk=v=>Array.isArray(v)&&v.length===C3_Q&&new Set(v).size===C3_Q&&v.every(c=>Number.isInteger(c)&&c>=0&&c<15);
    const tv=a=>a.guess?[-1,...a.guess]:[a.p,...a.cards];
    const tOk=i=>v=>Array.isArray(v)&&v.length===4&&(v[0]===-1?v.slice(1).every((c,s)=>Number.isInteger(c)&&c>=0&&Math.floor(c/C3_N)===s):c3Partners(S,i).includes(v[0])&&cOk(v.slice(1)));
    // a가 b에게 묻고 b가 답함: 답은 짚은 카드마다 가졌나('101', 길이가 늘 같음)를 심판이 a에게만. b 기기는 자기 패로 안다
    const qAns=async(a,b,cards,key)=>{
      const f=await ctx.act(null,key,()=>cards.map(c=>S.P[b].hand.includes(c)?1:0).join(''),{hide:true,see:S.P[a].id,ok:v=>typeof v==='string'&&/^[01]{3}$/.test(v)&&cards.every((c,k)=>v[k]==='0'||!M.hand.includes(c)&&!S.open.includes(c))});
      return c3Q(S,a,b,cards,f!=null?cards.filter((c,k)=>f[k]==='1'):b===me?cards.filter(c=>M.hand.includes(c)):null)};
    let tn=0;
    while(!c3Over(S)){
      const i=S.turn,p=S.P[i],x=++tn;ctx.pill(`${Math.min(S.round,C3_ROUNDS)}/${C3_ROUNDS} 바퀴`);draw();
      const v=await ctx.act(p.id,'t'+x,i===me?async()=>{
          if(ctx.auto){await ctx.wait(100);const g=c3Plan(S,me,1);return tv(g?{guess:g}:c3Ask(S,me,c3Partners(S,me)))}
          const a=await ask('ask',-1);endInput();return tv(a)}
        :async()=>{await ctx.think(p.id,fast?180:undefined);const g=c3Plan(S,i);return tv(g?{guess:g}:c3Ask(S,i,c3Partners(S,i)))},{ok:tOk(i)}); // 봇 생각 0.7~2초(내가 맞힌 뒤엔 빠르게)
      if(v[0]<0){const g=v.slice(1);
        if(i===me)await line('me',`맞히겠습니다. ${cn(g)}!`);
        else{if(!hu(i))await line(p.id,GOL[p.type]||'맞히겠습니다.');await line(null,`${ga(i)} 맞히기를 선언합니다. ${cn(g)}…`)}
        // 판정(심판 값): 맞으면 맞힌 사람 패(공개하고 일어남), 틀리면 ''
        const r=await ctx.act(null,'g'+x,()=>g.join()===S.hid.join()?hx(S.P[i].hand):'',{ok:w=>w===''||hOk(h)(w)&&xh(w).every(c=>!g.includes(c)&&!S.open.includes(c)&&(i===me)===M.hand.includes(c))});
        if(r){S.hid=g.slice();S.P[i].hand=xh(r)}
        if(c3Guess(S,i,g,!!r)){await solvedSay(i);if(i===me){fast=true;ctx.say(null,'나머지 진행은 빠르게 보여 드립니다.')}}
        else if(i===me){ctx.flash('오답','bad',`${C3_MISS}점을 잃습니다`);await line(null,`틀렸습니다. ${C3_MISS}점을 잃습니다.`)}
        else await line(null,`틀렸습니다. ${ga(i)} ${C3_MISS}점을 잃습니다.`);
      }else{const j=v[0],cards=v.slice(1);
        if(i===me)await line('me',`${nm(j)}님, ${cn(cards)} 중 가진 카드는?`);
        else{if(!fast&&j!==me&&!hu(i)&&Math.random()<.35)await line(p.id,ASKL[p.type]||'하나 물을게요.');
          await line(null,`${ga(i)} ${call(j)}에게 묻습니다: ${cn(cards)} 중 가진 카드는?`)}
        const ok=await ctx.act(S.P[j].id,'a'+x,j===me?async()=>{const r=ctx.auto?true:await accept(i);endInput();return r}:()=>c3Accept(S,j),{ok:w=>typeof w==='boolean'});
        if(!ok)await(j===me?line('me','이번엔 거절할게요.'):hu(j)?line(null,`${ga(j)} 거래를 거절합니다.`):line(S.P[j].id,NOL[S.P[j].type]||'싫어요.'));
        else{const k1=await qAns(i,j,cards,'q'+x);
          if(i===me){draw();drawLog()}
          const b=await ctx.act(S.P[j].id,'b'+x,j===me?async()=>{if(ctx.auto)return c3Ask(S,me,[i]).cards;const r=await ask('back',i);endInput();return r.cards}:()=>c3Ask(S,j,[i]).cards,{ok:cOk}); // 되물을 카드 안내는 아래 칸에
          const k2=await qAns(j,i,b,'r'+x);
          if(i===me){const t=`${ans(k1)} 그럼 저도. ${cn(b)} 중에는?`;await(hu(j)?line(null,`${call(j)}의 답: ${t}`):line(S.P[j].id,t));ctx.say('me',ans(k2))}
          else if(j===me){await line('me',`${ans(k1)} 저도 묻죠. ${cn(b)} 중에는요?`);if(hu(i))ctx.say(null,`${call(i)}의 답: ${ans(k2)}`);else ctx.say(p.id,ans(k2));drawLog();draw()}
          else await line(null,`${ga(j)} 되묻습니다: ${cn(b)}. 답은 두 사람만 압니다.`)}
      }
      await W(400);c3Next(S);
    }
    // 판 끝: 사라진 카드와 모두의 패 공개(심판 값) → 모르던 남의 답도 채워 판 기록에
    const fin=await ctx.act(null,'end',()=>[hx(S.hid),...S.P.map(p=>hx(p.hand))],{ok:v=>Array.isArray(v)&&v.length===n+1&&v.every((s,k)=>hOk(k?h:3)(s))&&xh(v.join('')+o0).sort((a,b)=>a-b).join()===C3_ALL.join()
      &&xh(v[0]).every((c,s)=>Math.floor(c/C3_N)===s)&&v[me+1]===hx(M.hand)&&(!S.hid||v[0]===hx(S.hid))});
    S.hid=xh(fin[0]);S.P.forEach((p,k)=>p.hand=xh(fin[k+1]));
    for(const e of S.ev||[])if(e.cards&&!e.has)e.has=e.cards.filter(c=>S.P.find(p=>p.id===e.b).hand.includes(c));
    ui.reveal=true;draw();drawLog(`사라진 카드: ${S.hid.map(c=>cardEl(c)).join('')}`);
    fast=false;ctx.turn(null,'정답 공개');await line(null,`게임이 끝났습니다. 사라진 카드는 ${cn(S.hid)}입니다.`);
    if(ctx.auto)await ctx.wait(1200);
    else await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()});
    ctx.bar.innerHTML='';
    // 끝 순위(동점은 무작위)는 심판 값으로 — 온라인 기기마다 같게. 남이 보낸 순서는 점수·맞힌 순서가 맞는지 검사
    const cmp=(a,b)=>b.pts-a.pts||(a.done||99)-(b.done||99),ix=await ctx.act(null,'rk',()=>c3Rank(S).map(id=>S.P.findIndex(p=>p.id===id)),
      {ok:v=>Array.isArray(v)&&v.length===n&&new Set(v).size===n&&v.every((i,j)=>Number.isInteger(i)&&i>=0&&i<n&&(!j||cmp(S.P[v[j-1]],S.P[i])<=0))});
    const order=ix.map(i=>S.P[i].id),score=Object.fromEntries(S.P.map(p=>[p.id,p.pts]));
    ctx.done({order,tie:c3Tie(S,order),score,unit:'점',mine:[['점수',M.pts],['맞힌 순서',M.done?M.done+'번째':'못 맞힘'],['틀린 선언',M.miss+'번'],['받은 답',M.log.length+'개']],review:c3Review(S,id=>id==='me'?'나':ctx.players.find(p=>p.id===id).name)});
  }
});
})();
