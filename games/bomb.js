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
