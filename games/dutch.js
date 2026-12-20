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
