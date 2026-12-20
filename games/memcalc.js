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
