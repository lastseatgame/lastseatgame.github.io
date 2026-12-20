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
