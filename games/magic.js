(()=>{
// CORE START — 마방진 규칙(화면과 상관없음, sim/magic.test.js가 이 구간을 읽는다)
const MG_T=300,MG_BOT=.62,MG_HOLES=[7,9]; // 제한 5분, 봇이 풀 확률, 단계별 빈칸 수(4×4 두 판). 12-07: 3×3은 답 모양이 늘 같아서 뺌
const MG_B4=[[[16,3,2,13],[5,10,11,8],[9,6,7,12],[4,15,14,1]],[[1,15,14,4],[12,6,7,9],[8,10,11,5],[13,3,2,16]],[[1,8,13,12],[14,11,2,7],[4,5,16,9],[15,10,3,6]]];
// 가로·세로를 같은 순서로 섞어도 대각선이 지켜지는 순서 8가지(뒤집기 i↔3-i와 바꿔도 같은 것)
const MG_P4=[[0,1,2,3],[3,2,1,0],[3,1,2,0],[0,2,1,3],[1,0,3,2],[2,3,0,1],[1,3,0,2],[2,0,3,1]];
function mgTurn(g,k){let a=g.map(r=>r.slice());for(let i=0;i<k%4;i++)a=a[0].map((_,c)=>a.map(r=>r[c]).reverse());return k>3?a.map(r=>r.reverse()):a}
function mgSquare(R){
  const B=MG_B4[Math.floor(R()*MG_B4.length)],p=MG_P4[Math.floor(R()*8)],flip=R()<.5,b=Math.floor(R()*4);
  return mgTurn(B.map((r,i)=>r.map((_,j)=>B[p[i]][p[j]])),Math.floor(R()*8)).map(r=>r.map(v=>(flip?17-v:v)+b));
}
// 빈칸이 하나뿐인 줄부터 차례로 채워 나갈 때 끝까지 못 채우고 남는 빈칸 수(0이면 찍지 않고 풀림)
function mgLeft(s){
  const g=s.sol.map((v,i)=>s.holes.includes(i)?null:v),L=mgLines(s.n);let moved=true;
  while(moved){moved=false;for(const l of L){const e=l.filter(i=>g[i]==null);if(e.length===1){g[e[0]]=s.target-l.reduce((a,i)=>a+(g[i]||0),0);moved=true}}}
  return g.filter(x=>x==null).length;
}
function mgStage(R,holes){
  const n=4,sol=mgSquare(R).flat(),target=sol.reduce((a,b)=>a+b,0)/n;
  for(;;){const idx=shuffle([...sol.keys()],R).slice(0,holes).sort((a,b)=>a-b),s={n,sol,holes:idx,tray:idx.map(i=>sol[i]).sort((a,b)=>a-b),target};
    if(mgLeft(s)&&mgCount(s)===1)return s} // 12-07: 빈칸 하나뿐인 줄부터 채우기로 끝나는 판은 빼고(전엔 그런 판만 써서 그 요령이 100%), 답이 하나인 판만 쓴다
}
const mgFresh=s=>s.sol.map((v,i)=>s.holes.includes(i)?null:v);
function mgNew(R){const st=MG_HOLES.map(h=>mgStage(R,h));return{st,k:0,g:mgFresh(st[0])}}
// 줄 순서: 가로 n개, 세로 n개, ↘ 대각선, ↙ 대각선
function mgLines(n){const a=[...Array(n).keys()];return[...a.map(i=>a.map(j=>i*n+j)),...a.map(j=>a.map(i=>i*n+j)),a.map(i=>i*n+i),a.map(i=>i*n+n-1-i)]}
function mgSums(g,s){return mgLines(s.n).map(l=>{const v=l.map(i=>g[i]),full=v.every(x=>x!=null),sum=v.reduce((a,x)=>a+(x||0),0);return{sum,full,ok:full&&sum===s.target}})}
const mgSolved=(g,s)=>g.every(x=>x!=null)&&mgSums(g,s).every(x=>x.ok);
const mgFree=S=>{const s=S.st[S.k];return s.tray.filter(v=>!s.holes.some(i=>S.g[i]===v))};
function mgPut(S,i,v){ // 빈칸 i에 조각 v(없으면 빼기). 잘못된 값은 거절
  const s=S.st[S.k];if(!s.holes.includes(i))return false;
  if(v==null){S.g[i]=null;return true}
  if(!mgFree(S).includes(v))return false;S.g[i]=v;return true;
}
function mgHint(S){ // 틀렸거나 빈 칸 하나에 답을 넣는다(그 숫자가 딴 칸에 있으면 뺀다)
  const s=S.st[S.k],i=s.holes.find(h=>S.g[h]!==s.sol[h]);if(i==null)return -1;
  const j=s.holes.find(h=>S.g[h]===s.sol[i]);if(j!=null)S.g[j]=null;S.g[i]=s.sol[i];return i;
}
function mgNext(S){S.k++;if(S.k<S.st.length)S.g=mgFresh(S.st[S.k]);return S.k<S.st.length}
function mgCount(s){ // 조각을 빈칸에 넣는 모든 방법 중 합이 다 맞는 수(줄이 다 차는 순간 합을 봐서 일찍 접는다)
  let cnt=0;const g=mgFresh(s),used=new Set(),L=mgLines(s.n),on=s.holes.map(h=>L.filter(l=>l.includes(h)));
  const go=k=>{if(k===s.holes.length){cnt++;return}
    for(const v of s.tray)if(!used.has(v)){g[s.holes[k]]=v;
      if(on[k].every(l=>l.some(i=>g[i]==null)||l.reduce((a,i)=>a+g[i],0)===s.target)){used.add(v);go(k+1);used.delete(v)}}
    g[s.holes[k]]=null};
  go(0);return cnt;
}
// 끝난 뒤 복기(글자 줄): 푼 판은 검산, 못 푼 판은 정답 격자([ ]는 빈칸이던 곳). 못 가 본 판은 숨긴다('같은 문제 다시'에서 처음 보게)
function mgReview(S){const out=[];
  S.st.forEach((s,k)=>{if(k>S.k)return;
    if(k<S.k){const L=mgLines(s.n).map(l=>l.reduce((a,i)=>a+s.sol[i],0)),u=a=>[...new Set(a)].join('/');
      out.push(`${k+1}단계 ✓ 가로 ${u(L.slice(0,s.n))} · 세로 ${u(L.slice(s.n,2*s.n))} · 대각 ${u(L.slice(2*s.n))}`);return}
    out.push(`${k+1}단계 정답 · 목표 합 ${s.target} · [ ]는 빈칸이던 곳`);
    for(let r=0;r<s.n;r++)out.push([...Array(s.n).keys()].map(c=>{const i=r*s.n+c,v=String(s.sol[i]).padStart(2);return s.holes.includes(i)?`[${v}]`:` ${v} `}).join('').trimEnd())});
  return out}
const mgSim=R=>({solved:R()<MG_BOT}); // 봇이 혼자 풀 확률
const EXPORT={mgReview,mgSim,MG_T,MG_BOT,MG_HOLES,mgSquare,mgLeft,mgStage,mgNew,mgLines,mgSums,mgSolved,mgFree,mgPut,mgHint,mgNext,mgCount};
// CORE END

const mmss=t=>`${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`;
// 소개용 작은 판: g=숫자(null은 빈칸), 합 표시
const mini=(g,n,s)=>`<div class="magic-mini" style="--n:${n}">${g.map((v,i)=>`<i class="${v==null?'magic-mh':''}" style="animation-delay:${i*50}ms">${v==null?'':v}</i>`).join('')}${s?`<b>${s}</b>`:''}</div>`;

LS.register({
  id:'magic',title:'마방진',cat:'puzzle',players:1,range:[1,1],limit:MG_T,
  sim:mgSim,
  desc:'가로·세로·대각선 합이 모두 같게. 4×4 두 판.',
  goal:"시간 안에 두 판 풀기",core:["빈칸에 아래 숫자를 하나씩 넣어요.","가로·세로·대각선 모든 줄의 합이 목표 합이 되면 풀려요.","줄 끝 작은 숫자가 지금 합이에요. 초록이면 맞아요."],
  rules:`<ol><li>빈칸에 아래 숫자 조각을 하나씩 넣어요.</li>
<li>가로·세로·대각선 <b>어느 줄을 더해도 목표 합</b>이 되면 풀린 거예요.</li>
<li>칸을 누르고 숫자를 누르면 들어가요. 넣은 숫자를 다시 누르면 빠져요.</li>
<li>줄 끝의 작은 숫자가 지금 합이에요. 맞으면 초록, 틀리면 빨강.</li>
<li>4×4 두 판을 <b>5분</b> 안에 풀면 성공. 힌트는 한 번(맞는 숫자 하나).</li></ol>`,
  intro:{kick:'PUZZLE 01',slides:[
    {art:`<div class="tcard"><div class="kick">PUZZLE 01</div><div class="tt serif">마방진</div><div class="ts">RETRY ROOM · 혼자 풀기</div><div class="ln2"></div></div>`,line:'재도전 방에 오신 것을 환영합니다. 첫 번째 퍼즐을 소개하겠습니다.'},
    {art:mini([16,3,2,13,5,10,11,8,9,6,7,12,4,15,14,1],4,'어느 줄이든 합 34'),line:'가로, 세로, 대각선. 어느 줄을 더해도 합이 같아야 합니다.',memo:'이 판은 모든 줄의 합이 34입니다.'},
    {art:`<div class="tlw">${mini([16,null,2,13,5,10,null,8,9,6,7,12,null,15,14,1],4)}<div class="magic-mtray"><i>3</i><i>4</i><i>11</i></div></div>`,line:'빈칸에 아래 숫자 조각을 하나씩 넣으십시오.',memo:'칸을 누르고 숫자를 누릅니다. 넣은 숫자를 다시 누르면 빠집니다.'},
    {art:`<div class="tlw"><div class="tl"><span>1단계 4×4</span>›<span>2단계 4×4</span></div><div class="tlb">제한 5분 · 힌트 1회</div></div>`,line:'두 판을 5분 안에 모두 풀면 재도전 성공입니다.',memo:'2단계는 빈칸이 더 많습니다. 힌트는 맞는 숫자 하나입니다.'},
    {art:mini([16,null,2,13,5,10,null,8,null,6,7,12,4,15,null,1],4,'합 34'),line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`
.magic-mini{display:grid;grid-template-columns:repeat(var(--n),44px);gap:5px;justify-content:center}
.magic-mini i{height:44px;border-radius:9px;border:1px solid var(--line);background:#15151a;display:grid;place-items:center;font-style:normal;font-weight:900;font-size:19px;color:var(--gold2);animation:fin .4s backwards}
.magic-mini i.magic-mh{border-style:dashed;background:transparent}
.magic-mini b{grid-column:1/-1;text-align:center;font-size:13px;color:var(--grn);margin-top:4px}
.magic-mtray{display:flex;gap:6px}.magic-mtray i{width:38px;height:40px;border-radius:9px;border:1px solid var(--gold);display:grid;place-items:center;font-style:normal;font-weight:900;color:var(--gold2)}
.magic-st{display:flex;align-items:baseline;justify-content:space-between;margin:4px 2px 8px}
.magic-lv{font-size:12.5px;color:var(--mu);font-weight:700}
.magic-tg{font-size:13px;color:var(--mu);font-weight:700}.magic-tg b{font-size:20px;color:var(--gold2);margin-left:4px}
.magic-bd{display:grid;gap:5px;justify-content:center}
.magic-c{aspect-ratio:1;border-radius:10px;display:grid;place-items:center;font-size:21px;font-weight:900;min-width:0;padding:0}
.magic-g{background:#15151a;border:1px solid rgba(255,255,255,.06);color:#bdb5a2}
.magic-h{border:1.5px dashed rgba(201,164,92,.45);background:transparent;color:var(--gold2)}
.magic-h.magic-f{border-style:solid;background:linear-gradient(180deg,#221d14,#141217)}
.magic-h.magic-sel{border:2px solid var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.3)}
.magic-h.magic-hl{animation:magic-glow 1.2s 2}
.magic-s{display:grid;place-items:center;font-size:12px;font-weight:800;color:var(--mu);min-width:0}
.magic-s.magic-ok{color:var(--grn)}.magic-s.magic-bad{color:var(--red)}
/* 320폭에서 숫자 조각이 37px로 좁아졌음 → 40px 아래로는 안 줄고 다음 줄로 넘김(그리드 대신 줄바꿈 flex) */.magic-tray{display:flex;flex-wrap:wrap;gap:5px;justify-content:center;margin-top:12px}.magic-tray .magic-t{flex:1 1 40px;max-width:46px}
.magic-t{height:44px;border-radius:10px;border:1px solid var(--gold);background:#17150f;color:var(--gold2);font-size:18px;font-weight:900;min-width:0;padding:0}
.magic-t:disabled{opacity:.18}
.magic-talk{margin-top:12px}.magic-talk .talk{height:auto;min-height:56px;justify-content:center}.magic-talk .ln:not(:last-child){display:none}
.magic-clear .magic-h,.magic-clear .magic-g{border-color:var(--grn)}
.magic-bd.magic-hot{border-radius:12px;animation:magic-hot 1s infinite}
@keyframes magic-hot{50%{box-shadow:0 0 0 2px var(--red),0 0 18px rgba(224,87,77,.45)}}
@keyframes magic-glow{50%{box-shadow:0 0 0 3px var(--grn),0 0 18px var(--grn)}}`,
  async play(ctx){
    const S=mgNew(ctx.R),N=S.st.length;let left=Math.round(MG_T*(ctx.players[0].tm||1)),sel=-1,hints=1,lock=true,over=false,fin=null,warned=false;
    ctx.body.innerHTML=`<div class="magic-st"><span class="magic-lv"></span><span class="magic-tg"></span></div><div class="magic-bd"></div><div class="magic-tray"></div><div class="magic-talk"></div>`;
    const q=s=>ctx.body.querySelector(s),bd=q('.magic-bd'),tray=q('.magic-tray');
    q('.magic-talk').appendChild(ctx.talk);
    const stg=()=>S.st[Math.min(S.k,N-1)];
    const tick=()=>ctx.pill(`${Math.min(S.k+1,N)}/${N} · ${mmss(left)}`);
    const draw=(hl=-1)=>{const s=stg(),n=s.n,sums=mgSums(S.g,s),sc=x=>`magic-s${x.ok?' magic-ok':x.full?' magic-bad':''}`;
      q('.magic-lv').textContent=`${S.k+1}단계 · ${n}×${n}`;q('.magic-tg').innerHTML=`목표 합<b>${s.target}</b>`;
      bd.style.gridTemplateColumns=`28px repeat(${n},minmax(0,58px)) 28px`;
      let h='';
      for(let r=0;r<n;r++){h+='<span></span>';
        for(let c=0;c<n;c++){const i=r*n+c,v=S.g[i];
          h+=s.holes.includes(i)?`<button class="magic-c magic-h${v!=null?' magic-f':''}${i===sel?' magic-sel':''}${i===hl?' magic-hl':''}" data-i="${i}" aria-label="${r+1}행 ${c+1}열 ${v??'빈칸'}">${v??''}</button>`:`<div class="magic-c magic-g">${v}</div>`}
        h+=`<span class="${sc(sums[r])}">${sums[r].sum}</span>`}
      h+=`<span class="${sc(sums[2*n+1])}">↙${sums[2*n+1].sum}</span>`;
      for(let c=0;c<n;c++)h+=`<span class="${sc(sums[n+c])}">${sums[n+c].sum}</span>`;
      h+=`<span class="${sc(sums[2*n])}">↘${sums[2*n].sum}</span>`;
      bd.innerHTML=h;
      const free=mgFree(S);tray.style.gridTemplateColumns=`repeat(${s.tray.length},minmax(0,46px))`;
      tray.innerHTML=s.tray.map(v=>`<button class="magic-t" data-v="${v}"${free.includes(v)&&!lock?'':' disabled'}>${v}</button>`).join('');
      const hb=ctx.bar.querySelector('[data-a="hint"]');if(hb){hb.disabled=!hints||lock;hb.textContent=hints?'힌트 1':'힌트 끝'}
    };
    const holes=()=>stg().holes,firstEmpty=(from=0)=>{const h=holes();for(let k=0;k<h.length;k++){const i=h[(h.indexOf(from)+1+k)%h.length];if(S.g[i]==null)return i}return -1};
    const check=async()=>{
      if(S.g.some(v=>v==null)){warned=false;return}
      if(!mgSolved(S.g,stg())){if(!warned){warned=true;ctx.say(null,'합이 맞지 않는 줄이 있습니다. 빨간 줄을 고치십시오.')}return}
      lock=true;sel=-1;draw();bd.classList.add('magic-clear');
      bd.classList.toggle('magic-hot',S.k+1<N&&left<=10);
      ctx.flash(S.k+1<N?'정답':'성공','good',S.k+1<N?'다음 판으로':`${mmss(left)} 남기고 풀었습니다`);
      ctx.say(null,S.k+1<N?'정답입니다. 다음 판은 빈칸이 더 많습니다.':'정답입니다!');
      if(S.k+1>=N)over=true; // 마지막 정답이면 축하 중에 시계가 0이 돼 실패로 바뀌지 않게 먼저 멈춤(12-18 점검 4번)
      await ctx.wait(1600);bd.classList.remove('magic-clear');
      if(mgNext(S)){lock=false;warned=false;sel=holes()[0];tick();draw();ctx.say(null,`${S.k+1}단계, 목표 합은 ${stg().target}입니다.`)}
      else{over=true;fin(true)}
    };
    const tapCell=i=>{if(lock||!holes().includes(i))return;if(S.g[i]!=null)mgPut(S,i,null);sel=i;draw();check()};
    const tapTile=v=>{if(lock)return;if(sel<0||S.g[sel]!=null)sel=firstEmpty(sel);if(sel<0||!mgPut(S,sel,v))return;sel=firstEmpty(sel);draw();check()};
    const useHint=()=>{if(lock||!hints)return;hints=0;const i=mgHint(S);if(i<0)return;sel=firstEmpty(i);draw(i);
      ctx.say(null,`힌트입니다. 이 칸은 ${S.g[i]}입니다.`);check()};
    const clearAll=()=>{if(lock)return;for(const i of holes())mgPut(S,i,null);sel=holes()[0];draw()};
    bd.onclick=e=>{const t=e.target.closest('button[data-i]');if(t)tapCell(+t.dataset.i)};
    tray.onclick=e=>{const t=e.target.closest('button[data-v]');if(t)tapTile(+t.dataset.v)};
    ctx.bar.innerHTML='<button class="btn ghost" data-a="hint">힌트 1</button><button class="btn ghost" data-a="clear">모두 빼기</button>';
    ctx.bar.children[0].onclick=useHint;ctx.bar.children[1].onclick=clearAll;
    draw();tick();
    ctx.card({kick:'PUZZLE 01',big:'마방진',sm:'4×4 두 판 · 제한 5분'});
    await ctx.wait(1900);
    lock=false;sel=holes()[0];draw();ctx.say(null,`1단계, 목표 합은 ${stg().target}입니다. 아래 숫자를 눌러 빈칸을 채우십시오.`);
    const ok=await new Promise(res=>{fin=res;
      (async()=>{while(!over){await ctx.clock(1000);if(over)return;left--;tick();
        if(left===10){bd.classList.add('magic-hot');ctx.say(null,'10초 남았습니다.')} // 마지막 10초는 판이 빨갛게 깜빡임
        if(left<=0){over=true;lock=true;draw();res(false)}}})();
      if(ctx.auto)(async()=>{ // 자동 시험: 1단계는 두 숫자를 바꿔 넣어 틀려 본 뒤(답이 하나라 늘 틀림) 고치고, 2단계는 힌트를 쓰고 푼다
        const step=()=>ctx.wait(300),s0=S.st[0],v=s0.holes.map(i=>s0.sol[i]);[v[0],v[1]]=[v[1],v[0]];
        for(let j=0;j<v.length;j++){await step();tapCell(s0.holes[j]);tapTile(v[j])}
        for(const j of[0,1]){await step();tapCell(s0.holes[j])}
        for(const j of[0,1]){await step();tapCell(s0.holes[j]);tapTile(s0.sol[s0.holes[j]])}
        while(S.k===0&&!over)await ctx.wait(200);
        await step();useHint();
        const s1=S.st[1];for(const i of s1.holes){if(over||S.k>1)break;if(S.g[i]===s1.sol[i])continue;await step();tapCell(i);tapTile(s1.sol[i])}
      })();
    });
    ctx.bar.innerHTML='';bd.classList.remove('magic-hot');
    if(!ok)ctx.flash('실패','bad','시간이 다 됐습니다');
    ctx.say(null,ok?'두 판을 모두 풀었습니다. 재도전 성공입니다.':'시간이 다 됐습니다.');
    await ctx.wait(1300);
    ctx.done({order:['me'],solved:ok,score:{me:ok?left:0},unit:'초',
      mine:[['푼 판',`${Math.min(S.k,N)}/${N}`],['남은 시간',`${ok?left:0}초`],['힌트',hints?'안 씀':'1회']],review:mgReview(S),
      note:ok?'':S.k?`${Math.min(S.k,N)}판까지 풀었습니다. 다음엔 풀 수 있습니다.`:'시간이 다 됐습니다. 다음엔 풀 수 있습니다.'});
  }
});
})();
