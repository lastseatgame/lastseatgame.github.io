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
