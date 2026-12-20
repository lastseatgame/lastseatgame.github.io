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
