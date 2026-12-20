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
