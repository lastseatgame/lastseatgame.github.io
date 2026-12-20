(()=>{
// CORE START — 숫자 그림 규칙(화면과 상관없음, sim/pixel.test.js가 이 구간을 읽는다)
const PX_N=6,PX_T=240,PX_BOT=.6; // 6×6(320폭에서 칸 40px), 제한 4분, 봇이 풀 확률
const pxRuns=a=>{const o=[];let k=0;for(const x of a){if(x===1)k++;else if(k){o.push(k);k=0}}if(k)o.push(k);return o}; // 이어 칠한 칸 묶음 길이들(빈 줄은 [])
const pxLines=n=>{const a=[...Array(n).keys()];return[...a.map(r=>a.map(c=>r*n+c)),...a.map(c=>a.map(r=>r*n+c))]}; // 가로 n줄, 세로 n줄
const pxClues=(n,g)=>pxLines(n).map(l=>pxRuns(l.map(i=>g[i])));
// 한 줄에 힌트대로 놓는 모든 방법 중 아는 칸(kn: -1 모름 / 0 빈칸 / 1 칠함)과 어긋나지 않는 것들 {a:칸, s:묶음 시작}
function pxPlace(n,cl,kn){const out=[],st=[];
  const go=(b,from)=>{
    if(b===cl.length){const a=new Array(n).fill(0);cl.forEach((len,j)=>{for(let x=0;x<len;x++)a[st[j]+x]=1});if(a.every((v,i)=>kn[i]<0||kn[i]===v))out.push({a,s:st.slice()});return}
    const rest=cl.slice(b+1).reduce((x,y)=>x+y+1,0);
    for(let s=from;s+cl[b]+rest<=n;s++){st[b]=s;go(b+1,s+cl[b]+1)}};
  go(0,0);return out}
// 줄 단위 풀이(찍지 않기). 돌려주는 kn: -1 모름 / 0 빈칸 / 1 칠함, 모순이면 null
// lv 2: 줄마다 놓는 방법을 다 따져 모두 같은 칸만 정함 · lv 1: 묶음마다 가장 왼쪽·오른쪽으로 밀었을 때 겹치는 칸 칠하기 + 어느 묶음도 못 닿는 칸 비우기
// lv 0: 겹치는 칸 칠하기만(× 표시 없음)
function pxSolve(n,clues,lv){const kn=new Array(n*n).fill(-1),L=pxLines(n);
  for(let ch=true;ch;){ch=false;
    for(let k=0;k<L.length;k++){const l=L[k],cl=clues[k],P=pxPlace(n,cl,l.map(i=>kn[i]));if(!P.length)return null;
      const set=(j,v)=>{if(kn[l[j]]<0){kn[l[j]]=v;ch=true}};
      if(lv>=2){for(let j=0;j<n;j++){const v=P[0].a[j];if(P.every(p=>p.a[j]===v))set(j,v)}continue}
      const reach=new Array(n).fill(0);
      cl.forEach((len,b)=>{const lo=Math.min(...P.map(p=>p.s[b])),hi=Math.max(...P.map(p=>p.s[b]));
        for(let j=hi;j<lo+len;j++)set(j,1);for(let j=lo;j<hi+len;j++)reach[j]=1});
      if(lv>=1)for(let j=0;j<n;j++)if(!reach[j])set(j,0)}}
  return kn}
const pxDone=(kn,sol)=>!!kn&&sol.every((v,i)=>!v||kn[i]===1); // 칠할 칸이 다 정해짐(칠한 칸 수는 힌트 합으로 같으니 그러면 답도 하나)
// 문제 만들기: 무작위 그림(칠한 칸 40~65%, 빈 줄 1개 이하, 절반은 좌우 대칭) → 줄 단위 추론(lv2)만으로 다 풀리는 판만(그러면 답도 하나).
// '겹치는 칸만 칠하기'(lv0)로 풀리는 판은 따로 거르지 않음(자연히 10%대) — 시험에서 비율만 잰다
function pxGen(R,n=PX_N){
  for(let t=0;t<20000;t++){
    const p=.45+.2*R(),sym=R()<.5,g=new Array(n*n).fill(0);
    for(let r=0;r<n;r++)for(let c=0;c<n;c++)g[r*n+c]=sym&&c>=n/2?g[r*n+n-1-c]:+(R()<p);
    const f=g.reduce((a,b)=>a+b,0)/(n*n),cl=pxClues(n,g);
    if(f<.4||f>.65||cl.filter(x=>!x.length).length>1)continue;
    if(!pxDone(pxSolve(n,cl,2),g))continue;
    return{n,sol:g,clues:cl}}
  throw new Error('숫자 그림 문제를 만들지 못함')}
// 판정: 가로·세로 모든 줄의 묶음이 힌트와 같음(만든 그림과 같을 필요 없음). st: 0 빈칸 / 1 칠함 / 2 ×
const pxLineOk=(n,st,clues,k)=>{const r=pxRuns(pxLines(n)[k].map(i=>st[i]));return r.length===clues[k].length&&r.every((x,j)=>x===clues[k][j])};
function pxCheck(n,clues,st){if(!Array.isArray(st)||st.length!==n*n||!st.every(v=>v===0||v===1||v===2))return false;return clues.every((c,k)=>pxLineOk(n,st,clues,k))}
// 끝난 뒤 복기(글자 줄): 성공은 검산, 실패는 정답 그림(# 칠할 칸, . 빈칸)과 줄 힌트
function pxReview(P,st,ok){const n=P.n,hs=c=>c.length?c.join(' '):'0';
  if(ok)return[`가로 ${n}줄·세로 ${n}줄 숫자 모두 맞음 · 칠한 칸 ${st.filter(v=>v===1).length}개 ✓`];
  const w=Math.max(...P.clues.slice(0,n).map(c=>hs(c).length)),cc=P.clues.slice(n).map(c=>c.length?c:[0]),hh=Math.max(...cc.map(c=>c.length));
  return['정답 그림 · # 칠할 칸 · 숫자는 줄 힌트',...[...Array(hh).keys()].map(k=>(' '.repeat(w+3)+cc.map(c=>k<hh-c.length?' ':String(c[k-hh+c.length])).join(' ')).trimEnd()), // 세로 힌트는 칸 위에 세워서
    ...[...Array(n).keys()].map(r=>`${hs(P.clues[r]).padStart(w)} | `+[...Array(n).keys()].map(c=>P.sol[r*n+c]?'#':'.').join(' '))]}
const pxSim=R=>({solved:R()<PX_BOT}); // 봇이 혼자 풀 확률
const EXPORT={PX_N,PX_T,PX_BOT,pxRuns,pxLines,pxClues,pxPlace,pxSolve,pxDone,pxGen,pxLineOk,pxCheck,pxReview,pxSim};
// CORE END
const mmss=t=>`${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`;
// 판 그림(게임·소개 함께 씀): 위 세로 힌트, 왼쪽 가로 힌트, 칸. cell(i)=칸 하나의 HTML. 다 맞은 줄의 힌트는 흐리게
function pxGrid(n,clues,st,cell){const a=[...Array(n).keys()],hs=k=>clues[k].length?clues[k]:[0],dn=k=>pxLineOk(n,st,clues,k)?' pixel-done':'';
  return`<span></span>${a.map(c=>`<span class="pixel-cq${dn(n+c)}">${hs(n+c).join('<br>')}</span>`).join('')}${a.map(r=>`<span class="pixel-rq${dn(r)}">${hs(r).join(' ')}</span>${a.map(c=>cell(r*n+c)).join('')}`).join('')}`}
// 소개용 5×5
const DG=[0,1,0,1,0,1,1,1,1,1,1,1,1,1,1,0,1,1,1,0,0,0,1,0,0],DC=pxClues(5,DG),D0=DG.map(()=>0);
const demo=st=>`<div class="pixel-bd pixel-mini" style="--n:5">${pxGrid(5,DC,st,i=>`<i class="pixel-c${st[i]===1?' pixel-on':st[i]===2?' pixel-x':''}"></i>`)}</div>`;
const DROW=`<div class="pixel-drow"><b>3 1</b>${[1,1,1,0,1,0].map(v=>`<i class="pixel-c${v?' pixel-on':' pixel-x'}"></i>`).join('')}</div>`;

LS.register({
  id:'pixel',title:'숫자 그림',cat:'puzzle',players:1,range:[1,1],limit:PX_T,
  sim:pxSim,
  desc:'줄 옆 숫자만큼 이어 칠해 숨은 그림을 완성해요.',
  goal:"숫자대로 칠해 그림 완성하기",core:["줄 옆 숫자 = 그 줄에 이어서 칠할 칸 수예요.","숫자가 여럿이면 그 순서대로, 사이는 한 칸 이상 비워요.","가로·세로 숫자가 모두 맞으면 그림이 완성돼요."],
  rules:`<ol><li>가로줄 왼쪽, 세로줄 위의 숫자는 그 줄에 <b>이어서 칠할 칸 수</b>예요.</li>
<li>숫자가 여럿이면 그 순서대로 칠하고, 묶음 사이는 <b>한 칸 이상</b> 비워요. 0은 빈 줄이에요.</li>
<li>가로·세로 모든 줄의 숫자가 맞으면 완성이에요.</li>
<li>'■ 칠하기'로 칸을 칠하고, '× 표시'로 빈칸이라고 적어 둬요. 같은 칸을 다시 누르면 지워져요.</li>
<li>다 맞은 줄은 숫자가 흐려져요.</li>
<li>제한 시간 <b>4분</b>, 힌트 <b>1번</b>(틀린 칸을 지우고 한 줄을 채워 줌).</li></ol>`,
  intro:{kick:'PUZZLE 09',slides:[
    {art:`<div class="tcard"><div class="kick">PUZZLE 09</div><div class="tt serif">숫자 그림</div><div class="ts">RETRY ROOM · 혼자 풀기</div><div class="ln2"></div></div>`,line:'재도전 방의 퍼즐, 숫자 그림을 소개하겠습니다.'},
    {art:demo(DG),line:'줄 옆의 숫자는 그 줄에 이어서 칠할 칸 수입니다.',memo:'가로줄은 왼쪽, 세로줄은 위에 숫자가 있습니다.'},
    {art:DROW,line:'숫자가 여럿이면 그 순서대로 칠하고, 사이는 한 칸 이상 비웁니다.',memo:'"3 1"은 3칸을 칠하고, 띄우고, 1칸을 칠한다는 뜻입니다.'},
    {art:`<div class="tlw">${demo(DG.map((v,i)=>i<10?(v?1:2):0))}<div class="pixel-dmode"><i>■ 칠하기</i><i>× 표시</i></div></div>`,line:'아래 단추로 칠하기와 × 표시를 바꿔 가며 칸을 누르십시오.',memo:'×는 "여기는 빈칸"이라는 메모입니다. 다 맞은 줄은 숫자가 흐려집니다.'},
    {art:`<div class="tlw"><div class="tl"><span>4:00</span>·<span>힌트 1번</span></div><div class="tlb">시간 안에 그림을 완성하면 재도전 성공</div></div>`,line:'4분 안에 모든 줄의 숫자를 맞추면 재도전 성공입니다.',memo:'힌트는 틀린 칸을 지우고 한 줄을 채워 줍니다.'},
    {art:demo(D0),line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`
.pixel-bd{display:grid;grid-template-columns:38px repeat(var(--n),minmax(0,1fr));gap:2px;width:min(100%,380px,calc(100svh - 345px));margin:0 auto;align-items:end} /* 375×667에서 판이 폭에 맞춰 커져 페이지가 14px 길어졌음 → 높이에도 맞춤 */
.pixel-mini{grid-template-columns:30px repeat(5,26px);width:auto;justify-content:center}
.pixel-cq{text-align:center;font-size:12.5px;line-height:1.15;font-weight:800;color:var(--gold2);padding-bottom:3px;min-width:0}
.pixel-rq{align-self:center;text-align:right;font-size:12.5px;font-weight:800;color:var(--gold2);padding-right:3px;white-space:nowrap;word-spacing:3px;min-width:0}
.pixel-cq.pixel-done,.pixel-rq.pixel-done{opacity:.3}
.pixel-c{aspect-ratio:1;border-radius:4px;border:1px solid rgba(201,164,92,.28);background:#141318;padding:0;min-width:0;display:grid;place-items:center;font-style:normal;color:#8e8a80;font-size:18px;font-weight:700}
.pixel-c.pixel-on{background:linear-gradient(180deg,#ecd29a,#b38a45);border-color:#ecd29a}
.pixel-c.pixel-x::after{content:"×"}
.pixel-c.pixel-hl{animation:pixel-glow 1.2s 2}
.pixel-mode{display:flex;gap:8px;justify-content:center;margin-top:12px}
.pixel-mb{flex:1 1 0;max-width:150px;height:44px;border-radius:10px;border:1px solid var(--line);background:transparent;color:var(--mu);font-size:15px;font-weight:800;padding:0}
.pixel-mb.pixel-cur{border-color:var(--gold2);background:#221d14;color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.25)}
.pixel-mb:disabled{opacity:.3}
.pixel-drow{display:flex;gap:3px;align-items:center}.pixel-drow b{font-size:15px;color:var(--gold2);margin-right:8px}.pixel-drow .pixel-c{width:34px}
.pixel-dmode{display:flex;gap:6px}.pixel-dmode i{font-style:normal;font-size:13px;font-weight:800;color:var(--gold2);border:1px solid var(--gold);border-radius:8px;padding:8px 12px}
.pixel-talk{margin-top:12px}.pixel-talk .talk{height:auto;min-height:56px;justify-content:center}.pixel-talk .ln:not(:last-child){display:none}
.pixel-bd.pixel-win .pixel-c.pixel-on{border-color:var(--grn);box-shadow:0 0 8px rgba(91,191,138,.5)}
.pixel-bd.pixel-hot{border-radius:8px;animation:pixel-hot 1s infinite}
@keyframes pixel-hot{50%{box-shadow:0 0 0 2px var(--red),0 0 18px rgba(224,87,77,.45)}}
@keyframes pixel-glow{50%{box-shadow:0 0 0 3px var(--grn),0 0 14px var(--grn)}}`,
  async play(ctx){
    const P=pxGen(ctx.R),n=P.n,st=new Array(n*n).fill(0);let left=Math.round(PX_T*(ctx.players[0].tm||1)),mode=1,hints=1,lock=true,over=false,fin=null,warned=false;
    ctx.body.innerHTML=`<div class="pixel-bd" style="--n:${n}"></div><div class="pixel-mode"><button class="pixel-mb pixel-cur" data-m="1">■ 칠하기</button><button class="pixel-mb" data-m="2">× 표시</button></div><div class="pixel-talk"></div>`;
    const q=s=>ctx.body.querySelector(s),bd=q('.pixel-bd'),md=q('.pixel-mode');
    q('.pixel-talk').appendChild(ctx.talk);
    const draw=(hl=-1)=>{
      bd.innerHTML=pxGrid(n,P.clues,st,i=>`<button class="pixel-c${st[i]===1?' pixel-on':st[i]===2?' pixel-x':''}${Math.floor(i/n)===hl?' pixel-hl':''}" data-i="${i}" aria-label="${Math.floor(i/n)+1}행 ${i%n+1}열 ${st[i]===1?'칠함':st[i]===2?'×':'빈칸'}"${lock?' disabled':''}></button>`);
      md.querySelectorAll('button').forEach(b=>{b.classList.toggle('pixel-cur',+b.dataset.m===mode);b.disabled=lock;b.setAttribute('aria-pressed',+b.dataset.m===mode)});
      const hb=ctx.bar.querySelector('[data-a="hint"]');if(hb){hb.disabled=!hints||lock;hb.textContent=hints?'힌트 1':'힌트 끝'}};
    const tick=()=>ctx.pill(mmss(left));
    const check=()=>{
      if(!pxCheck(n,P.clues,st)){const all=st.filter(v=>v===1).length===P.sol.filter(Boolean).length;
        if(all&&!warned){warned=true;ctx.say(null,'칠한 칸 수는 맞지만 숫자와 다른 줄이 있습니다.')}else if(!all)warned=false;return}
      over=true;lock=true;draw();bd.classList.remove('pixel-hot');bd.classList.add('pixel-win');fin(true)};
    const tapCell=i=>{if(lock||!(i>=0&&i<n*n))return;st[i]=st[i]===mode?0:mode;draw();check()};
    const setMode=m=>{if(lock||(m!==1&&m!==2))return;mode=m;draw()};
    const useHint=()=>{if(lock||!hints)return;hints=0; // 틀린 칸을 지우고, 아직 맞지 않은 가로줄 하나를 칠함·×로 채운다
      st.forEach((v,i)=>{if((v===1&&!P.sol[i])||(v===2&&P.sol[i]))st[i]=0});
      const rows=[...Array(n).keys()].filter(r=>[...Array(n).keys()].some(c=>st[r*n+c]!==(P.sol[r*n+c]?1:2))),r=rows.length?rows[Math.floor(ctx.R()*rows.length)]:0;
      for(let c=0;c<n;c++)st[r*n+c]=P.sol[r*n+c]?1:2;draw(r);ctx.say(null,`힌트입니다. 틀린 칸을 지우고 ${r+1}번째 가로줄을 채웠습니다.`);check()};
    const clearAll=()=>{if(lock)return;st.fill(0);draw()};
    bd.onclick=e=>{const t=e.target.closest('button[data-i]');if(t)tapCell(+t.dataset.i)};
    md.onclick=e=>{const t=e.target.closest('button[data-m]');if(t)setMode(+t.dataset.m)};
    ctx.bar.innerHTML='<button class="btn ghost" data-a="hint">힌트 1</button><button class="btn ghost" data-a="clear">모두 지우기</button>';
    ctx.bar.children[0].onclick=useHint;ctx.bar.children[1].onclick=clearAll;
    draw();tick();
    ctx.card({kick:'PUZZLE 09',big:'숫자 그림',sm:`${n}×${n} · 제한 4분`});
    await ctx.wait(1900);
    lock=false;draw();ctx.say(null,'칸을 눌러 칠하십시오. 줄 옆 숫자는 이어서 칠할 칸 수입니다.');
    const ok=await new Promise(res=>{fin=res;
      (async()=>{while(!over){await ctx.clock(1000);if(over)return;left--;tick();
        if(left===10){bd.classList.add('pixel-hot');ctx.say(null,'10초 남았습니다.')} // 마지막 10초는 판이 빨갛게 깜빡임
        if(left<=0){over=true;lock=true;draw();res(false)}}})();
      if(ctx.auto)(async()=>{ // 자동 시험: ×를 하나 적고, 틀린 칸을 칠했다 지우고, 힌트를 쓰고, 나머지를 칠한다
        const step=()=>ctx.wait(250),e=P.sol.indexOf(0);
        await step();setMode(2);tapCell(e);await step();setMode(1);await step();tapCell(e);await step();tapCell(e);
        await step();useHint();
        for(let i=0;i<n*n;i++){if(over)break;if(!P.sol[i]||st[i]===1)continue;await step();tapCell(i)}
      })();
    });
    ctx.bar.innerHTML='';bd.classList.remove('pixel-hot');
    ctx.flash(ok?'성공':'실패',ok?'good':'bad',ok?`${mmss(left)} 남기고 풀었습니다`:'시간이 다 됐습니다');
    const mine=st.slice();
    if(ok){ctx.say(null,`완성입니다. ${mmss(left)} 남기고 풀었습니다.`);await ctx.wait(1500)}
    else{P.sol.forEach((v,i)=>st[i]=v?1:0);draw();ctx.say(null,'시간이 다 됐습니다. 정답 그림은 이렇습니다.');
      if(ctx.auto)await ctx.wait(800);else await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()})}
    ctx.done({order:['me'],solved:ok,score:{me:ok?left:0},unit:'초',note:ok?'':'시간 안에 그림을 완성하지 못했습니다.',
      mine:[['남은 시간',ok?mmss(left):'0:00'],['판',`${n}×${n}`],['칠할 칸',`${P.sol.filter(Boolean).length}개`],['힌트',hints?'안 씀':'1회']],review:pxReview(P,mine,ok)});
  }
});
})();
