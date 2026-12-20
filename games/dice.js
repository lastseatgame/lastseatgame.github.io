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
