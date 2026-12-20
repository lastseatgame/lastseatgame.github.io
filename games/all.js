// 배포용 묶음 — bundle-games.js가 games/*.js를 그대로 이어 붙여 만듦. 손으로 고치지 말고 다시 돌린다
;// ── games/auction.js
(()=>{
// CORE START — 눈치 경매 규칙(화면과 상관없음, sim/auction.test.js가 이 구간을 읽는다)
const AU_ROUNDS=6,AU_START=15;
function auNew(R,players){
  const boxes=Array.from({length:AU_ROUNDS},()=>3+Math.floor(R()*10)); // 보물 3~12
  return{R,round:0,boxes,carry:0,P:players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,chips:AU_START,tre:0,won:0,got2:0,h:[]}))};
}
const auValue=S=>S.boxes[S.round]+S.carry;
const auLeft=S=>AU_ROUNDS-S.round;
// q의 이번 입찰 어림: 공개된 지난 입찰 비율(입찰÷상자 값)의 평균·흩어짐으로 5점. 처음엔 누구나 0.6 근처로 본다
const AU_Z=[-1.28,-.52,0,.52,1.28];
function auGuess(S,q){
  const V=auValue(S),h=q.h,k=h.length+1,m=(.6+h.reduce((a,b)=>a+b,0))/k,sd=Math.max(.05,Math.sqrt((.02+h.reduce((a,b)=>a+(b-m)**2,0))/k));
  return AU_Z.map(z=>Math.max(0,Math.min(q.chips,Math.round((m+z*sd)*V))));
}
// x칩을 냈을 때 값어치(남의 입찰을 40번 뽑아 평균): 내 이익 − rel×(가장 많이 얻는 남의 이익). 1등은 보물×val−x, 2등은 1등이 낸 칩×two
// 인원이 적을수록 '남이 얻는 몫'을 더 따진다(3명이면 1등이 비싸게 사는 건 2등만 좋은 일)
function auEV(S,p,val=1,two=1,R=S.R){
  const V=auValue(S),G=S.P.filter(q=>q!==p).map(q=>auGuess(S,q)),rel=Math.min(1,3/(S.P.length+1)),K=40,ev=new Array(p.chips+1).fill(0);
  for(let k=0;k<K;k++){
    const o=G.map(g=>g[Math.floor(R()*5)]).sort((a,b)=>b-a),t=o[0],s2=o[1]??0,nt=o.filter(v=>v===t).length,n2=o.filter(v=>v===s2).length;
    for(let x=0;x<=p.chips;x++){let my=0,ot=0;
      if(x>t){my=V*val-x;ot=t>0?x/nt:0}                                   // 내가 1등
      else if(x<t&&nt===1){
        if(x>s2){my=two*t;ot=V-t}                                         // 내가 2등
        else if(x===s2&&x>0){my=two*t/(n2+1);ot=Math.max(V-t,t/(n2+1))}   // 2등 나눔
        else ot=Math.max(V-t,s2>0?t/n2:0)}
      ev[x]+=(my-rel*ot)/K}}
  return ev;
}
// 봇 입찰: 남의 버릇을 읽어 기대 이익이 큰 값 근처에서 무작위(같은 값어치끼리 섞음). 성격은 보물 욕심(val)·2등 선호(two)·흔들림(t)
const AU_HUNT={calc:.7,fox:.7,greedy:.5,bluff:.3,safe:.3,coward:.2};
// 허세 흔들림 2→1.5, 아무 값 20→10%(2026-12-07): 조커 셋 판에서 '남의 버릇 읽기'가 52.8%(1200판)
const AU_T={greedy:[1.3,.9,1.2],safe:[.85,1,1],calc:[1,1,.5],bluff:[1.1,1,1.5],loyal:[1,1,1],fox:[.95,1.3,.8],coward:[.7,1,1.2]};
// R: 기본 S.R. 화면 판은 방장만 아는 무작위(12-18 점검: 공개 S.R로 모든 기기에서 미리 계산해 친구 기기가 봇 값을 알 수 있었음)
function auBotBid(S,p,R=S.R){
  const [val,two,t]=AU_T[p.type]||AU_T.calc,cap=p.chips;
  if(p.type==='bluff'&&R()<.1)return Math.min(cap,Math.round(auValue(S)*(.3+R())));
  // 버릇 맞서기: 지난 세 번 입찰 비율이 거의 같은 사람이 있으면 그 사람 예상 값 +1(2등 자리를 뺏거나 싸게 낙찰)
  if(AU_HUNT[p.type]&&R()<AU_HUNT[p.type]){const V=auValue(S);
    const xs=S.P.filter(q=>q!==p&&q.h.length>=2&&Math.max(...q.h.slice(-3))-Math.min(...q.h.slice(-3))<=.12)
      .map(q=>Math.min(q.chips,Math.round(q.h.slice(-3).reduce((a,b)=>a+b,0)/Math.min(3,q.h.length)*V))+1+Math.floor(R()*3)).filter(x=>x>1&&x<=cap&&x<V*val);
    if(xs.length)return Math.max(...xs)}
  const ev=auEV(S,p,val,two,R);let b=0,bu=-1e9;
  for(let x=0;x<=cap;x++){const u=ev[x]-t*Math.log(-Math.log(R()||1e-9));if(u>bu){bu=u;b=x}}
  return b;
}
function auPlay(S,bids){
  const V=auValue(S);
  for(const p of S.P)p.h.push(Math.max(0,Math.min(p.chips,Math.floor(+bids[p.id]||0)))/V);
  const arr=S.P.map(p=>({p,b:Math.max(0,Math.min(p.chips,Math.floor(+bids[p.id]||0)))})).sort((a,b)=>b.b-a.b);
  const top=arr[0].b,tops=arr.filter(x=>x.b===top);
  const res={V,bids:arr.map(x=>({id:x.p.id,b:x.b})),winner:null,pay:0,to:[],each:0,carry:false};
  if(top===0||tops.length>1){S.carry=V;res.carry=true}
  else{
    const w=arr[0],rest=arr.slice(1),sec=rest.length?rest[0].b:0,secs=sec>0?rest.filter(x=>x.b===sec):[];
    w.p.chips-=w.b;w.p.tre+=V;w.p.won++;S.carry=0;res.winner=w.p.id;res.pay=w.b;
    if(secs.length){const each=Math.floor(w.b/secs.length);for(const x of secs){x.p.chips+=each;x.p.got2+=each}res.to=secs.map(x=>x.p.id);res.each=each}
  }
  S.round++;return res;
}
const auScore=p=>p.tre+p.chips;
function auRank(S){return shuffle(S.P.slice(),S.R).sort((a,b)=>auScore(b)-auScore(a)||b.tre-a.tre).map(p=>p.id)}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const auTie=(S,o)=>{const c=(a,b)=>auScore(b)-auScore(a)||b.tre-a.tre,P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
const EXPORT={auTie,AU_ROUNDS,AU_START,auNew,auValue,auGuess,auEV,auBotBid,auPlay,auScore,auRank};
// CORE END

const LINES={greedy:'이번 상자는 내가 가져간다.',safe:'저는 조금만 걸게요.',calc:'2등 자리가 제일 남는 장사죠.',bluff:'전부 건다! …아마도.',loyal:'값만큼만 정직하게 낼게요.',fox:'누가 1등 하든 난 상관없어.',coward:'저, 저는 조금만요…'};
const BOX=v=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h16v10H4zM3 6h18v3H3zM12 6v13M9 6c-2-3 1-4 3 0M15 6c2-3-1-4-3 0" fill="none" stroke="#e0c180" stroke-width="1.4" stroke-linejoin="round"/></svg>`;

LS.register({
  id:'auction',title:'눈치 경매',cat:'main',players:8,range:[3,8],
  sim(R,players){const S=auNew(R,players);while(S.round<AU_ROUNDS){const b={};for(const p of S.P)b[p.id]=auBotBid(S,p);auPlay(S,b)}
    const score={};for(const p of S.P)score[p.id]=auScore(p);const o=auRank(S);return{order:o,tie:auTie(S,o),score}},
  desc:'보물 상자를 몰래 입찰. 1등이 갖고, 1등이 낸 칩은 2등에게.',
  goal:"보물 점수 + 남은 칩을 가장 많이",core:["상자마다 모두 몰래 칩을 걸어요(0칩도 돼요).","가장 많이 건 사람이 상자를 가져가요. 1등끼리 같으면 다음 상자로 이월돼요.","1등이 건 칩은 2등이 공짜로 받아요. 아슬아슬한 2등이 짭짤해요."],
  // 연습 한 판(공용 틀: index.html prStep — 「?」 규칙 창에서 시작, 기록 안 남음). 늘 같은 시드로 상자 두 개
  practice:{seed:7,steps:[
    ['[data-q="h"]','가진 칩의 절반을 걸어 볼게요. 「절반」을 누르세요.'],
    ['#pbar .btn','「입찰하기」를 누르세요. 남의 입찰은 공개 전까지 안 보여요.'],
    ['#pbar .btn','1등은 상자를, 2등은 1등이 낸 칩을 받았어요. 「다음 상자」를 누르세요.'],
    ['.auction-pm[data-d="1"]','「+」「−」로 1칩씩 바꿔요. 「+」를 눌러 보세요.'],
    ['#pbar .btn','「입찰하기」를 누르세요.']],
    end:'상자는 모두 6개예요. 끝에 보물 점수와 남은 칩을 더해 가장 많은 사람이 이겨요.'},
  rules:`<ol><li>상자 6개가 차례로 나옵니다. 상자 숫자가 보물 점수예요.</li>
<li>모두 칩 15개로 시작해 <b>몰래</b> 입찰해요(0칩도 됨).</li>
<li>가장 많이 낸 사람이 상자를 가져가고, 낸 칩은 <b>2등에게</b> 넘어가요. 2등이 여럿이면 똑같이 나눠요(나머지는 버림, 0칩을 낸 2등은 못 받아요).</li>
<li>2등은 칩을 하나도 안 내고 1등 칩을 받아요. 1등 바로 아래 <b>아슬아슬한 2등</b>이 제일 짭짤해요.</li>
<li>1등이 동점이면 아무도 못 가져가고 보물은 <b>다음 상자에 더해져요</b>.</li>
<li>끝나면 <b>보물 + 남은 칩</b>이 가장 많은 사람이 1위예요(같으면 보물이 많은 사람, 그래도 같으면 무작위).</li></ol>`,
  intro:{kick:'GAME 02',slides:[
    {art:`<div class="tcard"><div class="kick">GAME 02</div><div class="tt serif">눈치 경매</div><div class="ts">MAIN GAME · 참가자 8인</div><div class="ln2"></div></div>`,line:'두 번째 게임을 소개하겠습니다.'},
    {art:`<div class="auction-strip big">${[7,4,11,5,9,3].map((v,i)=>`<div class="auction-bx" style="animation-delay:${i*80}ms">${BOX()}<b>+${v}</b></div>`).join('')}</div>`,
     line:'상자 여섯 개가 차례로 경매에 오릅니다. 모두 칩 15개로 시작합니다.',memo:'상자의 숫자만큼 보물 점수를 받습니다.'},
    {art:`<div class="auction-demo">${['gold','fox','salt'].map(id=>{const p=BOTS.find(b=>b.id===id);return`<div>${mono(p)}<span class="auction-env">?</span></div>`}).join('')}</div>`,
     line:'모두 몰래 입찰합니다. 가장 많이 낸 사람이 상자를 가져갑니다.',memo:'0칩을 내도 됩니다.'},
    {art:`<div class="auction-flow">${mono(BOTS.find(b=>b.id==='gold'))}<div><b>9칩</b><span>1등 → 2등</span></div>${mono(BOTS.find(b=>b.id==='fox'))}</div>`,
     line:'1등이 낸 칩은 은행이 아니라 2등에게 넘어갑니다.',memo:'2등은 칩을 잃지 않고 받기만 합니다. 1등을 노릴지, 아슬아슬한 2등을 노릴지.'},
    {art:`<div class="auction-carry"><div class="auction-bx dim"><b>+7</b><i>동점</i></div><div class="auction-arrow">→</div><div class="auction-bx on"><b>+11</b><i>7 + 4</i></div></div>`,
     line:'1등이 동점이면 아무도 못 가져가고, 보물은 다음 상자에 더해집니다.'},
    {art:`<div class="tlw"><div class="castrow">${CAST.map(p=>mono(p)).join('')}</div><div class="kick">PLAYERS 8</div></div>`,line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.auction-strip{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px;margin:4px 0 10px}
.auction-strip.big{grid-template-columns:repeat(3,64px);gap:10px}
.auction-bx{border:1px solid var(--line);border-radius:10px;background:linear-gradient(180deg,#18181e,#0f0f13);padding:6px 2px 5px;text-align:center;min-height:62px;animation:fin .4s backwards;position:relative}
.auction-bx svg{width:18px;height:18px;display:block;margin:0 auto 1px;opacity:.8}
.auction-bx b{display:block;font-size:17px;font-weight:900;color:var(--gold2);line-height:1.2}
.auction-bx i{display:block;font-style:normal;font-size:11px;color:var(--mu);min-height:14px}
.auction-bx.on{border-color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.3),0 0 18px rgba(201,164,92,.3)}
.auction-bx.dim{opacity:.45}
.auction-bx.grow b{color:#fff;font-size:19px;text-shadow:0 0 10px rgba(236,210,154,.8);animation:auction-grow .6s}
@keyframes auction-grow{0%{transform:scale(.4);opacity:.2}}
.auction-bx .mono{margin:1px auto 0}
.auction-carry{display:flex;align-items:center;gap:12px}.auction-carry .auction-bx{width:78px}.auction-arrow{color:var(--gold);font-weight:900;font-size:20px}
.auction-ps{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:10px}
.auction-p{border:1px solid rgba(255,255,255,.07);border-radius:10px;padding:6px 3px;text-align:center;background:rgba(255,255,255,.02);position:relative;transition:border-color .2s}
.auction-p .mono{margin:0 auto 2px}
.auction-p .nm{font-size:11.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.auction-p .st{font-size:11px;color:var(--mu);line-height:1.35}
.auction-p .st b{color:var(--gold2)}
.auction-p .bd{position:absolute;top:-7px;right:3px;font-size:11px;font-weight:900;background:var(--mu);color:#1a140a;border-radius:6px;padding:0 5px;line-height:16px}
.auction-p.auction-win{border-color:var(--grn)}.auction-p.auction-win .bd{background:var(--grn)}
.auction-p.auction-two{border-color:var(--gold)}.auction-p.auction-two .bd{background:var(--gold2)}
.auction-p.auction-me{border-color:rgba(236,210,154,.35)}
.auction-bid{display:flex;align-items:center;justify-content:center;gap:14px;margin-top:10px}
.auction-pm{width:52px;height:52px;border-radius:50%;border:1px solid var(--line);background:#15151a;color:var(--gold2);font-size:24px;font-weight:800}
.auction-pm:disabled{opacity:.3}
.auction-v{display:block;font-size:34px;font-weight:900;color:var(--gold2);text-align:center;min-width:64px;line-height:1.1}
.auction-bid small{display:block;font-size:11.5px;color:var(--mu);text-align:center}
.auction-q{display:flex;gap:6px;justify-content:center;margin-top:8px}
.auction-q button{border:1px solid var(--line);background:transparent;border-radius:999px;padding:7px 14px;font-size:13px;font-weight:700;color:var(--gold2);min-height:40px}/* 누를 곳 40px 이상(36→40) */
.auction-tip{font-size:11.5px;color:var(--mu);text-align:center;margin-top:6px}
.auction-demo{display:flex;gap:22px}
.auction-demo>div{display:grid;gap:8px;justify-items:center}
.auction-env{width:46px;height:32px;border:1px solid var(--line);border-radius:6px;display:grid;place-items:center;font-weight:900;color:#b9a0f5;background:#15151a}
.auction-flow{display:flex;align-items:center;gap:14px}
.auction-flow .mono{width:46px;height:46px;font-size:18px}
.auction-flow div{text-align:center}.auction-flow b{display:block;font-size:22px;color:var(--gold2)}.auction-flow span{font-size:12px;color:var(--mu)}
@media (max-height:740px){.auction-bx svg{display:none}.auction-bx{min-height:46px}.auction-pm{width:46px;height:46px}.auction-v{font-size:30px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    const S=auNew(ctx.R,ctx.players),me=S.P.find(p=>p.me),info=id=>ctx.players.find(p=>p.id===id);
    const NM=id=>{const n=info(id).name;return id==='me'&&n==='나'?'당신':n}; // 내 이름은 닉네임(없으면 '당신')
    ctx.body.innerHTML=`<div class="auction-strip"></div><div class="auction-ps"></div>`;
    ctx.body.appendChild(ctx.talk);
    const bidBox=document.createElement('div');ctx.body.appendChild(bidBox);
    const strip=ctx.body.querySelector('.auction-strip'),ps=ctx.body.querySelector('.auction-ps');
    const hist=[];
    // 지금까지 잇달아 이월된 상자 수(12-20 고칠 목록 30번: 이월이 쌓여 커진 걸 보이게)
    const cc=()=>{let n=0;for(let i=hist.length-1;i>=0&&hist[i].carry;i--)n++;return n};
    // 말 한 줄 뒤엔 읽을 틈(0.9초 + 글자당 0.04초), 봇은 0.7~2초 생각
    const line=async(id,t)=>{ctx.say(id,t);await ctx.wait(900+40*t.length)};
    const drawStrip=()=>{strip.innerHTML=S.boxes.map((v,i)=>{const h=hist[i];let cls='auction-bx',sub='';
      if(i===S.round&&!h)cls+=' on';else if(i>S.round)cls+=' dim';
      const g=!h&&i===S.round&&S.carry;
      if(h){sub=h.carry?'<i>이월</i>':mono(info(h.winner),1)}else if(g){cls+=' grow';sub=`<i>이월 ${cc()}번</i>`}else sub='<i></i>';
      return`<div class="${cls}"${g?` title="${v} + 이월 ${S.carry}"`:''}>${BOX()}<b>+${g?v+S.carry:v}</b>${sub}</div>`}).join('')};
    const drawPs=(r)=>{ps.innerHTML=S.P.map(p=>{const q=info(p.id);let cls='auction-p'+(p.me?' auction-me':''),bd='';
      if(r){const b=r.bids.find(x=>x.id===p.id).b;bd=`<span class="bd">${b}</span>`;if(r.winner===p.id)cls+=' auction-win';else if(r.to.includes(p.id))cls+=' auction-two'}
      return`<div class="${cls}">${bd}${mono(q,1)}<div class="nm">${esc(q.name)}</div><div class="st">${ctx.ico('chip',null,'칩')} <b>${p.chips}</b><br>${ctx.ico('gem',null,'보물')} <b>${p.tre}</b></div></div>`}).join('')};
    drawStrip();drawPs();
    ctx.card({kick:'GAME 02',big:'눈치 경매',sm:`상자 ${AU_ROUNDS}개 · 칩 ${AU_START}개로 시작`});
    await ctx.wait(1900);
    while(S.round<AU_ROUNDS){
      const V=auValue(S),k=S.round+1;
      ctx.pill(`${k}/${AU_ROUNDS} 상자`);drawStrip();drawPs();ctx.picked(null);
      await line(null,S.carry?`${k}번째 상자, 이월 ${cc()}번으로 커져 보물 ${V}개입니다(${S.boxes[S.round]} + 이월 ${S.carry}).`:`${k}번째 상자, 보물 ${V}개입니다.`);
      const talkers=shuffle(S.P.filter(p=>!p.me&&p.type!=='human'),TK(1,k)).slice(0,TK(2,k)()<.5?1:2);// 사람 자리(온라인)는 봇 대사 없음
      for(const t of talkers)await line(t.id,LINES[t.type]||'…');
      // 봇 입찰은 내 입찰을 보기 전에 정한다(지난 입찰 기록만 씀). 온라인: 입찰은 모두 몰래 동시에(ctx.act secret, 내 것부터), 봇 자리는 방장 기기만 계산
      const BR=await ctx.hs('ap'+S.round),bids={},pre={},bk='b'+S.round,bok=p=>v=>Number.isInteger(v)&&v>=0&&v<=p.chips;if(BR)for(const p of S.P)if(!p.me&&p.type!=='human')pre[p.id]=auBotBid(S,p,BR); // 친구 기기(BR=null)는 봇 입찰을 정하지 않음
      const mine=await ctx.act(me.id,bk,ctx.auto?async()=>{await ctx.wait(100);return auBotBid(S,me)}:()=>ctx.input(res=>{ // 복사본을 넘기면 봇이 자기 자신을 '남'으로 셈(q!==p) → 판 안의 me 그대로(관전: 그 봇 성격 — 12-18 점검 17번)
        let b=Math.min(me.chips,Math.round(V*.5));
        bidBox.innerHTML=`<div class="auction-bid"><button class="auction-pm" data-d="-1" aria-label="1칩 빼기">−</button><div><b class="auction-v"></b><small>입찰 칩 · 가진 ${ctx.ico('chip',null,'칩')} ${me.chips}</small></div><button class="auction-pm" data-d="1" aria-label="1칩 더하기">+</button></div><div class="auction-q"><button data-q="0">0칩</button><button data-q="h">절반</button><button data-q="a">전부</button></div><div class="auction-tip">1등은 상자를, 2등은 1등이 낸 칩을 공짜로 받아요<br>아슬아슬한 2등이 짭짤해요</div>`;
        const draw=()=>{bidBox.querySelector('.auction-v').textContent=b;const [m,p]=bidBox.querySelectorAll('.auction-pm');m.disabled=b<=0;p.disabled=b>=me.chips};
        bidBox.onclick=e=>{const t=e.target.closest('button');if(!t)return;
          if(t.dataset.d)b+=+t.dataset.d;else if(t.dataset.q)b=t.dataset.q==='0'?0:t.dataset.q==='h'?Math.floor(me.chips/2):me.chips;
          b=Math.max(0,Math.min(me.chips,b|0));draw()};
        draw();ctx.hint('걸 칩을 정해 입찰하세요. 아무도 내 입찰을 못 봐요.');
        ctx.bar.innerHTML='<button class="btn">입찰하기</button>';ctx.bar.firstChild.onclick=()=>res(b);
      }),{secret:true,ok:bok(me)});
      bidBox.innerHTML='';ctx.hint('');ctx.bar.innerHTML='';
      bids.me=mine;ctx.picked('me');
      // 남은 봇이 한 명씩 고르는 모습 → 모두 고르면 공개(온라인 남의 사람 자리는 그 사람 입찰을 기다림. 시간이 지나 봇이 맡으면 그때 계산)
      let ch=Promise.resolve();
      await Promise.all(shuffle(S.P.filter(p=>!p.me),ctx.R).map(p=>ctx.act(p.id,bk,()=>ch=ch.then(()=>ctx.think(p.id,600+ctx.R()*400)).then(()=>p.id in pre?pre[p.id]:auBotBid(S,p,BR||S.R)),{secret:true,ok:bok(p)})
        .then(v=>{bids[p.id]=v;ctx.picked(p.id)})));
      await ctx.wait(500);
      const r=auPlay(S,bids),last=S.round>=AU_ROUNDS;hist.push(r);
      drawStrip();drawPs(r);ctx.turn(null,r.carry?'1등 없음':`${NM(r.winner)} 낙찰`);
      if(r.carry){const z=r.bids[0].b===0,nb=last?0:S.boxes[S.round],n=cc();
        ctx.flash(z?'입찰 없음':'1등 동점','bad',last?'보물이 사라집니다':`다음 상자 +${nb} → +${nb+r.V} (이월 ${n}번째)`);
        await ctx.wait(600);
        await line(null,(z?'아무도 입찰하지 않았습니다.':`1등이 칩 ${r.bids[0].b}개로 동점입니다.`)+(last?' 보물은 사라집니다.':` 보물 ${r.V}개가 다음 상자로 넘어가 ${nb+r.V}개로 커집니다(이월 ${n}번째).`))}
      else{
        ctx.flash('낙찰',r.winner==='me'?'good':'',`${NM(r.winner)} · 칩 ${r.pay}개`);await ctx.wait(600);
        await line(null,`${jo(NM(r.winner),'이','가')} 칩 ${r.pay}개로 보물 ${r.V}개를 가져갑니다.`);
        if(r.to.length)await line(null,`낸 칩은 2등 ${r.to.map(NM).join(', ')}에게 갑니다.`+(r.to.length>1?` ${r.each}개씩 나눕니다.`:''));
        else await line(null,'2등이 없어 칩은 은행으로 들어갑니다.');
      }
      if(ctx.auto)await ctx.wait(100);
      else await ctx.input(res=>{ctx.bar.innerHTML=`<button class="btn">${S.round<AU_ROUNDS?'다음 상자':'결과 보기'}</button>`;ctx.bar.firstChild.onclick=()=>res()});
      ctx.bar.innerHTML='';
    }
    // 끝 순위(동점은 무작위)는 심판 값으로 — 온라인 기기마다 같게. 남이 보낸 순서는 점수·보물 순서가 맞는지 검사
    const o0=auRank(S),cmp=(a,b)=>auScore(b)-auScore(a)||b.tre-a.tre,ix=await ctx.act(null,'rk',()=>o0.map(id=>S.P.findIndex(p=>p.id===id)),
      {ok:v=>Array.isArray(v)&&v.length===S.P.length&&new Set(v).size===v.length&&v.every((i,j)=>Number.isInteger(i)&&i>=0&&i<S.P.length&&(!j||cmp(S.P[v[j-1]],S.P[i])<=0))});
    const order=ix.map(i=>S.P[i].id),score={};for(const p of S.P)score[p.id]=auScore(p);
    // 판 기록: 상자마다 모두의 입찰(큰 순)과 낙찰. 60자 넘으면 다음 줄로
    const RN=id=>id==='me'?'나':info(id).name,wrap=(h,a)=>a.reduce((o,x)=>{const l=o[o.length-1];if((l+' '+x).length>60)o.push('   '+x);else o[o.length-1]=l+' '+x;return o},[h]);
    const review=hist.flatMap((r,i)=>wrap(`${i+1}R 보물 ${r.V}:`,[...r.bids.map(x=>`${RN(x.id)} ${x.b}`),r.carry?'→ 이월':`→ ${RN(r.winner)} 낙찰`]));
    ctx.done({order,tie:auTie(S,order),score,unit:'점',mine:[['보물',me.tre],['남은 칩',me.chips],['낙찰',me.won+'번'],['2등 수입',me.got2]],review});
  }
});
})();

;// ── games/bluff.js
(()=>{
// CORE START — 허세 카드 규칙(화면과 상관없음, sim/bluff.test.js가 이 구간을 읽는다)
// 카드 1~9 네 벌(36장). 모두 칩 12개, 카드 4장. 3바퀴 동안 차례마다 참가비 1칩을 판돈에 내고
// 카드 한 장을 엎어 "N 이상"(3~9)이라고 말한다. 왼쪽 사람이 믿으면 값(N)만큼 칩을 주고, 의심하면 뒤집는다.
const BL_ROUNDS=3,BL_START=12,BL_HAND=4,BL_PAY=[0,0,0,1,1,2,2,3,3,4];
function blNew(R,players){
  const deck=shuffle(Array.from({length:36},(_,i)=>1+i%9),R);
  return{R,round:0,k:0,first:0,pot:0,shown:[],log:[],P:players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,chips:BL_START,hand:deck.splice(0,BL_HAND).sort((a,b)=>a-b),lies:0,truths:0,won:0,lost:0,jq:0,dq:0}))};
}
const blN=S=>S.P.length;
const blWho=S=>(S.first+S.k)%blN(S);                    // 지금 말하는 사람(자리 번호)
const blResp=S=>(blWho(S)+1)%blN(S);                     // 왼쪽 사람이 믿을지 의심할지
const blOver=S=>S.round>=BL_ROUNDS;
// q가 보기에 말이 참일 확률: 남은 카드로 봐서 N 이상을 가졌을 확률 + 아니면 그래도 정직할 믿음(지금까지 뒤집힌 기록)
function blTrue(S,q,c,N){
  const cnt=Array(10).fill(4);for(const x of q.hand)cnt[x]--;for(const x of S.shown)cnt[x]--;
  let pool=0,lo=0;for(let v=1;v<=9;v++){const m=Math.max(0,cnt[v]);pool+=m;if(v<N)lo+=m}
  const hi=pool-lo;if(!hi)return 0; // 남은 카드에 N 이상이 하나도 없으면 확실히 거짓(12-08 벌주기: 모든 성격이 의심)
  // 겁쟁이는 한 사람이 큰 숫자(7 이상)를 세 번째 부르면 다시 센다: 앞의 말(안 뒤집힘)이 다 참이려면 처음 카드(손 + 낸 k장)에
  // 그 숫자 이상이 k+1장 있어야 한다(초기하분포). 예전엔 지금 손만 봐서 '늘 7 이상'이 겁쟁이 판 66%였다(2026-12-07).
  // 12-08: 같은 숫자만 세던 것을 '그 숫자 이상'으로 넓힘 — 9·8·7로 내려 부르는 '늘 3 부풀리기'가 겁쟁이 판 45%였다.
  // 12-08: 봇끼리는 서로 성격(이름)을 알아 말버릇으로 판단하고, 처음 보는 사람(나, 온라인 남의 사람 자리)의 큰 말은 모든 봇이 세어 본다.
  // 기억 정확도가 성격마다 다르다(BL_MEM, 계산은 다·욕심은 흐리게). 셈으로 거의 불가능하면(BL_LOW 밑) 평판으로 봐주지 않는다.
  // (모든 성격이 봇의 말까지 세게 해 보니 봇끼리 헛의심이 늘어 8명 판 1등 칩이 커지고 생각하는 전략이 15.7→11%로 떨어졌다)
  const hu=c.me||c.type==='human',mem=hu?BL_MEM[q.type]??.8:1,k0=(hu||q.type==='coward')&&N>=7?S.log.filter(x=>x.c===c.id&&!x.doubt&&x.N>=N&&(mem>=1||S.R()<mem)).length:0,k=k0>=2?k0:0,m=c.hand.length+k;
  const Cb=(n,r)=>{if(r<0||r>n)return 0;let x=1;for(let i=0;i<r;i++)x=x*(n-i)/(i+1);return x};
  let A=0;for(let j=k+1;j<=m;j++)A+=Cb(hi,j)*Cb(lo,m-j);A/=Cb(pool,m)||1;
  const H=(c.truths+.4)/(c.lies+c.truths+1); // H: 뒤집힌 기록으로 본 '정직할 믿음'(처음 0.4, 참이 드러날수록 오름)
  return hu&&A<BL_LOW?A:A+(1-A)*H;
}
const BL_MEM={calc:1,coward:1,fox:.9,safe:.9,loyal:.9,bluff:.8,greedy:.7},BL_LOW=.1;
// 받는 사람 버릇: 두 번 넘게 판정했는데 한 번도 의심 안 함 = 잘 믿음, 늘 의심 = 잘 의심함
const blSoft=q=>BL_SOFT.includes(q.type)&&!q.me||q.jq>=2&&!q.dq,blHard=q=>q.jq>=2&&q.dq===q.jq;
// 봇이 받는 쪽일 때: 의심했을 때 기대 칩 − 믿었을 때 기대 칩 > 성격 기준 이면 의심(짠돌이·의리 1.5→1, 2026-12-07: '늘 7 이상'이 노아·케이 판 42%)
const BL_DB={calc:0,safe:1,loyal:1,coward:3,greedy:-.5,bluff:-.5,fox:-1};
function blBotDoubt(S,q,c,N){
  const P=blTrue(S,q,c,N),r=BL_PAY[N],pot=S.pot+1,d=P*(-2*r-pot)+(1-P)*(2*r+pot);
  return d-(-r)>(BL_DB[q.type]??0)+(S.R()-.5)*1.2;
}
// 봇이 말하는 쪽일 때: 카드와 말할 숫자. 겁쟁이는 셈을 하니 만만한 상대(BL_SOFT)에서 빼고, 낮춰 말하기는 70%만(2026-12-07)
const BL_SOFT=['loyal','safe'],BL_LIE={greedy:.5,bluff:.7,fox:.8,calc:.6,coward:.2};
function blBotClaim(S,p){
  const R=S.R,h=p.hand,best=h[h.length-1],low=h[0],q=S.P[blResp(S)],soft=blSoft(q),last=S.round===BL_ROUNDS-1;
  const T=c=>({card:c,N:Math.max(3,Math.min(9,c))});
  if(p.type==='loyal'||p.type==='safe'||blHard(q))return T(best);                   // 늘 의심하는 사람에겐 정직하게(의심받으면 2배)
  if(q.jq>=2&&!q.dq&&BL_LIE[p.type]&&R()<BL_LIE[p.type])return{card:low,N:Math.max(7,Math.min(9,best+2))}; // 늘 믿는 사람에겐 부풀린다
  if(p.type==='coward')return R()<.7?{card:best,N:Math.max(3,best-1)}:T(best);
  if(p.type==='greedy')return best<=6&&R()<.6?{card:best,N:best+2}:T(best);      // 낮으면 2 부풀림
  if(p.type==='bluff'&&R()<(soft?.55:.2))return{card:low,N:7+Math.floor(R()*3)};
  if(p.type==='fox'&&soft)return last?{card:best,N:Math.max(3,Math.min(9,best+1))}:{card:low,N:Math.max(7,best)};
  if(p.type==='calc'&&soft&&!last&&low<=4&&R()<.6)return{card:low,N:Math.max(6,best)};
  return T(best);
}
// 한 차례: 말한 사람이 참가비를 내고, 받는 사람이 믿거나(doubt=false) 의심한다
function blPlay(S,card,N,doubt){
  const c=S.P[blWho(S)],q=S.P[blResp(S)];
  if(!c.hand.includes(card))card=c.hand[0];
  N=Math.max(3,Math.min(9,Math.floor(+N)||3));
  c.hand.splice(c.hand.indexOf(card),1);
  const fee=Math.min(1,c.chips);c.chips-=fee;S.pot+=fee;q.jq++;if(doubt)q.dq++;
  const r=BL_PAY[N],res={c:c.id,q:q.id,card,N,doubt:!!doubt,fee,truth:card>=N,pay:0,pot:0,win:null};
  if(!doubt){res.pay=Math.min(r,q.chips);q.chips-=res.pay;c.chips+=res.pay;res.win=c.id}
  else{S.shown.push(card);
    const [w,l]=res.truth?[c,q]:[q,c];
    res.pay=Math.min(2*r,l.chips);l.chips-=res.pay;w.chips+=res.pay+S.pot;res.pot=S.pot;S.pot=0;res.win=w.id;
    if(res.truth)c.truths++;else c.lies++;w.won++;l.lost++}
  S.log.push(res);
  if(++S.k>=blN(S)){S.k=0;S.round++;S.first=(S.first+1)%blN(S)}
  return res;
}
function blRank(S){return shuffle(S.P.slice(),S.R).sort((a,b)=>b.chips-a.chips||a.lies-b.lies).map(p=>p.id)}
// 판 기록(12-08): 차례마다 엎은 카드(믿어 준 말은 판 도중 안 보임)·참거짓·판정, 끝에 남은 카드. nm(id)=부를 이름
function blReview(S,nm){
  const L=S.log.map((x,i)=>`${Math.floor(i/S.P.length)+1}바퀴 ${nm(x.c)}→${nm(x.q)} "${x.N} 이상" 카드 ${x.card?`${x.card} ${x.truth?'참':'거짓'}`:'?'} · ${x.doubt?'의심':'믿음'}`);
  L.push('남은 카드: '+S.P.map(p=>nm(p.id)+' '+p.hand.map(v=>v||'?').join(' ')).join(' · ')); // 0 = 이 기기가 모르는 카드(온라인)
  return L.slice(0,40);
}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const blTie=(S,o)=>{const c=(a,b)=>b.chips-a.chips||a.lies-b.lies,P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
// 33번(12-20): 사람(id)이 낀 결과 중 「계속」을 눌러 멈출 것 = 그 사람이 의심 승부에서 졌을 때(걸린 거짓말·틀린 의심)만. 나머지는 저절로 넘어감
const blStop=(r,id)=>r.doubt&&(r.c===id||r.q===id)&&r.win!==id;
const EXPORT={blStop,blTie,BL_ROUNDS,blReview,BL_START,BL_HAND,BL_PAY,blNew,blWho,blResp,blOver,blTrue,blBotDoubt,blBotClaim,blPlay,blRank};
// CORE END

const LINES={greedy:['이번엔 크게 부른다.','내 카드는 늘 높지.'],safe:['있는 그대로 말할게요.','정직이 제일 싸요.'],calc:['숫자는 거짓말을 안 하죠.','남은 카드를 세 봤습니다.'],
  bluff:['진짜야, 이번엔 진짜!','표정 보면 알잖아?'],loyal:['저는 거짓말 안 해요.','믿어 주세요.'],fox:['믿을지 말지는 네 몫이지.','후후, 뒤집어 볼래?'],coward:['저, 정말이에요…','의심하지 마세요…']};
const CARD=(v,cls='')=>`<span class="bluff-card${v?'':' bluff-back'}${cls}">${v?`<b>${v}</b>`:''}</span>`;
const PAYTXT='3·4는 1칩, 5·6은 2칩, 7·8은 3칩, 9는 4칩';

LS.register({
  id:'bluff',title:'허세 카드',cat:'main',players:8,range:[3,8],
  sim(R,players){const S=blNew(R,players);while(!blOver(S)){const c=S.P[blWho(S)],q=S.P[blResp(S)],cl=blBotClaim(S,c);blPlay(S,cl.card,cl.N,blBotDoubt(S,q,c,cl.N))}
    const score={};for(const p of S.P)score[p.id]=p.chips;const o=blRank(S);return{order:o,tie:blTie(S,o),score}},
  desc:'엎은 카드로 큰소리치고, 믿을지 의심할지.',
  goal:"속이고 간파해 칩을 가장 많이",core:["내 차례엔 카드를 엎어 내며 \"N 이상\"이라고 말해요. 거짓말도 돼요.","왼쪽 사람은 믿거나(칩을 줌) 의심해요(카드를 뒤집음).","뒤집었을 때 말이 맞으면 의심한 쪽이, 틀리면 말한 쪽이 2배를 물어요."],
  ref:`<h4>말한 숫자별 칩</h4><table><tr><th>"N 이상"</th><th>믿으면</th><th>뒤집어 이긴 쪽</th></tr>${[3,4,5,6,7,8,9].map(n=>`<tr><td>${n}</td><td>${BL_PAY[n]}칩</td><td>${2*BL_PAY[n]}칩 + 판돈</td></tr>`).join('')}</table>
<ul><li>차례마다 말하는 사람이 참가비 1칩을 판돈에 내요.</li>
<li>믿으면: 믿은 사람이 말한 사람에게 칩을 줘요. 카드는 끝까지 비밀이에요.</li>
<li>의심하면 뒤집어요. 카드가 N 이상(참)이면 의심한 사람이, 거짓이면 말한 사람이 2배를 물고, 이긴 쪽이 판돈도 가져가요.</li>
<li>칩이 모자라면 가진 만큼만 내요.</li></ul>
<h4>카드 구성</h4><p>1~9가 네 장씩, 모두 36장. 한 사람 ${BL_HAND}장, 칩 ${BL_START}개로 시작해요.</p>`,
  rules:`<ol><li>카드는 1~9가 네 장씩 36장. 모두 <b>칩 ${BL_START}개</b>와 카드 ${BL_HAND}장을 받고 ${BL_ROUNDS}바퀴 돌아요.</li>
<li>내 차례: <b>참가비 1칩</b>을 판돈에 내고, 카드 한 장을 엎어 내며 "<b>N 이상</b>"(3~9)이라고 말해요. 거짓말도 돼요.</li>
<li>왼쪽 사람이 <b>믿으면</b> 카드는 끝까지 비밀이고, 그 사람이 나에게 칩을 줘요(${PAYTXT}).</li>
<li><b>의심하면</b> 카드를 뒤집어요. 말이 맞으면 의심한 사람이 <b>2배</b>를 주고 판돈도 내 것. 거짓이면 내가 2배를 주고 판돈은 의심한 사람 것.</li>
<li>${BL_ROUNDS}바퀴가 끝나면 칩이 가장 많은 사람이 1위(같으면 의심받아 들킨 거짓말이 적은 사람, 그래도 같으면 무작위). 남은 카드 한 장은 쓰지 않아요.</li></ol>`,
  intro:{kick:'GAME 03',slides:[
    {art:`<div class="tcard"><div class="kick">GAME 03</div><div class="tt serif">허세 카드</div><div class="ts">MAIN GAME · 참가자 8인</div><div class="ln2"></div></div>`,line:'세 번째 게임을 소개하겠습니다.'},
    {art:`<div class="tlw"><div class="bluff-hand">${[2,5,7,9].map(v=>CARD(v)).join('')}</div><div class="tlb">칩 ${BL_START}개 · 카드 ${BL_HAND}장</div></div>`,
     line:`모두 칩 ${BL_START}개와, 1부터 9까지 중 카드 ${BL_HAND}장을 받습니다.`,memo:`${BL_ROUNDS}바퀴 동안 차례마다 한 장씩 냅니다.`},
    {art:`<div class="bub">${mono(BOTS.find(b=>b.id==='puff'),1)}<b style="color:${BOTS.find(b=>b.id==='puff').c}">조커</b>${CARD(0,' bluff-sm')}<span>7 이상!</span></div>`,
     line:'차례가 오면 참가비 1칩을 판돈에 넣고, 카드를 엎어 내며 몇 이상인지 말합니다.',memo:'거짓말도 됩니다.'},
    {art:`<div class="tlw"><div class="tl"><span>3·4 → 1칩</span><span>5·6 → 2칩</span></div><div class="tl"><span>7·8 → 3칩</span><span>9 → 4칩</span></div><div class="tlb">믿으면 카드는 끝까지 비밀</div></div>`,
     line:'왼쪽 사람이 믿으면 카드는 공개하지 않습니다. 믿은 사람이 말한 숫자에 따라 칩을 줍니다.'},
    {art:`<div class="bluff-ill"><div>${CARD(8,' bluff-ok')}<span class="bluff-get">"7 이상" 참<br>의심한 쪽이 2배</span></div><div>${CARD(3,' bluff-no')}<span class="bluff-get bluff-neg">"7 이상" 거짓<br>말한 쪽이 2배</span></div></div>`,
     line:'의심하면 카드를 뒤집습니다. 틀린 쪽이 두 배를 물고, 맞힌 쪽이 판돈까지 가져갑니다.',memo:'끝나면 칩이 가장 많은 사람이 1위입니다.'},
    {art:`<div class="tlw"><div class="castrow">${CAST.map(p=>mono(p)).join('')}</div><div class="kick">PLAYERS 8</div></div>`,line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.bluff-card{display:inline-grid;place-items:center;width:44px;height:60px;border-radius:7px;background:linear-gradient(180deg,#f6ecd4,#e2d2ac);border:1px solid #b9a273;box-shadow:0 3px 8px -3px #000;flex:none;animation:fin .35s backwards}
.bluff-card b{font-family:"Noto Sans KR","Apple SD Gothic Neo",sans-serif;font-size:24px;font-weight:900;color:#2a1d0c}
.bluff-card.bluff-back{background:repeating-linear-gradient(45deg,#2b2440 0 4px,#221c33 4px 8px);border-color:#6b5aa8}
.bluff-card.bluff-sm{width:24px;height:33px;border-radius:4px}
.bluff-card.bluff-ok{border-color:var(--grn);box-shadow:0 0 0 2px rgba(91,191,138,.5)}
.bluff-card.bluff-no{border-color:var(--crim);box-shadow:0 0 0 2px rgba(210,58,72,.55)}
.bluff-hand{display:flex;gap:8px;justify-content:center}
.bluff-ill{display:flex;gap:26px;justify-content:center;text-align:center}.bluff-ill>div{display:grid;gap:8px;justify-items:center}
.bluff-get{font-size:12.5px;font-weight:800;color:var(--grn);line-height:1.4}.bluff-get.bluff-neg{color:var(--crim)}
.bluff-stage{display:flex;align-items:center;gap:8px;border:1px solid var(--line);border-radius:12px;padding:6px 8px;background:linear-gradient(180deg,#16161c,#0e0e12);margin-bottom:8px;min-height:62px}
.bluff-pot{flex:none;text-align:center;font-size:11px;color:var(--mu);border-right:1px solid rgba(255,255,255,.08);padding-right:8px;min-width:46px}
.bluff-pot b{display:block;font-size:22px;font-weight:900;color:var(--gold2);line-height:1.1}
.bluff-claim{flex:1;display:flex;align-items:center;justify-content:center;gap:7px;min-width:0}
.bluff-claim .bluff-card{width:32px;height:44px}.bluff-claim .bluff-card b{font-size:19px}
.bluff-claim .bluff-say{font-size:15px;font-weight:900;color:var(--gold2);white-space:nowrap}
.bluff-claim .bluff-arr{color:var(--mu);font-size:13px}
.bluff-claim .bluff-res{font-size:11.5px;font-weight:800;white-space:nowrap}
.bluff-claim .bluff-res.bluff-good{color:var(--grn)}.bluff-claim .bluff-res.bluff-bad{color:var(--red)}
.bluff-claim .mu{font-size:12px}
.bluff-ps{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:8px}
.bluff-p{border:1px solid rgba(255,255,255,.07);border-radius:10px;padding:5px 3px 4px;text-align:center;background:rgba(255,255,255,.02);position:relative}
.bluff-p .mono{margin:0 auto 1px}
.bluff-p .nm{font-size:11.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bluff-p .st{font-size:11px;color:var(--mu)}.bluff-p .st b{color:var(--gold2)}
.bluff-p .bluff-dl{font-style:normal;font-weight:800;margin-left:2px}.bluff-dl.bluff-good{color:var(--grn)}.bluff-dl.bluff-bad{color:var(--red)}
.bluff-p .bluff-rec{font-size:11px;color:var(--mu);white-space:nowrap}
.bluff-p.bluff-c{border-color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.22)}
.bluff-p.bluff-q{border-color:#9d86e0}
.bluff-p.bluff-me{border-color:rgba(236,210,154,.35)}
.bluff-p .bluff-tag{position:absolute;top:-7px;right:3px;font-size:11px;font-weight:900;border-radius:6px;padding:0 4px;line-height:15px;color:#1a140a;background:var(--gold2)}
.bluff-p.bluff-q .bluff-tag{background:#9d86e0}
.bluff-mine{display:flex;gap:8px;align-items:center;justify-content:center;margin-top:8px}
.bluff-mine>small{font-size:11px;color:var(--mu);width:24px;line-height:1.3;text-align:center}
.bluff-mine button{border:0;padding:0;background:none;border-radius:8px;transition:transform .15s}
.bluff-mine button[aria-pressed="true"] .bluff-card{border-color:var(--gold);box-shadow:0 0 0 2px var(--gold2),0 0 16px rgba(201,164,92,.5)}
.bluff-mine button[aria-pressed="true"]{transform:translateY(-4px)}
.bluff-n{display:flex;gap:4px;justify-content:center;margin-top:8px}
.bluff-n button{flex:1;max-width:40px;min-height:44px;border:1px solid var(--line);border-radius:9px;background:#15151a;color:var(--gold2);font-weight:900;font-size:16px;line-height:1.1;padding:2px 0}
.bluff-n button small{display:block;font-size:11px;font-weight:700;color:var(--mu)}
.bluff-n button[aria-pressed="true"]{background:var(--gold2);color:#1a140a;border-color:var(--gold2)}.bluff-n button[aria-pressed="true"] small{color:#4a3a1a}
.bluff-n button.bluff-lie{border-style:dashed}
/* 320폭에서 숫자 단추 7개가 38px였음 → 간격만 줄여 40px. 짧은 폰의 내 카드 단추도 38→40px(아래 740px 규칙). '카드 4 · 들킴 0'이 11px에선 칸을 넘쳐 320폭에서만 칸 여백·글자 간격을 좁힘 */@media (max-width:359px){.bluff-n{gap:2px}.bluff-p{padding-left:1px;padding-right:1px}.bluff-p .bluff-rec{letter-spacing:-.04em;word-spacing:-.1em}}
.bluff-tip{font-size:11.5px;color:var(--mu);text-align:center;margin-top:5px;min-height:15px}
@media (max-height:740px){.bluff-stage{margin-bottom:6px;min-height:56px}.bluff-ps{gap:5px;margin-bottom:6px}.bluff-mine{margin-top:6px}.bluff-mine .bluff-card{width:40px;height:52px}.bluff-mine .bluff-card b{font-size:21px}.bluff-n{margin-top:6px}.bluff-n button{min-height:40px}.bluff-tip{margin-top:3px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    // 온라인: 카드는 숨긴 무작위(방장 기기만 DR, 혼자면 ctx.R)로 나누고 각자 자기 손만 see로. 남의 손은 0(모르는 카드)으로 장수만 센다
    const DR=await ctx.hs('dl'),S=blNew(DR||ctx.R,ctx.players),me=S.P.find(p=>p.me),info=id=>ctx.players.find(p=>p.id===id);
    ctx.live(()=>`<h4>지금까지 뒤집힌 카드</h4><p>${S.shown.length?S.shown.slice().sort((a,b)=>a-b).join(' · ')+` (${S.shown.length}장)`:'아직 없어요.'}</p>`); // 의심으로 공개된 카드만(믿어서 안 뒤집힌 카드는 비밀)
    for(const[i,p]of S.P.entries())p.hand=await ctx.act(null,'h'+i,()=>p.hand,{hide:true,see:p.id,ok:v=>Array.isArray(v)&&v.length===BL_HAND&&v.every(x=>Number.isInteger(x)&&x>=1&&x<=9)})??Array(BL_HAND).fill(0);
    const NM=id=>{const n=info(id).name;return id==='me'&&n==='나'?'당신':n},W=(id,a,b)=>jo(NM(id),a,b); // 내 이름은 닉네임(없으면 '당신')
    const hu=p=>p.type==='human',bt=p=>hu(p)?{...p,type:'calc'}:p; // 온라인 남의 사람 자리: 말은 딜러 줄로, 봇이 맡으면 계산 성격으로
    // 말 한 줄 뒤엔 읽을 틈(0.9초 + 글자당 0.04초), 봇은 ctx.think로 0.7~2초 생각
    const line=async(id,t)=>{const h=id&&hu(S.P.find(p=>p.id===id));ctx.say(h?null:id,h?`${info(id).name}: ${t}`:t);await ctx.wait(900+40*t.length)};
    ctx.body.innerHTML=`<div class="bluff-stage"><div class="bluff-pot">판돈<b>0</b>칩</div><div class="bluff-claim"></div></div><div class="bluff-ps"></div>`;
    ctx.body.appendChild(ctx.talk);
    const mineEl=document.createElement('div');ctx.body.appendChild(mineEl);
    const $b=s=>ctx.body.querySelector(s),pot=$b('.bluff-pot b'),claim=$b('.bluff-claim'),ps=$b('.bluff-ps');
    // dl: 지난 결과로 받은/낸 칩(id→±), 저절로 넘어가도 다음 결과가 날 때까지 칸에 남긴다(33번)
    let dl={};
    const drawPs=(ci,qi)=>{ps.innerHTML=S.P.map((p,i)=>{const q=info(p.id),v=dl[p.id];
      const cls='bluff-p'+(p.me?' bluff-me':'')+(i===ci?' bluff-c':'')+(i===qi?' bluff-q':''),tag=i===ci?'말함':i===qi?'판정':'';
      return`<div class="${cls}">${tag?`<span class="bluff-tag">${tag}</span>`:''}${mono(q,1)}<div class="nm">${esc(q.name)}</div><div class="st">${ctx.ico('chip',null,'칩')} <b>${p.chips}</b>${v?`<i class="bluff-dl ${v>0?'bluff-good':'bluff-bad'}">${v>0?'+':''}${v}</i>`:''}</div><div class="bluff-rec">카드 ${p.hand.length} · 들킴 ${p.lies}</div></div>`}).join('');pot.textContent=S.pot};
    const drawMine=(sel,gone)=>{const h=me.hand.slice(),k=h.indexOf(gone);if(k>=0)h.splice(k,1);mineEl.innerHTML=`<div class="bluff-mine"><small>내 카드</small>${h.map(v=>sel!==undefined?`<button data-c="${v}" aria-pressed="${v===sel}" aria-label="카드 ${v}">${CARD(v)}</button>`:CARD(v)).join('')}</div>`};
    const drawClaim=(c,q,N,card,res)=>{claim.innerHTML=c==null?'<span class="mu">카드를 기다리는 중</span>':
      `${mono(info(c),1)}${CARD(res&&res.doubt?card:0,res&&res.doubt?(res.truth?' bluff-ok':' bluff-no'):'')}<span class="bluff-say">${N} 이상</span><span class="bluff-arr">→</span>${mono(info(q),1)}`+
      (res?`<span class="bluff-res ${res.win===c?'bluff-good':'bluff-bad'}">${res.doubt?(res.truth?'참':'거짓'):'믿음'}</span>`:'')};
    drawPs();drawMine();drawClaim();
    ctx.card({kick:'GAME 03',big:'허세 카드',sm:`칩 ${BL_START}개 · 카드 ${BL_HAND}장 · ${BL_ROUNDS}바퀴`});
    await ctx.wait(1900);
    let lastRound=-1;
    while(!blOver(S)){
      const ci=blWho(S),qi=blResp(S),c=S.P[ci],q=S.P[qi];
      if(S.round!==lastRound){lastRound=S.round;ctx.pill(`${S.round+1}/${BL_ROUNDS} 바퀴`)} // 한 차례 3줄(말·판정·결과)을 넘지 않게 바퀴는 위 표시로만
      drawPs(ci,qi);drawClaim();
      // 말하기: [카드, N]은 숨긴 값(말한 사람·방장만 앎), N만 공개 값으로 한 번 더. t=이번 차례 번호
      const t=S.log.length;
      const cv=await ctx.act(c.id,'c'+t,c.me&&!ctx.auto?()=>ctx.input(res=>{
          let card=me.hand[me.hand.length-1],N=Math.max(3,card);
          const draw=()=>{drawMine(card);
            mineEl.insertAdjacentHTML('beforeend',`<div class="bluff-n">${[3,4,5,6,7,8,9].map(n=>`<button data-n="${n}" aria-pressed="${n===N}" class="${n>card?'bluff-lie':''}" aria-label="${n} 이상">${n}<small>+${BL_PAY[n]}</small></button>`).join('')}</div>
              <div class="bluff-tip">${N>card?`거짓말! 들키면 ${2*BL_PAY[N]}칩을 물고 판돈도 넘어가요`:`참말. 믿으면 +${BL_PAY[N]}칩, 의심받으면 +${2*BL_PAY[N]}칩과 판돈`}</div>`)};
          mineEl.onclick=e=>{const t=e.target.closest('button');if(!t)return;if(t.dataset.c)card=+t.dataset.c;else if(t.dataset.n)N=+t.dataset.n;draw()};
          draw();ctx.hint('카드 한 장과 말할 숫자를 고르세요. 숫자가 카드보다 크면 거짓말이에요.');
          ctx.bar.innerHTML='<button class="btn">엎어서 내기 (참가비 1칩)</button>';ctx.bar.firstChild.onclick=()=>res([card,N]);
        }):async()=>{if(c.me)await ctx.wait(150);else await ctx.think(c.id);const o=blBotClaim(S,c.me?{...c,type:c.type||'calc'}:bt(c));return[o.card,o.N]},
        {hide:true,ok:v=>Array.isArray(v)&&v.length===2&&c.hand.includes(v[0])&&Number.isInteger(v[1])&&v[1]>=3&&v[1]<=9});
      if(c.me){mineEl.onclick=null;ctx.bar.innerHTML='';ctx.hint('')}
      const N=await ctx.act(c.id,'n'+t,()=>cv[1],{ok:v=>Number.isInteger(v)&&v>=3&&v<=9&&(cv==null||v===cv[1])}),cl={card:cv?cv[0]:0,N};
      drawMine(undefined,c.me?cl.card:undefined);drawClaim(c.id,q.id,cl.N); // 낸 카드는 판정 동안에도 내 손에서 뺀다
      await line(c.id,`${cl.N} 이상!`+(!c.me&&!hu(c)&&TK(1,t)()<.35?' '+(LINES[c.type]||['…'])[Math.floor(TK(2,t)()*2)]:''));
      // 판정
      const doubt=await ctx.act(q.id,'d'+t,q.me&&!ctx.auto?()=>ctx.input(res=>{const r=BL_PAY[cl.N];
          ctx.hint(`믿을지 의심할지 고르세요. ${NM(c.id)}의 "${cl.N} 이상", 판돈 ${S.pot+1}칩.`);
          ctx.bar.innerHTML=`<button class="btn ghost">믿는다 (−${r}칩)</button><button class="btn">의심한다!</button>`;
          const [a,b]=ctx.bar.children;a.onclick=()=>res(false);b.onclick=()=>res(true)}):async()=>{if(q.me)await ctx.wait(150);else await ctx.think(q.id);return blBotDoubt(S,q.me?{...q,type:q.type||'calc'}:bt(q),c,cl.N)},
        {ok:v=>typeof v==='boolean'});
      if(q.me){ctx.bar.innerHTML='';ctx.hint('')}
      if(!q.me){const po=['safe','loyal','calc','coward'].includes(q.type);await line(q.id,doubt?(TK(3,t)()<.5?'의심!':po?'뒤집어 보죠.':'뒤집어 봐.'):TK(3,t)()<.5?(po?'믿을게요.':'믿을게.'):po?'믿어 보죠.':'그래, 믿어 주지.')}
      // 의심하면 엎은 카드를 심판 값으로 공개. 이 기기가 그 손을 모르면(0뿐) 한 장을 그 카드로 바꿔 둔다(믿으면 0 한 장이 빠짐)
      if(doubt){cl.card=await ctx.act(null,'v'+t,()=>cv[0],{ok:v=>Number.isInteger(v)&&v>=1&&v<=9&&(cv==null||v===cv[0])});if(cv==null)c.hand[0]=cl.card}
      const r=blPlay(S,cl.card,cl.N,doubt);
      // 대화 줄 「칩 n개를 받습니다/가져갑니다」와 같은 숫자(참가비 1칩은 따로)
      dl={[r.win===r.c?r.q:r.c]:-r.pay,[r.win]:r.pay+r.pot};
      drawPs(ci,qi);drawMine();drawClaim(c.id,q.id,cl.N,cl.card,r);
      // 결과 한 줄(짧게): 누가 몇 칩을 받는지
      const msg=!doubt?`${W(q.id,'이','가')} 믿었습니다. ${W(c.id,'이','가')} 칩 ${r.pay}개를 받습니다.`:
        `카드는 ${r.card}, ${r.truth?'참말':'거짓말'}입니다! ${W(r.win,'이','가')} 칩 ${r.pay+r.pot}개를 가져갑니다.`;
      if(doubt)ctx.flash(r.truth?'참말':'거짓말',r.win==='me'?'good':c.me||q.me?'bad':'',`카드 ${r.card} · ${NM(r.win)} 칩 ${r.pay+r.pot}개`);
      ctx.turn(null,doubt?`카드 ${r.card} · ${r.truth?'참말':'거짓말'}`:`${NM(q.id)} 믿음`);ctx.say(null,msg);
      if(ctx.auto)await ctx.wait(150);
      // 33번(12-20): 「계속」은 내가 의심 승부에서 졌을 때만. 나머지는 판 위(칩 ±)·대화 줄에 결과를 남기고 저절로 넘어감
      else if(blStop(r,me.id))await ctx.input(res=>{ctx.bar.innerHTML=`<button class="btn">${blOver(S)?'결과 보기':'계속'}</button>`;ctx.bar.firstChild.onclick=()=>res()});
      else await ctx.wait(Math.max(1200,900+40*msg.length));
      ctx.bar.innerHTML='';
    }
    // 끝 순위(동점은 무작위)는 심판 값으로 — 온라인 기기마다 같게. 남이 보낸 순서는 칩·들킴 순서가 맞는지 검사
    const o0=blRank(S),cmp=(a,b)=>b.chips-a.chips||a.lies-b.lies,ix=await ctx.act(null,'rk',()=>o0.map(id=>S.P.findIndex(p=>p.id===id)),
      {ok:v=>Array.isArray(v)&&v.length===S.P.length&&new Set(v).size===v.length&&v.every((i,j)=>Number.isInteger(i)&&i>=0&&i<S.P.length&&(!j||cmp(S.P[v[j-1]],S.P[i])<=0))});
    const order=ix.map(i=>S.P[i].id),score={};for(const p of S.P)score[p.id]=p.chips;
    ctx.done({order,tie:blTie(S,order),score,unit:'칩',mine:[['남은 칩',me.chips],['의심 승부 이김',me.won+'번'],['의심 승부 짐',me.lost+'번'],['거짓 들킴',me.lies+'번']],review:blReview(S,id=>id==='me'?'나':info(id).name)});
  }
});
})();

;// ── games/dutch.js
(()=>{
// CORE START — 떨이 경매 규칙(화면과 상관없음, sim/dutch.test.js가 이 구간을 읽는다)
// 상자 5개(6명 이상이면 7개). 상자마다 보석 4개 중 1~3개만 보인다. 값이 1칩씩 내려가고 먼저 누른 사람이 그 값에 산다.
// 보석은 판마다 다른 주머니(0~6 하나씩 + 폭탄 −16·왕보석 +20 각 0~3개, 화면에 공개)에서 뽑고 도로 넣는다(같은 보석이 또 나올 수 있음 — 규칙 글도 12-18에 맞춤).
// 12-07: 주머니가 늘 같으면 '기대값의 70%까지 기다리기'가 사람끼리 54%(3200판) → 판마다 바꾸고 폭을 키움, 상자 6→5·칩 20→32.
// 8명이 5상자면 '기대값의 110%까지 사기'(운 몰아 받기)가 20.3%(3000판, 기준 18.8) → 6명 이상은 7상자(17.6%)
const DU_ROUNDS=5,DU_ROUNDS_BIG=7,DU_START=32,DU_BOMB=-16,DU_CROWN=20,DU_MAXX=3;
const duRounds=n=>n>=6?DU_ROUNDS_BIG:DU_ROUNDS;
const duBag=R=>{const nb=Math.floor(R()*(DU_MAXX+1)),nc=Math.floor(R()*(DU_MAXX+1));return[0,1,2,3,4,5,6,...Array(nb).fill(DU_BOMB),...Array(nc).fill(DU_CROWN)]};
function duNew(R,players){const bag=duBag(R);
  return{R,round:0,rounds:duRounds(players.length),box:null,hist:[],bag,nb:bag.filter(x=>x===DU_BOMB).length,nc:bag.filter(x=>x===DU_CROWN).length,mean:bag.reduce((a,b)=>a+b,0)/bag.length,
    P:players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,chips:DU_START,tre:0,won:0,paid:0}))}}
// R: 상자 만들 무작위(기본 S.R, 온라인은 방장만 아는 ctx.hs — 12-18 점검: 공개 S.R로 만들어 친구 기기가 숨은 보석을 계산할 수 있었음)
function duBox(S,R=S.R){
  const B=S.bag,t=Array.from({length:4},()=>B[Math.floor(R()*B.length)]),k=1+Math.floor(R()*3);
  return duSet(S,t,shuffle([0,1,2,3],R).slice(0,k).sort((a,b)=>a-b));
}
// 상자 모양: 보석 t와 보이는 칸 show → 보이는 합·숨은 수·기대값·시작 값(온라인 남의 기기는 안 보이는 칸을 열 때까지 null로 둔다)
function duSet(S,t,show){const vis=show.reduce((a,i)=>a+t[i],0),hid=4-show.length,ev=vis+hid*S.mean;
  S.box={t,show,vis,hid,ev,start:Math.max(6,Math.round(ev)+2+hid*2)};return S.box}
const duValue=b=>b.t.reduce((a,x)=>a+x,0);
// 봇이 누르는 값: (보이는 보석 + 숨은 보석 × 이번 주머니 평균) × 성격 비율. 비율은 숨은 보석 수에 따라 바뀐다. 0이면 안 누름
const DU_HUNT={calc:.5,fox:.7,greedy:.6,bluff:.4};
const DU_F={greedy:[.95,.06],safe:[.78,-.15],calc:[.86,0],bluff:[.9,.05],loyal:[.82,0],fox:[.84,0],coward:[.7,-.18]};
// R: 봇 값 흔들 무작위(기본 S.R). 화면 판은 방장만 아는 ctx.hs — 공개 S.R이면 친구 기기가 봇이 누를 값을 미리 계산했음(12-18 점검)
function duBotPrice(S,p,R=S.R){
  const b=S.box,[f0,sl]=DU_F[p.type]||[.8,0];let f=f0+sl*(b.hid-2)-.02*(8-S.P.length);
  // 노아·코코: 상자가 버려지거나 남이 기대값 80% 아래로 싸게 사 갈 때마다 6%p씩(최대 3번) 더 일찍 누른다(안 고치면 코코 3명 판에서 '70%까지 기다리기' 38%)
  if(p.type==='safe'||p.type==='coward')f+=.06*Math.min(3,S.hist.filter(h=>!h.winner||(h.winner!==p.id&&h.ev>0&&h.price<.8*h.ev)).length);
  let v=b.ev*f+(R()-.5)*3;
  if(p.type==='bluff'&&R()<.2)v=b.ev*1.1;
  if(p.type==='fox'&&S.round===S.rounds-1)v+=2;           // 마지막 상자엔 조금 더
  // 버릇 맞서기: 기대값 가까이(90% 넘게)에서 산 적이 있는 사람이 있으면, 몇몇 봇은 손해 1~2칩을 감수하고 그 값 +1까지 누른다
  if(DU_HUNT[p.type]&&b.ev>=4&&R()<DU_HUNT[p.type]&&S.hist.some(h=>h.winner&&h.winner!==p.id&&h.ev>0&&h.price>=.9*h.ev))v=Math.max(v,Math.floor(b.ev)+1);
  return Math.max(0,Math.min(p.chips,b.start,Math.floor(v)));
}
// presses={id:누른 값}. 가장 높은 값을 부른 사람이 산다(같은 값이면 무작위 = 누가 먼저 누르느냐)
function duPlay(S,presses){
  const b=S.box,val=duValue(b);let best=null;
  for(const p of shuffle(S.P.slice(),S.R)){const x=Math.max(0,Math.min(p.chips,b.start,Math.floor(+presses[p.id]||0)));
    if(x>=1&&(!best||x>best.x))best={p,x}}
  const res={val,t:b.t,show:b.show,ev:b.ev,winner:null,price:0};
  if(best){best.p.chips-=best.x;best.p.paid+=best.x;best.p.tre+=val;best.p.won++;res.winner=best.p.id;res.price=best.x}
  S.hist.push(res);S.round++;S.box=null;return res;
}
const duScore=p=>p.chips+p.tre;
function duRank(S){return shuffle(S.P.slice(),S.R).sort((a,b)=>duScore(b)-duScore(a)||b.chips-a.chips).map(p=>p.id)}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const duTie=(S,o)=>{const c=(a,b)=>duScore(b)-duScore(a)||b.chips-a.chips,P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
const EXPORT={duTie,DU_ROUNDS,DU_ROUNDS_BIG,duRounds,DU_START,DU_BOMB,DU_CROWN,DU_MAXX,duBag,duNew,duBox,duSet,duValue,duBotPrice,duPlay,duScore,duRank};
// CORE END

const LINES={greedy:['숨은 게 많을수록 설레지.','이건 내가 먼저 누른다.'],safe:['보이는 것만 믿을게요.','싸지면 그때 볼게요.'],calc:['보이는 합에 평균을 더하면…','기댓값보다 비싸면 안 삽니다.'],
  bluff:['폭탄? 그런 건 없어!','난 맨 처음 값에도 산다니까.'],loyal:['적당한 값이면 살게요.','욕심은 안 부려요.'],fox:['누가 먼저 지르나 보자.','남이 비싸게 사 주면 고맙지.'],coward:['폭탄 나오면 어떡해요…','저, 정말 싸지면요.']};
const GEM=(v,cls='')=>{const h=v==null;return`<div class="dutch-gem${h?' dutch-hid':v<0?' dutch-bad':''}${cls}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h12l4 6-10 11L2 10z M2 10h20 M9 4l-2 6 5 11 5-11-2-6" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg><b>${h?'?':v<0?'−'+(-v):fmt(v)}</b></div>`};
const BAGV=S=>`주머니 <b>0~6</b> 하나씩 · <b class="dutch-bad">−${-DU_BOMB}</b> ${S.nb}개 · <b>+${DU_CROWN}</b> ${S.nc}개`;
const BOXV=(b,open)=>`<div class="dutch-box">${b.t.map((v,i)=>GEM(open||b.show.includes(i)?v:null,open&&!b.show.includes(i)?' dutch-new':'')).join('')}</div>`;

LS.register({
  id:'dutch',title:'떨이 경매',cat:'main',players:8,range:[3,8],
  sim(R,players){const S=duNew(R,players);while(S.round<S.rounds){duBox(S);const pr={};for(const p of S.P)pr[p.id]=duBotPrice(S,p);duPlay(S,pr)}
    const score={};for(const p of S.P)score[p.id]=duScore(p);const o=duRank(S);return{order:o,tie:duTie(S,o),score}},
  desc:'값이 1칩씩 내려가는 상자. 먼저 누르면 사지만 속은 일부만 보여요.',
  goal:"남은 칩 + 보석 점수를 가장 많이",core:["상자 값이 1칩씩 내려가요. 먼저 \"산다\"를 누른 사람이 사요.","보석 4개 중 몇 개만 보여요. 판마다 폭탄·왕보석 수가 달라요.","싸게 사려고 기다리면 남이 먼저 사 가요."],
  rules:`<ol><li>상자 ${DU_ROUNDS}개(6명 이상이면 ${DU_ROUNDS_BIG}개)가 차례로 나와요. 상자마다 보석 4개가 들어 있고, 그중 1~3개만 보여요.</li>
<li>보석은 이번 판 <b>주머니</b>에서 뽑고 <b>도로 넣어요</b>(같은 보석이 또 나올 수 있어요). 주머니엔 0~6 보석이 하나씩, 폭탄(<b>−${-DU_BOMB}</b>)과 왕보석(<b>+${DU_CROWN}</b>)이 0~${DU_MAXX}개씩 들어 있어요. 판마다 달라지고 화면 위에 나와요.</li>
<li>값이 <b>1칩씩 내려가요</b>. 가장 먼저 <b>산다</b>를 누른 사람이 그 값에 상자를 사요.</li>
<li>산 사람은 칩을 내고, 상자 속 보석 4개의 <b>합</b>을 점수로 받아요(마이너스일 수도 있어요).</li>
<li>값이 1칩이 될 때까지 아무도 안 누르면 상자는 버려져요.</li>
<li>상자 아래 <b>기대 합</b> = 보이는 합 + 숨은 수 × 주머니 평균이에요. 실제 합은 열어 봐야 알아요.</li>
<li>모두 칩 ${DU_START}개로 시작해요. 끝나면 <b>남은 칩 + 보석 점수</b>가 가장 많은 사람이 1위(같으면 남은 칩이 많은 사람, 그래도 같으면 무작위).</li></ol>`,
  intro:{kick:'GAME 04',slides:[
    {art:`<div class="tcard"><div class="kick">GAME 04</div><div class="tt serif">떨이 경매</div><div class="ts">MAIN GAME · 참가자 8인</div><div class="ln2"></div></div>`,line:'네 번째 게임을 소개하겠습니다.'},
    {art:BOXV({t:[20,-16,3,5],show:[0,2]}),line:'상자마다 보석이 네 개 들어 있습니다. 그중 몇 개만 보입니다.',memo:`주머니는 판마다 다릅니다. 0~6 보석에 폭탄(−${-DU_BOMB})·왕보석(+${DU_CROWN})이 0~${DU_MAXX}개씩 섞입니다.`},
    {art:`<div class="dutch-tick">${[20,19,18,17].map((v,i)=>`<b style="animation-delay:${i*350}ms">${v}</b>`).join('<i>›</i>')}</div>`,
     line:'값은 높게 시작해 1칩씩 내려갑니다. 가장 먼저 누른 사람이 그 값에 삽니다.',memo:'기다릴수록 싸지지만, 남이 먼저 누르면 끝입니다.'},
    {art:`<div class="tlw">${BOXV({t:[20,-16,3,5],show:[0,2]},1)}<div class="tlb">10칩에 샀다면 → 보석 +12, 칩 −10</div></div>`,
     line:'산 사람은 칩을 내고 상자를 엽니다. 보석 네 개의 합이 그 사람의 점수가 됩니다.',memo:'값이 1칩까지 내려가도 아무도 누르지 않으면 상자는 버려집니다.'},
    {art:`<div class="tlw"><div class="tl"><span>남은 칩</span>+<span>보석</span></div><div class="tlb">= 내 점수</div></div>`,
     line:`상자는 다섯 개(여섯 명 이상이면 일곱 개), 칩 ${DU_START}개로 시작합니다. 끝나면 남은 칩과 보석을 더해 순위를 정합니다.`},
    {art:`<div class="tlw"><div class="castrow">${CAST.map(p=>mono(p)).join('')}</div><div class="kick">PLAYERS 8</div></div>`,line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.dutch-box{display:grid;grid-template-columns:repeat(4,minmax(0,64px));gap:8px;justify-content:center}
.dutch-gem{border:1px solid var(--line);border-radius:10px;background:linear-gradient(180deg,#18181e,#0f0f13);padding:5px 2px 4px;text-align:center;color:#7fd6c0;animation:fin .4s backwards}
.dutch-gem svg{width:18px;height:18px;display:block;margin:0 auto 1px}
.dutch-gem b{display:block;font-size:19px;font-weight:900;color:var(--gold2);line-height:1.15}
.dutch-gem.dutch-hid{color:#8a78c8}.dutch-gem.dutch-hid b{color:#b9a0f5}
.dutch-gem.dutch-bad{color:var(--crim)}.dutch-gem.dutch-bad b{color:var(--red)}
.dutch-gem.dutch-new{border-color:var(--gold2);box-shadow:0 0 12px rgba(201,164,92,.35)}
.dutch-bag{font-size:11.5px;color:var(--mu);text-align:center;margin-bottom:6px;line-height:1.3}.dutch-bag b{color:var(--gold2)}.dutch-bag b.dutch-bad{color:var(--red)}
.dutch-stage{border:1px solid var(--line);border-radius:12px;padding:8px;background:rgba(0,0,0,.2);margin-bottom:8px}
.dutch-price{display:flex;align-items:center;justify-content:space-between;margin-top:8px;gap:10px}
.dutch-price .dutch-pv{font-size:13px;color:var(--mu);white-space:nowrap}.dutch-price .dutch-pv b{font-size:30px;font-weight:900;color:var(--gold2);line-height:1}
.dutch-price .dutch-pv.dutch-sold b{color:var(--grn)}
.dutch-bar{flex:1;height:8px;border-radius:4px;background:rgba(255,255,255,.07);overflow:hidden}
.dutch-bar i{display:block;height:100%;background:linear-gradient(90deg,var(--crim),var(--gold));transition:width .25s linear}
.dutch-note{font-size:11.5px;color:var(--mu);text-align:right;min-width:62px;line-height:1.3}
.dutch-ps{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:8px}
.dutch-p{border:1px solid rgba(255,255,255,.07);border-radius:10px;padding:5px 3px;text-align:center;background:rgba(255,255,255,.02);position:relative}
.dutch-p .mono{margin:0 auto 1px}
.dutch-p .nm{font-size:11.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dutch-p .st{font-size:11px;color:var(--mu);line-height:1.35}.dutch-p .st b{color:var(--gold2)}
.dutch-p .dutch-bd{position:absolute;top:-7px;right:3px;font-size:11px;font-weight:900;background:var(--grn);color:#1a140a;border-radius:6px;padding:0 5px;line-height:16px}
.dutch-p.dutch-won{border-color:var(--grn)}
.dutch-p.dutch-me{border-color:rgba(236,210,154,.35)}
.dutch-tick{display:flex;align-items:center;gap:8px}
.dutch-tick b{font-size:34px;font-weight:900;color:var(--gold2);animation:fin .4s backwards}
.dutch-tick b:last-child{color:var(--grn)}.dutch-tick i{color:var(--mu);font-style:normal}
@media (max-height:740px){.dutch-gem svg{display:none}.dutch-gem b{font-size:18px}.dutch-stage{padding:6px 8px;margin-bottom:6px}.dutch-price{margin-top:6px}.dutch-ps{gap:5px;margin-bottom:6px}}`,
  async play(ctx){
    const S=duNew(ctx.R,ctx.players),me=S.P.find(p=>p.me),info=id=>ctx.players.find(p=>p.id===id);
    ctx.body.innerHTML=`<div class="dutch-stage"><div class="dutch-bag">${BAGV(S)}</div><div class="dutch-bx"></div><div class="dutch-price"><span class="dutch-pv"></span><div class="dutch-bar"><i></i></div><span class="dutch-note"></span></div></div><div class="dutch-ps"></div>`;
    ctx.body.appendChild(ctx.talk);
    const $b=s=>ctx.body.querySelector(s),bx=$b('.dutch-bx'),pv=$b('.dutch-pv'),bar=$b('.dutch-bar i'),note=$b('.dutch-note'),ps=$b('.dutch-ps');
    const drawPs=r=>{ps.innerHTML=S.P.map(p=>{const q=info(p.id),w=r&&r.winner===p.id;
      return`<div class="dutch-p${p.me?' dutch-me':''}${w?' dutch-won':''}">${w?`<span class="dutch-bd">−${r.price}</span>`:''}${mono(q,1)}<div class="nm">${esc(q.name)}</div><div class="st">${ctx.ico('chip',null,'칩')} <b>${p.chips}</b><br>${ctx.ico('gem',null,'보석')} <b>${p.tre}</b></div></div>`}).join('')};
    const drawPrice=(v,b,sold)=>{pv.className='dutch-pv'+(sold?' dutch-sold':'');pv.innerHTML=v?`<b>${v}</b>${ctx.ico('chip',null,'칩')}`:'<b>-</b>';bar.style.width=(b?Math.max(0,v/b.start*100):0)+'%'};
    // 말 한 줄 뒤엔 읽을 틈(0.9초 + 글자당 0.04초)
    const line=async(id,t)=>{ctx.say(id,t);await ctx.wait(900+40*t.length)};
    const log=[];drawPs();
    ctx.card({kick:'GAME 04',big:'떨이 경매',sm:`상자 ${S.rounds}개 · 칩 ${DU_START}개로 시작`});
    await ctx.wait(1900);
    // 숨은 보석 어림을 돕는 숫자(12-20 고칠 목록 22번 「기대값 안내 없음」): 주머니 평균·상자마다 기대 합. 봇이 쓰는 값과 같음(duSet ev)
    const avg=fmt(Math.round(S.mean*10)/10);
    await line(null,`이번 판 주머니에는 폭탄 ${S.nb}개, 왕보석 ${S.nc}개가 섞여 있습니다. 숨은 보석 하나는 평균 ${avg}점입니다.`);
    while(S.round<S.rounds){
      // 상자는 심판 값으로: 보이는 보석만 먼저(안 보이는 칸 null), 다 열 때 전부. 그 전엔 방장 기기만 앎(ctx.hs로 만들어서 — 친구 기기는 ()=>0 가짜 상자를 공개 값으로 바꿈)
      const k=S.round+1,b0=duBox(S,(await ctx.hs('bx'+k))||(()=>0)),pub=await ctx.act(null,'x'+k,()=>b0.t.map((v,i)=>b0.show.includes(i)?v:null),
        {ok:v=>Array.isArray(v)&&v.length===4&&v.every(x=>x===null||S.bag.includes(x))&&v.includes(null)&&v.some(x=>x!==null)});
      const b=duSet(S,pub.slice(),[0,1,2,3].filter(i=>pub[i]!==null));
      ctx.pill(`${k}/${S.rounds} 상자`);drawPs();bx.innerHTML=BOXV(b);drawPrice(b.start,b);note.textContent=`보이는 합 ${fmt(b.vis)} · 숨은 ${b.hid}개 · 기대 합 약 ${fmt(Math.round(b.ev))}`;
      await line(null,`${k}번째 상자, 보석 ${b.show.length}개가 보입니다. ${b.start}칩부터 내려갑니다.`);
      // 말하는 봇·대사는 판 시드와 상자 번호로 — 온라인 기기마다 같게(S.R은 봇 값을 정하는 방장 기기만 더 써서 2번 상자부터 기기마다 달랐음, 12-20). 사람 자리(온라인)는 봇 대사 없음
      const TR=rng((ctx.seed^Math.imul(k,0x9E3779B1))>>>0),talkers=shuffle(S.P.filter(p=>!p.me&&p.type!=='human'),TR).slice(0,1);
      for(const t of talkers){const l=LINES[t.type]||['…'];await line(t.id,l[Math.floor(TR()*l.length)])}
      // 봇의 '이 값이면 누른다'는 값이 내려가기 전에 정한다(사람 자리는 빼고, 시간이 지나 봇이 맡으면 그때). th = 이 기기가 정한 것(판 기록)
      const BR=await ctx.hs('bp'+k),th={},pre={};if(BR)for(const p of S.P)if(!p.me&&p.type!=='human')pre[p.id]=duBotPrice(S,p,BR); // 친구 기기(BR=null)는 봇 값을 정하지 않음
      const myTh=ctx.auto?duBotPrice(S,{...me,type:me.type||'calc'}):0;
      // 누른 때 T = 값이 내려가기 시작한 뒤 몇 칸째(한 값에 U칸 · 0.2초씩, -1 = 안 누름). 기기마다 자기 시계로 재서 공개 값 'z'로 보내고 가장 작은 T가 산다(같으면 상자마다 자리 순서를 돌려 정함).
      //  남이 누른 값이 오면 내 시계가 그 칸을 지나는 대로 끝(모두 끝까지 기다리지 않음). 봇 값은 방장 시계가 그 칸에 닿을 때 보낸다(미리 보내면 친구가 봇 값을 미리 봄)
      const U=5,END=b.start*U,n=S.P.length,due=[],T={},at=x=>b.start-Math.floor(x/U);let t=0,best=-1,over=false,myRes=null;
      const plan=x=>x>=1?(b.start-x)*U+1+Math.floor(S.R()*(U-1)):-1; // 봇은 그 값이 뜨고 조금 뒤에 누름
      const hold=x=>new Promise(r=>{if(x<0||over)r(-1);else due.push([x,r])});
      const zs=S.P.map(p=>ctx.act(p.id,'z'+k,p.me?ctx.auto?()=>hold(plan(myTh)):()=>new Promise(r=>myRes=r):()=>{const x=p.id in pre?pre[p.id]:duBotPrice(S,p,BR||S.R);th[p.id]=x;return hold(plan(x))},
        {quiet:true,ok:v=>v===-1||Number.isInteger(v)&&v>=0&&v<END&&p.chips>=at(v)}).then(v=>{T[p.id]=v;if(v>=0&&(best<0||v<best))best=v}));
      let pd=false;// 내가 누름
      const show=()=>{const price=at(t);drawPrice(price,b);ctx.turn('me',`모두의 차례 · 지금 ${price}칩`);
        if(!ctx.auto&&!pd){const btn=ctx.bar.firstChild;btn.disabled=me.chips<price;btn.textContent=me.chips<price?`${price}칩 · 칩이 모자라요`:`산다! ${price}칩`}};
      if(!ctx.auto){ctx.hint('원하는 값에서 「산다」를 누르세요. 값은 1칩씩 내려가요.');
        ctx.bar.innerHTML='<button class="btn">산다</button>';
        ctx.bar.firstChild.onclick=()=>{if(myRes&&me.chips>=at(t)){pd=true;myRes(t);myRes=null}}}
      show(); // 단추는 값이 내려가기 전부터 눌림(첫 값) → 차례 띠도 그때부터
      // 값 한 칸 1.0초(한 틱 0.2초 × U, 12-20 22번 「0.7초라 계산할 틈 없음」), 내려가기 전 1.5초. 봇이 누를 값은 틱 수로 정해서 시간과 상관없음
      await ctx.wait(ctx.auto?100:1500);
      for(const DT=ctx.auto?U:1;t<END&&!(best>=0&&t>best);t+=DT){
        if(t%U===0)show();
        for(const d of due.slice())if(d[0]<=t){due.splice(due.indexOf(d),1);d[1](d[0])}
        await ctx.wait(200);
      }
      over=true;if(myRes){myRes(-1);myRes=null}for(const d of due)d[1](-1);due.length=0;
      ctx.bar.innerHTML='';ctx.hint('');ctx.turn(null,'모두 누른 때를 맞추는 중');
      await Promise.all(zs);
      const w0=S.P.filter(p=>T[p.id]>=0).sort((x,y)=>T[x.id]-T[y.id]||(S.P.indexOf(x)+k)%n-(S.P.indexOf(y)+k)%n)[0],winner=w0?w0.id:null,price=w0?at(T[w0.id]):0;
      ctx.turn(null,winner?`${info(winner).name} 낙찰`:'안 팔림');
      b.t=await ctx.act(null,'o'+k,()=>b0.t,{ok:v=>Array.isArray(v)&&v.length===4&&v.every((x,i)=>pub[i]===null?S.bag.includes(x):x===pub[i])}); // 상자 열기
      const r=duPlay(S,winner?{[winner]:price}:{});log.push({k,r,th});
      if(r.winner){drawPrice(r.price,b,1);
        ctx.flash('낙찰',r.winner==='me'?'good':'',`${info(r.winner).name} · 칩 ${r.price}개`);await ctx.wait(1200);
        bx.innerHTML=BOXV(b,1);drawPs(r);note.textContent=`보석 합 ${fmt(r.val)}`; // 낙찰 뒤 잠깐 두고 상자를 연다(칸의 보석 점수도 그때)
        const w=info(r.winner),gain=r.val-r.price;
        await line(null,r.winner==='me'?`칩 ${r.price}개에 사셨습니다. 보석 합은 ${fmt(r.val)}입니다.`:`${jo(w.name,'이','가')} 칩 ${r.price}개에 샀습니다. 보석 합은 ${fmt(r.val)}입니다.`);
        if(r.winner!=='me'){if(S.P.find(p=>p.id===r.winner).type!=='human')await line(r.winner,gain>3?'싸게 잘 샀다!':gain<-2?'아… 비싸게 샀네.':'뭐, 본전은 했어.')}
        else await line(null,gain>0?`${gain}점 이득입니다.`:gain<0?`${-gain}점 손해입니다.`:'본전입니다.');
      }else{drawPrice(0,b);bx.innerHTML=BOXV(b,1);drawPs(r);note.textContent=`보석 합 ${fmt(r.val)}`;
        ctx.flash('안 팔림','bad','아무도 사지 않았습니다');await ctx.wait(600);
        await line(null,`상자는 버려집니다. 그 안의 보석 합은 ${fmt(r.val)}입니다.`)}
      if(ctx.auto)await ctx.wait(150);
      // 「다음 상자」는 「산다」와 같은 자리라 늦게 누른 「산다」가 결과를 건너뛰지 않게 1초 꺼 둠(12-20 22번)
      else await ctx.input(res=>{ctx.bar.innerHTML=`<button class="btn" disabled>${S.round<S.rounds?'다음 상자':'결과 보기'}</button>`;const bt=ctx.bar.firstChild;bt.onclick=()=>res();setTimeout(()=>{bt.disabled=false},1000)});
      ctx.bar.innerHTML='';
    }
    // 끝 순위(점수·칩이 같으면 무작위)는 심판 값으로 — 온라인 기기마다 같게. 남이 보낸 순서는 자리 번호 순열이고 점수·칩 순서가 맞는지 검사
    const n=S.P.length,cmp=(x,y)=>duScore(y)-duScore(x)||y.chips-x.chips,ix=await ctx.act(null,'rk',()=>duRank(S).map(id=>S.P.findIndex(p=>p.id===id)),
      {ok:v=>Array.isArray(v)&&v.length===n&&new Set(v).size===n&&v.every((i,j)=>Number.isInteger(i)&&i>=0&&i<n&&(!j||cmp(S.P[v[j-1]],S.P[i])<=0))});
    const order=ix.map(i=>S.P[i].id),score={};for(const p of S.P)score[p.id]=duScore(p);
    // 판 기록: 상자 속 보석(괄호 = 안 보이던 것)·낙찰, 봇마다 몰래 정해 둔 '이 값이면 누른다'(− = 안 누름)
    const RN=id=>id==='me'?'나':info(id).name,wrap=(h,a)=>a.reduce((o,x)=>{const l=o[o.length-1];if((l+' '+x).length>60)o.push('   '+x);else o[o.length-1]=l+' '+x;return o},[h]);
    const review=log.flatMap(({k,r,th})=>[`${k}R 보석 ${r.t.map((v,i)=>r.show.includes(i)?v:`(${v})`).join(' ')} = ${fmt(r.val)} · ${r.winner?`${RN(r.winner)} ${r.price}칩`:'안 팔림'}`,
      ...(Object.keys(th).length?wrap('   누를 값:',S.P.filter(p=>p.id in th).map(p=>`${RN(p.id)} ${th[p.id]||'−'}`)):[])]); // 온라인 친구 기기는 봇 값을 모름(방장 기기만 정함)
    ctx.done({order,tie:duTie(S,order),score,unit:'점',mine:[['남은 칩',me.chips],['보석',me.tre],['산 상자',me.won+'개'],['쓴 칩',me.paid]],review});
  }
});
})();

;// ── games/bridge.js
(()=>{
// CORE START — 출렁다리 규칙(화면과 상관없음, sim/bridge.test.js가 이 구간을 읽는다)
// 모두 추 1~5를 하나씩 가지고 4라운드. 매 라운드 추 하나를 몰래 올린다(한 번 쓴 추는 끝). 추 하나는 남는다.
const BR_ROUNDS=4,BR_PEN=5,BR_W=[1,2,3,4,5],BR_K=2.45;
function brNew(R,players){
  return{R,n:players.length,round:0,limit:0,hist:[],P:players.map(p=>{const q={id:p.id,type:p.type||'calc',me:!!p.me,pts:0,fell:0,got:0,left:BR_W.slice(),hab:[]};q.pl=4*R()-1;return q})}; // pl: 큰 추를 아끼는 성향(−1 앞에서 씀 ~ 3 끝까지 아낌), 봇마다 판 시작 때 몰래 정함
}
// 한계: 인원 × 2.6 근처에서 라운드마다 ±2 흔들림(라운드 전에 공개)
function brStart(S){S.limit=Math.round(S.n*BR_K)+Math.floor(S.R()*5)-2;return S.limit}
// 남의 이번 추 어림(공개된 정보만): 늘 남은 것 중 가장 큰(작은) 추를 써 온 버릇이 보이면 그쪽
function brHab(p){const h=p.hab,L=p.left;if(h.length<2||!h.every(x=>x===h[0])||h[0]==='mid')return null;
  const m=[0,0,0,0,0,0],t=h[0]==='hi'?Math.max(...L):Math.min(...L);for(const w of L)m[w]=.2/L.length;m[t]+=.8;return m}
// 남들 추 확률 ms일 때 추 w를 올리면: 안 무너질 확률, 무너지고 내가 가장 무거울 확률(남들 분포를 하나씩 더해 정확히 계산)
function brOdds(S,ms,w){
  const conv=cap=>{let d=[1];for(const m of ms){const e=new Array(d.length+5).fill(0);d.forEach((x,s)=>{if(x)for(let k=1;k<=cap;k++)e[s+k]+=x*m[k]});d=e}return d};
  const room=S.limit-w,all=conv(5),low=conv(w),sum=(d,f)=>d.reduce((a,x,s)=>a+(f(s)?x:0),0);
  return{ok:sum(all,s=>s<=room),heavy:sum(low,s=>s>room)};
}
// 성격별 추 값어치: 욕심은 무거운 추에 덤, 신중은 벌점·5를 더 싫어함, 겁쟁이는 '가장 무거울' 위험을 더 무서워함, 여우는 안전하면 무겁게
function brU(S,p,ms,pl){const t=p.me?'calc':p.type,L=p.left,f=BR_ROUNDS-1-S.round,tot=L.reduce((a,b)=>a+b,0);return L.map(w=>{const o=brOdds(S,ms,w);let u=w*o.ok-BR_PEN*o.heavy;
  if(t==='greedy')u+=.3*w;else if(t==='safe')u-=.25*BR_PEN*o.heavy+(w===5?1:0);else if(t==='coward')u-=.35*BR_PEN*o.heavy;else if(t==='fox')u+=o.heavy<.15?.5*w:0;
  if(t==='loyal')u-=.5*Math.abs(w-S.limit/S.n);
  if(f>0){const K=L.filter(x=>x!==w);u-=pl*Math.max(0,(tot-w-Math.max(...K))/f-BR_K)}
  return u})}
const BR_TAU={calc:.6,bluff:1,greedy:1.6}; // 흔들림: 계산은 덜, 욕심은 더(나머지 1.2). 사람이 많을수록 덜 흔들린다
// 고르는 확률: 값어치가 클수록 자주(의리는 내 몫=한계÷인원에 가까운 추가 값어치가 큼), 허세는 .2 확률로 아무 추
function brPick(S,p,u){const L=p.left,m=[0,0,0,0,0,0],t=p.me?'calc':p.type;
  const tau=(BR_TAU[t]||1.2)*(4/S.n),mx=Math.max(...u),e=u.map(x=>Math.exp((x-mx)/tau)),z=e.reduce((a,b)=>a+b,0);
  L.forEach((w,i)=>m[w]=e[i]/z);if(t==='bluff')for(const w of L)m[w]=m[w]*(1-.2)+.2/L.length;return m}
// 라운드마다 모두의 추 확률을 한 번 어림: 다들 남의 추를 어림해 고른다는 걸 서로 아니까, 몇 번 주고받아 맞춘다(눈치 균형).
// (12-07: 남을 '아무 추나 고르게'로만 어림하니 같은 성격 봇들이 똑같이 한 칸 아래로 끊어 함께 무너졌고, 버릇을 아는 사람이 90% 넘게 이겼다)
function brDist(S){const k=S.round+':'+S.limit,c=S.P._brd;if(c&&c.k===k)return c.d;
  let d={};for(const p of S.P){const m=[0,0,0,0,0,0];for(const w of p.left)m[w]=1/p.left.length;d[p.id]=m}
  const fix={};for(const p of S.P){const h=brHab(p);if(h){d[p.id]=h;fix[p.id]=1}}
  for(let it=0;it<8;it++){const nd={};
    for(const p of S.P){if(fix[p.id]){nd[p.id]=d[p.id];continue}
      const ms=S.P.filter(q=>q!==p).map(q=>d[q.id]),m=brPick(S,p,brU(S,p,ms,1));nd[p.id]=d[p.id].map((x,w)=>x*(1-.4)+m[w]*.4)} // 남의 성향 pl은 모르니 가운데(1)로
    d=nd}
  S.P._brd={k,d,own:{}};return d}
const brEV=(S,id,w)=>{const d=brDist(S),o=brOdds(S,S.P.filter(q=>q.id!==id).map(q=>d[q.id]),w);return{ev:w*o.ok-BR_PEN*o.heavy,...o}};
// 봇: 남들은 어림한 확률로 두고, 내 성향(큰 추를 언제 쓸지, 판 시작 때 정함)대로 값어치를 매겨 확률대로 고른다
// R: 기본 S.R. 화면 판은 방장만 아는 무작위(12-18 점검: 공개 S.R로 모든 기기에서 미리 계산해 친구 기기가 봇 값을 알 수 있었음)
function brBot(S,p,R=S.R){const d=brDist(S),c=S.P._brd.own;
  if(!c[p.id])c[p.id]=brPick(S,p,brU(S,p,S.P.filter(q=>q.id!==p.id).map(q=>d[q.id]),p.pl==null?1:p.pl));
  const m=c[p.id];return p.left[pickW(p.left.map(w=>m[w]),R)]}
// 화면 안내용(12-20, 규칙 그대로): p가 추 w를 올리면 남들이 남은 추 중 가장 작은 것만 내도 한계를 넘는지.
// 0 = 아님, 1 = 무조건 무너짐, 2 = 무너지고 남의 가장 큰 남은 추보다도 무거워 벌점까지 확정
function brDoom(S,p,w){const o=S.P.filter(q=>q!==p);if(w+o.reduce((a,q)=>a+Math.min(...q.left),0)<=S.limit)return 0;return o.every(q=>w>=Math.max(...q.left))?2:1}
// 남은 추가 아니면 가장 작은 남은 추로
const brFix=(p,w)=>p.left.includes(+w)?+w:p.left[0];
function brPlay(S,ws){
  const w={};for(const p of S.P){w[p.id]=brFix(p,ws[p.id]);p.hab.push(w[p.id]===Math.max(...p.left)?'hi':w[p.id]===Math.min(...p.left)?'lo':'mid');p.left.splice(p.left.indexOf(w[p.id]),1)}
  const vals=Object.values(w),total=vals.reduce((a,b)=>a+b,0),over=total>S.limit,max=Math.max(...vals);
  const heavy=over?S.P.filter(p=>w[p.id]===max).map(p=>p.id):[];
  for(const p of S.P){if(!over){p.pts+=w[p.id];p.got+=w[p.id]}else if(heavy.includes(p.id)){p.pts-=BR_PEN;p.fell++}}
  const res={L:S.limit,total,over,w,heavy};S.hist.push(res);S.round++;return res;
}
function brRank(S){return shuffle(S.P.slice(),S.R).sort((a,b)=>b.pts-a.pts||a.fell-b.fell).map(p=>p.id)}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const brTie=(S,o)=>{const c=(a,b)=>b.pts-a.pts||a.fell-b.fell,P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
const EXPORT={brTie,BR_ROUNDS,BR_PEN,BR_W,brNew,brStart,brBot,brPlay,brRank,brEV,brDoom};
// CORE END

const LINES={greedy:['큰 추부터 간다. 버티면 내 거야.','이번엔 무겁게.'],safe:['저는 가볍게 올릴게요.','무너지면 다 손해예요.'],calc:['남은 추를 보면 답이 나옵니다.','합은 한계 바로 아래일 겁니다.'],
  bluff:['5 올린다! …진짜로.','난 깃털만 올렸어.'],loyal:['딱 내 몫만 올릴게요.','다 같이 건너가요.'],fox:['누가 제일 무거울까?','난 두 번째면 충분해.'],coward:['흔들려요… 1만 올릴래요.','무, 무너지면 어떡해요.']};
const WT=(v,cls='')=>`<span class="bridge-wt${cls}"><i></i><b>${v}</b></span>`;
// 다리 그림: 합/한계 막대(한계 = 80% 지점)
const DECK=(L,total,over,sub)=>{const sc=L*1.25,pct=total==null?0:Math.min(100,total/sc*100);
  return`<div class="bridge-deck${over?' bridge-fall':''}"><div class="bridge-lbl"><span>${total==null?'합 ?':'합 <b>'+total+'</b>'}</span><span>${esc(sub||'')}</span><span>한계 <b>${L}</b></span></div>
  <div class="bridge-plank"><div class="bridge-fill" style="width:${pct}%"></div><div class="bridge-mark"></div></div></div>`};

LS.register({
  id:'bridge',title:'출렁다리',cat:'main',players:8,range:[3,8],
  sim(R,players){const S=brNew(R,players);while(S.round<BR_ROUNDS){brStart(S);const w={};for(const p of S.P)w[p.id]=brBot(S,p);brPlay(S,w)}
    const score={};for(const p of S.P)score[p.id]=p.pts;const o=brRank(S);return{order:o,tie:brTie(S,o),score}},
  desc:'몰래 올린 추의 합이 한계를 넘으면 가장 무거운 사람이 벌점.',
  goal:"다리가 버틸 만큼만 올려 점수 모으기",core:["라운드마다 다리 한계가 나오고, 모두 몰래 추 하나(1~5)를 올려요.","합이 한계 이하면 모두 올린 무게만큼 점수를 받아요.","넘으면 모두 0점, 가장 무거운 추를 올린 사람은 벌점이에요."],
  rules:`<ol><li>모두 추 <b>1·2·3·4·5</b>를 하나씩 받고 4라운드를 해요. 한 번 쓴 추는 끝, 하나는 남아요.</li>
<li>라운드마다 다리 <b>한계</b>가 먼저 공개돼요(인원에 맞춰 정해지고 조금씩 달라요).</li>
<li>모두 <b>몰래</b> 추 하나를 올리고 한꺼번에 공개해요.</li>
<li>합이 한계 <b>이하</b>면 다리가 버텨요. 모두 올린 무게만큼 점수.</li>
<li>합이 한계를 <b>넘으면</b> 무너져요. 아무도 점수가 없고, 가장 무거운 추를 올린 사람(동점이면 모두)은 <b>−${BR_PEN}점</b>.</li>
<li>남이 쓴 추는 모두 보여요. 끝나면 점수가 가장 많은 사람이 1위(같으면 벌점을 덜 받은 사람).</li></ol>`,
  intro:{kick:'GAME 05',slides:[
    {art:`<div class="tcard"><div class="kick">GAME 05</div><div class="tt serif">출렁다리</div><div class="ts">MAIN GAME · 참가자 8인</div><div class="ln2"></div></div>`,line:'다섯 번째 게임을 소개하겠습니다.'},
    {art:`<div class="bridge-row big">${BR_W.map((v,i)=>WT(v).replace('<span','<span style="animation-delay:'+i*90+'ms"')).join('')}</div>`,
     line:'모두 무게 추 1부터 5까지, 다섯 개를 받습니다. 네 라운드 동안 하나씩 다리에 올립니다.',memo:'한 번 쓴 추는 다시 쓸 수 없습니다. 하나는 끝까지 남습니다.'},
    {art:`<div class="bridge-ill">${DECK(20,17,false,'버팀')}<div class="bridge-row">${[['gold',4],['salt',1],['loyal',3]].map(([id,v])=>`<div>${mono(BOTS.find(b=>b.id===id))}<span class="bridge-get">+${v}</span></div>`).join('')}</div></div>`,
     line:'모두 몰래 올린 뒤 한꺼번에 공개합니다. 합이 한계 이하면 다리가 버팁니다.',memo:'버티면 모두 올린 무게만큼 점수를 받습니다.'},
    {art:`<div class="bridge-ill">${DECK(20,23,true,'무너짐')}<div class="bridge-row">${[['gold',5,'−5'],['fox',4,'0'],['rabbit',1,'0']].map(([id,v,g])=>`<div>${mono(BOTS.find(b=>b.id===id))}<span class="bridge-get${v===5?' bridge-neg':''}">${v} → ${g}</span></div>`).join('')}</div></div>`,
     line:'합이 한계를 넘으면 다리가 무너집니다. 아무도 점수를 받지 못하고, 가장 무거운 추를 올린 사람은 5점을 잃습니다.',memo:'가장 무거운 추가 여럿이면 모두 잃습니다.'},
    {art:`<div class="tlw"><div class="tl"><span>한계 19</span>›<span>21</span>›<span>18</span>›<span>20</span></div><div class="tlb">라운드마다 달라지는 한계</div></div>`,
     line:'한계는 라운드마다 조금씩 다르고, 올리기 전에 알려 드립니다.',memo:'남이 쓴 추도 모두 보입니다. 누가 큰 추를 아껴 두었는지 살피십시오.'},
    {art:`<div class="tlw"><div class="castrow">${CAST.map(p=>mono(p)).join('')}</div><div class="kick">PLAYERS 8</div></div>`,line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.bridge-deck{border:1px solid var(--line);border-radius:12px;padding:8px 10px 10px;background:linear-gradient(180deg,#16161c,#0e0e12);margin-bottom:8px}
.bridge-lbl{display:flex;justify-content:space-between;align-items:baseline;font-size:12.5px;color:var(--mu);margin-bottom:6px}
.bridge-lbl b{font-size:18px;color:var(--gold2);font-weight:900}
.bridge-lbl span:nth-child(2){font-weight:800;color:var(--gold2)}
.bridge-plank{position:relative;height:16px;border-radius:4px;background:repeating-linear-gradient(90deg,#2a2218 0 14px,#1f1a12 14px 16px);border:1px solid rgba(224,193,128,.35)}
.bridge-plank::before,.bridge-plank::after{content:"";position:absolute;top:-9px;width:2px;height:9px;background:rgba(224,193,128,.5)}
.bridge-plank::before{left:6px}.bridge-plank::after{right:6px}
.bridge-fill{position:absolute;left:0;top:0;bottom:0;border-radius:3px;background:linear-gradient(90deg,#b38a45,#e6c47f);transition:width .6s ease}
.bridge-mark{position:absolute;left:80%;top:-5px;bottom:-5px;width:2px;background:var(--crim);box-shadow:0 0 6px var(--crim)}
.bridge-fall .bridge-plank{animation:shake .45s;border-color:var(--crim)}
.bridge-fall .bridge-fill{background:linear-gradient(90deg,#8c2a33,var(--crim))}
.bridge-fall .bridge-lbl span:nth-child(2){color:var(--crim)}
.bridge-ps{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:8px}
.bridge-p{border:1px solid rgba(255,255,255,.07);border-radius:10px;padding:5px 3px 4px;text-align:center;background:rgba(255,255,255,.02);position:relative}
.bridge-p .mono{margin:0 auto 1px}
.bridge-p .nm{font-size:11.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bridge-p .st{font-size:11px;color:var(--mu)}.bridge-p .st b{color:var(--gold2)}
.bridge-left{display:flex;justify-content:center;gap:2px;margin-top:2px}
.bridge-left i{font-style:normal;font-size:11px;font-weight:800;width:11px;line-height:12px;border-radius:2px;background:rgba(236,210,154,.18);color:var(--gold2)}
.bridge-left i.bridge-used{background:none;color:#4a473f;text-decoration:line-through}
.bridge-bd{position:absolute;top:-7px;right:3px;font-size:11px;font-weight:900;background:var(--gold2);color:#1a140a;border-radius:6px;padding:0 5px;line-height:16px}
.bridge-p.bridge-hv{border-color:var(--crim)}.bridge-p.bridge-hv .bridge-bd{background:var(--crim);color:#fff}
.bridge-p.bridge-me{border-color:rgba(236,210,154,.35)}
.bridge-row{display:flex;gap:10px;justify-content:center}
.bridge-row.big{gap:12px}
.bridge-row>div{display:grid;justify-items:center;gap:6px}
.bridge-wt{display:inline-grid;justify-items:center;animation:fin .4s backwards}
.bridge-wt i{width:12px;height:7px;border:2px solid var(--gold);border-bottom:0;border-radius:7px 7px 0 0}
.bridge-wt b{display:grid;place-items:center;width:40px;height:34px;border-radius:8px 8px 11px 11px;background:linear-gradient(180deg,#3a3326,#1d1913);border:1px solid var(--gold);color:var(--gold2);font-size:18px;font-weight:900}
.bridge-ill{display:grid;gap:12px;width:min(300px,100%)}
.bridge-get{font-size:13px;font-weight:800;color:var(--grn)}.bridge-get.bridge-neg{color:var(--crim)}
.bridge-pick{display:flex;gap:6px;justify-content:center;margin-top:8px}
.bridge-pick button{flex:1;max-width:58px;min-height:54px;border:1px solid var(--line);border-radius:10px;background:#15151a;padding:4px 0 2px;display:grid;justify-items:center}
.bridge-pick button .bridge-wt b{width:34px;height:28px;font-size:16px}
.bridge-pick button[aria-pressed="true"]{border-color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.3),0 0 16px rgba(201,164,92,.3)}
.bridge-pick button:disabled{opacity:.25}
.bridge-pick button.bridge-doom,.bridge-pick button.bridge-doom[aria-pressed="true"]{border-color:var(--crim)}
.bridge-pick button.bridge-doom .bridge-wt b{border-color:var(--crim);color:var(--crim)}
.bridge-tip{font-size:11.5px;color:var(--mu);text-align:center;margin-top:6px}
@media (max-height:740px){.bridge-deck{padding:6px 10px 8px;margin-bottom:6px}.bridge-ps{gap:5px;margin-bottom:6px}.bridge-pick{margin-top:6px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    const S=brNew(ctx.R,ctx.players),me=S.P.find(p=>p.me),info=id=>ctx.players.find(p=>p.id===id);
    const NM=id=>{const n=info(id).name;return id==='me'&&n==='나'?'당신':n};
    // 말 한 줄은 0.9초 + 글자당 0.04초 읽을 시간
    const line=async(id,t)=>{ctx.say(id,t);await ctx.wait(900+40*t.length)};
    ctx.body.innerHTML=`<div class="bridge-top"></div><div class="bridge-ps"></div>`;
    ctx.body.appendChild(ctx.talk);
    const pick=document.createElement('div');pick.className='bridge-pick';ctx.body.appendChild(pick);
    const tip=document.createElement('div');tip.className='bridge-tip';ctx.body.appendChild(tip);
    const top=ctx.body.querySelector('.bridge-top'),ps=ctx.body.querySelector('.bridge-ps');
    const drawPs=r=>{ps.innerHTML=S.P.map(p=>{const q=info(p.id);let cls='bridge-p'+(p.me?' bridge-me':''),bd='';
      if(r){bd=`<span class="bridge-bd">${r.w[p.id]}</span>`;if(r.heavy.includes(p.id))cls+=' bridge-hv'}
      return`<div class="${cls}">${bd}${mono(q,1)}<div class="nm">${esc(q.name)}</div><div class="st">점수 <b>${p.pts}</b></div><div class="bridge-left">${BR_W.map(v=>`<i class="${p.left.includes(v)?'':'bridge-used'}">${v}</i>`).join('')}</div></div>`}).join('')};
    drawPs();top.innerHTML=DECK(20,null,false,'');
    ctx.card({kick:'GAME 05',big:'출렁다리',sm:`추 1~5 · ${BR_ROUNDS}라운드 · 무너지면 가장 무거운 사람 −${BR_PEN}`});
    await ctx.wait(1900);
    while(S.round<BR_ROUNDS){
      // 한계(무작위)는 심판 값으로 — 온라인 기기마다 같게
      const k=S.round+1,L=S.limit=await ctx.act(null,'L'+S.round,()=>brStart(S),{ok:v=>Number.isInteger(v)&&Math.abs(v-Math.round(S.n*BR_K))<=2});
      ctx.pill(`${k}/${BR_ROUNDS} 라운드`);drawPs();top.innerHTML=DECK(L,null,false,`${k}라운드`);ctx.picked(null);
      await line(null,`${k}라운드, 다리 한계는 ${L}입니다.`);
      const talkers=shuffle(S.P.filter(p=>!p.me&&p.type!=='human'),TK(1,k)).slice(0,TK(2,k)()<.5?1:2);// 사람 자리(온라인)는 봇 대사 없음
      for(const t of talkers){const l=LINES[t.type]||['…'];await line(t.id,l[Math.floor(TK(3,k,S.P.indexOf(t))()*l.length)])}
      // 봇 추는 내 추를 보기 전에 정한다(공개된 지난 추만 씀). 온라인: 추는 모두 몰래 동시에(ctx.act secret, 내 것부터), 봇 자리는 방장 기기만 계산
      const BR=await ctx.hs('bw'+S.round),ws={},pre={},wk='w'+S.round,wok=p=>v=>p.left.includes(v);if(BR)for(const p of S.P)if(!p.me&&p.type!=='human')pre[p.id]=brBot(S,p,BR); // 친구 기기(BR=null)는 봇 추를 정하지 않음
      const mine=await ctx.act(me.id,wk,ctx.auto?async()=>{await ctx.wait(100);return brBot(S,{...me,type:me.type||'calc'})}:()=>ctx.input(res=>{
        let sel=me.left.includes(3)?3:me.left[Math.floor(me.left.length/2)];
        // 무조건 무너지는 추(12-20 플레이: 마지막 라운드 1·5 중 5가 확정 붕괴인데 경고 없이 기본 선택이었음) → 빨간 표시·경고 글, 기본 선택은 피함
        const dm=w=>brDoom(S,me,w),lo=S.P.filter(q=>q!==me).reduce((a,q)=>a+Math.min(...q.left),0),safe=me.left.filter(w=>!dm(w));
        if(dm(sel)&&safe.length)sel=safe[safe.length-1];
        const draw=()=>{pick.innerHTML=BR_W.map(v=>{const d=me.left.includes(v)&&dm(v);return`<button data-w="${v}" aria-pressed="${v===sel}" ${me.left.includes(v)?'':'disabled'}${d?' class="bridge-doom"':''} aria-label="추 ${v}${d?', 무조건 무너짐':''}">${WT(v)}</button>`}).join('');
          const d=dm(sel);tip.textContent=d?`${jo('추 '+sel,'은','는')} 무조건 무너져요${d>1?` · −${BR_PEN}점`:''} (남이 가장 작은 추만 내도 합 ${sel+lo})`:`합이 ${L}보다 크면 무너져요 · ${safe.length<me.left.length?'빨간 추는 무조건 무너져요':`가장 무거운 추는 −${BR_PEN}점`}`};
        pick.onclick=e=>{const t=e.target.closest('button');if(!t||t.disabled)return;const v=+t.dataset.w;if(me.left.includes(v)){sel=v;draw()}};
        draw();ctx.hint(`추 하나를 골라 올리세요. 합이 ${L}보다 크면 무너져요.`);
        ctx.bar.innerHTML='<button class="btn">올리기</button>';ctx.bar.firstChild.onclick=()=>res(sel);
      }),{secret:true,ok:wok(me)});
      pick.innerHTML='';tip.textContent='';ctx.hint('');ctx.bar.innerHTML='';
      ws.me=mine;ctx.picked('me');
      // 남은 봇이 한 명씩 고르는 모습 → 모두 고르면 공개(온라인 남의 사람 자리는 그 사람 추를 기다림. 시간이 지나 봇이 맡으면 그때 계산)
      let ch=Promise.resolve();
      await Promise.all(shuffle(S.P.filter(p=>!p.me),ctx.R).map(p=>ctx.act(p.id,wk,()=>ch=ch.then(()=>ctx.think(p.id,600+ctx.R()*400)).then(()=>p.id in pre?pre[p.id]:brBot(S,p,BR||S.R)),{secret:true,ok:wok(p)})
        .then(v=>{ws[p.id]=v;ctx.picked(p.id)})));
      await ctx.wait(500);
      const r=brPlay(S,ws);
      drawPs(r);top.innerHTML=DECK(L,r.total,r.over,r.over?'무너짐!':'버팀');ctx.turn(null,`합 ${r.total} · ${r.over?'다리 붕괴':'무사 통과'}`);
      ctx.flash(r.over?'다리 붕괴':'무사 통과',r.over?'bad':'good',`합 ${r.total} · 한계 ${L}`);await ctx.wait(600);
      if(!r.over)await line(null,`합 ${r.total}, 한계 ${L} 이하! 모두 올린 만큼 점수를 받습니다.`);
      else{const hv=r.heavy.map(NM).join(', ');
        await line(null,`합 ${r.total}, 무너졌습니다! 가장 무거운 추를 올린 ${jo(hv,'이','가')} ${BR_PEN}점을 잃습니다.`);
        const v=r.heavy.find(id=>!info(id).me&&info(id).type!=='human');if(v)await line(v,TK(4,k)()<.5?'내 탓이라고? …맞네.':'이렇게 무너질 줄이야.')}
      if(ctx.auto)await ctx.wait(150);
      else await ctx.input(res=>{ctx.bar.innerHTML=`<button class="btn">${S.round<BR_ROUNDS?'다음 라운드':'결과 보기'}</button>`;ctx.bar.firstChild.onclick=()=>res()});
      ctx.bar.innerHTML='';
    }
    // 끝 순위(동점은 무작위)는 심판 값으로 — 온라인 기기마다 같게. 남이 보낸 순서는 점수·벌점 순서가 맞는지 검사
    const o0=brRank(S),cmp=(a,b)=>b.pts-a.pts||a.fell-b.fell,ix=await ctx.act(null,'rk',()=>o0.map(id=>S.P.findIndex(p=>p.id===id)),
      {ok:v=>Array.isArray(v)&&v.length===S.n&&new Set(v).size===v.length&&v.every((i,j)=>Number.isInteger(i)&&i>=0&&i<S.n&&(!j||cmp(S.P[v[j-1]],S.P[i])<=0))});
    const order=ix.map(i=>S.P[i].id),score={};for(const p of S.P)score[p.id]=p.pts;
    // 판 기록: 라운드마다 한계·합과 각자 몰래 올린 추(큰 순), 끝에 남긴 추
    const RN=id=>id==='me'?'나':info(id).name,wrap=(h,a)=>a.reduce((o,x)=>{const l=o[o.length-1];if((l+' '+x).length>60)o.push('   '+x);else o[o.length-1]=l+' '+x;return o},[h]);
    const review=[...S.hist.flatMap((h,i)=>wrap(`${i+1}R 한계 ${h.L} 합 ${h.total} ${h.over?'붕괴':'버팀'}:`,S.P.map(p=>p.id).sort((a,b)=>h.w[b]-h.w[a]).map(id=>`${RN(id)} ${h.w[id]}`))),
      ...wrap('남긴 추:',S.P.map(p=>`${RN(p.id)} ${p.left.join(',')||'-'}`))];
    ctx.done({order,tie:brTie(S,order),score,unit:'점',mine:[['점수',me.pts],['얻은 무게',me.got],['벌점',me.fell+'번'],['남은 추',me.left.join(',')||'-']],review});
  }
});
})();

;// ── games/cards3.js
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

;// ── games/vault.js
(()=>{
// CORE START — 비밀 금고 규칙(화면과 상관없음, sim/vault.test.js가 이 구간을 읽는다)
// 전통 숫자 야구(불스 앤드 카우즈): 0~9 중 서로 다른 숫자 3개. ● 숫자와 자리 모두 맞음, ○ 숫자는 있는데 자리가 다름.
// 여럿이 서로의 금고를 노린다. 누가 어느 금고에 무슨 번호를 넣었는지, 힌트까지 모두 공개.
const VA_ROUNDS=10,VA_START=10,VA_TAKE=6,VA_KEEP=4;
const VA_CODES=[];for(let x=0;x<10;x++)for(let y=0;y<10;y++)for(let z=0;z<10;z++)if(x!==y&&y!==z&&x!==z)VA_CODES.push(''+x+y+z);
const VN=VA_CODES.length; // 720
const vaHint=(code,g)=>{let s=0,b=0;for(let k=0;k<3;k++){if(g[k]===code[k])s++;else if(code.includes(g[k]))b++}return[s,b]};
let VA_HT=null; // 번호 쌍마다 힌트(●×4+○)를 미리 계산(처음 쓸 때 한 번)
const vaH=(a,b)=>{if(!VA_HT){VA_HT=new Uint8Array(VN*VN);for(let i=0;i<VN;i++)for(let j=0;j<VN;j++){const[s,o]=vaHint(VA_CODES[i],VA_CODES[j]);VA_HT[i*VN+j]=s*4+o}}return VA_HT[a*VN+b]};
const vaOk=g=>typeof g==='string'&&/^\d{3}$/.test(g)&&new Set(g).size===3;
const VA_MEM={calc:99,fox:99,safe:4,greedy:4,loyal:4,coward:4,bluff:4}; // 기억하는 최근 시도 수(추리 실력). 2~3이면 다 기억하는 사람이 너무 쉽게 이겼다(2026-12-06), 4도 조커·노아 판 52~56%라 5로(2026-12-07), 봇이 덜 몰려 서로 덜 방해하자 6명 생각하는 전략이 20% 밑이라 다시 4로(2026-12-20, 허세 아무 번호는 이미 5%)
function vaNew(R,players,codes={}){
  const all=[...Array(VN).keys()];
  const first=Math.floor(R()*players.length);
  return{R,n:players.length,round:1,turn:first,first,
    P:players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,code:VA_CODES.indexOf(vaOk(codes[p.id])?codes[p.id]:VA_CODES[Math.floor(R()*VN)]),
      chips:VA_START,open:0,by:-1,cracks:0,tries:[],cand:all.slice(),aim:-1}))};
}
const vaTargets=(S,i)=>S.P.map((p,j)=>j).filter(j=>j!==i&&!S.P[j].open);
const vaClosed=S=>S.P.filter(p=>!p.open).length;
const vaOver=S=>vaClosed(S)<=1||S.round>VA_ROUNDS;
// i가 t 금고에 넣어 볼 번호: 다 기억하면 남은 후보 중에서, 아니면 최근 m번과만 맞는 번호
function vaGuess(S,i,t,mem){
  const p=S.P[i],v=S.P[t],R=S.R,m=mem!=null?mem:VA_MEM[p.type]||3;
  if(p.type==='bluff'&&mem==null&&R()<.05)return Math.floor(R()*VN); // 허세: 가끔 아무 번호(25%면 조커 판이 너무 쉬웠다 → 5%, 2026-12-07)
  if(m>=v.tries.length)return v.cand[Math.floor(R()*v.cand.length)];
  const last=v.tries.slice(-m);
  for(let k=0;k<3000;k++){const g=Math.floor(R()*VN);if(last.every(x=>vaH(v.code,x.g)===vaH(g,x.g)))return g}
  return v.cand[Math.floor(R()*v.cand.length)];
}
// 어느 금고를 노릴지: 후보가 적을수록(곧 열림)·칩 1등일수록·내 금고를 자주 노린 사람일수록 끌린다(모두 공개 정보). 비슷하면 무작위
// (예전엔 '후보 가장 적은 금고'만 노려서, 사람이 봇 금고만 골고루 줄이면 봇끼리 싸우다 사람 금고가 살아남았다 → 2026-12-06)
const VA_W={calc:[1,.6,1.2],fox:[1.4,.9,.4],greedy:[.6,1.3,.8],safe:[1,.3,1.4],loyal:[.6,.2,3],coward:[.5,0,.6],bluff:[.5,.5,1]}; // [후보 적음, 칩 1등, 되갚기]
function vaAim(S,i){
  const p=S.P[i],R=S.R,ts=vaTargets(S,i),[a,b,c]=VA_W[p.type]||VA_W.calc,end=vaClosed(S)<=3;
  const top=Math.max(...ts.map(j=>S.P[j].chips)),hit=j=>p.tries.filter(x=>x.by===j).length;
  let t=ts[0],bv=-1e9;
  for(const j of ts){const v=S.P[j];
    // 후보 30개 넘는 금고는 다 '아직 멀다'로 같게 본다. 예전엔 첫 힌트 하나(720→252개 이하)만으로 뒤 차례 봇이 다 따라가 4명 판 23%에서 1바퀴에 봇 3명이 사람 금고 하나로 몰렸다(무작위면 3.7%) → 6%대(2026-12-20)
    let s=-a*Math.log(Math.min(v.cand.length,30))+b*(v.chips>=top?1:0)+c*Math.min(3,hit(j))*.5+R()*.8;
    if(end&&v.cand.length<=3)s+=3;                              // 막판(닫힌 금고 3개 이하)엔 거의 풀린 금고를 낚아챈다
    if(p.type==='coward')s-=.3*v.tries.length;                 // 사람 안 몰린 곳
    if(p.type==='loyal'&&j===p.aim)s+=.8;                       // 한번 노린 금고는 웬만하면 끝까지
    if(s>bv){bv=s;t=j}}
  p.aim=t;return t;
}
// h: 힌트(●×4+○, 안 주면 금고 번호로). 온라인 친구 기기는 남의 금고 번호(code -1)를 몰라 주인 기기가 보낸 값을 넘긴다. 열리면 번호가 공개된다
function vaTry(S,i,t,g,h=vaH(S.P[t].code,g)){
  const v=S.P[t],s=h>>2,b=h&3;
  v.tries.push({by:i,g,s,b});v.cand=v.cand.filter(c=>vaH(c,g)===h);
  if(s===3){v.code=g;v.open=S.round;v.by=i;v.chips-=VA_TAKE;S.P[i].chips+=VA_TAKE;S.P[i].cracks++}
  return{s,b,open:s===3};
}
function vaNext(S){S.turn=(S.turn+1)%S.n;if(S.turn===S.first)S.round++}
// 끝까지 버틴 금고 +4는 남의 금고를 하나라도 연 사람만(예전엔 누구나 받아서, 3명이면 아무것도 안 하고 버티기만 해도 40% 넘게 이겼다 → 2026-12-06)
function vaEnd(S){for(const p of S.P)if(!p.open&&p.cracks)p.chips+=VA_KEEP} // 끝까지 버틴 금고
const vaRank=S=>shuffle(S.P.slice(),S.R).sort((a,b)=>b.chips-a.chips||b.cracks-a.cracks).map(p=>p.id);
function vaTurn(S,i){const t=vaAim(S,i),g=vaGuess(S,i,t);return{t,g,...vaTry(S,i,t,g)}}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const vaTie=(S,o)=>{const c=(a,b)=>b.chips-a.chips||b.cracks-a.cracks,P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
const EXPORT={vaTie,VA_ROUNDS,VA_START,VA_TAKE,VA_KEEP,VA_CODES,vaHint,vaOk,vaNew,vaTargets,vaOver,vaGuess,vaAim,vaTry,vaNext,vaEnd,vaRank,vaTurn,vaH};
// CORE END

const TRYL={greedy:'한 방에 간다.',safe:'하나씩 지워 볼게요.',calc:'후보가 줄고 있습니다.',bluff:'이 번호, 냄새가 나.',loyal:'저는 이 금고만 노릴게요.',fox:'남이 풀어 놓은 걸 주워 갈게.',coward:'아무도 안 건드린 데로…'};
const CRK={greedy:'열렸다! 칩은 내 거.',safe:'조용히 챙기겠습니다.',calc:'예상대로입니다.',bluff:'봤지? 감이야, 감.',loyal:'미안해요, 이것도 게임이라.',fox:'고마워, 힌트 잘 썼어.',coward:'어, 어? 열렸어요!'};
const LOST={greedy:'내 칩을…!',safe:'아껴 둔 건데요.',calc:'언젠간 열릴 금고였죠.',bluff:'일부러 열어 준 거야.',loyal:'괜찮아요, 축하해요.',fox:'다음엔 내가 털 차례야.',coward:'아, 안 돼…'};
const hintEl=(s,b)=>s+b?'<b>'+'●'.repeat(s)+'</b>'+'○'.repeat(b):'<i>없음</i>';
const digs=g=>[...g].map(d=>`<span>${d}</span>`).join('');
const LOCK=`<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4" width="17" height="16" rx="2" fill="none" stroke="#e0c180" stroke-width="1.4"/><circle cx="12" cy="12" r="4" fill="none" stroke="#e0c180" stroke-width="1.4"/><path d="M12 8v1.6M12 14.4V16M8 12h1.6M14.4 12H16" stroke="#e0c180" stroke-width="1.2"/></svg>`;

LS.register({
  id:'vault',title:'비밀 금고',cat:'main',players:4,range:[3,6],
  sim(R,players){const S=vaNew(R,players);while(!vaOver(S)){vaTurn(S,S.turn);vaNext(S)}vaEnd(S);
    const o=vaRank(S);return{order:o,tie:vaTie(S,o),score:Object.fromEntries(S.P.map(p=>[p.id,p.chips]))}},
  desc:'숫자 3개 비밀번호를 서로 노리는 추리 대결. 남이 넣어 본 번호도 다 보여요.',
  goal:"남의 금고를 열어 칩을 가장 많이",core:["모두 서로 다른 숫자 3개로 내 금고를 잠가요.","차례마다 남의 금고에 번호를 넣어 봐요. ●=자리까지 맞음, ○=숫자만 맞음.","남이 넣은 번호와 힌트도 다 보여요. 열면 주인 칩을 가져와요."],
  ref:`<h4>힌트 기호</h4><table><tr><td><b>●</b></td><td>숫자와 자리 모두 맞음</td></tr><tr><td>○</td><td>숫자는 있는데 자리가 다름</td></tr><tr><td><i>없음</i></td><td>세 숫자 모두 금고에 없음</td></tr></table>
<p class="mu">금고 번호가 471일 때</p><table><tr><th>넣은 번호</th><th>힌트</th></tr>${['417','142','920','471'].map(g=>`<tr><td>${g}</td><td>${hintEl(...vaHint('471',g))}${g==='471'?' 열림':''}</td></tr>`).join('')}</table>
<h4>칩</h4><ul><li>금고를 열면 주인에게서 칩 ${VA_TAKE}개를 가져와요.</li><li>끝까지 버틴 금고 +${VA_KEEP}개, 남의 금고를 하나라도 연 사람만 받아요.</li><li>${VA_ROUNDS}바퀴가 지나거나 닫힌 금고가 하나만 남으면 끝나요.</li></ul>`,
  rules:`<ol><li>모두 <b>서로 다른 숫자 3개</b>(0~9)로 내 금고를 잠가요. 칩 ${VA_START}개로 시작해요.</li>
<li>내 차례에 남의 금고 하나를 골라 번호를 넣어 봐요. 힌트: <b>●</b> 숫자·자리 모두 맞음, <b>○</b> 숫자만 맞고 자리가 다름.</li>
<li>누가 어느 금고에 무엇을 넣었는지, 힌트까지 <b>모두에게 공개</b>돼요. 남의 힌트로 내가 열 수도 있어요.</li>
<li>금고를 열면 주인에게서 <b>칩 ${VA_TAKE}개</b>를 가져와요. 열린 사람도 계속 남의 금고를 노려요.</li>
<li>${VA_ROUNDS}바퀴가 지나거나 닫힌 금고가 하나만 남으면 끝. 끝까지 버틴 금고는 칩 <b>+${VA_KEEP}</b>(남의 금고를 <b>하나라도 연 사람만</b>). 칩이 가장 많은 사람이 1위예요(같으면 남의 금고를 더 많이 연 사람, 그래도 같으면 무작위).</li></ol>`,
  intro:{kick:'GAME 07',slides:[
    {art:`<div class="tcard"><div class="kick">GAME 07</div><div class="tt serif">비밀 금고</div><div class="ts">MAIN GAME · 참가자 4인</div><div class="ln2"></div></div>`,line:'일곱 번째 게임을 소개하겠습니다.'},
    {art:`<div class="tlw"><div class="vault-big">${LOCK}</div><div class="vault-dg">${digs('417')}</div></div>`,
     line:'모두 숫자 세 개로 자기 금고를 잠급니다. 0부터 9까지, 같은 숫자는 두 번 쓸 수 없습니다.',memo:`모두 칩 ${VA_START}개로 시작합니다.`},
    {art:`<div class="tlw"><div class="vault-ex"><span class="mu">비밀</span><div class="vault-dg">${digs('417')}</div><span class="mu">넣은 번호</span><div class="vault-dg">${digs('472')}</div></div><div class="vault-hb">${hintEl(1,1)}</div></div>`,
     line:'남의 금고에 번호를 넣어 보면 힌트가 나옵니다. ●는 숫자와 자리가 모두 맞고, ○는 숫자만 맞습니다.',memo:'4는 자리까지 맞아 ●, 7은 자리가 달라 ○, 2는 없습니다.'},
    {art:`<div class="vault-pub">${['fox','gold','salt'].map((id,k)=>{const p=BOTS.find(b=>b.id===id);return`<div>${mono(p,1)}<div class="vault-dg">${digs(['102','478','714'][k])}</div><span class="vault-hb">${hintEl(...[[0,1],[1,1],[1,2]][k])}</span></div>`}).join('')}</div>`,
     line:'누가 어느 금고에 무엇을 넣었는지, 힌트까지 모두에게 공개됩니다.',memo:'남이 얻은 힌트로 내가 먼저 열 수도 있습니다.'},
    {art:`<div class="vault-flow">${mono(BOTS.find(b=>b.id==='calc'))}<div><b>칩 ${VA_TAKE}개</b><span>주인 → 연 사람</span></div>${mono(BOTS.find(b=>b.id==='fox'))}</div>`,
     line:`금고를 열면 그 주인에게서 칩 ${VA_TAKE}개를 가져옵니다.`,memo:'금고가 열린 사람도 계속 남의 금고를 노립니다.'},
    {art:`<div class="tlw"><div class="castrow">${CAST.map(p=>mono(p)).join('')}</div><div class="kick">PLAYERS 4</div></div>`,line:`${VA_ROUNDS}바퀴가 지나거나 닫힌 금고가 하나만 남으면 끝납니다. 그럼, 게임을 시작하겠습니다.`,memo:`끝까지 버틴 금고의 칩 ${VA_KEEP}개는 남의 금고를 하나라도 연 사람만 받습니다.`},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.vault-big svg{width:72px;height:72px;filter:drop-shadow(0 0 18px rgba(224,193,128,.45))}
.vault-dg{display:inline-flex;gap:4px}
.vault-dg span{display:inline-grid;place-items:center;line-height:1;width:30px;height:36px;border:1px solid var(--line);border-radius:7px;background:#15151a;font-size:20px;font-weight:900;color:var(--gold2);font-variant-numeric:tabular-nums}
.vault-ex{display:grid;grid-template-columns:auto auto;gap:8px 12px;align-items:center}
.vault-hb{font-size:20px;letter-spacing:.12em;color:var(--tx)}.vault-hb b{color:var(--gold2)}.vault-hb i{font-style:normal;font-size:12px;color:var(--mu);letter-spacing:0}
.vault-pub{display:grid;gap:10px}.vault-pub>div{display:flex;align-items:center;gap:10px}
.vault-pub .vault-dg span{width:24px;height:28px;font-size:16px}
.vault-flow{display:flex;align-items:center;justify-content:center;gap:14px}
.vault-flow .mono{width:46px;height:46px;font-size:18px}
.vault-flow div{text-align:center}.vault-flow b{display:block;font-size:22px;color:var(--gold2)}.vault-flow span{font-size:12px;color:var(--mu)}
.vault-vs{display:grid;gap:5px;margin-bottom:6px}
.vault-v{border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:4px 2px;text-align:center;background:rgba(255,255,255,.02);min-height:40px;min-width:0;color:var(--tx);position:relative}
.vault-v .mono{margin:0 auto 1px}
.vault-v .nm{display:block;font-size:11px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vault-v .st{display:block;font-size:11px;color:var(--mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vault-v .st b{color:var(--gold2)}
.vault-v.vault-view{border-color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.3)}
.vault-v.vault-turn::after{content:"";position:absolute;top:4px;right:4px;width:6px;height:6px;border-radius:50%;background:var(--gold2)}
.vault-v.vault-open{opacity:.6}.vault-v.vault-open .st{color:var(--red)}
.vault-v.vault-mine{border-color:rgba(236,210,154,.35)}
.vault-log{border:1px solid rgba(255,255,255,.07);border-radius:12px;padding:6px 8px;height:104px;overflow:auto;font-size:12.5px}
.vault-lh{display:flex;justify-content:space-between;gap:6px;font-size:12px;color:var(--mu);margin-bottom:3px;white-space:nowrap}
.vault-lh b{color:var(--gold2)}
.vault-row{display:flex;align-items:center;gap:6px;line-height:22px}
.vault-row .vault-dg span{width:20px;height:20px;font-size:13px;border-radius:5px}
.vault-row .mono{line-height:1}
.vault-row .vault-hb{font-size:14px;letter-spacing:.08em}
.vault-row .nm{flex:1;min-width:0;display:flex;align-items:center;gap:5px;white-space:nowrap;overflow:hidden;color:var(--mu)}
.vault-in{margin-top:8px}
.vault-sl{display:flex;align-items:center;justify-content:center;gap:8px;margin-bottom:6px}
.vault-sl .vault-dg span{width:38px;height:42px;font-size:24px}
.vault-sl .vault-dg span.vault-e{color:var(--mu);border-style:dashed}
.vault-sl small{font-size:11.5px;color:var(--mu);max-width:96px;line-height:1.3}
.vault-bk{width:44px;height:42px;border:1px solid var(--line);border-radius:9px;background:transparent;color:var(--gold2);font-size:17px}
.vault-kp{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}
.vault-kp button{height:42px;border:1px solid var(--line);border-radius:9px;background:linear-gradient(180deg,#18181e,#0f0f13);color:var(--gold2);font-size:19px;font-weight:800}
.vault-kp button:disabled,.vault-bk:disabled{opacity:.3;cursor:default}
@media (max-height:740px){.vault-log{height:92px}.vault-kp button{height:40px}.vault-sl .vault-dg span{height:40px}.vault-sl{margin-bottom:5px}}`,
  async play(ctx){
    // 금고 번호는 숨긴 값: 봇 번호는 방장 기기만 아는 무작위(ctx.hs — 혼자 하기는 ctx.R 그대로)로. 친구 기기의 첫 차례는 모두 번호를 정한 뒤 방장이 알려 준다(fs)
    const DR=await ctx.hs('dl'),S=vaNew(DR||ctx.R,ctx.players),n=S.n,me=S.P.findIndex(p=>p.me),M=S.P[me];
    if(!DR)S.turn=S.first=-1;
    const info=i=>ctx.players.find(p=>p.id===S.P[i].id),nm=i=>info(i).name;
    const call=i=>{const x=nm(i);return x==='나'?'당신':x}; // 딜러가 부르는 이름(닉네임이 있으면 닉네임)
    const ga=i=>jo(call(i),'이','가'),whose=t=>call(t)+'의';
    const line=async(id,t)=>{ctx.say(id,t);await ctx.wait(900+t.length*40)}; // 줄 간격 0.9초 + 글자당 0.04초
    ctx.body.innerHTML=`<div class="vault-vs" style="grid-template-columns:repeat(${n>4?3:n},minmax(0,1fr))"></div><div class="vault-log"></div>`;
    ctx.body.appendChild(ctx.talk);
    const inp=document.createElement('div');inp.className='vault-in';ctx.body.appendChild(inp);
    const vs=ctx.body.querySelector('.vault-vs'),lg=ctx.body.querySelector('.vault-log');
    // ui: view=로그를 보는 금고, dg=입력 중인 숫자, mode=null|'set'(내 번호 정하기)|'try'
    const ui={view:me,dg:'',mode:null,cb:null};
    const drawVs=()=>{vs.innerHTML=S.P.map((p,j)=>{const q=info(j),cls='vault-v'+(j===ui.view?' vault-view':'')+(p.open?' vault-open':'')+(p.me?' vault-mine':'')+(S.turn===j&&!vaOver(S)&&ui.mode!=='set'?' vault-turn':'');
      const st=p.open?'열림':p.me&&ui.mode!=='set'?`내 금고 ${VA_CODES[p.code]}`:`시도 ${p.tries.length}`;
      return`<button class="${cls}" data-v="${j}" aria-label="${esc(q.name)} 금고">${mono(q,1)}<span class="nm">${esc(q.name)} <b style="color:var(--gold2)">${p.chips}</b></span><span class="st">${st}</span></button>`}).join('')};
    const drawLog=()=>{const v=S.P[ui.view],mine=ui.view===me;
      const head=`<div class="vault-lh"><span>${mine?'내 금고':esc(nm(ui.view))+'의 금고'}${v.open?` · <b>${VA_CODES[v.code]}</b> 열림`:''}</span>${!v.open&&!mine?`<span>남은 후보 <b>${v.cand.length}</b>개</span>`:''}</div>`;
      lg.innerHTML=head+(v.tries.length?v.tries.slice().reverse().map(x=>`<div class="vault-row"><span class="nm">${mono(info(x.by),1)} ${esc(nm(x.by))}</span><span class="vault-dg">${digs(VA_CODES[x.g])}</span><span class="vault-hb">${hintEl(x.s,x.b)}</span></div>`).join(''):'<div class="mu">아직 아무도 넣어 보지 않았습니다.</div>')};
    const drawIn=()=>{const on=!!ui.mode,full=ui.dg.length===3,can=ui.mode==='set'||(ui.mode==='try'&&ui.view!==me&&!S.P[ui.view].open);
      const tip=ui.mode==='set'?'내 금고 번호':ui.mode==='try'?(can?esc(nm(ui.view))+' 금고에 넣을 번호':'위에서 노릴 금고를 누르세요'):'다른 사람 차례';
      inp.innerHTML=`<div class="vault-sl"><small>${tip}</small><span class="vault-dg">${[0,1,2].map(k=>ui.dg[k]!=null?`<span>${ui.dg[k]}</span>`:'<span class="vault-e">·</span>').join('')}</span><button class="vault-bk" aria-label="한 칸 지우기"${on&&ui.dg?'':' disabled'}>⌫</button></div>`+
        `<div class="vault-kp">${[1,2,3,4,5,6,7,8,9,0].map(d=>`<button data-d="${d}"${on&&!full&&!ui.dg.includes(d)?'':' disabled'}>${d}</button>`).join('')}</div>`;
      if(!ui.mode)return;
      const bs=ctx.bar.querySelectorAll('.btn'),go=bs[bs.length-1];if(go)go.disabled=!(full&&can)}; // :last-child면 처음 하는 게임 안내(맨 뒤에 붙음)가 생긴 뒤 단추가 안 켜졌다
    const draw=()=>{drawVs();drawLog();drawIn()};
    // 판 화면(#pbody)은 게임끼리 같이 써서 이 onclick이 다음 게임까지 남는다(startGame은 innerHTML만 비움) → 내 화면이 붙어 있을 때만, 금고 번호는 범위 안만(12-19: 다음 판이 data-v 단추 게임 duel9·tug·magic·skyline이면 누를 때마다 140줄 오류 — 온라인 시험 26번, sim/vault-stale.js)
    ctx.body.onclick=e=>{const t=e.target.closest('button');if(!t||!vs.isConnected)return;
      if(t.dataset.v!=null){const j=+t.dataset.v;if(Number.isInteger(j)&&j>=0&&j<n){ui.view=j;draw()}return}
      if(!ui.mode)return;
      if(t.dataset.d!=null&&ui.dg.length<3&&!ui.dg.includes(t.dataset.d))ui.dg+=t.dataset.d;
      else if(t.classList.contains('vault-bk'))ui.dg=ui.dg.slice(0,-1);
      else return;
      drawIn()};
    const input=mode=>ctx.input(res=>{ui.mode=mode;ui.dg='';
      if(mode==='try'&&(ui.view===me||S.P[ui.view].open)){const ts=vaTargets(S,me);ui.view=ts.includes(M.aim)?M.aim:ts[0]}
      ctx.bar.innerHTML=mode==='set'?'<button class="btn ghost">아무거나</button><button class="btn">이 번호로 잠그기</button>':'<button class="btn">넣어 보기</button>';
      const bs=ctx.bar.querySelectorAll('.btn');
      if(mode==='set')bs[0].onclick=()=>{ui.dg=shuffle([...'0123456789'],Math.random).slice(0,3).join('');drawIn()};
      bs[bs.length-1].onclick=()=>{if(ui.dg.length===3&&(mode==='set'||(ui.view!==me&&!S.P[ui.view].open))){const v={g:ui.dg,t:ui.view};ui.mode=null;ui.dg='';ctx.bar.innerHTML='';res(v)}};
      draw()});
    // 1) 내 금고 번호 정하기
    ctx.card({kick:'GAME 07',big:'비밀 금고',sm:`숫자 3개 · 참가자 ${n}명 · 칩 ${VA_START}개로 시작`});
    draw();
    await ctx.wait(1900);
    ctx.pill('번호 정하기');ctx.say(null,'먼저 자기 금고 번호를 정하십시오. 숫자 3개, 같은 숫자는 쓸 수 없습니다.');
    ctx.picked(null);
    // 번호는 숨긴 값(hide): 정한 사람과 방장 기기만 안다(친구 기기의 남의 금고는 code -1). 내 것부터, 봇은 방장 기기가
    M.code=VA_CODES.indexOf(await ctx.act(M.id,'c',ctx.auto?()=>VA_CODES[M.code]:async()=>{ctx.hint('금고 번호를 정하세요. 숫자 3개, 같은 숫자는 두 번 못 써요.');const r=await input('set');ctx.hint('');return vaOk(r.g)?r.g:VA_CODES[M.code]},{hide:true,ok:vaOk}));
    // 다들 몰래 번호를 정하는 모습: 나부터 ✓, 봇은 한 명씩(생각 시간은 f를 부를 때 먼저 뽑아 혼자 할 때 무작위 순서가 예전과 같음)
    ctx.picked('me');let ch=Promise.resolve();
    await Promise.all(S.P.filter(p=>!p.me).map(p=>ctx.act(p.id,'c',()=>{const ms=600+ctx.R()*400;return ch=ch.then(()=>ctx.think(p.id,ms)).then(()=>VA_CODES[p.code])},{hide:true,ok:vaOk})
      .then(v=>{p.code=v==null?-1:VA_CODES.indexOf(v);if(v!=null)ctx.picked(p.id)})));
    S.first=S.turn=await ctx.act(null,'fs',()=>S.first,{ok:v=>Number.isInteger(v)&&v>=0&&v<n});
    ctx.picked(null);draw();await line(null,`모든 금고가 잠겼습니다. ${whose(me)} 번호는 ${VA_CODES[M.code]}, 혼자만 볼 수 있습니다.`);
    // 2) 차례대로 남의 금고에 번호 넣기
    let first=true;
    while(!vaOver(S)){
      const i=S.turn,p=S.P[i];ctx.pill(`${S.round}/${VA_ROUNDS} 바퀴`);
      // 차례인 자리가 [노릴 금고, 번호 칸]을 정한다(봇은 방장 기기). 남이 보낸 값은 노릴 수 있는 금고·번호 범위 검사
      const x=S.round+'n'+i;if(i!==me)drawVs();
      const[t,g]=await ctx.act(p.id,'t'+x,i===me?async()=>{
          if(ctx.auto){await ctx.wait(100);const t=vaAim(S,me);return[t,vaGuess(S,me,t)]}
          ctx.say(null,first?`${call(me)} 차례입니다. 노릴 금고를 누르고 숫자 3개를 넣으십시오.`:`${call(me)} 차례입니다.`);
          ctx.hint('금고와 번호를 고르세요. 남이 넣은 번호와 힌트도 단서예요. 후보가 적은 금고일수록 열기 쉬워요.');
          const r=await input('try');ctx.hint('');first=false;return[r.t,VA_CODES.indexOf(r.g)]}
        :async()=>{await ctx.think(p.id);const t=vaAim(S,i);return[t,vaGuess(S,i,t)]}, // 봇 생각 0.7~2초
        {ok:v=>Array.isArray(v)&&v.length===2&&vaTargets(S,i).includes(v[0])&&Number.isInteger(v[1])&&v[1]>=0&&v[1]<VN});
      if(i===me)M.aim=t;
      // 힌트는 그 금고 주인이 안다: 주인 기기(봇이면 방장)가 정해 공개. 남은 후보로 나올 수 있는 힌트인지(번호를 알면 그대로인지) 검사
      const hv=await ctx.act(S.P[t].id,'k'+x,()=>vaH(S.P[t].code,g),{quiet:true,ok:v=>S.P[t].code>=0?v===vaH(S.P[t].code,g):S.P[t].cand.some(c=>vaH(c,g)===v)});
      ui.view=t;
      const r=vaTry(S,i,t,g,hv);draw();
      // 한 차례 대사는 3줄까지: (봇 혼잣말) + 결과, 열리면 결과 + 연 사람 + 털린 사람. 남의 사람 자리(온라인)는 봇 대사 없음
      const bot=k=>S.P[k].type!=='human';
      if(!r.open&&i!==me&&bot(i)&&Math.random()<.3)await line(p.id,TRYL[p.type]||'…');
      await line(null,`${ga(i)} ${whose(t)} 금고에 ${VA_CODES[g]} → ${r.open?`●●● 열렸습니다! 칩 ${VA_TAKE}개를 가져갑니다.`:r.s+r.b?'●'.repeat(r.s)+'○'.repeat(r.b):'하나도 없습니다.'}`);
      if(r.open)ctx.flash('금고 열림',i===me?'good':t===me?'bad':'',`${whose(t)} 금고 · ${call(i)} 칩 ${VA_TAKE}개 획득`);
      if(r.open){if(bot(i))await line(p.id,i===me?'열었다!':CRK[p.type]||'열었다.');
        if(t!==me&&bot(t))await line(S.P[t].id,LOST[S.P[t].type]||'…');}
      vaNext(S);
    }
    vaEnd(S);
    // 판 끝: 안 열린 금고 번호 공개(심판 값) — 모르던 번호는 남은 후보 안에 있어야 함
    const cs=await ctx.act(null,'end',()=>S.P.map(p=>p.code),{ok:v=>Array.isArray(v)&&v.length===n&&v.every((c,j)=>S.P[j].code>=0?c===S.P[j].code:S.P[j].cand.includes(c))});
    cs.forEach((c,j)=>S.P[j].code=c);draw();
    const kept=S.P.map((p,j)=>j).filter(j=>!S.P[j].open),got=kept.filter(j=>S.P[j].cracks);
    await line(null,!kept.length?'모든 금고가 열렸습니다.':`끝까지 버틴 금고: ${kept.map(call).join(', ')}. `+(got.length?`${got.map(call).join(', ')}에게 칩 ${VA_KEEP}개를 더 드립니다.`:'남의 금고를 연 적이 없어 보너스는 없습니다.'));
    if(ctx.auto)await ctx.wait(1200);
    else await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()});
    ctx.bar.innerHTML='';
    // 판 기록: 금고마다 번호(끝까지 안 열린 건 판 중엔 비밀)·연 사람·시도 수·마지막 남은 후보 수
    const RN=j=>S.P[j].me?'나':nm(j);
    const review=S.P.map((v,j)=>`${RN(j)} 금고 ${VA_CODES[v.code]} · ${v.open?`${v.open}바퀴에 열림(${RN(v.by)})`:'버팀'} · 시도 ${v.tries.length}번`+(v.open?'':` · 후보 ${v.cand.length}개`));
    // 끝 순위(동점은 무작위)는 심판 값으로 — 온라인 기기마다 같게. 남이 보낸 순서는 칩·연 금고 순서가 맞는지 검사
    const cmp=(a,b)=>b.chips-a.chips||b.cracks-a.cracks,ix=await ctx.act(null,'rk',()=>vaRank(S).map(id=>S.P.findIndex(p=>p.id===id)),
      {ok:v=>Array.isArray(v)&&v.length===n&&new Set(v).size===n&&v.every((i,j)=>Number.isInteger(i)&&i>=0&&i<n&&(!j||cmp(S.P[v[j-1]],S.P[i])<=0))});
    ctx.done({order:ix.map(i=>S.P[i].id),tie:vaTie(S,ix.map(i=>S.P[i].id)),score:Object.fromEntries(S.P.map(p=>[p.id,p.chips])),unit:'칩',review,
      mine:[['칩',M.chips],['연 금고',M.cracks+'개'],['내 금고',M.open?'열림':'버팀'],['넣어 본 번호',S.P.reduce((a,v)=>a+v.tries.filter(x=>x.by===me).length,0)+'번']]});
  }
});
})();

;// ── games/dice.js
(()=>{
// CORE START — 주사위 거짓말 규칙(전통 라이어스 다이스, sim/dice.test.js가 이 구간을 읽는다)
// 1은 만능(어느 눈으로도 셈), 선언은 2~6 눈만. 올리기 = 개수를 늘리거나, 같은 개수에 더 큰 눈. 의심에 진 사람이 주사위 1개를 잃는다.
const DI_DICE=3;
function diNew(R,players){return{R,start:0,bid:null,by:-1,out:[],rounds:0,P:players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,n:DI_DICE,d:[]}))}}
const diAlive=S=>S.P.filter(p=>p.n>0);
const diTotal=S=>S.P.reduce((a,p)=>a+p.n,0);
const diNext=(S,i)=>{let j=i;do{j=(j+1)%S.P.length}while(S.P[j].n===0);return j};
function diRoll(S,R=S.R){for(const p of S.P)p.d=Array.from({length:p.n},()=>1+Math.floor(R()*6)).sort((a,b)=>a-b);S.bid=null;S.by=-1;S.turn=S.start;S.rounds++;S.rb=[]}
const diHas=(d,f)=>d.filter(x=>x===f||x===1).length;
const diCount=(S,f)=>S.P.reduce((a,p)=>a+diHas(p.d,f),0);
const diLegal=(S,q,f)=>Number.isInteger(q)&&Number.isInteger(f)&&f>=2&&f<=6&&q>=1&&q<=diTotal(S)&&(!S.bid||q>S.bid.q||(q===S.bid.q&&f>S.bid.f));
// 모르는 주사위 u개 중 need개 이상이 (그 눈 또는 1)일 확률
function diProb(u,need){if(need<=0)return 1;if(need>u)return 0;let s=0,c=1;for(let k=0;k<=u;k++){if(k>=need)s+=c*Math.pow(1/3,k)*Math.pow(2/3,u-k);c=c*(u-k)/(k+1)}return s}
// 이번 라운드에 눈 f를 처음 꺼낸 사람이 남이면(허세 성격은 빼고) 그 사람이 f를 하나쯤 가졌다고 읽는다(대화창에 다 보이는 정보). 따라 부른 사람은 세지 않는다
// 공개 때 자기가 꺼낸 눈이 하나도 없던 사람(fib)은 기억해 두고 믿지 않는다
const diSeen=(S,p,f)=>{const x=(S.rb||[]).find(x=>x.f===f);return x&&S.P[x.i].id!==p.id&&S.P[x.i].type!=='bluff'&&!S.P[x.i].fib?1:0};
// 봇: 지금 선언이 맞을 확률이 성격별 기준보다 낮으면 의심, 아니면 가장 그럴듯한 올리기
// 남의 선언까지 읽는 성격(나머지는 자기 주사위만 본다). 2026-12-07: 겁쟁이는 남 말을 잘 믿어 읽고, 여우는 남 말을 안 믿어 안 읽는다
const DI_READ={calc:1,loyal:1,coward:1};
// 2026-12-07: 짠돌이 .5→.38(가장 신중, 확실히 틀려 보일 때만 의심), 겁쟁이 .55→.6(빨리 의심하되 남 말을 읽음).
// 예전엔 둘 다 남 말을 안 읽고 반반 근처 선언까지 의심해 자주 져서, 봇 셈을 흉내 낸 사람이 노아 셋 판 51%·코코 셋 판 60%였다
const DI_T={greedy:.3,safe:.38,calc:.42,bluff:.32,loyal:.45,fox:.4,coward:.6};
function diBot(S,p){
  const R=S.R,T=diTotal(S),U=T-p.n,b=S.bid,P=(q,f)=>{const m=DI_READ[p.type]?Math.min(diSeen(S,p,f),U):0;return diProb(U-m,q-diHas(p.d,f)-m)};
  if(b){const pt=P(b.q,b.f);if(pt<(DI_T[p.type]||.42)+(R()-.5)*.12)return{call:true}}
  const c=[];
  for(let f=2;f<=6;f++){const exp=diHas(p.d,f)+U/3,lo=b?(f>b.f?b.q:b.q+1):Math.max(1,Math.floor(exp*.6));
    for(let q=lo;q<=Math.min(T,lo+2);q++){let u=P(q,f)-.06*(q-lo)+(R()-.5)*.15;
      if(p.type==='greedy')u+=.05*(q-lo);
      if(p.type==='bluff'&&R()<.3)u+=diHas(p.d,f)?0:.25;              // 없는 눈으로 큰소리
      if(p.type==='coward'&&q>lo)u-=.1;
      c.push({q,f,u,pt:P(q,f)})}}
  if(!c.length)return{call:true};
  c.sort((a,b)=>b.u-a.u);
  if(b&&c[0].pt<.2&&R()<.8)return{call:true};
  return{q:c[0].q,f:c[0].f};
}
// 틀린 선언은 가장 작은 올리기로, 첫 선언 전 의심은 1개 선언으로(그 사람 주사위로 — 온라인은 정한 기기가 보내기 전에) 바꾼다
function diFix(S,act){
  const p=S.P[S.turn],b=S.bid;let a=act||{};
  if(!a.call&&!diLegal(S,a.q,a.f))a=!b?{call:true}:diLegal(S,b.q+1,b.f)?{q:b.q+1,f:b.f}:{call:true};
  if(a.call&&!b)a={q:1,f:p.d.find(x=>x>1)||2};
  return a;
}
// 한 수: act={call:true} 또는 {q,f}(diFix로 고침). 의심이면 라운드가 끝난다
function diAct(S,act){
  const i=S.turn,p=S.P[i],b=S.bid,a=diFix(S,act);
  if(!a.call){S.bid={q:a.q,f:a.f};S.by=i;S.turn=diNext(S,i);(S.rb=S.rb||[]).push({i,f:a.f});return{type:'bid',id:p.id,q:a.q,f:a.f}}
  const cnt=diCount(S,b.f),ok=cnt>=b.q,li=ok?i:S.by,loser=S.P[li];
  for(let f=2;f<=6;f++){const x=(S.rb||[]).find(x=>x.f===f);if(x&&!diHas(S.P[x.i].d,f))S.P[x.i].fib=(S.P[x.i].fib||0)+1}
  (S.log=S.log||[]).push({r:S.rounds,bid:b,by:S.P[S.by].id,id:p.id,cnt,loser:loser.id,dice:S.P.filter(x=>x.d.length&&x.n).map(x=>({id:x.id,d:x.d.slice()}))});
  loser.n--;const out=loser.n===0;if(out)S.out.push(loser.id);
  S.start=out?diNext(S,li):li;
  return{type:'call',id:p.id,by:S.P[S.by].id,bid:b,cnt,ok,loser:loser.id,out,dice:S.P.map(x=>({id:x.id,d:x.d.slice()}))};
}
const diOver=S=>diAlive(S).length<=1;
function diRank(S){return[...diAlive(S).map(p=>p.id),...S.out.slice().reverse()]}
// 봇끼리(또는 나 포함) 끝까지: pick(S,p)가 있으면 그 사람 수는 pick으로
function diFinish(S,pick){let g=0;while(!diOver(S)&&g++<5000){diRoll(S);let r;do{const p=S.P[S.turn];r=diAct(S,pick&&p.me?pick(S,p):diBot(S,p))}while(r.type!=='call')}}
// 판 기록(12-08): 라운드마다 마지막 선언·의심·실제 개수 + 모두의 주사위(판 도중엔 공개 순간에만 보임). nm(id)=부를 이름
// 내가 탈락한 뒤 봇끼리 이어 간 라운드는 한 줄로 줄이고, 40줄이 넘으면 앞 라운드부터 줄인다
function diReview(S,nm){
  const L=[],J=f=>f===3||f===6?'이':'가',lg=S.log||[],mine=lg.filter(x=>x.dice.some(d=>d.id==='me')),rest=lg.length-mine.length;
  for(const x of(mine.length?mine:lg)){L.push(`${x.r}R ${nm(x.by)} "${x.bid.f}${J(x.bid.f)} ${x.bid.q}개" → ${nm(x.id)} 의심 · 실제 ${x.cnt}개 · ${nm(x.loser)} −1`);
    L.push(' '+x.dice.map(d=>nm(d.id)+' '+d.d.join('')).join(' '))}
  if(mine.length&&rest)L.push(`이후 봇끼리 ${rest}라운드 · 1위 ${nm(diRank(S)[0])}`);
  return L.length>40?[`(앞 ${L.length-39}줄 생략)`,...L.slice(-39)]:L;
}
const EXPORT={DI_DICE,diReview,diNew,diAlive,diTotal,diRoll,diHas,diCount,diLegal,diProb,diSeen,diBot,diFix,diAct,diOver,diRank,diFinish};
// CORE END

const FN={2:'2가',3:'3이',4:'4가',5:'5가',6:'6이'},FW={2:'2와',3:'3과',4:'4와',5:'5와',6:'6과'};
const PIP={1:[[12,12]],2:[[7,7],[17,17]],3:[[7,7],[12,12],[17,17]],4:[[7,7],[17,7],[7,17],[17,17]],5:[[7,7],[17,7],[12,12],[7,17],[17,17]],6:[[7,6],[17,6],[7,12],[17,12],[7,18],[17,18]]};
const DIE=(v,cls='')=>`<svg class="dice-d${v===1?' dice-one':''}${cls}" viewBox="0 0 24 24" role="img" aria-label="${v||'숨김'}"><rect x="1.5" y="1.5" width="21" height="21" rx="5"/>${v?(PIP[v]).map(([x,y])=>`<circle cx="${x}" cy="${y}" r="2.2"/>`).join(''):'<text x="12" y="16.5">?</text>'}</svg>`;
const BIDTXT=b=>`${FN[b.f]} ${b.q}개 이상`;
const LINES={greedy:['크게 간다.','올려, 올려!'],safe:['이 정도는 확실해요.','무리 안 해요.'],calc:['확률상 아직 괜찮습니다.','평균만큼만 부릅니다.'],
  bluff:['내 컵 안은 그 눈 천지야.','믿어 봐, 진짜야.'],loyal:['제 주사위만큼만요.','정직하게 올릴게요.'],fox:['다음 사람이 곤란하겠네.','슬쩍 하나만.'],coward:['저, 저는 하나만요…','의심만 안 받으면 돼요.']};

LS.register({
  id:'dice',title:'주사위 거짓말',cat:'main',players:8,range:[3,8],
  sim(R,players){const S=diNew(R,players);diFinish(S);return{order:diRank(S),score:{}}},
  desc:'숨긴 주사위로 선언을 올리거나 의심하는 전통 놀이.',
  goal:"주사위를 끝까지 지키기",core:["모두 주사위를 숨기고 내 것만 봐요. 1은 아무 눈으로나 세요.","차례대로 \"4가 5개 이상\"처럼 모두의 주사위를 두고 말을 올려요.","못 믿겠으면 의심! 틀린 쪽이 주사위 1개를 잃어요."],
  rules:`<ol><li>전통 놀이 <b>라이어스 다이스</b>예요. 모두 주사위 ${DI_DICE}개를 컵 안에서 굴리고 <b>내 것만</b> 봐요.</li>
<li>차례대로 "<b>4가 5개 이상</b>"처럼 <b>모든 사람의 주사위</b>를 두고 선언해요. 눈은 2~6만 말해요.</li>
<li><b>1은 만능</b>이에요. 어느 눈으로도 세요.</li>
<li>다음 사람은 <b>올리거나</b>(개수를 늘리거나, 같은 개수에 더 큰 눈) <b>의심</b>해요.</li>
<li>의심하면 모두 공개해요. 선언이 맞으면 의심한 사람이, 틀리면 선언한 사람이 <b>주사위 1개를 잃어요</b>. 진 사람부터 다음 라운드.</li>
<li>주사위를 다 잃으면 탈락. 마지막까지 남은 사람이 1위, 나머지는 늦게 탈락한 순서예요.</li></ol>`,
  intro:{kick:'GAME 08',slides:[
    {art:`<div class="tcard"><div class="kick">GAME 08</div><div class="tt serif">주사위 거짓말</div><div class="ts">MAIN GAME · 참가자 8인</div><div class="ln2"></div></div>`,line:'여덟 번째 게임은 전통 놀이, 라이어스 다이스입니다.'},
    {art:`<div class="dice-ill"><div class="dice-row big">${[3,1,5].map(v=>DIE(v)).join('')}</div><div class="tlb">내 컵 안 · 나만 봅니다</div><div class="dice-row">${['gold','fox','salt'].map(id=>`<div>${mono(BOTS.find(b=>b.id===id))}<div class="dice-row sm">${DIE(0)+DIE(0)+DIE(0)}</div></div>`).join('')}</div></div>`,
     line:`모두 주사위 ${DI_DICE}개를 컵 안에서 굴립니다. 자기 주사위만 볼 수 있습니다.`},
    {art:`<div class="bub">${mono(BOTS.find(b=>b.id==='puff'),1)}<b style="color:${BOTS.find(b=>b.id==='puff').c}">조커</b><span>${DIE(4,' dice-in')} 4가 5개 이상!</span></div>`,
     line:'차례대로 모든 사람의 주사위를 두고 선언합니다. 이 판 전체에 4가 다섯 개 이상 있다는 뜻입니다.',memo:'1은 만능입니다. 어느 눈으로도 셉니다.'},
    {art:`<div class="tlw"><div class="tl"><span>4가 5개</span>›<span>4가 6개</span></div><div class="tl"><span>4가 5개</span>›<span>6이 5개</span></div><div class="tlb">개수를 늘리거나, 같은 개수에 더 큰 눈</div></div>`,
     line:'다음 사람은 선언을 올리거나, 거짓말이라고 의심합니다.'},
    {art:`<div class="dice-ill"><div class="dice-row big">${[4,1,2,4,6,1].map(v=>DIE(v,v===4||v===1?' dice-hit':' dice-dim')).join('')}</div><div class="tlb">선언 "4가 5개 이상" · 4와 1은 네 개 → 틀림</div></div>`,
     line:'의심하면 모두 공개합니다. 틀린 쪽이 주사위 하나를 잃습니다.',memo:'선언이 맞으면 의심한 사람이, 틀리면 선언한 사람이 잃습니다. 모두 잃으면 탈락입니다.'},
    {art:`<div class="tlw"><div class="castrow">${CAST.map(p=>mono(p)).join('')}</div><div class="kick">PLAYERS 8</div></div>`,
     line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.dice-d{width:26px;height:26px;flex:none;display:block}
.dice-d rect{fill:#efe4c8;stroke:none}.dice-d circle{fill:#1a140a}
.dice-d.dice-one rect{fill:var(--gold2)}.dice-d.dice-one circle{fill:var(--crim)}
.dice-d text{font-size:13px;font-weight:900;fill:#b9a0f5;text-anchor:middle}
.dice-d:not(.dice-one):has(text) rect,.dice-d[aria-label="숨김"] rect{fill:#24232c;stroke:rgba(185,160,245,.35);stroke-width:1}
.dice-d.dice-hit rect{fill:var(--grn)}.dice-d.dice-dim{opacity:.35}
.dice-row{display:flex;gap:6px;justify-content:center;align-items:center}
.dice-row.big .dice-d{width:44px;height:44px}
.dice-row.sm{gap:3px;margin-top:6px}.dice-row.sm .dice-d{width:16px;height:16px}
.dice-row>div{display:grid;justify-items:center}
.dice-ill{display:grid;gap:14px;justify-items:center}
.dice-in{width:20px;height:20px;display:inline-block;vertical-align:-4px}
.dice-top{display:flex;gap:8px;align-items:stretch;margin-bottom:8px}
.dice-bid,.dice-mine{border:1px solid var(--line);border-radius:12px;background:linear-gradient(180deg,#16161c,#0e0e12);padding:6px 8px;min-width:0}
.dice-bid{flex:1;display:flex;align-items:center;gap:8px;overflow:hidden}.dice-bid>div{flex:1;min-width:0}
.dice-bid .dice-d{width:32px;height:32px}
.dice-bid b{display:block;font-size:17px;font-weight:900;color:var(--gold2);line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dice-bid small{display:block;font-size:11px;color:var(--mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dice-mine{flex:none;text-align:center}
.dice-mine small{display:block;font-size:11px;color:var(--mu);margin-bottom:3px}
.dice-mine .dice-row{gap:4px}
.dice-ps{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:8px}
.dice-p{border:1px solid rgba(255,255,255,.07);border-radius:10px;padding:5px 3px;text-align:center;background:rgba(255,255,255,.02);position:relative;min-height:62px}
.dice-p .mono{margin:0 auto 1px}
.dice-p .nm{font-size:11.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dice-p .dice-row{gap:2px;margin-top:2px;min-height:14px}.dice-p .dice-row .dice-d{width:13px;height:13px}
.dice-p.dice-turn{border-color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.25)}
.dice-p.dice-me{border-color:rgba(236,210,154,.35)}
.dice-p.dice-out{opacity:.35}
.dice-p.dice-lose{border-color:var(--crim);background:rgba(210,58,72,.14)}
.dice-p .dice-tag{position:absolute;top:-8px;right:2px;font-size:11px;font-weight:900;background:#3a3830;color:var(--gold2);border-radius:6px;padding:1px 4px;line-height:14px;white-space:nowrap;display:flex;align-items:center;gap:1px}
.dice-p .dice-tag .dice-d{width:12px;height:12px}
.dice-pick{display:grid;gap:6px;margin-top:8px}
.dice-q{display:flex;align-items:center;justify-content:center;gap:12px}
.dice-q button{width:44px;height:44px;border-radius:50%;border:1px solid var(--line);background:#15151a;color:var(--gold2);font-size:22px;font-weight:800}
.dice-q button:disabled{opacity:.3}
.dice-q b{font-size:26px;font-weight:900;color:var(--gold2);min-width:66px;text-align:center}
.dice-q small{display:block;font-size:11px;color:var(--mu);font-weight:600;text-align:center}
.dice-f{display:flex;gap:6px;justify-content:center}
.dice-f button{flex:1;max-width:54px;height:44px;border:1px solid var(--line);border-radius:10px;background:#15151a;display:grid;place-items:center}
.dice-f button[aria-pressed="true"]{border-color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.3)}
.dice-f .dice-d{width:28px;height:28px}
.dice-pr{font-size:11.5px;color:var(--mu);text-align:center}
@media (max-height:740px){.dice-top{margin-bottom:6px}.dice-ps{gap:5px;margin-bottom:6px}.dice-pick{gap:5px;margin-top:6px}.dice-q button{width:40px;height:40px}.dice-f button{height:40px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    const S=diNew(ctx.R,ctx.players),me=S.P.find(p=>p.me),info=id=>ctx.players.find(p=>p.id===id);
    // 온라인: 주사위는 숨긴 무작위(방장 기기만 DR, 혼자면 ctx.R) → 각자 자기 것만 see로 받고 남의 것은 null(모름). 의심하면 심판 값으로 모두 공개
    const DR=await ctx.hs('dl'),ix=id=>S.P.findIndex(p=>p.id===id),hu=id=>!!id&&(S.P[ix(id)]||{}).type==='human';
    const st={bids:0,calls:0,good:0,rounds:0};
    ctx.body.innerHTML=`<div class="dice-top"><div class="dice-bid"></div><div class="dice-mine"><small>내 주사위</small><div class="dice-row"></div></div></div><div class="dice-ps"></div>`;
    ctx.body.appendChild(ctx.talk);
    const pick=document.createElement('div');pick.className='dice-pick';ctx.body.appendChild(pick);
    const $b=s=>ctx.body.querySelector(s),bidEl=$b('.dice-bid'),mine=$b('.dice-mine .dice-row'),ps=$b('.dice-ps');
    let lastBy={};
    const drawBid=()=>{const T=diTotal(S);bidEl.innerHTML=S.bid?`${DIE(S.bid.f)}<div><b>${S.bid.q}개 이상</b><small>${esc(info(S.P[S.by].id).name)} · 전체 ${T}개</small></div>`:`<div><b>첫 선언 차례</b><small>전체 주사위 ${T}개 · 1은 만능</small></div>`};
    const drawMine=(rev)=>{mine.innerHTML=me.n>0||rev?me.d.map(v=>DIE(v,rev&&S.bid?(v===rev||v===1?' dice-hit':' dice-dim'):'')).join(''):'<span class="mu" style="font-size:12px">탈락</span>'};
    const drawPs=(o={})=>{ps.innerHTML=S.P.map((p,i)=>{const q=info(p.id),out=p.n===0&&o.lose!==p.id;
      let cls='dice-p'+(p.me?' dice-me':'')+(out?' dice-out':'')+(o.turn===i?' dice-turn':'')+(o.lose===p.id?' dice-lose':'');
      const dice=o.reveal?(o.reveal.find(x=>x.id===p.id).d).map(v=>DIE(v,v===o.f||v===1?' dice-hit':' dice-dim')).join(''):Array.from({length:p.n},()=>DIE(0)).join('');
      return`<div class="${cls}">${lastBy[p.id]&&!o.reveal?`<span class="dice-tag">${lastBy[p.id]}</span>`:''}${mono(q,1)}<div class="nm">${esc(q.name)}</div><div class="dice-row">${out?'<span class="mu" style="font-size:11px">탈락</span>':dice}</div></div>`}).join('')};
    const NM=id=>{const n=info(id).name;return id==='me'&&n==='나'?'당신':n}; // 내 이름은 닉네임(없으면 '당신')
    // 말 한 줄은 읽을 틈(0.9초 + 글자당 0.04초)을 남기고, 다음 봇은 그 틈과 생각 시간(0.7~1.7초) 중 긴 쪽만큼 생각한다(얼굴 불 + 'OO이 생각 중…')
    let read=0;const say=(id,t)=>{const h=hu(id);ctx.say(h?null:id,h?`${info(id).name}: ${t}`:t);read=900+40*t.length}, // 온라인 사람 자리 말은 딜러 줄로
      think=id=>{const w=Math.max(read,700+Math.floor(ctx.R()*1000));read=0;return id?ctx.think(id,w):ctx.wait(w)},line=(id,t)=>{say(id,t);return think()};
    ctx.card({kick:'GAME 08',big:'주사위 거짓말',sm:`주사위 ${DI_DICE}개씩 · 1은 만능 · 마지막 한 명까지`});
    await ctx.wait(1900);
    S.start=S.P.some(p=>p.type==='human')?0:S.P.indexOf(me); // 온라인은 모든 기기가 같게 자리 0(방장)부터
    let mv=0,fin=null,watch=false;
    while(!diOver(S)){
      if(me.n===0&&!S.P.some(p=>p.type==='human'&&p.n>0)){
        say(null,'주사위를 모두 잃으셨습니다. 남은 승부는 빠르게 진행합니다.');
        if(!ctx.auto)await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()});
        ctx.bar.innerHTML='';
        // 남은 봇끼리는 심판 기기만 끝까지 굴리고 순위(자리 번호)를 받는다. 이미 탈락한 자리는 늦게 탈락한 순서로 끝에
        const tail=S.out.slice().reverse().map(ix);
        fin=await ctx.act(null,'fin',()=>{diFinish(S);return diRank(S).map(ix)},{ok:v=>Array.isArray(v)&&v.length===S.P.length&&new Set(v).size===v.length&&v.every(i=>Number.isInteger(i)&&i>=0&&i<S.P.length)&&tail.every((i,j)=>v[v.length-tail.length+j]===i)});
        break;
      }
      if(me.n===0&&!watch){watch=true;say(null,'주사위를 모두 잃으셨습니다. 남은 사람들의 승부를 지켜봅니다.')} // 온라인: 다른 사람이 아직 남음
      diRoll(S,DR||(()=>0));lastBy={};st.rounds++;
      for(const[i,p]of S.P.entries())if(p.n)p.d=await ctx.act(null,'h'+i+'r'+S.rounds,()=>p.d,{hide:true,see:p.id,ok:v=>Array.isArray(v)&&v.length===p.n&&v.every(x=>Number.isInteger(x)&&x>=1&&x<=6)});
      ctx.pill(`${diAlive(S).length}명 · 주사위 ${diTotal(S)}개`);
      drawBid();drawMine();drawPs({turn:S.turn});
      say(null,`${S.rounds}라운드입니다. ${jo(NM(S.P[S.turn].id),'이','가')} 먼저 선언합니다.`);
      let r;
      do{
        const i=S.turn,p=S.P[i];drawPs({turn:i});
        // 한 수 = [개수, 눈], 의심은 [0,0]. 정한 기기에서 diFix로 고쳐 보낸다(첫 선언 전 의심은 그 사람 주사위가 필요)
        const enc=a=>{a=diFix(S,a);return a.call?[0,0]:[a.q,a.f]};
        const v=await ctx.act(p.id,'m'+(++mv),p.me&&!ctx.auto?()=>ctx.input(res=>{
            const T=diTotal(S),b=S.bid,bestF=(()=>{let f=2,k=-1;for(let x=2;x<=6;x++){const h=diHas(me.d,x);if(h>k||(h===k&&b&&x>b.f)){k=h;f=x}}return f})();
            let f=bestF,q=b?(f>b.f?b.q:b.q+1):Math.max(1,Math.round(diHas(me.d,f)+(T-me.n)/3*.6)); // 첫 선언 제안: 내 것 + 남의 평균의 60%
            if(q>T){q=b.q;f=Math.min(6,b.f+1)}
            const draw=()=>{const ok=diLegal(S,q,f),pt=diProb(T-me.n,q-diHas(me.d,f));
              pick.innerHTML=`<div class="dice-q"><button data-d="-1" aria-label="1개 줄이기" ${q<=1?'disabled':''}>−</button><div><b>${q}개</b><small>이상</small></div><button data-d="1" aria-label="1개 늘리기" ${q>=T?'disabled':''}>+</button></div>
                <div class="dice-f">${[2,3,4,5,6].map(x=>`<button data-f="${x}" aria-pressed="${x===f}" aria-label="눈 ${x}">${DIE(x)}</button>`).join('')}</div>
                <div class="dice-pr">${ok?`${b?'':'모두의 주사위를 합쳐 세요 · '}내 주사위로 보면 맞을 확률 약 ${Math.round(pt*100)}%`:'지금 선언보다 높게 올려야 해요'}</div>`;
              ctx.bar.innerHTML=`<button class="btn ghost" ${b?'':'disabled'}>의심!</button><button class="btn" ${ok?'':'disabled'}>${FN[f]} ${q}개</button>`;
              const [cb,bb]=ctx.bar.children;cb.onclick=()=>res({call:true});bb.onclick=()=>res({q,f})};
            pick.onclick=e=>{const t=e.target.closest('button');if(!t||t.disabled)return;
              if(t.dataset.d)q=Math.max(1,Math.min(T,q+(+t.dataset.d)));else if(t.dataset.f)f=+t.dataset.f;draw()};
            draw();ctx.hint(b?`올릴지 의심할지 고르세요. 지금 선언은 ${BIDTXT(b)}.`:'첫 선언을 고르세요. 모두의 주사위를 두고 말해요.');
          }).then(enc):async()=>{if(p.me)await ctx.wait(150);else await think(p.id);return enc(diBot(S,p.type==='human'?{...p,type:'calc'}:p))},
          {ok:v=>Array.isArray(v)&&v.length===2&&(v[0]===0&&v[1]===0?!!S.bid:diLegal(S,v[0],v[1]))});
        if(p.me){pick.innerHTML='';ctx.bar.innerHTML='';ctx.hint('')}
        const act=v[0]?{q:v[0],f:v[1]}:{call:true};
        // 의심: 모두의 주사위를 심판 값으로 공개(자리마다 눈을 이은 글, 아는 주사위는 같은지 확인)
        if(act.call){const ds=await ctx.act(null,'v'+S.rounds,()=>S.P.map(x=>x.d.join('')),
          {ok:v=>Array.isArray(v)&&v.length===S.P.length&&v.every((t,j)=>typeof t==='string'&&t.length===S.P[j].n&&/^[1-6]*$/.test(t)&&(!S.P[j].d||t===S.P[j].d.join('')))});
          S.P.forEach((x,j)=>x.d=[...ds[j]].map(Number))}
        r=diAct(S,act);
        if(r.type==='bid'){lastBy[r.id]=`${DIE(r.f)}×${r.q}`;if(p.me)st.bids++;
          const fl=!p.me&&p.type!=='human'&&TK(1,S.rounds,r.q,r.f)()<.25?' '+(LINES[p.type]||['…'])[Math.floor(TK(2,S.rounds,r.q,r.f)()*2)]:'';
          say(r.id,`${FN[r.f]} ${r.q}개 이상!${fl}`);drawBid()}
      }while(r.type!=='call');
      // 의심 → 공개
      const caller=info(r.id),bidder=info(r.by),loser=info(r.loser);
      if(r.id==='me'){st.calls++;if(!r.ok)st.good++}
      drawPs({turn:S.P.findIndex(p=>p.id===r.id)});
      await line(r.id,r.id==='me'?'의심합니다!':TK(3,S.rounds)()<.5?(['safe','loyal','calc','coward'].includes(caller.type)?'거짓말이죠?':'거짓말이지?'):'의심!');
      drawPs({reveal:r.dice,f:r.bid.f,lose:r.loser});drawMine(r.bid.f);
      if(r.out)ctx.out(r.loser);ctx.turn(null,`${NM(r.loser)} 주사위 −1`);
      // 공개 순간: 큰 알림 하나 + 딜러 한 줄(센 개수 · 누가 잃는지)
      ctx.flash(r.out?'탈락':r.ok?'선언 성공':'거짓 선언',r.loser==='me'?'bad':r.id==='me'||r.by==='me'?'good':'',r.out?`${NM(r.loser)} · 주사위를 모두 잃었습니다`:`${FW[r.bid.f]} 1은 모두 ${r.cnt}개`);
      await line(null,`${FW[r.bid.f]} 1은 모두 ${r.cnt}개! `+(r.loser==='me'?'주사위를 하나 잃으셨습니다.':`${jo(loser.name,'이','가')} 주사위 하나를 잃습니다.`)+(r.out?' 탈락입니다.':''));
      if(r.out&&r.loser!=='me'&&!hu(r.loser))await line(r.loser,BYE[r.loser]||'여기까지네.');
      if(ctx.auto)await ctx.wait(150);
      else if(!diOver(S)&&me.n>0)await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">다음 라운드</button>';ctx.bar.firstChild.onclick=()=>res()});
      ctx.bar.innerHTML='';
    }
    const order=fin?fin.map(i=>S.P[i].id):diRank(S),pos=order.indexOf('me')+1;
    ctx.done({order,score:{},unit:'',mine:[['순위',pos+'위'],['버틴 라운드',st.rounds],['선언',st.bids+'번'],['의심 성공',`${st.good}/${st.calls}`]],review:diReview(S,id=>id==='me'?'나':info(id).name)});
  }
});
})();

;// ── games/dots.js
(()=>{
// CORE START — 땅 넓히기 규칙(화면과 상관없음, sim/dots.test.js가 이 구간을 읽는다)
// 전통 놀이 점과 선(dots and boxes)을 여러 명이: 차례대로 이웃한 두 점 사이에 선 하나. 네 변을 닫은 사람이 그 칸을 갖고 한 번 더 긋는다.
const DT_SIZE={2:[4,4],3:[5,4],4:[5,5],5:[6,5],6:[6,6]}; // 인원별 칸 수 [가로, 세로]
function dtNew(R,players){
  const n=players.length,[W,H]=DT_SIZE[n]||[5,5],HN=(H+1)*W,L=HN+H*(W+1);
  const hl=(r,c)=>r*W+c,vl=(r,c)=>HN+r*(W+1)+c,box=[],lb=[...Array(L)].map(()=>[]);
  for(let r=0;r<H;r++)for(let c=0;c<W;c++){const b=box.length,s=[hl(r,c),hl(r+1,c),vl(r,c),vl(r,c+1)];box.push(s);s.forEach(l=>lb[l].push(b))}
  return{R,n,W,H,HN,L,box,lb,line:Array(L).fill(-1),own:Array(W*H).fill(-1),turn:Math.floor(R()*n),moves:0,
    P:players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,boxes:0,rd:players.length===2&&R()<(DT_RD[p.type]??DT_RD.calc)}))}; // 다인원은 읽기를 안 써서 난수도 안 뽑는다
}
const dtSides=(S,b)=>S.box[b].reduce((a,l)=>a+(S.line[l]>=0),0);
const dtFree=S=>S.line.map((x,l)=>l).filter(l=>S.line[l]<0);
const dtOver=S=>S.moves>=S.L;
// 선을 긋는다. 닫힌 칸 목록을 돌려주고, 하나도 없으면 차례가 넘어간다
function dtMove(S,l){
  if(!(l>=0&&l<S.L)||S.line[l]>=0)return null;
  const i=S.turn;S.line[l]=i;S.moves++;
  const got=S.lb[l].filter(b=>dtSides(S,b)===4);
  for(const b of got){S.own[b]=i;S.P[i].boxes++}
  if(!got.length)S.turn=(S.turn+1)%S.n;
  return got;
}
const dtTakes=S=>dtFree(S).filter(l=>S.lb[l].some(b=>dtSides(S,b)===3));      // 칸을 닫는 선
const dtSafe=S=>dtFree(S).filter(l=>S.lb[l].every(b=>dtSides(S,b)<2));         // 세 번째 변을 만들지 않는 선
// l을 그은 뒤 다음 사람이 연달아 가져갈 칸 수(사슬 길이)
function dtGift(S,l){
  const line=S.line.slice(),side=b=>S.box[b].reduce((a,x)=>a+(line[x]>=0),0);
  line[l]=0;let k=0,go=true;
  while(go){go=false;for(let b=0;b<S.box.length;b++)if(side(b)===3){const x=S.box[b].find(y=>line[y]<0);line[x]=0;k+=S.lb[x].filter(c=>side(c)===4).length;go=true}}
  return k;
}
// 성격별 실력: 칸 줍기를 놓칠 확률 · 안전한 선을 못 볼 확률 · 사슬을 셀 줄 아는지
const DT_SK={calc:[0,0,1],fox:[0,.05,1],safe:[0,0,1],greedy:[0,.05,0],loyal:[0,.05,0],bluff:[.05,.2,0],coward:[.15,0,1]};
// 일대일 막판(안전한 선이 없을 때) 사슬을 끝까지 세는 판의 비율. 판마다 성격별 확률로 정한다(레오가 가장 자주, 조커가 가장 드물게).
// 12-06엔 레오·루나·노아·코코만 늘 세고 맥스·케이·조커는 전혀 안 세서, 막판을 읽는 사람이 그 셋을 8할 넘게 이겼다(2026-12-07)
const DT_RD={calc:.8,fox:.75,safe:.72,coward:.68,greedy:.65,loyal:.63,bluff:.6};
// 후보 선마다 끝까지 몇 번 둬 보고(모두 성격대로, 읽기 없이) 내 칸 − 상대 최고 칸 합이 가장 큰 선
function dtRead(S,cand,K){
  const me=S.turn;let best=cand[0],bv=-1e9;
  for(const l of cand){let s=0;
    for(let k=0;k<K;k++){const T={...S,line:S.line.slice(),own:S.own.slice(),P:S.P.map(p=>({...p})),R:rng(S.moves*131+k)};dtMove(T,l);
      while(!dtOver(T))dtMove(T,dtBot(T,T.P[T.turn].type,true));
      s+=T.P[me].boxes-Math.max(...T.P.filter((p,i)=>i!==me).map(p=>p.boxes))}
    if(s>bv){bv=s;best=l}}
  return best;
}
// plain=true면 읽기 없이(굴려 보기 안에서 쓴다)
function dtBot(S,type,plain){
  const R=S.R,[miss,blind,ch]=DT_SK[type]||DT_SK.calc,chain=ch||S.n===2,pick=a=>a[Math.floor(R()*a.length)]; // 일대일에선 모두 짧은 사슬부터 내준다(아니면 사슬 셈만 해도 8할 넘게 이겼다)
  const take=dtTakes(S),safe=dtSafe(S);
  if(!plain&&S.n===2&&!safe.length&&S.P[S.turn].rd){const g=dtFree(S).map(l=>[l,dtGift(S,l)]).sort((a,b)=>a[1]-b[1]);
    const cand=[...new Set([...take.slice(0,2),...g.slice(0,4).map(x=>x[0])])];if(cand.length>1)return dtRead(S,cand,4)}
  if(take.length&&R()>=miss)return pick(take);
  if(safe.length&&R()>=blind)return pick(safe);
  const free=dtFree(S);
  if(!chain)return pick(free);
  const g=free.map(l=>[l,dtGift(S,l)]),m=Math.min(...g.map(x=>x[1]));
  return pick(g.filter(x=>x[1]===m).map(x=>x[0])); // 가장 짧은 사슬을 내준다
}
const dtRank=S=>shuffle(S.P.slice(),S.R).sort((a,b)=>b.boxes-a.boxes).map(p=>p.id);
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const dtTie=(S,o)=>{const c=(a,b)=>b.boxes-a.boxes,P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
const EXPORT={dtTie,DT_SIZE,dtNew,dtMove,dtFree,dtOver,dtTakes,dtSafe,dtGift,dtBot,dtRank,dtSides};
// CORE END

const TAKEL={greedy:'전부 내 땅이다!',safe:'차곡차곡 모읍니다.',calc:'사슬 계산 끝.',bluff:'봐, 다 계획대로야.',loyal:'고마워요, 잘 쓸게요.',fox:'남이 깔아 준 길이네.',coward:'제, 제 땅이에요?'};
const DBOX=(sides,inner='')=>`<div class="dots-dbox">${sides.map(x=>`<span class="dots-s ${x}"></span>`).join('')}${['left:0;top:0','right:0;top:0','left:0;bottom:0','right:0;bottom:0'].map(st=>`<i class="dots-c" style="${st}"></i>`).join('')}${inner}</div>`;
const GIVEL={greedy:'으, 내주기 싫은데.',safe:'조심조심… 여기요.',calc:'계산대로입니다.',bluff:'일부러 준 거야.',loyal:'어쩔 수 없네요.',fox:'이건 미끼야.',coward:'죄송해요, 이것밖에…'};

LS.register({
  id:'dots',title:'땅 넓히기',cat:'main',players:4,range:[2,6],
  sim(R,players){const S=dtNew(R,players);while(!dtOver(S))dtMove(S,dtBot(S,S.P[S.turn].type));
    const o=dtRank(S);return{order:o,tie:dtTie(S,o),score:Object.fromEntries(S.P.map(p=>[p.id,p.boxes]))}},
  desc:'점과 선을 이어 칸을 닫으면 내 땅. 닫으면 한 번 더 그어요.',
  goal:"칸을 가장 많이 차지하기",core:["차례대로 이웃한 두 점 사이에 선을 하나 그어요.","칸의 네 번째 변을 그은 사람이 그 칸을 갖고 한 번 더 그어요.","이어진 칸은 한 사람이 줄줄이 닫을 수 있어요."],
  rules:`<ol><li>전통 놀이 <b>점과 선</b>이에요. 차례대로 이웃한 두 점 사이에 선을 하나 그어요.</li>
<li>칸의 <b>네 변</b>을 마지막으로 닫은 사람이 그 칸을 가져요.</li>
<li>칸을 닫으면 <b>한 번 더</b> 그어요. 못 닫으면 다음 사람 차례예요.</li>
<li>칸을 닫아 한 번 더 그은 선이 또 칸을 닫으면 계속 그어요. 이어진 칸은 한 사람이 줄줄이 닫을 수 있어요.</li>
<li>선이 다 그어지면 끝. 칸을 가장 많이 가진 사람이 1위예요.</li></ol>`,
  intro:{kick:'GAME 09',slides:[
    {art:`<div class="tcard"><div class="kick">GAME 09</div><div class="tt serif">땅 넓히기</div><div class="ts">MAIN GAME · 참가자 4인</div><div class="ln2"></div></div>`,line:'아홉 번째 게임을 소개하겠습니다.'},
    {art:`<div class="dots-mini">${'<i></i>'.repeat(16)}</div>`,
     line:'판에는 점이 줄지어 찍혀 있습니다. 차례대로 이웃한 두 점 사이에 선을 하나씩 긋습니다.',memo:'전통 놀이 점과 선, 그대로입니다.'},
    {art:`<div class="dots-demo">${DBOX(['t','l','r','b dots-new'],`<b>${mono(BOTS.find(b=>b.id==='gold'))}</b>`)}</div>`,
     line:'네 번째 변을 그어 칸을 닫은 사람이 그 땅을 가집니다.',memo:'칸을 닫으면 한 번 더 그을 수 있습니다.'},
    {art:`<div class="dots-demo dots-row">${[0,1,2].map(k=>DBOX(k?['t','b']:['t','b','l dots-bad'],`<b style="animation-delay:${1100+k*350}ms">${mono(BOTS.find(b=>b.id==='fox'))}</b>`)).join('')}</div>`,
     line:'칸을 닫으면 한 번 더 긋습니다. 칸이 이어져 있으면 한 사람이 줄줄이 닫을 수 있습니다.'},
    {art:`<div class="tlw"><div class="tl"><span>선 끝</span>›<span>칸 세기</span></div><div class="tlb">칸이 가장 많은 사람이 1위</div></div>`,
     line:'선이 모두 그어지면 끝납니다. 칸을 가장 많이 가진 사람이 1위입니다.',memo:'판 크기는 참가 인원에 맞춰 달라집니다.'},
    {art:`<div class="tlw"><div class="castrow">${CAST.map(p=>mono(p)).join('')}</div><div class="kick">PLAYERS 4</div></div>`,line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.dots-mini{display:grid;grid-template-columns:repeat(4,10px);gap:34px}
.dots-mini i{width:10px;height:10px;border-radius:50%;background:var(--gold2);box-shadow:0 0 8px rgba(236,210,154,.5);animation:fin .4s backwards}
.dots-demo{display:flex;justify-content:center}
.dots-row{gap:0}
.dots-dbox{position:relative;width:86px;height:86px;display:grid;place-items:center}
.dots-c{position:absolute;width:10px;height:10px;margin:-5px;border-radius:50%;background:var(--gold2)}
.dots-row .dots-dbox{width:70px;height:70px}
.dots-s{position:absolute;background:var(--gold);border-radius:3px}
.dots-s.t,.dots-s.b{left:6px;right:6px;height:5px}.dots-s.t{top:-2px}.dots-s.b{bottom:-3px}
.dots-s.l,.dots-s.r{top:6px;bottom:6px;width:5px}.dots-s.l{left:-2px}.dots-s.r{right:-3px}
.dots-new{background:var(--grn);animation:fin .6s .5s backwards}
.dots-bad{background:var(--red);animation:fin .6s .5s backwards}
.dots-dbox b{animation:fin .5s 1s backwards}.dots-dbox b .mono{width:40px;height:40px;font-size:16px}.dots-row .dots-dbox b .mono{width:34px;height:34px;font-size:14px}
.dots-sc{display:grid;gap:5px;margin-bottom:6px}
.dots-p{border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:4px 2px;background:rgba(255,255,255,.02);min-width:0;display:grid;grid-template-columns:auto auto;align-items:center;justify-content:center;gap:0 5px}
.dots-p .nm{grid-column:1/3;text-align:center;font-size:11px;font-weight:700;color:var(--mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.dots-p b{font-size:16px;color:var(--gold2)}
.dots-p.dots-on{border-color:var(--c);box-shadow:0 0 0 1.5px var(--c),0 0 14px -4px var(--c)}
.dots-bd{position:relative;margin:4px auto 8px;border-radius:14px;transition:box-shadow .3s}
.dots-bd.dots-my{box-shadow:0 0 0 1px var(--line),0 0 26px -6px rgba(201,164,92,.55)}
.dots-dot{position:absolute;width:8px;height:8px;margin:-4px 0 0 -4px;border-radius:50%;background:var(--gold2);pointer-events:none;z-index:2}
.dots-l{position:absolute;padding:0;border:0;background:transparent;clip-path:polygon(50% 0,100% 50%,50% 100%,0 50%);z-index:1}
.dots-l::before{content:"";position:absolute;left:50%;top:50%;border-radius:3px;background:rgba(255,255,255,.07);transform:translate(-50%,-50%)}
.dots-l.dots-h::before{width:calc(100% - 12px);height:4px}.dots-l.dots-v::before{height:calc(100% - 12px);width:4px}
@media (hover:hover){.dots-l:not(:disabled):hover::before{background:rgba(236,210,154,.35)}}
.dots-l:disabled{cursor:default}
.dots-l.dots-set::before{background:var(--c);height:5px}.dots-l.dots-v.dots-set::before{width:5px;height:calc(100% - 12px)}
.dots-l.dots-last::before{box-shadow:0 0 8px var(--c)}
.dots-bx{position:absolute;display:grid;place-items:center;pointer-events:none;border-radius:4px;background:color-mix(in srgb,var(--c) 22%,transparent);animation:fin .3s}
.dots-bx .mono{width:22px;height:22px;font-size:11px;border-width:1px}`,
  async play(ctx){
    const S=dtNew(ctx.R,ctx.players),n=S.n,me=S.P.findIndex(p=>p.me),M=S.P[me];
    const info=i=>ctx.players.find(p=>p.id===S.P[i].id),nm=i=>info(i).name;
    const call=i=>{const x=nm(i);return x==='나'?'당신':x}; // 딜러가 부르는 이름(닉네임이 있으면 닉네임)
    const ga=i=>jo(call(i),'이','가');
    const line=async(id,t)=>{ctx.say(id,t);await ctx.wait(900+t.length*40)}; // 줄 간격 0.9초 + 글자당 0.04초
    ctx.body.innerHTML=`<div class="dots-sc" style="grid-template-columns:repeat(${n},minmax(0,1fr))"></div><div class="dots-bd"></div>`;
    ctx.body.appendChild(ctx.talk);
    const sc=ctx.body.querySelector('.dots-sc'),bd=ctx.body.querySelector('.dots-bd');
    // 점 간격: 폭에 맞추되 40~52px(선 누르는 마름모 영역 = 간격 크기)
    const G=Math.max(40,Math.min(52,Math.floor((ctx.body.clientWidth||300)/(S.W+1))));
    bd.style.width=(S.W+1)*G+'px';bd.style.height=(S.H+1)*G+'px';
    const X=c=>G/2+c*G,Y=r=>G/2+r*G;
    let html='';
    for(let r=0;r<S.H;r++)for(let c=0;c<S.W;c++)html+=`<div class="dots-bx" data-b="${r*S.W+c}" style="left:${X(c)+3}px;top:${Y(r)+3}px;width:${G-6}px;height:${G-6}px" hidden></div>`;
    for(let l=0;l<S.L;l++){const h=l<S.HN,r=h?Math.floor(l/S.W):Math.floor((l-S.HN)/(S.W+1)),c=h?l%S.W:(l-S.HN)%(S.W+1);
      const cx=h?X(c)+G/2:X(c),cy=h?Y(r):Y(r)+G/2;
      html+=`<button class="dots-l ${h?'dots-h':'dots-v'}" data-l="${l}" style="left:${cx-G/2}px;top:${cy-G/2}px;width:${G}px;height:${G}px" aria-label="${h?'가로':'세로'} 선 ${r+1}-${c+1}" disabled></button>`}
    for(let r=0;r<=S.H;r++)for(let c=0;c<=S.W;c++)html+=`<i class="dots-dot" style="left:${X(c)}px;top:${Y(r)}px"></i>`;
    bd.innerHTML=html;
    const Ls=[...bd.querySelectorAll('.dots-l')],Bs=[...bd.querySelectorAll('.dots-bx')];
    let last=-1,mine=false;
    const drawSc=()=>{sc.innerHTML=S.P.map((p,i)=>{const q=info(i);return`<div class="dots-p${S.turn===i&&!dtOver(S)?' dots-on':''}" style="--c:${q.c}">${mono(q,1)}<b>${p.boxes}</b><span class="nm">${esc(q.name)}</span></div>`}).join('')};
    const paint=(l,got)=>{const b=Ls[l],q=info(S.line[l]);b.classList.add('dots-set');b.style.setProperty('--c',q.c);b.disabled=true;
      if(last>=0)Ls[last].classList.remove('dots-last');b.classList.add('dots-last');last=l;
      for(const x of got){const e=Bs[x],o=info(S.own[x]);e.hidden=false;e.style.setProperty('--c',o.c);e.innerHTML=mono(o,1)}};
    const open=on=>{mine=on;bd.classList.toggle('dots-my',on);for(let l=0;l<S.L;l++)Ls[l].disabled=!on||S.line[l]>=0};
    drawSc();
    ctx.card({kick:'GAME 09',big:'땅 넓히기',sm:`점과 선 · ${S.W}×${S.H} 칸 · 참가자 ${n}명`});
    await ctx.wait(1900);
    await line(null,`${S.W*S.H}칸의 땅입니다. ${ga(S.turn)} 먼저 긋습니다.`);
    let prev=-1,streak=0,told=false;const runs=[]; // 판 기록용: 2칸 넘게 이어 가져간 순간
    while(!dtOver(S)){
      const i=S.turn,p=S.P[i];ctx.pill(`${S.W*S.H-S.own.filter(x=>x>=0).length}칸 남음`);drawSc();
      if(i!==prev){if(streak>=2&&prev>=0)runs.push([S.moves,prev,streak]);streak=0;prev=i}
      // 그을 선은 ctx.act로: 온라인이면 그 차례 기기만 정하고(봇·심판은 방장), 남이 보낸 선은 빈 선인지 검사. 남의 사람 자리 f는 시간이 지나 봇이 맡을 때만 불림
      const l=await ctx.act(p.id,'m'+S.moves,i===me&&!ctx.auto?async()=>{
        if(!told){told=true;ctx.say(null,`${call(me)} 차례입니다. 두 점 사이를 눌러 선을 그으십시오.`)}
        ctx.hint('선을 하나 누르세요. 칸을 닫으면 한 번 더 그어요.');
        const v=await ctx.input(res=>{open(true);bd.onclick=e=>{const t=e.target.closest('.dots-l');if(t&&mine&&!t.disabled){open(false);bd.onclick=null;res(+t.dataset.l)}}});
        ctx.hint('');return v;
      }:async()=>{if(i===me)await ctx.wait(120);else await ctx.think(p.id,streak?350:undefined);return dtBot(S,p.type)}, // 관전이면 내 자리 봇도 제 성격대로(12-18 점검 17번) · 봇 생각 0.7~2초, 이어 줍기는 빠르게
      {ok:v=>Number.isInteger(v)&&v>=0&&v<S.L&&S.line[v]<0});
      const safeBefore=dtSafe(S).length,takeBefore=dtTakes(S).length,got=dtMove(S,l);
      paint(l,got);drawSc();
      const bot=i!==me&&p.type!=='human'; // 사람 자리(온라인)는 봇 대사 없음
      if(got.length){streak+=got.length;if(bot&&streak>=3&&Math.random()<.5&&!dtTakes(S).length)await line(p.id,TAKEL[p.type]||'좋아.')}
      else{if(streak>=3)ctx.flash(`${streak}칸 획득`,i===me?'good':'',call(i));
        if(streak>=2)await line(null,`${ga(i)} ${streak}칸을 가져갔습니다.`);
        if(bot&&!safeBefore&&!takeBefore&&dtTakes(S).length&&Math.random()<.4)await line(p.id,GIVEL[p.type]||'…');}
    }
    drawSc();if(streak>=2)runs.push([S.moves,prev,streak]);
    // 끝 순위(같은 칸 수는 무작위)는 심판 값으로 — 온라인 기기마다 같게. 남이 보낸 순서는 자리 번호 순열이고 칸 수가 줄어드는지 검사
    const ix=await ctx.act(null,'rk',()=>dtRank(S).map(id=>S.P.findIndex(p=>p.id===id)),
      {ok:v=>Array.isArray(v)&&v.length===n&&new Set(v).size===n&&v.every((x,j)=>Number.isInteger(x)&&x>=0&&x<n&&(!j||S.P[v[j-1]].boxes>=S.P[x].boxes))});
    const order=ix.map(x=>S.P[x].id),top=S.P[ix[0]];
    await line(null,`모든 선이 그어졌습니다. 가장 넓은 땅은 ${top.boxes}칸, ${call(S.P.indexOf(top))}의 땅입니다.`);
    if(ctx.auto)await ctx.wait(1200);
    else await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()});
    ctx.bar.innerHTML='';
    // 판 기록: 끝난 땅 지도(칸마다 주인 이름 첫 글자, 나는 '나')·칸 수·2칸 이상 이어 가져간 순간(앞의 숫자 = 그때까지 그은 선 수)
    const RN=i=>S.P[i].me?'나':nm(i),wrap=(h,a)=>a.reduce((o,x)=>{const l=o[o.length-1];if((l+' '+x).length>60)o.push('   '+x);else o[o.length-1]=l+' '+x;return o},[h]);
    const review=[...wrap('칸 수:',S.P.map((p,i)=>`${RN(i)} ${p.boxes}`)),...Array.from({length:S.H},(_,r)=>'  '+S.own.slice(r*S.W,r*S.W+S.W).map(o=>o<0?'·':RN(o)[0]).join(' ')),
      ...runs.slice(0,12).map(([m,i,k])=>`${m}번째 선쯤 ${RN(i)} ${k}칸 이어 가져감`)];
    ctx.done({order,tie:dtTie(S,order),score:Object.fromEntries(S.P.map(p=>[p.id,p.boxes])),unit:'칸',review,
      mine:[['내 땅',M.boxes+'칸'],['전체',S.W*S.H+'칸'],['순위',order.indexOf('me')+1+'위']]});
  }
});
})();

;// ── games/council.js
(()=>{
// CORE START — 의자 회의 규칙(화면과 상관없음, sim/council.test.js가 이 구간을 읽는다)
// 고전 퍼즐 '해적의 분배'를 판으로: 돌아가며 의장이 칩 10개 나누는 안을 내고, 모두 몰래 찬반 투표
const CO_POT=10,CO_FINE=2,CO_START=6;
const coRounds=n=>n>=5?n:2*n; // 모두 같은 횟수만큼 의장을 맡는다
// 성격별로 '이만큼은 받아야 찬성'하는 기준(공정 몫의 몇 배)과, 의장이 많이 챙길수록 생기는 반감
const CO_K={greedy:1.4,safe:.8,calc:1,bluff:1.1,loyal:.8,fox:1.1,coward:.6};
const CO_G={greedy:.3,safe:.12,calc:.25,bluff:.2,loyal:.12,fox:.3,coward:.2};
const coCl=(v,a,b)=>Math.max(a,Math.min(b,v));
function coNew(R,players){
  const P=players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,chips:CO_START,got:0,pass:0,fail:0,yes:0,rej:-1,acc:99}));
  const like={};for(const a of P){like[a.id]={};for(const b of P)like[a.id][b.id]=0}
  return{R,n:P.length,round:0,rounds:coRounds(P.length),first:Math.floor(R()*P.length),P,like};
}
const coChair=S=>S.P[(S.first+S.round)%S.n];
const coNeed=S=>Math.floor(S.n/2)+1; // 의장 포함 찬성 수(절반 초과)
const coLead=S=>S.P.reduce((a,b)=>b.chips>a.chips?b:a);
// 0 이상 정수, 합이 CO_POT를 넘지 않게. 남는 칩은 의장 몫
function coFix(S,c,prop){
  const out={};let left=CO_POT;
  for(const p of S.P)if(p!==c){const v=Math.min(left,Math.max(0,Math.floor(+prop[p.id]||0)));out[p.id]=v;left-=v}
  out[c.id]=left;return out;
}
// v가 의장 c의 안(의장 몫 keep)에 찬성하려면 받아야 하는 칩(난수 빼고). 의리는 챙겨 준 의장 편(호감 1에 0.7칩, 1칩이면 '찬성 몇 번'으로 공짜 표가 됐다),
// 1등 의장은 모두 견제(계산·여우·욕심이 더 세게). 12-07: 봇 흉내가 4인 판 54%라 견제를 넓힘
function coAsk(S,v,c,keep){
  const fair=CO_POT/S.n,lk=S.like[v.id][c.id];
  let a=fair*(CO_K[v.type]||1)+Math.max(0,keep-fair)*(CO_G[v.type]||.2)-lk*(v.type==='loyal'?.7:v.type==='coward'?.15:.4);
  if(coLead(S)===c&&c.chips>v.chips)a+=fair*(v.type==='calc'||v.type==='fox'||v.type==='greedy'?.8:.6);
  if(S.round===S.rounds-1&&v.type==='calc')a+=fair*.5;
  return a;
}
// 봇 투표: 여우는 받고도 가끔 반대(배신), 겁쟁이는 가끔 조금 모자라도 찬성, 허세는 기분 따라
function coVote(S,v,prop){
  const c=coChair(S);if(v===c)return true;
  const R=S.R,x=prop[v.id]|0;
  if(v.type==='fox'&&x>0&&R()<.2)return false;
  let a=coAsk(S,v,c,prop[c.id]|0);
  if(v.type==='coward'&&R()<.3)a-=CO_POT/S.n*.4; // 겁쟁이는 조금 모자라도 그냥 찬성(아무 안에나 찬성하면 '다 갖기' 안도 통과돼 필승법이 됐다)
  if(v.type==='bluff')a+=(R()-.5)*2*CO_POT/S.n;
  return x>=a;
}
// 봇 의장: 내 몫을 크게 잡은 것부터 내려가며, 가장 싸게 과반을 살 수 있는 안을 찾는다
// (사람은 지난 찬반 기록으로 어림. 노아는 과반만 사고 여유를 얹되, 과반이 한 명뿐인 3인 판에선 둘 다 산다 — 늘 모두를 사면
//  4인 판에서 노아 셋 상대로 '안 주고 반대만 해도' 100% 이겼다, 12-07)
function coPropose(S,c){
  const R=S.R,t=c.type,lead=coLead(S),need=coNeed(S)-1,prop={};
  const others=shuffle(S.P.filter(p=>p!==c),R);
  if(t==='coward'){const e=Math.floor(CO_POT/S.n);for(const p of others)prop[p.id]=e;return coFix(S,c,prop)}
  const est=(p,k)=>{const a=Math.max(0,Math.ceil(coAsk(S,p.me?{...p,type:p.type||'calc'}:p,c,k)+(t==='safe'&&need>1?.75:0)-1e-9));if(!p.me&&p.type!=='human')return a; // 노아(신중)는 여유를 얹어 준다. 온라인 남의 사람 자리도 나처럼 찬반 기록으로
    const lo=p.rej+1,hi=p.acc;return hi>=lo?coCl(a,lo,hi):lo}; // 사람 마음은 공개된 찬반으로: 거절한 액수+1 이상, 받아들인 가장 적은 액수 이하
  for(let k=CO_POT;k>=0;k--){
    let pool=others.map(p=>({p,e:est(p,k)}));
    if(t==='fox'&&pool.length>need)pool=pool.filter(x=>x.p!==lead);
    if(t==='loyal')pool.sort((a,b)=>(a.e-S.like[c.id][a.p.id])-(b.e-S.like[c.id][b.p.id]));else pool.sort((a,b)=>a.e-b.e);
    const pick=pool.slice(0,Math.min(pool.length,need+(t==='safe'&&need<2?1:0))),sum=pick.reduce((s,x)=>s+x.e,0);
    if(sum>CO_POT-k)continue;
    for(const x of pick)prop[x.p.id]=x.e;
    for(let left=CO_POT-k-sum,i=0;left>0&&pick.length;left--,i++)prop[pick[i%pick.length].p.id]++; // 남는 칩은 과반 쪽에 얹는다
    if((t==='greedy'||t==='bluff')&&R()<.5){const x=pick.find(x=>prop[x.p.id]>0);if(x)prop[x.p.id]--} // 한 칩 더 챙기려다 깨지기도
    return coFix(S,c,prop);
  }
  return coFix(S,c,prop);
}
function coPlay(S,prop,votes){
  const c=coChair(S),fair=CO_POT/S.n;prop=coFix(S,c,prop);
  const yes=S.P.filter(p=>p===c||votes[p.id]===true).map(p=>p.id),pass=yes.length>=coNeed(S);
  for(const p of S.P){if(p===c)continue;
    const y=yes.includes(p.id);
    S.like[c.id][p.id]=coCl(S.like[c.id][p.id]+(y?1:prop[p.id]>0?-2:-1),-3,3); // 받고도 반대하면 더 오래 기억
    S.like[p.id][c.id]=coCl(S.like[p.id][c.id]+(prop[p.id]-fair)/2,-3,3);
    if(y){p.yes++;p.acc=Math.min(p.acc,prop[p.id])}else p.rej=Math.max(p.rej,prop[p.id]);
  }
  if(pass){for(const p of S.P){p.chips+=prop[p.id];if(p!==c)p.got+=prop[p.id]}c.pass++}
  else{c.chips-=CO_FINE;c.fail++}
  S.round++;
  return{chair:c.id,prop,yes,pass};
}
const coRank=S=>shuffle(S.P.slice(),S.R).sort((a,b)=>b.chips-a.chips||b.got-a.got).map(p=>p.id);
function coSim(R,players){
  const S=coNew(R,players);
  while(S.round<S.rounds){const c=coChair(S),prop=coPropose(S,c),v={};for(const p of S.P)v[p.id]=coVote(S,p,prop);coPlay(S,prop,v)}
  return S;
}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const coTie=(S,o)=>{const c=(a,b)=>b.chips-a.chips||b.got-a.got,P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
const EXPORT={coTie,CO_POT,CO_FINE,CO_START,coRounds,coNew,coChair,coNeed,coFix,coVote,coPropose,coPlay,coRank,coSim};
// CORE END

const CO_SAY={
  pro:{greedy:'이번엔 제 몫을 좀 챙기겠습니다.',safe:'넉넉히 나눠야 통과하죠.',calc:'딱 과반만 사겠습니다.',bluff:'이 안은 무조건 통과야!',loyal:'챙겨 준 분들 먼저 드립니다.',fox:'1등은 빼고 가자.',coward:'그, 그냥 똑같이 나눌게요…'},
  no:{greedy:'고작 이거요? 반대.',safe:'이건 좀 위험해 보여요.',calc:'계산이 안 맞습니다.',bluff:'반대! …진짜 반대!',loyal:'지난번 일, 잊지 않았어요.',fox:'받긴 받았지만, 반대야.',coward:'저, 저도 반대요…'},
  yes:{greedy:'이 정도면 받죠.',safe:'안전하게 찬성.',calc:'합리적입니다.',bluff:'당연히 찬성이지!',loyal:'믿고 찬성합니다.',fox:'이번만 밀어 줄게.',coward:'차, 찬성이요.'},
};
const CO_IC='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3.5h10v8H7zM5.5 11.5h13v2.5h-13zM7 14v6.5M17 14v6.5" fill="none" stroke="#e0c180" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/></svg>';

LS.register({
  id:'council',title:'의자 회의',cat:'main',players:8,range:[3,8],
  sim(R,players){const S=coSim(R,players),score={};for(const p of S.P)score[p.id]=p.chips;const o=coRank(S);return{order:o,tie:coTie(S,o),score}},
  desc:'의장이 칩 나누는 안을 내고 모두 몰래 찬반 투표. 과반이면 통과.',
  goal:"통과될 안을 내고 칩 모으기",core:["돌아가며 의장이 되어 칩을 누구에게 몇 개 줄지 안을 내요.","모두 몰래 찬성·반대. 찬성이 절반을 넘으면 안대로 나눠요.","부결되면 칩은 사라지고 의장이 벌금을 내요."],
  rules:`<ol><li>모두 칩 ${CO_START}개로 시작해요. 돌아가며 한 사람씩 <b>의장</b>이 돼요.</li>
<li>의장은 칩 ${CO_POT}개를 <b>누구에게 몇 개</b> 줄지 안을 내요. 남는 건 의장 몫이에요.</li>
<li>모두 <b>몰래</b> 찬성/반대를 골라요. 의장은 늘 찬성이에요.</li>
<li>찬성이 <b>절반을 넘으면</b> 안대로 나눠요. 아니면 칩은 사라지고 의장이 <b>${CO_FINE}칩</b>을 잃어요.</li>
<li>투표는 끝나고 공개돼요. 챙겨 준 사람·배신한 사람을 봇도 기억해요.</li>
<li>모두 의장을 같은 횟수만큼 맡고 나면, 칩이 가장 많은 사람이 1위예요(같으면 남의 안으로 받은 칩이 많은 사람, 그래도 같으면 무작위).</li></ol>`,
  intro:{kick:'GAME 10',slides:[
    {art:`<div class="tcard"><div class="kick">GAME 10</div><div class="tt serif">의자 회의</div><div class="ts">MAIN GAME · 참가자 8인</div><div class="ln2"></div></div>`,line:'열 번째 게임을 소개하겠습니다.'},
    {art:`<div class="council-demo">${[['gold','의장',4],['salt','',3],['loyal','',3],['fox','',0]].map(([id,t,v],i)=>`<div class="council-dp${t?' council-dc':''}" style="animation-delay:${i*90}ms">${mono(BOTS.find(b=>b.id===id))}<b>${t?'몫 '+v:'+'+v}</b>${t?`<i>${t}</i>`:''}</div>`).join('')}</div>`,
     line:'돌아가며 한 사람이 의장이 됩니다. 의장은 칩 열 개를 누구에게 몇 개 줄지 안을 냅니다.',memo:'남는 칩은 의장 몫입니다.'},
    {art:`<div class="council-demo">${['salt','loyal','fox','puff','rabbit'].map((id,i)=>`<div class="council-dp" style="animation-delay:${i*90}ms">${mono(BOTS.find(b=>b.id===id))}<b class="${i<3?'council-y':'council-n'}">${i<3?'찬성':'반대'}</b></div>`).join('')}</div>`,
     line:'모두 몰래 찬성과 반대를 고릅니다. 찬성이 절반을 넘으면 안대로 나눕니다.',memo:'의장은 언제나 찬성으로 셉니다.'},
    {art:`<div class="tlw"><div class="tl"><span>부결</span>→<span>칩 10개 사라짐</span></div><div class="tl"><span>의장</span>→<span>−${CO_FINE}칩</span></div></div>`,
     line:'절반을 넘지 못하면 부결입니다. 칩은 아무에게도 가지 않고, 의장은 두 칩을 잃습니다.'},
    {art:`<div class="annv"><div class="bub">${mono(BOTS.find(b=>b.id==='loyal'),1)}<b style="color:${BOTS.find(b=>b.id==='loyal').c}">케이</b><span>챙겨 준 분들 먼저 드립니다.</span></div><div class="bub">${mono(BOTS.find(b=>b.id==='fox'),1)}<b style="color:${BOTS.find(b=>b.id==='fox').c}">루나</b><span>받긴 받았지만, 반대야.</span></div></div>`,
     line:'투표는 끝나고 공개됩니다. 챙겨 준 사람도, 받고 등을 돌린 사람도 모두가 기억합니다.',memo:'누구와 손잡을지는 여러분의 몫입니다.'},
    {art:`<div class="tlw"><div class="castrow">${CAST.map(p=>mono(p)).join('')}</div><div class="kick">PLAYERS 8</div></div>`,line:'모두 의장을 같은 횟수만큼 맡으면 끝납니다. 그럼, 게임을 시작하겠습니다.',memo:`모두 칩 ${CO_START}개로 시작합니다.`},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.council-top{display:flex;align-items:center;gap:8px;border:1px solid var(--line);border-radius:12px;padding:7px 10px;margin:2px 0 8px;font-size:13px;min-height:46px}
.council-top svg{width:22px;height:22px;flex:none}
.council-top b{color:var(--gold2)}
.council-top .council-r{margin-left:auto;text-align:right;font-size:12px;color:var(--mu);line-height:1.3}
.council-top .council-r b{font-size:16px}
.council-ps{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:8px}
.council-p{border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:7px 2px 5px;text-align:center;background:rgba(255,255,255,.02);position:relative;min-height:84px;color:inherit;font:inherit;width:100%}
button.council-p{border-color:var(--line);background:linear-gradient(180deg,#18181e,#0f0f13)}
.council-p .mono{margin:0 auto 2px}
.council-p .council-nm{font-size:11.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.council-p .council-c{font-size:11px;color:var(--mu)}
.council-p .council-c b{color:var(--tx)}
.council-p .council-g{position:absolute;top:-7px;right:3px;font-size:11px;font-weight:900;background:var(--gold2);color:#1a140a;border-radius:6px;padding:0 5px;line-height:16px}
.council-p .council-g.council-z{background:#3a3a40;color:var(--mu)}
.council-p .council-v{position:absolute;top:-7px;left:3px;font-size:11px;font-weight:900;border-radius:6px;padding:0 4px;line-height:16px;color:#1a140a}
.council-v.council-y{background:var(--grn)}.council-v.council-n{background:var(--red);color:#fff}
.council-p.council-ch{border-color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.25)}
.council-p.council-me{border-color:rgba(236,210,154,.45)}
.council-p .council-t{display:block;font-size:11px;font-weight:800;color:var(--gold);letter-spacing:.1em}
.council-demo{display:flex;gap:12px;justify-content:center;flex-wrap:wrap;max-width:320px}
.council-dp{display:grid;justify-items:center;gap:4px;animation:fin .4s backwards}
.council-dp .mono{width:42px;height:42px;font-size:17px}
.council-dp b{font-size:15px;color:var(--gold2)}
.council-dp i{font-style:normal;font-size:11px;color:var(--gold);font-weight:800}
.council-dc .mono{box-shadow:0 0 0 3px rgba(236,210,154,.3)}
.council-demo .council-y{color:var(--grn)}.council-demo .council-n{color:var(--red)}
@media (max-height:740px){.council-p{min-height:0;padding:5px 2px 4px}.council-top{min-height:0;padding:5px 10px;margin-bottom:6px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    const S=coNew(ctx.R,ctx.players),me=S.P.find(p=>p.me),info=id=>ctx.players.find(p=>p.id===id);
    ctx.body.innerHTML=`<div class="council-top"></div><div class="council-ps"></div>`;
    ctx.body.appendChild(ctx.talk);
    const top=ctx.body.querySelector('.council-top'),ps=ctx.body.querySelector('.council-ps');
    // prop: 안(있으면 칩 표시), r: 투표 결과, pick: 내가 나누는 중이면 true(카드가 단추)
    const draw=(prop,r,pick)=>{const c=coChair(S);ps.innerHTML=S.P.map(p=>{const q=info(p.id);
      let cls='council-p'+(p===c?' council-ch':'')+(p.me?' council-me':''),bd='';
      if(prop){const v=prop[p.id]||0;bd+=`<span class="council-g${v?'':' council-z'}">${p===c?'몫 ':'+'}${v}</span>`}
      if(r&&p!==c){const y=r.yes.includes(p.id);bd+=`<span class="council-v ${y?'council-y':'council-n'}">${y?'찬':'반'}</span>`}
      const inner=`${bd}${mono(q,1)}<div class="council-nm">${esc(q.name)}</div><div class="council-c">${ctx.ico('chip',null,'칩')} <b>${p.chips}</b></div>${p===c?'<span class="council-t">의장</span>':''}`;
      return pick&&p!==c?`<button class="${cls}" data-id="${p.id}" aria-label="${esc(q.name)}에게 1칩 더">${inner}</button>`:`<div class="${cls}">${inner}</div>`}).join('')};
    const head=(html,right)=>{top.innerHTML=`${CO_IC}<div>${html}</div><div class="council-r">${right||''}</div>`};
    const call=id=>{const n=info(id).name;return n==='나'?'당신':n}; // 딜러가 부르는 이름(닉네임 그대로)
    const line=async(id,t)=>{ctx.say(id,t);await ctx.wait(900+t.length*40)}; // 읽을 틈: 0.9초 + 글자당 0.04초
    const log=[];draw();
    ctx.card({kick:'GAME 10',big:'의자 회의',sm:`안건 ${S.rounds}개 · 칩 ${CO_START}개로 시작`});
    await ctx.wait(1900);
    while(S.round<S.rounds){
      const c=coChair(S),cq=info(c.id),k=S.round+1;
      ctx.pill(`${k}/${S.rounds} 안건`);draw();ctx.picked(null);
      head(`의장 <b>${esc(cq.name)}</b> · 나눌 ${ctx.ico('chip',null,'칩')} <b>${CO_POT}</b>`,`과반<br><b>${coNeed(S)}</b>명`);
      await line(null,`${k}번째 안건. 의장은 ${call(c.id)}입니다.`);
      // 안은 의장 자리가 정하는 공개 값(자리 순서 칩 배열, 합 CO_POT), 찬반은 모두 몰래 동시에(의장도 늘 찬성으로 냄 — 모든 자리가 내야 공개)
      const pk='p'+S.round,vk='v'+S.round,arr=o=>S.P.map(p=>o[p.id]|0),pok=v=>Array.isArray(v)&&v.length===S.n&&v.every(x=>Number.isInteger(x)&&x>=0)&&v.reduce((a,b)=>a+b,0)===CO_POT;
      const vok=p=>v=>p===c?v===true:typeof v==='boolean';
      let prop;
      if(c.me){
        prop=await ctx.act(me.id,pk,ctx.auto?async()=>{await ctx.wait(100);return arr(coPropose(S,me))}:()=>ctx.input(res=>{
          const give={};let left=CO_POT;
          const redraw=()=>{draw(coFix(S,me,give),null,true);head(`사람을 누르면 <b>1칩</b>씩 줘요 · 나 포함 <b>${coNeed(S)}</b>명 찬성이면 통과`,`내 몫<br><b>${left}</b>`)};
          ps.onclick=e=>{const t=e.target.closest('button[data-id]');if(!t||left<=0)return;give[t.dataset.id]=(give[t.dataset.id]||0)+1;left--;redraw()};
          redraw();ctx.hint('칩을 나눠 주세요. 사람을 누를 때마다 1칩씩 줘요. 안 준 칩은 내 몫, 너무 짜면 반대가 나와요.');
          ctx.bar.innerHTML='<button class="btn ghost">다시</button><button class="btn">제안하기</button>';
          ctx.bar.children[0].onclick=()=>{for(const id in give)delete give[id];left=CO_POT;redraw()};
          ctx.bar.children[1].onclick=()=>res(arr(coFix(S,me,give)));
        }),{ok:pok});
        ps.onclick=null;ctx.hint('');ctx.bar.innerHTML='';
      }else prop=await ctx.act(c.id,pk,async()=>{await ctx.think(c.id);return arr(coPropose(S,c))},{ok:pok}); // 봇 생각 0.7~2초(온라인 남의 사람 의장은 그 사람 안을 기다림)
      prop=Object.fromEntries(S.P.map((p,i)=>[p.id,prop[i]]));
      if(!c.me){
        draw(prop);head(`의장 <b>${esc(cq.name)}</b>의 안 · 찬성할까요?`,`나에게<br>${ctx.ico('chip',null,'칩')} <b>${prop.me}</b>`);
        if(CO_SAY.pro[c.type])await line(c.id,CO_SAY.pro[c.type]); // 사람 자리(온라인)는 봇 대사 없음
      }
      const myVote=await ctx.act(me.id,vk,c.me?()=>true:ctx.auto?async()=>{await ctx.wait(100);return coVote(S,me,prop)}:()=>ctx.input(res=>{
        ctx.hint('찬반을 고르세요. 투표는 몰래 하고, 끝나면 모두 공개돼요.');
        ctx.bar.innerHTML='<button class="btn ghost">반대</button><button class="btn">찬성</button>';
        ctx.bar.children[0].onclick=()=>res(false);ctx.bar.children[1].onclick=()=>res(true);
      }),{secret:true,ok:vok(me)});
      ctx.hint('');ctx.bar.innerHTML='';
      // 몰래 투표: 의장(늘 찬성)·나부터 ✓, 남은 봇은 한 명씩 고르는 모습 → 모두 고르면 공개.
      //  생각 시간 무작위는 f를 부를 때 먼저 뽑아(혼자 할 때 예전처럼 생각 시간 모두 → 투표 모두 순서로 ctx.R을 씀), 투표는 방장 기기만 계산
      const votes={me:myVote};ctx.picked(c.id);ctx.picked('me');
      let ch=Promise.resolve();
      await Promise.all(S.P.filter(p=>!p.me).map(p=>ctx.act(p.id,vk,p===c?()=>true:()=>{const ms=600+ctx.R()*400;return ch=ch.then(()=>ctx.think(p.id,ms)).then(()=>coVote(S,p,prop))},{secret:true,ok:vok(p)})
        .then(v=>{votes[p.id]=v;ctx.picked(p.id)})));
      const r=coPlay(S,prop,votes);log.push({k,c:c.id,r});
      draw(r.prop,r);ctx.turn(null,'투표 공개');
      head(r.pass?'<b>통과</b>':'<b style="color:var(--red)">부결</b>',`찬성<br><b>${r.yes.length}</b>/${S.n}`);
      ctx.flash(r.pass?'통과':'부결',r.pass?'good':'bad',`찬성 ${r.yes.length} · 반대 ${S.n-r.yes.length}`);
      await ctx.wait(400);
      await line(null,r.pass?`찬성 ${r.yes.length}표로 통과입니다. 안대로 나눕니다.`:`찬성 ${r.yes.length}표, 부결입니다. ${call(c.id)}의 칩 ${CO_FINE}개가 사라집니다.`);
      // 받고도 반대한 봇이 있으면 그 봇이, 아니면 아무 봇 하나가 한마디
      const bots=S.P.filter(p=>!p.me&&p!==c&&p.type!=='human'),traitor=bots.find(p=>!r.yes.includes(p.id)&&r.prop[p.id]>0);
      const t=traitor||bots[Math.floor(TK(1,k)()*bots.length)];
      if(t&&(traitor||TK(2,k)()<.5))await line(t.id,CO_SAY[r.yes.includes(t.id)?'yes':'no'][t.type]);
      if(ctx.auto)await ctx.wait(100);
      else await ctx.input(res=>{ctx.bar.innerHTML=`<button class="btn">${S.round<S.rounds?'다음 안건':'결과 보기'}</button>`;ctx.bar.firstChild.onclick=()=>res()});
      ctx.bar.innerHTML='';
    }
    // 끝 순위(동점은 무작위)는 심판 값으로 — 온라인 기기마다 같게. 남이 보낸 순서는 칩·받은 칩 순서가 맞는지 검사
    const o0=coRank(S),cmp=(a,b)=>b.chips-a.chips||b.got-a.got,ix=await ctx.act(null,'rk',()=>o0.map(id=>S.P.findIndex(p=>p.id===id)),
      {ok:v=>Array.isArray(v)&&v.length===S.n&&new Set(v).size===v.length&&v.every((i,j)=>Number.isInteger(i)&&i>=0&&i<S.n&&(!j||cmp(S.P[v[j-1]],S.P[i])<=0))});
    const score={};for(const p of S.P)score[p.id]=p.chips;
    // 판 기록: 안건마다 의장·통과 여부, 각자 받을 몫과 몰래 낸 찬반(찬/반, 의장은 몫만)
    const RN=id=>id==='me'?'나':info(id).name,wrap=(h,a)=>a.reduce((o,x)=>{const l=o[o.length-1];if((l+' '+x).length>60)o.push('   '+x);else o[o.length-1]=l+' '+x;return o},[h]);
    const review=log.flatMap(({k,c,r})=>wrap(`${k}R 의장 ${RN(c)} ${r.pass?'통과':'부결'}:`,S.P.map(p=>`${RN(p.id)} ${r.prop[p.id]||0}${p.id===c?'':r.yes.includes(p.id)?'찬':'반'}`)));
    ctx.done({order:ix.map(i=>S.P[i].id),tie:coTie(S,ix.map(i=>S.P[i].id)),score,unit:'칩',review,mine:[['칩',me.chips],['받은 칩',me.got],['내 안 통과',`${me.pass}/${me.pass+me.fail}`],['찬성표',me.yes+'번']]});
  }
});
})();

;// ── games/masque.js
(()=>{
// CORE START — 가면 무도회 규칙(화면과 상관없음, sim/masque.test.js가 이 구간을 읽는다)
// 숨은 역할: 도둑 1·탐정 1·나머지 손님. 매 라운드 모두 한 명을 몰래 찾아간다. 대화 없이 행동만으로 추리
const MQ_ROUNDS=6,MQ_START=5,MQ_FALSE=3,MQ_DET=1,MQ_VOTE=[3,6];
function mqNew(R,players){
  const n=players.length,ix=shuffle([...Array(n).keys()],R);
  const P=players.map((p,i)=>({id:p.id,type:p.type||'calc',me:!!p.me,role:i===ix[0]?'thief':i===ix[1]?'det':'guest',
    chips:MQ_START,pouch:0,out:false,clear:false,pairs:0,robbed:0,got:0}));
  const sus={},know={},book={};
  for(const a of P){sus[a.id]={};know[a.id]={};book[a.id]={};for(const b of P){sus[a.id][b.id]=0;book[a.id][b.id]=0}}
  return{R,n,round:0,P,sus,know,book,last:{},partner:{},cnt:{},hit:{},prev:{}};
}
const mqAct=S=>S.P.filter(p=>!p.out);
const mqById=(S,id)=>S.P.find(p=>p.id===id);
const mqVoteNow=S=>MQ_VOTE.includes(S.round); // 이 라운드가 끝난 뒤 고발 투표
const mqOver=S=>S.round>=MQ_ROUNDS||S.P.some(p=>p.out); // 도둑이 잡히면 바로 끝(잡혀 나가는 건 도둑뿐 — 온라인 친구 기기는 남의 가면을 몰라도 같게)
const mqOthers=(S,p)=>mqAct(S).filter(q=>q!==p);
// p가 보기에 도둑일 수 없는 사람: 억울한 고발로 공개 확인됐거나 탐정이 확인
const mqSafe=(S,p,q)=>q.clear||S.know[p.id][q.id]==='ok';
const mqThiefKnown=(S,p)=>{const k=Object.keys(S.know[p.id]).find(id=>S.know[p.id][id]==='thief');return k&&!mqById(S,k).out?k:null};
const mqTop=(arr,f)=>arr.reduce((a,b)=>f(b)>f(a)?b:a,arr[0]);
// 도둑 봇이 이번에 훔칠지(안 훔치면 손님처럼 맞방문을 노려 섞인다)
const MQ_STEAL={greedy:.9,bluff:.75,fox:.7,calc:.6,loyal:.5,safe:.45,coward:.4};
const mqBotSteal=(S,p)=>S.R()<(MQ_STEAL[p.type]||.6)*(MQ_VOTE.includes(S.round+1)&&p.type==='calc'?.6:1)*(S.n<=6?.7:1); // 적은 인원에선 더 조심
const MQ_PA={loyal:5,safe:4,calc:4,greedy:3,coward:3,bluff:2,fox:2};
// 봇이 찾아갈 사람(steal: 도둑이 이번에 훔치는지)
function mqBotVisit(S,p,steal){
  const R=S.R,T=mqOthers(S,p),t=p.type;
  if(p.role==='thief'&&steal){ // 누구를 털까: 욕심=부자, 계산·여우=손님이 몰리는 사람 틈에 숨기, 털었던 사람은 피한다
    const w=T.map(q=>{let x=1+(t==='greedy'?q.chips*.3:0)+((t==='calc'||t==='fox')?(S.cnt[q.id]||0)*1.2:0);
      if(S.hit[q.id])x*=t==='bluff'?1:.35;if(t==='coward'&&S.sus[q.id][p.id]>0)x*=.2;return x});
    return T[pickW(w,R)].id;
  }
  if(p.role==='det'&&!mqThiefKnown(S,p)&&(t!=='coward'||R()<.6)){ // 아직 모르면 의심스러운 사람을 확인하러 간다
    const unk=T.filter(q=>!mqSafe(S,p,q));
    if(unk.length)return mqTop(shuffle(unk,R),q=>S.sus[p.id][q.id]+R()*.5).id;
  }
  // 손님(과 숨는 도둑): 맞방문을 노린다. 지난 짝, 지난번 나를 찾아온 사람, 자주 찾아온 사람
  const pa=S.partner[p.id],came=S.last[p.id]||[];
  if(t==='bluff'&&R()<.5)return T[Math.floor(R()*T.length)].id;
  if(t==='fox'&&pa&&R()<.35){const o=T.filter(q=>q.id!==pa);if(o.length)return o[Math.floor(R()*o.length)].id} // 짝을 버리고 딴 데로
  // 찾아온 사람에게 답방하는 무게는 짝 무게보다 한참 낮게(예전 2~2.5면 한 사람만 줄곧 찾아가도 금방 짝이 돼 그게 필승법이었다 → 2026-12-06)
  const sc=q=>(q.id===pa?MQ_PA[t]||3:0)+(q.id===S.prev[p.id]?(t==='bluff'||t==='fox'?.5:1.5):0)+(came.includes(q.id)?(t==='greedy'||t==='coward'?1.8:1.4):0)
    +S.book[p.id][q.id]*(t==='calc'?.6:.3)+(mqSafe(S,p,q)?(t==='safe'?1.5:.5):0)-S.sus[p.id][q.id]*(t==='calc'?2:1)+R()*(t==='calc'?.6:1.2);
  return mqTop(shuffle(T,R),sc).id;
}
// 한 라운드 결과. steal: 도둑이 이번에 훔치는지(훔치면 그 방문은 맞방문이 되지 않는다)
function mqPlay(S,visits,steal){
  const act=mqAct(S),th=act.find(p=>p.role==='thief'&&steal),vis={},res={pairs:[],rob:null,cnt:{},det:null};
  for(const p of act){let t=visits[p.id];if(!act.some(q=>q.id===t&&q!==p))t=mqOthers(S,p)[0].id;visits[p.id]=t;vis[p.id]=[]}
  for(const p of act){vis[visits[p.id]].push(p.id);S.prev[p.id]=visits[p.id]}
  for(const p of act){res.cnt[p.id]=vis[p.id].length;for(const v of vis[p.id])S.book[p.id][v]++;S.last[p.id]=vis[p.id]}
  S.cnt=res.cnt;
  for(const a of act)for(const b of act)if(a.id<b.id&&a!==th&&b!==th&&visits[a.id]===b.id&&visits[b.id]===a.id){
    a.chips++;b.chips++;a.pairs++;b.pairs++;S.partner[a.id]=b.id;S.partner[b.id]=a.id;res.pairs.push([a.id,b.id])}
  const paired=id=>res.pairs.some(x=>x.includes(id));
  for(const p of act)if(S.partner[p.id]&&!paired(p.id))delete S.partner[p.id];
  if(th){const v=mqById(S,visits[th.id]);S.hit[v.id]=(S.hit[v.id]||0)+1;
    if(v.chips>0){v.chips--;th.pouch++;v.robbed++;res.rob=v.id;
      // 털린 사람만 안다: 이번에 나를 찾아온 사람 중 맞방문하지 않은 누군가가 도둑
      const cand=vis[v.id].filter(id=>!paired(id)&&!mqSafe(S,v,mqById(S,id)));for(const id of cand)S.sus[v.id][id]+=1/cand.length;
      if(cand.length===1)S.know[v.id][cand[0]]='thief'; // 용의자가 하나뿐이면 털린 사람은 확실히 안다(12-08 벌주기)
      // 모두가 안다: 이번에 맞방문한 사람은 이번 도둑질을 하지 않았다
      for(const o of act){if(o===v)continue;const c2=act.filter(q=>q!==o&&!paired(q.id)&&!mqSafe(S,o,q));for(const q of c2)S.sus[o.id][q.id]+=.15/c2.length}}}
  const d=act.find(p=>p.role==='det');
  if(d){const q=mqById(S,visits[d.id]);S.know[d.id][q.id]=q.role==='thief'?'thief':'ok';res.det={id:q.id,thief:q.role==='thief'}}
  (S.log=S.log||[]).push({k:S.round+1,v:{...visits},steal:th?th.id:null,rob:res.rob});
  S.round++;return res;
}
// 투표 전 한마디(공개): 손님은 가장 의심하는 사람, 탐정은 아는 도둑, 도둑은 남을 민다. 없으면 null
function mqClaims(S){
  const R=S.R,out={},act=mqAct(S);
  for(const p of act){if(p.me)continue;const T=mqOthers(S,p).filter(q=>!mqSafe(S,p,q));if(!T.length){out[p.id]=null;continue}
    if(p.role==='thief'){out[p.id]=(p.type==='coward'&&R()<.5)?null:mqTop(shuffle(T,R),q=>(q.robbed?0:.5)+S.cnt[q.id]*.2+R()).id;continue}
    const k=p.role==='det'&&mqThiefKnown(S,p);
    if(k){out[p.id]=R()<(S.n<=6?.25:.6)?k:null;continue} // 탐정은 들킬까 봐 말을 아낀다(적은 인원일수록)
    if(p.type==='bluff'&&R()<.4){out[p.id]=T[Math.floor(R()*T.length)].id;continue}
    const best=mqTop(shuffle(T,R),q=>S.sus[p.id][q.id]);out[p.id]=S.sus[p.id][best.id]>0?best.id:null}
  return out;
}
// 봇 투표: 자기 의심 + 남의 한마디(겁쟁이·의리는 잘 따라간다). 확인된 사람은 안 찍는다
const MQ_FOLLOW={greedy:.2,safe:.3,calc:.25,bluff:.1,loyal:.4,fox:.1,coward:.6};
function mqVote(S,p,claims){
  const R=S.R,T=mqOthers(S,p),k=mqThiefKnown(S,p);
  if(k&&p.role!=='thief')return k; // 확실히 아는 도둑은 성격과 상관없이 찍는다(12-08: 여우가 잘나가는 사람을 찍어 83%였다)
  const sus=T.filter(q=>!mqSafe(S,p,q)),pool=sus.length?sus:T,said=id=>Object.entries(claims).filter(([a,b])=>b===id&&a!==p.id).length;
  if(p.role==='thief')return mqTop(shuffle(pool,R),q=>said(q.id)+R()).id;
  if(p.type==='fox'&&R()<.3)return mqTop(shuffle(pool,R),q=>q.chips).id; // 수상한 사람보다 잘나가는 사람
  return mqTop(shuffle(pool,R),q=>(p.type==='loyal'&&S.partner[p.id]===q.id?-9:0)+S.sus[p.id][q.id]*2+said(q.id)*(MQ_FOLLOW[p.type]||.6)+R()*1.2).id;
}
// 표 세기: 절반 넘게 같은 사람을 찍어야 고발된다(who). 온라인 친구 기기는 그 사람이 도둑인지 심판 값으로 받은 뒤 mqAccuse
function mqCount(S,votes){
  const act=mqAct(S),cnt={};for(const p of act){const t=votes[p.id];if(t&&t!==p.id&&act.some(q=>q.id===t))cnt[t]=(cnt[t]||0)+1}
  const max=Math.max(0,...Object.values(cnt)),tops=Object.keys(cnt).filter(id=>cnt[id]===max);
  return{cnt,who:tops.length===1&&max>act.length/2?tops[0]:null};
}
function mqAccuse(S,votes){
  const act=mqAct(S),{cnt,who}=mqCount(S,votes),res={cnt,who:null,thief:false,share:0,to:[]};
  if(!who)return res;
  const q=mqById(S,who);res.who=q.id;
  if(q.role==='thief'){ // 나머지 모두가 도둑의 칩(가진 칩 + 훔친 칩)을 똑같이 나눈다(나머지는 버림)
    const to=act.filter(p=>p!==q),all=q.chips+q.pouch,each=to.length?Math.floor(all/to.length):0;
    for(const p of to){p.chips+=each;p.got+=each}q.chips=0;q.pouch=0;q.out=true;res.thief=true;res.share=each;res.to=to.map(p=>p.id);
    const d=act.find(p=>p.role==='det');if(d){d.chips+=MQ_DET;res.det=d.id} // 탐정 보너스
    for(const p of S.P)S.know[p.id][q.id]='thief';
  }else{q.chips+=MQ_FALSE;q.clear=true}
  (S.log=S.log||[]).push({vote:1,k:S.round,v:{...votes},who:res.who,thief:res.thief});
  return res;
}
const mqScore=p=>p.chips+(p.role==='thief'&&!p.out?p.pouch*2:0); // 끝까지 안 잡힌 도둑은 훔친 칩을 2배로
const mqRank=S=>shuffle(S.P.slice(),S.R).sort((a,b)=>mqScore(b)-mqScore(a)).map(p=>p.id);
function mqSim(R,players){
  const S=mqNew(R,players);
  while(!mqOver(S)){const th=mqAct(S).find(p=>p.role==='thief'),st=!!th&&mqBotSteal(S,th),v={};for(const p of mqAct(S))v[p.id]=mqBotVisit(S,p,st);mqPlay(S,v,st);
    if(mqVoteNow(S)){const c=mqClaims(S),vt={};for(const p of mqAct(S))vt[p.id]=mqVote(S,p,c);mqAccuse(S,vt)}}
  return S;
}
// 판 기록(12-08): 가면, 라운드마다 누가 누구를 몰래 찾아갔는지(도둑이 훔친 방문 표시), 고발 때 누가 누구를 찍었는지. nm(id)=부를 이름
const mqWrap=(head,items)=>{const L=[];let cur=head;for(const it of items){if((cur+' '+it).length>60){L.push(cur);cur='   '+it}else cur+=' '+it}L.push(cur);return L};
function mqReview(S,nm){
  const th=S.P.find(p=>p.role==='thief'),d=S.P.find(p=>p.role==='det'),L=[`도둑 ${nm(th.id)} · 탐정 ${nm(d.id)} · 나머지 손님`];
  for(const x of S.log||[])L.push(...(x.vote?mqWrap(`${x.k}R 고발`,[...Object.entries(x.v).filter(([,t])=>t).map(([a,t])=>`${nm(a)}→${nm(t)}`),`⇒ ${x.who?nm(x.who)+(x.thief?' 도둑':' 손님'):'표 갈림'}`])
    :mqWrap(`${x.k}R`,Object.entries(x.v).map(([a,t])=>`${nm(a)}→${nm(t)}${a===x.steal&&x.rob?'(훔침)':''}`))));
  return L.length>40?[...L.slice(0,39),`(뒤 ${L.length-39}줄 생략)`]:L;
}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const mqTie=(S,o)=>{const c=(a,b)=>mqScore(b)-mqScore(a),P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
const EXPORT={mqTie,mqReview,mqOver,mqBotSteal,MQ_ROUNDS,MQ_START,MQ_FALSE,MQ_DET,MQ_VOTE,mqNew,mqAct,mqOthers,mqBotVisit,mqPlay,mqClaims,mqVote,mqAccuse,mqVoteNow,mqScore,mqRank,mqSim,mqSafe};
// CORE END

const MQ_ROLE={thief:'도둑',det:'탐정',guest:'손님'};
const MQ_TIP={thief:'찾아간 사람의 칩 1개를 훔쳐요. 훔치지 않고 손님인 척해도 돼요.',det:'찾아간 사람의 정체를 봐요. 도둑을 찾아내세요.',guest:'서로 찾아가면 둘 다 칩 1개. 도둑을 찾아 고발하세요.'};
const MQ_SAY={greedy:n=>`${n}, 딱 봐도 수상해.`,safe:n=>`${n} 쪽이 좀 걸려요.`,calc:n=>`확률상 ${n}입니다.`,bluff:n=>`범인은 ${n}! 감이 와.`,loyal:n=>`${n}, 솔직히 말해 봐요.`,fox:n=>`글쎄, ${n} 아닐까?`,coward:n=>`저, ${jo(n,'이','가')} 무서워요…`};
const MQ_IDK={greedy:'아직 모르겠군.',safe:'섣불리 말 안 할래요.',calc:'정보가 부족합니다.',bluff:'난 다 알지만 비밀이야.',loyal:'아무도 의심하고 싶지 않아요.',fox:'다들 수상한데?',coward:'저, 저는 모르겠어요…'};
const MQ_MASK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8c3-2 6-2 9 0 3-2 6-2 9 0-.5 5-3 8-6 8-1.6 0-2.4-1.5-3-3-.6 1.5-1.4 3-3 3-3 0-5.5-3-6-8z" fill="none" stroke="#e0c180" stroke-width="1.4" stroke-linejoin="round"/><circle cx="8" cy="10.5" r="1.4" fill="#e0c180"/><circle cx="16" cy="10.5" r="1.4" fill="#e0c180"/></svg>';

LS.register({
  id:'masque',title:'가면 무도회',cat:'main',players:8,range:[5,8],
  sim(R,players){const S=mqSim(R,players),score={};for(const p of S.P)score[p.id]=mqScore(p);const o=mqRank(S);return{order:o,tie:mqTie(S,o),score}},
  desc:'숨은 도둑과 탐정. 방문과 고발로 정체를 밝혀요.',
  goal:"칩을 가장 많이(도둑은 끝까지 숨기)",core:["몰래 도둑 1명·탐정 1명, 나머지는 손님이에요.","매 라운드 한 사람을 찾아가요. 서로 찾아가면 둘 다 +1, 도둑이 오면 −1.","3라운드마다 고발 투표. 도둑을 잡으면 도둑 칩을 나눠요."],
  ref:`<h4>칩 규칙</h4><table><tr><td>서로 찾아감</td><td>둘 다 +1</td></tr><tr><td>도둑이 찾아옴</td><td>−1 (칩이 0개면 안 털려요). 도둑이 훔친 라운드엔 맞방문이어도 +1이 없어요.</td></tr>
<tr><td>도둑 고발 성공</td><td>도둑의 칩 + 훔친 칩을 나머지가 똑같이 나눠요(나머지는 버림). 탐정 +${MQ_DET}. 바로 끝나요.</td></tr><tr><td>억울한 고발</td><td>고발된 손님 +${MQ_FALSE}, 손님으로 확인돼요.</td></tr><tr><td>끝까지 안 잡힌 도둑</td><td>훔친 칩 ×2</td></tr></table>
<p class="mu">고발 투표는 ${MQ_VOTE.join('·')}라운드 뒤. 절반 넘게 같은 사람을 찍어야 고발돼요.</p>
<h4>얼굴 표시</h4><table><tr><td>+1 / −1</td><td>이번 라운드 맞방문 / 털림</td></tr><tr><td>왔음 N</td><td>그 사람이 나를 찾아온 횟수</td></tr><tr><td>의심 N</td><td>내가 털린 라운드에 맞방문 없이 찾아온 횟수</td></tr><tr><td>손님 확인</td><td>억울한 고발이나 탐정 조사로 손님이 확실한 사람</td></tr><tr><td>도둑!</td><td>확실히 아는 도둑</td></tr></table>`,
  rules:`<ol><li>몰래 <b>도둑 1</b>, <b>탐정 1</b>, 나머지는 <b>손님</b>이에요. 모두 칩 ${MQ_START}개로 시작해요.</li>
<li>매 라운드 모두 한 사람을 <b>몰래 찾아가요</b>. 서로 찾아가면 둘 다 칩 1개를 받아요.</li>
<li>도둑이 찾아간 사람은 <b>칩 1개를 도둑맞아요</b>. 도둑은 안 훔치고 손님인 척해도 돼요. 털린 사람은 그 라운드에 누가 찾아왔는지 알아요.</li>
<li>탐정은 찾아간 사람이 도둑인지 봐요.</li>
<li>3라운드마다 <b>고발 투표</b>. 절반 넘게 같은 사람을 찍으면 고발돼요. 도둑이면 도둑의 칩을 모두 나누고(탐정은 ${MQ_DET}개 더) 게임이 끝나요. 아니면 억울한 사람이 칩 ${MQ_FALSE}개를 받아요.</li>
<li>${MQ_ROUNDS}라운드 뒤 칩이 가장 많은 사람이 1위. 끝까지 안 잡힌 도둑은 훔친 칩을 <b>2배</b>로 세요.</li></ol>`,
  intro:{kick:'GAME 11',slides:[
    {art:`<div class="tcard"><div class="kick">GAME 11</div><div class="tt serif">가면 무도회</div><div class="ts">MAIN GAME · 참가자 8인</div><div class="ln2"></div></div>`,line:'열한 번째 게임을 소개하겠습니다.'},
    {art:`<div class="masque-demo">${[['도둑',1,'thief'],['탐정',1,'det'],['손님','나머지','guest']].map(([t,n,c],i)=>`<div class="masque-dm masque-${c}" style="animation-delay:${i*120}ms">${MQ_MASK}<b>${t}</b><i>${n}${typeof n==='number'?'명':''}</i></div>`).join('')}</div>`,
     line:'가면 속 정체는 도둑 한 명, 탐정 한 명, 나머지는 손님입니다.',memo:'자기 정체는 자기만 압니다. 모두 칩 다섯 개로 시작합니다.'},
    {art:`<div class="masque-flow">${mono(BOTS.find(b=>b.id==='salt'))}<div><b>⇄</b><span>맞방문 +1씩</span></div>${mono(BOTS.find(b=>b.id==='loyal'))}</div>`,
     line:'매 라운드 한 사람을 몰래 찾아갑니다. 서로 찾아가면 둘 다 칩 한 개를 받습니다.'},
    {art:`<div class="masque-flow">${mono(BOTS.find(b=>b.id==='fox'))}<div><b>→</b><span>1칩 훔침</span></div>${mono(BOTS.find(b=>b.id==='rabbit'))}</div>`,
     line:'도둑이 찾아간 사람은 칩 한 개를 도둑맞습니다. 도둑은 훔치지 않고 손님인 척할 수도 있습니다.',memo:'털린 사람은 그 라운드에 누가 찾아왔는지 압니다.'},
    {art:`<div class="masque-demo"><div class="masque-dm masque-det">${MQ_MASK}<b>탐정</b><i>찾아간 사람의 정체를 봄</i></div></div>`,
     line:'탐정은 찾아간 사람이 도둑인지 아닌지 봅니다.',memo:'라운드 중엔 말이 없습니다. 누가 누구를 찾아갔는지와 칩의 흐름으로 추리하십시오.'},
    {art:`<div class="tlw"><div class="castrow">${CAST.map(p=>mono(p)).join('')}</div><div class="kick">PLAYERS 8</div></div>`,line:'세 라운드마다 고발 투표를 합니다. 도둑이 잡히면 게임이 끝납니다. 그럼, 게임을 시작하겠습니다.',memo:'잡힌 도둑의 칩은 모두가 나눕니다. 끝까지 안 잡힌 도둑은 훔친 칩을 두 배로 셉니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.masque-role{display:flex;align-items:center;gap:8px;border:1px solid var(--line);border-radius:12px;padding:6px 10px;margin:2px 0 8px;font-size:12px;line-height:1.35;color:var(--mu)}
.masque-role svg{width:26px;height:26px;flex:none}
.masque-role b{display:block;font-size:14px;color:var(--gold2)}
.masque-role.masque-thief{border-color:rgba(224,87,77,.5)}.masque-role.masque-thief b{color:var(--red)}
.masque-role.masque-det b{color:#9fc7ff}
.masque-ps{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:8px}
.masque-p{border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:7px 2px 4px;text-align:center;background:rgba(255,255,255,.02);position:relative;min-height:86px;width:100%;color:inherit;font:inherit}
button.masque-p{border-color:var(--line);background:linear-gradient(180deg,#18181e,#0f0f13)}
button.masque-p[aria-pressed="true"]{border-color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.35),0 0 18px rgba(201,164,92,.3)}
.masque-p .mono{margin:0 auto 2px}
.masque-p .masque-nm{font-size:11.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.masque-p .masque-c{font-size:11px;color:var(--mu)}.masque-p .masque-c b{color:var(--tx)}
.masque-p .masque-tg{display:flex;gap:2px;justify-content:center;flex-wrap:wrap;min-height:15px;margin-top:2px}
.masque-tg i{font-style:normal;font-size:11px;font-weight:800;border-radius:4px;padding:0 3px;line-height:14px;background:#2a2a30;color:var(--mu)}
.masque-tg i.masque-bad{background:var(--red);color:#fff}.masque-tg i.masque-ok{background:var(--grn);color:#1a140a}.masque-tg i.masque-gd{background:var(--gold2);color:#1a140a}
.masque-p .masque-bd{position:absolute;top:-7px;right:3px;font-size:11px;font-weight:900;border-radius:6px;padding:0 4px;line-height:16px;background:var(--grn);color:#1a140a}
.masque-p .masque-bd.masque-bad{background:var(--red);color:#fff}
.masque-p .masque-bd.masque-v{background:var(--gold2)}
.masque-p.masque-me{border-color:rgba(236,210,154,.45)}
.masque-p.masque-out{opacity:.45}
.masque-key{font-size:11px;color:var(--mu);text-align:center;margin:-4px 0 8px;line-height:1.35}.masque-key:empty{display:none}
.masque-demo{display:flex;gap:12px;justify-content:center}
.masque-dm{display:grid;justify-items:center;gap:3px;border:1px solid var(--line);border-radius:12px;padding:10px 10px 8px;min-width:78px;animation:fin .4s backwards;background:linear-gradient(180deg,#18181e,#0f0f13)}
.masque-dm svg{width:34px;height:34px}
.masque-dm b{font-size:16px;color:var(--gold2)}.masque-dm i{font-style:normal;font-size:11.5px;color:var(--mu)}
.masque-dm.masque-thief b{color:var(--red)}.masque-dm.masque-det b{color:#9fc7ff}
.masque-flow{display:flex;align-items:center;gap:16px}
.masque-flow .mono{width:46px;height:46px;font-size:18px}
.masque-flow div{text-align:center}.masque-flow b{display:block;font-size:26px;color:var(--gold2)}.masque-flow span{font-size:12px;color:var(--mu)}
@media (max-height:740px){.masque-p{min-height:0;padding:5px 2px 3px}.masque-role{padding:4px 10px;margin-bottom:6px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    // 가면은 숨긴 값: 방장 기기만 아는 무작위(ctx.hs — 혼자 하기는 ctx.R 그대로)로 나누고 각자 자기 가면만 받는다(see, 0 손님·1 도둑·2 탐정 — 길이가 같아 잠근 값으로 안 샘).
    //  친구 기기는 남의 가면을 손님으로 둔 채(판정에 안 씀) 방장이 알려 주는 라운드 결과로 판을 맞추고, 도둑이 잡히거나 판이 끝나면 공개된다
    const DR=await ctx.hs('dl'),RL=['guest','thief','det'],S=mqNew(DR||ctx.R,ctx.players),n=S.n,six=id=>S.P.findIndex(p=>p.id===id);
    for(const[i,p]of S.P.entries()){const r=await ctx.act(null,'r'+i,()=>RL.indexOf(p.role),{hide:true,see:p.id,ok:v=>v===0||v===1||v===2});if(!DR)p.role=RL[r??0]}
    const me=S.P.find(p=>p.me),info=id=>ctx.players.find(p=>p.id===id),nm=id=>info(id).name,dn=id=>{const n=nm(id);return n==='나'?'당신':n}; // dn: 딜러가 부르는 이름(닉네임이 있으면 닉네임)
    const line=async(id,t)=>{ctx.say(id,t);await ctx.wait(900+t.length*40)}; // 줄 간격 0.9초 + 글자당 0.04초
    ctx.body.innerHTML=`<div class="masque-role masque-${me.role}">${MQ_MASK}<div><b></b><span></span></div></div><div class="masque-ps"></div><p class="masque-key"></p>`;
    ctx.body.appendChild(ctx.talk);
    const roleBox=ctx.body.querySelector('.masque-role'),ps=ctx.body.querySelector('.masque-ps'),key=ctx.body.querySelector('.masque-key');
    const hot={}; // 내가 털린 라운드에 나를 찾아온 횟수(내 의심 메모)
    const role=()=>{roleBox.querySelector('b').textContent=`당신은 ${MQ_ROLE[me.role]}`+(me.role==='thief'?` · 훔친 칩 ${me.pouch}`:'');
      roleBox.querySelector('span').textContent=MQ_TIP[me.role]};
    // marks: {id:[글, 색]} 위 오른쪽 표시, pick: 고를 수 있으면 선택한 id(없으면 '')
    const draw=(marks={},pick=null,reveal=false)=>{const keys=new Set();ps.innerHTML=S.P.map(p=>{const q=info(p.id),k=S.know.me[p.id],tg=[];
      if(reveal||p.me&&p.role!=='guest')tg.push([MQ_ROLE[p.role],p.role==='thief'?'masque-bad':p.role==='det'?'masque-gd':'']);
      else if(p.out)tg.push(['잡힌 도둑','masque-bad']);
      else if(!p.me){if(k)tg.push([k==='thief'?'도둑!':'손님 확인',k==='thief'?'masque-bad':'masque-ok']);else if(p.clear)tg.push(['손님 확인','masque-ok']);
        if(S.book.me[p.id])tg.push(['왔음 '+S.book.me[p.id],'','왔음 N = 나를 찾아온 횟수']);if(hot[p.id])tg.push(['의심 '+hot[p.id],'masque-bad','의심 N = 털린 라운드에 찾아온 횟수'])}
      const m=marks[p.id],inner=`${m?`<span class="masque-bd ${m[1]||''}">${m[0]}</span>`:''}${mono(q,1)}<div class="masque-nm">${esc(nm(p.id))}</div><div class="masque-c">${ctx.ico('chip',null,'칩')} <b>${p.chips}</b></div><div class="masque-tg">${tg.map(([t,c,d])=>(d&&keys.add(d),`<i class="${c}"${d?` title="${d}"`:''}>${t}</i>`)).join('')}</div>`;
      const cls='masque-p'+(p.me?' masque-me':'')+(p.out?' masque-out':'');
      return pick!==null&&!p.me&&!p.out?`<button class="${cls}" data-id="${p.id}" aria-pressed="${pick===p.id}">${inner}</button>`:`<div class="${cls}">${inner}</div>`}).join('');key.textContent=[...keys].sort().join(' · ')};
    // 카드 하나 고르기 → 단추(들) 중 하나 누르기. btns: [[글, 값, ghost]]
    const choose=(hint,btns)=>ctx.input(res=>{let sel='';
      const set=()=>{draw({},sel);ctx.bar.querySelectorAll('button').forEach(b=>b.disabled=!sel)};
      ps.onclick=e=>{const t=e.target.closest('button[data-id]');if(!t)return;sel=t.dataset.id;set()};
      ctx.hint(hint);ctx.bar.innerHTML=btns.map(([t,,g])=>`<button class="btn${g?' ghost':''}">${t}</button>`).join('');
      [...ctx.bar.children].forEach((b,i)=>b.onclick=()=>{if(sel)res([sel,btns[i][1]])});set()});
    const next=async label=>{if(ctx.auto)await ctx.wait(100);else await ctx.input(res=>{ctx.bar.innerHTML=`<button class="btn">${label}</button>`;ctx.bar.firstChild.onclick=()=>res()});ctx.bar.innerHTML=''};
    role();draw();
    ctx.card({kick:'당신의 가면',big:MQ_ROLE[me.role],sm:MQ_TIP[me.role]});
    await ctx.wait(1900);
    // 친구 기기: 방장(심판)이 알려 준 이번 라운드 결과로 내 판을 맞춘다 — mqPlay에서 내 시점 몫(공개: 맞방문 짝·털린 사람, 나만: 나를 찾아온 사람·탐정 결과)
    const see=(mine,st,rob,pairs,came,det)=>{
      const act=mqAct(S),paired=id=>pairs.some(x=>x.includes(id));
      S.prev.me=mine;S.last.me=came;for(const id of came)S.book.me[id]++;
      for(const[a,b]of pairs)for(const[x,y]of[[a,b],[b,a]]){const q=mqById(S,x);q.chips++;q.pairs++;S.partner[x]=y}
      for(const p of act)if(S.partner[p.id]&&!paired(p.id))delete S.partner[p.id];
      if(me.role==='thief'&&st)S.hit[mine]=(S.hit[mine]||0)+1;
      if(rob){const v=mqById(S,rob);v.chips--;v.robbed++;S.robs=(S.robs||0)+1;if(me.role==='thief')me.pouch++;
        const c2=v===me?came.filter(id=>!paired(id)&&!mqSafe(S,me,mqById(S,id))):act.filter(q=>q!==me&&!paired(q.id)&&!mqSafe(S,me,q)).map(q=>q.id);
        for(const id of c2)S.sus.me[id]+=(v===me?1:.15)/c2.length;if(v===me&&c2.length===1)S.know.me[c2[0]]='thief'}
      if(det)S.know.me[det.id]=det.thief?'thief':'ok';
      (S.log=S.log||[]).push({k:S.round+1,v:null,steal:null,rob});S.round++};
    const mi=S.P.indexOf(me),vok=p=>v=>Array.isArray(v)&&v.length===2&&Number.isInteger(v[0])&&v[0]>=0&&v[0]<n&&S.P[v[0]]!==p&&!S.P[v[0]].out&&typeof v[1]==='boolean'&&(!v[1]||p.role==='thief');
    const pp=s=>(s.match(/../g)||[]).map(x=>[S.P[+x[0]].id,S.P[+x[1]].id]); // 맞방문 짝 '0312' → [[id,id],…]
    while(!mqOver(S)){
      const k=S.round+1,th=mqAct(S).find(p=>p.role==='thief');
      ctx.pill(`${k}/${MQ_ROUNDS} 라운드`);role();draw();ctx.picked(null);
      ctx.say(null,k===1?`1라운드. 찾아갈 사람을 몰래 고르십시오. 서로 찾아가면 둘 다 칩 1개를 받습니다.`:`${k}라운드. 찾아갈 사람을 몰래 고르십시오.`);
      // 방문은 숨긴 값(hide — 정한 사람과 방장만 앎): [찾아갈 자리, 훔치나]. 봇 도둑이 훔칠지는 내 선택 전에 정한다(사람 도둑은 자기 값으로)
      let st=th&&!th.me&&th.type!=='human'?mqBotSteal(S,th):false;
      const vk='v'+k,mv=await ctx.act(me.id,vk,ctx.auto?async()=>{await ctx.wait(100);if(th&&th.me)st=mqBotSteal(S,th);return[six(mqBotVisit(S,me,st)),me.role==='thief'&&st]}
        :async()=>{const[id,v]=await choose(me.role==='thief'?'한 명을 고르세요. 찾아가서 훔칠지, 손님인 척 그냥 찾아갈지도 골라요.':'한 명을 고르세요. 그 사람을 찾아가요. 누가 누구를 골랐는지는 아무도 미리 못 봐요.',
          me.role==='thief'?[['그냥 방문',false,1],['훔치기',true]]:[['찾아가기',0]]);return[six(id),me.role==='thief'&&v]},{hide:true,ok:vok(me)});
      const mine=S.P[mv[0]].id;if(me.role==='thief')st=mv[1];
      ps.onclick=null;ctx.hint('');ctx.bar.innerHTML='';
      // 몰래 고르기: 나부터 ✓, 남은 사람은 한 명씩(생각 시간은 f를 부를 때 먼저 뽑아 혼자 할 때 무작위 순서가 예전과 같음) → 모두 고르면 공개. 친구 기기는 남의 방문을 모름(null)
      ctx.picked('me');const got={me:mine};let ch=Promise.resolve();
      await Promise.all(mqAct(S).filter(p=>!p.me).map(p=>ctx.act(p.id,vk,()=>{const ms=600+ctx.R()*400;return ch=ch.then(()=>ctx.think(p.id,ms)).then(()=>{const s=p.role==='thief'&&(p.type==='human'?mqBotSteal(S,p):st);return[six(mqBotVisit(S,p,s)),s]})},{hide:true,ok:vok(p)})
        .then(v=>{if(!v)return;got[p.id]=S.P[v[0]].id;if(p.role==='thief')st=v[1];ctx.picked(p.id)})));
      // 결과: 방장(혼자 하기) 기기가 mqPlay로 계산 → 공개(털린 자리, 맞방문 짝), 각자에게만(see): 나를 찾아온 자리 표시 + 탐정 결과('01001'+'t'·'g'·'-', 길이가 늘 같음)
      const V=Object.fromEntries(mqAct(S).map(p=>[p.id,got[p.id]])),came=mqAct(S).filter(p=>V[p.id]==='me').map(p=>p.id); // 이번 라운드 나를 찾아온 사람
      let r=DR&&mqPlay(S,V,st);
      const pv=await ctx.act(null,'p'+k,()=>[r.rob?six(r.rob):-1,r.pairs.map(x=>x.map(six).join('')).join('')],
        {ok:v=>Array.isArray(v)&&v.length===2&&Number.isInteger(v[0])&&v[0]>=-1&&v[0]<n&&typeof v[1]==='string'&&/^\d*$/.test(v[1])&&v[1].length%2===0&&new Set(v[1]).size===v[1].length&&[...v[1]].every(d=>+d<n)&&pp(v[1]).every(x=>!x.includes('me')||x.includes(mine))});
      const sv=await Promise.all(S.P.map((p,i)=>ctx.act(null,'s'+k+'n'+i,()=>S.P.map(q=>S.last[p.id].includes(q.id)?1:0).join('')+(p.role==='det'&&r.det?r.det.thief?'t':'g':'-'),
        {hide:true,see:p.id,ok:v=>typeof v==='string'&&v.length===n+1&&/^[01]+[-tg]$/.test(v)&&v[mi]==='0'&&(v[n]==='-')===(me.role!=='det')})));
      if(!DR){const s=sv[mi],c=S.P.filter((q,j)=>s[j]==='1').map(q=>q.id);came.push(...c);
        r={pairs:pp(pv[1]),rob:pv[0]<0?null:S.P[pv[0]].id,det:s[n]==='-'?null:{id:mine,thief:s[n]==='t'}};see(mine,st,r.rob,r.pairs,c,r.det)}
      ctx.turn(null,'방문 공개');const marks={};
      for(const[a,b]of r.pairs){marks[a]=marks[b]=['+1']}
      if(r.rob){marks[r.rob]=['−1','masque-bad'];if(r.rob==='me')for(const id of came)if(!r.pairs.some(x=>x.includes(id)))hot[id]=(hot[id]||0)+1}
      draw(marks);role();
      // 결과는 한 줄로(이 라운드 대사 3줄까지: 안내·결과·내 메모)
      if(r.rob==='me')ctx.flash('도둑맞음','bad','칩 1개를 잃었습니다');
      await line(null,(r.pairs.length?`서로 찾아간 짝: ${r.pairs.map(([a,b])=>dn(a)+'·'+dn(b)).join(', ')}(칩 1개씩). `:'서로 찾아간 짝은 없습니다. ')+(r.rob?`${jo(dn(r.rob),'이','가')} 칩 1개를 도둑맞았습니다.`:'아무도 도둑맞지 않았습니다.'));
      if(me.role==='det'&&r.det)await line('me',`(탐정 수첩) ${nm(r.det.id)}: ${r.det.thief?'도둑입니다!':'손님입니다.'}`);
      else if(r.rob==='me')await line('me',came.length?`(내 메모) 나를 찾아온 사람: ${came.map(nm).join(', ')}`:'(내 메모) 아무도 안 왔는데…?');
      if(mqVoteNow(S)){ // 6라운드 뒤 투표도 연다(sim과 같게 — 12-18 점검 3번: 빠져서 도둑 1위가 봇끼리 14%·화면 52%)
        await next('고발 투표로');
        ctx.pill(`${S.round}/${MQ_ROUNDS} 고발`);
        ctx.say(null,'고발 투표입니다. 절반 넘게 같은 사람을 찍어야 고발됩니다.');
        // 봇의 한마디는 방장 기기가 정해 공개(자리 번호, 없으면 -1). 사람 자리는 한마디 없음
        const cl=await ctx.act(null,'c'+k,()=>{const c=mqClaims(S);return S.P.map(p=>p.type!=='human'&&c[p.id]?six(c[p.id]):-1)},{ok:v=>Array.isArray(v)&&v.length===n&&v.every((x,j)=>x===-1||Number.isInteger(x)&&x>=0&&x<n&&x!==j&&!S.P[x].out)});
        const c={},said={};S.P.forEach((p,j)=>{if(!p.me&&!p.out&&p.type!=='human')c[p.id]=cl[j]<0?null:S.P[cl[j]].id});
        for(const id in c)if(c[id])said[c[id]]=(said[c[id]]||0)+1;
        const talkers=shuffle(Object.keys(c),TK(1,k)).slice(0,2);
        await ctx.wait(900);
        for(const id of talkers){const p=S.P.find(x=>x.id===id);await line(id,c[id]?MQ_SAY[p.type](nm(c[id])):MQ_IDK[p.type])}
        const sm={};for(const id in said)sm[id]=['지목 '+said[id],'masque-v'];draw(sm);
        // 고발 투표: 모두 몰래 동시에(secret, 내 것부터 — 모두 내면 공개). 봇은 방장 기기가
        const ak='a'+k,aok=p=>v=>Number.isInteger(v)&&v>=0&&v<n&&S.P[v]!==p&&!S.P[v].out;
        const myV=S.P[await ctx.act(me.id,ak,ctx.auto?async()=>{await ctx.wait(100);return six(mqVote(S,me,c))}:async()=>{ps.onclick=null;const[id]=await ctx.input(res=>{let sel='';
          const set=()=>{draw(sm,sel);ctx.bar.firstChild.disabled=!sel};
          ps.onclick=e=>{const t=e.target.closest('button[data-id]');if(!t)return;sel=t.dataset.id;set()};
          ctx.hint('도둑을 찍으세요. 지목 숫자는 다른 사람들이 의심한 수예요.');ctx.bar.innerHTML='<button class="btn">고발하기</button>';
          ctx.bar.firstChild.onclick=()=>{if(sel)res([sel])};set()});return six(id)},{secret:true,ok:aok(me)})].id;
        ps.onclick=null;ctx.hint('');ctx.bar.innerHTML='';
        ctx.picked(null);ctx.picked('me');const gv={me:myV};let cv=Promise.resolve();
        await Promise.all(mqAct(S).filter(p=>!p.me).map(p=>ctx.act(p.id,ak,()=>{const ms=600+ctx.R()*400;return cv=cv.then(()=>ctx.think(p.id,ms)).then(()=>six(mqVote(S,p,c)))},{secret:true,ok:aok(p)})
          .then(v=>{gv[p.id]=S.P[v].id;ctx.picked(p.id)})));
        const vt=Object.fromEntries(mqAct(S).map(p=>[p.id,gv[p.id]]));
        // 고발된 사람이 도둑인지는 숨은 값이라 심판 값으로: 도둑이면 탐정 자리(탐정 보너스), 아니면 -1. 친구 기기는 가면·훔친 칩을 채운 뒤 mqAccuse
        const who=mqCount(S,vt).who,tv=who==null?-1:await ctx.act(null,'x'+k,()=>mqById(S,who).role==='thief'?S.P.findIndex(p=>p.role==='det'):-1,
          {ok:v=>Number.isInteger(v)&&v>=-1&&v<n&&(v<0?!(who==='me'&&me.role==='thief'):S.P[v].id!==who&&(me.role!=='det'||S.P[v]===me)&&(me.role==='thief'?who==='me':who!=='me'))});
        if(tv>=0&&!DR){const q=mqById(S,who);if(q!==me)q.pouch=S.robs||0;q.role='thief';S.P[tv].role='det'}
        const a=mqAccuse(S,vt),vm={};for(const id in a.cnt)vm[id]=[a.cnt[id]+'표','masque-v'];
        draw(vm);role();ctx.turn(null,'투표 공개');ctx.picked(null);
        if(a.who)ctx.flash(a.thief?'도둑 검거':'헛짚음',a.thief===(me.role!=='thief')?'good':'bad',`${dn(a.who)} · ${a.thief?'도둑':'손님'}`);
        if(a.who&&a.thief)ctx.out(a.who);
        if(!a.who)await line(null,'표가 갈렸습니다. 아무도 고발되지 않았습니다.');
        else if(a.thief){await line(null,`${jo(dn(a.who),'은','는')} 도둑이었습니다! 도둑의 칩을 ${a.share}개씩 나눕니다.`);if(a.who!=='me'&&mqById(S,a.who).type!=='human')await line(a.who,'…가면이 벗겨졌네.')}
        else await line(null,`${jo(dn(a.who),'은','는')} 손님이었습니다. 억울한 ${dn(a.who)}에게 칩 ${MQ_FALSE}개를 드립니다.`);
      }
      if(!mqOver(S))await next('다음 라운드');
    }
    // 판 끝: 가면과 라운드마다 방문(자리 번호 한 줄, 도둑이 훔쳤으면 끝에 s) 공개(심판 값) → 친구 기기는 가면·훔친 칩·판 기록을 채운다
    const rs=(S.log||[]).filter(x=>!x.vote);
    const fin=await ctx.act(null,'end',()=>[six(S.P.find(p=>p.role==='thief').id),six(S.P.find(p=>p.role==='det').id),...rs.map(x=>S.P.map(p=>six(x.v[p.id])).join('')+(x.steal?'s':''))],
      {ok:v=>Array.isArray(v)&&v.length===2+rs.length&&v.slice(0,2).every(x=>Number.isInteger(x)&&x>=0&&x<n)&&v[0]!==v[1]&&(v[0]===mi)===(me.role==='thief')&&(v[1]===mi)===(me.role==='det')
        &&(!S.P.some(p=>p.out)||S.P[v[0]].out)&&v.slice(2).every(s=>typeof s==='string'&&RegExp(`^[0-${n-1}]{${n}}s?$`).test(s)&&[...s.slice(0,n)].every((d,j)=>+d!==j))});
    if(!DR){S.P.forEach((p,j)=>p.role=j===fin[0]?'thief':j===fin[1]?'det':'guest');const t=S.P[fin[0]];if(!t.out&&t!==me)t.pouch=S.robs||0;
      rs.forEach((x,j)=>{const s=fin[j+2];x.v=Object.fromEntries(S.P.map((p,q)=>[p.id,S.P[+s[q]].id]));x.steal=s[n]==='s'?t.id:null})}
    const thief=S.P.find(p=>p.role==='thief');
    draw({},null,true);
    await line(null,thief.out?'도둑이 잡혀 무도회가 끝났습니다.':`끝까지 숨은 도둑은 ${jo(dn(thief.id),'이었','였')}습니다. 훔친 칩 ${thief.pouch}개를 2배로 셉니다.`);
    await next('결과 보기');
    const score={};for(const p of S.P)score[p.id]=mqScore(p);
    // 끝 순위(동점은 무작위)는 심판 값으로 — 온라인 기기마다 같게. 남이 보낸 순서는 점수 순서가 맞는지 검사
    const ix=await ctx.act(null,'rk',()=>mqRank(S).map(six),{ok:v=>Array.isArray(v)&&v.length===n&&new Set(v).size===n&&v.every((i,j)=>Number.isInteger(i)&&i>=0&&i<n&&(!j||mqScore(S.P[v[j-1]])>=mqScore(S.P[i])))});
    ctx.done({order:ix.map(i=>S.P[i].id),tie:mqTie(S,ix.map(i=>S.P[i].id)),score,unit:'칩',mine:[['칩',mqScore(me)],['내 가면',MQ_ROLE[me.role]],['맞방문',me.pairs+'번'],['도둑맞음',me.robbed+'번']],review:mqReview(S,id=>id==='me'?'나':nm(id))});
  }
});
})();

;// ── games/market.js
(()=>{
// CORE START — 마감 장터 규칙(화면과 상관없음, sim/market.test.js가 이 구간을 읽는다)
// 물건 3종, 물건마다 손님 수가 공개된다. 각자 물건마다 상자 하나씩(안 내도 됨) 몇 칩(1~6)에 낼지 몰래 정한다.
// (한 물건에 싼 상자를 몰아 내면 늘 팔려서 필승법이 됐다 → 물건마다 하나, 2026-12-06)
// 상자마다 원가 1칩을 먼저 낸다. 물건마다 싼 상자부터 손님 수만큼 팔려 값만큼 받는다.
// 같은 값이 남은 손님보다 많으면 그 값끼리 매출을 나눈다(버림). 안 팔린 상자는 원가만 날린다
const MK_ROUNDS=5,MK_START=10,MK_BOX=3,MK_PMAX=6,MK_G=3;
function mkNew(R,players){
  const P=players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,chips:MK_START,sold:0,unsold:0,earn:0,home:null,mood:(R()-.5)*1.6}));
  return{R,n:P.length,round:0,P,cust:[],hist:[]};
}
// 이번 라운드 손님 수(물건마다 인원의 15~100%, 최소 1). 물건마다 차이가 커야 값 눈치가 산다
// 장 분위기(S.tone): 라운드마다 봇들 값이 다 같이 ±1칩 안에서 오르내린다. 봇마다 따로 흔들리면 인원이 많을수록 평균이 굳어
// '지난 판 값 바로 아래'만 노리는 사람이 6~7명에서 공정 몫 2배를 넘었다(12-06)
function mkDeal(S){S.cust=Array.from({length:MK_G},()=>Math.max(1,Math.round(S.n*(.15+.85*S.R()))));S.tone=(S.R()-.5)*2;return S.cust}
// 입력 검사: 물건마다 상자 하나(가진 칩보다 많이는 못 냄), 물건 0~2, 값 1~6 정수
function mkFix(list,chips=MK_BOX){
  const out=[];for(const b of Array.isArray(list)?list:[]){if(out.length>=Math.min(MK_BOX,chips))break;const g=+b.g,p=+b.p;
    if(Number.isInteger(g)&&g>=0&&g<MK_G&&Number.isInteger(p)&&p>=1&&p<=MK_PMAX&&!out.some(x=>x.g===g))out.push({g,p})}
  return out;
}
const mkCl=(v,a,b)=>Math.max(a,Math.min(b,v));
const mkLead=S=>S.P.reduce((a,b)=>b.chips>a.chips?b:a);
// 이번 마감가 어림(공개 정보만): 지난 라운드들의 실제 마감가를 '손님 ÷ 인원' 비율로 옮겨 평균 낸다. 처음엔 손님 수로
const mkRk=c=>[0,1,2].sort((a,b)=>c[b]-c[a]||a-b);
function mkGuess(S,g){
  const r=S.cust[g]/S.n;let s=.4+3.2*r+.6,w=1; // 처음 어림
  for(const h of S.hist)for(let j=0;j<MK_G;j++){const d=Math.abs(h.cust[j]/S.n-r);if(d<.35){const k=1.2-d*3,ok=h.lines[j].filter(x=>x.got>=0);
    s+=k*(ok.length?(h.cut[j]+ok.reduce((a,x)=>a+x.p,0)/ok.length)/2:1);w+=k}} // 마감가와 팔린 값 평균의 중간
  return s/w;
}
// 1등(나 말고 칩이 가장 많은 사람)의 버릇: 지난 두 라운드 같은 순위 물건에 '같은 값' 또는 '손님 수 + 같은 수'로 냈으면 이번 값을 어림
function mkHabit(S,p,g){
  const L=S.P.filter(q=>q!==p).reduce((a,b)=>b.chips>a.chips?b:a);if(L.chips<=p.chips||S.hist.length<2)return 0;
  const rk=mkRk(S.cust).indexOf(g),[h1,h2]=S.hist.slice(-2),v=h=>{const j=mkRk(h.cust)[rk],x=(h.box[L.id]||[]).find(b=>b.g===j);return x?[x.p,x.p-h.cust[j]]:null};
  const a=v(h1),b=v(h2);if(!a||!b)return 0;
  return a[0]===b[0]?a[0]:a[1]===b[1]?mkCl(S.cust[g]+a[1],1,MK_PMAX):0;
}
// 봇 상자(12-07 고침): 남들이 물건마다 상자를 내 온 비율(공개 기록)로 '나까지 들어가면 손님이 남을지' 어림해 물건마다 낼지 정한다
// (성격마다 대담함 MK_F). 값은 어림 마감가 −0.5 ± 성격·기분·흔들림, 신중·겁쟁이는 손님이 남아 보이면 값을 올린다.
// 계산·여우는 1등의 늘 같은 값을 1칩 밑으로 끊고, 의리는 단골 물건을 늘 내고, 여우는 가끔 1등이 판 값 −1, 허세는 크게 흔든다.
// (12-07 전: 남의 상자 수를 안 보고 늘 2~3개를 내서, 4인 판 겁쟁이 셋 상대로 '모두 2칩' 62%·'손님+1칩' 71%가 이겼다)
const MK_OFF={greedy:.3,safe:-.3,calc:-.1,bluff:0,loyal:0,fox:0,coward:-.5};
const MK_F={greedy:3,safe:1.6,calc:2.2,bluff:2.4,loyal:2.3,fox:2.2,coward:1.6}; // 낼 확률 = 대담함 × 손님 ÷ (남의 상자 어림 + 1)
const MK_UP={safe:.45,coward:.45}; // 손님이 남아 보일 때 값 올림
const MK_CUT={calc:.8,fox:.8,greedy:.3,safe:.4,bluff:.15,loyal:.1,coward:.2}; // 1등 버릇을 끊을 확률
const mkRate=(S,q)=>S.hist.length?S.hist.reduce((a,h)=>a+(h.box[q.id]||[]).length,0)/S.hist.length/MK_G:.75; // q가 물건 하나에 상자를 낸 비율(처음엔 0.75)
function mkBot(S,p){
  const R=S.R,t=p.type,c=S.cust,last=S.hist[S.hist.length-1],out=[],home=p.home!=null?p.home:mkRk(c)[0];
  // 3인 판은 남는 손님이 많아 더 대담하게, 5명 이상이면 신중·겁쟁이는 상자 2개까지(가장 싼 둘이 큰 판을 휩쓸었다)
  const oth=S.P.reduce((a,q)=>a+(q===p?0:mkRate(S,q)),0),f=1+((MK_F[t]||1)-1)*Math.pow(Math.max(1,4/S.n),2.5);
  const gs=shuffle([0,1,2],R).filter(g=>(t==='loyal'&&g===home)||R()<Math.min(1,f*c[g]/(oth+1)));
  if(t==='loyal'&&gs.includes(home))gs.splice(gs.indexOf(home),1),gs.unshift(home); // 단골 물건은 늘 낸다
  for(const g of gs.slice(0,Math.min((t==='coward'||t==='safe')&&S.n>4?2:3,p.chips))){
    let pr;const room=Math.max(0,Math.min(2,c[g]-oth-.5))*(MK_UP[t]||0);
    const hb=mkHabit(S,p,g);
    if(hb>=2&&R()<(MK_CUT[t]||.2))pr=hb-1;
    else if(t==='fox'&&last&&R()<.25&&(last.box[mkLead(S).id]||[]).length&&mkLead(S)!==p){const lb=last.box[mkLead(S).id];pr=lb[Math.floor(R()*lb.length)].p-1}
    // 사람이 많을수록 지난 값 기록이 쌓여 덜 흔들린다(8명에서 지난 값만 읽는 사람이 29%로 공정 몫 2.3배였다, 12-06)
    else pr=Math.round(mkGuess(S,g)-.5+.04*(S.n-3)+(S.tone||0)+(MK_OFF[t]||0)+p.mood*.5+room+(R()-.5)*(t==='bluff'?2.5:Math.max(.6,1.8-.24*(S.n-3))));
    out.push({g,p:mkCl(pr|0,t==='coward'||t==='safe'?2:1,MK_PMAX)});
  }
  return out;
}
function mkPlay(S,boxes){
  const res={cust:S.cust.slice(),cut:Array(MK_G).fill(0),box:{},box_n:Array(MK_G).fill(0),lines:Array.from({length:MK_G},()=>[]),gain:{}};
  const all=[];for(const p of S.P){const b=mkFix(boxes[p.id],p.chips);res.box[p.id]=b;p.chips-=b.length;res.gain[p.id]=-b.length||0;for(const x of b){all.push({id:p.id,...x});res.box_n[x.g]++}}
  for(let g=0;g<MK_G;g++){
    const arr=all.filter(x=>x.g===g).sort((a,b)=>a.p-b.p);let slots=S.cust[g];
    for(let i=0;i<arr.length;){
      const pr=arr[i].p,grp=arr.filter(x=>x.p===pr),k=grp.length;i+=k;
      for(const x of grp){
        x.got=k<=slots?pr:slots>0?Math.floor(pr*slots/k):-1;x.sh=k>slots&&slots>0; // got −1 = 안 팔림, sh = 매출 나눔
        if(x.got>=0)res.cut[g]=pr;
      }
      slots=Math.max(0,slots-k);
    }
    res.lines[g]=arr;
  }
  const P=id=>S.P.find(q=>q.id===id);
  for(const x of all)if(x.got>=0){const p=P(x.id);p.chips+=x.got;p.earn+=x.got;p.sold++;res.gain[p.id]+=x.got}
  for(const x of all)if(x.got<0)P(x.id).unsold++;
  for(const p of S.P){const b=res.box[p.id];if(p.home==null&&b.length)p.home=b[0].g;
    // 봇의 기분: 다 팔리면 다음엔 조금 비싸게, 절반 넘게 남으면 싸게
    if(b.length){const ok=all.filter(x=>x.id===p.id&&x.got>=0).length;p.mood=mkCl(p.mood+(ok===b.length?.35:ok*2<b.length?-.5:0),-2,2)}}
  S.hist.push(res);S.round++;return res;
}
const mkRank=S=>shuffle(S.P.slice(),S.R).sort((a,b)=>b.chips-a.chips||b.sold-a.sold).map(p=>p.id);
function mkSim(R,players){const S=mkNew(R,players);while(S.round<MK_ROUNDS){mkDeal(S);const b={};for(const p of S.P)b[p.id]=mkBot(S,p);mkPlay(S,b)}return S}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const mkTie=(S,o)=>{const c=(a,b)=>b.chips-a.chips||b.sold-a.sold,P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
const EXPORT={mkTie,MK_ROUNDS,MK_START,MK_BOX,MK_PMAX,MK_G,mkNew,mkDeal,mkFix,mkBot,mkPlay,mkRank,mkSim};
// CORE END

const MK_NAME=['양초','찻잎','목도리'],MK_IC=['🕯️','🍵','🧣'];
const MK_SAY={greedy:'비싸게 팔아야 장사지.',safe:'싸게, 확실하게.',calc:'손님 수랑 상자 수를 세 보면…',bluff:'난 전부 제일 비싸게 낼 거야!',loyal:'단골 물건은 늘 내요.',fox:'1등 가게 옆에 자리를 펴야지.',coward:'저, 제일 싸게만 낼게요…'};

LS.register({
  id:'market',title:'마감 장터',cat:'main',players:8,range:[3,8],
  sim(R,players){const S=mkSim(R,players),score={};for(const p of S.P)score[p.id]=p.chips;const o=mkRank(S);return{order:o,tie:mkTie(S,o),score}},
  desc:'상자 값을 몰래 정해요. 싼 상자부터 손님 수만큼 팔려요.',
  goal:"팔릴 값을 맞혀 칩 모으기",core:["물건마다 상자를 몇 칩에 팔지 몰래 정해요(상자마다 원가 1칩).","싼 상자부터 손님 수만큼 팔려요.","비싸면 안 팔리고, 너무 싸면 남는 게 적어요."],
  rules:`<ol><li>모두 칩 ${MK_START}개로 시작해요. ${MK_ROUNDS}라운드 동안 물건 3가지를 팔아요.</li>
<li>라운드마다 물건별 <b>손님 수</b>가 공개돼요.</li>
<li>물건마다 상자를 <b>하나씩</b>(안 내도 돼요) 몇 칩(1~${MK_PMAX})에 팔지 몰래 정해요. 상자 하나에 <b>원가 1칩</b>이 들어요.</li>
<li>물건마다 <b>싼 상자부터 손님 수만큼</b> 팔려요. 팔린 상자는 값만큼 받아요.</li>
<li>같은 값 상자가 남은 손님보다 많으면, 그 값끼리 <b>매출을 똑같이 나눠요</b>(나머지는 버림). 안 팔린 상자는 원가만 날려요.</li>
<li>끝나면 칩이 가장 많은 사람이 1위예요(같으면 상자를 더 많이 판 사람, 그래도 같으면 무작위).</li></ol>`,
  intro:{kick:'GAME 12',slides:[
    {art:`<div class="tcard"><div class="kick">GAME 12</div><div class="tt serif">마감 장터</div><div class="ts">MAIN GAME · 참가자 8인</div><div class="ln2"></div></div>`,line:'열두 번째 게임을 소개하겠습니다.'},
    {art:`<div class="market-demo">${MK_NAME.map((n,i)=>`<div class="market-dg" style="animation-delay:${i*100}ms"><span>${MK_IC[i]}</span><b>${n}</b><i>손님 ${[5,2,3][i]}</i></div>`).join('')}</div>`,
     line:'장이 서면 물건 세 가지와 물건마다 손님 수가 공개됩니다.',memo:`모두 칩 ${MK_START}개로 시작해 ${MK_ROUNDS}라운드를 겨룹니다.`},
    {art:`<div class="market-demo">${[[0,4],[1,2],[2,3]].map(([g,v],i)=>`<div class="market-dg" style="animation-delay:${i*100}ms"><span>📦</span><b>${MK_NAME[g]}</b><i>${v}칩에</i></div>`).join('')}</div>`,
     line:`각자 물건마다 상자를 하나씩, 몇 칩에 팔지 몰래 정합니다.`,memo:`값은 1~${MK_PMAX}칩. 상자 하나에 원가 1칩. 안 내는 물건이 있어도 됩니다.`},
    {art:`<div class="market-line"><div class="market-lh">${MK_IC[0]} 양초 · 손님 3</div><div class="market-lr">${[1,2,2,4,5,6].map((v,i)=>`<span class="${i<3?'market-ok':'market-no'}">${v}</span>`).join('')}</div></div>`,
     line:'물건마다 싼 상자부터 손님 수만큼 팔립니다. 팔린 상자는 값만큼 받습니다.',memo:'비싸게 내면 많이 벌지만, 안 팔릴 수 있습니다.'},
    {art:`<div class="market-line"><div class="market-lh">${MK_IC[1]} 찻잎 · 손님 2</div><div class="market-lr">${[2,3,3,3].map((v,i)=>`<span class="${i<1?'market-ok':'market-sh'}">${v}</span>`).join('')}</div><div class="tlb">3칩 상자 3개가 남은 손님 1명을 나눔 → 1칩씩</div></div>`,
     line:'같은 값 상자가 남은 손님보다 많으면, 그 값끼리 매출을 똑같이 나눕니다.',memo:'안 팔린 상자는 원가만 날립니다.'},
    {art:`<div class="tlw"><div class="castrow">${CAST.map(p=>mono(p)).join('')}</div><div class="kick">PLAYERS 8</div></div>`,line:'그럼, 게임을 시작하겠습니다.',memo:'남들이 어디에, 얼마에 낼지 읽으십시오.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.market-ps{display:flex;gap:4px;justify-content:space-between;margin:2px 0 8px}
.market-pp{flex:1 1 0;min-width:0;text-align:center;font-size:11.5px;color:var(--mu);line-height:1.25;position:relative;padding-top:2px}
.market-pp .mono{margin:0 auto 1px}
.market-pp b{display:block;color:var(--tx);font-size:12.5px}
.market-pp.market-me b{color:var(--gold2)}
.market-pp i{display:block;font-style:normal;font-size:11px;font-weight:900;line-height:13px;min-height:13px;color:var(--grn)}
.market-pp i.market-m{color:var(--red)}
.market-info{display:flex;justify-content:space-between;align-items:baseline;font-size:12px;color:var(--mu);margin:0 2px 4px}
.market-info b{color:var(--gold2);font-size:14px}
.market-g{margin-bottom:7px}
.market-gh{display:flex;align-items:baseline;gap:6px;font-size:12.5px;margin:0 2px 3px}
.market-gh b{font-size:13.5px}.market-gh .market-c{color:var(--gold2);font-weight:800}.market-gh .market-cut{margin-left:auto;color:var(--mu);font-size:11.5px}
.market-row{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:4px}
.market-cell{position:relative;min-height:42px;border:1px solid var(--line);border-radius:9px;background:linear-gradient(180deg,#18181e,#0f0f13);color:var(--gold2);font-size:16px;font-weight:900;padding:2px 0;display:grid;place-items:center;line-height:1.05;width:100%}
.market-cell small{display:block;font-size:11px;font-weight:700;color:var(--mu)}
.market-cell.market-mine{border-color:var(--gold2);background:rgba(236,210,154,.14);box-shadow:0 0 0 1px rgba(236,210,154,.4)}
.market-cell .market-n{position:absolute;top:-6px;right:-3px;font-size:11px;font-weight:900;border-radius:5px;padding:0 4px;line-height:15px;background:var(--gold2);color:#1a140a}
.market-cell.market-ok{border-color:var(--grn)}.market-cell.market-ok small{color:var(--grn)}
.market-cell.market-sh{border-color:var(--gold)}.market-cell.market-sh small{color:var(--gold2)}
.market-cell.market-no{border-color:rgba(224,87,77,.6);opacity:.75}.market-cell.market-no small{color:var(--red)}
.market-cell.market-off{opacity:.35}
.market-demo{display:flex;gap:12px;justify-content:center}
.market-dg{display:grid;justify-items:center;gap:2px;border:1px solid var(--line);border-radius:12px;padding:10px 8px;min-width:76px;background:linear-gradient(180deg,#18181e,#0f0f13);animation:fin .4s backwards}
.market-dg span{font-size:26px}.market-dg b{font-size:15px;color:var(--gold2)}.market-dg i{font-style:normal;font-size:12px;color:var(--mu)}
.market-line{display:grid;gap:8px;justify-items:center}
.market-lh{font-size:14px;font-weight:800;color:var(--gold2)}
.market-lr{display:flex;gap:6px}
.market-lr span{width:38px;height:42px;border:1px solid var(--line);border-radius:9px;display:grid;place-items:center;font-weight:900;font-size:17px;color:var(--gold2)}
.market-lr .market-ok{border-color:var(--grn);background:rgba(91,191,138,.12)}.market-lr .market-no{border-color:var(--red);opacity:.6}.market-lr .market-sh{border-color:var(--gold);background:rgba(201,164,92,.14)}
@media (max-height:740px){.market-cell{min-height:40px}.market-g{margin-bottom:5px}.market-ps{margin-bottom:6px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    const S=mkNew(ctx.R,ctx.players),me=S.P.find(p=>p.me),info=id=>ctx.players.find(p=>p.id===id);
    ctx.body.innerHTML=`<div class="market-ps"></div><div class="market-info"></div><div class="market-gs"></div>`;
    ctx.body.appendChild(ctx.talk);
    const ps=ctx.body.querySelector('.market-ps'),inf=ctx.body.querySelector('.market-info'),gs=ctx.body.querySelector('.market-gs');
    const drawPs=gain=>{ps.innerHTML=S.P.map(p=>{const g=gain&&gain[p.id];
      return`<div class="market-pp${p.me?' market-me':''}">${mono(info(p.id),1)}<b>${p.chips}</b><i class="${g<0?'market-m':''}">${g?(g>0?'+'+g:'−'+(-g)):''}</i></div>`}).join('')};
    // mine: 내 상자 {g*10+p: 개수}, res: 결과(있으면 칸마다 팔림/안 팔림), pick: 고르는 중
    const drawG=(mine,res,pick)=>{gs.innerHTML=MK_NAME.map((n,g)=>{
      const head=`<div class="market-gh"><span>${MK_IC[g]}</span><b>${n}</b><span>손님 <span class="market-c">${S.cust[g]}</span></span>${res?`<span class="market-cut">${res.cut[g]?`마감가 ${res.cut[g]}칩`:'하나도 안 팔림'}</span>`:''}</div>`;
      const cells=Array.from({length:MK_PMAX},(_,i)=>{const pr=i+1,k=g*10+pr,m=mine[k]||0;let cls='market-cell'+(m?' market-mine':''),sub='';
        if(res){const ln=res.lines[g].filter(x=>x.p===pr);if(ln.length){const x=ln[0];cls+=x.got<0?' market-no':x.sh?' market-sh':' market-ok';sub=`<small>${ln.length}개${x.got<0?'':x.sh?' 나눔':' 팔림'}</small>`}else cls+=' market-off'}
        const inner=`${pr}${sub}`;
        return pick?`<button class="${cls}" data-m="${k}" aria-label="${n} ${pr}칩에 상자">${inner}</button>`:`<div class="${cls}">${inner}</div>`}).join('');
      return`<div class="market-g">${head}<div class="market-row">${cells}</div></div>`}).join('')};
    // 상자 목록은 수 배열(물건×10+값)로 주고받는다(온라인 값은 객체 불가). 남이 보낸 목록은 mkFix가 하나도 안 버려야 맞음
    const dec=a=>a.map(k=>({g:Math.floor(k/10),p:k%10})),enc=b=>b.map(x=>x.g*10+x.p);
    const bok=p=>v=>Array.isArray(v)&&v.every(Number.isInteger)&&mkFix(dec(v),p.chips).length===v.length;
    const call=id=>{const n=info(id).name;return n==='나'?'당신':n}; // 딜러가 부르는 이름(닉네임 그대로)
    const line=async(id,t)=>{ctx.say(id,t);await ctx.wait(900+t.length*40)}; // 읽을 틈: 0.9초 + 글자당 0.04초
    const fromBoxes=b=>{const m={};for(const x of b)m[x.g*10+x.p]=(m[x.g*10+x.p]||0)+1;return m};
    drawPs();
    ctx.card({kick:'GAME 12',big:'마감 장터',sm:`${MK_ROUNDS}라운드 · 칩 ${MK_START}개로 시작`});
    await ctx.wait(1900);
    while(S.round<MK_ROUNDS){
      // 손님 수·장 분위기(무작위)는 심판 값으로 — 온라인 기기마다 같게 [손님 3, 분위기]
      const k=S.round+1,dl=await ctx.act(null,'d'+S.round,()=>[...mkDeal(S),S.tone],
        {ok:v=>Array.isArray(v)&&v.length===MK_G+1&&v.slice(0,MK_G).every(x=>Number.isInteger(x)&&x>=1&&x<=S.n)&&Math.abs(v[MK_G])<=1});
      S.cust=dl.slice(0,MK_G);S.tone=dl[MK_G];
      ctx.pill(`${k}/${MK_ROUNDS} 라운드`);drawPs();drawG({});ctx.picked(null);
      inf.innerHTML=`<span>손님 수를 보고 값을 정하세요</span>`;
      await line(null,`${k}라운드 장이 섰습니다. 손님: ${MK_NAME.map((n,g)=>n+' '+S.cust[g]).join(', ')}.`);
      const t=S.P.filter(p=>!p.me&&p.type!=='human'),tk=t[Math.floor(TK(1,k)()*t.length)];// 사람 자리(온라인)는 봇 대사 없음
      if(tk&&(k===1||TK(2,k)()<.5))await line(tk.id,MK_SAY[tk.type]);
      const max=Math.min(MK_BOX,me.chips),bk='b'+S.round;
      // 몰래 값 정하기: 내 것부터(ctx.act secret), 남은 상인은 모두 낸 뒤 한꺼번에 공개
      const mine=dec(await ctx.act(me.id,bk,ctx.auto?async()=>{await ctx.wait(100);return enc(mkBot(S,me))}:()=>ctx.input(res=>{
        const m={};const cnt=()=>Object.keys(m).length;
        const redraw=()=>{drawG(m,null,true);inf.innerHTML=`<span>물건마다 값 하나를 누르세요</span><span>상자 <b>${cnt()}</b>/${max} · 원가 ${ctx.ico('chip',null,'칩')} ${cnt()}</span>`};
        // 물건마다 상자 하나: 같은 물건의 다른 값을 누르면 옮기고, 같은 칸을 다시 누르면 뺀다
        gs.onclick=e=>{const b=e.target.closest('button[data-m]');if(!b)return;const key=+b.dataset.m,g=Math.floor(key/10);
          if(m[key])delete m[key];else{for(const x in m)if(Math.floor(x/10)===g)delete m[x];if(cnt()<max)m[key]=1}redraw()};
        ctx.hint('값을 고르세요. 물건마다 값 하나씩, 다시 누르면 빼요. 안 내는 물건이 있어도 돼요.');
        ctx.bar.innerHTML='<button class="btn ghost">다시</button><button class="btn">이대로 내기</button>';
        ctx.bar.children[0].onclick=()=>{for(const key in m)delete m[key];redraw()};
        ctx.bar.children[1].onclick=()=>res(Object.keys(m).map(Number));
        redraw();
      }),{secret:true,ok:bok(me)}));
      gs.onclick=null;ctx.hint('');ctx.bar.innerHTML='';
      drawG(fromBoxes(mkFix(mine,me.chips)));inf.innerHTML=`<span>다른 상인들이 값을 정하는 중…</span>`;
      // 내가 낸 뒤 남은 상인이 한 명씩 ✓ → 모두 고르면 공개(온라인 남의 사람 자리는 그 사람 값을 기다림. 봇 값은 방장 기기만 계산).
      //  생각 시간 무작위는 f를 부를 때 먼저 뽑아 혼자 할 때 예전처럼 생각 시간 모두 → 봇 값 모두 순서로 ctx.R을 씀
      const b={me:mine};ctx.picked('me');
      let ch=Promise.resolve();
      await Promise.all(S.P.filter(p=>!p.me).map(p=>ctx.act(p.id,bk,()=>{const ms=600+ctx.R()*400;return ch=ch.then(()=>ctx.think(p.id,ms)).then(()=>enc(mkBot(S,p)))},{secret:true,ok:bok(p)})
        .then(v=>{b[p.id]=dec(v);ctx.picked(p.id)})));
      const r=mkPlay(S,b);
      drawPs(r.gain);drawG(fromBoxes(r.box.me),r);ctx.turn(null,'값 공개');
      {const n=r.box.me.length,ok=r.lines.flat().filter(x=>x.id==='me'&&x.got>=0).length;
        if(n&&ok===n)ctx.flash('완판','good',`상자 ${n}개 모두 팔림`);else if(n&&!ok)ctx.flash('하나도 안 팔림','bad',`원가 ${n}칩 손해`)}
      const myGain=r.gain.me,myBox=r.box.me.length;
      inf.innerHTML=`<span>내 상자 ${myBox}개 · ${myBox?`팔림 ${r.lines.flat().filter(x=>x.id==='me'&&x.got>=0).length}개`:'쉼'}</span><span>이번 ${ctx.ico('chip',null,'칩')} <b>${myGain>0?'+'+myGain:myGain}</b></span>`;
      await line(null,'마감가: '+MK_NAME.map((n,g)=>`${n} ${r.cut[g]?r.cut[g]+'칩':'안 팔림'}`).join(' · '));
      const top=S.P.reduce((a,p)=>r.gain[p.id]>r.gain[a.id]?p:a);
      if(r.gain[top.id]>0)await line(null,`이번에 가장 많이 번 사람은 ${call(top.id)}, ${fmt(r.gain[top.id])}칩입니다.`);
      if(ctx.auto)await ctx.wait(100);
      else await ctx.input(res=>{ctx.bar.innerHTML=`<button class="btn">${S.round<MK_ROUNDS?'다음 라운드':'결과 보기'}</button>`;ctx.bar.firstChild.onclick=()=>res()});
      ctx.bar.innerHTML='';
    }
    // 끝 순위(동점은 무작위)는 심판 값으로 — 온라인 기기마다 같게. 남이 보낸 순서는 칩·팔린 상자 순서가 맞는지 검사
    const o0=mkRank(S),cmp=(a,b)=>b.chips-a.chips||b.sold-a.sold,ix=await ctx.act(null,'rk',()=>o0.map(id=>S.P.findIndex(p=>p.id===id)),
      {ok:v=>Array.isArray(v)&&v.length===S.n&&new Set(v).size===v.length&&v.every((i,j)=>Number.isInteger(i)&&i>=0&&i<S.n&&(!j||cmp(S.P[v[j-1]],S.P[i])<=0))});
    const score={};for(const p of S.P)score[p.id]=p.chips;
    // 판 기록: 라운드마다 손님 수·마감가, 각자 몰래 낸 상자(물건 첫 글자+값, x = 안 팔림)
    const RN=id=>id==='me'?'나':info(id).name,wrap=(h,a)=>a.reduce((o,x)=>{const l=o[o.length-1];if((l+' '+x).length>60)o.push('   '+x);else o[o.length-1]=l+' '+x;return o},[h]);
    const review=['상자: 물건 첫 글자+값, x = 안 팔림, 쉼 = 안 냄',...S.hist.flatMap((r,i)=>[`${i+1}R 손님 ${MK_NAME.map((n,g)=>n+' '+r.cust[g]).join(' ')} · 마감가 ${r.cut.map(c=>c||'−').join('/')}`,
      ...wrap('  ',S.P.map(p=>`${RN(p.id)} ${r.box[p.id].map(x=>MK_NAME[x.g][0]+x.p+(r.lines[x.g].some(y=>y.id===p.id&&y.p===x.p&&y.got>=0)?'':'x')).join(' ')||'쉼'} ·`)).map((l,j,a)=>j===a.length-1?l.replace(/ ·$/,''):l)])];
    ctx.done({order:ix.map(i=>S.P[i].id),tie:mkTie(S,ix.map(i=>S.P[i].id)),score,unit:'칩',review,mine:[['칩',me.chips],['팔린 상자',me.sold+'개'],['안 팔림',me.unsold+'개'],['매출',me.earn]]});
  }
});
})();

;// ── games/race.js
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

;// ── games/pact.js
(()=>{
// CORE START — 약속의 잔 규칙(화면과 상관없음, sim/pact.test.js가 이 구간을 읽는다)
// 고전 실험 '반복 죄수의 딜레마'에 짝 고르기를 더한 우리 규칙: 모두 몰래 한 명을 고르고, 서로 고른 둘이 '약속 짝'.
// 서로 못 고른 사람끼리는 무작위 '낯선 잔' 짝(홀수면 한 명 0칩). 방금 짝과는 다음 라운드에 다시 짝이 될 수 없다(고를 수도 없음).
// 방금 혼자 마신 사람은 다음 라운드 낯선 잔에 못 낀다(누가 서로 골라 줘야 짝, 아니면 0칩).
// 짝끼리 몰래 나누기('s') / 혼자 마시기('t'). 라운드 수는 6~8 중 비밀. 끝날 때 배신 0번이면 보너스
// (보너스가 없으면 '함께 나누던 짝 = 같은 점수 맞수'를 6라운드에 배신하는 단순 전략이 4명 45%였다, 12-07)
// (같은 짝이 끝까지 함께 나누면 칩이 늘 같아 1위를 추첨한 판이 80%였다 → 연속 짝 금지·낯선 잔·'골라진 횟수' 동점 깨기, 12-07.
//  낯선 잔이 약속 잔과 같으면 '늘 나누기'가 8명 31%였다 → 낯선 잔은 1 작게)
// (12-07 점검: 봇 없이 사람끼리면 '늘 혼자 마시기'가 4명 82% → 배신당한 쪽 +1·둘 다 혼자 −2·방금 혼자 마신 사람 낯선 잔 금지·보너스 +4로 36%)
const PA_START=10,PA_MIN=6,PA_MAX=8,PA_CLEAN=4;
// 잔 크기: 둘 다 나누면 잔 크기씩, 혼자 마신 쪽은 잔 크기+2·나눈 쪽 +1, 둘 다 혼자면 −2씩
const PA_CUP={mut:3,str:2},PA_HURT=1,PA_BOTH=2;
const paPay=(x,y,c)=>x==='s'?(y==='s'?[c,c]:[PA_HURT,c+2]):(y==='s'?[c+2,PA_HURT]:[-PA_BOTH,-PA_BOTH]); // [내 칩, 짝 칩]
// RR=비밀 라운드 수 무작위(온라인은 방장 기기만 받는 숨긴 무작위, 다른 기기는 null → 0, 끝은 심판 값으로 앎)
function paNew(R,players,RR=R){
  const P=players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,chips:PA_START,kept:0,bet:0,paired:0,hurt:0,mate:null,voted:0}));
  const mem={};for(const p of P)mem[p.id]={}; // mem[a][b] = b가 a와 짝일 때 마지막으로 한 것
  return{R,n:P.length,round:0,rounds:RR?PA_MIN+Math.floor(RR()*(PA_MAX-PA_MIN+1)):0,P,mem,hist:[]};
}
const paGet=(S,id)=>S.P.find(p=>p.id===id);
const paTrust=q=>(q.kept+1)/(q.kept+q.bet+2);
// k라운드까지 왔을 때 그 뒤로 더 할 라운드 수의 기대값(끝 라운드는 6~8 고르게)
const paN=j=>j>PA_MAX?0:PA_MAX-Math.max(j,PA_MIN)+1;
const paFuture=k=>{let s=0;for(let j=k+1;j<=PA_MAX;j++)s+=paN(j)/paN(k);return s};
// 입력 검사: 고른 사람은 나·방금 짝이 아닌 참가자 id, 아니면 null(안 고름). 행동은 't'만 혼자 마시기, 나머지는 나누기
const paFixPick=(S,p,t)=>t!=null&&t!==p.id&&t!==p.mate&&S.P.some(q=>q.id===t)?t:null;
const paFixAct=a=>a==='t'?'t':'s';
// 방금(지난 라운드) 혼자 마신 사람 = 이번 라운드 낯선 잔에 못 낌
const paOut=(S,p)=>!!S.hist.length&&S.hist[S.hist.length-1].act[p.id]==='t';
// 짝 짓기: 서로 고른 둘(mut)이 먼저, 남은 사람은 섞어서 방금 짝이 아닌 사람끼리 낯선 잔(str). 한 번만 불러 그 결과를 paPlay에 넘긴다
function paMatch(S,pick){
  const pk={};for(const p of S.P)pk[p.id]=paFixPick(S,p,pick[p.id]);
  const mut=[];for(let i=0;i<S.n;i++)for(let j=i+1;j<S.n;j++){const a=S.P[i].id,b=S.P[j].id;if(pk[a]===b&&pk[b]===a)mut.push([a,b])}
  const used=new Set(mut.flat()),left=shuffle(S.P.filter(p=>!used.has(p.id)&&!paOut(S,p)),S.R),str=[];
  while(left.length>1){const a=left.shift(),j=left.findIndex(q=>q.id!==a.mate);if(j>=0)str.push([a.id,left.splice(j,1)[0].id])} // shortcut: 앞에서부터 짝짓기라 드물게 한 명 더 남을 수 있음
  return{pick:pk,mut,str,pairs:mut.concat(str)};
}
const paLead=(S,p)=>S.P.filter(q=>q!==p).reduce((a,b)=>b.chips>a.chips?b:a);
// 봇 짝 고르기(공개 기록만): '그 사람이 나를 고를 가능성' × '짝이 됐을 때 값'이 큰 사람. 방금 짝은 못 고른다.
// 가능성: 지난번 나를 고름·내가 고름·전에 내가 그 사람과 나눔은 올린다.
// 값: 기록(지킴·배신), 방금 배신, 나를 배신함. 의리·겁쟁이·신중은 나를 배신한 사람을 안 고르고, 겁쟁이·신중은 배신 기록이 있는 사람도 피한다(없으면 쉼 → 낯선 잔)
function paPickBot(S,p,said=[]){
  const R=S.R,t=p.type,last=S.hist[S.hist.length-1],mem=S.mem[p.id],lead=paLead(S,p),k=S.round+1;
  let best=null,bs=-1e9;
  for(const q of S.P){if(q===p||q.id===p.mate)continue;
    const m=mem[q.id];
    if(m==='t'&&(t==='loyal'||t==='coward'||t==='safe'))continue;
    if(q.bet>0&&(t==='coward'||(t==='safe'&&paTrust(q)<.75)))continue;
    let w=1,ev=5*paTrust(q)-1-q.bet*(t==='greedy'||t==='fox'?.5:1);
    if(last){
      if(last.pick[p.id]===q.id)w+=1;
      if(last.pick[q.id]===p.id)w+=1.2;
      if(last.act[q.id]==='t')ev-=1.5;                                             // 방금 배신한 사람
    }
    if(S.mem[q.id][p.id]==='s')w+=t==='loyal'?1.5:1;                               // 내가 전에 그 사람과 나눔 → 나를 다시 고를 것
    for(const x of said)if(x.id===q.id)w+=x.tgt===p.id?(q.type==='fox'||q.type==='bluff'?.8:2):(q.type==='fox'||q.type==='bluff'?0:-1); // 한마디(여우·허세는 반쯤 거짓)
    if(m==='t')ev-=2;
    if(t==='greedy'&&q.bet===0&&q.kept>=1)ev+=.8;                                  // 욕심: 늘 지킨 사람을 노림
    if(t==='fox'&&q===lead&&k>=3)ev+=.8;                                           // 여우: 1등 곁으로
    const s=Math.max(.1,w)*Math.max(.1,ev)*(1+(R()-.5)*(t==='bluff'?1.2:.4));
    if(s>bs){bs=s;best=q}
  }
  return best?best.id:null;
}
// 마지막이 확실한 판(8라운드)에서, p가 짝 q를 '혼자 마시기'로 이기면 동점·뒤짐이 1등으로 바뀌는지(공개 칩·기록만)
function paRival(S,p,q){
  const b=o=>o.bet?0:PA_CLEAN,w=PA_CUP.mut+2,top=Math.max(-99,...S.P.filter(o=>o!==p&&o!==q).map(o=>o.chips+b(o)+2));
  return p.chips+b(p)<=q.chips+b(q)&&p.chips+w>top&&p.chips+w>q.chips+PA_HURT+b(q);
}
// 봇 행동(st = 낯선 잔): 겁쟁이 늘 나눔, 의리는 받은 대로 갚기, 신중은 마지막 판에 짝이 나를 배신해 1등이 될 수 있을 때만 혼자,
// 욕심은 5라운드부터 늘 지킨 상대에게 가끔 가지기, 8라운드면 이미 배신했거나 짝보다 뒤질 때 가짐(다른 욕심쟁이와는 서로 손해라 나눔),
// 여우는 4라운드부터 배신 없는 칩 1등 상대·마지막 판 맞수에게 가지기, 허세는 가끔 무작위,
// 계산은 '지금 더 얻는 칩(둘 다 혼자면 −2)'과 '앞으로 짝을 잃는 손해 + 보너스'를 견주고 마지막 판엔 맞수 짝을 노린다
// (배신형 봇이 일찍·자주 배신하면 스스로 약해져 '믿을 만한 봇만 고르는 사람'이 8명 29%였다 → 빈도를 낮춤, 12-07)
// (12-07 둘 다 혼자 −2로 바꾼 뒤: 여우가 일찍부터 1등을 노리면 여우끼리 함께 잃어 '늘 나누기'가 여우 셋 판 54% → 4라운드부터·배신 없는 1등만(3라운드면 43%),
//  허세 8%면 조커 셋 판 44% → 4%, 욕심이 8라운드마다 가지면 보너스를 잃어 봇끼리 1위가 25→12% → 이미 배신했거나 뒤질 때만, 신중이 낯선 잔의 처음 보는 사람을 배신하던 것(노아 셋 판 93%)은 뺌)
function paActBot(S,p,q,st){
  const R=S.R,t=p.type,k=S.round+1,m=S.mem[p.id][q.id],tr=paTrust(q),last=k>=PA_MAX;
  if(t==='coward')return's';
  if(m==='t')return t==='bluff'||t==='greedy'?(R()<.5?'t':'s'):'t';
  if(t==='safe')return last&&paRival(S,q,p)?'t':'s';
  if(t==='loyal')return's';
  if(t==='greedy')return(last&&q.type!=='greedy'&&(p.bet>0||p.chips+PA_CLEAN<=q.chips+(q.bet?0:PA_CLEAN)))||(k>=5&&q.type!=='greedy'&&q.bet===0&&q.kept>=2&&R()<.15)?'t':'s';
  if(t==='fox'){const L=paLead(S,p);return(last&&paRival(S,p,q))||(q===L&&q.chips>p.chips&&q.bet===0&&k>=4)?'t':'s'}
  if(t==='bluff')return R()<.04?'t':'s';
  return(last&&paRival(S,p,q))||tr*2-(1-tr)*(PA_BOTH+PA_HURT)>paFuture(k)*3*.7+(p.bet?0:PA_CLEAN)?'t':'s'; // 계산
}
// 봇 고르기 + 고르기 전 한마디: 봇 k명이 먼저 고르고 '누구를 고를지' 말한다(여우·허세는 반쯤, 욕심은 가끔 거짓).
// 나머지 봇은 그 말을 듣고 고른다(사람과 같은 정보)
const PA_LIE={fox:.5,bluff:.5,greedy:.2};
function paBotPicks(S,k){
  const sp=shuffle(S.P.filter(p=>!p.me&&p.type!=='human'),S.R).slice(0,k),pick={}; // 사람 자리(온라인)는 봇이 대신 고르거나 말하지 않음
  const ann=sp.map(p=>{let t=pick[p.id]=paPickBot(S,p);
    if(t&&S.R()<(PA_LIE[p.type]||0)){const o=S.P.filter(q=>q!==p&&q.id!==t&&q.id!==p.mate);t=o[Math.floor(S.R()*o.length)].id}
    return{id:p.id,tgt:t}});
  for(const p of S.P)if(!p.me&&p.type!=='human'&&!(p.id in pick))pick[p.id]=paPickBot(S,p,ann);
  return{pick,ann};
}
function paPlay(S,m,act){
  const ac={},gain={};for(const p of S.P){gain[p.id]=0;p.mate=null;if(m.pick[p.id])paGet(S,m.pick[p.id]).voted++}
  const sc=new Set(m.str.flat());
  for(const[a,b]of m.pairs){const x=paFixAct(act[a]),y=paFixAct(act[b]),[ga,gb]=paPay(x,y,sc.has(a)?PA_CUP.str:PA_CUP.mut),A=paGet(S,a),B=paGet(S,b);
    ac[a]=x;ac[b]=y;gain[a]=ga;gain[b]=gb;A.chips+=ga;B.chips+=gb;A.paired++;B.paired++;A.mate=b;B.mate=a;
    if(x==='s')A.kept++;else A.bet++;if(y==='s')B.kept++;else B.bet++;
    if(x==='s'&&y==='t')A.hurt++;if(y==='s'&&x==='t')B.hurt++;
    S.mem[a][b]=y;S.mem[b][a]=x}
  const r={k:S.round+1,pick:m.pick,mut:m.mut,str:m.str,pairs:m.pairs,act:ac,gain};S.hist.push(r);S.round++;return r;
}
// 끝: 배신 0번인 사람에게 보너스(한 번만). 순위는 칩 많은 순, 같으면 배신이 적은 사람, 그다음 다른 사람에게 더 많이 골라진 사람, 그래도 같으면 추첨
// ('짝이 된 서로 다른 사람 수'로 깨 보니 4명은 모두 세 사람을 다 만나 동점이 27% 그대로였다)
function paEnd(S){if(S.bonus)return S.bonus;S.bonus={};for(const p of S.P){S.bonus[p.id]=p.bet?0:PA_CLEAN;p.chips+=S.bonus[p.id]}return S.bonus}
const paCmp=(a,b)=>b.chips-a.chips||a.bet-b.bet||b.voted-a.voted; // 0이면 추첨
const paRank=S=>shuffle(S.P.slice(),S.R).sort(paCmp).map(p=>p.id);
function paBotActs(S,m,act){const st=new Set(m.str.flat());for(const[a,b]of m.pairs)for(const[x,y]of[[a,b],[b,a]])if(!(x in act))act[x]=paActBot(S,paGet(S,x),paGet(S,y),st.has(x));return act}
function paSim(R,players){
  const S=paNew(R,players);
  while(S.round<S.rounds){const{pick}=paBotPicks(S,S.round?1:2);for(const p of S.P)if(p.me)pick[p.id]=paPickBot(S,p);const m=paMatch(S,pick);paPlay(S,m,paBotActs(S,m,{}))}
  paEnd(S);return S;
}
// 판 기록(12-08): 비밀이던 라운드 수, 라운드마다 짝과 잔(나눔·혼자, 낯선 잔 표시), 고른 사람을 거짓으로 말한 봇. anns[k-1]=그 라운드 한마디. nm(id)=부를 이름
function paReview(S,nm,anns=[]){
  const L=[`이번 판은 ${S.rounds}라운드(6~8 중 비밀)`],A=a=>a==='t'?'혼자':'나눔';
  for(const x of S.hist){const st=new Set(x.str.map(p=>p.join())),items=x.pairs.map(([a,b])=>`${st.has([a,b].join())?'낯선 ':''}${nm(a)}·${nm(b)} ${A(x.act[a])}/${A(x.act[b])}`);
    const lie=(anns[x.k-1]||[]).filter(a=>a.tgt&&x.pick[a.id]!==a.tgt).map(a=>`${nm(a.id)}(${nm(a.tgt)}라더니 ${x.pick[a.id]?nm(x.pick[a.id]):'안 고름'})`);
    let cur=`${x.k}R`;for(const it of[...(items.length?items:['짝 없음']),...(lie.length?['거짓말:',...lie]:[])]){if((cur+' '+it).length>60){L.push(cur);cur='   '+it}else cur+=' '+it}L.push(cur)}
  return L.slice(0,40);
}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const paTie=(S,o)=>{const c=paCmp,P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
const EXPORT={paTie,PA_START,paReview,PA_MIN,PA_MAX,PA_CLEAN,PA_CUP,PA_HURT,PA_BOTH,paOut,paPay,paNew,paGet,paTrust,paFuture,paFixPick,paFixAct,paMatch,paLead,paPickBot,paRival,paActBot,paBotPicks,paPlay,paEnd,paCmp,paRank,paBotActs,paSim};
// CORE END

const PA_IC='<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="#e0c180" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3h8l-.6 6.2A3.4 3.4 0 0 1 12 12.4a3.4 3.4 0 0 1-3.4-3.2z"/><path d="M12 12.4V19M8.5 20.5h7"/></g><path d="M8.5 6.6h7" stroke="#e0c180" stroke-width="1" opacity=".55"/></svg>';
const PA_CHEERS='<svg viewBox="0 0 34 24" aria-hidden="true"><g fill="none" stroke="#ecd29a" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><g transform="rotate(-14 11 12)"><path d="M7 3h7l-.5 5.6A3 3 0 0 1 10.5 11.4 3 3 0 0 1 7.5 8.6z"/><path d="M10.5 11.4V18M7.5 19.5h6"/></g><g transform="rotate(14 23 12)"><path d="M20 3h7l-.5 5.6A3 3 0 0 1 23.5 11.4 3 3 0 0 1 20.5 8.6z"/><path d="M23.5 11.4V18M20.5 19.5h6"/></g></g></svg>';
// 봇 대사({n} = 부를 이름, {n이} = 조사 붙인 이름). 고르기 전 한마디는 거짓일 수 있다(여우·허세·욕심)
const PA_SAY={
  ann:{loyal:'{n}, 저랑 약속해요.',coward:'저, {n} 고를게요…',safe:'{n}, 기록이 깨끗하네요.',calc:'계산상 {n이} 맞습니다.',greedy:'{n}, 나랑 나눠요. 진짜로.',fox:'{n}, 날 믿어도 돼요.',bluff:'난 {n} 고른다! 아마도.'},
  rest:'이번엔 쉬겠습니다.',
  hurt:{loyal:'잊지 않을게요.',coward:'흑, 믿었는데요…',safe:'역시 조심했어야 했어요.',calc:'기록해 두겠습니다.',greedy:'감히 나를?',fox:'흥, 다음엔 내 차례.',bluff:'괜찮아, 다 계획이야!'},
  took:{greedy:'잔은 먼저 든 사람 거지.',fox:'미안, 1등은 견제해야지.',bluff:'하하, 농담 아니었어!',calc:'지금이 맞는 때였습니다.',safe:'먼저 지킨 겁니다.',loyal:'받은 대로 돌려드렸어요.',coward:'저, 저도 모르게…'},
  kept:{loyal:'약속은 지켰어요.',coward:'다행이다…',safe:'안전하게 한 잔.',calc:'예상대로입니다.',greedy:'이번만 나눈 거야.',fox:'좋아, 아직은 친구.',bluff:'봤지? 난 믿을 만해!'},
};
const paSg=n=>n>0?'+'+n:n<0?'−'+(-n):'0';
const paBot=id=>BOTS.find(b=>b.id===id);

LS.register({
  id:'pact',title:'약속의 잔',cat:'main',players:8,range:[4,8],
  sim(R,players){const S=paSim(R,players),score={};for(const p of S.P)score[p.id]=p.chips;const o=paRank(S);return{order:o,tie:paTie(S,o),score}},
  desc:'서로 고른 둘이 짝. 잔을 나눌지 혼자 마실지 몰래 골라요.',
  goal:"믿을 짝과 잔을 나눠 칩 모으기",core:["라운드마다 잔을 나눌 사람을 몰래 골라요. 서로 고르면 약속 짝(큰 잔).","짝끼리 몰래 나누기·혼자 마시기. 둘 다 나누면 득, 둘 다 혼자면 −2.","혼자 마신 쪽이 더 받지만, 다음 라운드엔 낯선 잔에 못 껴요."],
  // 참고표 창(index.html이 띄움): 칸 숫자는 paPay에서 바로 만든다
  ref:[['약속 짝',PA_CUP.mut],['낯선 잔',PA_CUP.str]].map(([t,c])=>`<h4>${t} (잔 ${c})</h4><table><tr><th></th><th>짝 나눔</th><th>짝 혼자</th></tr>${[['s','나 나눔'],['t','나 혼자']].map(([x,n])=>`<tr><th>${n}</th>${['s','t'].map(y=>`<td>${paPay(x,y,c).map(v=>v<0?'−'+-v:'+'+v).join(' / ')}</td>`).join('')}</tr>`).join('')}</table>`).join('')+
    `<p class="mu">칸 안 = 내 칩 / 짝 칩</p><ul><li>짝이 없으면(홀수) 0칩이에요.</li><li>방금 혼자 마신 사람은 다음 라운드 낯선 잔에 못 껴요. 서로 골라야 짝이 돼요.</li><li>끝까지 배신(혼자 마시기) 0번이면 +${PA_CLEAN}칩. 라운드는 ${PA_MIN}~${PA_MAX} 중 비밀이에요.</li></ul>`,
  rules:`<ol><li>모두 칩 ${PA_START}개로 시작해요. 라운드마다 모두 몰래 <b>잔을 나눌 사람 1명</b>을 골라요. <b>방금 짝</b>과는 다음 라운드에 다시 짝이 될 수 없어요.</li>
<li><b>서로 고른 두 사람</b>은 <b>약속 짝</b>(잔 ${PA_CUP.mut}). 못 만난 사람끼리는 무작위로 <b>낯선 잔</b> 짝(잔 ${PA_CUP.str}). 사람 수가 홀수면 한 명은 0칩.</li>
<li>짝끼리 몰래 <b>나누기</b> 또는 <b>혼자 마시기</b>를 골라요.</li>
<li>둘 다 나누면 <b>잔 크기만큼</b>씩(약속 +${PA_CUP.mut}, 낯선 +${PA_CUP.str}). 한쪽만 혼자 마시면 그쪽 <b>잔+2</b>(+${PA_CUP.mut+2}·+${PA_CUP.str+2}), 나눈 쪽 <b>+${PA_HURT}</b>. 둘 다 혼자 마시면 <b>−${PA_BOTH}</b>씩.</li>
<li><b>방금 혼자 마신 사람</b>은 다음 라운드에 <b>낯선 잔에 못 껴요</b>. 누가 서로 골라 줘야 짝이 되고, 아니면 0칩.</li>
<li>누가 누구를 골랐는지와 결과는 모두 공개돼요. 얼굴 아래에 <b>지킴·배신</b> 기록이 쌓여요.</li>
<li>${PA_MIN}~${PA_MAX}라운드 중 언제 끝날지는 비밀이에요. 끝까지 배신 0번이면 <b>+${PA_CLEAN}칩</b>. 칩이 많은 순(같으면 배신이 적은 사람 → 남에게 더 많이 골라진 사람 → 추첨).</li></ol>`,
  intro:{kick:'GAME 14',slides:[
    {art:`<div class="tcard"><div class="kick">GAME 14</div><div class="tt serif">약속의 잔</div><div class="ts">MAIN GAME · 참가자 8인</div><div class="ln2"></div></div>`,line:'열네 번째 게임을 소개하겠습니다.'},
    {art:`<div class="pact-demo"><div class="pact-dr">${mono(paBot('loyal'))}<span class="pact-ar pact-ok">⇄</span>${mono(paBot('calc'))}<b>약속 짝</b></div><div class="pact-dr" style="animation-delay:.25s">${mono(paBot('fox'))}<span class="pact-ar">→</span>${mono(paBot('salt'))}<i>못 만남 → 낯선 잔</i></div></div>`,
     line:'매 라운드, 모두 몰래 잔을 나눌 사람을 한 명 고릅니다.',memo:'서로 고르면 약속 짝. 못 만난 사람끼리는 낯선 잔으로 묶습니다. 방금 짝은 다시 고를 수 없습니다.'},
    {art:`<div class="pact-demo pact-row2"><div class="pact-ch"><span>${PA_CHEERS}</span><b>나누기</b></div><div class="pact-ch pact-chT" style="animation-delay:.15s"><span>${PA_IC}</span><b>혼자 마시기</b></div></div>`,
     line:'짝이 되면 둘이 몰래 고릅니다. 잔을 나눌지, 혼자 마실지.',memo:'둘이 동시에 고르고, 동시에 공개합니다.'},
    {art:`<table class="pact-tb"><tr><th></th><th>짝 나눔</th><th>짝 혼자</th></tr><tr><th>나 나눔</th><td class="pact-g">+3 / +3</td><td class="pact-x">+1 / +5</td></tr><tr><th>나 혼자</th><td class="pact-y">+5 / +1</td><td class="pact-x">−2 / −2</td></tr></table>`,
     line:'약속 짝이 둘 다 나누면 3칩씩. 한쪽만 혼자 마시면 그쪽이 5칩, 나눈 쪽은 1칩입니다.',memo:'둘 다 혼자 마시면 2칩씩 잃습니다. 낯선 잔은 1칩 작습니다(나누면 2칩, 혼자 4칩).'},
    {art:`<div class="pact-demo pact-row2"><div class="pact-p pact-dp">${mono(paBot('loyal'))}<div class="pact-nm">${esc(paBot('loyal').name)}</div><div class="pact-c"><b>19</b>칩</div><div class="pact-rec"><span>지킴 <b class="pact-k">3</b></span><span>배신 <b>0</b></span></div></div><div class="pact-p pact-dp" style="animation-delay:.15s">${mono(paBot('fox'))}<div class="pact-nm">${esc(paBot('fox').name)}</div><div class="pact-c"><b>17</b>칩</div><div class="pact-rec"><span>지킴 <b class="pact-k">2</b></span><span>배신 <b class="pact-bd">1</b></span></div></div></div>`,
     line:'누가 누구를 골랐는지, 누가 혼자 마셨는지 모두 공개됩니다.',memo:'방금 혼자 마신 사람은 다음 라운드에 낯선 잔에 끼지 못합니다. 서로 골라 줘야 짝이 됩니다.'},
    {art:`<div class="tlw"><div class="castrow">${CAST.map(p=>mono(p)).join('')}</div><div class="kick">PLAYERS 8</div></div>`,line:'라운드는 여섯에서 여덟 사이, 언제 끝날지는 비밀입니다. 그럼, 게임을 시작하겠습니다.',memo:`끝까지 배신이 0번인 사람은 칩 ${PA_CLEAN}개를 더 받습니다. 모두 칩 ${PA_START}개로 시작합니다.`},
  ]},
  css:`.pact-top{display:flex;align-items:center;gap:8px;border:1px solid var(--line);border-radius:12px;padding:7px 10px;margin:2px 0 10px;font-size:13px;min-height:46px;background:linear-gradient(180deg,rgba(236,210,154,.07),rgba(236,210,154,0))}
.pact-top svg{width:22px;height:22px;flex:none}
.pact-top b{color:var(--gold2)}
.pact-top .pact-r{margin-left:auto;text-align:right;font-size:12px;color:var(--mu);line-height:1.3;flex:none}
.pact-top .pact-r b{font-size:16px}
.pact-ps{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:18px 6px;margin:12px 0 10px}
.pact-p{position:relative;border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:10px 2px 9px;text-align:center;background:linear-gradient(180deg,#17171c,#0e0e12);color:inherit;font:inherit;width:100%;min-width:0;min-height:100px;transition:border-color .2s,box-shadow .2s,opacity .3s}
button.pact-p{border-color:var(--line)}
.pact-p .mono{margin:0 auto 2px}
.pact-nm{font-size:11.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 2px}
.pact-c{font-size:11px;color:var(--mu);line-height:1.3}.pact-c b{color:var(--gold2);font-size:13px}
.pact-rec{font-size:11px;line-height:1.3;color:var(--mu);margin-top:1px}
.pact-rec span{display:block}.pact-rec b{color:var(--tx)}
.pact-rec b.pact-k{color:var(--grn)}.pact-rec b.pact-bd{color:var(--red)}
.pact-p.pact-me{border-color:rgba(236,210,154,.5)}
.pact-p.pact-sel{border-color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.35),0 0 18px rgba(201,164,92,.35)}
.pact-p.pact-solo{opacity:.5}
.pact-to{position:absolute;top:-9px;left:1px;display:flex;align-items:center;gap:1px;font-size:11px;color:var(--mu);background:#0c0c10;border-radius:9px;padding:0 3px 0 2px;line-height:18px}
.pact-to .mono{margin:0}
.pact-a{position:absolute;bottom:-9px;left:50%;transform:translateX(-50%);font-size:11px;font-weight:900;border-radius:6px;padding:0 5px;line-height:17px;white-space:nowrap}
.pact-a.pact-as{background:var(--gold2);color:#1a140a}
.pact-a.pact-ah{background:#2a1416;color:var(--red);box-shadow:0 0 0 1px var(--red)}
.pact-a.pact-at{background:var(--crim);color:#fff}
.pact-pr{grid-column:span 2;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;padding:4px;border:1px solid rgba(236,210,154,.5);border-radius:13px;background:radial-gradient(ellipse at 50% 0,rgba(236,210,154,.14),rgba(236,210,154,0) 70%);position:relative;min-width:0}
.pact-pr.pact-mine{border-color:var(--gold2);box-shadow:0 0 22px -6px rgba(236,210,154,.7)}
.pact-pr .pact-p{min-height:92px}
.pact-cup{position:absolute;left:50%;top:-10px;transform:translateX(-50%);width:28px;height:19px;background:var(--bg);border-radius:8px;display:grid;place-items:center;z-index:1}
.pact-cup svg{width:24px;height:17px}
.pact-pr.pact-str{border:1px dashed rgba(255,255,255,.3);background:none}
.pact-pr.pact-str.pact-mine{border-color:rgba(236,210,154,.75);box-shadow:none}
.pact-tag{position:absolute;left:50%;top:-9px;transform:translateX(-50%);font-size:11px;font-weight:800;color:var(--mu);background:var(--bg);border-radius:8px;padding:0 6px;line-height:17px;white-space:nowrap;z-index:1}
.pact-p.pact-off{opacity:.45}
.pact-a.pact-am{background:#1c1c22;color:var(--mu);box-shadow:0 0 0 1px var(--line)}
.pact-bar small{display:block;font-size:11px;font-weight:700;opacity:.75;margin-top:1px}
.pact-demo{display:grid;gap:14px;justify-items:center}
.pact-row2{grid-auto-flow:column;gap:14px}
.pact-dr{display:flex;align-items:center;gap:8px;animation:fin .4s backwards}
.pact-dr .mono{width:40px;height:40px;font-size:16px}
.pact-ar{font-size:20px;color:var(--mu);font-weight:900}.pact-ar.pact-ok{color:var(--gold2)}
.pact-dr b{font-size:14px;color:var(--gold2);margin-left:4px}.pact-dr i{font-style:normal;font-size:12px;color:var(--mu);margin-left:4px}
.pact-ch{display:grid;justify-items:center;gap:6px;border:1px solid var(--line);border-radius:14px;padding:14px 12px;min-width:104px;background:linear-gradient(180deg,#18181e,#0f0f13);animation:fin .4s backwards}
.pact-ch span svg{width:44px;height:32px}.pact-ch b{font-size:15px;color:var(--gold2)}
.pact-chT{border-color:rgba(210,58,72,.55)}.pact-chT b{color:#f0a0a8}
.pact-dp{width:92px;animation:fin .4s backwards}
.pact-tb{border-collapse:separate;border-spacing:4px;font-size:13px}
.pact-tb th{font-size:12px;color:var(--mu);font-weight:700;padding:2px 4px}
.pact-tb td{border:1px solid var(--line);border-radius:9px;padding:9px 10px;font-weight:900;text-align:center;white-space:nowrap}
.pact-tb .pact-g{color:var(--gold2);background:rgba(236,210,154,.1)}.pact-tb .pact-y{color:var(--grn)}.pact-tb .pact-x{color:var(--red)}
@media (max-height:740px){.pact-p{min-height:0;padding:9px 2px 8px}.pact-pr .pact-p{min-height:0}.pact-ps{gap:15px 6px;margin:10px 0 8px}.pact-top{min-height:0;padding:5px 10px;margin-bottom:8px}.pact-p>.mono{width:26px;height:26px;font-size:12px}}`,
  async play(ctx){
    const S=paNew(ctx.R,ctx.players,await ctx.hs('rn')),me=S.P.find(p=>p.me),info=id=>ctx.players.find(p=>p.id===id);
    ctx.body.innerHTML=`<div class="pact-top"></div><div class="pact-ps"></div>`;
    ctx.body.appendChild(ctx.talk);
    const top=ctx.body.querySelector('.pact-top'),ps=ctx.body.querySelector('.pact-ps');
    const call=id=>{const n=info(id).name;return n==='나'?'당신':n}; // 딜러가 부르는 이름
    const tag=id=>id==='me'&&info(id).name==='나'?'당신':info(id).name+' 님'; // 봇이 부르는 이름
    const line=async(id,t)=>{ctx.say(id,t);await ctx.wait(900+t.length*40)}; // 읽을 틈: 0.9초 + 글자당 0.04초
    const head=(html,right)=>{top.innerHTML=`${PA_IC}<div>${html}</div>${right!=null?`<div class="pact-r">${right}</div>`:''}`};
    const myChips=()=>`내 ${ctx.ico('chip',null,'칩')}<br><b>${me.chips}</b>`;
    // 얼굴 칸: o.to=고른 사람(짝 못 됨), o.badge=[글, 클래스], o.solo=짝 없음(흐리게), o.off=방금 짝(못 고름)
    const card=(p,o={})=>{const q=info(p.id),btn=o.pickable&&!p.me&&!o.off;if(o.off)o={...o,badge:['방금 짝','pact-am']};else if(o.pk&&paOut(S,p))o={...o,badge:['낯선 잔 ✕','pact-am']};
      let bd='';if(o.to)bd+=`<span class="pact-to">→${mono(info(o.to),1)}</span>`;if(o.badge)bd+=`<span class="pact-a ${o.badge[1]}">${o.badge[0]}</span>`;
      const cls='pact-p'+(p.me?' pact-me':'')+(o.sel===p.id?' pact-sel':'')+(o.solo?' pact-solo':'')+(o.off?' pact-off':'');
      const inner=`${bd}${mono(q)}<div class="pact-nm">${esc(q.name)}</div><div class="pact-c">${ctx.ico('chip',null,'칩')} <b>${p.chips}</b></div><div class="pact-rec"><span>지킴 <b class="pact-k">${p.kept}</b></span><span>배신 <b class="${p.bet?'pact-bd':''}">${p.bet}</b></span></div>`;
      return btn?`<button class="${cls}" data-pa="${esc(p.id)}" aria-label="${esc(q.name)} 고르기">${inner}</button>`:`<div class="${cls}">${inner}</div>`};
    // 고르기: {pk, sel, pickable, prev=지난 라운드 고름(→)} · 짝 공개: {pairs=약속 짝, str=낯선 잔, pick} · 잔 공개: {pairs, str, pick, r} · 끝: {pairs:[], bonus}
    const draw=(o={})=>{
      if(!o.pairs){ps.innerHTML=S.P.map(p=>card(p,{...o,to:o.prev&&o.prev[p.id],off:o.pk&&p.id===me.mate})).join('');return}
      const stS=new Set(o.str||[]),all=o.pairs.concat(o.str||[]),inP=new Set(all.flat()),prs=all.sort((a,b)=>b.includes('me')-a.includes('me'));
      const badge=id=>{if(o.r&&o.r.act[id]){const a=o.r.act[id],g=o.r.gain[id],y=o.r.act[o.r.pairs.find(pr=>pr.includes(id)).find(x=>x!==id)];return[`${a==='s'?'나눔':'혼자'} ${paSg(g)}`,a==='t'?'pact-at':y==='t'?'pact-ah':'pact-as']}
        return o.bonus&&o.bonus[id]?[`보너스 +${o.bonus[id]}`,'pact-as']:null};
      ps.innerHTML=prs.map(pr=>`<div class="pact-pr${stS.has(pr)?' pact-str':''}${pr.includes('me')?' pact-mine':''}">${stS.has(pr)?'<span class="pact-tag">낯선 잔</span>':`<span class="pact-cup">${PA_CHEERS}</span>`}${pr.map(id=>card(paGet(S,id),{badge:badge(id)})).join('')}</div>`).join('')
        +S.P.filter(p=>!inP.has(p.id)).map(p=>card(p,{solo:!o.bonus,to:o.pick&&o.pick[p.id],badge:badge(p.id)})).join('');
    };
    const annText=a=>{if(!a.tgt)return PA_SAY.rest;const n=tag(a.tgt);return PA_SAY.ann[paGet(S,a.id).type].replace('{n이}',jo(n,'이','가')).replace('{n}',n)};
    draw();head('잔을 나눌 <b>한 사람</b>을 고르는 게임',myChips());
    ctx.card({kick:'GAME 14',big:'약속의 잔',sm:`${PA_MIN}~${PA_MAX}라운드 · 칩 ${PA_START}개로 시작`});
    await ctx.wait(1900);
    const anns=[]; // 라운드마다 봇 한마디(판 기록에서 거짓말 찾기)
    // 온라인: 값은 자리 번호로 주고받음(-1=안 고름). 고르기·잔은 모두 몰래 동시에(secret, 내 것부터), 봇 결정은 방장 기기만
    const ix=id=>S.P.findIndex(p=>p.id===id),pid_=i=>i<0?null:S.P[i].id,seat=(v,lo=0)=>Number.isInteger(v)&&v>=lo&&v<S.n;
    const pkOk=p=>v=>v===-1||seat(v)&&S.P[v]!==p&&S.P[v].id!==p.mate,aOk=v=>v==='s'||v==='t';
    for(;;){
      const k=S.round+1;
      ctx.pill(`${k}라운드`);ctx.picked(null);
      // 봇은 지난 기록과 한마디만 보고 미리 고른다(내 선택과 동시) → 한마디는 그 선택을 말하거나 거짓말. 한마디(누가·누구를)는 심판 값으로 공개
      let pre={};
      const av=await ctx.act(null,'n'+k,()=>{const b=paBotPicks(S,k===1?2:1);pre=b.pick;return b.ann.flatMap(a=>[ix(a.id),ix(a.tgt)])},
        {ok:v=>Array.isArray(v)&&v.length%2===0&&v.length<=4&&v.every((x,j)=>j%2?seat(x,-1)&&x!==v[j-1]:seat(x)&&!S.P[x].me&&S.P[x].type!=='human')});
      const ann=[];for(let j=0;j<av.length;j+=2)ann.push({id:S.P[av[j]].id,tgt:pid_(av[j+1])});anns.push(ann);
      const prev=k>1?S.hist[k-2].pick:null; // 누가 누구를 골랐는지는 공개 → 고르는 동안에도 보여 준다
      draw({pk:1,prev});head('잔을 나눌 <b>한 사람</b>을 고르세요',myChips());
      await line(null,k===1?'1라운드. 잔을 나눌 사람을 한 명 고르십시오.':`${k}라운드. 다시 잔을 나눌 사람을 고르십시오.`);
      for(const a of ann)await line(a.id,annText(a));
      const mine=await ctx.act(me.id,'p'+k,ctx.auto?async()=>{await ctx.wait(100);return ix(paPickBot(S,me,ann))}:()=>ctx.input(res=>{
        let sel=null;const others=S.P.filter(p=>!p.me&&p.id!==me.mate);
        const redraw=()=>{draw({pk:1,pickable:true,sel,prev});
          ctx.bar.innerHTML=`<button class="btn ghost">아무나</button><button class="btn"${sel?'':' disabled'}>${sel?esc(info(sel).name)+' 고르기':'얼굴을 누르세요'}</button>`;
          ctx.bar.children[0].onclick=()=>res(ix(others[Math.floor(Math.random()*others.length)].id));
          ctx.bar.children[1].onclick=()=>{if(sel)res(ix(sel))}};
        ps.onclick=e=>{const b=e.target.closest('button[data-pa]');if(!b)return;sel=b.dataset.pa;redraw()};
        ctx.hint(paOut(S,me)?'방금 혼자 마셔서 이번엔 낯선 잔에 못 껴요. 서로 골라야 짝이 돼요.':prev?'방금 짝은 못 골라요. →는 지난 라운드에 고른 사람.':`서로 고르면 약속 짝(+${PA_CUP.mut}). 못 만나면 낯선 잔(+${PA_CUP.str}).`);redraw();
      }),{secret:true,ok:pkOk(me)});
      ps.onclick=null;ctx.hint('');ctx.bar.innerHTML='';
      const pick={me:paFixPick(S,me,pid_(mine))};
      draw({pk:1,sel:pick.me,prev});head(`<b>${esc(info(pick.me).name)}</b> 고름 · 다른 사람들이 고르는 중…`,myChips());
      // 몰래 고르기: 내가 고른 뒤 남은 사람이 한 명씩 ✓ → 모두 고르면 공개(온라인 친구 기기는 모두 낸 뒤 한꺼번에).
      //  생각 시간 무작위는 f를 부를 때 먼저 뽑음(혼자 할 때 ctx.R 순서 그대로). 사람 자리가 시간이 지나 봇이 되면 그때 계산
      ctx.picked('me');let ch=Promise.resolve();
      await Promise.all(S.P.filter(p=>!p.me).map(p=>ctx.act(p.id,'p'+k,()=>{const ms=600+ctx.R()*400;return ch=ch.then(()=>ctx.think(p.id,ms)).then(()=>ix(p.id in pre?pre[p.id]:paPickBot(S,p,ann)))},{secret:true,ok:pkOk(p)})
        .then(v=>{pick[p.id]=pid_(v);ctx.picked(p.id)})));
      // 낯선 잔 짝(무작위)은 심판 값으로: 자리 번호 둘씩. 서로 고른 짝·방금 혼자 마신 사람이 아니고, 방금 짝끼리가 아닌지 검사
      const m=paMatch(S,pick),used=new Set(m.mut.flat()),sv=await ctx.act(null,'m'+k,()=>m.str.flat().map(ix),{ok:v=>Array.isArray(v)&&v.length%2===0&&new Set(v).size===v.length
        &&v.every((x,j)=>seat(x)&&!used.has(S.P[x].id)&&!paOut(S,S.P[x])&&(j%2===0||S.P[v[j-1]].mate!==S.P[x].id))});
      m.str=[];for(let j=0;j<sv.length;j+=2)m.str.push([S.P[sv[j]].id,S.P[sv[j+1]].id]);m.pairs=m.mut.concat(m.str);
      const mp=m.pairs.find(pr=>pr.includes('me')),pid=mp&&mp.find(id=>id!=='me'),pq=pid&&paGet(S,pid),mst=!!mp&&m.str.includes(mp),cup=mst?PA_CUP.str:PA_CUP.mut;
      draw({pairs:m.mut,str:m.str,pick:m.pick});ctx.turn(null,'짝 공개');
      if(mp)head(`${mst?'낯선 잔 · ':''}<b>${esc(jo(info(pid).name,'과','와'))}</b> ${mst?'':'약속 '}짝 · 지킴 ${pq.kept} · 배신 ${pq.bet}`,myChips());
      else{head('짝이 없어요 · 이번 라운드 0칩',myChips());ctx.flash('짝 없음','bad','이번 라운드 0칩')}
      const cnt=m.mut.length?`약속 짝 ${m.mut.length}쌍`+(m.str.length?`, 낯선 잔 ${m.str.length}쌍. `:'. '):m.str.length?'서로 고른 사람이 없어 모두 낯선 잔입니다. ':'';
      await line(null,!m.pairs.length?'짝이 된 사람이 없습니다. 모두 0칩입니다.':cnt+(mp?`${call('me')}의 짝은 ${call(pid)}입니다.`:paOut(S,me)?`${jo(call('me'),'은','는')} 방금 혼자 마셔 낯선 잔에 못 낍니다.`:`${jo(call('me'),'은','는')} 짝이 없습니다.`));
      const act={};
      if(m.pairs.length){
        ctx.picked(null);
        // 잔 고르기도 모든 자리가 같은 이름으로 몰래 냄(짝 없는 자리는 바로 's', 쓰지 않음 — 모두 내야 공개되니까)
        const ck='c'+k,inP=new Set(m.pairs.flat()),am=await ctx.act(me.id,ck,!mp?()=>'s':ctx.auto?async()=>{await ctx.wait(100);return paActBot(S,me,pq,mst)}:()=>ctx.input(res=>{
            ctx.hint(`나눌지 혼자 마실지 고르세요. 둘 다 나누면 ${cup}칩씩. 혼자 마시면 더 받지만 다음 라운드 낯선 잔에 못 껴요.`);
            ctx.bar.innerHTML=`<button class="btn ghost pact-bar">혼자 마시기<small>+${cup+2} 또는 −${PA_BOTH}</small></button><button class="btn pact-bar">나누기<small>+${cup} 또는 +${PA_HURT}</small></button>`;
            ctx.bar.children[0].onclick=()=>res('t');ctx.bar.children[1].onclick=()=>res('s');
          }),{secret:true,ok:aOk});
        if(mp){act.me=am;ctx.hint('');ctx.bar.innerHTML='';ctx.picked('me')}
        // 짝이 된 봇이 한 명씩 고민 → 모두 정하면 공개('n/N명 골랐어요'는 짝 없는 사람까지 세니 차례 글을 직접 쓴다)
        const ds=m.pairs.flat().filter(id=>id!=='me');let done=mp?1:0;const all=ds.length+done;
        head(mp?`<b>${act.me==='t'?'혼자 마시기':'나누기'}</b>를 골랐어요 · 짝을 기다리는 중…`:'짝들이 잔을 고르는 중…',myChips());
        //  짝 순서대로(혼자 할 때 ctx.R 순서 그대로: 생각 시간 모두 → 봇 잔 고르기), 짝 없는 자리는 맨 뒤
        const other=id=>m.pairs.find(pr=>pr.includes(id)).find(x=>x!==id);let ch2=Promise.resolve();
        await Promise.all([...ds,...S.P.map(p=>p.id).filter(id=>id!=='me'&&!inP.has(id))].map(id=>ctx.act(id,ck,!inP.has(id)?()=>'s':()=>{const ms=600+ctx.R()*400;
          return ch2=ch2.then(()=>{ctx.turn(id,jo(info(id).name,'이','가')+' 고민 중…');return ctx.wait(ms)}).then(()=>paActBot(S,paGet(S,id),paGet(S,other(id)),m.str.some(pr=>pr.includes(id))))},{secret:true,ok:aOk})
          .then(v=>{if(!inP.has(id))return;act[id]=v;ctx.picked(id);ctx.turn(null,`${++done}/${all}명 정했어요`)})));
      }
      const r=paPlay(S,m,act);
      draw({pairs:r.mut,str:r.str,pick:r.pick,r});ctx.turn(null,'잔 공개');
      if(mp){const x=r.act.me,y=r.act[pid],g=r.gain.me,t=x==='s'?(y==='s'?'둘 다 나눔':'배신당함'):(y==='s'?'혼자 마심':'둘 다 혼자');
        head(`${t} · <b>${paSg(g)}</b>칩`,myChips());ctx.flash(t,y==='s'?'good':'bad',`${paSg(g)}칩`)}
      if(m.pairs.length){
        const tk=Object.keys(r.act).filter(id=>r.act[id]==='t');
        await line(null,!tk.length?'모든 짝이 잔을 나눴습니다.':tk.length===1?`${jo(call(tk[0]),'이','가')} 혼자 마셨습니다.`:`혼자 마신 사람이 ${tk.length}명입니다.`);
        // 한마디: 배신당한 봇 > 배신한 봇 > 반쯤은 나눈 봇 하나
        const bots=r.pairs.flat().filter(id=>id!=='me'&&paGet(S,id).type!=='human'),other=id=>r.pairs.find(pr=>pr.includes(id)).find(x=>x!==id);
        const hurt=bots.find(id=>r.act[id]==='s'&&r.act[other(id)]==='t'),took=bots.find(id=>r.act[id]==='t'&&r.act[other(id)]==='s');
        const b=hurt||took||(S.R()<.5&&bots.length?bots[Math.floor(S.R()*bots.length)]:null);
        if(b)await line(b,PA_SAY[b===hurt?'hurt':b===took?'took':'kept'][paGet(S,b).type]);
      }
      // 비밀 라운드 수: 끝났는지는 심판 값으로(6·7라운드 뒤에만 물음 — 8라운드면 늘 끝)
      const fin=S.round>=PA_MAX||S.round>=PA_MIN&&await ctx.act(null,'e'+S.round,()=>S.round>=S.rounds,{ok:v=>typeof v==='boolean'});
      if(ctx.auto)await ctx.wait(100);
      else await ctx.input(res=>{ctx.bar.innerHTML=`<button class="btn">${fin?'결과 보기':'다음 라운드'}</button>`;ctx.bar.firstChild.onclick=()=>res()});
      ctx.bar.innerHTML='';
      if(fin)break;
    }
    S.rounds=S.round; // 온라인 친구 기기는 끝나서야 앎
    // 끝: 배신 0번 보너스
    const bonus=paEnd(S),clean=S.P.filter(p=>bonus[p.id]);
    ctx.pill('끝');ctx.picked(null);draw({pairs:[],bonus});ctx.turn(null,'마지막 잔');
    head(bonus.me?`약속을 끝까지 지켰어요 · <b>+${PA_CLEAN}</b>칩`:`끝까지 배신 0번 → <b>+${PA_CLEAN}</b>칩`,myChips());
    await line(null,`${S.rounds}라운드가 마지막 잔이었습니다.`);
    await line(null,clean.length?`끝까지 약속을 지킨 ${clean.length}명에게 칩 ${PA_CLEAN}개를 드립니다.`:'끝까지 약속을 지킨 사람은 없습니다.');
    // 1위가 칩·배신까지 같으면 어떻게 정했는지 알린다(골라진 횟수 → 추첨)
    // 끝 순위(동점은 추첨)는 심판 값으로 — 온라인 기기마다 같게. 남이 보낸 순서는 칩·배신·골라진 횟수 순서가 맞는지 검사
    const o0=paRank(S),oi=await ctx.act(null,'rk',()=>o0.map(ix),{ok:v=>Array.isArray(v)&&v.length===S.n&&new Set(v).size===v.length&&v.every((i,j)=>seat(i)&&(!j||paCmp(S.P[v[j-1]],S.P[i])<=0))});
    const order=oi.map(i=>S.P[i].id),w=paGet(S,order[0]),T=order.filter(id=>{const q=paGet(S,id);return q.chips===w.chips&&q.bet===w.bet}),V=T.filter(id=>paGet(S,id).voted===w.voted);
    if(T.length>1)await line(null,V.length>1?`${V.map(call).join('·')} 모두 ${w.chips}칩, 골라진 횟수도 같아 추첨으로 ${jo(call(order[0]),'이','가')} 1위입니다.`:`${T.map(call).join('·')} 모두 ${w.chips}칩. 가장 많이(${w.voted}번) 골라진 ${jo(call(order[0]),'이','가')} 1위입니다.`);
    const score={};for(const p of S.P)score[p.id]=p.chips;
    ctx.done({order,tie:paTie(S,order),score,unit:'칩',mine:[['칩',me.chips],['지킴',me.kept+'번'],['배신',me.bet+'번'],['약속 짝',S.hist.filter(h=>h.mut.some(x=>x.includes('me'))).length+'번']],review:paReview(S,id=>id==='me'?'나':info(id).name,anns)});
  }
});
})();

;// ── games/tablefit.js
(()=>{
// CORE START — 합석 규칙(화면과 상관없음, sim/tablefit.test.js가 이 구간을 읽는다)
// 테이블 4개마다 정원(의자 1~4개)과 1인당 칩. 모두 몰래 테이블 하나를 고른다.
// 앉은 사람 수가 정원과 딱 맞으면 앉은 사람 모두 그 칩, 모자라면 0, 넘치면 모두 −1. 고르기 전에 "나는 ○번"이라고 말할 수 있다(거짓도 됨).
// 방금 라운드에 1인석에서 딱 맞은 사람은 이번 라운드 1인석에서 칩을 못 받는다(연달아 차지하기 막기).
const TF_ROUNDS=5,TF_START=5,TF_NT=4,TF_PEN=1,TF_TRUST=.3;
function tfNew(R,players){
  return{R,n:players.length,round:0,T:[],ann:{},av:0,base:[],hist:[],
    P:players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,chips:TF_START,fit:0,over:0,under:0,made:0,kept:0,pals:[],picks:[]}))};
}
// 12-07: 사람끼리(봇 없음) '1인석 말하고 지키기'가 53%(2400판). 1인석 넘침 벌점을 키우면(−2~−6) 5~8명 봇 판에서 봇이 1인석 넘침으로 칩을 잃어
// '2인석 말하고 지키기'가 27~48%가 됨 → 벌점은 −1 그대로 두고, 1인석을 연달아 차지할 때만 칩을 줄인다
const TF_V1R=0;
const tfRep=(S,p)=>{const h=S.hist[S.hist.length-1],k=p.picks[p.picks.length-1];return!!h&&h.T[k].c===1&&h.res[k].st==='fit'};
const tfV=(S,p,t)=>t.c===1&&tfRep(S,p)?TF_V1R:t.v; // p가 이번에 t에서 딱 맞으면 받을 칩
const tfVal=c=>5-c; // 1인당 칩: 1인석 4, 2인석 3, 3인석 2, 4인석 1(1인석 5칩이면 '1인석 말하고 지키기'가 8명 33%)
const tfById=(S,id)=>S.P.find(p=>p.id===id);
// 이번 라운드 테이블: 정원 합은 4~6명 인원~+2, 7~8명 인원−1~+1(6명을 −1~+1로 하면 넘침이 55%라 읽을 틈이 없었다)
// R: 온라인은 ctx.rs로 받은 공개 무작위(모든 기기 같음), 혼자면 S.R
function tfDeal(S,R=S.R){
  const n=S.n,t=n-(n>=7?1:0)+Math.floor(R()*3);
  let cs;do cs=Array.from({length:TF_NT},()=>1+Math.floor(R()*4));while(cs.reduce((a,b)=>a+b,0)!==t);
  S.T=cs.map(c=>({c,v:tfVal(c)}));S.ann={};S.av++;S.base=tfBase(S);return S.T;
}
// 테이블 t에 내가 앉을 때: 딱 맞을 확률 pe, 넘칠 확률 po, 기대 칩 ev(남들이 t를 고를 확률 목록 ps).
// 남이 몇 명 올지를 하나씩 더해 정확히 센다(d[i]=i명, d[c]=c명 이상)
function tfOdds(t,ps){const c=t.c,d=new Float64Array(c+1);d[0]=1;
  for(const p of ps){d[c]+=d[c-1]*p;for(let i=c-1;i>0;i--)d[i]=d[i]*(1-p)+d[i-1]*p;d[0]*=1-p}
  return{pe:d[c-1],po:d[c],ev:t.v*d[c-1]-TF_PEN*d[c]}}
// 아무것도 모를 때 한 사람이 각 테이블로 갈 확률: 정원 비율에서 시작해 '모두가 조금씩 더 나은 쪽으로' 몇 번 고친 값
function tfBase(S){
  const tot=S.T.reduce((a,t)=>a+t.c,0);let p=S.T.map(t=>t.c/tot);
  for(let it=0;it<40;it++){const ev=S.T.map((t,k)=>tfOdds(t,Array(S.n-1).fill(p[k])).ev),m=Math.max(...ev),w=ev.map(e=>Math.exp((e-m)/.8)),z=w.reduce((a,b)=>a+b,0);
    p=p.map((x,k)=>.75*x+.25*w[k]/z)}
  return p;
}
const tfSay=(S,id,k)=>{S.ann[id]=k;S.av++};
// 버릇 묶음: 정원 가장 작은(N)·가장 큰(X) 테이블, 남이 말한 테이블(F)
function tfSets(T,ann,id){const cs=T.map(t=>t.c),mn=Math.min(...cs),mx=Math.max(...cs),ix=T.map((t,k)=>k);
  return{N:ix.filter(k=>cs[k]===mn),X:ix.filter(k=>cs[k]===mx),F:[...new Set(Object.entries(ann).filter(([i])=>i!==id).map(([,k])=>k))]}}
// 남이 이번에 어디 갈지 어림(공개 정보만): B = 버릇을 모를 때의 어림. 지난 고른 곳으로 버릇(같은 번호·가장 작은·가장 큰·남이 말한 곳)을 가려 믿고,
// 이번에 말했다면 말한 대로 앉은 비율만큼(최대 TF_TRUST) 그 테이블 쪽으로. 1인석 말은 누구나 탐내니 믿지 않는다(믿어 주면 '1인석 말하고 지키기'가 4명 44%). 사람·봇 모두 같은 잣대(봇도 남의 성격을 미리 알지 않음).
// 버릇(hab)은 견제할 때만 쓴다: 버릇을 보고 비켜 주면 '늘 같은 번호'·'늘 1인석'이 이겼다
const TF_HAB={B:1,I:.15,N:.15,X:.15,F:.15},TF_HIT=.85;
function tfPred(S,id,B,hab){
  const p=tfById(S,id),lik=(set,b,x)=>set&&set.length?(set.includes(x)?TF_HIT/set.length:0)+(1-TF_HIT)/TF_NT:b[x];
  S.hw=S.hw&&S.hw.r===S.round?S.hw:{r:S.round};
  const w=S.hw[id]||(S.hw[id]=(()=>{const w={...TF_HAB};S.hist.forEach((h,r)=>{const x=p.picks[r],s=tfSets(h.T,h.ann,id);
    w.B*=h.base[x];w.I*=lik(r?[p.picks[r-1]]:null,h.base,x);w.N*=lik(s.N,h.base,x);w.X*=lik(s.X,h.base,x);w.F*=lik(s.F,h.base,x)});return w})());
  const s=tfSets(S.T,S.ann,id),dist=set=>set&&set.length?S.T.map((t,k)=>(set.includes(k)?TF_HIT/set.length:0)+(1-TF_HIT)/TF_NT):B;
  const D={B,I:dist(p.picks.length?[p.picks[p.picks.length-1]]:null),N:dist(s.N),X:dist(s.X),F:dist(s.F)};
  let z=0,q=S.T.map(()=>0);if(hab)for(const h in w){z+=w[h];q=q.map((x,k)=>x+w[h]*D[h][k])}q=hab?q.map(x=>x/z):B.slice();
  const a=S.ann[id];if(a!=null){const t=S.T[a].c===1?0:Math.min(TF_TRUST,(p.kept+1)/(p.made+2));q=q.map((x,k)=>x*(1-t)+(k===a?t:0))}
  return q;
}
// 의리: 같이 딱 맞았던 사람이 이번에 말한 테이블(아직 자리가 남은 곳)
function tfPalAnn(S,b){
  for(const id of b.pals){const k=S.ann[id];if(k==null)continue;const n=Object.entries(S.ann).filter(([i,x])=>x===k&&i!==b.id).length;if(n<S.T[k].c)return k}
  return null;
}
// 견제 대상: 나보다 칩이 많은 1등(공동 포함)이 어디 갈지 뻔하면(말했거나 버릇, 어림 50% 이상) 그 테이블.
// 1인석이면 몇몇 봇이 일부러 앉아 막고(TF_SPITE), 여럿 앉는 테이블이면 같이 앉아 주지 않는다(TF_DENY, 기대 칩에서 뺌)
const TF_SPITE={fox:.45,greedy:.3,bluff:.25,calc:.2},TF_DENY={fox:1.5,calc:.9,greedy:.9,bluff:.6,safe:.4,coward:.4,loyal:0};
function tfTarget(S,b){
  const top=Math.max(...S.P.map(p=>p.chips));if(b.chips>=top)return null;
  let best=null;for(const L of S.P){if(L===b||L.chips<top)continue;const q=tfPred(S,L.id,S.base,1),k=q.indexOf(Math.max(...q));if(q[k]>=.5&&(!best||q[k]>best.q))best={k,q:q[k],id:L.id}}
  return best;
}
// 봇 b가 남들의 확률 Q를 보고 정한 자기 확률: 테이블마다 기대 칩을 성격대로 기울여 고르게 섞고(온도 TF_TEMP), 말한 약속·친구·견제를 더한다
const TF_TEMP={calc:1.2,safe:1.3,greedy:1.4,coward:1.4,fox:1.4,loyal:1.4,bluff:2.2}; // 좁으면 봇 흉내만으로 8명 64%(12-07)
function tfResp(S,b,Q,ty=b.type){
  const qs=S.P.filter(p=>p!==b).map(p=>Q[p.id]),o=S.T.map((t,k)=>tfOdds({...t,v:tfV(S,b,t)},qs.map(q=>q[k]))),a=S.ann[b.id],tg=tfTarget(S,b);
  const u=o.map((x,k)=>{const t=S.T[k];let v=x.ev;
    if(ty==='safe')v=2.5*x.pe-x.po;            // 딱 맞을 확률
    else if(ty==='greedy')v+=.2*tfV(S,b,t);           // 1인석(큰 칩)
    else if(ty==='coward')v+=-1.2*x.po+.4*t.c; // 정원 큰 테이블, 넘침이 무서움
    else if(ty==='fox'&&a===k)v-=3;            // 말한 곳은 피함
    if(tg&&tg.k===k&&t.c>1)v-=TF_DENY[ty]||0;
    return v});
  const m=Math.max(...u),T=TF_TEMP[ty]||.5;let d=u.map(x=>Math.exp((x-m)/T));const z=d.reduce((s,x)=>s+x,0);d=d.map(x=>x/z);
  const mix=(k,f)=>{d=d.map((x,j)=>x*(1-f)+(j===k?f:0))};
  if(a!=null){if(ty==='loyal')mix(a,1);else if(ty==='greedy')mix(a,.45);else if(ty==='safe'||ty==='coward')mix(a,.8)}
  else if(ty==='loyal'){const f=tfPalAnn(S,b);if(f!=null)mix(f,.7)}
  if(tg&&S.T[tg.k].c===1&&TF_SPITE[ty])mix(tg.k,TF_SPITE[ty]);
  return d;
}
// 모두가 아는 어림 Q(사람·봇 같은 잣대): 각자 '보통 사람이라면 남들 어림에 맞춰 기대 칩 큰 쪽으로 간다'(B)에 버릇·말을 얹고,
// 서로 맞을 때까지 몇 번 고친다(한쪽만 생각하면 모두 같은 곳으로 몰려 사람이 쉽게 파고듦). 봇은 이 Q를 보고 자기 성격대로 고른다
function tfEq(S){
  if(S.eq&&S.eq.v===S.av&&S.eq.r===S.round)return S.eq.Q;
  const Q={};for(const p of S.P)Q[p.id]=tfPred(S,p.id,S.base);
  for(let it=0;it<10;it++){const nx={};
    for(const b of S.P){const o=S.T.map((t,k)=>tfOdds({...t,v:tfV(S,b,t)},S.P.filter(p=>p!==b).map(p=>Q[p.id][k])).ev),m=Math.max(...o),e=o.map(x=>Math.exp((x-m)/.6)),z=e.reduce((s,x)=>s+x,0);
      nx[b.id]=tfPred(S,b.id,e.map(x=>x/z))}
    for(const p of S.P)Q[p.id]=Q[p.id].map((x,k)=>.5*x+.5*nx[p.id][k])}
  S.eq={v:S.av,r:S.round,Q};return Q;
}
// 앉을 테이블의 확률(무작위 뽑기 전). ty를 주면 그 성격으로(사람 자동 진행은 calc)
const tfDist=(S,b,ty)=>tfResp(S,b,tfEq(S),ty||b.type);
const tfBot=(S,b,R=S.R)=>pickW(tfDist(S,b),R); // R: 화면 판은 방장만 아는 무작위(12-18 점검: 공개 S.R로 모든 기기에서 미리 계산해 친구 기기가 봇 값을 알 수 있었음)
const tfTop=(S,R)=>{const m=Math.max(...S.T.map(t=>t.v)),ix=S.T.map((t,k)=>k).filter(k=>S.T[k].v===m);return ix[Math.floor(R()*ix.length)]};
// 봇 말하기(라운드마다 합쳐 최대 3명): 의리=친구 따라 또는 갈 곳 그대로, 욕심=칩 큰 곳 찜, 허세=아무 데나, 여우=앉을 곳과 다른 곳,
// 신중·겁쟁이=가끔 갈 곳 그대로, 계산=가끔 숫자 한마디. 사람은 봇들 사이 무작위 차례에 말한다(맨 뒤에 다 듣고 말하면 너무 유리했다):
// part 0 = 사람 앞(0~2명), part 1 = 사람 뒤(나머지). 돌려주는 것: [{id,k,how:'own'|'follow'|'quip',of}]
function tfTalk(S,part){
  const R=S.R,out=[];
  if(!part||!S.tq){S.tq=shuffle(S.P.filter(p=>!p.me&&p.type!=='human'),R);S.said=0;S.pre=Math.floor(R()*3)}
  const cap=part?3:S.pre;
  while(S.tq.length&&S.said<cap){const b=S.tq.shift(),ty=b.type;let k=null,how='own',of=null;
    if(ty==='loyal'){const f=tfPalAnn(S,b);if(f!=null){k=f;how='follow';of=b.pals.find(id=>S.ann[id]===f)}else if(R()<.75)k=pickW(tfDist(S,b),R)}
    else if(ty==='greedy'&&R()<.5)k=tfTop(S,R);
    else if(ty==='bluff'&&R()<.6)k=Math.floor(R()*TF_NT);
    else if(ty==='fox'&&R()<.55)k=(pickW(tfDist(S,b),R)+1+Math.floor(R()*(TF_NT-1)))%TF_NT;
    else if((ty==='safe'||ty==='coward')&&R()<.35)k=pickW(tfDist(S,b),R);
    else if(ty==='calc'&&R()<.25){S.said++;out.push({id:b.id,k:null,how:'quip'});continue}
    if(k!=null){tfSay(S,b.id,k);S.said++;out.push({id:b.id,k,how,of})}
  }
  return out;
}
// 공개: picks={id:테이블 번호 0~3}(범위 밖이면 정원 가장 큰 테이블)
function tfPlay(S,picks){
  const rep=Object.fromEntries(S.P.map(p=>[p.id,tfRep(S,p)]));
  const who=S.T.map(()=>[]),big=S.T.reduce((a,t,k)=>t.c>S.T[a].c?k:a,0),gain={};
  for(const p of S.P){let k=+picks[p.id];if(!(Number.isInteger(k)&&k>=0&&k<TF_NT))k=big;who[k].push(p.id);p.picks.push(k);gain[p.id]=0}
  const res=S.T.map((t,k)=>{const ids=who[k],st=ids.length===t.c?'fit':ids.length>t.c?'over':'under',g=st==='fit'?t.v:st==='over'?-TF_PEN:0;
    for(const id of ids){const p=tfById(S,id),g2=st==='fit'&&t.c===1&&rep[id]?TF_V1R:g;p.chips+=g2;gain[id]=g2;p[st]++;if(st==='fit')for(const o of ids)if(o!==id&&!p.pals.includes(o))p.pals.push(o)}
    return{ids,st,g:st==='fit'&&t.c===1&&rep[ids[0]]?TF_V1R:g}});
  for(const[id,a]of Object.entries(S.ann)){const p=tfById(S,id);p.made++;if(p.picks[p.picks.length-1]===a)p.kept++}
  const r={T:S.T.map(t=>({...t})),ann:{...S.ann},base:S.base,res,gain};S.hist.push(r);S.round++;return r;
}
const tfRank=S=>shuffle(S.P.slice(),S.R).sort((a,b)=>b.chips-a.chips||b.fit-a.fit).map(p=>p.id);
function tfSim(R,players){const S=tfNew(R,players);while(S.round<TF_ROUNDS){tfDeal(S);tfTalk(S,0);tfTalk(S,1);const k={};for(const p of S.P)k[p.id]=tfBot(S,p);tfPlay(S,k)}return S}
// 판 기록(12-08): 라운드마다 테이블(정원·칩)과 앉은 사람·결과, "나는 ○번" 말을 지켰는지(✓·✗). nm(id)=부를 이름
function tfReview(S,nm){
  const L=['테이블: 번호 정원석 칩 · 딱=딱 맞음 · 말 ✓지킴 ✗안 지킴'];
  S.hist.forEach((h,r)=>{const items=h.T.map((t,k)=>`${k+1}번 ${t.c}석${t.v}칩:${h.res[k].ids.map(nm).join(',')||'빈'} ${{fit:'딱',over:'넘침',under:'모자람'}[h.res[k].st]}`),
    said=Object.entries(h.ann).map(([id,k])=>`${nm(id)} ${k+1}번${tfById(S,id).picks[r]===k?'✓':'✗'}`);
    let cur=`${r+1}R`;for(const it of[...items,...(said.length?['말:',...said]:[])]){if((cur+' '+it).length>60){L.push(cur);cur='   '+it}else cur+=' '+it}L.push(cur)});
  return L.slice(0,40);
}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const tfTie=(S,o)=>{const c=(a,b)=>b.chips-a.chips||b.fit-a.fit,P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
const EXPORT={tfTie,TF_ROUNDS,tfReview,TF_START,TF_NT,TF_PEN,TF_V1R,tfRep,tfV,tfNew,tfDeal,tfOdds,tfPred,tfDist,tfBot,tfTalk,tfSay,tfPlay,tfRank,tfSim,tfTop};
// CORE END

// 봇 말(15자 안팎, 성격대로): 선언 n=번호, v=1인당 칩
const TF_LINE={loyal:[n=>`저는 ${n}번에 앉을게요. 약속해요.`,n=>`${n}번이요. 한 말은 지켜요.`],
  greedy:[(n,v)=>`${n}번 ${v}칩은 내 자리야.`,n=>`${n}번은 내가 찜했어.`],
  bluff:[n=>`난 무조건 ${n}번! 진짜로.`,n=>`${n}번 간다. 못 믿겠어?`],
  fox:[n=>`${n}번 같이 가실 분?`,n=>`저는 ${n}번으로 갈게요.`],
  safe:[n=>`${n}번이 딱 맞을 것 같아요.`,n=>`저는 ${n}번. 확실한 쪽으로.`],
  coward:[n=>`저… ${n}번 가도 될까요?`,n=>`${n}번에 조용히 앉을게요.`],
  calc:[n=>`${n}번으로 하죠.`]};
const TF_QUIP={lo:['의자가 모자라요. 누군가는 넘쳐요.','사람이 더 많아요. 잘 세 보세요.'],hi:['의자가 남아요. 빈자리 조심.','다 안 차는 테이블이 생겨요.'],eq:['의자와 사람 수가 딱 같네요.','한 명만 어긋나도 줄줄이 틀려요.']};
const TF_FIT={greedy:'역시 내 자리였어.',safe:'딱 맞았네요. 다행이다.',calc:'계산대로예요.',bluff:'봐, 내 말 맞지?',loyal:'함께라서 맞았어요.',fox:'다들 고마워요.',coward:'휴, 살았다…'};
const TF_OVER={greedy:'왜 다 여기로 와!',safe:'아, 너무 몰렸어요.',calc:'이건 계산 밖이네요.',bluff:'다들 내 말을 믿었네?',loyal:'약속이 엇갈렸네요.',fox:'다음엔 안 속아요.',coward:'사람 많은 데는 무서워…'};
// 테이블 한 장. o: btn=누를 수 있음, sel=내가 고름, ann=[{p,kept,made}] 말한 사람, res={ids,st} 공개 결과, pp=id→참가자, anim=들어오는 연출, foot=아래 글 바꾸기
function tfCard(t,k,o={}){
  const r=o.res,seat=[];
  if(r)for(let i=0;i<Math.max(t.c,r.ids.length);i++){const id=r.ids[i];
    seat.push(id?`<span class="tablefit-st${i>=t.c?' tablefit-x':''}" style="animation-delay:${i*70}ms">${mono(o.pp(id),1)}</span>`:`<span class="tablefit-st tablefit-e">${CHAIR}</span>`)}
  else for(let i=0;i<t.c;i++)seat.push(`<span class="tablefit-st">${CHAIR}</span>`);
  const foot=o.foot||(r?(r.st==='fit'?`<b class="tablefit-ok">딱 맞음 · ${r.g!=null?r.g:t.v}칩씩</b>`:r.st==='over'?`<b class="tablefit-no">넘침 · 1칩씩 잃음</b>`:`<span>${r.ids.length?'빈자리 · 0칩':'아무도 없음'}</span>`)
    :o.ann&&o.ann.length?`${ico('speak')} ${o.ann.map(a=>`<span class="tablefit-dc">${mono(a.p,1)}<small>${a.made?a.kept+'/'+a.made:'처음'}</small></span>`).join('')}`:'<span>말한 사람 없음</span>');
  const cls=`tablefit-t${o.sel?' tablefit-sel':''}${r?' tablefit-'+r.st:''}${o.anim?' tablefit-in':''}`,dl=o.anim?` style="animation-delay:${k*80}ms"`:'';
  // o.v = 이 화면 주인이 딱 맞으면 실제로 받을 칩(방금 1인석에서 받았으면 1인석 0). 없으면 테이블 값
  const v=o.v!=null?o.v:t.v;
  const inner=`<span class="tablefit-h"><b>${k+1}번</b><span>${t.c}인석</span><span class="tablefit-v">${ico('chip',null,'칩')} ${v!==t.v?`<s>${t.v}</s>`:''}<b>${v}</b>씩</span></span><span class="tablefit-ss">${seat.join('')}</span><span class="tablefit-top"></span><span class="tablefit-f">${foot}</span>`;
  return o.btn?`<button class="${cls}" data-t="${k}" aria-pressed="${!!o.sel}" aria-label="${k+1}번 테이블, ${t.c}인석, 딱 맞으면 ${v!==t.v?`나는 ${v}칩(방금 1인석에서 받아서)`:`1인당 ${v}칩`}"${dl}>${inner}</button>`:`<div class="${cls}"${dl}>${inner}</div>`;
}
const tfCast=id=>CAST.find(p=>p.id===id);

LS.register({
  id:'tablefit',title:'합석',cat:'main',players:8,range:[4,8],
  sim(R,players){const S=tfSim(R,players),score={};for(const p of S.P)score[p.id]=p.chips;const o=tfRank(S);return{order:o,tie:tfTie(S,o),score}},
  desc:'정원이 딱 차는 테이블에만 칩. 모자라도 넘쳐도 꽝.',
  goal:"정원에 딱 맞게 앉아 칩 모으기",core:["정원(의자 수)이 작을수록 칩이 커요. 1인석 칩은 연달아 못 받아요.","모두 몰래 테이블 하나에 앉아요. 갈 곳을 미리 말해도 돼요(거짓말 가능).","앉은 사람 수가 정원과 딱 맞아야 칩. 모자라면 0, 넘치면 −1."],
  rules:`<ol><li>모두 칩 ${TF_START}개로 시작해 ${TF_ROUNDS}라운드를 해요.</li>
<li>라운드마다 테이블 ${TF_NT}개가 놓여요. <b>의자 수(1~4개)가 정원</b>이고, 정원이 작을수록 1인당 칩이 커요: 1인석 4칩 · 2인석 3칩 · 3인석 2칩 · 4인석 1칩. 단, <b>방금 라운드에 1인석에서 딱 맞은 사람</b>은 이번 라운드 1인석에서는 <b>칩을 못 받아요</b>. 의자는 모두 합쳐 인원과 비슷해요(7명 이상은 인원−1~+1개, 그보다 적으면 인원~+2개).</li>
<li>고르기 전에 원하면 "나는 ○번"이라고 말할 수 있어요. 거짓말도 돼요. 테이블 아래 얼굴 옆 숫자는 '말한 대로 앉은 횟수/말한 횟수'예요.</li>
<li>그다음 모두 동시에, 몰래 테이블 하나에 앉아요.</li>
<li>앉은 사람 수가 정원과 <b>딱 맞으면</b> 그 테이블 모두 1인당 칩을 받아요. <b>모자라면 0칩</b>, <b>넘치면 모두 1칩씩 잃어요</b>.</li>
<li>끝나면 칩이 가장 많은 사람이 1위예요. 같으면 딱 맞은 횟수가 많은 사람이 앞서요.</li></ol>`,
  intro:{kick:'GAME 15',slides:[
    {art:`<div class="tcard"><div class="kick">GAME 15</div><div class="tt serif">합석</div><div class="ts">MAIN GAME · 참가자 4~8인</div><div class="ln2"></div></div>`,line:'열다섯 번째 게임을 소개하겠습니다.'},
    {art:`<div class="tablefit-g tablefit-demo">${[1,2,3,4].map((c,k)=>tfCard({c,v:5-c},k,{anim:1,foot:`<span>${c}명이면 딱 맞음</span>`})).join('')}</div>`,
     line:'라운드마다 테이블 네 개가 놓입니다. 의자 수가 곧 정원입니다.',memo:'정원이 작을수록 1인당 칩이 큽니다. 1인석 4칩, 4인석 1칩. 1인석에서 칩을 받으면 바로 다음 라운드 1인석에선 못 받습니다.'},
    {art:`<div class="annv"><div class="bub">${mono(CAST[1],1)}<b style="color:${CAST[1].c}">${esc(CAST[1].name)}</b>저는 2번에 앉을게요.</div><div class="tablefit-g tablefit-demo tablefit-d1">${tfCard({c:2,v:3},1,{anim:1,ann:[{p:CAST[1],kept:2,made:3}]})}</div><div class="tlb">얼굴 옆 2/3 = 말한 3번 중 2번 그대로 앉음</div></div>`,
     line:'고르기 전에, 원하면 갈 테이블을 말할 수 있습니다.',memo:'말은 안 지켜도 됩니다. 다만 말한 대로 앉았는지는 모두에게 남습니다.'},
    {art:`<div class="tlw"><div class="tl"><span>${ico('speak')} 말하기(원하면)</span>›<span>몰래 앉기</span>›<span>공개</span></div><div class="tlb">모두 동시에 테이블 하나를 고릅니다</div></div>`,
     line:'그리고 모두 동시에, 몰래 테이블 하나에 앉습니다.',memo:`칩 ${TF_START}개로 시작해 ${TF_ROUNDS}라운드를 겨룹니다.`},
    {art:`<div class="tablefit-g tablefit-demo tablefit-d3">${tfCard({c:2,v:3},0,{anim:1,pp:tfCast,res:{ids:['me',CAST[2].id],st:'fit'}})}${tfCard({c:1,v:4},1,{anim:1,pp:tfCast,res:{ids:[CAST[5].id,CAST[6].id],st:'over'}})}${tfCard({c:3,v:2},2,{anim:1,pp:tfCast,res:{ids:[CAST[3].id,CAST[4].id],st:'under'}})}</div>`,
     line:'앉은 사람 수가 정원과 딱 맞으면, 그 테이블 모두 칩을 받습니다.',memo:'모자라면 0칩, 넘치면 모두 1칩씩 잃습니다.'},
    {art:`<div class="tlw"><div class="castrow">${CAST.map(p=>mono(p)).join('')}</div><div class="kick">PLAYERS 8</div></div>`,line:'그럼, 게임을 시작하겠습니다.',memo:'혼자 욕심내면 넘치고, 다들 피하면 자리가 남습니다. 남의 말을 읽으십시오.'},
  ]},
  css:`.tablefit-ps{display:flex;gap:3px;justify-content:space-between;margin:2px 0 6px}
.tablefit-pp{flex:1 1 0;min-width:0;text-align:center;font-size:11px;color:var(--mu);line-height:1.2}
.tablefit-pp .mono{margin:0 auto 1px;width:24px;height:24px;font-size:12px}
.tablefit-pp b{display:block;color:var(--tx);font-size:13px}
.tablefit-pp.tablefit-me b{color:var(--gold2)}
.tablefit-pp i{display:block;font-style:normal;font-size:11px;font-weight:900;line-height:13px;min-height:13px;color:var(--grn)}
.tablefit-pp i.tablefit-m{color:var(--red)}.tablefit-pp i.tablefit-z{color:var(--mu)}
.tablefit-info{display:flex;justify-content:space-between;align-items:baseline;gap:8px;font-size:12px;color:var(--mu);margin:0 2px 5px}
.tablefit-info b{color:var(--gold2);font-size:14px}
.tablefit-g{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin-bottom:8px}
.tablefit-t{display:block;width:100%;min-width:0;text-align:center;font:inherit;color:inherit;border:1px solid var(--line);border-radius:12px;padding:6px 6px 5px;background:radial-gradient(120% 90% at 50% 0%,rgba(236,210,154,.08),transparent 60%),linear-gradient(180deg,#17161b,#0c0c0f);box-shadow:inset 0 1px 0 rgba(236,210,154,.08),0 8px 18px -12px #000;transition:border-color .2s,box-shadow .2s,opacity .2s}
button.tablefit-t{cursor:pointer}button.tablefit-t:active{transform:scale(.96)}
.tablefit-t[aria-pressed="true"],.tablefit-sel{border-color:var(--gold2);box-shadow:0 0 0 1px rgba(236,210,154,.55),0 0 22px -6px rgba(214,170,92,.75)}
.tablefit-h{display:flex;align-items:baseline;gap:5px;font-size:11.5px;color:var(--mu);line-height:1.2;white-space:nowrap}
.tablefit-h>b{font-size:13px;color:var(--tx)}
.tablefit-v{margin-left:auto}.tablefit-v b{font-size:18px;color:var(--gold2);font-weight:900;margin-right:1px}
.tablefit-v s{font-size:12px;color:var(--mu);margin-right:3px}
.tablefit-ss{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:3px;min-height:26px;margin-top:3px}
.tablefit-st{width:24px;height:24px;display:grid;place-items:center;animation:fin .35s backwards}
.tablefit-st svg{width:21px;height:21px}
.tablefit-st .mono{width:22px;height:22px;font-size:11px;border-width:1.5px}
.tablefit-e svg{opacity:.3}
.tablefit-x .mono{box-shadow:0 0 0 2px var(--red)}
.tablefit-top{display:block;height:9px;margin:2px 14% 4px;border-radius:50%;background:radial-gradient(ellipse at 50% 30%,#f3e0ad,#c49a52 55%,#5c4422);box-shadow:0 4px 8px -4px #000,0 0 14px -6px rgba(236,210,154,.7)}
.tablefit-f{min-height:22px;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:3px 5px;font-size:11px;color:var(--mu);line-height:1.2}
.tablefit-dc{display:inline-flex;align-items:center;gap:2px}
.tablefit-dc small{font-size:11px;color:var(--gold2);font-weight:700}
.tablefit-say .it{color:inherit}
.tablefit-f .tablefit-ok{color:var(--grn);font-size:12px}.tablefit-f .tablefit-no{color:var(--red);font-size:12px}
.tablefit-fit{border-color:var(--grn);box-shadow:0 0 0 1px rgba(91,191,138,.35),0 0 20px -8px rgba(91,191,138,.85)}
.tablefit-over{border-color:rgba(224,87,77,.75);animation:tablefit-hit .9s} /* 옆으로 흔들면 판이 잠깐 가로로 넘쳐서 빛만 번쩍 */
@keyframes tablefit-hit{0%,40%{box-shadow:0 0 0 3px rgba(224,87,77,.65),0 0 24px rgba(224,87,77,.55)}100%{box-shadow:none}}
.tablefit-under{opacity:.72}
.tablefit-in{animation:fin .45s backwards}
.tablefit-demo{width:300px;max-width:100%;margin:0}
.tablefit-d1{grid-template-columns:minmax(0,150px);justify-content:center}
.tablefit-d3 .tablefit-t:nth-child(3){grid-column:1/-1;justify-self:center;width:calc(50% - 4px)}
@media (max-height:740px){.tablefit-g{gap:5px;margin-bottom:6px}.tablefit-ps{margin-bottom:4px}.tablefit-t{padding:4px 5px 3px}.tablefit-top{margin:1px 14% 3px}}`,
  async play(ctx){
    const S=tfNew(ctx.R,ctx.players),me=S.P.find(p=>p.me),R=ctx.R,info=id=>ctx.players.find(p=>p.id===id);
    const call=id=>{const n=info(id).name;return n==='나'?'당신':n}; // 딜러·봇이 부르는 이름(닉네임 그대로)
    ctx.body.innerHTML=`<div class="tablefit-ps"></div><div class="tablefit-info"></div><div class="tablefit-g"></div>`;
    ctx.body.appendChild(ctx.talk);
    const q=s=>ctx.body.querySelector(s),ps=q('.tablefit-ps'),inf=q('.tablefit-info'),gs=q('.tablefit-g');
    let shown={},sel=null,first=true; // shown: 화면에 이미 말한 선언(봇 말은 한 줄씩 보여 준다)
    let mv=[]; // 이번 라운드 테이블마다 내가 딱 맞으면 받을 칩(라운드 시작 때 정함 — 공개 뒤에 다시 세면 다음 라운드 값이 됨)
    const drawPs=gain=>{ps.innerHTML=S.P.map(p=>{const g=gain?gain[p.id]:null;
      return`<div class="tablefit-pp${p.me?' tablefit-me':''}">${mono(info(p.id))}<b>${p.chips}</b><i class="${g<0?'tablefit-m':g===0?'tablefit-z':''}">${g==null?'':g>0?'+'+g:g<0?'−'+(-g):'0'}</i></div>`}).join('')};
    const annOf=k=>Object.keys(shown).filter(id=>shown[id]===k).map(id=>{const p=tfById(S,id);return{p:info(id),kept:p.kept,made:p.made}});
    const drawG=(btn,r)=>{gs.innerHTML=S.T.map((t,k)=>tfCard(t,k,{btn,sel:sel===k,res:r&&r.res[k],pp:info,anim:first,ann:annOf(k),v:mv[k]})).join('');first=false};
    const setInf=(l,rt)=>{inf.innerHTML=`<span>${l}</span><span>${rt!=null?rt:`내 ${ctx.ico('chip',null,'칩')} <b>${me.chips}</b>`}</span>`};
    const line=async(id,t)=>{ctx.say(id,t);await ctx.wait(900+t.length*40)}; // 읽을 틈: 0.9초 + 글자당 0.04초
    const botLine=l=>{const b=tfById(S,l.id);
      if(l.how==='quip'){const sum=S.T.reduce((a,t)=>a+t.c,0),x=TF_QUIP[sum<S.n?'lo':sum>S.n?'hi':'eq'];return x[Math.floor(R()*x.length)]}
      if(l.how==='follow')return`${l.k+1}번, ${call(l.of)} 옆에 앉을게요.`;
      const f=TF_LINE[b.type]||TF_LINE.calc;return f[Math.floor(R()*f.length)](l.k+1,S.T[l.k].v)};
    const talk=async ls=>{for(const l of ls){await ctx.think(l.id,700+R()*700);if(l.k!=null){shown[l.id]=l.k;drawG(false)}await line(l.id,botLine(l))}};
    // 봇 말 목록은 심판 값(방장 기기만 tfTalk). 한 줄 = 자리×10 + (0~3 '○번' · 4~7 친구 따라 ○번 · 8 숫자 한마디). 받은 기기는 같은 차례로 tfSay
    const tOk=v=>Array.isArray(v)&&v.length<=3&&new Set(v.map(e=>Math.floor(e/10))).size===v.length&&v.every(e=>{const p=Number.isInteger(e)&&e>=0&&S.P[Math.floor(e/10)];return!!p&&!p.me&&p.type!=='human'&&e%10<=8});
    const talkAct=async part=>{let ls=null;
      const v=await ctx.act(null,'t'+part+S.round,()=>(ls=tfTalk(S,part)).map(l=>S.P.findIndex(p=>p.id===l.id)*10+(l.how==='quip'?8:(l.how==='follow'?4:0)+l.k)),{ok:tOk});
      if(!ls)ls=v.map(e=>{const b=S.P[Math.floor(e/10)],c=e%10;if(c===8)return{id:b.id,k:null,how:'quip'};
        const k=c%4,of=c>3?b.pals.find(id=>S.ann[id]===k):null;tfSay(S,b.id,k);return{id:b.id,k,how:of?'follow':'own',of}});
      await talk(ls)};
    // 테이블 누르기: 같은 테이블을 다시 누르면 취소
    const choose=redraw=>{gs.onclick=e=>{const b=e.target.closest('button[data-t]');if(!b)return;const t=+b.dataset.t;if(!(t>=0&&t<TF_NT))return;sel=sel===t?null:t;redraw()}};
    drawPs();
    ctx.card({kick:'GAME 15',big:'합석',sm:`${TF_ROUNDS}라운드 · 칩 ${TF_START}개로 시작`});
    await ctx.wait(1900);
    while(S.round<TF_ROUNDS){
      const k=S.round+1;tfDeal(S,await ctx.rs('d'+k));shown={};sel=null;first=true;mv=S.T.map(t=>tfV(S,me,t));
      const sum=S.T.reduce((a,t)=>a+t.c,0);
      ctx.pill(`${k}/${TF_ROUNDS} 라운드`);ctx.picked(null);drawPs();drawG(false);setInf(`의자 ${sum}개 · 참가자 ${S.n}명`);
      await line(null,`${k<TF_ROUNDS?k+'라운드':'마지막 라운드'}입니다. 의자 ${sum}개, 참가자 ${S.n}명입니다.`);
      await talkAct(0);
      // 내 말: 테이블을 누르고 📢 말하기, 또는 말 안 함(-1). 온라인 사람은 모두 이 차례에 몰래 동시에 말하고 함께 공개(봇 자리는 -1)
      const ak='a'+k,aok=v=>Number.isInteger(v)&&v>=-1&&v<TF_NT;
      const a=await ctx.act(me.id,ak,async()=>{let a=null;
      if(ctx.auto){await ctx.wait(100);if(R()<.3)a=pickW(tfDist(S,me),R)}
      else a=await ctx.input(res=>{
        ctx.bar.innerHTML='<button class="btn ghost" style="flex:.7">말 안 함</button><button class="btn tablefit-say"></button>';
        const go=ctx.bar.children[1],redraw=()=>{drawG(true);go.disabled=sel==null;go.innerHTML=sel==null?`${ctx.ico('speak')} 말하기`:`${ctx.ico('speak')} ${sel+1}번 말하기`};
        choose(redraw);
        ctx.hint('갈 곳을 말할까요? 테이블을 누르고 말하거나, 말 없이 넘어가요. 거짓말도 돼요.');
        setInf('말할 테이블을 누르거나, 말 안 함');
        ctx.bar.children[0].onclick=()=>res(null);
        go.onclick=()=>{if(sel!=null)res(sel)};
        redraw()});
      return Number.isInteger(a)&&a>=0&&a<TF_NT?a:-1},{secret:true,ok:aok});
      gs.onclick=null;ctx.hint('');ctx.bar.innerHTML='';
      sel=a>=0?a:null;
      if(sel!=null){tfSay(S,'me',sel);shown.me=sel;drawG(false);await line('me',`저는 ${sel+1}번 테이블에 앉을게요.`)}else drawG(false);
      setInf('다른 사람들이 말하는 중…');
      const oa={};await Promise.all(S.P.filter(p=>!p.me).map(p=>ctx.act(p.id,ak,()=>-1,{secret:true,ok:aok}).then(v=>{oa[p.id]=v})));
      for(const p of S.P)if(oa[p.id]>=0){tfSay(S,p.id,oa[p.id]);shown[p.id]=oa[p.id];drawG(false);await line(null,`${call(p.id)} 님은 ${oa[p.id]+1}번에 앉겠다고 했습니다.`)}
      await talkAct(1);
      // 몰래 앉기(내 것부터, 그다음 남의 자리 모두)
      const pk='p'+k,pok=v=>Number.isInteger(v)&&v>=0&&v<TF_NT;
      const pick=await ctx.act(me.id,pk,async()=>{let pick;
      if(ctx.auto){await ctx.wait(100);pick=tfBot(S,me)}
      else pick=await ctx.input(res=>{
        ctx.bar.innerHTML='<button class="btn"></button>';
        const go=ctx.bar.firstChild,redraw=()=>{drawG(true);go.disabled=sel==null;go.textContent=sel==null?'테이블을 고르세요':`${sel+1}번에 앉기`};
        choose(redraw);
        ctx.hint('앉을 곳을 고르세요. 모두 몰래 동시에 앉아요.'+(tfRep(S,me)?' 방금 1인석에서 칩을 받아 이번 1인석은 0칩이에요.':''));
        setInf('앉을 테이블을 누르세요 · 딱 맞아야 칩');
        go.onclick=()=>{if(sel!=null)res(sel)};
        redraw()});
      return pok(pick)?pick:tfBot(S,me)},{secret:true,ok:pok});
      gs.onclick=null;ctx.hint('');ctx.bar.innerHTML='';
      sel=pick;drawG(false);setInf('다른 사람들이 고르는 중…');
      // 내가 고른 뒤 남은 봇이 한 명씩 ✓ → 모두 고르면 공개. 무작위 순서는 예전 그대로(생각 시간 모두 → 봇 고르기 모두), 사람 자리는 그 사람 값을 기다림
      ctx.picked('me');
      const BR=await ctx.hs('tb'+k),ot=S.P.filter(p=>!p.me),dur=ot.map(()=>600+R()*400),pre={},picks={[me.id]:pick};if(BR)for(const p of ot)if(p.type!=='human')pre[p.id]=tfBot(S,p,BR); // 친구 기기(BR=null)는 봇 자리를 정하지 않음
      let ch=Promise.resolve();
      await Promise.all(ot.map((p,j)=>ctx.act(p.id,pk,()=>ch=ch.then(()=>ctx.think(p.id,dur[j])).then(()=>p.id in pre?pre[p.id]:tfBot(S,p,BR||S.R)),{secret:true,ok:pok})
        .then(v=>{picks[p.id]=v;ctx.picked(p.id)})));
      const ann=S.ann.me,r=tfPlay(S,picks),mine=r.res[pick],g=r.gain.me;
      drawPs(r.gain);drawG(false,r);ctx.turn(null,'공개');
      const stT={fit:'딱 맞음',over:'넘침',under:'빈자리'}[mine.st];
      ctx.flash(stT,mine.st==='fit'?'good':mine.st==='over'?'bad':'',`${pick+1}번 테이블 · ${g>0?`칩 ${g}개 얻음`:g<0?'칩 1개 잃음':'0칩'}`);
      setInf(`${pick+1}번 · ${stT}`,`이번 ${ctx.ico('chip',null,'칩')} <b>${g>0?'+'+g:g<0?'−'+(-g):'0'}</b>`);
      const L=s=>r.res.map((x,i)=>x.st===s?i+1+'번':null).filter(Boolean).join('·'),fs=L('fit'),os=L('over');
      await line(null,fs&&os?`딱 맞은 테이블은 ${fs}, 넘친 테이블은 ${os}입니다.`:fs?`딱 맞은 테이블은 ${fs}입니다.`:os?`딱 맞은 테이블은 없고, 넘친 테이블은 ${os}입니다.`:'딱 맞은 테이블이 없습니다.');
      if(ann!=null&&ann!==pick)await line(null,'말한 테이블과 다른 곳에 앉으셨군요. 모두 기억할 겁니다.');
      else{const c=S.P.filter(p=>!p.me&&p.type!=='human'&&r.gain[p.id]!==0);
        if(c.length&&R()<.6){const b=c[Math.floor(R()*c.length)],t=(r.gain[b.id]>0?TF_FIT:TF_OVER)[b.type];if(t)await line(b.id,t)}}
      if(ctx.auto)await ctx.wait(100);
      else await ctx.input(res=>{ctx.bar.innerHTML=`<button class="btn">${S.round<TF_ROUNDS?'다음 라운드':'결과 보기'}</button>`;ctx.bar.firstChild.onclick=()=>res()});
      ctx.bar.innerHTML='';
    }
    // 끝 순위(동점은 무작위)는 심판 값으로 — 온라인 기기마다 같게. 남이 보낸 순서는 칩·딱 맞음 순서가 맞는지 검사
    const cmp=(a,b)=>b.chips-a.chips||b.fit-a.fit,ix=await ctx.act(null,'rk',()=>tfRank(S).map(id=>S.P.findIndex(p=>p.id===id)),
      {ok:v=>Array.isArray(v)&&v.length===S.P.length&&new Set(v).size===v.length&&v.every((i,j)=>Number.isInteger(i)&&i>=0&&i<S.P.length&&(!j||cmp(S.P[v[j-1]],S.P[i])<=0))});
    const score={};for(const p of S.P)score[p.id]=p.chips;
    ctx.done({order:ix.map(i=>S.P[i].id),tie:tfTie(S,ix.map(i=>S.P[i].id)),score,unit:'칩',mine:[['칩',me.chips],['딱 맞음',me.fit+'번'],['넘침',me.over+'번'],['말한 대로',me.made?`${me.kept}/${me.made}`:'-']],review:tfReview(S,id=>id==='me'?'나':info(id).name)});
  }
});
})();

;// ── games/jar.js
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

;// ── games/gauge.js
(()=>{
// CORE START — 모두의 눈금 규칙(화면과 상관없음, sim/gauge.test.js가 이 구간을 읽는다). 게임이론 고전 실험 '평균의 몇 분의 몇 맞히기'
const GA_ROUNDS=6,GA_MULS=[.5,.6,.7,.8],GA_MAX=100,GA_HOUSE=50; // 딜러 몫: 딜러도 늘 50을 내서 평균에 들어간다(3인에서 '남보다 낮게'만 내면 이기는 길·0으로 몰려 비기는 판 막기)
// 배수: 네 가지가 한 번씩 + 무작위 둘, 섞어서
// DR: 배수 섞기용 숨긴 무작위(혼자면 R 그대로 — 무작위 순서 같음). 온라인 친구 기기는 null → 배수는 라운드마다 심판 값으로 채움
function gaNew(R,players,DR=R){
  if(players.length<3)throw new Error('모두의 눈금은 3명 이상');
  const muls=DR?shuffle([...GA_MULS,GA_MULS[Math.floor(DR()*4)],GA_MULS[Math.floor(DR()*4)]],DR):Array(GA_ROUNDS).fill(null);
  return{R,round:0,muls,hist:[],P:players.map(p=>{const k=gaKnob(R,p.type||'calc');k.d-=GA_K.dn*Math.max(0,players.length-4);return{id:p.id,type:p.type||'calc',me:!!p.me,score:0,firsts:0,h:[],k}})};
}
const gaMul=S=>S.muls[S.round];
// 봇마다 판 시작 때 몰래 정하는 성향 값: 생각 깊이 d(성격별 범위 안 소수), 흔들림 sd, 겁쟁이·의리의 기준(40~60), 욕심의 거듭(1.5~2.5), 여우의 빼기(1~3), 허세의 부풀림(1.3~1.7)
function gaKnob(R,t){const st=GA_STY[t]||GA_STY.calc,[lo,hi]=st.dl;
  return{d:lo+(hi-lo)*R(),sd:st.sd*(.7+.6*R()),pw:st.pw,base:40+20*R(),pw2:1.5+R(),off:1+2*R(),up:1.3+.4*R()}}
// 자리 점수: 가장 가까운 +3, 가장 먼 −2, 나머지 모두 +1(혼자면 +3, 둘만 남으면 +3·+1)
// 12-08: 원래 +3·+1·−2만 있어 8인은 무효가 없어도 5명이 0점 → 나머지 모두 +1로(3인은 그대로 +3·+1·−2).
//   둘만 남아도 −2를 주면 4인에서 흩어지는 봇만 꼴찌를 떠안아 '늘 균형값'이 한 성격 판 54~57%로 세져서 둘이면 +3·+1(12-07과 같음)
const gaPts=n=>Array.from({length:n},(_,i)=>i===0?3:i===n-1&&n>=3?-2:1);
const gaClamp=x=>Math.max(0,Math.min(GA_MAX,Math.round(+x||0)));
// 한 라운드: picks={id:0~100}. 같은 거리끼리는 차지한 자리 점수를 더해 똑같이 나누고 소수는 버린다(0 쪽으로)
function gaPlay(S,picks){
  if(S.round>=GA_ROUNDS)throw new Error('이미 끝남');
  const n=S.P.length,mul=gaMul(S),x={};for(const p of S.P)x[p.id]=gaClamp(picks[p.id]);
  const A=[0,1,2,3].map(k=>Object.fromEntries(S.P.map(p=>[p.id,gaLv(S,p,k,false)]))),a1=A[1],a2=A[2]; // 깊이 0~3으로 계산했다면 냈을 숫자(버릇 읽기·깊이 배우기에 씀)
  const mean=(S.P.reduce((a,p)=>a+x[p.id],0)+GA_HOUSE)/(n+1),target=mean*mul,d=id=>Math.abs(x[id]-target);
  // 가장 가까운 숫자를 둘 이상이 냈으면 그 사람들은 무효(0점, 순위에서 빠짐), 그다음 가까운 숫자부터 다시 본다 — 모두 같은 균형값에 몰려 비기는 판·'늘 균형값' 막기
  // 12-08: 원래는 어디서든 같은 숫자면 무효라 8인 무효 62.6%(목표가 4~16이라 8명이 좁은 칸에 몰림). 1등 자리만 무효로 → 34.6%. 3인은 결과가 똑같다(1등 아닌 둘은 (+1−2)/2=0)
  const cnt={};for(const p of S.P)cnt[x[p.id]]=(cnt[x[p.id]]||0)+1;
  const bust=[];let rest=S.P.map(p=>p.id);
  while(rest.length){const md=Math.min(...rest.map(d)),dup=rest.filter(id=>Math.abs(d(id)-md)<1e-9&&cnt[x[id]]>1);if(!dup.length)break;bust.push(...dup);rest=rest.filter(id=>!dup.includes(id))}
  const live=rest,k=live.length;
  const ord=live.sort((a,b)=>d(a)-d(b)),pts=gaPts(k),got={},groups=[];for(const id of bust)got[id]=0;
  for(let i=0;i<k;){let j=i;while(j<k&&Math.abs(d(ord[j])-d(ord[i]))<1e-9)j++;
    const g=ord.slice(i,j),v=Math.trunc(pts.slice(i,j).reduce((a,b)=>a+b,0)/g.length);for(const id of g)got[id]=v;groups.push(g);i=j}
  const first=groups.length&&got[groups[0][0]]>0?groups[0]:[]; // 점수를 받은 가장 가까운 사람(모두 같은 거리로 0점이면 없음)
  for(const p of S.P){p.score+=got[p.id];p.h.push(x[p.id]);if(first.includes(p.id))p.firsts++;
    // 깊이 배우기: 이번 눈금에 가장 가까웠을 깊이(0~3 사이 소수) 쪽으로 성격만큼 옮긴다
    const best=gaBestDepth(A.map(a=>a[p.id]),target);p.k.d+=(GA_STY[p.type]||GA_STY.calc).lr*(best-p.k.d)}
  const r={round:S.round+1,mul,x,mean,target,got,groups,first,bust,a1,a2,a3:A[3]};
  S.hist.push(r);S.round++;return r;
}
// 봇: 공개된 것(지난 라운드 숫자·배수)만 쓴다. '생각 깊이' 단계 추리 — 깊이 0은 남이 지난 숫자를 배수만큼 조정해 낸다고 보고,
// 깊이 k는 남이 깊이 k−1로 낸다고 보고 내 숫자·딜러 50까지 넣은 눈금에 맞춘다. 사람은 지난 숫자들로 버릇을 읽어 어림한다.
// 성격: dl 처음 깊이 범위, lr 깊이 배우는 빠르기, sd 흔들림, pw 성격대로 두는 수 확률(겁쟁이 50×배수, 욕심 50×배수², 허세 부풀림, 의리 지난 1등, 여우 지난 1등보다 조금 아래, 짠돌이 지난 가운데값)
// 12-07 시험: 성격 닻을 늘 섞으면(비율 .1) 한쪽으로 치우쳐 정확한 사람에게 털림(8인 31%·한 성격 판 72%) → 평소엔 깊게, 성격은 가끔 두는 수로만
const GA_STY={coward:{dl:[2.5,4],sd:.97,pw:.06,lr:.25},greedy:{dl:[3.5,5],sd:.8,pw:.06,lr:.4},calc:{dl:[3,4.5],sd:.8,pw:0,lr:.6},bluff:{dl:[3,4.5],sd:.97,pw:.08,lr:.3},
  loyal:{dl:[3,4.5],sd:.8,pw:.06,lr:.35},fox:{dl:[3,5],sd:.8,pw:.06,lr:.55},safe:{dl:[3,4.5],sd:.8,pw:.06,lr:.35}};
// sn: 한 명 늘 때마다 흔들림 +21%. 5인부터는 한 명마다 흔들림 +5%(sx)·처음 생각 깊이 −0.125(dn) 더(3·4인 봇은 12-07 그대로).
// 12-08 새 무효·점수 규칙에서 8인 생각하는 사람이 14%(기준 15 밑) → 8인 봇을 조금 덜 정확하게. 4인까지 걸면 한 성격 판 '늘 균형값' 50.4%
const GA_K={first:35,trend:1,decay:.7,hs:3,sn:.21,sx:.05,dn:.125};
const gaMed=a=>{const s=a.slice().sort((x,y)=>x-y),k=s.length>>1;return s.length%2?s[k]:(s[k-1]+s[k])/2};
// 깊이 0 어림: q의 지난 숫자 × (이번 배수/지난 배수) × 판 흐름(지난 평균/그 전 평균, 0.7~1.05). 처음엔 GA_K.first×배수/0.65
function gaPred(S,q){
  const m=gaMul(S),h=S.hist,l=h[h.length-1];if(!l)return GA_K.first*m/.65;
  const tr=h.length>1?Math.max(.7,Math.min(1.05,l.mean/Math.max(1,h[h.length-2].mean))):1;
  return l.x[q.id]*m/l.mul*Math.pow(tr,GA_K.trend);
}
// 깊이 k로 생각하는 p가 낼 숫자: x = 배수×(남의 어림 합+딜러 50)/(n+1−배수). hum=false면 사람도 깊이 k−1로 본다(버릇 읽기 안에서 끝없이 도는 것 막기). 라운드마다 기억
function gaLv(S,p,k,hum=true){
  if(k<=0)return gaPred(S,p);
  const mm=S._mm&&S._mm.r===S.round?S._mm:(S._mm={r:S.round,m:{}}),key=p.id+'|'+k+'|'+hum;if(key in mm.m)return mm.m[key];
  const n=S.P.length,m=gaMul(S),s=S.P.filter(q=>q.id!==p.id).reduce((a,q)=>a+((q.me||q.type==='human')&&hum?gaHum(S,q):gaLv(S,q,k-1,hum)),0);
  return mm.m[key]=m*(s+GA_HOUSE)/(n+1-m);
}
// 소수 깊이는 두 깊이 사이를 나눈다
// 깊이 0~3 어림 v[0..3] 중 눈금 t에 가장 가까운 깊이(사이는 직선으로 나눠 소수로)
function gaBestDepth(v,t){let bk=0,bd=1e9;for(let k=0;k<3;k++){const a=v[k],b=v[k+1],f=a===b?0:Math.max(0,Math.min(1,(t-a)/(b-a))),y=a+(b-a)*f,d=Math.abs(y-t);if(d<bd-1e-9){bd=d;bk=k+f}}return bk}
function gaDepth(S,p,d,hum=true){const a=Math.floor(d),f=d-a;return f?(1-f)*gaLv(S,p,a,hum)+f*gaLv(S,p,a+1,hum):gaLv(S,p,a,hum)}
// 사람 버릇 읽기: 지난 숫자들에 '같은 숫자', '배수만큼 조정', '깊이 1·2·3' 중 어느 쪽이 잘 맞았는지(최근일수록 무겁게) 보고 그 무게로 섞는다
const GA_HUM=[(S,r,q)=>q.h[r-1],(S,r,q)=>q.h[r-1]*S.muls[r]/S.muls[r-1],(S,r,q)=>S.hist[r].a1[q.id],(S,r,q)=>S.hist[r].a2[q.id],(S,r,q)=>S.hist[r].a3[q.id]];
function gaHum(S,q){
  const r=S.round;if(r<1)return gaLv(S,q,1,false);if(r<2)return .5*gaPred(S,q)+.5*gaLv(S,q,2,false); // 처음엔 '한 번 계산하는 사람'으로 본다
  const now=[q.h[r-1],q.h[r-1]*gaMul(S)/S.muls[r-1],gaLv(S,q,1,false),gaLv(S,q,2,false),gaLv(S,q,3,false)];
  const e=GA_HUM.map(f=>{let t=0;for(let i=1;i<r;i++)t+=Math.abs(f(S,i,q)-q.h[i])*Math.pow(GA_K.decay,r-1-i);return t});
  const mn=Math.min(...e),w=e.map(x=>Math.exp(-(x-mn)/GA_K.hs)),z=w.reduce((a,b)=>a+b,0);
  return now.reduce((a,v,k)=>a+w[k]/z*v,0);
}
function gaAnchor(S,p,T){
  const m=gaMul(S),last=S.hist[S.hist.length-1],k=p.k,win=last&&last.first.length?last.x[last.first[0]]:null;
  switch(p.type){
    case'coward':return k.base*m;
    case'greedy':return k.base*Math.pow(m,k.pw2);
    case'bluff':return T*k.up;
    case'loyal':return win??k.base*m;
    case'fox':return win!=null?win-k.off:k.base*m-k.off;
    case'safe':return last?gaMed(Object.values(last.x)):k.base*m;
    default:return T;
  }
}
const gaZ=R=>Math.sqrt(-2*Math.log(R()||1e-9))*Math.cos(2*Math.PI*R());
// R: 기본 S.R. 화면 판은 방장만 아는 무작위(12-18 점검: 공개 S.R로 모든 기기에서 미리 계산해 친구 기기가 봇 값을 알 수 있었음)
function gaBot(S,p,R=S.R){
  const k=p.k,T=gaDepth(S,p,k.d),z=gaZ(R);
  if(R()<k.pw)return gaClamp(gaAnchor(S,p,T)+z); // 가끔 성격대로 두는 수
  return gaClamp(T+k.sd*(1+GA_K.sn*(S.P.length-3)+GA_K.sx*Math.max(0,S.P.length-4))*z); // 사람이 많을수록 넓게 흩어 같은 숫자(무효)를 피한다
}
// 순위: 점수 → 가장 가까웠던 횟수 → 무작위
function gaRank(S){return shuffle(S.P.slice(),S.R).sort((a,b)=>b.score-a.score||b.firsts-a.firsts).map(p=>p.id)}
function gaSim(R,players){
  const S=gaNew(R,players);
  while(S.round<GA_ROUNDS){const b={};for(const p of S.P)b[p.id]=gaBot(S,p);gaPlay(S,b)}
  const score={};for(const p of S.P)score[p.id]=p.score;const o=gaRank(S);return{order:o,tie:gaTie(S,o),score};
}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const gaTie=(S,o)=>{const c=(a,b)=>b.score-a.score||b.firsts-a.firsts,P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
const EXPORT={gaTie,GA_ROUNDS,GA_MULS,GA_MAX,GA_HOUSE,GA_STY,GA_K,gaNew,gaMul,gaKnob,gaPts,gaClamp,gaPlay,gaPred,gaLv,gaBestDepth,gaDepth,gaHum,gaAnchor,gaZ,gaBot,gaMed,gaRank,gaSim};
// CORE END

const LINES={coward:['저는 무난하게 갈게요…','가운데쯤이면 덜 무섭죠.'],greedy:['한 단계 더 낮게 간다.','다들 생각보다 낮게 낼걸.'],calc:['두 단계 앞을 읽었습니다.','딜러 50까지 넣어 계산했죠.'],
  bluff:['이번엔 크게 질러 볼까?','높게 내야 재밌지!'],loyal:['지난 1등 따라갑니다!','이긴 숫자가 답이죠.'],fox:['1등보다 살짝 아래로…','다들 따라 할 테니 한 칸 비켜야지.'],safe:['지난 가운데값이면 충분해요.','욕심 안 부려요.']};
const r1=v=>Math.round(v*10)/10,MUL=m=>'×'+m;
// 눈금 막대(0~100): 점 = 각자 낸 숫자(겹치면 위로 쌓음), 딜러 50, 평균, 목표
// 12-20: 점 칸 높이는 늘 5층(44px, CSS) — 라운드마다 높이가 바뀌면 아래 막대·「이 숫자로 내기」가 31px 밀려 단추 대신 막대를 누름(대표 아이폰)
function gaugeBar(r,info){
  let dots='';
  if(r){const at=[];for(const [id,v] of Object.entries(r.x).sort((a,b)=>a[1]-b[1])){let l=0;while(l<4&&at.some(([x,ll])=>ll===l&&Math.abs(x-v)<3.5))l++;at.push([v,l]); // 5층까지만 쌓고 그 위는 겹침(작은 화면 높이). 12-18: 이 두 명령이 주석 뒤에 붙어 안 돌아 점이 안 쌓였음
    const q=info(id);dots+=`<span class="gauge-dot${r.bust.includes(id)?' gauge-x':''}${q.id==='me'?' gauge-dme':''}" style="left:${v}%;bottom:${l*8}px;--c:${q.c}" title="${esc(q.name)} ${v}"></span>`}}
  return`<div class="gauge-dots">${dots}</div>
<div class="gauge-trk">${r?`<span class="gauge-fill" style="width:${r.target}%"></span>`:''}<span class="gauge-mk gauge-house" style="left:${GA_HOUSE}%"></span>${r?`<span class="gauge-mk gauge-avg" style="left:${r.mean}%"></span><span class="gauge-mk gauge-tg" style="left:${r.target}%"></span>`:''}</div>
<div class="gauge-sc"><span>0</span><span>25</span><span>50</span><span>75</span><span>100</span></div>
<div class="gauge-lg">${r?`<b>목표 ${r1(r.target)}</b> · 평균 ${r1(r.mean)} · ${MUL(r.mul)}`:'<span>딜러 50</span> · 모두 내면 평균과 목표가 나와요'}</div>`;
}

LS.register({
  id:'gauge',title:'모두의 눈금',cat:'main',players:8,range:[3,8],
  sim(R,players){return gaSim(R,players)},
  desc:'평균×배수 목표에 가장 가까운 숫자를 몰래. 1등 숫자가 겹치면 무효.',
  goal:'목표에 가장 가깝게, 6라운드 점수 1위',
  core:['모두 몰래 0~100을 내요. 딜러도 늘 50을 내요.','목표 = 모두의 평균 × 배수. 1등 +3, 꼴찌 −2, 나머지 +1.','가장 가까운 숫자가 남과 겹치면 무효(0점)예요.'],
  ref:`<h4>자리 점수</h4><table><tr><td>목표에 가장 가까움</td><td>+${gaPts(3)[0]}</td></tr><tr><td>가장 멂</td><td>−${-gaPts(3)[2]} (둘만 남으면 +${gaPts(2)[1]})</td></tr><tr><td>나머지 모두</td><td>+${gaPts(3)[1]}</td></tr>
<tr><td>1등 숫자가 겹침</td><td>그 사람들 무효(0점), 다음 사람이 1등</td></tr><tr><td>거리가 같음</td><td>그 자리 점수를 더해 똑같이 나눠요(소수 버림)</td></tr></table>
<h4>계산 예</h4><p>셋이 20·30·40, 배수 ×0.5<br>평균 (20+30+40+딜러 ${GA_HOUSE}) ÷ 4 = 35<br>목표 35 × 0.5 = 17.5 → 20 +3 · 30 +1 · 40 −2</p>
<p class="mu">배수는 ${GA_MULS.map(m=>'×'+m).join('·')}가 한 번씩 + 무작위 두 번, ${GA_ROUNDS}라운드예요.</p>`,
  rules:`<ol><li>6라운드. 라운드마다 배수(×0.5·0.6·0.7·0.8)가 공개돼요. 네 가지가 한 번씩, 나머지 두 번은 무작위예요.</li>
<li>모두 <b>몰래</b> 0~100 숫자 하나를 내요. 딜러도 늘 <b>50</b>을 내요.</li>
<li><b>목표 = (모두의 숫자 + 딜러 50)의 평균 × 배수</b>.</li>
<li>목표에 가장 가까운 사람 <b>+3</b>, 가장 먼 사람 <b>−2</b>, 나머지는 모두 <b>+1</b>이에요(둘만 남으면 +3·+1).</li>
<li><b>가장 가까운 숫자</b>를 둘 이상이 냈다면 그 사람들은 무효(0점)예요. 그다음 가까운 사람이 1등이 되고, 그 숫자도 겹쳤으면 또 무효예요.</li>
<li>거리가 같으면(1등이 아닌 자리에서 같은 숫자를 낸 사람 포함) 그 자리 점수를 더해 똑같이 나눠요(소수는 버림. 1등이 둘이면 +2씩).</li>
<li>지난 라운드 숫자는 모두 공개. 끝나면 점수 1위가 이기고, 같으면 가장 가까웠던 횟수가 많은 쪽(그래도 같으면 추첨).</li></ol>`,
  intro:{kick:'GAME 17',slides:[
    {art:`<div class="tcard"><div class="kick">GAME 17</div><div class="tt serif">모두의 눈금</div><div class="ts">MAIN GAME · 참가자 8인</div><div class="ln2"></div></div>`,line:'열일곱 번째 게임을 소개하겠습니다.'},
    {art:`<div class="gauge-demo"><div class="gauge-mul big">×0.6</div><div class="gauge-envs">${['gold','fox','salt'].map(id=>`<div>${mono(BOTS.find(b=>b.id===id))}<span class="gauge-env">?</span></div>`).join('')}</div></div>`,
     line:'라운드마다 배수가 공개되고, 모두 0부터 100 사이 숫자 하나를 몰래 냅니다.',memo:'배수는 ×0.5·0.6·0.7·0.8 중 하나입니다.'},
    {art:`<div class="gauge-eq"><span>(모두의 숫자 + 딜러 <b>50</b>) 평균</span><span>× 배수</span><b class="gauge-eqt">= 목표</b></div>`,
     line:'딜러도 늘 50을 냅니다. 모두의 평균에 배수를 곱한 값이 목표입니다.',memo:'예) 셋이 10·20·30, 딜러 50 → 평균 27.5 × 0.6 = 목표 16.5'},
    {art:`<div class="gauge-pts"><div><b>+3</b><span>가장 가까움</span></div><div><b>+1</b><span>나머지</span></div><div class="gauge-neg"><b>−2</b><span>가장 멂</span></div></div>`,
     line:'목표에 가장 가까우면 3점을 얻고, 가장 멀면 2점을 잃습니다. 나머지는 모두 1점입니다.',memo:'거리가 같으면 그 자리 점수를 똑같이 나눕니다.'},
    {art:`<div class="gauge-pts"><div class="gauge-void"><b>14</b><span>무효</span></div><div class="gauge-void"><b>14</b><span>무효</span></div><div><b>15</b><span>+3</span></div></div>`,
     line:'가장 가까운 숫자를 둘 이상이 내면 그 사람들은 무효, 0점입니다.',memo:'그다음 가까운 사람이 1등이 됩니다.'},
    {art:`<div class="tlw"><div class="castrow">${CAST.map(p=>mono(p)).join('')}</div><div class="kick">PLAYERS 8</div></div>`,line:'그럼, 게임을 시작하겠습니다.',memo:'지난 라운드 숫자는 모두 공개됩니다.'},
  ]},
  css:`.gauge-muls{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:5px;margin:2px 0 8px}
.gauge-m{border:1px solid var(--line);border-radius:9px;text-align:center;padding:4px 0 3px;background:#121217}
.gauge-m b{display:block;font-size:14px;font-weight:900;color:var(--gold2);line-height:1.2}
.gauge-m i{display:block;font-style:normal;font-size:11px;color:var(--mu);min-height:14px}
.gauge-m.on{border-color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.3)}
.gauge-m.dim b{color:var(--mu)}
.gauge-ps{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin-bottom:8px}
.gauge-p{border:1px solid rgba(255,255,255,.07);border-radius:10px;padding:5px 3px 4px;text-align:center;background:rgba(255,255,255,.02);position:relative}
.gauge-p .mono{margin:0 auto 1px}
.gauge-p .nm{font-size:11.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gauge-p .st{font-size:11px;color:var(--mu)}.gauge-p .st b{color:var(--gold2)}
.gauge-p .bd{position:absolute;top:-7px;right:3px;font-size:11px;font-weight:900;background:var(--mu);color:#1a140a;border-radius:6px;padding:0 5px;line-height:16px}
.gauge-p.gauge-me{border-color:rgba(236,210,154,.35)}
.gauge-p.gauge-1{border-color:var(--gold2)}.gauge-p.gauge-1 .bd{background:var(--gold2)}
.gauge-p.gauge-2 .bd{background:var(--gold)}
.gauge-p.gauge-far{border-color:var(--red)}.gauge-p.gauge-far .bd{background:var(--red);color:#fff}
.gauge-p.gauge-void{opacity:.55}.gauge-p.gauge-void .bd{text-decoration:line-through}
.gauge-g{border:1px solid var(--line);border-radius:12px;padding:6px 12px 6px;background:#101014;margin-bottom:6px}
.gauge-dots{position:relative;height:44px;margin:0 0 2px}
.gauge-dot{position:absolute;width:10px;height:10px;margin-left:-5px;border-radius:50%;background:var(--c);border:1px solid rgba(0,0,0,.5)}
.gauge-dot.gauge-dme{box-shadow:0 0 0 2px var(--gold2)}
.gauge-dot.gauge-x{opacity:.35}
.gauge-trk{position:relative;height:10px;border-radius:6px;background:linear-gradient(90deg,#1c1c23,#25252e);border:1px solid var(--line)}
.gauge-fill{position:absolute;left:0;top:0;bottom:0;border-radius:6px;background:linear-gradient(90deg,rgba(201,164,92,.15),rgba(201,164,92,.45))}
.gauge-mk{position:absolute;top:-4px;bottom:-4px;width:0;border-left:2px solid var(--mu)}
.gauge-house{border-left:2px dashed var(--mu);opacity:.7}
.gauge-avg{border-left-color:#8f8fa0}
.gauge-tg{border-left:3px solid var(--gold2);top:-7px;bottom:-7px;box-shadow:0 0 8px rgba(236,210,154,.6)}
.gauge-sc{display:flex;justify-content:space-between;font-size:11px;color:var(--mu);margin-top:4px}
.gauge-lg{font-size:12px;color:var(--mu);text-align:center;margin-top:1px}.gauge-lg b{color:var(--gold2)}
.gauge-nums{display:flex;flex-wrap:wrap;gap:4px;justify-content:center;margin-bottom:4px}
.gauge-n{display:inline-flex;align-items:center;gap:3px;border:1px solid var(--line);border-radius:999px;padding:1px 7px 1px 2px;font-size:12px}
.gauge-n b{color:var(--gold2)}.gauge-n i{font-style:normal;font-size:11px;color:var(--mu)}
.gauge-n.gauge-n1{background:linear-gradient(180deg,var(--gold2),var(--gold));border-color:var(--gold2);color:#1a140a}.gauge-n.gauge-n1 b,.gauge-n.gauge-n1 i{color:#1a140a}
.gauge-n.gauge-n2{border:2px solid var(--gold)}
.gauge-n.gauge-nf{border-color:var(--red)}.gauge-n.gauge-nf i{color:var(--red)}
.gauge-n.gauge-nx{opacity:.45;text-decoration:line-through}
.gauge-pick{display:flex;align-items:center;justify-content:center;gap:8px;margin-top:8px}
.gauge-pm{width:46px;height:46px;border-radius:50%;border:1px solid var(--line);background:#15151a;color:var(--gold2);font-size:16px;font-weight:800}
.gauge-pm:disabled{opacity:.3}
.gauge-v{display:block;font-size:34px;font-weight:900;color:var(--gold2);text-align:center;min-width:64px;line-height:1.1}
.gauge-sl{display:block;width:100%;height:40px;margin:2px 0 0;accent-color:#c9a45c}
.gauge-tip{font-size:11.5px;color:var(--mu);text-align:center;padding-bottom:8px}
.gauge-demo{display:grid;gap:14px;justify-items:center}
.gauge-mul.big{font-size:40px;font-weight:900;color:var(--gold2)}
.gauge-envs{display:flex;gap:22px}.gauge-envs>div{display:grid;gap:8px;justify-items:center}
.gauge-env{width:46px;height:32px;border:1px solid var(--line);border-radius:6px;display:grid;place-items:center;font-weight:900;color:var(--gold2);background:#15151a}
.gauge-eq{display:grid;gap:8px;text-align:center;font-size:15px;color:var(--mu)}.gauge-eq b{color:var(--gold2)}.gauge-eq .gauge-eqt{font-size:26px}
.gauge-pts{display:flex;gap:12px}
.gauge-pts>div{width:78px;border:1px solid var(--line);border-radius:10px;padding:8px 0;text-align:center}
.gauge-pts b{display:block;font-size:24px;font-weight:900;color:var(--gold2)}.gauge-pts span{font-size:12px;color:var(--mu)}
.gauge-pts .gauge-neg{border-color:var(--red)}.gauge-pts .gauge-neg b{color:var(--red)}
.gauge-pts .gauge-void{opacity:.5}.gauge-pts .gauge-void b{text-decoration:line-through}
@media (max-height:740px){.gauge-m i{display:none}.gauge-p .nm{display:none}.gauge-ps{margin-bottom:5px}.gauge-muls{margin-bottom:5px}.gauge-pick{margin-top:4px}.gauge-v{font-size:30px}.gauge-pm{width:44px;height:44px}}`,
  async play(ctx){
    // 아직 안 나온 라운드 배수는 숨긴 무작위 ctx.hs로: 혼자면 ctx.R 그대로, 온라인은 방장 기기만 알고 친구 기기는 null
    const S=gaNew(ctx.R,ctx.players,await ctx.hs('dl')),me=S.P.find(p=>p.me),info=id=>ctx.players.find(p=>p.id===id),n=S.P.length;
    const NM=id=>{const v=info(id).name;return id==='me'&&v==='나'?'당신':v};
    ctx.body.innerHTML=`<div class="gauge-muls"></div><div class="gauge-ps"></div><div class="gauge-g"></div><div class="gauge-nums"></div>`;
    ctx.body.appendChild(ctx.talk);
    const inBox=document.createElement('div');ctx.body.appendChild(inBox);
    const $q=c=>ctx.body.querySelector(c),muls=$q('.gauge-muls'),ps=$q('.gauge-ps'),gg=$q('.gauge-g'),nums=$q('.gauge-nums');
    ps.style.gridTemplateColumns=`repeat(${Math.min(4,n)},minmax(0,1fr))`;
    const line=async(id,t)=>{ctx.say(id,t);await ctx.wait(900+40*t.length)};
    const place=(r,id)=>r.bust.includes(id)?'void':r.groups[0]&&r.groups[0].includes(id)&&r.first.length?'1':r.got[id]<0?'far':r.got[id]>0?'2':'';
    const drawMuls=()=>{muls.innerHTML=S.muls.map((m,i)=>{const h=S.hist[i],cur=i===S.round;
      return`<div class="gauge-m${cur?' on':i>S.round?' dim':''}"><b>${m!=null&&(i<=S.round||h)?MUL(m):'?'}</b><i>${h?fmt(h.got.me??0):''}</i></div>`}).join('')};
    const drawPs=r=>{ps.innerHTML=S.P.map(p=>{const q=info(p.id),pl=r?place(r,p.id):'';
      return`<div class="gauge-p${p.me?' gauge-me':''}${pl?' gauge-'+pl:''}">${r?`<span class="bd">${r.x[p.id]}</span>`:''}${mono(q,1)}<div class="nm">${esc(q.name)}</div><div class="st"><b>${p.score}</b>점</div></div>`}).join('')};
    const drawNums=r=>{if(!r){nums.innerHTML='';return}
      const ids=[...r.groups.flat(),...r.bust];
      nums.innerHTML=ids.map(id=>{const pl=place(r,id),c=pl==='void'?'nx':pl==='1'?'n1':pl==='2'?'n2':pl==='far'?'nf':'';
        return`<span class="gauge-n${c?' gauge-'+c:''}">${mono(info(id),1)}<b>${r.x[id]}</b><i>${pl==='void'?'무효':fmt(r.got[id])}</i></span>`}).join('')};
    const last=()=>S.hist[S.hist.length-1];
    drawMuls();drawPs();gg.innerHTML=gaugeBar(null,info);
    ctx.card({kick:'GAME 17',big:'모두의 눈금',sm:`${GA_ROUNDS}라운드 · 딜러는 늘 50`});
    await ctx.wait(1900);
    while(S.round<GA_ROUNDS){
      // 이번 배수 공개: 심판 값으로(친구 기기는 이때 앎). 네 가지가 한 번씩 나올 자리가 남는지 검사
      const k=S.round+1,m=S.muls[S.round]=await ctx.act(null,'m'+k,()=>gaMul(S),{ok:v=>GA_MULS.includes(v)&&GA_MULS.filter(x=>x!==v&&!S.muls.slice(0,S.round).includes(x)).length<=GA_ROUNDS-k});
      ctx.pill(`${k}/${GA_ROUNDS} · ${MUL(m)}`);drawMuls();ctx.picked(null);
      await line(null,`${k}번째 라운드, 배수는 ${MUL(m)}입니다.`);
      // 봇 한마디: 사람 자리(온라인)는 뺌
      {const TR=rng((ctx.seed^Math.imul(k,0x9E3779B1))>>>0);for(const t of shuffle(S.P.filter(p=>!p.me&&p.type!=='human'),TR).slice(0,TR()<.5?1:2)){const L=LINES[t.type]||['…'];await line(t.id,L[Math.floor(TR()*L.length)])}} // 대사는 판 시드+라운드로 — 온라인 기기마다 같게(12-20 고칠 목록 7번)
      // 봇 숫자는 내 숫자를 보기 전에 정한다(지난 라운드 기록만 씀). 온라인: 숫자는 모두 몰래 동시에(ctx.act secret, 내 것부터), 봇 자리는 방장 기기만 계산
      const BR=await ctx.hs('gb'+k),picks={},pre={},gk='g'+k,gok=v=>Number.isInteger(v)&&v>=0&&v<=GA_MAX;if(BR)for(const p of S.P)if(!p.me&&p.type!=='human')pre[p.id]=gaBot(S,p,BR); // 친구 기기(BR=null)는 봇 숫자를 정하지 않음
      const mine=await ctx.act(me.id,gk,ctx.auto?async()=>{await ctx.wait(100);return gaBot(S,me)}:()=>ctx.input(res=>{ // 관전이면 내 자리 봇도 제 성격대로(12-18 점검 17번)
        let v=last()?Math.round(last().target):25;
        inBox.innerHTML=`<div class="gauge-pick"><button class="gauge-pm" data-d="-5" aria-label="5 빼기">−5</button><button class="gauge-pm" data-d="-1" aria-label="1 빼기">−1</button><b class="gauge-v"></b><button class="gauge-pm" data-d="1" aria-label="1 더하기">+1</button><button class="gauge-pm" data-d="5" aria-label="5 더하기">+5</button></div><input class="gauge-sl" type="range" min="0" max="${GA_MAX}" step="1" aria-label="낼 숫자"><div class="gauge-tip">(모두 + 딜러 50) 평균 ${MUL(m)} · 1등 숫자가 겹치면 무효</div>`;
        const sl=inBox.querySelector('.gauge-sl'),draw=()=>{v=gaClamp(v);inBox.querySelector('.gauge-v').textContent=v;sl.value=v;const b=inBox.querySelectorAll('.gauge-pm');b[0].disabled=b[1].disabled=v<=0;b[2].disabled=b[3].disabled=v>=GA_MAX};
        inBox.onclick=e=>{const t=e.target.closest('button');if(t&&t.dataset.d){v+=+t.dataset.d;draw()}};
        sl.oninput=()=>{v=+sl.value;draw()};
        draw();ctx.hint('0~100 숫자 하나를 몰래 내세요.');
        ctx.bar.innerHTML='<button class="btn">이 숫자로 내기</button>';ctx.bar.firstChild.onclick=()=>res(gaClamp(v));
        // 12-20: 키 작은 화면(아이폰 SE 사파리처럼 세로 약 550px)은 아래에 붙은 단추 줄이 막대를 덮어 단추를 잘못 누름 → 덮이면 그만큼만 내려 막대·단추 사이 틈을 늘 같게
        const cov=inBox.getBoundingClientRect().bottom-ctx.bar.getBoundingClientRect().top;if(cov>0)scrollBy(0,cov);
      }),{secret:true,ok:gok});
      inBox.innerHTML='';ctx.hint('');ctx.bar.innerHTML='';
      picks.me=gaClamp(mine);ctx.picked('me');
      // 남은 봇이 한 명씩 고르는 모습 → 모두 고르면 공개(남의 사람 자리는 그 사람 숫자를 기다림. 시간이 지나 봇이 맡으면 그때 계산)
      let ch=Promise.resolve();
      await Promise.all(shuffle(S.P.filter(p=>!p.me),ctx.R).map(p=>ctx.act(p.id,gk,()=>ch=ch.then(()=>ctx.think(p.id,700+ctx.R()*500)).then(()=>p.id in pre?pre[p.id]:gaBot(S,p,BR||S.R)),{secret:true,ok:gok})
        .then(v=>{picks[p.id]=v;ctx.picked(p.id)})));
      await ctx.wait(500);
      const r=gaPlay(S,picks),end=S.round>=GA_ROUNDS;
      gg.innerHTML=gaugeBar(r,info);drawPs(r);drawNums(r);drawMuls();ctx.turn(null,`목표 ${r1(r.target)}`);
      const mp=place(r,'me');
      ctx.flash(mp==='void'?'무효':fmt(r.got.me),mp==='1'?'good':mp==='far'||mp==='void'?'bad':'',`내 숫자 ${r.x.me} · 목표 ${r1(r.target)}`);
      await ctx.wait(600);
      await line(null,`평균 ${r1(r.mean)}, 목표는 ${r1(r.target)}입니다.`);
      if(r.bust.length){const vs=[...new Set(r.bust.map(id=>r.x[id]))].sort((a,b)=>a-b);const lw=String(vs[vs.length-1]);await line(null,`${vs.slice(0,-1).map(v=>v+', ').join('')}${jo(lw,'은','는')} 겹쳐서 무효입니다.`)}
      if(r.first.length)await line(null,`가장 가까운 ${r.first.map(NM).join(', ')}, ${fmt(r.got[r.first[0]])}점입니다.`);
      else if(r.groups.length)await line(null,'모두 거리가 같아 점수가 없습니다.');
      const far=r.groups.length>1?r.groups[r.groups.length-1]:[];
      if(far.length&&r.got[far[0]]<0)await line(null,`가장 먼 ${far.map(NM).join(', ')}, ${fmt(r.got[far[0]])}점입니다.`);
      if(ctx.auto)await ctx.wait(100);
      else await ctx.input(res=>{ctx.bar.innerHTML=`<button class="btn">${end?'결과 보기':'다음 라운드'}</button>`;ctx.bar.firstChild.onclick=()=>res()});
      ctx.bar.innerHTML='';drawNums(null);
    }
    // 끝 순위(같으면 추첨)는 심판 값으로 — 온라인 기기마다 같게. 남이 보낸 순서는 점수·가장 가까움 순서가 맞는지 검사
    const cmp=(a,b)=>b.score-a.score||b.firsts-a.firsts,ix=await ctx.act(null,'rk',()=>gaRank(S).map(id=>S.P.findIndex(p=>p.id===id)),
      {ok:v=>Array.isArray(v)&&v.length===S.P.length&&new Set(v).size===v.length&&v.every((i,j)=>Number.isInteger(i)&&i>=0&&i<S.P.length&&(!j||cmp(S.P[v[j-1]],S.P[i])<=0))});
    const order=ix.map(i=>S.P[i].id),score={};for(const p of S.P)score[p.id]=p.score;
    const voids=S.hist.filter(h=>h.bust.includes('me')).length,dist=S.hist.reduce((a,h)=>a+Math.abs(h.x.me-h.target),0)/S.hist.length;
    // 판 기록: 라운드마다 목표·1등·내 숫자(숫자는 판 중에 다 공개되니 한 줄 요약)
    const RN=id=>id==='me'?'나':info(id).name;
    const review=S.hist.map(h=>{const f=h.first.length?h.first.slice(0,2).map(id=>`${RN(id)} ${h.x[id]}`).join('·')+(h.first.length>2?' 외':''):'없음';
      return`${h.round}R ×${h.mul} 목표 ${r1(h.target)} · 1등 ${f}`+(h.first.includes('me')?` ${fmt(h.got.me)}`:` · 나 ${h.x.me} ${h.bust.includes('me')?'무효':fmt(h.got.me)}`)});
    ctx.done({order,tie:gaTie(S,order),score,unit:'점',mine:[['점수',me.score],['가장 가까움',me.firsts+'번'],['무효',voids+'번'],['평균 거리',r1(dist)]],review});
  }
});
})();

;// ── games/chicken.js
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

;// ── games/duel9.js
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

;// ── games/holdem.js
(()=>{
// CORE START — 홀덤 한 판 규칙(화면과 상관없음, sim/holdem.test.js가 이 구간을 읽는다)
// 카드: 0~51 정수. 숫자 = (c>>2)+2 (2~14, 14=A), 무늬 = c&3 (♠♥♦♣)
// 단순화: 정해진 단위만 올리는 홀덤(리밋). 블라인드 1·2, 레이즈 앞 두 바퀴 2칩·뒤 두 바퀴 4칩, 한 바퀴에 3번까지
const HD_HANDS=8,HD_START=40,HD_SB=1,HD_BB=2,HD_CAP=3,HD_MC=30;
const HD_NAMES=['하이카드','원페어','투페어','트리플','스트레이트','플러시','풀하우스','포카드','스트레이트 플러시'];
// 족보 값: 카드 5~7장 중 가장 좋은 5장. 값이 클수록 센 손. [종류, 비교 숫자 5개]를 15진수로 묶는다
function hv(cs){
  const rc=new Array(15).fill(0),sr=[[],[],[],[]];let mask=0;
  for(const c of cs){const r=(c>>2)+2;rc[r]++;sr[c&3].push(r);mask|=1<<r}
  const hiStr=m=>{if(m&16384)m|=2;for(let h=14;h>=5;h--)if(((m>>(h-4))&31)===31)return h;return 0}; // A는 5-4-3-2-A에서 1로
  const enc=a=>{let v=0;for(let i=0;i<6;i++)v=v*15+(a[i]||0);return v};
  const fl=sr.find(x=>x.length>=5);
  if(fl){let m=0;for(const r of fl)m|=1<<r;const h=hiStr(m);if(h)return enc([8,h])}
  const by=[];for(let r=14;r>=2;r--)if(rc[r])by.push([rc[r],r]);
  by.sort((a,b)=>b[0]-a[0]||b[1]-a[1]);
  const rest=x=>by.filter(g=>!x.includes(g[1])).map(g=>g[1]).sort((a,b)=>b-a);
  const[n0,r0]=by[0]||[0,0],[n1,r1]=by[1]||[0,0];
  if(n0===4)return enc([7,r0,rest([r0])[0]]);
  if(n0===3&&n1>=2)return enc([6,r0,r1]);
  if(fl)return enc([5,...fl.sort((a,b)=>b-a).slice(0,5)]);
  const h=hiStr(mask);if(h)return enc([4,h]);
  if(n0===3)return enc([3,r0,...rest([r0]).slice(0,2)]);
  if(n0===2&&n1===2)return enc([2,r0,r1,rest([r0,r1])[0]]);
  if(n0===2)return enc([1,r0,...rest([r0]).slice(0,3)]);
  return enc([0,...rest([]).slice(0,5)]);
}
const hvCat=v=>Math.floor(v/759375); // 15^5
const hdName=v=>hvCat(v)===8&&Math.floor(v/50625)%15===14?'로열 플러시':HD_NAMES[hvCat(v)];
function hdNew(R,players){return{R,hand:0,btn:Math.floor(R()*players.length)-1,board:[],deck:[],street:0,bet:0,raises:0,turn:0,sbI:0,bbI:0,
  P:players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,chips:HD_START,hole:[],inh:false,fold:true,allin:false,sb:0,put:0,acted:false,last:'',out:0,won:0,best:0,folds:0,bluffs:0,k:hdMood(p.type||'calc',R)}))}}
const hdLive=S=>S.P.filter(p=>p.inh&&!p.fold);
const hdPot=S=>S.P.reduce((a,p)=>a+p.put,0);
const hdOver=S=>S.hand>=HD_HANDS||S.P.filter(p=>p.chips>0).length<2;
function hdNext(S,i,f){const n=S.P.length;for(let k=1;k<=n;k++){const j=((i+k)%n+n)%n;if(f(S.P[j]))return j}return -1}
function hdPay(p,x){x=Math.max(0,Math.min(x,p.chips));p.chips-=x;p.sb+=x;p.put+=x;if(!p.chips)p.allin=true;return x}
// R=섞기 무작위. null=패를 모르는 기기(온라인 친구): 덱이 비어 손·공용 카드가 undefined → play()가 심판 값으로 채운다
function hdStart(S,R=S.R){
  S.deck=R?shuffle(Array.from({length:52},(x,i)=>i),R):[];S.board=[];S.street=0;S.raises=0;
  for(const p of S.P){p.inh=p.chips>0;p.fold=!p.inh;p.allin=false;p.sb=0;p.put=0;p.acted=false;p.last='';p.hole=p.inh?[S.deck.pop(),S.deck.pop()]:[]}
  const has=p=>p.inh;S.btn=hdNext(S,S.btn,has);
  S.sbI=hdLive(S).length===2?S.btn:hdNext(S,S.btn,has);S.bbI=hdNext(S,S.sbI,has); // 둘이면 시작 자리가 스몰 블라인드
  hdPay(S.P[S.sbI],HD_SB);hdPay(S.P[S.bbI],HD_BB);S.bet=HD_BB;S.turn=S.bbI;
}
const hdUnit=S=>S.street<2?2:4;
function hdOpts(S,p){const unit=hdUnit(S);
  return{toCall:Math.min(S.bet-p.sb,p.chips),unit,canRaise:S.raises<HD_CAP&&p.chips>=S.bet+unit-p.sb&&S.P.some(q=>q!==p&&q.inh&&!q.fold&&!q.allin)}}
const hdNeeds=(S,p)=>p.inh&&!p.fold&&!p.allin&&(!p.acted||p.sb<S.bet);
// 다음에 고를 사람 자리(없으면 -1: 이번 바퀴 끝)
function hdActor(S){
  if(hdLive(S).length<2)return -1;
  const act=S.P.filter(p=>p.inh&&!p.fold&&!p.allin);
  if(act.length===1&&act[0].sb>=S.bet)return -1; // 나머지가 모두 올인이면 혼자 겨룰 일이 없다
  return hdNext(S,S.turn,p=>hdNeeds(S,p));
}
// a: 'f' 폴드, 'c' 콜/체크, 'r' 레이즈. 못 하는 건 콜/체크로 바꾼다
function hdAct(S,p,a){
  const o=hdOpts(S,p);let label;
  if(a==='r'&&!o.canRaise)a='c';
  if(a!=='r'&&a!=='f')a='c';
  if(a==='f'&&o.toCall<=0)a='c';
  if(a==='f'){p.fold=true;p.folds++;label='폴드'}
  else if(a==='c'){hdPay(p,o.toCall);label=o.toCall?(p.allin?'올인':'콜'):'체크'}
  else{S.bet+=o.unit;S.raises++;hdPay(p,S.bet-p.sb);label=p.allin?'올인':'레이즈';for(const q of S.P)if(q!==p)q.acted=false}
  p.acted=true;p.last=label;S.turn=S.P.indexOf(p);
  return{a,label};
}
function hdStreet(S){
  for(const p of S.P){p.sb=0;p.acted=false;if(!p.fold&&!p.allin)p.last=''}
  S.bet=0;S.raises=0;S.street++;S.turn=S.btn;
  for(let i=S.street===1?3:1;i>0;i--)S.board.push(S.deck.pop());
}
// 정산: 낸 칩 높이별로 팟을 나눠(사이드 팟) 그 높이까지 낸 사람 중 가장 센 손이 가져간다
function hdSettle(S){
  const live=hdLive(S),res={pots:[],show:live.length>1,hands:{}};
  const give=(amt,ws)=>{const each=Math.floor(amt/ws.length);let rem=amt-each*ws.length;
    for(const w of ws){w.chips+=each+(rem-->0?1:0)}
    const ids=ws.map(w=>w.id),last=res.pots[res.pots.length-1];
    if(last&&last.ids.join()===ids.join())last.amt+=amt;else res.pots.push({amt,ids})};
  if(!res.show)give(hdPot(S),live);
  else{
    for(const p of live){const v=hv(p.hole.concat(S.board));res.hands[p.id]=v;p.best=Math.max(p.best,v)}
    const lv=[...new Set(S.P.filter(p=>p.put>0).map(p=>p.put))].sort((a,b)=>a-b);let prev=0;
    for(const L of lv){
      const amt=S.P.reduce((a,p)=>a+Math.max(0,Math.min(p.put,L)-prev),0);prev=L;
      let el=live.filter(p=>p.put>=L);if(!el.length)el=live;
      const top=Math.max(...el.map(p=>res.hands[p.id]));give(amt,el.filter(p=>res.hands[p.id]===top));
    }
  }
  for(const id of new Set(res.pots.flatMap(x=>x.ids)))S.P.find(p=>p.id===id).won++;
  (S.log=S.log||[]).push({h:S.hand+1,board:S.board.slice(),pot:hdPot(S),win:[...new Set(res.pots.flatMap(x=>x.ids))],P:S.P.filter(p=>p.inh).map(p=>({id:p.id,hole:p.hole.slice(),fold:p.fold}))});
  S.hand++;
  for(const p of S.P)if(p.inh&&!p.chips&&!p.out)p.out=S.hand;
  return res;
}
// 승률 어림: 남은 상대 수만큼 무작위 손을 주고 공용 카드를 채워 몇 번 이기는지(몬테카를로)
function hdEq(S,p,n){
  const opp=hdLive(S).length-1;if(opp<1)return 1;
  const known=new Set(p.hole.concat(S.board)),deck=[];for(let c=0;c<52;c++)if(!known.has(c))deck.push(c);
  const need=5-S.board.length,m=need+2*opp,R=S.R;let w=0;
  for(let i=0;i<n;i++){
    for(let k=0;k<m;k++){const j=k+Math.floor(R()*(deck.length-k)),t=deck[k];deck[k]=deck[j];deck[j]=t}
    const bd=S.board.concat(deck.slice(0,need)),mv=hv(p.hole.concat(bd));let lose=false,tie=0;
    for(let o=0;o<opp&&!lose;o++){const v=hv([deck[need+2*o],deck[need+2*o+1]].concat(bd));if(v>mv)lose=true;else if(v===mv)tie++}
    if(!lose)w+=1/(tie+1);
  }
  return w/n;
}
// 성격: r=올리는 문턱(평균 대비 힘), c=콜 여유(+면 깐깐·자주 폴드, −면 끝까지 따라감), bl=허세로 올리는 확률
// 12-07: 케이는 아주 센 손에만 올리고 허세가 없어(올리면 무조건 접으면 됨) 버릇을 읽는 사람이 케이를 7~8할 이겼다 → 올리는 문턱을 낮추고 아주 가끔 허세
const HD_T={calc:{r:.62,c:0,bl:.04},greedy:{r:.55,c:-.12,bl:.08},safe:{r:.75,c:.1,bl:0},coward:{r:.85,c:.2,bl:0},
  bluff:{r:.6,c:-.05,bl:.28},loyal:{r:.66,c:-.25,bl:.05},fox:{r:.58,c:0,bl:.12}};
// 판마다 성향 세기를 조금 흔든다(r·c ±0.05, bl 0.5~1.5배): 성격은 그대로, 한두 판에 버릇이 딱 읽히지 않게
const hdMood=(t,R)=>{const T=HD_T[t]||HD_T.calc;return{r:T.r+(R()-.5)*.1,c:T.c+(R()-.5)*.1,bl:T.bl*(.5+R())}};
function hdBot(S,p){
  const T=p.k||HD_T[p.type]||HD_T.calc,o=hdOpts(S,p),R=S.R,e=hdEq(S,p,HD_MC),rs=e*hdLive(S).length;
  if(o.canRaise){
    if(p.type==='fox'&&rs>1.6&&S.street<2&&R()<.5)return'c'; // 여우는 센 손을 숨겼다가 나중에 올린다
    if(rs>2*T.r)return'r';
    if(R()<T.bl){if(rs<.8)p.bluffs++;return'r'}
  }
  if(o.toCall<=0)return'c';
  return e>=o.toCall/(hdPot(S)+o.toCall)+T.c?'c':'f';
}
function hdHand(S,decide){
  hdStart(S);
  for(;;){let i;while((i=hdActor(S))>=0)hdAct(S,S.P[i],decide(S,S.P[i]));
    if(hdLive(S).length<2||S.street===3)break;hdStreet(S)}
  return hdSettle(S);
}
function hdOrder(S){return shuffle(S.P.slice(),S.R).sort((a,b)=>b.chips-a.chips||(b.out||99)-(a.out||99)).map(p=>p.id)}
function hdSim(R,players){const S=hdNew(R,players);while(!hdOver(S))hdHand(S,hdBot);return S}
// 판 기록(12-08): 판마다 공용 카드·가져간 사람, 모두의 손 카드(접은 손은 판 도중 안 보임). nm(id)=부를 이름
const hdCard=c=>{if(c==null)return'?';const r=(c>>2)+2;return(r===14?'A':r===13?'K':r===12?'Q':r===11?'J':String(r))+'♠♥♦♣'[c&3]};
function hdReview(S,nm){
  const L=[];
  for(const x of S.log||[]){L.push(`${x.h}판 보드 ${x.board.map(hdCard).join(' ')||'-'} · ${x.win.map(nm).join('·')} +${x.pot}칩`);
    L.push('   '+x.P.map(p=>`${nm(p.id)} ${p.hole.map(hdCard).join('')}${p.fold?'(폴드)':''}`).join(' · '))}
  return L.slice(0,40);
}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const hdTie=(S,o)=>{const c=(a,b)=>b.chips-a.chips||(b.out||99)-(a.out||99),P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
const EXPORT={hdTie,HD_HANDS,hdReview,HD_START,HD_SB,HD_BB,HD_CAP,hv,hvCat,hdName,hdNew,hdLive,hdPot,hdOver,hdStart,hdOpts,hdActor,hdAct,hdStreet,hdSettle,hdEq,hdBot,hdHand,hdOrder,hdSim};
// CORE END

const SU='♠♥♦♣',SN=['스페이드','하트','다이아','클로버'],ST=['프리플롭','플롭','턴','리버'];
const RK=r=>r===14?'A':r===13?'K':r===12?'Q':r===11?'J':String(r);
const CARD=(c,sm,nw)=>{const r=(c>>2)+2,s=c&3;return`<span class="holdem-c${s===1||s===2?' holdem-red':''}${sm?' holdem-sm':''}${nw?' holdem-nw':''}" role="img" aria-label="${SN[s]} ${RK(r)}"><b>${RK(r)}</b><i>${SU[s]}</i></span>`};
const BACK=sm=>`<span class="holdem-c holdem-bk${sm?' holdem-sm':''}" role="img" aria-label="엎은 카드"></span>`;
const SLOT='<span class="holdem-c holdem-sl" aria-hidden="true"></span>';
const C=(r,s)=>(r-2)*4+s; // 소개 그림용
const LINES={
  r:{greedy:'올린다. 따라올 테면 와.',safe:'좋은 패예요. 올립니다.',calc:'확률상 올립니다.',bluff:'레이즈! 내 패가 궁금하지?',loyal:'정직하게 올릴게요.',fox:'살짝만 올려 볼까.',coward:'저, 정말 좋은 패예요…'},
  c:{greedy:'받아 주지.',safe:'보기만 할게요.',calc:'콜. 비율이 맞습니다.',bluff:'콜! 다음 장에 뒤집는다.',loyal:'끝까지 같이 가요.',fox:'음, 따라가 볼게.',coward:'따, 따라갈게요…'},
  f:{greedy:'이번만 봐준다.',safe:'아깝지만 접습니다.',calc:'기댓값이 모자랍니다.',bluff:'재미없어서 접는다.',loyal:'이번엔 물러날게요.',fox:'다음에 보자.',coward:'무서워서 접을게요…'},
  w:{greedy:'역시 다 내 거야!',safe:'조금씩 모으면 됩니다.',calc:'계산대로입니다.',bluff:'하하, 뭐였을 것 같아?',loyal:'정직하게 이겼어요.',fox:'고마워, 잘 먹을게.',coward:'이, 이겼어요?'},
};
const RANKS=[['스트레이트 플러시','같은 무늬 연속 5장'],['포카드','같은 숫자 4장'],['풀하우스','3장 + 2장'],['플러시','같은 무늬 5장'],['스트레이트','연속 숫자 5장'],['트리플','같은 숫자 3장'],['투페어','2장 + 2장'],['원페어','같은 숫자 2장'],['하이카드','가장 높은 카드']];

LS.register({
  id:'holdem',title:'홀덤 한 판',cat:'cliff',players:4,range:[2,4],
  sim(R,players){const S=hdSim(R,players),score={};for(const p of S.P)score[p.id]=p.chips;const o=hdOrder(S);return{order:o,tie:hdTie(S,o),score}},
  desc:'간단한 텍사스 홀덤. 레이즈는 정해진 만큼만, 여덟 판 뒤 칩이 많은 순.',
  goal:"좋은 패와 배짱으로 칩 모으기",core:["내 카드 2장 + 가운데 공용 카드 5장 중 좋은 5장으로 겨뤄요.","차례마다 폴드(포기)·콜(따라 내기)·레이즈(올리기) 중 하나를 골라요.","끝까지 남은 사람 중 족보가 가장 높은 사람이 가운데 칩을 가져가요."],
  // 족보·참고표 창(index.html이 띄움). 예시 5장은 hv로 족보를 확인함(12-18)
  ref:`<h4>족보 (위가 높아요)</h4><table>${RANKS.map(([a,b],i)=>`<tr><td><b>${a}</b><br><span class="mu">${b}</span></td><td>${['9♠8♠7♠6♠5♠','7♠7♥7♦7♣ K♠','Q♠Q♥Q♦ 5♣5♠','A♥J♥8♥4♥2♥','10♠9♥8♦7♣6♠','8♠8♥8♦ K♣3♠','J♠J♥ 4♦4♣ A♠','10♠10♥ A♦7♣3♠','A♠J♥8♦6♣2♠'][i]}</td></tr>`).join('')}</table>
<h4>같은 족보끼리</h4><ul><li>족보를 만든 숫자가 높은 쪽이 이겨요. A가 가장 높고 2가 가장 낮아요.</li>
<li>투페어는 높은 페어 → 낮은 페어, 풀하우스는 3장 쪽 → 2장 쪽 순서로 봐요.</li>
<li>그래도 같으면 남은 카드를 큰 것부터 하나씩 비교해요. 플러시·하이카드는 5장 모두 큰 것부터예요.</li>
<li>5-4-3-2-A도 스트레이트예요(A를 1로 쳐서 가장 낮은 스트레이트). A♠K♠Q♠J♠10♠는 로열 플러시예요.</li>
<li>무늬에는 높낮이가 없어요. 7장 중 가장 좋은 5장만 세고, 5장이 똑같으면 칩을 나눠요.</li></ul>`,refT:'족보',
  rules:`<ol><li>모두 칩 ${HD_START}개. 각자 카드 2장을 받고, 가운데 공용 카드 5장이 차례로 열려요(3장 → 1장 → 1장).</li>
<li>판마다 두 사람이 <b>블라인드</b> 1칩·2칩을 먼저 내요. 시작 자리(D)는 판마다 옆으로 옮겨요.</li>
<li>내 차례: <b>폴드</b>(포기) · <b>콜/체크</b>(같은 만큼 내기) · <b>레이즈</b>(올리기). 레이즈는 앞 두 바퀴 2칩, 뒤 두 바퀴 4칩씩, 한 바퀴에 3번까지.</li>
<li>끝까지 남은 사람끼리 카드를 열어, 7장 중 <b>가장 좋은 5장</b>의 족보가 높은 사람이 가운데 칩(팟)을 가져가요. 같으면 나눠요.</li>
<li>족보: 스트레이트 플러시 › 포카드 › 풀하우스 › 플러시 › 스트레이트 › 트리플 › 투페어 › 원페어 › 하이카드.</li>
<li>칩이 모자라면 가진 만큼만 내고(올인) 낸 만큼의 팟만 겨뤄요. ${HD_HANDS}판 뒤, 또는 한 명만 남으면 끝. <b>칩이 많은 순</b>.</li></ol>`,
  intro:{kick:'CLIFF 03',slides:[
    {art:`<div class="tcard"><div class="kick">CLIFF 03</div><div class="tt serif">홀덤 한 판</div><div class="ts">CLIFF MATCH · 2~4인</div><div class="ln2"></div></div>`,line:'벼랑 끝 게임을 소개하겠습니다.'},
    {art:`<div class="holdem-ix"><div class="holdem-bd">${[C(14,1),C(10,0),C(7,1),C(13,3),C(2,2)].map(c=>CARD(c)).join('')}</div><div class="holdem-lb">공용 카드 5장</div><div class="holdem-cs">${CARD(C(14,0))}${CARD(C(13,1))}</div><div class="holdem-lb">내 카드 2장</div></div>`,
     line:'각자 나만 보는 카드 두 장, 그리고 모두가 함께 쓰는 공용 카드 다섯 장입니다.',memo:'일곱 장 가운데 가장 좋은 다섯 장으로 겨룹니다.'},
    {art:`<div class="holdem-rk">${RANKS.map(([a,b],i)=>`<div style="animation-delay:${i*50}ms"><b>${a}</b><span>${b}</span></div>`).join('')}</div>`,
     line:'족보는 위에서부터 높습니다. 같은 족보면 숫자가 높은 쪽이 이깁니다.',memo:'A로 끝나는 스트레이트 플러시를 로열 플러시라 부릅니다.'},
    {art:`<div class="holdem-acts"><div><b>폴드</b><span>이번 판 포기</span></div><div><b>콜 · 체크</b><span>같은 만큼 내기</span></div><div><b>레이즈</b><span>정해진 만큼 올리기</span></div></div>`,
     line:'차례가 오면 폴드, 콜, 레이즈 가운데 하나를 고르십시오.',memo:'판마다 두 사람이 블라인드 1칩·2칩을 먼저 냅니다. 레이즈는 2칩씩, 마지막 두 바퀴는 4칩씩입니다.'},
    {art:`<div class="tlw"><div class="tl"><span>플롭 3</span>›<span>턴 1</span>›<span>리버 1</span></div><div class="tlb">열릴 때마다 한 바퀴씩</div></div>`,
     line:'공용 카드는 세 장, 한 장, 한 장 차례로 열립니다.',memo:'카드를 받자마자 한 바퀴, 열릴 때마다 또 한 바퀴씩 고릅니다.'},
    {art:`<div class="holdem-fan">${CARD(C(14,0))}${CARD(C(14,1))}</div>`,line:'그럼, 게임을 시작하겠습니다.',memo:`모두 폴드하면 남은 한 사람이 가져갑니다. ${HD_HANDS}판 뒤 칩이 가장 많은 사람이 1위입니다.`},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.holdem-c{display:inline-flex;flex-direction:column;align-items:center;justify-content:center;flex:none;width:44px;height:62px;border-radius:6px;background:linear-gradient(180deg,#fbf6ea,#e4d9c2);color:#16161b;font-weight:900;line-height:1;box-shadow:0 2px 6px rgba(0,0,0,.55)}
.holdem-nw{animation:fin .35s backwards}
.holdem-c b{font-size:20px;letter-spacing:-.04em}
.holdem-c i{font-style:normal;font-size:18px;margin-top:3px}
.holdem-red{color:#c42c3a}
.holdem-bk{background:repeating-linear-gradient(45deg,#2e2412 0 4px,#3f3017 4px 8px);border:1px solid rgba(224,193,128,.6)}
.holdem-sl{background:rgba(255,255,255,.02);border:1px dashed rgba(224,193,128,.28);box-shadow:none}
.holdem-sm{width:24px;height:34px;border-radius:4px}.holdem-sm b{font-size:12px}.holdem-sm i{font-size:11px;margin-top:1px}
.holdem-cs{display:flex;justify-content:center;gap:3px;min-height:34px}
.holdem-ops{display:grid;gap:6px;margin:12px 0 8px}
.holdem-p{border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:6px 3px 4px;text-align:center;background:rgba(255,255,255,.02);position:relative;min-width:0;transition:border-color .2s,opacity .2s}
.holdem-hd{display:flex;align-items:center;justify-content:center;gap:4px;font-size:11.5px;font-weight:700;white-space:nowrap;overflow:hidden;margin-bottom:3px}
.holdem-hd span{min-width:0;overflow:hidden;text-overflow:ellipsis}
.holdem-tip{font-size:11.5px;color:var(--mu);text-align:center;margin-top:6px;min-height:1em}
.holdem-st{font-size:11px;color:var(--mu);margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.holdem-st b{color:var(--gold2)}
.holdem-turn{border-color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.22)}
.holdem-fold{opacity:.42}
.holdem-win{border-color:var(--grn);box-shadow:0 0 0 2px rgba(91,191,138,.25)}
.holdem-pos{position:absolute;top:-8px;left:4px;font-size:11px;font-weight:900;border-radius:6px;padding:0 5px;line-height:16px;background:var(--gold2);color:#1a140a}
.holdem-act{position:absolute;top:-8px;right:4px;font-size:11px;font-weight:900;border-radius:6px;padding:0 5px;line-height:16px;background:#5d5a53;color:#fff;white-space:nowrap}
.holdem-act.holdem-up{background:var(--gold);color:#1a140a}.holdem-act.holdem-ok{background:var(--grn);color:#1a140a}
.holdem-tb{border:1px solid var(--line);border-radius:14px;padding:6px 6px 9px;background:radial-gradient(ellipse at 50% 30%,#22212a,#111116 75%);text-align:center}
.holdem-pot{font-size:12px;color:var(--mu);margin-bottom:5px}.holdem-pot b{color:var(--gold2);font-size:16px}
.holdem-bd{display:flex;justify-content:center;gap:5px}
.holdem-me{display:flex;align-items:center;gap:10px;margin:8px 0;padding:7px 10px;text-align:left;border-color:rgba(236,210,154,.35)}
.holdem-me .holdem-cs{gap:5px;flex:none}
.holdem-me .holdem-hd{justify-content:flex-start;font-size:12.5px}
.holdem-me .holdem-st{font-size:12px}
.holdem-mi{flex:1;min-width:0}
.holdem-hn{font-size:17px;font-weight:900;color:var(--gold2);line-height:1.25}
.holdem-x{font-size:11px;color:var(--red);font-weight:800;line-height:34px}
.holdem-ix{display:grid;gap:8px;justify-items:center}
.holdem-lb{font-size:12px;color:var(--mu);margin-bottom:6px}
.holdem-rk{display:grid;gap:3px;width:260px}
.holdem-rk div{display:flex;justify-content:space-between;gap:8px;font-size:13px;border-bottom:1px solid rgba(255,255,255,.06);padding:3px 2px;animation:fin .4s backwards}
.holdem-rk b{color:var(--gold2)}.holdem-rk span{color:var(--mu);font-size:12px}
.holdem-acts{display:grid;gap:8px;width:230px}
.holdem-acts div{display:flex;justify-content:space-between;align-items:center;border:1px solid var(--line);border-radius:10px;padding:9px 14px;animation:fin .4s backwards}
.holdem-acts div:nth-child(2){animation-delay:.15s}.holdem-acts div:nth-child(3){animation-delay:.3s}
.holdem-acts b{color:var(--gold2)}.holdem-acts span{font-size:12.5px;color:var(--mu)}
.holdem-fan{display:flex;justify-content:center;padding:12px 0}
.holdem-fan .holdem-c{width:66px;height:92px;margin:0 -6px}.holdem-fan b{font-size:30px}.holdem-fan i{font-size:26px}
.holdem-fan .holdem-c:first-child{transform:rotate(-9deg)}.holdem-fan .holdem-c:last-child{transform:rotate(9deg) translateY(4px)}
@media (max-height:740px){.holdem-ops{margin:10px 0 6px}.holdem-me{margin:6px 0;padding:5px 10px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    const S=hdNew(ctx.R,ctx.players),me=S.P.find(p=>p.me),info=id=>ctx.players.find(p=>p.id===id);
    const others=S.P.filter(p=>!p.me),NM=id=>{const n=info(id).name;return id==='me'&&n==='나'?'당신':n};
    ctx.body.innerHTML=`<div class="holdem-ops" style="grid-template-columns:repeat(${others.length},minmax(0,1fr))"></div><div class="holdem-tb"><div class="holdem-pot"></div><div class="holdem-bd"></div></div><div class="holdem-p holdem-me"></div>`;
    ctx.body.appendChild(ctx.talk);
    const tip=document.createElement('div');tip.className='holdem-tip';ctx.body.appendChild(tip);
    const ops=ctx.body.querySelector('.holdem-ops'),pot=ctx.body.querySelector('.holdem-pot'),bd=ctx.body.querySelector('.holdem-bd'),mb=ctx.body.querySelector('.holdem-me');
    let show=null,wins=[],turn=null,fast=false;
    const seen=new Set(),nw=k=>!seen.has(k)&&!!seen.add(k); // 새로 열린 카드만 움직인다
    const W=ms=>fast?null:ctx.wait(ms);
    // 말 한 줄은 0.9초 + 글자당 0.04초 읽을 시간, 봇은 0.7~2초 고민(내가 접은 뒤엔 0.7~1초로 빠르게)
    let read=0;const say=(id,t)=>{ctx.say(id,t);read=900+40*t.length};
    const think=(span=1300,id)=>{if(fast)return null;const w=Math.max(read,700+Math.floor(ctx.R()*span));read=0;return id?ctx.think(id,w):ctx.wait(w)};
    const line=(id,t)=>{if(fast)return null;say(id,t);return think(0)};
    const pos=p=>{const i=S.P.indexOf(p);return!p.inh?'':i===S.btn?(i===S.sbI?'D·SB':'D'):i===S.sbI?'SB':i===S.bbI?'BB':''};
    const act=p=>{if(show&&show[p.id]!=null)return`<span class="holdem-act holdem-ok">${hdName(show[p.id])}</span>`;
      if(!p.last)return'';const up=p.last==='레이즈'||p.last==='올인';
      return`<span class="holdem-act${up?' holdem-up':''}">${p.last}${p.sb&&p.last!=='폴드'&&p.last!=='체크'?' '+p.sb:''}</span>`};
    const cls=p=>'holdem-p'+(p.me?' holdem-me':'')+(turn===p?' holdem-turn':'')+(p.inh&&p.fold?' holdem-fold':'')+(wins.includes(p.id)?' holdem-win':'');
    const draw=()=>{
      ops.innerHTML=others.map(p=>{const q=info(p.id),ps=pos(p);
        const cs=!p.inh?`<span class="holdem-x">${p.out?'칩 없음':''}</span>`:show&&show[p.id]!=null?p.hole.map((c,i)=>CARD(c,1,nw(p.id+i))).join(''):BACK(1)+BACK(1);
        return`<div class="${cls(p)}">${ps?`<span class="holdem-pos">${ps}</span>`:''}${act(p)}<div class="holdem-hd">${mono(q,1)}<span>${esc(q.name)}</span></div><div class="holdem-cs">${cs}</div><div class="holdem-st">${ctx.ico('chip',null,'칩')} <b>${p.chips}</b></div></div>`}).join('');
      pot.innerHTML=`팟 <b>${hdPot(S)}</b>`;
      bd.innerHTML=[0,1,2,3,4].map(i=>S.board[i]!=null?CARD(S.board[i],0,nw('B'+i)):SLOT).join('');
      const ps=pos(me),hn=me.hole.length?hdName(hv(me.hole.concat(S.board))):'–';
      mb.className=cls(me);
      mb.innerHTML=`${ps?`<span class="holdem-pos">${ps}</span>`:''}${act(me)}<div class="holdem-cs">${me.hole.length?me.hole.map((c,i)=>CARD(c,0,nw('m'+i))).join(''):BACK()+BACK()}</div><div class="holdem-mi"><div class="holdem-hd">${mono(info('me'),1)}<span>${esc(info('me').name)}</span></div><div class="holdem-hn">${me.inh?hn:'칩 없음'}</div><div class="holdem-st">${ctx.ico('chip',null,'칩')} <b>${me.chips}</b>${me.put?` · 이번 판 낸 칩 ${me.put}`:''}</div></div>`;
    };
    draw();
    ctx.card({kick:'CLIFF 03',big:'홀덤 한 판',sm:`${HD_HANDS}판 · 칩 ${HD_START}개로 시작`});
    await ctx.wait(1900);
    // 온라인: 섞기는 방장 기기만(숨긴 무작위 ctx.hs). 손 카드는 그 사람에게만(see), 공용 카드는 열 때, 남은 손은 쇼다운 때 심판 값으로 받는다
    const cOk=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(c=>Number.isInteger(c)&&c>=0&&c<52)&&new Set(v).size===n;
    while(!hdOver(S)){
      show=null;wins=[];turn=null;seen.clear();const k=S.hand+1;let n=0;
      hdStart(S,await ctx.hs('dl'+k));
      for(const[j,p]of S.P.entries())if(p.inh){const v=await ctx.act(null,'h'+k+'p'+j,()=>p.hole,{hide:true,see:p.id,ok:v=>cOk(v,2)});if(v)p.hole=v}
      const away=()=>ctx.away(S.P.some(q=>q.me&&(!q.inh||q.fold))); // 내가 폴드·빠진 동안은 봇 차례를 빠르게(12-18 '폴드 뒤 33초')
      ctx.pill(`${k}/${HD_HANDS} 판`);draw();away();
      await line(null,`${k}번째 판입니다.`);
      for(;;){
        let i;
        while((i=hdActor(S))>=0){
          const p=S.P[i],o=hdOpts(S,p);turn=p;draw();away();
          // 차례인 자리가 정함(남이 보낸 값은 지금 할 수 있는 것인지 검사)
          const a=await ctx.act(p.id,'a'+k+'n'+(n++),async()=>{
          if(p.me&&!ctx.auto){
            const a=await ctx.input(res=>{
              ctx.bar.innerHTML=(o.toCall>0?`<button class="btn ghost" data-a="f">폴드</button><button class="btn" data-a="c">${o.toCall>=p.chips?'올인':'콜'} ${o.toCall}</button>`:`<button class="btn" data-a="c">체크</button>`)+
                `<button class="btn" data-a="r"${o.canRaise?'':' disabled'}>레이즈 ${o.toCall+o.unit}</button>`;
              ctx.bar.onclick=e=>{const t=e.target.closest('button');if(t&&!t.disabled&&t.dataset.a)res(t.dataset.a)};
              tip.textContent=o.toCall>0?`폴드는 포기 · 콜은 ${o.toCall}칩 따라가기 · 레이즈는 ${o.unit}칩 더`:`체크는 칩 없이 넘기기 · 레이즈는 ${o.unit}칩 올리기`;
              ctx.hint(o.toCall>0?`셋 중 하나를 고르세요. 콜은 ${o.toCall}칩, 레이즈는 ${o.toCall+o.unit}칩.`:'둘 중 하나를 고르세요. 체크는 칩 없이 넘겨요.');
            });
            ctx.bar.innerHTML='';ctx.bar.onclick=null;ctx.hint('');tip.textContent='';return a;
          }
          await(p.me?W(150):think(me.fold||!me.inh?300:1300,p.id));return hdBot(S,p)},{ok:v=>v==='c'||v==='r'&&o.canRaise||v==='f'&&o.toCall>0});
          const r=hdAct(S,p,a);turn=null;draw();
          if(!p.me&&p.type!=='human'&&!fast&&(r.a==='r'||(r.a==='f'&&TK(1,k,n)()<.5)||(r.a==='c'&&r.label!=='체크'&&TK(1,k,n)()<.25)))say(p.id,LINES[r.a][p.type]||'…');
        }
        if(hdLive(S).length<2||S.street===3)break;
        hdStreet(S);const nb=S.street===1?3:1,b=await ctx.act(null,'b'+k+'s'+S.street,()=>S.board.slice(-nb),{ok:v=>cOk(v,nb)&&!v.some(c=>S.board.slice(0,-nb).includes(c)||me.hole.includes(c))});
        S.board.splice(-nb,nb,...b);draw();
        await line(null,`${ST[S.street]}입니다. 공용 카드 ${S.street===1?'세 장이':'한 장이 더'} 열립니다.`);
      }
      const live=hdLive(S);
      if(live.length>1){const v=await ctx.act(null,'s'+k,()=>live.flatMap(p=>p.hole),{ok:v=>cOk(v,2*live.length)&&!v.some(c=>S.board.includes(c))&&live.every((p,j)=>p.hole[0]==null||p.hole[0]===v[2*j]&&p.hole[1]===v[2*j+1])});
        live.forEach((p,j)=>p.hole=v.slice(2*j,2*j+2))}
      const res=hdSettle(S);
      show=res.show?res.hands:null;wins=res.pots.flatMap(x=>x.ids);draw();
      for(const p of S.P)if(p.out)ctx.out(p.id);
      if(!fast){
        await think(0);
        // 판 승부 알림 하나: 내가 칩을 다 잃음 > 카드 공개 > 모두 접어 내가 가져감
        const mw=wins.includes('me'),top=res.pots[0];ctx.turn(null,`${top.ids.map(NM).join(', ')} 승리`);
        if(!me.chips&&me.out)ctx.flash('탈락','bad','칩이 모두 떨어졌습니다');
        else if(res.show)ctx.flash(hdName(res.hands[top.ids[0]]),mw?'good':me.inh&&!me.fold?'bad':'',`${top.ids.map(NM).join(', ')} · 칩 ${top.amt}개`);
        else if(mw)ctx.flash('승리','good','모두 접었습니다');
        for(const x of res.pots.slice(0,3)){const nm=jo(x.ids.map(NM).join(', '),'이','가');
          await line(null,res.show?`${nm} ${hdName(res.hands[x.ids[0]])}로 칩 ${x.amt}개를 가져갑니다.`:`모두 접었습니다. ${nm} 칩 ${x.amt}개를 가져갑니다.`)}
        const bw=S.P.find(p=>!p.me&&p.type!=='human'&&wins.includes(p.id));if(bw&&res.pots.length<3&&TK(2,k)()<.6)await line(bw.id,LINES.w[bw.type]||'…');
      }
      if(!me.chips&&!fast&&!hdOver(S)){await line(null,'칩이 모두 떨어졌습니다. 남은 판은 빠르게 진행합니다.');fast=true}
      if(fast||ctx.auto)await W(150);
      else await ctx.input(res=>{ctx.bar.innerHTML=`<button class="btn">${hdOver(S)?'결과 보기':'다음 판'}</button>`;ctx.bar.firstChild.onclick=()=>res()});
      ctx.bar.innerHTML='';
    }
    // 끝 순위(동점은 무작위)는 심판 값으로 — 온라인 기기마다 같게. 남이 보낸 순서는 칩·탈락 순서가 맞는지 검사
    const o0=hdOrder(S),cmp=(a,b)=>b.chips-a.chips||(b.out||99)-(a.out||99),ix=await ctx.act(null,'rk',()=>o0.map(id=>S.P.findIndex(p=>p.id===id)),
      {ok:v=>Array.isArray(v)&&v.length===S.P.length&&new Set(v).size===v.length&&v.every((i,j)=>Number.isInteger(i)&&i>=0&&i<S.P.length&&(!j||cmp(S.P[v[j-1]],S.P[i])<=0))});
    const order=ix.map(i=>S.P[i].id),score={};for(const p of S.P)score[p.id]=p.chips;
    const dr=S.P.length===2&&!cmp(S.P[0],S.P[1]); // 1:1 칩·탈락 차례까지 같으면 무승부(12-18 점검 19번)
    ctx.done({order,tie:hdTie(S,order),score,unit:'칩',draw:dr,mine:[['남은 칩',me.chips],['가져간 판',me.won+'번'],['최고 족보',me.best?hdName(me.best):'-'],['폴드',me.folds+'번']],review:hdReview(S,id=>id==='me'?'나':info(id).name)});
  }
});
})();

;// ── games/buzzer.js
(()=>{
// CORE START — 숫자 조합 버저 규칙(화면과 상관없음, sim/buzzer.test.js가 이 구간을 읽는다)
const BZ_ROUNDS=7,BZ_W=4,BZ_LIMIT=20000,BZ_PEN=2; // 틀리면 −2(빨리 누르고 대충 확인하는 버릇이 이기지 않게)
// 봇 반응: t=[가장 빠름, 가장 느림] ms(폰으로 칸을 찾아 누르는 사람 속도에 맞춤), err=틀린 칸으로 누를 확률
// aim=사람을 따라갈 때 노리는 속도 보정(bzPlan): 욕심·허세는 앞지르려 하고, 의리·신중·겁쟁이는 한발 뒤에서 따라간다
const BZ_BOT={greedy:{t:[5800,11000],err:.2,aim:-.05},safe:{t:[7600,13600],err:.04,aim:.1},calc:{t:[6800,12000],err:.07,aim:0},bluff:{t:[5600,12600],err:.22,aim:-.05},
  loyal:{t:[7200,12600],err:.07,aim:.05},fox:{t:[6400,12600],err:.12,aim:0},coward:{t:[8200,14600],err:.04,aim:.15}};
const bzAdj=(i,j)=>{const a=i/BZ_W|0,b=j/BZ_W|0;return Math.abs(a-b)+Math.abs(i%BZ_W-j%BZ_W)===1};
// 이어진 칸 묶음(2칸, 또는 가운데 칸이 양옆과 붙은 3칸)
function bzChain(cells){
  const n=BZ_W*BZ_W;if(!Array.isArray(cells)||cells.length<2||cells.length>3||new Set(cells).size!==cells.length||cells.some(i=>!(Number.isInteger(i)&&i>=0&&i<n)))return false;
  if(cells.length===2)return bzAdj(cells[0],cells[1]);
  return cells.some(m=>cells.filter(x=>x!==m).every(x=>bzAdj(m,x)));
}
const BZ_CH=(()=>{const o=[],seen=new Set(),n=BZ_W*BZ_W,add=x=>{const k=x.slice().sort((p,q)=>p-q).join();if(!seen.has(k)){seen.add(k);o.push(x)}};
  for(let a=0;a<n;a++)for(let b=0;b<n;b++)if(bzAdj(a,b)){add([a,b]);for(let c=0;c<n;c++)if(c!==a&&bzAdj(b,c))add([a,b,c])}return o})();
const bzSum=(b,cells)=>cells.reduce((s,i)=>s+b[i],0);
// 새 판: 1~9 숫자판 + 답이 2~4개인 목표(8~20)
function bzBoard(R){
  for(;;){
    const b=Array.from({length:BZ_W*BZ_W},()=>1+Math.floor(R()*9)),cnt={};
    for(const ch of BZ_CH){const s=bzSum(b,ch);cnt[s]=(cnt[s]||0)+1}
    const ok=Object.keys(cnt).map(Number).filter(t=>t>=8&&t<=20&&cnt[t]>=2&&cnt[t]<=4);
    if(ok.length){const t=ok[Math.floor(R()*ok.length)];return{b,t,n:cnt[t],sol:BZ_CH.filter(ch=>bzSum(b,ch)===t)}}
  }
}
function bzNew(R,players){
  if(players.length<2||players.length>4)throw new Error('숫자 조합 버저는 2~4명');
  return{R,round:0,cur:null,seen:[],hist:[],P:players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,score:0,right:0,wrong:0,out:false}))};
}
function bzStart(S,R=S.R){S.cur=bzBoard(R);S.cur.ev=[];for(const p of S.P)p.out=false;return S.cur} // R: 숫자판 무작위(온라인은 문제마다 심판 시드)
const bzOk=(S,cells)=>bzChain(cells)&&bzSum(S.cur.b,cells)===S.cur.t;
// 버저: 맞으면 +1 판 끝, 틀리면 −2 이번 판 더 못 누름. t=누른 시각(ms, 봇이 보는 '나'의 기록 S.seen에 남김)
// S.seen: 내가 맞힘 +시각, 남이 먼저 맞힘 −시각(나는 그보다 느렸다), 내가 틀림 ∞(서두를 필요 없음). 시각은 문제 어려움으로 나눈 값
function bzBuzz(S,id,cells,t){
  const p=S.P.find(x=>x.id===id);if(!p||p.out||!S.cur)throw new Error('누를 수 없음');
  S.cur.ev.push({id,cells:Array.isArray(cells)?cells.slice():[],t,ok:bzOk(S,cells)}); // 판 기록용(규칙과 상관없음)
  if(bzOk(S,cells)){p.score++;p.right++;if(t>0&&isFinite(t))S.seen.push((p.me?1:-1)*t/bzEase(S.cur));return true}
  p.score-=BZ_PEN;p.wrong++;p.out=true;if(p.me)S.seen.push(Infinity);return false;
}
function bzEnd(S){S.hist.push(S.cur);S.round++;S.cur=null}
// 문제 어려움: 두 칸 답이 있으면 빨리(사람도 두 칸부터 본다), 답이 적을수록 느리게
const bzEase=c=>(c.sol.some(x=>x.length===2)?.8:1.15)*(1+.1*(4-c.n));
// 봇이 어림한 '나'의 속도: 최근 4문제 기록 중 가장 느린 값(내가 그사이 한 번도 못 맞혔거나 틀렸으면 Infinity = 안 따라감)
function bzPace(S){const r=S.seen.slice(-4);return r.some(v=>v>0)?Math.max(...r.map(Math.abs)):Infinity}
// 봇이 이번 판에 누를 시각과 고를 칸. 시간 안에 못 찾으면 t=Infinity
// 따라오기(필승법 막기): 점수가 나보다 많지 않은 봇은 내 속도 × (1:1 .89, 4명 1.05 + 성격 aim, 내가 8~10초면 +0~.1)를 노려 빨라진다. 평소보다 느려지진 않고 평소의 절반보다 빨라지지도 않음
// R: 기본 S.R. 화면 판의 봇 자리는 방장만 아는 무작위(12-18 점검: 공개 S.R로 모든 기기에서 미리 계산해 친구 기기가 봇 값을 알 수 있었음)
function bzPlan(S,p,R=S.R){
  const m=BZ_BOT[p.type]||BZ_BOT.calc,c=S.cur,me=S.P.find(q=>q.me),pace=bzPace(S);
  let sc=1,w=0;
  // 1:1에서 따라갈 땐 누르는 때를 평균은 비슷하게 두고 ±60%로 넓게(12-20 고칠 목록 28번 「봇이 늘 한발 앞」: 성격 범위 ±30%면 봇이 이기는 문제가 늘 내 바로 앞).
  //  늘 6초 사람이 1.5초 안쪽 차이로 진 문제 72→39%, 이김 76→77%. 4명 판은 넓히면 사람 1위가 줄어(보통 사람 19→15%) 그대로. 숫자: sim/buzzer.test.js
  if(!p.me&&me&&p.score<=me.score&&pace<Infinity){const one=S.P.length===2,a=(one?.89:.92)+.065*(S.P.length-2)+m.aim+.1*Math.min(1,Math.max(0,(pace-8000)/2000));sc=Math.max(.5,Math.min(1,a*pace/((m.t[0]+m.t[1])/2)));if(one)w=.6}
  // 넓혀도 예전에 가장 빠른 값(성격 최소 × .5)보다 빨리 누르진 않음
  const t=(w?Math.max(.5*m.t[0],(m.t[0]+m.t[1])/2*sc*(1+(2*R()-1)*w)):(m.t[0]+(m.t[1]-m.t[0])*R())*sc)*bzEase(c);
  if(t>BZ_LIMIT)return{t:Infinity,cells:null};
  if(R()>=m.err)return{t,cells:c.sol[Math.floor(R()*c.sol.length)]};
  const no=BZ_CH.filter(ch=>bzSum(c.b,ch)!==c.t),near=no.filter(ch=>Math.abs(bzSum(c.b,ch)-c.t)<=2),bad=near.length?near:no; // 아깝게 틀린 칸
  return{t,cells:bad[Math.floor(R()*bad.length)]};
}
// 한 판을 시간 순서대로 끝까지(사람 없이)
function bzAuto(S,f=bzPlan){ // f(S,p): 사람 모형을 끼울 수 있다
  bzStart(S);const pl=Object.fromEntries(S.P.map(p=>[p.id,f(S,p)])),ev=[];
  for(const p of S.P.slice().sort((a,b)=>pl[a.id].t-pl[b.id].t)){const x=pl[p.id];if(!isFinite(x.t))break;const ok=bzBuzz(S,p.id,x.cells,x.t);ev.push({id:p.id,ok});if(ok)break}
  bzEnd(S);return ev;
}
function bzRank(S){return shuffle(S.P.slice(),S.R).sort((a,b)=>b.score-a.score||a.wrong-b.wrong).map(p=>p.id)}
function bzSim(R,players){const S=bzNew(R,players);while(S.round<BZ_ROUNDS)bzAuto(S);const score={};for(const p of S.P)score[p.id]=p.score;const o=bzRank(S);return{order:o,tie:bzTie(S,o),score}}
// 판 기록: 문제마다 모든 정답(판 도중엔 맞힌 하나만 보임)과 누가 몇 초에 무엇을 눌렀는지. N(id)=보일 이름
function bzReview(S,N){
  const o=['문제마다 정답 전부 · 버저 기록(○ 맞힘 ✕ 틀림)'];
  S.hist.forEach((c,k)=>{const v=cs=>cs.map(i=>c.b[i]).join('+');
    const n={};for(const ch of c.sol){const x=ch.map(i=>c.b[i]).sort((p,q)=>p-q).join('+');n[x]=(n[x]||0)+1} // 같은 숫자 조합은 자리만 달라도 한 번(몇 곳인지)
    o.push(`${k+1}번 목표 ${c.t} · 답 ${Object.entries(n).map(([x,m])=>m>1?`${x}(${m}곳)`:x).join(' / ')}`);
    const ev=c.ev.map(e=>`${N(e.id)} ${(e.t/1000||0).toFixed(1)}초 ${e.ok?'○':'✕ '+v(e.cells)}`);
    if(!ev.length)o.push('   아무도 못 맞힘');for(let i=0;i<ev.length;i+=2)o.push('   '+ev.slice(i,i+2).join(' · '))});
  return o;
}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const bzTie=(S,o)=>{const c=(a,b)=>b.score-a.score||a.wrong-b.wrong,P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
const EXPORT={bzTie,bzReview,bzSim,bzEase,bzPace,BZ_PEN,BZ_ROUNDS,BZ_W,BZ_LIMIT,BZ_BOT,BZ_CH,bzAdj,bzChain,bzSum,bzBoard,bzNew,bzStart,bzOk,bzBuzz,bzEnd,bzPlan,bzAuto,bzRank};
// CORE END

const HIT={greedy:'내가 제일 빠르지!',safe:'천천히, 정확하게요.',calc:'계산 끝.',bluff:'눈 감고도 맞혀.',loyal:'찾았어요!',fox:'먼저 실례할게.',coward:'어, 맞았어요…?'};
const BAD={greedy:'쳇, 너무 서둘렀나.',safe:'제가 틀릴 줄은…',calc:'계산 실수입니다.',bluff:'일부러 틀려 준 거야.',loyal:'아, 잘못 봤어요.',fox:'이번엔 봐준다.',coward:'죄, 죄송해요…'};
const DEMO=[3,7,2,5,8,1,6,4,2,9,3,7,5,4,8,1];

LS.register({
  id:'buzzer',title:'숫자 조합 버저',cat:'cliff',players:3,range:[2,4],sim:bzSim,
  desc:'붙은 칸 2~3개로 목표 수를 먼저 만드는 계산 속도전. 틀리면 감점.',
  goal:"문제를 가장 많이 맞히기",core:["숫자판에서 붙은 칸 2~3개를 골라 더해서 목표 수를 만들어요.","가장 먼저 버저를 눌러 맞힌 사람이 +1점.","틀리면 감점이고 그 문제는 더 못 눌러요."],
  rules:`<ol><li>4×4 숫자판(1~9)과 <b>목표 수</b>가 나와요.</li>
<li>가로·세로로 <b>붙은 칸 2~3개</b>를 이어 골라, 더해서 목표 수를 만들어요. ㄱ자로 꺾여도 되고 대각선은 안 돼요.</li>
<li>칸을 고르고 <b>버저</b>! 가장 먼저 맞힌 사람이 +1점. 고른 칸의 합은 판 위에 보여요.</li>
<li>틀리면 <b>−${BZ_PEN}점</b>이고 그 문제는 더 못 눌러요. 20초 안에 아무도 못 맞히면 넘어가요.</li>
<li>${BZ_ROUNDS}문제 뒤 점수가 가장 높은 사람이 1위. 같으면 틀린 횟수가 적은 쪽이에요.</li></ol>`,
  intro:{kick:'CLIFF 04',slides:[
    {art:`<div class="tcard"><div class="kick">CLIFF 04</div><div class="tt serif">숫자 조합 버저</div><div class="ts">CLIFF MATCH · 2~4인</div><div class="ln2"></div></div>`,line:'벼랑 끝 네 번째 게임을 소개하겠습니다.'},
    {art:`<div class="buzzer-demo"><div class="buzzer-tg"><small>목표</small><b>14</b></div><div class="buzzer-g buzzer-sm">${DEMO.map((v,i)=>`<span class="buzzer-c" style="animation-delay:${i*30}ms">${v}</span>`).join('')}</div></div>`,
     line:'숫자판과 목표 수가 나옵니다.',memo:'숫자는 1부터 9까지입니다. 문제마다 판이 바뀝니다.'},
    {art:`<div class="buzzer-g buzzer-sm">${DEMO.map((v,i)=>`<span class="buzzer-c${[1,5,6].includes(i)?' buzzer-on':''}">${v}</span>`).join('')}</div>`,
     line:'가로나 세로로 붙은 칸을 두세 개 이어 골라, 더해서 목표 수를 만드십시오.',memo:'7 + 1 + 6 = 14. ㄱ자로 꺾여도 되지만, 대각선은 안 됩니다.'},
    {art:`<div class="buzzer-bz">버저!</div>`,
     line:'찾았다면 버저를 누르십시오. 가장 먼저 맞힌 사람이 1점을 얻습니다.'},
    {art:`<div class="tlw"><div class="tl"><span>맞힘 +1</span><span>틀림 −${BZ_PEN}</span></div><div class="tlb">틀리면 그 문제는 더 못 누릅니다</div></div>`,
     line:'틀리면 2점을 잃고, 그 문제는 더 누를 수 없습니다.',memo:'서두르기보다 확실할 때 누르십시오.'},
    {art:`<div class="tlw"><div class="castrow">${CAST.slice(0,4).map(p=>mono(p)).join('')}</div><div class="kick">CLIFF</div></div>`,line:'그럼, 게임을 시작하겠습니다.',memo:`${BZ_ROUNDS}문제를 풉니다. 동점이면 틀린 횟수가 적은 쪽이 이깁니다.`},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.buzzer-ps{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:6px;margin-bottom:8px}
.buzzer-p{border:1px solid rgba(255,255,255,.07);border-radius:10px;padding:5px 4px;display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:5px;align-items:center;background:rgba(255,255,255,.02);transition:border-color .2s}
.buzzer-p .mono{grid-row:span 2}
.buzzer-p b{font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.buzzer-p span{font-size:11px;color:var(--mu);white-space:nowrap}.buzzer-p span em{font-style:normal;color:var(--gold2);font-weight:800}
.buzzer-p.buzzer-me{border-color:rgba(236,210,154,.4)}.buzzer-p.buzzer-out{opacity:.45}.buzzer-p.buzzer-ok{border-color:var(--grn);box-shadow:0 0 0 2px rgba(91,191,138,.35)}
.buzzer-top{display:flex;align-items:center;gap:10px;margin-bottom:8px}
.buzzer-tg{flex:none;width:72px;border:1px solid var(--gold2);border-radius:10px;text-align:center;padding:3px 0;background:linear-gradient(180deg,#221d12,#121014)}
.buzzer-tg small{display:block;font-size:11px;color:var(--mu)}.buzzer-tg b{font-size:28px;font-weight:900;color:var(--gold2);line-height:1.1}
.buzzer-tm{flex:1;min-width:0}.buzzer-tm small{font-size:11.5px;color:var(--mu)}
.buzzer-bar{height:8px;border-radius:4px;background:rgba(255,255,255,.08);overflow:hidden;margin-top:5px}
.buzzer-bar i{display:block;height:100%;background:linear-gradient(90deg,var(--gold),var(--gold2));transition:width .12s linear}
.buzzer-tm.buzzer-hot small{color:var(--red);font-weight:800}.buzzer-tm.buzzer-hot .buzzer-bar i{background:var(--red)}
.buzzer-g{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:8px}
.buzzer-c{height:56px;border:1px solid var(--line);border-radius:10px;background:linear-gradient(180deg,#1b1b22,#111116);font-size:24px;font-weight:900;color:var(--tx);display:grid;place-items:center;padding:0;transition:background .15s,border-color .15s}
.buzzer-c.buzzer-on{background:#3a2f16;border-color:var(--gold2);color:var(--gold2)}
.buzzer-c.buzzer-win{background:rgba(91,191,138,.22);border-color:var(--grn);color:#fff}
.buzzer-c.buzzer-bad{border-color:var(--red);animation:buzzer-no .45s}
@keyframes buzzer-no{25%{transform:translateY(-3px)}75%{transform:translateY(3px)}} /* 옆으로 흔들면 오른쪽 끝 칸이 화면 밖으로 나간다 */
.buzzer-c:disabled{cursor:default}
.buzzer-sm{grid-template-columns:repeat(4,44px)}.buzzer-sm .buzzer-c{height:44px;font-size:19px;animation:fin .4s backwards}
.buzzer-demo{display:grid;gap:12px;justify-items:center}
.buzzer-bz{width:120px;height:120px;border-radius:50%;display:grid;place-items:center;font-size:24px;font-weight:900;color:#1a140a;background:radial-gradient(circle at 40% 35%,#f6dc9f,#b38a45);box-shadow:0 6px 0 #6e5428,0 0 40px rgba(201,164,92,.5);animation:thud .5s}
@media (max-height:740px){.buzzer-c{height:50px}}`,
  async play(ctx){
    const S=bzNew(ctx.R,ctx.players),me=S.P.find(p=>p.me),info=id=>ctx.players.find(p=>p.id===id);
    const TICK=ctx.auto?1000:100; // 자동 시험에선 한 번 기다릴 때 1초씩 흐른 것으로 친다
    ctx.body.innerHTML=`<div class="buzzer-ps"></div><div class="buzzer-top"><div class="buzzer-tg"><small>목표</small><b>-</b></div><div class="buzzer-tm"><small></small><div class="buzzer-bar"><i style="width:100%"></i></div></div></div><div class="buzzer-g"></div>`;
    ctx.body.appendChild(ctx.talk);
    const q=s=>ctx.body.querySelector(s),ps=q('.buzzer-ps'),g=q('.buzzer-g'),tg=q('.buzzer-tg b'),tm=q('.buzzer-tm small'),bar=q('.buzzer-bar i'),tmBox=q('.buzzer-tm');
    const race=()=>ctx.turn(me.out?null:'me',me.out?'이번 문제는 더 못 누릅니다':'모두 동시에 · 먼저 맞히면 1점');
    let ok=null;
    const drawPs=()=>{ps.innerHTML=S.P.map(p=>{const i=info(p.id);return`<div class="buzzer-p${p.me?' buzzer-me':''}${p.out?' buzzer-out':''}${ok===p.id?' buzzer-ok':''}">${mono(i,1)}<b>${esc(i.name)}</b><span><em>${p.score}</em>점${p.out?' · ✕':''}</span></div>`}).join('')};
    let sel=[];
    const drawG=(cls={})=>{g.innerHTML=S.cur.b.map((v,i)=>`<button class="buzzer-c${sel.includes(i)?' buzzer-on':''}${cls[i]?' '+cls[i]:''}" data-i="${i}" aria-label="${i/BZ_W|0}행 ${i%BZ_W+1}열 ${v}"${me.out||ok?' disabled':''}>${v}</button>`).join('')};
    const mark=(cells,c)=>{for(const i of cells)g.children[i]?.classList.add(c)};
    let left=BZ_LIMIT;
    const tmDraw=()=>{tm.textContent=(sel.length?`고른 칸 합 ${bzSum(S.cur.b,sel)}`:me.out?'이번 문제는 끝':'붙은 칸 2~3개 → 버저')+` · ${Math.ceil(left/1000)}초`};
    drawPs();
    ctx.card({kick:'CLIFF 04',big:'숫자 조합 버저',sm:`${BZ_ROUNDS}문제 · 맞히면 +1, 틀리면 −${BZ_PEN}`});
    await ctx.wait(1900);
    while(S.round<BZ_ROUNDS){
      // 숫자판은 문제마다 심판 시드로(ctx.rs, 혼자면 ctx.R 그대로) — 판 시드로 미리 만들면 친구가 다음 문제를 미리 풀 수 있음
      const k=S.round+1,cur=bzStart(S,await ctx.rs('b'+k));ok=null;sel=[];
      // 봇이 누를 때·칸은 문제가 뜨면 정한다(사람 자리는 빼고, 시간이 지나 봇이 맡으면 그때)
      const BR=await ctx.hs('bp'+k),plan={};for(const p of S.P)if(p.type!=='human'&&(p.me||BR))plan[p.id]=bzPlan(S,p.me?{...p,type:p.type||'calc'}:p,p.me?S.R:BR); // 봇 자리는 방장만 아는 무작위로, 친구 기기(BR=null)는 봇 값을 정하지 않음
      ctx.pill(`${k}/${BZ_ROUNDS}문제`);tg.textContent=cur.t;drawG();drawPs();
      ctx.say(null,`${k}번째 문제. 목표는 ${cur.t}입니다.`);
      let t=0,fl=false;left=BZ_LIMIT;bar.style.width='100%';tmDraw();race();
      // 버저: 자리마다 [누른 때(ms, 자기 기기에서 문제가 뜬 뒤부터), 고른 칸…] 또는 -1(안 누름) 하나를 공개 값 'z'로. 맞힌 값이 오면 내 시계가 그때를 지나는 대로 끝(-1).
      //  화면은 내 시계가 닿은 값부터 시간 순서로 보여 주고, 모두 모이면 시간 순서(같으면 문제마다 자리 순서를 돌림)로 다시 맞춰 본다. 봇 값은 방장 시계가 그때에 닿을 때 보냄
      const zv={},due=[],seen=new Set(),shown=[],n=S.P.length,snap=S.P.map(p=>({...p})),sn=S.seen.length;let over=false,myRes=null;
      const cmp=(x,y)=>zv[x.id][0]-zv[y.id][0]||(S.P.indexOf(x)+k)%n-(S.P.indexOf(y)+k)%n;
      const hold=pl=>new Promise(r=>{if(!pl||!isFinite(pl.t)||over)r(-1);else{const T=Math.round(pl.t);due.push([T,r,[T,...pl.cells]])}});
      const zs=S.P.map(p=>ctx.act(p.id,'z'+k,p.me&&!ctx.auto?()=>new Promise(r=>myRes=r):()=>hold(p.id in plan?plan[p.id]:bzPlan(S,p,BR||S.R)),
        {quiet:true,ok:v=>v===-1||Array.isArray(v)&&Number.isInteger(v[0])&&v[0]>=0&&v[0]<=BZ_LIMIT&&bzChain(v.slice(1))}).then(v=>{zv[p.id]=v}));
      // 버저 하나 적용(ui면 원래 화면대로 알림·대사)
      const apply=(p,ui)=>{
        const T=zv[p.id][0],cells=zv[p.id].slice(1),good=bzBuzz(S,p.id,cells,T),nm=p.me?'당신':info(p.id).name;if(good)ok=p.id;if(!ui)return;
        ctx.turn(p.id,`${nm}의 버저!`);
        // 화면 가운데 큰 알림은 한 문제에 한 번: 맞힌 순간, 또는 내가 틀린 순간
        if(!fl&&(good||p.me)){fl=true;ctx.flash(good?(p.me?'정답!':`${nm} 정답`):'오답',good&&p.me?'good':'bad',good?(p.me?'1점을 얻습니다':''):`${BZ_PEN}점 감점`)}
        // 사람 자리(온라인)는 봇 대사 없음. 대사를 할지는 판 시드·문제·자리로 — 온라인 기기마다 같게(ctx.R은 봇 값을 정하는 방장 기기만 더 써서 기기마다 달랐음, 12-20)
        const bt=!p.me&&p.type!=='human',TR=rng((ctx.seed^Math.imul(k,0x9E3779B1)^Math.imul(S.P.indexOf(p)+1,0x85EBCA6B)^(good?1:2))>>>0);
        if(good){sel=[];drawG();mark(cells,'buzzer-win');ctx.say(null,`${jo(nm,'이','가')} 맞혔습니다! ${cells.map(i=>cur.b[i]).join(' + ')} = ${cur.t}`);if(bt&&TR()<.5)ctx.say(p.id,HIT[p.type]||'맞혔다.')}
        else{if(p.me)sel=[];drawG();mark(cells,'buzzer-bad');ctx.say(null,`${jo(nm,'이','가')} 틀렸습니다. ${cells.map(i=>cur.b[i]).join(' + ')} = ${bzSum(cur.b,cells)}, ${BZ_PEN}점 감점.`);if(bt&&TR()<.4)ctx.say(p.id,BAD[p.type]||'…');race()}
        drawPs();
        if(!ctx.auto){const[clr,bz]=ctx.bar.children;if(bz){bz.disabled=me.out||!!ok||sel.length<2;clr.disabled=true}if(p.me&&!good)ctx.hint('틀려서 이번 문제는 더 못 눌러요.')}
      };
      if(!ctx.auto){
        ctx.hint('붙은 칸을 골라 버저를 누르세요. 2~3칸을 이어 골라요.');
        ctx.bar.innerHTML='<button class="btn ghost">지우기</button><button class="btn">버저!</button>';
        const[clr,bz]=ctx.bar.children;
        const sync=()=>{bz.disabled=me.out||!!ok||!myRes||sel.length<2;clr.disabled=!sel.length||me.out||!!ok};
        g.onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled||me.out||ok)return;const i=+b.dataset.i;if(!(i>=0&&i<cur.b.length))return;
          const at=sel.indexOf(i);
          if(at>=0)sel=sel.slice(0,at);                                   // 고른 칸을 다시 누르면 거기까지 지움
          else if(sel.length&&sel.length<3&&bzAdj(sel[sel.length-1],i))sel.push(i);
          else sel=[i];                                                    // 안 붙은 칸이면 새로 시작
          drawG();sync();tmDraw()};
        clr.onclick=()=>{sel=[];drawG();sync();tmDraw()};
        bz.onclick=()=>{if(sel.length>=2&&!me.out&&!ok&&myRes){myRes([t,...sel]);myRes=null;bz.disabled=true}}; // 화면엔 다음 틱에(원래처럼)
        sync();
      }
      // 끝: 누가 맞혔거나, 시간이 다 됐거나, 모두 값을 냈고 다 보여 줌(모두 틀림)
      while(!ok&&t<BZ_LIMIT&&S.P.some(p=>!(p.id in zv)||zv[p.id]!==-1&&!seen.has(p.id))){
        await ctx.clock(TICK);t+=TICK;
        left=Math.max(0,BZ_LIMIT-t);bar.style.width=(100*left/BZ_LIMIT)+'%';tmDraw();tmBox.classList.toggle('buzzer-hot',left<=5000); // 마지막 5초는 빨강
        for(const d of due.slice())if(d[0]<=t){due.splice(due.indexOf(d),1);d[1](d[2])}
        for(const p of S.P.filter(p=>p.id in zv&&zv[p.id]!==-1&&!seen.has(p.id)&&zv[p.id][0]<=t).sort(cmp)){if(ok)break;seen.add(p.id);shown.push(p.id);apply(p,true)}
      }
      over=true;if(myRes){myRes(-1);myRes=null}for(const d of due)d[1](-1);due.length=0;
      g.onclick=null;ctx.bar.innerHTML='';ctx.hint('');tm.textContent=`${k}번 문제 끝`;tmBox.classList.remove('buzzer-hot');
      // 모든 자리 값으로 시간 순서 맞추기: 맞힌 사람까지. 보여 준 순서가 그 앞부분이면 남은 것만 이어서, 아니면(늦게 온 더 이른 값) 처음부터 다시 적용
      await Promise.all(zs);
      const can=[];for(const p of S.P.filter(p=>zv[p.id]!==-1).sort(cmp)){can.push(p);if(bzOk(S,zv[p.id].slice(1)))break}
      if(shown.every((id,i)=>can[i]&&can[i].id===id))for(const p of can.slice(shown.length))apply(p,true);
      else{S.P.forEach((p,i)=>Object.assign(p,snap[i]));S.seen.length=sn;cur.ev=[];ok=null;for(const p of can)apply(p,false);
        sel=[];drawG();if(ok)mark(zv[ok].slice(1),'buzzer-win');drawPs();
        ctx.say(null,`누른 때를 맞춰 보니 순서가 달랐습니다. ${ok?jo(ok===me.id?'당신':info(ok).name,'이','가')+' 가장 먼저 맞혔습니다.':'맞힌 사람이 없습니다.'}`)}
      if(!ok){const s0=cur.sol[0];drawG();mark(s0,'buzzer-win');ctx.turn(null,'아무도 못 맞혔습니다');ctx.say(null,`${t>=BZ_LIMIT?'시간이 끝났습니다':'모두 틀렸습니다'}. 한 가지 답은 ${s0.map(i=>cur.b[i]).join(' + ')} = ${cur.t}입니다.`)}
      bzEnd(S);
      if(ctx.auto)await ctx.wait(400);
      else if(S.round<BZ_ROUNDS)await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">다음 문제</button>';ctx.bar.firstChild.onclick=()=>res()});
      ctx.bar.innerHTML='';
    }
    // 끝 순위(점수·틀린 수가 같으면 무작위)는 심판 값으로 — 온라인 기기마다 같게. 남이 보낸 순서는 자리 번호 순열이고 점수·틀린 수 순서가 맞는지 검사
    const n=S.P.length,cmp=(x,y)=>y.score-x.score||x.wrong-y.wrong,ix=await ctx.act(null,'rk',()=>bzRank(S).map(id=>S.P.findIndex(p=>p.id===id)),
      {ok:v=>Array.isArray(v)&&v.length===n&&new Set(v).size===n&&v.every((i,j)=>Number.isInteger(i)&&i>=0&&i<n&&(!j||cmp(S.P[v[j-1]],S.P[i])<=0))});
    const order=ix.map(i=>S.P[i].id),score={};for(const p of S.P)score[p.id]=p.score;
    const pos=order.indexOf(me.id)+1,dr=n===2&&!cmp(S.P[0],S.P[1]); // 1:1 점수·틀린 수까지 같으면 무승부(12-18 점검 19번)
    await ctx.wait(1900); // 마지막 문제 알림(1.5초)과 대사를 읽은 뒤 최종 결과
    ctx.turn(null,`${info(order[0]).name} 1위`);
    ctx.flash(S.P.length>2?`최종 ${pos}위`:dr?'무승부':pos===1?'최종 승리':'최종 패배',dr?'':pos===1?'good':'bad',`내 점수 ${me.score}점`);
    await ctx.wait(1600);
    if(!ctx.auto)await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()});
    ctx.bar.innerHTML='';
    ctx.done({order,tie:bzTie(S,order),score,unit:'점',draw:dr,mine:[['점수',me.score],['맞힘',me.right],['틀림',me.wrong]],review:bzReview(S,id=>id===me.id?'나':info(id).name)});
  }
});
})();

;// ── games/pass21.js
(()=>{
// CORE START — 떠넘기기 21 규칙(화면과 상관없음, sim/pass21.test.js가 이 구간을 읽는다)
// 1~8 카드 다섯 벌. 판마다 각자 1장. 내 차례엔 '뽑기'(몰래 보고 갖기/떠넘기기) 또는 '멈추기'.
// 떠넘긴 카드는 상대가 엎어서 받아 숫자를 모른다. 떠넘기기는 한 판 1번, 멈춘 사람에겐 못 떠넘긴다. 3판 먼저 이기면 승리
// 12-07 규칙 고침(대표 승인 '떠넘기기에 대가'): 떠넘기면 넘긴 사람도 다음 카드를 엎어서 받는다(둘 다 숫자를 모름, blind).
// (전엔 '처음 뽑은 카드를 바로 떠넘기고 16에서 멈춤'이 리그 평균 59%·최저 48%로 안 졌다. 첫 카드 공개·다음 카드 갖기·떠넘기면 멈춤도 재 봤으나 이 안이 가장 나았다)
// (1~10·두 번이면 카드 한 장이 판을 정해 버려 운이 컸다: 받은 카드를 아는 반칙도 57%. 1~8·한 번은 64%)
const P21_PASS=1,P21_WIN=3,P21_MAXH=7,P21_V=8,P21_CP=5; // 떠넘기기 횟수·이길 판 수·최대 판·카드 1~P21_V 각 P21_CP장
const p21Sum=a=>a.reduce((x,y)=>x+y,0);
// 판 점수: 21 이하면 그 수, 넘으면 넘은 만큼 음수(둘 다 넘으면 덜 넘은 쪽이 이김)
const p21Sc=t=>t<=21?t:21-t;
function p21New(R,players){
  if(players.length!==2)throw new Error('떠넘기기 21은 2명');
  return{R,hand:0,H:null,hist:[],
    P:players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,wins:0,gave:[],kept:[],stopAt:[],mood:R()}))}; // mood: 이 경기의 성격 세기(봇마다 경기마다 다름)
}
const p21Over=S=>S.P.some(p=>p.wins>=P21_WIN)||S.hand>=P21_MAXH;
// 새 판: 먼저 하는 사람은 판마다 번갈아. R: 더미 섞을 무작위(기본 S.R). 온라인 친구 기기는 null → 더미는 모르는 카드(0)
//  (12-18 점검: 공개 방 시드 S.R로 섞어 친구 기기도 더미 순서를 알 수 있었음 → 온라인은 방장만 아는 ctx.hs로)
function p21Deal(S,R=S.R){
  if(p21Over(S))throw new Error('이미 끝남');
  if(S.H&&!S.H.res)throw new Error('판이 아직 안 끝남');
  const d=[];for(let v=1;v<=P21_V;v++)for(let k=0;k<P21_CP;k++)d.push(R?v:0);if(R)shuffle(d,R);
  const f=S.hand%2;
  S.H={deck:d,turn:f,first:f,draw:null,res:null,acts:[],h:[0,1].map(()=>({own:[d.pop()],got:[],blind:[],pass:P21_PASS,stop:false}))};
  return S.H;
}
function p21Can(S){const H=S.H,m=H.h[H.turn],o=H.h[1-H.turn];
  return{draw:!H.res&&H.draw==null&&!m.stop&&H.deck.length>0,stop:!H.res&&H.draw==null&&!m.stop,keep:!H.res&&H.draw!=null,pass:!H.res&&H.draw!=null&&m.pass>0&&!o.stop}}
// 지금 차례 사람의 행동: 'draw'(뽑은 카드를 돌려줌) → 'keep'|'pass', 또는 'stop'. 판이 끝나면 결과를 돌려줌
function p21Act(S,a){
  const H=S.H;if(!H||H.res)throw new Error('진행 중인 판 없음');
  const i=H.turn,m=H.h[i],o=H.h[1-i],c=p21Can(S);
  if(!c[a])throw new Error('할 수 없는 행동 '+a);
  if(a==='draw'){H.draw=H.deck.pop();return H.draw}
  const v=H.draw;H.draw=null;
  if(a==='stop')m.stop=true;else if(a==='keep')m.own.push(v);else{o.got.push(v);m.pass--;if(H.deck.length)m.blind.push(H.deck.pop())} // 떠넘기면 나도 다음 카드를 엎어서 받음
  H.acts.push({i,a,v});
  if(!H.deck.length)H.h.forEach(x=>x.stop=true); // 카드가 떨어지면 모두 멈춤(40장이라 사실상 없음)
  if(H.h.every(x=>x.stop))return p21End(S);
  if(!H.h[1-i].stop)H.turn=1-i;
  return null;
}
function p21End(S){
  const H=S.H,t=H.h.map(x=>p21Sum(x.own)+p21Sum(x.got)+p21Sum(x.blind)),s=t.map(p21Sc),w=s[0]>s[1]?0:s[1]>s[0]?1:-1;
  if(w>=0)S.P[w].wins++;
  // 판이 끝나면 모두 공개 → 서로의 떠넘긴 카드·가진 카드·멈춘 합을 기억(봇이 읽는 공개 정보)
  S.P.forEach((p,i)=>{p.gave.push(...H.h[1-i].got);p.kept.push(...H.h[i].own.slice(1));p.stopAt.push(p21Sum(H.h[i].own))});
  H.res={t,w:w<0?null:S.P[w].id,own:H.h.map(x=>x.own.slice()),got:H.h.map(x=>x.got.slice()),blind:H.h.map(x=>x.blind.slice())};
  S.hist.push(H.res);S.hand++;
  return H.res;
}
// ── 봇: 그 자리 사람이 아는 것만 쓴다(내 카드, 받은·엎은 장수, 내가 떠넘긴 카드, 상대가 가진 장수·멈춤, 지난 판 공개 기록) ──
// T 멈추는 합, g 받은 카드 어림 보정, how 떠넘기는 버릇(big=큰 카드(P21_BIG+big 이상)만, small=작은 카드만(허세), fox=상대가 높아 보이면 작은 것·아니면 큰 것, calc=맞는 카드가 아니면 바로), tmp 무작위 정도
// dr 상대가 멈춘 뒤 한 장 더 뽑는 쪽 덤. 의리는 맞지 않는 카드를 바로 넘기고 크기를 솔직히 말한다(12-07: '큰 카드만'이면 단순 전략이 이득)
const P21_STY={greedy:{T:17.5,g:-.3,how:'big',big:0,tmp:.5,dr:1},safe:{T:16.5,g:.5,how:'big',big:1,tmp:.4,dr:-.5},calc:{T:17,g:0,how:'calc',tmp:.3,dr:0},
  bluff:{T:17,g:0,how:'small',tmp:.6,dr:0},loyal:{T:17,g:0,how:'calc',tmp:.4,dr:0},fox:{T:17.5,g:0,how:'fox',tmp:.4,dr:.5},coward:{T:16.5,g:.3,how:'big',big:-1,tmp:.5,dr:-1}};
// 큰 카드 기준(P21_BIG 이상)·작은 카드(P21_BIG−2 이하).
// K: 받은 카드 처음 어림(무게 gW)·가진 카드 어림·첫 카드 평균·한 장 불확실 폭·계산 봇이 떠넘기는 정도·상대가 sooAt 넘어 보이면 더 떠넘김(soon)·모르는 카드만큼 일찍 멈춤(risk)·보통 멈추는 합 처음 어림(stop)
//    ·멈춘 상대 합 어림 폭(osd)·더 뽑기 덤 단위(drawB)·버릇에 안 맞는 카드를 안 넘기는 고집(stick, 경기마다 mood로 흔들림)·받은 카드 분포 처음 믿음 무게(gq)
const P21_BIG=Math.ceil(P21_V*.6),P21_MV=(P21_V+1)/2;
const P21_K={gPri:P21_V*.7,gW:1.5,kPri:P21_V*.5,kW:3,start:P21_MV,sd:P21_V*.24,info:1.7,soon:1.5,soonAt:12,risk:.35,stop:16,osd:2,drawB:.03,stick:3,gq:.5};
const p21Mean=(a,pri,w)=>(pri*w+p21Sum(a))/(w+a.length);
// 상대가 떠넘긴 카드 한 장의 어림값: 지난 판들에서 상대가 떠넘긴 카드 평균
const p21EGot=(o,st)=>p21Mean(o.gave,P21_K.gPri,P21_K.gW)+(st?st.g:0);
function p21View(S,p){
  const H=S.H,i=S.P.findIndex(x=>x.id===p.id),me=H.h[i],oh=H.h[1-i],o=S.P[1-i],st=P21_STY[p.type]||P21_STY.calc;
  const eg=p21EGot(o,st),known=p21Sum(me.own),E=known+me.got.length*eg+me.blind.length*P21_MV;
  const ok=p21Mean(o.kept,P21_K.kPri,P21_K.kW);let oE=P21_K.start+(oh.own.length-1)*ok+p21Sum(oh.got)+oh.blind.length*P21_MV; // 엎은 카드는 아무도 모름 → 평균
  if(oh.stop)oE=(oE+p21Mean(o.stopAt,P21_K.stop,2)+p21Sum(oh.got))/2; // 멈춘 상대: 지난 판들에서 보통 몇에서 멈췄는지도 본다
  return{H,i,me,oh,o,st,eg,known,E,oE,sdMe:P21_K.sd*Math.sqrt(me.got.length+me.blind.length)};
}
// 상대가 멈춘 뒤: 상대 합(어림 oE ± osd)과 내 합(아는 카드 + 받은 카드)을 분포로 놓고
// [지금 멈출 때, 한 장 더 뽑고 다시 판단할 때(두 장 앞까지)]의 이길 확률을 센다. 멈춘 상대에겐 못 떠넘기니 뽑은 카드는 갖는다.
// 받은 카드 한 장의 분포 = 고른 처음 믿음(무게 gq, 평균 pri 쪽으로 기울임) + 이 상대가 지난 판에 넘긴 카드 기록(1~8은 고르게 나와 정규분포로 보면 넘칠 확률을 잘못 센다)
function p21AfterStop(v){
  const nd=(m,sd)=>{if(sd<.01)return[[Math.round(m),1]];const d=[];let z=0;for(let x=Math.floor(m-3*sd);x<=Math.ceil(m+3*sd);x++){const w=Math.exp(-((x-m)**2)/(2*sd*sd));d.push([x,w]);z+=w}return d.map(([x,w])=>[x,w/z])};
  const F={};for(const[x,w]of nd(v.oE,P21_K.osd)){const o=p21Sc(x);for(let s=-30;s<=21;s++)F[s]=(F[s]||0)+(o<s?w:o===s?w/2:0)}
  const pri=v.pri??P21_MV+v.st.g,q=[];let z=0,Rd=[[0,1]];
  for(let c=1;c<=P21_V;c++){const w=P21_K.gq*Math.max(.05,1+(pri-P21_MV)*(c-P21_MV)*12/(P21_V*P21_V-1))+v.o.gave.filter(x=>x===c).length;q.push([c,w]);z+=w}
  const U=q.map(([c])=>[c,1]); // 엎은 카드는 덱에서 무작위 → 1~8 고르게
  for(let j=0;j<v.me.got.length+v.me.blind.length;j++){const g=j<v.me.got.length,D=g?q:U,dz=g?z:P21_V,nx={};for(const[a,wa]of Rd)for(const[c,wc]of D)nx[a+c]=(nx[a+c]||0)+wa*wc/dz;Rd=Object.entries(nx).map(([x,w])=>[+x,w])}
  const memo={},G=t=>Rd.reduce((a,[r,w])=>a+w*F[Math.max(-30,p21Sc(t+r))],0);
  const V=(t,d)=>{const key=t*9+d;if(memo[key]==null){let s=G(t);if(d>0&&t<21){let dr=0;for(let c=1;c<=P21_V;c++)dr+=V(t+c,d-1);s=Math.max(s,dr/P21_V)}memo[key]=s}return memo[key]};
  let dr=0;for(let c=1;c<=P21_V;c++)dr+=V(v.known+c,1);
  return[G(v.known),dr/P21_V];
}
// 뽑기/멈추기
function p21BotTurn(S,p){
  const v=p21View(S,p),{me,oh,st,E}=v,R=S.R;
  if(v.known>=21)return'stop';
  if(oh.stop){const[ps,pd]=p21AfterStop(v);return pd+P21_K.drawB*st.dr>ps?'draw':'stop'} // 성격 덤: 욕심은 더 뽑고 겁쟁이는 덜
  let T=st.T;
  if(oh.pass>0)T-=.7;if(me.pass>0)T+=.8; // 상대가 더 떠넘길 수 있으면 일찍, 내가 떠넘길 수 있으면 더
  T+=(R()-.5)*2*st.tmp*2-P21_K.risk*v.sdMe; // 모르는 카드가 많을수록 일찍 멈춘다
  return E>=T?'stop':'draw';
}
// 뽑은 카드 c: 갖기/떠넘기기. 성격마다 버릇이 다르고(사람이 읽을 거리), 내가 넘칠 카드·딱 맞는 카드는 누구나 따진다
function p21BotCard(S,p,c){
  const v=p21View(S,p),{me,oh,st,E,oE}=v,R=S.R;
  if(!p21Can(S).pass)return'keep';
  let d;
  const no=-P21_K.stick*(1.5-(p.mood??.5)); // 버릇에 안 맞는 카드: 경기마다 고집 세기가 다르다(세면 거의 안 넘기고, 약하면 가끔 넘긴다)
  if(st.how==='big')d=c>=P21_BIG+st.big?2:no;
  else if(st.how==='small')d=c<=P21_BIG-2?2:no;
  else if(st.how==='fox')d=oE>=13?(c<=P21_BIG-2?2:-.8):(c>=P21_BIG?2:-1.2);
  else d=(c-P21_MV)*P21_K.info; // 계산: 넘기면 나도 모르는 카드(평균 4.5)를 받으니, 그보다 큰 카드를 넘긴다
  if(st.how!=='calc'&&oE>=P21_K.soonAt)d+=P21_K.soon; // 상대가 멈추면 못 떠넘기니, 상대가 높아 보이면 지금 쓴다
  if(E+c>21.5)d+=2.5;else if(E+c>=19&&v.sdMe<1)d-=2.5; // 넘칠 카드는 떠넘기고, 19~21을 만드는 카드는 갖는다
  return R()<1/(1+Math.exp(-d/(st.tmp*2)))?'pass':'keep';
}
// 떠넘길 때 하는 말: 의리는 크기를 솔직히, 허풍선은 늘 '크다', 여우는 반반 거짓, 나머지는 크기를 말하지 않음(null)
function p21Tell(p,c,R){
  const big=c>=P21_BIG;
  if(p.type==='loyal')return big?'big':'small';
  if(p.type==='bluff')return'big';
  if(p.type==='fox')return R()<.5?(big?'big':'small'):(big?'small':'big');
  return null;
}
// 멈출 때 하는 말(자기 어림 합 기준): 의리는 솔직히, 짠돌이·겁쟁이는 낮으면 티가 나고, 허풍선은 늘 '높다', 여우는 반반, 나머지는 말 없음
function p21StopTell(S,p){
  const hi=p21View(S,p).E>=18,R=S.R;
  if(p.type==='loyal')return hi?'hi':'lo';
  if(p.type==='safe'||p.type==='coward')return hi||R()<.3?'hi':'lo';
  if(p.type==='bluff')return'hi';
  if(p.type==='fox')return R()<.5?'hi':'lo';
  return null;
}
function p21Bot(S,p){return S.H.draw!=null?p21BotCard(S,p,S.H.draw):p21BotTurn(S,p)}
function p21Rank(S){return shuffle(S.P.slice(),S.R).sort((a,b)=>b.wins-a.wins).map(p=>p.id)}
function p21Sim(R,players){
  const S=p21New(R,players);
  while(!p21Over(S)){p21Deal(S);while(!S.H.res){const p=S.P[S.H.turn],a=p21Bot(S,p);p21Act(S,a)}}
  const score={};for(const p of S.P)score[p.id]=p.wins;const o=p21Rank(S);return{order:o,tie:p21Tie(S,o),score};
}
// 판 기록: 판마다 두 사람의 가진 카드(처음+갖기)·받은 카드(상대가 떠넘김)·엎은 카드(떠넘긴 대가). N(id)=보일 이름
function p21Review(S,N){
  const nm=S.P.map(p=>N(p.id)),vw=t=>[...t].reduce((a,c)=>a+(c>'ÿ'?2:1),0),W=Math.max(...nm.map(vw)),pad=t=>t+' '.repeat(W-vw(t));
  const o=['가진=처음 카드+가져간 카드 · 받은=상대가 떠넘김 · 엎은=떠넘긴 대가'];
  S.hist.forEach((r,k)=>{
    o.push(`${k+1}판 ${nm[0]} ${r.t[0]} : ${nm[1]} ${r.t[1]} → ${r.w?N(r.w)+' 승':'무승부'}`);
    nm.forEach((n,i)=>o.push(`  ${pad(n)} 가진 ${r.own[i].join(' ')}${r.got[i].length?' · 받은 '+r.got[i].join(' '):''}${r.blind[i].length?' · 엎은 '+r.blind[i].join(' '):''}`))});
  return o;
}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const p21Tie=(S,o)=>{const c=(a,b)=>b.wins-a.wins,P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
const EXPORT={p21Tie,p21Review,P21_BIG,P21_MV,p21Tell,p21StopTell,P21_V,P21_CP,P21_PASS,P21_WIN,P21_MAXH,P21_STY,P21_K,p21Sum,p21Sc,p21New,p21Over,p21Deal,p21Can,p21Act,p21End,p21EGot,p21View,p21AfterStop,p21BotTurn,p21BotCard,p21Bot,p21Rank,p21Sim};
// CORE END

// 봇 한마디(15자 안팎): 판 시작, 떠넘길 때(p21Tell 크기 말), 멈출 때(p21StopTell)
const P21_HI={greedy:['이번 판도 내 거야.','21은 내가 만든다.'],safe:['조심조심 갑시다.','욕심은 금물이에요.'],calc:['남은 카드를 세는 중입니다.','확률대로 갑니다.'],
  bluff:['내 패는 벌써 21이야!','오늘 운이 좋은데?'],loyal:['솔직하게 할게요.','넘기면 크기를 말할게요.'],fox:['무엇을 줄지 맞혀 봐.','내 말은 반만 믿어.'],coward:['큰 카드는 무서워요…','저, 일찍 멈출래요…']};
function p21PassLine(p,tell){
  if(tell==='big')return p.type==='loyal'?'큰 카드예요. 미안해요.':p.type==='bluff'?'엄청 큰 거 보낸다!':'이거 꽤 클걸?';
  if(tell==='small')return p.type==='loyal'?'작은 카드예요.':'작은 거야, 진짜로.';
  return{greedy:'이건 네 몫이다!',safe:'이건 넘길게요.',calc:'계산대로 넘깁니다.',coward:'이, 이거 받아 주세요…'}[p.type]||'받으십시오.';
}
function p21StopLine(p,t){
  if(p.type==='loyal')return t==='hi'?'자신 있어요.':'조금 모자라요.';
  if(p.type==='safe')return t==='hi'?'이 정도면 충분해요.':'여기까지만 할게요.';
  if(p.type==='coward')return t==='hi'?'이 정도면 됐어요…':'더는 무서워요…';
  if(p.type==='bluff')return'21 완성! 멈춘다.';
  if(p.type==='fox')return t==='hi'?'충분히 높아.':'음, 애매하네.';
  return p.type==='greedy'?'여기서 멈춘다.':'멈추겠습니다.';
}
const P21_CD=(v,c='')=>`<span class="pass21-cd${c?' '+c:''}">${v}</span>`;

LS.register({
  id:'pass21',title:'떠넘기기 21',cat:'cliff',players:2,range:[2,2],sim:p21Sim,
  desc:'뽑은 카드를 갖거나 상대에게 엎어서 떠넘겨 21에 가깝게. 떠넘기면 나도 한 장을 엎어 받아요.',
  goal:"21에 더 가깝게(3판 먼저)",core:["차례마다 카드를 몰래 보고 \"갖기\"나 \"떠넘기기\"를 골라요.","떠넘기면 상대는 모른 채 받고, 나도 한 장을 엎어 받아요(판에 1번).","둘 다 멈추면 공개해서 21에 가까운 쪽이 이겨요. 넘으면 져요."],
  ref:`<h4>카드 구성</h4><p>1~${P21_V}가 ${P21_CP}장씩, 모두 ${P21_V*P21_CP}장. 판마다 새로 섞어요.</p>
<h4>판 점수</h4><table><tr><td>합 21 이하</td><td>21에 가까운 쪽 승</td></tr><tr><td>한쪽만 21 넘음</td><td>넘은 쪽 패</td></tr><tr><td>둘 다 넘음</td><td>덜 넘은 쪽 승</td></tr><tr><td>같음</td><td>그 판 무승부</td></tr></table>
<ul><li>떠넘기기는 판에 ${P21_PASS}번. 떠넘기면 나도 다음 카드를 엎어 받아요.</li><li>${P21_WIN}판을 먼저 이기면 승리(최대 ${P21_MAXH}판).</li></ul>`,
  rules:`<ol><li>카드는 1~8(다섯 벌). 판마다 각자 1장을 받고 시작해요. 내 카드는 나만 봐요.</li>
<li>내 차례엔 카드를 한 장 몰래 보고 <b>갖기</b> 또는 <b>떠넘기기</b>. 떠넘긴 카드는 상대가 꼭 받아요.</li>
<li>받은 카드는 엎어 둬서 <b>숫자를 몰라요</b>. 판이 끝나면 공개돼요.</li>
<li>떠넘기면 <b>대신 나도</b> 다음 카드 한 장을 엎어서 받아요. 나도 숫자를 몰라요.</li>
<li>떠넘기기는 <b>한 판에 1번</b>. 이미 멈춘 사람에겐 못 떠넘겨요.</li>
<li>뽑는 대신 <b>멈추기</b>. 둘 다 멈추면 공개해서 21에 가까운 쪽이 이겨요. 21을 넘으면 지고, 둘 다 넘으면 덜 넘은 쪽이 이겨요.</li>
<li><b>3판</b>을 먼저 이기면 승리예요(최대 7판).</li></ol>`,
  intro:{kick:'CLIFF 05',slides:[
    {art:`<div class="tcard"><div class="kick">CLIFF 05</div><div class="tt serif">떠넘기기 21</div><div class="ts">CLIFF MATCH · 1:1</div><div class="ln2"></div></div>`,line:'벼랑 끝 다섯 번째 게임을 소개하겠습니다.'},
    {art:`<div class="pass21-fan">${[1,2,3,4,5,6,7,8].map((v,i)=>`<span class="pass21-cd pass21-nw" style="animation-delay:${i*60}ms">${v}</span>`).join('')}</div>`,
     line:'카드는 1부터 8까지 다섯 벌입니다. 21에 가까운 쪽이 이기고, 21을 넘으면 집니다.',memo:'둘 다 넘으면 덜 넘은 쪽이 이깁니다.'},
    {art:`<div class="tlw">${P21_CD(6,'pass21-big')}<div class="tl"><span>갖기</span>또는<span>떠넘기기</span></div></div>`,
     line:'내 차례엔 카드를 한 장 몰래 봅니다. 내가 가질지, 상대에게 떠넘길지 고르십시오.',memo:'떠넘기기는 한 판에 한 번뿐입니다.'},
    {art:`<div class="tlw"><div class="pass21-two">${P21_CD('?','pass21-back pass21-recv pass21-big')}${P21_CD('?','pass21-back pass21-bl pass21-big')}</div><div class="tlb">받은 카드 · 엎은 카드 · 판 끝에 공개</div></div>`,
     line:'떠넘긴 카드는 엎어서 줍니다. 받은 사람은 숫자를 모릅니다.',memo:'대신 떠넘긴 사람도 다음 카드 한 장을 엎어서 받습니다.'},
    {art:`<div class="tlw"><div class="tl"><span>멈추기</span>›<span>더 안 받음</span></div><div class="tlb">둘 다 멈추면 모두 공개</div></div>`,
     line:'더 받고 싶지 않으면 멈추십시오. 멈춘 사람에게는 떠넘길 수 없습니다.',memo:'카드를 뽑는 대신 멈출 수 있습니다.'},
    {art:`<div class="tlw"><div class="castrow">${mono(CAST[0])}<span class="pass21-vs">VS</span>${mono(CAST[4])}</div><div class="kick">1 : 1</div></div>`,line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`
.pass21-sc{display:grid;grid-template-columns:1fr auto 1fr;gap:8px;align-items:center;margin-bottom:8px}
.pass21-pl{display:flex;align-items:center;gap:7px;border:1px solid rgba(255,255,255,.08);border-radius:8px;padding:5px 8px;min-width:0}
.pass21-pl.pass21-mine{border-color:rgba(236,210,154,.4)}
.pass21-pl div{min-width:0;line-height:1.25}.pass21-pl b{display:block;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pass21-pips{display:flex;gap:4px;margin-top:3px}.pass21-pips i{width:9px;height:9px;border-radius:50%;background:rgba(255,255,255,.14)}.pass21-pips i.pass21-on{background:var(--gold2);box-shadow:0 0 8px rgba(236,210,154,.6)}
.pass21-vs{font-size:11px;font-weight:900;color:var(--gold);letter-spacing:.1em}
.pass21-row{border:1px solid rgba(255,255,255,.07);border-radius:8px;padding:6px 8px;margin-bottom:8px;background:rgba(255,255,255,.02)}
.pass21-row.pass21-m{border-color:rgba(236,210,154,.32)}
.pass21-lab{display:flex;align-items:center;gap:5px;font-size:12px;margin-bottom:5px;min-width:0}
.pass21-lab b{flex:none}.pass21-lab span{flex:1;min-width:0;color:var(--mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pass21-lab strong{color:var(--gold2);font-size:14px}
.pass21-lab em{flex:none;font-style:normal;font-size:11px;font-weight:800;border:1px solid var(--line);border-radius:4px;padding:0 5px;line-height:17px;color:var(--gold2)}
.pass21-lab em.pass21-used{opacity:.35}.pass21-lab em.pass21-stp{border-color:rgba(210,43,63,.6);color:#f3c9ce;background:rgba(210,43,63,.12)}
.pass21-cards{display:flex;flex-wrap:wrap;gap:4px;min-height:44px}
.pass21-cd{display:inline-grid;place-items:center;flex:none;width:32px;height:44px;border:1px solid var(--line);border-radius:6px;background:linear-gradient(180deg,#1d1b22,#111116);font-weight:900;font-size:18px;color:var(--gold2);position:relative}
.pass21-back{color:#b9a0f5;background:repeating-linear-gradient(45deg,#17141d,#17141d 4px,#201a28 4px,#201a28 8px)}
.pass21-gave{border-style:dashed;color:#cfc3a8;background:#141318}
.pass21-gave::after,.pass21-recv::after{position:absolute;bottom:-1px;left:0;right:0;font-size:8.5px;font-weight:800;line-height:12px;text-align:center;border-radius:0 0 5px 5px}
.pass21-gave::after{content:"준 카드";color:var(--mu)}
.pass21-recv{border-color:rgba(210,58,72,.6)}.pass21-recv::after{content:"받음";color:#f3c9ce;background:rgba(210,43,63,.35)}
.pass21-two{display:flex;gap:12px}.pass21-bl{border-style:dotted}.pass21-bl::after{position:absolute;bottom:-1px;left:0;right:0;font-size:8.5px;font-weight:800;line-height:12px;text-align:center;border-radius:0 0 5px 5px;content:"엎음";color:var(--mu);background:rgba(255,255,255,.08)}
.pass21-big{width:54px;height:74px;font-size:30px;border-radius:8px}
.pass21-nw{animation:fin .35s backwards}
.pass21-mid{display:flex;align-items:center;gap:10px;margin-bottom:8px;min-height:74px}
.pass21-deck{flex:none;text-align:center}.pass21-deck small{display:block;font-size:11px;color:var(--mu);margin-top:2px;white-space:nowrap}
.pass21-slot{flex:none;width:54px;height:74px;display:grid;place-items:center}
.pass21-empty{width:54px;height:74px;border:1px dashed rgba(255,255,255,.12);border-radius:8px}
.pass21-msg{flex:1;min-width:0;margin:0;font-size:12.5px;line-height:1.45;color:var(--tx)}
.pass21-msg b{color:var(--gold2)}
.pass21-fan{display:grid;grid-template-columns:repeat(4,38px);gap:8px}.pass21-fan .pass21-cd{width:38px;height:52px;font-size:21px}
@media (max-height:700px){.pass21-cd{height:38px;font-size:16px}.pass21-cards{min-height:38px}.pass21-big,.pass21-slot,.pass21-empty{height:62px}.pass21-mid{min-height:62px;margin-bottom:6px}.pass21-row{padding:5px 8px;margin-bottom:6px}.pass21-lab{margin-bottom:4px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    const S=p21New(ctx.R,ctx.players),me=S.P.find(p=>p.me),op=S.P.find(p=>!p.me),mi=S.P.indexOf(me),oi=1-mi;
    const info=id=>ctx.players.find(p=>p.id===id),on=info(op.id),hum=on.type==='human'; // 상대가 사람이면 봇 대사는 뺀다
    ctx.body.innerHTML=`<div class="pass21-sc"></div><div class="pass21-row pass21-o"></div><div class="pass21-mid"></div><div class="pass21-row pass21-m"></div>`;
    ctx.body.appendChild(ctx.talk);
    const q=s=>ctx.body.querySelector(s);
    let open=false,msg='';const seen=new Set(),busts=[0,0];
    // 참고표 창: 이번 판 덱에서 숫자별 남은 장수. 내가 본 카드(내 패·내가 떠넘긴 카드·지금 내가 뽑은 카드)만 뺀다. 공개 뒤엔 모든 카드
    ctx.live(()=>{const H=S.H;if(!H)return'';const c=Array(P21_V+1).fill(P21_CP),hm=H.h[mi],ho=H.h[oi];
      for(const v of open?H.h.flatMap(x=>[...x.own,...x.got,...x.blind]):[...hm.own,...ho.got,...(H.turn===mi&&H.draw!=null?[H.draw]:[])])if(v>0)c[v]--;
      return`<h4>이번 판 남은 카드</h4><table><tr><th>숫자</th><th>남음</th><th>숫자</th><th>남음</th></tr>${[1,2,3,4].map(v=>`<tr><td>${v}</td><td>${c[v]}장</td><td>${v+4}</td><td>${c[v+4]}장</td></tr>`).join('')}</table>
        <p class="mu">${open?'판이 끝나 모든 카드를 뺐어요.':'내 패·내가 떠넘긴 카드·지금 뽑은 카드만 뺐어요. 상대 패와 엎어 받은 카드는 몰라서 남은 쪽에 들어 있어요.'}</p>`});
    const line=async(id,t)=>{ctx.say(id,t);await ctx.wait(900+40*t.length)}; // 다음 줄까지 읽을 시간
    const pick=(a,T)=>a[Math.floor(T()*a.length)];
    // 처음 그리는 카드에만 나타나는 움직임(매번 다시 그려도 깜빡이지 않게)
    const cd=(v,c,key)=>{const nw=!seen.has(key);seen.add(key);return P21_CD(v,(c||'')+(nw?' pass21-nw':''))};
    const badge=h=>(h.stop?'<em class="pass21-stp">멈춤</em>':'')+`<em class="${h.pass?'':'pass21-used'}">떠넘기기 ${h.pass}</em>`;
    const draw=()=>{
      q('.pass21-sc').innerHTML=[me,null,op].map(p=>p?`<div class="pass21-pl${p.me?' pass21-mine':''}">${mono(info(p.id),1)}<div><b>${esc(info(p.id).name)}</b><span class="pass21-pips">${[0,1,2].map(i=>`<i class="${i<p.wins?'pass21-on':''}"></i>`).join('')}</span></div></div>`:'<span class="pass21-vs">VS</span>').join('');
      const H=S.H;if(!H)return;
      const hm=H.h[mi],ho=H.h[oi],t=H.res&&H.res.t;
      q('.pass21-o').innerHTML=`<div class="pass21-lab"><b>${esc(on.name)}</b><span>${open?`합 <strong>${t[oi]}</strong>`:`카드 ${ho.own.length+ho.got.length+ho.blind.length}장`}</span>${badge(ho)}</div><div class="pass21-cards">${
        ho.own.map((v,k)=>open?cd(v,'','o'+k+'r'):cd('','pass21-back','o'+k)).join('')}${ho.got.map((v,k)=>cd(v,'pass21-gave','g'+k)).join('')}${ho.blind.map((v,k)=>open?cd(v,'pass21-bl','ob'+k+'r'):cd('?','pass21-back pass21-bl','ob'+k)).join('')}</div>`;
      q('.pass21-m').innerHTML=`<div class="pass21-lab"><b>내 패</b><span>합 <strong>${open?t[mi]:p21Sum(hm.own)}</strong>${!open&&hm.got.length+hm.blind.length?' + 모르는 카드 ?':''}</span>${badge(hm)}</div><div class="pass21-cards">${
        hm.own.map((v,k)=>cd(v,'','m'+k)).join('')}${hm.got.map((v,k)=>open?cd(v,'pass21-recv','r'+k+'r'):cd('?','pass21-back pass21-recv','r'+k)).join('')}${hm.blind.map((v,k)=>open?cd(v,'pass21-bl','mb'+k+'r'):cd('?','pass21-back pass21-bl','mb'+k)).join('')}</div>`;
      const mine=H.turn===mi;
      q('.pass21-mid').innerHTML=`<div class="pass21-deck">${P21_CD('','pass21-back')}<small>남은 ${H.deck.length}장</small></div><div class="pass21-slot">${
        H.draw!=null?(mine?cd(H.draw,'pass21-big','d'+H.deck.length):cd('?','pass21-back pass21-big','d'+H.deck.length)):'<span class="pass21-empty"></span>'}</div><p class="pass21-msg">${msg}</p>`;
    };
    draw();
    ctx.card({kick:'CLIFF 05',big:'떠넘기기 21',sm:'21에 가깝게 · 3판을 먼저 이기면 승리'});
    await ctx.wait(1900);
    // 판 끝 공개(심판): 자리마다 [가진, 받은, 엎은] 카드를 숫자 글자로. 아는 카드(0 아님)는 같은지 확인하고 모르던 카드를 채운다
    const enc=H=>H.h.flatMap(x=>[x.own,x.got,x.blind].map(a=>a.join('')));
    const reveal=async()=>{const H=S.H,loc=enc(H);
      const v=await ctx.act(null,'r'+(S.hand+1),()=>enc(H),{ok:v=>Array.isArray(v)&&v.length===6&&v.every((x,j)=>typeof x==='string'&&/^[1-8]*$/.test(x)&&x.length===loc[j].length&&[...x].every((d,q)=>loc[j][q]==='0'||loc[j][q]===d))});
      H.h.forEach((x,j)=>{x.own=[...v[3*j]].map(Number);x.got=[...v[3*j+1]].map(Number);x.blind=[...v[3*j+2]].map(Number)})};
    while(!p21Over(S)){
      const H=p21Deal(S,await ctx.hs('dl'+(S.hand+1))),k=S.hand+1;open=false;seen.clear();msg='';
      // 처음 한 장: 그 사람(과 방장)만 안다. 모르는 기기는 0(카드 뒷면)
      for(const j of[0,1])H.h[j].own[0]=await ctx.act(null,'o'+k+'s'+j,()=>H.h[j].own[0],{hide:true,see:S.P[j].id,ok:v=>Number.isInteger(v)&&v>=1&&v<=P21_V})??0;
      ctx.pill(`${k}판 · ${me.wins}:${op.wins}`);draw();
      await line(null,`${k}번째 판입니다. ${jo(H.turn===mi?'당신':on.name,'이','가')} 먼저 합니다.`);
      if(!hum&&(k===1||TK(1,k)()<.35))await line(op.id,pick(P21_HI[op.type]||P21_HI.calc,TK(2,k)));
      while(!H.res){
        const t=H.turn,mine=t===mi,P=S.P[t],n=H.acts.length;
        // 1) 뽑기·멈추기: 그 차례 사람이 정함(온라인이면 그 사람 기기, 봇은 방장 기기)
        const a=await ctx.act(P.id,'a'+k+'n'+n,async()=>{
          if(!mine){await ctx.think(op.id);return p21Bot(S,op)} // 봇은 바로 두지 않고 0.7~2초 생각
          if(ctx.auto){await ctx.wait(150);return p21Bot(S,{...me,type:me.type||'calc'})}
          const v=await ctx.input(res=>{
            msg=H.h[oi].stop?'상대는 멈췄어요. <b>카드 뽑기</b> 또는 <b>멈추기</b>.':'<b>카드 뽑기</b>: 몰래 보고 갖거나 떠넘겨요. <b>멈추기</b>: 더 받지 않아요.';draw();
            ctx.hint('카드를 뽑거나 멈추세요. 멈추면 더는 떠넘겨 받지 않아요.');
            ctx.bar.innerHTML='<button class="btn ghost">멈추기</button><button class="btn">카드 뽑기</button>';
            const[x,y]=ctx.bar.children;x.onclick=()=>res('stop');y.onclick=()=>res('draw');
          });
          ctx.bar.innerHTML='';ctx.hint('');return v},{ok:v=>v==='stop'&&p21Can(S).stop||v==='draw'&&p21Can(S).draw});
        if(a==='stop'){
          if(H.h[1-t].stop)await reveal(); // 이 멈춤으로 판이 끝남 → 모르던 카드 공개
          if(mine){p21Act(S,'stop');msg='';draw();await line(null,'멈추셨습니다. 이제 카드를 받지 않습니다.')}
          else{const tl=p21StopTell(S,op);p21Act(S,'stop');draw();
            if(!hum)await line(op.id,p21StopLine(op,tl));await line(null,`${jo(on.name,'이','가')} 멈췄습니다. 이제 떠넘길 수 없습니다.`)}
          continue;
        }
        // 2) 뽑은 카드: 뽑은 사람(과 방장)만 안다. 모르는 기기는 0
        p21Act(S,'draw');
        H.draw=await ctx.act(null,'d'+k+'n'+n,()=>H.draw,{hide:true,see:P.id,ok:v=>Number.isInteger(v)&&v>=1&&v<=P21_V})??0;
        const c=H.draw,can=p21Can(S).pass;
        if(!mine){msg=`${esc(jo(on.name,'이','가'))} 뽑은 카드를 봐요.`;draw()}
        // 3) 갖기·떠넘기기
        const b=await ctx.act(P.id,'b'+k+'n'+n,async()=>{
          if(!mine){await ctx.wait(800);return p21Bot(S,op)}
          if(ctx.auto){msg=`뽑은 카드 <b>${c}</b>`;draw();await ctx.wait(150);return p21Bot(S,{...me,type:me.type||'calc'})}
          const v=await ctx.input(res=>{
            msg=can?`뽑은 카드는 <b>${c}</b>. 내가 가질까요, 떠넘길까요?`:`뽑은 카드는 <b>${c}</b>. 떠넘길 수 없어 가져야 해요.`;draw();
            ctx.hint(can?'떠넘기면 상대는 숫자를 모르고, 나는 다음 카드를 엎어서 받아요.':'떠넘길 수 없어요. 카드를 가지세요.');
            ctx.bar.innerHTML=`<button class="btn ghost"${can?'':' disabled'}>${can?'떠넘기기':'떠넘기기 못 함'}</button><button class="btn">갖기</button>`;
            const[x,y]=ctx.bar.children;x.onclick=()=>{if(p21Can(S).pass)res('pass')};y.onclick=()=>res('keep');
          });
          ctx.bar.innerHTML='';ctx.hint('');return v},{ok:v=>v==='keep'||v==='pass'&&p21Can(S).pass});
        const tell=!mine&&b==='pass'?p21Tell(op,c,S.R):null,hb=H.h[t],nb=hb.blind.length;
        // shortcut: 덱이 떨어져 갖기·떠넘기기로 판이 끝나면(40장이라 사실상 없음) 모르던 카드를 공개하지 못한 채 셈한다
        p21Act(S,b);msg='';
        if(hb.blind.length>nb)hb.blind[nb]=await ctx.act(null,'x'+k+'n'+n,()=>hb.blind[nb],{hide:true,ok:v=>Number.isInteger(v)&&v>=1&&v<=P21_V})??0; // 엎어 받은 카드: 아무도 모름(방장만)
        draw();
        if(mine){if(b==='pass')await line(null,'엎어서 떠넘겼습니다. 대신 덱 맨 위 카드를 엎어서 받습니다.');else await ctx.wait(500)}
        else if(b==='pass'){if(!hum)await line(op.id,p21PassLine(op,tell));await line(null,`${jo(on.name,'이','가')} 카드 한 장을 당신에게 떠넘기고, 덱 맨 위 카드를 엎어서 받았습니다.`)}
        else await line(null,`${jo(on.name,'이','가')} 카드를 가졌습니다.`);
      }
      // 공개
      const r=H.res,tm=r.t[mi],to=r.t[oi],win=r.w===me.id;
      r.t.forEach((x,i)=>{if(x>21)busts[i]++});
      open=true;ctx.turn(null,'공개');await ctx.wait(400);draw();
      ctx.flash(r.w?(win?'승리':'패배'):'무승부',r.w?(win?'good':'bad'):'',`${tm} 대 ${to}`);
      const unk=[...H.h[mi].got,...H.h[mi].blind];
      await line(null,`공개합니다. 당신 ${tm}, ${on.name} ${to}.`+(unk.length?` 당신이 모르던 카드는 ${unk.join('·')}입니다.`:''));
      ctx.pill(`${k}판 · ${me.wins}:${op.wins}`);
      await line(null,!r.w?(tm===to?'같은 수입니다. 이 판은 무승부입니다.':'비겼습니다.'):
        (tm>21&&to>21?`둘 다 넘었습니다. 덜 넘은 ${win?'당신':on.name}의 승리입니다.`:
         (win?to:tm)>21?`${jo(win?on.name:'당신','이','가')} 21을 넘었습니다. ${win?'당신':on.name}의 승리입니다.`:`${win?'당신':on.name}의 승리입니다.`));
      if(ctx.auto)await ctx.wait(150);
      else if(!p21Over(S))await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">다음 판</button>';ctx.bar.firstChild.onclick=()=>res()});
      ctx.bar.innerHTML='';
    }
    // 순위: 같은 승수면 무작위라 1위 자리를 심판 값으로(두 기기가 같게)
    const w0=await ctx.act(null,'rk',()=>{const top=p21Rank(S)[0];return S.P.findIndex(p=>p.id===top)},{ok:v=>(v===0||v===1)&&S.P[v].wins>=S.P[1-v].wins});
    const order=[S.P[w0].id,S.P[1-w0].id],score={};for(const p of S.P)score[p.id]=p.wins;
    const draw2=me.wins===op.wins,win=!draw2&&me.wins>op.wins;
    ctx.turn(null,draw2?'무승부':`${win?info(me.id).name:on.name} 승리`);
    ctx.flash(draw2?'무승부':win?'최종 승리':'최종 패배',draw2?'':win?'good':'bad',`이긴 판 ${me.wins} 대 ${op.wins}`);
    await ctx.wait(1600);
    if(!ctx.auto)await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()});
    ctx.bar.innerHTML='';
    ctx.done({order,tie:p21Tie(S,order),score,unit:'판',draw:draw2,mine:[['이긴 판',me.wins+'판'],['진 판',op.wins+'판'],['21 넘은 판',busts[mi]+'판']],note:`${jo(on.name,'이','가')} 21을 넘은 판: ${busts[oi]}번`,review:p21Review(S,id=>id===me.id?'나':on.name)});
  }
});
})();

;// ── games/rps.js
(()=>{
// CORE START — 선언 가위바위보 규칙(화면과 상관없음, sim/rps.test.js가 이 구간을 읽는다)
// 손: 0 바위, 1 보, 2 가위. (x+1)%3 이 x를 이긴다
const RP_N=['바위','보','가위'],RP_GOAL=5,RP_MAX=15;
const rpBeat=x=>(x+1)%3,rpWin=(a,b)=>a===rpBeat(b),rpOk=x=>Number.isInteger(x)&&x>=0&&x<3;
function rpNew(R,players){
  if(players.length!==2)throw new Error('선언 가위바위보는 2명');
  return{R,round:0,cur:null,over:false,hist:[],P:players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,score:0,win:0,hon:0,lie:0,m:[R(),R(),R()]}))};
}
// ① 선언: a=P[0], b=P[1]이 말한 손(동시에 공개)
function rpDeclare(S,a,b){
  if(S.over||S.cur)throw new Error('지금은 선언할 때가 아님');
  if(!rpOk(a)||!rpOk(b))throw new Error('없는 손');
  S.cur={d:[a,b]};
}
// ② 내기: 말한 대로 이기면 2점, 다른 손으로 이기면 1점, 비기거나 지면 0점
function rpPlay(S,a,b){
  if(!S.cur)throw new Error('선언 먼저');
  if(!rpOk(a)||!rpOk(b))throw new Error('없는 손');
  const d=S.cur.d,p=[a,b],w=rpWin(a,b)?0:rpWin(b,a)?1:-1;let pts=0;
  for(let i=0;i<2;i++)if(p[i]!==d[i])S.P[i].lie++;
  if(w>=0){const P=S.P[w];pts=p[w]===d[w]?2:1;P.score+=pts;P.win++;if(pts===2)P.hon++}
  const r={round:S.round+1,d,p,w,pts};
  S.hist.push(r);S.round++;S.cur=null;
  S.over=S.P.some(x=>x.score>=RP_GOAL)||S.round>=RP_MAX;
  return r;
}
// 봇 성격: hon=말한 대로 내는 쪽으로 기울기, t=무작위 정도, loss=지는 걸 싫어하는 정도, rd=상대 버릇을 읽는 정도(나머지는 반반으로 봄)
const RP_STY={greedy:{hon:.55,t:.45,loss:.85,rd:.7},safe:{hon:0,t:.5,loss:1.4,rd:.8},calc:{hon:0,t:.3,loss:1,rd:1},bluff:{hon:-.6,t:.55,loss:.9,rd:.6},
  loyal:{hon:.9,t:.5,loss:1,rd:.8},fox:{hon:-.25,t:.3,loss:1,rd:1},coward:{hon:.15,t:.6,loss:1.7,rd:.6}};
const RP_K={hit:.8,rnd:.3,honP:.2,mood:.8,loy:.3,low:0};// 버릇이 맞을 확률·처음엔 '그때그때'로 볼 확률·처음엔 '말한 대로'로 볼 확률·경기마다 성향 세기 흔들기 폭·말한 손이 읽힐 때마다 덜어 내는 정직·그 바닥
// 상대 버릇 후보(e=상대 선언, d=내 선언, L=상대 지난 손, M=내 지난 손): 상대 선언 +0·+1·+2, 내 선언 +0·+1·+2, 지난 손 그대로·돌려 내기·거꾸로, 내 지난 손 따라·이기기
const RP_EX={o0:e=>e,o1:e=>(e+1)%3,o2:e=>(e+2)%3,m0:(e,d)=>d,m1:(e,d)=>(d+1)%3,m2:(e,d)=>(d+2)%3,
  rep:(e,d,L)=>L,cyc:(e,d,L)=>L==null?null:(L+1)%3,cyb:(e,d,L)=>L==null?null:(L+2)%3,cpy:(e,d,L,M)=>M,bml:(e,d,L,M)=>M==null?null:(M+1)%3};
// i번 사람이 보는 상대 버릇 무게(공개된 선언·지난 손만 씀) → 이번 손 확률
const rpOne=(x,y)=>x==null?1/3:x===y?RP_K.hit:(1-RP_K.hit)/2;
function rpPost(S,i){
  const j=1-i,ks=Object.keys(RP_EX),lw={rnd:Math.log(RP_K.rnd)};
  for(const k of ks)lw[k]=Math.log(k==='o0'?RP_K.honP:(1-RP_K.honP-RP_K.rnd)/(ks.length-1));
  S.hist.forEach((h,n)=>{const pv=S.hist[n-1],L=pv?pv.p[j]:null,M=pv?pv.p[i]:null;
    for(const k of ks)lw[k]+=Math.log(rpOne(RP_EX[k](h.d[j],h.d[i],L,M),h.p[j]));lw.rnd+=Math.log(1/3)});
  const mx=Math.max(...Object.values(lw)),w={};let z=0;for(const k in lw){w[k]=Math.exp(lw[k]-mx);z+=w[k]}for(const k in w)w[k]/=z;
  return w;
}
function rpGuess(S,i,d,e,w=rpPost(S,i)){
  const last=S.hist[S.hist.length-1],L=last?last.p[1-i]:null,M=last?last.p[i]:null,out=[0,0,0];
  for(const k in w){const x=k==='rnd'?null:RP_EX[k](e,d,L,M);for(let y=0;y<3;y++)out[y]+=w[k]*rpOne(x,y)}
  return out;
}
// 손마다 값: 이기면 얻는 점수 − 지면 내주는 점수(목표까지 남은 점수로 자르고, 끝내는 한 방은 +1)
function rpVal(S,i,d,e,P,st){
  const nm=RP_GOAL-S.P[i].score,no=RP_GOAL-S.P[1-i].score,g=(k,n)=>Math.min(k,n)+(k>=n?1:0);
  return[0,1,2].map(x=>{let v=0;for(let y=0;y<3;y++){if(rpWin(x,y))v+=P[y]*g(x===d?2:1,nm);else if(rpWin(y,x))v-=P[y]*st.loss*g(y===e?2:1,no)}return v+(x===d?st.hon:0)});
}
const rpSoft=(v,t,R)=>{const m=Math.max(...v);return pickW(v.map(x=>Math.exp((x-m)/t)),R)};
// 봇 성향은 경기마다 세기가 조금씩 다르다(m: 경기 시작 때 정한 0~1). 나(사람)는 흔들지 않는다
const rpIdx=(S,p)=>S.P.findIndex(x=>x.id===p.id),rpSt=p=>{const s=RP_STY[p.type]||RP_STY.calc,m=p.m,k=RP_K.mood;
  return p.me||!m?s:{...s,hon:s.hon*(1+k*(m[0]-.5)),t:s.t*(1+k/2*(m[1]-.5)),loss:s.loss*(1+k/2*(m[2]-.5))}};
const rpG=(S,i,d,e,st,w)=>{const r=st.rd??1;return rpGuess(S,i,d,e,w).map(x=>r*x+(1-r)/3)};
function rpBotPlay(S,p){const i=rpIdx(S,p),d=S.cur.d[i],e=S.cur.d[1-i];let st=rpSt(p);
  // 말한 대로 내는 편인 봇(의리·욕심·겁쟁이): 상대가 내 말한 손을 노려 낸 적이 쌓일수록 가끔 말과 다르게 낸다(공개된 지난 손만 본다)
  if(st.hon>0){const n=S.hist.filter(h=>h.p[1-i]===rpBeat(h.d[i])).length;st={...st,hon:Math.max(RP_K.low,st.hon-RP_K.loy*n)}}
  return rpSoft(rpVal(S,i,d,e,rpG(S,i,d,e,st),st),st.t,S.R)}
// 선언: 상대가 그동안 말한 손 비율로 상대 선언을 어림하고, 그 뒤 가장 좋은 손의 값이 큰 선언 쪽으로
function rpBotDecl(S,p){
  const i=rpIdx(S,p),st=rpSt(p),w=rpPost(S,i),c=[1,1,1];for(const h of S.hist)c[h.d[1-i]]++;const z=c[0]+c[1]+c[2];
  return rpSoft([0,1,2].map(d=>[0,1,2].reduce((a,e)=>a+c[e]/z*Math.max(...rpVal(S,i,d,e,rpG(S,i,d,e,st,w),st)),0)),st.t,S.R);
}
function rpRank(S){return shuffle(S.P.slice(),S.R).sort((a,b)=>b.score-a.score).map(p=>p.id)}
const rpDraw=S=>S.P[0].score===S.P[1].score;
function rpSim(R,players){const S=rpNew(R,players);while(!S.over){rpDeclare(S,rpBotDecl(S,S.P[0]),rpBotDecl(S,S.P[1]));rpPlay(S,rpBotPlay(S,S.P[0]),rpBotPlay(S,S.P[1]))}
  const score={};for(const p of S.P)score[p.id]=p.score;const o=rpRank(S);return{order:o,tie:rpTie(S,o),score}}
// 판 기록(12-08): 판마다 선언과 실제로 낸 손(거짓말은 ✗), 이긴 사람·점수. 숨은 것이 없어 한 줄씩 요약. nm(id)=부를 이름
function rpReview(S,nm){
  const [a,b]=S.P,h=(i,x)=>RP_N[x.p[i]]+(x.p[i]!==x.d[i]?'✗':'');
  return[`말한 손(✗=말과 다르게 냄) · ${nm(a.id)} 대 ${nm(b.id)}`,...S.hist.map(x=>`${x.round}판 말 ${RP_N[x.d[0]]}·${RP_N[x.d[1]]} → 냄 ${h(0,x)}·${h(1,x)} · ${x.w<0?'비김':nm(S.P[x.w].id)+' +'+x.pts}`)].slice(0,40);
}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const rpTie=(S,o)=>{const c=(a,b)=>b.score-a.score,P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
const EXPORT={rpTie,RP_N,rpReview,RP_GOAL,RP_MAX,RP_STY,RP_K,rpBeat,rpWin,rpNew,rpDeclare,rpPlay,rpPost,rpGuess,rpVal,rpSoft,rpBotPlay,rpBotDecl,rpRank,rpDraw,rpSim};
// CORE END

// 손 그림(금색 선): 바위·보·가위
const HAND=['<path d="M6 12a3 3 0 0 1 3-3h7a3 3 0 0 1 3 3v2.5a5.5 5.5 0 0 1-5.5 5.5h-2A5.5 5.5 0 0 1 6 14.5z"/><path d="M9 9V7.5a1.5 1.5 0 0 1 3 0V9M12 9V7a1.5 1.5 0 0 1 3 0v2M15 9V8a1.5 1.5 0 0 1 3 0v3M6 13.5h5"/>',
  '<path d="M8 13V6a1.5 1.5 0 0 1 3 0v5M11 11V4.5a1.5 1.5 0 0 1 3 0V11M14 11V5.5a1.5 1.5 0 0 1 3 0V14a6 6 0 0 1-6 6h-.5A5.5 5.5 0 0 1 5 14.5V11a1.5 1.5 0 0 1 3 0v2"/>',
  '<circle cx="7.5" cy="17" r="3"/><circle cx="16.5" cy="17" r="3"/><path d="M9.3 14.6 15.5 3.5M14.7 14.6 8.5 3.5"/>'];
const ICON=x=>`<svg class="rps-ic" viewBox="0 0 24 24" aria-hidden="true">${HAND[x]}</svg>`;
// 선언할 때 봇 한마디(성격이 드러남: 의리는 정말 말한 대로 내는 편, 허풍선은 '진짜'라며 자주 속임)
const LINES={greedy:['2점짜리로 간다.','이번 판도 내 거야.'],safe:['1점이라도 챙길게요.','무리는 안 합니다.'],calc:['버릇을 보고 있습니다.','고르게 섞겠습니다.'],
  bluff:['이번엔 진짜야!','말한 대로 낸다니까?'],loyal:['말한 대로 낼게요.','저는 거짓말 안 해요.'],fox:['믿을지는 네 몫이야.','바꿀까, 말까.'],coward:['저, 이거 낼게요…','지는 건 싫어요…']};
const WIN={greedy:'역시 내가 가져간다.',safe:'조금씩 챙깁니다.',calc:'읽은 대로입니다.',bluff:'믿었지? 하하.',loyal:'말한 대로 이겼어요.',fox:'속았지?',coward:'어, 이겼네요…'};

LS.register({
  id:'rps',title:'선언 가위바위보',cat:'cliff',players:2,range:[2,2],sim:rpSim,
  desc:'낼 손을 먼저 말하고 몰래 내요. 말한 대로 이기면 2점, 거짓으로 이기면 1점.',
  goal:`먼저 ${RP_GOAL}점 모으기`,core:["먼저 낼 손을 말해요. 거짓말도 돼요.","그다음 진짜 낼 손을 몰래 골라 함께 공개해요.","말한 대로 이기면 2점, 다른 손으로 이기면 1점."],
  rules:`<ol><li>매 판 먼저 <b>낼 손을 말해요</b>. 둘이 몰래 골라 함께 공개해요. 거짓말이어도 돼요.</li>
<li>그다음 <b>실제로 낼 손</b>을 몰래 골라 함께 공개해요.</li>
<li>말한 손 그대로 내서 이기면 <b>2점</b>, 다른 손으로 이기면 <b>1점</b>이에요.</li>
<li>비기거나 지면 점수가 없어요.</li>
<li><b>${RP_GOAL}점</b>을 먼저 모으면 승리예요. ${RP_MAX}판이 끝나면 점수가 많은 쪽이 이기고, 같으면 무승부예요.</li></ol>`,
  intro:{kick:'CLIFF 06',slides:[
    {art:`<div class="tcard"><div class="kick">CLIFF 06</div><div class="tt serif">선언 가위바위보</div><div class="ts">CLIFF MATCH · 1:1</div><div class="ln2"></div></div>`,line:'벼랑 끝 여섯 번째 게임을 소개하겠습니다.'},
    {art:`<div class="mcs rps-mcs">${[0,1,2].map((x,i)=>`<div class="mc" style="animation-delay:${i*90}ms">${ICON(x)}<i>${RP_N[x]}</i></div>`).join('')}</div>`,
     line:'가위바위보입니다. 다만 내기 전에, 낼 손을 먼저 말합니다.',memo:'두 분이 동시에 고르고, 함께 공개합니다.'},
    {art:`<div class="annv"><div class="bub">${mono(CAST.find(p=>p.id==='loyal'))}<b>케이</b>바위 낼게요.</div><div class="tl"><span>말한 손 바위</span>›<span>낸 손 ?</span></div></div>`,
     line:'말은 거짓이어도 됩니다. 실제로 낼 손은 다시 몰래 고릅니다.',memo:'낸 손도 동시에 공개합니다.'},
    {art:`<div class="tlw"><div class="tl"><span>말한 대로 이김</span>→<span>2점</span></div><div class="tl"><span>다른 손으로 이김</span>→<span>1점</span></div><div class="tlb">비기거나 지면 0점</div></div>`,
     line:'말한 손 그대로 내서 이기면 2점, 다른 손으로 이기면 1점입니다.',memo:'정직하면 크게, 속이면 작게 얻습니다.'},
    {art:`<div class="tlw"><div class="tl"><span>${RP_GOAL}점</span>›<span>승리</span></div><div class="tlb">${RP_MAX}판이 끝나면 점수가 많은 쪽</div></div>`,
     line:`먼저 ${RP_GOAL}점을 모은 사람이 이깁니다.`,memo:'상대가 말한 대로 내는지, 거짓말을 하는지 기록을 보고 읽으십시오.'},
    {art:`<div class="tlw"><div class="castrow">${mono(CAST[0])}<span class="rps-vs">VS</span>${mono(CAST.find(p=>p.id==='fox'))}</div><div class="kick">1 : 1</div></div>`,line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.rps-ic{fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.rps-sc{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:8px;align-items:center;margin-bottom:8px}
.rps-pl{display:flex;align-items:center;gap:7px;border:1px solid rgba(255,255,255,.08);border-radius:6px;padding:5px 8px;min-width:0}
.rps-pl.rps-me{border-color:rgba(236,210,154,.4)}
.rps-pl div{min-width:0;line-height:1.25}.rps-pl b{display:block;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rps-pl span{font-size:11px;color:var(--mu)}.rps-pl em{font-style:normal;font-size:20px;font-weight:900;color:var(--gold2);margin-left:auto}
.rps-vs{text-align:center;font-size:11px;font-weight:900;color:var(--gold);letter-spacing:.1em;line-height:1.3}.rps-vs small{display:block;font-size:11px;color:var(--mu);letter-spacing:0;font-weight:700}
.rps-ar{border:1px solid var(--line);border-radius:6px;padding:8px;margin-bottom:8px;background:linear-gradient(180deg,#141318,#0c0c10)}
.rps-gd{font-size:12.5px;font-weight:800;color:var(--gold2);margin-bottom:7px;text-align:center;line-height:1.35}/* 크기를 안 정해 기본 small(10.4px)이 됐음 → 11px */.rps-gd small{font-size:11px;font-weight:700;color:var(--mu);margin-left:4px}
.rps-gr{display:grid;grid-template-columns:40px minmax(0,1fr) minmax(0,1fr);gap:7px 6px;align-items:center}
.rps-gr>b{font-size:11.5px;text-align:center;color:var(--mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rps-lb{font-size:11px;color:var(--mu);line-height:1.2}
.rps-sl{position:relative;height:50px;border:1px solid rgba(255,255,255,.1);border-radius:6px;display:flex;align-items:center;justify-content:center;gap:6px;color:var(--gold2);background:#121217;transition:opacity .3s,box-shadow .3s}
.rps-sl .rps-ic{width:24px;height:24px}.rps-sl b{font-size:14px}
.rps-sl.rps-q{color:#5d584f;font-size:18px;font-weight:900;border-style:dashed}
.rps-sl i{position:absolute;top:-7px;right:4px;font-style:normal;font-size:11px;font-weight:800;border-radius:4px;padding:0 5px;line-height:14px;background:var(--gold2);color:#1a140a}
.rps-sl.rps-lie i{background:var(--crim);color:#fff}
.rps-sl.rps-w{border-color:var(--grn);box-shadow:0 0 14px -4px var(--grn)}
.rps-sl.rps-l{opacity:.45}
.rps-hs{font-size:11.5px;color:var(--mu);margin-bottom:8px}
.rps-hs>div:first-child{display:flex;justify-content:space-between;gap:6px;white-space:nowrap}.rps-hs small{font-size:11px}
.rps-cells{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:3px;margin-top:4px}
.rps-hc{display:flex;justify-content:center;align-items:center;gap:1px;height:24px;border:1px solid rgba(255,255,255,.08);border-radius:4px;color:var(--gold2);font-size:11px}
.rps-hc .rps-ic{width:13px;height:13px;flex:none}
.rps-hc.rps-hl{border-color:rgba(210,58,72,.6);color:#f3c9ce}
.bar .btn.rps-hb{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;min-width:0;padding:6px 3px;font-size:14px;min-height:58px}
.rps-hb .rps-ic{width:22px;height:22px}.rps-hb small{font-size:11px;font-weight:700;opacity:.85;white-space:nowrap}
.rps-mcs{grid-template-columns:repeat(3,minmax(0,72px))}.rps-mcs .rps-ic{width:34px;height:34px;display:block;margin:0 auto;color:var(--gold2)}.rps-mcs i{color:var(--gold2)}
.bub .mono{width:26px;height:26px;font-size:12px}
@media (max-height:700px){.rps-sl{height:42px}.bar .btn.rps-hb{min-height:50px;padding:4px 3px}.rps-ar{padding:6px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    const S=rpNew(ctx.R,ctx.players),mi=S.P.findIndex(p=>p.me),me=S.P[mi],op=S.P[1-mi],I=id=>ctx.players.find(p=>p.id===id),M=I(me.id),O=I(op.id);
    const two=(a,b)=>mi===0?[a,b]:[b,a];
    ctx.body.innerHTML='<div class="rps-sc"></div><div class="rps-ar"><div class="rps-gd"></div><div class="rps-gr"></div></div><div class="rps-hs"></div>';
    ctx.body.appendChild(ctx.talk);
    const q=s=>ctx.body.querySelector(s);
    let myD=null,myP=null,opD=null,opP=null,res=null; // 이번 판 화면 상태
    const drawSc=()=>{q('.rps-sc').innerHTML=[me,null,op].map(p=>p?`<div class="rps-pl${p.me?' rps-me':''}">${mono(p.me?M:O,1)}<div><b>${esc((p.me?M:O).name)}</b><span>${p.win}승 · 거짓 ${p.lie}</span></div><em>${p.score}</em></div>`:`<div class="rps-vs">VS<small>${RP_GOAL}점 먼저</small></div>`).join('')};
    const slot=(x,cls,tag)=>x==null?'<div class="rps-sl rps-q">?</div>':`<div class="rps-sl ${cls}">${ICON(x)}<b>${RP_N[x]}</b>${tag?`<i>${tag}</i>`:''}</div>`;
    const played=(p,d,i)=>slot(p,(res&&res.w>=0?res.w===i?'rps-w ':'rps-l ':'')+(p===d?'rps-hon':'rps-lie'),p==null?'':p===d?'말대로':'거짓');
    const drawAr=g=>{if(g!=null)q('.rps-gd').innerHTML=g;
      q('.rps-gr').innerHTML=`<span></span><b>${esc(M.name)}</b><b>${esc(O.name)}</b><span class="rps-lb">말한 손</span>${slot(myD,'')}${slot(opD,'')}<span class="rps-lb">낸 손</span>${played(myP,myD,mi)}${played(opP,opD,1-mi)}`};
    const drawHs=()=>{const hs=S.hist.slice(-6);
      q('.rps-hs').innerHTML=`<div><span>${esc(O.name)}의 지난 판 <small>말한 손›낸 손</small></span><span>말대로 ${S.round-op.lie} · 거짓 ${op.lie}</span></div><div class="rps-cells">${
        Array.from({length:6},(x,k)=>{const h=hs[k];if(!h)return'<div class="rps-hc">·</div>';const d=h.d[1-mi],p=h.p[1-mi];return`<div class="rps-hc${p!==d?' rps-hl':''}">${ICON(d)}›${ICON(p)}</div>`}).join('')}</div>`};
    const pickHand=ph=>ctx.input(done=>{
      ctx.hint(ph?'낼 손을 고르세요. 말한 대로 이기면 2점, 거짓으로 이기면 1점이에요.':'말할 손을 고르세요. 거짓말이어도 돼요.');
      ctx.bar.innerHTML=[0,1,2].map(x=>{const h=ph&&x===myD;return`<button class="btn rps-hb${h?'':' ghost'}" data-h="${x}" aria-label="${RP_N[x]} ${ph?'내기':'말하기'}">${ICON(x)}<b>${RP_N[x]}</b><small>${!ph?'이 손을 말하기':h?'말한 대로 · 2점':'거짓 · 1점'}</small></button>`}).join('');
      ctx.bar.onclick=e=>{const t=e.target.closest('button');if(!t)return;const x=+t.dataset.h;if(rpOk(x)){ctx.bar.onclick=null;done(x)}};
    });
    // 온라인(docs/online-practice.md): 두 사람이 몰래 고르는 손은 ctx.act(…,{secret:true}). 내 것(me)을 먼저 기다린 뒤 상대 것
    const OK={ok:rpOk,secret:true},mine=(key,f)=>ctx.act(me.id,key,f,OK);
    const waitOp=async(key,f)=>{ctx.hint('');ctx.bar.innerHTML=`<button class="btn" disabled>${esc(jo(O.name,'이','가'))} 고르는 중…</button>`;
      ctx.picked(me.id);const v=await ctx.act(op.id,key,async()=>{await ctx.think(op.id,700+ctx.R()*900);return f()},OK);ctx.picked(op.id);return v}; // 상대도 바로 내지 않고 잠깐 고민한 뒤 함께 공개
    drawSc();drawAr('');drawHs();
    ctx.card({kick:'CLIFF 06',big:'선언 가위바위보',sm:`${RP_GOAL}점 먼저 · 말한 대로 이기면 2점`});
    await ctx.wait(1900);
    while(!S.over){
      const k=S.round+1;myD=myP=opD=opP=res=null;
      ctx.pill(`${k}판 · ${RP_GOAL}점 먼저`);ctx.picked(null);
      drawAr('① 말할 손을 고르세요<small>거짓말도 돼요</small>');
      ctx.say(null,k===1?'첫 판입니다. 낼 손을 먼저 말하십시오.':`${k}번째 판입니다. 말할 손을 고르십시오.`);
      myD=await mine('d'+k,async()=>ctx.auto?(await ctx.wait(150),rpBotDecl(S,{...me,type:me.type||'calc'})):pickHand(0));
      drawAr();opD=await waitOp('d'+k,()=>rpBotDecl(S,op));
      rpDeclare(S,...two(myD,opD));ctx.bar.innerHTML='';
      drawAr('② 낼 손을 고르세요<small>말한 대로 이기면 2점</small>');ctx.picked(null);
      const dl=`선언 공개. 당신은 ${RP_N[myD]}, ${jo(O.name,'은','는')} ${RP_N[opD]}입니다.`;ctx.say(null,dl);
      if(op.type!=='human'&&TK(1,k)()<.6){await ctx.wait(900+40*dl.length);const L=LINES[op.type]||LINES.calc;ctx.say(op.id,L[Math.floor(TK(2,k)()*L.length)])}
      myP=await mine('p'+k,async()=>ctx.auto?(await ctx.wait(150),rpBotPlay(S,{...me,type:me.type||'calc'})):pickHand(1));
      drawAr();opP=await waitOp('p'+k,()=>rpBotPlay(S,op));
      res=rpPlay(S,...two(myP,opP));ctx.bar.innerHTML='';
      drawAr(S.over?'경기 끝':'공개');drawSc();drawHs();
      await ctx.wait(300);
      const won=res.w===mi,lost=res.w>=0&&!won;
      ctx.flash(won?'승리':lost?'패배':'비김',won?'good':lost?'bad':'',won?(res.pts===2?'말한 대로 2점':'거짓말로 1점'):lost?`상대 ${res.pts}점`:'점수 없음');
      ctx.say(null,won?`당신의 승리. ${res.pts===2?'말한 대로 이겨 2점':'말과 다른 손이라 1점'}입니다.`:lost?`${O.name}의 승리. ${res.pts===2?'말한 대로라 2점':'거짓말이라 1점'}입니다.`:'비겼습니다. 점수는 없습니다.');
      if(lost&&op.type!=='human'&&TK(3,k)()<.4){await ctx.wait(1500);ctx.say(op.id,WIN[op.type]||'…')}
      if(ctx.auto)await ctx.wait(120);
      else if(!S.over)await ctx.input(done=>{ctx.bar.innerHTML='<button class="btn">다음 판</button>';ctx.bar.firstChild.onclick=()=>done()});
      ctx.bar.innerHTML='';
    }
    const order=rpRank(S),score={};for(const p of S.P)score[p.id]=p.score;
    const draw=rpDraw(S),win=!draw&&order[0]===me.id;
    await ctx.wait(1900); // 마지막 판 알림(1.5초)과 대사를 읽은 뒤 최종 결과
    ctx.turn(null,draw?'무승부':`${win?M.name:O.name} 승리`);
    ctx.flash(draw?'무승부':win?'최종 승리':'최종 패배',draw?'':win?'good':'bad',`${me.score} 대 ${op.score}`);
    await ctx.wait(1600);
    if(!ctx.auto)await ctx.input(done=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>done()});
    ctx.bar.innerHTML='';
    ctx.done({order,tie:rpTie(S,order),score,unit:'점',draw,mine:[['점수',me.score],['말한 대로 이김',me.hon+'번'],['거짓말',me.lie+'번'],['상대 점수',op.score]],
      note:`${S.round}판 · ${jo(O.name,'은','는')} 말한 대로 ${S.round-op.lie}번, 거짓 ${op.lie}번`,review:rpReview(S,id=>id==='me'?'나':I(id).name)});
  }
});
})();

;// ── games/bomb.js
(()=>{
// CORE START — 폭탄 상자 규칙(화면과 상관없음, sim/bomb.test.js가 이 구간을 읽는다)
// 한 세트: 숨기는 사람이 상자 9개 중 하나에 폭탄을 넣고 줄 힌트(참·거짓 자유)를 준다 → 여는 사람이 하나씩 열다 멈춰 챙긴다
const BX_SETS=6,BX_VALS=[1,1,2,2,3,3,4,4,5],BX_BONUS=2;
const BX_LINES=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8]];
const BX_LN=['첫째 가로줄','둘째 가로줄','셋째 가로줄','첫째 세로줄','둘째 세로줄','셋째 세로줄'];
const BX_AVG=BX_VALS.reduce((a,b)=>a+b,0)/9;
function bxNew(R,players){
  if(players.length!==2)throw new Error('폭탄 상자는 2명');
  return{R,set:0,hist:[],first:R()<.5?0:1,
    P:players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,chips:0,booms:0,got:0,m:[R(),R(),R(),R()]}))};
}
// 이번 세트: 짝수 세트는 first가 숨긴다
function bxDeal(S){
  if(S.set>=BX_SETS)throw new Error('이미 끝남');
  const h=S.P[(S.first+S.set)%2],o=S.P.find(p=>p!==h);
  return{hider:h,opener:o,vals:shuffle(BX_VALS.slice(),S.R),bomb:null,hint:null,open:[],bank:0,res:null};
}
const bxOk=(x,n)=>Number.isInteger(x)&&x>=0&&x<n;
function bxHide(S,M,bomb,hint){
  if(M.bomb!=null||M.res)throw new Error('이미 숨김');
  if(!bxOk(bomb,9)||!bxOk(hint,6))throw new Error('잘못된 숨기기 '+bomb+' '+hint);
  M.bomb=bomb;M.hint=hint;M.truth=BX_LINES[hint].includes(bomb);
}
// 상자 하나 열기: 폭탄이면 끝(이번 세트 칩 0), 안전한 상자를 다 열어도 끝
function bxOpen(S,M,i){
  if(M.bomb==null||M.res)throw new Error('열 수 없음');
  if(!bxOk(i,9)||M.open.includes(i))throw new Error('잘못된 상자 '+i);
  M.open.push(i);
  if(i===M.bomb)return bxEnd(S,M,'boom');
  M.bank+=M.vals[i];
  if(M.open.length===8)return bxEnd(S,M,'all');
  return null;
}
function bxStop(S,M){if(M.bomb==null||M.res)throw new Error('멈출 수 없음');return bxEnd(S,M,'stop')}
function bxEnd(S,M,kind){
  const gain=kind==='boom'?0:M.bank,bonus=M.truth?BX_BONUS:0;
  M.opener.chips+=gain;M.opener.got+=gain;M.hider.chips+=bonus;if(kind==='boom')M.opener.booms++;
  M.res={kind,gain,lost:kind==='boom'?M.bank:0,bonus};
  S.hist.push({set:S.set,hider:M.hider.id,opener:M.opener.id,vals:M.vals,bomb:M.bomb,hint:M.hint,truth:M.truth,open:M.open.slice(),kind,gain});
  S.set++;return M.res;
}
// 봇 성격: t=참말 비율, a=큰 상자에 숨기는 정도, tr=힌트 믿는 정도, th=멈춤 문턱(클수록 일찍 멈춤), tp=무작위 폭
const BX_TY={greedy:{t:.35,a:.35,tr:.45,th:-1.2,tp:.8},safe:{t:.5,a:.15,tr:.45,th:.5,tp:.6},calc:{t:.4,a:.25,tr:.4,th:0,tp:.4},
  bluff:{t:.2,a:.3,tr:.35,th:-.5,tp:.8},loyal:{t:.7,a:.2,tr:.6,th:.3,tp:.6},fox:{t:.35,a:.3,tr:.3,th:0,tp:.5},coward:{t:.5,a:0,tr:.45,th:.8,tp:.6}};
// mood=경기마다 성향 세기를 흔드는 폭(참말·큰 상자·믿음·멈춤, m은 경기 시작 때 정한 0~1, 나는 안 흔듦), tell=의리·겁쟁이가 거짓말할 때 티 날 확률,
// ftell=참말인데도 긴장해 같은 말이 나올 확률, loy=의리가 상대 지난 힌트(참·거짓)를 갚을 때 참말 비율, hab=그 밖의 봇이 상대의 큰 상자 버릇에 맞받는 정도
const BX_K={mood:[.3,.3,.3,.8],tell:.4,ftell:.2,loy:[.7,.35],hab:.2};
const bxTy=p=>{const s=BX_TY[p.type]||BX_TY.calc,m=p.m,k=BX_K.mood;
  return p.me||!m?s:{...s,t:s.t+k[0]*(m[0]-.5),a:s.a+k[1]*(m[1]-.5),tr:s.tr+k[2]*(m[2]-.5),th:s.th+k[3]*(m[3]-.5)}};
const bxW=(w,R)=>pickW(w,R);
// 여는 사람이 힌트를 얼마나 믿는지: 성격 + 이 숨기는 사람의 지난 힌트(세트 끝에 공개된 참·거짓)
function bxTrust(S,M,p){
  const past=S.hist.filter(h=>h.hider===M.hider.id),st=bxTy(p),n=past.length,tr=past.filter(h=>h.truth).length;
  return(st.tr*2+tr)/(2+n);
}
// 폭탄이 어디 있을지(공개된 것만: 상자 숫자, 힌트, 연 상자, 이 사람이 지난번 숨긴 상자 크기)
function bxBelief(S,M,tr,g0){
  const past=S.hist.filter(h=>h.hider===M.hider.id);
  let g=g0??.15;if(g0==null&&past.length)g=.15+.5*(past.reduce((a,h)=>a+h.vals[h.bomb],0)/past.length-BX_AVG)/2;
  const ln=BX_LINES[M.hint],w=M.vals.map((v,i)=>M.open.includes(i)?0:Math.exp(g*(v-BX_AVG))*(ln.includes(i)?tr/2:(1-tr)/4)),z=w.reduce((a,b)=>a+b,0)||1;
  return w.map(x=>x/z);
}
// 한 상자 더 열 때 얻는 기대 칩(멈출 때 대비): v − p·(모은 칩+v)
const bxGains=(M,pb)=>M.vals.map((v,i)=>M.open.includes(i)?null:v-pb[i]*(M.bank+v));
// 봇이 열기: 가장 나은 상자의 기대 이득이 성격 문턱보다 작으면 멈춤(-1), 아니면 비슷한 상자 중 무작위
function bxBotOpen(S,M,p){
  const st=bxTy(p),gs=bxGains(M,bxBelief(S,M,bxTrust(S,M,p))),ok=gs.map((g,i)=>g==null?-1:i).filter(i=>i>=0),best=Math.max(...ok.map(i=>gs[i]));
  if(best<st.th)return-1;
  return ok[bxW(ok.map(i=>Math.exp((gs[i]-best)/st.tp)),S.R)];
}
// 여는 사람 버릇(공개된 지난 세트): 힌트 줄 밖을 연 비율(믿음), 연 상자 크기
function bxHabit(S,o){
  let out=0,n=0,big=0;
  for(const h of S.hist)if(h.opener===o.id)for(const i of h.open){n++;if(!BX_LINES[h.hint].includes(i))out++;big+=h.vals[i]-BX_AVG}
  return n?{tr:out/n,big:big/n,n}:null;
}
// 봇이 숨기기: 참말 여부 → 폭탄 자리(큰 상자 쪽으로 기울기) → 힌트 줄
function bxBotHide(S,M,p){
  const st=bxTy(p),o=M.opener,R=S.R,hb=bxHabit(S,o);let t=st.t,a=st.a;
  if(p.type==='loyal'){const last=S.hist.filter(h=>h.hider===o.id).at(-1);t=last?BX_K.loy[last.truth?0:1]:st.t} // 의리: 상대가 참말이면 대개 참말로, 거짓이면 대개 거짓으로 갚는다
  // 계산·여우: 힌트를 믿고 줄 밖만 여는 상대에겐 거짓, 줄 안을 여는 상대에겐 참말. 큰 상자부터 여는 상대면 큰 상자에
  if(hb&&(p.type==='calc'||p.type==='fox'))t+=(p.type==='fox'?1.3:.9)*(2/3-hb.tr);
  if(hb)a+=({calc:.4,fox:.4,greedy:.2}[p.type]??BX_K.hab)*hb.big; // 나머지 봇도 상대가 큰 상자부터 여는 버릇엔 조금 맞받는다
  t=Math.min(.95,Math.max(.05,t));
  const truth=R()<t,bomb=bxW(M.vals.map(v=>Math.exp(a*(v-BX_AVG))),R);
  const ls=BX_LINES.map((l,k)=>k).filter(k=>BX_LINES[k].includes(bomb)===truth);
  // 거짓 힌트는 작은 상자 줄을 가리키는 편(믿는 사람이 큰 상자 쪽으로 가게)
  const sum=k=>BX_LINES[k].reduce((s,i)=>s+M.vals[i],0);
  const hint=ls[bxW(ls.map(k=>truth?1:Math.exp(-.25*sum(k))),R)];
  return{bomb,hint};
}
// 힌트 줄 때 봇 한마디: 의리·겁쟁이는 거짓말할 때 가끔 티가 나지만, 참말인데도 긴장해 같은 말이 나올 때가 있다
function bxLine(p,truth,R){
  const tell=truth?R()<BX_K.ftell:R()<BX_K.tell;
  switch(p.type){
    case'greedy':return'그 줄은 피하는 게 좋아.';
    case'safe':return'힌트대로 가세요.';
    case'bluff':return R()<.5?'믿어도 돼, 진짜야!':'이건 백 퍼센트 진짜!';
    case'loyal':return!tell?'정직하게 말했어요.':'…믿어 주세요.';
    case'fox':return R()<.5?'믿든 말든 자유야.':'이번엔 어떨까?';
    case'coward':return!tell?'그 줄 조심하세요.':'저, 정말이에요…';
    default:return'확률은 반반입니다.';
  }
}
// 순위: 칩 → 폭탄 덜 연 쪽. 둘 다 같으면 무승부
function bxRank(S){
  const[a,b]=S.P,c=a.chips-b.chips||b.booms-a.booms;
  return{order:c>0?[a.id,b.id]:c<0?[b.id,a.id]:shuffle([a.id,b.id],S.R),draw:c===0};
}
function bxSim(R,players){
  const S=bxNew(R,players);
  while(S.set<BX_SETS){const M=bxDeal(S),h=bxBotHide(S,M,M.hider);bxHide(S,M,h.bomb,h.hint);
    while(!M.res){const i=bxBotOpen(S,M,M.opener);if(i<0)bxStop(S,M);else bxOpen(S,M,i)}}
  const score={};for(const p of S.P)score[p.id]=p.chips;const o=bxRank(S).order;return{order:o,tie:bxTie(S,o),score};
}
// 판 기록(12-08): 세트마다 숨긴 사람·힌트 줄(참·거짓)·결과와 상자 숫자 3×3(폭탄 *x*, 연 상자 (x)). nm(id)=부를 이름
function bxReview(S,nm){
  const L=['폭탄 *3* · 연 상자 (3) · 나머지 3'];
  for(const h of S.hist){L.push(`${h.set+1}세트 ${nm(h.hider)} 숨김 · 힌트 ${BX_LN[h.hint]} ${h.truth?'참':'거짓'} · ${nm(h.opener)} ${h.kind==='boom'?'폭탄':h.kind==='stop'?'멈춤':'다 엶'} +${h.gain}`);
    for(let r=0;r<3;r++)L.push('   '+[0,1,2].map(c=>{const i=r*3+c,v=h.vals[i];return i===h.bomb?`*${v}*`:h.open.includes(i)?`(${v})`:` ${v} `}).join(' '))}
  return L.slice(0,40);
}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const bxTie=(S,o)=>{const c=(a,b)=>b.chips-a.chips||a.booms-b.booms,P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
const EXPORT={bxTie,BX_SETS,bxReview,BX_VALS,BX_BONUS,BX_LINES,BX_LN,BX_TY,BX_K,bxNew,bxDeal,bxHide,bxOpen,bxStop,bxTrust,bxBelief,bxGains,bxBotOpen,bxBotHide,bxHabit,bxLine,bxRank,bxSim};
// CORE END

const BOMB=`<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="14" r="7" fill="currentColor"/><path d="M15 8.5l2-2" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M17.5 5.5q1.5-2 3.5-1" fill="none" stroke="#e0b65a" stroke-width="1.6" stroke-linecap="round"/><circle cx="8.6" cy="11.6" r="1.6" fill="#fff" opacity=".35"/></svg>`;
const STOP={greedy:'이 정도로 참아 주지.',safe:'여기까지면 충분해요.',calc:'여기서 멈추는 게 맞습니다.',bluff:'더 열 수도 있었어.',loyal:'욕심은 여기까지예요.',fox:'함정은 안 밟아.',coward:'무서워서 그만할래요…'};
const OUCH={greedy:'으악, 내 칩!',safe:'조심했는데…',calc:'확률이 배신했군요.',bluff:'일부러 연 거야!',loyal:'속았네요…',fox:'제법인데?',coward:'으앙, 폭탄이에요!'};
const GLOAT={greedy:'내 폭탄 맛이 어때?',safe:'미안해요, 거기였어요.',calc:'예상대로입니다.',bluff:'거봐, 말했잖아!',loyal:'미안해요, 정말로.',fox:'속았지?',coward:'어, 터졌네요…'};
// 소개용 작은 판
const MINI=(o={})=>`<div class="bomb-mini">${[3,1,4,2,5,1,4,2,3].map((v,i)=>`<span class="${o.hl!=null&&BX_LINES[o.hl].includes(i)?'bomb-mhl':''}${o.ok&&o.ok.includes(i)?' bomb-mok':''}${o.x===i?' bomb-mx':''}" style="animation-delay:${i*50}ms">${o.x===i?BOMB:v}</span>`).join('')}</div>`;

LS.register({
  id:'bomb',title:'폭탄 상자',cat:'cliff',players:2,range:[2,2],sim:bxSim,
  desc:'한 사람은 폭탄을 숨기고 힌트를, 한 사람은 상자를 열다 멈춰요. 힌트는 거짓일 수도.',
  goal:"폭탄을 피해 칩을 상대보다 많이",core:["숨기는 사람은 폭탄을 넣고 \"○○줄에 있다\" 힌트를 줘요(거짓말도 돼요).","여는 사람은 상자를 하나씩 열어 칩을 모으다 언제든 멈춰요.","폭탄을 열면 그 세트에 모은 칩을 다 잃어요. 역할은 번갈아 해요."],
  rules:`<ol><li>상자 9개에 칩 1~5개가 적혀 있어요. 둘이 번갈아 숨기고 열어요(모두 ${BX_SETS}세트).</li>
<li>숨기는 사람은 한 상자에 몰래 <b>폭탄</b>을 넣고 "폭탄은 ○○줄에 있다"는 <b>힌트</b>를 줘요. 거짓말이어도 돼요.</li>
<li>힌트가 참이었으면 숨긴 사람이 칩 ${BX_BONUS}개를 받아요.</li>
<li>여는 사람은 상자를 하나씩 열어 적힌 칩을 모아요. <b>언제든 멈추고 챙길 수 있어요.</b></li>
<li>폭탄을 열면 그 세트에 모은 칩을 모두 잃어요. 폭탄만 남기고 다 열면 저절로 끝나요.</li>
<li>세트가 끝나면 폭탄 자리와 힌트의 참·거짓을 공개해요. 칩이 많은 사람이 이기고, 같으면 폭탄을 덜 연 사람이 이겨요.</li></ol>`,
  intro:{kick:'CLIFF 07',slides:[
    {art:`<div class="tcard"><div class="kick">CLIFF 07</div><div class="tt serif">폭탄 상자</div><div class="ts">CLIFF MATCH · 1:1</div><div class="ln2"></div></div>`,line:'벼랑 끝 게임, 폭탄 상자를 소개하겠습니다.'},
    {art:MINI(),line:'상자 아홉 개에 칩이 들어 있습니다. 적힌 숫자가 칩 개수입니다.',memo:'숨기는 사람이 그중 한 상자에 몰래 폭탄을 넣습니다.'},
    {art:`<div class="tlw">${MINI({hl:4})}<div class="bub">폭탄은 둘째 세로줄에 있습니다</div></div>`,
     line:'숨긴 사람은 힌트 한 줄을 줍니다. 참이어도, 거짓이어도 됩니다.',memo:`힌트가 참이었으면 숨긴 사람이 칩 ${BX_BONUS}개를 받습니다.`},
    {art:`<div class="tlw">${MINI({ok:[0,2,6]})}<div class="tlb">모은 칩 11개 · 더 열까, 멈출까</div></div>`,
     line:'여는 사람은 상자를 하나씩 열어 칩을 모읍니다. 언제든 멈추고 챙길 수 있습니다.'},
    {art:`<div class="tlw">${MINI({ok:[0,2],x:4})}<div class="tlb bomb-red">폭탄! 모은 칩 7개가 사라집니다</div></div>`,
     line:'폭탄을 열면 그 세트에 모은 칩을 모두 잃습니다.',memo:'세트가 끝나면 폭탄 자리와 힌트의 참·거짓을 공개합니다.'},
    {art:`<div class="tlw"><div class="castrow">${mono(CAST[0])}<span class="bomb-vs">VS</span>${mono(CAST[5])}</div><div class="kick">1 : 1</div></div>`,line:`역할을 바꿔 가며 ${BX_SETS}세트를 합니다. 그럼, 게임을 시작하겠습니다.`,memo:'상대가 언제 참말을 하는지, 어디까지 여는지 기억해 두십시오.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.bomb-sc{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:8px;align-items:center;margin-bottom:8px}
.bomb-pl{display:flex;align-items:center;gap:7px;border:1px solid rgba(255,255,255,.08);border-radius:6px;padding:5px 8px;min-width:0}
.bomb-pl.bomb-me{border-color:rgba(236,210,154,.4)}
.bomb-pl div{min-width:0;line-height:1.25}.bomb-pl b{display:block;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bomb-pl span{font-size:11px;color:var(--mu);white-space:nowrap}.bomb-pl em{font-style:normal;font-size:18px;font-weight:900;color:var(--gold2);margin-left:auto}
.bomb-vs{font-size:11px;font-weight:900;color:var(--gold);letter-spacing:.1em}
.bomb-info{display:flex;justify-content:space-between;align-items:baseline;gap:8px;font-size:12px;color:var(--mu);margin-bottom:6px}
.bomb-info b{color:var(--gold2);font-size:15px}
.bomb-hint{display:flex;align-items:center;gap:8px;min-height:36px;padding:6px 10px;border-radius:6px;border:1px solid rgba(210,58,72,.4);background:linear-gradient(90deg,rgba(210,58,72,.14),rgba(0,0,0,.2));font-size:13px;font-weight:700;margin-bottom:8px}
.bomb-hint small{flex:none;font-size:11px;letter-spacing:.2em;color:#ff7d86;font-weight:900}
.bomb-hint.bomb-idle{border-color:rgba(255,255,255,.08);background:rgba(0,0,0,.2);color:var(--mu);font-weight:600}
.bomb-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-bottom:8px}
.bomb-b{position:relative;min-height:56px;border:1px solid var(--line);border-radius:8px;background:linear-gradient(180deg,#1e1a12,#111014);color:var(--gold2);display:grid;place-items:center;align-content:center;padding:4px 2px;line-height:1.1;transition:opacity .2s}
.bomb-b b{font-size:22px;font-weight:900}.bomb-b small{font-size:11px;color:var(--mu)}
.bomb-b:disabled{cursor:default}
.bomb-b.bomb-hl{box-shadow:inset 0 0 0 2px rgba(236,210,154,.55);background:linear-gradient(180deg,#2c2414,#15120d)}
.bomb-b.bomb-ok{opacity:.38;background:#101013}.bomb-b.bomb-ok b{color:var(--grn)}
.bomb-b.bomb-sel{border-color:var(--crim);box-shadow:0 0 0 2px rgba(210,58,72,.55)}
.bomb-b.bomb-x{border-color:var(--crim);background:radial-gradient(circle,#3d1016,#140a0c);color:#ff8a8f;opacity:1}
.bomb-b.bomb-x svg{width:28px;height:28px}
.bomb-b.bomb-boom{animation:bomb-hit .9s ease-out}
@keyframes bomb-hit{0%{box-shadow:0 0 0 0 rgba(210,58,72,.95);filter:brightness(2.2)}100%{box-shadow:0 0 0 10px rgba(210,58,72,0);filter:none}}
.bomb-b i{position:absolute;top:3px;right:4px;width:15px;height:15px;color:#ff7d86}.bomb-b i svg{width:15px;height:15px;display:block}
.bomb-pick{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-bottom:6px}
.bomb-pick:empty{display:none}
.bomb-l{min-height:40px;border:1px solid var(--line);border-radius:6px;background:rgba(255,255,255,.03);font-size:12px;font-weight:800;color:var(--tx);line-height:1.2;padding:3px 2px}
.bomb-l small{display:block;font-size:11px;font-weight:800;min-height:1.2em}
.bomb-l .bomb-t{color:var(--grn)}.bomb-l .bomb-f{color:#ff7d86}
.bomb-l[aria-pressed="true"]{border-color:var(--gold2);background:#2a2314}
.bomb-guide{margin:0 0 8px;font-size:12.5px;font-weight:700;color:var(--gold2);text-align:center;min-height:1.4em;line-height:1.4}
.bomb-red{color:#ff8a8f}
.bomb-mini{display:grid;grid-template-columns:repeat(3,46px);gap:6px;justify-content:center}
.bomb-mini span{height:46px;display:grid;place-items:center;border:1px solid var(--line);border-radius:7px;font-size:19px;font-weight:900;color:var(--gold2);background:linear-gradient(180deg,#1e1a12,#111014);animation:fin .4s backwards}
.bomb-mini .bomb-mhl{box-shadow:inset 0 0 0 2px rgba(236,210,154,.6);background:linear-gradient(180deg,#2c2414,#15120d)}
.bomb-mini .bomb-mok{opacity:.35;color:var(--grn)}
.bomb-mini .bomb-mx{border-color:var(--crim);color:#ff8a8f;background:#2a0e12}.bomb-mini svg{width:24px;height:24px}
@media (max-height:740px){.bomb-b{min-height:46px}.bomb-b b{font-size:19px}.bomb-hint{min-height:32px;padding:4px 8px;margin-bottom:6px}.bomb-grid{gap:6px;margin-bottom:6px}.bomb-sc{margin-bottom:6px}.bomb-l{min-height:40px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    const S=bxNew(ctx.R,ctx.players),me=S.P.find(p=>p.me),op=S.P.find(p=>!p.me),oi=ctx.players.find(p=>p.id===op.id),mi=ctx.players.find(p=>p.me);
    // 온라인: 먼저 숨길 자리는 심판 값. 폭탄 자리는 숨긴 사람(과 방장)만 알고(hide), 힌트·터짐은 심판이 알려 준다. 모르는 기기는 M.bomb=-1
    S.first=await ctx.act(null,'f',()=>S.first,{ok:v=>v===0||v===1});
    const known=b=>{M.bomb=b;M.truth=BX_LINES[M.hint].includes(b)};
    ctx.body.innerHTML=`<div class="bomb-sc"></div><div class="bomb-info"><span></span><span></span></div><div class="bomb-hint bomb-idle"></div><div class="bomb-grid"></div><div class="bomb-pick"></div><p class="bomb-guide"></p>`;
    ctx.body.appendChild(ctx.talk);
    const q=s=>ctx.body.querySelector(s),grid=q('.bomb-grid'),pick=q('.bomb-pick'),guide=q('.bomb-guide'),hintEl=q('.bomb-hint'),[roleEl,bankEl]=q('.bomb-info').children;
    const line=async(id,t)=>{ctx.say(id,t);await ctx.wait(900+40*t.length)}; // 다음 줄까지 읽을 시간
    let M=null,sel=null,selH=null,boomAt=-1;
    const drawSc=()=>{q('.bomb-sc').innerHTML=[me,null,op].map(p=>p?`<div class="bomb-pl${p.me?' bomb-me':''}">${mono(p.me?mi:oi,1)}<div><b>${esc((p.me?mi:oi).name)}</b><span>${ctx.ico('bomb',null,'폭탄')} ${p.booms}번</span></div><em>${p.chips}</em></div>`:'<span class="bomb-vs">VS</span>').join('')};
    const drawInfo=()=>{const iHide=M.hider===me;
      roleEl.textContent=iHide?`당신이 숨기고 ${jo(oi.name,'이','가')} 엽니다`:`${jo(oi.name,'이','가')} 숨기고 당신이 엽니다`;
      bankEl.innerHTML=`모은 ${ctx.ico('chip',null,'칩')} <b>${M.bank}</b>`};
    const drawHint=()=>{if(M.hint==null){hintEl.className='bomb-hint bomb-idle';hintEl.textContent=M.hider===me?'폭탄과 힌트를 정하세요.':'힌트를 기다리는 중…';return}
      hintEl.className='bomb-hint';hintEl.innerHTML=`<small>HINT</small><span>폭탄은 ${esc(BX_LN[M.hint])}에 있습니다</span>`};
    // mode: 'hide'=내가 폭탄 고르기, 'open'=내가 열기, 그 밖=보기만
    const drawGrid=mode=>{const hl=mode==='hide'?(selH!=null?BX_LINES[selH]:[]):M.hint!=null?BX_LINES[M.hint]:[];
      grid.innerHTML=M.vals.map((v,i)=>{const op_=M.open.includes(i),isB=M.bomb===i||(mode==='hide'&&sel===i),bx=!!M.res&&M.bomb===i;
        const cls=bx?' bomb-x':op_?' bomb-ok':'';const on=(mode==='hide')||(mode==='open'&&!op_);
        return`<button class="bomb-b${cls}${!bx&&!op_&&hl.includes(i)?' bomb-hl':''}${mode==='hide'&&sel===i?' bomb-sel':''}${i===boomAt?' bomb-boom':''}" data-i="${i}"${on?'':' disabled'} aria-label="칩 ${v}개 상자${op_?', 열림':''}">${bx?BOMB:`<b>${v}</b><small>${ctx.ico('chip',null,'칩')}</small>`}${!bx&&isB&&M.hider===me?`<i>${BOMB}</i>`:''}</button>`}).join('')};
    const drawPick=on=>{pick.innerHTML=on?BX_LN.map((t,k)=>{const tr=sel!=null?BX_LINES[k].includes(sel):null;
      return`<button class="bomb-l" data-l="${k}" aria-pressed="${selH===k}">${esc(t)}<small class="${tr==null?'':tr?'bomb-t':'bomb-f'}">${tr==null?'':tr?'참말':'거짓말'}</small></button>`}).join(''):''};
    const draw=mode=>{drawSc();drawInfo();drawHint();drawGrid(mode)};
    ctx.card({kick:'CLIFF 07',big:'폭탄 상자',sm:`${BX_SETS}세트 · 숨기고, 열고, 멈추십시오`});
    await ctx.wait(1900);
    while(S.set<BX_SETS){
      S.R=await ctx.rs('d'+S.set);M=bxDeal(S);sel=null;selH=null;boomAt=-1;
      const k=S.set+1,iHide=M.hider===me;
      ctx.pill(`${k}/${BX_SETS}세트`);guide.textContent='';draw();
      await line(null,iHide?`${k}세트. 이번엔 당신이 폭탄을 숨깁니다.`:`${k}세트. ${jo(oi.name,'이','가')} 폭탄을 숨깁니다.`);
      // 1) 숨기기
      const hv=await ctx.act(M.hider.id,'h'+S.set,async()=>{let h;
      if(iHide&&ctx.auto){await ctx.wait(150);h=bxBotHide(S,M,{...me,type:me.type||'calc'})}
      else if(iHide){
        h=await ctx.input(res=>{
          ctx.hint('폭탄 자리와 힌트 줄을 고르세요.');
          ctx.bar.innerHTML='<button class="btn" disabled></button>';const go=ctx.bar.firstChild;
          const upd=()=>{drawGrid('hide');drawPick(true);go.disabled=sel==null||selH==null;
            go.textContent=sel==null?'폭탄 넣을 상자를 고르세요':selH==null?'힌트 줄을 고르세요':'이대로 숨기기';
            guide.textContent=sel==null?'① 폭탄을 넣을 상자를 누르세요.':'② 힌트로 말할 줄을 고르세요. 거짓말도 돼요.'};
          grid.onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled)return;const i=+b.dataset.i;if(bxOk(i,9)){sel=i;upd()}};
          pick.onclick=e=>{const b=e.target.closest('button');if(!b)return;const l=+b.dataset.l;if(bxOk(l,6)){selH=l;upd()}};
          go.onclick=()=>{if(bxOk(sel,9)&&bxOk(selH,6))res({bomb:sel,hint:selH})};
          upd();
        });
        grid.onclick=pick.onclick=null;ctx.hint('');ctx.bar.innerHTML='';drawPick(false);
      }else{await ctx.think(op.id,900+ctx.R()*900);h=bxBotHide(S,M,op)}
      return[h.bomb,h.hint]},{hide:true,ok:v=>Array.isArray(v)&&v.length===2&&bxOk(v[0],9)&&bxOk(v[1],6)});
      if(!hv)ctx.turn(oi.id,`${oi.name} 숨기는 중`);
      const hint=await ctx.act(null,'t'+S.set,()=>hv[1],{ok:v=>bxOk(v,6)&&(!hv||v===hv[1])});
      if(hv)bxHide(S,M,hv[0],hint);else{M.bomb=-1;M.hint=hint;M.truth=null}
      draw();guide.textContent='';
      if(iHide)await line(null,`당신의 힌트는 ${M.truth?'참말':'거짓말'}입니다. ${jo(oi.name,'이','가')} 엽니다.`);
      else{await line(null,`힌트입니다. 폭탄은 ${BX_LN[M.hint]}에 있습니다.`);if(oi.type!=='human')await line(op.id,bxLine(op,M.truth,TK(1,k)))}
      // 2) 열기
      while(!M.res){
        const n=M.open.length,i=await ctx.act(M.opener.id,'o'+S.set+'n'+n,async()=>{let i;
        if(!iHide&&ctx.auto){await ctx.wait(120);i=bxBotOpen(S,M,{...me,type:me.type||'calc'})}
        else if(!iHide){
          i=await ctx.input(res=>{
            ctx.hint('열 상자를 누르거나 멈추세요.');
            guide.textContent=M.bank?`더 열거나, 멈추고 칩 ${M.bank}개를 챙기세요.`:'열 상자를 누르세요. 폭탄이면 모은 칩을 잃어요.';
            drawGrid('open');
            ctx.bar.innerHTML=`<button class="btn ghost">${M.bank?`멈추고 칩 ${M.bank}개 챙기기`:'멈추기'}</button>`;
            grid.onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled)return;const x=+b.dataset.i;if(bxOk(x,9)&&!M.open.includes(x))res(x)};
            ctx.bar.firstChild.onclick=()=>res(-1);
          });
          grid.onclick=null;ctx.hint('');ctx.bar.innerHTML='';guide.textContent='';
        }else{await ctx.think(op.id,700+ctx.R()*800);i=bxBotOpen(S,M,op)}
        return i},{ok:v=>v===-1||bxOk(v,9)&&!M.open.includes(v)});
        // 심판 답: 멈추면 폭탄 자리, 열면 그 상자가 폭탄이거나 마지막 안전 상자일 때만 폭탄 자리(아니면 -1). 아는 기기는 같은지 확인
        const want=()=>i<0||i===M.bomb||n===7?M.bomb:-1;
        const b=await ctx.act(null,'b'+S.set+'n'+n,want,{ok:v=>(v===-1?i>=0:bxOk(v,9)&&!(i>=0&&M.open.includes(v)))&&(M.bomb<0||v===want())});
        if(b>=0&&M.bomb<0)known(b);
        if(i<0){bxStop(S,M);break}
        const r=bxOpen(S,M,i);
        if(r){if(r.kind==='boom')boomAt=i;break} // 끝난 판은 아래 결과에서 한 번만 그린다(흔들림이 안 끊기게)
        draw();
        if(iHide)await line(null,`칩 ${M.vals[i]}개 상자, 안전합니다. 모은 칩 ${M.bank}개.`);
        else await ctx.wait(350);
      }
      // 3) 세트 결과(내 쪽 결과는 화면 가운데 크게, 한 세트에 한 번)
      const R0=M.res;draw();
      if(R0.kind==='boom'){
        if(iHide){ctx.flash('명중!','good',R0.lost?`${oi.name}의 칩 ${R0.lost}개가 사라집니다`:'첫 상자에서 터졌습니다');await line(null,R0.lost?`폭탄입니다! ${jo(oi.name,'이','가')} 모은 칩 ${R0.lost}개를 잃습니다.`:`폭탄입니다! ${jo(oi.name,'은','는')} 이번 세트 0칩입니다.`);if(oi.type!=='human')await line(op.id,OUCH[op.type]||'…')}
        else{ctx.flash('폭탄!','bad',R0.lost?`모은 칩 ${R0.lost}개를 잃었습니다`:'이번 세트는 0칩');await line(null,`폭탄입니다! 이번 세트 칩은 0개입니다.`);if(oi.type!=='human')await line(op.id,GLOAT[op.type]||'…')}
      }else if(iHide){await line(null,R0.kind==='all'?`${jo(oi.name,'이','가')} 폭탄만 남기고 다 열었습니다. 칩 ${R0.gain}개.`:(R0.gain?`${jo(oi.name,'이','가')} 멈췄습니다. 칩 ${R0.gain}개를 챙깁니다.`:`${jo(oi.name,'이','가')} 빈손으로 멈췄습니다.`));if(R0.kind==='stop')if(oi.type!=='human')await line(op.id,STOP[op.type]||'…')}
      else{ctx.flash(R0.kind==='all'?'전부 열었습니다':R0.gain?'챙겼습니다':'멈췄습니다',R0.gain?'good':'',R0.gain?`칩 ${R0.gain}개`:'이번 세트 0칩');await line(null,R0.gain?`칩 ${R0.gain}개를 챙겼습니다. 폭탄 자리를 공개합니다.`:'빈손으로 멈췄습니다. 폭탄 자리를 공개합니다.')}
      await line(null,`힌트는 ${M.truth?`참이었습니다. ${iHide?'당신이':jo(oi.name,'이','가')} 칩 ${BX_BONUS}개를 받습니다.`:'거짓이었습니다.'}`);
      drawSc();
      if(ctx.auto)await ctx.wait(120);
      else if(S.set<BX_SETS)await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">다음 세트</button>';ctx.bar.firstChild.onclick=()=>res()});
      ctx.bar.innerHTML='';
    }
    // 순위: 비기면 무작위 순서라 1위 자리를 심판 값으로(두 기기가 같게)
    const rk=bxRank(S),w0=await ctx.act(null,'rk',()=>S.P.findIndex(p=>p.id===rk.order[0]),{ok:v=>(v===0||v===1)&&(S.P[1-v].chips-S.P[v].chips||S.P[v].booms-S.P[1-v].booms)<=0});
    rk.order=[S.P[w0].id,S.P[1-w0].id];const score={};for(const p of S.P)score[p.id]=p.chips;
    const win=!rk.draw&&rk.order[0]===me.id;
    ctx.turn(null,rk.draw?'무승부':`${win?mi.name:oi.name} 승리`);
    ctx.flash(rk.draw?'무승부':win?'최종 승리':'최종 패배',rk.draw?'':win?'good':'bad',`칩 ${me.chips} 대 ${op.chips}`);
    await ctx.wait(1600);
    if(!ctx.auto)await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()});
    ctx.bar.innerHTML='';
    const oh=S.hist.filter(h=>h.hider===op.id);
    ctx.done({order:rk.order,tie:bxTie(S,rk.order),draw:rk.draw,score,unit:'칩',mine:[['칩',me.chips],['상자에서 번 칩',me.got],['폭탄 연 횟수',me.booms+'번'],['상대 칩',op.chips]],
      note:`${oi.name}의 힌트: 참 ${oh.filter(h=>h.truth).length}번 · 거짓 ${oh.filter(h=>!h.truth).length}번`,review:bxReview(S,id=>id==='me'?'나':oi.name)});
  }
});
})();

;// ── games/tug.js
(()=>{
// CORE START — 칩 줄다리기 규칙(화면과 상관없음, sim/tug.test.js가 이 구간을 읽는다)
// 둘 다 칩 20개. 매 차례 몰래 1~10개 걸고, 많이 건 쪽이 줄을 한 칸 당긴다(같으면 줄이 가운데로 한 칸, 건 칩은 둘 다 사라짐, 걸고 나면 공개). 3칸 먼저 당기면 그 판 승리. 3판 2선승
const TG_CH=20,TG_END=3,TG_WIN=2,TG_MAXG=5,TG_MAX=10;
function tgNew(R,players){
  if(players.length!==2)throw new Error('칩 줄다리기는 2명');
  return{R,g:0,G:null,hist:[],games:[],said:[],P:players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,wins:0,pulls:0,m:[R(),R(),R(),R()]}))};
}
// 새 판: pos는 P[0] 쪽에서 본 줄 위치(+면 P[0]이 당겨 옴), last=마지막으로 당긴 사람 번호(-1 없음)
function tgGame(S){S.G={pos:0,ch:[TG_CH,TG_CH],last:-1,t:0,prev:[null,null],log:[],end:null};return S.G}
const tgOver=S=>S.P.some(p=>p.wins>=TG_WIN)||S.g>=TG_MAXG;
const tgCap=c=>Math.min(c,TG_MAX); // 한 번에 걸 수 있는 최대
const tgOk=(c,x)=>Number.isInteger(x)&&(c?x>=1&&x<=Math.min(c,TG_MAX):x===0);
// 한 차례: x=P[0]이 건 칩, y=P[1]이 건 칩
function tgStep(S,x,y){
  const G=S.G;if(!G||G.end)throw new Error('진행 중인 판 없음');
  if(!tgOk(G.ch[0],x)||!tgOk(G.ch[1],y))throw new Error('걸 수 없는 칩 '+x+'/'+y);
  S.hist.push({g:S.g,pos:G.pos,ch:G.ch.slice(),last:G.last,prev:G.prev.slice(),b:[x,y]});
  G.ch[0]-=x;G.ch[1]-=y;G.t++;G.prev=[x,y];
  const pull=x>y?0:y>x?1:null,back=pull==null&&G.pos!==0;
  G.pos=tgNext(G.pos,0,0,0,x,y)[0];if(pull!=null){G.last=pull;S.P[pull].pulls++}
  let end=null;
  if(Math.abs(G.pos)>=TG_END)end={winner:G.pos>0?0:1,why:'end'};
  else if(!G.ch[0]&&!G.ch[1])end=G.pos?{winner:G.pos>0?0:1,why:'chips'}:G.last>=0?{winner:G.last,why:'last'}:{winner:null,why:'replay'};
  const r={t:G.t,b:[x,y],pull,back,pos:G.pos,ch:G.ch.slice(),end};
  G.log.push(r);
  if(end){G.end=end;S.g++;if(end.winner!=null)S.P[end.winner].wins++;S.games.push({winner:end.winner,why:end.why,t:G.t})}
  return r;
}
// 한 차례 뒤 판세(내 쪽에서 본 pos·내 칩 a·상대 칩 b·L): 많이 건 쪽이 한 칸 당기고, 같으면 줄이 가운데로 한 칸 돌아온다(앞선 쪽이 따라 걸기로 버티지 못하게)
function tgNext(pos,a,b,L,x,y){return x>y?[pos+1,a-x,b-y,1]:y>x?[pos-1,a-x,b-y,-1]:[pos-Math.sign(pos),a-x,b-y,L]}
// 내가 x개 걸 때 값: 상대 걸기 확률 q(0..b)로 판세 값 V를 평균
function tgEv(V,v,x,q){let s=0;for(let y=0;y<q.length;y++)if(q[y])s+=q[y]*V(...tgNext(v.pos,v.a,v.b,v.L,x,y));return s}
// 판세 값: 내 쪽에서 본 이길 확률(둘 다 가장 잘 섞어 걸 때). pos>0=내 쪽으로 당겨짐, L=마지막으로 당긴 쪽(1 나, -1 상대, 0 없음)
// 칩이 줄기만 하므로 작은 판부터 차례로 풀린다. 각 판은 '서로 몰래 고르기' 표를 가상 대전(fictitious play)으로 푼다
const TG_M=new Map();
function tgV(pos,a,b,L){
  if(pos>=TG_END)return 1;if(pos<=-TG_END)return 0;
  if(!a&&!b)return pos>0?1:pos<0?0:L>0?1:L<0?0:.5;
  return tgEq(pos,a,b,L).v;
}
function tgEq(pos,a,b,L){
  const k=pos*10000+a*400+b*20+L+1;let e=TG_M.get(k);if(e)return e;
  const xs=a?Array.from({length:Math.min(a,TG_MAX)},(_,i)=>i+1):[0],ys=b?Array.from({length:Math.min(b,TG_MAX)},(_,i)=>i+1):[0];
  const M=xs.map(x=>ys.map(y=>tgV(...tgNext(pos,a,b,L,x,y))));
  const nr=xs.length,nc=ys.length,rp=new Float64Array(nr),cp=new Float64Array(nc),rc=new Float64Array(nr),cc=new Float64Array(nc),T=nr>1&&nc>1?300:1;
  let i=0,j=0;
  for(let t=0;t<T;t++){rc[i]++;cc[j]++;for(let r=0;r<nr;r++)rp[r]+=M[r][j];for(let c=0;c<nc;c++)cp[c]+=M[i][c];
    i=0;for(let r=1;r<nr;r++)if(rp[r]>rp[i])i=r;j=0;for(let c=1;c<nc;c++)if(cp[c]<cp[j])j=c}
  let hi=-1,lo=2;for(let r=0;r<nr;r++)hi=Math.max(hi,rp[r]/T);for(let c=0;c<nc;c++)lo=Math.min(lo,cp[c]/T);
  if(nr===1)hi=lo;if(nc===1)lo=hi;
  e={v:(hi+lo)/2,xs,row:Array.from(rc,v=>v/T)};TG_M.set(k,e);return e;
}
// 눈대중 판세: 남은 칩 차 + 줄 위치(한 칸 ≈ 칩 1.3개) + 마지막으로 당긴 쪽, 남은 칩이 많을수록 아직 모른다(정확한 tgV에 맞춘 식, 둘 중 하나가 칩이 없으면 정확히 셈)
function tgH(pos,a,b,L){
  if(pos>=TG_END)return 1;if(pos<=-TG_END)return 0;
  if(!a&&!b)return pos>0?1:pos<0?0:L>0?1:L<0?0:.5;
  if(!b)return pos+a>=0?1:0;if(!a)return pos>b?1:0;
  return 1/(1+Math.exp(-2.46*(a-b+1.34*pos+.2*L)/(1.71+.07*(a+b))));
}
// 사람 i가 본 판세(줄 위치·남은 칩·마지막으로 당긴 쪽)
function tgView(G,i,h){const o=h||G,pos=i?-o.pos:o.pos,L=o.last<0?0:o.last===i?1:-1;return{pos,a:o.ch[i],b:o.ch[1-i],L}}
// 상대 버릇 짐작: 버릇 후보(지난번과 같게, 내 지난번+1, 남은 칩÷남은 당김, 자주 건 수, 늘 1개, 다 걸기, 가장 잘 섞기, 아무렇게나)를
// 공개된 지난 차례들(건 칩·줄·남은 칩)에 맞춰 보고 무게를 매긴다. 상대 몰래 고른 수를 엿보지 않는다
// mood=경기마다 봇 성향 세기 흔들기 폭, loy=의리가 말과 다르게 걸 확률[처음, 읽힐 때마다 더함, 최대], bl=허풍선이 부르는 수 − 실제 건 수 범위
const TG_K={hit:.6,sig:2,prior:{eq:.35,rnd:.15},mood:.6,loy:[.25,.2,.55],bl:[-1,5]};
const TG_EX=['same','beat','frac','mode','min','all','eq','rnd'];
function tgPt(e,c){ // 버릇 e로 본 상대의 다음 걸기(점), 해당 없으면 null
  switch(e){case'same':return c.pvo;case'beat':return c.pvm==null?null:c.pvm+1;case'frac':return Math.round(c.co/(TG_END-c.po));
    case'mode':return c.mode;case'min':return 1;case'all':return tgCap(c.co)}return null}
function tgDist(e,c){ // 1..co 위 확률
  const n=tgCap(c.co),d=new Array(n+1).fill(0);
  if(e==='rnd'){for(let y=1;y<=n;y++)d[y]=1/n;return d}
  if(e==='eq'){const q=tgEq(c.po,c.co,c.cm,c.Lo);q.xs.forEach((y,k)=>d[y]=q.row[k]);return d}
  let p=tgPt(e,c);if(p==null)p=Math.round(c.co/(TG_END-c.po));p=Math.max(1,Math.min(n,p));
  let z=0;for(let y=1;y<=n;y++)if(y!==p){d[y]=Math.exp(-((y-p)**2)/TG_K.sig);z+=d[y]}
  for(let y=1;y<=n;y++)d[y]=y===p?(n===1?1:TG_K.hit):z?(1-TG_K.hit)*d[y]/z:0;
  return d;
}
function tgCtx(h,o,mode){const v=tgView(h,o);return{co:v.a,cm:v.b,po:v.pos,Lo:v.L,pvo:h.prev[o],pvm:h.prev[1-o],mode}}
function tgGuess(S,i){
  const o=1-i,w={},cnt={};
  for(const e of TG_EX)w[e]=Math.log(TG_K.prior[e]||(1-TG_K.prior.eq-TG_K.prior.rnd)/(TG_EX.length-2));
  for(const h of S.hist){
    const y=h.b[o],c=tgCtx(h,o,null);
    if(c.co&&c.cm){let m=null,mc=0;for(const k in cnt)if(cnt[k]>mc){mc=cnt[k];m=+k}c.mode=m;
      for(const e of TG_EX)w[e]+=Math.log(Math.max(.02,tgDist(e,c)[y]))}
    if(c.co)cnt[y]=(cnt[y]||0)+1;
  }
  const mx=Math.max(...Object.values(w));let z=0;for(const e in w){w[e]=Math.exp(w[e]-mx);z+=w[e]}
  const G=S.G,c=tgCtx(G,o,null);let m=null,mc=0;for(const k in cnt)if(cnt[k]>mc){mc=cnt[k];m=+k}c.mode=m;
  const q=new Array(tgCap(c.co)+1).fill(0);
  if(!c.co){q[0]=1;return{q,post:w}}
  for(const e of TG_EX){const d=tgDist(e,c),v=w[e]/z;for(let y=1;y<q.length;y++)q[y]+=v*d[y]}
  for(const e in w)w[e]/=z;
  return{q,post:w};
}
// 봇 성격: read=버릇 읽기를 믿는 정도(나머지는 '가장 잘 섞기'로 봄), big=큰 걸기 선호(칩 1개당), t=무작위 정도(이길 확률 단위)
// skill=정확한 판세(tgV)를 쓰는 정도(나머지는 눈대중 tgH)
const TG_STY={greedy:{read:.7,big:.006,t:.05,skill:.4},safe:{read:.7,big:-.008,t:.05,skill:.15},calc:{read:1,big:0,t:.03,skill:.4},bluff:{read:.7,big:.004,t:.05,skill:.4},
  loyal:{read:.6,big:0,t:.05,skill:.2},fox:{read:1,big:0,t:.03,skill:.4},coward:{read:.45,big:-.015,t:.06,skill:.2}};
// 경기마다 봇 성향 세기를 조금씩 흔든다(m: 경기 시작 때 정한 0~1, 폭 TG_K.mood). 나와 '봇 흉내'는 안 흔든다
function tgSt(S,i,type){
  const p=S.P[i],s=TG_STY[type]||TG_STY.calc,m=p.m,k=TG_K.mood,c=x=>Math.max(0,Math.min(1,x));
  if(p.me||!m||type!==p.type)return s;
  return{read:c(s.read*(1+k*(m[0]-.5))),big:s.big*(1+2*k*(m[1]-.5)),t:s.t*(1+k*(m[2]-.5)),skill:c(s.skill+k/2*(m[3]-.5))};
}
function tgVals(S,i,type){
  const G=S.G,st=tgSt(S,i,type),v=tgView(G,i);
  const g=tgGuess(S,i),eq=v.b?tgEq(-v.pos,v.b,v.a,-v.L):null,q=g.q.slice();
  if(eq){const d=new Array(q.length).fill(0);eq.xs.forEach((y,k)=>d[y]=eq.row[k]);for(let y=1;y<q.length;y++)q[y]=st.read*q[y]+(1-st.read)*d[y]}
  const xs=Array.from({length:tgCap(v.a)},(_,k)=>k+1),k=st.skill,V=(p,a,b,L)=>k*tgV(p,a,b,L)+(1-k)*tgH(p,a,b,L);
  return{xs,val:xs.map(x=>tgEv(V,v,x,q)+st.big*x)};
}
function tgBot(S,i,type,R=S.R){
  const G=S.G,p=S.P[i],ty=type||p.type,st=tgSt(S,i,ty),a=G.ch[i],b=G.ch[1-i];
  if(!a)return 0;if(!b)return 1; // 상대 칩이 없으면 1개로 충분
  // 막판 셈: 한 칸 남았고 상대 칩보다 하나 더 걸 수 있으면 확실히 끝낸다(겁쟁이·허풍선은 가끔 놓친다)
  const pos=i?-G.pos:G.pos,bm=tgCap(b);
  if(pos===TG_END-1&&bm+1<=tgCap(a)&&R()<(ty==='coward'||ty==='bluff'?.6:.95))return bm+1;
  // 막기: 상대가 한 칸 남았으면 상대가 걸 수 있는 최대보다 하나 더(안 되면 같은 수로 비겨 줄을 돌린다)
  if(pos===1-TG_END&&bm<=tgCap(a)&&R()<({calc:.9,fox:.9,safe:.8,loyal:.8,greedy:.5,coward:.4,bluff:.3}[ty]||.8))return Math.min(tgCap(a),bm+1);
  if(ty==='bluff'&&R()<.07)return tgCap(Math.min(a,3+Math.floor(R()*3))); // 허세: 가끔 크게 지른다
  const{xs,val}=tgVals(S,i,ty),top=Math.max(...val),ws=val.map(v=>Math.exp((v-top)/st.t));
  return xs[pickW(ws,R)];
}
// 봇 한마디(걸기 전). 의리는 걸 칩 수를 대개 정직하게, 허풍선은 들쭉날쭉 크게 부르고, 여우는 반반. n=말한 칩 수(없으면 null)
// 의리: 말한 수를 상대가 바로 위로 넘겨 당긴 적(공개된 지난 차례)이 쌓일수록 가끔 말과 다르게 건다(loy=[처음, 한 번마다 더함, 최대])
function tgTalk(S,i,bid,R=S.R){
  const p=S.P[i],a=S.G.ch[i],o=1-i,said=S.said;
  if(!a)return{t:R()<.5?'칩이 바닥났네…':'버티는 수밖에.',n:null};
  switch(p.type){
    case'loyal':{if(R()>=.5)return{t:'정직하게 갑니다.',n:null};
      const read=said.filter(x=>x.i===i&&x.n===x.bid&&S.hist[x.k]&&S.hist[x.k].b[o]>x.n&&S.hist[x.k].b[o]<=x.n+2).length,L=TG_K.loy;
      let n=bid;if(R()<Math.min(L[2],L[0]+L[1]*read))n=Math.max(1,Math.min(tgCap(a),bid+(bid>1&&R()<.6?-1-Math.floor(R()*2):1+Math.floor(R()*2))));
      said.push({k:S.hist.length,i,n,bid});return{t:`이번엔 칩 ${n}개 겁니다.`,n}}
    case'bluff':{const B=TG_K.bl,n=Math.max(1,tgCap(Math.min(a,bid+B[0]+Math.floor(R()*(B[1]-B[0]+1)))));return R()<.6?{t:`칩 ${n}개 간다!`,n}:{t:'이번에 끝낸다!',n:null}}
    case'fox':{const n=R()<.5?bid:Math.max(1,tgCap(Math.min(a,bid+(R()<.5?-2:2))));return R()<.5?{t:`${n}개쯤 걸까?`,n}:{t:'네 손이 보이는데.',n:null}}
    case'greedy':return{t:R()<.5?'크게 당긴다.':'한 번에 끝내지.',n:null};
    case'safe':return{t:R()<.5?'아껴 두는 중이에요.':'조금씩 갑니다.',n:null};
    case'coward':return{t:R()<.5?'조, 조금만 걸게요…':'칩이 아까워요…',n:null};
    default:return{t:R()<.5?'계산 끝났습니다.':'남은 칩을 셉니다.',n:null};
  }
}
function tgRank(S){return shuffle(S.P.slice(),S.R).sort((a,b)=>b.wins-a.wins||b.pulls-a.pulls).map(p=>p.id)}
function tgSim(R,players){
  const S=tgNew(R,players);
  while(!tgOver(S)){tgGame(S);while(!S.G.end)tgStep(S,tgBot(S,0),tgBot(S,1))}
  const score={};for(const p of S.P)score[p.id]=p.wins;const o=tgRank(S);return{order:o,tie:tgTie(S,o),score};
}
// 판 기록: 판마다 차례별로 건 칩 + 봇이 '칩 n개' 하고 말한 수와 실제로 건 수(h.say, 화면에서 붙임). N(id)=보일 이름
function tgReview(S,N){
  const nm=S.P.map(p=>N(p.id)),vw=t=>[...t].reduce((a,c)=>a+(c>'ÿ'?2:1),0),W=Math.max(...nm.map(vw)),pad=t=>t+' '.repeat(W-vw(t)),o=[];
  S.games.forEach((e,g)=>{const hs=S.hist.filter(h=>h.g===g),sd=hs.filter(h=>h.say);
    o.push(`${g+1}판 ${hs.length}차례 → ${e.winner==null?'아무도 못 당겨 다시':nm[e.winner]+' 승'}`);
    for(let k=0;k<hs.length;k+=12)[0,1].forEach(i=>o.push(`  ${pad(nm[i])} ${hs.slice(k,k+12).map(h=>String(h.b[i]).padStart(2)).join(' ')}`));
    if(sd.length)o.push(`  ${nm[sd[0].say.i]} 말한 수→건 수: ${sd.map(h=>h.say.n+'→'+h.b[h.say.i]).join(' ')}`)});
  return o.map(l=>l.length>60?l.slice(0,59)+'…':l);
}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const tgTie=(S,o)=>{const c=(a,b)=>b.wins-a.wins||b.pulls-a.pulls,P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
const EXPORT={tgTie,tgReview,TG_CH,TG_END,TG_WIN,TG_MAXG,TG_MAX,tgCap,TG_STY,TG_K,tgSt,tgNew,tgGame,tgOver,tgStep,tgNext,tgEv,tgV,tgH,tgEq,tgView,tgGuess,tgVals,tgBot,tgTalk,tgRank,tgSim};
// CORE END

const TG_WINL={greedy:'역시 힘이 최고야.',safe:'아껴 둔 보람이 있네요.',calc:'계산대로입니다.',bluff:'봤지? 내 팔 힘.',loyal:'정직하게 당겼어요.',fox:'끝까지 숨겼지.',coward:'어, 어떻게 이겼지…'};
const TG_X=p=>50-p*14; // 줄 위치(내 쪽에서 본 -3~3) → 왼쪽부터 %. 내 승리선이 왼쪽
const TG_TICKS=[-3,-2,-1,0,1,2,3].map(p=>`<i class="tug-tk${p?'':' tug-c'}" style="left:${TG_X(p)}%"></i>`).join('');
const TG_ROPE=(p,l,r)=>`<div class="tug-rope"><div class="tug-zone tug-zl"></div><div class="tug-zone tug-zr"></div>${TG_TICKS}<span class="tug-end tug-el">${l}</span><span class="tug-end tug-er">${r}</span><div class="tug-ln"></div><div class="tug-rib" style="left:${TG_X(p)}%"></div></div>`;

LS.register({
  id:'tug',title:'칩 줄다리기',cat:'cliff',players:2,range:[2,2],sim:tgSim,
  desc:'몰래 건 칩이 많은 쪽이 줄을 한 칸 당겨요. 같으면 가운데 쪽으로 한 칸 돌아가요.',
  goal:"줄을 상대 쪽으로 세 칸 먼저(3판 2선승)",core:["둘 다 칩 20개. 매 차례 1~10개를 몰래 걸어요.","많이 건 쪽이 줄을 한 칸 당겨요. 건 칩은 이기든 지든 사라져요.","같은 수면 줄이 가운데 쪽으로 돌아가요."],
  rules:`<ol><li>둘 다 칩 20개로 시작해요. 줄은 가운데에서 시작하고, 상대 쪽으로 <b>세 칸</b> 먼저 당기면 그 판을 이겨요.</li>
<li>매 차례 칩을 <b>1~10개</b> 몰래 걸어요. 많이 건 쪽이 줄을 한 칸 당겨요.</li>
<li>건 칩은 이기든 지든 <b>사라져요</b>. 걸고 나면 서로 몇 개 걸었는지 보여 줘요.</li>
<li>같은 수면 줄이 <b>가운데 쪽으로 한 칸</b> 돌아가요(가운데면 그대로).</li>
<li>칩이 없으면 0개를 낸 것으로 쳐요. 둘 다 없으면 줄이 넘어가 있는 쪽이 이기고, 가운데면 마지막으로 당긴 사람이 이겨요(아무도 못 당겼으면 그 판 다시).</li>
<li>3판 중 <b>2판</b>을 먼저 이기면 최종 승리예요.</li></ol>`,
  intro:{kick:'CLIFF 08',slides:[
    {art:`<div class="tcard"><div class="kick">CLIFF 08</div><div class="tt serif">칩 줄다리기</div><div class="ts">CLIFF MATCH · 1:1</div><div class="ln2"></div></div>`,line:'벼랑 끝 여덟 번째 게임을 소개하겠습니다.'},
    {art:`<div class="tlw tug-mini">${TG_ROPE(0,'나','상대')}<div class="tl"><span>칩 20</span>vs<span>칩 20</span></div></div>`,
     line:'두 분이 줄 하나를 마주 잡습니다. 칩은 20개씩 드립니다.',memo:'상대 쪽으로 세 칸 먼저 당기면 그 판을 이깁니다.'},
    {art:`<div class="tlw"><div class="tl"><span>나 4</span>vs<span>상대 2</span></div><div class="tlb">많이 건 내가 한 칸 당김</div></div>`,
     line:'매 차례 칩을 1개에서 10개까지 몰래 겁니다. 많이 건 쪽이 줄을 한 칸 당깁니다.',memo:'건 칩은 이기든 지든 사라집니다. 걸고 나면 서로 몇 개 걸었는지 공개됩니다.'},
    {art:`<div class="tlw tug-mini">${TG_ROPE(1,'나','상대')}<div class="tl"><span>3</span>=<span>3</span></div><div class="tlb">줄이 가운데 쪽으로 한 칸</div></div>`,
     line:'같은 수를 걸면 줄이 가운데 쪽으로 한 칸 돌아갑니다.',memo:'앞서 있어도 따라 걸기만으로는 버틸 수 없습니다.'},
    {art:`<div class="tlw"><div class="tl"><span>칩 0</span>›<span>0개를 낸 셈</span></div><div class="tlb">둘 다 떨어지면 줄이 넘어간 쪽 승리</div></div>`,
     line:'칩이 떨어지면 0개를 낸 것으로 칩니다. 둘 다 떨어지면 줄이 넘어가 있는 쪽이 이깁니다.',memo:'줄이 가운데면 마지막으로 당긴 사람이 이깁니다. 칩을 아끼는 쪽이 막판에 유리합니다.'},
    {art:`<div class="tlw"><div class="castrow">${mono(CAST[0])}<span class="tug-vs">VS</span>${mono(CAST[5])}</div><div class="kick">1 : 1</div></div>`,line:'그럼, 게임을 시작하겠습니다.',memo:'판마다 칩은 다시 20개씩 드립니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.tug-sc{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:8px;align-items:center;margin-bottom:8px}
.tug-pl{display:flex;align-items:center;gap:7px;border:1px solid rgba(255,255,255,.08);border-radius:6px;padding:5px 8px;min-width:0;background:rgba(0,0,0,.2)}
.tug-pl.tug-me{border-color:rgba(236,210,154,.4)}.tug-pl.tug-r{flex-direction:row-reverse;text-align:right}
.tug-pl>div{min-width:0;flex:1;line-height:1.25}.tug-pl b{display:block;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tug-pl em{flex:none;font-style:normal;font-size:20px;font-weight:900;color:var(--gold2);font-variant-numeric:tabular-nums;line-height:1}
.tug-pl em small{display:block;font-size:11px;color:var(--mu);font-weight:700;text-align:center;margin-top:2px}
.tug-dots{display:flex;gap:3px;margin-top:2px}.tug-r .tug-dots{justify-content:flex-end}
.tug-dots i{width:8px;height:8px;border-radius:50%;border:1px solid var(--gold)}.tug-dots i.tug-f{background:var(--gold2)}
.tug-vs{font-size:11px;font-weight:900;color:var(--crim);letter-spacing:.1em}
.tug-rope{position:relative;height:74px;border:1px solid var(--line);border-radius:6px;background:linear-gradient(180deg,#121217,#0b0b0f);margin-bottom:8px;overflow:hidden}
.tug-zone{position:absolute;top:0;bottom:0;width:8%}.tug-zl{left:0;background:linear-gradient(90deg,rgba(236,210,154,.22),transparent)}.tug-zr{right:0;background:linear-gradient(270deg,rgba(210,58,72,.28),transparent)}
.tug-tk{position:absolute;bottom:9px;width:1px;height:8px;background:rgba(236,210,154,.3);transform:translateX(-50%)}.tug-tk.tug-c{height:14px;width:2px;background:var(--gold)}
.tug-end{position:absolute;top:5px;max-width:44%;font-size:11px;font-weight:800;color:var(--mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tug-el{left:8px;color:var(--gold)}.tug-er{right:8px;color:#e58b94}
.tug-ln{position:absolute;left:3%;right:3%;top:36px;height:6px;border-radius:3px;background:repeating-linear-gradient(115deg,#c09a58 0 6px,#7a5f2e 6px 10px);box-shadow:0 2px 6px #000}
.tug-rib{position:absolute;top:26px;width:10px;height:26px;margin-left:-5px;border-radius:2px;background:var(--crim);box-shadow:0 0 14px rgba(210,58,72,.8);transition:left .6s cubic-bezier(.3,1.4,.5,1)}
.tug-rope.tug-jerk .tug-ln{animation:tugjerk .45s}
@keyframes tugjerk{30%{transform:translateY(-3px)}60%{transform:translateY(2px)}}
.tug-mini{width:270px;max-width:100%}.tug-mini .tug-rope{width:100%}
.tug-rv{display:grid;grid-template-columns:58px minmax(0,1fr) 58px;gap:8px;align-items:center;margin-bottom:6px}
.tug-bt{height:50px;border:1px solid var(--line);border-radius:6px;display:grid;place-items:center;align-content:center;background:#121216;line-height:1.15}
.tug-bt small{font-size:11px;color:var(--mu);max-width:54px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tug-bt b{font-size:21px;font-weight:900;color:var(--gold2)}
.tug-bt.tug-hid b{color:#6b6658}.tug-bt.tug-w{border-color:var(--grn);box-shadow:0 0 12px -4px var(--grn)}.tug-bt.tug-l{opacity:.55}
.tug-log{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:3px}
.tug-lc{border:1px solid rgba(255,255,255,.08);border-radius:5px;text-align:center;font-size:11px;font-weight:800;color:var(--mu);padding:3px 0;line-height:1.3;min-height:34px;white-space:nowrap}
.tug-lc small{display:block;font-size:11px;font-weight:700}
.tug-lc.tug-w{border-color:var(--grn);color:var(--grn)}.tug-lc.tug-l{border-color:var(--red);color:var(--red)}.tug-lc.tug-t{border-color:var(--gold);color:var(--gold)}
.tug-gd{font-size:12px;color:var(--gold2);text-align:center;margin:0 0 6px;min-height:17px;line-height:1.4}
.tug-pad{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;margin-top:8px}
.tug-b{min-height:44px;border:1px solid var(--line);border-radius:6px;background:linear-gradient(180deg,#1b1b22,#111116);font-size:18px;font-weight:900;color:var(--gold2)}
.tug-b:disabled{opacity:.22;cursor:default}
.tug-b[aria-pressed="true"]{border-color:var(--gold2);background:#2a2314;box-shadow:0 0 0 2px rgba(236,210,154,.35)}
@media (max-height:700px){.tug-rope{height:64px}.tug-ln{top:31px}.tug-rib{top:21px}.tug-b{min-height:40px}.tug-bt{height:44px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    const S=tgNew(ctx.R,ctx.players),mi=S.P.findIndex(p=>p.me),oi=1-mi,me=S.P[mi],op=S.P[oi];
    const I=id=>ctx.players.find(p=>p.id===id),mI=I(me.id),oI=I(op.id),nm=oI.name;
    ctx.body.innerHTML=`<div class="tug-sc"></div>${TG_ROPE(0,esc(mI.name)+' 쪽',esc(nm)+' 쪽')}<div class="tug-rv"><div class="tug-bt tug-bm"></div><div class="tug-log"></div><div class="tug-bt tug-bo"></div></div><div class="tug-gd"></div>`;
    ctx.body.appendChild(ctx.talk);
    const pad=document.createElement('div');pad.className='tug-pad';ctx.body.appendChild(pad);
    const q=s=>ctx.body.querySelector(s),rope=q('.tug-rope'),rib=q('.tug-rib'),bm=q('.tug-bm'),bo=q('.tug-bo'); // 공개 칸은 class를 바꾸니 처음에 잡아 둔다
    const line=async(id,t)=>{ctx.say(id,t);await ctx.wait(900+40*t.length)}; // 다음 줄까지 읽을 시간
    const ch=i=>S.G?S.G.ch[i]:TG_CH,myPos=()=>S.G?(mi?-S.G.pos:S.G.pos):0;
    const dots=w=>`<span class="tug-dots">${Array.from({length:TG_WIN},(_,k)=>`<i class="${k<w?'tug-f':''}"></i>`).join('')}</span>`;
    const pl=(p,inf,i,r)=>`<div class="tug-pl${p.me?' tug-me':''}${r?' tug-r':''}">${mono(inf,1)}<div><b>${esc(inf.name)}</b>${dots(p.wins)}</div><em>${ch(i)}<small>${ctx.ico('chip',null,'칩')}</small></em></div>`;
    const drawSc=()=>{q('.tug-sc').innerHTML=pl(me,mI,mi,0)+'<span class="tug-vs">VS</span>'+pl(op,oI,oi,1)};
    const drawRope=()=>{rib.style.left=TG_X(myPos())+'%'};
    // 공개 칸: show=null 숨김(?), 아니면 [내 것, 상대 것]과 결과
    const drawRv=(show,res)=>{
      const t=(el,lab,v,c)=>{el.className='tug-bt'+(c?' '+c:'');el.innerHTML=`<small>${esc(lab)}</small><b>${v}</b>`};
      const w=res==null?'':res===mi?['tug-w','tug-l']:res===oi?['tug-l','tug-w']:['',''];
      t(bm,'내 걸기',show?show[0]:'?',show?w[0]:'tug-hid');t(bo,nm,show?show[1]:'?',show?w[1]:'tug-hid');
      const L=S.G?S.G.log.slice(-5):[];
      q('.tug-log').innerHTML=Array.from({length:5},(_,k)=>{const r=L[k];if(!r)return'<div class="tug-lc">·<small>&nbsp;</small></div>';
        const a=r.b[mi],b=r.b[oi],c=r.pull===mi?'tug-w':r.pull===oi?'tug-l':'tug-t';
        return`<div class="tug-lc ${c}">${a}:${b}<small>${r.pull===mi?'당김':r.pull===oi?'끌림':r.back?'돌아감':'그대로'}</small></div>`}).join('');
    };
    const guide=()=>{const a=ch(mi),b=ch(oi),p=myPos();
      return!a?'칩이 없어요. 이번엔 0개를 내요.':!b?'상대 칩이 없어요. 1개만 걸어도 당겨요.':p===TG_END-1?(tgCap(b)+1<=tgCap(a)?`한 칸 남았어요. 칩 ${tgCap(b)+1}개면 확실히 이겨요.`:'한 칸 남았어요. 상대보다 많이 걸면 이겨요.'):
        p===1-TG_END?(tgCap(b)+1<=tgCap(a)?`상대가 한 칸 남았어요. 칩 ${tgCap(b)+1}개면 확실히 막아요.`:'상대가 한 칸 남았어요. 상대보다 많이 걸어 막으세요.'):`걸 칩을 고르세요(1~${tgCap(a)}개). 많이 건 쪽이 당겨요.`};
    let sel=null;
    const drawPad=on=>{const a=tgCap(ch(mi));pad.innerHTML=Array.from({length:TG_MAX},(_,k)=>k+1).map(v=>`<button class="tug-b" data-v="${v}" aria-pressed="${sel===v}"${!on||v>a?' disabled':''} aria-label="칩 ${v}개">${v}</button>`).join('')};
    const all=()=>{drawSc();drawRope();drawPad(false)};
    all();drawRv(null);
    ctx.card({kick:'CLIFF 08',big:'칩 줄다리기',sm:`칩 ${TG_CH}개 · 세 칸 먼저 · ${TG_WIN}판 먼저 이기면 승리`});
    await ctx.wait(1900);
    tgEq(0,TG_CH,TG_CH,0); // 판세 표를 미리 만들어 둔다(첫 봇 차례가 멈칫하지 않게)
    while(!tgOver(S)){
      tgGame(S);const k=S.g+1;all();drawRv(null);rope.classList.remove('tug-jerk');
      ctx.pill(`${k}판 · ${me.wins}:${op.wins}`);
      await line(null,k===1?`첫 판입니다. 줄은 가운데, 칩은 ${TG_CH}개씩입니다.`:`${k}번째 판입니다. 칩은 다시 ${TG_CH}개씩입니다.`);
      while(!S.G.end){
        const t=S.G.t+1;ctx.picked(null);ctx.pill(`${k}판 · ${t}차례`);drawRv(null);
        // 봇은 지금까지 공개된 것만 보고 먼저 정해 둔다(몰래 동시에). 상대가 사람(온라인)이면 그 사람 값을 기다린다
        // 봇 칩 수·대사의 무작위는 판 시드+판·차례 번호로(TK) — 방장 기기만 ctx.R을 더 써서 관전 기기 대사가 달랐음(12-21)
        const hum=oI.type==='human',y0=hum?null:tgBot(S,oi,null,TK(3,k,t)),talk=hum?null:tgTalk(S,oi,y0,TK(4,k,t));
        if(talk&&(talk.n!=null||TK(1,k,t)()<.35))ctx.say(op.id,talk.t);
        const bk='b'+S.g+'t'+S.G.t,mok={secret:true,ok:v=>tgOk(ch(mi),v)};
        let x;
        if(ctx.auto)x=await ctx.act(me.id,bk,async()=>{await ctx.wait(150);return ch(mi)?tgBot(S,mi,me.type):0},mok); // 관전: 내 자리 봇도 제 성격대로(12-18 점검 17번)
        else{
          sel=null;const a=ch(mi);q('.tug-gd').textContent=guide();
          x=await ctx.act(me.id,bk,()=>ctx.input(res=>{
            if(!a){ctx.hint('칩이 없어요. 0개를 내요.');ctx.bar.innerHTML='<button class="btn">칩 없음 · 0개 내기</button>';ctx.bar.firstChild.onclick=()=>res(0);return}
            drawPad(true);ctx.hint('걸 칩 수를 고르세요. 많이 건 쪽이 당겨요.');
            ctx.bar.innerHTML='<button class="btn" disabled>칩 수를 고르세요</button>';const go=ctx.bar.firstChild;
            pad.onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled)return;const v=+b.dataset.v;if(!(v>=1&&v<=tgCap(ch(mi))))return;
              sel=v;drawPad(true);go.disabled=false;go.textContent=`칩 ${v}개 걸기`};
            go.onclick=()=>{if(sel!=null&&sel>=1&&sel<=tgCap(ch(mi)))res(sel)};
          }),mok);
          pad.onclick=null;ctx.hint('');drawPad(false);
          ctx.bar.innerHTML=`<button class="btn" disabled>${esc(jo(nm,'이','가'))} 고르는 중…</button>`;
        }
        // 상대도 바로 공개하지 않고 잠깐 고민(차례 띠에 '생각 중…') → 둘 다 고르면 공개
        ctx.picked(me.id);const yb=await ctx.act(op.id,bk,async()=>{await ctx.think(op.id,700+ctx.R()*900);return y0??tgBot(S,oi)},{secret:true,ok:v=>tgOk(ch(oi),v)});
        ctx.picked(op.id);ctx.bar.innerHTML='';
        const bids=[0,0];bids[mi]=x;bids[oi]=yb;
        const r=tgStep(S,bids[0],bids[1]);if(talk&&talk.n!=null)S.hist[S.hist.length-1].say={i:oi,n:talk.n};
        drawRv([x,yb],r.pull);drawSc();drawRope();q('.tug-gd').textContent='';
        if(r.pull!=null){rope.classList.remove('tug-jerk');void rope.offsetWidth;rope.classList.add('tug-jerk')}
        await ctx.wait(350);
        const who=i=>i===mi?'당신':nm;
        await line(null,r.pull!=null?`${x} 대 ${yb}. ${jo(who(r.pull),'이','가')} 한 칸 당깁니다.`:`${x} 대 ${yb}, 같은 수입니다. ${r.back?'줄이 가운데로 한 칸 돌아갑니다.':'줄은 그대로입니다.'}`);
        if(r.end){
          const e=r.end,W=e.winner;
          if(W==null){ctx.flash('다시','', '아무도 당기지 못했습니다');await line(null,'아무도 당기지 못했습니다. 이 판은 다시 합니다.')}
          else{
            ctx.flash(W===mi?'판 승리':'판 패배',W===mi?'good':'bad',`${me.wins} 대 ${op.wins}`);
            await line(null,e.why==='end'?`줄이 끝까지 넘어갔습니다. ${who(W)}의 승리입니다.`:e.why==='chips'?`둘 다 칩이 떨어졌습니다. 줄이 넘어간 ${who(W)}의 승리입니다.`:`칩이 떨어졌고 줄은 가운데. 마지막으로 당긴 ${who(W)}의 승리입니다.`);
            if(W===oi&&TK(2,k)()<.6)await line(op.id,TG_WINL[op.type]||'…');
          }
          drawSc();
        }
      }
      if(ctx.auto)await ctx.wait(150);
      else if(!tgOver(S))await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">다음 판</button>';ctx.bar.firstChild.onclick=()=>res()});
      ctx.bar.innerHTML='';
    }
    // 순위: 동점이면 무작위라 1위 자리를 심판 값으로(두 기기가 같게). 남이 보낸 값은 이긴 판·당긴 횟수가 뒤지지 않는지 검사
    const w0=await ctx.act(null,'rk',()=>{const top=tgRank(S)[0];return S.P.findIndex(p=>p.id===top)},{ok:v=>(v===0||v===1)&&(S.P[1-v].wins-S.P[v].wins||S.P[1-v].pulls-S.P[v].pulls)<=0});
    const order=[S.P[w0].id,S.P[1-w0].id],score={};for(const p of S.P)score[p.id]=p.wins;
    const win=order[0]===me.id,bs=S.hist.map(h=>h.b[oi]).filter(v=>v>0),avg=bs.length?(bs.reduce((a,b)=>a+b,0)/bs.length).toFixed(1):'0';
    ctx.turn(null,`${win?mI.name:nm} 승리`);
    ctx.flash(win?'최종 승리':'최종 패배',win?'good':'bad',`판 ${me.wins} 대 ${op.wins}`);
    await ctx.wait(1600);
    if(!ctx.auto)await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()});
    ctx.bar.innerHTML='';
    ctx.done({order,tie:tgTie(S,order),score,unit:'승',mine:[['이긴 판',me.wins+'판'],['당긴 횟수',me.pulls+'번'],['상대 이긴 판',op.wins+'판']],note:`${jo(nm,'이','가')} 한 번에 건 칩은 평균 ${avg}개였습니다.`,review:tgReview(S,id=>id===me.id?'나':nm)});
  }
});
})();

;// ── games/eqguess.js
(()=>{
// CORE START — 수식 맞히기 규칙(화면과 상관없음, sim/eqguess.test.js가 이 구간을 읽는다)
// 7칸 · '=' 하나 · 양쪽에 연산 하나 이상 → 맞는 식은 모두 '숫자○숫자=숫자○숫자' 꼴(7칸 전수로 확인, 다른 꼴 0개)
// 숫자 넷은 모두 달라야 한다(12-07 출제 지름길 막기, 후보를 무작위로 좁혀 맞히는 시뮬): 이 규칙이 없으면 값 0 식(0×7=3×0, 34%)·거울 식(3+7=7+3)·
// 1·0 식(8÷1=0+8)처럼 같은 숫자가 겹치는 묶음이 맞히는 데 1~1.4번 더 걸려, 그 꼴만 내도 봇 상대 79~86%. 숫자가 다르면 가장 어려운 10%도 +0.3번
const EQ_LEN=7,EQ_ROUNDS=6,EQ_SETS=3,EQ_KEYS='0123456789+-*/=';
const EQ_SHOW={'+':'+','-':'−','*':'×','/':'÷','=':'='};
const eqShow=s=>[...s].map(c=>EQ_SHOW[c]||c).join('');
// 한 쪽 모양(틀리면 이유 글)
function eqShape(s){
  if(!/[-+*/]/.test(s))return"'=' 양쪽에 연산 기호가 하나씩 있어야 합니다";
  if(/^[-+*/]|[-+*/]$|[-+*/]{2}/.test(s))return'기호가 맨 앞·뒤에 오거나 이어질 수 없습니다';
  if(/(^|[-+*/])0\d/.test(s))return'0으로 시작하는 수는 쓸 수 없습니다';
  return'';
}
// 한 쪽 값(틀리면 이유 글). 곱셈·나눗셈 먼저, 나눗셈은 나누어떨어질 때만
function eqVal(s){
  const t=s.match(/\d+|[-+*/]/g);let acc=0,sign=1,cur=+t[0];
  for(let i=1;i<t.length;i+=2){const o=t[i],n=+t[i+1];
    if(o==='*')cur*=n;else if(o==='/'){if(n===0||cur%n)return'나누어떨어지지 않아요';cur/=n}
    else{acc+=sign*cur;sign=o==='+'?1:-1;cur=n}}
  acc+=sign*cur;
  return acc<0?'음수가 될 수 없어요':acc;
}
// 맞는 식이면 '', 아니면 이유
function eqWhy(s){
  if(typeof s!=='string'||s.length!==EQ_LEN)return'7칸을 모두 채우세요';
  if([...s].some(c=>!EQ_KEYS.includes(c)))return'쓸 수 없는 글자가 있어요';
  const p=s.split('=');if(p.length!==2)return"'='는 딱 하나여야 합니다";
  const w=eqShape(p[0])||eqShape(p[1]);if(w)return w;
  const d=s.match(/\d/g);if(new Set(d).size!==d.length)return'같은 숫자는 한 번만 쓸 수 있어요';
  const a=eqVal(p[0]),b=eqVal(p[1]);
  if(typeof a==='string')return a;if(typeof b==='string')return b;
  return a===b?'':`양쪽 값이 다릅니다(${jo(String(a),"과","와")} ${b})`;
}
const eqOk=s=>eqWhy(s)==='';
let EQ_ALL=null;
function eqAll(){
  if(EQ_ALL)return EQ_ALL;EQ_ALL=[];const D='0123456789',O='+-*/';
  for(const a of D)for(const o of O)for(const b of D){const l=a+o+b;if(a===b||typeof eqVal(l)==='string')continue;
    for(const c of D)for(const q of O)for(const d of D){const s=l+'='+c+q+d;if(eqOk(s))EQ_ALL.push(s)}}
  return EQ_ALL;
}
// 칸마다 힌트: 2 맞음(자리까지) · 1 자리 다름 · 0 없음. 같은 글자가 정답보다 많으면 남는 쪽(뒤쪽)은 없음
function eqHint(g,a){
  const h=[0,0,0,0,0,0,0],cnt={};
  for(let i=0;i<EQ_LEN;i++){if(g[i]===a[i])h[i]=2;else cnt[a[i]]=(cnt[a[i]]||0)+1}
  for(let i=0;i<EQ_LEN;i++)if(h[i]!==2&&cnt[g[i]]){h[i]=1;cnt[g[i]]--}
  return h;
}
const eqGreens=h=>h.filter(x=>x===2).length;
function eqNew(R,players){
  if(players.length!==2)throw new Error('수식 맞히기는 2명');
  return{R,set:0,round:0,over:false,sets:[],
    P:players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,wins:0,greens:0,secret:null,past:[],G:[],C:null,prev:null,mood:R()}))};
}
// 새 판: 정답 둘을 받는다(맞는 식만)
function eqStart(S,secrets){
  if(S.over)throw new Error('이미 끝남');
  for(const p of S.P){const s=secrets[p.id];if(!eqOk(s))throw new Error(p.id+' 틀린 정답 '+s);p.secret=s;p.G=[];p.C=null;p.prev=null;p.mood=S.R()}
  S.round=0;
}
// 봇 성격: keep = 힌트 한 칸을 기억할 확률, err = 방금 받은 힌트를 통째로 놓칠 확률, hunt = 상대가 전에 냈던 정답이 아직 후보면 먼저 넣어 볼 확률
// 판마다 mood로 세기를 흔든다(사람이 버릇을 외우지 못하게)
const EQ_STY={greedy:{keep:.95,err:.06,hunt:.5},safe:{keep:.96,err:.04,hunt:.3},calc:{keep:.98,err:.02,hunt:.6},bluff:{keep:.92,err:.08,hunt:.4},
  loyal:{keep:.95,err:.05,hunt:.3},fox:{keep:.95,err:.06,hunt:.8},coward:{keep:.92,err:.06,hunt:.2}};
const EQ_K={shake:.1};
// 힌트를 받고 후보를 좁힌다. 칸마다 keep 확률로만 기억(놓친 칸은 안 따짐) — 정답은 늘 후보에 남는다
function eqLearn(S,p,g,h){
  const st=EQ_STY[p.type]||EQ_STY.calc,keep=Math.min(1,st.keep*(1-EQ_K.shake+2*EQ_K.shake*p.mood));
  const C=p.C||eqAll(),m=[];for(let i=0;i<EQ_LEN;i++)if(S.R()<keep)m.push(i);
  p.prev=C;p.C=C.filter(x=>{if(x===g)return false;const hx=eqHint(g,x);for(const i of m)if(hx[i]!==h[i])return false;return true});
}
function eqBot(S,p){
  const st=EQ_STY[p.type]||EQ_STY.calc,R=S.R,o=S.P.find(x=>x!==p),C=p.C||eqAll(),tried=new Set(p.G.map(x=>x.g));
  // 상대 버릇 맞받기: 전에 냈던 정답이 아직 후보면 넣어 본다
  const hs=o.past.filter(x=>!tried.has(x)&&C.includes(x));
  if(hs.length&&R()<st.hunt)return hs[hs.length-1];
  // 방금 힌트를 놓침: 한 단계 전 후보에서 고른다
  const L=p.prev&&R()<st.err*(1-EQ_K.shake+2*EQ_K.shake*p.mood)?p.prev.filter(x=>!tried.has(x)):C;
  return(L.length?L:C)[Math.floor(R()*(L.length||C.length))];
}
const eqBotSecret=S=>{const A=eqAll();return A[Math.floor(S.R()*A.length)]};
// 한 라운드: 둘이 동시에 낸 추측(맞는 식만). 판이 끝나면 {winner|null, why}
// hints(온라인): 심판이 준 힌트 {id:[0|1|2…]} — 상대 정답을 모르는 기기용. 맞힘 = 초록 7칸(정답과 같음과 같은 뜻)
function eqPlay(S,guesses,hints){
  if(S.over||!S.P[0].secret)throw new Error('판이 없음');
  const res={round:S.round+1,rows:{},end:null};
  for(const p of S.P){const g=guesses[p.id];if(!eqOk(g))throw new Error(p.id+' 틀린 추측 '+g);
    const o=S.P.find(x=>x!==p),h=hints?hints[p.id]:eqHint(g,o.secret);p.G.push({g,h});p.greens+=eqGreens(h);res.rows[p.id]={g,h}}
  S.round++;
  const ok=S.P.filter(p=>eqGreens(res.rows[p.id].h)===EQ_LEN);
  let w=null,why=null;
  if(ok.length===2)why='both';
  else if(ok.length===1){w=ok[0];why='solve'}
  else if(S.round>=EQ_ROUNDS){const[a,b]=S.P.map(p=>eqGreens(res.rows[p.id].h));why='limit';w=a>b?S.P[0]:b>a?S.P[1]:null}
  if(why){
    if(w)w.wins++;
    S.sets.push({winner:w?w.id:null,why,rounds:S.round,secrets:Object.fromEntries(S.P.map(p=>[p.id,p.secret])),G:Object.fromEntries(S.P.map(p=>[p.id,p.G]))});
    for(const p of S.P)p.past.push(p.secret);
    S.set++;S.over=S.P.some(p=>p.wins>=2)||S.set>=EQ_SETS;
    res.end={winner:w?w.id:null,why};
  }else for(const p of S.P)eqLearn(S,p,res.rows[p.id].g,res.rows[p.id].h);
  return res;
}
// 순위: 이긴 판 → 모든 추측의 맞음 칸 합 → 무작위
function eqRank(S){return shuffle(S.P.slice(),S.R).sort((a,b)=>b.wins-a.wins||b.greens-a.greens).map(p=>p.id)}
function eqSim(R,players){
  const S=eqNew(R,players);
  while(!S.over){eqStart(S,Object.fromEntries(S.P.map(p=>[p.id,eqBotSecret(S)])));let r;do r=eqPlay(S,Object.fromEntries(S.P.map(p=>[p.id,eqBot(S,p)])));while(!r.end)}
  const score={};for(const p of S.P)score[p.id]=p.wins;const o=eqRank(S);return{order:o,tie:eqTie(S,o),score};
}
// 판 기록: 판마다 두 정답과 번째마다 두 사람의 추측·맞음 칸 수(판 도중엔 상대 추측이 마지막 것만 보임). N(id)=보일 이름
function eqReview(S,N){
  const[a,b]=S.P,o=['추측 뒤 숫자 = 맞음 칸 수(7이면 정답)'];
  S.sets.forEach((x,k)=>{
    o.push(`${k+1}판 → ${x.winner?N(x.winner)+' 승':'무승부'} · 정답 ${N(a.id)} ${eqShow(x.secrets[a.id])} · ${N(b.id)} ${eqShow(x.secrets[b.id])}`);
    for(let r=0;r<x.rounds;r++)o.push(`  ${r+1}번째 `+[a,b].map(p=>{const g=x.G[p.id][r];return`${N(p.id)} ${eqShow(g.g)} ${eqGreens(g.h)}`}).join(' · '))});
  return o;
}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const eqTie=(S,o)=>{const c=(a,b)=>b.wins-a.wins||b.greens-a.greens,P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
const EXPORT={eqTie,eqReview,EQ_LEN,EQ_ROUNDS,EQ_SETS,EQ_STY,EQ_K,eqShow,eqShape,eqVal,eqWhy,eqOk,eqAll,eqHint,eqGreens,eqNew,eqStart,eqLearn,eqBot,eqBotSecret,eqPlay,eqRank,eqSim};
// CORE END

const LINES={greedy:['한 번에 끝내 주지.','다음 줄에 맞힌다.'],safe:['천천히, 확실하게요.','아닌 건 지워 가요.'],calc:['후보가 줄고 있습니다.','남은 경우를 셉니다.'],
  bluff:['벌써 다 보이는데?','이번에 끝낸다!'],loyal:['힌트대로 갑니다.','하나씩 정직하게요.'],fox:['전에 낸 식, 기억나?','버릇이 보이네.'],coward:['이, 이거 맞나요…','틀리면 어쩌죠…']};
const HC=['eqguess-miss','eqguess-near','eqguess-hit'];
const CELL=(c,h,x='')=>`<span class="eqguess-c${h!=null?' '+HC[h]:''}${x}">${c?esc(eqShow(c)):''}</span>`;
const ROW=(s,h,x='')=>`<div class="eqguess-row${x}">${[...Array(EQ_LEN)].map((_,i)=>CELL(s[i],h?h[i]:null)).join('')}</div>`;

LS.register({
  id:'eqguess',title:'수식 맞히기',cat:'cliff',players:2,range:[2,2],sim:eqSim,
  desc:'7칸 수식을 몰래 정하고, 동시에 상대 수식을 추측하는 1:1. 3판 2선승.',
  goal:'상대 수식을 먼저 맞혀 3판 2선승',
  core:['둘 다 몰래 7칸 수식을 정해요. 예) 2×6=3+9, 숫자 넷은 모두 달라요.','동시에 상대 수식을 추측하면 칸마다 맞음·자리 다름·없음이 켜져요.','먼저 맞히면 그 판 승리. 6번 안에 못 맞히면 맞음 칸 많은 쪽.'],
  // 참고표 창(index.html이 띄움): 예시 줄은 eqHint로 바로 칠한다
  ref:`<h4>힌트 칸 뜻</h4><p class="mu">정답이 2×6=3+9일 때 2×9=3×6을 추측하면</p>
<div class="eqguess-mini">${eqHint('2*9=3*6','2*6=3+9').map((h,i)=>`<span class="eqguess-c ${['eqguess-miss','eqguess-near','eqguess-hit'][h]}">${eqShow('2*9=3*6'[i])}</span>`).join('')}</div>
<table><tr><td>금색&nbsp;칸</td><td>맞음: 그 자리에 그 글자 (2 × = 3)</td></tr><tr><td>금&nbsp;테두리</td><td>정답에 있지만 자리가 달라요 (9, 6)</td></tr><tr><td>흐린&nbsp;칸</td><td>없음. 같은 글자를 정답보다 많이 넣으면 남는 칸도 흐려요 (뒤의 ×)</td></tr></table>
<h4>계산</h4><ul><li>꼴은 숫자○숫자=숫자○숫자, 숫자 넷은 모두 달라요.</li><li>× ÷를 먼저 계산해요. ÷는 나누어떨어질 때만 써요.</li><li>음수, 0으로 시작하는 수는 안 돼요.</li></ul>`,
  rules:`<ol><li>둘 다 7칸 수식을 몰래 정답으로 정해요. 꼴은 <b>숫자○숫자=숫자○숫자</b>(○는 + − × ÷), 숫자 넷은 <b>모두 달라야</b> 해요. 예) 2×6=3+9</li>
<li>×·÷를 먼저 계산하고, ÷는 나누어떨어질 때만 써요. 음수와 0으로 시작하는 수는 안 돼요.</li>
<li>매 라운드 둘이 <b>동시에</b> 상대 정답을 추측해요. 추측도 맞는 식이어야 해요.</li>
<li>칸마다 힌트: <b>금색 칸</b> 맞음(자리까지) · <b>금 테두리</b> 자리 다름 · <b>흐린 칸</b> 없음. 같은 글자를 정답보다 많이 넣으면 남는 쪽은 없음이에요.</li>
<li>먼저 맞히면 그 판 승리, 같은 라운드에 둘 다 맞히면 무승부 판. 6번 안에 아무도 못 맞히면 마지막 추측의 맞음 칸이 많은 쪽이 이겨요.</li>
<li><b>3판 2선승</b>. 무승부 판은 다시 하지 않아요. 3판 뒤 이긴 판이 같으면 모든 추측의 맞음 칸 합이 많은 쪽이 이겨요.</li></ol>`,
  intro:{kick:'CLIFF 09',slides:[
    {art:`<div class="tcard"><div class="kick">CLIFF 09</div><div class="tt serif">수식 맞히기</div><div class="ts">CLIFF MATCH · 1:1</div><div class="ln2"></div></div>`,line:'벼랑 끝 아홉 번째 게임을 소개하겠습니다.'},
    {art:`<div class="eqguess-demo">${ROW('2*6=3+9',null,' eqguess-big')}</div>`,
     line:'두 분 모두 일곱 칸짜리 수식을 몰래 정답으로 정합니다.',memo:'숫자○숫자=숫자○숫자 꼴, 숫자 넷은 모두 달라야 합니다.'},
    {art:`<div class="eqguess-face">${mono(CAST[0])}<span>?</span><span class="eqguess-vs">VS</span><span>?</span>${mono(CAST[3])}</div>`,
     line:'매 라운드 두 분이 동시에 상대의 정답을 추측합니다.',memo:'추측도 계산이 맞는 식이어야 낼 수 있습니다.'},
    {art:`<div class="eqguess-demo"><small>정답 2×6=3+9 · 추측</small>${ROW('4*3=7+5',[0,2,1,2,0,2,0],' eqguess-big')}</div>`,
     line:'칸마다 힌트가 켜집니다. 금색은 맞음, 금 테두리는 자리 다름, 흐린 칸은 없음입니다.',memo:'3은 정답에 있지만 자리가 다릅니다.'},
    {art:`<div class="tlw"><div class="tl"><span>먼저 맞힘</span>›<span>그 판 승리</span></div><div class="tlb">6번 안에 못 맞히면 마지막 맞음 칸이 많은 쪽</div></div>`,
     line:'먼저 맞히는 쪽이 그 판을 가져갑니다. 같은 라운드에 둘 다 맞히면 무승부입니다.'},
    {art:`<div class="tlw"><div class="castrow">${mono(CAST[0])}<span class="eqguess-vs">VS</span>${mono(CAST[3])}</div><div class="kick">1 : 1</div></div>`,line:'그럼, 게임을 시작하겠습니다.',memo:'3판 뒤 같으면 모든 추측의 맞음 칸 합으로 가립니다.'},
  ]},
  css:`.eqguess-top{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:6px;align-items:center;margin-bottom:6px}
.eqguess-pl{display:flex;align-items:center;gap:6px;border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:4px 7px;min-width:0}
.eqguess-pl.eqguess-me{border-color:rgba(236,210,154,.4)}
.eqguess-pl b{flex:1;min-width:0;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.eqguess-dots{font-size:12px;letter-spacing:2px;color:var(--mu);white-space:nowrap}.eqguess-dots i{font-style:normal;color:var(--gold2)}
.eqguess-vs{font-size:11px;font-weight:900;color:var(--gold);letter-spacing:.08em;white-space:nowrap}
.eqguess-sec{display:flex;align-items:center;justify-content:space-between;gap:6px;min-height:24px;margin-bottom:6px;font-size:11.5px;color:var(--mu)}
.eqguess-sec>span{display:flex;align-items:center;gap:5px;min-width:0;white-space:nowrap}
.eqguess-sec b{color:var(--gold2);font-size:13px;letter-spacing:.04em}
.eqguess-sec em{font-style:normal;max-width:52px;overflow:hidden;text-overflow:ellipsis}
.eqguess-mini{display:inline-grid;grid-template-columns:repeat(7,15px);gap:2px}
.eqguess-mini .eqguess-c{height:20px;font-size:12px;border-radius:4px}
.eqguess-bd{display:grid;gap:4px}
.eqguess-row{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;max-width:320px;width:100%;margin:0 auto}
.eqguess-c{display:grid;place-items:center;height:30px;border:1px solid var(--line);border-radius:7px;background:#15151a;color:var(--gold2);font-size:17px;font-weight:900;line-height:1;font-variant-numeric:tabular-nums}
.eqguess-c.eqguess-hit{background:linear-gradient(180deg,var(--gold2),var(--gold));border-color:var(--gold2);color:#1a140a}
.eqguess-c.eqguess-near{border:2px solid var(--gold2);background:#1d1910}
.eqguess-c.eqguess-miss{opacity:.35;color:var(--mu);border-color:rgba(255,255,255,.08)}
.eqguess-row.eqguess-empty .eqguess-c{border-style:dashed;border-color:rgba(255,255,255,.08);background:transparent}
.eqguess-row.eqguess-in .eqguess-c{border-color:rgba(236,210,154,.45)}
.eqguess-row.eqguess-in .eqguess-c.eqguess-cur{border-color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.3)}
.eqguess-msg{height:16px;line-height:16px;margin-top:4px;font-size:11.5px;color:var(--mu);text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.eqguess-msg.eqguess-bad{color:var(--red)}.eqguess-msg.eqguess-ok{color:var(--gold2)}
.eqguess-talk{margin-top:6px}
.eqguess-kp{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:5px;margin-top:8px}
.eqguess-kp button{height:42px;min-width:0;border:1px solid var(--line);border-radius:9px;background:linear-gradient(180deg,#1b1b22,#111116);color:var(--gold2);font-size:19px;font-weight:800;padding:0}
.eqguess-kp button.eqguess-del{grid-column:span 3;font-size:14px}
.eqguess-kp button.eqguess-hit{background:linear-gradient(180deg,var(--gold2),var(--gold));color:#1a140a;border-color:var(--gold2)}
.eqguess-kp button.eqguess-near{border:2px solid var(--gold2)}
.eqguess-kp button.eqguess-miss{opacity:.35}
.eqguess-kp button:disabled{opacity:.25;cursor:default}
.eqguess-demo{display:grid;gap:8px;justify-items:center;width:260px}.eqguess-demo small{font-size:12px;color:var(--mu)}
.eqguess-big .eqguess-c{height:40px;font-size:21px}
.eqguess-face{display:flex;align-items:center;gap:10px}.eqguess-face>span:not(.eqguess-vs){width:40px;height:40px;border:1px solid var(--line);border-radius:8px;display:grid;place-items:center;font-weight:900;color:#b9a0f5;background:#15151a}
@media (max-height:740px){.eqguess-c{height:24px;font-size:15px}.eqguess-bd,.eqguess-row{gap:3px}.eqguess-kp{margin-top:6px}.eqguess-kp button{height:40px}.eqguess-talk{margin-top:4px}.eqguess-talk .talk{height:52px}.eqguess-msg{margin-top:3px}.eqguess-sec{margin-bottom:5px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    const S=eqNew(ctx.R,ctx.players),me=S.P.find(p=>p.me),op=S.P.find(p=>!p.me),oi=ctx.players.find(p=>p.id===op.id),mi=ctx.players.find(p=>p.me);
    const MN=mi.name==='나'?'당신':mi.name,ON=oi.name;
    const line=async(id,t)=>{ctx.say(id,t);await ctx.wait(900+40*t.length)}; // 읽을 틈: 0.9초 + 글자당 0.04초
    ctx.body.innerHTML=`<div class="eqguess-top"></div><div class="eqguess-sec"></div><div class="eqguess-bd"></div><div class="eqguess-msg"></div><div class="eqguess-talk"></div><div class="eqguess-kp"></div>`;
    const q=s=>ctx.body.querySelector(s);
    q('.eqguess-talk').appendChild(ctx.talk);
    let mode=null,typed='',showOp=false,setting=false; // mode: 'set' 정답 정하기 · 'guess' 추측 · null 기다림. setting: 새 판 정답을 정하는 동안(판이 비어 보임)
    const dots=w=>`<span class="eqguess-dots" aria-label="${w}승">${[0,1].map(i=>i<w?'<i>●</i>':'○').join('')}</span>`;
    const drawTop=()=>{q('.eqguess-top').innerHTML=`<div class="eqguess-pl eqguess-me">${mono(mi,1)}<b>${esc(mi.name)}</b>${dots(me.wins)}</div><span class="eqguess-vs">${Math.min(S.set+(showOp?0:1),EQ_SETS)}/${EQ_SETS}판</span><div class="eqguess-pl">${mono(oi,1)}<b>${esc(ON)}</b>${dots(op.wins)}</div>`};
    const drawSec=()=>{const last=op.G[op.G.length-1];
      q('.eqguess-sec').innerHTML=`<span>내 정답 <b>${setting?'정하는 중':me.secret?esc(eqShow(me.secret)):'—'}</b></span>`+
        (showOp?`<span><em>${esc(ON)}</em> 정답 <span class="eqguess-mini">${[...op.secret].map(c=>CELL(c,2)).join('')}</span></span>`
        :`<span><em>${esc(ON)}</em> 추측 <span class="eqguess-mini" aria-label="${last?esc(eqShow(last.g)):'아직 없음'}">${[...Array(EQ_LEN)].map((_,i)=>last?CELL(last.g[i],last.h[i]):CELL('',null)).join('')}</span></span>`)};
    const drawBd=()=>{const G=setting?[]:me.G,k=G.length,inp=k<EQ_ROUNDS,rows=[];
      for(let i=0;i<EQ_ROUNDS-k-(inp?1:0);i++)rows.push(ROW('',null,' eqguess-empty'));
      for(const x of G)rows.push(`<div class="eqguess-row" aria-label="${esc(eqShow(x.g))} 맞음 ${eqGreens(x.h)}칸">${[...x.g].map((c,i)=>CELL(c,x.h[i])).join('')}</div>`);
      if(inp)rows.push(`<div class="eqguess-row eqguess-in">${[...Array(EQ_LEN)].map((_,i)=>CELL(typed[i]||'',null,mode&&i===typed.length?' eqguess-cur':'')).join('')}</div>`);
      q('.eqguess-bd').innerHTML=rows.join('')};
    // 자판: 내가 받은 힌트를 글자마다 가장 좋은 것으로 칠한다(맞음 > 자리 다름 > 없음)
    const drawKp=()=>{const st={};if(!setting)for(const x of me.G)[...x.g].forEach((c,i)=>{st[c]=Math.max(st[c]??-1,x.h[i])});
      const full=typed.length>=EQ_LEN,key=(c,lab)=>`<button data-c="${c}" class="${st[c]!=null?HC[st[c]]:''}" aria-label="${lab||eqShow(c)}"${!mode||full?' disabled':''}>${esc(eqShow(c))}</button>`;
      q('.eqguess-kp').innerHTML=[...'12345+'].map(c=>key(c,c==='+'?'더하기':0)).join('')+[...'67890-'].map(c=>key(c,c==='-'?'빼기':0)).join('')+
        key('*','곱하기')+key('/','나누기')+key('=','같다')+`<button data-c="del" class="eqguess-del" aria-label="한 칸 지우기"${mode&&typed?'':' disabled'}>⌫ 지우기</button>`};
    const sync=()=>{const m=q('.eqguess-msg'),w=typed.length===EQ_LEN?eqWhy(typed):null,go=ctx.bar.querySelector('.eqguess-go');
      m.className='eqguess-msg'+(w?' eqguess-bad':w===''?' eqguess-ok':'');
      m.textContent=!mode?'':w===null?(typed?`${typed.length}/${EQ_LEN}칸`:mode==='set'?'숫자○숫자=숫자○숫자 · 숫자 넷은 모두 달라요':'자판으로 상대 정답을 추측해 7칸을 넣으세요'):w||'맞는 식이에요';
      if(go){go.disabled=w!=='';go.textContent=w===''?(mode==='set'?'이 식을 정답으로':'이 식으로 추측'):w?'맞지 않는 식':`${typed.length}/${EQ_LEN}칸`}};
    const draw=()=>{drawTop();drawSec();drawBd();drawKp();sync()};
    q('.eqguess-kp').onclick=e=>{const t=e.target.closest('button');if(!t||t.disabled||!mode)return;const c=t.dataset.c;
      if(c==='del')typed=typed.slice(0,-1);else if(typed.length<EQ_LEN&&EQ_KEYS.includes(c))typed+=c;else return;
      drawBd();drawKp();sync()};
    const ask=m=>ctx.input(res=>{mode=m;typed='';
      ctx.hint(m==='set'?'정답 수식을 만드세요. 숫자 넷은 모두 달라야 해요.':'상대 정답을 추측하세요. 맞는 식만 낼 수 있어요.');
      ctx.bar.innerHTML=(m==='set'?'<button class="btn ghost eqguess-rnd">무작위로 만들기</button>':'')+'<button class="btn eqguess-go"></button>';
      const rb=ctx.bar.querySelector('.eqguess-rnd');if(rb)rb.onclick=()=>{typed=eqBotSecret({R:Math.random});drawBd();drawKp();sync()};
      ctx.bar.querySelector('.eqguess-go').onclick=()=>{if(!eqOk(typed))return;const v=typed;mode=null;typed='';ctx.hint('');ctx.bar.innerHTML='';res(v)};
      draw()});
    const next=async t=>{if(ctx.auto)await ctx.wait(120);else await ctx.input(res=>{ctx.bar.innerHTML=`<button class="btn">${t}</button>`;ctx.bar.firstChild.onclick=()=>res()});ctx.bar.innerHTML=''};
    draw();
    ctx.card({kick:'CLIFF 09',big:'수식 맞히기',sm:`7칸 수식 · ${EQ_ROUNDS}번 안에 · 3판 2선승`});
    await ctx.wait(1900);
    while(!S.over){
      const n=S.set+1;showOp=false;
      ctx.pill(`${n}판 · 정답 정하기`);ctx.picked(null);setting=true;draw();
      await line(null,n===1?'정답 수식을 몰래 만드십시오. 숫자 넷은 모두 달라야 합니다.':`${n}번째 판입니다. 새 정답을 만드십시오.`);
      // 정답: 각자 숨김(hide — 정한 사람·방장만 앎). 상대 정답을 모르는 기기는 eqStart에 내 식을 임시로 넣고 판 끝 공개 때 바꾼다
      const sk={hide:true,ok:v=>typeof v==='string'&&eqOk(v)};
      const mine=await ctx.act(me.id,'s'+n,async()=>ctx.auto?(await ctx.wait(100),eqBotSecret(S)):ask('set'),sk);
      ctx.picked(me.id);const os=await ctx.act(op.id,'s'+n,async()=>{await ctx.think(op.id,700+ctx.R()*900);return eqBotSecret(S)},sk);if(os)ctx.picked(op.id);
      eqStart(S,{[me.id]:mine,[op.id]:os||mine});setting=false;draw();
      await line(null,'두 정답이 정해졌습니다. 동시에 추측하십시오.');
      let r;
      do{
        const k=S.round+1;ctx.pill(`${n}판 · ${k}/${EQ_ROUNDS}번째`);ctx.picked(null);
        if(k===EQ_ROUNDS)await line(null,'마지막 추측입니다. 맞음 칸이 많은 쪽이 이깁니다.');
        const og0=oi.type==='human'?null:eqBot(S,op); // 봇은 자기 힌트만 보고 고른다(내 추측과 상관없음). 사람이면 그 사람 값을 기다림
        const gk={secret:true,ok:v=>typeof v==='string'&&eqOk(v)},key='g'+n+'r'+k;
        const mg=await ctx.act(me.id,key,async()=>ctx.auto?(await ctx.wait(100),eqBot(S,me)):ask('guess'),gk);
        ctx.picked(me.id);ctx.bar.innerHTML=`<button class="btn" disabled>${esc(jo(ON,'이','가'))} 고르는 중…</button>`;draw();
        const og=await ctx.act(op.id,key,async()=>{await ctx.think(op.id,700+ctx.R()*900);return og0??eqBot(S,op)},gk);ctx.picked(op.id);ctx.bar.innerHTML='';
        // 힌트: 심판 값(자리 순서, '0120…' 7글자). 내 정답으로 계산되는 상대 힌트는 직접 확인
        const G2={[me.id]:mg,[op.id]:og},oix=S.P.indexOf(op);
        const hs=await ctx.act(null,'h'+n+'r'+k,()=>S.P.map(p=>eqHint(G2[p.id],S.P.find(x=>x!==p).secret).join('')),
          {ok:v=>Array.isArray(v)&&v.length===2&&v.every(x=>typeof x==='string'&&/^[012]{7}$/.test(x))&&v[oix]===eqHint(og,me.secret).join('')});
        r=eqPlay(S,G2,Object.fromEntries(S.P.map((p,j)=>[p.id,[...hs[j]].map(Number)])));
        if(r.end){// 판 끝: 정답 둘 공개(심판). 모르던 상대 정답을 바꿔 넣는다
          const mix=S.P.indexOf(me),sv=await ctx.act(null,'S'+n,()=>S.P.map(p=>p.secret),{ok:v=>Array.isArray(v)&&v.length===2&&v.every(x=>typeof x==='string'&&eqOk(x))&&v[mix]===me.secret});
          op.secret=sv[oix];op.past[op.past.length-1]=op.secret;S.sets[S.sets.length-1].secrets[op.id]=op.secret}
        const mh=eqGreens(r.rows[me.id].h),oh=eqGreens(r.rows[op.id].h),w=r.end&&r.end.winner;
        if(r.end)showOp=true;
        draw();ctx.turn(null,r.end?(w?`${w===me.id?MN:ON} 판 승리`:'무승부 판'):`${k}번째 공개`);
        if(!r.end){
          ctx.say(null,`${MN} 맞음 ${mh}칸, ${ON} 맞음 ${oh}칸입니다.`);
          if(oi.type!=='human'&&TK(1,n,k)()<.35){await ctx.wait(900);const L=LINES[op.type]||LINES.calc;ctx.say(op.id,L[Math.floor(TK(2,n,k)()*L.length)])}
          await ctx.wait(ctx.auto?100:1300);
          continue;
        }
        const why=r.end.why;
        ctx.flash(w===me.id?'판 승리':w?'판 패배':'무승부 판',w===me.id?'good':w?'bad':'',
          why==='both'?'같은 라운드에 둘 다 맞혔습니다':why==='limit'?`마지막 맞음 ${mh}칸 대 ${oh}칸`:`${k}번째에 맞혔습니다`);
        await ctx.wait(1600);
        await line(null,(why==='solve'?`${jo(w===me.id?MN:ON,'이','가')} 먼저 맞혔습니다. `:why==='both'?'둘 다 맞혀 무승부입니다. ':`아무도 못 맞혔습니다. `)+`${ON}의 정답은 ${eqShow(op.secret)}입니다.`);
        if(!S.over)await next('다음 판');
      }while(!r.end);
    }
    // 순위: 동점이면 무작위라 1위 자리를 심판 값으로(두 기기가 같게)
    const w0=await ctx.act(null,'rk',()=>{const top=eqRank(S)[0];return S.P.findIndex(p=>p.id===top)},{ok:v=>(v===0||v===1)&&(S.P[1-v].wins-S.P[v].wins||S.P[1-v].greens-S.P[v].greens)<=0}); // 동점이면 eqRank가 부를 때마다 다시 섞여 -1이 나와 판이 멈췄음 → 한 번만 부름(12-18)
    const order=[S.P[w0].id,S.P[1-w0].id],win=order[0]===me.id,score={[me.id]:me.wins,[op.id]:op.wins},dr=me.wins===op.wins&&me.greens===op.greens; // 이긴 판·맞음 칸 합까지 같으면 무승부(12-18 점검 19번)
    ctx.turn(null,dr?'무승부':`${win?mi.name:ON} 승리`);
    ctx.flash(dr?'무승부':win?'최종 승리':'최종 패배',dr?'':win?'good':'bad',me.wins!==op.wins?`이긴 판 ${me.wins} 대 ${op.wins}`:`맞음 칸 합 ${me.greens} 대 ${op.greens}`);
    await ctx.wait(1600);
    if(!ctx.auto)await next('결과 보기');
    ctx.done({order,tie:eqTie(S,order),score,unit:'판',draw:dr,mine:[['이긴 판',me.wins+'판'],['상대 이긴 판',op.wins+'판'],['맞음 칸 합',me.greens]],note:`${ON}의 정답: ${S.sets.map(x=>eqShow(x.secrets[op.id])).join(' · ')}`,review:eqReview(S,id=>id===me.id?'나':ON)});
  }
});
})();

;// ── games/flippoker.js
(()=>{
// CORE START — 뒤집힌 포커 규칙(화면과 상관없음, sim/flippoker.test.js가 이 구간을 읽는다)
// 카드: 0~51 정수. 숫자 = (c>>2)+2 (2~14, 14=A), 무늬 = c&3 (♠♥♦♣)
// 한 판: 12장을 4×3으로 8초 보여 주고 덮음 → 공용 1장 → 선·후 한 칸씩(고른 카드는 바로 공개) → 공용 2장 더 → 후·선 한 칸씩 → 공용 3장 + 내 2장으로 족보 비교
const FP_ROUNDS=5,FP_NEED=3,FP_N=12,FP_COLS=4,FP_SHOW=8000;
const FP_NAMES=['하이카드','원페어','투페어','트리플','스트레이트','플러시','풀하우스','포카드','스트레이트 플러시'];
const FP_RC=new Int8Array(15);
// 족보 값(정확히 5장): 값이 클수록 센 손. [종류, 비교 숫자 5개]를 15진수로 묶는다. 무늬는 플러시에만 쓰인다
function fpHv(cs){
  FP_RC.fill(0);let mask=0,fl=true;const s0=cs[0]&3;
  for(const c of cs){const r=(c>>2)+2;FP_RC[r]++;mask|=1<<r;if((c&3)!==s0)fl=false}
  let st=0;const lo=mask&-mask;
  if(mask===0x403C)st=5;else if(mask===lo*31)st=31-Math.clz32(lo)+4; // A-2-3-4-5는 5 높이 스트레이트
  const g=[];for(let r=14;r>=2;r--)if(FP_RC[r])g.push(FP_RC[r]*16+r);
  g.sort((a,b)=>b-a);
  const n0=g[0]>>4,n1=g.length>1?g[1]>>4:0,enc=(k,a)=>{let v=k;for(let i=0;i<5;i++)v=v*15+(a[i]||0);return v},rs=g.map(x=>x&15);
  if(st&&fl)return enc(8,[st]);
  if(n0===4)return enc(7,rs);
  if(n0===3&&n1===2)return enc(6,rs);
  if(fl)return enc(5,rs);
  if(st)return enc(4,[st]);
  if(n0===3)return enc(3,rs);
  if(n0===2&&n1===2)return enc(2,rs);
  return enc(n0===2?1:0,rs);
}
const fpCat=v=>Math.floor(v/759375); // 15^5
const fpName=v=>fpCat(v)===8&&Math.floor(v/50625)%15===14?'로열 플러시':FP_NAMES[fpCat(v)];
// 봇 기억: mem=카드 한 장을 기억할 확률(판마다 ±15% 흔들림), n=굴려 보는 횟수(실력), t=고를 때 흔들림, hi=큰 숫자 좋아함, kn=모르는 칸 싫어함(−면 모험)
const FP_BOT={greedy:{mem:.58,n:10,t:.1,hi:.08,kn:0},safe:{mem:.6,n:8,t:.08,hi:0,kn:.12},calc:{mem:.7,n:12,t:.04,hi:0,kn:0},bluff:{mem:.58,n:10,t:.1,hi:.04,kn:-.05},
  loyal:{mem:.62,n:8,t:.08,hi:0,kn:.04},fox:{mem:.65,n:10,t:.08,hi:0,kn:0},coward:{mem:.55,n:10,t:.05,hi:0,kn:.1}};
function fpNew(R,players){
  if(players.length!==2)throw new Error('뒤집힌 포커는 2명');
  return{R,round:0,first:Math.floor(R()*2),hist:[],cur:null,
    P:players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,wins:0,mem:new Set()}))};
}
// 봇이 이번 판에 기억한 칸(그 자리 사람처럼 칸마다 따로 기억하거나 놓친다)
// R: 기본 S.R. 화면 판은 fpDeal이 받은 방장만 아는 무작위(12-18 점검: 공개 S.R이면 친구 기기가 봇이 외운 칸을 계산했음)
function fpRemember(S,p,rate,R=S.R){
  const b=FP_BOT[p.type]||FP_BOT.calc,m=rate??Math.max(.25,Math.min(.9,b.mem*(.85+.3*R()))),s=new Set();
  for(let i=0;i<FP_N;i++)if(R()<m)s.add(i);
  return s;
}
// 새 판: 선(a)은 판마다 바뀐다. 고르는 차례 a,b,(공용 2장),b,a. R: 카드 섞을 무작위(기본 S.R, 온라인은 방장만 아는 ctx.hs — 12-18 점검: 공개 S.R로 섞어 친구 기기가 열기 전 공용 카드를 알았음)
function fpDeal(S,R=S.R){
  const d=shuffle(Array.from({length:52},(x,i)=>i),R),a=(S.first+S.round)%2;
  S.cur={grid:d.slice(0,FP_N),comm:d.slice(FP_N,FP_N+3),own:Array(FP_N).fill(null),k:0,seq:[a,1-a,1-a,a],hands:[[],[]]};
  for(const p of S.P)p.mem=fpRemember(S,p,undefined,R);
  return S.cur;
}
const fpOpen=S=>S.cur.k<2?1:3; // 열린 공용 카드 수
const fpWho=S=>S.cur.seq[S.cur.k]; // 지금 고를 사람(P 번호)
// 칸 가져가기: 남은 칸만, 차례인 사람만. 가져간 카드는 바로 둘 다 본다
function fpTake(S,i){
  const c=S.cur;if(!c||c.k>=4)throw new Error('고를 차례가 아님');
  if(!(Number.isInteger(i)&&i>=0&&i<FP_N)||c.own[i]!=null)throw new Error('고를 수 없는 칸 '+i);
  const pi=c.seq[c.k];c.own[i]=pi;c.hands[pi].push(c.grid[i]);c.k++;
  return pi;
}
function fpResolve(S){
  const c=S.cur;if(c.k<4)throw new Error('아직 다 안 고름');
  const v=c.hands.map(h=>fpHv(h.concat(c.comm))),w=v[0]>v[1]?0:v[1]>v[0]?1:-1;
  if(w>=0)S.P[w].wins++;
  const r={round:S.round+1,v,w,first:c.seq[0],hands:c.hands.map(h=>h.slice()),comm:c.comm.slice(),grid:c.grid.slice(),mem:S.P.map(p=>[...p.mem])};
  S.hist.push(r);S.round++;S.cur=null;return r;
}
const fpOver=S=>S.round>=FP_ROUNDS||S.P.some(p=>p.wins>=FP_NEED);
// 승자 P 번호(−1 = 무승부): 이긴 판이 많은 쪽, 같으면 마지막으로 판을 이긴 사람
function fpWinner(S){
  const[a,b]=S.P;if(a.wins!==b.wins)return a.wins>b.wins?0:1;
  for(let i=S.hist.length-1;i>=0;i--)if(S.hist[i].w>=0)return S.hist[i].w;
  return -1;
}
// 칸마다 이길 확률 어림: pi가 아는 것(기억한 칸·공개된 카드)만 쓴다. 모르는 칸·안 열린 공용 카드는 남은 카드에서 무작위로 채워 n번 굴린다.
// 남은 고르기는 둘 다 '아는 칸 중 가장 좋은 것'(상대는 내가 모르는 칸도 반쯤 안다고 친다). 모르는 칸은 다 같아 보여 하나로 잰다
function fpEval(S,pi,n=8){
  const c=S.cur,R=S.R,open=fpOpen(S),comm=c.comm.slice(0,open),mem=S.P[pi].mem,op=1-pi;
  const free=[],seen=new Set(comm.concat(c.hands[0],c.hands[1]));
  for(let i=0;i<FP_N;i++)if(c.own[i]==null){free.push(i);if(mem.has(i))seen.add(c.grid[i])}
  const U=[];for(let x=0;x<52;x++)if(!seen.has(x))U.push(x);
  const K=free.filter(i=>mem.has(i)),unk=free.filter(i=>!mem.has(i)),cand=K.slice();if(unk.length)cand.push(unk[0]);
  const rest=c.seq.slice(c.k+1),need=3-open+unk.length,sc=cand.map(()=>0),card=[],okn=[];
  for(const i of K)card[i]=c.grid[i];
  for(let s=0;s<n;s++){
    for(let j=0;j<need;j++){const t=j+Math.floor(R()*(U.length-j)),x=U[j];U[j]=U[t];U[t]=x}
    const cm=comm.concat(U.slice(0,3-open));unk.forEach((i,j)=>{card[i]=U[3-open+j];okn[i]=R()<.5});
    const vis=(q,i)=>mem.has(i)||(q===op&&okn[i]);
    // 한 장으로 손을 채울 때 가장 좋은 칸(볼 수 있는 칸이 없으면 아무 칸)
    const best1=(q,h,av)=>{let b=-1,bv=-1;for(const i of av)if(vis(q,i)){const v=fpHv(h.concat(card[i],cm));if(v>bv){bv=v;b=i}}return b>=0?b:av[0]};
    // 두 장 연달아(후가 공용 전·후로 두 번): 가장 좋은 짝. x를 뺀 짝 중 첫째를 찾게 미리 줄 세운다
    let pairs=null;
    if(rest.length===3){pairs=[];const av=free.filter(i=>vis(op,i));
      for(let a=0;a<av.length;a++)for(let b=a+1;b<av.length;b++)pairs.push([fpHv([card[av[a]],card[av[b]]].concat(cm)),av[a],av[b]]);
      pairs.sort((p,q)=>q[0]-p[0])}
    cand.forEach((x,ci)=>{
      const h=[c.hands[0].slice(),c.hands[1].slice()];h[pi].push(card[x]);let av=free.filter(i=>i!==x);
      if(pairs){const pr=pairs.find(p=>p[1]!==x&&p[2]!==x);
        const two=pr?[pr[1],pr[2]]:av.filter(i=>i!==x).slice(0,2);for(const i of two)h[op].push(card[i]);av=av.filter(i=>!two.includes(i));
        const m=best1(pi,h[pi],av);h[pi].push(card[m])}
      else for(const q of rest){const m=best1(q,h[q],av);h[q].push(card[m]);av=av.filter(i=>i!==m)}
      const v0=fpHv(h[pi].concat(cm)),v1=fpHv(h[op].concat(cm));sc[ci]+=v0>v1?1:v0===v1?.5:0;
    });
  }
  return{cand,p:sc.map(x=>x/n),unk,card};
}
// 고르기: 이길 확률 + 성격(큰 숫자 좋아함·모르는 칸 싫어함) + 흔들림 중 가장 큰 칸. 같은 점수는 무작위, 모르는 칸이면 모르는 칸 중 무작위
function fpChoose(S,pi,st){
  const b0=st||FP_BOT[S.P[pi].type]||FP_BOT.calc,e=fpEval(S,pi,b0.n||8),c=S.cur,R=S.R,b=b0;let best=[],bv=-1e9;
  e.cand.forEach((x,i)=>{const kn=S.P[pi].mem.has(x),r=kn?(c.grid[x]>>2)+2:8;
    const v=e.p[i]+(b.hi||0)*(r-8)/6-(kn?0:b.kn||0)+(b.t||0)*(R()+R()-1);
    if(v>bv+1e-9){bv=v;best=[x]}else if(v>bv-1e-9)best.push(x)});
  const x=best[Math.floor(R()*best.length)];
  return S.P[pi].mem.has(x)?x:e.unk[Math.floor(R()*e.unk.length)];
}
// 한 판을 끝까지(f(S,pi): 고를 칸, 없으면 봇)
function fpPlayRound(S,f){
  fpDeal(S);
  while(S.cur.k<4){const pi=fpWho(S);fpTake(S,f?f(S,pi):fpChoose(S,pi))}
  return fpResolve(S);
}
function fpRank(S){const w=fpWinner(S),ids=S.P.map(p=>p.id);return w<0?shuffle(ids,S.R):w===0?ids:ids.reverse()}
function fpSim(R,players){const S=fpNew(R,players);while(!fpOver(S))fpPlayRound(S);const score={};for(const p of S.P)score[p.id]=p.wins;const o=fpRank(S);return{order:o,tie:fpTie(S,o),score}}
// 판 기록: 판마다 두 사람의 카드·족보, 그리고 4×3 판 전체에 상대(봇)가 8초 동안 외운 칸(*). N(id)=보일 이름
function fpReview(S,N){
  const tx=c=>'♠♥♦♣'[c&3]+'2 3 4 5 6 7 8 9 10 J Q K A'.split(' ')[c>>2],o=[];
  for(const r of S.hist){
    o.push(`${r.round}판 선 ${N(S.P[r.first].id)} · 공용 ${r.comm.map(tx).join(' ')} → ${r.w<0?'비김':N(S.P[r.w].id)+' 승'}`);
    o.push('  '+S.P.map((p,i)=>`${N(p.id)} ${r.hands[i].map(tx).join(' ')} ${fpName(r.v[i])}`).join(' · '));
    S.P.forEach((p,i)=>{if(p.me||p.type==='human'||!r.mem)return; // 사람 자리·외운 칸을 모르는 기기(온라인 친구, r.mem=null)는 줄을 뺌
      o.push(`  ${jo(N(p.id),'이','가')} 외운 칸 *표 (${r.mem[i].length}/${FP_N})`);
      for(let y=0;y<FP_N;y+=FP_COLS)o.push('   '+r.grid.slice(y,y+FP_COLS).map((c,x)=>(tx(c)+(r.mem[i].includes(y+x)?'*':'')).padEnd(5)).join('').trimEnd())})}
  return o;
}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const fpTie=(S,o)=>{const c=(a,b)=>a!==b&&fpWinner(S)>=0,P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
const EXPORT={fpTie,fpReview,FP_ROUNDS,FP_NEED,FP_N,FP_COLS,FP_SHOW,FP_BOT,fpHv,fpCat,fpName,fpNew,fpRemember,fpDeal,fpOpen,fpWho,fpTake,fpResolve,fpOver,fpWinner,fpEval,fpChoose,fpPlayRound,fpRank,fpSim};
// CORE END

const SU='♠♥♦♣',SN=['스페이드','하트','다이아','클로버'],RK=r=>r===14?'A':r===13?'K':r===12?'Q':r===11?'J':String(r);
const CARD=(c,cls='')=>`<span class="flippoker-c${(c&3)===1||(c&3)===2?' flippoker-red':''}${cls?' '+cls:''}" role="img" aria-label="${SN[c&3]} ${RK((c>>2)+2)}"><b>${RK((c>>2)+2)}</b><i>${SU[c&3]}</i></span>`;
const BACK=(cls='')=>`<span class="flippoker-c flippoker-bk${cls?' '+cls:''}" role="img" aria-label="덮인 카드"></span>`;
const C=(r,s)=>(r-2)*4+s; // 소개 그림용
const DEMO=[C(14,0),C(7,1),C(9,3),C(12,2),C(3,0),C(9,1),C(13,3),C(5,2),C(11,0),C(2,1),C(10,2),C(6,3)];
const LINES={greedy:['큰 카드는 내 거야.','이 칸이 제일 좋아.'],safe:['아는 칸만 고를게요.','확실한 쪽으로요.'],calc:['계산대로 갑니다.','이 칸입니다.'],
  bluff:['감으로 간다!','아무거나 다 좋아!'],loyal:['봐 둔 칸이에요.','정직하게 고를게요.'],fox:['그 카드, 내가 가질게.','네가 원하던 거지?'],coward:['이, 이 칸이요…','틀려도 몰라요…']};
const RANKS=[['스트레이트 플러시','같은 무늬 연속 5장'],['포카드','같은 숫자 4장'],['풀하우스','3장 + 2장'],['플러시','같은 무늬 5장'],['스트레이트','연속 숫자 5장'],['트리플','같은 숫자 3장'],['투페어','2장 + 2장'],['원페어','같은 숫자 2장'],['하이카드','가장 높은 숫자']];

LS.register({
  id:'flippoker',title:'뒤집힌 포커',cat:'cliff',players:2,range:[2,2],sim:fpSim,
  desc:'8초 동안 본 카드 12장을 외워, 번갈아 한 칸씩 가져가 포커 족보를 겨루는 1:1 기억전.',
  goal:"외운 카드로 더 센 패 만들기",core:["카드 12장을 8초 보여 준 뒤 덮어요. 자리를 외워 두세요.","공용 카드가 열리면 둘이 번갈아 칸을 하나씩 가져가요.","공용 3장 + 내 2장의 포커 족보가 센 쪽이 판을 이겨요."],
  // 족보·참고표 창(index.html이 띄움). 예시 5장은 fpHv로 족보를 확인함(12-18)
  ref:`<h4>족보 (위가 높아요)</h4><table>${RANKS.map(([a,b],i)=>`<tr><td><b>${a}</b><br><span class="mu">${b}</span></td><td>${['9♠8♠7♠6♠5♠','7♠7♥7♦7♣ K♠','Q♠Q♥Q♦ 5♣5♠','A♥J♥8♥4♥2♥','10♠9♥8♦7♣6♠','8♠8♥8♦ K♣3♠','J♠J♥ 4♦4♣ A♠','10♠10♥ A♦7♣3♠','A♠J♥8♦6♣2♠'][i]}</td></tr>`).join('')}</table>
<h4>같은 족보끼리</h4><ul><li>족보를 만든 숫자가 높은 쪽이 이겨요. A가 가장 높고 2가 가장 낮아요.</li>
<li>투페어는 높은 페어 → 낮은 페어, 풀하우스는 3장 쪽 → 2장 쪽 순서로 봐요.</li>
<li>그래도 같으면 남은 카드를 큰 것부터 하나씩 비교해요. 플러시·하이카드는 5장 모두 큰 것부터예요.</li>
<li>5-4-3-2-A도 스트레이트예요(A를 1로 쳐서 가장 낮은 스트레이트). A♠K♠Q♠J♠10♠는 로열 플러시예요.</li>
<li>공용 3장 + 내 2장, 딱 5장으로 겨뤄요. 무늬에는 높낮이가 없고, 5장 숫자가 똑같으면 그 판은 비겨요.</li></ul>`,refT:'족보',
  rules:`<ol><li>카드 52장 중 <b>12장</b>을 4×3으로 깔아 <b>8초</b> 보여 주고 모두 덮어요.</li>
<li>공용 카드 1장이 열리면 <b>선</b>이 칸 하나를 골라요. 고른 카드는 바로 열리고 그 사람 것이 돼요. 이어서 후가 남은 칸 중 하나를 골라요.</li>
<li>공용 카드 2장이 더 열리면 이번엔 <b>후가 먼저</b>, 그다음 선이 한 칸씩 골라요. 남이 가져간 칸은 못 골라요.</li>
<li>공용 3장 + 내 2장, 5장으로 포커 족보를 겨뤄요. 무늬가 모두 같으면 플러시예요. 족보가 같으면 높은 숫자 순, 완전히 같으면 그 판은 비겨요.</li>
<li>족보: 스트레이트 플러시 › 포카드 › 풀하우스 › 플러시 › 스트레이트 › 트리플 › 투페어 › 원페어 › 하이카드.</li>
<li>${FP_ROUNDS}판 중 <b>${FP_NEED}판</b>을 먼저 이기면 승리. 판마다 선이 바뀌어요. ${FP_ROUNDS}판 뒤 이긴 판 수가 같으면 마지막으로 판을 이긴 사람이 이겨요.</li></ol>`,
  intro:{kick:'CLIFF 10',slides:[
    {art:`<div class="tcard"><div class="kick">CLIFF 10</div><div class="tt serif">뒤집힌 포커</div><div class="ts">CLIFF MATCH · 1:1</div><div class="ln2"></div></div>`,line:'벼랑 끝 열 번째 게임을 소개하겠습니다.'},
    {art:`<div class="flippoker-ig">${DEMO.map((c,i)=>CARD(c,'flippoker-nw" style="animation-delay:'+i*40+'ms')).join('')}</div>`,
     line:'카드 열두 장을 8초 동안 보여 드립니다.',memo:'그다음 모두 덮습니다. 어느 자리에 무엇이 있었는지 외워 두십시오.'},
    {art:`<div class="tlw"><div class="flippoker-icm"><small>공용</small>${CARD(C(9,0))}${BACK()}${BACK()}</div><div class="flippoker-ig">${DEMO.map((c,i)=>i===5?CARD(c,'flippoker-mine'):i===0?CARD(c,'flippoker-his'):BACK()).join('')}</div></div>`,
     line:'공용 카드 한 장이 열리면 선부터 칸을 하나씩 고릅니다.',memo:'고른 카드는 바로 공개되고 그 사람 것이 됩니다. 남이 가져간 칸은 고를 수 없습니다.'},
    {art:`<div class="tlw"><div class="flippoker-icm"><small>공용</small>${CARD(C(9,0))}${CARD(C(13,1))}${CARD(C(4,2))}</div><div class="tl"><span>후 한 칸</span>›<span>선 한 칸</span></div></div>`,
     line:'공용 카드 두 장이 더 열리면 이번엔 후부터 한 칸씩 고릅니다.',memo:'한 판에 각자 두 칸씩 가져갑니다.'},
    {art:`<div class="flippoker-rk">${RANKS.map(([a,b],i)=>`<div style="animation-delay:${i*50}ms"><b>${a}</b><span>${b}</span></div>`).join('')}</div>`,
     line:'공용 세 장과 내 두 장, 다섯 장으로 족보를 겨룹니다.',memo:'무늬도 따집니다. 족보가 같으면 높은 숫자가 이깁니다.'},
    {art:`<div class="tlw"><div class="castrow">${mono(CAST[0])}<span class="flippoker-vs">VS</span>${mono(CAST[6])}</div><div class="kick">1 : 1</div></div>`,line:`${FP_ROUNDS}판 중 세 판을 먼저 이기면 승리입니다. 그럼, 게임을 시작하겠습니다.`,memo:'끝까지 같으면 마지막으로 판을 이긴 사람이 이깁니다.'},
  ]},
  css:`
.flippoker-sc{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:6px;align-items:center;margin-bottom:6px}
.flippoker-pl{border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:5px 6px;min-width:0;display:grid;grid-template-columns:auto minmax(0,1fr);gap:3px 6px;align-items:center}
.flippoker-pl.flippoker-me{border-color:rgba(236,210,154,.4)}.flippoker-pl.flippoker-turn{box-shadow:0 0 0 2px rgba(236,210,154,.35)}
.flippoker-pl>b{font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.flippoker-pl>b small{font-size:11px;color:var(--gold);margin-left:4px;font-weight:800}
.flippoker-dots{font-style:normal;font-size:12px;color:var(--gold2);letter-spacing:1px;white-space:nowrap}
.flippoker-ph{grid-column:1/-1;display:flex;align-items:center;gap:4px;min-width:0;height:36px}
.flippoker-ph em{font-style:normal;font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;margin-left:2px}
.flippoker-ph em.flippoker-hn{color:var(--gold2);font-weight:800}
.flippoker-ph .flippoker-c{width:26px;height:36px}.flippoker-ph .flippoker-c b{font-size:13px}.flippoker-ph .flippoker-c i{font-size:11px}
.flippoker-vs{font-size:11px;font-weight:900;color:var(--gold);letter-spacing:.1em}
.flippoker-mid{display:flex;align-items:center;gap:8px;margin-bottom:6px}
.flippoker-cm{display:flex;align-items:center;gap:5px;flex:none}.flippoker-cm small,.flippoker-icm small{font-size:11px;color:var(--mu);margin-right:2px}
.flippoker-cm .flippoker-c{width:36px;height:50px}
.flippoker-msg{flex:1;min-width:0;font-size:12.5px;font-weight:800;color:var(--gold2);line-height:1.35;text-align:right}
.flippoker-tm{height:4px;border-radius:2px;background:rgba(255,255,255,.08);margin:0 0 6px;overflow:hidden}
.flippoker-tm i{display:block;height:100%;background:var(--gold);transform-origin:left}
.flippoker-tm i.flippoker-run{animation:flippoker-shrink linear forwards}
@keyframes flippoker-shrink{from{transform:scaleX(1)}to{transform:scaleX(0)}}
.flippoker-g{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:6px}
.flippoker-cell{position:relative;height:60px;padding:0;border:0;border-radius:8px;background:none;display:grid;place-items:center}
.flippoker-cell .flippoker-c{width:100%;height:100%;border-radius:8px}
.flippoker-cell .flippoker-c b{font-size:22px}.flippoker-cell .flippoker-c i{font-size:17px}
.flippoker-cell:disabled{cursor:default}
.flippoker-cell[aria-pressed="true"] .flippoker-c{box-shadow:0 0 0 3px var(--gold2),0 0 16px rgba(236,210,154,.5)}
.flippoker-cell.flippoker-can .flippoker-bk{border-color:rgba(236,210,154,.45)}
.flippoker-cell.flippoker-new .flippoker-c{animation:fin .35s backwards}
.flippoker-cell.flippoker-left .flippoker-c{opacity:.4}
.flippoker-tag{position:absolute;right:3px;top:3px;font-style:normal;font-size:11px;font-weight:900;line-height:1;padding:2px 4px;border-radius:5px;color:#1a140a;background:var(--gold2)}
.flippoker-tag.flippoker-his{color:#fff;background:var(--red)}
.flippoker-c{display:inline-flex;flex-direction:column;align-items:center;justify-content:center;flex:none;width:40px;height:56px;border-radius:6px;background:linear-gradient(180deg,#fbf6ea,#e4d9c2);color:#16161b;font-weight:900;line-height:1;box-shadow:0 2px 6px rgba(0,0,0,.55);border:1px solid transparent}
.flippoker-c b{font-size:16px}.flippoker-c i{font-style:normal;font-size:14px;margin-top:2px}
.flippoker-red{color:#c0322b}
.flippoker-bk{background:repeating-linear-gradient(45deg,#17151f,#17151f 5px,#1f1b2b 5px,#1f1b2b 10px);border-color:var(--line)}
.flippoker-c.flippoker-mine{box-shadow:0 0 0 2px var(--gold2)}.flippoker-c.flippoker-his{box-shadow:0 0 0 2px var(--red)}
.flippoker-nw{animation:fin .35s backwards}
.flippoker-ig{display:grid;grid-template-columns:repeat(4,40px);gap:5px}
.flippoker-icm{display:flex;align-items:center;gap:5px;justify-content:center;margin-bottom:8px}
.flippoker-rk{display:grid;gap:3px;width:250px}.flippoker-rk div{display:flex;justify-content:space-between;gap:8px;font-size:12px;padding:3px 8px;border:1px solid var(--line);border-radius:6px;animation:fin .35s backwards}
.flippoker-rk b{color:var(--gold2)}.flippoker-rk span{color:var(--mu);font-size:11px}
@media (max-height:740px){.flippoker-cell{height:52px}.flippoker-cm .flippoker-c{width:32px;height:44px}.flippoker-rk div{padding:2px 8px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    const S=fpNew(ctx.R,ctx.players),mi=S.P.findIndex(p=>p.me),oi=1-mi,me=S.P[mi],op=S.P[oi];
    // 온라인: 선·격자는 심판이 정해 공개, 공용 카드는 열 때 심판이 공개(그 전엔 방장 기기만 앎 — 섞기를 ctx.hs로 해서. 친구 기기는 ()=>0로 섞은 가짜 카드를 공개 값으로 바꾼다). 8초는 기기마다 따로 센다
    S.first=await ctx.act(null,'f',()=>S.first,{ok:v=>v===0||v===1});
    const cOk=x=>Number.isInteger(x)&&x>=0&&x<52&&!S.cur.grid.includes(x);
    const info=i=>ctx.players.find(p=>p.id===S.P[i].id),nm=i=>i===mi?'당신':info(i).name;
    ctx.body.innerHTML=`<div class="flippoker-sc"></div><div class="flippoker-mid"><div class="flippoker-cm"></div><div class="flippoker-msg"></div></div><div class="flippoker-tm"><i></i></div><div class="flippoker-g"></div>`;
    ctx.body.appendChild(ctx.talk);
    const q=s=>ctx.body.querySelector(s),g=q('.flippoker-g'),msg=q('.flippoker-msg'),tm=q('.flippoker-tm i');
    let phase='wait',sel=null,fresh=-1,last=null;
    const handName=pi=>{const c=S.cur||last;if(!c)return'';const h=c.hands[pi];if(h.length<2||(S.cur&&fpOpen(S)<3))return'';return fpName(fpHv(h.concat(c.comm)))};
    const drawSc=()=>{const c=S.cur||last,who=S.cur&&phase==='pick'?fpWho(S):-1;
      q('.flippoker-sc').innerHTML=[mi,null,oi].map(i=>{if(i==null)return'<span class="flippoker-vs">VS</span>';const p=S.P[i],h=c?c.hands[i]:[],hn=handName(i);
        return`<div class="flippoker-pl${i===mi?' flippoker-me':''}${who===i?' flippoker-turn':''}">${mono(info(i),1)}<b>${esc(info(i).name)}${c&&c.seq[0]===i?'<small>선</small>':''}</b>
          <div class="flippoker-ph">${[0,1].map(k=>h[k]!=null?CARD(h[k]):BACK()).join('')}${hn?`<em class="flippoker-hn">${hn}</em>`:`<em class="flippoker-dots" aria-label="${p.wins}승">${'●'.repeat(p.wins)}${'○'.repeat(Math.max(0,FP_NEED-p.wins))}</em>`}</div></div>`}).join('')};
    const drawCm=()=>{const c=S.cur||last,open=!c?0:S.cur?(phase==='show'?0:fpOpen(S)):3;q('.flippoker-cm').innerHTML='<small>공용</small>'+[0,1,2].map(k=>c&&k<open?CARD(c.comm[k]):BACK()).join('')};
    const drawG=(can=false)=>{const c=S.cur||last;if(!c){g.innerHTML='';return}
      g.innerHTML=c.grid.map((x,i)=>{const o=c.own[i],up=phase==='show'||phase==='end'||o!=null;
        const lab=o!=null?`${o===mi?'내':esc(info(o).name)} 카드 `:'';
        return`<button class="flippoker-cell${can&&o==null?' flippoker-can':''}${i===fresh?' flippoker-new':''}${phase==='end'&&o==null?' flippoker-left':''}" data-i="${i}" aria-pressed="${sel===i}"${can&&o==null?'':' disabled'} aria-label="${Math.floor(i/FP_COLS)+1}행 ${i%FP_COLS+1}열 ${up?lab+SN[x&3]+' '+RK((x>>2)+2):'덮인 칸'}">${up?CARD(x):BACK()}${o!=null?`<em class="flippoker-tag${o===mi?'':' flippoker-his'}">${o===mi?'나':esc(info(o).name[0])}</em>`:''}</button>`}).join('')};
    const draw=(can)=>{drawSc();drawCm();drawG(can)};
    const pace=t=>ctx.wait(900+40*t.length); // 대사 읽을 시간
    draw();
    ctx.card({kick:'CLIFF 10',big:'뒤집힌 포커',sm:`${FP_ROUNDS}판 중 ${FP_NEED}판 먼저 · 카드 12장을 8초 기억`});
    await ctx.wait(1900);
    while(!fpOver(S)){
      const k=S.round+1,HR=await ctx.hs('dl'+k);fpDeal(S,HR||(()=>0));if(!HR)for(const p of S.P)p.mem=new Set();last=null;sel=null;fresh=-1; // 친구 기기는 봇이 외운 칸을 모름
      const gs=await ctx.act(null,'g'+k,()=>S.cur.grid.map(c=>String(c).padStart(2,'0')).join(''),{ok:v=>typeof v==='string'&&/^\d{24}$/.test(v)&&v.match(/../g).every(x=>+x<52)&&new Set(v.match(/../g)).size===FP_N});
      S.cur.grid=gs.match(/../g).map(Number);
      const A=S.cur.seq[0];ctx.pill(`${k}/${FP_ROUNDS}판`);
      // 1) 8초 보여 주기
      phase='show';draw();msg.textContent='외우세요';
      let t=`${k}판, 선은 ${nm(A)}입니다. 카드 열두 장을 8초 동안 보여 드립니다.`;ctx.say(null,t);ctx.turn(null,'모두 외우는 중');
      tm.className='';void tm.offsetWidth;tm.style.animationDuration=FP_SHOW+'ms';tm.className='flippoker-run';
      for(let s=FP_SHOW/1000;s>0;s--){msg.textContent=`외우세요 · ${s}초`;await ctx.clock(1000)}
      S.cur.comm[0]=await ctx.act(null,'c'+k,()=>S.cur.comm[0],{ok:cOk});
      tm.className='';phase='hide';draw();msg.textContent='카드를 덮었어요';ctx.turn(null,'공용 카드 공개');
      // 2) 공용 1장 → 선·후 한 칸씩, 3) 공용 2장 더 → 후·선 한 칸씩
      ctx.say(null,'카드를 덮었습니다. 공용 카드 한 장을 엽니다.');await ctx.wait(1300);
      while(S.cur.k<4){
        const pi=fpWho(S),kk=S.cur.k;
        if(kk===2){const cb=await ctx.act(null,'e'+k,()=>S.cur.comm.slice(1),{ok:v=>Array.isArray(v)&&v.length===2&&v.every(cOk)&&v[0]!==v[1]&&!v.includes(S.cur.comm[0])});
          S.cur.comm[1]=cb[0];S.cur.comm[2]=cb[1];draw();msg.textContent='공용 카드 두 장 더';t=`공용 카드 두 장을 더 엽니다. 이번엔 ${nm(pi)}부터 고릅니다.`;ctx.say(null,t);await pace(t)}
        phase='pick';
        if(pi!==mi&&S.P[pi].type==='human'){draw();msg.textContent=`${jo(info(pi).name,'이','가')} 고르는 중`;ctx.turn(S.P[pi].id)}
        const cell=await ctx.act(S.P[pi].id,'p'+k+'n'+kk,async()=>{let cell;
        if(pi===mi&&!ctx.auto){
          sel=null;draw(true);msg.textContent=kk<2?'덮인 칸 하나를 고르세요':'마지막 한 칸을 고르세요';
          cell=await ctx.input(res=>{
            ctx.hint('가져갈 칸을 누르고 아래 단추로 정하세요.');
            ctx.bar.innerHTML='<button class="btn" disabled>칸을 고르세요</button>';const go=ctx.bar.firstChild;
            g.onclick=e=>{const b=e.target.closest('button[data-i]');if(!b||b.disabled)return;const i=+b.dataset.i;if(!(i>=0&&i<FP_N)||S.cur.own[i]!=null)return;
              sel=i;drawG(true);go.disabled=false;go.textContent='이 칸 가져가기'};
            go.onclick=()=>{if(sel!=null&&S.cur.own[sel]==null)res(sel)};
          });
          g.onclick=null;ctx.hint('');ctx.bar.innerHTML='';sel=null;
        }else{
          draw();msg.textContent=pi===mi?'당신이 고르는 중':`${jo(info(pi).name,'이','가')} 고르는 중`;
          if(pi!==mi)await ctx.think(S.P[pi].id,800+ctx.R()*900);else{ctx.turn('me','당신이 고르는 중');await ctx.wait(400)}
          cell=fpChoose(S,pi);
        }
        return cell},{ok:v=>Number.isInteger(v)&&v>=0&&v<FP_N&&S.cur.own[v]==null});
        fpTake(S,cell);fresh=cell;phase='hide';draw();
        const x=S.cur.grid[cell],said=`${jo(nm(pi),'이','가')} ${SN[x&3]} ${jo(RK((x>>2)+2),'을','를')} 가져갑니다.`;
        msg.textContent=`${nm(pi)}: ${SN[x&3]} ${RK((x>>2)+2)}`;ctx.say(null,said);
        if(pi!==mi&&S.P[pi].type!=='human'&&TK(1,k,kk,pi)()<.35){await pace(said);const L=LINES[S.P[pi].type]||LINES.calc;ctx.say(S.P[pi].id,L[Math.floor(TK(2,k,kk,pi)()*L.length)])}
        await ctx.wait(ctx.auto?150:1100);
      }
      // 4) 결과
      const cur=S.cur,r=fpResolve(S);if(!HR)r.mem=null;last=cur;phase='end';fresh=-1;draw();
      const hn=[0,1].map(i=>fpName(r.v[i])),wm=r.w===mi,wo=r.w===oi;
      msg.textContent=r.w<0?'비김':wm?'이번 판 승리':'이번 판 패배';
      ctx.flash(r.w<0?'비김':wm?'승리':'패배',wm?'good':wo?'bad':'',`${hn[mi]} 대 ${hn[oi]}`);
      t=`당신 ${hn[mi]}, ${info(oi).name} ${hn[oi]}. `+(r.w<0?'완전히 같아 비깁니다.':wm?'당신이 이깁니다.':`${jo(info(oi).name,'이','가')} 이깁니다.`);ctx.say(null,t);
      if(ctx.auto)await ctx.wait(300);
      else{await ctx.wait(1300);if(!fpOver(S))await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">다음 판</button>';ctx.bar.firstChild.onclick=()=>res()});}
      ctx.bar.innerHTML='';
    }
    // 순위: 비기면 무작위 순서라 1위 자리를 심판 값으로(두 기기가 같게)
    const w=fpWinner(S),o0=fpRank(S),w0=await ctx.act(null,'rk',()=>S.P.findIndex(p=>p.id===o0[0]),{ok:v=>(v===0||v===1)&&(w<0||v===w)}),order=[S.P[w0].id,S.P[1-w0].id],score={};for(const p of S.P)score[p.id]=p.wins;
    const dr=S.hist.filter(h=>h.w<0).length,lost=S.hist.filter(h=>h.w===oi).length;
    await ctx.wait(1600);
    ctx.turn(null,w<0?'무승부':`${w===mi?'당신':info(oi).name} 승리`);
    ctx.flash(w<0?'무승부':w===mi?'최종 승리':'최종 패배',w===mi?'good':w<0?'':'bad',`이긴 판 ${me.wins} 대 ${op.wins}`);
    if(me.wins===op.wins&&w>=0)ctx.say(null,`이긴 판이 같아, 마지막으로 이긴 ${w===mi?'당신':info(oi).name}의 승리입니다.`);
    await ctx.wait(1600);
    if(!ctx.auto)await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()});
    ctx.bar.innerHTML='';
    ctx.done({order,tie:fpTie(S,order),score,unit:'승',draw:w<0,mine:[['이긴 판',me.wins+'판'],['진 판',lost+'판'],['비긴 판',dr+'판']],review:fpReview(S,id=>id===me.id?'나':info(oi).name)});
  }
});
})();

;// ── games/memcalc.js
(()=>{
// CORE START — 기억 계산 버저 규칙(화면과 상관없음, sim/memcalc.test.js가 이 구간을 읽는다)
// 판: 1~20 중 서로 다른 16개를 4×4로 4초 보여 주고 덮는다(한 경기 내내 같은 판). 문제: 기호(+ ×) + 목표 수
// 버저를 먼저 누른 사람이 6초 안에 두 칸 → 두 칸은 둘 다에게 2초 보여 주고 다시 덮음. 틀리면 상대 기회(6초). 맞히면 +1, 7점 먼저
const MC_N=16,MC_W=4,MC_MAX=20,MC_SHOW=4000,MC_GOAL=7,MC_BUZZ=10000,MC_ANS=6000,MC_PEEK=2000,MC_PEN=2,MC_LIMIT=30;
const mcVal=(op,a,b)=>op==='+'?a+b:a*b;
// 봇: m0=처음 4초에 한 칸을 외울 확률, see=2초 열린 칸을 외울 확률, f=문제마다 한 칸을 잊을 확률,
// t=답을 알 때 버저 누르는 시각(ms), g=모를 때 늦게(4~7초) 찍어 누를 확률
const MC_BOT={greedy:{m0:.4,see:.85,f:.04,t:[1300,2600],g:.03},safe:{m0:.42,see:.9,f:.03,t:[1900,3400],g:0},calc:{m0:.5,see:.92,f:.02,t:[1500,3000],g:.02},
  bluff:{m0:.42,see:.88,f:.04,t:[1200,2800],g:.03},loyal:{m0:.42,see:.88,f:.03,t:[1600,3200],g:.02},fox:{m0:.45,see:.9,f:.03,t:[1400,3000],g:.04},coward:{m0:.42,see:.88,f:.03,t:[2000,3500],g:0}};
const mcSt=p=>p.st||MC_BOT[p.type]||MC_BOT.calc;
function mcNew(R,players){
  if(players.length!==2)throw new Error('기억 계산 버저는 2명');
  const S={R,b:shuffle(Array.from({length:MC_MAX},(x,i)=>i+1),R).slice(0,MC_N),asked:new Set(),q:0,cur:null,log:[],
    P:players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,st:p.st||null,score:0,right:0,wrong:0,mem:new Set()}))};
  for(const p of S.P)for(let i=0;i<MC_N;i++)if(R()<mcSt(p).m0)p.mem.add(i);
  S.mem0=S.P.map(p=>[...p.mem]); // 판 기록용: 처음 4초에 외운 칸
  return S;
}
// 칸이 열리면(2초) 둘 다 본다: 사람마다 확률로 외운다
function mcSee(S,cells){for(const p of S.P){const s=mcSt(p).see;for(const i of cells)if(S.R()<s)p.mem.add(i)}}
// 새 문제: 판의 두 칸으로 만들 수 있고 아직 안 나온 (기호, 목표). 두 칸 묶음마다 같은 확률
function mcAsk(S){
  const o=[];for(let i=0;i<MC_N;i++)for(let j=i+1;j<MC_N;j++)for(const op of['+','×']){const t=mcVal(op,S.b[i],S.b[j]);if(!S.asked.has(op+t))o.push([op,t])}
  if(!o.length)return null;
  const[op,t]=o[Math.floor(S.R()*o.length)],sol=[];S.asked.add(op+t);
  for(let i=0;i<MC_N;i++)for(let j=i+1;j<MC_N;j++)if(mcVal(op,S.b[i],S.b[j])===t)sol.push([i,j]);
  return S.cur={op,t,sol,tries:[]};
}
const mcOk=(S,pr)=>Array.isArray(pr)&&pr.length===2&&pr.every(i=>Number.isInteger(i)&&i>=0&&i<MC_N)&&pr[0]!==pr[1]&&mcVal(S.cur.op,S.b[pr[0]],S.b[pr[1]])===S.cur.t;
// 답하기: pr=[칸, 칸] 또는 null(시간 초과·넘김). buzz=버저를 누른 사람이면 틀릴 때 −1. 고른 두 칸은 둘 다 본다
function mcTry(S,pi,pr,buzz){
  const p=S.P[pi],c=S.cur;if(!c||c.tries.some(x=>x.pi===pi))throw new Error('답할 수 없음');
  const valid=Array.isArray(pr)&&pr.length===2&&pr.every(i=>Number.isInteger(i)&&i>=0&&i<MC_N)&&pr[0]!==pr[1];
  const ok=valid&&mcOk(S,pr);
  if(ok){p.score++;p.right++}else if(buzz){p.score-=MC_PEN;p.wrong++}
  c.tries.push({pi,pr:valid?pr.slice():null,ok,buzz});
  if(valid)mcSee(S,pr);
  return ok;
}
// 문제 끝: 조금씩 잊는다
function mcEnd(S){S.log.push(S.cur);S.cur=null;S.q++;for(const p of S.P){const f=mcSt(p).f;for(const i of[...p.mem])if(S.R()<f)p.mem.delete(i)}}
const mcOver=S=>S.P.some(p=>p.score>=MC_GOAL)||S.q>=MC_LIMIT;
// 승자 P 번호(−1 = 무승부): 점수, 같으면 틀린 수가 적은 쪽
function mcWinner(S){const[a,b]=S.P;if(a.score!==b.score)return a.score>b.score?0:1;if(a.wrong!==b.wrong)return a.wrong<b.wrong?0:1;return -1}
// p가 아는 답(외운 두 칸): 없으면 null. 봇은 외운 칸 값만 본다
function mcKnow(S,p){const c=S.cur,k=c.sol.filter(([i,j])=>p.mem.has(i)&&p.mem.has(j));return k.length?k[Math.floor(S.R()*k.length)]:null}
// 찍기: 짝이 될 수 있는 외운 칸 하나 + 모르는 칸 하나(없으면 모르는 칸 둘). 이미 틀린 묶음은 피한다
function mcGuess(S,p){
  const c=S.cur,R=S.R,kn=[...p.mem],un=[];for(let i=0;i<MC_N;i++)if(!p.mem.has(i))un.push(i);
  const kv=new Set(kn.map(i=>S.b[i])),part=x=>{const y=c.op==='+'?c.t-x:c.t/x;return Number.isInteger(y)&&y>=1&&y<=MC_MAX&&y!==x&&!kv.has(y)};
  const seen=new Set(c.tries.filter(x=>x.pr).map(x=>x.pr.slice().sort((a,b)=>a-b).join())),xs=kn.filter(i=>part(S.b[i]));
  for(let k=0;k<20;k++){
    const a=xs.length?xs[Math.floor(R()*xs.length)]:un.length?un[Math.floor(R()*un.length)]:Math.floor(R()*MC_N),pool=(un.length>1?un:[...Array(MC_N).keys()]).filter(i=>i!==a),b=pool[Math.floor(R()*pool.length)];
    if(!seen.has([a,b].sort((x,y)=>x-y).join()))return[a,b];
  }
  return[0,1];
}
// 봇 버저 계획: 답을 알면 성격별 1.2~3.5초, 모르면 g 확률로 4~7초에 찍기, 아니면 안 누름(t=Infinity)
function mcPlan(S,p){
  const m=mcSt(p),R=S.R,k=mcKnow(S,p);
  if(k)return{t:m.t[0]+(m.t[1]-m.t[0])*R(),pr:k};
  if(R()<m.g)return{t:4000+3000*R(),pr:mcGuess(S,p)};
  return{t:Infinity,pr:null};
}
// 둘째 기회(상대가 틀린 뒤, 벌점 없음): 알면 답, 모르면 찍기
const mcSecond=(S,p)=>mcKnow(S,p)||mcGuess(S,p);
// 한 문제를 끝까지(사람 없이). f(S,p,'buzz')→{t,pr}, f(S,p,'second')→pr|null 로 사람 모형을 끼울 수 있다
function mcAuto(S,f){
  if(!mcAsk(S)){S.q=MC_LIMIT;return}
  const pl=S.P.map(p=>f?f(S,p,'buzz'):mcPlan(S,p)),first=pl[0].t<pl[1].t?0:pl[1].t<pl[0].t?1:S.R()<.5?0:1;
  if(isFinite(pl[first].t)&&pl[first].t<=MC_BUZZ){
    if(!mcTry(S,first,pl[first].pr,true)){const o=1-first,pr=f?f(S,S.P[o],'second'):mcSecond(S,S.P[o]);mcTry(S,o,pr,false)}
  }
  mcEnd(S);
}
function mcRank(S){const w=mcWinner(S),ids=S.P.map(p=>p.id);return w<0?shuffle(ids,S.R):w===0?ids:ids.reverse()}
function mcSim(R,players){const S=mcNew(R,players);while(!mcOver(S))mcAuto(S);const score={};for(const p of S.P)score[p.id]=p.score;const o=mcRank(S);return{order:o,tie:mcTie(S,o),score}}
// 판 기록: 처음 숫자판(*=상대가 처음 4초에 외운 칸) + 문제마다 모든 정답과 누가 무엇을 골랐는지. N(id)=보일 이름
function mcReview(S,N){
  const bot=S.P.findIndex(p=>!p.me),o=['처음 숫자판'+(bot<0?'':` (*=${jo(N(S.P[bot].id),'이','가')} 처음 외운 칸)`)];
  for(let y=0;y<MC_N;y+=MC_W)o.push('  '+S.b.slice(y,y+MC_W).map((x,j)=>String(x).padStart(2)+(bot>=0&&S.mem0[bot].includes(y+j)?'*':' ')).join(' '));
  S.log.forEach((c,k)=>{const v=pr=>pr.map(i=>S.b[i]).join(c.op);
    o.push(`${k+1}. ${c.op}${c.t} 답 ${c.sol.map(v).join(' ')} | `+(c.tries.length?c.tries.map(t=>`${N(S.P[t.pi].id)} ${t.ok?'○':t.pr?'✕'+v(t.pr):t.buzz?'✕시간':'넘김'}`).join(' → '):'버저 없음'))});
  return o.slice(0,40).map(l=>l.length>60?l.slice(0,59)+'…':l);
}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const mcTie=(S,o)=>{const c=(a,b)=>b.score-a.score||a.wrong-b.wrong,P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
const EXPORT={mcTie,mcReview,MC_N,MC_W,MC_MAX,MC_SHOW,MC_GOAL,MC_BUZZ,MC_ANS,MC_PEEK,MC_PEN,MC_LIMIT,MC_BOT,mcVal,mcNew,mcSee,mcAsk,mcOk,mcTry,mcEnd,mcOver,mcWinner,mcKnow,mcGuess,mcPlan,mcSecond,mcAuto,mcRank,mcSim};
// CORE END

const HIT={greedy:'역시 내가 빨라!',safe:'확실할 때만 눌러요.',calc:'기억대로입니다.',bluff:'봤지? 다 외웠어.',loyal:'제대로 봐 뒀어요.',fox:'네가 열어 준 덕분이야.',coward:'마, 맞았어요…?'};
const MISS={greedy:'쳇, 서둘렀나.',safe:'제가 틀리다니…',calc:'기억이 흐렸습니다.',bluff:'일부러 보여 준 거야.',loyal:'아, 잘못 외웠어요.',fox:'이번엔 봐준다.',coward:'죄, 죄송해요…'};
const VERB={'+':'더해서','×':'곱해서'};
const DEMO=[7,13,2,18,5,11,16,3,9,20,4,14,1,12,8,17];
const dcell=(v,c='')=>`<span class="memcalc-ic${c?' '+c:''}">${v}</span>`;

LS.register({
  id:'memcalc',title:'기억 계산 버저',cat:'cliff',players:2,range:[2,2],sim:mcSim,
  desc:'4초 본 숫자판을 외워, 목표 수를 만드는 두 칸을 버저로 먼저 맞히는 1:1 기억전.',
  goal:"외운 두 칸으로 먼저 7점",core:["숫자 16개를 4초 보여 주고 덮어요. 자리를 외워 두세요.","목표 수와 기호(+·×)가 나오면 버저를 누르고 두 칸을 골라요.","맞히면 +1, 버저를 누르고 틀리면 −2. 7점을 먼저 모으면 승리."],
  rules:`<ol><li>1~20 중 서로 다른 숫자 16개를 4×4 판에 깔아 <b>4초</b> 보여 주고 덮어요. 판은 경기 내내 그대로예요.</li>
<li>문제마다 <b>목표 수와 기호</b>(+ 또는 ×)가 나와요. 판의 두 칸을 그 기호로 계산해 목표 수가 되면 정답이에요.</li>
<li>버저를 먼저 누른 사람이 6초 안에 <b>두 칸</b>을 골라요. 고른 두 칸은 맞든 틀리든 둘 다에게 2초 보여 주고 다시 덮어요.</li>
<li>맞히면 <b>+1점</b>. 버저를 누르고 틀리거나 시간이 지나면 <b>−${MC_PEN}점</b>이고, 상대가 6초 안에 답할 기회를 얻어요(이때는 틀려도 감점 없음).</li>
<li>10초 안에 아무도 안 누르거나 둘 다 틀리면 다음 문제로 가요. 같은 문제는 다시 나오지 않아요.</li>
<li><b>${MC_GOAL}점</b>을 먼저 모으면 승리. ${MC_LIMIT}문제가 끝나면 점수가 높은 쪽, 같으면 덜 틀린 쪽이 이겨요(그래도 같으면 무승부).</li></ol>`,
  intro:{kick:'CLIFF 11',slides:[
    {art:`<div class="tcard"><div class="kick">CLIFF 11</div><div class="tt serif">기억 계산 버저</div><div class="ts">CLIFF MATCH · 1:1</div><div class="ln2"></div></div>`,line:'벼랑 끝 열한 번째 게임을 소개하겠습니다.'},
    {art:`<div class="memcalc-ig">${DEMO.map((v,i)=>dcell(v,'memcalc-nw" style="animation-delay:'+i*30+'ms')).join('')}</div>`,
     line:'1부터 20 사이 숫자 열여섯 개를 4초 동안 보여 드립니다.',memo:'그다음 모두 덮습니다. 판은 경기 내내 같습니다.'},
    {art:`<div class="tlw"><div class="memcalc-tg"><small>문제</small><b><i>×</i> 36</b></div><div class="memcalc-ig">${DEMO.map((v,i)=>i===8||i===10?dcell(v,'memcalc-iok'):dcell('')).join('')}</div></div>`,
     line:'문제마다 목표 수와 기호 하나가 나옵니다. 판의 두 칸으로 그 수를 만드십시오.',memo:'기호는 더하기 또는 곱하기입니다. 9 × 4 = 36.'},
    {art:`<div class="memcalc-ibz">버저!</div>`,
     line:'두 칸이 떠오르면 버저를 누르십시오. 먼저 누른 사람이 6초 안에 두 칸을 고릅니다.',memo:'고른 두 칸은 두 사람 모두에게 2초 동안 보였다가 다시 덮입니다.'},
    {art:`<div class="tlw"><div class="tl"><span>맞힘 +1</span><span>버저 뒤 틀림 −${MC_PEN}</span></div><div class="tlb">틀리면 상대에게 답할 기회</div></div>`,
     line:`버저를 누르고 틀리면 ${MC_PEN}점을 잃고, 상대에게 답할 기회가 넘어갑니다.`,memo:'상대의 기회에는 감점이 없습니다. 내가 연 칸은 상대도 봅니다.'},
    {art:`<div class="tlw"><div class="castrow">${mono(CAST[0])}<span class="memcalc-vs">VS</span>${mono(CAST[2])}</div><div class="kick">1 : 1</div></div>`,line:'그럼, 게임을 시작하겠습니다.',memo:`${MC_LIMIT}문제가 끝나면 점수가 높은 쪽이 이깁니다.`},
  ]},
  css:`
.memcalc-sc{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:8px;align-items:center;margin-bottom:8px}
.memcalc-pl{display:flex;align-items:center;gap:7px;border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:5px 8px;min-width:0}
.memcalc-pl.memcalc-me{border-color:rgba(236,210,154,.4)}
.memcalc-pl b{font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.memcalc-pl em{font-style:normal;font-size:20px;font-weight:900;color:var(--gold2);margin-left:auto}
.memcalc-vs{font-size:11px;font-weight:800;color:var(--gold);text-align:center;line-height:1.25}
.memcalc-q{display:flex;align-items:center;gap:10px;margin-bottom:8px}
.memcalc-tg{flex:none;min-width:100px;border:1px solid var(--gold2);border-radius:10px;text-align:center;padding:3px 8px;background:linear-gradient(180deg,#221d12,#121014);box-shadow:0 0 18px rgba(201,164,92,.25)}
.memcalc-tg small{display:block;font-size:11px;color:var(--mu)}
.memcalc-tg b{display:block;font-size:30px;font-weight:900;color:var(--gold2);line-height:1.15;white-space:nowrap}.memcalc-tg b i{font-style:normal;color:var(--tx);margin-right:6px}
.memcalc-tm{flex:1;min-width:0}.memcalc-tm small{font-size:12px;color:var(--mu);white-space:nowrap}
.memcalc-bar{height:8px;border-radius:4px;background:rgba(255,255,255,.08);overflow:hidden;margin-top:5px}
.memcalc-bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,var(--gold),var(--gold2));transition:width .12s linear}
.memcalc-hot small{color:var(--red);font-weight:800}.memcalc-hot .memcalc-bar i{background:var(--red)}
.memcalc-g{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:8px}
.memcalc-c{height:54px;border:1px solid var(--line);border-radius:10px;background:repeating-linear-gradient(45deg,#17151f,#17151f 5px,#1f1b2b 5px,#1f1b2b 10px);font-size:24px;font-weight:900;color:var(--tx);display:grid;place-items:center;padding:0}
.memcalc-c.memcalc-up{background:linear-gradient(180deg,#24242c,#15151a);animation:fin .3s backwards}
.memcalc-c:disabled{cursor:default}.memcalc-c:not(:disabled){border-color:rgba(236,210,154,.5)}
.memcalc-c.memcalc-sel{border-color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.45);background:#3a2f16}
.memcalc-c.memcalc-ok{border-color:var(--grn);background:rgba(91,191,138,.24);color:#fff}
.memcalc-c.memcalc-bad{border-color:var(--red);background:rgba(224,87,77,.2);color:#fff}
.memcalc-bar-bz{min-height:58px;font-size:22px!important;letter-spacing:.08em}
.memcalc-ig{display:grid;grid-template-columns:repeat(4,44px);gap:5px}
.memcalc-ic{display:grid;place-items:center;height:38px;border:1px solid var(--line);border-radius:8px;font-weight:900;font-size:17px;color:var(--tx);background:repeating-linear-gradient(45deg,#17151f,#17151f 5px,#1f1b2b 5px,#1f1b2b 10px)}
.memcalc-ic.memcalc-nw{background:#15151a;animation:fin .35s backwards}.memcalc-ic.memcalc-iok{border-color:var(--grn);background:rgba(91,191,138,.24);color:#fff}
.memcalc-ibz{width:120px;height:120px;border-radius:50%;display:grid;place-items:center;font-size:24px;font-weight:900;color:#1a140a;background:radial-gradient(circle at 40% 35%,#f6dc9f,#b38a45);box-shadow:0 6px 0 #6e5428,0 0 40px rgba(201,164,92,.5)}
.tlw .memcalc-tg{margin-bottom:10px}
@media (max-height:740px){.memcalc-c{height:50px}.memcalc-ig{grid-template-columns:repeat(4,40px)}.memcalc-ic{height:34px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    // 온라인: 판은 두 기기가 같은 공개 무작위, 문제는 심판 값, 버저는 기기마다 잰 시각을 주고받는다(통신 지연과 상관없이 빠른 쪽)
    const S=mcNew(await ctx.rs('b'),ctx.players),mi=S.P.findIndex(p=>p.me),oi=1-mi,me=S.P[mi],op=S.P[oi];
    const solOf=(op,t)=>{const o=[];for(let i=0;i<MC_N;i++)for(let j=i+1;j<MC_N;j++)if(mcVal(op,S.b[i],S.b[j])===t)o.push([i,j]);return o};
    const pk={ok:v=>v===0||Array.isArray(v)&&v.length===2&&v.every(i=>Number.isInteger(i)&&i>=0&&i<MC_N)&&v[0]!==v[1]}; // 고른 두 칸, 0=시간 초과·넘김
    const info=i=>ctx.players.find(p=>p.id===S.P[i].id),nm=i=>i===mi?'당신':info(i).name;
    const TICK=ctx.auto?500:100; // 자동 시험에선 한 번 기다릴 때 0.5초 흐른 것으로 친다
    ctx.body.innerHTML=`<div class="memcalc-sc"></div><div class="memcalc-q"><div class="memcalc-tg"><small>문제</small><b>?</b></div><div class="memcalc-tm"><small></small><div class="memcalc-bar"><i></i></div></div></div><div class="memcalc-g"></div>`;
    ctx.body.appendChild(ctx.talk);
    const q=s=>ctx.body.querySelector(s),g=q('.memcalc-g'),tg=q('.memcalc-tg b'),tgs=q('.memcalc-tg small'),tm=q('.memcalc-tm small'),bar=q('.memcalc-bar i');
    let open=new Set(),cls={},sel=[],can=false,showAll=false;
    const drawSc=()=>{q('.memcalc-sc').innerHTML=[mi,null,oi].map(i=>i==null?`<span class="memcalc-vs">${MC_GOAL}점<br>먼저</span>`:`<div class="memcalc-pl${i===mi?' memcalc-me':''}">${mono(info(i),1)}<b>${esc(info(i).name)}</b><em>${S.P[i].score}</em></div>`).join('')};
    const drawG=()=>{g.innerHTML=S.b.map((v,i)=>{const up=showAll||open.has(i);
      return`<button class="memcalc-c${up?' memcalc-up':''}${cls[i]?' '+cls[i]:''}${sel.includes(i)?' memcalc-sel':''}" data-i="${i}"${can?'':' disabled'} aria-label="${Math.floor(i/MC_W)+1}행 ${i%MC_W+1}열 ${up?v:'덮인 칸'}">${up?v:''}</button>`}).join('')};
    const setBar=(frac,txt,hot)=>{bar.style.width=Math.max(0,Math.min(1,frac))*100+'%';tm.textContent=txt;q('.memcalc-tm').classList.toggle('memcalc-hot',!!hot)};
    const sum=pr=>`${S.b[pr[0]]} ${S.cur.op} ${S.b[pr[1]]} = ${mcVal(S.cur.op,S.b[pr[0]],S.b[pr[1]])}`;
    // 내가 두 칸 고르기(6초): 두 번째 칸을 누르면 바로 답. second면 '넘기기' 단추
    const myPick=async second=>{
      sel=[];can=true;drawG();let done=false,pass=false;
      ctx.turn('me',second?'기회 · 두 칸을 고르십시오':'두 칸을 고르십시오');
      ctx.hint('기억한 두 칸을 차례로 누르세요. 두 번째 칸을 누르면 바로 답해요.');
      ctx.bar.innerHTML=second?'<button class="btn ghost">넘기기</button>':'<button class="btn" disabled>두 칸을 고르세요</button>';
      if(second)ctx.bar.firstChild.onclick=()=>{pass=true};
      g.onclick=e=>{const b=e.target.closest('button[data-i]');if(!b||b.disabled||done)return;const i=+b.dataset.i;if(!(i>=0&&i<MC_N))return;
        const at=sel.indexOf(i);if(at>=0)sel.splice(at,1);else sel.push(i);drawG();if(sel.length===2)done=true};
      for(let t=0;!done&&!pass&&t<MC_ANS;t+=TICK){setBar(1-t/MC_ANS,`두 칸 고르기 · ${Math.ceil((MC_ANS-t)/1000)}초`,MC_ANS-t<=2000);await ctx.clock(TICK)}
      g.onclick=null;can=false;ctx.hint('');ctx.bar.innerHTML='';
      const pr=done?sel.slice(0,2):null;sel=[];drawG();setBar(0,'');return pr;
    };
    // 고른 두 칸을 둘 다에게 2초 보여 주고 다시 덮음
    const reveal=async(pr,ok)=>{if(!pr)return;for(const i of pr){open.add(i);cls[i]=ok?'memcalc-ok':'memcalc-bad'}drawG();
      setBar(1,'두 칸 공개 · 2초');await ctx.clock(MC_PEEK);open.clear();cls={};drawG();setBar(0,'')};
    drawSc();drawG();
    ctx.card({kick:'CLIFF 11',big:'기억 계산 버저',sm:`숫자판 4초 기억 · ${MC_GOAL}점 먼저`});
    await ctx.wait(1900);
    showAll=true;drawG();tgs.textContent='외우기';
    ctx.say(null,'숫자판을 4초 동안 보여 드립니다. 잘 외우십시오.');ctx.turn(null,'모두 외우는 중');
    for(let t=0;t<MC_SHOW;t+=TICK){setBar(1-t/MC_SHOW,`외우십시오 · ${Math.ceil((MC_SHOW-t)/1000)}초`);await ctx.clock(TICK)}
    showAll=false;drawG();setBar(0,'');
    ctx.say(null,'판을 덮었습니다. 문제를 내겠습니다.');await ctx.wait(1300);
    while(!mcOver(S)){
      const c0=mcAsk(S),qv=await ctx.act(null,'q'+S.q,()=>c0?[c0.op,c0.t]:0,{ok:v=>v===0||Array.isArray(v)&&v.length===2&&(v[0]==='+'||v[0]==='×')&&Number.isInteger(v[1])&&solOf(v[0],v[1]).length>0});
      if(!qv){S.cur=null;S.q=MC_LIMIT;break}
      if(!c0||c0.op!==qv[0]||c0.t!==qv[1]){if(c0)S.asked.delete(c0.op+c0.t);S.asked.add(qv[0]+qv[1]);S.cur={op:qv[0],t:qv[1],sol:solOf(qv[0],qv[1]),tries:[]}}
      const c=S.cur;
      const k=S.q+1;ctx.pill(`${k}번 문제`);tgs.textContent=`${k}번 문제`;tg.innerHTML=`<i>${c.op}</i>${c.t}`;
      ctx.say(null,`${k}번 문제. 두 칸을 ${VERB[c.op]} ${jo(String(c.t),'을','를')} 만드십시오.`);
      // 봇(자동 시험이면 나도)의 버저 계획: 답을 기억하면 1.2~3.5초, 모르면 늦게 찍거나 안 누름
      const pl=[0,1].map(i=>i===mi&&!ctx.auto?null:mcPlan(S,S.P[i]));
      let t=0,press=false;
      // 버저: 자리마다 '누른 시각(ms, 자기 기기에서 문제가 뜬 뒤부터)' 또는 -1. 상대 값이 먼저 오면 그 시각까지만 기다린다
      const zt=[null,null],zok={ok:v=>v===-1||Number.isInteger(v)&&v>=0&&v<=MC_BUZZ},plT=i=>pl[i]&&pl[i].t<=MC_BUZZ?Math.round(pl[i].t):-1;
      const zo=ctx.act(op.id,'z'+k,async()=>plT(oi),zok).then(v=>zt[oi]=v); // 온라인이면 여기서 차례 띠가 상대로 바뀌므로 내 버저 표시는 그 뒤에
      if(!ctx.auto){ctx.bar.innerHTML='<button class="btn memcalc-bar-bz">버저!</button>';ctx.bar.firstChild.onclick=()=>{press=true};
        ctx.turn('me','두 칸이 떠오르면 버저');ctx.hint('답이 될 두 칸이 떠오르면 버저를 누르세요.')}
      zt[mi]=await ctx.act(me.id,'z'+k,async()=>{
        while(t<MC_BUZZ){
          setBar(1-t/MC_BUZZ,`버저 · ${Math.ceil((MC_BUZZ-t)/1000)}초`,MC_BUZZ-t<=3000);
          await ctx.clock(TICK);t+=TICK;
          if(press)return t;
          if(pl[mi]&&pl[mi].t<=t)return plT(mi); // 자동 시험
          if(zt[oi]!=null&&zt[oi]>=0&&zt[oi]<=t)return -1; // 상대가 먼저 누름
        }
        return -1},zok);
      await zo;
      ctx.bar.innerHTML='';ctx.hint('');setBar(0,'');
      // 빠른 쪽이 답한다. 같은 시각이면 문제마다 번갈아(홀수 문제는 자리 0)
      const bz=zt[0]<0&&zt[1]<0?-1:zt[1]<0||zt[0]>=0&&(zt[0]<zt[1]||zt[0]===zt[1]&&k%2===1)?0:1;
      if(bz<0){ctx.turn(null,'아무도 누르지 않았습니다');ctx.say(null,'아무도 누르지 않았습니다. 다음 문제로 갑니다.')}
      else{
        ctx.turn(S.P[bz].id,`${nm(bz)}의 버저!`);
        const pr=await ctx.act(S.P[bz].id,'a'+k,async()=>{let pr;
          if(bz===mi&&!ctx.auto)pr=await myPick(false);
          else{await ctx.think(S.P[bz].id,700+ctx.R()*800);pr=pl[bz].pr}
          return pr||0},pk)||null;
        const ok=mcTry(S,bz,pr,true);drawSc();
        ctx.flash(ok?(bz===mi?'정답!':`${nm(bz)} 정답`):bz===mi?'오답':`${nm(bz)} 오답`,ok===(bz===mi)?'good':'bad',ok?`${nm(bz)} +1점`:`${nm(bz)} −${MC_PEN}점`);
        ctx.say(null,!pr?`시간이 지났습니다. ${MC_PEN}점 감점.`:ok?`정답입니다. ${sum(pr)}. ${nm(bz)} 1점.`:`틀렸습니다. ${sum(pr)}. ${MC_PEN}점 감점.`);
        if(bz!==mi&&S.P[bz].type!=='human'&&TK(1,k)()<.45)ctx.say(S.P[bz].id,(ok?HIT:MISS)[S.P[bz].type]||'…');
        await reveal(pr,ok);
        if(!ok){
          const o=1-bz;ctx.say(null,`${nm(o)}에게 기회가 넘어갑니다. 6초입니다.`);
          if(!(o===mi&&!ctx.auto))ctx.turn(S.P[o].id,`${nm(o)}의 기회`);
          const pr2=await ctx.act(S.P[o].id,'b'+k,async()=>{let pr2;
            if(o===mi&&!ctx.auto)pr2=await myPick(true);
            else{await ctx.think(S.P[o].id,900+ctx.R()*900);pr2=mcSecond(S,S.P[o])}
            return pr2||0},pk)||null;
          const ok2=mcTry(S,o,pr2,false);drawSc();
          ctx.say(null,!pr2?`${o===mi?'넘겼습니다':'넘깁니다'}. 다음 문제로 갑니다.`:ok2?`정답입니다. ${sum(pr2)}. ${nm(o)} 1점.`:`이번에도 틀렸습니다. ${sum(pr2)}.`);
          if(ok2&&o!==mi&&S.P[o].type!=='human'&&TK(2,k)()<.5)ctx.say(S.P[o].id,HIT[S.P[o].type]||'맞혔다.');
          await reveal(pr2,ok2);
        }
      }
      mcEnd(S);
      if(!mcOver(S)){setBar(0,'다음 문제 준비');await ctx.wait(ctx.auto?200:1800)}
    }
    // 순위: 비기면 무작위 순서라 1위 자리를 심판 값으로(두 기기가 같게)
    const w=mcWinner(S),o0=mcRank(S),w0=await ctx.act(null,'rk',()=>S.P.findIndex(p=>p.id===o0[0]),{ok:v=>(v===0||v===1)&&(w<0||v===w)}),order=[S.P[w0].id,S.P[1-w0].id],score={};for(const p of S.P)score[p.id]=p.score;
    showAll=true;drawG();
    await ctx.wait(1600);
    ctx.turn(null,w<0?'무승부':`${nm(w)} 승리`);
    ctx.flash(w<0?'무승부':w===mi?'최종 승리':'최종 패배',w===mi?'good':w<0?'':'bad',`점수 ${me.score} 대 ${op.score}`);
    ctx.say(null,w<0?'점수도 틀린 수도 같아 비겼습니다.':`${nm(w)}의 승리입니다. 판을 모두 공개합니다.`);
    await ctx.wait(1600);
    if(!ctx.auto)await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()});
    ctx.bar.innerHTML='';
    ctx.done({order,tie:mcTie(S,order),score,unit:'점',draw:w<0,mine:[['점수',me.score],['맞힘',me.right+'번'],['버저 오답',me.wrong+'번'],['문제',S.q+'개']],review:mcReview(S,id=>id===me.id?'나':info(oi).name)});
  }
});
})();

;// ── games/targetbet.js
(()=>{
// CORE START — 목표 숫자 베팅 규칙(화면과 상관없음, sim/targetbet.test.js가 이 구간을 읽는다)
// 숫자 카드 1~8 각 4장(32장). 목표 카드는 따로 3~9 한 장씩(7장)을 섞어 두 장: 첫 장은 처음에, 둘째 장은 '한 장 더'가 끝난 뒤 열린다.
// 각자 처음 두 장 중 cards[0]만 숨김, 나머지는 모두 공개. 베팅은 두 번(포기·따라가기·올리기 1~3칩, 베팅마다 올리기 1번 = 한 판 최대 2번)
// (12-07 사람끼리 점검: 베팅마다 2번이면 '정직·조심'(넘으면 포기·2 안쪽이면 올리기·남이 올리면 접기) 무리를 아무도 1.5배 넘게 못 이겼다 → 1번으로, 먼저 올린 쪽이 판을 쥔다)
const TB_HANDS=8,TB_START=20,TB_ANTE=1,TB_UP=3,TB_CAP=1,TB_MORE=3,TB_TG=[3,4,5,6,7,8,9],TB_MC=40;
const tbSum=cs=>cs.reduce((a,b)=>a+b,0);
const tbT=S=>S.tg[0]+S.tg[1];
// 판마다 성향 세기를 조금 흔든다(성격은 그대로, 한두 판에 버릇이 딱 읽히지 않게)
const TB_K={calc:{r:.6,c:0,bl:.07,d:0,up:2},greedy:{r:.5,c:-.1,bl:.1,d:.06,up:3},safe:{r:.7,c:.06,bl:.03,d:-.04,up:1},coward:{r:.8,c:.14,bl:.01,d:-.08,up:1},
  bluff:{r:.56,c:-.04,bl:.3,d:.02,up:3},loyal:{r:.64,c:-.16,bl:.05,d:0,up:2},fox:{r:.56,c:0,bl:.15,d:0,up:2}};
const tbMood=(t,R)=>{const T=TB_K[t]||TB_K.calc;return{...T,r:T.r+(R()-.5)*.1,c:T.c+(R()-.5)*.08,bl:T.bl*(.5+R())}};
function tbNew(R,players){return{R,hand:0,carry:0,lost:0,shown:[],log:[],btn:Math.floor(R()*players.length)-1,deck:[],tg:[],tShow:0,phase:'',bet:0,raises:0,turn:0,
  P:players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,chips:TB_START,cards:[],inh:false,fold:true,allin:false,stop:true,sb:0,put:0,acted:false,last:'',out:0,won:0,exact:0,folds:0,rz:0,ac:0,fr:0,ff:0,up:false,k:tbMood(p.type||'calc',R)}))}}
const tbLive=S=>S.P.filter(p=>p.inh&&!p.fold);
const tbPot=S=>S.carry+S.P.reduce((a,p)=>a+p.put,0);
const tbOver=S=>S.hand>=TB_HANDS||S.P.filter(p=>p.chips>0).length<2;
function tbNext(S,i,f){const n=S.P.length;for(let k=1;k<=n;k++){const j=((i+k)%n+n)%n;if(f(S.P[j]))return j}return -1}
function tbPay(p,x){x=Math.max(0,Math.min(x,p.chips));p.chips-=x;p.sb+=x;p.put+=x;if(!p.chips)p.allin=true;return x}
function tbRound(S,ph){S.phase=ph;S.bet=0;S.raises=0;S.turn=S.btn;for(const p of S.P){p.sb=0;p.acted=false;p.up=false;if(!p.fold&&!p.allin)p.last=''}}
// R=섞기 무작위. null=카드를 모르는 기기(온라인 친구): 덱·목표가 비어 카드가 undefined → play()가 심판 값으로 채운다
function tbStart(S,R=S.R){
  const d=[];for(let v=1;v<=8;v++)for(let i=0;i<4;i++)d.push(v);
  S.deck=R?shuffle(d,R):[];S.tg=R?shuffle(TB_TG.slice(),R).slice(0,2):[];S.tShow=1;
  for(const p of S.P){p.inh=p.chips>0;p.fold=!p.inh;p.allin=false;p.stop=!p.inh;p.put=0;p.last='';p.cards=p.inh?[S.deck.pop(),S.deck.pop()]:[]}
  S.btn=tbNext(S,S.btn,p=>p.inh);
  for(const p of S.P)if(p.inh)tbPay(p,TB_ANTE);
  tbRound(S,'bet1');
}
function tbOpts(S,p){const toCall=Math.min(S.bet-p.sb,p.chips),up=Math.min(TB_UP,p.chips-toCall);
  return{toCall,up,canRaise:S.raises<TB_CAP&&up>=1&&S.P.some(q=>q!==p&&q.inh&&!q.fold&&!q.allin)}}
const tbNeeds=(S,p)=>p.inh&&!p.fold&&!p.allin&&(!p.acted||p.sb<S.bet);
// 다음에 베팅할 자리(없으면 -1: 이번 베팅 끝)
function tbActor(S){
  if(tbLive(S).length<2)return -1;
  const act=tbLive(S).filter(p=>!p.allin);
  if(!act.length||act.length===1&&act[0].sb>=S.bet)return -1;
  return tbNext(S,S.turn,p=>tbNeeds(S,p));
}
// a: 'f' 포기, 'c' 따라가기/그대로, 'r' 올리기(k칩 1~3). 못 하는 건 따라가기로 바꾼다
function tbAct(S,p,a,k){
  const o=tbOpts(S,p);let label;
  if(o.toCall>0)p.fr++;
  if(a==='r'&&!o.canRaise)a='c';
  if(a!=='r'&&a!=='f')a='c';
  if(a==='f'&&o.toCall<=0)a='c';
  if(a==='f'){p.fold=true;p.folds++;p.ff++;label='포기'}
  else if(a==='c'){tbPay(p,o.toCall);label=o.toCall?(p.allin?'전부':'따라감'):'그대로'}
  else{k=Math.max(1,Math.min(o.up,Math.floor(+k)||1));tbPay(p,o.toCall+k);S.bet=p.sb;S.raises++;label=p.allin?'전부':'+'+k;for(const q of S.P)if(q!==p)q.acted=false}
  p.acted=true;p.last=label;p.ac++;if(a==='r'){p.rz++;p.up=true}S.turn=S.P.indexOf(p);
  return{a,k,label};
}
// '한 장 더' 차례: 포기 안 한 사람 중 아직 그만하지 않은 다음 사람(없으면 -1)
function tbDrawer(S){if(tbLive(S).length<2)return -1;return tbNext(S,S.turn,p=>p.inh&&!p.fold&&!p.stop)}
function tbStartDraw(S){S.phase='draw';S.turn=S.btn;for(const p of tbLive(S)){p.stop=false;if(!p.allin)p.last=''}}
function tbDraw(S,p,hit){
  if(hit&&!p.stop&&p.cards.length<2+TB_MORE){p.cards.push(S.deck.pop());p.last='한 장 더'}else{p.stop=true;p.last='그만'}
  if(p.cards.length>=2+TB_MORE)p.stop=true;
  S.turn=S.P.indexOf(p);
}
function tbReveal(S){S.tShow=2;tbRound(S,'bet2')}
// 판정: 목표를 넘으면 짐. 안 넘은 사람 중 목표에 가까운(합이 큰) 쪽 → 카드 수가 적은 쪽 → 나눔
const tbBetter=(a,b)=>a.s!==b.s?a.s>b.s:a.n<b.n;
// ── 화면 안내용(12-20, 규칙·판정은 그대로) ──
// 올리기가 막힌 까닭(올릴 수 있으면 '')
const tbNoUp=(S,p)=>{const o=tbOpts(S,p);return o.canRaise?'':S.raises>=TB_CAP?'이번 베팅은 이미 한 번 올려서 더 못 올려요':o.up<1?'칩이 모자라 올릴 수 없어요':'남은 사람이 모두 칩을 다 걸어 올릴 수 없어요'};
// 판 시작(tbStart 직후)에 불러, 남은 판(이번 판 포함)을 다 크게 이겨도 1등 칩에 못 닿으면 true.
// 한 사람이 한 판에 내는 칩 ≤ 판돈1+올리기3×2 → 내가 얻는 칩 ≤ 남이 낸 칩+이월, 1등이 잃는 칩 ≤ 1등이 낸 칩. 같아지면 동점 추첨이라 '못 닿음'이 아님
function tbFar(S,p){const a=S.P.filter(q=>q.inh),c=q=>q.chips+q.put,o=a.filter(q=>q!==p);if(!p.inh||!o.length)return false;
  return Math.max(...o.map(c))-c(p)>(TB_ANTE+2*TB_UP)*a.length*(TB_HANDS-S.hand)+S.carry}
// 이 몫(ids)을 '합이 같아 카드 수로' 가져갔는지: 같은 합에 카드가 더 많은 사람이 있었음
const tbByCount=(res,ids)=>{const h=res.hands[ids[0]];return!!(res.show&&h)&&Object.entries(res.hands).some(([id,x])=>!ids.includes(id)&&!x.bust&&x.s===h.s&&x.n>h.n)};
// 정산: 낸 칩 높이별로 판돈을 나눠(모자라 전부 낸 사람은 낸 만큼만 겨룸) 그 높이까지 낸 사람 중 이긴 사람이 가져간다. 그 높이 사람이 모두 넘으면 다음 판으로
function tbSettle(S){
  const live=tbLive(S),res={pots:[],show:live.length>1,T:tbT(S),hands:{},carry:0,lost:0};
  const give=(amt,ws)=>{if(!amt)return;const each=Math.floor(amt/ws.length);let rem=amt-each*ws.length;
    for(const w of ws)w.chips+=each+(rem-->0?1:0);
    const ids=ws.map(w=>w.id),last=res.pots[res.pots.length-1];
    if(last&&last.ids.join()===ids.join())last.amt+=amt;else res.pots.push({amt,ids})};
  if(!res.show)give(tbPot(S),live);
  else{
    for(const p of live){const s=tbSum(p.cards);res.hands[p.id]={s,n:p.cards.length,bust:s>res.T};if(s===res.T)p.exact++;
      S.shown.push({id:p.id,cards:p.cards.slice(),t1:S.tg[0]})} // 공개된 손(누구나 본 기록)
    const lv=[...new Set(S.P.filter(p=>p.put>0).map(p=>p.put))].sort((a,b)=>a-b);let prev=0,first=true;
    for(const L of lv){
      let amt=S.P.reduce((a,p)=>a+Math.max(0,Math.min(p.put,L)-prev),0);if(first){amt+=S.carry;first=false}prev=L;
      let el=live.filter(p=>p.put>=L);if(!el.length)el=live;
      const ok=el.filter(p=>!res.hands[p.id].bust);
      if(!ok.length){res.carry+=amt;continue}
      const h=id=>res.hands[id],best=ok.reduce((a,b)=>tbBetter(h(b.id),h(a.id))?b:a);
      give(amt,ok.filter(p=>!tbBetter(h(best.id),h(p.id))));
    }
  }
  for(const id of new Set(res.pots.flatMap(x=>x.ids)))S.P.find(p=>p.id===id).won++;
  S.carry=res.carry;S.hand++;
  for(const p of S.P)if(p.inh&&!p.chips&&!p.out)p.out=S.hand;
  if(S.carry&&tbOver(S)){res.lost=S.carry;S.lost+=S.carry;S.carry=0} // 마지막 판에 모두 넘으면 판돈은 사라진다
  S.log.push({tg:S.tg.slice(),P:S.P.filter(p=>p.inh).map(p=>({id:p.id,c:p.cards.slice(),f:p.fold})),win:[...new Set(res.pots.flatMap(x=>x.ids))],lost:res.lost}); // 판 기록용
  return res;
}
// ── 봇: 그 자리에서 보이는 것만 쓴다(남의 숨긴 카드는 남은 카드에서 무작위로 어림) ──
// 내가 모르는 카드 묶음: 32장 − 내 카드 − 남의 공개 카드
function tbPool(S,p){const n=new Array(9).fill(4);for(const c of p.cards)n[c]--;for(const q of S.P)if(q!==p)for(const c of q.cards.slice(1))n[c]--;
  const o=[];for(let v=1;v<=8;v++)for(let i=0;i<n[v];i++)o.push(v);return o}
// 한 장 더 받는 버릇(어림용, 봇들이 실제로 받는 모습에 맞춤): 첫 목표 카드 + 2 아래면 받는다. tilt만큼 더 대담(+)·조심(−)
const tbWant=(s,n,t1,tilt=0)=>n<2+TB_MORE&&s<t1+2+tilt;
// 끝까지 한 번 굴려 p가 받을 몫(0~1). first='h'|'s'면 p의 이번 한 수를 정해 두고, 그 뒤는 버릇대로
function tbRoll(S,p,R,pool,first,tilt,see){
  let k=0;const take=()=>{const j=k+Math.floor(R()*(pool.length-k)),t=pool[j];pool[j]=pool[k];pool[k]=t;return pool[k++]};
  const t1=S.tg[0],live=tbLive(S),H=live.map(q=>q===p?{q,c:q.cards.slice()}:{q,c:[see&&see[q.id]!=null?see[q.id]:take(),...q.cards.slice(1)]});
  let t2;if(S.tShow>1)t2=S.tg[1];else{const r=TB_TG.filter(x=>x!==t1);t2=r[Math.floor(R()*r.length)]}
  if(S.phase!=='bet2')for(const h of H){if(h.q.stop&&S.phase==='draw')continue;
    const mine=h.q===p;let go=mine&&first?first==='h':tbWant(tbSum(h.c),h.c.length,t1,mine?tilt:0);
    while(go&&h.c.length<2+TB_MORE){h.c.push(take());go=tbWant(tbSum(h.c),h.c.length,t1,mine?tilt:0)}}
  const T=t1+t2,sc=H.map(h=>({q:h.q,s:tbSum(h.c),n:h.c.length})).filter(x=>x.s<=T);
  if(!sc.find(x=>x.q===p))return 0;
  const best=sc.reduce((a,b)=>tbBetter(b,a)?b:a),w=sc.filter(x=>!tbBetter(best,x));
  return w.some(x=>x.q===p)?1/w.length:0;
}
function tbEq(S,p,n,first,tilt=0){const pool=tbPool(S,p);let w=0;for(let i=0;i<n;i++)w+=tbRoll(S,p,S.R,pool,first,tilt);return w/n}
// 한 장 더 / 그만: 둘 다 굴려 보고 나은 쪽. 성격만큼 기운다(욕심 +, 겁쟁이 −)
function tbBotDraw(S,p){
  const T=p.k||TB_K.calc,s=tbSum(p.cards),t1=S.tg[0];
  const lo=t1+Math.min(...TB_TG.filter(x=>x!==t1)),hi=t1+Math.max(...TB_TG.filter(x=>x!==t1));
  if(s+8<=lo)return true;                   // 무엇을 받아도 가장 작은 목표를 못 넘으면 받는다
  if(s>=hi)return false;                    // 가장 큰 목표에 닿았으면 그만
  const h=tbEq(S,p,TB_MC,'h'),st=tbEq(S,p,TB_MC,'s');
  return h+T.d+(p.type==='bluff'?(S.R()-.5)*.1:0)>st;
}
// 올리는 버릇(공개된 베팅 기록): 처음엔 .25로 본다
const tbAgg=q=>(q.rz+.5)/(q.ac+2);
// 남이 올렸을 때 포기한 비율(공개): 처음엔 1/3로 본다
const tbFoldR=q=>(q.ff+1)/(q.fr+3);
const TB_READ={calc:.75,fox:.75,safe:.7,coward:.65,loyal:.85,greedy:.95,bluff:.95};
// 베팅: 이길 몫 e × 남은 인원이 성격 문턱을 넘으면 올리고, 가끔 허세. 아니면 판돈 비율로 따라가기/포기.
// 이번 베팅에 올린 사람이 올리기가 드문 사람이면 센 손으로 보고(몫을 낮춤), 늘 올리는 사람이면 믿지 않고 더 따라간다
function tbBot(S,p){
  const T=p.k||TB_K.calc,o=tbOpts(S,p),R=S.R,n=tbLive(S).length,ups=tbLive(S).filter(q=>q!==p&&q.up);
  let e=tbEq(S,p,TB_MC,null,T.d*10),c=T.c;
  for(const q of ups){const g=tbAgg(q);if(g<.3)e*=TB_READ[p.type]||.8;else if(g>.5&&q.ac>=3)c=Math.min(c,0)-.15}
  const rs=e*n,size=x=>Math.max(1,Math.min(o.up,x+(R()<.3?-1:0)));
  if(o.canRaise){
    if(p.type==='fox'&&S.phase==='bet1'&&rs>1.5&&R()<.5)return{a:'c'}; // 여우는 센 손을 숨겼다가 마지막에 올린다
    if(rs>2*T.r)return{a:'r',k:size(T.up+(rs>2.6?1:0))};
    if(R()<T.bl)return{a:'r',k:size(T.up),bl:rs<1};
  }
  if(o.toCall<=0)return{a:'c'};
  return{a:e>=o.toCall/(tbPot(S)+o.toCall)+c?'c':'f'};
}
// 한 판 끝까지(시험·봇끼리 판). bet(S,p)→{a,k}, draw(S,p)→true(한 장 더)
function tbHand(S,bet=tbBot,draw=tbBotDraw){
  tbStart(S);let i;
  const betting=()=>{while((i=tbActor(S))>=0){const p=S.P[i],d=bet(S,p);tbAct(S,p,d.a,d.k)}};
  betting();
  if(tbLive(S).length>1){tbStartDraw(S);while((i=tbDrawer(S))>=0){const p=S.P[i];tbDraw(S,p,draw(S,p))}}
  tbReveal(S);
  if(tbLive(S).length>1)betting();
  return tbSettle(S);
}
function tbOrder(S){return shuffle(S.P.slice(),S.R).sort((a,b)=>b.chips-a.chips||(b.out||99)-(a.out||99)).map(p=>p.id)}
function tbSim(R,players){const S=tbNew(R,players);while(!tbOver(S))tbHand(S);return S}
// 판 기록: 판마다 목표와 모두의 카드([ ]=숨긴 첫 카드. 포기한 사람 것은 판 도중 끝까지 안 보였다). N(id)=보일 이름
function tbReview(S,N){
  const o=['[ ]=숨긴 첫 카드 · 포기한 사람 카드는 판 도중 안 보였음'];
  S.log.forEach((h,k)=>{const T=h.tg[0]+h.tg[1];
    o.push(`${k+1}판 목표 ${h.tg[0]}+${h.tg[1]}=${T} → ${h.win.length?h.win.map(N).join(', ')+' 가져감':h.lost?'모두 넘음, 판돈 사라짐':'모두 넘음, 이월'}`);
    // 온라인 친구 기기는 안 열린 남의 숨긴 카드를 모름(?)
    for(let i=0;i<h.P.length;i+=2)o.push('  '+h.P.slice(i,i+2).map(p=>{const u=p.c[0]==null,s=tbSum(p.c);return`${N(p.id)} [${u?'?':p.c[0]}]${p.c.slice(1).join(' ')}=${u?'?':s}${p.f?' 포기':!u&&s>T?' 넘음':''}`}).join(' · '))});
  return o;
}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const tbTie=(S,o)=>{const c=(a,b)=>b.chips-a.chips||(b.out||99)-(a.out||99),P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
const EXPORT={tbTie,tbReview,TB_HANDS,TB_START,TB_ANTE,TB_UP,TB_CAP,TB_MORE,TB_TG,TB_K,tbSum,tbT,tbNew,tbLive,tbPot,tbOver,tbStart,tbOpts,tbActor,tbAct,tbDrawer,tbStartDraw,tbDraw,tbReveal,tbBetter,tbNoUp,tbFar,tbByCount,tbSettle,tbPool,tbAgg,tbFoldR,tbWant,tbRoll,tbEq,tbBotDraw,tbBot,tbHand,tbOrder,tbSim};
// CORE END

const LINES={
  r:{greedy:'더 올린다. 따라와 봐.',safe:'이번엔 자신 있어요.',calc:'숫자가 맞습니다. 올립니다.',bluff:'올린다! 겁나지?',loyal:'정직하게 올릴게요.',fox:'조금만 얹어 볼까.',coward:'저, 올려도 되죠…?'},
  c:{greedy:'받아 주지.',safe:'따라갈게요.',calc:'따라갑니다.',bluff:'그 정도야 뭐.',loyal:'끝까지 함께 가요.',fox:'구경 좀 할게.',coward:'따, 따라갈게요…'},
  f:{greedy:'이번 판은 넘긴다.',safe:'여기서 접을게요.',calc:'기댓값이 모자랍니다.',bluff:'재미없어서 빠진다.',loyal:'이번엔 물러날게요.',fox:'다음 판에 보자.',coward:'무서워서 빠질게요…'},
  h:{greedy:'한 장 더!',safe:'조심히 한 장만.',calc:'한 장 더 받습니다.',bluff:'더 줘, 더!',loyal:'한 장만 더요.',fox:'하나 더 볼까.',coward:'으, 한 장만…'},
  s:{greedy:'이걸로 충분해.',safe:'여기서 그만할게요.',calc:'그만. 여기가 맞습니다.',bluff:'그만. 다 보이지?',loyal:'여기까지예요.',fox:'난 여기서 멈출래.',coward:'더는 무서워요…'},
  w:{greedy:'역시 다 내 거야!',safe:'딱 좋게 멈췄네요.',calc:'계산대로입니다.',bluff:'하하, 숨긴 게 뭐였게?',loyal:'정직하게 이겼어요.',fox:'고마워, 잘 먹을게.',coward:'이, 이겼어요?'},
};
// 숫자 카드: 판 위 작은 패(무늬 없음). hid=내 숨긴 카드(나만 보임), back=엎은 카드
const NUM=(v,o={})=>`<span class="targetbet-n${o.sm?' targetbet-sm':''}${o.hid?' targetbet-hid':''}${o.nw?' targetbet-nw':''}" role="img" aria-label="${o.hid?'숨긴 카드 ':''}${v}">${v}</span>`;
const BACK=sm=>`<span class="targetbet-n targetbet-bk${sm?' targetbet-sm':''}" role="img" aria-label="엎은 카드"></span>`;
const TG=(v,nw)=>v==null?`<span class="targetbet-tg targetbet-tq" role="img" aria-label="아직 안 열린 목표 카드">?</span>`:`<span class="targetbet-tg${nw?' targetbet-nw':''}" role="img" aria-label="목표 카드 ${v}"><i>목표</i>${v}</span>`;

LS.register({
  id:'targetbet',title:'목표 숫자 베팅',cat:'cliff',players:4,range:[2,4],
  sim(R,players){const S=tbSim(R,players),score={};for(const p of S.P)score[p.id]=p.chips;const o=tbOrder(S);return{order:o,tie:tbTie(S,o),score}},
  desc:'목표 카드 두 장의 합을 넘지 않고 가장 가깝게. 두 번째 목표는 늦게 열려요.',
  goal:'카드 합을 목표에 가장 가깝게, 넘으면 꽝',
  core:['목표 = 목표 카드 두 장의 합. 두 번째 카드는 늦게 열려요.','내 카드 2장 중 1장만 숨기고, 원하면 한 장씩 더 받아요(공개).','두 번 베팅. 목표를 넘으면 지고, 가장 가까운 사람이 판돈을 가져요.'],
  ref:`<h4>카드 구성</h4><table><tr><td>숫자 카드</td><td>1~8 네 장씩, 32장(판마다 새로 섞음)</td></tr><tr><td>목표 카드</td><td>${TB_TG[0]}~${TB_TG[TB_TG.length-1]} 한 장씩 ${TB_TG.length}장 중 2장 → 목표 ${TB_TG[0]+TB_TG[1]}~${TB_TG[TB_TG.length-2]+TB_TG[TB_TG.length-1]}</td></tr></table>
<h4>판정</h4><ul><li>카드 합이 목표를 넘으면 져요.</li><li>안 넘은 사람 중 가장 가까운 사람 → 같으면 카드가 적은 쪽 → 그래도 같으면 나눠요.</li><li>모두 넘으면 판돈은 다음 판으로(마지막 판이면 사라져요).</li><li>올리기는 ${TB_UP}칩까지, 베팅마다 한 사람만 한 번. 한 장 더는 ${TB_MORE}장까지예요.</li></ul>`,
  rules:`<ol><li>숫자 카드 1~8이 네 장씩 있어요. 모두 칩 ${TB_START}개로 시작하고, 판마다 판돈 1개를 먼저 내요.</li>
<li>목표 카드(3~9) 두 장 중 <b>한 장만</b> 먼저 열려요. 각자 카드 2장을 받아 1장은 공개, 1장은 숨겨요.</li>
<li>첫 베팅: <b>포기</b> · <b>따라가기</b> · <b>올리기</b>(1~3칩). 올리기는 베팅마다 <b>한 사람만 한 번</b>이에요.</li>
<li>남은 사람이 차례로 <b>한 장 더</b>(공개) 또는 <b>그만</b>. 한 사람 ${TB_MORE}장까지, 모두 그만하면 <b>두 번째 목표 카드</b>가 열리고 마지막 베팅.</li>
<li>카드 합이 목표를 넘으면 져요. 안 넘은 사람 중 <b>가장 가까운 사람</b>이 판돈을 가져요. 같으면 카드가 적은 쪽, 그래도 같으면 나눠요.</li>
<li>모두 넘으면 판돈은 <b>다음 판으로</b> 넘어가요(마지막 판이면 사라져요). 칩이 모자라면 가진 만큼만 내고, 낸 만큼의 판돈만 겨뤄요.</li>
<li>${TB_HANDS}판 뒤 <b>칩이 많은 순</b>. 칩이 0개가 되면 빠져요.</li></ol>`,
  intro:{kick:'CLIFF 12',slides:[
    {art:`<div class="tcard"><div class="kick">CLIFF 12</div><div class="tt serif">목표 숫자 베팅</div><div class="ts">CLIFF MATCH · 2~4인</div><div class="ln2"></div></div>`,line:'벼랑 끝 게임을 소개하겠습니다.'},
    {art:`<div class="targetbet-deck">${[1,2,3,4,5,6,7,8].map((v,i)=>`<span style="animation-delay:${i*60}ms">${NUM(v)}</span>`).join('')}</div>`,
     line:'숫자 카드는 1부터 8까지, 네 장씩입니다.',memo:`모두 칩 ${TB_START}개로 시작하고, 판마다 판돈 1개를 먼저 냅니다.`},
    {art:`<div class="targetbet-eq">${TG(6)}<b>+</b>${TG(null)}<b>=</b><span class="targetbet-eqv">?</span></div>`,
     line:'목표는 목표 카드 두 장의 합입니다. 처음엔 한 장만 열립니다.',memo:'목표 카드는 3부터 9까지입니다. 두 번째 카드는 한참 뒤에 열립니다.'},
    {art:`<div class="targetbet-ix"><div class="targetbet-cs">${NUM(5,{hid:1})}${NUM(3)}</div><div class="targetbet-lb">내 카드 · 왼쪽은 나만 봅니다</div><div class="targetbet-cs">${BACK()}${NUM(3)}${NUM(2)}</div><div class="targetbet-lb">남에게 보이는 모습</div></div>`,
     line:'각자 두 장을 받아 한 장은 공개하고, 한 장은 숨깁니다.',memo:'더 받는 카드는 모두에게 보입니다. 한 사람 세 장까지입니다.'},
    {art:`<div class="tlw"><div class="tl targetbet-flow"><span>베팅</span>›<span>한 장 더</span>›<span>목표 공개</span>›<span>베팅</span></div><div class="tlb">포기 · 따라가기 · 올리기(1~3칩)</div></div>`,
     line:'베팅하고, 한 장 더 받을지 정한 뒤, 두 번째 목표 카드가 열립니다.',memo:'두 번째 목표가 열리면 한 번 더 베팅합니다.'},
    {art:`<div class="targetbet-eq targetbet-big">${TG(4)}<b>+</b>${TG(9)}</div>`,line:'그럼, 게임을 시작하겠습니다.',memo:'같으면 카드가 적은 쪽이 이깁니다. 모두 넘으면 판돈은 다음 판으로 넘어갑니다.'},
  ]},
  css:`.targetbet-n{display:inline-grid;place-items:center;flex:none;width:38px;height:52px;border-radius:7px;background:linear-gradient(180deg,#1d2230,#11141c);border:1.5px solid rgba(236,210,154,.55);color:var(--gold2);font-weight:900;font-size:22px;line-height:1;box-shadow:0 2px 6px rgba(0,0,0,.5);position:relative}
.targetbet-nw{animation:fin .35s backwards}
.targetbet-sm{width:22px;height:30px;border-radius:5px;font-size:13px;border-width:1px}
.targetbet-bk{background:repeating-linear-gradient(-45deg,#1a2030 0 4px,#252c3e 4px 8px);border-color:rgba(236,210,154,.3)}
.targetbet-hid{border-style:dashed;color:#b9c6e6;background:linear-gradient(180deg,#1a1f2c,#0e1118)}
.targetbet-hid::after{content:'숨김';position:absolute;bottom:-7px;left:50%;transform:translateX(-50%);font-size:11px;font-weight:800;line-height:13px;padding:0 3px;border-radius:4px;background:#2a3246;color:#b9c6e6}
.targetbet-cs{display:flex;justify-content:center;gap:3px;min-height:30px}
.targetbet-cs.targetbet-many .targetbet-n+.targetbet-n{margin-left:-9px}
.targetbet-ops{display:grid;gap:6px;margin-bottom:8px}
.targetbet-p{border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:6px 3px 4px;text-align:center;background:rgba(255,255,255,.02);position:relative;min-width:0;transition:border-color .2s,opacity .2s}
.targetbet-hd{display:flex;align-items:center;justify-content:center;gap:4px;font-size:11.5px;font-weight:700;white-space:nowrap;overflow:hidden;margin-bottom:3px}
.targetbet-hd span{min-width:0;overflow:hidden;text-overflow:ellipsis}
.targetbet-st{font-size:11px;color:var(--mu);margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.targetbet-st b{color:var(--gold2)}
.targetbet-turn{border-color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.22)}
.targetbet-fold{opacity:.42}
.targetbet-wn{border-color:var(--grn);box-shadow:0 0 0 2px rgba(91,191,138,.25)}
.targetbet-act{position:absolute;top:-8px;right:4px;font-size:11px;font-weight:900;border-radius:6px;padding:0 5px;line-height:16px;background:#5d5a53;color:#fff;white-space:nowrap}
.targetbet-act.targetbet-upb{background:var(--gold);color:#1a140a}.targetbet-act.targetbet-okb{background:var(--grn);color:#1a140a}.targetbet-act.targetbet-ngb{background:var(--red)}
.targetbet-tb{display:flex;align-items:center;gap:10px;border:1px solid var(--line);border-radius:14px;padding:7px 10px;background:radial-gradient(ellipse at 30% 30%,#1c2130,#0f1117 75%)}
.targetbet-eq{display:flex;align-items:center;gap:5px}
.targetbet-eq b{color:var(--mu);font-size:16px}
.targetbet-tg{display:inline-grid;place-items:center;flex:none;width:40px;height:54px;border-radius:7px;background:linear-gradient(160deg,#f4dfa8,#c99a4c);color:#1b1407;font-weight:900;font-size:24px;line-height:1;box-shadow:0 0 14px -4px rgba(236,210,154,.7);position:relative;padding-top:8px}
.targetbet-tg i{position:absolute;top:3px;left:0;right:0;text-align:center;font-style:normal;font-size:11px;letter-spacing:.05em;opacity:.7}
.targetbet-tq{background:repeating-linear-gradient(45deg,#3a2f18 0 4px,#4a3b1d 4px 8px);color:var(--gold2);border:1px dashed rgba(236,210,154,.6);padding-top:0}
.targetbet-eqv{min-width:40px;text-align:center;font-size:30px;font-weight:900;color:var(--gold2)}
.targetbet-pot{flex:1;text-align:right;font-size:12px;color:var(--mu);line-height:1.4}
.targetbet-pot b{display:block;font-size:22px;color:var(--gold2)}
.targetbet-rng{display:flex;align-items:center;gap:4px;margin:6px 0 0;font-size:11px;color:var(--mu)}
.targetbet-rng>span:first-child{flex:none;margin-right:2px}
.targetbet-rng i{flex:1;min-width:0;font-style:normal;text-align:center;border:1px solid rgba(255,255,255,.1);border-radius:6px;line-height:22px;font-weight:800;font-size:12px;color:var(--tx)}
.targetbet-rng i.targetbet-over{color:var(--red);border-color:rgba(224,87,77,.35);text-decoration:line-through}
.targetbet-rng i.targetbet-hit{color:#1a140a;background:var(--gold2);border-color:var(--gold2)}
.targetbet-rng i.targetbet-gone{opacity:.25}
.targetbet-me{display:flex;align-items:center;gap:8px;margin:8px 0;padding:8px 8px 10px;text-align:left;border-color:rgba(236,210,154,.35)}
.targetbet-me .targetbet-cs{justify-content:flex-start;flex:1;min-width:0;min-height:52px}
.targetbet-me .targetbet-cs.targetbet-many .targetbet-n+.targetbet-n{margin-left:-6px}
.targetbet-mi{flex:none;width:92px;text-align:right}
.targetbet-mi .targetbet-hd{justify-content:flex-end;font-size:12.5px}
.targetbet-sum{font-size:24px;font-weight:900;color:var(--gold2);line-height:1.1}
.targetbet-sum small{font-size:11px;color:var(--mu);font-weight:700;margin-right:3px}
.targetbet-me .targetbet-st{font-size:12px}
.targetbet-tip{font-size:11.5px;color:var(--mu);text-align:center;margin-top:6px;min-height:1em}
.targetbet-ups{display:flex;align-items:center;justify-content:center;gap:6px;margin-top:6px}
.targetbet-ups span{font-size:12px;color:var(--mu);margin-right:2px}
.targetbet-ups button{min-width:48px;min-height:40px;border:1px solid var(--line);background:transparent;border-radius:999px;font-size:14px;font-weight:800;color:var(--gold2)}
.targetbet-ups button[aria-pressed="true"]{background:var(--gold2);color:#1a140a;border-color:var(--gold2)}
.targetbet-ups button:disabled{opacity:.3}
.targetbet-deck{display:grid;grid-template-columns:repeat(4,auto);gap:8px}.targetbet-deck span{animation:fin .4s backwards}
.targetbet-ix{display:grid;gap:8px;justify-items:center}
.targetbet-lb{font-size:12px;color:var(--mu);margin-bottom:6px}
.targetbet-flow span{padding:6px 8px;font-size:13px}
.targetbet-res{display:flex;gap:14px}
.targetbet-res>div{display:flex;flex-wrap:wrap;justify-content:center;gap:3px;width:120px}
.targetbet-res em{flex-basis:100%;text-align:center;font-style:normal;font-weight:900;font-size:13px;margin-top:4px}
.targetbet-ok em{color:var(--grn)}.targetbet-ng em{color:var(--red)}.targetbet-ng .targetbet-n{opacity:.55}
.targetbet-big .targetbet-tg{width:62px;height:84px;font-size:38px;padding-top:12px}.targetbet-big .targetbet-tg i{font-size:12px;top:6px}
@media (max-height:740px){.targetbet-ops{margin-bottom:6px}.targetbet-me{margin:6px 0;padding:6px 8px 9px}.targetbet-tb{padding:5px 10px}.targetbet-tg{width:36px;height:48px;font-size:21px}.targetbet-n{width:34px;height:47px;font-size:20px}.targetbet-me .targetbet-cs{min-height:47px}.targetbet-sm{width:22px;height:30px;font-size:13px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    const S=tbNew(ctx.R,ctx.players),me=S.P.find(p=>p.me),info=id=>ctx.players.find(p=>p.id===id);
    const others=S.P.filter(p=>!p.me),NM=id=>{const n=info(id).name;return id==='me'&&n==='나'?'당신':n};
    // 참고표 창: 봇과 같은 tbPool(32장 − 내 카드 − 남의 공개 카드)로 숫자별 남은 장수, 목표 카드는 열린 것만
    ctx.live(()=>{const c=Array(9).fill(0);for(const v of tbPool(S,me))c[v]++;
      const t=S.tg[0]==null?'':S.tShow>1&&S.tg[1]!=null?`목표 ${S.tg[0]} + ${S.tg[1]} = <b>${tbT(S)}</b>`:`첫 목표 ${S.tg[0]}. 둘째 장은 ${TB_TG.filter(v=>v!==S.tg[0]).join('·')} 중 하나예요.`;
      return`<h4>아직 안 보인 숫자 카드</h4><table><tr><th>숫자</th><th>남음</th><th>숫자</th><th>남음</th></tr>${[1,2,3,4].map(v=>`<tr><td>${v}</td><td>${c[v]}장</td><td>${v+4}</td><td>${c[v+4]}장</td></tr>`).join('')}</table>
        <p class="mu">32장에서 내 카드와 남의 공개 카드를 뺐어요. 남의 숨긴 카드도 여기 들어 있어요.</p>${t?`<p>${t}</p>`:''}`});
    ctx.body.innerHTML=`<div class="targetbet-ops" style="grid-template-columns:repeat(${others.length},minmax(0,1fr))"></div><div class="targetbet-tb"><div class="targetbet-eq"></div><div class="targetbet-pot"></div></div><div class="targetbet-rng"></div><div class="targetbet-p targetbet-me"></div>`;
    ctx.body.appendChild(ctx.talk);
    const tip=document.createElement('div');tip.className='targetbet-tip';ctx.body.appendChild(tip);
    const upBox=document.createElement('div');ctx.body.appendChild(upBox);
    const q=s=>ctx.body.querySelector(s),ops=q('.targetbet-ops'),eq=q('.targetbet-eq'),pot=q('.targetbet-pot'),rgEl=q('.targetbet-rng'),mb=q('.targetbet-me');
    let show=null,wins=[],turn=null,fast=false,far=false;
    const seen=new Set(),nw=k=>!seen.has(k)&&!!seen.add(k); // 새로 받은 카드만 움직인다
    const W=ms=>fast?null:ctx.wait(ms);
    // 말 한 줄은 0.9초 + 글자당 0.04초 읽을 시간, 봇은 0.7~2초 고민(내가 빠진 뒤엔 짧게)
    let read=0;const say=(id,t)=>{ctx.say(id,t);read=900+40*t.length};
    const think=(span=1300,id)=>{if(fast)return null;const w=Math.max(read,700+Math.floor(ctx.R()*span));read=0;return id?ctx.think(id,w):ctx.wait(w)};
    const line=(id,t)=>{if(fast)return null;say(id,t);return think(0)};
    const isUp=l=>/^\+|전부/.test(l);
    const act=p=>{if(show&&show.hands[p.id]){const h=show.hands[p.id];return`<span class="targetbet-act ${h.bust?'targetbet-ngb':wins.includes(p.id)?'targetbet-okb':''}">${h.bust?'넘음':h.s}</span>`}
      if(!p.last)return'';return`<span class="targetbet-act${isUp(p.last)?' targetbet-upb':''}">${p.last}</span>`};
    const cls=p=>'targetbet-p'+(p.me?' targetbet-me':'')+(turn===p?' targetbet-turn':'')+(p.inh&&p.fold?' targetbet-fold':'')+(wins.includes(p.id)?' targetbet-wn':'');
    const vis=p=>tbSum(p.cards.slice(1));
    const draw=()=>{
      ops.innerHTML=others.map(p=>{const qn=info(p.id),open=show&&show.show&&!p.fold;
        const cs=!p.inh?`<span class="targetbet-st">${p.out?'칩 없음':''}</span>`:p.cards.map((c,i)=>i===0&&!open?BACK(1):NUM(c,{sm:1,nw:nw(p.id+i)&&i>0})).join('');
        const sm=!p.inh?'':open?`합 <b>${tbSum(p.cards)}</b>`:`보임 <b>${vis(p)}</b>+?`;
        return`<div class="${cls(p)}">${act(p)}<div class="targetbet-hd">${mono(qn,1)}<span>${esc(qn.name)}</span></div><div class="targetbet-cs${p.cards.length>=4?' targetbet-many':''}">${cs}</div><div class="targetbet-st">${sm}${sm?' · ':''}${ctx.ico('chip',null,'칩')} <b>${p.chips}</b></div></div>`}).join('');
      const t1=S.tg[0],t2=S.tShow>1?S.tg[1]:null;
      eq.innerHTML=S.tg.length?`${TG(t1,nw('T1'))}<b>+</b>${TG(t2,t2!=null&&nw('T2'))}<b>=</b><span class="targetbet-eqv">${t2!=null?t1+t2:'?'}</span>`:`${TG(null)}<b>+</b>${TG(null)}`;
      pot.innerHTML=`판돈<b>${tbPot(S)}</b>${S.carry?`이월 ${S.carry} 포함`:''}`;
      if(S.tg.length){const ms=tbSum(me.cards),vals=TB_TG.filter(x=>x!==t1).map(x=>t1+x);
        rgEl.innerHTML=`<span>목표 후보</span>`+vals.map(v=>`<i class="${t2!=null?(v===t1+t2?'targetbet-hit':'targetbet-gone'):me.inh&&ms>v?'targetbet-over':''}">${v}</i>`).join('')}
      else rgEl.innerHTML='';
      const ms=tbSum(me.cards);
      mb.className=cls(me);
      mb.innerHTML=`${act(me)}<div class="targetbet-cs${me.cards.length>=4?' targetbet-many':''}">${me.cards.length?me.cards.map((c,i)=>NUM(c,{hid:i===0,nw:nw('m'+i)})).join(''):BACK()+BACK()}</div><div class="targetbet-mi"><div class="targetbet-hd">${mono(info('me'),1)}<span>${esc(info('me').name)}</span></div><div class="targetbet-sum">${me.inh?`<small>내 합</small>${ms}`:'<small>칩 없음</small>'}</div><div class="targetbet-st">${ctx.ico('chip',null,'칩')} <b>${me.chips}</b>${me.put?` · 낸 칩 ${me.put}`:''}</div></div>`;
    };
    const clearIn=()=>{ctx.bar.innerHTML='';ctx.bar.onclick=null;upBox.innerHTML='';upBox.onclick=null;ctx.hint('');tip.textContent=''};
    // 내 베팅: 올릴 칩(1~3)을 고르고 단추로
    const myBet=()=>{const o=tbOpts(S,me);let k=Math.min(2,Math.max(1,o.up));
      return ctx.input(res=>{
        const paint=()=>{
          upBox.innerHTML=o.canRaise?`<div class="targetbet-ups"><span>올릴 칩</span>${[1,2,3].map(x=>`<button aria-pressed="${x===k}" data-u="${x}"${x>o.up?' disabled':''}>+${x}</button>`).join('')}</div>`:'';
          ctx.bar.innerHTML=(o.toCall>0?`<button class="btn ghost" data-a="f">포기</button><button class="btn" data-a="c">${o.toCall>=me.chips?'전부':'따라가기'} ${o.toCall}</button>`:`<button class="btn ghost" data-a="c">그대로</button>`)+
            `<button class="btn" data-a="r"${o.canRaise?'':' disabled'}>올리기 +${k}</button>`};
        upBox.onclick=e=>{const t=e.target.closest('button');if(t&&!t.disabled){k=Math.max(1,Math.min(o.up,+t.dataset.u||1));paint()}};
        ctx.bar.onclick=e=>{const t=e.target.closest('button');if(t&&!t.disabled&&t.dataset.a)res({a:t.dataset.a,k})};
        paint();
        // 올리기가 막혔으면 그 까닭을 보여 준다(12-20 플레이: 남이 먼저 올려 못 올리는데 안내가 없었음)
        const no=tbNoUp(S,me);
        tip.textContent=no?(o.toCall>0?`따라가기 ${o.toCall}칩 · `:'')+no:o.toCall>0?`포기하면 낸 칩을 잃어요 · 따라가기 ${o.toCall}칩 · 올리기는 ${o.toCall}칩 + 올릴 칩`:'그대로는 칩 없이 넘기기 · 올리기는 올릴 칩만큼';
        ctx.hint(o.toCall>0?`${no?'포기·따라가기':'포기·따라가기·올리기'} 중 고르세요. 따라가기는 ${o.toCall}칩.`:no?'그대로 넘기세요.':'그대로 넘기거나 올리세요.');
      })};
    const myDraw=()=>ctx.input(res=>{
      ctx.bar.innerHTML=`<button class="btn ghost" data-h="0">그만</button><button class="btn" data-h="1">한 장 더</button>`;
      ctx.bar.onclick=e=>{const t=e.target.closest('button');if(t&&t.dataset.h)res(t.dataset.h==='1')};
      tip.textContent=`내 합 ${tbSum(me.cards)} · 받은 카드는 모두에게 보여요 (${2+TB_MORE-me.cards.length}장 더 가능) · 합이 같으면 카드 적은 쪽이 이겨요`;
      ctx.hint('한 장 더 받을지, 여기서 그만할지 고르세요.');
    });
    const betting=async()=>{let i;
      while((i=tbActor(S))>=0){
        const p=S.P[i],o=tbOpts(S,p);turn=p;draw();
        // 차례인 자리가 정함: 'f'·'c'·'r1'~'r3'(올릴 칩). 남이 보낸 값은 지금 할 수 있는 것인지 검사
        const v=await ctx.act(p.id,'a'+hk+'n'+(n++),async()=>{let d;
          if(p.me&&!ctx.auto){d=await myBet();clearIn()}
          else{await(p.me?W(150):think(me.fold||!me.inh?300:1300,p.id));d=tbBot(S,p)}
          return d.a==='r'?'r'+d.k:d.a},{ok:v=>v==='c'||v==='f'&&o.toCall>0||/^r[1-3]$/.test(v)&&o.canRaise&&+v[1]<=o.up});
        const r=tbAct(S,p,v[0],+v[1]||0);turn=null;draw();
        if(!p.me&&p.type!=='human'&&!fast&&(r.a==='r'||(r.a==='f'&&TK(1,hk,n)()<.5)||(r.a==='c'&&r.label==='따라감'&&TK(1,hk,n)()<.25)))say(p.id,LINES[r.a][p.type]||'…');
      }};
    // 온라인: 섞기는 방장 기기만(숨긴 무작위 ctx.hs). 숨긴 첫 카드는 그 사람에게만(see), 공개 카드·받은 카드·목표 카드는 열 때, 남은 숨긴 카드는 판 끝에 심판 값으로
    const nOk=v=>Number.isInteger(v)&&v>=1&&v<=8;let hk=0,n=0;
    draw();
    ctx.card({kick:'CLIFF 12',big:'목표 숫자 베팅',sm:`${TB_HANDS}판 · 칩 ${TB_START}개로 시작`});
    await ctx.wait(1900);
    while(!tbOver(S)){
      show=null;wins=[];turn=null;seen.clear();const cr=S.carry,k=hk=S.hand+1;n=0;tbStart(S,await ctx.hs('dl'+k));
      const ins=S.P.filter(p=>p.inh);
      for(const p of ins){const v=await ctx.act(null,'c'+k+'p'+S.P.indexOf(p),()=>p.cards[0],{hide:true,see:p.id,ok:nOk});if(v!=null)p.cards[0]=v}
      const u=await ctx.act(null,'u'+k,()=>[S.tg[0],...ins.map(p=>p.cards[1])],{ok:v=>Array.isArray(v)&&v.length===ins.length+1&&TB_TG.includes(v[0])&&v.slice(1).every(nOk)});
      S.tg[0]=u[0];ins.forEach((p,j)=>p.cards[1]=u[j+1]);
      ctx.pill(`${k}/${TB_HANDS}판`);draw();
      await line(null,`${k}번째 판입니다. 모두 판돈 1개를 냅니다.`+(cr?` 이월 칩 ${cr}개가 더해집니다.`:''));
      // 역전이 수학적으로 끝났으면 한 번만 알린다(12-20 플레이: 마지막 판 전에 이미 못 따라잡는데 안내가 없었음)
      if(!far&&tbFar(S,me)){far=true;await line(null,'남은 판을 모두 크게 이겨도 1등 칩에는 닿을 수 없습니다.')}
      await line(null,`첫 목표 카드는 ${S.tg[0]}입니다. 첫 베팅을 시작합니다.`);
      await betting();
      if(tbLive(S).length>1){
        tbStartDraw(S);draw();await line(null,'이제 차례로 한 장 더 받을지 정하십시오.');let i;
        while((i=tbDrawer(S))>=0){
          const p=S.P[i];turn=p;draw();let h;
          h=await ctx.act(p.id,'w'+k+'n'+(n++),async()=>{if(p.me&&!ctx.auto){const h=await myDraw();clearIn();return h}
            await(p.me?W(150):think(me.fold||!me.inh?300:1100,p.id));return tbBotDraw(S,p)},{ok:v=>typeof v==='boolean'});
          const nc=p.cards.length;tbDraw(S,p,h);
          if(p.cards.length>nc)p.cards[nc]=await ctx.act(null,'x'+k+'n'+(n++),()=>p.cards[nc],{ok:nOk}); // 받은 카드(공개)
          turn=null;draw();
          if(!p.me&&p.type!=='human'&&!fast&&TK(2,k,n)()<.3)say(p.id,LINES[h?'h':'s'][p.type]||'…');
        }
      }
      S.tg[1]=await ctx.act(null,'r'+k,()=>S.tg[1],{ok:v=>TB_TG.includes(v)&&v!==S.tg[0]});tbReveal(S);draw();
      if(!fast){ctx.flash(`목표 ${tbT(S)}`,'',`${S.tg[0]} + ${S.tg[1]}`);await W(500)}
      await line(null,`두 번째 목표 카드는 ${S.tg[1]}, 목표는 ${tbT(S)}입니다.`+(tbLive(S).length>1?' 마지막 베팅입니다.':''));
      if(tbLive(S).length>1)await betting();
      const live=tbLive(S);
      if(live.length>1){const v=await ctx.act(null,'s'+k,()=>live.map(p=>p.cards[0]),{ok:v=>Array.isArray(v)&&v.length===live.length&&v.every((x,j)=>nOk(x)&&(live[j].cards[0]==null||live[j].cards[0]===x))});live.forEach((p,j)=>p.cards[0]=v[j])}
      const res=tbSettle(S);show=res;wins=res.pots.flatMap(x=>x.ids);draw();
      for(const p of S.P)if(p.out)ctx.out(p.id);
      if(!fast){
        await think(0);
        const top=res.pots[0];ctx.turn(null,top?`${top.ids.map(NM).join(', ')} 승리`:'모두 넘음');
        if(!me.chips&&me.out)ctx.flash('탈락','bad','칩이 모두 떨어졌습니다');
        if(!res.pots.length)await line(null,res.lost?'모두 목표를 넘었습니다. 마지막 판이라 판돈은 사라집니다.':`모두 목표를 넘었습니다. 판돈 ${res.carry}개는 다음 판으로 넘어갑니다.`);
        for(const x of res.pots.slice(0,2)){const nm=jo(x.ids.map(NM).join(', '),'이','가'),h=res.hands[x.ids[0]];
          // 합이 같아 카드 수로 갈렸으면 동점 규칙을 같이 말한다
          await line(null,!res.show?`모두 포기했습니다. ${nm} 판돈 ${x.amt}개를 가져갑니다.`:tbByCount(res,x.ids)?`합이 같으면 카드가 적은 쪽이 이깁니다. ${nm} 합 ${h.s}, 카드 ${h.n}장으로 판돈 ${x.amt}개를 가져갑니다.`:`${nm} 합 ${h.s}로 판돈 ${x.amt}개를 가져갑니다.`)}
        if(res.pots.length&&res.carry)await line(null,res.lost?`남은 판돈 ${res.lost}개는 사라집니다.`:`남은 판돈 ${res.carry}개는 다음 판으로 넘어갑니다.`);
        const bw=S.P.find(p=>!p.me&&p.type!=='human'&&wins.includes(p.id));if(bw&&TK(3,k)()<.5)await line(bw.id,LINES.w[bw.type]||'…');
      }
      if(!me.chips&&!fast&&!tbOver(S)){await line(null,'칩이 모두 떨어졌습니다. 남은 판은 빠르게 진행합니다.');fast=true}
      if(fast||ctx.auto)await W(150);
      else await ctx.input(res=>{ctx.bar.innerHTML=`<button class="btn">${tbOver(S)?'결과 보기':'다음 판'}</button>`;ctx.bar.firstChild.onclick=()=>res()});
      ctx.bar.innerHTML='';
    }
    // 끝 순위(동점은 무작위)는 심판 값으로 — 온라인 기기마다 같게. 남이 보낸 순서는 칩·탈락 순서가 맞는지 검사
    const o0=tbOrder(S),cmp=(a,b)=>b.chips-a.chips||(b.out||99)-(a.out||99),ix=await ctx.act(null,'rk',()=>o0.map(id=>S.P.findIndex(p=>p.id===id)),
      {ok:v=>Array.isArray(v)&&v.length===S.P.length&&new Set(v).size===v.length&&v.every((i,j)=>Number.isInteger(i)&&i>=0&&i<S.P.length&&(!j||cmp(S.P[v[j-1]],S.P[i])<=0))});
    const order=ix.map(i=>S.P[i].id),score={};for(const p of S.P)score[p.id]=p.chips;
    ctx.done({order,tie:tbTie(S,order),score,unit:'칩',mine:[['남은 칩',me.chips],['가져간 판',me.won+'번'],['목표 딱 맞힘',me.exact+'번'],['포기',me.folds+'번']],review:tbReview(S,id=>id===me.id?'나':info(id).name)});
  }
});
})();

;// ── games/halves.js
(()=>{
// CORE START — 나누고 고르기 규칙(화면과 상관없음, sim/halves.test.js가 이 구간을 읽는다)
const HV_G=6,HV_RN=6,HV_LO=-3,HV_HI=5,HV_SEE=2,HV_MU=(HV_LO+HV_HI)/2,HV_F=(1<<HV_G)-1; // 보석 6개(-3~+5), 6판, 각자 2개씩 몰래 봄
const hvIn=(m,i)=>(m>>i&1)===1; // m: 왼쪽 무더기에 든 보석(비트), i번 보석이 왼쪽인가
const hvCnt=m=>{let c=0;for(let i=0;i<HV_G;i++)c+=m>>i&1;return c};
const hvOk=m=>Number.isInteger(m)&&m>=0&&m<=HV_F;
// 한 판 보석: v 값, see[p] = p가 몰래 본 칸 2개(서로 다른 칸, 남은 2개는 아무도 모름). 누가 어느 칸을 봤는지는 서로 모른다
function hvDeal(R){const v=[],p=shuffle([...Array(HV_G).keys()],R);for(let i=0;i<HV_G;i++)v.push(HV_LO+Math.floor(R()*(HV_HI-HV_LO+1)));return{v,see:[p.slice(0,HV_SEE),p.slice(HV_SEE,2*HV_SEE)]}}
const hvKn=(g,p)=>{const k={};for(const i of g.see[p])k[i]=g.v[i];return k};
// 어림값: 아는 보석은 값, 모르는 보석은 평균(1). left=true면 왼쪽 무더기
const hvEst=(kn,m,left)=>{let s=0;for(let i=0;i<HV_G;i++)if(hvIn(m,i)===left)s+=i in kn?kn[i]:HV_MU;return s};
const hvSum=(v,m,left)=>{let s=0;for(let i=0;i<HV_G;i++)if(hvIn(m,i)===left)s+=v[i];return s};
const hvFlip=(R,m)=>R()<.5?m:HV_F^m; // 왼쪽·오른쪽은 아무 뜻 없음
// ── 나누기(돌려줌: 왼쪽 무더기 비트) ──
// 반반: 아는 값 기준 두 무더기 어림이 가장 비슷하게(only33=3:3만)
function hvEqSet(kn,only33){let best=1e9,o=[];for(let m=1;m<HV_F;m++){if(only33&&hvCnt(m)!==HV_G>>1)continue;const d=Math.abs(hvEst(kn,m,true)-hvEst(kn,m,false));if(d<best-1e-9){best=d;o=[m]}else if(d<best+1e-9)o.push(m)}return o}
const hvDivEq=(kn,R,only33)=>{const o=hvEqSet(kn,only33);return o[Math.floor(R()*o.length)]};
// 미끼: 내가 아는 나쁜 보석을 모르는 것들과 큰 무더기로, 아는 좋은 보석은 작은 무더기로
function hvLureBase(kn){const good=[],rest=[];for(let i=0;i<HV_G;i++)(i in kn&&kn[i]>HV_MU?good:rest).push(i);let m=0;for(const i of rest)m|=1<<i;return{m,good,unk:rest.filter(i=>!(i in kn))}}
function hvDivLure(kn,R){const{m,good,unk}=hvLureBase(kn);return hvFlip(R,good.length?m:m&~(1<<unk[Math.floor(R()*unk.length)]))}
// 이상한 나누기: 아는 게 나쁘면 6:0으로 통째 넘기기, 좋으면 가장 좋은 하나만 따로(5:1)
function hvDivOdd(kn,R){const ks=Object.keys(kn).map(Number),s=ks.reduce((a,i)=>a+kn[i],0);
  if(s<HV_SEE*HV_MU)return hvFlip(R,HV_F);const b=ks.sort((a,c)=>kn[c]-kn[a])[0];return hvFlip(R,HV_F^(1<<b))}
// ── 고르기(돌려줌: true=왼쪽 무더기를 가져감) ──
const hvChEV=(kn,m,R)=>{const a=hvEst(kn,m,true),b=hvEst(kn,m,false);return a>b||a===b&&R()<.5};
const hvChBig=(kn,m,R)=>{const c=2*hvCnt(m);return c!==HV_G?c>HV_G:hvChEV(kn,m,R)};
const hvChGood=(kn,m,R)=>{let a=0,b=0;for(const i in kn)if(kn[i]>HV_MU)hvIn(m,+i)?a++:b++;return a!==b?a>b:hvChEV(kn,m,R)};
// 읽는 고르기: 상대가 본 2칸과 모르는 값을 표본으로 깔고, 그 세계의 상대가 이 나누기를 할 법한 만큼 무게를 준다
// (상대 모형: 반반 50% · 미끼 30% · 이상한 나누기 10% · 아무렇게 10%). 무게 준 평균이 큰 무더기를 가져간다
const HV_MIX={eq:.5,lure:.3,odd:.1,any:.1};
function hvLike(kd,m,mix=HV_MIX){
  const eq=hvEqSet(kd),pe=eq.filter(x=>x===m).length/eq.length,e3=mix.eq33?hvEqSet(kd,true):null,p3=e3?e3.filter(x=>x===m).length/e3.length:0;
  const{m:lm,good,unk}=hvLureBase(kd);let pl=0;
  if(good.length)pl=(m===lm||m===(HV_F^lm))?.5:0;else for(const u of unk){const x=lm&~(1<<u);if(m===x||m===(HV_F^x))pl+=.5/unk.length}
  const ks=Object.keys(kd).map(Number),s=ks.reduce((a,i)=>a+kd[i],0);let po=0;
  if(s<HV_SEE*HV_MU)po=m===HV_F||m===0?.5:0;else{const b=ks.sort((a,c)=>kd[c]-kd[a])[0],x=HV_F^(1<<b);po=m===x||m===(HV_F^x)?.5:0}
  return(mix.eq||0)*pe+(mix.eq33||0)*p3+(mix.lure||0)*pl+(mix.odd||0)*po+(mix.any||0)/(HV_F+1)}
function hvChInf(kn,m,R,S=160,mix=HV_MIX){
  const unk=[];for(let i=0;i<HV_G;i++)if(!(i in kn))unk.push(i);
  let W=0,L=0,Rt=0;
  for(let s=0;s<S;s++){const v={...kn};for(const i of unk)v[i]=HV_LO+Math.floor(R()*(HV_HI-HV_LO+1));
    const sh=shuffle(unk.slice(),R),kd={};for(const i of sh.slice(0,HV_SEE))kd[i]=v[i];
    const w=hvLike(kd,m,mix);W+=w;let a=0,b=0;for(let i=0;i<HV_G;i++)hvIn(m,i)?a+=v[i]:b+=v[i];L+=w*a;Rt+=w*b}
  return L>Rt||L===Rt&&R()<.5}
// 생각하는 나누기: 상대가 아는 칸·값을 표본으로 놓고, 상대가 '어림값 큰 쪽'(70%)이나 '아는 좋은 보석 쪽'(30%)을 고른다고 볼 때 내 몫 기대가 가장 큰 나누기
function hvDivMC(kn,R,S=100,noise=.4,cm={ev:.7,good:.3}){
  const unk=[];for(let i=0;i<HV_G;i++)if(!(i in kn))unk.push(i);
  const ws=[];for(let s=0;s<S;s++){const v={...kn};for(const i of unk)v[i]=HV_LO+Math.floor(R()*(HV_HI-HV_LO+1));const kc={};for(const i of shuffle(unk.slice(),R).slice(0,HV_SEE))kc[i]=v[i];ws.push({v,kc})}
  let best=-1e9,bm=0;
  for(let m=0;m<=HV_F;m++){let t=0;
    for(const{v,kc}of ws){const a=hvEst(kc,m,true),b=hvEst(kc,m,false);let g1=0,g2=0;for(const i in kc)if(kc[i]>HV_MU)hvIn(m,+i)?g1++:g2++;
      const c=2*hvCnt(m),ev=a>b?1:a<b?0:.5,pL=(cm.ev||0)*ev+(cm.good||0)*(g1>g2?1:g1<g2?0:ev)+(cm.big||0)*(c>HV_G?1:c<HV_G?0:ev)+(cm.any||0)*.5,sl=hvSum(v,m,true),sr=hvSum(v,m,false);t+=pL*sr+(1-pL)*sl}
    const e=t/S+(R()-.5)*noise;if(e>best){best=e;bm=m}}
  return bm}
// ── 봇 성격: 나누기·고르기 방법을 판마다 이 비율로 섞는다(늘 같은 수면 사람이 1~2판에 읽는다)
// 12-07 고르기에 '읽기'를 섞음: 섞기 전엔 단순한 '미끼 나누기+아는 좋은 보석 쪽'이 봇 평균 55%(기준선)였다 → 53% ──
const HV_BOT={
  greedy:{div:{lure:.55,eq:.45},ch:{big:.3,ev:.35,inf:.35}},          // 욕심: 큰 미끼 무더기에 나쁜 걸 숨김, 고를 땐 큰 무더기
  safe:{div:{eq:1},ch:{ev:.75,inf:.25}},                                   // 짠돌이: 아는 값 반반
  calc:{div:{mc:.75,eq:.25},ch:{inf:.8,ev:.2}},                  // 계산: 기대값, 나눈 모양을 읽음
  bluff:{div:{odd:.4,lure:.2,eq:.4},ch:{ev:.5,inf:.3,any:.2}},        // 허세: 6:0·5:1 같은 이상한 나누기
  loyal:{div:{eq33:1},ch:{ev:.55,inf:.45}},                                // 의리: 늘 3:3
  fox:{div:{mc:.55,lure:.3,eq:.15},ch:{inf:.8,good:.2}},         // 여우: 상대가 아는 칸을 추리해 반대로
  coward:{div:{eq:1},ch:{good:.7,inf:.15,ev:.15}},                      // 겁쟁이: 내가 아는 좋은 보석 쪽
};
const HV_DIV={eq:(kn,R)=>hvDivEq(kn,R),eq33:(kn,R)=>hvDivEq(kn,R,true),lure:hvDivLure,odd:hvDivOdd,mc:(kn,R)=>hvDivMC(kn,R)};
const HV_CH={ev:hvChEV,big:hvChBig,good:hvChGood,inf:(kn,m,R)=>hvChInf(kn,m,R),any:(kn,m,R)=>R()<.5};
const hvMix=(o,R)=>{const k=Object.keys(o);return k[pickW(k.map(x=>o[x]),R)]};
const hvAgent=type=>{const b=HV_BOT[type]||HV_BOT.calc;return{div:(kn,R)=>HV_DIV[hvMix(b.div,R)](kn,R),ch:(kn,m,R)=>HV_CH[hvMix(b.ch,R)](kn,m,R)}};
// 상대 성격의 버릇 모형: 나누기는 mc→미끼로, 고르기는 inf→어림값으로 어림잡고 아무렇게 5%를 더한다
function hvModel(type){const b=HV_BOT[type]||HV_BOT.calc,dm={any:.05},cm={any:.05};
  for(const k in b.div){const t=k==='mc'?'lure':k;dm[t]=(dm[t]||0)+.95*b.div[k]}
  for(const k in b.ch){const t=k==='inf'?'ev':k;cm[t]=(cm[t]||0)+.95*b.ch[k]}
  return{dm,cm}}
// 시험의 '생각하는 사람' 잣대: 상대 성격을 알면 그 버릇으로, 모르면 일반 모형으로 읽는다
const hvThink=type=>{const M=type?hvModel(type):{dm:HV_MIX,cm:{ev:.7,good:.3}};return{div:(kn,R)=>hvDivMC(kn,R,100,.4,M.cm),ch:(kn,m,R)=>hvChInf(kn,m,R,160,M.dm)}};
const HV_THINK=hvThink();
// 한 판 결과: 고른 사람이 고른 무더기, 나눈 사람이 남은 무더기
function hvRound(g,d,m,left){const c=1-d,got=[0,0];got[c]=hvSum(g.v,m,left);got[d]=hvSum(g.v,m,!left);return got}
// 한 경기: 6판, 나누는 사람 번갈아(첫 판은 무작위). 합이 같으면 마지막 판에 고른 사람이 이김
const hvWinner=(tot,lastCh)=>tot[0]>tot[1]?0:tot[0]<tot[1]?1:lastCh;
function hvMatch(R,ag){const tot=[0,0],log=[];let d=R()<.5?0:1;
  for(let r=0;r<HV_RN;r++){const g=hvDeal(R),m=ag[d].div(hvKn(g,d),R);if(!hvOk(m))throw new Error('잘못된 나누기 '+m);
    const left=!!ag[1-d].ch(hvKn(g,1-d),m,R),got=hvRound(g,d,m,left);tot[0]+=got[0];tot[1]+=got[1];log.push({d,m,left,got,g});d=1-d}
  const lastCh=1-log[HV_RN-1].d;return{w:hvWinner(tot,lastCh),tot,log,tie:tot[0]===tot[1]}}
// 판 기록: 판마다 보석 값 전부, 누가 어느 보석을 몰래 봤는지, 나눈 모양과 고른 쪽. log=hvMatch의 log 모양, nm=[이름0, 이름1]
function hvReview(log,nm){
  const o=[`몰래 본 보석: ( ) ${nm[0]} · [ ] ${nm[1]}`];
  log.forEach((x,k)=>{const gem=i=>{const t='ABCDEF'[i]+fmt(x.g.v[i]);return x.g.see[0].includes(i)?`(${t})`:x.g.see[1].includes(i)?`[${t}]`:t},
    pile=lf=>[...Array(HV_G).keys()].filter(i=>hvIn(x.m,i)===lf).map(gem).join(' ')||'없음';
    o.push(`${k+1}판 ${nm[x.d]} 나눔 · ${nm[1-x.d]} ${x.left?'왼쪽':'오른쪽'} → ${nm[0]} ${fmt(x.got[0])} : ${nm[1]} ${fmt(x.got[1])}`);
    o.push(`  왼쪽 ${pile(true)} | 오른쪽 ${pile(false)}`)});
  return o;
}
const EXPORT={hvReview,HV_F,HV_G,HV_RN,HV_LO,HV_HI,HV_SEE,HV_MU,HV_BOT,HV_MIX,HV_DIV,HV_CH,HV_THINK,hvModel,hvThink,hvIn,hvCnt,hvOk,hvDeal,hvKn,hvEst,hvSum,hvFlip,hvEqSet,hvDivEq,hvLureBase,hvDivLure,hvDivOdd,hvChEV,hvChBig,hvChGood,hvLike,hvChInf,hvDivMC,hvMix,hvAgent,hvRound,hvWinner,hvMatch};
// CORE END

// 대사: 0 시작, 1 나눌 때, 2 고를 때, 3 더 받았을 때, 4 덜 받았을 때
const HV_TALK={
  greedy:['보석은 전부 내 거야.','골라 봐. 큰 게 좋지?','많은 쪽이 내 거야!','하하, 많이 챙겼다!','이건 계산 밖인데…'],
  safe:['반반이면 충분해요.','공평하게 나눴어요.','이쪽이 확실해요.','휴, 다행이에요.','아이고, 손해네요.'],
  calc:['기댓값대로 갑니다.','어느 쪽이든 같습니다.','이쪽 기댓값이 큽니다.','예상대로입니다.','흥미로운 결과군요.'],
  bluff:['이번엔 크게 간다!','자, 마음대로 골라.','이건 안 봐도 알아.','봤지? 내가 이겼어!','…일부러 준 거야.'],
  loyal:['정직하게 나누겠습니다.','셋씩 나눴습니다.','이쪽으로 하겠습니다.','감사히 받겠습니다.','좋은 수였습니다.'],
  fox:['네가 본 게 뭘까?','어디 한번 골라 봐.','그쪽은 함정이지?','걸려들었네.','흠, 이번만 봐준다.'],
  coward:['저, 잘 못해요…','이, 이렇게 나눌게요.','아는 쪽으로 할게요.','어? 많이 받았다!','으앗, 손해다…'],
};
const HV_ABC='ABCDEF';
// 보석 하나: v=보이는 값(null이면 ?), mine=내가 본 보석, op=상대가 본 보석(공개 뒤), c=상대 색
const hvGem=(i,v,o={})=>`<button class="halves-gem${o.mine?' halves-mine':''}${v==null?' halves-hid':v>0?' halves-pos':v<0?' halves-neg':''}" data-i="${i}"${o.dis?' disabled':''} aria-label="${HV_ABC[i]} 보석 ${v==null?'모름':fmt(v)}"><i><b>${v==null?'?':fmt(v)}</b></i><small>${HV_ABC[i]}${o.op?`<em style="--c:${o.c}"></em>`:''}</small></button>`;
const hvDemoPile=(t,gems,sm)=>`<div class="halves-pile"><div class="halves-ph"><b>${t}</b><small>${sm}</small></div><div class="halves-gs">${gems}</div></div>`;

LS.register({
  id:'halves',title:'나누고 고르기',cat:'cliff',players:2,range:[2,2],
  desc:'한 사람이 보석을 둘로 나누고, 다른 사람이 한 무더기를 골라요. 서로 아는 보석이 달라요.',
  sim(R,players){const ag=players.map(p=>p.type?hvAgent(p.type):HV_THINK),r=hvMatch(R,ag),w=players[r.w],l=players[1-r.w];
    return{order:[w.id,l.id],score:{[players[0].id]:r.tot[0],[players[1].id]:r.tot[1]}}},
  goal:"6판 동안 보석 합을 더 많이 모으기",
  core:["나누는 사람이 보석 6개를 두 무더기로 나눠요.","고르는 사람이 한 무더기를 가져가고, 남은 건 나눈 사람 몫.","나는 2개, 상대는 다른 2개의 값만 몰래 알아요."],
  rules:`<ol><li>판마다 보석 ${HV_G}개를 엎어 둬요. 값은 ${HV_LO}~${fmt(HV_HI)} 사이예요.</li>
<li>나는 그중 <b>${HV_SEE}개</b>, 상대는 <b>다른 ${HV_SEE}개</b>의 값을 몰래 봐요. 남은 ${HV_G-2*HV_SEE}개는 아무도 몰라요. 상대가 어느 보석을 봤는지는 알 수 없어요.</li>
<li><b>나누는 사람</b>이 보석을 두 무더기로 나눠요. 크기는 자유(6:0도 돼요).</li>
<li><b>고르는 사람</b>이 한 무더기를 가져가고, 남은 무더기는 나눈 사람 몫이에요.</li>
<li>역할을 번갈아 <b>${HV_RN}판</b>. 보석 값의 합이 큰 사람이 이겨요.</li>
<li>합이 같으면 <b>마지막 판에 고른 사람</b>이 이겨요. 첫 판에 나누는 사람은 무작위예요.</li></ol>`,
  intro:{kick:'CLIFF 13',slides:[
    {art:`<div class="tcard"><div class="kick">CLIFF 13</div><div class="tt serif">나누고 고르기</div><div class="ts">CLIFF · 1:1</div><div class="ln2"></div></div>`,
     line:'벼랑 끝 탈락전, 나누고 고르기를 소개하겠습니다.'},
    {art:`<div class="halves-row">${[null,4,null,null,-2,null].map((v,i)=>hvGem(i,v,{mine:v!=null,dis:1})).join('')}</div>`,
     line:`판마다 보석 ${HV_G}개를 엎어 둡니다. 값은 ${HV_LO}부터 ${fmt(HV_HI)}까지입니다.`,memo:`당신은 ${HV_SEE}개, 상대는 다른 ${HV_SEE}개의 값만 몰래 봅니다. 상대가 어느 것을 봤는지는 모릅니다.`},
    {art:`<div class="halves-piles halves-demo">${hvDemoPile('왼쪽',[0,2,3,4].map(i=>hvGem(i,i===4?-2:null,{mine:i===4,dis:1})).join(''),'아는 합 -2 · 모름 3')}${hvDemoPile('오른쪽',hvGem(1,4,{mine:1,dis:1})+hvGem(5,null,{dis:1}),'아는 합 +4 · 모름 1')}</div>`,
     line:'나누는 사람이 보석을 두 무더기로 나눕니다. 크기는 자유입니다.',memo:'보석을 누르면 반대쪽 무더기로 옮겨집니다.'},
    {art:`<div class="halves-piles halves-demo">${hvDemoPile('왼쪽',[[0,2],[2,-1],[3,3],[4,-2]].map(([i,v])=>hvGem(i,v,{mine:i===4,op:i===0||i===3,c:'#b59bf6',dis:1})).join(''),'고른 사람 +2')}${hvDemoPile('오른쪽',hvGem(1,4,{mine:1,dis:1})+hvGem(5,1,{dis:1}),'나눈 사람 +5')}</div>`,
     line:'고르는 사람이 한 무더기를 가져가고, 남은 무더기는 나눈 사람이 가집니다.',memo:'공개 때 상대가 봤던 보석에 점이 찍힙니다. 상대의 나누기 버릇을 읽으십시오.'},
    {art:`<div class="tlw"><div class="tl"><span>${HV_RN}판</span>·<span>역할 교대</span></div><div class="tlb">합이 같으면 마지막 판에 고른 사람 승</div></div>`,
     line:'그럼, 게임을 시작하겠습니다.',memo:`역할을 번갈아 ${HV_RN}판, 보석 합이 큰 사람이 이깁니다.`},
  ]},
  css:`
.halves-wrap{display:flex;flex-direction:column;gap:8px}
.halves-info{display:flex;align-items:stretch;gap:6px}
.halves-side{flex:1 1 0;min-width:0;display:flex;align-items:center;gap:6px;border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:4px 7px;transition:border-color .2s,box-shadow .2s}
.halves-side.halves-turn{border-color:var(--gold2);box-shadow:0 0 0 1px rgba(236,210,154,.25),0 0 14px -4px rgba(236,210,154,.5)}
.halves-side div{flex:1;min-width:0;line-height:1.2}
.halves-side b{display:block;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.halves-side small{display:block;font-size:11px;color:var(--mu);white-space:nowrap}
.halves-side em{flex:none;font-style:normal;font-size:17px;font-weight:900;color:var(--gold2)}
.halves-dot{flex:none;width:12px;height:12px;border-radius:50%;background:var(--c)}
.halves-mid{flex:none;display:grid;place-items:center;font-size:11px;font-weight:800;color:var(--gold2);min-width:34px;text-align:center}
.halves-piles{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.halves-pile{min-width:0;border:1px solid var(--line);border-radius:12px;padding:6px 5px 8px;background:rgba(255,255,255,.02);transition:border-color .2s,box-shadow .2s,opacity .2s}
.halves-pile.halves-tap{cursor:pointer}
.halves-pile.halves-all{grid-column:1/-1}
.halves-pile.halves-got{border-color:var(--gold2);box-shadow:0 0 0 1px rgba(236,210,154,.3),0 0 18px -4px rgba(236,210,154,.6)}
.halves-pile.halves-left{opacity:.75}
.halves-ph{display:flex;flex-direction:column;align-items:center;gap:1px;padding:0 3px 5px;text-align:center}
.halves-ph b{font-size:12.5px;color:var(--gold2);white-space:nowrap}
.halves-ph small{font-size:11px;color:var(--mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.halves-gs{display:flex;flex-wrap:wrap;justify-content:center;gap:4px;min-height:66px;align-content:flex-start}
.halves-gem{width:44px;height:62px;border:0;background:none;padding:0;display:flex;flex-direction:column;align-items:center;gap:2px;-webkit-tap-highlight-color:transparent;color:var(--tx)}
.halves-gem i{display:grid;place-items:center;width:44px;height:46px;clip-path:polygon(50% 0,100% 26%,100% 74%,50% 100%,0 74%,0 26%);background:linear-gradient(160deg,#3a3646,#1a1820);font-style:normal;transition:transform .15s}
.halves-gem b{font-size:15px;font-weight:900}
.halves-gem small{font-size:11px;color:var(--mu);display:flex;align-items:center;gap:3px;line-height:12px}
.halves-gem small em{width:7px;height:7px;border-radius:50%;background:var(--c)}
.halves-hid b{color:var(--mu)}
.halves-mine i{background:linear-gradient(160deg,#ecd29a,#8a6a33)}.halves-mine b{color:#1a140a}
.halves-pos:not(.halves-mine) i{background:linear-gradient(160deg,#2f6b4f,#173527)}.halves-pos:not(.halves-mine) b{color:#c9f2dc}
.halves-neg:not(.halves-mine) i{background:linear-gradient(160deg,#7a2c29,#3a1514)}.halves-neg:not(.halves-mine) b{color:#ffd3cf}
.halves-gem:not(:disabled):active i{transform:scale(.92)}
.halves-row{display:flex;gap:4px;flex-wrap:wrap;justify-content:center;max-width:300px}
.halves-demo{width:min(300px,86vw)}
.halves-msg{font-size:13px;color:var(--gold2);text-align:center;min-height:20px}
@media (max-height:700px){.halves-wrap{gap:6px}.halves-gs{min-height:62px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    const PL=ctx.players,me=PL.find(p=>p.me)||PL[0],op=PL.find(p=>p!==me),fl=me===PL[0]?0:1,hum=op.type==='human',ag=hvAgent(op.type),line=k=>(HV_TALK[op.type]||HV_TALK.calc)[k];
    const nm=i=>i?op.name:'당신',ga=i=>i?jo(op.name,'이','가'):'당신이';
    const tot=[0,0],hist=[],log=[];let d=ctx.R()<.5?0:1,r=0,g=null,m=0,kn=null,phase='',got=null,left=null,lastCh=-1;
    // 온라인: 값은 늘 자리 0 기준, 이 기기 화면(0=나)으로는 fl만큼 바꿔 읽는다
    d=fl^await ctx.act(null,'d',()=>d^fl,{ok:v=>v===0||v===1});
    const seeOk=v=>Array.isArray(v)&&v.length===4&&v[0]!==v[1]&&v.every((x,q)=>Number.isInteger(x)&&(q<2?x>=0&&x<HV_G:x>=HV_LO&&x<=HV_HI));
    ctx.body.innerHTML=`<div class="halves-wrap"><div class="halves-info"></div><div class="halves-piles"></div><div class="halves-msg"></div></div>`;
    const wrap=ctx.body.firstChild,info=wrap.querySelector('.halves-info'),piles=wrap.querySelector('.halves-piles'),msg=wrap.querySelector('.halves-msg');
    wrap.appendChild(ctx.talk);
    let sayT=0;
    const say=async(id,t)=>{const w=sayT-Date.now();if(w>0)await ctx.wait(w);ctx.say(id,t);sayT=Date.now()+900+40*t.length};
    const think=async f=>{const w=ctx.think(op.id);await ctx.wait(30);const x=f();await w;return x};
    const side=i=>{const t=phase==='div'&&d===i||phase==='ch'&&d!==i;return`<div class="halves-side${t?' halves-turn':''}"><span class="halves-dot" style="--c:${i?op.c:'#ecd29a'}"></span><div><b>${esc(nm(i))}</b><small>${r<HV_RN?(d===i?'나누는 사람':'고르는 사람'):'끝'}</small></div><em>${fmt(tot[i])}</em></div>`};
    const est=lf=>{let s=0,u=0;for(let i=0;i<HV_G;i++)if(hvIn(m,i)===lf){if(i in kn[0])s+=kn[0][i];else u++}return`아는 합 ${fmt(s)}${u?` · 모름 ${u}`:''}`};
    const draw=()=>{
      info.innerHTML=side(0)+`<div class="halves-mid">${Math.min(r+1,HV_RN)}/${HV_RN}판</div>`+side(1);
      if(!g){piles.innerHTML='';return}
      const shown=i=>phase==='show'?g.v[i]:i in kn[0]?kn[0][i]:null;
      const gem=i=>hvGem(i,shown(i),{mine:i in kn[0],op:phase==='show'&&i in kn[1],c:op.c,dis:phase!=='div'||d!==0});
      const pile=lf=>{const ids=[];for(let i=0;i<HV_G;i++)if(hvIn(m,i)===lf)ids.push(i);
        const who=phase==='show'?(left===lf?1-d:d):-1,cls=phase==='show'?(who===0?' halves-got':' halves-left'):phase==='ch'&&d===1?' halves-tap':'';
        const sm=phase==='show'?`${nm(who)} ${fmt(hvSum(g.v,m,lf))}`:est(lf);
        return`<div class="halves-pile${cls}" data-s="${lf?1:0}"><div class="halves-ph"><b>${lf?'왼쪽':'오른쪽'}</b><small>${esc(sm)}</small></div><div class="halves-gs">${ids.map(gem).join('')}</div></div>`};
      // 36번(12-20): 상대가 나누는 동안엔 가짜 3:3(기본 m) 대신 한 무더기로. 다 나눈 뒤에만 두 무더기가 보인다
      piles.innerHTML=d===1&&(phase==='wait'||phase==='div')?`<div class="halves-pile halves-all"><div class="halves-ph"><b>${esc(ga(1))} 나누는 중…</b><small>다 나누면 고를 수 있어요</small></div><div class="halves-gs">${[...Array(HV_G).keys()].map(gem).join('')}</div></div>`:pile(true)+pile(false);
      ctx.pill(`${Math.min(r+1,HV_RN)}/${HV_RN}판 · ${fmt(tot[0])} : ${fmt(tot[1])}`)};
    // 내가 나누기: 보석을 누르면 반대 무더기로. '이대로 나누기'
    const myDivide=()=>ctx.input(res=>{
      m=0b000111;phase='div';draw();
      msg.textContent='보석을 눌러 무더기를 옮기세요';ctx.hint('보석을 눌러 두 무더기로 나누세요.');
      ctx.bar.innerHTML='<button class="btn">이대로 나누기</button>';
      piles.onclick=e=>{const b=e.target.closest('.halves-gem');if(!b)return;const i=+b.dataset.i;if(!(i>=0&&i<HV_G))return;m^=1<<i;draw()};
      ctx.bar.firstChild.onclick=()=>{if(!hvOk(m))return;piles.onclick=null;ctx.bar.innerHTML='';ctx.hint('');msg.textContent='';res(m)}});
    // 내가 고르기: 무더기를 누르거나 단추
    const myChoose=()=>ctx.input(res=>{
      phase='ch';draw();msg.textContent='가져갈 무더기를 고르세요';ctx.hint('가져갈 무더기를 고르세요.');
      ctx.bar.innerHTML='<button class="btn">왼쪽 가져가기</button><button class="btn">오른쪽 가져가기</button>';
      const fin=v=>{piles.onclick=null;ctx.bar.innerHTML='';ctx.hint('');msg.textContent='';res(v)};
      const[bL,bR]=ctx.bar.querySelectorAll('button');bL.onclick=()=>fin(true);bR.onclick=()=>fin(false);
      piles.onclick=e=>{const p=e.target.closest('.halves-pile');if(p)fin(p.dataset.s==='1')}});
    draw();
    ctx.card({kick:'CLIFF 13',big:'나누고 고르기',sm:`${ga(d)} 먼저 나눕니다 · ${HV_RN}판`});
    await ctx.wait(1900);
    if(!hum)await say(op.id,line(0));
    for(r=0;r<HV_RN;r++){
      g=hvDeal((await ctx.hs('g'+r))||(()=>0)); // 보석은 방장만 아는 무작위로(공개 ctx.R로 만들면 친구 기기가 상대가 본 보석까지 계산했음, 12-18 점검). 친구 기기는 아래에서 아는 것만으로 다시 만든다
      // 본 보석 2개 [번호,번호,값,값]: 그 자리 사람(과 방장)만 안다. 상대 것을 모르는 기기는 아는 것만으로 g를 다시 만든다(판 끝 공개 때 채움)
      const sv=[];for(const s of[0,1]){const j=s^fl;sv[j]=await ctx.act(null,'k'+r+'s'+s,()=>[...g.see[j],...g.see[j].map(i=>g.v[i])],{hide:true,see:PL[s].id,ok:seeOk})}
      if(!sv[1]){g={v:Array(HV_G).fill(null),see:[sv[0].slice(0,2),[]]};g.see[0].forEach((i,q)=>g.v[i]=sv[0][2+q])}
      kn=[hvKn(g,0),hvKn(g,1)];m=0b000111;phase=d?'wait':'div';draw();
      await say(null,`${r+1}판. ${ga(d)} 나누고 ${ga(1-d)} 고릅니다.`);
      // 상대가 나누는 동안 가져가기 단추는 꺼진 채로 보여 두고, 다 나눈 뒤 잠깐 있다 myChoose에서 켠다(36번)
      if(d===1){phase='div';draw();if(!ctx.auto)ctx.bar.innerHTML='<button class="btn" disabled>왼쪽 가져가기</button><button class="btn" disabled>오른쪽 가져가기</button>'}
      m=await ctx.act((d?op:me).id,'m'+r,async()=>d===0?(ctx.auto?(await ctx.wait(200),me.type?hvAgent(me.type).div(kn[0],ctx.R):hvDivMC(kn[0],ctx.R)):await myDivide()):think(()=>ag.div(kn[1],ctx.R)),{ok:hvOk});
      if(d===1&&!hum&&TK(1,r)()<.5)await say(op.id,line(1));
      const c=hvCnt(m);phase='ch';draw();
      await say(null,`${c}개와 ${HV_G-c}개로 나눴습니다.`);
      left=await ctx.act((d?me:op).id,'l'+r,async()=>!!(d===1?(ctx.auto?(await ctx.wait(200),me.type?hvAgent(me.type).ch(kn[0],m,ctx.R):hvChInf(kn[0],m,ctx.R)):(await ctx.wait(400),await myChoose())):await think(()=>ag.ch(kn[1],m,ctx.R))),{ok:v=>typeof v==='boolean'});
      if(d===0&&!hum&&TK(2,r)()<.5)await say(op.id,line(2));
      // 공개(심판): 보석 값 6개, 두 사람이 본 보석 번호 [자리0 2개, 자리1 2개]. 아는 값은 같은지 확인
      const vv=await ctx.act(null,'v'+r,()=>g.v,{ok:v=>Array.isArray(v)&&v.length===HV_G&&v.every((x,i)=>Number.isInteger(x)&&x>=HV_LO&&x<=HV_HI&&(g.v[i]==null||g.v[i]===x))});
      const ww=await ctx.act(null,'w'+r,()=>[...g.see[fl],...g.see[1^fl]],{ok:v=>Array.isArray(v)&&v.length===4&&v.every(i=>Number.isInteger(i)&&i>=0&&i<HV_G)&&v.slice(2*fl,2*fl+2).every((i,q)=>i===g.see[0][q])});
      g={v:vv,see:[ww.slice(2*fl,2*fl+2),ww.slice(2-2*fl,4-2*fl)]};kn[1]=hvKn(g,1);
      await say(null,`${ga(1-d)} ${left?'왼쪽':'오른쪽'} 무더기를 가져갑니다.`);
      got=hvRound(g,d,m,left);phase='show';tot[0]+=got[0];tot[1]+=got[1];lastCh=1-d;hist.push(got);log.push({d,m,left,got,g});draw();
      ctx.flash(`${fmt(got[0])} : ${fmt(got[1])}`,got[0]>got[1]?'good':got[0]<got[1]?'bad':'',`${r+1}판 공개`);
      await say(null,`공개합니다. 당신 ${fmt(got[0])}, ${op.name} ${fmt(got[1])}.`);
      if(got[0]!==got[1]&&!hum&&TK(3,r)()<.6)await say(op.id,line(got[1]>got[0]?3:4));
      await ctx.wait(ctx.auto?300:1600);
      d=1-d;
    }
    r=HV_RN;phase='';g=null;draw();
    const w=hvWinner(tot,lastCh),win=w===0,tie=tot[0]===tot[1];
    ctx.turn(null,`${win?'당신':op.name} 승리`);ctx.flash(win?'승리':'패배',win?'good':'bad',`합 ${fmt(tot[0])} : ${fmt(tot[1])}`);
    await say(null,tie?`합이 ${fmt(tot[0])}로 같습니다. 마지막 판에 고른 ${ga(lastCh)} 이깁니다.`:`합 ${fmt(tot[0])} 대 ${fmt(tot[1])}. ${ga(w)} 이깁니다.`);
    ctx.card({kick:'CLIFF 13',big:win?'생존':'탈락',sm:`보석 합 ${fmt(tot[0])} : ${fmt(tot[1])}`});
    await ctx.wait(1900);
    if(!ctx.auto)await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()});
    ctx.bar.innerHTML='';
    ctx.done({order:win?[me.id,op.id]:[op.id,me.id],score:{[me.id]:tot[0],[op.id]:tot[1]},unit:'점',note:tie?'합이 같아 마지막 판에 고른 사람이 이겼습니다.':undefined,
      mine:[['보석 합',fmt(tot[0])],['상대 합',fmt(tot[1])],['더 받은 판',`${hist.filter(x=>x[0]>x[1]).length}/${HV_RN}`],['결과',win?'승리':'패배']],review:hvReview(log,['나',op.name])});
  }
});
})();

;// ── games/magic.js
(()=>{
// CORE START — 마방진 규칙(화면과 상관없음, sim/magic.test.js가 이 구간을 읽는다)
const MG_T=300,MG_BOT=.62,MG_HOLES=[7,9]; // 제한 5분, 봇이 풀 확률, 단계별 빈칸 수(4×4 두 판). 12-07: 3×3은 답 모양이 늘 같아서 뺌
const MG_B4=[[[16,3,2,13],[5,10,11,8],[9,6,7,12],[4,15,14,1]],[[1,15,14,4],[12,6,7,9],[8,10,11,5],[13,3,2,16]],[[1,8,13,12],[14,11,2,7],[4,5,16,9],[15,10,3,6]]];
// 가로·세로를 같은 순서로 섞어도 대각선이 지켜지는 순서 8가지(뒤집기 i↔3-i와 바꿔도 같은 것)
const MG_P4=[[0,1,2,3],[3,2,1,0],[3,1,2,0],[0,2,1,3],[1,0,3,2],[2,3,0,1],[1,3,0,2],[2,0,3,1]];
function mgTurn(g,k){let a=g.map(r=>r.slice());for(let i=0;i<k%4;i++)a=a[0].map((_,c)=>a.map(r=>r[c]).reverse());return k>3?a.map(r=>r.reverse()):a}
function mgSquare(R){
  const B=MG_B4[Math.floor(R()*MG_B4.length)],p=MG_P4[Math.floor(R()*8)],flip=R()<.5,b=Math.floor(R()*4);
  return mgTurn(B.map((r,i)=>r.map((_,j)=>B[p[i]][p[j]])),Math.floor(R()*8)).map(r=>r.map(v=>(flip?17-v:v)+b));
}
// 빈칸이 하나뿐인 줄부터 차례로 채워 나갈 때 끝까지 못 채우고 남는 빈칸 수(0이면 찍지 않고 풀림)
function mgLeft(s){
  const g=s.sol.map((v,i)=>s.holes.includes(i)?null:v),L=mgLines(s.n);let moved=true;
  while(moved){moved=false;for(const l of L){const e=l.filter(i=>g[i]==null);if(e.length===1){g[e[0]]=s.target-l.reduce((a,i)=>a+(g[i]||0),0);moved=true}}}
  return g.filter(x=>x==null).length;
}
function mgStage(R,holes){
  const n=4,sol=mgSquare(R).flat(),target=sol.reduce((a,b)=>a+b,0)/n;
  for(;;){const idx=shuffle([...sol.keys()],R).slice(0,holes).sort((a,b)=>a-b),s={n,sol,holes:idx,tray:idx.map(i=>sol[i]).sort((a,b)=>a-b),target};
    if(mgLeft(s)&&mgCount(s)===1)return s} // 12-07: 빈칸 하나뿐인 줄부터 채우기로 끝나는 판은 빼고(전엔 그런 판만 써서 그 요령이 100%), 답이 하나인 판만 쓴다
}
const mgFresh=s=>s.sol.map((v,i)=>s.holes.includes(i)?null:v);
function mgNew(R){const st=MG_HOLES.map(h=>mgStage(R,h));return{st,k:0,g:mgFresh(st[0])}}
// 줄 순서: 가로 n개, 세로 n개, ↘ 대각선, ↙ 대각선
function mgLines(n){const a=[...Array(n).keys()];return[...a.map(i=>a.map(j=>i*n+j)),...a.map(j=>a.map(i=>i*n+j)),a.map(i=>i*n+i),a.map(i=>i*n+n-1-i)]}
function mgSums(g,s){return mgLines(s.n).map(l=>{const v=l.map(i=>g[i]),full=v.every(x=>x!=null),sum=v.reduce((a,x)=>a+(x||0),0);return{sum,full,ok:full&&sum===s.target}})}
const mgSolved=(g,s)=>g.every(x=>x!=null)&&mgSums(g,s).every(x=>x.ok);
const mgFree=S=>{const s=S.st[S.k];return s.tray.filter(v=>!s.holes.some(i=>S.g[i]===v))};
function mgPut(S,i,v){ // 빈칸 i에 조각 v(없으면 빼기). 잘못된 값은 거절
  const s=S.st[S.k];if(!s.holes.includes(i))return false;
  if(v==null){S.g[i]=null;return true}
  if(!mgFree(S).includes(v))return false;S.g[i]=v;return true;
}
function mgHint(S){ // 틀렸거나 빈 칸 하나에 답을 넣는다(그 숫자가 딴 칸에 있으면 뺀다)
  const s=S.st[S.k],i=s.holes.find(h=>S.g[h]!==s.sol[h]);if(i==null)return -1;
  const j=s.holes.find(h=>S.g[h]===s.sol[i]);if(j!=null)S.g[j]=null;S.g[i]=s.sol[i];return i;
}
function mgNext(S){S.k++;if(S.k<S.st.length)S.g=mgFresh(S.st[S.k]);return S.k<S.st.length}
function mgCount(s){ // 조각을 빈칸에 넣는 모든 방법 중 합이 다 맞는 수(줄이 다 차는 순간 합을 봐서 일찍 접는다)
  let cnt=0;const g=mgFresh(s),used=new Set(),L=mgLines(s.n),on=s.holes.map(h=>L.filter(l=>l.includes(h)));
  const go=k=>{if(k===s.holes.length){cnt++;return}
    for(const v of s.tray)if(!used.has(v)){g[s.holes[k]]=v;
      if(on[k].every(l=>l.some(i=>g[i]==null)||l.reduce((a,i)=>a+g[i],0)===s.target)){used.add(v);go(k+1);used.delete(v)}}
    g[s.holes[k]]=null};
  go(0);return cnt;
}
// 끝난 뒤 복기(글자 줄): 푼 판은 검산, 못 푼 판은 정답 격자([ ]는 빈칸이던 곳). 못 가 본 판은 숨긴다('같은 문제 다시'에서 처음 보게)
function mgReview(S){const out=[];
  S.st.forEach((s,k)=>{if(k>S.k)return;
    if(k<S.k){const L=mgLines(s.n).map(l=>l.reduce((a,i)=>a+s.sol[i],0)),u=a=>[...new Set(a)].join('/');
      out.push(`${k+1}단계 ✓ 가로 ${u(L.slice(0,s.n))} · 세로 ${u(L.slice(s.n,2*s.n))} · 대각 ${u(L.slice(2*s.n))}`);return}
    out.push(`${k+1}단계 정답 · 목표 합 ${s.target} · [ ]는 빈칸이던 곳`);
    for(let r=0;r<s.n;r++)out.push([...Array(s.n).keys()].map(c=>{const i=r*s.n+c,v=String(s.sol[i]).padStart(2);return s.holes.includes(i)?`[${v}]`:` ${v} `}).join('').trimEnd())});
  return out}
const mgSim=R=>({solved:R()<MG_BOT}); // 봇이 혼자 풀 확률
const EXPORT={mgReview,mgSim,MG_T,MG_BOT,MG_HOLES,mgSquare,mgLeft,mgStage,mgNew,mgLines,mgSums,mgSolved,mgFree,mgPut,mgHint,mgNext,mgCount};
// CORE END

const mmss=t=>`${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`;
// 소개용 작은 판: g=숫자(null은 빈칸), 합 표시
const mini=(g,n,s)=>`<div class="magic-mini" style="--n:${n}">${g.map((v,i)=>`<i class="${v==null?'magic-mh':''}" style="animation-delay:${i*50}ms">${v==null?'':v}</i>`).join('')}${s?`<b>${s}</b>`:''}</div>`;

LS.register({
  id:'magic',title:'마방진',cat:'puzzle',players:1,range:[1,1],limit:MG_T,
  sim:mgSim,
  desc:'가로·세로·대각선 합이 모두 같게. 4×4 두 판.',
  goal:"시간 안에 두 판 풀기",core:["빈칸에 아래 숫자를 하나씩 넣어요.","가로·세로·대각선 모든 줄의 합이 목표 합이 되면 풀려요.","줄 끝 작은 숫자가 지금 합이에요. 초록이면 맞아요."],
  rules:`<ol><li>빈칸에 아래 숫자 조각을 하나씩 넣어요.</li>
<li>가로·세로·대각선 <b>어느 줄을 더해도 목표 합</b>이 되면 풀린 거예요.</li>
<li>칸을 누르고 숫자를 누르면 들어가요. 넣은 숫자를 다시 누르면 빠져요.</li>
<li>줄 끝의 작은 숫자가 지금 합이에요. 맞으면 초록, 틀리면 빨강.</li>
<li>4×4 두 판을 <b>5분</b> 안에 풀면 성공. 힌트는 한 번(맞는 숫자 하나).</li></ol>`,
  intro:{kick:'PUZZLE 01',slides:[
    {art:`<div class="tcard"><div class="kick">PUZZLE 01</div><div class="tt serif">마방진</div><div class="ts">RETRY ROOM · 혼자 풀기</div><div class="ln2"></div></div>`,line:'재도전 방에 오신 것을 환영합니다. 첫 번째 퍼즐을 소개하겠습니다.'},
    {art:mini([16,3,2,13,5,10,11,8,9,6,7,12,4,15,14,1],4,'어느 줄이든 합 34'),line:'가로, 세로, 대각선. 어느 줄을 더해도 합이 같아야 합니다.',memo:'이 판은 모든 줄의 합이 34입니다.'},
    {art:`<div class="tlw">${mini([16,null,2,13,5,10,null,8,9,6,7,12,null,15,14,1],4)}<div class="magic-mtray"><i>3</i><i>4</i><i>11</i></div></div>`,line:'빈칸에 아래 숫자 조각을 하나씩 넣으십시오.',memo:'칸을 누르고 숫자를 누릅니다. 넣은 숫자를 다시 누르면 빠집니다.'},
    {art:`<div class="tlw"><div class="tl"><span>1단계 4×4</span>›<span>2단계 4×4</span></div><div class="tlb">제한 5분 · 힌트 1회</div></div>`,line:'두 판을 5분 안에 모두 풀면 재도전 성공입니다.',memo:'2단계는 빈칸이 더 많습니다. 힌트는 맞는 숫자 하나입니다.'},
    {art:mini([16,null,2,13,5,10,null,8,null,6,7,12,4,15,null,1],4,'합 34'),line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`
.magic-mini{display:grid;grid-template-columns:repeat(var(--n),44px);gap:5px;justify-content:center}
.magic-mini i{height:44px;border-radius:9px;border:1px solid var(--line);background:#15151a;display:grid;place-items:center;font-style:normal;font-weight:900;font-size:19px;color:var(--gold2);animation:fin .4s backwards}
.magic-mini i.magic-mh{border-style:dashed;background:transparent}
.magic-mini b{grid-column:1/-1;text-align:center;font-size:13px;color:var(--grn);margin-top:4px}
.magic-mtray{display:flex;gap:6px}.magic-mtray i{width:38px;height:40px;border-radius:9px;border:1px solid var(--gold);display:grid;place-items:center;font-style:normal;font-weight:900;color:var(--gold2)}
.magic-st{display:flex;align-items:baseline;justify-content:space-between;margin:4px 2px 8px}
.magic-lv{font-size:12.5px;color:var(--mu);font-weight:700}
.magic-tg{font-size:13px;color:var(--mu);font-weight:700}.magic-tg b{font-size:20px;color:var(--gold2);margin-left:4px}
.magic-bd{display:grid;gap:5px;justify-content:center}
.magic-c{aspect-ratio:1;border-radius:10px;display:grid;place-items:center;font-size:21px;font-weight:900;min-width:0;padding:0}
.magic-g{background:#15151a;border:1px solid rgba(255,255,255,.06);color:#bdb5a2}
.magic-h{border:1.5px dashed rgba(201,164,92,.45);background:transparent;color:var(--gold2)}
.magic-h.magic-f{border-style:solid;background:linear-gradient(180deg,#221d14,#141217)}
.magic-h.magic-sel{border:2px solid var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.3)}
.magic-h.magic-hl{animation:magic-glow 1.2s 2}
.magic-s{display:grid;place-items:center;font-size:12px;font-weight:800;color:var(--mu);min-width:0}
.magic-s.magic-ok{color:var(--grn)}.magic-s.magic-bad{color:var(--red)}
/* 320폭에서 숫자 조각이 37px로 좁아졌음 → 40px 아래로는 안 줄고 다음 줄로 넘김(그리드 대신 줄바꿈 flex) */.magic-tray{display:flex;flex-wrap:wrap;gap:5px;justify-content:center;margin-top:12px}.magic-tray .magic-t{flex:1 1 40px;max-width:46px}
.magic-t{height:44px;border-radius:10px;border:1px solid var(--gold);background:#17150f;color:var(--gold2);font-size:18px;font-weight:900;min-width:0;padding:0}
.magic-t:disabled{opacity:.18}
.magic-talk{margin-top:12px}.magic-talk .talk{height:auto;min-height:56px;justify-content:center}.magic-talk .ln:not(:last-child){display:none}
.magic-clear .magic-h,.magic-clear .magic-g{border-color:var(--grn)}
.magic-bd.magic-hot{border-radius:12px;animation:magic-hot 1s infinite}
@keyframes magic-hot{50%{box-shadow:0 0 0 2px var(--red),0 0 18px rgba(224,87,77,.45)}}
@keyframes magic-glow{50%{box-shadow:0 0 0 3px var(--grn),0 0 18px var(--grn)}}`,
  async play(ctx){
    const S=mgNew(ctx.R),N=S.st.length;let left=Math.round(MG_T*(ctx.players[0].tm||1)),sel=-1,hints=1,lock=true,over=false,fin=null,warned=false;
    ctx.body.innerHTML=`<div class="magic-st"><span class="magic-lv"></span><span class="magic-tg"></span></div><div class="magic-bd"></div><div class="magic-tray"></div><div class="magic-talk"></div>`;
    const q=s=>ctx.body.querySelector(s),bd=q('.magic-bd'),tray=q('.magic-tray');
    q('.magic-talk').appendChild(ctx.talk);
    const stg=()=>S.st[Math.min(S.k,N-1)];
    const tick=()=>ctx.pill(`${Math.min(S.k+1,N)}/${N} · ${mmss(left)}`);
    const draw=(hl=-1)=>{const s=stg(),n=s.n,sums=mgSums(S.g,s),sc=x=>`magic-s${x.ok?' magic-ok':x.full?' magic-bad':''}`;
      q('.magic-lv').textContent=`${S.k+1}단계 · ${n}×${n}`;q('.magic-tg').innerHTML=`목표 합<b>${s.target}</b>`;
      bd.style.gridTemplateColumns=`28px repeat(${n},minmax(0,58px)) 28px`;
      let h='';
      for(let r=0;r<n;r++){h+='<span></span>';
        for(let c=0;c<n;c++){const i=r*n+c,v=S.g[i];
          h+=s.holes.includes(i)?`<button class="magic-c magic-h${v!=null?' magic-f':''}${i===sel?' magic-sel':''}${i===hl?' magic-hl':''}" data-i="${i}" aria-label="${r+1}행 ${c+1}열 ${v??'빈칸'}">${v??''}</button>`:`<div class="magic-c magic-g">${v}</div>`}
        h+=`<span class="${sc(sums[r])}">${sums[r].sum}</span>`}
      h+=`<span class="${sc(sums[2*n+1])}">↙${sums[2*n+1].sum}</span>`;
      for(let c=0;c<n;c++)h+=`<span class="${sc(sums[n+c])}">${sums[n+c].sum}</span>`;
      h+=`<span class="${sc(sums[2*n])}">↘${sums[2*n].sum}</span>`;
      bd.innerHTML=h;
      const free=mgFree(S);tray.style.gridTemplateColumns=`repeat(${s.tray.length},minmax(0,46px))`;
      tray.innerHTML=s.tray.map(v=>`<button class="magic-t" data-v="${v}"${free.includes(v)&&!lock?'':' disabled'}>${v}</button>`).join('');
      const hb=ctx.bar.querySelector('[data-a="hint"]');if(hb){hb.disabled=!hints||lock;hb.textContent=hints?'힌트 1':'힌트 끝'}
    };
    const holes=()=>stg().holes,firstEmpty=(from=0)=>{const h=holes();for(let k=0;k<h.length;k++){const i=h[(h.indexOf(from)+1+k)%h.length];if(S.g[i]==null)return i}return -1};
    const check=async()=>{
      if(S.g.some(v=>v==null)){warned=false;return}
      if(!mgSolved(S.g,stg())){if(!warned){warned=true;ctx.say(null,'합이 맞지 않는 줄이 있습니다. 빨간 줄을 고치십시오.')}return}
      lock=true;sel=-1;draw();bd.classList.add('magic-clear');
      bd.classList.toggle('magic-hot',S.k+1<N&&left<=10);
      ctx.flash(S.k+1<N?'정답':'성공','good',S.k+1<N?'다음 판으로':`${mmss(left)} 남기고 풀었습니다`);
      ctx.say(null,S.k+1<N?'정답입니다. 다음 판은 빈칸이 더 많습니다.':'정답입니다!');
      if(S.k+1>=N)over=true; // 마지막 정답이면 축하 중에 시계가 0이 돼 실패로 바뀌지 않게 먼저 멈춤(12-18 점검 4번)
      await ctx.wait(1600);bd.classList.remove('magic-clear');
      if(mgNext(S)){lock=false;warned=false;sel=holes()[0];tick();draw();ctx.say(null,`${S.k+1}단계, 목표 합은 ${stg().target}입니다.`)}
      else{over=true;fin(true)}
    };
    const tapCell=i=>{if(lock||!holes().includes(i))return;if(S.g[i]!=null)mgPut(S,i,null);sel=i;draw();check()};
    const tapTile=v=>{if(lock)return;if(sel<0||S.g[sel]!=null)sel=firstEmpty(sel);if(sel<0||!mgPut(S,sel,v))return;sel=firstEmpty(sel);draw();check()};
    const useHint=()=>{if(lock||!hints)return;hints=0;const i=mgHint(S);if(i<0)return;sel=firstEmpty(i);draw(i);
      ctx.say(null,`힌트입니다. 이 칸은 ${S.g[i]}입니다.`);check()};
    const clearAll=()=>{if(lock)return;for(const i of holes())mgPut(S,i,null);sel=holes()[0];draw()};
    bd.onclick=e=>{const t=e.target.closest('button[data-i]');if(t)tapCell(+t.dataset.i)};
    tray.onclick=e=>{const t=e.target.closest('button[data-v]');if(t)tapTile(+t.dataset.v)};
    ctx.bar.innerHTML='<button class="btn ghost" data-a="hint">힌트 1</button><button class="btn ghost" data-a="clear">모두 빼기</button>';
    ctx.bar.children[0].onclick=useHint;ctx.bar.children[1].onclick=clearAll;
    draw();tick();
    ctx.card({kick:'PUZZLE 01',big:'마방진',sm:'4×4 두 판 · 제한 5분'});
    await ctx.wait(1900);
    lock=false;sel=holes()[0];draw();ctx.say(null,`1단계, 목표 합은 ${stg().target}입니다. 아래 숫자를 눌러 빈칸을 채우십시오.`);
    const ok=await new Promise(res=>{fin=res;
      (async()=>{while(!over){await ctx.clock(1000);if(over)return;left--;tick();
        if(left===10){bd.classList.add('magic-hot');ctx.say(null,'10초 남았습니다.')} // 마지막 10초는 판이 빨갛게 깜빡임
        if(left<=0){over=true;lock=true;draw();res(false)}}})();
      if(ctx.auto)(async()=>{ // 자동 시험: 1단계는 두 숫자를 바꿔 넣어 틀려 본 뒤(답이 하나라 늘 틀림) 고치고, 2단계는 힌트를 쓰고 푼다
        const step=()=>ctx.wait(300),s0=S.st[0],v=s0.holes.map(i=>s0.sol[i]);[v[0],v[1]]=[v[1],v[0]];
        for(let j=0;j<v.length;j++){await step();tapCell(s0.holes[j]);tapTile(v[j])}
        for(const j of[0,1]){await step();tapCell(s0.holes[j])}
        for(const j of[0,1]){await step();tapCell(s0.holes[j]);tapTile(s0.sol[s0.holes[j]])}
        while(S.k===0&&!over)await ctx.wait(200);
        await step();useHint();
        const s1=S.st[1];for(const i of s1.holes){if(over||S.k>1)break;if(S.g[i]===s1.sol[i])continue;await step();tapCell(i);tapTile(s1.sol[i])}
      })();
    });
    ctx.bar.innerHTML='';bd.classList.remove('magic-hot');
    if(!ok)ctx.flash('실패','bad','시간이 다 됐습니다');
    ctx.say(null,ok?'두 판을 모두 풀었습니다. 재도전 성공입니다.':'시간이 다 됐습니다.');
    await ctx.wait(1300);
    ctx.done({order:['me'],solved:ok,score:{me:ok?left:0},unit:'초',
      mine:[['푼 판',`${Math.min(S.k,N)}/${N}`],['남은 시간',`${ok?left:0}초`],['힌트',hints?'안 씀':'1회']],review:mgReview(S),
      note:ok?'':S.k?`${Math.min(S.k,N)}판까지 풀었습니다. 다음엔 풀 수 있습니다.`:'시간이 다 됐습니다. 다음엔 풀 수 있습니다.'});
  }
});
})();

;// ── games/link.js
(()=>{
// CORE START — 선 잇기 규칙(화면과 상관없음, sim/link.test.js가 이 구간을 읽는다)
const LK_T=180; // 제한 시간(초)
const LK_COL=['#e0574d','#4a90e2','#5bbf8a','#e8c547','#a77bdb','#e88a3a','#4cc9d6'];
const lkNb=(n,c)=>{const x=c%n,r=[];if(x>0)r.push(c-1);if(x<n-1)r.push(c+1);if(c>=n)r.push(c-n);if(c<n*n-n)r.push(c+n);return r};
const lkAdj=(n,a,b)=>lkNb(n,a).includes(b);
// 판 전체를 무작위 경로로 나누고, 경로 양 끝을 점으로 쓴다(만든 경로가 곧 정답이라 늘 풀 수 있다)
function lkGen(R,n){
  const N=n*n,[kMin,kMax]=n===5?[4,5]:[5,6];
  for(let t=0;t<5000;t++){
    const used=new Uint8Array(N),ps=[];let ok=true;
    const free=c=>lkNb(n,c).filter(d=>!used[d]).length;
    for(;;){
      const em=[];for(let c=0;c<N;c++)if(!used[c])em.push(c);
      if(!em.length)break;
      const m=Math.min(...em.map(free)),cs=em.filter(c=>free(c)===m); // 갇히기 쉬운 칸부터 시작
      const p=[cs[Math.floor(R()*cs.length)]];used[p[0]]=1;
      const L=3+Math.floor(R()*(n+1));
      while(p.length<L){
        const nx=lkNb(n,p[p.length-1]).filter(d=>!used[d]);if(!nx.length)break;
        const mm=Math.min(...nx.map(free)),c2=R()<.7?nx.filter(d=>free(d)===mm):nx,d=c2[Math.floor(R()*c2.length)];
        used[d]=1;p.push(d);
      }
      if(p.length>=3){ps.push(p);continue}
      // 너무 짧은 경로는 옆 경로 끝에 이어 붙인다
      const rp=p.slice().reverse(),q=ps.find(q=>[p[0],rp[0]].some(a=>lkAdj(n,q[q.length-1],a))||[p,rp].some(a=>lkAdj(n,q[0],a[a.length-1])));
      if(!q){ok=false;break}
      if(lkAdj(n,q[q.length-1],p[0]))q.push(...p);else if(lkAdj(n,q[q.length-1],rp[0]))q.push(...rp);
      else if(lkAdj(n,q[0],p[p.length-1]))q.unshift(...p);else q.unshift(...rp);
    }
    if(!ok||ps.length<kMin||ps.length>kMax)continue;
    if(ps.some(p=>lkAdj(n,p[0],p[p.length-1])))continue; // 바로 붙은 짝은 너무 쉽다
    ps.sort((a,b)=>Math.min(a[0],a[a.length-1])-Math.min(b[0],b[b.length-1]));
    const P={n,pairs:ps.map(p=>[p[0],p[p.length-1]]),sol:ps};
    // 12-07: 답이 하나이고, 어떤 순서로든 쌍마다 가장 짧은 길만 그어서는 안 풀리는 판만 쓴다(답 하나인 판은 15%가 짧은 길로 풀려서)
    if(lkCount(P)!==1||lkOrders(P.pairs.length).some(o=>lkCheck(P,lkShort(P,o))))continue;
    return P;
  }
  throw new Error('선 잇기 문제를 만들지 못함');
}
// 답 수(lim에서 멈춤). 쌍을 차례로 한 칸씩 늘리며, 이어질 이웃이 2개 못 되는 빈칸이나 빈칸으로 못 잇는 쌍이 생기면 접는다
function lkCount(P,lim=2){
  const n=P.n,N=n*n,K=P.pairs.length,own=new Int8Array(N).fill(-1),end=new Int8Array(N).fill(-1);let cnt=0;
  P.pairs.forEach(([a,b],k)=>{own[a]=own[b]=k;end[a]=end[b]=k});
  const ok=(k,head)=>{const live=c=>own[c]<0||c===head||end[c]>k||c===P.pairs[k][1];
    for(let c=0;c<N;c++)if(own[c]<0&&lkNb(n,c).filter(live).length<2)return false;
    for(let j=k;j<K;j++){const t=P.pairs[j][1],seen=new Uint8Array(N),q=[j===k?head:P.pairs[j][0]];let f=false;
      for(let h=0;h<q.length&&!f;h++)for(const x of lkNb(n,q[h])){if(x===t){f=true;break}if(!seen[x]&&own[x]<0){seen[x]=1;q.push(x)}}
      if(!f)return false}
    return true};
  const go=(k,head)=>{const t=P.pairs[k][1];
    for(const x of lkNb(n,head)){if(cnt>=lim)return;
      if(x===t){if(k===K-1)cnt+=own.every(v=>v>=0);else if(ok(k+1,P.pairs[k+1][0]))go(k+1,P.pairs[k+1][0]);continue}
      if(own[x]>=0)continue;own[x]=k;if(ok(k,x))go(k,x);own[x]=-1}};
  go(0,P.pairs[0][0]);return cnt;
}
// 쌍마다 가장 짧은 길(점·이미 그은 칸은 피함)을 ord 순서로 긋는다. 못 그으면 빈 배열
function lkShort(P,ord){
  const n=P.n,blk=new Uint8Array(n*n),paths=[];P.pairs.flat().forEach(c=>blk[c]=1);
  for(const k of ord){const[a,b]=P.pairs[k],prev=new Int16Array(n*n).fill(-2),q=[a];prev[a]=-1;
    for(let h=0;h<q.length&&prev[b]===-2;h++)for(const d of lkNb(n,q[h]))if(prev[d]===-2&&(d===b||!blk[d])){prev[d]=q[h];q.push(d)}
    if(prev[b]===-2)return[];const p=[];for(let c=b;c!==-1;c=prev[c]){p.push(c);blk[c]=1}paths[k]=p}
  return paths;
}
const lkOrders=K=>{const f=a=>a.length<2?[a]:a.flatMap((x,i)=>f([...a.slice(0,i),...a.slice(i+1)]).map(o=>[x,...o]));return f([...Array(K).keys()])};
// 정답 판정: 모든 짝이 끊김 없이 이어졌고, 어떤 칸도 두 선이 함께 쓰지 않으며, 빈칸이 하나도 없다(12-07 '짧은 길만 그어도 풀림' → 모든 칸 채우기)
function lkCheck(P,paths){
  const n=P.n,seen=new Set();
  return Array.isArray(paths)&&P.pairs.every(([a,b],k)=>{
    const p=paths[k];if(!Array.isArray(p)||p.length<2)return false;
    const s=p[0],e=p[p.length-1];if(!((s===a&&e===b)||(s===b&&e===a)))return false;
    return p.every((c,i)=>Number.isInteger(c)&&c>=0&&c<n*n&&!seen.has(c)&&seen.add(c)&&(i===0||lkAdj(n,p[i-1],c)));
  })&&seen.size===n*n;
}
const lkSize=R=>R()<.35?5:6;
// 끝난 뒤 복기(글자 줄): 성공은 검산, 실패는 정답 격자(같은 숫자끼리 한 선, [ ]는 점)
function lkReview(P,paths,ok){const n=P.n,K=P.pairs.length;
  if(ok){const all=paths.flat(),u=new Set(all).size,k=P.pairs.filter((ab,j)=>{const p=paths[j]||[];return p.length>1&&ab.includes(p[0])&&ab.includes(p[p.length-1])&&p[0]!==p[p.length-1]}).length;
    return[`이은 쌍 ${k}/${K} · 채운 칸 ${u}/${n*n} · 겹친 칸 ${all.length-u} ✓`]}
  const own=[],end=new Set(P.pairs.flat());P.sol.forEach((p,k)=>p.forEach(c=>own[c]=k+1));
  return['정답 · 같은 숫자끼리 한 선 · [ ]는 점',...Array.from({length:n},(x,r)=>Array.from({length:n},(y,c)=>end.has(r*n+c)?`[${own[r*n+c]}]`:` ${own[r*n+c]} `).join('').trimEnd())]}
const lkOdds=n=>n===5?.7:.55; // 봇이 풀 확률
const EXPORT={lkReview,LK_T,lkNb,lkAdj,lkGen,lkCount,lkShort,lkCheck,lkSize,lkOdds};
// CORE END

const mmss=s=>`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
// 판 그림(게임·소개 함께 씀): 선, 칠한 칸, 숫자 점
function lkSvg(P,paths,act){
  const n=P.n,xy=c=>[c%n+.5,(c-c%n)/n+.5];let s=`<svg viewBox="0 0 ${n} ${n}" aria-hidden="true">`;
  for(let i=1;i<n;i++)s+=`<path d="M${i} 0V${n}M0 ${i}H${n}" stroke="rgba(201,164,92,.16)" stroke-width=".02"/>`;
  paths.forEach((p,k)=>{for(const c of p)s+=`<rect x="${c%n+.05}" y="${(c-c%n)/n+.05}" width=".9" height=".9" rx=".12" fill="${LK_COL[k]}" opacity=".17"/>`});
  paths.forEach((p,k)=>{if(p.length>1)s+=`<polyline points="${p.map(c=>xy(c).join(',')).join(' ')}" fill="none" stroke="${LK_COL[k]}" stroke-width=".28" stroke-linecap="round" stroke-linejoin="round"/>`});
  P.pairs.forEach((ab,k)=>ab.forEach(c=>{const[x,y]=xy(c);
    s+=`${k===act?`<circle cx="${x}" cy="${y}" r=".44" fill="none" stroke="#ecd29a" stroke-width=".05"/>`:''}<circle cx="${x}" cy="${y}" r=".34" fill="${LK_COL[k]}"/><text x="${x}" y="${y+.14}" font-size=".4" font-weight="900" text-anchor="middle" fill="#15110a">${k+1}</text>`}));
  return s+'</svg>';
}
// 소개용 4×4 본보기
const DEMO={n:4,pairs:[[0,13],[1,15],[3,11]]},DEMO_SOL=[[0,4,8,12,13],[1,5,9,10,14,15],[3,2,6,7,11]],DEMO_FIX=[[0,4,8,12,13],[1,5,9],[]];

LS.register({
  id:'link',title:'선 잇기',cat:'puzzle',players:1,range:[1,1],limit:LK_T,
  sim(R,players){const id=players&&players[0]?players[0].id:'me',n=lkSize(R),solved=R()<lkOdds(n);
    return{order:[id],solved,score:{[id]:solved?Math.floor(LK_T*(.2+.6*R())):0}}},
  desc:'같은 숫자 점끼리 이어 판의 모든 칸을 채워요.',
  goal:"모든 쌍을 이어 판을 다 채우기",core:["같은 숫자 점끼리 칸을 따라 선으로 이어요.","선끼리 겹치면 안 되고, 빈칸이 남아도 안 돼요.","점을 누른 채 끌거나, 옆 칸을 차례로 눌러요."],
  rules:`<ol><li>판 위에 같은 숫자 점이 두 개씩 있어요.</li>
<li>같은 숫자끼리 <b>칸을 따라</b> 선으로 이어요. 가로·세로로만 가요.</li>
<li>선끼리 <b>겹치면 안 돼요</b>. 다른 선 위로 그으면 그 선이 끊겨요.</li>
<li>모든 쌍을 잇고 <b>판의 모든 칸</b>이 선으로 채워져야 성공이에요. 빈칸이 하나라도 남으면 안 돼요.</li>
<li>점을 누른 채 끌거나, 점을 누른 뒤 옆 칸을 차례로 눌러도 돼요.</li>
<li>제한 시간 <b>3분</b>, 힌트 <b>1번</b>(한 쌍의 길을 그려 줌).</li></ol>`,
  intro:{kick:'PUZZLE 02',slides:[
    {art:`<div class="tcard"><div class="kick">PUZZLE 02</div><div class="tt serif">선 잇기</div><div class="ts">RETRY ROOM · 혼자 도전</div><div class="ln2"></div></div>`,
     line:'재도전 방의 퍼즐, 선 잇기를 소개하겠습니다.'},
    {art:`<div class="link-demo">${lkSvg(DEMO,[[],[],[]],-1)}</div>`,
     line:'판 위에 같은 숫자의 점이 두 개씩 놓여 있습니다.',memo:'색과 숫자로 짝을 구분합니다.'},
    {art:`<div class="link-demo">${lkSvg(DEMO,DEMO_SOL,-1)}</div>`,
     line:'같은 숫자끼리 칸을 따라 선으로 이으십시오. 선끼리 겹치면 안 됩니다.',memo:'빈칸이 남으면 안 됩니다. 모든 칸을 선으로 채우십시오.'},
    {art:`<div class="link-demo">${lkSvg(DEMO,DEMO_FIX,1)}</div>`,
     line:'점을 누른 채 끌어 긋습니다. 점을 누른 뒤 옆 칸을 차례로 눌러도 됩니다.',memo:'선 위를 다시 누르면 그 자리부터 고쳐 그을 수 있습니다.'},
    {art:`<div class="tlw"><div class="tl"><span>3:00</span>·<span>힌트 1번</span></div><div class="tlb">시간 안에 모든 칸을 채우면 재도전 성공</div></div>`,
     line:'그럼, 게임을 시작하겠습니다.',memo:'힌트는 한 쌍의 길을 그려 줍니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.link-demo{width:min(210px,58vw)}.link-demo svg{display:block;width:100%;border:1px solid var(--line);border-radius:10px;background:#101015}
.link-bd{position:relative;width:min(100%,calc(100svh - 236px));aspect-ratio:1;margin:4px auto 0;border:1px solid var(--line);border-radius:12px;background:#101015;touch-action:none;overflow:hidden}
.link-bd svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.link-cells{position:absolute;inset:0;display:grid}
.link-cells button{border:0;background:transparent;padding:0;min-width:0;touch-action:none}
.link-bd.link-ok{border-color:var(--grn);box-shadow:0 0 0 2px rgba(91,191,138,.3),0 0 24px rgba(91,191,138,.25)}
.link-bd.link-hot{animation:link-hot 1s infinite}
@keyframes link-hot{50%{border-color:var(--red);box-shadow:0 0 0 2px var(--red),0 0 18px rgba(224,87,77,.45)}}
.link-msg{font-size:13px;line-height:1.45;color:var(--gold2);text-align:center;min-height:38px;margin-top:8px;display:flex;align-items:center;justify-content:center;gap:6px}
.link-msg b{flex:none;font-size:11px;font-weight:900;color:#1a140a;background:var(--gold);border-radius:4px;padding:0 5px;line-height:17px}`,
  async play(ctx){
    const n=lkSize(ctx.R),P=lkGen(ctx.R,n),K=P.pairs.length;
    const endOf=new Array(n*n).fill(-1);P.pairs.forEach((ab,k)=>ab.forEach(c=>endOf[c]=k));
    let paths=P.pairs.map(()=>[]),act=-1,drag=false,fin=false,hintUsed=false,win=null,hot=false;
    ctx.body.innerHTML=`<div class="link-bd"><div class="link-cells" style="grid-template-columns:repeat(${n},1fr)">${Array.from({length:n*n},(x,c)=>`<button data-c="${c}" aria-label="${Math.floor(c/n)+1}행 ${c%n+1}열"></button>`).join('')}</div><div class="link-svg"></div></div><div class="link-msg"></div>`;
    const bd=ctx.body.querySelector('.link-bd'),sv=bd.querySelector('.link-svg'),msg=ctx.body.querySelector('.link-msg');
    const say=t=>{msg.innerHTML=`<b>딜러</b><span>${esc(t)}</span>`};
    const own=c=>paths.findIndex(p=>p.includes(c));
    const tail=k=>paths[k][paths[k].length-1];
    const closed=k=>paths[k].length>1&&endOf[tail(k)]===k;
    const linked=()=>P.pairs.filter((x,k)=>closed(k)).length,filled=()=>paths.reduce((a,p)=>a+p.length,0);
    const draw=()=>{sv.innerHTML=lkSvg(P,paths,act)};
    const check=()=>{draw();if(fin)return;if(lkCheck(P,paths)){win&&win(true);return}
      say(linked()===K?`빈칸이 ${n*n-filled()}개 남았습니다. 모든 칸을 채우십시오.`:`이은 쌍 ${linked()} / ${K} · 채운 칸 ${filled()} / ${n*n}`)};
    // 지금 고른 선에 칸 하나 더하기(다른 선 위면 그 선을 끊는다)
    const step=c=>{
      const p=paths[act],i=p.indexOf(c);
      if(i>=0){paths[act]=p.slice(0,i+1);return true}
      if(closed(act)||!lkAdj(n,tail(act),c))return false;
      if(endOf[c]>=0&&endOf[c]!==act)return false;
      const o=own(c);if(o>=0)paths[o]=paths[o].slice(0,paths[o].indexOf(c));
      p.push(c);return true;
    };
    const toward=c=>{ // 끌다가 칸을 건너뛰어도 한 칸씩 따라간다
      for(let g=0;g<2*n&&act>=0&&tail(act)!==c;g++){
        if(paths[act].includes(c)){step(c);break}
        const t=tail(act),dx=c%n-t%n,dy=Math.floor(c/n)-Math.floor(t/n),
          a=dx?t+Math.sign(dx):-1,b=dy?t+n*Math.sign(dy):-1,first=Math.abs(dx)>=Math.abs(dy)?[a,b]:[b,a];
        if(!first.some(x=>x>=0&&step(x)))break;
      }
      check();
    };
    const press=c=>{
      if(fin)return;
      if(endOf[c]>=0){act=endOf[c];paths[act]=[c]}
      else if(own(c)>=0){act=own(c);paths[act]=paths[act].slice(0,paths[act].indexOf(c)+1)}
      else if(act>=0){toward(c);return}
      else return;
      check();
    };
    const cellAt=e=>{const r=bd.getBoundingClientRect(),x=Math.floor((e.clientX-r.left)/r.width*n),y=Math.floor((e.clientY-r.top)/r.height*n);return x>=0&&x<n&&y>=0&&y<n?y*n+x:-1};
    bd.addEventListener('pointerdown',e=>{const c=cellAt(e);if(c<0)return;e.preventDefault();try{bd.setPointerCapture(e.pointerId)}catch(_){}drag=true;press(c)});
    bd.addEventListener('pointermove',e=>{if(!drag||fin||act<0)return;const c=cellAt(e);if(c>=0&&c!==tail(act))toward(c)});
    const up=()=>{drag=false};bd.addEventListener('pointerup',up);bd.addEventListener('pointercancel',up);
    bd.addEventListener('click',e=>{const b=e.target.closest('button');if(b&&e.detail===0)press(+b.dataset.c)}); // 키보드
    const hint=()=>{ // 아직 안 이은 쌍(다 이었으면 정답과 다른 쌍) 하나를 정답 길로 그린다
      const same=i=>[paths[i].join(),paths[i].slice().reverse().join()].includes(P.sol[i].join());
      let k=P.pairs.findIndex((x,i)=>!closed(i));if(k<0)k=P.pairs.findIndex((x,i)=>!same(i));if(k<0||hintUsed)return;
      hintUsed=true;for(const c of P.sol[k]){const o=own(c);if(o>=0&&o!==k)paths[o]=paths[o].slice(0,paths[o].indexOf(c))}
      paths[k]=P.sol[k].slice();act=-1;check();if(!fin)say(`${k+1}번 길을 그려 드렸습니다.`);
    };
    draw();say('점을 누른 채 끌어 같은 숫자 점까지 이으십시오.');
    ctx.card({kick:'PUZZLE 02',big:'선 잇기',sm:`${n}×${n} · ${K}쌍 · 제한 시간 3분`});
    await ctx.wait(1900);
    const t0=ctx.now(),left=()=>Math.max(0,Math.ceil(LK_T*(ctx.players[0].tm||1)-(ctx.now()-t0)/1000)); // tm: 일곱 밤 재도전 방은 짧게(12-20)
    ctx.bar.innerHTML='<button class="btn ghost">지우기</button><button class="btn">힌트 1번</button>';
    const [bClr,bHint]=ctx.bar.querySelectorAll('button');
    bClr.onclick=()=>{if(fin)return;paths=paths.map(()=>[]);act=-1;check()};
    bHint.onclick=()=>{hint();bHint.disabled=true};
    const solved=await ctx.input(res=>{
      win=res;
      (async()=>{while(!fin){ctx.pill(mmss(left()));if(left()<=10&&!hot){hot=true;bd.classList.add('link-hot');say('10초 남았습니다.')}if(!left()){res(false);return}await ctx.wait(250)}})(); // 마지막 10초는 판이 빨갛게 깜빡임
      if(ctx.auto)(async()=>{ // 자동 시험: 정답 길을 한 칸씩 따라 긋는다
        paths=paths.map(()=>[]);
        for(let k=0;k<K;k++){act=k;paths[k]=[P.sol[k][0]];draw();for(const c of P.sol[k].slice(1)){await ctx.wait(220);step(c);check()}}
      })();
    });
    fin=true;const s=left(),got=filled(),gotK=linked();ctx.bar.innerHTML='';act=-1;
    bd.classList.remove('link-hot');ctx.flash(solved?'성공':'실패',solved?'good':'bad',solved?`${mmss(s)} 남기고 풀었습니다`:'시간이 다 됐습니다');
    if(solved){bd.classList.add('link-ok');draw();say(`완성입니다. ${mmss(s)} 남기고 풀었습니다.`);await ctx.wait(1500)}
    else{paths=P.sol.map(p=>p.slice());draw();say('시간이 다 됐습니다. 정답은 이렇습니다.');
      if(ctx.auto)await ctx.wait(800);else await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()});}
    ctx.done({order:['me'],solved,score:{me:solved?s:0},unit:'초',note:'시간 안에 판을 다 채우지 못했습니다.',
      mine:[['남은 시간',solved?mmss(s):'0:00'],['채운 칸',`${got}/${n*n}`],['이은 쌍',`${gotK}/${K}`],['힌트',hintUsed?'씀':'안 씀']],review:lkReview(P,paths,solved)});
  }
});
})();

;// ── games/knight.js
(()=>{
// CORE START — 나이트 투어 규칙(화면과 상관없음, sim/knight.test.js가 이 구간을 읽는다)
const KN_D=[[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]],KN_CAP=30000,KN_BOT=.55;
function knMoves(n,i){const r=Math.floor(i/n),c=i%n,o=[];for(const[a,b]of KN_D){const y=r+a,x=c+b;if(y>=0&&y<n&&x>=0&&x<n)o.push(y*n+x)}return o}
// 지금 길을 이어 막힌 칸(bl) 말고 모든 칸을 밟는 길 하나(갈 곳 적은 칸부터 보는 깊이 우선 찾기). 못 찾거나 cap을 넘으면 null
function knSolve(n,path,bl=[],cap=KN_CAP){
  const seen=new Array(n*n).fill(false);for(const i of bl)seen[i]=true;for(const i of path)seen[i]=true;
  const p=path.slice(),M=n*n-bl.length;let nodes=0;
  const deg=i=>knMoves(n,i).reduce((a,j)=>a+!seen[j],0);
  const go=()=>{if(p.length===M)return true;if(++nodes>cap)return false;
    const nx=knMoves(n,p[p.length-1]).filter(j=>!seen[j]).sort((a,b)=>deg(a)-deg(b)||a-b);
    for(const j of nx){seen[j]=true;p.push(j);if(go())return true;p.pop();seen[j]=false;if(nodes>cap)return false}
    return false};
  return path.length&&go()?p:null;
}
// 요령 한 번(갈 곳 적은 칸부터, 같으면 무작위 / edge면 바깥 칸 중 무작위)으로 끝까지 가는가
function knGreedy(n,bl,s,R,edge){
  const seen=new Set([...bl,s]),c0=(n-1)/2,far=j=>Math.hypot(Math.floor(j/n)-c0,j%n-c0);let at=s,len=1;
  for(;;){const deg=j=>knMoves(n,j).filter(x=>!seen.has(x)).length,nx=knMoves(n,at).filter(j=>!seen.has(j));if(!nx.length)break;
    const m=Math.min(...nx.map(deg));let c=nx.filter(j=>deg(j)===m);
    if(edge){const M=Math.max(...c.map(far));c=c.filter(j=>far(j)===M)}
    at=c[Math.floor(R()*c.length)];seen.add(at);len++}
  return len===n*n-bl.length;
}
// 싼 걸러내기: 나이트는 칸 색을 번갈아 밟으니 색 수가 맞아야 하고, 갈 곳이 0인 칸·1인 칸 둘(시작 칸 빼고)이면 길이 없다
function knMaybe(n,bl,s){
  const free=[...Array(n*n).keys()].filter(i=>!bl.includes(i)),col=i=>(Math.floor(i/n)+i%n)%2,d=free.length-2*free.filter(i=>col(i)===col(s)).length;
  if(d!==0&&d!==-1)return false;let one=0;
  for(const i of free){const g=knMoves(n,i).filter(j=>!bl.includes(j)).length;if(!g||(g===1&&i!==s&&++one>1))return false}
  return true;
}
// 판 크기(5×5 3분 / 6×6 5분), 못 밟는 칸 2~4개, 시작 칸을 시드로. 요령대로만 가면 막히고(8번 해 봐서 한 번도 못 감), 길은 꼭 있는 판만 쓴다
function knNew(R){
  const n=R()<.5?5:6;
  for(;;){const k=2+Math.floor(R()*3),c=shuffle([...Array(n*n).keys()],R),bl=c.slice(0,k).sort((a,b)=>a-b),s=c[k];
    if(!knMaybe(n,bl,s))continue;
    let easy=false;for(let t=0;t<8&&!easy;t++)easy=knGreedy(n,bl,s,R,t&1);
    if(!easy&&knSolve(n,[s],bl,2000))return{n,bl,path:[s],T:n===5?180:300}} // 찾기 한도 2000: 판 만들기 평균 13ms·최장 0.2초(30000이면 최장 1초)
}
const knLegal=S=>knMoves(S.n,S.path[S.path.length-1]).filter(j=>!S.path.includes(j)&&!S.bl.includes(j));
function knMove(S,j){if(!Number.isInteger(j)||!knLegal(S).includes(j))return false;S.path.push(j);return true}
function knUndo(S){if(S.path.length<2)return false;S.path.pop();return true}
const knDone=S=>S.path.length===S.n*S.n-S.bl.length;
const knStuck=S=>!knDone(S)&&!knLegal(S).length;
function knHint(S){ // {next:칸} 이어 갈 칸, 또는 {back:k} k칸 되돌리면 끝까지 가는 길이 있음
  const p=knSolve(S.n,S.path,S.bl);if(p)return{next:p[S.path.length]};
  for(let k=S.path.length-1;k>=1;k--)if(knSolve(S.n,S.path.slice(0,k),S.bl))return{back:S.path.length-k};
  return{back:S.path.length-1};
}
// 끝난 뒤 복기(글자 줄): 성공은 검산, 실패는 ★에서 끝까지 가는 길 하나(숫자=밟는 차례, ×=못 가는 칸)
function knReview(S,ok){const n=S.n,M=n*n-S.bl.length;
  if(ok){const k=S.path.filter((x,j)=>j&&knMoves(n,S.path[j-1]).includes(x)).length;return[`밟은 칸 ${new Set(S.path).size}/${M} · 나이트 걸음 ${k}/${S.path.length-1} ✓`]}
  const t=knSolve(n,[S.path[0]],S.bl);if(!t)return[]; // knNew가 이 길이 있는 판만 낸다
  return['정답 길 · 숫자 = 밟는 차례(1이 ★) · ×는 못 가는 칸',...Array.from({length:n},(x,r)=>Array.from({length:n},(y,c)=>{const i=r*n+c;return S.bl.includes(i)?'  ×':String(t.indexOf(i)+1).padStart(3)}).join(''))]}
const knSim=R=>({solved:R()<KN_BOT}); // 봇이 혼자 풀 확률
const EXPORT={knReview,KN_BOT,knMoves,knSolve,knGreedy,knMaybe,knNew,knLegal,knMove,knUndo,knDone,knStuck,knHint,knSim};
// CORE END

const KN='♞︎',mmss=t=>`${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`;
// 소개용 5×5 판: m={칸:내용}, dots=점 찍을 칸, bl=못 밟는 칸
const kmini=(m,dots=[],bl=[])=>`<div class="knight-mini">${Array.from({length:25},(_,i)=>{const v=bl.includes(i)?'✕':m[i];
  return`<i class="${(Math.floor(i/5)+i%5)%2?'knight-d':''}${bl.includes(i)?' knight-x':v===KN?' knight-cur':v!=null?' knight-v':''}${dots.includes(i)?' knight-ok':''}" style="animation-delay:${i*25}ms">${v??''}</i>`}).join('')}</div>`;

LS.register({
  id:'knight',title:'나이트 투어',cat:'puzzle',players:1,range:[1,1],limit:300,// 판마다 3분(5×5)·5분이라 큰 쪽 — 온라인 결과 검사·기다리는 시간
  sim:knSim,
  desc:'체스 나이트 하나로 ✕ 칸을 뺀 모든 칸을 한 번씩.',
  goal:"✕ 칸 빼고 모든 칸을 한 번씩 밟기",core:["나이트는 L자로만 움직여요(곧게 두 칸 + 옆으로 한 칸).","✕ 칸과 밟은 칸엔 못 가요. 갈 수 있는 칸엔 점이 보여요.","막히면 되돌리기. 5×5는 3분, 6×6은 5분 안에 풀어요."],
  rules:`<ol><li>나이트는 <b>L자</b>로만 움직여요(두 칸 곧게 + 옆으로 한 칸).</li>
<li>판마다 <b>✕ 칸</b>이 2~4개 있어요. ✕ 칸에는 갈 수 없어요.</li>
<li>★ 시작 칸에서 출발해 ✕ 칸을 뺀 <b>모든 칸을 한 번씩</b> 밟으면 성공이에요.</li>
<li>갈 수 있는 칸에는 점이 보여요. 밟은 칸에는 다시 못 가요.</li>
<li>막히면 <b>되돌리기</b>(한 칸씩)나 <b>처음부터</b>를 눌러요.</li>
<li>5×5는 3분, 6×6은 5분. 힌트는 한 번이에요.</li></ol>`,
  intro:{kick:'PUZZLE 03',slides:[
    {art:`<div class="tcard"><div class="kick">PUZZLE 03</div><div class="tt serif">나이트 투어</div><div class="ts">RETRY ROOM · 혼자 풀기</div><div class="ln2"></div></div>`,line:'재도전 방의 세 번째 퍼즐을 소개하겠습니다.'},
    {art:kmini({12:KN},[1,3,5,9,15,19,21,23]),line:'나이트는 L자로만 움직입니다. 두 칸 곧게 가고, 옆으로 한 칸.',memo:'갈 수 있는 칸은 판에 점으로 표시됩니다.'},
    {art:kmini({0:1,7:2,14:3,23:4,16:5,5:KN},[2],[12,19]),line:'시작 칸에서 출발해 ✕ 칸을 뺀 모든 칸을 한 번씩만 밟으십시오.',memo:'✕ 칸과 이미 밟은 칸에는 갈 수 없습니다. ✕ 자리는 판마다 바뀝니다.'},
    {art:`<div class="tlw"><div class="tl"><span>되돌리기</span><span>힌트 1</span><span>처음부터</span></div><div class="tlb">5×5는 3분 · 6×6은 5분</div></div>`,line:'막히면 한 칸씩 되돌리거나 처음부터 다시 하십시오.',memo:'힌트는 한 번, 다음에 갈 칸을 알려 드립니다.'},
    {art:`<div class="tlw"><div class="knight-big">${KN}</div><div class="kick">5×5 · 6×6</div></div>`,line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`
.knight-mini{display:grid;grid-template-columns:repeat(5,40px);gap:3px}
.knight-mini i,.knight-c{aspect-ratio:1;border-radius:7px;background:#1c1b21;border:1px solid rgba(255,255,255,.05);display:grid;place-items:center;font-style:normal;font-size:13px;font-weight:800;color:#6f6a5e;position:relative;min-width:0;padding:0}
.knight-mini i{animation:fin .4s backwards}
.knight-mini .knight-d,.knight-c.knight-d{background:#121216}
.knight-mini .knight-v,.knight-c.knight-v{background:#2a2316;color:#b89562}
.knight-mini .knight-x,.knight-c.knight-x{background:repeating-linear-gradient(45deg,#0c0c0f 0 4px,#19181d 4px 8px);color:#6a6253;font-size:16px;font-weight:400}
.knight-mini .knight-cur,.knight-c.knight-cur{background:linear-gradient(180deg,#e6c47f,#b38a45);color:#1a140a;font-size:28px;font-weight:400}
.knight-mini .knight-ok::after,.knight-c.knight-ok::after{content:"";width:11px;height:11px;border-radius:50%;background:var(--gold2);box-shadow:0 0 10px var(--gold)}
.knight-c.knight-ok{border-color:rgba(236,210,154,.45)}
.knight-c.knight-hl{border:2px solid var(--grn);animation:knight-glow 1s infinite}
.knight-c.knight-st::before{content:"★";position:absolute;top:0;left:3px;font-size:9px;color:var(--gold)}
.knight-big{font-size:72px;line-height:1;color:var(--gold2);text-shadow:0 0 24px rgba(224,193,128,.5)}
.knight-hd{display:flex;justify-content:space-between;align-items:baseline;margin:4px 2px 8px;font-size:12.5px;color:var(--mu);font-weight:700}
.knight-hd b{font-size:20px;color:var(--gold2);margin-right:2px}
.knight-bd{display:grid;gap:3px;justify-content:center}
.knight-stuck .knight-cur{background:var(--red);color:#fff}
.knight-clear .knight-c{border-color:var(--grn)}
.knight-bd.knight-hot{border-radius:10px;animation:knight-hot 1s infinite}
@keyframes knight-hot{50%{box-shadow:0 0 0 2px var(--red),0 0 18px rgba(224,87,77,.45)}}
.knight-talk{margin-top:12px}.knight-talk .talk{height:auto;min-height:56px;justify-content:center}.knight-talk .ln:not(:last-child){display:none}
@keyframes knight-glow{50%{box-shadow:0 0 0 3px var(--grn),0 0 16px var(--grn)}}`,
  async play(ctx){
    const S=knNew(ctx.R),n=S.n,NN=n*n,M=NN-S.bl.length;let left=Math.round(S.T*(ctx.players[0].tm||1)),hints=1,lock=true,over=false,fin=null,hl=-1;
    ctx.body.innerHTML=`<div class="knight-hd"><span>${n}×${n} · ★에서 시작 · ✕ 못 감</span><span class="knight-ct"></span></div><div class="knight-bd"></div><div class="knight-talk"></div>`;
    const q=s=>ctx.body.querySelector(s),bd=q('.knight-bd');
    q('.knight-talk').appendChild(ctx.talk);
    bd.style.gridTemplateColumns=`repeat(${n},minmax(0,56px))`;
    const tick=()=>ctx.pill(`${n}×${n} · ${mmss(left)}`);
    const draw=()=>{const ok=lock?[]:knLegal(S),cur=S.path[S.path.length-1];
      q('.knight-ct').innerHTML=`<b>${S.path.length}</b>/${M}칸`;
      bd.classList.toggle('knight-stuck',knStuck(S));
      bd.innerHTML=Array.from({length:NN},(_,i)=>{const k=S.path.indexOf(i),r=Math.floor(i/n),c=i%n;
        if(S.bl.includes(i))return`<button class="knight-c knight-x${(r+c)%2?' knight-d':''}" disabled aria-label="${r+1}행 ${c+1}열 못 가는 칸">✕</button>`;
        const cls='knight-c'+((r+c)%2?' knight-d':'')+(i===cur?' knight-cur':k>=0?' knight-v':'')+(ok.includes(i)?' knight-ok':'')+(i===hl?' knight-hl':'')+(i===S.path[0]?' knight-st':'');
        return`<button class="${cls}" data-i="${i}" aria-label="${r+1}행 ${c+1}열${k>=0?` ${k+1}번째`:ok.includes(i)?' 갈 수 있음':''}">${i===cur?KN:k>=0?k+1:''}</button>`}).join('');
      const [u,h,z]=ctx.bar.querySelectorAll('button');
      if(u){u.disabled=lock||S.path.length<2;z.disabled=lock||S.path.length<2;h.disabled=lock||!hints;h.textContent=hints?'힌트 1':'힌트 끝'}
    };
    const move=j=>{if(lock||!knMove(S,j))return;hl=-1;draw();
      if(knDone(S)){lock=true;over=true;bd.classList.remove('knight-hot');bd.classList.add('knight-clear');draw();ctx.flash('성공','good',`${mmss(left)} 남기고 풀었습니다`);fin(true)}
      else if(knStuck(S))ctx.say(null,'막혔습니다. 되돌리기나 처음부터를 누르십시오.')};
    const undo=()=>{if(lock||!knUndo(S))return;hl=-1;draw()};
    const reset=()=>{if(lock||S.path.length<2)return;S.path.length=1;hl=-1;draw();ctx.say(null,'★ 시작 칸으로 돌아갑니다.')};
    const useHint=()=>{if(lock||!hints)return;hints=0;const h=knHint(S);
      if(h.next!=null){hl=h.next;ctx.say(null,'힌트입니다. 빛나는 칸으로 가십시오.')}
      else{hl=S.path[S.path.length-1-h.back];ctx.say(null,`이 길로는 끝까지 못 갑니다. 빛나는 칸까지 ${h.back}칸 되돌리십시오.`)}
      draw()};
    bd.onclick=e=>{const t=e.target.closest('button[data-i]');if(t)move(+t.dataset.i)};
    ctx.bar.innerHTML='<button class="btn ghost">되돌리기</button><button class="btn ghost">힌트 1</button><button class="btn ghost">처음부터</button>';
    const [bu,bh,bz]=ctx.bar.querySelectorAll('button');bu.onclick=undo;bh.onclick=useHint;bz.onclick=reset;
    draw();tick();
    ctx.card({kick:'PUZZLE 03',big:'나이트 투어',sm:`${n}×${n} · 제한 ${S.T/60}분`});
    await ctx.wait(1900);
    lock=false;draw();ctx.say(null,`★에서 출발합니다. ✕ 칸을 빼고 ${M}칸을 모두 밟으십시오.`);
    const ok=await new Promise(res=>{fin=res;
      (async()=>{while(!over){await ctx.clock(1000);if(over)return;left--;tick();
        if(left===10){bd.classList.add('knight-hot');ctx.say(null,'10초 남았습니다.')} // 마지막 10초는 판이 빨갛게 깜빡임
        if(left<=0){over=true;lock=true;bd.classList.remove('knight-hot');draw();ctx.flash('실패','bad','시간이 다 됐습니다');res(false)}}})();
      if(ctx.auto)(async()=>{ // 자동 시험: 세 칸 간 뒤 일부러 엇나갔다 되돌리고, 힌트를 쓰고, 끝까지
        const st=()=>ctx.wait(250);let t=knSolve(n,S.path,S.bl);
        for(let k=1;k<=3;k++){await st();move(t[k])}
        const wrong=knLegal(S).find(j=>j!==t[4]);
        if(wrong!=null){await st();move(wrong);await st();undo()}
        await st();useHint();
        while(!over){t=knSolve(n,S.path,S.bl);if(!t)break;await st();move(t[S.path.length])}
      })();
    });
    ctx.say(null,ok?`${M}칸을 모두 밟았습니다. 재도전 성공입니다.`:'시간이 다 됐습니다.');
    ctx.bar.innerHTML='';
    await ctx.wait(1300);
    ctx.done({order:['me'],solved:ok,score:{me:ok?left:0},unit:'초',
      mine:[['밟은 칸',`${S.path.length}/${M}`],['남은 시간',`${ok?left:0}초`],['힌트',hints?'안 씀':'1회']],review:knReview(S,ok),
      note:ok?'':S.path.length>1?`${S.path.length}칸까지 밟았습니다. 다음엔 풀 수 있습니다.`:'시간이 다 됐습니다. 다음엔 풀 수 있습니다.'});
  }
});
})();

;// ── games/fence.js
(()=>{
// CORE START — 울타리 규칙(화면과 상관없음, sim/fence.test.js가 이 구간을 읽는다)
const FC_N=5,FC_T=240; // 5×5 판, 제한 시간(초)
// 변: 가로 h(r,c)=r*n+c (r 0..n), 세로 v(r,c)=(n+1)*n+r*(n+1)+c (c 0..n). 꼭짓점 id=r*(n+1)+c
function fcGraph(n){
  const E=[];
  for(let r=0;r<=n;r++)for(let c=0;c<n;c++)E.push({h:1,r,c,a:r*(n+1)+c,b:r*(n+1)+c+1,cells:[r>0?(r-1)*n+c:-1,r<n?r*n+c:-1].filter(x=>x>=0)});
  for(let r=0;r<n;r++)for(let c=0;c<=n;c++)E.push({h:0,r,c,a:r*(n+1)+c,b:(r+1)*(n+1)+c,cells:[c>0?r*n+c-1:-1,c<n?r*n+c:-1].filter(x=>x>=0)});
  const vE=Array.from({length:(n+1)*(n+1)},()=>[]);E.forEach((e,i)=>{vE[e.a].push(i);vE[e.b].push(i)});
  return{E,vE};
}
// 켜진 변이 고리 하나면 그 변들을 고리 순서로, 아니면 null
function fcLoop(n,on){
  const{E,vE}=fcGraph(n),ids=E.map((e,i)=>i).filter(i=>on[i]===1);
  if(!ids.length||vE.some(l=>{const d=l.filter(i=>on[i]===1).length;return d!==0&&d!==2}))return null;
  const out=[ids[0]];let v=E[ids[0]].b,prev=ids[0];const start=E[ids[0]].a;
  while(v!==start){const nx=vE[v].find(i=>i!==prev&&on[i]===1);out.push(nx);prev=nx;v=E[nx].a===v?E[nx].b:E[nx].a}
  return out.length===ids.length?out:null;
}
const fcCount=(n,on,c)=>fcGraph(n).E.reduce((s,e,i)=>s+(on[i]===1&&e.cells.includes(c)?1:0),0);
// 정답 판정: 보이는 숫자가 모두 맞고, 선이 끊김·갈래 없는 고리 하나(만든 답과 같을 필요 없음)
function fcCheck(n,clue,on){
  if(!Array.isArray(on)||on.length!==fcGraph(n).E.length)return false;
  return!!fcLoop(n,on)&&clue.every((k,c)=>k<0||fcCount(n,on,c)===k);
}
// 답 개수 세기(lim개까지). 예산을 넘기면 '하나가 아님'으로 본다
function fcSolve(n,clue,lim=2,budget=300000){
  const{E,vE}=fcGraph(n),M=E.length,ord=[];
  for(let r=0;r<=n;r++){for(let c=0;c<n;c++)ord.push(r*n+c);if(r<n)for(let c=0;c<=n;c++)ord.push((n+1)*n+r*(n+1)+c)}
  const vOn=new Int8Array(vE.length),vUn=Int8Array.from(vE,l=>l.length),cOn=new Int8Array(n*n),cUn=new Int8Array(n*n).fill(4);
  const val=new Array(M).fill(0);let cnt=0,nodes=0;
  const okV=v=>vOn[v]<=2&&!(vUn[v]===0&&vOn[v]===1),okC=c=>clue[c]<0||(cOn[c]<=clue[c]&&cOn[c]+cUn[c]>=clue[c]);
  (function rec(i){
    if(cnt>=lim||++nodes>budget)return;
    if(i===M){if(fcLoop(n,val))cnt++;return}
    const k=ord[i],e=E[k];
    for(let s=0;s<2;s++){
      val[k]=s;vUn[e.a]--;vUn[e.b]--;vOn[e.a]+=s;vOn[e.b]+=s;for(const c of e.cells){cUn[c]--;cOn[c]+=s}
      if(okV(e.a)&&okV(e.b)&&e.cells.every(okC))rec(i+1);
      vUn[e.a]++;vUn[e.b]++;vOn[e.a]-=s;vOn[e.b]-=s;for(const c of e.cells){cUn[c]++;cOn[c]-=s}
    }
    val[k]=0;
  })(0);
  return nodes>budget?lim:cnt;
}
// 영역이 '구멍 없음 + 꼭짓점에서만 맞닿는 곳 없음'이면 그 둘레가 고리 하나가 된다
function fcRegionOk(n,inR){
  const at=(r,c)=>r>=0&&r<n&&c>=0&&c<n&&inR[r*n+c]?1:0;
  for(let r=0;r<=n;r++)for(let c=0;c<=n;c++){const a=at(r-1,c-1),b=at(r-1,c),d=at(r,c-1),e=at(r,c);if((a&&e&&!b&&!d)||(b&&d&&!a&&!e))return false}
  const m=n+2,seen=new Uint8Array(m*m),st=[0];seen[0]=1;let k=0; // 바깥에서 빈 칸 따라 퍼지기
  while(st.length){const p=st.pop(),r=Math.floor(p/m)-1,c=p%m-1;k++;
    for(const[dr,dc]of[[1,0],[-1,0],[0,1],[0,-1]]){const rr=r+dr,cc=c+dc,q=(rr+1)*m+cc+1;if(rr<-1||rr>n||cc<-1||cc>n||seen[q]||at(rr,cc))continue;seen[q]=1;st.push(q)}}
  return k===m*m-inR.reduce((s,x)=>s+x,0);
}
// 처음 하는 사람도 쓰는 쉬운 규칙(기본 요령 5가지)으로 채운다. v: 변마다 -1 모름 / 0 × / 1 선. 모순이면 false
// 칸: 숫자만큼 선이 있으면 나머지 ×, 남은 변을 다 그어야 숫자가 되면 다 선. 점: 선 2개면 나머지 ×, 선 1개에 열린 변 1개면 선, 선 0개에 열린 변 1개면 ×
function fcProp(g,clue,v){
  let ch=true;const fix=(ids,x)=>{for(const i of ids)if(v[i]<0){v[i]=x;ch=true}};
  while(ch){ch=false;
    for(let c=0;c<clue.length;c++){const k=clue[c];if(k<0)continue;const on=g.cE[c].filter(i=>v[i]===1).length,un=g.cE[c].filter(i=>v[i]<0);
      if(on>k||on+un.length<k)return false;if(un.length&&on===k)fix(un,0);else if(un.length&&on+un.length===k)fix(un,1)}
    for(const es of g.vE){const on=es.filter(i=>v[i]===1).length,un=es.filter(i=>v[i]<0);
      if(on>2||(on===1&&!un.length))return false;if(un.length&&on===2)fix(un,0);else if(un.length===1)fix(un,on)}}
  return true}
// 선이 이미 닫힌 고리를 이뤘는데 그 밖에 선이 더 있거나, 그 고리로 숫자가 안 맞으면 모순
function fcLoopOk(g,clue,v){const seen=new Set();
  for(let i=0;i<v.length;i++){if(v[i]!==1||seen.has(i))continue;const comp=[],st=[i];seen.add(i);
    while(st.length){const e=st.pop();comp.push(e);for(const x of[g.E[e].a,g.E[e].b])for(const f of g.vE[x])if(v[f]===1&&!seen.has(f)){seen.add(f);st.push(f)}}
    const deg={};for(const e of comp)for(const x of[g.E[e].a,g.E[e].b])deg[x]=(deg[x]||0)+1;
    if(!Object.values(deg).every(d=>d===2))continue;
    if(comp.length<v.filter(x=>x===1).length)return false;
    return clue.every((k,c)=>k<0||g.cE[c].filter(f=>v[f]===1).length===k)}
  return true}
const fcG=n=>{const g=fcGraph(n);g.cE=Array.from({length:n*n},()=>[]);g.E.forEach((e,i)=>e.cells.forEach(c=>g.cE[c].push(i)));return g};
// 쉬운 규칙만으로 채울 때 정해지지 않고 남는 변 수(0이면 쉬운 규칙만으로 풀림)
function fcEasy(n,clue){const g=fcG(n),v=new Array(g.E.length).fill(-1);fcProp(g,clue,v);return v.filter(x=>x<0).length}
// 쉬운 규칙으로 막힌 곳에서 '이 변을 그어(지워) 보면 모순 → 반대'를 몇 번 써야 끝까지 풀리나. left=끝내 남은 변 수, tries=쓴 횟수(lim번까지)
function fcDeduce(n,clue,lim=9){const g=fcG(n),v=new Array(g.E.length).fill(-1);let tries=0;
  if(!fcProp(g,clue,v))return{left:-1,tries};
  while(v.includes(-1)&&tries<lim){let hit=false;
    for(let e=0;e<v.length&&!hit;e++){if(v[e]>=0)continue;
      for(const x of[1,0]){const w=v.slice();w[e]=x;if(fcProp(g,clue,w)&&fcLoopOk(g,clue,w))continue;
        v[e]=1-x;tries++;hit=true;if(!fcProp(g,clue,v))return{left:-1,tries};break}}
    if(!hit)break}
  return{left:v.filter(x=>x<0).length,tries}}
// 문제 만들기: 절반쯤(FC_HARD)은 쉬운 규칙으로 막히는 곳이 1~2군데(fcDeduce tries 1~2)인 판, 나머지는 쉬운 규칙만으로 풀리는 판
const FC_HARD=.5;
function fcGen(R,n=FC_N){
  const{E}=fcGraph(n),nb=c=>[c-n,c+n,c%n?c-1:-1,c%n<n-1?c+1:-1].filter(d=>d>=0&&d<n*n),hard=R()<FC_HARD;
  for(let t=0;t<300;t++){
    const inR=new Array(n*n).fill(0),target=Math.floor(n*n*(.36+.2*R()));let size=1;
    inR[Math.floor(R()*n*n)]=1;
    for(let k=0;k<200&&size<target;k++){
      const cand=[];for(let c=0;c<n*n;c++)if(!inR[c]&&nb(c).some(d=>inR[d]))cand.push(c);
      const c=cand[Math.floor(R()*cand.length)];inR[c]=1;
      if(fcRegionOk(n,inR))size++;else inR[c]=0;
    }
    if(size<target)continue;
    const sol=E.map(e=>e.cells.length===2?+(inR[e.cells[0]]!==inR[e.cells[1]]):inR[e.cells[0]]);
    const clue=Array.from({length:n*n},(x,c)=>fcCount(n,sol,c));
    if(fcEasy(n,clue))continue;
    // 풀 수 있는 동안만 숫자를 숨긴다(끝까지 논리로 풀리면 답도 하나뿐). 쉬운 판: 쉬운 규칙만으로 / 어려운 판: 막힌 곳 2군데까지
    const ok=hard?c=>{const d=fcDeduce(n,c,2);return d.left===0}:c=>!fcEasy(n,c);
    const keep=11+Math.floor(R()*3);let shown=n*n;
    for(const c of shuffle([...clue.keys()],R)){if(shown<=keep)break;const k=clue[c];clue[c]=-1;if(ok(clue))shown--;else clue[c]=k}
    if(hard&&!fcEasy(n,clue))continue; // 어려운 판인데 쉬운 규칙으로 다 풀리면 다시
    return{n,clue,sol,hard};
  }
  throw new Error('울타리 문제를 만들지 못함');
}
// 끝난 뒤 복기(글자 줄): 성공은 검산, 실패는 정답 고리 그림(. 점, --- | 선, 숫자는 보인 숫자)
function fcReview(P,on,ok){const n=P.n,sh=P.clue.filter(k=>k>=0).length;
  if(ok){const hit=P.clue.filter((k,c)=>k>=0&&fcCount(n,on,c)===k).length,L=fcLoop(n,on);return[`숫자 ${hit}/${sh}개 맞음 · 선 ${L?L.length:0}개가 고리 하나 ✓`]}
  const H=(r,c)=>r*n+c,V=(r,c)=>(n+1)*n+r*(n+1)+c,out=['정답 고리 · 숫자는 그 칸 둘레의 선 수'];
  for(let r=0;r<=n;r++){let a='.';for(let c=0;c<n;c++)a+=(P.sol[H(r,c)]?'---':'   ')+'.';out.push(a);
    if(r<n){let b='';for(let c=0;c<=n;c++)b+=(P.sol[V(r,c)]?'|':' ')+(c<n?` ${P.clue[r*n+c]>=0?P.clue[r*n+c]:' '} `:'');out.push(b.trimEnd())}}
  return out}
const FC_ODDS=.55; // 봇이 풀 확률
const EXPORT={fcReview,FC_N,FC_T,FC_ODDS,FC_HARD,fcGraph,fcLoop,fcCheck,fcSolve,fcEasy,fcDeduce,fcRegionOk,fcGen,fcCount};
// CORE END

const mmss=s=>`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
const PD=.5; // 판 바깥 여백(칸 단위). 45° 돌린 선 단추의 반대각(0.5칸)이 판 밖으로 안 나가게
// 판 그림(게임·소개 함께 씀). st: 변마다 0 빈칸 / 1 선 / 2 ×
function fcSvg(n,clue,st){
  const{E}=fcGraph(n),w=n+2*PD;let s=`<svg viewBox="${-PD} ${-PD} ${w} ${w}" aria-hidden="true">`;
  E.forEach((e,i)=>{const x2=e.c+(e.h?1:0),y2=e.r+(e.h?0:1);
    if(st[i]===1)s+=`<line x1="${e.c}" y1="${e.r}" x2="${x2}" y2="${y2}" stroke="#ecd29a" stroke-width=".12" stroke-linecap="round"/>`;
    else{s+=`<line x1="${e.c}" y1="${e.r}" x2="${x2}" y2="${y2}" stroke="rgba(201,164,92,.13)" stroke-width=".025"/>`;
      if(st[i]===2){const mx=(e.c+x2)/2,my=(e.r+y2)/2,d=.09;s+=`<path d="M${mx-d} ${my-d}L${mx+d} ${my+d}M${mx+d} ${my-d}L${mx-d} ${my+d}" stroke="#8e8a80" stroke-width=".04"/>`}}});
  for(let r=0;r<=n;r++)for(let c=0;c<=n;c++)s+=`<circle cx="${c}" cy="${r}" r=".07" fill="#d8cfb8"/>`;
  const any=st.includes(1); // 빈 판에서 0이 미리 초록으로 보이지 않게
  clue.forEach((k,c)=>{if(k<0)return;const on=fcCount(n,st,c),col=on===k&&any?'#5bbf8a':on>k?'#e0574d':'#ece6d8';
    s+=`<text x="${c%n+.5}" y="${Math.floor(c/n)+.69}" font-size=".55" font-weight="800" text-anchor="middle" fill="${col}">${k}</text>`});
  return s+'</svg>';
}
// 소개용 3×3 본보기: 영역 {0,1,3}의 둘레
const DN=3,DCL=[2,3,-1,3,-1,0,1,-1,0],DSOL=(()=>{const{E}=fcGraph(DN),inR=[1,1,0,1,0,0,0,0,0];return E.map(e=>e.cells.length===2?+(inR[e.cells[0]]!==inR[e.cells[1]]):inR[e.cells[0]])})();
const DL=fcLoop(DN,DSOL),DPART=DSOL.map((x,i)=>DL.slice(0,4).includes(i)?1:!x&&i%5===0?2:0);
const DEMO=(st,cl=DCL)=>`<div class="fence-demo">${fcSvg(DN,cl,st)}</div>`;

LS.register({
  id:'fence',title:'울타리',cat:'puzzle',players:1,range:[1,1],limit:FC_T,
  sim(R,players){const id=players&&players[0]?players[0].id:'me',solved=R()<FC_ODDS;return{order:[id],solved,score:{[id]:solved?Math.floor(FC_T*(.2+.6*R())):0}}},
  desc:'숫자만큼 둘러싼 고리 하나 그리기.',
  goal:"끊기지 않는 고리 하나 그리기",core:["점과 점 사이를 눌러 선을 그어요.","칸 안 숫자 = 그 칸을 둘러싼 선의 개수예요.","선은 갈라지지 않는 고리 하나로 닫혀야 해요."],
  rules:`<ol><li>점과 점 사이를 눌러 <b>울타리 선</b>을 그어요.</li>
<li>칸 안의 숫자는 그 칸의 네 변 중 <b>선이 그어진 변의 개수</b>예요.</li>
<li>숫자가 없는 칸은 몇 개든 괜찮아요.</li>
<li>선은 끊기거나 갈라지지 않는 <b>고리 하나</b>로 닫혀야 해요.</li>
<li>한 번 누르면 선, 두 번 누르면 ×(선 없음 표시), 세 번 누르면 지워져요.</li>
<li>제한 시간 <b>4분</b>, 힌트 <b>1번</b>(틀린 선을 지우고 맞는 선을 몇 개 그어 줌).</li></ol>`,
  intro:{kick:'PUZZLE 04',slides:[
    {art:`<div class="tcard"><div class="kick">PUZZLE 04</div><div class="tt serif">울타리</div><div class="ts">RETRY ROOM · 혼자 도전</div><div class="ln2"></div></div>`,
     line:'재도전 방의 퍼즐, 울타리를 소개하겠습니다.'},
    {art:DEMO(DSOL.map(()=>0)),line:'칸 안의 숫자는 그 칸을 둘러싼 울타리 선의 개수입니다.',memo:'숫자가 없는 칸은 몇 개든 괜찮습니다.'},
    {art:DEMO(DSOL),line:'숫자를 모두 맞추는 고리 하나를 그으십시오.',memo:'고리는 끊기거나 갈라지면 안 됩니다. 맞춘 숫자는 초록색이 됩니다.'},
    {art:DEMO(DPART),line:'점과 점 사이를 누르면 선이 생깁니다. 한 번 더 누르면 ×, 또 누르면 지워집니다.',memo:'×는 "여기엔 선이 없다"는 표시입니다.'},
    {art:`<div class="tlw"><div class="tl"><span>4:00</span>·<span>힌트 1번</span></div><div class="tlb">시간 안에 고리를 닫으면 재도전 성공</div></div>`,
     line:'그럼, 게임을 시작하겠습니다.',memo:'힌트는 틀린 선을 지우고 맞는 선 몇 개를 그어 줍니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.fence-demo{width:min(180px,50vw)}.fence-demo svg{display:block;width:100%}
.fence-bd{position:relative;width:min(100%,calc(100svh - 236px));aspect-ratio:1;margin:2px auto 0;border:1px solid var(--line);border-radius:12px;background:#101015;touch-action:none}
.fence-bd svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.fence-e{position:absolute;width:${(100/Math.SQRT2/(FC_N+2*PD)).toFixed(3)}%;height:${(100/Math.SQRT2/(FC_N+2*PD)).toFixed(3)}%;transform:translate(-50%,-50%) rotate(45deg);border:0;padding:0;background:transparent;border-radius:3px;touch-action:none}
.fence-e:focus-visible{outline-offset:-2px}
.fence-bd.fence-ok{border-color:var(--grn);box-shadow:0 0 0 2px rgba(91,191,138,.3),0 0 24px rgba(91,191,138,.25)}
.fence-bd.fence-hot{animation:fence-hot 1s infinite}
@keyframes fence-hot{50%{border-color:var(--red);box-shadow:0 0 0 2px var(--red),0 0 18px rgba(224,87,77,.45)}}
.fence-msg{font-size:13px;line-height:1.45;color:var(--gold2);text-align:center;min-height:38px;margin-top:8px;display:flex;align-items:center;justify-content:center;gap:6px}
.fence-msg b{flex:none;font-size:11px;font-weight:900;color:#1a140a;background:var(--gold);border-radius:4px;padding:0 5px;line-height:17px}`,
  async play(ctx){
    const n=FC_N,P=fcGen(ctx.R,n),{E}=fcGraph(n),w=n+2*PD;
    let st=E.map(()=>0),fin=false,hintUsed=false,win=null,hot=false;
    const pos=e=>[(e.c+(e.h?.5:0)+PD)/w*100,(e.r+(e.h?0:.5)+PD)/w*100];
    ctx.body.innerHTML=`<div class="fence-bd"><div class="fence-svg"></div>${E.map((e,i)=>{const[x,y]=pos(e);return`<button class="fence-e" data-e="${i}" style="left:${x.toFixed(2)}%;top:${y.toFixed(2)}%" aria-label="${e.h?'가로':'세로'} 선 ${e.r+1}-${e.c+1}"></button>`}).join('')}</div><div class="fence-msg"></div>`;
    const bd=ctx.body.querySelector('.fence-bd'),sv=bd.querySelector('.fence-svg'),msg=ctx.body.querySelector('.fence-msg');
    const say=t=>{msg.innerHTML=`<b>딜러</b><span>${esc(t)}</span>`};
    const lines=()=>st.filter(x=>x===1).length;
    const check=()=>{sv.innerHTML=fcSvg(n,P.clue,st);if(fin)return;
      if(fcCheck(n,P.clue,st)){win&&win(true);return}
      const cluesOk=P.clue.every((k,c)=>k<0||fcCount(n,st,c)===k);
      say(cluesOk&&lines()?'숫자는 다 맞습니다. 선이 고리 하나로 닫혀야 합니다.':`그은 선 ${lines()}개`)};
    bd.addEventListener('click',e=>{const b=e.target.closest('.fence-e');if(!b||fin)return;const i=+b.dataset.e;if(!(i>=0&&i<E.length))return;st[i]=(st[i]+1)%3;check()});
    const order=fcLoop(n,P.sol);
    const hint=()=>{ // 틀린 선을 지우고, 고리를 따라 이어진 맞는 선 4개를 긋는다
      if(hintUsed)return;hintUsed=true;
      st=st.map((x,i)=>x===1&&!P.sol[i]?0:x===2&&P.sol[i]?0:x);
      const miss=order.filter(i=>st[i]!==1),k0=miss.length?order.indexOf(miss[Math.floor(ctx.R()*miss.length)]):0;
      let k=0;for(let j=0;j<order.length&&k<4;j++){const i=order[(k0+j)%order.length];if(st[i]!==1){st[i]=1;k++}}
      check();if(!fin)say('틀린 선을 지우고 맞는 선을 그어 드렸습니다.');
    };
    check();say('점과 점 사이를 눌러 선을 그으십시오. 숫자에 맞는 고리 하나를 만듭니다.');
    ctx.card({kick:'PUZZLE 04',big:'울타리',sm:`${n}×${n} · 제한 시간 4분`});
    await ctx.wait(1900);
    const t0=ctx.now(),left=()=>Math.max(0,Math.ceil(FC_T*(ctx.players[0].tm||1)-(ctx.now()-t0)/1000)); // tm: 일곱 밤 재도전 방은 짧게(12-20)
    ctx.bar.innerHTML='<button class="btn ghost">지우기</button><button class="btn">힌트 1번</button>';
    const [bClr,bHint]=ctx.bar.querySelectorAll('button');
    bClr.onclick=()=>{if(fin)return;st=E.map(()=>0);check()};
    bHint.onclick=()=>{hint();bHint.disabled=true};
    const solved=await ctx.input(res=>{
      win=res;
      (async()=>{while(!fin){ctx.pill(mmss(left()));if(left()<=10&&!hot){hot=true;bd.classList.add('fence-hot');say('10초 남았습니다.')}if(!left()){res(false);return}await ctx.wait(250)}})(); // 마지막 10초는 판이 빨갛게 깜빡임
      if(ctx.auto)(async()=>{ // 자동 시험: 고리를 따라 한 변씩 긋는다
        await ctx.wait(600);for(const i of order){st[i]=1;check();await ctx.wait(400)}
      })();
    });
    fin=true;const s=left();ctx.bar.innerHTML='';
    bd.classList.remove('fence-hot');ctx.flash(solved?'성공':'실패',solved?'good':'bad',solved?`${mmss(s)} 남기고 풀었습니다`:'시간이 다 됐습니다');
    if(solved){bd.classList.add('fence-ok');check();say(`완성입니다. ${mmss(s)} 남기고 풀었습니다.`);await ctx.wait(1500)}
    else{st=P.sol.slice();check();say('시간이 다 됐습니다. 정답은 이렇습니다.');
      if(ctx.auto)await ctx.wait(800);else await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()});}
    ctx.done({order:['me'],solved,score:{me:solved?s:0},unit:'초',note:'시간 안에 고리를 닫지 못했습니다.',
      mine:[['남은 시간',solved?mmss(s):'0:00'],['판',`${n}×${n}`],['보인 숫자',P.clue.filter(k=>k>=0).length+'개'],['힌트',hintUsed?'씀':'안 씀']],review:fcReview(P,st,solved)});
  }
});
})();

;// ── games/tangram.js
(()=>{
// CORE START — 칠교 실루엣 규칙(화면과 상관없음, sim/tangram.test.js가 이 구간을 읽는다)
// 조각은 정수 꼭짓점 다각형. 90° 회전·뒤집기만 쓰므로 꼭짓점이 늘 정수 격자 위에 있고,
// 모든 조각은 '칸을 대각선 두 개로 나눈 네 조각(사분 삼각형)'의 모음이 된다 → 겹침·덮기를 정확히 셀 수 있다
const TG_T=240,TG_W=9,TG_H=11,TG_TOP=6; // 제한 시간(초), 판 너비·높이(칸), 그림자 칸 높이
const TG_TY={L:[[0,0],[4,0],[2,2]],M:[[0,0],[2,0],[0,2]],Q:[[1,0],[2,1],[1,2],[0,1]],R:[[1,0],[3,0],[2,1],[0,1]],S:[[0,0],[2,0],[1,1]]};
const TG_SET=['L','L','M','Q','R','S','S'];
const TG_NAME={L:'큰 삼각형',M:'중간 삼각형',Q:'정사각형',R:'평행사변형',S:'작은 삼각형'};
// o: 0~7 (아래 두 비트=90° 회전 횟수, 4=좌우 뒤집기). 왼쪽 위가 (0,0)이 되게 옮긴다
function tgPoly(t,o){
  let p=TG_TY[t].map(([x,y])=>o&4?[-x,y]:[x,y]);
  for(let r=0;r<(o&3);r++)p=p.map(([x,y])=>[-y,x]);
  const mx=Math.min(...p.map(a=>a[0])),my=Math.min(...p.map(a=>a[1]));
  return p.map(([x,y])=>[x-mx,y-my]);
}
function tgIn(v,px,py){let c=false;for(let i=0,j=v.length-1;i<v.length;j=i++){const[xi,yi]=v[i],[xj,yj]=v[j];if((yi>py)!==(yj>py)&&px<(xj-xi)*(py-yi)/(yj-yi)+xi)c=!c}return c}
const TG_QC=[[.5,1/6],[5/6,.5],[.5,5/6],[1/6,.5]]; // 사분 삼각형(위·오른·아래·왼)의 무게중심 — 조각 변 위에 놓이지 않는다
const tgKey=(x,y,q)=>((y+64)*256+x+64)*4+q;
function tgKeysOf(v){const out=[],xs=v.map(a=>a[0]),ys=v.map(a=>a[1]);
  for(let y=Math.min(...ys);y<Math.max(...ys);y++)for(let x=Math.min(...xs);x<Math.max(...xs);x++)for(let q=0;q<4;q++)if(tgIn(v,x+TG_QC[q][0],y+TG_QC[q][1]))out.push(tgKey(x,y,q));
  return out}
const tgQ=(t,o,x,y)=>tgKeysOf(tgPoly(t,o).map(([a,b])=>[a+x,b+y]));
const tgBox=(t,o)=>{const v=tgPoly(t,o);return[Math.max(...v.map(a=>a[0])),Math.max(...v.map(a=>a[1]))]};
// 문제 모양: 정답 배치(조각 종류 + 꼭짓점)를 함께 적는다. 그림자는 정답 조각을 합친 모양. up=위아래가 있는 그림(똑바로 선 채 좌우 뒤집기만)
const TG_SHAPES=[
  {name:'정사각형',sol:[['L',[[0,4],[4,4],[2,2]]],['L',[[0,4],[2,2],[0,0]]],['M',[[4,0],[2,0],[4,2]]],['S',[[4,4],[4,2],[3,3]]],['Q',[[2,2],[3,3],[4,2],[3,1]]],['S',[[2,2],[3,1],[1,1]]],['R',[[0,0],[1,1],[3,1],[2,0]]]]},
  {name:'큰 삼각형',sol:[['L',[[5,0],[5,4],[3,2]]],['R',[[6,1],[6,3],[5,2],[5,0]]],['S',[[6,3],[6,1],[7,2]]],['L',[[5,4],[1,4],[3,2]]],['M',[[5,4],[5,2],[7,4]]],['Q',[[7,2],[8,3],[7,4],[6,3]]],['S',[[9,4],[7,4],[8,3]]]]},
  {name:'사다리꼴',sol:[['M',[[3,0],[3,2],[1,0]]],['L',[[1,4],[1,0],[3,2]]],['R',[[4,1],[4,3],[3,2],[3,0]]],['S',[[4,3],[4,1],[5,2]]],['Q',[[3,2],[4,3],[3,4],[2,3]]],['L',[[7,4],[3,4],[5,2]]],['S',[[3,4],[1,4],[2,3]]]]},
  {name:'평행사변형',sol:[['L',[[5,0],[5,4],[3,2]]],['M',[[5,0],[7,0],[5,2]]],['Q',[[7,0],[8,1],[7,2],[6,1]]],['S',[[7,0],[9,0],[8,1]]],['R',[[6,3],[6,1],[5,2],[5,4]]],['S',[[6,3],[6,1],[7,2]]],['L',[[5,4],[1,4],[3,2]]]]},
  {name:'화살촉',sol:[['L',[[3,0],[3,4],[1,2]]],['L',[[3,0],[7,0],[5,2]]],['R',[[4,1],[4,3],[3,2],[3,0]]],['S',[[4,3],[4,1],[5,2]]],['M',[[3,4],[3,2],[5,4]]],['Q',[[5,2],[6,3],[5,4],[4,3]]],['S',[[7,4],[5,4],[6,3]]]]},
  {name:'집',up:1,sol:[['Q',[[4,1],[5,2],[4,3],[3,2]]],['R',[[3,4],[3,2],[2,3],[2,5]]],['S',[[3,4],[3,2],[4,3]]],['S',[[6,3],[4,3],[5,2]]],['L',[[6,5],[2,5],[4,3]]],['L',[[4,3],[8,3],[6,5]]],['M',[[8,5],[6,5],[8,3]]]]},
  {name:'물고기',sol:[['Q',[[5,1],[6,2],[5,3],[4,2]]],['L',[[4,2],[4,6],[2,4]]],['L',[[4,6],[4,2],[6,4]]],['S',[[8,2],[8,4],[7,3]]],['S',[[8,4],[6,4],[7,3]]],['M',[[8,4],[8,6],[6,4]]],['R',[[3,5],[1,5],[2,6],[4,6]]]]},
  {name:'돛단배',up:1,sol:[['M',[[6,3],[6,1],[8,3]]],['R',[[7,4],[7,6],[6,5],[6,3]]],['S',[[7,6],[7,4],[8,5]]],['L',[[2,5],[6,5],[4,7]]],['L',[[8,7],[4,7],[6,5]]],['Q',[[8,5],[9,6],[8,7],[7,6]]],['S',[[8,5],[10,5],[9,6]]]]},
  // 12-07 '외워서 풀기' 막기: 일곱 조각을 무작위로 변 맞대 붙인 배치 중 구멍 없고 판에 들어가는 것을 눈으로 골라 더함(돌리기·뒤집기로 같은 모양 없음)
  {name:'보석',sol:[['M',[[4,4],[2,4],[4,2]]],['R',[[3,5],[1,5],[2,4],[4,4]]],['L',[[0,2],[4,2],[2,4]]],['L',[[4,2],[0,2],[2,0]]],['Q',[[0,4],[1,5],[2,4],[1,3]]],['S',[[0,4],[0,2],[1,3]]],['S',[[1,5],[3,5],[2,6]]]]},
  {name:'지붕',sol:[['S',[[5,2],[3,2],[4,3]]],['L',[[5,2],[1,2],[3,0]]],['M',[[1,2],[3,2],[1,4]]],['Q',[[4,3],[3,4],[2,3],[3,2]]],['R',[[1,4],[1,2],[0,3],[0,5]]],['L',[[4,5],[0,5],[2,3]]],['S',[[4,5],[4,3],[3,4]]]]},
  {name:'나룻배',sol:[['S',[[4,2],[4,0],[5,1]]],['L',[[4,0],[4,4],[2,2]]],['S',[[4,4],[4,2],[5,3]]],['Q',[[5,3],[4,2],[5,1],[6,2]]],['M',[[2,4],[2,2],[4,4]]],['R',[[1,3],[1,1],[2,2],[2,4]]],['L',[[0,0],[4,0],[2,2]]]]},
  {name:'비탈',sol:[['R',[[3,2],[1,2],[2,3],[4,3]]],['M',[[1,2],[1,0],[3,2]]],['S',[[1,2],[1,0],[0,1]]],['S',[[2,3],[4,3],[3,4]]],['L',[[0,1],[0,5],[2,3]]],['L',[[4,5],[0,5],[2,3]]],['Q',[[3,4],[4,3],[5,4],[4,5]]]]},
  {name:'마름모',sol:[['R',[[3,2],[1,2],[2,1],[4,1]]],['M',[[1,2],[1,4],[3,2]]],['L',[[1,4],[5,4],[3,2]]],['S',[[4,1],[2,1],[3,0]]],['Q',[[4,3],[5,2],[4,1],[3,2]]],['S',[[1,4],[1,2],[0,3]]],['L',[[5,4],[1,4],[3,6]]]]},
  {name:'막대',sol:[['M',[[2,4],[2,2],[4,4]]],['R',[[1,3],[1,5],[2,4],[2,2]]],['S',[[4,4],[2,4],[3,5]]],['S',[[1,3],[1,5],[0,4]]],['L',[[2,2],[6,2],[4,4]]],['Q',[[3,5],[2,6],[1,5],[2,4]]],['L',[[6,2],[2,2],[4,0]]]]},
  {name:'구두',sol:[['L',[[4,0],[0,0],[2,2]]],['L',[[2,2],[6,2],[4,0]]],['M',[[6,2],[6,4],[4,2]]],['R',[[3,3],[1,3],[2,2],[4,2]]],['S',[[3,3],[5,3],[4,2]]],['Q',[[1,1],[2,2],[1,3],[0,2]]],['S',[[0,0],[0,2],[1,1]]]]},
  {name:'말풍선',sol:[['L',[[4,1],[4,5],[2,3]]],['R',[[5,2],[5,0],[4,1],[4,3]]],['L',[[1,0],[5,0],[3,2]]],['S',[[2,3],[2,1],[3,2]]],['S',[[2,1],[2,3],[1,2]]],['Q',[[2,1],[1,0],[0,1],[1,2]]],['M',[[0,3],[2,3],[0,1]]]]},
  {name:'창고',up:1,sol:[['M',[[0,4],[0,2],[2,4]]],['L',[[0,2],[4,2],[2,4]]],['R',[[4,2],[2,2],[3,1],[5,1]]],['L',[[5,1],[5,5],[3,3]]],['S',[[2,4],[4,4],[3,3]]],['S',[[2,2],[0,2],[1,1]]],['Q',[[2,0],[3,1],[2,2],[1,1]]]]},
  {name:'나팔',sol:[['R',[[3,1],[5,1],[4,2],[2,2]]],['S',[[3,1],[5,1],[4,0]]],['L',[[4,2],[0,2],[2,4]]],['M',[[0,4],[2,4],[0,2]]],['L',[[5,5],[5,1],[3,3]]],['Q',[[3,3],[2,4],[3,5],[4,4]]],['S',[[5,5],[3,5],[4,4]]]]},
  {name:'리본',sol:[['R',[[2,3],[0,3],[1,2],[3,2]]],['M',[[1,2],[3,2],[1,0]]],['L',[[1,0],[5,0],[3,2]]],['S',[[1,0],[1,2],[0,1]]],['L',[[2,3],[6,3],[4,1]]],['S',[[0,1],[0,3],[1,2]]],['Q',[[5,2],[6,1],[5,0],[4,1]]]]},
  {name:'가면',sol:[['S',[[2,2],[0,2],[1,3]]],['L',[[4,2],[0,2],[2,0]]],['M',[[0,0],[0,2],[2,0]]],['R',[[4,2],[2,2],[3,3],[5,3]]],['L',[[2,0],[6,0],[4,2]]],['Q',[[4,2],[5,3],[6,2],[5,1]]],['S',[[6,2],[6,0],[5,1]]]]},
  {name:'날개',sol:[['R',[[2,2],[0,2],[1,1],[3,1]]],['M',[[0,2],[2,2],[0,4]]],['L',[[4,4],[0,4],[2,2]]],['S',[[3,1],[1,1],[2,0]]],['Q',[[4,2],[3,1],[2,2],[3,3]]],['S',[[4,2],[4,4],[3,3]]],['L',[[2,0],[6,0],[4,2]]]]},
  {name:'성',up:1,sol:[['S',[[3,0],[3,2],[4,1]]],['R',[[2,1],[2,3],[3,2],[3,0]]],['L',[[4,5],[4,1],[2,3]]],['M',[[2,1],[0,1],[2,3]]],['L',[[0,5],[0,1],[2,3]]],['Q',[[1,4],[2,3],[3,4],[2,5]]],['S',[[2,5],[0,5],[1,4]]]]},
  {name:'미끄럼틀',sol:[['M',[[3,1],[3,3],[1,1]]],['S',[[3,1],[3,3],[4,2]]],['L',[[1,5],[1,1],[3,3]]],['L',[[1,5],[5,5],[3,3]]],['Q',[[3,3],[4,2],[5,3],[4,4]]],['R',[[2,0],[0,0],[1,1],[3,1]]],['S',[[5,5],[5,3],[4,4]]]]},
  {name:'언덕',sol:[['R',[[2,2],[4,2],[3,1],[1,1]]],['L',[[2,2],[6,2],[4,4]]],['M',[[6,4],[6,2],[4,4]]],['S',[[6,2],[4,2],[5,1]]],['Q',[[4,0],[5,1],[4,2],[3,1]]],['L',[[4,4],[0,4],[2,2]]],['S',[[1,3],[1,1],[2,2]]]]},
  {name:'널빤지',sol:[['L',[[7,3],[3,3],[5,1]]],['M',[[3,1],[3,3],[5,1]]],['S',[[3,1],[3,3],[2,2]]],['R',[[5,1],[3,1],[4,0],[6,0]]],['Q',[[5,1],[6,0],[7,1],[6,2]]],['S',[[7,1],[7,3],[6,2]]],['L',[[4,0],[0,0],[2,2]]]]},
  {name:'종',up:1,sol:[['M',[[2,1],[0,1],[2,3]]],['S',[[2,1],[2,3],[3,2]]],['R',[[2,1],[0,1],[1,0],[3,0]]],['L',[[0,1],[0,5],[2,3]]],['Q',[[3,2],[4,1],[3,0],[2,1]]],['L',[[5,4],[1,4],[3,2]]],['S',[[4,3],[4,1],[3,2]]]]},
  {name:'로켓',sol:[['R',[[4,2],[4,4],[3,3],[3,1]]],['M',[[3,1],[3,3],[1,1]]],['L',[[0,4],[4,4],[2,2]]],['S',[[0,4],[2,4],[1,5]]],['L',[[4,0],[4,4],[6,2]]],['S',[[4,2],[4,0],[3,1]]],['Q',[[2,2],[1,1],[0,2],[1,3]]]]},
  {name:'새',sol:[['M',[[4,3],[4,5],[2,3]]],['L',[[4,3],[0,3],[2,1]]],['S',[[4,5],[4,3],[5,4]]],['R',[[1,4],[3,4],[2,3],[0,3]]],['L',[[3,2],[7,2],[5,4]]],['S',[[5,2],[3,2],[4,1]]],['Q',[[3,0],[4,1],[3,2],[2,1]]]]},
  {name:'부채',sol:[['L',[[4,5],[4,1],[2,3]]],['M',[[4,3],[6,3],[4,5]]],['R',[[6,3],[4,3],[5,2],[7,2]]],['S',[[5,2],[7,2],[6,1]]],['L',[[0,1],[4,1],[2,3]]],['S',[[4,1],[4,3],[5,2]]],['Q',[[6,1],[5,2],[4,1],[5,0]]]]},
  {name:'금붕어',sol:[['L',[[4,5],[4,1],[6,3]]],['S',[[4,3],[4,5],[3,4]]],['R',[[3,2],[3,4],[4,3],[4,1]]],['M',[[3,4],[1,4],[3,2]]],['L',[[0,1],[4,1],[2,3]]],['Q',[[1,2],[2,3],[1,4],[0,3]]],['S',[[1,1],[3,1],[2,0]]]]},
  {name:'천막',up:1,sol:[['M',[[1,2],[1,4],[3,2]]],['R',[[0,3],[0,5],[1,4],[1,2]]],['L',[[5,4],[1,4],[3,2]]],['S',[[3,4],[5,4],[4,5]]],['L',[[1,2],[5,2],[3,0]]],['S',[[5,2],[3,2],[4,3]]],['Q',[[6,3],[5,4],[4,3],[5,2]]]]},
  {name:'고양이',up:1,sol:[['L',[[4,2],[0,2],[2,4]]],['S',[[0,2],[2,2],[1,1]]],['L',[[6,2],[2,2],[4,0]]],['M',[[4,4],[4,2],[2,4]]],['Q',[[1,1],[2,0],[3,1],[2,2]]],['R',[[4,4],[4,2],[5,3],[5,5]]],['S',[[4,2],[6,2],[5,3]]]]},
  {name:'오리',sol:[['L',[[1,4],[5,4],[3,2]]],['M',[[1,2],[1,4],[3,2]]],['L',[[1,2],[5,2],[3,0]]],['S',[[5,2],[3,2],[4,3]]],['Q',[[5,4],[4,3],[5,2],[6,3]]],['R',[[1,4],[3,4],[2,5],[0,5]]],['S',[[1,2],[1,4],[0,3]]]]},
  {name:'하트',sol:[['L',[[5,1],[1,1],[3,3]]],['M',[[5,3],[3,3],[5,1]]],['S',[[5,1],[3,1],[4,0]]],['L',[[5,3],[1,3],[3,5]]],['R',[[2,0],[0,0],[1,1],[3,1]]],['S',[[3,3],[1,3],[2,2]]],['Q',[[0,2],[1,3],[2,2],[1,1]]]]},
  {name:'거북',up:1,sol:[['M',[[0,2],[2,2],[0,4]]],['L',[[0,2],[4,2],[2,0]]],['R',[[3,3],[1,3],[2,2],[4,2]]],['S',[[1,3],[3,3],[2,4]]],['Q',[[2,4],[1,5],[0,4],[1,3]]],['L',[[6,4],[2,4],[4,2]]],['S',[[5,4],[3,4],[4,5]]]]},
  {name:'고깔',up:1,sol:[['R',[[3,2],[3,0],[2,1],[2,3]]],['L',[[3,0],[3,4],[5,2]]],['M',[[3,4],[1,4],[3,2]]],['S',[[2,3],[2,1],[1,2]]],['L',[[7,4],[3,4],[5,2]]],['Q',[[0,3],[1,2],[2,3],[1,4]]],['S',[[5,4],[3,4],[4,5]]]]},
  {name:'굴뚝 집',up:1,sol:[['M',[[4,2],[2,2],[4,4]]],['L',[[1,2],[5,2],[3,0]]],['R',[[5,3],[5,5],[4,4],[4,2]]],['L',[[1,5],[5,5],[3,3]]],['Q',[[2,2],[1,3],[2,4],[3,3]]],['S',[[2,2],[0,2],[1,3]]],['S',[[1,3],[1,5],[2,4]]]]},
  {name:'고래',sol:[['L',[[5,5],[5,1],[3,3]]],['R',[[5,2],[5,4],[6,3],[6,1]]],['L',[[1,1],[5,1],[3,3]]],['M',[[2,4],[2,2],[4,4]]],['S',[[2,2],[2,4],[1,3]]],['Q',[[1,3],[0,2],[1,1],[2,2]]],['S',[[5,0],[5,2],[6,1]]]]},
  {name:'화살표',sol:[['R',[[2,1],[4,1],[3,0],[1,0]]],['L',[[6,1],[2,1],[4,3]]],['L',[[0,3],[4,3],[2,1]]],['S',[[4,3],[2,3],[3,4]]],['M',[[0,3],[2,3],[0,5]]],['Q',[[3,4],[2,5],[1,4],[2,3]]],['S',[[0,5],[2,5],[1,4]]]]},
  {name:'대문',up:1,sol:[['S',[[3,4],[3,2],[4,3]]],['L',[[3,0],[3,4],[1,2]]],['S',[[3,2],[3,0],[4,1]]],['Q',[[4,1],[5,2],[4,3],[3,2]]],['M',[[1,4],[1,2],[3,4]]],['L',[[5,2],[5,6],[3,4]]],['R',[[1,4],[1,2],[0,3],[0,5]]]]},
  {name:'쪽배',up:1,sol:[['M',[[4,3],[6,3],[4,1]]],['R',[[4,3],[6,3],[5,4],[3,4]]],['L',[[8,1],[4,1],[6,3]]],['S',[[4,3],[4,1],[3,2]]],['Q',[[3,4],[4,3],[3,2],[2,3]]],['S',[[8,1],[6,1],[7,0]]],['L',[[4,1],[0,1],[2,3]]]]},
  {name:'그릇',sol:[['L',[[4,3],[0,3],[2,1]]],['S',[[4,3],[2,3],[3,4]]],['S',[[0,3],[2,3],[1,4]]],['M',[[0,1],[0,3],[2,1]]],['L',[[2,1],[6,1],[4,3]]],['R',[[4,1],[6,1],[5,0],[3,0]]],['Q',[[1,4],[2,3],[3,4],[2,5]]]]},
  {name:'쐐기',sol:[['M',[[4,2],[4,4],[2,2]]],['R',[[4,2],[4,4],[5,3],[5,1]]],['L',[[0,2],[4,2],[2,0]]],['Q',[[4,0],[3,1],[4,2],[5,1]]],['S',[[5,3],[5,1],[6,2]]],['L',[[0,4],[4,4],[2,2]]],['S',[[4,0],[2,0],[3,1]]]]},
  {name:'깔때기',sol:[['S',[[3,3],[5,3],[4,4]]],['L',[[1,3],[5,3],[3,1]]],['M',[[1,1],[1,3],[3,1]]],['R',[[1,1],[3,1],[2,0],[0,0]]],['S',[[1,3],[3,3],[2,4]]],['L',[[2,0],[6,0],[4,2]]],['Q',[[4,4],[3,5],[2,4],[3,3]]]]},
  {name:'방패',sol:[['L',[[5,3],[1,3],[3,5]]],['R',[[2,2],[0,2],[1,3],[3,3]]],['S',[[0,2],[2,2],[1,1]]],['M',[[5,3],[5,1],[3,3]]],['Q',[[3,3],[4,2],[3,1],[2,2]]],['S',[[3,1],[5,1],[4,2]]],['L',[[4,0],[0,0],[2,2]]]]},
];
// 모양 k를 방향 o(0~7: 아래 두 비트=90° 돌리기 횟수, 4=좌우 뒤집기 — 조각과 같은 규칙)로 → {name, w, h, keys(그림자 사분 삼각형), sol:[{i 조각 번호, t, o, x, y}]} (왼쪽 위 0,0 기준)
function tgShape(k,o=0){
  const d=TG_SHAPES[k],f=([x,y])=>{let p=o&4?[-x,y]:[x,y];for(let r=0;r<(o&3);r++)p=[-p[1],p[0]];return p};
  const src=d.sol.map(([t,v])=>[t,v.map(f)]),all=src.flatMap(s=>s[1]),mx=Math.min(...all.map(p=>p[0])),my=Math.min(...all.map(p=>p[1])),seen={};
  const sol=src.map(([t,v])=>{
    const vv=v.map(([x,y])=>[x-mx,y-my]),x=Math.min(...vv.map(p=>p[0])),y=Math.min(...vv.map(p=>p[1])),want=tgKeysOf(vv).sort().join();
    const o=[0,1,2,3,4,5,6,7].find(o=>tgQ(t,o,x,y).sort().join()===want),nth=seen[t]=(seen[t]||0)+1;
    const i=TG_SET.map((u,j)=>u===t?j:-1).filter(j=>j>=0)[nth-1]; // 같은 종류는 앞 조각부터
    return{i,t,o:o==null?-1:o,x,y};
  });
  return{name:d.name,w:Math.max(...all.map(p=>p[0]))-mx,h:Math.max(...all.map(p=>p[1]))-my,keys:new Set(sol.flatMap(s=>tgQ(s.t,s.o,s.x,s.y))),sol};
}
// 그림자 칸(TG_W×TG_TOP)에 들어가는 방향들(판마다 이 중 하나로 낸다). up 모양은 똑바로 선 채 좌우 뒤집기만
const tgOrients=k=>(TG_SHAPES[k].up?[0,4]:[0,1,2,3,4,5,6,7]).filter(o=>{const S=tgShape(k,o);return S.w<=TG_W&&S.h<=TG_TOP});
// 방향 바꾸기: 90° 돌리기 / 좌우 뒤집기(뒤집은 뒤 돌린 방향은 반대가 된다)
const tgTurn=(o,flip)=>flip?((o&4)^4)|((4-(o&3))&3):(o&4)|((o+1)&3);
// 정답 판정: 일곱 조각이 모두 정수 칸에 놓이고, 서로 겹치지 않으며, 그림자를 빈틈없이 덮는다(정답 배치와 같을 필요 없음)
function tgCheck(keys,pcs){
  if(!Array.isArray(pcs)||pcs.map(p=>p.t).sort().join()!==TG_SET.slice().sort().join())return false;
  const got=new Set();
  for(const p of pcs){if(!Number.isInteger(p.x)||!Number.isInteger(p.y)||!(p.o>=0&&p.o<8))return false;
    for(const k of tgQ(p.t,p.o,p.x,p.y)){if(!keys.has(k)||got.has(k))return false;got.add(k)}}
  return got.size===keys.size;
}
// 판 하나: 모양을 고르고, 판에 들어가는 방향 중 하나로(ctx.R만 씀 — 같은 시드면 같은 문제)
const tgNew=R=>{const k=Math.floor(R()*TG_SHAPES.length),os=tgOrients(k);return tgShape(k,os[Math.floor(R()*os.length)])};
// 끝난 뒤 복기(글자 줄): 성공은 넓이 검산, 실패는 정답 배치 그림. 칸마다 3글자: 한 조각이면 AAA, 대각선으로 나뉘면 A\B(왼아래 A·오른위 B) 또는 A/B(왼위 A·오른아래 B)
const TG_AB='ABCDEFG',TG_CN=['금빛','빨간','파란','초록','보라','주황','청록']; // 조각 색 이름(아래 COL과 같은 순서 — COL을 바꾸면 함께)
function tgReview(S,pcs,ok){const A=p=>tgQ(p.t,p.o,p.x,p.y).length/4;
  if(ok){const all=pcs.flatMap(p=>tgQ(p.t,p.o,p.x,p.y)),u=new Set(all).size;return[`그림자 ${S.keys.size/4}칸 = 조각 ${pcs.map(A).join('+')} · 겹침 ${(all.length-u)/4}칸 ✓`]}
  const own=new Map();for(const s of S.sol)for(const q of tgQ(s.t,s.o,s.x,s.y))own.set(q,TG_AB[s.i]);
  const out=['정답 배치 · 글자 = 조각, / \\ 는 칸을 대각선으로 나눈 곳'];
  const nm=i=>`${TG_AB[i]} ${TG_CN[i]} ${TG_NAME[TG_SET[i]]}`;out.push([0,1,2].map(nm).join(' · '),[3,4].map(nm).join(' · '),[5,6].map(nm).join(' · '));
  for(let y=0;y<S.h;y++){let l='';for(let x=0;x<S.w;x++){const[a,b,c,d]=[0,1,2,3].map(q=>own.get(tgKey(x,y,q))||' ');
      l+=a===b&&b===c&&c===d?a+a+a:a===b&&c===d?d+'\\'+a:a===d&&b===c?a+'/'+b:'???'}
    out.push(l.trimEnd())}
  return out}
const TG_ODDS=.6; // 봇이 풀 확률
const EXPORT={tgNew,tgReview,TG_AB,tgTurn,TG_T,TG_W,TG_H,TG_TOP,TG_TY,TG_SET,TG_SHAPES,TG_ODDS,tgPoly,tgQ,tgBox,tgShape,tgOrients,tgCheck};
// CORE END

const mmss=s=>`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
const COL=['#c9a45c','#c0605a','#5b8fc7','#5bbf8a','#a77bdb','#e0874a','#4cb5c2'];
// 조각 상자: 처음 놓이는 자리(판 아래쪽, 그림자 칸 밖)
const HOME=[[0,0,6.6],[0,4.6,6.6],[0,0,8.9],[0,2.4,8.9],[0,4.8,8.9],[0,4.8,10],[0,7,10]];
const pts=(v,x,y)=>v.map(([a,b])=>`${a+x},${b+y}`).join(' ');
const solSvg=(S,fill,vb)=>`<svg viewBox="${vb||`-.2 -.2 ${S.w+.4} ${S.h+.4}`}" aria-hidden="true">${S.sol.map(s=>`<polygon points="${pts(tgPoly(s.t,s.o),s.x,s.y)}" fill="${fill||COL[s.i]}" stroke="${fill||'#0b0b0f'}" stroke-width="${fill?.05:.06}" stroke-linejoin="round"/>`).join('')}</svg>`;

LS.register({
  id:'tangram',title:'칠교 실루엣',cat:'puzzle',players:1,range:[1,1],limit:TG_T,
  sim(R,players){const id=players&&players[0]?players[0].id:'me',solved=R()<TG_ODDS;return{order:[id],solved,score:{[id]:solved?Math.floor(TG_T*(.2+.6*R())):0}}},
  desc:'일곱 조각으로 그림자 모양 채우기.',
  goal:"그림자 모양을 빈틈없이 채우기",core:["칠교 조각 일곱 개를 모두 써요.","끌어서 옮기고, 눌러서 돌리기·뒤집기를 해요.","조각끼리 겹치면 안 돼요."],
  rules:`<ol><li>칠교 조각 일곱 개로 위쪽 <b>그림자 모양</b>을 빈틈없이 채워요.</li>
<li>조각을 끌어 옮기면 칸에 맞춰 붙어요.</li>
<li>조각을 누르면 골라지고, <b>돌리기</b>(90°)·<b>뒤집기</b> 단추로 방향을 바꿔요.</li>
<li>조각끼리 겹치면 안 되고, 일곱 조각을 모두 써야 해요.</li>
<li>제한 시간 <b>4분</b>, 힌트 <b>1번</b>(조각 하나를 제자리에 놓아 줌).</li></ol>`,
  intro:{kick:'PUZZLE 05',slides:[
    {art:`<div class="tcard"><div class="kick">PUZZLE 05</div><div class="tt serif">칠교 실루엣</div><div class="ts">RETRY ROOM · 혼자 도전</div><div class="ln2"></div></div>`,
     line:'재도전 방의 퍼즐, 칠교 실루엣을 소개하겠습니다.'},
    {art:`<div class="tangram-demo">${solSvg(tgShape(0))}</div>`,
     line:'정사각형 하나를 일곱 조각으로 나눈 칠교판입니다.',memo:'큰 삼각형 2, 중간 삼각형 1, 작은 삼각형 2, 정사각형 1, 평행사변형 1.'},
    {art:`<div class="tangram-demo tangram-wide">${solSvg(tgShape(7),'#34343e')}</div>`,
     line:'그림자 모양을 일곱 조각으로 빈틈없이 채우십시오.',memo:'조각끼리 겹치면 안 됩니다. 일곱 조각을 모두 씁니다.'},
    {art:`<div class="tlw"><div class="tangram-demo tangram-sm">${solSvg(tgShape(7))}</div><div class="tl"><span>↻ 돌리기</span><span>⇋ 뒤집기</span></div></div>`,
     line:'조각을 끌어 옮기면 칸에 맞춰 붙습니다. 방향은 돌리기와 뒤집기 단추로 바꿉니다.',memo:'조각을 한 번 누르면 골라집니다. 돌리기는 한 번에 90도입니다.'},
    {art:`<div class="tlw"><div class="tl"><span>4:00</span>·<span>힌트 1번</span></div><div class="tlb">시간 안에 그림자를 채우면 재도전 성공</div></div>`,
     line:'그럼, 게임을 시작하겠습니다.',memo:'힌트는 조각 하나를 제자리에 놓아 줍니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.tangram-demo{width:min(170px,46vw)}.tangram-demo svg{display:block;width:100%}.tangram-demo.tangram-wide{width:min(230px,62vw)}.tangram-demo.tangram-sm{width:min(150px,40vw)}
.tangram-fd{display:block;width:min(100%,calc((100svh - 230px) * ${TG_W/TG_H}));margin:2px auto 0;touch-action:none;border:1px solid var(--line);border-radius:12px;background:#101015}
.tangram-fd polygon[data-i]{cursor:grab}
.tangram-fd.tangram-ok{border-color:var(--grn);box-shadow:0 0 0 2px rgba(91,191,138,.3),0 0 24px rgba(91,191,138,.25)}
.tangram-fd.tangram-hot{animation:tangram-hot 1s infinite}
@keyframes tangram-hot{50%{border-color:var(--red);box-shadow:0 0 0 2px var(--red),0 0 18px rgba(224,87,77,.45)}}
.tangram-msg{font-size:13px;line-height:1.45;color:var(--gold2);text-align:center;min-height:38px;margin-top:6px;display:flex;align-items:center;justify-content:center;gap:6px}
.tangram-msg b{flex:none;font-size:11px;font-weight:900;color:#1a140a;background:var(--gold);border-radius:4px;padding:0 5px;line-height:17px}`,
  async play(ctx){
    const S=tgNew(ctx.R),ox=Math.floor((TG_W-S.w)/2),oy=Math.floor((TG_TOP-S.h)/2);
    let pc=TG_SET.map((t,i)=>({t,o:HOME[i][0],x:HOME[i][1],y:HOME[i][2]})),zs=[0,1,2,3,4,5,6],sel=-1,drag=null,fin=false,hintUsed=false,win=null,hot=false;
    const grid=[];for(let y=0;y<=TG_TOP;y++)for(let x=0;x<=TG_W;x++)grid.push(`<circle cx="${x}" cy="${y}" r=".045" fill="rgba(236,210,154,.22)"/>`);
    ctx.body.innerHTML=`<svg class="tangram-fd" viewBox="-.15 -.15 ${TG_W+.3} ${TG_H+.3}" role="group" aria-label="칠교 판"><g>${S.sol.map(s=>`<polygon points="${pts(tgPoly(s.t,s.o),s.x+ox,s.y+oy)}" fill="#2f2f39" stroke="#2f2f39" stroke-width=".05" stroke-linejoin="round"/>`).join('')}${grid.join('')}<path d="M.2 ${TG_TOP+.3}H${TG_W-.2}" stroke="rgba(201,164,92,.25)" stroke-width=".03" stroke-dasharray=".15 .15"/></g><g class="tangram-pcs"></g></svg><div class="tangram-msg"></div>`;
    const fd=ctx.body.querySelector('.tangram-fd'),g=fd.querySelector('.tangram-pcs'),msg=ctx.body.querySelector('.tangram-msg');
    const say=t=>{msg.innerHTML=`<b>딜러</b><span>${esc(t)}</span>`};
    const rel=p=>({t:p.t,o:p.o,x:p.x-ox,y:p.y-oy});
    const draw=()=>{g.innerHTML=zs.map(i=>{const p=pc[i];return`<polygon data-i="${i}" points="${pts(tgPoly(p.t,p.o),p.x,p.y)}" fill="${COL[i]}" fill-opacity=".92" stroke="${i===sel?'#fff4d6':'#0b0b0f'}" stroke-width="${i===sel?.09:.05}" stroke-linejoin="round" role="button" aria-label="${TG_NAME[p.t]}"/>`}).join('');
      for(const b of ctx.bar.querySelectorAll('[data-rot]'))b.disabled=sel<0||fin};
    const fill=()=>{const got=new Set();for(const p of pc)if(Number.isInteger(p.x)&&Number.isInteger(p.y))for(const q of tgQ(p.t,p.o,p.x-ox,p.y-oy))if(S.keys.has(q))got.add(q);return Math.round(100*got.size/S.keys.size)};
    const check=()=>{draw();if(fin)return;if(tgCheck(S.keys,pc.map(rel))){win&&win(true);return}say(`${S.name} · 그림자 ${fill()}% 채움`)};
    const clamp=p=>{const[w,h]=tgBox(p.t,p.o);p.x=Math.max(0,Math.min(TG_W-w,p.x));p.y=Math.max(0,Math.min(TG_H-h,p.y))};
    const snap=p=>{p.x=Math.round(p.x);p.y=Math.round(p.y);clamp(p)};
    const top=i=>{zs=zs.filter(j=>j!==i).concat(i)};
    const at=e=>{const m=fd.getScreenCTM();return m?new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse()):{x:0,y:0}};
    fd.addEventListener('pointerdown',e=>{if(fin)return;const el=e.target.closest('polygon[data-i]');if(!el)return;e.preventDefault();
      const i=+el.dataset.i,q=at(e);sel=i;top(i);drag={i,dx:q.x-pc[i].x,dy:q.y-pc[i].y,moved:false};try{fd.setPointerCapture(e.pointerId)}catch(_){}draw()});
    fd.addEventListener('pointermove',e=>{if(!drag)return;const q=at(e),p=pc[drag.i];p.x=q.x-drag.dx;p.y=q.y-drag.dy;clamp(p);drag.moved=true;draw()});
    const up=()=>{if(!drag)return;const d=drag;drag=null;if(d.moved)snap(pc[d.i]);check()};
    fd.addEventListener('pointerup',up);fd.addEventListener('pointercancel',up);
    // 돌리기(90°)·뒤집기: 조각 가운데를 지키며 방향만 바꾼다
    const turn=flip=>{if(sel<0||fin)return;const p=pc[sel],[w,h]=tgBox(p.t,p.o),cx=p.x+w/2,cy=p.y+h/2;
      p.o=tgTurn(p.o,flip);const[w2,h2]=tgBox(p.t,p.o);p.x=Math.round(cx-w2/2);p.y=Math.round(cy-h2/2);clamp(p);check()};
    const hint=()=>{ // 아직 맞지 않은 정답 자리 하나(큰 조각부터)에 같은 종류 조각을 놓는다
      if(hintUsed)return;hintUsed=true;
      const key=(t,o,x,y)=>tgQ(t,o,x,y).sort().join(),done=new Set(),free=[];
      for(const s of S.sol){const want=key(s.t,s.o,s.x,s.y),i=pc.findIndex((p,i)=>!done.has(i)&&p.t===s.t&&Number.isInteger(p.x)&&Number.isInteger(p.y)&&key(p.t,p.o,p.x-ox,p.y-oy)===want);if(i>=0)done.add(i);else free.push(s)}
      const s=free.sort((a,b)=>tgQ(b.t,0,0,0).length-tgQ(a.t,0,0,0).length)[0];if(!s)return;
      const i=pc.findIndex((p,i)=>!done.has(i)&&p.t===s.t);pc[i]={t:s.t,o:s.o,x:s.x+ox,y:s.y+oy};top(i);sel=-1;
      const hk=new Set(tgQ(s.t,s.o,s.x,s.y));
      pc.forEach((p,j)=>{if(j!==i&&Number.isInteger(p.x)&&Number.isInteger(p.y)&&tgQ(p.t,p.o,p.x-ox,p.y-oy).some(q=>hk.has(q)))pc[j]={t:p.t,o:HOME[j][0],x:HOME[j][1],y:HOME[j][2]}});
      check();if(!fin)say(`${TG_NAME[s.t]}을 제자리에 놓아 드렸습니다.`);
    };
    draw();say(`'${S.name}' 그림자입니다. 조각을 끌어 그림자 위에 놓으십시오.`);
    ctx.card({kick:'PUZZLE 05',big:'칠교 실루엣',sm:`그림자: ${S.name} · 제한 시간 4분`});
    await ctx.wait(1900);
    const t0=ctx.now(),left=()=>Math.max(0,Math.ceil(TG_T*(ctx.players[0].tm||1)-(ctx.now()-t0)/1000)); // tm: 일곱 밤 재도전 방은 짧게(12-20)
    ctx.bar.innerHTML='<button class="btn" data-rot="0">↻ 돌리기</button><button class="btn" data-rot="1">⇋ 뒤집기</button><button class="btn ghost">힌트 1번</button>';
    const [bRot,bFlip,bHint]=ctx.bar.querySelectorAll('button');
    bRot.onclick=()=>turn(false);bFlip.onclick=()=>turn(true);bHint.onclick=()=>{hint();bHint.disabled=true};
    draw(); // 첫 안내('조각을 끌어…')가 첫 조작 전까지 남게, 채움 % 글로 덮지 않음
    const solved=await ctx.input(res=>{
      win=res;
      (async()=>{while(!fin){ctx.pill(mmss(left()));if(left()<=10&&!hot){hot=true;fd.classList.add('tangram-hot');say('10초 남았습니다.')}if(!left()){res(false);return}await ctx.wait(250)}})(); // 마지막 10초는 판이 빨갛게 깜빡임
      if(ctx.auto)(async()=>{ // 자동 시험: 조각을 하나씩 정답 자리로 옮긴다
        for(const s of S.sol){const p=pc[s.i],x0=p.x,y0=p.y,x1=s.x+ox,y1=s.y+oy;sel=s.i;top(s.i);p.o=s.o;
          for(let f=1;f<=5;f++){p.x=f<5?x0+(x1-x0)*f/5:x1;p.y=f<5?y0+(y1-y0)*f/5:y1;check();await ctx.wait(300)}}
      })();
    });
    fin=true;const s=left(),pct=solved?100:fill(),pcs=pc.map(rel);ctx.bar.innerHTML='';sel=-1;
    fd.classList.remove('tangram-hot');ctx.flash(solved?'성공':'실패',solved?'good':'bad',solved?`${mmss(s)} 남기고 풀었습니다`:'시간이 다 됐습니다');
    if(solved){fd.classList.add('tangram-ok');draw();say(`완성입니다. ${mmss(s)} 남기고 풀었습니다.`);await ctx.wait(1500)}
    else{pc=pc.map((p,j)=>{const t=S.sol.find(x=>x.i===j);return{t:p.t,o:t.o,x:t.x+ox,y:t.y+oy}});draw();say('시간이 다 됐습니다. 정답은 이렇습니다.');
      if(ctx.auto)await ctx.wait(800);else await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()});}
    ctx.done({order:['me'],solved,score:{me:solved?s:0},unit:'초',note:'시간 안에 그림자를 채우지 못했습니다.',
      mine:[['남은 시간',solved?mmss(s):'0:00'],['그림자',S.name],['채운 비율',pct+'%'],['힌트',hintUsed?'씀':'안 씀']],review:tgReview(S,pcs,solved)});
  }
});
})();

;// ── games/liar.js
(()=>{
// CORE START — 거짓말쟁이 찾기 규칙(화면과 상관없음). sim/liar.test.js가 이 구간을 읽는다
// 고전 논리 퍼즐(정직한 사람은 참말만, 거짓말쟁이는 거짓말만). 판마다 사람·말을 새로 만들고, 답이 하나뿐인지 모든 경우를 세어 확인한다
const LR_T=240,LR_LIFE=3,LR_ODDS=.6; // 세 단계 합쳐 4분, 세 번 틀리면 실패(시간 벌점만 두면 마구 찍기가 65% 통함 — 시험 7), 봇이 풀 확률
// 단계: n명 중 거짓말쟁이 k명(L) / n명 중 범인 1명, 범인만 거짓말(K). need=적어도 몇 사람의 말을 합쳐야 풀리는가
const LR_ST=[{n:4,k:1,kind:'L',need:2},{n:5,k:1,kind:'K',need:3},{n:5,k:2,kind:'L',need:3}];
const LR_NAMES=['민준','서연','도윤','하은','지호','수아','현우','지유','태오','나연','예준','채원','시우','다인'];
// 말 종류: L a는 거짓말쟁이 · H a는 정직 · X a·b 중 딱 한 명 거짓 · B a·b 둘 다 정직 · A a·b 중 적어도 한 명 거짓 · C a·b 둘 다 거짓
//          K 범인은 a · N a는 범인 아님 · O 범인은 a 아니면 b
const LR_TY={L:['L','H','X','B','A'],L2:['L','H','X','B','A','C'],K:['K','N','O','L','H']};
const LR_TWO='XBACO';
function lrTrue(x,W){const a=W[x.a],b=x.b>=0?W[x.b]:false;
  switch(x.t){case'L':case'K':return a;case'H':case'N':return!a;case'X':return a!==b;case'B':return!a&&!b;case'A':case'O':return a||b;case'C':return a&&b}
  throw new Error('모르는 말 '+x.t)}
// 가능한 모든 경우(누가 거짓말쟁이인가). K 단계는 범인 = 유일한 거짓말쟁이
function lrWorlds(st){const out=[],n=st.n;
  for(let m=0;m<1<<n;m++){let c=0;for(let i=0;i<n;i++)if(m>>i&1)c++;if(c===st.k)out.push(Array.from({length:n},(x,i)=>!!(m>>i&1)))}
  return out}
// 고른 사람들(mask)의 말만 보고 맞는 경우 수
function lrCount(P,mask=(1<<P.n)-1){let c=0;
  for(const W of lrWorlds(P))if(P.says.every((x,s)=>!(mask>>s&1)||lrTrue(x,W)===!W[s]))c++;
  return c}
// 답이 하나로 정해지려면 적어도 몇 사람의 말이 필요한가
function lrNeed(P){let best=P.n+1;for(let m=0;m<1<<P.n;m++){let c=0;for(let i=0;i<P.n;i++)if(m>>i&1)c++;if(c<best&&lrCount(P,m)===1)best=c}return best}
function lrStage(R,st){
  const n=st.n,types=st.kind==='K'?LR_TY.K:st.k===2?LR_TY.L2:LR_TY.L;
  for(let t=0;t<3000;t++){
    const lie=shuffle([...Array(n).keys()],R).slice(0,st.k),W=Array.from({length:n},(x,i)=>lie.includes(i)),says=[];
    for(let s=0;s<n;s++){let ok=null;
      for(let u=0;u<40&&!ok;u++){const ty=types[Math.floor(R()*types.length)],o=shuffle([...Array(n).keys()].filter(i=>i!==s),R),x={t:ty,a:o[0],b:LR_TWO.includes(ty)?o[1]:-1};
        if(lrTrue(x,W)===!W[s])ok=x}
      if(!ok)break;says.push(ok)}
    if(says.length<n)continue;
    const P={...st,W,says};
    if(lrCount(P)!==1||lrNeed(P)<st.need)continue;
    if(new Set(says.map(x=>x.t)).size<2)continue; // 같은 꼴의 말만 나오지 않게
    if(says.filter((x,s)=>!W[s]&&x.t==='L'||!W[s]&&x.t==='K').length>1)continue; // 정직한 사람이 범인·거짓말쟁이를 곧장 가리키는 말은 하나까지
    return P}
  throw new Error('문제를 만들지 못함')}
function lrNew(R){const names=shuffle(LR_NAMES.slice(),R);let k=0;
  return{st:LR_ST.map(st=>{const P=lrStage(R,st);P.names=names.slice(k,k+st.n);k+=st.n;return P}),k:0,miss:0,hint:null}}
// 답: 고른 사람 번호들이 거짓말쟁이(범인)와 정확히 같은가
function lrCheck(P,picks){if(!Array.isArray(picks)||picks.length!==P.k||new Set(picks).size!==P.k||!picks.every(i=>Number.isInteger(i)&&i>=0&&i<P.n))return false;return picks.every(i=>P.W[i])}
// 힌트: 아직 모르는 정직한 사람 하나
function lrHint(P,R){const c=P.W.map((w,i)=>w?-1:i).filter(i=>i>=0);return c[Math.floor(R()*c.length)]}
// 말 문장(해요체). nm=그 단계 이름표
function lrText(x,nm){const A=nm[x.a],B=x.b>=0?nm[x.b]:'';
  switch(x.t){case'L':return`${jo(A,'은','는')} 거짓말을 하고 있어요.`;case'H':return`${A}의 말은 사실이에요.`;
    case'X':return`${jo(A,'과','와')} ${B} 중 딱 한 명만 거짓말쟁이예요.`;case'B':return`${jo(A,'과','와')} ${jo(B,'은','는')} 둘 다 정직해요.`;
    case'A':return`${jo(A,'과','와')} ${B} 중 적어도 한 명은 거짓말쟁이예요.`;case'C':return`${jo(A,'과','와')} ${jo(B,'은','는')} 둘 다 거짓말쟁이예요.`;
    case'K':return`범인은 ${jo(A,'이에요','예요')}.`;case'N':return`${jo(A,'은','는')} 범인이 아니에요.`;case'O':return`범인은 ${A} 아니면 ${jo(B,'이에요','예요')}.`}
  throw new Error('모르는 말 '+x.t)}
// 끝난 뒤 복기(글자 줄): 푼 단계는 답 한 줄, 못 푼 단계는 답 + 왜(누구 말이 거짓인지, 다른 답이면 어긋나는 말). 못 가 본 단계는 숨긴다
function lrReview(S){const out=[],wrap=(head,items)=>{out.push(head);let l='    ';for(const x of items){if(l.trim()&&(l+x).length>34){out.push(l.replace(/,\s*$/,''));l='    '}l+=x+', '}out.push(l.replace(/,\s*$/,''))}; // 한글은 폭이 넓어 폰에서 한 줄에 들게 짧게
  S.st.forEach((P,k)=>{if(k>S.k)return;const nm=W=>W.map((w,i)=>w?P.names[i]:'').filter(Boolean).join('·'),who=P.kind==='K'?'범인':'거짓말쟁이',ans=nm(P.W);
    if(k<S.k){out.push(`${k+1}단계 ✓ ${who} ${ans}`);return}
    out.push(`${k+1}단계 정답: ${who} ${ans}`,`  ${ans}의 말만 거짓이고, 나머지 ${P.n-P.k}명의 말은 모두 참입니다.`);
    // 다른 답마다 맞지 않게 되는 첫 말(그 사람이 정직하면 참, 거짓말쟁이면 거짓이어야 함)
    const alt=lrWorlds(P).filter(W=>W.some((w,i)=>w!==P.W[i])).map(W=>`${nm(W)}→${P.names[P.says.findIndex((x,s)=>lrTrue(x,W)!==!W[s])]}`);
    wrap('  다른 답이면 안 맞는 말(후보→누구 말):',alt)});
  return out}
const lrSim=R=>({solved:R()<LR_ODDS});
const EXPORT={lrReview,lrText,LR_T,LR_LIFE,LR_ODDS,LR_ST,LR_NAMES,LR_TY,lrTrue,lrWorlds,lrCount,lrNeed,lrStage,lrNew,lrCheck,lrHint,lrSim};
// CORE END

const mmss=t=>`${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`;
const LR_C=['#7fb3d5','#e0a96d','#9ccc8a','#c39bd3','#e08a8a'];
const lrHead=P=>P.kind==='K'?`${P.n}명 중 범인 1명`:`${P.n}명 중 거짓말쟁이 ${P.k}명`; // 범인만 거짓말한다는 건 딜러가 말함(320 폭)
// 소개용 카드
const lrDemo=(nm,c,t,tag,cls='')=>`<div class="liar-p ${cls}">${mono({name:nm,c})}<span class="liar-tx"><b>${nm}</b><q>${t}</q></span>${tag?`<em class="liar-tag">${tag}</em>`:''}</div>`;

LS.register({
  id:'liar',title:'거짓말쟁이 찾기',cat:'puzzle',players:1,range:[1,1],limit:LR_T,
  sim:lrSim,
  desc:'정직한 사람은 참말만, 거짓말쟁이는 거짓말만. 엇갈린 말 속에서 거짓말쟁이를 찾는 논리 퍼즐. 세 번 틀리면 실패.',
  goal:"거짓말쟁이 찾기(세 단계)",core:["정직한 사람은 참말만, 거짓말쟁이는 거짓말만 해요.","말이 서로 맞는지 따져서 거짓말쟁이를 골라 답해요.","세 번 틀리면 실패예요."],
  rules:`<ol><li>정직한 사람은 <b>참말만</b>, 거짓말쟁이는 <b>거짓말만</b> 해요.</li>
<li>모두의 말을 따져 보고 거짓말쟁이를 눌러 고른 뒤 <b>답하기</b>. 다시 누르면 빠져요.</li>
<li>1단계 4명 중 1명 → 2단계 5명 중 범인 1명(범인만 거짓말) → 3단계 5명 중 2명.</li>
<li>답은 늘 하나뿐이에요. <b>세 번 틀리면</b> 실패예요.</li>
<li>세 단계를 <b>4분</b> 안에 풀면 성공. 힌트는 한 번(정직한 사람 하나를 알려 줘요).</li></ol>`,
  intro:{kick:'PUZZLE 06',slides:[
    {art:`<div class="tcard"><div class="kick">PUZZLE 06</div><div class="tt serif">거짓말쟁이 찾기</div><div class="ts">RETRY ROOM · 혼자 풀기</div><div class="ln2"></div></div>`,line:'재도전 방입니다. 이번 퍼즐은 거짓말쟁이 찾기입니다.'},
    {art:`<div class="liar-demo">${lrDemo('민준',LR_C[0],'서연의 말은 사실이에요.','정직','liar-ok')}${lrDemo('서연',LR_C[1],'도윤은 거짓말을 하고 있어요.','정직','liar-ok')}</div>`,line:'정직한 사람은 참말만, 거짓말쟁이는 거짓말만 합니다.',memo:'말 하나하나가 참인지 거짓인지가 단서입니다.'},
    {art:`<div class="liar-demo">${lrDemo('도윤',LR_C[2],'민준과 서연은 둘 다 거짓말쟁이예요.','거짓','liar-on')}</div>`,line:'누군가를 거짓말쟁이라고 가정해 보고, 모두의 말이 맞아떨어지는지 따져 보십시오.',memo:'거짓말쟁이가 한 명뿐이라면 도윤의 말은 참일 수 없습니다. 그러니 도윤이 거짓말쟁이입니다.'},
    {art:`<div class="tlw"><div class="tl"><span>1단계 4명 중 1명</span>›<span>2단계 범인 1명</span>›<span>3단계 5명 중 2명</span></div><div class="tlb">제한 4분 · 세 번 틀리면 실패 · 힌트 1회</div></div>`,line:'세 단계를 4분 안에 모두 맞히면 재도전 성공입니다.',memo:'2단계에서는 범인 혼자만 거짓말을 합니다. 세 번 틀리면 실패입니다.'},
    {art:`<div class="liar-demo">${lrDemo('하은',LR_C[3],'범인은 지호 아니면 수아예요.','')}${lrDemo('지호',LR_C[4],'범인은 하은이에요.','범인','liar-on')}</div>`,line:'거짓말쟁이라고 생각하는 사람을 누르고, 답하기를 누르십시오.',memo:'힌트를 누르면 정직한 사람 하나를 알려 드립니다.'},
    {art:`<div class="tcard"><div class="kick">PUZZLE 06</div><div class="tt serif">답은 하나</div><div class="ts">정직 · 거짓 · 범인</div><div class="ln2"></div></div>`,line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`
.liar-demo{display:flex;flex-direction:column;gap:7px;width:min(300px,100%)}
.liar-st{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin:4px 2px 8px}
.liar-lv{font-size:12.5px;color:var(--mu);font-weight:700;white-space:nowrap}
.liar-tg{min-width:0;font-size:13px;color:var(--gold2);font-weight:800;text-align:right}
.liar-list{display:flex;flex-direction:column;gap:6px}
.liar-p{display:flex;align-items:center;gap:9px;width:100%;min-height:52px;padding:6px 10px;border-radius:12px;border:1px solid rgba(255,255,255,.09);background:#15151a;color:var(--tx,#ece6d8);text-align:left;font:inherit;position:relative;transition:border-color .2s,background .2s}
.liar-p .mono{flex:none;width:30px;height:30px;font-size:14px}
.liar-tx{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;line-height:1.3}
.liar-tx b{font-size:12.5px;color:var(--gold2)}
.liar-tx q{font-size:13.5px;quotes:'“' '”';word-break:keep-all;overflow-wrap:anywhere}
.liar-tag{flex:none;font-style:normal;font-size:11.5px;font-weight:900;padding:3px 7px;border-radius:6px;border:1.5px solid;transform:rotate(-6deg)}
.liar-p.liar-on{border-color:var(--red);background:linear-gradient(90deg,rgba(224,87,77,.16),#15151a 70%)}
.liar-p.liar-on .liar-tag{color:var(--red);border-color:var(--red);animation:liar-stamp .25s}
.liar-p.liar-ok{border-color:rgba(120,200,140,.5)}
.liar-p.liar-ok .liar-tag{color:var(--grn);border-color:var(--grn)}
.liar-list.liar-clear .liar-p.liar-on{border-color:var(--grn);background:linear-gradient(90deg,rgba(120,200,140,.16),#15151a 70%)}
.liar-list.liar-hot{border-radius:12px;animation:liar-hot 1s infinite}
.liar-talk{margin-top:10px}.liar-talk .talk{height:auto;min-height:52px;justify-content:center}.liar-talk .ln:not(:last-child){display:none}
@keyframes liar-stamp{0%{transform:rotate(-6deg) scale(1.25);opacity:0}100%{transform:rotate(-6deg);opacity:1}}
@keyframes liar-hot{50%{box-shadow:0 0 0 2px var(--red),0 0 18px rgba(224,87,77,.45)}}`,
  async play(ctx){
    const S=lrNew(ctx.R),N=S.st.length;let left=Math.round(LR_T*(ctx.players[0].tm||1)),hints=1,lock=true,over=false,fin=null,pick=[],ok1=[];
    ctx.body.innerHTML=`<div class="liar-st"><span class="liar-lv"></span><span class="liar-tg"></span></div><div class="liar-list"></div><div class="liar-talk"></div>`;
    const q=s=>ctx.body.querySelector(s),list=q('.liar-list');
    q('.liar-talk').appendChild(ctx.talk);
    const P=()=>S.st[Math.min(S.k,N-1)],word=()=>P().kind==='K'?'범인':'거짓';
    const tick=()=>ctx.pill(`${mmss(Math.max(0,left))} · ${'♥'.repeat(LR_LIFE-S.miss)}`); // 단계는 본문 윗줄에(제목이 두 줄로 꺾이지 않게)
    const draw=()=>{const p=P();
      q('.liar-lv').textContent=`${S.k+1}단계`;q('.liar-tg').textContent=lrHead(p);
      list.innerHTML=p.says.map((x,i)=>{const on=pick.includes(i),ok=ok1.includes(i),nm=p.names[i];
        return`<button class="liar-p${on?' liar-on':ok?' liar-ok':''}" data-i="${i}" aria-pressed="${on}" aria-label="${esc(nm)}: ${esc(lrText(x,p.names))}${on?' ('+word()+'로 고름)':''}">${mono({name:nm,c:LR_C[i%LR_C.length]})}<span class="liar-tx"><b>${esc(nm)}</b><q>${esc(lrText(x,p.names))}</q></span>${on?`<em class="liar-tag">${word()}</em>`:ok?'<em class="liar-tag">정직</em>':''}</button>`}).join('');
      const sb=ctx.bar.querySelector('[data-a="go"]'),hb=ctx.bar.querySelector('[data-a="hint"]');
      if(sb){sb.disabled=lock||pick.length!==p.k;sb.textContent=pick.length===p.k?'답하기':`${p.k-pick.length}명 더 고르기`}
      if(hb){hb.disabled=!hints||lock;hb.textContent=hints?'힌트 1':'힌트 끝'}};
    const tap=i=>{if(lock)return;const p=P();
      if(pick.includes(i))pick=pick.filter(x=>x!==i);else{if(pick.length>=p.k)pick.shift();pick.push(i);ok1=ok1.filter(x=>x!==i)}
      draw()};
    const stageSay=()=>{const p=P();ctx.say(null,p.kind==='K'?`${S.k+1}단계입니다. 범인 한 명만 거짓말을 합니다. 범인을 찾으십시오.`:`${S.k+1}단계입니다. ${p.n}명 중 거짓말쟁이 ${p.k}명을 찾으십시오.`)};
    const submit=async()=>{const p=P();if(lock||pick.length!==p.k)return;
      if(!lrCheck(p,pick)){S.miss++;tick();const life=LR_LIFE-S.miss;pick=[];
        if(!life){over=true;lock=true;draw();fin(false);return}
        ctx.flash('오답','bad',`남은 기회 ${life}번`);ctx.say(null,`틀렸습니다. 남은 기회는 ${life}번입니다. 다시 따져 보십시오.`);draw();return}
      lock=true;draw();list.classList.add('liar-clear');
      const names=pick.map(i=>p.names[i]).join(', ');
      ctx.flash(S.k+1<N?'정답':'성공','good',S.k+1<N?`${names} — ${word()}`:`${mmss(left)} 남기고 풀었습니다`);
      ctx.say(null,`정답입니다. ${p.kind==='K'?'범인은':'거짓말쟁이는'} ${names}입니다.`);
      if(S.k+1>=N)over=true; // 마지막 정답이면 축하 중에 시계가 0이 돼 실패로 바뀌지 않게 먼저 멈춤(12-18 점검 4번)
      await ctx.wait(1700);list.classList.remove('liar-clear');
      S.k++;pick=[];ok1=[];
      if(S.k<N){lock=false;tick();draw();stageSay()}else{over=true;fin(true)}};
    const useHint=()=>{if(lock||!hints)return;const p=P(),c=p.W.map((w,i)=>w||ok1.includes(i)?-1:i).filter(i=>i>=0);if(!c.length)return;
      hints=0;const i=c[Math.floor(ctx.R()*c.length)];ok1.push(i);pick=pick.filter(x=>x!==i);draw();
      ctx.say(null,`힌트입니다. ${jo(p.names[i],'은','는')} 정직합니다. 그 말은 사실입니다.`)};
    list.onclick=e=>{const t=e.target.closest('button[data-i]');if(t)tap(+t.dataset.i)};
    ctx.bar.innerHTML='<button class="btn ghost" data-a="hint">힌트 1</button><button class="btn" data-a="go" disabled>답하기</button>';
    ctx.bar.children[0].onclick=useHint;ctx.bar.children[1].onclick=submit;
    draw();tick();
    ctx.card({kick:'PUZZLE 06',big:'거짓말쟁이 찾기',sm:'세 단계 · 제한 4분'});
    await ctx.wait(1900);
    lock=false;draw();stageSay();
    const ok=await new Promise(res=>{fin=res;
      (async()=>{while(!over){await ctx.clock(1000);if(over)return;left--;tick();
        if(left===10){list.classList.add('liar-hot');ctx.say(null,'10초 남았습니다.')}
        if(left<=0){over=true;lock=true;draw();res(false)}}})();
      if(ctx.auto)(async()=>{ // 자동 시험: 1단계는 정직한 사람을 골라 한 번 틀린 뒤 맞히고, 2단계는 힌트를 쓰고 맞힌다
        const step=()=>ctx.wait(300),ans=()=>P().W.map((w,i)=>w?i:-1).filter(i=>i>=0);
        await step();tap(P().W.indexOf(false));await step();await submit();
        for(let k=0;k<N&&!over;k++){while(lock&&!over)await ctx.wait(200);if(over)break;
          if(S.k===1&&hints){await step();useHint()}
          for(const i of ans()){await step();if(!pick.includes(i))tap(i)}
          await step();await submit()}
      })();
    });
    ctx.bar.innerHTML='';list.classList.remove('liar-hot');
    const why=S.miss>=LR_LIFE?'세 번 틀렸습니다':'시간이 다 됐습니다';
    if(!ok)ctx.flash('실패','bad',why);
    ctx.say(null,ok?'세 단계를 모두 풀었습니다. 재도전 성공입니다.':why+'.');
    await ctx.wait(1300);
    ctx.done({order:['me'],solved:ok,score:{me:ok?Math.max(0,left):0},unit:'초',
      mine:[['푼 단계',`${Math.min(S.k,N)}/${N}`],['남은 시간',`${ok?Math.max(0,left):0}초`],['틀린 답',`${S.miss}번`],['힌트',hints?'안 씀':'1회']],review:lrReview(S),
      note:ok?'':S.k?`${Math.min(S.k,N)}단계까지 풀었습니다. 다음엔 풀 수 있습니다.`:why+'. 다음엔 풀 수 있습니다.'});
  }
});
})();

;// ── games/scale.js
(()=>{
// CORE START — 가짜 칩 저울 규칙(화면과 상관없음). sim/scale.test.js가 이 구간을 읽는다
// 고전 '가짜 동전' 퍼즐을 판마다 조건을 바꿔 낸다(12-07 '외운 풀이 하나로 다 풀림' → 조건 종류 21가지)
const SC_T=240,SC_ODDS=.55; // 두 단계 합쳐 4분, 봇이 풀 확률
// 조건 종류: one 가짜 1개·무거운지 가벼운지 모름 / ref 거기에 '진짜' 표시 칩(기준 칩) 하나 / two 가짜 2개·둘 다 무거움(또는 가벼움)을 알려 줌
// ns=[1단계 칩 수, 2단계 칩 수](기준 칩 포함). 1단계는 ref·two 중 하나, 2단계는 1단계와 다른 종류. 저울 횟수는 늘 꼭 필요한 만큼(scNeed)
const SC_KIND={one:{f:1,known:0,ref:0,ns:[[],[5,6,7,8,9,10,11,12]]},ref:{f:1,known:0,ref:1,ns:[[6],[6,7,8,9,10,11,12]]},two:{f:2,known:1,ref:0,ns:[[4],[5,6,7,8,9]]}};
const SC_FIRST=['ref','two'];
// 저울 결과: 1=왼쪽이 무거움, -1=오른쪽이 무거움, 0=평형(가짜 둘이 양쪽에 하나씩이어도 평형)
const scRes=(F,L,Rt,d)=>Math.sign(F.reduce((s,f)=>s+(L.includes(f)?1:Rt.includes(f)?-1:0),0))*d;
function scStage(R,kind,t){const K=SC_KIND[kind],n=K.ns[t][Math.floor(R()*K.ns[t].length)],fd=R()<.5?1:-1,ids=shuffle([...Array(n).keys()],R),fakes=ids.slice(0,K.f).sort((a,b)=>a-b);
  const P={kind,n,f:K.f,known:!!K.known,dir:K.known?fd:0,ref:K.ref?ids[K.f]:-1,fakes,fd,log:[]};P.w=scNeed(P);return P}
function scNew(R){const k1=SC_FIRST[Math.floor(R()*SC_FIRST.length)],rest=Object.keys(SC_KIND).filter(k=>k!==k1),k2=rest[Math.floor(R()*rest.length)];
  return{st:[scStage(R,k1,0),scStage(R,k2,1)],k:0,miss:0}}
// 저울 달기: 양쪽 같은 수(1개 이상), 겹침·범위 밖 없음, 남은 횟수 안. 잘못이면 null
function scWeigh(P,L,Rt){
  if(!Array.isArray(L)||!Array.isArray(Rt)||!L.length||L.length!==Rt.length||P.log.length>=P.w)return null;
  const all=[...L,...Rt];if(!all.every(i=>Number.isInteger(i)&&i>=0&&i<P.n)||new Set(all).size!==all.length)return null;
  const r=scRes(P.fakes,L,Rt,P.fd);P.log.push({L:L.slice(),R:Rt.slice(),r});return r}
// 가짜 2개: 지금까지 결과와 맞는 짝
function scPairs(P){const out=[];for(let a=0;a<P.n;a++)for(let b=a+1;b<P.n;b++)if(a!==P.ref&&b!==P.ref&&P.log.every(x=>scRes([a,b],x.L,x.R,P.dir)===x.r))out.push([a,b]);return out}
// 지금까지 결과와 맞는 '가짜 후보'(칩 번호, 무거울 수 있나 h, 가벼울 수 있나 l). 기준 칩은 늘 진짜
function scCands(P){const out=[];
  if(P.f===2){const s=new Set(scPairs(P).flat());for(let i=0;i<P.n;i++)if(s.has(i))out.push({i,h:P.dir>0,l:P.dir<0});return out}
  for(let i=0;i<P.n;i++){if(i===P.ref)continue;const ok=d=>P.log.every(x=>(x.L.includes(i)?d:x.R.includes(i)?-d:0)===x.r);
    const h=(P.dir>=0)&&ok(1),l=(P.dir<=0)&&ok(-1);if(h||l)out.push({i,h,l})}
  return out}
// 답: 칩 번호 하나 또는 배열(가짜 2개면 둘 다 맞아야 정답)
const scCheck=(P,a)=>{const s=[].concat(a).sort((x,y)=>x-y);return s.length===P.f&&s.every((v,i)=>v===P.fakes[i])};
// 가짜 1개 풀이기: 후보를 '양쪽 다 가능 u · 무거울 수만 h · 가벼울 수만 l · 진짜 g' 칸 수로 보고, k번 안에 반드시 찾는지
const SC_MEMO=new Map();
function scSplits(u,h,l,g){const out=[];
  for(let u1=0;u1<=u;u1++)for(let u2=0;u1+u2<=u;u2++)for(let h1=0;h1<=h;h1++)for(let h2=0;h1+h2<=h;h2++)for(let l1=0;l1<=l;l1++)for(let l2=0;l1+l2<=l;l2++){
    const a=u1+h1+l1,b=u2+h2+l2;
    for(let g1=0;g1<=g;g1++){const g2=a+g1-b;if(g2<0||g1+g2>g||a+g1===0)continue;out.push([u1,h1,l1,g1,u2,h2,l2,g2])}}
  return out}
function scNext(s,x){const[u,h,l,g]=s,[u1,h1,l1,,u2,h2,l2]=x,N=u+h+l+g,f=(a,b,c)=>[a,b,c,N-a-b-c];
  return[f(0,u1+h1,u2+l2),f(0,u2+h2,u1+l1),f(u-u1-u2,h-h1-h2,l-l1-l2)]} // 왼쪽 무거움 / 오른쪽 무거움 / 평형
function scOk(s,k){const c=s[0]+s[1]+s[2];if(c<=1)return true;if(k<=0)return false;
  const key=s.join()+'|'+k;if(SC_MEMO.has(key))return SC_MEMO.get(key);
  let ok=false;for(const x of scSplits(...s))if(scNext(s,x).every(t=>scOk(t,k-1))){ok=true;break}
  SC_MEMO.set(key,ok);return ok}
function scState(P){const C=scCands(P),u=C.filter(c=>c.h&&c.l),h=C.filter(c=>c.h&&!c.l),l=C.filter(c=>!c.h&&c.l),cs=new Set(C.map(c=>c.i)),g=[...Array(P.n).keys()].filter(i=>!cs.has(i));
  return{C,cls:[u.map(c=>c.i),h.map(c=>c.i),l.map(c=>c.i),g],s:[u.length,h.length,l.length,g.length]}}
// 가짜 2개 풀이기: 지금까지 기록이 같은 칩끼리는 바꿔도 같으니, 묶음마다 몇 개를 어느 쪽에 올릴지만 고른다
function sc2Cls(n,pairs,log){const inP=new Set(pairs.flat()),m=new Map();
  for(let i=0;i<n;i++){const k=inP.has(i)?log.map(x=>x.L.includes(i)?'L':x.R.includes(i)?'R':'.').join(''):'G';if(!m.has(k))m.set(k,[]);m.get(k).push(i)}
  return[...m.values()]}
function sc2Moves(cls){const out=[];
  (function go(j,L,Rt){if(j===cls.length){if(L.length&&L.length===Rt.length)out.push([L,Rt]);return}
    const c=cls[j];for(let a=0;a<=c.length;a++)for(let b=0;a+b<=c.length;b++)go(j+1,a?L.concat(c.slice(0,a)):L,b?Rt.concat(c.slice(a,a+b)):Rt)})(0,[],[]);
  return out}
function sc2Ok(n,d,pairs,log,k){if(pairs.length<=1)return true;if(k<=0||pairs.length>3**k)return false;
  const key='2|'+n+'|'+d+'|'+k+'|'+pairs.join(';');if(SC_MEMO.has(key))return SC_MEMO.get(key);
  let ok=false;for(const[L,Rt]of sc2Moves(sc2Cls(n,pairs,log)))if(sc2Good(n,d,pairs,log,k,L,Rt)){ok=true;break}
  SC_MEMO.set(key,ok);return ok}
function sc2Good(n,d,pairs,log,k,L,Rt){const parts=[[],[],[]];for(const p of pairs)parts[1-scRes(p,L,Rt,d)].push(p);
  if(parts.some(x=>x.length>3**(k-1)))return false;
  return parts.every((x,j)=>sc2Ok(n,d,x,[...log,{L,R:Rt,r:1-j}],k-1))}
// 지금 상태에서 남은 저울로 반드시 찾을 수 있나
function scSolvable(P){const k=P.w-P.log.length;return P.f===2?sc2Ok(P.n,P.dir,scPairs(P),P.log,k):scOk(scState(P).s,k)}
// 이 조건을 반드시 푸는 가장 적은 저울 횟수(무거움·가벼움은 같은 문제)
function scNeed(P){const key='need|'+P.n+'|'+P.f+'|'+(P.dir?1:0)+'|'+(P.ref>=0);if(SC_MEMO.has(key))return SC_MEMO.get(key);
  const Q={...P,dir:P.dir?1:0,log:[]};let k=1;for(;k<8;k++){Q.w=k;if(scSolvable(Q))break}SC_MEMO.set(key,k);return k}
// 반드시 찾는 다음 저울(없으면 null). R을 주면 같은 값의 수 가운데 무작위, tight면 가장 나쁜 결과에도 후보가 가장 적게 남는 수(복기용)
function scBest(P,R,tight){const k=P.w-P.log.length;if(k<=0)return null;
  if(P.f===2){const pairs=scPairs(P);if(pairs.length<=1)return null;
    const cls=sc2Cls(P.n,pairs,P.log).map(a=>R?shuffle(a.slice(),R):a),good=sc2Moves(cls).filter(([L,Rt])=>sc2Good(P.n,P.dir,pairs,P.log,k,L,Rt));
    if(!good.length)return null;const w2=([L,Rt])=>Math.max(...[1,0,-1].map(r=>pairs.filter(p=>scRes(p,L,Rt,P.dir)===r).length));
    const[L,Rt]=tight?good.reduce((a,b)=>w2(b)<w2(a)?b:a):good[R?Math.floor(R()*good.length):0];return{L:L.slice(),R:Rt.slice()}}
  const{cls,s}=scState(P);if(s[0]+s[1]+s[2]<=1)return null;
  const good=scSplits(...s).filter(x=>scNext(s,x).every(t=>scOk(t,k-1)));if(!good.length)return null;
  const w1=x=>Math.max(...scNext(s,x).map(t=>t[0]+t[1]+t[2])),x=tight?good.reduce((a,b)=>w1(b)<w1(a)?b:a):good[R?Math.floor(R()*good.length):0],L=[],Rt=[],pool=cls.map(a=>R?shuffle(a.slice(),R):a.slice());
  for(let c=0;c<4;c++){for(let j=0;j<x[c];j++)L.push(pool[c].shift());for(let j=0;j<x[4+c];j++)Rt.push(pool[c].shift())}
  return{L,R:Rt}}
// 끝난 뒤 복기(글자 줄): 푼 단계는 답·쓴 저울, 못 푼 단계는 가짜 칩 + 그걸 반드시 찾는 저울 순서(이 가짜일 때 나오는 결과) + 내가 단 저울
const scLine=(x,j)=>`${'①②③④⑤⑥⑦'[j]} ${x.L.map(i=>i+1).join(' ')} ${x.r>0?'>':x.r<0?'<':'='} ${x.R.map(i=>i+1).join(' ')}`;
const scNo=a=>a.map(i=>i+1+'번').join('·');
function scPath(P){const Q={...P,log:[]};for(let b;(b=scBest(Q,null,true));)scWeigh(Q,b.L,b.R);return Q.log} // 같은 조건·같은 가짜로 처음부터 최선 수
function scReview(S){const out=[];
  S.st.forEach((P,k)=>{if(k>S.k)return;
    if(k<S.k){out.push(`${k+1}단계 ✓ 가짜 ${scNo(P.fakes)} · 저울 ${P.log.length}/${P.w}번`);return}
    out.push(`${k+1}단계 정답: 가짜 ${scNo(P.fakes)} (${P.f===2?'둘 다 ':''}더 ${P.fd>0?'무거움':'가벼움'})`,
      `  칩 ${P.n}개 · ${P.f===2?'가짜 2개':'가짜 1개'}${P.ref>=0?` · ★${P.ref+1}번 진짜`:''} · 저울 ${P.w}번`,'  찾는 순서(> 왼쪽이 무거움):');
    scPath(P).forEach((x,j)=>out.push('    '+scLine(x,j)));
    out.push(`    → 남은 후보: ${scNo(P.fakes)}`,P.log.length?'  내가 단 저울:':'  내가 단 저울: 없음');
    P.log.forEach((x,j)=>out.push('    '+scLine(x,j)))});
  return out}
const scSim=R=>({solved:R()<SC_ODDS});
const EXPORT={scReview,scPath,SC_T,SC_ODDS,SC_KIND,SC_FIRST,scRes,scStage,scNew,scWeigh,scPairs,scCands,scCheck,scSplits,scNext,scOk,scState,sc2Ok,scSolvable,scNeed,scBest,scSim};
// CORE END

const mmss=t=>`${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`;
const SC_RES={1:'왼쪽이 무겁습니다',[-1]:'오른쪽이 무겁습니다',0:'평형입니다'};
const SC_SYM={1:'&gt;',[-1]:'&lt;',0:'='};
// 조건 글: 판 위 조건 줄·단계 카드·딜러 말이 함께 쓴다
const scWt=P=>P.dir>0?'무거움':'가벼움';
const scDirTx=P=>(P.f===2?`가짜 2개 · 둘 다 더 ${scWt(P)}`:'가짜 1개 · 무거운지 가벼운지 모름')+(P.ref>=0?` · ★${P.ref+1}번은 진짜`:'');
const scCard=(P,k)=>({kick:`${k+1}단계 · 칩 ${P.n}개`,big:P.f===2?'가짜 2개':P.ref>=0?`★${P.ref+1}번은 진짜`:'가짜 1개',
  sm:(P.f===2?`둘 다 더 ${scWt(P)}`:'무거운지 가벼운지 모름')+` · 저울 ${P.w}번`});
const scSay=(P,k)=>`${k+1}단계입니다. `+(P.f===2?`가짜가 2개, 둘 다 더 ${P.dir>0?'무겁습니다':'가볍습니다'}.`:P.ref>=0?`★${P.ref+1}번은 진짜 칩입니다.`:'가짜가 무거운지 가벼운지는 모릅니다.');
const scNums=a=>a.map(i=>i+1).join('·')+'번';
// 저울 그림: L·R=올린 칩 번호 목록, r=기운 방향(1 왼쪽 아래, -1 오른쪽 아래, 0/null 수평)
function scSvg(L,R,r){const a=r===1?-8:r===-1?8:0,dy=Math.round(110*Math.sin(a*Math.PI/180)),tx=a=>a.length?a.map(i=>i+1).join(' '):'';
  const pan=(x,y,t,cls)=>`<g class="scale-pan" style="transform:translateY(${y}px)"><line x1="${x}" y1="40" x2="${x-38}" y2="84"/><line x1="${x}" y1="40" x2="${x+38}" y2="84"/><path d="M${x-46} 84 h92 a46 14 0 0 1 -92 0z" class="${cls}"/><text x="${x}" y="78" text-anchor="middle">${t}</text></g>`;
  return`<svg viewBox="0 0 300 132" class="scale-svg" role="img" aria-label="저울: 왼쪽 ${tx(L)||'비어 있음'}, 오른쪽 ${tx(R)||'비어 있음'}${r!=null&&(L.length||R.length)?', '+SC_RES[r]:''}">
<path d="M150 40 V118 M118 122 h64" class="scale-post"/>
${pan(40,-dy,tx(L),'scale-pl')}${pan(260,dy,tx(R),'scale-pr')}
<g class="scale-beam" style="transform:rotate(${a}deg)"><line x1="40" y1="40" x2="260" y2="40"/><circle cx="150" cy="40" r="6"/></g></svg>`}

LS.register({
  id:'scale',title:'가짜 칩 저울',cat:'puzzle',players:1,range:[1,1],limit:SC_T,
  sim:scSim,
  desc:'단계마다 조건이 바뀌는 저울 퍼즐. 딱 필요한 횟수만 달아 가짜 칩을 찾아요.',
  goal:"조건을 읽고 가짜 칩 찾아내기",core:["단계마다 조건이 달라요. 가짜 수·무게·진짜 칩을 먼저 봐요.","칩을 눌러 양쪽에 같은 수로 올리고 저울을 달아요.","저울은 딱 필요한 횟수만큼. 답은 한 번, 틀리면 실패예요."],
  rules:`<ol><li>칩 가운데 <b>가짜</b>가 섞여 있어요. 가짜는 진짜와 무게가 조금 달라요.</li>
<li>단계마다 <b>조건</b>이 달라요(판 위 조건 줄에 늘 보여요): 가짜 2개(둘 다 무겁거나 둘 다 가벼움) · ★ 표시 칩은 진짜 · 무거운지 가벼운지 모름.</li>
<li>칩을 누를 때마다 <b>왼쪽 → 오른쪽 → 내려놓기</b>. 양쪽 칩 수가 같아야 저울을 달 수 있어요. 가짜가 양쪽에 하나씩 있으면 평형이에요.</li>
<li>저울은 그 조건에서 <b>꼭 필요한 횟수만큼</b>만 줘요.</li>
<li>찾았으면 <b>답하기</b> → 칩 고르기(가짜 2개면 둘 다). 답은 단계마다 한 번, 틀리면 실패예요.</li>
<li>두 단계를 <b>4분</b> 안에 풀면 성공. 힌트는 한 번(아직 가짜일 수 있는 칩만 남겨 보여 줘요).</li></ol>`,
  intro:{kick:'PUZZLE 07',slides:[
    {art:`<div class="tcard"><div class="kick">PUZZLE 07</div><div class="tt serif">가짜 칩 저울</div><div class="ts">RETRY ROOM · 혼자 풀기</div><div class="ln2"></div></div>`,line:'재도전 방입니다. 이번 퍼즐은 가짜 칩 저울입니다.'},
    {art:`<div class="scale-demo">${scSvg([],[],0)}<div class="scale-dchips">${[1,2,3,4,5,6,7,8,9].map(i=>`<i>${i}</i>`).join('')}</div></div>`,line:'칩 가운데 가짜가 섞여 있습니다. 무게가 조금 다릅니다.',memo:'눈으로는 구별할 수 없습니다. 양팔 저울만 쓸 수 있습니다.'},
    {art:`<div class="scale-demo">${scSvg([0,1,2],[3,4,5],1)}<div class="scale-rec"><span>①</span><b>1 2 3</b><em>&gt;</em><b>4 5 6</b></div></div>`,line:'양쪽에 같은 수의 칩을 올리면 무거운 쪽으로 기웁니다.',memo:'칩을 한 번 누르면 왼쪽, 두 번 누르면 오른쪽, 세 번 누르면 내려옵니다.'},
    {art:`<div class="scale-kinds"><div><b>가짜 2개</b><span>둘 다 더 무거움(또는 가벼움)</span></div><div><b>★ 기준 칩</b><span>★ 표시 칩은 진짜</span></div><div><b>무게 방향 모름</b><span>무거운지 가벼운지 모름</span></div></div>`,line:'단계마다 조건이 바뀝니다. 판 위 조건 줄을 먼저 읽으십시오.',memo:'저울은 그 조건에서 꼭 필요한 횟수만큼만 드립니다.'},
    {art:`<div class="tlw"><div class="tl"><span>1단계 · 작은 판</span>›<span>2단계 · 다른 조건</span></div><div class="tlb">제한 4분 · 답은 한 번 · 힌트 1회</div></div>`,line:'두 단계를 4분 안에 찾으면 재도전 성공입니다.',memo:'가짜가 2개면 두 칩을 모두 골라야 정답입니다.'},
    {art:`<div class="scale-demo"><div class="scale-dchips">${[1,2,3,4,5,6,7,8,9].map(i=>`<i class="${i<4?'':'scale-dk'}">${i}</i>`).join('')}</div></div>`,line:'답은 단계마다 한 번뿐입니다. 틀리면 실패입니다.',memo:'힌트를 누르면 아직 가짜일 수 있는 칩만 남겨 보여 드립니다.'},
    {art:`<div class="tcard"><div class="kick">PUZZLE 07</div><div class="tt serif">조건이 바뀐다</div><div class="ts">가짜 수 · 무게 · 기준 칩</div><div class="ln2"></div></div>`,line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.scale-demo{display:flex;flex-direction:column;align-items:center;gap:10px;width:min(300px,100%)}
.scale-dchips{display:grid;grid-template-columns:repeat(9,minmax(0,1fr));gap:4px;width:100%}
.scale-dchips i{aspect-ratio:1;border-radius:50%;display:grid;place-items:center;font-style:normal;font-weight:900;font-size:13px;color:#1a140a;background:radial-gradient(circle at 35% 30%,#f6e3b2,#c9a45c)}
.scale-dchips i.scale-dk{opacity:.22}
.scale-st{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin:4px 2px 2px}
.scale-lv{font-size:12.5px;color:var(--mu);font-weight:700;white-space:nowrap}
.scale-tg{font-size:13px;color:var(--mu);font-weight:700;white-space:nowrap}.scale-tg b{font-size:18px;color:var(--gold2);margin:0 2px}
.scale-dir{width:fit-content;max-width:100%;margin:2px auto 4px;padding:4px 10px;border:1px solid rgba(201,164,92,.5);border-radius:8px;background:rgba(201,164,92,.08);text-align:center;font-size:13px;line-height:1.35;font-weight:800;color:var(--gold2);letter-spacing:.02em}
.scale-kinds{display:flex;flex-direction:column;gap:6px;width:min(280px,100%)}
.scale-kinds div{display:flex;flex-direction:column;align-items:center;padding:6px 8px;border:1px solid rgba(201,164,92,.45);border-radius:8px;background:rgba(201,164,92,.06)}
.scale-kinds b{font-size:15px;color:var(--gold2)}.scale-kinds span{font-size:12px;color:var(--mu)}
.scale-svg{display:block;width:100%;max-width:300px;margin:0 auto;overflow:visible}
.scale-svg line,.scale-post{stroke:#8a7a5a;stroke-width:2;fill:none}
.scale-beam line{stroke:var(--gold2);stroke-width:5;stroke-linecap:round}.scale-beam circle{fill:var(--gold)}
.scale-beam,.scale-pan{transform-origin:150px 40px;transition:transform .7s cubic-bezier(.3,1.4,.5,1)}
.scale-pan path{fill:#211c13;stroke:var(--gold);stroke-width:1.5}.scale-pan path.scale-pr{stroke:#e0566f}
.scale-pan text{fill:var(--gold2);font-size:13px;font-weight:900}
.scale-res{text-align:center;font-size:13px;font-weight:800;min-height:18px;color:var(--mu)}.scale-res b{color:var(--gold2)}
.scale-chips{display:grid;grid-template-columns:repeat(6,minmax(0,46px));gap:6px;justify-content:center;margin-top:6px}
.scale-c{aspect-ratio:1;min-width:0;padding:0;border-radius:50%;border:2px solid transparent;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.05;font-size:16px;font-weight:900;color:#1a140a;background:radial-gradient(circle at 35% 30%,#f6e3b2,#c9a45c);position:relative;box-shadow:0 2px 0 rgba(0,0,0,.4)}
.scale-c small{font-size:11px;font-weight:900;padding:0 3px;border-radius:4px;background:#111;color:var(--gold2);line-height:1.3}
.scale-c.scale-l{border-color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.35)}
.scale-c.scale-r{border-color:#e0566f;box-shadow:0 0 0 2px rgba(224,86,111,.35)}.scale-c.scale-r small{color:#e0566f}
.scale-c.scale-dk{opacity:.25}
.scale-c.scale-ref{background:radial-gradient(circle at 35% 30%,#f4f1e8,#9aa3a8);box-shadow:0 0 0 2px #cfd6da,0 2px 0 rgba(0,0,0,.4)}
.scale-c.scale-pick{border-color:var(--grn);box-shadow:0 0 0 3px var(--grn)}
.scale-recs{display:flex;flex-direction:column;gap:3px;margin-top:8px;min-height:18px}
.scale-rec{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--mu)}
.scale-rec span{flex:none;color:var(--gold)}.scale-rec b{font-weight:800;color:#d8ceb8}.scale-rec em{font-style:normal;font-weight:900;color:var(--gold2);font-size:14px}
.scale-talk{margin-top:8px}.scale-talk .talk{height:auto;min-height:50px;justify-content:center}.scale-talk .ln:not(:last-child){display:none}
.scale-clear .scale-c.scale-pick{animation:scale-glow 1s 2}
.scale-hot{border-radius:12px;animation:scale-hot 1s infinite}
@keyframes scale-glow{50%{box-shadow:0 0 0 5px var(--grn),0 0 18px var(--grn)}}
@keyframes scale-hot{50%{box-shadow:0 0 0 2px var(--red),0 0 18px rgba(224,87,77,.45)}}`,
  async play(ctx){
    const S=scNew(ctx.R),N=S.st.length;let left=Math.round(SC_T*(ctx.players[0].tm||1)),hints=1,showC=false,lock=true,over=false,hold=false,fin=null,pos=[],mode='weigh',picks=[],last=null;
    ctx.body.innerHTML=`<div class="scale-st"><span class="scale-lv"></span><span class="scale-tg"></span></div><div class="scale-dir"></div><div class="scale-box"></div><div class="scale-res"></div><div class="scale-chips"></div><div class="scale-recs"></div><div class="scale-talk"></div>`;
    const q=s=>ctx.body.querySelector(s),chips=q('.scale-chips');
    q('.scale-talk').appendChild(ctx.talk);
    const P=()=>S.st[Math.min(S.k,N-1)];
    const tick=()=>ctx.pill(`${Math.min(S.k+1,N)}/${N} · ${mmss(Math.max(0,left))}`);
    const side=c=>pos.map((v,i)=>v===c?i:-1).filter(i=>i>=0);
    const draw=()=>{const p=P(),L=side(1),R=side(2),cur=L.length||R.length,cand=showC?new Map(scCands(p).map(c=>[c.i,c])):null;
      const k=p.w-p.log.length;q('.scale-lv').textContent=`${S.k+1}단계 · 칩 ${p.n}개`;q('.scale-tg').innerHTML=k?`저울 <b>${k}</b>번 남음`:'저울 끝';q('.scale-dir').textContent=scDirTx(p);
      q('.scale-box').innerHTML=cur||!last?scSvg(L,R,null):scSvg(last.L,last.R,last.r);
      q('.scale-res').innerHTML=mode==='ans'?(p.f===2?'가짜라고 생각하는 칩 2개를 누르세요':'가짜라고 생각하는 칩을 누르세요'):cur?`왼쪽 ${L.length}개 · 오른쪽 ${R.length}개`:last?`<b>${SC_RES[last.r]}</b>`:'칩을 눌러 저울에 올리세요';
      chips.innerHTML=Array.from({length:p.n},(x,i)=>{const c=cand&&cand.get(i),dk=cand&&!c,rf=i===p.ref,pk=picks.includes(i),mark=pos[i]===1?'왼':pos[i]===2?'오':rf?'★':c&&!p.known?(c.h&&c.l?'':c.h?'↑':'↓'):'';
        return`<button class="scale-c${pos[i]===1?' scale-l':pos[i]===2?' scale-r':''}${rf?' scale-ref':''}${dk?' scale-dk':''}${pk?' scale-pick':''}" data-i="${i}" aria-label="${i+1}번 칩${rf?' 진짜(기준)':''}${pos[i]===1?' 왼쪽':pos[i]===2?' 오른쪽':''}${dk&&!rf?' 진짜':''}${pk?' 고름':''}">${i+1}${mark?`<small>${mark}</small>`:''}</button>`}).join('');
      q('.scale-recs').innerHTML=p.log.map((x,j)=>`<div class="scale-rec"><span>${'①②③④'[j]}</span><b>${x.L.map(i=>i+1).join(' ')}</b><em>${SC_SYM[x.r]}</em><b>${x.R.map(i=>i+1).join(' ')}</b></div>`).join('');
      const b=a=>ctx.bar.querySelector(`[data-a="${a}"]`);
      if(mode==='ans'){b('no').disabled=lock;b('ok').disabled=lock||picks.length!==p.f;b('ok').textContent=picks.length<p.f?(p.f===2?`칩 2개를 고르세요 ${picks.length}/2`:'칩을 고르세요'):`${scNums(picks)}이 가짜`}
      else{b('hint').disabled=lock||!hints;b('hint').textContent=hints?'힌트 1':'힌트 끝';b('ans').disabled=lock;
        b('go').disabled=lock||!k||!L.length||L.length!==R.length}};
    const barW=()=>{mode='weigh';picks=[];ctx.bar.innerHTML='<button class="btn ghost" data-a="hint">힌트 1</button><button class="btn ghost" data-a="ans">답하기</button><button class="btn" data-a="go">저울 달기</button>';
      const b=a=>ctx.bar.querySelector(`[data-a="${a}"]`);b('hint').onclick=useHint;b('ans').onclick=toAns;b('go').onclick=weigh;draw()};
    const barA=()=>{mode='ans';picks=[];ctx.bar.innerHTML='<button class="btn ghost" data-a="no">취소</button><button class="btn" data-a="ok">칩을 고르세요</button>';
      const b=a=>ctx.bar.querySelector(`[data-a="${a}"]`);b('no').onclick=barW;b('ok').onclick=answer;draw()};
    // 답 고르기: 가짜 수만큼 고르고, 더 누르면 가장 먼저 고른 칩이 빠진다. 고른 칩을 다시 누르면 취소
    const tap=i=>{if(lock)return;if(mode==='ans'){const p=P();picks=picks.includes(i)?picks.filter(j=>j!==i):[...picks,i].slice(-p.f);draw();return}pos[i]=((pos[i]||0)+1)%3;draw()};
    const weigh=()=>{const p=P(),L=side(1),R=side(2);if(lock)return;
      if(!L.length||L.length!==R.length){ctx.say(null,'양쪽에 같은 수의 칩을 올리십시오.');return}
      const r=scWeigh(p,L,R);if(r==null)return;last=p.log[p.log.length-1];pos=[];draw();
      const k=p.w-p.log.length;ctx.say(null,`${SC_RES[r]}.${k?` 저울은 ${k}번 남았습니다.`:' 저울을 다 썼습니다. 답하기를 누르십시오.'}`)};
    const toAns=()=>{if(lock)return;pos=[];barA();ctx.say(null,P().f===2?'가짜라고 생각하는 칩 2개를 누르고, 아래 단추로 정하십시오.':'가짜라고 생각하는 칩을 누르고, 아래 단추로 정하십시오.')};
    const useHint=()=>{if(lock||!hints)return;hints=0;showC=true;draw();
      const c=scCands(P()).length;ctx.say(null,`힌트입니다. 아직 가짜일 수 있는 칩은 ${c}개입니다. 흐린 칩은 진짜입니다.`)};
    // 단계 시작: 조건 카드(그동안 시계는 멈춤) → 딜러가 조건을 읽음
    const stageOpen=async()=>{const p=P();hold=true;ctx.card(scCard(p,S.k));await ctx.wait(1900);hold=false;if(over)return;lock=false;tick();barW();ctx.say(null,scSay(p,S.k))};
    const answer=async()=>{const p=P();if(lock||picks.length!==p.f)return;lock=true;draw();
      if(!scCheck(p,picks)){S.miss++;over=true;ctx.say(null,`아닙니다. 가짜는 ${scNums(p.fakes)}이었습니다.`);fin(false);return}
      chips.classList.add('scale-clear');
      ctx.flash(S.k+1<N?'정답':'성공','good',S.k+1<N?`${scNums(picks)}이 가짜 · 다음은 조건이 바뀝니다`:`${mmss(left)} 남기고 풀었습니다`);
      ctx.say(null,`정답입니다. ${scNums(picks)}이 가짜입니다.`);
      if(S.k+1>=N)hold=true; // 마지막 정답이면 축하 중에 시계가 0이 돼 실패로 바뀌지 않게 먼저 멈춤(12-18 점검 4번)
      await ctx.wait(1700);chips.classList.remove('scale-clear');S.k++;
      if(S.k<N){pos=[];last=null;showC=false;barW();await stageOpen()}else{over=true;fin(true)}};
    chips.onclick=e=>{const t=e.target.closest('button[data-i]');if(t)tap(+t.dataset.i)};
    barW();tick();
    const ok=await new Promise(res=>{fin=res;
      (async()=>{while(!over){await ctx.clock(1000);if(over)return;if(hold)continue;left--;tick();
        if(left===10){chips.classList.add('scale-hot');ctx.say(null,'10초 남았습니다.')}
        if(left<=0){over=true;lock=true;draw();res(false)}}})();
      (async()=>{await stageOpen();
        if(ctx.auto){ // 자동 시험: 1단계는 수가 다른 저울을 먼저 눌러 본 뒤 최선 수로, 2단계는 힌트를 쓰고 최선 수로 푼다
          const step=()=>ctx.wait(250);
          await step();tap(0);tap(1);tap(1);tap(2);await step();weigh();await step();tap(0);tap(0);tap(1);tap(2);tap(2); // 왼쪽은 두 번, 오른쪽은 한 번 더 누르면 내려옴
          for(let k=0;k<N&&!over;k++){while(lock&&!over)await ctx.wait(200);if(over)break;
            if(S.k===1){await step();useHint()}
            for(let b;(b=scBest(P(),ctx.R));){for(const i of b.L){await step();tap(i)}for(const i of b.R){await step();tap(i);tap(i)}await step();weigh()}
            await step();toAns();const p=P();for(const i of p.f===2?scPairs(p)[0]:[scCands(p)[0].i]){await step();tap(i)}await step();await answer()}}
      })();
    });
    ctx.bar.innerHTML='';chips.classList.remove('scale-hot');
    const why=S.miss?'답이 틀렸습니다':'시간이 다 됐습니다';
    if(!ok)ctx.flash('실패','bad',why);
    if(ok)ctx.say(null,'두 단계를 모두 풀었습니다. 재도전 성공입니다.');else if(!S.miss)ctx.say(null,why+'.');
    await ctx.wait(1300);
    ctx.done({order:['me'],solved:ok,score:{me:ok?Math.max(0,left):0},unit:'초',
      mine:[['푼 단계',`${Math.min(S.k,N)}/${N}`],['남은 시간',`${ok?Math.max(0,left):0}초`],['쓴 저울',`${S.st.reduce((a,p)=>a+p.log.length,0)}번`],['힌트',hints?'안 씀':'1회']],review:scReview(S),
      note:ok?'':S.k?`${Math.min(S.k,N)}단계까지 풀었습니다. 다음엔 풀 수 있습니다.`:why+'. 다음엔 풀 수 있습니다.'});
  }
});
})();

;// ── games/skyline.js
(()=>{
// CORE START — 빌딩 숲 규칙(화면과 상관없음, sim/skyline.test.js가 이 구간을 읽는다)
const SK_N=4,SK_T=240,SK_BOT=.6,SK_KEEP=[9,11]; // 4×4, 제한 4분, 봇이 풀 확률, 남기는 바깥 숫자 수(16개 중)
// 바깥 숫자 자리 k=면*n+j: 면 0 위(왼→오) · 1 오른쪽(위→아래) · 2 아래(왼→오) · 3 왼쪽(위→아래). 돌려주는 칸 번호는 그 숫자 쪽에서 보는 차례
function skLine(n,k){const s=Math.floor(k/n),j=k%n,a=[...Array(n).keys()];
  return s===0?a.map(i=>i*n+j):s===1?a.map(i=>j*n+n-1-i):s===2?a.map(i=>(n-1-i)*n+j):a.map(i=>j*n+i)}
const skSee=a=>{let m=0,k=0;for(const v of a)if(v>m){m=v;k++}return k}; // 보이는 빌딩 수
const skClues=(n,g)=>[...Array(4*n).keys()].map(k=>skSee(skLine(n,k).map(i=>g[i])));
function skLatin(R,n){const g=new Array(n*n).fill(0); // 줄마다·칸 줄마다 1~n 한 번씩인 무작위 답
  const go=i=>{if(i===n*n)return true;const r=Math.floor(i/n),c=i%n;
    for(const v of shuffle([...Array(n)].map((_,k)=>k+1),R)){let ok=true;for(let k=0;k<n;k++)if(g[r*n+k]===v||g[k*n+c]===v)ok=false;
      if(ok){g[i]=v;if(go(i+1))return true;g[i]=0}}
    return false};
  go(0);return g}
// 답 개수 세기(lim개까지). clue 0은 지운 숫자, giv 0은 빈칸
function skCount(n,clue,giv,lim=2){
  const g=giv.slice(),L=[...Array(4*n).keys()].map(k=>skLine(n,k)),on=g.map((_,i)=>L.map((l,k)=>k).filter(k=>clue[k]>0&&L[k].includes(i)));let cnt=0;
  // 앞에서부터 채운 칸까지 보이는 수가 바깥 숫자를 넘거나, n이 나왔는데 다르면 막힘
  const okL=k=>{let m=0,s=0;for(const i of L[k]){const x=g[i];if(!x)return s<clue[k];if(x>m){m=x;s++;if(x===n)return s===clue[k]}}return s===clue[k]};
  const go=i=>{if(cnt>=lim)return;if(i===n*n){cnt++;return}
    const r=Math.floor(i/n),c=i%n,f=giv[i];
    for(let v=1;v<=n;v++){if(f&&v!==f)continue;let ok=true;
      for(let k=0;k<n;k++)if((k!==c&&g[r*n+k]===v)||(k!==r&&g[k*n+c]===v))ok=false;
      if(!ok)continue;g[i]=v;if(on[i].every(okL))go(i+1);g[i]=f}};
  go(0);return cnt}
// 사람식 풀이(찍지 않기). lv 0: 바깥 1이면 맨 앞이 n · 바깥 n이면 1~n 차례 · 줄마다 한 번씩(후보 하나뿐인 칸, 들어갈 곳 하나뿐인 숫자)
// lv 1: + 거리 요령(바깥 c면 d번째 칸은 n-c+1+d 이하) · lv 2: + 줄 따져 보기(한 줄에 들어갈 수 있는 순서를 다 세어 봄)
// 남은 모르는 칸 수(0이면 풀림, -1이면 모순)
function skLogic(n,clue,giv,lv){
  const ALL=((1<<n)-1)<<1,one=m=>m&&!(m&m-1),val=m=>31-Math.clz32(m),cand=giv.map(v=>v?1<<v:ALL),L=[...Array(4*n).keys()].map(k=>skLine(n,k));
  L.forEach((l,k)=>{const c=clue[k];if(!c)return;
    if(c===1)cand[l[0]]&=1<<n;if(c===n)l.forEach((i,d)=>cand[i]&=1<<d+1);
    if(lv>=1)l.forEach((i,d)=>{const mx=n-c+1+d;if(mx<n)cand[i]&=(1<<mx+1)-2})});
  const U=[...Array(n).keys()].flatMap(j=>[{l:L[3*n+j],a:clue[3*n+j],b:clue[n+j]},{l:L[j],a:clue[j],b:clue[2*n+j]}]); // 가로·세로 줄과 양 끝 숫자
  for(let ch=true;ch;){ch=false;
    if(cand.some(m=>!m))return -1;
    for(const{l}of U){
      for(const i of l)if(one(cand[i]))for(const j of l)if(j!==i&&cand[j]&cand[i]){cand[j]&=~cand[i];ch=true}
      for(let v=1;v<=n;v++){const w=l.filter(i=>cand[i]&1<<v);if(w.length===1&&cand[w[0]]!==1<<v){cand[w[0]]=1<<v;ch=true}}}
    if(lv>=2&&!ch)for(const{l,a,b}of U){const ok=l.map(()=>0),p=[];
      const go=d=>{if(d===n){if((!a||skSee(p)===a)&&(!b||skSee(p.slice().reverse())===b))p.forEach((v,j)=>ok[j]|=1<<v);return}
        for(let v=1;v<=n;v++)if(cand[l[d]]&1<<v&&!p.includes(v)){p.push(v);go(d+1);p.pop()}};
      go(0);l.forEach((i,j)=>{if(cand[i]&~ok[j]){cand[i]&=ok[j];ch=true}})}}
  return cand.some(m=>!m)?-1:cand.filter(m=>!one(m)).length}
// 문제 만들기: 무작위 답 → 바깥 숫자를 다 보인 뒤 무작위 차례로 지우되, 줄 따져 보기(lv2)로 끝까지 풀리는 동안만 지움(그러면 답도 하나).
// 9~11개 남으면 멈춤(더 지우면 사람이 3분 안에 못 풂). 기본 요령(lv0·lv1)으로 풀리는 판은 따로 고르지 않음 — 시험에서 비율만 잰다
function skGen(R,n=SK_N){
  for(let t=0;t<400;t++){
    const sol=skLatin(R,n),clue=skClues(n,sol),giv=new Array(n*n).fill(0),keep=SK_KEEP[0]+Math.floor(R()*(SK_KEEP[1]-SK_KEEP[0]+1));let shown=4*n;
    for(const k of shuffle([...clue.keys()],R)){if(shown<=keep)break;const c=clue[k];clue[k]=0;if(skLogic(n,clue,giv,2)===0)shown--;else clue[k]=c}
    if(skLogic(n,clue,giv,2))continue;
    return{n,sol,clue,giv}}
  throw new Error('빌딩 숲 문제를 만들지 못함')}
const skFresh=P=>P.giv.slice();
// 판정: 줄마다·칸 줄마다 1~n 한 번씩, 보이는 바깥 숫자가 모두 맞음(만든 답과 같을 필요 없음)
function skDup(n,g){const bad=new Set(); // 같은 줄에 같은 숫자가 겹친 칸
  for(let i=0;i<n*n;i++)if(g[i])for(let j=0;j<n*n;j++)if(j!==i&&g[j]===g[i]&&(Math.floor(i/n)===Math.floor(j/n)||i%n===j%n))bad.add(i);return bad}
const skFull=(n,g,k)=>skLine(n,k).every(i=>g[i]);
const skClueOk=(n,g,clue,k)=>skSee(skLine(n,k).map(i=>g[i]))===clue[k];
function skCheck(n,clue,g){
  if(!Array.isArray(g)||g.length!==n*n||!g.every(v=>Number.isInteger(v)&&v>=1&&v<=n))return false;
  return!skDup(n,g).size&&clue.every((c,k)=>!c||skClueOk(n,g,clue,k))}
// 끝난 뒤 복기(글자 줄): 성공은 검산, 실패는 바깥 숫자와 정답 격자([ ]는 처음부터 채워진 칸, ·는 지운 바깥 숫자)
function skReview(P,g,ok){const n=P.n,sh=P.clue.filter(Boolean).length;
  if(ok){const hit=P.clue.filter((c,k)=>c&&skClueOk(n,g,P.clue,k)).length;return[`가로 ${n}줄·세로 ${n}줄 1~${n} 한 번씩 · 바깥 숫자 ${hit}/${sh}개 맞음 ✓`]}
  const cl=k=>P.clue[k]?String(P.clue[k]):'·',edge=s=>'    '+[...Array(n).keys()].map(j=>` ${cl(s*n+j)} `).join('');
  return['정답 · 바깥 숫자 = 그쪽에서 보이는 빌딩 수',edge(0),
    ...[...Array(n).keys()].map(r=>` ${cl(3*n+r)}  `+[...Array(n).keys()].map(c=>{const i=r*n+c;return P.giv[i]?`[${P.sol[i]}]`:` ${P.sol[i]} `}).join('')+`  ${cl(n+r)}`),edge(2)]}
const skSim=R=>({solved:R()<SK_BOT}); // 봇이 혼자 풀 확률
const EXPORT={SK_N,SK_T,SK_BOT,SK_KEEP,skLine,skSee,skClues,skLatin,skCount,skLogic,skGen,skFresh,skDup,skCheck,skReview,skSim};
// CORE END
const mmss=t=>`${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`;
// 판 그림(게임·소개 함께 씀): 바깥 숫자 + 칸. cell(i)=칸 하나의 HTML, done=줄이 다 찼을 때 바깥 숫자를 초록/빨강으로
function skGrid(n,clue,g,cell,done){const q=k=>{const c=clue[k];if(!c)return'<span></span>';
    const f=done&&skLine(n,k).every(i=>g[i]),ok=f&&skSee(skLine(n,k).map(i=>g[i]))===c;return`<span class="skyline-q${f?ok?' skyline-ok':' skyline-bad':''}">${c}</span>`},a=[...Array(n).keys()];
  return`<span></span>${a.map(c=>q(c)).join('')}<span></span>${a.map(r=>q(3*n+r)+a.map(c=>cell(r*n+c)).join('')+q(n+r)).join('')}<span></span>${a.map(c=>q(2*n+c)).join('')}<span></span>`}
// 소개용
const DG=[2,1,4,3,1,4,3,2,4,3,2,1,3,2,1,4],DC=skClues(4,DG),DHALF=DG.map((v,i)=>[0,3,5,10,12,15].includes(i)?v:0);
const demo=(g,sel=-1)=>`<div class="skyline-bd skyline-mini">${skGrid(4,DC,g,i=>`<i class="skyline-c${i===sel?' skyline-sel':''}" style="--h:${g[i]/4}">${g[i]||''}</i>`,true)}</div>`;
const DROW=`<div class="skyline-row"><b>2</b><span>→</span>${[2,1,4,3].map((h,i)=>`<i class="${i%2?'':'skyline-v'}" style="--h:${h}"><em>${h}</em></i>`).join('')}</div>`;

LS.register({
  id:'skyline',title:'빌딩 숲',cat:'puzzle',players:1,range:[1,1],limit:SK_T,
  sim:skSim,
  desc:'바깥 숫자는 보이는 빌딩 수. 줄마다 높이 1~4를 한 번씩.',
  goal:"시간 안에 빌딩 높이 모두 채우기",core:["칸마다 높이 1~4인 빌딩을 하나씩 세워요.","가로줄·세로줄마다 1~4가 한 번씩 들어가요.","바깥 숫자 = 그쪽에서 보이는 빌딩 수예요."],
  rules:`<ol><li>칸마다 높이 1~4인 빌딩을 하나씩 세워요.</li>
<li>가로줄과 세로줄마다 1~4가 <b>한 번씩</b> 들어가요.</li>
<li>바깥 숫자는 그쪽에서 바라볼 때 <b>보이는 빌딩 수</b>예요. 높은 빌딩이 뒤의 낮은 빌딩을 가려요.</li>
<li>바깥 숫자가 없는 자리는 몇 개가 보여도 괜찮아요.</li>
<li>칸을 누르고 아래 숫자를 누르면 들어가요. '지우기'로 빼요.</li>
<li>제한 시간 <b>4분</b>, 힌트 <b>1번</b>(틀렸거나 빈 칸 하나에 맞는 숫자).</li></ol>`,
  intro:{kick:'PUZZLE 08',slides:[
    {art:`<div class="tcard"><div class="kick">PUZZLE 08</div><div class="tt serif">빌딩 숲</div><div class="ts">RETRY ROOM · 혼자 풀기</div><div class="ln2"></div></div>`,line:'재도전 방의 퍼즐, 빌딩 숲을 소개하겠습니다.'},
    {art:DROW,line:'바깥 숫자는 그쪽에서 바라볼 때 보이는 빌딩 수입니다.',memo:'왼쪽에서 보면 2와 4만 보입니다. 1과 3은 앞의 더 높은 빌딩에 가려집니다.'},
    {art:demo(DG),line:'가로줄과 세로줄마다 높이 1부터 4가 한 번씩 들어갑니다.',memo:'바깥 숫자가 없는 자리는 몇 개가 보여도 괜찮습니다.'},
    {art:`<div class="tlw">${demo(DHALF,1)}<div class="skyline-dpad"><i>1</i><i>2</i><i>3</i><i>4</i></div></div>`,line:'칸을 누르고 아래 숫자를 누르십시오.',memo:'줄이 다 차면 바깥 숫자가 초록(맞음)이나 빨강(틀림)으로 바뀝니다.'},
    {art:`<div class="tlw"><div class="tl"><span>4:00</span>·<span>힌트 1번</span></div><div class="tlb">시간 안에 모든 칸을 맞게 채우면 재도전 성공</div></div>`,line:'4분 안에 모든 칸을 채우면 재도전 성공입니다.',memo:'힌트는 틀렸거나 빈 칸 하나에 맞는 숫자를 넣어 줍니다.'},
    {art:demo(DG),line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`
.skyline-bd{display:grid;grid-template-columns:28px repeat(4,minmax(0,60px)) 28px;gap:5px;justify-content:center;align-items:center}
.skyline-mini{grid-template-columns:20px repeat(4,34px) 20px;gap:4px}
.skyline-q{display:grid;place-items:center;font-size:16px;font-weight:900;color:var(--gold2);min-width:0}
.skyline-mini .skyline-q{font-size:13px}
.skyline-q.skyline-ok{color:var(--grn)}.skyline-q.skyline-bad{color:var(--red)}
.skyline-c{aspect-ratio:1;border-radius:9px;border:1px solid rgba(201,164,92,.35);display:grid;place-items:center;font-size:22px;font-weight:900;font-style:normal;color:var(--gold2);min-width:0;padding:0;
  background:linear-gradient(0deg,rgba(201,164,92,.26) calc(var(--h,0)*100%),#131217 0)}
.skyline-mini .skyline-c{font-size:15px;border-radius:6px}
.skyline-c.skyline-sel{border:2px solid var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.3)}
.skyline-c.skyline-dup{color:var(--red)}
.skyline-c.skyline-hl{animation:skyline-glow 1.2s 2}
.skyline-g{color:#bdb5a2;border-color:rgba(255,255,255,.08)}
.skyline-pad{display:flex;gap:6px;justify-content:center;margin-top:12px}
.skyline-k{flex:1 1 0;max-width:58px;height:48px;border-radius:10px;border:1px solid var(--gold);background:#17150f;color:var(--gold2);font-size:20px;font-weight:900;padding:0;min-width:0}
.skyline-k.skyline-del{max-width:84px;flex-grow:1.6;font-size:14px;border-color:var(--line)}
.skyline-k:disabled{opacity:.25}
.skyline-dpad{display:flex;gap:6px}.skyline-dpad i{width:34px;height:36px;border-radius:8px;border:1px solid var(--gold);display:grid;place-items:center;font-style:normal;font-weight:900;color:var(--gold2)}
.skyline-row{display:flex;align-items:flex-end;gap:6px;height:120px}
.skyline-row b{font-size:22px;color:var(--gold2);align-self:center}.skyline-row span{color:var(--mu);align-self:center;margin-right:4px}
.skyline-row i{width:34px;height:calc(var(--h)*26px);border-radius:4px 4px 0 0;background:#2a2620;border:1px solid rgba(255,255,255,.08);display:grid;place-items:end center;font-style:normal;animation:fin .5s backwards}
.skyline-row i.skyline-v{background:linear-gradient(180deg,#e6c47f,#8a6a35);border-color:var(--gold)}
.skyline-row em{font-style:normal;font-weight:900;font-size:13px;color:#fff;padding-bottom:3px}
.skyline-talk{margin-top:12px}.skyline-talk .talk{height:auto;min-height:56px;justify-content:center}.skyline-talk .ln:not(:last-child){display:none}
.skyline-bd.skyline-win .skyline-c{border-color:var(--grn)}
.skyline-bd.skyline-hot{border-radius:12px;animation:skyline-hot 1s infinite}
@keyframes skyline-hot{50%{box-shadow:0 0 0 2px var(--red),0 0 18px rgba(224,87,77,.45)}}
@keyframes skyline-glow{50%{box-shadow:0 0 0 3px var(--grn),0 0 18px var(--grn)}}`,
  async play(ctx){
    const P=skGen(ctx.R),n=P.n,g=skFresh(P),shown=P.clue.filter(Boolean).length;let left=Math.round(SK_T*(ctx.players[0].tm||1)),sel=-1,hints=1,lock=true,over=false,fin=null,warned=false;
    ctx.body.innerHTML=`<div class="skyline-bd"></div><div class="skyline-pad"></div><div class="skyline-talk"></div>`;
    const q=s=>ctx.body.querySelector(s),bd=q('.skyline-bd'),pad=q('.skyline-pad');
    q('.skyline-talk').appendChild(ctx.talk);
    const open=[...g.keys()].filter(i=>!P.giv[i]);
    const draw=(hl=-1)=>{const dup=skDup(n,g);
      bd.innerHTML=skGrid(n,P.clue,g,i=>{const v=g[i],r=Math.floor(i/n)+1,c=i%n+1;
        return P.giv[i]?`<div class="skyline-c skyline-g" style="--h:${v/n}">${v}</div>`:
          `<button class="skyline-c${i===sel?' skyline-sel':''}${dup.has(i)?' skyline-dup':''}${i===hl?' skyline-hl':''}" style="--h:${v/n}" data-i="${i}" aria-label="${r}행 ${c}열 ${v||'빈칸'}">${v||''}</button>`},true);
      pad.innerHTML=[...Array(n)].map((_,k)=>`<button class="skyline-k" data-v="${k+1}"${lock?' disabled':''}>${k+1}</button>`).join('')+`<button class="skyline-k skyline-del" data-v="0"${lock?' disabled':''}>지우기</button>`;
      const hb=ctx.bar.querySelector('[data-a="hint"]');if(hb){hb.disabled=!hints||lock;hb.textContent=hints?'힌트 1':'힌트 끝'}};
    const tick=()=>ctx.pill(mmss(left));
    const check=()=>{
      if(open.some(i=>!g[i])){warned=false;return}
      if(!skCheck(n,P.clue,g)){if(!warned){warned=true;ctx.say(null,'맞지 않는 줄이 있습니다. 빨간 숫자를 고치십시오.')}return}
      over=true;lock=true;sel=-1;draw();bd.classList.remove('skyline-hot');bd.classList.add('skyline-win');fin(true)};
    const tapCell=i=>{if(lock||!open.includes(i))return;sel=i;draw()};
    const tapKey=v=>{if(lock||sel<0||!(v>=0&&v<=n))return;g[sel]=v;draw();check()};
    const useHint=()=>{if(lock||!hints)return;const i=open.find(j=>g[j]!==P.sol[j]);if(i==null)return;hints=0;g[i]=P.sol[i];sel=i;draw(i);
      ctx.say(null,`힌트입니다. 이 칸은 높이 ${g[i]}입니다.`);check()};
    const clearAll=()=>{if(lock)return;for(const i of open)g[i]=0;draw()};
    bd.onclick=e=>{const t=e.target.closest('button[data-i]');if(t)tapCell(+t.dataset.i)};
    pad.onclick=e=>{const t=e.target.closest('button[data-v]');if(t)tapKey(+t.dataset.v)};
    ctx.bar.innerHTML='<button class="btn ghost" data-a="hint">힌트 1</button><button class="btn ghost" data-a="clear">모두 지우기</button>';
    ctx.bar.children[0].onclick=useHint;ctx.bar.children[1].onclick=clearAll;
    draw();tick();
    ctx.card({kick:'PUZZLE 08',big:'빌딩 숲',sm:`${n}×${n} · 제한 4분`});
    await ctx.wait(1900);
    lock=false;sel=open[0];draw();ctx.say(null,'칸을 누르고 아래 숫자를 누르십시오. 바깥 숫자는 보이는 빌딩 수입니다.');
    const ok=await new Promise(res=>{fin=res;
      (async()=>{while(!over){await ctx.clock(1000);if(over)return;left--;tick();
        if(left===10){bd.classList.add('skyline-hot');ctx.say(null,'10초 남았습니다.')} // 마지막 10초는 판이 빨갛게 깜빡임
        if(left<=0){over=true;lock=true;res(false)}}})();
      if(ctx.auto)(async()=>{ // 자동 시험: 첫 칸에 틀린 숫자를 넣었다 고치고, 힌트를 쓰고, 나머지를 채운다
        const step=()=>ctx.wait(300),i0=open[0];
        await step();tapCell(i0);tapKey(P.sol[i0]%n+1);await step();tapKey(0);
        await step();useHint();
        for(const i of open){if(over)break;if(g[i]===P.sol[i])continue;await step();tapCell(i);tapKey(P.sol[i])}
      })();
    });
    ctx.bar.innerHTML='';bd.classList.remove('skyline-hot');
    ctx.flash(ok?'성공':'실패',ok?'good':'bad',ok?`${mmss(left)} 남기고 풀었습니다`:'시간이 다 됐습니다');
    const mine=g.slice();
    if(ok){ctx.say(null,`완성입니다. ${mmss(left)} 남기고 풀었습니다.`);await ctx.wait(1500)}
    else{sel=-1;P.sol.forEach((v,i)=>g[i]=v);draw();ctx.say(null,'시간이 다 됐습니다. 정답은 이렇습니다.');
      if(ctx.auto)await ctx.wait(800);else await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()})}
    ctx.done({order:['me'],solved:ok,score:{me:ok?left:0},unit:'초',note:ok?'':'시간 안에 모든 칸을 채우지 못했습니다.',
      mine:[['남은 시간',ok?mmss(left):'0:00'],['판',`${n}×${n}`],['바깥 숫자',`${shown}개`],['힌트',hints?'안 씀':'1회']],review:skReview(P,mine,ok)});
  }
});
})();

;// ── games/pixel.js
(()=>{
// CORE START — 숫자 그림 규칙(화면과 상관없음, sim/pixel.test.js가 이 구간을 읽는다)
const PX_N=6,PX_T=240,PX_BOT=.6; // 6×6(320폭에서 칸 40px), 제한 4분, 봇이 풀 확률
const pxRuns=a=>{const o=[];let k=0;for(const x of a){if(x===1)k++;else if(k){o.push(k);k=0}}if(k)o.push(k);return o}; // 이어 칠한 칸 묶음 길이들(빈 줄은 [])
const pxLines=n=>{const a=[...Array(n).keys()];return[...a.map(r=>a.map(c=>r*n+c)),...a.map(c=>a.map(r=>r*n+c))]}; // 가로 n줄, 세로 n줄
const pxClues=(n,g)=>pxLines(n).map(l=>pxRuns(l.map(i=>g[i])));
// 한 줄에 힌트대로 놓는 모든 방법 중 아는 칸(kn: -1 모름 / 0 빈칸 / 1 칠함)과 어긋나지 않는 것들 {a:칸, s:묶음 시작}
function pxPlace(n,cl,kn){const out=[],st=[];
  const go=(b,from)=>{
    if(b===cl.length){const a=new Array(n).fill(0);cl.forEach((len,j)=>{for(let x=0;x<len;x++)a[st[j]+x]=1});if(a.every((v,i)=>kn[i]<0||kn[i]===v))out.push({a,s:st.slice()});return}
    const rest=cl.slice(b+1).reduce((x,y)=>x+y+1,0);
    for(let s=from;s+cl[b]+rest<=n;s++){st[b]=s;go(b+1,s+cl[b]+1)}};
  go(0,0);return out}
// 줄 단위 풀이(찍지 않기). 돌려주는 kn: -1 모름 / 0 빈칸 / 1 칠함, 모순이면 null
// lv 2: 줄마다 놓는 방법을 다 따져 모두 같은 칸만 정함 · lv 1: 묶음마다 가장 왼쪽·오른쪽으로 밀었을 때 겹치는 칸 칠하기 + 어느 묶음도 못 닿는 칸 비우기
// lv 0: 겹치는 칸 칠하기만(× 표시 없음)
function pxSolve(n,clues,lv){const kn=new Array(n*n).fill(-1),L=pxLines(n);
  for(let ch=true;ch;){ch=false;
    for(let k=0;k<L.length;k++){const l=L[k],cl=clues[k],P=pxPlace(n,cl,l.map(i=>kn[i]));if(!P.length)return null;
      const set=(j,v)=>{if(kn[l[j]]<0){kn[l[j]]=v;ch=true}};
      if(lv>=2){for(let j=0;j<n;j++){const v=P[0].a[j];if(P.every(p=>p.a[j]===v))set(j,v)}continue}
      const reach=new Array(n).fill(0);
      cl.forEach((len,b)=>{const lo=Math.min(...P.map(p=>p.s[b])),hi=Math.max(...P.map(p=>p.s[b]));
        for(let j=hi;j<lo+len;j++)set(j,1);for(let j=lo;j<hi+len;j++)reach[j]=1});
      if(lv>=1)for(let j=0;j<n;j++)if(!reach[j])set(j,0)}}
  return kn}
const pxDone=(kn,sol)=>!!kn&&sol.every((v,i)=>!v||kn[i]===1); // 칠할 칸이 다 정해짐(칠한 칸 수는 힌트 합으로 같으니 그러면 답도 하나)
// 문제 만들기: 무작위 그림(칠한 칸 40~65%, 빈 줄 1개 이하, 절반은 좌우 대칭) → 줄 단위 추론(lv2)만으로 다 풀리는 판만(그러면 답도 하나).
// '겹치는 칸만 칠하기'(lv0)로 풀리는 판은 따로 거르지 않음(자연히 10%대) — 시험에서 비율만 잰다
function pxGen(R,n=PX_N){
  for(let t=0;t<20000;t++){
    const p=.45+.2*R(),sym=R()<.5,g=new Array(n*n).fill(0);
    for(let r=0;r<n;r++)for(let c=0;c<n;c++)g[r*n+c]=sym&&c>=n/2?g[r*n+n-1-c]:+(R()<p);
    const f=g.reduce((a,b)=>a+b,0)/(n*n),cl=pxClues(n,g);
    if(f<.4||f>.65||cl.filter(x=>!x.length).length>1)continue;
    if(!pxDone(pxSolve(n,cl,2),g))continue;
    return{n,sol:g,clues:cl}}
  throw new Error('숫자 그림 문제를 만들지 못함')}
// 판정: 가로·세로 모든 줄의 묶음이 힌트와 같음(만든 그림과 같을 필요 없음). st: 0 빈칸 / 1 칠함 / 2 ×
const pxLineOk=(n,st,clues,k)=>{const r=pxRuns(pxLines(n)[k].map(i=>st[i]));return r.length===clues[k].length&&r.every((x,j)=>x===clues[k][j])};
function pxCheck(n,clues,st){if(!Array.isArray(st)||st.length!==n*n||!st.every(v=>v===0||v===1||v===2))return false;return clues.every((c,k)=>pxLineOk(n,st,clues,k))}
// 끝난 뒤 복기(글자 줄): 성공은 검산, 실패는 정답 그림(# 칠할 칸, . 빈칸)과 줄 힌트
function pxReview(P,st,ok){const n=P.n,hs=c=>c.length?c.join(' '):'0';
  if(ok)return[`가로 ${n}줄·세로 ${n}줄 숫자 모두 맞음 · 칠한 칸 ${st.filter(v=>v===1).length}개 ✓`];
  const w=Math.max(...P.clues.slice(0,n).map(c=>hs(c).length)),cc=P.clues.slice(n).map(c=>c.length?c:[0]),hh=Math.max(...cc.map(c=>c.length));
  return['정답 그림 · # 칠할 칸 · 숫자는 줄 힌트',...[...Array(hh).keys()].map(k=>(' '.repeat(w+3)+cc.map(c=>k<hh-c.length?' ':String(c[k-hh+c.length])).join(' ')).trimEnd()), // 세로 힌트는 칸 위에 세워서
    ...[...Array(n).keys()].map(r=>`${hs(P.clues[r]).padStart(w)} | `+[...Array(n).keys()].map(c=>P.sol[r*n+c]?'#':'.').join(' '))]}
const pxSim=R=>({solved:R()<PX_BOT}); // 봇이 혼자 풀 확률
const EXPORT={PX_N,PX_T,PX_BOT,pxRuns,pxLines,pxClues,pxPlace,pxSolve,pxDone,pxGen,pxLineOk,pxCheck,pxReview,pxSim};
// CORE END
const mmss=t=>`${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`;
// 판 그림(게임·소개 함께 씀): 위 세로 힌트, 왼쪽 가로 힌트, 칸. cell(i)=칸 하나의 HTML. 다 맞은 줄의 힌트는 흐리게
function pxGrid(n,clues,st,cell){const a=[...Array(n).keys()],hs=k=>clues[k].length?clues[k]:[0],dn=k=>pxLineOk(n,st,clues,k)?' pixel-done':'';
  return`<span></span>${a.map(c=>`<span class="pixel-cq${dn(n+c)}">${hs(n+c).join('<br>')}</span>`).join('')}${a.map(r=>`<span class="pixel-rq${dn(r)}">${hs(r).join(' ')}</span>${a.map(c=>cell(r*n+c)).join('')}`).join('')}`}
// 소개용 5×5
const DG=[0,1,0,1,0,1,1,1,1,1,1,1,1,1,1,0,1,1,1,0,0,0,1,0,0],DC=pxClues(5,DG),D0=DG.map(()=>0);
const demo=st=>`<div class="pixel-bd pixel-mini" style="--n:5">${pxGrid(5,DC,st,i=>`<i class="pixel-c${st[i]===1?' pixel-on':st[i]===2?' pixel-x':''}"></i>`)}</div>`;
const DROW=`<div class="pixel-drow"><b>3 1</b>${[1,1,1,0,1,0].map(v=>`<i class="pixel-c${v?' pixel-on':' pixel-x'}"></i>`).join('')}</div>`;

LS.register({
  id:'pixel',title:'숫자 그림',cat:'puzzle',players:1,range:[1,1],limit:PX_T,
  sim:pxSim,
  desc:'줄 옆 숫자만큼 이어 칠해 숨은 그림을 완성해요.',
  goal:"숫자대로 칠해 그림 완성하기",core:["줄 옆 숫자 = 그 줄에 이어서 칠할 칸 수예요.","숫자가 여럿이면 그 순서대로, 사이는 한 칸 이상 비워요.","가로·세로 숫자가 모두 맞으면 그림이 완성돼요."],
  rules:`<ol><li>가로줄 왼쪽, 세로줄 위의 숫자는 그 줄에 <b>이어서 칠할 칸 수</b>예요.</li>
<li>숫자가 여럿이면 그 순서대로 칠하고, 묶음 사이는 <b>한 칸 이상</b> 비워요. 0은 빈 줄이에요.</li>
<li>가로·세로 모든 줄의 숫자가 맞으면 완성이에요.</li>
<li>'■ 칠하기'로 칸을 칠하고, '× 표시'로 빈칸이라고 적어 둬요. 같은 칸을 다시 누르면 지워져요.</li>
<li>다 맞은 줄은 숫자가 흐려져요.</li>
<li>제한 시간 <b>4분</b>, 힌트 <b>1번</b>(틀린 칸을 지우고 한 줄을 채워 줌).</li></ol>`,
  intro:{kick:'PUZZLE 09',slides:[
    {art:`<div class="tcard"><div class="kick">PUZZLE 09</div><div class="tt serif">숫자 그림</div><div class="ts">RETRY ROOM · 혼자 풀기</div><div class="ln2"></div></div>`,line:'재도전 방의 퍼즐, 숫자 그림을 소개하겠습니다.'},
    {art:demo(DG),line:'줄 옆의 숫자는 그 줄에 이어서 칠할 칸 수입니다.',memo:'가로줄은 왼쪽, 세로줄은 위에 숫자가 있습니다.'},
    {art:DROW,line:'숫자가 여럿이면 그 순서대로 칠하고, 사이는 한 칸 이상 비웁니다.',memo:'"3 1"은 3칸을 칠하고, 띄우고, 1칸을 칠한다는 뜻입니다.'},
    {art:`<div class="tlw">${demo(DG.map((v,i)=>i<10?(v?1:2):0))}<div class="pixel-dmode"><i>■ 칠하기</i><i>× 표시</i></div></div>`,line:'아래 단추로 칠하기와 × 표시를 바꿔 가며 칸을 누르십시오.',memo:'×는 "여기는 빈칸"이라는 메모입니다. 다 맞은 줄은 숫자가 흐려집니다.'},
    {art:`<div class="tlw"><div class="tl"><span>4:00</span>·<span>힌트 1번</span></div><div class="tlb">시간 안에 그림을 완성하면 재도전 성공</div></div>`,line:'4분 안에 모든 줄의 숫자를 맞추면 재도전 성공입니다.',memo:'힌트는 틀린 칸을 지우고 한 줄을 채워 줍니다.'},
    {art:demo(D0),line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`
.pixel-bd{display:grid;grid-template-columns:38px repeat(var(--n),minmax(0,1fr));gap:2px;width:min(100%,380px,calc(100svh - 345px));margin:0 auto;align-items:end} /* 375×667에서 판이 폭에 맞춰 커져 페이지가 14px 길어졌음 → 높이에도 맞춤 */
.pixel-mini{grid-template-columns:30px repeat(5,26px);width:auto;justify-content:center}
.pixel-cq{text-align:center;font-size:12.5px;line-height:1.15;font-weight:800;color:var(--gold2);padding-bottom:3px;min-width:0}
.pixel-rq{align-self:center;text-align:right;font-size:12.5px;font-weight:800;color:var(--gold2);padding-right:3px;white-space:nowrap;word-spacing:3px;min-width:0}
.pixel-cq.pixel-done,.pixel-rq.pixel-done{opacity:.3}
.pixel-c{aspect-ratio:1;border-radius:4px;border:1px solid rgba(201,164,92,.28);background:#141318;padding:0;min-width:0;display:grid;place-items:center;font-style:normal;color:#8e8a80;font-size:18px;font-weight:700}
.pixel-c.pixel-on{background:linear-gradient(180deg,#ecd29a,#b38a45);border-color:#ecd29a}
.pixel-c.pixel-x::after{content:"×"}
.pixel-c.pixel-hl{animation:pixel-glow 1.2s 2}
.pixel-mode{display:flex;gap:8px;justify-content:center;margin-top:12px}
.pixel-mb{flex:1 1 0;max-width:150px;height:44px;border-radius:10px;border:1px solid var(--line);background:transparent;color:var(--mu);font-size:15px;font-weight:800;padding:0}
.pixel-mb.pixel-cur{border-color:var(--gold2);background:#221d14;color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.25)}
.pixel-mb:disabled{opacity:.3}
.pixel-drow{display:flex;gap:3px;align-items:center}.pixel-drow b{font-size:15px;color:var(--gold2);margin-right:8px}.pixel-drow .pixel-c{width:34px}
.pixel-dmode{display:flex;gap:6px}.pixel-dmode i{font-style:normal;font-size:13px;font-weight:800;color:var(--gold2);border:1px solid var(--gold);border-radius:8px;padding:8px 12px}
.pixel-talk{margin-top:12px}.pixel-talk .talk{height:auto;min-height:56px;justify-content:center}.pixel-talk .ln:not(:last-child){display:none}
.pixel-bd.pixel-win .pixel-c.pixel-on{border-color:var(--grn);box-shadow:0 0 8px rgba(91,191,138,.5)}
.pixel-bd.pixel-hot{border-radius:8px;animation:pixel-hot 1s infinite}
@keyframes pixel-hot{50%{box-shadow:0 0 0 2px var(--red),0 0 18px rgba(224,87,77,.45)}}
@keyframes pixel-glow{50%{box-shadow:0 0 0 3px var(--grn),0 0 14px var(--grn)}}`,
  async play(ctx){
    const P=pxGen(ctx.R),n=P.n,st=new Array(n*n).fill(0);let left=Math.round(PX_T*(ctx.players[0].tm||1)),mode=1,hints=1,lock=true,over=false,fin=null,warned=false;
    ctx.body.innerHTML=`<div class="pixel-bd" style="--n:${n}"></div><div class="pixel-mode"><button class="pixel-mb pixel-cur" data-m="1">■ 칠하기</button><button class="pixel-mb" data-m="2">× 표시</button></div><div class="pixel-talk"></div>`;
    const q=s=>ctx.body.querySelector(s),bd=q('.pixel-bd'),md=q('.pixel-mode');
    q('.pixel-talk').appendChild(ctx.talk);
    const draw=(hl=-1)=>{
      bd.innerHTML=pxGrid(n,P.clues,st,i=>`<button class="pixel-c${st[i]===1?' pixel-on':st[i]===2?' pixel-x':''}${Math.floor(i/n)===hl?' pixel-hl':''}" data-i="${i}" aria-label="${Math.floor(i/n)+1}행 ${i%n+1}열 ${st[i]===1?'칠함':st[i]===2?'×':'빈칸'}"${lock?' disabled':''}></button>`);
      md.querySelectorAll('button').forEach(b=>{b.classList.toggle('pixel-cur',+b.dataset.m===mode);b.disabled=lock;b.setAttribute('aria-pressed',+b.dataset.m===mode)});
      const hb=ctx.bar.querySelector('[data-a="hint"]');if(hb){hb.disabled=!hints||lock;hb.textContent=hints?'힌트 1':'힌트 끝'}};
    const tick=()=>ctx.pill(mmss(left));
    const check=()=>{
      if(!pxCheck(n,P.clues,st)){const all=st.filter(v=>v===1).length===P.sol.filter(Boolean).length;
        if(all&&!warned){warned=true;ctx.say(null,'칠한 칸 수는 맞지만 숫자와 다른 줄이 있습니다.')}else if(!all)warned=false;return}
      over=true;lock=true;draw();bd.classList.remove('pixel-hot');bd.classList.add('pixel-win');fin(true)};
    const tapCell=i=>{if(lock||!(i>=0&&i<n*n))return;st[i]=st[i]===mode?0:mode;draw();check()};
    const setMode=m=>{if(lock||(m!==1&&m!==2))return;mode=m;draw()};
    const useHint=()=>{if(lock||!hints)return;hints=0; // 틀린 칸을 지우고, 아직 맞지 않은 가로줄 하나를 칠함·×로 채운다
      st.forEach((v,i)=>{if((v===1&&!P.sol[i])||(v===2&&P.sol[i]))st[i]=0});
      const rows=[...Array(n).keys()].filter(r=>[...Array(n).keys()].some(c=>st[r*n+c]!==(P.sol[r*n+c]?1:2))),r=rows.length?rows[Math.floor(ctx.R()*rows.length)]:0;
      for(let c=0;c<n;c++)st[r*n+c]=P.sol[r*n+c]?1:2;draw(r);ctx.say(null,`힌트입니다. 틀린 칸을 지우고 ${r+1}번째 가로줄을 채웠습니다.`);check()};
    const clearAll=()=>{if(lock)return;st.fill(0);draw()};
    bd.onclick=e=>{const t=e.target.closest('button[data-i]');if(t)tapCell(+t.dataset.i)};
    md.onclick=e=>{const t=e.target.closest('button[data-m]');if(t)setMode(+t.dataset.m)};
    ctx.bar.innerHTML='<button class="btn ghost" data-a="hint">힌트 1</button><button class="btn ghost" data-a="clear">모두 지우기</button>';
    ctx.bar.children[0].onclick=useHint;ctx.bar.children[1].onclick=clearAll;
    draw();tick();
    ctx.card({kick:'PUZZLE 09',big:'숫자 그림',sm:`${n}×${n} · 제한 4분`});
    await ctx.wait(1900);
    lock=false;draw();ctx.say(null,'칸을 눌러 칠하십시오. 줄 옆 숫자는 이어서 칠할 칸 수입니다.');
    const ok=await new Promise(res=>{fin=res;
      (async()=>{while(!over){await ctx.clock(1000);if(over)return;left--;tick();
        if(left===10){bd.classList.add('pixel-hot');ctx.say(null,'10초 남았습니다.')} // 마지막 10초는 판이 빨갛게 깜빡임
        if(left<=0){over=true;lock=true;draw();res(false)}}})();
      if(ctx.auto)(async()=>{ // 자동 시험: ×를 하나 적고, 틀린 칸을 칠했다 지우고, 힌트를 쓰고, 나머지를 칠한다
        const step=()=>ctx.wait(250),e=P.sol.indexOf(0);
        await step();setMode(2);tapCell(e);await step();setMode(1);await step();tapCell(e);await step();tapCell(e);
        await step();useHint();
        for(let i=0;i<n*n;i++){if(over)break;if(!P.sol[i]||st[i]===1)continue;await step();tapCell(i)}
      })();
    });
    ctx.bar.innerHTML='';bd.classList.remove('pixel-hot');
    ctx.flash(ok?'성공':'실패',ok?'good':'bad',ok?`${mmss(left)} 남기고 풀었습니다`:'시간이 다 됐습니다');
    const mine=st.slice();
    if(ok){ctx.say(null,`완성입니다. ${mmss(left)} 남기고 풀었습니다.`);await ctx.wait(1500)}
    else{P.sol.forEach((v,i)=>st[i]=v?1:0);draw();ctx.say(null,'시간이 다 됐습니다. 정답 그림은 이렇습니다.');
      if(ctx.auto)await ctx.wait(800);else await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()})}
    ctx.done({order:['me'],solved:ok,score:{me:ok?left:0},unit:'초',note:ok?'':'시간 안에 그림을 완성하지 못했습니다.',
      mine:[['남은 시간',ok?mmss(left):'0:00'],['판',`${n}×${n}`],['칠할 칸',`${P.sol.filter(Boolean).length}개`],['힌트',hints?'안 씀':'1회']],review:pxReview(P,mine,ok)});
  }
});
})();

;// ── games/tiger.js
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

;// ── games/mill.js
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

;// ── games/umul.js
(()=>{
// CORE START — 우물고누 규칙. sim/umul.test.js가 이 구간을 읽는다
const UM_GAMES=3,UM_NEED=2,UM_REP=3; // 3판 2선승. 같은 판을 세 번째로 만드는 수는 금지
// 점 5개: 0 왼쪽 위, 1 오른쪽 위, 2 가운데, 3 왼쪽 아래, 4 오른쪽 아래. 3과 4 사이는 우물이라 길이 없다
const UM_ADJ=[[1,3,2],[0,4,2],[0,1,3,4],[0,2],[1,2]];
const UM_WELL=[3,4]; // 우물 옆 점
// 판 b: 0 빈 점, 1 왼쪽 사람(0·3에서 시작), 2 오른쪽 사람(1·4에서 시작). first=이 판을 먼저 두는 쪽, h=나온 판(말 자리+차례) 수
const umKey=(b,t)=>b.join('')+t;
function umNew(first=1){const b=[1,2,0,1,2];return{b,turn:first,first,ply:0,h:{[umKey(b,first)]:1}}}
// 수 {f,t}: 내 말 하나를 하나뿐인 빈 점으로. 판의 첫 수는 우물 옆 말을 못 옮긴다(바로 가두는 수 금지).
// 12-06 반복 금지: 같은 판을 세 번째로 만드는 수는 못 둔다(장기처럼). 그래서 서로 피하기만 하는 무한 무승부가 없다
function umMoves(S){const t=S.b.indexOf(0),ms=[];
  for(const f of UM_ADJ[t])if(S.b[f]===S.turn&&!(S.ply===0&&UM_WELL.includes(f))){
    const b=S.b.slice();b[t]=b[f];b[f]=0;if((S.h[umKey(b,3-S.turn)]||0)<UM_REP-1)ms.push({f,t})}
  return ms}
function umNext(S,m){const b=S.b.slice();b[m.t]=b[m.f];b[m.f]=0;const turn=3-S.turn,k=umKey(b,turn),h={...S.h};h[k]=(h[k]||0)+1;
  return{b,turn,first:S.first,ply:S.ply+1,h}}
// 끝: 둘 수가 없는 쪽(갇힘, 또는 남은 수가 모두 반복 금지)이 진다. 판은 57가지뿐이라 반드시 끝난다
const umOver=(S,ms=umMoves(S))=>ms.length?null:3-S.turn;
// 둘 수 있는 말이 반복 금지로만 막혔는가(안내용)
const umRepOnly=S=>!umMoves(S).length&&UM_ADJ[S.b.indexOf(0)].some(f=>S.b[f]===S.turn);
// 봇 실력: s 12수 앞 / m 4수 앞 + 가끔 실수 / w 2수 앞 + 잦은 실수. 같은 값의 수는 무작위
// '생각하는 사람'(4수 앞, 실수 없음)이 봇 평균 상대 약 56% 이기게 맞춤
const UM_LV={s:{d:12,err:0},m:{d:4,err:.1},w:{d:3,err:.18}};
const umLevel=t=>({calc:'s',fox:'s',safe:'w',coward:'w'})[t]||'m';
function umThink(S,lv,R){
  const L=UM_LV[lv]||UM_LV.m,root=umMoves(S);
  if(root.length<2)return root[0];
  if(R()<L.err)return root[Math.floor(R()*root.length)];
  const nm=(S,d,h)=>{const ms=umMoves(S);
    if(!ms.length)return h-100; // 끝난 판은 늘 '방금 둔 쪽'이 이겼다(빨리 이길수록 좋게)
    if(!d)return 0;
    let v=-1e9;for(const m of ms)v=Math.max(v,-nm(umNext(S,m),d-1,h+1));return v};
  let bv=-1e9,best=[];
  for(const m of root){const v=-nm(umNext(S,m),L.d-1,1);if(v>bv){bv=v;best=[m]}else if(v===bv)best.push(m)}
  return best[Math.floor(R()*best.length)]}
// 봇끼리 한 판 / 판 묶음. side={1:{type},2:{type}}
function umGame(R,side,first){let S=umNew(first),o=null;while(!(o=umOver(S)))S=umNext(S,umThink(S,side[S.turn].lv||umLevel(side[S.turn].type),R));return{S,o}}
// 3판 2선승: 먼저 두는 쪽은 판마다 번갈아(1판은 무작위)
const umWinner=M=>M.wins[1]>M.wins[2]?1:2;
function umMatch(R,side){const M={wins:[0,0,0],games:0,first1:R()<.5?1:2};
  while(Math.max(M.wins[1],M.wins[2])<UM_NEED){const{o}=umGame(R,side,M.games%2?3-M.first1:M.first1);M.games++;M.wins[o]++}
  return M}
const EXPORT={UM_GAMES,UM_NEED,UM_REP,UM_ADJ,UM_LV,umKey,umNew,umMoves,umNext,umOver,umRepOnly,umLevel,umThink,umGame,umMatch,umWinner};
// CORE END

const UM_TALK={
  greedy:['세 판 다 가져가 주지.','하나 챙겼다!','이건 계산 밖이었어.'],
  safe:['천천히, 확실하게 두겠습니다.','좋아요, 한 판 땄네요.','아이고, 갇혔네요.'],
  calc:['이 판은 끝까지 다 보입니다.','예상대로입니다.','흥미로운 수군요.'],
  bluff:['난 눈 감고도 이겨.','봤지? 이게 실력이야!','…일부러 내준 거야.'],
  loyal:['정정당당하게 두겠습니다.','한 판 얻었습니다.','좋은 수네요. 인정합니다.'],
  fox:['어디로 갈지 다 보여.','걸려들었네.','흠, 이번만 봐준다.'],
  coward:['저, 저 잘 못해요…','어? 됐다!','으앗, 안 돼…'],
};
// 판 그림: 3×3 칸 좌표. 우물은 아래 가운데 동그라미
const UM_XY=[[.5,.5],[2.5,.5],[1.5,1.5],[.5,2.5],[2.5,2.5]];
const umBoard=(inner='')=>`<svg viewBox="0 0 3 3" aria-hidden="true"><rect x=".04" y=".04" width="2.92" height="2.92" rx=".22" fill="#111015" stroke="rgba(201,164,92,.4)" stroke-width=".02"/><path d="M.5 2.5V.5H2.5V2.5M.5 .5L2.5 2.5M2.5 .5L.5 2.5" stroke="#c9a45c" stroke-opacity=".6" stroke-width=".035" fill="none" stroke-linejoin="round"/><circle cx="1.5" cy="2.5" r=".34" fill="#0b1620" stroke="#5f8fb0" stroke-width=".04"/><circle cx="1.5" cy="2.5" r=".2" fill="none" stroke="#5f8fb0" stroke-opacity=".5" stroke-width=".025"/>${UM_XY.map(([x,y])=>`<circle cx="${x}" cy="${y}" r=".07" fill="#c9a45c"/>`).join('')}${inner}</svg>`;
const umS=(i,me)=>{const[x,y]=UM_XY[i];return`<circle cx="${x}" cy="${y}" r=".27" fill="${me?'#ddd5c2':'#26252c'}" stroke="${me?'#8f8572':'#c9a45c'}" stroke-width=".04"/><circle cx="${x-.08}" cy="${y-.08}" r=".08" fill="#fff" fill-opacity="${me?.7:.15}"/>`};
const umArrow=(a,b,c='#ecd29a')=>{const[x1,y1]=UM_XY[a],[x2,y2]=UM_XY[b],dx=x2-x1,dy=y2-y1,l=Math.hypot(dx,dy),ux=dx/l,uy=dy/l,sx=x1+ux*.33,sy=y1+uy*.33,ex=x2-ux*.3,ey=y2-uy*.3;
  return`<path d="M${sx} ${sy}L${ex} ${ey}" stroke="${c}" stroke-width=".06" stroke-dasharray=".1 .07"/><path d="M${ex+ux*.12} ${ey+uy*.12}l${-uy*.12-ux*.15} ${ux*.12-uy*.15}l${uy*.24} ${-ux*.24}z" fill="${c}"/>`};
const umNo=(x,y)=>`<path d="M${x-.13} ${y-.13}l.26 .26M${x+.13} ${y-.13}l-.26 .26" stroke="#e0574d" stroke-width=".07" stroke-linecap="round"/>`;
const umMini=(inner,d=0)=>`<div class="umul-mini" style="animation-delay:${d}ms">${umBoard(inner)}</div>`;
const umStone=(me,c)=>`<span class="umul-st ${me?'umul-w':'umul-k'}"${me?'':` style="--c:${c}"`}></span>`;

LS.register({
  id:'umul',title:'우물고누',cat:'final',players:2,range:[2,2],
  desc:'우리 전통 고누. 말 두 개씩, 상대를 꼼짝 못 하게 가두면 승. 3판 2선승.',
  sim(R,players){players=players.map(p=>({...p,type:p.type||'calc'})); // 나는 type이 없으면 calc
    const side={1:players[0],2:players[1]},M=umMatch(R,side),w=umWinner(M);
    return{order:[side[w].id,side[3-w].id],score:{[side[1].id]:M.wins[1],[side[2].id]:M.wins[2]}}},
  goal:"상대 말을 가두기(3판 2선승)",core:["각자 말 2개, 빈 점은 늘 하나예요.","차례마다 내 말 하나를 선을 따라 빈 점으로 옮겨요.","우물 양옆 두 점 사이엔 길이 없어요."],
  ref:`<h4>점과 길</h4><table><tr><td>위 두 점</td><td>서로 이어져요</td></tr><tr><td>양옆</td><td>왼쪽 위 ─ 왼쪽 아래, 오른쪽 위 ─ 오른쪽 아래</td></tr><tr><td>가운데</td><td>네 귀와 모두 이어져요(X자)</td></tr><tr><td>아래 두 점</td><td>사이가 우물이라 길이 없어요</td></tr></table>
<h4>움직임</h4><ul><li>빈 점은 늘 하나. 그 빈 점과 선으로 이어진 내 말 하나를 옮겨요.</li><li>판의 첫 수로는 우물 옆(아래 두 점) 말을 못 옮겨요.</li><li>같은 판을 세 번째로 만드는 수는 못 둬요. 둘 수가 없으면 져요.</li><li>상대가 옮길 말이 없게 가두면 이겨요. ${UM_GAMES}판 ${UM_NEED}선승.</li></ul>`,
  rules:`<ol><li>우리 전통 놀이 <b>우물고누</b>예요. 점 5개짜리 판에 각자 말 <b>2개</b>로 둬요.</li>
<li>아래 동그라미는 <b>우물</b>이에요. 우물 양옆 두 점 사이에는 길이 없어요.</li>
<li>빈 점은 늘 하나예요. 차례마다 내 말 하나를 선을 따라 <b>빈 점으로</b> 옮겨요.</li>
<li>상대가 옮길 말이 하나도 없게 <b>가두면</b> 이겨요.</li>
<li>판의 <b>첫 수</b>로는 우물 옆 말을 옮길 수 없어요(첫 수에 바로 가두는 걸 막는 전해지는 규칙).</li>
<li><b>같은 판을 세 번째로 만드는 수</b>는 둘 수 없어요(장기의 반복 금지처럼). 둘 수가 없으면 갇힌 것과 같아 져요.</li>
<li><b>3판 2선승</b>, 무승부는 없어요. 먼저 두는 쪽은 판마다 바뀌어요(1판은 무작위).</li></ol>`,
  intro:{kick:'FINAL 03',slides:[
    {art:`<div class="tcard"><div class="kick">FINAL 03</div><div class="tt serif">우물고누</div><div class="ts">FINAL · 1:1 BOARD</div><div class="ln2"></div></div>`,line:'결승 보드, 세 번째 게임을 소개하겠습니다.'},
    {art:umMini(umS(0,1)+umS(3,1)+umS(1,0)+umS(4,0)),
     line:'우리 전통 놀이 우물고누입니다. 점 다섯 개짜리 판에 각자 말 두 개로 둡니다.',memo:'아래 동그라미가 우물입니다. 우물 양옆 사이로는 길이 없습니다.'},
    {art:umMini(umS(2,1)+umS(3,1)+umS(1,0)+umS(4,0)+umArrow(1,0)),
     line:'빈 점은 늘 하나. 차례마다 내 말 하나를 선을 따라 빈 점으로 옮깁니다.',memo:'뛰어넘기도, 잡기도 없습니다.'},
    {art:umMini(umS(0,1)+umS(2,1)+umS(1,0)+umS(4,0)+umNo(2.5,.5)+umNo(2.5,2.5)),
     line:'상대가 옮길 말이 하나도 없게 가두면 이깁니다.',memo:'빈 점 옆이 모두 내 말이면, 상대는 둘 곳이 없습니다.'},
    {art:umMini(umS(0,1)+umS(3,1)+umS(1,0)+umS(4,0)+umArrow(3,2,'#e0574d')+umNo(1,2)+umArrow(0,2)),
     line:'다만 판의 첫 수로는 우물 옆 말을 옮길 수 없습니다.',memo:'첫 수에 바로 가두는 것을 막는, 전해지는 규칙입니다.'},
    {art:`<div class="umul-vs"><div>${umStone(1)}${umStone(1)}<span>당신</span></div><b class="serif">3판 2선승</b><div>${umStone(0,'#c9a45c')}${umStone(0,'#c9a45c')}<span>상대</span></div></div>`,
     line:'그럼, 게임을 시작하겠습니다.',memo:'같은 판을 세 번째로 만드는 수는 둘 수 없습니다. 그래서 무승부가 없습니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.umul-wrap{display:flex;flex-direction:column;gap:8px}
.umul-info{display:flex;align-items:stretch;gap:6px}
.umul-side{flex:1 1 0;min-width:0;display:flex;align-items:center;gap:6px;border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:4px 7px;transition:border-color .2s,box-shadow .2s}
.umul-side.umul-turn{border-color:var(--gold2);box-shadow:0 0 0 1px rgba(236,210,154,.25),0 0 14px -4px rgba(236,210,154,.5)}
.umul-side .umul-st{width:22px;height:22px;flex:none}
.umul-side div{min-width:0;line-height:1.2}
.umul-side b{display:block;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.umul-side small{display:block;font-size:11px;color:var(--mu);white-space:nowrap}
.umul-mid{flex:none;display:grid;place-items:center;text-align:center;min-width:56px;line-height:1.15}
.umul-mid b{font-size:20px;color:var(--gold2);font-weight:900;letter-spacing:.04em}
.umul-mid small{font-size:11px;color:var(--mu)}
.umul-st{display:block;border-radius:50%;box-shadow:0 2px 4px rgba(0,0,0,.6)}
.umul-w{background:radial-gradient(circle at 35% 30%,#fff,#ddd5c2 60%,#a89f8a);border:1.5px solid #8f8572}
.umul-k{background:radial-gradient(circle at 35% 30%,#55525e,#26252c 60%,#121116);border:2px solid var(--c,var(--gold))}
.umul-dots{display:flex;justify-content:center;gap:6px;margin-top:2px}
.umul-dots i{width:9px;height:9px;border-radius:50%;border:1px solid var(--line)}
.umul-dots i.umul-me{background:var(--gold2);border-color:var(--gold2)}.umul-dots i.umul-op{background:var(--red);border-color:var(--red)}
.umul-bd{position:relative;width:100%;max-width:min(300px,calc(100vh - 340px));max-width:min(300px,calc(100dvh - 340px));aspect-ratio:1;margin:4px auto 0}
.umul-bd>svg{position:absolute;inset:0;width:100%;height:100%}
.umul-pt{position:absolute;width:28%;height:28%;transform:translate(-50%,-50%);border:0;background:none;padding:0;display:grid;place-items:center;border-radius:50%;-webkit-tap-highlight-color:transparent}
.umul-pt .umul-st{width:62%;height:62%;transition:transform .15s}
.umul-pt.umul-mv .umul-st{box-shadow:0 0 0 3px rgba(236,210,154,.5),0 0 12px rgba(236,210,154,.5);animation:umul-bob 1.2s infinite}
.umul-pt.umul-dst::after{content:"";width:22%;height:22%;border-radius:50%;background:var(--gold2);box-shadow:0 0 10px var(--gold2)}
.umul-pt.umul-last .umul-st{animation:umul-pop .35s}
.umul-pt.umul-last::before{content:"";position:absolute;inset:14%;border-radius:50%;border:2px solid rgba(236,210,154,.75)}
.umul-pt.umul-stuck .umul-st{box-shadow:0 0 0 3px var(--red),0 0 12px var(--red)}
@keyframes umul-pop{0%{transform:scale(.6)}70%{transform:scale(1.12)}100%{transform:scale(1)}}
@keyframes umul-bob{50%{transform:scale(1.07)}}
.umul-mini{width:min(240px,64vw);aspect-ratio:1;animation:fin .5s backwards}.umul-mini svg{width:100%;height:100%}
.umul-vs{display:flex;align-items:center;gap:16px}.umul-vs div{display:grid;grid-template-columns:auto auto;gap:6px;justify-items:center;font-size:13px;color:var(--mu);font-weight:700}
.umul-vs span:last-child{grid-column:1/3}.umul-vs .umul-st{width:40px;height:40px;animation:fin .5s backwards}.umul-vs b{font-size:16px;color:var(--gold);white-space:nowrap}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    const PL=ctx.players,me=PL.find(p=>p.me)||PL[0],op=PL.find(p=>p!==me),lv=op.lv||umLevel(op.type),line=k=>(UM_TALK[op.type]||UM_TALK.calc)[k];
    // 나는 늘 왼쪽(1), 상대는 오른쪽(2). 온라인 값은 자리 0이 왼쪽인 판 기준: 자리 1 기기는 좌우를 뒤집어(0↔1, 3↔4) 주고받는다
    const fl=me!==PL[0],mir=i=>fl?[1,0,2,4,3][i]:i;
    const f0=await ctx.act(null,'c',()=>ctx.R()<.5?1:2,{ok:v=>v===1||v===2}),M={wins:[0,0,0],games:0,first1:fl?3-f0:f0},res=[];
    const hit=v=>m=>m.f===mir(v[0])&&m.t===mir(v[1]);
    const ask=(pid,f)=>ctx.act(pid,'g'+M.games+'m'+S.ply,async()=>{const m=await f();return[mir(m.f),mir(m.t)]},
      {ok:v=>Array.isArray(v)&&v.length===2&&umMoves(S).some(hit(v))}).then(v=>umMoves(S).find(hit(v)));
    let S=umNew(M.first1),last=null,mv=new Set(),can=-1,stuck=new Set(),o=null,myN=0,sayT=0,tip=0,repTip=0;
    // 대사는 앞 줄을 읽을 시간(0.9초 + 글자당 0.04초)을 두고, 봇은 차례 띠에 '생각 중…'을 띄운 채 0.7~2초(계산 시간 포함) 뒤에 둔다
    const say=async(id,t)=>{const w=sayT-Date.now();if(w>0)await ctx.wait(w);ctx.say(id,t);sayT=Date.now()+900+40*t.length};
    const think=async f=>{const w=ctx.think(op.id);await ctx.wait(30);const m=f();await w;return m};
    ctx.body.innerHTML=`<div class="umul-wrap"><div class="umul-info"></div><div class="umul-bd">${umBoard()}<div class="umul-pts"></div></div></div>`;
    const wrap=ctx.body.firstChild,info=wrap.querySelector('.umul-info'),pts=wrap.querySelector('.umul-pts');
    wrap.appendChild(ctx.talk);
    const side=p=>{const q=p===1?me:op;return`<div class="umul-side${S.turn===p&&!o?' umul-turn':''}">${umStone(p===1,op.c)}<div><b>${esc(q.name)}</b><small>${S.first===p?'이 판 먼저':'이 판 나중'}</small></div></div>`};
    const draw=()=>{
      info.innerHTML=side(1)+`<div class="umul-mid"><b>${M.wins[1]} : ${M.wins[2]}</b><div class="umul-dots">${Array.from({length:UM_GAMES},(x,i)=>`<i class="${res[i]===1?'umul-me':res[i]===2?'umul-op':''}"></i>`).join('')}</div></div>`+side(2);
      pts.innerHTML=S.b.map((v,i)=>{let c='umul-pt';const[x,y]=UM_XY[i];
        if(last&&last.t===i)c+=' umul-last';if(mv.has(i))c+=' umul-mv';else if(i===can)c+=' umul-dst';else if(stuck.has(i))c+=' umul-stuck';
        return`<button class="${c}" data-p="${i}" style="left:${x/3*100}%;top:${y/3*100}%" aria-label="${['왼쪽 위','오른쪽 위','가운데','왼쪽 아래','오른쪽 아래'][i]} ${v?v===1?'내 말':'상대 말':'빈 점'}">${v?umStone(v===1,op.c):''}</button>`}).join('');
      ctx.pill(`${Math.min(M.games+1,UM_GAMES)}/${UM_GAMES}판 · ${S.ply}수`);
    };
    const myMove=()=>ctx.input(resolve=>{
      const ms=umMoves(S),t0=S.b.indexOf(0);mv=new Set(ms.map(m=>m.f));can=t0;
      // 빈 점 옆 내 말인데 못 옮기는 것 = 반복 금지(첫 수 규칙 말고)
      const ban=UM_ADJ[t0].filter(f=>S.b[f]===1&&!mv.has(f)&&!(S.ply===0&&UM_WELL.includes(f)));stuck=new Set(ban);draw();
      ctx.hint(S.ply===0?'옮길 말을 누르세요. 첫 수로는 우물 옆 말을 옮길 수 없어요.':ban.length?'빛나는 내 말을 누르세요. 빨간 말은 반복 금지예요.':'옮길 말을 누르세요. 빈 점으로 가요.');
      if(ban.length&&!repTip++)say(null,'빨간 말은 반복 금지에 걸려 옮길 수 없습니다.');
      pts.onclick=e=>{const t=e.target.closest('[data-p]');if(!t)return;const p=+t.dataset.p;if(!(p>=0&&p<5))return;
        const m=ms.find(m=>m.f===p||(m.t===p&&ms.length===1));
        if(m){pts.onclick=null;mv=new Set();can=-1;stuck=new Set();resolve(m)}
        else ctx.hint(ban.includes(p)?'빛나는 내 말을 누르세요. 그 말은 반복 금지예요.':p===can?'옮길 말을 누르세요. 두 말 모두 갈 수 있어요.':'빛나는 내 말을 누르세요.')};
    });
    draw();
    ctx.card({kick:'FINAL 03',big:'우물고누',sm:`3판 2선승 · 1판은 ${M.first1===1?'당신이':jo(op.name,'이','가')} 먼저`});
    await ctx.wait(1900);
    await say(null,`3판 2선승입니다. 1판은 ${M.first1===1?'당신이':jo(op.name,'이','가')} 먼저 둡니다.`);
    await say(op.id,line(0));
    while(Math.max(M.wins[1],M.wins[2])<UM_NEED){
      const first=M.games%2?3-M.first1:M.first1;S=umNew(first);last=null;stuck=new Set();o=null;
      if(M.games){draw();ctx.card({kick:'FINAL 03',big:`${M.games+1}판`,sm:`${M.wins[1]} : ${M.wins[2]} · ${first===1?'당신이':jo(op.name,'이','가')} 먼저`});await ctx.wait(1900)}
      draw();
      while(!(o=umOver(S))){
        let m;
        if(S.turn===1){
          if(!tip++&&!ctx.auto)await say(null,'빛나는 내 말을 누르면 빈 점으로 옮깁니다.'); // 첫 차례 한 번
          m=await ask(me.id,async()=>{if(ctx.auto){await ctx.wait(200);return umThink(S,umLevel(me.type),ctx.R)}return myMove()});myN++} // 관전: 내 자리 봇도 제 성격대로(12-18 점검 17번)
        else{ctx.hint('');mv=new Set();can=-1;draw();m=await ask(op.id,()=>think(()=>umThink(S,lv,ctx.R)))}
        ctx.hint('');S=umNext(S,m);last=m;draw();await ctx.wait(250);
      }
      M.games++;res.push(o);M.wins[o]++;
      stuck=new Set(S.b.map((v,i)=>v===3-o?i:-1).filter(i=>i>=0));
      draw();
      const more=Math.max(M.wins[1],M.wins[2])<UM_NEED;ctx.turn(null,`${M.wins[1]} : ${M.wins[2]}`);
      // 판 승패 알림. 경기가 끝나는 판이면 경기 승패 하나만
      ctx.flash(more?(o===1?'이 판 승리':'이 판 패배'):(o===1?'승리':'패배'),o===1?'good':'bad',`${M.wins[1]} : ${M.wins[2]}`);
      await say(null,`${o===1?op.name+'의':'당신의'} 말이 ${umRepOnly(S)?'반복 금지로 막혔':'갇혔'}습니다. ${o===1?'당신이':jo(op.name,'이','가')} 이 판을 가져갑니다.`);
      if(op.type!=='human'&&TK(1,M.games)()<.7)await say(op.id,line(o===2?1:2));
      if(ctx.auto)await ctx.wait(400);
      else await ctx.input(r=>{ctx.bar.innerHTML=`<button class="btn">${more?'다음 판':'결과 보기'}</button>`;ctx.bar.firstChild.onclick=()=>r()});
      ctx.bar.innerHTML='';
    }
    const w=umWinner(M),win=w===1;
    await say(null,`${M.wins[1]} 대 ${M.wins[2]}, ${win?'당신이':jo(op.name,'이','가')} 이겼습니다.`);
    ctx.card({kick:'FINAL 03',big:win?'승리':'패배',sm:`${M.wins[1]} : ${M.wins[2]}`});
    await ctx.wait(1900);
    ctx.done({order:win?['me',op.id]:[op.id,'me'],score:{me:M.wins[1],[op.id]:M.wins[2]},unit:'승',
      mine:[['이긴 판',M.wins[1]],['진 판',M.wins[2]],['둔 판',M.games],['내가 둔 수',myN+'수']]});
  }
});
})();

;// ── games/kalah.js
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

;// ── games/bid4.js
(()=>{
// CORE START — 경매 사목 규칙(화면과 상관없음). sim/bid4.test.js가 이 구간을 읽는다
// 5×5 판. 매 차례 둘이 몰래 칩을 걸고 많이 건 쪽이 돌 하나를 놓는다. 이긴 쪽이 건 칩은 상대에게 간다(칩 합은 늘 20).
// 같은 수면 ★를 가진 쪽이 이기고 ★는 상대에게 넘어간다. 한 줄 넷이면 승, 판이 다 차면 칩이 많은 쪽(같으면 ★) 승 → 무승부 없음
const B4_N=5,B4_K=4,B4_CH=10;
const B4_LINES=(()=>{const L=[],n=B4_N,k=B4_K;
  for(let r=0;r<n;r++)for(let c=0;c<n;c++)for(const[dr,dc]of[[0,1],[1,0],[1,1],[1,-1]]){
    const er=r+dr*(k-1),ec=c+dc*(k-1);if(er<0||er>=n||ec<0||ec>=n)continue;
    L.push(Array.from({length:k},(x,i)=>(r+dr*i)*n+c+dc*i))}
  return L})();
const B4_CL=Array.from({length:B4_N*B4_N},(x,i)=>B4_LINES.map((l,j)=>l.includes(i)?j:-1).filter(j=>j>=0)); // 칸마다 지나는 줄
function b4New(R,star){return{b:Array(B4_N*B4_N).fill(0),c:[0,B4_CH,B4_CH],star:star||(R()<.5?1:2),n:0,win:0,line:null,full:false,bidder:0,hist:[],lw:{1:null,2:null},pend:{}}}
const b4Ok=(S,p,x)=>Number.isInteger(x)&&x>=0&&x<=S.c[p];
// 입찰 공개: x1=1번(사람 쪽) 칩, x2=2번 칩. 이긴 쪽이 낸 칩은 상대에게, 같으면 ★ 주인이 이기고 ★는 넘어간다
function b4Bid(S,x1,x2){
  if(S.win||S.bidder)throw new Error('지금은 입찰 차례가 아님');
  const x=[0,x1,x2];for(const p of[1,2])if(!b4Ok(S,p,x[p]))throw new Error('잘못된 칩 '+x[p]);
  for(const p of[1,2])if(S.pend[p])b4Learn(S,p,x[3-p]); // 봇은 공개된 뒤에야 상대 입찰을 배운다
  const tie=x1===x2,w=tie?S.star:x1>x2?1:2,c0=S.c.slice();
  S.c[w]-=x[w];S.c[3-w]+=x[w];if(tie)S.star=3-w;
  const h={x1,x2,w,tie,c:c0,at:-1};S.hist.push(h);S.bidder=w;return h}
function b4Place(S,p,i){
  if(S.win||S.bidder!==p||!Number.isInteger(i)||i<0||i>=S.b.length||S.b[i])throw new Error('둘 수 없는 칸 '+i);
  S.b[i]=p;S.n++;S.bidder=0;S.hist[S.hist.length-1].at=i;
  for(const j of B4_CL[i]){const l=B4_LINES[j];if(l.every(k=>S.b[k]===p)){S.win=p;S.line=l;return S.win}}
  if(S.n===S.b.length){S.full=true;S.win=S.c[1]>S.c[2]?1:S.c[2]>S.c[1]?2:S.star}
  return S.win}
// 판 읽기: 내 돌만 있는 줄(1·2·3개 → 1·4·12점), 상대 돌만 있는 줄은 빼기. 바로 이기는 칸 수(tp 나, to 상대)
const B4_W=[0,1,4,12];
function b4Sum(b,p){let s=0;const wp=new Set(),wo=new Set();
  for(const l of B4_LINES){let a=0,o=0,e=-1;for(const k of l){if(b[k]===p)a++;else if(b[k])o++;else e=k}
    if(!o&&a){s+=B4_W[Math.min(a,3)];if(a===3)wp.add(e)}else if(!a&&o){s-=B4_W[Math.min(o,3)];if(o===3)wo.add(e)}}
  return{s,tp:wp.size,to:wo.size,full:b.every(x=>x)}}
// 바로 이기는 칸이 t개인 쪽(칩 a)이 매번 전부 걸 때 상대(칩 o)가 t번 연달아 막을 수 있는가
function b4Hold(t,a,o,starO){for(let i=0;i<t;i++){const need=a+(starO?0:1);if(o<need)return false;o-=need;a+=need;starO=false}return true}
// 이길 가능성(0~1). 다음은 늘 입찰이다
const B4_E={line:.09,chip:.16,thr:.55,star:.12};
function b4Eval(m,cp,co,starP){
  if(m.full)return cp>co||cp===co&&starP?1:0;
  if(m.tp&&m.to)return cp>co||cp===co&&starP?1:0; // 둘 다 한 칸만 남음: 다음 입찰을 이기는 쪽이 이긴다
  if(m.tp&&!b4Hold(m.tp,cp,co,!starP))return 1;
  if(m.to&&!b4Hold(m.to,co,cp,starP))return 0;
  const z=B4_E.line*m.s+B4_E.chip*(cp-co)+B4_E.thr*(m.tp-m.to)+B4_E.star*(starP?1:-1);
  return 1/(1+Math.exp(-z))}
// p가 놓을 수 있는 칸마다 값(칩·★는 지금 그대로)
function b4Cells(S,p){const o=3-p,out=[];
  for(let i=0;i<S.b.length;i++)if(!S.b[i]){S.b[i]=p;
    const win=B4_CL[i].some(j=>B4_LINES[j].every(k=>S.b[k]===p)),m=b4Sum(S.b,p);
    out.push({i,v:win?1:b4Eval(m,S.c[p],S.c[o],S.star===p),m,win});S.b[i]=0}
  return out}
// 봇 실력: s 강함 / m 보통(12-07 약함 없앰). t=입찰 무작위 폭, eps=비슷한 칸 폭, miss=엉뚱한 칸, learn=상대 버릇 배우기
const B4_LV={s:{t:.012,eps:.012,miss:0,learn:1},m:{t:.04,eps:.04,miss:.1,learn:.5}};
const b4Level=t=>({calc:'s',fox:'s'})[t]||'m'; // 12-07 노아·코코도 보통: 약함(w)은 어떻게 맞춰도 생각하는 사람에게 77~96% 짐
const B4_TILT={greedy:.03,bluff:.01,safe:-.015,coward:-.025}; // 성격: 크게 걸기(+)·작게 걸기(−). 12-07 노아·코코 작게 걸기를 반으로(사람이 읽고 싸게 이겨 80% 짐)
function b4Place1(S,p,R,lv){const L=B4_LV[lv]||B4_LV.m,cs=b4Cells(S,p);
  const w=cs.find(x=>x.win);if(w)return w.i;
  cs.sort((a,b)=>b.v-a.v);
  if(R()<L.miss)return cs[Math.floor(R()*Math.min(4,cs.length))].i;
  const top=cs.filter(x=>x.v>=cs[0].v-L.eps);return top[Math.floor(R()*top.length)].i}
const b4Best=(S,p)=>{const cs=b4Cells(S,p);let b=cs[0];for(const x of cs)if(x.win||x.v>b.v&&!b.win)b=x;return b};
// 값 표 M[b][x]: p가 b, 상대가 x를 걸었을 때 p의 이길 가능성(각자 가장 좋은 칸에 놓는다고 보고)
function b4Matrix(S,p){const o=3-p,cp=S.c[p],co=S.c[o],mb=b4Best(S,p),ob=b4Best(S,o);
  const om={s:-ob.m.s,tp:ob.m.to,to:ob.m.tp,full:ob.m.full};
  const M=[];for(let b=0;b<=cp;b++){const row=[];for(let x=0;x<=co;x++){
    const tie=b===x,wn=tie?S.star===p:b>x,st=tie?3-S.star:S.star;
    row.push(wn?(mb.win?1:b4Eval(mb.m,cp-b,co+b,st===p)):(ob.win?0:b4Eval(om,cp+x,co-x,st===p)))}M.push(row)}
  return M}
// 상대 입찰 짐작: 버릇 후보마다 분포, 지금까지 맞은 정도로 무게(공개된 입찰만 씀, 엿보지 않음)
const B4_HY={rat:1,uni:.5,zero:.3,all:.3,half:.3,same:.3,mir:.3,mir1:.3,ratio:.3};
function b4Pt(n,t){const d=[];let z=0;for(let x=0;x<=n;x++){const v=Math.exp(-((x-t)**2)/.6);d.push(v);z+=v}return d.map(v=>.88*v/z+.12/(n+1))}
function b4Hyp(S,p,M){const o=3-p,co=S.c[o],cp=S.c[p],last=S.hist[S.hist.length-1],H={};
  const ox=h=>p===1?h.x2:h.x1,px=h=>p===1?h.x1:h.x2,cl=v=>Math.max(0,Math.min(co,v));
  // 생각하는 상대: 내가 아무 수나 낸다고 보고 상대가 가장 좋은 수 근처
  const ev=[];for(let x=0;x<=co;x++){let s=0;for(let b=0;b<=cp;b++)s+=1-M[b][x];ev.push(s/(cp+1))}
  const mx=Math.max(...ev),ex=ev.map(v=>Math.exp((v-mx)/.02)),z=ex.reduce((a,b)=>a+b,0);H.rat=ex.map(v=>.9*v/z+.1/(co+1));
  H.uni=Array(co+1).fill(1/(co+1));H.zero=b4Pt(co,0);H.all=b4Pt(co,co);H.half=b4Pt(co,co/2);
  if(last){H.same=b4Pt(co,cl(ox(last)));H.mir=b4Pt(co,cl(px(last)));H.mir1=b4Pt(co,cl(px(last)+1))}
  const rs=S.hist.filter(h=>h.c[o]>0).map(h=>ox(h)/h.c[o]);if(rs.length)H.ratio=b4Pt(co,co*rs.reduce((a,b)=>a+b,0)/rs.length);
  return H}
function b4Learn(S,p,x){const P=S.pend[p];S.pend[p]=null;if(!S.lw[p])S.lw[p]={};
  for(const h in P)S.lw[p][h]=(S.lw[p][h]||0)+Math.log(Math.max(1e-3,P[h][x]||0))}
function b4Pred(S,p,H,learn){const co=S.c[3-p],lw=S.lw[p]||{},ks=Object.keys(H);
  const l=ks.map(h=>Math.log(B4_HY[h])+learn*(lw[h]||0)),mx=Math.max(...l),w=l.map(v=>Math.exp(v-mx)),z=w.reduce((a,b)=>a+b,0);
  const q=Array(co+1).fill(0);ks.forEach((h,j)=>H[h].forEach((v,x)=>q[x]+=w[j]/z*v));return q}
// 봇 입찰. 상대가 이번에 건 칩은 받지 않는다(엿보기 없음)
function b4Bot(S,p,R,type,lv){ // lv: 이 판만 단계(일곱 밤 결승) — 없으면 성격대로
  if(type==='bluff'&&S.c[p]&&R()<.12){b4Choose(S,p,R,B4_LV.m,0);return Math.floor(R()*(S.c[p]+1))} // 허세: 가끔 엉뚱하게(그래도 상대 입찰은 배운다)
  return b4Choose(S,p,R,B4_LV[lv]||B4_LV[b4Level(type)],B4_TILT[type]||0)}
function b4Choose(S,p,R,L,tilt){
  const cp=S.c[p];if(!cp){S.pend[p]=null;return 0}
  const M=b4Matrix(S,p),H=b4Hyp(S,p,M);S.pend[p]=H;
  const q=b4Pred(S,p,H,L.learn),ev=M.map((row,b)=>row.reduce((s,v,x)=>s+q[x]*v,0)+tilt*b/cp),mx=Math.max(...ev),w=ev.map(v=>Math.exp((v-mx)/L.t));
  let r=R()*w.reduce((a,b)=>a+b,0);for(let b=0;b<=cp;b++){r-=w[b];if(r<=0)return b}return cp}
// 봇끼리 한 판 / 3판 2선승. side={1:{type},2:{type}}. star=그 판 ★를 먼저 가진 쪽
const B4_NEED=2,B4_GAMES=3;
function b4Game(R,side,star){const S=b4New(R,star);let k=0;
  while(!S.win){const h=b4Bid(S,b4Bot(S,1,R,side[1].type,side[1].lv),b4Bot(S,2,R,side[2].type,side[2].lv));b4Place(S,h.w,b4Place1(S,h.w,R,B4_LV[side[h.w].lv]?side[h.w].lv:b4Level(side[h.w].type)));if(++k>40)throw new Error('끝나지 않음')}
  return S}
// 1판 ★는 무작위, 다음 판부터는 앞 판에서 진 쪽이 ★를 받는다
function b4Match(R,side){const M={wins:[0,0,0],games:0};let star=R()<.5?1:2;
  while(Math.max(M.wins[1],M.wins[2])<B4_NEED){const S=b4Game(R,side,star);M.games++;M.wins[S.win]++;star=3-S.win}
  return M}
const EXPORT={B4_N,B4_K,B4_CH,B4_NEED,B4_GAMES,B4_LINES,B4_CL,B4_LV,B4_E,b4New,b4Bid,b4Place,b4Sum,b4Hold,b4Eval,b4Cells,b4Level,b4Place1,b4Best,b4Matrix,b4Hyp,b4Pred,b4Bot,b4Choose,b4Game,b4Match};
// CORE END

const B4_TALK={ // 0 시작 · 1 봇이 판을 이김 · 2 봇이 판을 짐 · 3 입찰을 따냄
  greedy:['칩은 쓰라고 있는 거지.','한 줄 완성이다!','칩을 너무 아꼈나.','이 칸은 내 거야.'],
  safe:['칩은 아껴 두겠습니다.','휴, 겨우 이겼네요.','아이고, 막혔네요.','이번만 써 보죠.'],
  calc:['칩 흐름이 다 보입니다.','계산대로입니다.','흥미로운 입찰이군요.','적당한 값입니다.'],
  bluff:['난 전부 걸 거야.','봤지? 이게 배짱이야!','…일부러 져 준 거야.','겁먹었지?'],
  loyal:['정정당당하게 걸겠습니다.','한 판 얻었습니다.','좋은 판이었어요.','여기 두겠습니다.'],
  fox:['얼마 걸지 다 보여.','걸려들었네.','흠, 이번만 봐준다.','딱 한 끗 차이네.'],
  coward:['저, 조금만 걸게요…','어? 이겼다!','으앗, 안 돼…','제, 제가 이겼어요?'],
};
const b4St=(me,c)=>`<span class="bid4-st ${me?'bid4-w':'bid4-k'}"${me?'':` style="--c:${c}"`}></span>`;
// 소개용 작은 판: cells={칸:1|2}, hot=빛나는 칸
const b4Mini=(cells,hot=[],d=0)=>`<div class="bid4-mini" style="animation-delay:${d}ms">${Array.from({length:25},(x,i)=>`<i class="${hot.includes(i)?'bid4-hot':''}">${cells[i]?b4St(cells[i]===1,'#e0566f'):''}</i>`).join('')}</div>`;
const b4Chip=(t,c='')=>`<span class="bid4-chip ${c}">${t}</span>`;

LS.register({
  id:'bid4',title:'경매 사목',cat:'final',players:2,range:[2,2],
  desc:'차례 대신 몰래 칩을 걸어, 이긴 쪽이 돌을 놓는 사목. 건 칩은 상대에게. 3판 2선승.',
  sim(R,players){players=players.map(p=>({...p,type:p.type||'calc'})); // 나는 type이 없으면 calc
    const side={1:players[0],2:players[1]},M=b4Match(R,side),w=M.wins[1]>M.wins[2]?1:2;
    return{order:[side[w].id,side[3-w].id],score:{[side[1].id]:M.wins[1],[side[2].id]:M.wins[2]}}},
  goal:"돌 넷을 한 줄로 먼저(3판 2선승)",core:["차례 대신 매번 몰래 칩을 걸어요. 많이 건 쪽이 돌을 놓아요.","이긴 쪽이 건 칩은 상대에게 가요.","같은 수를 걸면 ★를 가진 쪽이 이기고 ★는 넘어가요."],
  ref:`<h4>걸기 결과</h4><table><tr><td>내가 더 많이 걸음</td><td>내가 돌을 놓고, 건 칩은 상대에게</td></tr><tr><td>상대가 더 많이 걸음</td><td>상대가 놓고, 상대가 건 칩이 나에게</td></tr><tr><td>같은 수</td><td>★ 가진 쪽이 이기고, ★는 상대에게 넘어가요</td></tr></table>
<p class="mu">진 쪽은 칩을 내지 않아요. 0개도 걸 수 있고, 둘의 칩 합은 늘 ${B4_CH*2}개예요.</p>
<h4>이기기</h4><p>● ● ● ● 가로·세로·대각선 한 줄 ${B4_K}개 (${B4_N}×${B4_N} 판)</p>
<ul><li>판이 다 차도 줄이 없으면 칩이 많은 쪽(같으면 ★ 주인)이 이겨요.</li><li>${B4_GAMES}판 ${B4_NEED}선승. 판마다 칩 ${B4_CH}개씩, 앞 판에서 진 쪽이 ★를 받아요.</li></ul>`,
  rules:`<ol><li>5×5 판에 돌을 놓아 <b>가로·세로·대각선 한 줄 넷</b>을 먼저 만들면 판을 이겨요.</li>
<li>차례는 없어요. 매번 둘이 <b>몰래 칩을 걸고</b>, 많이 건 쪽이 돌 하나를 놓아요. 0개도 걸 수 있어요.</li>
<li>이긴 쪽이 건 칩은 <b>상대에게</b> 가요. 진 쪽은 칩을 내지 않아요. 그래서 칩 합은 늘 20개예요.</li>
<li>같은 수를 걸면 <b>★</b>를 가진 쪽이 이기고, ★는 상대에게 넘어가요.</li>
<li>판이 다 차도 한 줄이 없으면 칩이 많은 쪽(같으면 ★ 주인)이 이겨요.</li>
<li><b>3판 2선승</b>. 판마다 칩 10개씩 다시 시작하고, 앞 판에서 진 쪽이 ★를 받아요(1판은 무작위).</li></ol>`,
  intro:{kick:'FINAL 05',slides:[
    {art:`<div class="tcard"><div class="kick">FINAL 05</div><div class="tt serif">경매 사목</div><div class="ts">FINAL · 1:1 BOARD</div><div class="ln2"></div></div>`,line:'결승 보드, 경매 사목을 소개하겠습니다.'},
    {art:b4Mini({6:1,12:1,18:1,24:1,7:2,8:2,13:2},[6,12,18,24]),
     line:'5×5 판에서 가로, 세로, 대각선으로 한 줄 넷을 먼저 만들면 이깁니다.'},
    {art:`<div class="bid4-demo"><div>${b4St(1)}${b4Chip('?','bid4-back')}</div><b class="serif">VS</b><div>${b4Chip('?','bid4-back')}${b4St(0,'#e0566f')}</div></div>`,
     line:'다만 차례가 없습니다. 매번 둘이 몰래 칩을 걸고, 많이 건 쪽이 돌 하나를 놓습니다.',memo:'처음 칩은 10개씩입니다. 0개도 걸 수 있습니다.'},
    {art:`<div class="tlw"><div class="tl"><span>나 3</span>vs<span>상대 5</span></div><div class="tlb">상대가 놓고, 칩 5개는 나에게</div></div>`,
     line:'이긴 쪽이 건 칩은 상대에게 갑니다.',memo:'크게 걸어 이길수록 상대가 부자가 됩니다. 칩 합은 늘 20개입니다.'},
    {art:`<div class="tlw"><div class="tl"><span>나 4 ★</span>vs<span>상대 4</span></div><div class="tlb">같으면 ★ 주인이 놓고, ★는 넘어갑니다</div></div>`,
     line:'같은 수를 걸면 ★를 가진 쪽이 이기고, ★는 상대에게 넘어갑니다.',memo:'판이 다 차면 칩이 많은 쪽이 이깁니다.'},
    {art:`<div class="bid4-demo"><div>${b4St(1)}<span>당신</span></div><b class="serif">3판 2선승</b><div>${b4St(0,'#e0566f')}<span>상대</span></div></div>`,
     line:'그럼, 게임을 시작하겠습니다.',memo:'판마다 칩은 10개로 다시 시작하고, 앞 판에서 진 쪽이 ★를 받습니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.bid4-wrap{display:flex;flex-direction:column;gap:8px}
.bid4-info{display:flex;align-items:stretch;gap:6px}
.bid4-side{flex:1 1 0;min-width:0;display:flex;align-items:center;gap:6px;border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:4px 7px;transition:border-color .2s,box-shadow .2s}
.bid4-side.bid4-on{border-color:var(--gold2);box-shadow:0 0 0 1px rgba(236,210,154,.25),0 0 14px -4px rgba(236,210,154,.5)}
.bid4-side>.bid4-st{width:22px;height:22px;flex:none}
.bid4-side div{min-width:0;line-height:1.2;flex:1}
.bid4-side b{display:block;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bid4-side small{display:block;font-size:11px;color:var(--mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.bid4-side small em{font-style:normal;color:var(--gold2);font-weight:800}
.bid4-side .bid4-bet{flex:none;min-width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-size:13px;font-weight:900;color:#1a140a;background:radial-gradient(circle at 35% 30%,#f6e3b2,#c9a45c);box-shadow:0 0 0 2px rgba(0,0,0,.4);animation:bid4-pop .35s}
.bid4-side .bid4-bet.bid4-lose{opacity:.45}
.bid4-mid{flex:none;display:grid;place-items:center;text-align:center;min-width:52px;line-height:1.15}
.bid4-mid b{font-size:20px;color:var(--gold2);font-weight:900;letter-spacing:.04em}
.bid4-dots{display:flex;justify-content:center;gap:6px;margin-top:2px}
.bid4-dots i{width:9px;height:9px;border-radius:50%;border:1px solid var(--line)}
.bid4-dots i.bid4-me{background:var(--gold2);border-color:var(--gold2)}.bid4-dots i.bid4-op{background:var(--red);border-color:var(--red)}
.bid4-st{display:block;border-radius:50%;box-shadow:0 2px 4px rgba(0,0,0,.6)}
.bid4-w{background:radial-gradient(circle at 35% 30%,#fff,#ddd5c2 60%,#a89f8a);border:1.5px solid #8f8572}
.bid4-k{background:radial-gradient(circle at 35% 30%,#55525e,#26252c 60%,#121116);border:2px solid var(--c,var(--red))}
.bid4-bd{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;width:100%;max-width:min(290px,calc(100vh - 360px));max-width:min(290px,calc(100dvh - 360px));min-width:220px;margin:0 auto;padding:6px;border:1px solid rgba(201,164,92,.35);border-radius:12px;background:#111015}
.bid4-c{aspect-ratio:1;min-width:0;padding:0;border:1px solid rgba(201,164,92,.18);border-radius:8px;background:#17161c;display:grid;place-items:center;position:relative;-webkit-tap-highlight-color:transparent}
.bid4-c .bid4-st{width:74%;height:74%}
.bid4-c.bid4-can{border-color:rgba(236,210,154,.55);background:#1f1b14;box-shadow:inset 0 0 12px rgba(236,210,154,.12)}
.bid4-c.bid4-can::after{content:"";width:16%;height:16%;border-radius:50%;background:rgba(236,210,154,.45)}
.bid4-c.bid4-last .bid4-st{animation:bid4-pop .35s}
.bid4-c.bid4-last::before{content:"";position:absolute;inset:6%;border-radius:8px;border:2px solid rgba(236,210,154,.7)}
.bid4-c.bid4-line{border-color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.4),0 0 14px rgba(236,210,154,.45)}
.bid4-c.bid4-line.bid4-lop{border-color:var(--red);box-shadow:0 0 0 2px rgba(224,87,77,.45),0 0 14px rgba(224,87,77,.45)}
.bid4-tip{font-size:11.5px;color:var(--mu);text-align:center;line-height:1.35;min-height:16px}
.bid4-tip b{color:var(--gold2)}
.bid4-pm{flex:none!important;width:48px;padding:0!important;font-size:22px!important}
.bid4-num{flex:none;width:58px;display:grid;place-items:center;align-content:center;line-height:1.05;border:1px solid var(--line);border-radius:8px;background:#121116}
.bid4-num b{font-size:22px;color:var(--gold2);font-weight:900}.bid4-num small{font-size:11px;color:var(--mu)}
@keyframes bid4-pop{0%{transform:scale(.6)}70%{transform:scale(1.12)}100%{transform:scale(1)}}
.bid4-mini{display:grid;grid-template-columns:repeat(5,34px);gap:4px;padding:6px;border:1px solid rgba(201,164,92,.35);border-radius:10px;background:#111015;animation:fin .5s backwards}
.bid4-mini i{height:34px;border-radius:6px;border:1px solid rgba(201,164,92,.18);background:#17161c;display:grid;place-items:center}
.bid4-mini i .bid4-st{width:26px;height:26px}.bid4-mini i.bid4-hot{border-color:var(--gold2);box-shadow:0 0 10px rgba(236,210,154,.45)}
.bid4-demo{display:flex;align-items:center;gap:16px}.bid4-demo div{display:grid;grid-template-columns:auto auto;gap:8px;align-items:center;justify-items:center;font-size:13px;color:var(--mu);font-weight:700}
.bid4-demo .bid4-st{width:40px;height:40px;animation:fin .5s backwards}.bid4-demo b{font-size:16px;color:var(--gold);white-space:nowrap}.bid4-demo span:last-child:not(.bid4-chip){grid-column:1/3}
.bid4-chip{display:grid;place-items:center;width:40px;height:40px;border-radius:50%;font-weight:900;font-size:17px;color:#1a140a;background:radial-gradient(circle at 35% 30%,#f6e3b2,#c9a45c)}
.bid4-chip.bid4-back{color:#b9a0f5;background:repeating-linear-gradient(45deg,#17151f,#17151f 4px,#1d1a27 4px,#1d1a27 8px);border:1px solid #b9a0f5}
@media (max-width:359px){.bid4-mini{grid-template-columns:repeat(5,30px)}.bid4-mini i{height:30px}.bid4-mini i .bid4-st{width:22px;height:22px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    const PL=ctx.players,me=PL.find(p=>p.me)||PL[0],op=PL.find(p=>p!==me),lv=B4_LV[op.lv]?op.lv:b4Level(op.type),line=k=>(B4_TALK[op.type]||B4_TALK.calc)[k];
    // 편은 화면 기준(나 1, 상대 2). 첫 ★ 주인은 심판 값(자리 0이 1인 기준) → 자리 1 기기는 1↔2를 바꿔 읽는다
    const G=p=>me!==PL[0]?3-p:p,M={wins:[0,0,0],games:0},res=[];let star0=G(await ctx.act(null,'c',()=>ctx.R()<.5?1:2,{ok:v=>v===1||v===2}));
    let S=b4New(ctx.R,star0),last=-1,can=false,bet=null,sayT=0,tip=0,myBids=0,myStones=0,pick=1;
    const nm=p=>p===1?'당신':op.name,sub=p=>p===1?'당신이':jo(op.name,'이','가'),toWho=p=>p===1?'당신에게':op.name+'에게';
    // 대사는 앞 줄을 읽을 시간(0.9초 + 글자당 0.04초)을 두고
    const say=async(id,t)=>{const w=sayT-Date.now();if(w>0)await ctx.wait(w);ctx.say(id,t);sayT=Date.now()+900+40*t.length};
    ctx.body.innerHTML=`<div class="bid4-wrap"><div class="bid4-info"></div><div class="bid4-bd"></div><div class="bid4-tip"></div></div>`;
    const wrap=ctx.body.firstChild,info=wrap.querySelector('.bid4-info'),bd=wrap.querySelector('.bid4-bd'),tipEl=wrap.querySelector('.bid4-tip');
    wrap.appendChild(ctx.talk);
    const side=(p,on)=>{const q=p===1?me:op,b=bet&&bet[p]!=null?`<span class="bid4-bet${bet.w!==p?' bid4-lose':''}" aria-label="건 칩 ${bet[p]}개">${bet[p]}</span>`:'';
      return`<div class="bid4-side${on?' bid4-on':''}">${b||b4St(p===1,op.c)}<div><b>${esc(q.name)}</b><small>${ctx.ico('chip',null,'칩')} <em>${S.c[p]}</em>${S.star===p?' · ★':''}</small></div></div>`}; // 건 칩은 돌 자리에(320 폭에서 글자가 밀리지 않게)
    const draw=(on=0)=>{
      info.innerHTML=side(1,on===1)+`<div class="bid4-mid"><b>${M.wins[1]} : ${M.wins[2]}</b><div class="bid4-dots">${Array.from({length:B4_GAMES},(x,i)=>`<i class="${res[i]===1?'bid4-me':res[i]===2?'bid4-op':''}"></i>`).join('')}</div></div>`+side(2,on===2);
      bd.innerHTML=S.b.map((v,i)=>{let c='bid4-c';if(i===last)c+=' bid4-last';if(can&&!v)c+=' bid4-can';if(S.line&&S.line.includes(i))c+=' bid4-line'+(S.win===2?' bid4-lop':'');
        return`<button class="${c}" data-i="${i}"${can&&!v?'':' tabindex="-1"'} aria-label="${Math.floor(i/5)+1}행 ${i%5+1}열 ${v?v===1?'내 돌':'상대 돌':'빈칸'}">${v?b4St(v===1,op.c):''}</button>`}).join('');
      ctx.pill(`${Math.min(M.games+1,B4_GAMES)}/${B4_GAMES}판 · ${S.n}수`);
    };
    // 내 입찰: − / 숫자 / + / 걸기
    const myBid=()=>ctx.input(resolve=>{
      pick=Math.max(0,Math.min(S.c[1],pick));
      ctx.bar.innerHTML=`<button class="btn ghost bid4-pm" aria-label="하나 줄이기">−</button><div class="bid4-num" aria-live="polite"><b></b><small>/ ${S.c[1]}개</small></div><button class="btn ghost bid4-pm" aria-label="하나 늘리기">+</button><button class="btn bid4-go"></button>`;
      const [dn,,up,go]=ctx.bar.children,num=ctx.bar.querySelector('.bid4-num b');
      const show=()=>{num.textContent=pick;go.textContent=`칩 ${pick}개 걸기`;dn.disabled=pick<=0;up.disabled=pick>=S.c[1]};show();
      dn.onclick=()=>{if(pick>0){pick--;show()}};up.onclick=()=>{if(pick<S.c[1]){pick++;show()}};
      go.onclick=()=>{if(b4Ok(S,1,pick)){ctx.bar.innerHTML='';resolve(pick)}};
      ctx.hint(`걸 칩 수를 정하고 걸기를 누르세요. 많이 건 쪽이 돌을 놓아요.`);
    });
    const myPlace=()=>ctx.input(resolve=>{
      can=true;draw(1);ctx.hint('돌을 놓을 빈칸을 누르세요.');
      bd.onclick=e=>{const t=e.target.closest('[data-i]');if(!t)return;const i=+t.dataset.i;if(!(i>=0&&i<25)||S.b[i])return;bd.onclick=null;can=false;resolve(i)};
    });
    draw();
    ctx.card({kick:'FINAL 05',big:'경매 사목',sm:`3판 2선승 · 칩 10개씩 · ★ ${star0===1?'당신':op.name}`});
    await ctx.wait(1900);
    await say(null,'3판 2선승입니다. 매번 몰래 칩을 걸고, 많이 건 쪽이 돌을 놓습니다.');
    await say(op.id,line(0));
    while(Math.max(M.wins[1],M.wins[2])<B4_NEED){
      if(M.games){S=b4New(ctx.R,star0);last=-1;bet=null;draw();ctx.card({kick:'FINAL 05',big:`${M.games+1}판`,sm:`${M.wins[1]} : ${M.wins[2]} · ★ ${star0===1?'당신':op.name}`});await ctx.wait(1900)}
      draw();
      while(!S.win){
        ctx.picked(null);bet=null;draw();ctx.turn(null,'몰래 칩을 거는 중');
        if(!tip++&&!ctx.auto)await say(null,'이긴 쪽이 건 칩은 상대에게 갑니다. 같으면 ★ 주인이 이깁니다.');
        tipEl.innerHTML=`많이 건 쪽이 놓고, 그 칩은 상대에게 · 같으면 <b>★ ${esc(S.star===1?'당신':op.name)}</b>`;
        // 몰래 동시에: 내 것부터 정하고(온라인이면 방장만 모아 두었다가 둘 다 낸 뒤 공개) 상대를 기다린다
        const bk='b'+M.games+'n'+S.n;
        const x1=await ctx.act(me.id,bk,async()=>{if(ctx.auto){await ctx.wait(150);return me.type?b4Bot(S,1,ctx.R,me.type):b4Choose(S,1,ctx.R,B4_LV.m,0)}return myBid()},{secret:true,ok:x=>b4Ok(S,1,x)});
        ctx.hint('');myBids++;
        // 상대는 내 입찰을 보지 않고 고른다. 둘 다 고르면 공개
        ctx.picked(me.id);const x2=await ctx.act(op.id,bk,async()=>{await ctx.think(op.id,700+ctx.R()*900);return b4Bot(S,2,ctx.R,op.type,op.lv)},{secret:true,ok:x=>b4Ok(S,2,x)});ctx.picked(op.id);
        const h=b4Bid(S,x1,x2);bet={1:x1,2:x2,w:h.w};pick=x1;draw(h.w);
        const pay=h.w===1?x1:x2;
        if(h.tie)ctx.flash('동점','',`★ 주인 ${sub(h.w)} 놓습니다`);
        await say(null,h.tie?`둘 다 ${x1}개, ★를 가진 ${h.w===1?'당신이':jo(op.name,'이','가')} 놓습니다.`:`당신 ${x1} : ${op.name} ${x2}. ${sub(h.w)} 놓습니다.`);
        if(pay)await say(null,`칩 ${pay}개는 ${toWho(3-h.w)} 갑니다.${h.tie?' ★도 넘어갑니다.':''}`);
        else if(h.tie)await say(null,'★는 넘어갑니다.');
        let at;const pk='p'+M.games+'n'+S.n,pok={ok:i=>Number.isInteger(i)&&i>=0&&i<25&&!S.b[i]};
        if(h.w===1){at=await ctx.act(me.id,pk,async()=>{if(ctx.auto){await ctx.wait(200);return b4Place1(S,1,ctx.R,me.type?b4Level(me.type):'s')}return myPlace()},pok);myStones++} // 관전: 내 자리 봇도 제 성격대로(12-18 점검 17번)
        else{if(op.type!=='human'&&TK(1,M.games,S.n)()<.3)say(op.id,line(3));at=await ctx.act(op.id,pk,async()=>{const w=ctx.think(op.id);await ctx.wait(30);const m=b4Place1(S,2,ctx.R,lv);await w;return m},pok)}
        ctx.hint('');b4Place(S,h.w,at);last=at;can=false;draw(h.w);await ctx.wait(350);
      }
      const o=S.win;M.games++;res.push(o);M.wins[o]++;star0=3-o;draw();
      const more=Math.max(M.wins[1],M.wins[2])<B4_NEED;ctx.turn(null,`${M.wins[1]} : ${M.wins[2]}`);
      ctx.flash(more?(o===1?'이 판 승리':'이 판 패배'):(o===1?'승리':'패배'),o===1?'good':'bad',`${M.wins[1]} : ${M.wins[2]}`);
      await say(null,S.full?`판이 다 찼습니다. 칩이 ${S.c[1]===S.c[2]?'같아 ★를 가진 ':'많은 '}${sub(o)} 이 판을 가져갑니다.`:`${sub(o)} 한 줄 넷을 만들었습니다. 이 판은 ${nm(o)}의 것입니다.`);
      if(op.type!=='human'&&TK(2,M.games)()<.7)await say(op.id,line(o===2?1:2));
      if(ctx.auto)await ctx.wait(400);
      else await ctx.input(r=>{ctx.bar.innerHTML=`<button class="btn">${more?'다음 판':'결과 보기'}</button>`;ctx.bar.firstChild.onclick=()=>r()});
      ctx.bar.innerHTML='';
    }
    const win=M.wins[1]>M.wins[2];
    await say(null,`${M.wins[1]} 대 ${M.wins[2]}, ${win?'당신이':jo(op.name,'이','가')} 이겼습니다.`);
    ctx.card({kick:'FINAL 05',big:win?'승리':'패배',sm:`${M.wins[1]} : ${M.wins[2]}`});
    await ctx.wait(1900);
    ctx.done({order:win?['me',op.id]:[op.id,'me'],score:{me:M.wins[1],[op.id]:M.wins[2]},unit:'승',
      mine:[['이긴 판',M.wins[1]],['진 판',M.wins[2]],['입찰',myBids+'번'],['놓은 돌',myStones+'개']]});
  }
});
})();

;// ── games/seize.js
(()=>{
// CORE START — 의자 쟁탈 규칙(화면과 상관없음). sim/seize.test.js가 이 구간을 읽는다
// 5×5 판. 의자 9개(가운데 3점 + 판마다 흩어 놓는 1점 넷·2점 넷, 합 15점). 말은 각자 하나, 맞은편 구석(0, 24)에서 시작.
// 매 라운드 둘이 몰래 '제자리 또는 위·아래·왼쪽·오른쪽 한 칸'을 고르고 함께 움직인다.
// 같은 칸으로 가면 부딪혀 둘 다 제자리. 의자 칸에 들어가면 그 의자를 차지(상대 의자면 빼앗음). 14라운드 뒤 점수 합이 큰 쪽 승
const SZ_N=5,SZ_RD=14,SZ_MID=12,SZ_MOVES=['S','U','D','L','R'];
const szRC=i=>[Math.floor(i/SZ_N),i%SZ_N],szD=(a,b)=>{const[r1,c1]=szRC(a),[r2,c2]=szRC(b);return Math.abs(r1-r2)+Math.abs(c1-c2)};
function szDest(i,m){const[r,c]=szRC(i);return m==='S'?i:m==='U'?(r?i-SZ_N:-1):m==='D'?(r<SZ_N-1?i+SZ_N:-1):m==='L'?(c?i-1:-1):m==='R'?(c<SZ_N-1?i+1:-1):-1}
const szMoves=(S,p)=>SZ_MOVES.filter(m=>szDest(S.pos[p],m)>=0);
// 의자 놓기: 가운데·출발 구석을 뺀 칸 아무 데나 8개(1점 넷·2점 넷). 두 구석에서 잰 거리 이득(점수×(상대 거리−내 거리))의 합이 0이 될 때까지 다시 뽑는다(평균 17번)
// 12-07 전엔 점대칭 판이라 같은 수를 따라 두는 두 사람이 늘 비겼다(같은 규칙끼리 92~100% 무승부)
const SZ_CELLS=[...Array(SZ_N*SZ_N).keys()].filter(i=>i&&i!==24&&i!==SZ_MID);
const szAdv=val=>val.reduce((a,v,i)=>a+v*(szD(24,i)-szD(0,i)),0);
function szNew(R){
  const val=Array(SZ_N*SZ_N).fill(0);
  do{val.fill(0);const at=shuffle(SZ_CELLS.slice(),R).slice(0,8),vs=shuffle([1,1,1,1,2,2,2,2],R);at.forEach((i,k)=>{val[i]=vs[k]})}while(szAdv(val));
  val[SZ_MID]=3;
  return{R,val,own:Array(SZ_N*SZ_N).fill(0),pos:[0,0,24],round:0,hist:[],lw:{1:null,2:null},pend:{}}}
const szScore=(S,p)=>S.val.reduce((a,v,i)=>a+(S.own[i]===p?v:0),0);
// 한 라운드: m1=1번(사람 쪽), m2=2번의 이동
function szStep(S,m1,m2){
  if(S.round>=SZ_RD)throw new Error('이미 끝남');
  const d=[0,szDest(S.pos[1],m1),szDest(S.pos[2],m2)];if(d[1]<0||d[2]<0)throw new Error('갈 수 없는 칸');
  for(const p of[1,2])if(S.pend[p])szLearn(S,p,p===1?m2:m1); // 봇은 공개된 뒤에야 상대 이동을 배운다
  const from=S.pos.slice(),bump=d[1]===d[2],cap=[];
  if(!bump){S.pos=[0,d[1],d[2]];for(const p of[1,2]){const i=S.pos[p];if(S.val[i]&&S.own[i]!==p){cap.push({p,i,v:S.val[i],stole:S.own[i]===3-p});S.own[i]=p}}}
  S.round++;const h={m:[0,m1,m2],from,to:S.pos.slice(),bump,cap};S.hist.push(h);return h}
// 이긴 쪽: 끝날 때 가진 의자 점수 합, 같으면 가운데 3점 의자 주인, 그래도 없으면 끝날 때 가운데에 더 가까이 있는 쪽, 거리도 같으면 0(무승부)
function szWinner(S){const a=szScore(S,1),b=szScore(S,2),n=p=>szD(S.pos[p],SZ_MID);return a>b?1:b>a?2:S.own[SZ_MID]||(n(1)<n(2)?1:n(2)<n(1)?2:0)}
// 끝까지 어림: 둘 다 '가장 값진 의자(빼앗으면 두 배)÷거리'로 한 칸씩 간다고 보고 남은 라운드를 굴려 끝날 때 점수 차(p 기준)
// 마지막에 가진 의자만 세므로 일찍 잡은 의자는 빼앗기기 쉽다 → 봇은 막판에 잡으려고 자리를 잡는다(음악이 멈출 때 앉아 있는 쪽이 임자)
function szAim(val,own,pos,p,left,block=-1){let best=-1,bs=0; // block=버티는 상대가 앉은 칸(못 들어감)
  for(let i=0;i<val.length;i++)if(val[i]&&own[i]!==p&&i!==block){const d=szD(pos,i);if(d>left)continue;const g=(own[i]?2:1)*val[i]/(d+.5);if(g>bs){bs=g;best=i}}
  return best}
function szToward(a,b){if(b<0||a===b)return'S';const[r1,c1]=szRC(a),[r2,c2]=szRC(b);
  return Math.abs(r2-r1)>=Math.abs(c2-c1)?(r2>r1?'D':'U'):(c2>c1?'R':'L')}
// still=굴려 보는 동안 제자리에 있는 쪽(늘 제자리에 버티는 상대로 보일 때)
function szRoll(val,own0,pos0,left,p,still=0){const own=own0.slice(),pos=pos0.slice(),hd=()=>{let s=0;for(let i=0;i<val.length;i++)s+=own[i]===p?val[i]:own[i]?-val[i]:0;return s};
  let hs=hd();
  for(let t=left;t>0;t--){const d=[0,0,0];for(const q of[1,2])d[q]=q===still?pos[q]:szDest(pos[q],szToward(pos[q],szAim(val,own,pos[q],q,t,still?pos[still]:-1)));
    if(d[1]!==d[2]){pos[1]=d[1];pos[2]=d[2];for(const q of[1,2])if(val[pos[q]])own[pos[q]]=q}hs+=hd()}
  return hd()+(own[SZ_MID]===p?.5:own[SZ_MID]?-.5:.25*Math.sign(szD(pos[3-p],SZ_MID)-szD(pos[p],SZ_MID)))+SZ_HOLD*hs/(left+1)} // 같은 점수면 가운데 주인(없으면 가운데에 가까운 쪽)이 이기므로 반 점(¼점). 끝 점수가 같으면 일찍·오래 가진 쪽(머뭇거리지 않게)
const SZ_HOLD=.3;
// 값 표 Q[a][b]: p가 a, 상대가 b로 움직였을 때 끝까지 어림한 점수 차(p 기준)
function szMatrix(S,p,still=0){const o=3-p,ma=szMoves(S,p),mb=szMoves(S,o),left=SZ_RD-S.round-1;
  const Q=ma.map(a=>mb.map(b=>{const d=[0,0,0];d[p]=szDest(S.pos[p],a);d[o]=szDest(S.pos[o],b);
    const own=S.own.slice(),pos=S.pos.slice();
    if(d[1]!==d[2]){pos[1]=d[1];pos[2]=d[2];for(const q of[1,2])if(S.val[pos[q]])own[pos[q]]=q}
    return szRoll(S.val,own,pos,left,p,still)}));
  return{Q,ma,mb}}
// 상대 이동 짐작: 버릇 후보마다 분포, 지금까지 맞은 정도로 무게(공개된 이동만 씀)
const SZ_HY={rat:1,uni:.5,near:.4,big:.3,stay:.2,chase:.2,same:.2,mir:.2};
function szHyp(S,p,T){const o=3-p,{Q,ma,mb}=T,n=mb.length,H={},last=S.hist[S.hist.length-1],left=SZ_RD-S.round;
  const pt=m=>{const k=mb.indexOf(m);return mb.map((x,j)=>(j===k?.8:0)+(k<0?1:.2)/n)};
  const ev=mb.map((b,j)=>-ma.reduce((s,a,i)=>s+Q[i][j],0)/ma.length),mx=Math.max(...ev),ex=ev.map(v=>Math.exp((v-mx)/.5)),z=ex.reduce((a,b)=>a+b,0);
  H.rat=ex.map(v=>.9*v/z+.1/n);H.uni=mb.map(()=>1/n);
  H.near=pt(szToward(S.pos[o],szAim(S.val,S.own,S.pos[o],o,left)));
  let bi=-1;for(let i=0;i<S.val.length;i++)if(S.val[i]&&S.own[i]!==o&&(bi<0||S.val[i]>S.val[bi]||S.val[i]===S.val[bi]&&szD(S.pos[o],i)<szD(S.pos[o],bi)))bi=i;
  H.big=pt(szToward(S.pos[o],bi));H.stay=pt('S');H.chase=pt(szToward(S.pos[o],S.pos[p]));
  if(last){H.same=pt(last.m[o]);H.mir=pt(last.m[p])}
  return H}
function szLearn(S,p,m){const P=S.pend[p];S.pend[p]=null;if(!S.lw[p])S.lw[p]={};const k=P.mb.indexOf(m);if(k<0)return;
  for(const h in P.H)S.lw[p][h]=(S.lw[p][h]||0)+Math.log(Math.max(1e-3,P.H[h][k]))}
// 봇 실력: s 강함 / m 보통 / w 약함. t=무작위 폭(점수 차 단위), miss=아무 데나, learn=상대 버릇 배우기
const SZ_LV={s:{t:.25,eps:.3,miss:0,learn:1},m:{t:.6,eps:.3,miss:.08,learn:.5},w:{t:.85,eps:.3,miss:.13,learn:.25}}; // eps: 최선과 이만큼 안쪽인 수는 똑같이 무작위
const szLevel=t=>({calc:'s',fox:'s',safe:'w',coward:'w'})[t]||'m';
// 성격: 욕심=가장 큰 의자 쪽, 여우=빼앗기 좋아함, 겁쟁이=상대 옆으로 안 감
function szTilt(S,p,type,m){const d=szDest(S.pos[p],m),o=3-p;
  if(type==='fox')return S.own[d]===o?.4:0;
  if(type==='coward')return d!==S.pos[p]&&szD(d,S.pos[o])<=1?-.5:0;
  if(type==='greedy'){let bi=-1;for(let i=0;i<S.val.length;i++)if(S.val[i]&&S.own[i]!==p&&(bi<0||S.val[i]>S.val[bi]))bi=i;return bi>=0&&szD(d,bi)<szD(S.pos[p],bi)?.4:0}
  return 0}
function szChoose(S,p,R,L,type){
  let T=szMatrix(S,p);const H=szHyp(S,p,T);S.pend[p]={H,mb:T.mb};
  if(R()<L.miss)return T.ma[Math.floor(R()*T.ma.length)];
  const lw=S.lw[p]||{},ks=Object.keys(H),l=ks.map(h=>Math.log(SZ_HY[h])+L.learn*(lw[h]||0)),mx=Math.max(...l),w=l.map(v=>Math.exp(v-mx)),z=w.reduce((a,b)=>a+b,0);
  let q=T.mb.map((x,j)=>ks.reduce((s,h,k)=>s+w[k]/z*H[h][j],0));
  const h2=S.hist.slice(-2);if(w[ks.indexOf('stay')]/z>.5||h2.length===2&&h2.every(h=>h.m[3-p]==='S')){T=szMatrix(S,p,3-p);q=T.mb.map(b=>b==='S'?1:0)} // 상대가 늘(또는 두 번 잇달아) 제자리에 버티면 이번에도·끝까지 그렇게 본다
  const ev=T.ma.map((a,i)=>T.Q[i].reduce((s,v,j)=>s+q[j]*v,0)+szTilt(S,p,type,a)),top=Math.max(...ev),e0=(L.eps||0)+(S.round<3?.4:0),ws=ev.map(v=>v>=top-e0?1:Math.exp((v-top+e0)/L.t));
  let r=R()*ws.reduce((a,b)=>a+b,0);for(let i=0;i<ws.length;i++){r-=ws[i];if(r<=0)return T.ma[i]}return T.ma[T.ma.length-1]}
// 봇 이동. 상대가 이번에 고른 이동은 받지 않는다(엿보기 없음). 처음 세 라운드는 비슷한 수의 폭을 넓혀 판마다 길이 달라지게
const szBot=(S,p,R,type,lv)=>szChoose(S,p,R,SZ_LV[lv||szLevel(type)],type); // lv: 이 판만 단계(일곱 밤 결승) — 없으면 성격대로
function szGame(R,side){const S=szNew(R);while(S.round<SZ_RD)szStep(S,szBot(S,1,R,side[1].type,side[1].lv),szBot(S,2,R,side[2].type,side[2].lv));return S}
const szTie=(o,draw)=>draw?[{ids:o.slice()}]:[]; // 비기면 공개 무작위로 가른 두 사람 — 돌림판용(12-19)
const EXPORT={szTie,SZ_N,SZ_RD,SZ_MID,SZ_MOVES,SZ_LV,SZ_CELLS,szAdv,szRC,szD,szDest,szMoves,szNew,szScore,szStep,szWinner,szAim,szToward,szRoll,szMatrix,szHyp,szLevel,szChoose,szBot,szGame};
// CORE END

const SZ_TALK={ // 0 시작 · 1 봇이 이김 · 2 봇이 짐 · 3 봇이 빼앗음 · 4 부딪힘
  greedy:['큰 의자는 다 내 거야.','전부 내 의자다!','의자가 모자랐어.','그 의자, 내가 가져간다.','비켜, 내 자리야!'],
  safe:['가까운 의자부터 챙길게요.','휴, 지켜냈네요.','아이고, 다 뺏겼네요.','이 정도는 가져가도 되죠?','어이쿠, 부딪혔네요.'],
  calc:['동선은 이미 계산했습니다.','예상대로입니다.','흥미로운 움직임이었군요.','빈틈이 보였습니다.','같은 계산을 했군요.'],
  bluff:['난 가운데로 간다. 진짜야.','봤지? 다 내 의자야!','…일부러 양보한 거야.','봤냐, 이게 실력이야!','내가 거기 갈 줄 알았지?'],
  loyal:['정정당당하게 가겠습니다.','좋은 승부였습니다.','제가 졌습니다. 인정합니다.','미안하지만 가져가겠습니다.','같은 생각이었네요.'],
  fox:['어디로 갈지 다 보여.','걸려들었네.','흠, 이번만 봐준다.','네 의자, 잘 쓸게.','거기 올 줄 알았어.'],
  coward:['저, 저는 구석에 있을게요…','어? 제가 이겼어요?','으앗, 안 돼…','죄, 죄송해요!','으악, 부딪혔다!'],
};
const SZ_GO={U:'위로',D:'아래로',L:'왼쪽으로',R:'오른쪽으로'};
const szSt=(me,c)=>`<span class="seize-st ${me?'seize-w':'seize-k'}"${me?'':` style="--c:${c}"`}></span>`;
// 소개용 작은 판: ch={칸:[점수,주인]}, pc={칸:1|2}, hot=빛나는 칸
const szMini=(ch,pc={},hot=[])=>`<div class="seize-mini">${Array.from({length:25},(x,i)=>{const c=ch[i];
  return`<i class="${c?'seize-ch'+(c[1]?' seize-o'+c[1]:''):''}${hot.includes(i)?' seize-hot':''}">${c?`<b>${c[0]}</b>`:''}${pc[i]?szSt(pc[i]===1,'#e0566f'):''}</i>`}).join('')}</div>`;
const SZ_DEMO={12:[3,0],6:[2,0],3:[2,0],13:[2,0],18:[2,0],10:[1,0],7:[1,0],21:[1,0],14:[1,0]}; // 거리 이득 합 0인 배치 예

LS.register({
  id:'seize',title:'의자 쟁탈',cat:'final',players:2,range:[2,2],
  desc:'둘이 동시에 몰래 움직여 의자를 차지하고 빼앗는 1:1 수읽기. 끝날 때 가진 의자만 셉니다.',
  sim(R,players){players=players.map(p=>({...p,type:p.type||'calc'})); // 나는 type이 없으면 calc
    const side={1:players[0],2:players[1]},S=szGame(R,side),w=szWinner(S),a=szScore(S,1),b=szScore(S,2);
    const order=w===2||(!w&&R()<.5)?[side[2].id,side[1].id]:[side[1].id,side[2].id];
    return{order,tie:szTie(order,!w),score:{[side[1].id]:a,[side[2].id]:b},draw:!w}},
  goal:"끝날 때 의자 점수를 더 많이",core:["둘이 몰래 갈 칸(한 칸 또는 제자리)을 골라 함께 움직여요.","의자에 들어가면 차지하고, 상대 의자에 들어가면 빼앗아요.","같은 칸으로 가면 둘 다 제자리로. 앉아 버티면 지켜요."],
  ref:`<h4>움직임</h4><p>위·아래·왼쪽·오른쪽 한 칸, 또는 제자리. 둘이 몰래 골라 함께 움직여요.</p>
<table><tr><td>빈 의자에 들어감</td><td>차지</td></tr><tr><td>상대 의자에 들어감</td><td>빼앗음</td></tr><tr><td>둘이 같은 칸으로</td><td>부딪혀 둘 다 제자리(의자에 앉아 버티면 지켜요)</td></tr></table>
<h4>의자 점수</h4><p>가운데 3점 1개 · 2점 4개 · 1점 4개. 가운데 말고는 판마다 자리가 달라요.</p>
<h4>끝</h4><p>${SZ_RD}라운드 뒤 가진 의자 점수 합 → 같으면 가운데 의자 주인 → 없으면 가운데에 더 가까운 쪽 → 그래도 같으면 무승부</p>`,
  rules:`<ol><li>5×5 판에 의자 9개가 있어요. 가운데는 <b>3점</b>, 나머지 1점 넷·2점 넷은 <b>판마다 다르게</b> 흩어 놓아요. 두 구석에서 잰 거리로 따지면 양쪽이 공평해요.</li>
<li>말은 각자 하나, 맞은편 구석에서 시작해요.</li>
<li>매 라운드 둘이 <b>몰래</b> 갈 칸을 골라요(위·아래·왼쪽·오른쪽 한 칸 또는 제자리). 그리고 함께 움직여요.</li>
<li>의자 칸에 들어가면 그 의자를 <b>차지</b>해요. 상대 의자에 들어가면 <b>빼앗아요</b>.</li>
<li>둘이 <b>같은 칸</b>으로 가면 부딪혀 둘 다 제자리로 돌아가요. 그래서 의자에 버티고 앉아 있으면 지킬 수 있어요.</li>
<li><b>14라운드</b>가 끝날 때 <b>가지고 있는</b> 의자 점수 합이 큰 쪽이 이겨요. 같으면 가운데 의자 주인, 주인이 없으면 끝날 때 <b>가운데에 더 가까이</b> 있는 쪽이 이겨요. 거리도 같으면 무승부예요.</li></ol>`,
  intro:{kick:'FINAL 06',slides:[
    {art:`<div class="tcard"><div class="kick">FINAL 06</div><div class="tt serif">의자 쟁탈</div><div class="ts">FINAL · 1:1 BOARD</div><div class="ln2"></div></div>`,line:'결승 보드, 의자 쟁탈을 소개하겠습니다.'},
    {art:szMini(SZ_DEMO,{0:1,24:2},[12]),line:'5×5 판에 점수가 다른 의자 아홉 개가 있습니다.',memo:'가운데 의자가 3점, 나머지는 1점이나 2점입니다. 놓이는 자리는 판마다 다릅니다.'},
    {art:szMini(SZ_DEMO,{0:1,24:2},[1,5,0,19,23,24]),line:'매 라운드 두 분이 몰래 갈 칸을 고르고, 함께 움직입니다.',memo:'위, 아래, 왼쪽, 오른쪽 한 칸. 또는 제자리입니다.'},
    {art:szMini({...SZ_DEMO,6:[2,1],13:[2,2]},{6:1,13:2},[6,13]),line:'의자 칸에 들어가면 그 의자를 차지합니다. 상대 의자도 빼앗을 수 있습니다.'},
    {art:szMini({...SZ_DEMO,12:[3,1]},{12:1,17:2},[12]),line:'같은 칸으로 가면 부딪혀 둘 다 제자리로 돌아갑니다.',memo:'그래서 의자에 버티고 앉아 있으면 지킬 수 있습니다.'},
    {art:`<div class="tlw"><div class="tl"><span>14라운드</span>›<span>끝날 때 가진 의자</span></div><div class="tlb">같으면 가운데 의자 주인, 없으면 가운데에 가까운 쪽</div></div>`,
     line:'그럼, 게임을 시작하겠습니다.',memo:'14라운드가 끝날 때 가지고 있는 의자만 셉니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.seize-wrap{display:flex;flex-direction:column;gap:8px}
.seize-info{display:flex;align-items:stretch;gap:6px}
.seize-side{flex:1 1 0;min-width:0;display:flex;align-items:center;gap:6px;border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:4px 7px}
.seize-side.seize-me{border-color:rgba(236,210,154,.4)}
.seize-side>.seize-st{width:22px;height:22px;flex:none}
.seize-side div{min-width:0;line-height:1.2;flex:1}
.seize-side b{display:block;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.seize-side small{display:block;font-size:11px;color:var(--mu);white-space:nowrap}
.seize-side em{flex:none;font-style:normal;font-size:20px;font-weight:900;color:var(--gold2)}.seize-side.seize-op em{color:#ff9c94}
.seize-mid{flex:none;display:grid;place-items:center;text-align:center;min-width:50px;line-height:1.15}
.seize-mid b{font-size:17px;color:var(--gold2);font-weight:900}.seize-mid small{font-size:11px;color:var(--mu)}
.seize-st{display:block;border-radius:50%;box-shadow:0 2px 5px rgba(0,0,0,.7)}
.seize-w{background:radial-gradient(circle at 35% 30%,#fff,#ddd5c2 60%,#a89f8a);border:1.5px solid #8f8572}
.seize-k{background:radial-gradient(circle at 35% 30%,#55525e,#26252c 60%,#121116);border:2px solid var(--c,var(--red))}
.seize-bd{position:relative;width:100%;max-width:min(300px,calc(100vh - 350px));max-width:min(300px,calc(100dvh - 350px));min-width:225px;aspect-ratio:1;margin:0 auto;padding:5px;border:1px solid rgba(201,164,92,.35);border-radius:12px;background:#111015}
.seize-g{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;width:100%;height:100%}
.seize-c{min-width:0;padding:0;border:1px solid rgba(255,255,255,.06);border-radius:8px;background:#16151b;display:grid;place-items:center;position:relative;-webkit-tap-highlight-color:transparent}
.seize-c svg{position:absolute;width:56%;height:56%;opacity:.55}
.seize-c b{position:absolute;right:3px;bottom:1px;font-size:12px;font-weight:900;color:#e0c180;line-height:1.1}
.seize-c.seize-ch{background:#1d1a14;border-color:rgba(201,164,92,.3)}
.seize-c.seize-o1{background:linear-gradient(180deg,#3a301c,#241d10);border-color:var(--gold2)}.seize-c.seize-o1 b{color:var(--gold2)}.seize-c.seize-o1 svg{opacity:.9}
.seize-c.seize-o2{background:linear-gradient(180deg,#3a1a1c,#22100f);border-color:var(--red)}.seize-c.seize-o2 b{color:#ff9c94}.seize-c.seize-o2 svg{opacity:.9}
.seize-c.seize-can{box-shadow:inset 0 0 0 2px rgba(236,210,154,.55);cursor:pointer}
.seize-c.seize-can::after{content:"";position:absolute;width:18%;height:18%;border-radius:50%;background:rgba(236,210,154,.55)}
.seize-c.seize-sel{box-shadow:inset 0 0 0 3px var(--gold2),0 0 14px rgba(236,210,154,.5)}
.seize-c.seize-flip{animation:seize-flip .5s}
.seize-pw{position:absolute;width:calc((100% - 10px) / 5 * .62);aspect-ratio:1;transform:translate(-50%,-50%);transition:left .42s ease,top .42s ease;pointer-events:none;z-index:2}
.seize-pw .seize-st{width:100%;height:100%}
.seize-pw.seize-bump{animation:seize-shake .45s}
.seize-tip{font-size:11.5px;color:var(--mu);text-align:center;line-height:1.35;min-height:16px}.seize-tip b{color:var(--gold2)}
@keyframes seize-shake{20%{margin-left:-5px}40%{margin-left:5px}60%{margin-left:-4px}80%{margin-left:3px}}
@keyframes seize-flip{0%{transform:scale(1)}40%{transform:scale(1.12)}100%{transform:scale(1)}}
.seize-mini{display:grid;grid-template-columns:repeat(5,36px);gap:4px;padding:5px;border:1px solid rgba(201,164,92,.35);border-radius:10px;background:#111015;animation:fin .5s backwards}
.seize-mini i{height:36px;border-radius:7px;border:1px solid rgba(255,255,255,.06);background:#16151b;position:relative;display:grid;place-items:center}
.seize-mini i b{position:absolute;right:3px;bottom:1px;font-size:11px;font-weight:900;color:#e0c180;font-style:normal}
.seize-mini i.seize-ch{background:#1d1a14;border-color:rgba(201,164,92,.3)}
.seize-mini i.seize-o1{background:#3a301c;border-color:var(--gold2)}.seize-mini i.seize-o2{background:#3a1a1c;border-color:var(--red)}
.seize-mini i.seize-hot{box-shadow:0 0 0 2px rgba(236,210,154,.6),0 0 10px rgba(236,210,154,.4)}
.seize-mini i .seize-st{width:24px;height:24px}
@media (max-width:359px){.seize-mini{grid-template-columns:repeat(5,32px)}.seize-mini i{height:32px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    const PL=ctx.players,me=PL.find(p=>p.me)||PL[0],op=PL.find(p=>p!==me),lv=op.lv||szLevel(op.type),line=k=>(SZ_TALK[op.type]||SZ_TALK.calc)[k];
    // 판은 화면 기준(나 1·왼쪽 위 0번 칸). 온라인 값은 자리 0이 1인 판 기준: 자리 1 기기는 판을 180도 돌려(칸 24-i, 위↔아래·왼쪽↔오른쪽) 읽는다
    const S=szNew(await ctx.rs('s')),fl=me!==PL[0],RM={S:'S',U:'D',D:'U',L:'R',R:'L'},gm=m=>fl?RM[m]:m;
    if(fl)S.val=S.val.map((v,i)=>S.val[24-i]);
    const mv=(pid,p,f)=>ctx.act(pid,'m'+S.round,async()=>gm(await f()),{secret:true,ok:v=>szMoves(S,p).includes(gm(v))}).then(gm);
    let sel=null,can=[],sayT=0,tip=0,flips=new Set(),bumped=false,myCaps=0,mySteal=0,myBump=0;
    const nm=p=>p===1?'당신':op.name,sub=p=>p===1?'당신이':jo(op.name,'이','가');
    const say=async(id,t)=>{const w=sayT-Date.now();if(w>0)await ctx.wait(w);ctx.say(id,t);sayT=Date.now()+900+40*t.length};
    ctx.body.innerHTML=`<div class="seize-wrap"><div class="seize-info"></div><div class="seize-bd"><div class="seize-g"></div><span class="seize-pw" data-p="1">${szSt(1)}</span><span class="seize-pw" data-p="2">${szSt(0,op.c)}</span></div><div class="seize-tip"></div></div>`;
    const wrap=ctx.body.firstChild,info=wrap.querySelector('.seize-info'),g=wrap.querySelector('.seize-g'),tipEl=wrap.querySelector('.seize-tip'),pw=[0,...wrap.querySelectorAll('.seize-pw')];
    wrap.appendChild(ctx.talk);
    const chairs=p=>S.own.filter((o,i)=>o===p&&S.val[i]).length;
    const side=p=>{const q=p===1?me:op;return`<div class="seize-side ${p===1?'seize-me':'seize-op'}">${szSt(p===1,op.c)}<div><b>${esc(q.name)}</b><small>의자 ${chairs(p)}개</small></div><em>${szScore(S,p)}</em></div>`};
    const xy=i=>{const[r,c]=szRC(i);return[(c+.5)/5*100,(r+.5)/5*100]};
    const draw=()=>{
      info.innerHTML=side(1)+`<div class="seize-mid"><b>${Math.min(S.round+1,SZ_RD)}/${SZ_RD}</b><small>라운드</small></div>`+side(2);
      g.innerHTML=S.val.map((v,i)=>{let c='seize-c';if(v)c+=' seize-ch';if(S.own[i])c+=' seize-o'+S.own[i];if(can.includes(i))c+=' seize-can';if(i===sel)c+=' seize-sel';if(flips.has(i))c+=' seize-flip';
        const[r,cc]=szRC(i);return`<button class="${c}" data-i="${i}"${can.includes(i)?'':' tabindex="-1"'} aria-label="${r+1}행 ${cc+1}열${v?` ${v}점 의자${S.own[i]?S.own[i]===1?' 내 것':' 상대 것':''}`:''}${S.pos[1]===i?' 내 말':''}${S.pos[2]===i?' 상대 말':''}">${v?CHAIR+`<b>${v}</b>`:''}</button>`}).join('');
      for(const p of[1,2]){const[x,y]=xy(S.pos[p]);pw[p].style.left=`calc(5px + (100% - 10px) * ${x/100})`;pw[p].style.top=`calc(5px + (100% - 10px) * ${y/100})`}
      ctx.pill(`${Math.min(S.round+1,SZ_RD)}/${SZ_RD} 라운드`);
    };
    const myMove=()=>ctx.input(resolve=>{
      const ms=szMoves(S,1);can=ms.map(m=>szDest(S.pos[1],m));sel=null;draw();
      ctx.bar.innerHTML='<button class="btn" disabled>갈 칸을 누르세요</button>';const go=ctx.bar.firstChild;
      ctx.hint('빛나는 칸을 눌러 갈 곳을 고르세요. 내 칸을 누르면 제자리예요.');
      g.onclick=e=>{const t=e.target.closest('[data-i]');if(!t)return;const i=+t.dataset.i;if(!can.includes(i))return;sel=i;draw();
        go.disabled=false;go.textContent=i===S.pos[1]?'제자리에 있기':`${SZ_GO[ms[can.indexOf(i)]]} 가기`};
      go.onclick=()=>{if(sel==null||!can.includes(sel))return;const m=ms[can.indexOf(sel)];g.onclick=null;can=[];sel=null;ctx.bar.innerHTML='';resolve(m)};
    });
    draw();
    ctx.card({kick:'FINAL 06',big:'의자 쟁탈',sm:`${SZ_RD}라운드 · 의자 9개 · 합 15점`});
    await ctx.wait(1900);
    await say(null,'둘이 동시에 몰래 움직입니다. 의자에 들어가면 차지합니다.');
    await say(op.id,line(0));
    while(S.round<SZ_RD){
      ctx.picked(null);flips=new Set();draw();
      const left=SZ_RD-S.round;
      tipEl.innerHTML=left===1?'<b>마지막 라운드</b> · 끝날 때 가진 의자만 셉니다':`끝날 때 가진 의자만 셉니다 · 남은 라운드 <b>${left}</b>`;
      if(!tip++&&!ctx.auto)await say(null,'빛나는 칸을 눌러 갈 곳을 고르십시오. 상대도 몰래 고릅니다.');
      const m1=await mv(me.id,1,async()=>{if(ctx.auto){await ctx.wait(150);return szBot(S,1,ctx.R,me.type||'loyal')}return myMove()}); // 관전: 내 자리 봇도 제 성격대로(12-18 점검 17번)
      ctx.hint('');
      // 상대는 내 이동을 보지 않고 고른다(몰래 동시에, 내 것부터). 둘 다 고르면 함께 움직인다
      ctx.picked(me.id);const m2=await mv(op.id,2,async()=>{await ctx.think(op.id,700+ctx.R()*900);return szBot(S,2,ctx.R,op.type,lv)});ctx.picked(op.id);
      const h=szStep(S,m1,m2);
      if(h.bump){ // 부딪힘: 같은 칸까지 반쯤 갔다가 제자리로
        const d=szDest(h.from[1],m1),[x,y]=xy(d);for(const p of[1,2]){if(h.from[p]===d)continue;const[fx,fy]=xy(h.from[p]);pw[p].style.left=`calc(5px + (100% - 10px) * ${(fx+(x-fx)*.45)/100})`;pw[p].style.top=`calc(5px + (100% - 10px) * ${(fy+(y-fy)*.45)/100})`}
        await ctx.wait(420);for(const p of[1,2]){pw[p].classList.remove('seize-bump');void pw[p].offsetWidth;pw[p].classList.add('seize-bump')}}
      h.cap.forEach(c=>flips.add(c.i));draw();await ctx.wait(450);
      const mine=h.cap.find(c=>c.p===1),his=h.cap.find(c=>c.p===2);
      if(mine){myCaps++;if(mine.stole)mySteal++}if(h.bump)myBump++;
      if(his&&his.stole)ctx.flash('빼앗김','bad',`${his.v}점 의자`);else if(mine&&mine.stole)ctx.flash('빼앗음','good',`${mine.v}점 의자`);else if(h.bump)ctx.flash('부딪힘','',`둘 다 제자리`);
      const ln=[];
      if(h.bump)ln.push('부딪혔습니다. 둘 다 제자리로 돌아갑니다.');
      for(const c of h.cap)ln.push(`${sub(c.p)} ${c.v}점 의자를 ${c.stole?'빼앗았':'차지했'}습니다.`);
      if(!ln.length)ln.push(`${jo(op.name,'은','는')} ${m2==='S'?'제자리에 있었습니다':SZ_GO[m2]+' 갔습니다'}.`);
      await say(null,ln.join(' '));
      if(his&&his.stole&&op.type!=='human'&&TK(1,S.round)()<.6)await say(op.id,line(3));else if(h.bump&&!bumped&&op.type!=='human'&&TK(2,S.round)()<.6){bumped=true;await say(op.id,line(4))}
      await ctx.wait(ctx.auto?100:500);
    }
    const w=szWinner(S),a=szScore(S,1),b=szScore(S,2),tieMid=a===b;
    draw();ctx.turn(null,w===1?'당신 승리':w===2?op.name+' 승리':'무승부');
    ctx.flash(w===1?'승리':w===2?'패배':'무승부',w===1?'good':w===2?'bad':'',`${a} : ${b}`);
    await say(null,tieMid?(w?`${a} 대 ${b} 동점. ${S.own[SZ_MID]?'가운데 의자 주인':'가운데에 더 가까운'} ${sub(w)} 이깁니다.`:`${a} 대 ${b}, 가운데까지 거리도 같아 무승부입니다.`):`${a} 대 ${b}, ${sub(w)} 이겼습니다.`);
    if(w&&op.type!=='human'&&TK(3)()<.8)await say(op.id,line(w===2?1:2));
    if(ctx.auto)await ctx.wait(400);
    else await ctx.input(r=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>r()});
    ctx.bar.innerHTML='';
    const order=w===2||(!w&&(await ctx.rs('dr'))()<.5)?[op.id,'me']:['me',op.id];
    ctx.done({order,tie:szTie(order,!w),draw:!w,score:{me:a,[op.id]:b},unit:'점',note:'점수가 같고 가운데 의자 주인도 없으며, 가운데까지 거리도 같아 무승부입니다.',
      mine:[['의자 점수',a+'점'],['차지',myCaps+'번'],['빼앗음',mySteal+'번'],['부딪힘',myBump+'번']]});
  }
});
})();

;// ── games/linkduel.js
(()=>{
// CORE START — 선 잇기 대결 규칙(화면과 상관없음, sim/linkduel.test.js가 이 구간을 읽는다)
// 12-07 규칙 손질(시험으로 확인): 처음 안대로 '아무 숫자나 열거나 닫기'면 홀수 번째 수를 두는 후공은 늘 '열린 숫자의 짝을 증명 자리에 놓는' 안전한 수가 있어
// 10번째 말까지 놓고 95~100% 이겼다(강한 봇끼리). 그래서 역할을 나눴다: 선공=닫는 쪽(1을 열고, 그 뒤로는 먼저 열린 숫자의 짝만 놓아 자리를 조인다),
// 후공=여는 쪽(2·3·4·5를 차례로 열고 마지막에 5의 짝을 놓는다). 여는 수만 막힐 수 있어서, 막힌 칸이 2~4개면 넉넉해 후공이 늘 이겼고 12~14개에서 반반이 됐다(강한 봇끼리 600판 49%)
const LD_N=6,LD_K=5,LD_WIN=2,LD_T=60; // 6×6 판, 숫자 1~5 두 개씩, 2판 먼저 이기면 승, 사람 증명 60초
const LD_SEQ=[[0,1],[1,2],[0,1],[1,3],[0,2],[1,4],[0,3],[1,5],[0,4],[1,5]]; // [놓는 쪽(0 선공·1 후공), 숫자]
const LD_BLK=[12,14]; // 막힌 칸 수(2~4면 여는 자리가 늘 남아 후공 100%)
const ldNbs={};
const ldNb=n=>ldNbs[n]||(ldNbs[n]=Array.from({length:n*n},(x,c)=>{const r=[],i=c%n;if(c>=n)r.push(c-n);if(i>0)r.push(c-1);if(i<n-1)r.push(c+1);if(c<n*n-n)r.push(c+n);return r}));
const ldMd=(n,a,b)=>Math.abs(a%n-b%n)+Math.abs((a/n|0)-(b/n|0));
// 판: -1 막힌 칸, 0 빈 칸, k 숫자 말. 막힌 칸은 무작위(대칭 아님), 빈 칸은 한 덩어리
function ldBoard(R,n=LD_N){
  for(;;){const N=n*n,b=new Int8Array(N),k=LD_BLK[0]+Math.floor(R()*(LD_BLK[1]-LD_BLK[0]+1));
    for(let i=0;i<k;){const c=Math.floor(R()*N);if(!b[c]){b[c]=-1;i++}}
    const NB=ldNb(n),seen=new Uint8Array(N),st=[b.indexOf(0)];seen[st[0]]=1;let m=1;
    while(st.length){const x=st.pop();for(const y of NB[x])if(!b[y]&&!seen[y]){seen[y]=1;m++;st.push(y)}}
    if(m===N-k)return b}
}
// 판 상태: first=선공(0·1), cnt=놓인 말 수, pos[k]=k가 놓인 칸들
function ldNew(R,first=0,n=LD_N){return{n,b:ldBoard(R,n),pos:Array.from({length:LD_K+1},()=>[]),cnt:0,first}}
// 이번에 놓을 말: who=놓을 사람(0·1), role=0 선공·1 후공, k=숫자, open=첫 말인가
function ldStep(S){const q=LD_SEQ[S.cnt];if(!q)return null;return{who:q[0]?1-S.first:S.first,role:q[0],k:q[1],open:!S.pos[q[1]].length}}
const ldFull=S=>S.cnt>=LD_SEQ.length;
function ldLegal(S,c){const n=S.n,st=ldStep(S);
  if(!st||!Number.isInteger(c)||c<0||c>=n*n||S.b[c]!==0)return false;
  return st.open||!ldNb(n)[S.pos[st.k][0]].includes(c)} // 같은 숫자 두 말은 바로 옆 금지
function ldMoves(S){const N=S.n*S.n,ms=[];for(let c=0;c<N;c++)if(ldLegal(S,c))ms.push(c);return ms}
function ldPlace(S,c){if(!ldLegal(S,c))throw new Error('놓을 수 없는 자리 '+c);const k=ldStep(S).k,b=S.b.slice();b[c]=k;
  return{n:S.n,b,pos:S.pos.map((p,i)=>i===k?[...p,c]:p),cnt:S.cnt+1,first:S.first}}
// 판정기: 모든 쌍을 서로 겹치지 않는 길로 이을 수 있나. 짝 없는 숫자는 '말-빈칸-빈칸'(셋째 칸이 짝 자리, 바로 옆이 아님)으로 충분하다
// 같은 판이면 길은 늘 '자기와 닿지 않는 길'로 줄일 수 있어서 그런 길만 찾는다. 돌려줌 {ok:true,paths:{k:[칸…]}} · {ok:false} · {ok:null}(cap 넘음)
function ldSolve(S,cap=60000){
  const n=S.n,N=n*n,NB=ldNb(n),occ=new Uint8Array(N),onP=new Uint8Array(N),comp=new Int16Array(N),q=new Int16Array(N),size=[];
  for(let c=0;c<N;c++)if(S.b[c])occ[c]=1;
  const items=[];
  for(let k=1;k<S.pos.length;k++){const p=S.pos[k];if(p.length===2)items.push({k,a:p[0],b:p[1],d:ldMd(n,p[0],p[1])});else if(p.length===1)items.push({k,s:1,a:p[0],d:99})}
  items.sort((x,y)=>x.d-y.d); // 가까운 쌍부터, 짝 없는 숫자는 끝에
  const label=()=>{comp.fill(-1);size.length=0;for(let c=0;c<N;c++)if(!occ[c]&&comp[c]<0){let h=0,t=0;q[t++]=c;comp[c]=size.length;while(h<t){const x=q[h++];for(const y of NB[x])if(!occ[y]&&comp[y]<0){comp[y]=size.length;q[t++]=y}}size.push(t)}};
  const link=(a,b)=>{if(NB[a].includes(b))return true;for(const x of NB[a])if(!occ[x]){const g=comp[x];for(const y of NB[b])if(!occ[y]&&comp[y]===g)return true}return false};
  const stub=p=>NB[p].some(x=>!occ[x]&&size[comp[x]]>=2);
  const rest=(i,h,t)=>{label();if(h>=0&&!link(h,t))return false;for(let j=i;j<items.length;j++){const it=items[j];if(it.s?!stub(it.a):!link(it.a,it.b))return false}return true};
  let nodes=0;const STOP={},paths={};
  const rec=i=>{
    if(i===items.length)return true;
    const it=items[i];
    if(it.s){for(const x of NB[it.a])if(!occ[x]){occ[x]=1;
        for(const y of NB[x])if(!occ[y]){if(++nodes>cap)throw STOP;occ[y]=1;
          if(rest(i+1,-1,-1)&&rec(i+1)){paths[it.k]=[it.a,x,y];return true}occ[y]=0}
        occ[x]=0}
      return false}
    onP[it.a]=i+1;const pth=[it.a],r=ext(i,it,pth);onP[it.a]=0;return r};
  const ext=(i,it,pth)=>{
    if(++nodes>cap)throw STOP;
    const h=pth[pth.length-1],t=it.b;
    if(NB[h].includes(t)){if(rest(i+1,-1,-1)&&rec(i+1)){paths[it.k]=[...pth,t];return true}return false} // 끝이 바로 옆이면 닫기만
    const cs=[];
    for(const x of NB[h])if(!occ[x]){let ch=false;for(const y of NB[x])if(y!==h&&onP[y]===i+1){ch=true;break}if(!ch)cs.push(x)}
    cs.sort((x,y)=>ldMd(n,x,t)-ldMd(n,y,t));
    for(const x of cs){occ[x]=1;onP[x]=i+1;pth.push(x);
      if(rest(i+1,x,t)&&ext(i,it,pth))return true;
      pth.pop();onP[x]=0;occ[x]=0}
    return false};
  try{label();if(!rest(0,-1,-1))return{ok:false,nodes};return rec(0)?{ok:true,paths,nodes}:{ok:false,nodes}}
  catch(e){if(e!==STOP)throw e;return{ok:null,nodes}}
}
// 판정 결과 기억(같은 상태를 여러 번 묻는다)
const ldMemo=new WeakMap();
function ldJudge(S,cap=60000){const m=ldMemo.get(S);if(m&&(m.ok!==null||m.cap>=cap))return m;const r=ldSolve(S,cap);r.cap=cap;ldMemo.set(S,r);return r}
// 빠른 판정: 놓기 전 판의 길 sol과 새 말이 안 부딪히면 새로 찾지 않고 바로 '이어짐'을 보인다
function ldQuick(S2,k,c,sol){
  const n=S2.n,NB=ldNb(n),used=new Uint8Array(n*n);
  for(const j in sol)if(+j!==k)for(const x of sol[j])used[x]=1;
  if(used[c])return null;
  const p=S2.pos[k],ok=x=>S2.b[x]===0&&!used[x];
  if(p.length===1){for(const x of NB[c])if(ok(x))for(const y of NB[x])if(ok(y))return{...sol,[k]:[c,x,y]};return null}
  const prev=new Int16Array(n*n).fill(-2),qq=[p[0]];prev[p[0]]=-1;
  for(let h=0;h<qq.length&&prev[c]===-2;h++)for(const d of NB[qq[h]])if(prev[d]===-2&&(d===c||ok(d))){prev[d]=qq[h];qq.push(d)}
  if(prev[c]===-2)return null;const path=[];for(let x=c;x!==-1;x=prev[x])path.push(x);
  return{...sol,[k]:path.reverse()}}
// c에 놓은 뒤에도 이을 수 있나: {S2, ok:true/false/null(모름)}. 찾은 길은 기억해 다음 판정에 쓴다
function ldSafe(S,c,cap=4000){
  const k=ldStep(S).k,S2=ldPlace(S,c),J=ldJudge(S);
  if(J.ok){const p=ldQuick(S2,k,c,J.paths);if(p){ldMemo.set(S2,{ok:true,paths:p,cap:1e9});return{S2,ok:true}}}
  return{S2,ok:ldJudge(S2,cap).ok}}
// 새 숫자를 열 자리(이번 차례가 첫 말일 때 기준): 지금 길과 안 부딪히고 '말-빈칸-빈칸'이 남는 칸 수(빠른 어림, 아래쪽 값)
function ldRoomQ(S){const J=ldJudge(S);if(!J.ok)return 0;const n=S.n,N=n*n,NB=ldNb(n),used=new Uint8Array(N);
  for(const j in J.paths)for(const x of J.paths[j])used[x]=1;const ok=x=>S.b[x]===0&&!used[x];let r=0;
  for(let c=0;c<N;c++)if(ok(c)&&NB[c].some(x=>ok(x)&&NB[x].some(y=>y!==c&&ok(y))))r++;
  return r}
// 정확한 '여는 자리' 수(lim개 찾으면 멈춤). 이번 차례가 첫 말일 때만
function ldRoom(S,lim=99){let r=0;for(const c of ldMoves(S)){if(ldSafe(S,c,20000).ok!==false&&++r>=lim)break}return r}
// 봇 실력. err: 판정 없이 아무 데나 둘 확률, miss: 막힌 판을 못 알아챌 확률, cry: 이어지는 판에 '막혔다'를 외칠 확률(빈칸이 적을 때),
// d: 몇 수 앞까지 읽나(다음 '여는 수'까지), w: 수마다 읽는 후보 수, noise: 비슷한 수 섞기
const LD_LV={
  s:{err:.03,miss:.06,cry:0,d:3,w:4,noise:.06}, // 12-07 4수 앞이면 생각하는 사람이 경기 10%만 이김(기준 20~35%)
  m:{err:.07,miss:.18,cry:.03,d:2,w:4,noise:.08},
  w:{err:.04,miss:.25,cry:.05,d:2,w:3,noise:.14}, // 12-07 1수 앞·실수 14%면 생각하는 사람에게 경기 83% 짐(기준 75% 이하)
  h:{err:.05,miss:.12,cry:0,d:2,w:4,noise:.06}, // 시험의 '생각하는 사람' 잣대(봇 단계를 바꿔도 그대로)
};
const ldLevel=t=>({calc:'s',fox:'s',safe:'w',coward:'w'})[t]||'m';
// 짝을 멀리(벽) 놓는 버릇: 욕심·여우는 멀리, 겁쟁이·짠돌이는 가까이
const LD_FAR={greedy:.8,calc:.5,fox:.7,bluff:.6,loyal:.4,safe:.2,coward:.1};
// 마지막 말을 놓는 쪽(0 선공·1 후공), 이번 수 뒤에 '여는 수'(3번째 수부터)가 남았나
const ldLastRole=()=>LD_SEQ[LD_SEQ.length-1][0];
const ldOpensLeft=S=>{const seen=new Set();for(let i=0;i<S.cnt;i++)seen.add(LD_SEQ[i][1]);for(let i=S.cnt;i<LD_SEQ.length;i++){const k=LD_SEQ[i][1];if(!seen.has(k)&&i>=3)return true;seen.add(k)}return false};
// 선공 쪽에서 본 판세 0~1: 빈 자리가 넉넉하면 마지막에 놓는 쪽이 편하고, 좁으면 몰아가는 쪽이 편하다
const ldH=S=>{const s=Math.min(1,ldRoomQ(S)/14);return .25+.5*(ldLastRole()===0?s:1-s)};
// 읽기: 선공 쪽 값(1=선공 이김). 놓은 쪽 말이 막히면 상대가 외친다고 본다
function ldVal(S,d,L,R){
  const lw=ldLastRole()===0?1:0;
  if(ldFull(S)||!ldOpensLeft(S)&&!(ldStep(S).open&&S.cnt>=3))return lw; // 남은 수가 모두 짝이면 마지막에 놓는 쪽이 이긴다(짝은 늘 이을 자리가 있다)
  const st=ldStep(S),mine=st.role===0;
  if(st.open&&S.cnt>=3){if(!ldRoom(S,1))return mine?0:1;if(!ldOpensLeft({...S,cnt:S.cnt+1}))return lw}
  if(d<=0)return ldH(S);
  const kids=[];for(const c of ldMoves(S)){const r=ldSafe(S,c,3000);if(r.ok!==false)kids.push({c,S2:r.S2,h:ldH(r.S2)+(R()-.5)*L.noise})}
  if(!kids.length)return mine?0:1;
  kids.sort((a,b)=>mine?b.h-a.h:a.h-b.h);
  let best=mine?-1:2;for(const x of kids.slice(0,L.w)){const v=ldVal(x.S2,d-1,L,R);if(mine?v>best:v<best)best=v;if(mine?best>=1:best<=0)break}
  return best}
// 봇 한 수: 놓은 뒤에도 이어지는 칸 중 읽기 값이 가장 좋은 칸(비슷하면 무작위·성격대로 짝 거리)
function ldBot(S,lv,R,type){
  const L=LD_LV[lv]||LD_LV.m,ms=ldMoves(S),st=ldStep(S),mine=st.role===0,n=S.n;
  if(R()<L.err)return ms[Math.floor(R()*ms.length)];
  ldJudge(S);
  const far=type in LD_FAR?LD_FAR[type]:.5,kids=[];
  for(const c of ms){const r=ldSafe(S,c);if(r.ok)kids.push({c,S2:r.S2})}
  if(!kids.length)return ms[Math.floor(R()*ms.length)]; // 어디에 둬도 막힌다: 상대가 못 알아채길 바랄 뿐
  for(const x of kids){const h=ldH(x.S2);x.h=mine?h:1-h;
    if(!st.open)x.h+=(far-.5)*.02*ldMd(n,S.pos[st.k][0],x.c);x.h+=(R()-.5)*L.noise}
  kids.sort((a,b)=>b.h-a.h);
  for(const x of kids.slice(0,L.w+2)){const v=ldVal(x.S2,L.d-1,L,R);x.v=(mine?v:1-v)+(R()-.5)*L.noise}
  const top=kids.slice(0,L.w+2).sort((a,b)=>b.v-a.v);
  return top[0].c}
// 상대가 놓은 직후 '막혔다!'를 외칠까
function ldCall(S,lv,R){const L=LD_LV[lv]||LD_LV.m,J=ldJudge(S,60000);
  if(J.ok===false)return R()>=L.miss;
  if(J.ok&&L.cry&&R()<L.cry)return S.b.reduce((a,v)=>a+(v===0),0)<14;
  return false}
// 증명: 이을 수 있으면 길, 아니면 null
function ldProve(S){const J=ldJudge(S,400000);return J.ok?J.paths:null}
// 온라인으로 길 주고받기: 숫자 1~5마다 칸 번호를 36진수 한 글자씩 이은 글자(없으면 '') ↔ {숫자:[칸…]}
const ldEnc=p=>Array.from({length:LD_K},(x,i)=>(p&&p[i+1]||[]).map(c=>c.toString(36)).join(''));
const ldDec=a=>{const p={};a.forEach((t,i)=>{if(t)p[i+1]=[...t].map(ch=>parseInt(ch,36))});return p};
// 사람이 그린 길 검사: 모든 놓인 숫자가 이어졌나(짝 없는 숫자는 바로 옆이 아닌 빈 칸에서 끝남), 길끼리 안 겹치고 막힌 칸·다른 말 칸을 안 지나감
function ldCheck(S,paths){const n=S.n,NB=ldNb(n),seen=new Set();
  for(let k=1;k<S.pos.length;k++){const P=S.pos[k];if(!P.length)continue;const p=paths&&paths[k];
    if(!Array.isArray(p)||p.length<3)return false;
    const s=p[0],e=p[p.length-1];
    if(P.length===2){if(!((s===P[0]&&e===P[1])||(s===P[1]&&e===P[0])))return false}
    else if(s!==P[0]||S.b[e]!==0||NB[s].includes(e))return false;
    for(let i=0;i<p.length;i++){const c=p[i];if(!Number.isInteger(c)||c<0||c>=n*n||seen.has(c))return false;seen.add(c);
      if(i&&!NB[p[i-1]].includes(c))return false;
      if(i>0&&i<p.length-1&&S.b[c]!==0)return false}}
  return true}
// 한 판: ag[0]·ag[1] = {move(S,R)→칸, call(S,R)→bool}. 돌려줌 {w:이긴 쪽, why:'full'|'call-ok'|'call-fail', S}
function ldRound(R,ag,first,n=LD_N){
  let S=ldNew(R,first,n);
  while(!ldFull(S)){
    const me=ldStep(S).who,c=ag[me].move(S,R);
    S=ldPlace(S,c);
    if(ag[1-me].call(S,R))return ldProve(S)?{w:me,why:'call-fail',S}:{w:1-me,why:'call-ok',S};
  }
  return{w:ldLastRole()?1-first:first,why:'full',S}}
// 한 경기: 2판 먼저. 첫 판 선공은 무작위, 그 뒤는 진 사람이 선공
function ldMatch(R,ag){const w=[0,0],log=[];let first=R()<.5?0:1;
  while(w[0]<LD_WIN&&w[1]<LD_WIN){const r=ldRound(R,ag,first);w[r.w]++;log.push({first,w:r.w,why:r.why});first=1-r.w}
  return{w:w[0]>w[1]?0:1,score:w,log}}
const ldAgent=(lv,type)=>({move:(S,R)=>ldBot(S,lv,R,type),call:(S,R)=>ldCall(S,lv,R)});
const EXPORT={ldLastRole,ldOpensLeft,LD_N,LD_K,LD_WIN,LD_T,LD_SEQ,LD_BLK,LD_LV,LD_FAR,ldNb,ldMd,ldBoard,ldNew,ldStep,ldFull,ldLegal,ldMoves,ldPlace,ldSolve,ldJudge,ldQuick,ldSafe,ldRoomQ,ldRoom,ldH,ldVal,ldLevel,ldBot,ldCall,ldProve,ldCheck,ldRound,ldMatch,ldAgent};
// CORE END

const LD_COL=['#e0574d','#5587dc','#5bbf8a','#e8b93c','#b59bf6'];
// 대사: 0 시작, 1 봇이 1점, 2 봇이 실점, 3 '막혔다!' 외침, 4 증명할 때
const LD_TALK={
  greedy:['판은 전부 내 거야.','봤지? 내 점수야!','이건 계산 밖이었어.','막혔어! 증명해 봐!','봐, 다 이어지잖아.'],
  safe:['천천히, 확실하게요.','휴, 다행이에요.','아이고, 놓쳤네요.','저… 막힌 것 같아요.','이어지네요, 휴.'],
  calc:['길은 이미 다 보입니다.','예상대로입니다.','흥미로운 수군요.','이 판은 막혔습니다.','증명은 간단합니다.'],
  bluff:['눈 감고도 잇지.','이게 실력이야!','…일부러 준 거야.','막혔지? 다 알아!','거봐, 이어지지?'],
  loyal:['정정당당하게 두겠습니다.','한 판 얻었습니다.','좋은 수네요. 인정합니다.','막힌 것 같습니다.','이렇게 이어집니다.'],
  fox:['네 길, 다 보여.','걸려들었네.','흠, 이번만 봐준다.','막혔어. 증명해 봐.','이 길이 안 보였어?'],
  coward:['저, 저 잘 못해요…','어? 됐다!','으앗, 안 돼…','마, 막힌 거 맞죠?','이, 이어졌어요!'],
};
const ldXY=(n,c)=>[c%n+.5,(c-c%n)/n+.5];
const ldDisc=(n,c,k,o='')=>{const[x,y]=ldXY(n,c);return`<circle cx="${x}" cy="${y}" r=".34" fill="${LD_COL[k-1]}"${o}/><text x="${x}" y="${y+.14}" font-size=".4" font-weight="900" text-anchor="middle" fill="#15110a">${k}</text>`};
// 판 그림(게임·소개 함께): 막힌 칸, 길(paths), 놓을 수 있는 칸 점(can), 고른 칸(sel·k), 방금 놓은 말(last), 짝을 강조할 숫자(hi)
function ldSvg(S,o={}){
  const n=S.n,NB=ldNb(n),P=o.paths||{};let s=`<svg viewBox="0 0 ${n} ${n}" aria-hidden="true">`;
  for(let c=0;c<n*n;c++){const x=c%n,y=(c-x)/n;
    s+=S.b[c]<0?`<rect x="${x+.03}" y="${y+.03}" width=".94" height=".94" rx=".1" fill="#050506" stroke="#2a2519" stroke-width=".03"/><path d="M${x+.25} ${y+.75}L${x+.75} ${y+.25}M${x+.25} ${y+.25}L${x+.75} ${y+.75}" stroke="#2f2a1f" stroke-width=".06" stroke-linecap="round"/>`
      :`<rect x="${x+.03}" y="${y+.03}" width=".94" height=".94" rx=".1" fill="#20202a"/>`} // 막힌 칸은 검은 벽(길 칠한 칸과 헷갈리지 않게)
  for(const k in P)for(const c of P[k]){const[x,y]=ldXY(n,c);s+=`<rect x="${x-.45}" y="${y-.45}" width=".9" height=".9" rx=".12" fill="${LD_COL[k-1]}" opacity=".2"/>`}
  for(const k in P)if(P[k].length>1)s+=`<polyline points="${P[k].map(c=>ldXY(n,c).join(',')).join(' ')}" fill="none" stroke="${LD_COL[k-1]}" stroke-width=".26" stroke-linecap="round" stroke-linejoin="round"/>`;
  for(const k in P){const p=P[k],e=p[p.length-1]; // 짝 없는 숫자: 길 끝이 짝을 그려 넣는 자리
    if(S.pos[k]&&S.pos[k].length===1&&p.length>=3&&S.b[e]===0&&!NB[p[0]].includes(e))s+=ldDisc(n,e,+k,` fill-opacity=".35" stroke="${LD_COL[k-1]}" stroke-width=".06" stroke-dasharray=".12 .08"`)}
  if(o.can)for(const c of o.can){const[x,y]=ldXY(n,c);s+=`<circle cx="${x}" cy="${y}" r=".08" fill="#ecd29a" opacity=".5"/>`}
  for(let c=0;c<n*n;c++)if(S.b[c]>0){const[x,y]=ldXY(n,c),k=S.b[c];
    if(c===o.last)s+=`<circle cx="${x}" cy="${y}" r=".45" fill="none" stroke="#ecd29a" stroke-width=".05"/>`;
    if(o.hi===k)s+=`<circle cx="${x}" cy="${y}" r=".45" fill="none" stroke="${LD_COL[k-1]}" stroke-width=".06" stroke-dasharray=".1 .07"/>`;
    s+=ldDisc(n,c,k)}
  if(o.sel>=0&&o.k)s+=ldDisc(n,o.sel,o.k,' fill-opacity=".6" stroke="#ecd29a" stroke-width=".06"');
  return s+'</svg>'}
const ldChip=(k,open)=>`<span class="linkduel-chip${open?' linkduel-open':''}" style="--k:${LD_COL[k-1]}">${k}</span>`;
// 소개 그림용 판(시뮬에서 고른 실제 판)
const LD_D=(b,pos)=>({n:6,b:Int8Array.from(b),pos,cnt:pos.reduce((a,p)=>a+p.length,0),first:0});
const LD_DB=[0,-1,0,-1,4,0,1,0,0,-1,-1,0,0,0,0,-1,0,0,-1,-1,1,2,-1,3,-1,0,2,0,0,0,-1,-1,-1,3,0,-1];
const LD_D3=LD_D(LD_DB.map((v,c)=>[4,21,23,33].includes(c)?0:v),[[],[20,6],[26],[],[],[]]);
const LD_D7=LD_D(LD_DB,[[],[20,6],[26,21],[33,23],[4],[]]);
const LD_DX=LD_D([-1,-1,-1,0,-1,0,-1,3,-1,0,1,0,-1,0,0,3,-1,0,-1,4,5,0,-1,0,0,0,0,2,1,0,2,0,-1,-1,-1,-1],[[],[10,28],[30,27],[15,7],[19],[20]]);
const LD_ORDER=`<div class="linkduel-ord"><span style="grid-row:1">선공</span><span style="grid-row:2">후공</span>${LD_SEQ.map(([r,k],i)=>`<div style="grid-row:${r+1};grid-column:${i+2}">${ldChip(k,LD_SEQ.findIndex(q=>q[1]===k)===i)}</div>`).join('')}</div>`;

LS.register({
  id:'linkduel',title:'선 잇기 대결',cat:'final',players:2,range:[2,2],
  desc:'숫자 말을 번갈아 놓으며 상대가 길을 못 잇게 몰아가는 1:1 보드.',
  sim(R,players){const ag=players.map(p=>ldAgent(p.type?ldLevel(p.type):'h',p.type||'calc')),r=ldMatch(R,ag),w=players[r.w],l=players[1-r.w];
    return{order:[w.id,l.id],score:{[w.id]:r.score[r.w],[l.id]:r.score[1-r.w]}}},
  goal:"상대를 막히게 몰아 2판 먼저 이기기",
  core:["정해진 숫자 말을 번갈아 놓아요. 같은 숫자는 바로 옆 금지.","못 잇는 판이면 '막혔다!'. 놓은 쪽이 60초 안에 증명해요.","외침 없이 10개가 다 놓이면 마지막에 놓은 쪽이 1점."],
  ref:`<h4>놓는 순서</h4><table>${['선공','후공'].map((t,r)=>`<tr><th>${t}</th><td>${LD_SEQ.filter(q=>q[0]===r).map(q=>q[1]).join(' → ')}</td></tr>`).join('')}</table>
<p class="mu">선공·후공이 번갈아 하나씩. 같은 숫자 두 말은 바로 옆(가로·세로)에 못 둬요.</p>
<h4>잇기</h4><p>1 □ □ 1 → 1 ━ ━ 1</p><ul><li>같은 숫자끼리 가로·세로 길로 이어요. 길끼리 겹치거나 막힌 칸·다른 말을 지날 수 없어요.</li><li>빈칸은 남아도 돼요. 짝이 없는 숫자는 빈칸에 짝을 그려 넣고 이어요.</li></ul>
<h4>점수</h4><table><tr><td>'막혔다!' → ${LD_T}초 안에 증명</td><td>놓은 사람 1점</td></tr><tr><td>증명 못 함</td><td>외친 사람 1점</td></tr><tr><td>외침 없이 10개 다 놓임</td><td>마지막에 놓은 사람(후공) 1점</td></tr></table>
<p class="mu">${LD_WIN}판 먼저 이기면 승리. 다음 판은 진 사람이 선공이에요.</p>`,
  rules:`<ol><li>막힌 칸이 ${LD_BLK[0]}~${LD_BLK[1]}개 있는 6×6 판에 숫자 말 1~5를 두 개씩, 모두 10개를 <b>번갈아 하나씩</b> 놓아요.</li>
<li>놓을 말은 정해져 있어요. <b>선공</b>은 1을 연 뒤 먼저 열린 숫자의 짝을, <b>후공</b>은 2·3·4·5를 차례로 열고 마지막에 5의 짝을 놓아요. 같은 숫자 두 말은 <b>바로 옆(가로·세로)</b>에 둘 수 없어요.</li>
<li>말을 놓는 것은 '모든 숫자를 아직 이을 수 있다'는 뜻이에요. 같은 숫자끼리 가로·세로 길로 잇고, 길끼리 겹치거나 막힌 칸·다른 말을 지날 수 없어요. 빈칸은 남아도 돼요. 짝이 없는 숫자는 빈칸에 짝을 그려 넣고 그것까지 이어요.</li>
<li>상대가 말을 놓은 직후 <b>'막혔다!'</b>를 외칠 수 있어요. 놓은 사람이 <b>${LD_T}초</b> 안에 길을 그려 증명하면 놓은 사람이, 못 하면 외친 사람이 1점이에요.</li>
<li>외침 없이 10개가 다 놓이면 <b>마지막 말을 놓은 사람</b>(후공)이 1점이에요.</li>
<li>점수가 나면 새 판이에요. <b>2판 먼저</b> 이기면 승리. 첫 판 선공은 무작위, 그다음은 진 사람이 선공이에요.</li></ol>`,
  intro:{kick:'FINAL 07',slides:[
    {art:`<div class="tcard"><div class="kick">FINAL 07</div><div class="tt serif">선 잇기 대결</div><div class="ts">FINAL · 1:1 BOARD</div><div class="ln2"></div></div>`,
     line:'결승 보드, 선 잇기 대결을 소개하겠습니다.'},
    {art:`<div class="linkduel-demo">${ldSvg(LD_D3,{hi:2})}</div>`,
     line:'막힌 칸이 있는 6×6 판에, 숫자 말 1~5를 두 개씩 번갈아 하나씩 놓습니다.',memo:'같은 숫자 두 말은 바로 옆 칸에 둘 수 없습니다.'},
    {art:LD_ORDER,
     line:'놓을 말은 정해져 있습니다. 선공은 짝을 놓아 자리를 조이고, 후공은 새 숫자를 엽니다.',memo:'빈 동그라미는 새로 여는 말입니다. 후공은 마지막에 5의 짝을 놓습니다.'},
    {art:`<div class="linkduel-demo">${ldSvg(LD_D7,{paths:(ldSolve(LD_D7).paths)||{}})}</div>`,
     line:'말을 놓는 것은 모든 숫자를 아직 이을 수 있다는 뜻입니다.',memo:'길은 가로·세로로 겹치지 않게. 짝 없는 숫자는 빈칸에 짝을 그려 넣고 잇습니다.'},
    {art:`<div class="linkduel-demo linkduel-x">${ldSvg(LD_DX,{last:20})}<b>막혔다!</b></div>`,
     line:`상대가 놓은 직후 '막혔다!'를 외치면, 놓은 사람이 ${LD_T}초 안에 길을 그려 증명합니다.`,memo:'증명하면 놓은 사람이, 못 하면 외친 사람이 1점입니다.'},
    {art:`<div class="tlw"><div class="tl"><span>3판 2선승</span>·<span>증명 ${LD_T}초</span></div><div class="tlb">외침 없이 10개가 다 놓이면 마지막에 놓은 후공이 1점</div></div>`,
     line:'그럼, 게임을 시작하겠습니다.',memo:'첫 판 선공은 무작위, 그다음 판은 진 사람이 선공입니다.'},
  ]},
  css:`
.linkduel-wrap{display:flex;flex-direction:column;gap:8px}
.linkduel-info{display:flex;align-items:stretch;gap:6px}
.linkduel-side{flex:1 1 0;min-width:0;display:flex;align-items:center;gap:6px;border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:4px 7px;transition:border-color .2s,box-shadow .2s}
.linkduel-side.linkduel-turn{border-color:var(--gold2);box-shadow:0 0 0 1px rgba(236,210,154,.25),0 0 14px -4px rgba(236,210,154,.5)}
.linkduel-side div{flex:1;min-width:0;line-height:1.2}
.linkduel-side b{display:block;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.linkduel-side small{display:block;font-size:11px;color:var(--mu);white-space:nowrap}
.linkduel-side em{flex:none;font-style:normal;font-size:12px;color:var(--gold);letter-spacing:1px}
.linkduel-dot{flex:none;width:12px;height:12px;border-radius:50%;background:var(--c)}
.linkduel-mid{flex:none;display:grid;place-items:center;font-size:11px;font-weight:800;color:var(--gold2);min-width:32px}
.linkduel-bd{position:relative;width:min(100%,calc(100svh - 360px));min-width:240px;aspect-ratio:1;margin:0 auto;border:1px solid var(--line);border-radius:12px;background:#0e0e13;touch-action:none;overflow:hidden}
.linkduel-svg,.linkduel-svg svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.linkduel-cells{position:absolute;inset:0;display:grid;grid-template-columns:repeat(6,1fr)}
.linkduel-cells button{border:0;background:transparent;padding:0;min-width:0;touch-action:none;-webkit-tap-highlight-color:transparent}
.linkduel-hot{animation:linkduel-hot 1s infinite}
@keyframes linkduel-hot{50%{border-color:var(--red);box-shadow:0 0 0 2px var(--red),0 0 18px rgba(224,87,77,.45)}}
.linkduel-next{display:flex;align-items:center;justify-content:center;gap:6px;font-size:13px;color:var(--gold2);min-height:28px;text-align:center}
.linkduel-next small{font-size:11px;color:var(--mu)}
.linkduel-chip{flex:none;display:inline-grid;place-items:center;width:24px;height:24px;border-radius:50%;background:var(--k);color:#15110a;font-weight:900;font-size:13px}
.linkduel-chip.linkduel-open{background:transparent;color:var(--k);box-shadow:inset 0 0 0 2px var(--k)}
.btn.linkduel-call{color:var(--red);box-shadow:inset 0 0 0 1px var(--red)}
.linkduel-demo{position:relative;width:min(220px,60vw)}.linkduel-demo svg{display:block;width:100%;border:1px solid var(--line);border-radius:10px;background:#0e0e13}
.linkduel-x b{position:absolute;left:68%;top:94%;transform:translate(-50%,-50%) rotate(-8deg);border:3px solid var(--red);color:var(--red);font-size:22px;font-weight:900;padding:2px 10px;border-radius:8px;background:rgba(9,10,14,.8);white-space:nowrap}
.linkduel-ord{display:grid;grid-template-columns:32px repeat(10,22px);grid-template-rows:30px 30px;gap:4px 2px;align-items:center;justify-items:center}
.linkduel-ord>span{grid-column:1;font-size:11px;font-weight:800;color:var(--gold2)}
.linkduel-ord .linkduel-chip{width:20px;height:20px;font-size:11px}
@media (max-height:700px){.linkduel-wrap{gap:6px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    const PL=ctx.players,me=PL.find(p=>p.me)||PL[0],op=PL.find(p=>p!==me),fl=me===PL[0]?0:1,hum=op.type==='human',lv=op.lv||ldLevel(op.type),mlv=ldLevel(me.type),line=k=>(LD_TALK[op.type]||LD_TALK.calc)[k]; // mlv: 관전이면 내 자리 봇 실력(12-18 점검 17번)
    const ga=i=>i?jo(op.name,'이','가'):'당신이',nm=i=>i?op.name:'당신';
    let first=ctx.R()<.5?0:1,bn=0,S=null,view={},lastBy=-1;const score=[0,0],calls=[0,0],hits=[0,0],proofs=[0,0];
    // 온라인: 값은 자리 0 기준(이 기기 화면은 0=나라 fl만큼 바꿔 읽음). 판은 두 기기가 같은 공개 무작위로 만든다
    first=fl^await ctx.act(null,'f',()=>first^fl,{ok:v=>v===0||v===1});
    ctx.body.innerHTML=`<div class="linkduel-wrap"><div class="linkduel-info"></div><div class="linkduel-bd"><div class="linkduel-svg"></div><div class="linkduel-cells">${Array.from({length:LD_N*LD_N},(x,c)=>`<button data-c="${c}" aria-label="${(c/LD_N|0)+1}행 ${c%LD_N+1}열"></button>`).join('')}</div></div><div class="linkduel-next"></div></div>`;
    const wrap=ctx.body.firstChild,info=wrap.querySelector('.linkduel-info'),bd=wrap.querySelector('.linkduel-bd'),sv=wrap.querySelector('.linkduel-svg'),cells=wrap.querySelector('.linkduel-cells'),nx=wrap.querySelector('.linkduel-next');
    wrap.appendChild(ctx.talk);
    // 대사는 앞 줄을 읽을 시간(0.9초 + 글자당 0.04초)을 두고, 봇은 '생각 중…'을 띄운 채 0.7~2초 뒤에 둔다
    let sayT=0;
    const say=async(id,t)=>{const w=sayT-Date.now();if(w>0)await ctx.wait(w);ctx.say(id,t);sayT=Date.now()+900+40*t.length};
    const think=async f=>{const w=ctx.think(op.id);await ctx.wait(30);const m=f();await w;return m};
    const side=i=>{const t=!view.paths&&!ldFull(S)&&ldStep(S).who===i;
      return`<div class="linkduel-side${t?' linkduel-turn':''}"><span class="linkduel-dot" style="--c:${i?op.c:'#ecd29a'}"></span><div><b>${esc(nm(i))}</b><small>${S.first===i?'선공 · 짝 놓기':'후공 · 새 숫자'}</small></div><em>${'●'.repeat(score[i])}${'○'.repeat(LD_WIN-score[i])}</em></div>`};
    const draw=()=>{info.innerHTML=side(0)+`<div class="linkduel-mid">${bn}판</div>`+side(1);sv.innerHTML=ldSvg(S,view);
      if(view.msg!=null){nx.innerHTML=view.msg;return}
      const st=ldStep(S);if(!st){nx.innerHTML='<span>말 10개를 모두 놓았습니다</span>';return}
      nx.innerHTML=`<span>${st.who?esc(op.name):'당신'}</span>${ldChip(st.k,st.open)}<span>${st.open?'새로 열기':`${st.k}의 짝 · 바로 옆 금지`}</span><small>${S.cnt+1}/10</small>`;
      ctx.pill(`${bn}판 · ${score[0]} : ${score[1]}`)};
    const place=(i,c)=>{S=ldPlace(S,c);lastBy=i;view={last:c};draw()};
    // 내 차례: 칸을 고르고(한 번 더 누르거나 '여기에 놓기'), 상대가 방금 놓았으면 '막혔다!'도 고를 수 있다
    const myTurn=canCall=>ctx.input(res=>{
      const st=ldStep(S),ms=ldMoves(S);let sel=-1;
      const fin=v=>{cells.onclick=null;ctx.bar.innerHTML='';ctx.hint('');res(v)};
      const upd=()=>{view={can:sel<0?ms:[],sel,k:st.k,hi:st.open?0:st.k,last:view.last};draw();
        ctx.bar.innerHTML=(canCall?'<button class="btn ghost linkduel-call">막혔다!</button>':'')+`<button class="btn"${sel<0?' disabled':''}>여기에 놓기</button>`;
        const bs=ctx.bar.querySelectorAll('button');if(canCall)bs[0].onclick=()=>fin({call:true});bs[bs.length-1].onclick=()=>{if(sel>=0)fin({c:sel})};
        ctx.hint(sel>=0?'한 번 더 누르면 놓아요.':st.open?'빈칸을 눌러 새 숫자를 놓으세요.':`${st.k}의 짝 자리를 누르세요. 바로 옆은 안 돼요.`)};
      cells.onclick=e=>{const b=e.target.closest('[data-c]');if(!b)return;const c=+b.dataset.c;if(!ms.includes(c))return;if(c===sel)fin({c});else{sel=c;upd()}};
      upd()});
    const lastAsk=()=>ctx.input(res=>{ // 상대가 마지막 말을 놓았을 때
      ctx.bar.innerHTML='<button class="btn ghost linkduel-call">막혔다!</button><button class="btn">이어진다, 인정</button>';
      const[b1,b2]=ctx.bar.querySelectorAll('button');b1.onclick=()=>{ctx.bar.innerHTML='';res(true)};b2.onclick=()=>{ctx.bar.innerHTML='';res(false)};
      ctx.hint('마지막 말이에요. 막혔으면 외치세요.')});
    // 내가 증명: 링크 퍼즐처럼 말을 누른 채 끌어 긋는다. 짝 없는 숫자는 빈칸에서 끝내면 그 칸이 짝 자리
    let pf=null;
    const cellAt=e=>{const r=bd.getBoundingClientRect(),x=Math.floor((e.clientX-r.left)/r.width*LD_N),y=Math.floor((e.clientY-r.top)/r.height*LD_N);return x>=0&&x<LD_N&&y>=0&&y<LD_N?y*LD_N+x:-1};
    bd.addEventListener('pointerdown',e=>{if(!pf)return;const c=cellAt(e);if(c<0)return;e.preventDefault();try{bd.setPointerCapture(e.pointerId)}catch(_){}pf.drag=true;pf.press(c)});
    bd.addEventListener('pointermove',e=>{if(!pf||!pf.drag)return;const c=cellAt(e);if(c>=0)pf.toward(c)});
    const up=()=>{if(pf)pf.drag=false};bd.addEventListener('pointerup',up);bd.addEventListener('pointercancel',up);
    bd.addEventListener('click',e=>{const b=e.target.closest('button');if(pf&&b&&e.detail===0)pf.press(+b.dataset.c)}); // 키보드
    const myProof=async()=>{
      const n=S.n,NB=ldNb(n),paths={},ks=[];for(let k=1;k<=LD_K;k++)if(S.pos[k].length){paths[k]=[];ks.push(k)}
      let act=-1,fin=false,win=null,hot=false;
      const own=c=>ks.find(k=>paths[k].includes(c))||-1,tail=k=>paths[k][paths[k].length-1],pair=k=>S.pos[k].length===2;
      const shut=k=>pair(k)&&paths[k].length>1&&S.pos[k].includes(tail(k))&&tail(k)!==paths[k][0];
      const ok1=k=>pair(k)?shut(k):paths[k].length>=3&&S.b[tail(k)]===0&&!NB[paths[k][0]].includes(tail(k));
      const show=()=>{view={paths,hi:act>0?act:0,msg:`<span>이은 숫자 ${ks.filter(ok1).length} / ${ks.length}</span><small>말을 누른 채 끌어 이으세요</small>`};draw()};
      const check=()=>{show();if(!fin&&ldCheck(S,paths))win(true)};
      const step=c=>{const p=paths[act],i=p.indexOf(c);
        if(i>=0){paths[act]=p.slice(0,i+1);return true}
        if(shut(act)||!NB[tail(act)].includes(c)||S.b[c]<0||S.b[c]>0&&!(pair(act)&&S.b[c]===act))return false;
        const o=own(c);if(o>0)paths[o]=paths[o].slice(0,paths[o].indexOf(c));
        p.push(c);return true};
      pf={drag:false,
        press(c){if(fin||!(c>=0&&c<n*n))return;
          if(S.b[c]>0){act=S.b[c];paths[act]=[c]}
          else if(own(c)>0){act=own(c);paths[act]=paths[act].slice(0,paths[act].indexOf(c)+1)}
          else if(act>0){pf.toward(c);return}else return;
          check()},
        toward(c){if(fin||act<0)return;
          for(let g=0;g<2*n&&tail(act)!==c;g++){
            if(paths[act].includes(c)){step(c);break}
            const t=tail(act),dx=c%n-t%n,dy=Math.floor(c/n)-Math.floor(t/n),a=dx?t+Math.sign(dx):-1,b=dy?t+n*Math.sign(dy):-1,fs=Math.abs(dx)>=Math.abs(dy)?[a,b]:[b,a];
            if(!fs.some(x=>x>=0&&step(x)))break}
          check()}};
      const t0=ctx.now(),left=()=>Math.max(0,Math.ceil(LD_T-(ctx.now()-t0)/1000));
      const ok=await ctx.input(res=>{
        win=v=>{if(fin)return;fin=true;res(v)};
        ctx.bar.innerHTML='<button class="btn ghost">지우기</button><button class="btn ghost">포기</button>';
        const[bC,bG]=ctx.bar.querySelectorAll('button');bC.onclick=()=>{if(fin)return;for(const k of ks)paths[k]=[];act=-1;check()};bG.onclick=()=>win(false);
        ctx.hint('말을 끌어 모두 이으세요.');show();
        (async()=>{while(!fin){ctx.pill(`증명 0:${String(left()).padStart(2,'0')}`);if(left()<=10&&!hot){hot=true;bd.classList.add('linkduel-hot')}if(!left()){win(false);return}await ctx.wait(250)}})();
        if(ctx.auto)(async()=>{const sol=ldProve(S);if(!sol){await ctx.wait(400);win(false);return}
          for(const k of ks){act=k;paths[k]=[sol[k][0]];for(const c of sol[k].slice(1)){await ctx.wait(60);if(fin)return;step(c);check()}}})();
      });
      pf=null;ctx.bar.innerHTML='';ctx.hint('');bd.classList.remove('linkduel-hot');
      if(ok){view={paths,msg:'<span>모두 이었습니다</span>'};draw()}
      return ok&&paths};
    const botProof=async()=>{
      const sol=ldProve(S);await say(op.id,sol?line(4):'…');
      if(!sol){view={msg:`<span>${esc(op.name)}의 길이 이어지지 않습니다</span>`};draw();await ctx.wait(900);return false}
      const paths={};for(const k in sol)paths[k]=[];
      for(const k in sol)for(const c of sol[k]){paths[k].push(c);view={paths,msg:`<span>${esc(op.name)}의 증명</span>`};draw();await ctx.wait(110)}
      await ctx.wait(500);return sol};
    while(score[0]<LD_WIN&&score[1]<LD_WIN){
      bn++;S=ldNew(await ctx.rs('b'+bn),first);view={};lastBy=-1;draw();
      ctx.card({kick:'FINAL 07',big:`${bn}판`,sm:`${first?jo(op.name,'이','가'):'당신이'} 선공 · ${score[0]} : ${score[1]}`});
      await ctx.wait(1900);
      await say(null,`${bn}판. ${ga(first)} 선공으로 짝을 놓고, ${ga(1-first)} 새 숫자를 엽니다.`);
      if(bn===1&&!hum)await say(op.id,line(0));
      let caller=-1;
      for(;;){
        if(ldFull(S)){ // 마지막 말을 놓지 않은 쪽의 외칠 기회
          const cw=1-lastBy;
          if(await ctx.act((cw?op:me).id,'z'+bn,async()=>!!(cw===0?(ctx.auto?ldCall(S,mlv,ctx.R):await lastAsk()):await think(()=>ldCall(S,lv,ctx.R))),{ok:v=>typeof v==='boolean'}))caller=cw;
          break}
        // 놓을 칸 또는 -1('막혔다!' — 바로 앞에 상대가 놓았을 때만)
        const wh=ldStep(S).who,can=lastBy===1-wh;
        const mv=await ctx.act((wh?op:me).id,'m'+bn+'n'+S.cnt,async()=>{
          const v=wh===0?(ctx.auto?(await ctx.wait(150),lastBy===1&&ldCall(S,mlv,ctx.R)?{call:true}:{c:ldBot(S,mlv,ctx.R,me.type||'calc')}):await myTurn(lastBy===1))
            :await think(()=>lastBy===0&&ldCall(S,lv,ctx.R)?{call:true}:{c:ldBot(S,lv,ctx.R,op.type)});
          return v.call?-1:v.c},{ok:v=>v===-1?can:Number.isInteger(v)&&v>=0&&v<S.n*S.n&&ldLegal(S,v)});
        if(mv<0){caller=wh;break}
        place(wh,mv);
      }
      let w;
      if(caller<0){w=lastBy;ctx.flash(w?'실점':'1점',w?'bad':'good','말 10개를 다 놓음');
        await say(null,`말 10개가 모두 놓였습니다. 마지막 말을 놓은 ${ga(w)} 1점을 얻습니다.`)}
      else{const pl=1-caller;calls[caller]++;
        ctx.flash('막혔다!',caller?'bad':'good',`${nm(caller)}의 외침`);
        if(caller&&!hum)await say(op.id,line(3));
        await say(null,`${ga(caller)} '막혔다!'를 외쳤습니다. ${ga(pl)} ${LD_T}초 안에 모든 숫자를 이어 증명해야 합니다.`);
        // 증명: 증명하는 사람 기기(봇이면 방장)가 길을 보내고, 받은 기기는 ldCheck로 직접 검사
        if(pl&&hum)ctx.turn(op.id,`${op.name} 증명하는 중`);
        let ran=false;
        const pv=await ctx.act((pl?op:me).id,'p'+bn,async()=>{ran=true;const p=pl?await botProof():await myProof();return p?ldEnc(p):0},
          {ok:v=>v===0||Array.isArray(v)&&v.length===LD_K&&v.every(t=>typeof t==='string'&&/^[0-9a-z]*$/.test(t))&&ldCheck(S,ldDec(v))});
        if(pv&&!ran){view={paths:ldDec(pv),msg:`<span>${esc(nm(pl))}의 증명</span>`};draw();await ctx.wait(1200)}
        const ok=!!pv;
        w=ok?pl:caller;if(ok)proofs[pl]++;else hits[caller]++;
        ctx.flash(w?'실점':'1점',w?'bad':'good',ok?'증명 성공':'증명 실패');
        if(ok)await say(null,`증명했습니다. ${nm(pl)}${pl?'의':''} 말은 모두 이어집니다. ${ga(pl)} 1점을 얻습니다.`);
        else{await say(null,`증명하지 못했습니다. 외친 ${ga(caller)} 1점을 얻습니다.`);
          if(!pl){const sol=ldProve(S);if(sol){view={paths:sol,msg:'<span>이렇게 이을 수 있었습니다</span>'};draw();await say(null,'이렇게 이을 수 있었습니다.')}}}}
      score[w]++;draw();
      if(!hum&&TK(1,bn)()<.7)await say(op.id,line(w?1:2));
      await ctx.wait(1200);
      first=1-w; // 진 사람이 다음 판 선공
    }
    const win=score[0]>score[1];
    ctx.turn(null,`${win?'당신':op.name} 승리`);ctx.flash(win?'승리':'패배',win?'good':'bad',`판 점수 ${score[0]} : ${score[1]}`);
    ctx.card({kick:'FINAL 07',big:win?'승리':'패배',sm:`판 점수 ${score[0]} : ${score[1]}`});
    await ctx.wait(1900);
    if(!ctx.auto)await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()});
    ctx.bar.innerHTML='';
    ctx.done({order:win?[me.id,op.id]:[op.id,me.id],score:{[me.id]:score[0],[op.id]:score[1]},unit:'판',
      mine:[['판 점수',`${score[0]} : ${score[1]}`],['막혔다 외침',`${calls[0]}번 · 맞힘 ${hits[0]}`],['증명 성공',`${proofs[0]}번`],['결과',win?'승리':'패배']]});
  }
});
})();

;// ── games/reversi.js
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

