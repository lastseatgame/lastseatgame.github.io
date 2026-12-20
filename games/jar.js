(()=>{
// CORE START — 쌓이는 항아리 규칙(화면과 상관없음, sim/jar.test.js가 이 구간을 읽는다)
// 항아리는 칩 4개로 시작해 라운드마다 +3. 모두 몰래 '손 넣기'·'기다리기'. 혼자 손 넣으면 항아리를 다 갖고 이 게임에서 빠진다(항아리는 4개부터 다시).
// 둘 이상이면 넣은 사람 모두 −2칩(그 칩은 항아리로). 손을 넣으려면 칩이 2개 이상 있어야 한다. 라운드 수는 6~8 중 비밀.
// 끝까지 남은 사람은 항아리를 똑같이 나눈다(나누고 남는 칩은 사라짐). 칩 많은 순
const JR_START=5,JR_BASE=4,JR_ADD=3,JR_PEN=2,JR_MIN=6,JR_MAX=8;
// 성격: th=손 넣는 항아리 크기(판마다 ±mood 흔듦), rho=문턱을 넘었을 때 넣고 싶은 정도, c=사람 몰림을 꺼리는 정도, say=한마디 하는 확률
const JR_K={T:{greedy:{th:8,rho:.7,c:.6,say:.5},safe:{th:6,rho:.6,c:.6,say:.3},calc:{th:8,rho:.7,c:1,say:.25},bluff:{th:7,rho:.5,c:.8,say:.6},loyal:{th:10,rho:.6,c:1,say:.5},fox:{th:9,rho:.5,c:1,say:.45},coward:{th:8,rho:.6,c:1.5,say:.35}},
  grow:8,fox:.6,bluffR:.1,small:1,lock:.85,mood:4,lead:2,leadR:3,leadD:3,catch:.8,catchR:5,crowd:.33}; // 12-08: crowd .3→.33·lead ≥ — 동점 가르기 뒤 8인 think 23.5→19.0%, r6 16.5% (정식 시험)
const JR_T=JR_K.T;
// 그 사람의 문턱: 성격 문턱 + 남은 사람이 적을수록 더 기다림, 그리고 먼저 나간 사람과 같아지는 크기 이상(같으면 늦게 손 넣은 쪽이 앞이라 같아도 됨)
// 12-08: 동점 가르기를 넣으며 '+1'(먼저 나간 사람보다 많아야)을 뺌 — 그대로면 봇은 같아지는 7개를 안 가져가 8인 '나간 직후 7개'가 20.8%(기준 18.75)
const jrTh=(S,q,base)=>{const n=jrIn(S).length,out=S.P.filter(x=>!x.in).map(x=>x.chips);
  return Math.max(base+Math.max(0,JR_K.small*(6-n)),out.length?Math.max(...out)-q.chips:0)};
// 지금 혼자 넣으면 남은 라운드에 아무도 못 따라오는 크기인가(공개 정보만: 칩, 라운드, 항아리)
const jrLock=(S,q)=>{const k=S.round+1,top=JR_BASE+JR_ADD*Math.max(0,JR_MAX-k-1);
  return S.P.every(x=>x===q||(x.in?x.chips+top:x.chips)<=q.chips+S.jar)};
const jrMood=(t,R)=>{const T=JR_T[t]||JR_T.calc;const m=JR_K.mood;return{...T,th:T.th+Math.floor(R()*(2*m+1))-m}};
// DR: 라운드 수(비밀)를 정할 숨긴 무작위(혼자면 R 그대로 — 무작위 순서 같음). 온라인 친구 기기는 null → rounds도 null, 끝은 jrPlay의 last로
function jrNew(R,players,DR=R){return{R,round:0,rounds:DR?JR_MIN+Math.floor(DR()*(JR_MAX-JR_MIN+1)):null,jar:JR_BASE,hist:[],over:false,left:0,
  P:players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,chips:JR_START,in:true,took:0,outR:0,tries:0,hits:0,share:0,h:[],k:jrMood(p.type||'calc',R)}))}}
