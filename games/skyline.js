(()=>{
// CORE START — 빌딩 숲 규칙(화면과 상관없음, sim/skyline.test.js가 이 구간을 읽는다)
const SK_N=4,SK_T=240,SK_BOT=.6,SK_KEEP=[9,11]; // 4×4, 제한 4분, 봇이 풀 확률, 남기는 바깥 숫자 수(16개 중)
// 바깥 숫자 자리 k=면*n+j: 면 0 위(왼→오) · 1 오른쪽(위→아래) · 2 아래(왼→오) · 3 왼쪽(위→아래). 돌려주는 칸 번호는 그 숫자 쪽에서 보는 차례
function skLine(n,k){const s=Math.floor(k/n),j=k%n,a=[...Array(n).keys()];
  return s===0?a.map(i=>i*n+j):s===1?a.map(i=>j*n+n-1-i):s===2?a.map(i=>(n-1-i)*n+j):a.map(i=>j*n+i)}
const skSee=a=>{let m=0,k=0;for(const v of a)if(v>m){m=v;k++}return k}; // 보이는 빌딩 수
const skClues=(n,g)=>[...Array(4*n).keys()].map(k=>skSee(skLine(n,k).map(i=>g[i])));
function skLatin(R,n){const g=new Array(n*n).fill(0); // 줄마다·칸 줄마다 1~n 한 번씩인 무작위 답
  const go=i=>{if(i===n*n)return true;const r=Math.floor(i/n),c=i%n;
    for(const v of shuffle([...Array(n)].map((_,k)=>k+1),R)){let ok=true;for(let k=0;k<n;k++)if(g[r*n+k]===v||g[k*n+c]===v)ok=false;
      if(ok){g[i]=v;if(go(i+1))return true;g[i]=0}}
    return false};
  go(0);return g}
// 답 개수 세기(lim개까지). clue 0은 지운 숫자, giv 0은 빈칸
function skCount(n,clue,giv,lim=2){
  const g=giv.slice(),L=[...Array(4*n).keys()].map(k=>skLine(n,k)),on=g.map((_,i)=>L.map((l,k)=>k).filter(k=>clue[k]>0&&L[k].includes(i)));let cnt=0;
  // 앞에서부터 채운 칸까지 보이는 수가 바깥 숫자를 넘거나, n이 나왔는데 다르면 막힘
  const okL=k=>{let m=0,s=0;for(const i of L[k]){const x=g[i];if(!x)return s<clue[k];if(x>m){m=x;s++;if(x===n)return s===clue[k]}}return s===clue[k]};
  const go=i=>{if(cnt>=lim)return;if(i===n*n){cnt++;return}
    const r=Math.floor(i/n),c=i%n,f=giv[i];
    for(let v=1;v<=n;v++){if(f&&v!==f)continue;let ok=true;
      for(let k=0;k<n;k++)if((k!==c&&g[r*n+k]===v)||(k!==r&&g[k*n+c]===v))ok=false;
      if(!ok)continue;g[i]=v;if(on[i].every(okL))go(i+1);g[i]=f}};
  go(0);return cnt}
// 사람식 풀이(찍지 않기). lv 0: 바깥 1이면 맨 앞이 n · 바깥 n이면 1~n 차례 · 줄마다 한 번씩(후보 하나뿐인 칸, 들어갈 곳 하나뿐인 숫자)
// lv 1: + 거리 요령(바깥 c면 d번째 칸은 n-c+1+d 이하) · lv 2: + 줄 따져 보기(한 줄에 들어갈 수 있는 순서를 다 세어 봄)
// 남은 모르는 칸 수(0이면 풀림, -1이면 모순)
function skLogic(n,clue,giv,lv){
  const ALL=((1<<n)-1)<<1,one=m=>m&&!(m&m-1),val=m=>31-Math.clz32(m),cand=giv.map(v=>v?1<<v:ALL),L=[...Array(4*n).keys()].map(k=>skLine(n,k));
  L.forEach((l,k)=>{const c=clue[k];if(!c)return;
    if(c===1)cand[l[0]]&=1<<n;if(c===n)l.forEach((i,d)=>cand[i]&=1<<d+1);
    if(lv>=1)l.forEach((i,d)=>{const mx=n-c+1+d;if(mx<n)cand[i]&=(1<<mx+1)-2})});
  const U=[...Array(n).keys()].flatMap(j=>[{l:L[3*n+j],a:clue[3*n+j],b:clue[n+j]},{l:L[j],a:clue[j],b:clue[2*n+j]}]); // 가로·세로 줄과 양 끝 숫자
  for(let ch=true;ch;){ch=false;
    if(cand.some(m=>!m))return -1;
    for(const{l}of U){
      for(const i of l)if(one(cand[i]))for(const j of l)if(j!==i&&cand[j]&cand[i]){cand[j]&=~cand[i];ch=true}
      for(let v=1;v<=n;v++){const w=l.filter(i=>cand[i]&1<<v);if(w.length===1&&cand[w[0]]!==1<<v){cand[w[0]]=1<<v;ch=true}}}
    if(lv>=2&&!ch)for(const{l,a,b}of U){const ok=l.map(()=>0),p=[];
      const go=d=>{if(d===n){if((!a||skSee(p)===a)&&(!b||skSee(p.slice().reverse())===b))p.forEach((v,j)=>ok[j]|=1<<v);return}
        for(let v=1;v<=n;v++)if(cand[l[d]]&1<<v&&!p.includes(v)){p.push(v);go(d+1);p.pop()}};
      go(0);l.forEach((i,j)=>{if(cand[i]&~ok[j]){cand[i]&=ok[j];ch=true}})}}
  return cand.some(m=>!m)?-1:cand.filter(m=>!one(m)).length}
// 문제 만들기: 무작위 답 → 바깥 숫자를 다 보인 뒤 무작위 차례로 지우되, 줄 따져 보기(lv2)로 끝까지 풀리는 동안만 지움(그러면 답도 하나).
// 9~11개 남으면 멈춤(더 지우면 사람이 3분 안에 못 풂). 기본 요령(lv0·lv1)으로 풀리는 판은 따로 고르지 않음 — 시험에서 비율만 잰다
function skGen(R,n=SK_N){
  for(let t=0;t<400;t++){
    const sol=skLatin(R,n),clue=skClues(n,sol),giv=new Array(n*n).fill(0),keep=SK_KEEP[0]+Math.floor(R()*(SK_KEEP[1]-SK_KEEP[0]+1));let shown=4*n;
    for(const k of shuffle([...clue.keys()],R)){if(shown<=keep)break;const c=clue[k];clue[k]=0;if(skLogic(n,clue,giv,2)===0)shown--;else clue[k]=c}
    if(skLogic(n,clue,giv,2))continue;
    return{n,sol,clue,giv}}
  throw new Error('빌딩 숲 문제를 만들지 못함')}
const skFresh=P=>P.giv.slice();
// 판정: 줄마다·칸 줄마다 1~n 한 번씩, 보이는 바깥 숫자가 모두 맞음(만든 답과 같을 필요 없음)
function skDup(n,g){const bad=new Set(); // 같은 줄에 같은 숫자가 겹친 칸
  for(let i=0;i<n*n;i++)if(g[i])for(let j=0;j<n*n;j++)if(j!==i&&g[j]===g[i]&&(Math.floor(i/n)===Math.floor(j/n)||i%n===j%n))bad.add(i);return bad}
const skFull=(n,g,k)=>skLine(n,k).every(i=>g[i]);
const skClueOk=(n,g,clue,k)=>skSee(skLine(n,k).map(i=>g[i]))===clue[k];
function skCheck(n,clue,g){
  if(!Array.isArray(g)||g.length!==n*n||!g.every(v=>Number.isInteger(v)&&v>=1&&v<=n))return false;
  return!skDup(n,g).size&&clue.every((c,k)=>!c||skClueOk(n,g,clue,k))}
// 끝난 뒤 복기(글자 줄): 성공은 검산, 실패는 바깥 숫자와 정답 격자([ ]는 처음부터 채워진 칸, ·는 지운 바깥 숫자)
function skReview(P,g,ok){const n=P.n,sh=P.clue.filter(Boolean).length;
  if(ok){const hit=P.clue.filter((c,k)=>c&&skClueOk(n,g,P.clue,k)).length;return[`가로 ${n}줄·세로 ${n}줄 1~${n} 한 번씩 · 바깥 숫자 ${hit}/${sh}개 맞음 ✓`]}
  const cl=k=>P.clue[k]?String(P.clue[k]):'·',edge=s=>'    '+[...Array(n).keys()].map(j=>` ${cl(s*n+j)} `).join('');
  return['정답 · 바깥 숫자 = 그쪽에서 보이는 빌딩 수',edge(0),
    ...[...Array(n).keys()].map(r=>` ${cl(3*n+r)}  `+[...Array(n).keys()].map(c=>{const i=r*n+c;return P.giv[i]?`[${P.sol[i]}]`:` ${P.sol[i]} `}).join('')+`  ${cl(n+r)}`),edge(2)]}
const skSim=R=>({solved:R()<SK_BOT}); // 봇이 혼자 풀 확률
const EXPORT={SK_N,SK_T,SK_BOT,SK_KEEP,skLine,skSee,skClues,skLatin,skCount,skLogic,skGen,skFresh,skDup,skCheck,skReview,skSim};
// CORE END
const mmss=t=>`${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`;
// 판 그림(게임·소개 함께 씀): 바깥 숫자 + 칸. cell(i)=칸 하나의 HTML, done=줄이 다 찼을 때 바깥 숫자를 초록/빨강으로
function skGrid(n,clue,g,cell,done){const q=k=>{const c=clue[k];if(!c)return'<span></span>';
    const f=done&&skLine(n,k).every(i=>g[i]),ok=f&&skSee(skLine(n,k).map(i=>g[i]))===c;return`<span class="skyline-q${f?ok?' skyline-ok':' skyline-bad':''}">${c}</span>`},a=[...Array(n).keys()];
  return`<span></span>${a.map(c=>q(c)).join('')}<span></span>${a.map(r=>q(3*n+r)+a.map(c=>cell(r*n+c)).join('')+q(n+r)).join('')}<span></span>${a.map(c=>q(2*n+c)).join('')}<span></span>`}
// 소개용
const DG=[2,1,4,3,1,4,3,2,4,3,2,1,3,2,1,4],DC=skClues(4,DG),DHALF=DG.map((v,i)=>[0,3,5,10,12,15].includes(i)?v:0);
const demo=(g,sel=-1)=>`<div class="skyline-bd skyline-mini">${skGrid(4,DC,g,i=>`<i class="skyline-c${i===sel?' skyline-sel':''}" style="--h:${g[i]/4}">${g[i]||''}</i>`,true)}</div>`;
const DROW=`<div class="skyline-row"><b>2</b><span>→</span>${[2,1,4,3].map((h,i)=>`<i class="${i%2?'':'skyline-v'}" style="--h:${h}"><em>${h}</em></i>`).join('')}</div>`;

LS.register({
  id:'skyline',title:'빌딩 숲',cat:'puzzle',players:1,range:[1,1],limit:SK_T,
  sim:skSim,
  desc:'바깥 숫자는 보이는 빌딩 수. 줄마다 높이 1~4를 한 번씩.',
  goal:"시간 안에 빌딩 높이 모두 채우기",core:["칸마다 높이 1~4인 빌딩을 하나씩 세워요.","가로줄·세로줄마다 1~4가 한 번씩 들어가요.","바깥 숫자 = 그쪽에서 보이는 빌딩 수예요."],
  rules:`<ol><li>칸마다 높이 1~4인 빌딩을 하나씩 세워요.</li>
<li>가로줄과 세로줄마다 1~4가 <b>한 번씩</b> 들어가요.</li>
<li>바깥 숫자는 그쪽에서 바라볼 때 <b>보이는 빌딩 수</b>예요. 높은 빌딩이 뒤의 낮은 빌딩을 가려요.</li>
<li>바깥 숫자가 없는 자리는 몇 개가 보여도 괜찮아요.</li>
<li>칸을 누르고 아래 숫자를 누르면 들어가요. '지우기'로 빼요.</li>
<li>제한 시간 <b>4분</b>, 힌트 <b>1번</b>(틀렸거나 빈 칸 하나에 맞는 숫자).</li></ol>`,
  intro:{kick:'PUZZLE 08',slides:[
    {art:`<div class="tcard"><div class="kick">PUZZLE 08</div><div class="tt serif">빌딩 숲</div><div class="ts">RETRY ROOM · 혼자 풀기</div><div class="ln2"></div></div>`,line:'재도전 방의 퍼즐, 빌딩 숲을 소개하겠습니다.'},
    {art:DROW,line:'바깥 숫자는 그쪽에서 바라볼 때 보이는 빌딩 수입니다.',memo:'왼쪽에서 보면 2와 4만 보입니다. 1과 3은 앞의 더 높은 빌딩에 가려집니다.'},
    {art:demo(DG),line:'가로줄과 세로줄마다 높이 1부터 4가 한 번씩 들어갑니다.',memo:'바깥 숫자가 없는 자리는 몇 개가 보여도 괜찮습니다.'},
    {art:`<div class="tlw">${demo(DHALF,1)}<div class="skyline-dpad"><i>1</i><i>2</i><i>3</i><i>4</i></div></div>`,line:'칸을 누르고 아래 숫자를 누르십시오.',memo:'줄이 다 차면 바깥 숫자가 초록(맞음)이나 빨강(틀림)으로 바뀝니다.'},
    {art:`<div class="tlw"><div class="tl"><span>4:00</span>·<span>힌트 1번</span></div><div class="tlb">시간 안에 모든 칸을 맞게 채우면 재도전 성공</div></div>`,line:'4분 안에 모든 칸을 채우면 재도전 성공입니다.',memo:'힌트는 틀렸거나 빈 칸 하나에 맞는 숫자를 넣어 줍니다.'},
    {art:demo(DG),line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`
.skyline-bd{display:grid;grid-template-columns:28px repeat(4,minmax(0,60px)) 28px;gap:5px;justify-content:center;align-items:center}
.skyline-mini{grid-template-columns:20px repeat(4,34px) 20px;gap:4px}
.skyline-q{display:grid;place-items:center;font-size:16px;font-weight:900;color:var(--gold2);min-width:0}
.skyline-mini .skyline-q{font-size:13px}
.skyline-q.skyline-ok{color:var(--grn)}.skyline-q.skyline-bad{color:var(--red)}
.skyline-c{aspect-ratio:1;border-radius:9px;border:1px solid rgba(201,164,92,.35);display:grid;place-items:center;font-size:22px;font-weight:900;font-style:normal;color:var(--gold2);min-width:0;padding:0;
  background:linear-gradient(0deg,rgba(201,164,92,.26) calc(var(--h,0)*100%),#131217 0)}
.skyline-mini .skyline-c{font-size:15px;border-radius:6px}
.skyline-c.skyline-sel{border:2px solid var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.3)}
.skyline-c.skyline-dup{color:var(--red)}
.skyline-c.skyline-hl{animation:skyline-glow 1.2s 2}
.skyline-g{color:#bdb5a2;border-color:rgba(255,255,255,.08)}
.skyline-pad{display:flex;gap:6px;justify-content:center;margin-top:12px}
.skyline-k{flex:1 1 0;max-width:58px;height:48px;border-radius:10px;border:1px solid var(--gold);background:#17150f;color:var(--gold2);font-size:20px;font-weight:900;padding:0;min-width:0}
.skyline-k.skyline-del{max-width:84px;flex-grow:1.6;font-size:14px;border-color:var(--line)}
.skyline-k:disabled{opacity:.25}
.skyline-dpad{display:flex;gap:6px}.skyline-dpad i{width:34px;height:36px;border-radius:8px;border:1px solid var(--gold);display:grid;place-items:center;font-style:normal;font-weight:900;color:var(--gold2)}
.skyline-row{display:flex;align-items:flex-end;gap:6px;height:120px}
.skyline-row b{font-size:22px;color:var(--gold2);align-self:center}.skyline-row span{color:var(--mu);align-self:center;margin-right:4px}
.skyline-row i{width:34px;height:calc(var(--h)*26px);border-radius:4px 4px 0 0;background:#2a2620;border:1px solid rgba(255,255,255,.08);display:grid;place-items:end center;font-style:normal;animation:fin .5s backwards}
.skyline-row i.skyline-v{background:linear-gradient(180deg,#e6c47f,#8a6a35);border-color:var(--gold)}
.skyline-row em{font-style:normal;font-weight:900;font-size:13px;color:#fff;padding-bottom:3px}
.skyline-talk{margin-top:12px}.skyline-talk .talk{height:auto;min-height:56px;justify-content:center}.skyline-talk .ln:not(:last-child){display:none}
.skyline-bd.skyline-win .skyline-c{border-color:var(--grn)}
.skyline-bd.skyline-hot{border-radius:12px;animation:skyline-hot 1s infinite}
@keyframes skyline-hot{50%{box-shadow:0 0 0 2px var(--red),0 0 18px rgba(224,87,77,.45)}}
@keyframes skyline-glow{50%{box-shadow:0 0 0 3px var(--grn),0 0 18px var(--grn)}}`,
  async play(ctx){
    const P=skGen(ctx.R),n=P.n,g=skFresh(P),shown=P.clue.filter(Boolean).length;let left=Math.round(SK_T*(ctx.players[0].tm||1)),sel=-1,hints=1,lock=true,over=false,fin=null,warned=false;
    ctx.body.innerHTML=`<div class="skyline-bd"></div><div class="skyline-pad"></div><div class="skyline-talk"></div>`;
    const q=s=>ctx.body.querySelector(s),bd=q('.skyline-bd'),pad=q('.skyline-pad');
    q('.skyline-talk').appendChild(ctx.talk);
    const open=[...g.keys()].filter(i=>!P.giv[i]);
    const draw=(hl=-1)=>{const dup=skDup(n,g);
      bd.innerHTML=skGrid(n,P.clue,g,i=>{const v=g[i],r=Math.floor(i/n)+1,c=i%n+1;
        return P.giv[i]?`<div class="skyline-c skyline-g" style="--h:${v/n}">${v}</div>`:
          `<button class="skyline-c${i===sel?' skyline-sel':''}${dup.has(i)?' skyline-dup':''}${i===hl?' skyline-hl':''}" style="--h:${v/n}" data-i="${i}" aria-label="${r}행 ${c}열 ${v||'빈칸'}">${v||''}</button>`},true);
      pad.innerHTML=[...Array(n)].map((_,k)=>`<button class="skyline-k" data-v="${k+1}"${lock?' disabled':''}>${k+1}</button>`).join('')+`<button class="skyline-k skyline-del" data-v="0"${lock?' disabled':''}>지우기</button>`;
      const hb=ctx.bar.querySelector('[data-a="hint"]');if(hb){hb.disabled=!hints||lock;hb.textContent=hints?'힌트 1':'힌트 끝'}};
    const tick=()=>ctx.pill(mmss(left));
    const check=()=>{
      if(open.some(i=>!g[i])){warned=false;return}
      if(!skCheck(n,P.clue,g)){if(!warned){warned=true;ctx.say(null,'맞지 않는 줄이 있습니다. 빨간 숫자를 고치십시오.')}return}
      over=true;lock=true;sel=-1;draw();bd.classList.remove('skyline-hot');bd.classList.add('skyline-win');fin(true)};
    const tapCell=i=>{if(lock||!open.includes(i))return;sel=i;draw()};
    const tapKey=v=>{if(lock||sel<0||!(v>=0&&v<=n))return;g[sel]=v;draw();check()};
    const useHint=()=>{if(lock||!hints)return;const i=open.find(j=>g[j]!==P.sol[j]);if(i==null)return;hints=0;g[i]=P.sol[i];sel=i;draw(i);
      ctx.say(null,`힌트입니다. 이 칸은 높이 ${g[i]}입니다.`);check()};
    const clearAll=()=>{if(lock)return;for(const i of open)g[i]=0;draw()};
    bd.onclick=e=>{const t=e.target.closest('button[data-i]');if(t)tapCell(+t.dataset.i)};
    pad.onclick=e=>{const t=e.target.closest('button[data-v]');if(t)tapKey(+t.dataset.v)};
    ctx.bar.innerHTML='<button class="btn ghost" data-a="hint">힌트 1</button><button class="btn ghost" data-a="clear">모두 지우기</button>';
    ctx.bar.children[0].onclick=useHint;ctx.bar.children[1].onclick=clearAll;
    draw();tick();
    ctx.card({kick:'PUZZLE 08',big:'빌딩 숲',sm:`${n}×${n} · 제한 4분`});
    await ctx.wait(1900);
    lock=false;sel=open[0];draw();ctx.say(null,'칸을 누르고 아래 숫자를 누르십시오. 바깥 숫자는 보이는 빌딩 수입니다.');
    const ok=await new Promise(res=>{fin=res;
      (async()=>{while(!over){await ctx.clock(1000);if(over)return;left--;tick();
        if(left===10){bd.classList.add('skyline-hot');ctx.say(null,'10초 남았습니다.')} // 마지막 10초는 판이 빨갛게 깜빡임
        if(left<=0){over=true;lock=true;res(false)}}})();
      if(ctx.auto)(async()=>{ // 자동 시험: 첫 칸에 틀린 숫자를 넣었다 고치고, 힌트를 쓰고, 나머지를 채운다
        const step=()=>ctx.wait(300),i0=open[0];
        await step();tapCell(i0);tapKey(P.sol[i0]%n+1);await step();tapKey(0);
        await step();useHint();
        for(const i of open){if(over)break;if(g[i]===P.sol[i])continue;await step();tapCell(i);tapKey(P.sol[i])}
      })();
    });
    ctx.bar.innerHTML='';bd.classList.remove('skyline-hot');
    ctx.flash(ok?'성공':'실패',ok?'good':'bad',ok?`${mmss(left)} 남기고 풀었습니다`:'시간이 다 됐습니다');
    const mine=g.slice();
    if(ok){ctx.say(null,`완성입니다. ${mmss(left)} 남기고 풀었습니다.`);await ctx.wait(1500)}
    else{sel=-1;P.sol.forEach((v,i)=>g[i]=v);draw();ctx.say(null,'시간이 다 됐습니다. 정답은 이렇습니다.');
      if(ctx.auto)await ctx.wait(800);else await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()})}
    ctx.done({order:['me'],solved:ok,score:{me:ok?left:0},unit:'초',note:ok?'':'시간 안에 모든 칸을 채우지 못했습니다.',
      mine:[['남은 시간',ok?mmss(left):'0:00'],['판',`${n}×${n}`],['바깥 숫자',`${shown}개`],['힌트',hints?'안 씀':'1회']],review:skReview(P,mine,ok)});
  }
});
})();
