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
