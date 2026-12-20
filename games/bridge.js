(()=>{
// CORE START — 출렁다리 규칙(화면과 상관없음, sim/bridge.test.js가 이 구간을 읽는다)
// 모두 추 1~5를 하나씩 가지고 4라운드. 매 라운드 추 하나를 몰래 올린다(한 번 쓴 추는 끝). 추 하나는 남는다.
const BR_ROUNDS=4,BR_PEN=5,BR_W=[1,2,3,4,5],BR_K=2.45;
function brNew(R,players){
  return{R,n:players.length,round:0,limit:0,hist:[],P:players.map(p=>{const q={id:p.id,type:p.type||'calc',me:!!p.me,pts:0,fell:0,got:0,left:BR_W.slice(),hab:[]};q.pl=4*R()-1;return q})}; // pl: 큰 추를 아끼는 성향(−1 앞에서 씀 ~ 3 끝까지 아낌), 봇마다 판 시작 때 몰래 정함
}
// 한계: 인원 × 2.6 근처에서 라운드마다 ±2 흔들림(라운드 전에 공개)
function brStart(S){S.limit=Math.round(S.n*BR_K)+Math.floor(S.R()*5)-2;return S.limit}
// 남의 이번 추 어림(공개된 정보만): 늘 남은 것 중 가장 큰(작은) 추를 써 온 버릇이 보이면 그쪽
function brHab(p){const h=p.hab,L=p.left;if(h.length<2||!h.every(x=>x===h[0])||h[0]==='mid')return null;
  const m=[0,0,0,0,0,0],t=h[0]==='hi'?Math.max(...L):Math.min(...L);for(const w of L)m[w]=.2/L.length;m[t]+=.8;return m}
// 남들 추 확률 ms일 때 추 w를 올리면: 안 무너질 확률, 무너지고 내가 가장 무거울 확률(남들 분포를 하나씩 더해 정확히 계산)
function brOdds(S,ms,w){
  const conv=cap=>{let d=[1];for(const m of ms){const e=new Array(d.length+5).fill(0);d.forEach((x,s)=>{if(x)for(let k=1;k<=cap;k++)e[s+k]+=x*m[k]});d=e}return d};
  const room=S.limit-w,all=conv(5),low=conv(w),sum=(d,f)=>d.reduce((a,x,s)=>a+(f(s)?x:0),0);
  return{ok:sum(all,s=>s<=room),heavy:sum(low,s=>s>room)};
}
// 성격별 추 값어치: 욕심은 무거운 추에 덤, 신중은 벌점·5를 더 싫어함, 겁쟁이는 '가장 무거울' 위험을 더 무서워함, 여우는 안전하면 무겁게
function brU(S,p,ms,pl){const t=p.me?'calc':p.type,L=p.left,f=BR_ROUNDS-1-S.round,tot=L.reduce((a,b)=>a+b,0);return L.map(w=>{const o=brOdds(S,ms,w);let u=w*o.ok-BR_PEN*o.heavy;
  if(t==='greedy')u+=.3*w;else if(t==='safe')u-=.25*BR_PEN*o.heavy+(w===5?1:0);else if(t==='coward')u-=.35*BR_PEN*o.heavy;else if(t==='fox')u+=o.heavy<.15?.5*w:0;
  if(t==='loyal')u-=.5*Math.abs(w-S.limit/S.n);
  if(f>0){const K=L.filter(x=>x!==w);u-=pl*Math.max(0,(tot-w-Math.max(...K))/f-BR_K)}
  return u})}
const BR_TAU={calc:.6,bluff:1,greedy:1.6}; // 흔들림: 계산은 덜, 욕심은 더(나머지 1.2). 사람이 많을수록 덜 흔들린다
// 고르는 확률: 값어치가 클수록 자주(의리는 내 몫=한계÷인원에 가까운 추가 값어치가 큼), 허세는 .2 확률로 아무 추
function brPick(S,p,u){const L=p.left,m=[0,0,0,0,0,0],t=p.me?'calc':p.type;
  const tau=(BR_TAU[t]||1.2)*(4/S.n),mx=Math.max(...u),e=u.map(x=>Math.exp((x-mx)/tau)),z=e.reduce((a,b)=>a+b,0);
  L.forEach((w,i)=>m[w]=e[i]/z);if(t==='bluff')for(const w of L)m[w]=m[w]*(1-.2)+.2/L.length;return m}
// 라운드마다 모두의 추 확률을 한 번 어림: 다들 남의 추를 어림해 고른다는 걸 서로 아니까, 몇 번 주고받아 맞춘다(눈치 균형).
// (12-07: 남을 '아무 추나 고르게'로만 어림하니 같은 성격 봇들이 똑같이 한 칸 아래로 끊어 함께 무너졌고, 버릇을 아는 사람이 90% 넘게 이겼다)
function brDist(S){const k=S.round+':'+S.limit,c=S.P._brd;if(c&&c.k===k)return c.d;
  let d={};for(const p of S.P){const m=[0,0,0,0,0,0];for(const w of p.left)m[w]=1/p.left.length;d[p.id]=m}
  const fix={};for(const p of S.P){const h=brHab(p);if(h){d[p.id]=h;fix[p.id]=1}}
  for(let it=0;it<8;it++){const nd={};
    for(const p of S.P){if(fix[p.id]){nd[p.id]=d[p.id];continue}
      const ms=S.P.filter(q=>q!==p).map(q=>d[q.id]),m=brPick(S,p,brU(S,p,ms,1));nd[p.id]=d[p.id].map((x,w)=>x*(1-.4)+m[w]*.4)} // 남의 성향 pl은 모르니 가운데(1)로
    d=nd}
  S.P._brd={k,d,own:{}};return d}
const brEV=(S,id,w)=>{const d=brDist(S),o=brOdds(S,S.P.filter(q=>q.id!==id).map(q=>d[q.id]),w);return{ev:w*o.ok-BR_PEN*o.heavy,...o}};
// 봇: 남들은 어림한 확률로 두고, 내 성향(큰 추를 언제 쓸지, 판 시작 때 정함)대로 값어치를 매겨 확률대로 고른다
// R: 기본 S.R. 화면 판은 방장만 아는 무작위(12-18 점검: 공개 S.R로 모든 기기에서 미리 계산해 친구 기기가 봇 값을 알 수 있었음)
function brBot(S,p,R=S.R){const d=brDist(S),c=S.P._brd.own;
  if(!c[p.id])c[p.id]=brPick(S,p,brU(S,p,S.P.filter(q=>q.id!==p.id).map(q=>d[q.id]),p.pl==null?1:p.pl));
  const m=c[p.id];return p.left[pickW(p.left.map(w=>m[w]),R)]}
// 화면 안내용(12-20, 규칙 그대로): p가 추 w를 올리면 남들이 남은 추 중 가장 작은 것만 내도 한계를 넘는지.
// 0 = 아님, 1 = 무조건 무너짐, 2 = 무너지고 남의 가장 큰 남은 추보다도 무거워 벌점까지 확정
function brDoom(S,p,w){const o=S.P.filter(q=>q!==p);if(w+o.reduce((a,q)=>a+Math.min(...q.left),0)<=S.limit)return 0;return o.every(q=>w>=Math.max(...q.left))?2:1}
// 남은 추가 아니면 가장 작은 남은 추로
const brFix=(p,w)=>p.left.includes(+w)?+w:p.left[0];
function brPlay(S,ws){
  const w={};for(const p of S.P){w[p.id]=brFix(p,ws[p.id]);p.hab.push(w[p.id]===Math.max(...p.left)?'hi':w[p.id]===Math.min(...p.left)?'lo':'mid');p.left.splice(p.left.indexOf(w[p.id]),1)}
  const vals=Object.values(w),total=vals.reduce((a,b)=>a+b,0),over=total>S.limit,max=Math.max(...vals);
  const heavy=over?S.P.filter(p=>w[p.id]===max).map(p=>p.id):[];
  for(const p of S.P){if(!over){p.pts+=w[p.id];p.got+=w[p.id]}else if(heavy.includes(p.id)){p.pts-=BR_PEN;p.fell++}}
  const res={L:S.limit,total,over,w,heavy};S.hist.push(res);S.round++;return res;
}
function brRank(S){return shuffle(S.P.slice(),S.R).sort((a,b)=>b.pts-a.pts||a.fell-b.fell).map(p=>p.id)}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const brTie=(S,o)=>{const c=(a,b)=>b.pts-a.pts||a.fell-b.fell,P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
const EXPORT={brTie,BR_ROUNDS,BR_PEN,BR_W,brNew,brStart,brBot,brPlay,brRank,brEV,brDoom};
// CORE END

const LINES={greedy:['큰 추부터 간다. 버티면 내 거야.','이번엔 무겁게.'],safe:['저는 가볍게 올릴게요.','무너지면 다 손해예요.'],calc:['남은 추를 보면 답이 나옵니다.','합은 한계 바로 아래일 겁니다.'],
  bluff:['5 올린다! …진짜로.','난 깃털만 올렸어.'],loyal:['딱 내 몫만 올릴게요.','다 같이 건너가요.'],fox:['누가 제일 무거울까?','난 두 번째면 충분해.'],coward:['흔들려요… 1만 올릴래요.','무, 무너지면 어떡해요.']};
const WT=(v,cls='')=>`<span class="bridge-wt${cls}"><i></i><b>${v}</b></span>`;
// 다리 그림: 합/한계 막대(한계 = 80% 지점)
const DECK=(L,total,over,sub)=>{const sc=L*1.25,pct=total==null?0:Math.min(100,total/sc*100);
  return`<div class="bridge-deck${over?' bridge-fall':''}"><div class="bridge-lbl"><span>${total==null?'합 ?':'합 <b>'+total+'</b>'}</span><span>${esc(sub||'')}</span><span>한계 <b>${L}</b></span></div>
  <div class="bridge-plank"><div class="bridge-fill" style="width:${pct}%"></div><div class="bridge-mark"></div></div></div>`};

LS.register({
  id:'bridge',title:'출렁다리',cat:'main',players:8,range:[3,8],
  sim(R,players){const S=brNew(R,players);while(S.round<BR_ROUNDS){brStart(S);const w={};for(const p of S.P)w[p.id]=brBot(S,p);brPlay(S,w)}
    const score={};for(const p of S.P)score[p.id]=p.pts;const o=brRank(S);return{order:o,tie:brTie(S,o),score}},
  desc:'몰래 올린 추의 합이 한계를 넘으면 가장 무거운 사람이 벌점.',
  goal:"다리가 버틸 만큼만 올려 점수 모으기",core:["라운드마다 다리 한계가 나오고, 모두 몰래 추 하나(1~5)를 올려요.","합이 한계 이하면 모두 올린 무게만큼 점수를 받아요.","넘으면 모두 0점, 가장 무거운 추를 올린 사람은 벌점이에요."],
  rules:`<ol><li>모두 추 <b>1·2·3·4·5</b>를 하나씩 받고 4라운드를 해요. 한 번 쓴 추는 끝, 하나는 남아요.</li>
<li>라운드마다 다리 <b>한계</b>가 먼저 공개돼요(인원에 맞춰 정해지고 조금씩 달라요).</li>
<li>모두 <b>몰래</b> 추 하나를 올리고 한꺼번에 공개해요.</li>
<li>합이 한계 <b>이하</b>면 다리가 버텨요. 모두 올린 무게만큼 점수.</li>
<li>합이 한계를 <b>넘으면</b> 무너져요. 아무도 점수가 없고, 가장 무거운 추를 올린 사람(동점이면 모두)은 <b>−${BR_PEN}점</b>.</li>
<li>남이 쓴 추는 모두 보여요. 끝나면 점수가 가장 많은 사람이 1위(같으면 벌점을 덜 받은 사람).</li></ol>`,
  intro:{kick:'GAME 05',slides:[
    {art:`<div class="tcard"><div class="kick">GAME 05</div><div class="tt serif">출렁다리</div><div class="ts">MAIN GAME · 참가자 8인</div><div class="ln2"></div></div>`,line:'다섯 번째 게임을 소개하겠습니다.'},
    {art:`<div class="bridge-row big">${BR_W.map((v,i)=>WT(v).replace('<span','<span style="animation-delay:'+i*90+'ms"')).join('')}</div>`,
     line:'모두 무게 추 1부터 5까지, 다섯 개를 받습니다. 네 라운드 동안 하나씩 다리에 올립니다.',memo:'한 번 쓴 추는 다시 쓸 수 없습니다. 하나는 끝까지 남습니다.'},
    {art:`<div class="bridge-ill">${DECK(20,17,false,'버팀')}<div class="bridge-row">${[['gold',4],['salt',1],['loyal',3]].map(([id,v])=>`<div>${mono(BOTS.find(b=>b.id===id))}<span class="bridge-get">+${v}</span></div>`).join('')}</div></div>`,
     line:'모두 몰래 올린 뒤 한꺼번에 공개합니다. 합이 한계 이하면 다리가 버팁니다.',memo:'버티면 모두 올린 무게만큼 점수를 받습니다.'},
    {art:`<div class="bridge-ill">${DECK(20,23,true,'무너짐')}<div class="bridge-row">${[['gold',5,'−5'],['fox',4,'0'],['rabbit',1,'0']].map(([id,v,g])=>`<div>${mono(BOTS.find(b=>b.id===id))}<span class="bridge-get${v===5?' bridge-neg':''}">${v} → ${g}</span></div>`).join('')}</div></div>`,
     line:'합이 한계를 넘으면 다리가 무너집니다. 아무도 점수를 받지 못하고, 가장 무거운 추를 올린 사람은 5점을 잃습니다.',memo:'가장 무거운 추가 여럿이면 모두 잃습니다.'},
    {art:`<div class="tlw"><div class="tl"><span>한계 19</span>›<span>21</span>›<span>18</span>›<span>20</span></div><div class="tlb">라운드마다 달라지는 한계</div></div>`,
     line:'한계는 라운드마다 조금씩 다르고, 올리기 전에 알려 드립니다.',memo:'남이 쓴 추도 모두 보입니다. 누가 큰 추를 아껴 두었는지 살피십시오.'},
    {art:`<div class="tlw"><div class="castrow">${CAST.map(p=>mono(p)).join('')}</div><div class="kick">PLAYERS 8</div></div>`,line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.bridge-deck{border:1px solid var(--line);border-radius:12px;padding:8px 10px 10px;background:linear-gradient(180deg,#16161c,#0e0e12);margin-bottom:8px}
.bridge-lbl{display:flex;justify-content:space-between;align-items:baseline;font-size:12.5px;color:var(--mu);margin-bottom:6px}
.bridge-lbl b{font-size:18px;color:var(--gold2);font-weight:900}
.bridge-lbl span:nth-child(2){font-weight:800;color:var(--gold2)}
.bridge-plank{position:relative;height:16px;border-radius:4px;background:repeating-linear-gradient(90deg,#2a2218 0 14px,#1f1a12 14px 16px);border:1px solid rgba(224,193,128,.35)}
.bridge-plank::before,.bridge-plank::after{content:"";position:absolute;top:-9px;width:2px;height:9px;background:rgba(224,193,128,.5)}
.bridge-plank::before{left:6px}.bridge-plank::after{right:6px}
.bridge-fill{position:absolute;left:0;top:0;bottom:0;border-radius:3px;background:linear-gradient(90deg,#b38a45,#e6c47f);transition:width .6s ease}
.bridge-mark{position:absolute;left:80%;top:-5px;bottom:-5px;width:2px;background:var(--crim);box-shadow:0 0 6px var(--crim)}
.bridge-fall .bridge-plank{animation:shake .45s;border-color:var(--crim)}
.bridge-fall .bridge-fill{background:linear-gradient(90deg,#8c2a33,var(--crim))}
.bridge-fall .bridge-lbl span:nth-child(2){color:var(--crim)}
.bridge-ps{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:8px}
.bridge-p{border:1px solid rgba(255,255,255,.07);border-radius:10px;padding:5px 3px 4px;text-align:center;background:rgba(255,255,255,.02);position:relative}
.bridge-p .mono{margin:0 auto 1px}
.bridge-p .nm{font-size:11.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bridge-p .st{font-size:11px;color:var(--mu)}.bridge-p .st b{color:var(--gold2)}
.bridge-left{display:flex;justify-content:center;gap:2px;margin-top:2px}
.bridge-left i{font-style:normal;font-size:11px;font-weight:800;width:11px;line-height:12px;border-radius:2px;background:rgba(236,210,154,.18);color:var(--gold2)}
.bridge-left i.bridge-used{background:none;color:#4a473f;text-decoration:line-through}
.bridge-bd{position:absolute;top:-7px;right:3px;font-size:11px;font-weight:900;background:var(--gold2);color:#1a140a;border-radius:6px;padding:0 5px;line-height:16px}
.bridge-p.bridge-hv{border-color:var(--crim)}.bridge-p.bridge-hv .bridge-bd{background:var(--crim);color:#fff}
.bridge-p.bridge-me{border-color:rgba(236,210,154,.35)}
.bridge-row{display:flex;gap:10px;justify-content:center}
.bridge-row.big{gap:12px}
.bridge-row>div{display:grid;justify-items:center;gap:6px}
.bridge-wt{display:inline-grid;justify-items:center;animation:fin .4s backwards}
.bridge-wt i{width:12px;height:7px;border:2px solid var(--gold);border-bottom:0;border-radius:7px 7px 0 0}
.bridge-wt b{display:grid;place-items:center;width:40px;height:34px;border-radius:8px 8px 11px 11px;background:linear-gradient(180deg,#3a3326,#1d1913);border:1px solid var(--gold);color:var(--gold2);font-size:18px;font-weight:900}
.bridge-ill{display:grid;gap:12px;width:min(300px,100%)}
.bridge-get{font-size:13px;font-weight:800;color:var(--grn)}.bridge-get.bridge-neg{color:var(--crim)}
.bridge-pick{display:flex;gap:6px;justify-content:center;margin-top:8px}
.bridge-pick button{flex:1;max-width:58px;min-height:54px;border:1px solid var(--line);border-radius:10px;background:#15151a;padding:4px 0 2px;display:grid;justify-items:center}
.bridge-pick button .bridge-wt b{width:34px;height:28px;font-size:16px}
.bridge-pick button[aria-pressed="true"]{border-color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.3),0 0 16px rgba(201,164,92,.3)}
.bridge-pick button:disabled{opacity:.25}
.bridge-pick button.bridge-doom,.bridge-pick button.bridge-doom[aria-pressed="true"]{border-color:var(--crim)}
.bridge-pick button.bridge-doom .bridge-wt b{border-color:var(--crim);color:var(--crim)}
.bridge-tip{font-size:11.5px;color:var(--mu);text-align:center;margin-top:6px}
@media (max-height:740px){.bridge-deck{padding:6px 10px 8px;margin-bottom:6px}.bridge-ps{gap:5px;margin-bottom:6px}.bridge-pick{margin-top:6px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    const S=brNew(ctx.R,ctx.players),me=S.P.find(p=>p.me),info=id=>ctx.players.find(p=>p.id===id);
    const NM=id=>{const n=info(id).name;return id==='me'&&n==='나'?'당신':n};
    // 말 한 줄은 0.9초 + 글자당 0.04초 읽을 시간
    const line=async(id,t)=>{ctx.say(id,t);await ctx.wait(900+40*t.length)};
    ctx.body.innerHTML=`<div class="bridge-top"></div><div class="bridge-ps"></div>`;
    ctx.body.appendChild(ctx.talk);
    const pick=document.createElement('div');pick.className='bridge-pick';ctx.body.appendChild(pick);
    const tip=document.createElement('div');tip.className='bridge-tip';ctx.body.appendChild(tip);
    const top=ctx.body.querySelector('.bridge-top'),ps=ctx.body.querySelector('.bridge-ps');
    const drawPs=r=>{ps.innerHTML=S.P.map(p=>{const q=info(p.id);let cls='bridge-p'+(p.me?' bridge-me':''),bd='';
      if(r){bd=`<span class="bridge-bd">${r.w[p.id]}</span>`;if(r.heavy.includes(p.id))cls+=' bridge-hv'}
      return`<div class="${cls}">${bd}${mono(q,1)}<div class="nm">${esc(q.name)}</div><div class="st">점수 <b>${p.pts}</b></div><div class="bridge-left">${BR_W.map(v=>`<i class="${p.left.includes(v)?'':'bridge-used'}">${v}</i>`).join('')}</div></div>`}).join('')};
    drawPs();top.innerHTML=DECK(20,null,false,'');
    ctx.card({kick:'GAME 05',big:'출렁다리',sm:`추 1~5 · ${BR_ROUNDS}라운드 · 무너지면 가장 무거운 사람 −${BR_PEN}`});
    await ctx.wait(1900);
    while(S.round<BR_ROUNDS){
      // 한계(무작위)는 심판 값으로 — 온라인 기기마다 같게
      const k=S.round+1,L=S.limit=await ctx.act(null,'L'+S.round,()=>brStart(S),{ok:v=>Number.isInteger(v)&&Math.abs(v-Math.round(S.n*BR_K))<=2});
      ctx.pill(`${k}/${BR_ROUNDS} 라운드`);drawPs();top.innerHTML=DECK(L,null,false,`${k}라운드`);ctx.picked(null);
      await line(null,`${k}라운드, 다리 한계는 ${L}입니다.`);
      const talkers=shuffle(S.P.filter(p=>!p.me&&p.type!=='human'),TK(1,k)).slice(0,TK(2,k)()<.5?1:2);// 사람 자리(온라인)는 봇 대사 없음
      for(const t of talkers){const l=LINES[t.type]||['…'];await line(t.id,l[Math.floor(TK(3,k,S.P.indexOf(t))()*l.length)])}
      // 봇 추는 내 추를 보기 전에 정한다(공개된 지난 추만 씀). 온라인: 추는 모두 몰래 동시에(ctx.act secret, 내 것부터), 봇 자리는 방장 기기만 계산
      const BR=await ctx.hs('bw'+S.round),ws={},pre={},wk='w'+S.round,wok=p=>v=>p.left.includes(v);if(BR)for(const p of S.P)if(!p.me&&p.type!=='human')pre[p.id]=brBot(S,p,BR); // 친구 기기(BR=null)는 봇 추를 정하지 않음
      const mine=await ctx.act(me.id,wk,ctx.auto?async()=>{await ctx.wait(100);return brBot(S,{...me,type:me.type||'calc'})}:()=>ctx.input(res=>{
        let sel=me.left.includes(3)?3:me.left[Math.floor(me.left.length/2)];
        // 무조건 무너지는 추(12-20 플레이: 마지막 라운드 1·5 중 5가 확정 붕괴인데 경고 없이 기본 선택이었음) → 빨간 표시·경고 글, 기본 선택은 피함
        const dm=w=>brDoom(S,me,w),lo=S.P.filter(q=>q!==me).reduce((a,q)=>a+Math.min(...q.left),0),safe=me.left.filter(w=>!dm(w));
        if(dm(sel)&&safe.length)sel=safe[safe.length-1];
        const draw=()=>{pick.innerHTML=BR_W.map(v=>{const d=me.left.includes(v)&&dm(v);return`<button data-w="${v}" aria-pressed="${v===sel}" ${me.left.includes(v)?'':'disabled'}${d?' class="bridge-doom"':''} aria-label="추 ${v}${d?', 무조건 무너짐':''}">${WT(v)}</button>`}).join('');
          const d=dm(sel);tip.textContent=d?`${jo('추 '+sel,'은','는')} 무조건 무너져요${d>1?` · −${BR_PEN}점`:''} (남이 가장 작은 추만 내도 합 ${sel+lo})`:`합이 ${L}보다 크면 무너져요 · ${safe.length<me.left.length?'빨간 추는 무조건 무너져요':`가장 무거운 추는 −${BR_PEN}점`}`};
        pick.onclick=e=>{const t=e.target.closest('button');if(!t||t.disabled)return;const v=+t.dataset.w;if(me.left.includes(v)){sel=v;draw()}};
        draw();ctx.hint(`추 하나를 골라 올리세요. 합이 ${L}보다 크면 무너져요.`);
        ctx.bar.innerHTML='<button class="btn">올리기</button>';ctx.bar.firstChild.onclick=()=>res(sel);
      }),{secret:true,ok:wok(me)});
      pick.innerHTML='';tip.textContent='';ctx.hint('');ctx.bar.innerHTML='';
      ws.me=mine;ctx.picked('me');
      // 남은 봇이 한 명씩 고르는 모습 → 모두 고르면 공개(온라인 남의 사람 자리는 그 사람 추를 기다림. 시간이 지나 봇이 맡으면 그때 계산)
      let ch=Promise.resolve();
      await Promise.all(shuffle(S.P.filter(p=>!p.me),ctx.R).map(p=>ctx.act(p.id,wk,()=>ch=ch.then(()=>ctx.think(p.id,600+ctx.R()*400)).then(()=>p.id in pre?pre[p.id]:brBot(S,p,BR||S.R)),{secret:true,ok:wok(p)})
        .then(v=>{ws[p.id]=v;ctx.picked(p.id)})));
      await ctx.wait(500);
      const r=brPlay(S,ws);
      drawPs(r);top.innerHTML=DECK(L,r.total,r.over,r.over?'무너짐!':'버팀');ctx.turn(null,`합 ${r.total} · ${r.over?'다리 붕괴':'무사 통과'}`);
      ctx.flash(r.over?'다리 붕괴':'무사 통과',r.over?'bad':'good',`합 ${r.total} · 한계 ${L}`);await ctx.wait(600);
      if(!r.over)await line(null,`합 ${r.total}, 한계 ${L} 이하! 모두 올린 만큼 점수를 받습니다.`);
      else{const hv=r.heavy.map(NM).join(', ');
        await line(null,`합 ${r.total}, 무너졌습니다! 가장 무거운 추를 올린 ${jo(hv,'이','가')} ${BR_PEN}점을 잃습니다.`);
        const v=r.heavy.find(id=>!info(id).me&&info(id).type!=='human');if(v)await line(v,TK(4,k)()<.5?'내 탓이라고? …맞네.':'이렇게 무너질 줄이야.')}
      if(ctx.auto)await ctx.wait(150);
      else await ctx.input(res=>{ctx.bar.innerHTML=`<button class="btn">${S.round<BR_ROUNDS?'다음 라운드':'결과 보기'}</button>`;ctx.bar.firstChild.onclick=()=>res()});
      ctx.bar.innerHTML='';
    }
    // 끝 순위(동점은 무작위)는 심판 값으로 — 온라인 기기마다 같게. 남이 보낸 순서는 점수·벌점 순서가 맞는지 검사
    const o0=brRank(S),cmp=(a,b)=>b.pts-a.pts||a.fell-b.fell,ix=await ctx.act(null,'rk',()=>o0.map(id=>S.P.findIndex(p=>p.id===id)),
      {ok:v=>Array.isArray(v)&&v.length===S.n&&new Set(v).size===v.length&&v.every((i,j)=>Number.isInteger(i)&&i>=0&&i<S.n&&(!j||cmp(S.P[v[j-1]],S.P[i])<=0))});
    const order=ix.map(i=>S.P[i].id),score={};for(const p of S.P)score[p.id]=p.pts;
    // 판 기록: 라운드마다 한계·합과 각자 몰래 올린 추(큰 순), 끝에 남긴 추
    const RN=id=>id==='me'?'나':info(id).name,wrap=(h,a)=>a.reduce((o,x)=>{const l=o[o.length-1];if((l+' '+x).length>60)o.push('   '+x);else o[o.length-1]=l+' '+x;return o},[h]);
    const review=[...S.hist.flatMap((h,i)=>wrap(`${i+1}R 한계 ${h.L} 합 ${h.total} ${h.over?'붕괴':'버팀'}:`,S.P.map(p=>p.id).sort((a,b)=>h.w[b]-h.w[a]).map(id=>`${RN(id)} ${h.w[id]}`))),
      ...wrap('남긴 추:',S.P.map(p=>`${RN(p.id)} ${p.left.join(',')||'-'}`))];
    ctx.done({order,tie:brTie(S,order),score,unit:'점',mine:[['점수',me.pts],['얻은 무게',me.got],['벌점',me.fell+'번'],['남은 추',me.left.join(',')||'-']],review});
  }
});
})();
