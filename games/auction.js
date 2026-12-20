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