const jrIn=S=>S.P.filter(p=>p.in);
const jrCan=p=>p.in&&p.chips>=JR_PEN;
// 한 라운드: picks {id:'g'(손 넣기)|'w'}. 칩이 모자라면 '기다리기'로 본다
// last: 이번이 마지막 라운드인가(라운드 수를 모르는 온라인 친구 기기는 심판 값으로 받아 넘김)
function jrPlay(S,picks,last=S.round+1>=S.rounds){
  const k=S.round+1,J=S.jar,live=jrIn(S),g=live.filter(p=>picks[p.id]==='g'&&jrCan(p));
  for(const p of live)p.h.push({J,g:g.includes(p)});
  const res={round:k,J,grab:g.map(p=>p.id),taker:null,pen:0,end:false,share:0};
  for(const p of g)p.tries++;
  if(g.length===1){const p=g[0];p.chips+=J;p.took=J;p.in=false;p.outR=k;res.taker=p.id;S.jar=JR_BASE}
  else{for(const p of g){p.chips-=JR_PEN;p.hits++}res.pen=JR_PEN*g.length;S.jar=J+res.pen}
  S.round=k;S.hist.push(res);
  const rest=jrIn(S);
  if(last||!rest.length){
    S.over=true;res.end=true;
    if(rest.length){const each=Math.floor(S.jar/rest.length);for(const p of rest){p.chips+=each;p.share=each}res.share=each;S.left=S.jar-each*rest.length}
  }else if(!res.taker)S.jar+=JR_ADD;
  return res;
}
// ── 봇: 공개된 것(지난 라운드에 누가 손 넣었는지, 이번 라운드 한마디, 성격)만 쓴다 ──
// 한마디: kind 'g'(넣겠다) 'w'(기다리겠다) 'pact'(다 같이 기다리자) 'x'(속뜻 없음)
// 성격마다 말과 행동이 다르다: 케이·코코는 말대로, 조커는 반대로 말하기 일쑤, 루나는 '기다리자'고 해 놓고 넣는다
function jrTalk(S){
  const R=S.R,J=S.jar,out=[],bots=shuffle(jrIn(S).filter(p=>!p.me&&p.type!=='human'),R); // 사람 자리(온라인)는 봇 한마디 없음
  for(const p of bots){if(out.length>=2||R()>p.k.say)continue;let kind='x';
    if(p.type==='loyal'){p.plan=jrBot(S,p,out);kind=p.plan}
    else if(p.type==='coward')kind='w';
    else if(p.type==='bluff')kind=R()<.65?'g':'w';
    else if(p.type==='fox'){kind=R()<.6?'pact':'x';if(kind==='pact')p.plan='g?'}
    else if(p.type==='greedy')kind=J>=jrTh(S,p,p.k.th)?'g':'x';
    else if(p.type==='safe')kind=J>=jrTh(S,p,p.k.th)&&R()<.5?'g':'x';
    out.push({id:p.id,kind})}
  return out;
}
// q가 이번에 손 넣을 확률 어림: 봇(성격을 앎)은 성격 문턱으로(판마다 흔들린 몫은 모름), 사람(나·온라인 친구, 성격을 모름)은 '항아리 몇 개부터 넣는 사람인가'를
// 지난 선택으로 어림(처음엔 10 근처). 한마디는 말한 사람의 성격만큼 믿는다
const JR_TRUST={loyal:[.92,.05],coward:[.5,.03],bluff:[.3,.5],fox:[.6,.55],greedy:[.75,.3],safe:[.65,.3],calc:[.5,.3]}; // [넣겠다고 했을 때, 기다리겠다고 했을 때]
const JR_TH=[];for(let t=3;t<=30;t++)JR_TH.push(t);
const JR_RHO=[[.1,.3],[.25,.3],[.45,.25],[.7,.15]];   // 문턱을 넘었을 때 실제로 넣는 비율 후보와 처음 무게
const jrSig=(J,t,r)=>.02+r/(1+Math.exp(-(J-t+.5)*1.2));
// 넣고 싶은 정도(0~1): 못 따라오는 크기면 lock, 늦은 라운드에 기다려 나눠 가져도 지는데 지금 가져가면 앞서면 catch,
// 아니면 문턱 위에서 rho(크면 더), 지금 가져가면 나간 사람들과 같거나 앞서면 ×lead
function jrWant(S,q,th0){
  if(!jrCan(q))return 0;
  const J=S.jar,T=JR_T[q.type]||JR_T.calc,K=JR_K,k=S.round+1,n=jrIn(S).length,out=S.P.filter(x=>!x.in).map(x=>x.chips),top=out.length?Math.max(...out):-1;
  if(jrLock(S,q))return K.lock;
  if(k>=K.catchR&&top>=0&&q.chips+J>top&&top>=q.chips+J/n)return K.catch;
  const th=jrTh(S,q,th0),lead=k>=K.leadR&&top>=0&&q.chips+J>=top&&J>=th-K.leadD; // 같아져도 앞섬(늦게 넣은 쪽이 이김)
  if(J<th&&!lead)return 0;
  return Math.min(.95,T.rho*(1+Math.max(0,J-th)/K.grow)*(lead?K.lead:1));
}
// 사람 몰림을 빼기 전 확률(성격 버릇 포함)
function jrHz0(S,q,said,th0){
  const J=S.jar,last=S.hist[S.hist.length-1];
  if(q.type==='loyal'&&said&&said.some(x=>x.kind==='pact'&&x.id!==q.id))return .03;   // 케이는 '다 같이 기다리자'를 지킴
  if(q.type==='fox'&&last&&last.grab.length>=2&&J>=5)return JR_K.fox;                 // 루나는 부딪힌 바로 다음 판(다들 겁낼 때)
  return jrWant(S,q,th0)||.02;
}
function jrGuess(S,q,said,kn){
  if(!jrCan(q))return 0;
  const J=S.jar,s=said&&said.find(x=>x.id===q.id),tr=JR_TRUST[q.type]||JR_TRUST.calc;
  let p;
  if(kn&&!q.me&&q.type!=='human')p=jrHz0(S,q,said,(JR_T[q.type]||JR_T.calc).th);
  else{let z=0,pg=0;
    for(const t of JR_TH)for(const[r,w]of JR_RHO){let L=w*Math.exp(-.5*((t-10)/4)**2);for(const x of q.h){const v=jrSig(x.J,t,r);L*=x.g?v:1-v}z+=L;pg+=L*jrSig(J,t,r)}
    p=z?pg/z:.1}
  if(s&&s.kind==='g')p=tr[0];else if(s&&s.kind==='w')p=tr[1];else if(s&&s.kind==='pact')p=tr[1]*1.1;
  return p;
}
// 이번에 q 말고 손 넣을 사람 수 어림
const jrCrowd=(S,q,said)=>jrIn(S).reduce((a,x)=>x===q?a:a+jrGuess(S,x,said,true),0);
// 실제로 넣을 확률 = 넣고 싶은 정도 ÷ (1 + 몰림 × 성격의 몰림 꺼림 c). 같은 걸 노리는 사람이 많으면 서로 덜 넣어 다 같이 부딪히지 않는다
function jrHz(S,q,said){const T=JR_T[q.type]||JR_T.calc,d=jrHz0(S,q,said,q.k?q.k.th:T.th);return d<=.02?d:Math.min(.95,d/(1+JR_K.crowd*T.c*jrCrowd(S,q,said)))}
// 봇 고르기: 케이는 말한 대로, 루나는 '기다리자' 해 놓고 넣기 일쑤, 조커는 가끔 아무렇게나, 나머지는 jrHz대로
function jrBot(S,p,said=[]){
  if(!jrCan(p))return'w';
  const R=S.R,J=S.jar;
  if(jrIn(S).length===1)return'w';                                                   // 혼자 남으면 끝까지 기다려 다 가짐
  if(p.type==='loyal'&&p.plan&&said.some(x=>x.id===p.id))return p.plan;
  if(p.type==='fox'&&p.plan==='g?'&&said.some(x=>x.id===p.id)&&J>=5)return R()<JR_K.fox?'g':'w';
  if(p.type==='bluff'&&R()<JR_K.bluffR)return J>=5?'g':'w';
  return R()<jrHz(S,p,said)?'g':'w';
}
// 순위: 칩 많은 순 → 마지막으로 손 넣은 라운드가 늦은 쪽 → 처음 손 넣은 라운드가 이른 쪽 → 제비뽑기(안 넣었으면 마지막 0·처음 99)
// 12-07: '늦게 남은 사람 우선'은 8인 '나간 직후 7개 가져가기'를 1.68배로, '먼저 나간 사람 우선'은 3인 '10개면 넣기'를 1.60배로 키워서 뺐다
// 12-08: 칩만 보면 3인 1위 동점(제비뽑기) 27.6% — 셋이 두 번씩 부딪혀 칩 1개로 묶이고 끝에 똑같이 나누는 판이 많아서. 부딪힌 시점은 다르니 그걸로 가름 → 6.5%
const jrLastTry=p=>{let r=0;p.h.forEach((x,i)=>{if(x.g)r=i+1});return r},jrFirstTry=p=>{const i=p.h.findIndex(x=>x.g);return i<0?99:i+1};
const jrCmp=(a,b)=>b.chips-a.chips||jrLastTry(b)-jrLastTry(a)||jrFirstTry(a)-jrFirstTry(b);
function jrRank(S){return shuffle(S.P.slice(),S.R).sort(jrCmp).map(p=>p.id)}
function jrRound(S,pick){const said=jrTalk(S),picks={};for(const p of jrIn(S))picks[p.id]=pick&&pick(S,p,said)||jrBot(S,p,said);for(const p of S.P)delete p.plan;return jrPlay(S,picks)}
function jrSim(R,players){const S=jrNew(R,players);while(!S.over)jrRound(S);return S}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const jrTie=(S,o)=>{const c=jrCmp,P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
const EXPORT={jrTie,jrLastTry,jrFirstTry,jrCmp,JR_K,JR_T,JR_START,JR_BASE,JR_ADD,JR_PEN,JR_MIN,JR_MAX,jrNew,jrIn,jrCan,jrPlay,jrTalk,jrTh,jrLock,jrWant,jrHz0,jrHz,jrGuess,jrSig,jrCrowd,jrBot,jrRank,jrRound,jrSim};
// CORE END

// 봇 한마디(15자 안팎): 말 종류(g 넣겠다·w 기다리겠다·pact 다 같이 기다리자·x 속뜻 없음) × 성격
const SAY={
  g:{greedy:'이번 항아리는 내 거야.',safe:'이 정도면 넣을래요.',calc:'이번엔 넣는 게 맞아요.',bluff:'지금 넣는다! 비켜!',loyal:'저 이번에 넣어요. 피하세요.',fox:'난 넣을 거야.',coward:'저, 넣어도 될까요…'},
  w:{greedy:'아직 작아.',safe:'아직 기다릴게요.',calc:'아직 기다리는 게 낫습니다.',bluff:'난 이번엔 쉰다.',loyal:'이번엔 기다릴게요.',fox:'난 쉴게.',coward:'저, 저는 기다릴래요…'},
  pact:{fox:'다 같이 기다리자. 더 커져.'},
  x:{greedy:'항아리 꽤 커졌네.',safe:'다들 조심해요.',calc:'확률을 보는 중입니다.',bluff:'다들 떨고 있네?',loyal:'정직하게 갑시다.',fox:'누가 먼저 넣을까?',coward:'부딪히는 건 싫어요…'}};
const TAKE={greedy:'전부 내 거다!',safe:'챙겨서 나갈게요.',calc:'지금이 최적이었습니다.',bluff:'봤지? 진짜 넣었잖아.',loyal:'말한 대로 넣었어요.',fox:'먼저 실례할게.',coward:'어, 혼자였네요…'};
const HIT={greedy:'비켜라 좀!',safe:'아, 겹쳤네요.',calc:'계산 밖이군요.',bluff:'누가 따라 했어?',loyal:'약속이 깨졌네요.',fox:'다들 욕심이네.',coward:'히익, 칩이…'};
const WIN={greedy:'역시 내가 1등이다.',safe:'아껴서 이겼어요.',calc:'예상대로입니다.',bluff:'다 계획대로였지.',loyal:'정직하게 이겼어요.',fox:'속았지?',coward:'어, 어쩌다 이겼네요…'};
const SK=['g','w','pact','x']; // 온라인 심판 값으로 보낼 한마디 종류 번호
const POT=(n,cls='')=>`<div class="jar-jar ${cls}"><div class="jar-neck"></div><div class="jar-pot">${'<i></i>'.repeat(n)}</div></div>`;

LS.register({
  id:'jar',title:'쌓이는 항아리',cat:'main',players:8,range:[3,8],
  sim(R,players){const S=jrSim(R,players),score={};for(const p of S.P)score[p.id]=p.chips;const o=jrRank(S);return{order:o,tie:jrTie(S,o),score}},
  desc:'항아리가 커질 때까지 기다릴까, 지금 들고 나갈까. 혼자 손 넣은 사람만 가져가요.',
  goal:'언제 항아리를 들고 나갈지 골라 칩 1위',
  core:['항아리는 칩 4개로 시작해 라운드마다 3개씩 늘어요.','모두 몰래 손 넣기·기다리기. 혼자 넣으면 다 갖고 빠져요.','여럿이 넣으면 모두 −2칩. 끝까지 남으면 항아리를 나눠요.'],
  rules:`<ol><li>모두 칩 <b>5개</b>로 시작해요. 가운데 항아리는 칩 <b>4개</b>로 시작해 라운드마다 <b>3개씩</b> 늘어요.</li>
<li>매 라운드 모두 몰래 <b>손 넣기</b> 또는 <b>기다리기</b>를 골라 동시에 공개해요. 손을 넣으려면 칩이 <b>2개 이상</b> 있어야 해요.</li>
<li><b>혼자</b> 손을 넣으면 항아리를 전부 갖고 이 게임에서 <b>빠져요</b>. 가진 칩은 그대로 지켜요. 항아리는 다시 4개부터.</li>
<li><b>둘 이상</b>이 넣으면 넣은 사람 모두 <b>2칩</b>을 내고, 그 칩은 항아리로 들어가요.</li>
<li>라운드 수는 <b>6~8 중 비밀</b>이에요. 끝까지 남은 사람은 항아리를 <b>똑같이 나눠요</b>(나누고 남는 칩은 사라져요). 혼자 남으면 다 가져요.</li>
<li>봇은 가끔 한마디를 해요. 말대로 하는지는 성격마다 달라요.</li>
<li>끝나면 칩이 가장 많은 사람이 1위예요. 같으면 <b>마지막으로 손을 넣은 라운드가 늦은 사람</b>, 그것도 같으면 처음 손을 넣은 라운드가 이른 사람이 앞서요(그래도 같으면 제비뽑기).</li></ol>`,
  intro:{kick:'GAME 16',slides:[
    {art:`<div class="tcard"><div class="kick">GAME 16</div><div class="tt serif">쌓이는 항아리</div><div class="ts">MAIN GAME · 참가자 3~8인</div><div class="ln2"></div></div>`,line:'열여섯 번째 게임을 소개하겠습니다.'},
    {art:`<div class="jar-demo">${POT(4)}<b class="jar-arrow">+3</b>${POT(7)}</div>`,line:'가운데 항아리에 칩 4개가 있습니다. 라운드마다 3개씩 늘어납니다.'},
    {art:`<div class="jar-demo"><span class="jar-pick">손 넣기</span><span class="jar-pick jar-w">기다리기</span></div>`,line:'매 라운드 모두 몰래 손을 넣을지, 기다릴지 고릅니다.',memo:'손을 넣으려면 칩이 2개 이상 있어야 합니다.'},
    {art:`<div class="jar-demo">${POT(10)}<b class="jar-arrow">›</b><div class="jar-solo">${CAST.slice(1,2).map(p=>mono(p)).join('')}<small>+10 · 나감</small></div></div>`,line:'혼자 손을 넣으면 항아리를 모두 가지고 이 게임에서 빠집니다.',memo:'항아리는 다시 4개부터 시작합니다.'},
    {art:`<div class="jar-demo"><div class="jar-solo">${CAST.slice(1,3).map(p=>mono(p)).join('')}<small>둘 다 −2</small></div><b class="jar-arrow">›</b>${POT(14)}</div>`,line:'둘 이상이 손을 넣으면 넣은 사람 모두 2칩을 항아리에 넣습니다.'},
    {art:`<div class="tlw"><div class="castrow">${CAST.slice(0,4).map(p=>mono(p)).join('')}</div><div class="kick">GAME</div></div>`,line:'라운드 수는 6에서 8 사이, 비밀입니다. 그럼, 게임을 시작하겠습니다.',memo:'끝까지 남은 사람은 항아리를 똑같이 나눕니다. 모두 칩 5개로 시작하고, 칩이 가장 많은 사람이 1위입니다.'},
  ]},
  css:`.jar-ps{display:grid;gap:5px;margin-bottom:8px}
.jar-p{border:1px solid rgba(255,255,255,.07);border-radius:10px;padding:4px 5px;display:grid;grid-template-columns:auto minmax(0,1fr);gap:1px 4px;align-items:center;background:rgba(255,255,255,.02);min-width:0}
.jar-p b{font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.jar-p span{grid-column:1/-1;font-size:11px;color:var(--mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.jar-p em{font-style:normal;color:var(--gold2);font-weight:800}
.jar-p i{font-style:normal;margin-left:3px}.jar-p i.jar-gold{color:var(--gold2);font-weight:800}.jar-p i.jar-red{color:var(--red);font-weight:800}
.jar-p.jar-me{border-color:rgba(236,210,154,.4)}.jar-p.jar-off{opacity:.62}
.jar-stage{display:flex;align-items:center;justify-content:center;gap:16px;margin:2px 0 8px}
.jar-num{text-align:center;position:relative;min-width:64px}.jar-num small{display:block;font-size:11px;color:var(--mu)}
.jar-num b{display:block;font-size:40px;line-height:1.05;color:var(--gold2);font-weight:900}
.jar-num em{position:absolute;left:50%;top:-4px;transform:translateX(-50%);font-style:normal;font-weight:900;font-size:15px;color:var(--gold2);opacity:0;white-space:nowrap}
.jar-num em.jar-go{animation:jarup 1s ease}.jar-num em.jar-bad{color:var(--red)}
@keyframes jarup{0%{opacity:0;transform:translate(-50%,10px)}25%{opacity:1}100%{opacity:0;transform:translate(-50%,-14px)}}
.jar-jar{width:142px;flex:none}
.jar-neck{width:84px;height:11px;margin:0 auto;border:2px solid rgba(236,210,154,.55);border-bottom:none;border-radius:8px 8px 0 0}
.jar-pot{height:112px;border:2px solid rgba(236,210,154,.55);border-radius:20px 20px 44px 44px;background:linear-gradient(180deg,rgba(236,210,154,.03),rgba(236,210,154,.09));display:flex;flex-wrap:wrap-reverse;align-content:flex-start;justify-content:center;gap:2px;padding:7px 9px;overflow:hidden;transition:opacity .35s}
.jar-pot i{width:13px;height:13px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#f6e2ad,#c99a3e 70%);box-shadow:0 1px 0 #7a5a1c;animation:jarin .35s backwards}
@keyframes jarin{from{transform:translateY(-36px);opacity:0}}
.jar-jar.jar-take .jar-pot{opacity:.15}
.jar-hist{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:3px;margin-bottom:8px}
.jar-h{border:1px solid var(--line);border-radius:7px;text-align:center;padding:2px 0;min-width:0}
.jar-h small,.jar-h i{display:block;font-size:11px;color:var(--mu);font-style:normal;line-height:1.3;white-space:nowrap;overflow:hidden}
.jar-h b{display:block;font-size:13px;color:var(--gold2);line-height:1.2;min-height:16px}
.jar-h.jar-q{border-style:dashed;opacity:.6}.jar-h.jar-now{border-color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.22)}
.jar-h i.jar-red{color:var(--red)}.jar-h i.jar-gold{color:var(--gold2)}
.jar-demo{display:flex;align-items:center;justify-content:center;gap:14px}
.jar-demo .jar-pot{height:84px}.jar-demo .jar-jar{width:104px}.jar-demo .jar-neck{width:60px}
.jar-arrow{font-size:20px;color:var(--gold2);font-weight:900}
.jar-pick{border:1px solid var(--gold2);border-radius:10px;padding:10px 14px;font-weight:900;color:#1a140a;background:var(--gold2)}.jar-pick.jar-w{background:none;color:var(--tx);border-color:var(--line)}
.jar-solo{display:flex;flex-wrap:wrap;justify-content:center;gap:6px;max-width:110px}.jar-solo .mono{width:40px;height:40px;font-size:16px}.jar-solo small{flex-basis:100%;text-align:center;font-size:12px;color:var(--gold2);font-weight:800}
@media (max-height:700px){.jar-pot{height:96px}.jar-num b{font-size:34px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    // 라운드 수(비밀)는 숨긴 무작위 ctx.hs로: 혼자면 ctx.R 그대로, 온라인은 방장 기기만 알고 친구 기기는 null
    const S=jrNew(ctx.R,ctx.players,await ctx.hs('dl')),me=S.P.find(p=>p.me),info=id=>ctx.players.find(p=>p.id===id),nm=p=>info(p.id).name,who=p=>p.me?'당신':nm(p),byId=id=>S.P.find(p=>p.id===id);
    ctx.body.innerHTML=`<div class="jar-ps"></div><div class="jar-stage"><div class="jar-num"><small>항아리</small><b></b><em></em></div>${POT(0)}</div><div class="jar-hist"></div>`;
    ctx.body.appendChild(ctx.talk);
    const q=s=>ctx.body.querySelector(s),ps=q('.jar-ps'),num=q('.jar-num b'),plus=q('.jar-num em'),jar=q('.jar-jar'),pot=q('.jar-pot'),hist=q('.jar-hist');
    let fast=false,tags={};const log=[];
    const W=ms=>ctx.wait(fast?60:ms);
    const line=async(id,t)=>{if(fast)return;ctx.say(id,t);await ctx.wait(900+40*t.length)}; // 읽을 시간(0.9초 + 글자당 0.04초)
    const drawPs=()=>{ps.style.gridTemplateColumns=`repeat(${Math.min(4,S.P.length)},minmax(0,1fr))`;
      ps.innerHTML=S.P.map(p=>{const t=tags[p.id]||(p.in?['','남음']:['jar-gold',`+${p.took} 나감`]);
        return`<div class="jar-p${p.me?' jar-me':''}${p.in?'':' jar-off'}">${mono(info(p.id),1)}<b>${esc(p.me?'나':nm(p))}</b><span>${ctx.ico('chip',null,'칩')} <em>${p.chips}</em><i class="${t[0]}">${esc(t[1])}</i></span></div>`}).join('')};
    // 항아리 그림: 칩 v개(그림은 48개까지), add가 있으면 숫자 위에 '+3' 같은 글이 떠오름
    const setJar=(v,add,bad)=>{num.textContent=v;const n=Math.min(48,v);let k=pot.children.length;
      if(n<k)pot.innerHTML='',k=0;
      for(;k<n;k++){const i=document.createElement('i');i.style.animationDelay=`${(k%16)*35}ms`;pot.appendChild(i)}
      if(add){plus.textContent=add;plus.className='';void plus.offsetWidth;plus.className='jar-go'+(bad?' jar-bad':'')}};
    const drawHist=()=>{hist.innerHTML=Array.from({length:JR_MAX},(_,i)=>{const h=S.hist[i],k=i+1,sec=!h&&k>JR_MIN;
      const r=!h?['','']:h.taker?['jar-gold',byId(h.taker).me?'나':nm(byId(h.taker)).slice(0,2)]:h.grab.length?['jar-red','쾅']:['','–'];
      return`<div class="jar-h${sec?' jar-q':''}${!S.over&&k===S.round+1?' jar-now':''}"><small>${k}R</small><b>${h?h.J:sec?'?':''}</b><i class="${r[0]}">${esc(r[1])}</i></div>`}).join('')};
    drawPs();setJar(S.jar);drawHist();
    ctx.card({kick:'GAME 16',big:'쌓이는 항아리',sm:`칩 ${JR_START}개로 시작 · 라운드 ${JR_MIN}~${JR_MAX} (비밀)`});
    await ctx.wait(1900);
    await line(null,'항아리에 칩 4개가 있습니다. 매 라운드 손을 넣을지 기다릴지 몰래 고르십시오.');
    while(!S.over){
      const k=S.round+1,J=S.jar,live=jrIn(S);
      ctx.pill(`${k}라운드`);tags={};drawPs();drawHist();ctx.picked(null);
      if(k>1)await line(null,`${k}라운드. 항아리에 칩 ${J}개.`);
      // 봇 한마디는 심판 값(방장 기기만 jrTalk — 봇 속셈 plan도 방장만 앎). 한 줄 = 자리×4 + 말 종류(SK)
      let said=null;const sv=await ctx.act(null,'s'+k,()=>(said=jrTalk(S)).map(x=>S.P.findIndex(p=>p.id===x.id)*4+SK.indexOf(x.kind)),
        {ok:v=>Array.isArray(v)&&v.length<=2&&new Set(v.map(e=>e>>2)).size===v.length&&v.every(e=>{const p=Number.isInteger(e)&&e>=0&&S.P[e>>2];return!!p&&!p.me&&p.type!=='human'&&p.in})});
      if(!said)said=sv.map(e=>({id:S.P[e>>2].id,kind:SK[e&3]}));
      for(const s of said){const p=byId(s.id);await line(p.id,(SAY[s.kind]||{})[p.type]||SAY.x[p.type]||'…')}
      // 고르기: 모두 몰래 동시에(ctx.act secret, 내 것부터). 빠진 자리·칩이 모자란 자리도 '기다리기'를 내야 방장이 함께 공개함
      const picks={},jk='j'+k,jok=p=>v=>v==='w'||v==='g'&&jrCan(p);
      if(me.in){
        if(live.length===1&&!fast){await line(null,'혼자 남았습니다. 끝까지 기다리면 항아리를 모두 가집니다. 남은 라운드는 빠르게 진행합니다.');fast=true}
        if(!jrCan(me)&&!fast){await line(null,'칩이 2개 미만이라 손을 넣을 수 없습니다. 남은 라운드는 빠르게 진행합니다.');fast=true}
      }
      picks[me.id]=await ctx.act(me.id,jk,!me.in||fast||!jrCan(me)?()=>'w':ctx.auto?async()=>{await ctx.wait(150);return jrBot(S,me,said)}:()=>ctx.input(done=>{
            ctx.hint(`혼자 넣으면 ${J}개를 갖고 빠져요. 여럿이면 2칩을 내요.`);
            ctx.bar.innerHTML=`<button class="btn ghost">기다리기</button><button class="btn">손 넣기 · ${J}개</button>`;
            const[a,b]=ctx.bar.children;a.onclick=()=>done('w');b.onclick=()=>done('g')}),{secret:true,ok:jok(me)});
      ctx.bar.innerHTML='';ctx.hint('');
      if(me.in&&!fast)ctx.picked(me.id);
      // 봇이 한 명씩 고름(✓만 보임) → 모두 고르면 함께 공개. 남의 사람 자리는 그 사람 값을 기다림(시간이 지나 봇이 맡으면 그때 계산)
      let ch=Promise.resolve();
      await Promise.all([...shuffle(live.filter(x=>!x.me),ctx.R).map(p=>ctx.act(p.id,jk,()=>ch=ch.then(()=>{if(!fast)return ctx.think(p.id,700+ctx.R()*500)}).then(()=>jrBot(S,p,said)),{secret:true,ok:jok(p)})
          .then(v=>{picks[p.id]=v;if(!fast)ctx.picked(p.id)})),
        ...S.P.filter(p=>!p.me&&!live.includes(p)).map(p=>ctx.act(p.id,jk,()=>'w',{secret:true,ok:jok(p)}))]);
      for(const p of S.P)delete p.plan;
      // 마지막 라운드인가: 라운드 수는 방장 기기만 알아서, 모두 고른 뒤 심판 값으로(그 전엔 방 문서에 없음)
      const r=jrPlay(S,picks,await ctx.act(null,'e'+k,()=>k>=S.rounds,{ok:v=>typeof v==='boolean'&&(v?k>=JR_MIN:k<JR_MAX)}));log.push({said,r});
      for(const p of live)tags[p.id]=r.taker===p.id?['jar-gold',`+${r.J} 나감`]:r.grab.includes(p.id)?['jar-red','쾅 −2']:['','기다림'];
      drawPs();drawHist();
      if(r.taker){const t=byId(r.taker);
        jar.classList.add('jar-take');setJar(r.J,`−${r.J}`,1);ctx.out(t.id);
        if(!fast)ctx.flash(t.me?'항아리 획득':`${nm(t)} 획득`,t.me?'good':'',`칩 ${r.J}개를 들고 나감`);
        await line(null,`혼자 손을 넣은 ${jo(who(t),'이','가')} 칩 ${r.J}개를 가지고 나갑니다.`);
        if(!t.me)await line(t.id,TAKE[t.type]||'…');
        await W(300);jar.classList.remove('jar-take');setJar(0);setJar(JR_BASE);
        if(t.me&&!S.over){await line(null,'남은 라운드는 빠르게 진행합니다.');fast=true}
      }else if(r.grab.length){
        setJar(r.J+r.pen,`+${r.pen}`);
        if(!fast&&r.grab.includes(me.id))ctx.flash('쾅','bad','2칩이 항아리로 들어갔습니다');
        await line(null,`${r.grab.length}명이 함께 손을 넣었습니다. 모두 2칩씩 항아리로 들어갑니다.`);
        const b=r.grab.map(byId).find(p=>!p.me&&p.type!=='human');if(b&&TK(1,k)()<.6)await line(b.id,HIT[b.type]||'…');
      }else await line(null,'아무도 손을 넣지 않았습니다.');
      if(!S.over&&!r.taker){await W(300);setJar(S.jar,`+${JR_ADD}`)}
      if(fast)await W(150);
    }
    fast=false;drawHist();
    // 비밀이던 라운드 수 공개(판 기록용, 모두 나가서 일찍 끝났으면 실제 라운드보다 클 수 있음)
    S.rounds=await ctx.act(null,'rn',()=>S.rounds,{ok:v=>Number.isInteger(v)&&v>=Math.max(JR_MIN,S.round)&&v<=JR_MAX&&(!jrIn(S).length||v===S.round)});
    const rest=jrIn(S),last=S.hist[S.hist.length-1];
    await line(null,`이번 게임은 ${S.round}라운드에서 끝났습니다.`);
    if(rest.length){
      for(const p of rest)tags[p.id]=['jar-gold',`+${p.share} 나눔`];
      drawPs();setJar(S.left,`−${last.share*rest.length}`,1);
      await line(null,rest.length===1?`끝까지 남은 ${jo(who(rest[0]),'이','가')} 항아리 칩 ${last.share}개를 모두 가집니다.`
        :`끝까지 남은 ${rest.length}명이 항아리 칩을 ${last.share}개씩 나눕니다.${S.left?` 남은 ${S.left}개는 사라집니다.`:''}`);
    }
    // 끝 순위(같으면 제비뽑기)는 심판 값으로 — 온라인 기기마다 같게. 남이 보낸 순서는 jrCmp 순서가 맞는지 검사
    const ix=await ctx.act(null,'rk',()=>jrRank(S).map(id=>S.P.findIndex(p=>p.id===id)),
      {ok:v=>Array.isArray(v)&&v.length===S.P.length&&new Set(v).size===v.length&&v.every((i,j)=>Number.isInteger(i)&&i>=0&&i<S.P.length&&(!j||jrCmp(S.P[v[j-1]],S.P[i])<=0))});
    const order=ix.map(i=>S.P[i].id),score={};for(const p of S.P)score[p.id]=p.chips;
    const pos=order.indexOf(me.id)+1,top=byId(order[0]),sec=byId(order[1]);
    if(top.chips===sec.chips)await line(null,jrCmp(top,sec)?'1위 칩이 같아, 손을 넣은 라운드로 순위를 가립니다.':'1위 칩과 손 넣은 라운드가 모두 같아 제비뽑기로 정합니다.');
    ctx.turn(null,`${nm(top)} 1위`);
    ctx.flash(`최종 ${pos}위`,pos===1?'good':'bad',`칩 ${me.chips}개`);
    if(!top.me)await line(top.id,WIN[top.type]||'…');
    await ctx.wait(1600);
    if(!ctx.auto)await ctx.input(done=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>done()});
    ctx.bar.innerHTML='';
    // 판 기록: 비밀이던 라운드 수, 라운드마다 손 넣은 사람(말과 다르게 한 봇 표시), 봇 마음속 문턱, 1위 동점 가르기
    const RN=id=>id==='me'?'나':info(id).name,wrap=(h,a)=>a.reduce((o,x)=>{const l=o[o.length-1];if((l+' '+x).length>60)o.push('   '+x);else o[o.length-1]=l+' '+x;return o},[h]);
    const review=[`라운드 수: ${S.rounds} (비밀이었음)`,...log.flatMap(({said,r})=>{const odd=said.filter(x=>(x.kind==='g')!==r.grab.includes(x.id)&&x.kind!=='x').map(x=>`${RN(x.id)} 말과 반대`);
        return wrap(`${r.round}R 항아리 ${r.J} · 손: ${r.grab.map(RN).join('·')||'없음'}${r.taker?` → ${RN(r.taker)} 가져감`:r.grab.length>1?' → 쾅':''}`,odd.length?['·',...odd]:[])}),
      ...wrap('봇 문턱(이 크기부터 넣고 싶음):',S.P.filter(p=>!p.me).map(p=>`${RN(p.id)} ${p.k.th}`))];
    {const [a,b]=order.map(byId),LT=p=>jrLastTry(p)?jrLastTry(p)+'R':'안 넣음',FT=p=>jrFirstTry(p)<99?jrFirstTry(p)+'R':'안 넣음';
      if(a.chips===b.chips)review.push(`1위 동점(칩 ${a.chips}) → `+(!jrCmp(a,b)?'제비뽑기':`마지막 손 넣기 ${RN(a.id)} ${LT(a)}·${RN(b.id)} ${LT(b)}`+(jrLastTry(a)===jrLastTry(b)?`, 처음 ${FT(a)}·${FT(b)}`:'')))}
    ctx.done({order,tie:jrTie(S,order),score,unit:'칩',review,mine:[['남은 칩',me.chips],['가져간 항아리',me.took?me.took+'개':'없음'],['부딪힘',me.hits+'번'],['나눠 받음',me.in?me.share+'개':'-']]});
  }
});
})();
