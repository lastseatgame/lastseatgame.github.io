(()=>{
// CORE START — 선 잇기 규칙(화면과 상관없음, sim/link.test.js가 이 구간을 읽는다)
const LK_T=180; // 제한 시간(초)
const LK_COL=['#e0574d','#4a90e2','#5bbf8a','#e8c547','#a77bdb','#e88a3a','#4cc9d6'];
const lkNb=(n,c)=>{const x=c%n,r=[];if(x>0)r.push(c-1);if(x<n-1)r.push(c+1);if(c>=n)r.push(c-n);if(c<n*n-n)r.push(c+n);return r};
const lkAdj=(n,a,b)=>lkNb(n,a).includes(b);
// 판 전체를 무작위 경로로 나누고, 경로 양 끝을 점으로 쓴다(만든 경로가 곧 정답이라 늘 풀 수 있다)
function lkGen(R,n){
  const N=n*n,[kMin,kMax]=n===5?[4,5]:[5,6];
  for(let t=0;t<5000;t++){
    const used=new Uint8Array(N),ps=[];let ok=true;
    const free=c=>lkNb(n,c).filter(d=>!used[d]).length;
    for(;;){
      const em=[];for(let c=0;c<N;c++)if(!used[c])em.push(c);
      if(!em.length)break;
      const m=Math.min(...em.map(free)),cs=em.filter(c=>free(c)===m); // 갇히기 쉬운 칸부터 시작
      const p=[cs[Math.floor(R()*cs.length)]];used[p[0]]=1;
      const L=3+Math.floor(R()*(n+1));
      while(p.length<L){
        const nx=lkNb(n,p[p.length-1]).filter(d=>!used[d]);if(!nx.length)break;
        const mm=Math.min(...nx.map(free)),c2=R()<.7?nx.filter(d=>free(d)===mm):nx,d=c2[Math.floor(R()*c2.length)];
        used[d]=1;p.push(d);
      }
      if(p.length>=3){ps.push(p);continue}
      // 너무 짧은 경로는 옆 경로 끝에 이어 붙인다
      const rp=p.slice().reverse(),q=ps.find(q=>[p[0],rp[0]].some(a=>lkAdj(n,q[q.length-1],a))||[p,rp].some(a=>lkAdj(n,q[0],a[a.length-1])));
      if(!q){ok=false;break}
      if(lkAdj(n,q[q.length-1],p[0]))q.push(...p);else if(lkAdj(n,q[q.length-1],rp[0]))q.push(...rp);
      else if(lkAdj(n,q[0],p[p.length-1]))q.unshift(...p);else q.unshift(...rp);
    }
    if(!ok||ps.length<kMin||ps.length>kMax)continue;
    if(ps.some(p=>lkAdj(n,p[0],p[p.length-1])))continue; // 바로 붙은 짝은 너무 쉽다
    ps.sort((a,b)=>Math.min(a[0],a[a.length-1])-Math.min(b[0],b[b.length-1]));
    const P={n,pairs:ps.map(p=>[p[0],p[p.length-1]]),sol:ps};
    // 12-07: 답이 하나이고, 어떤 순서로든 쌍마다 가장 짧은 길만 그어서는 안 풀리는 판만 쓴다(답 하나인 판은 15%가 짧은 길로 풀려서)
    if(lkCount(P)!==1||lkOrders(P.pairs.length).some(o=>lkCheck(P,lkShort(P,o))))continue;
    return P;
  }
  throw new Error('선 잇기 문제를 만들지 못함');
}
// 답 수(lim에서 멈춤). 쌍을 차례로 한 칸씩 늘리며, 이어질 이웃이 2개 못 되는 빈칸이나 빈칸으로 못 잇는 쌍이 생기면 접는다
function lkCount(P,lim=2){
  const n=P.n,N=n*n,K=P.pairs.length,own=new Int8Array(N).fill(-1),end=new Int8Array(N).fill(-1);let cnt=0;
  P.pairs.forEach(([a,b],k)=>{own[a]=own[b]=k;end[a]=end[b]=k});
  const ok=(k,head)=>{const live=c=>own[c]<0||c===head||end[c]>k||c===P.pairs[k][1];
    for(let c=0;c<N;c++)if(own[c]<0&&lkNb(n,c).filter(live).length<2)return false;
    for(let j=k;j<K;j++){const t=P.pairs[j][1],seen=new Uint8Array(N),q=[j===k?head:P.pairs[j][0]];let f=false;
      for(let h=0;h<q.length&&!f;h++)for(const x of lkNb(n,q[h])){if(x===t){f=true;break}if(!seen[x]&&own[x]<0){seen[x]=1;q.push(x)}}
      if(!f)return false}
    return true};
  const go=(k,head)=>{const t=P.pairs[k][1];
    for(const x of lkNb(n,head)){if(cnt>=lim)return;
      if(x===t){if(k===K-1)cnt+=own.every(v=>v>=0);else if(ok(k+1,P.pairs[k+1][0]))go(k+1,P.pairs[k+1][0]);continue}
      if(own[x]>=0)continue;own[x]=k;if(ok(k,x))go(k,x);own[x]=-1}};
  go(0,P.pairs[0][0]);return cnt;
}
// 쌍마다 가장 짧은 길(점·이미 그은 칸은 피함)을 ord 순서로 긋는다. 못 그으면 빈 배열
function lkShort(P,ord){
  const n=P.n,blk=new Uint8Array(n*n),paths=[];P.pairs.flat().forEach(c=>blk[c]=1);
  for(const k of ord){const[a,b]=P.pairs[k],prev=new Int16Array(n*n).fill(-2),q=[a];prev[a]=-1;
    for(let h=0;h<q.length&&prev[b]===-2;h++)for(const d of lkNb(n,q[h]))if(prev[d]===-2&&(d===b||!blk[d])){prev[d]=q[h];q.push(d)}
    if(prev[b]===-2)return[];const p=[];for(let c=b;c!==-1;c=prev[c]){p.push(c);blk[c]=1}paths[k]=p}
  return paths;
}
const lkOrders=K=>{const f=a=>a.length<2?[a]:a.flatMap((x,i)=>f([...a.slice(0,i),...a.slice(i+1)]).map(o=>[x,...o]));return f([...Array(K).keys()])};
// 정답 판정: 모든 짝이 끊김 없이 이어졌고, 어떤 칸도 두 선이 함께 쓰지 않으며, 빈칸이 하나도 없다(12-07 '짧은 길만 그어도 풀림' → 모든 칸 채우기)
function lkCheck(P,paths){
  const n=P.n,seen=new Set();
  return Array.isArray(paths)&&P.pairs.every(([a,b],k)=>{
    const p=paths[k];if(!Array.isArray(p)||p.length<2)return false;
    const s=p[0],e=p[p.length-1];if(!((s===a&&e===b)||(s===b&&e===a)))return false;
    return p.every((c,i)=>Number.isInteger(c)&&c>=0&&c<n*n&&!seen.has(c)&&seen.add(c)&&(i===0||lkAdj(n,p[i-1],c)));
  })&&seen.size===n*n;
}
const lkSize=R=>R()<.35?5:6;
// 끝난 뒤 복기(글자 줄): 성공은 검산, 실패는 정답 격자(같은 숫자끼리 한 선, [ ]는 점)
function lkReview(P,paths,ok){const n=P.n,K=P.pairs.length;
  if(ok){const all=paths.flat(),u=new Set(all).size,k=P.pairs.filter((ab,j)=>{const p=paths[j]||[];return p.length>1&&ab.includes(p[0])&&ab.includes(p[p.length-1])&&p[0]!==p[p.length-1]}).length;
    return[`이은 쌍 ${k}/${K} · 채운 칸 ${u}/${n*n} · 겹친 칸 ${all.length-u} ✓`]}
  const own=[],end=new Set(P.pairs.flat());P.sol.forEach((p,k)=>p.forEach(c=>own[c]=k+1));
  return['정답 · 같은 숫자끼리 한 선 · [ ]는 점',...Array.from({length:n},(x,r)=>Array.from({length:n},(y,c)=>end.has(r*n+c)?`[${own[r*n+c]}]`:` ${own[r*n+c]} `).join('').trimEnd())]}
const lkOdds=n=>n===5?.7:.55; // 봇이 풀 확률
const EXPORT={lkReview,LK_T,lkNb,lkAdj,lkGen,lkCount,lkShort,lkCheck,lkSize,lkOdds};
// CORE END

const mmss=s=>`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
// 판 그림(게임·소개 함께 씀): 선, 칠한 칸, 숫자 점
function lkSvg(P,paths,act){
  const n=P.n,xy=c=>[c%n+.5,(c-c%n)/n+.5];let s=`<svg viewBox="0 0 ${n} ${n}" aria-hidden="true">`;
  for(let i=1;i<n;i++)s+=`<path d="M${i} 0V${n}M0 ${i}H${n}" stroke="rgba(201,164,92,.16)" stroke-width=".02"/>`;
  paths.forEach((p,k)=>{for(const c of p)s+=`<rect x="${c%n+.05}" y="${(c-c%n)/n+.05}" width=".9" height=".9" rx=".12" fill="${LK_COL[k]}" opacity=".17"/>`});
  paths.forEach((p,k)=>{if(p.length>1)s+=`<polyline points="${p.map(c=>xy(c).join(',')).join(' ')}" fill="none" stroke="${LK_COL[k]}" stroke-width=".28" stroke-linecap="round" stroke-linejoin="round"/>`});
  P.pairs.forEach((ab,k)=>ab.forEach(c=>{const[x,y]=xy(c);
    s+=`${k===act?`<circle cx="${x}" cy="${y}" r=".44" fill="none" stroke="#ecd29a" stroke-width=".05"/>`:''}<circle cx="${x}" cy="${y}" r=".34" fill="${LK_COL[k]}"/><text x="${x}" y="${y+.14}" font-size=".4" font-weight="900" text-anchor="middle" fill="#15110a">${k+1}</text>`}));
  return s+'</svg>';
}
// 소개용 4×4 본보기
const DEMO={n:4,pairs:[[0,13],[1,15],[3,11]]},DEMO_SOL=[[0,4,8,12,13],[1,5,9,10,14,15],[3,2,6,7,11]],DEMO_FIX=[[0,4,8,12,13],[1,5,9],[]];

LS.register({
  id:'link',title:'선 잇기',cat:'puzzle',players:1,range:[1,1],limit:LK_T,
  sim(R,players){const id=players&&players[0]?players[0].id:'me',n=lkSize(R),solved=R()<lkOdds(n);
    return{order:[id],solved,score:{[id]:solved?Math.floor(LK_T*(.2+.6*R())):0}}},
  desc:'같은 숫자 점끼리 이어 판의 모든 칸을 채워요.',
  goal:"모든 쌍을 이어 판을 다 채우기",core:["같은 숫자 점끼리 칸을 따라 선으로 이어요.","선끼리 겹치면 안 되고, 빈칸이 남아도 안 돼요.","점을 누른 채 끌거나, 옆 칸을 차례로 눌러요."],
  rules:`<ol><li>판 위에 같은 숫자 점이 두 개씩 있어요.</li>
<li>같은 숫자끼리 <b>칸을 따라</b> 선으로 이어요. 가로·세로로만 가요.</li>
<li>선끼리 <b>겹치면 안 돼요</b>. 다른 선 위로 그으면 그 선이 끊겨요.</li>
<li>모든 쌍을 잇고 <b>판의 모든 칸</b>이 선으로 채워져야 성공이에요. 빈칸이 하나라도 남으면 안 돼요.</li>
<li>점을 누른 채 끌거나, 점을 누른 뒤 옆 칸을 차례로 눌러도 돼요.</li>
<li>제한 시간 <b>3분</b>, 힌트 <b>1번</b>(한 쌍의 길을 그려 줌).</li></ol>`,
  intro:{kick:'PUZZLE 02',slides:[
    {art:`<div class="tcard"><div class="kick">PUZZLE 02</div><div class="tt serif">선 잇기</div><div class="ts">RETRY ROOM · 혼자 도전</div><div class="ln2"></div></div>`,
     line:'재도전 방의 퍼즐, 선 잇기를 소개하겠습니다.'},
    {art:`<div class="link-demo">${lkSvg(DEMO,[[],[],[]],-1)}</div>`,
     line:'판 위에 같은 숫자의 점이 두 개씩 놓여 있습니다.',memo:'색과 숫자로 짝을 구분합니다.'},
    {art:`<div class="link-demo">${lkSvg(DEMO,DEMO_SOL,-1)}</div>`,
     line:'같은 숫자끼리 칸을 따라 선으로 이으십시오. 선끼리 겹치면 안 됩니다.',memo:'빈칸이 남으면 안 됩니다. 모든 칸을 선으로 채우십시오.'},
    {art:`<div class="link-demo">${lkSvg(DEMO,DEMO_FIX,1)}</div>`,
     line:'점을 누른 채 끌어 긋습니다. 점을 누른 뒤 옆 칸을 차례로 눌러도 됩니다.',memo:'선 위를 다시 누르면 그 자리부터 고쳐 그을 수 있습니다.'},
    {art:`<div class="tlw"><div class="tl"><span>3:00</span>·<span>힌트 1번</span></div><div class="tlb">시간 안에 모든 칸을 채우면 재도전 성공</div></div>`,
     line:'그럼, 게임을 시작하겠습니다.',memo:'힌트는 한 쌍의 길을 그려 줍니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.link-demo{width:min(210px,58vw)}.link-demo svg{display:block;width:100%;border:1px solid var(--line);border-radius:10px;background:#101015}
.link-bd{position:relative;width:min(100%,calc(100svh - 236px));aspect-ratio:1;margin:4px auto 0;border:1px solid var(--line);border-radius:12px;background:#101015;touch-action:none;overflow:hidden}
.link-bd svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.link-cells{position:absolute;inset:0;display:grid}
.link-cells button{border:0;background:transparent;padding:0;min-width:0;touch-action:none}
.link-bd.link-ok{border-color:var(--grn);box-shadow:0 0 0 2px rgba(91,191,138,.3),0 0 24px rgba(91,191,138,.25)}
.link-bd.link-hot{animation:link-hot 1s infinite}
@keyframes link-hot{50%{border-color:var(--red);box-shadow:0 0 0 2px var(--red),0 0 18px rgba(224,87,77,.45)}}
.link-msg{font-size:13px;line-height:1.45;color:var(--gold2);text-align:center;min-height:38px;margin-top:8px;display:flex;align-items:center;justify-content:center;gap:6px}
.link-msg b{flex:none;font-size:11px;font-weight:900;color:#1a140a;background:var(--gold);border-radius:4px;padding:0 5px;line-height:17px}`,
  async play(ctx){
    const n=lkSize(ctx.R),P=lkGen(ctx.R,n),K=P.pairs.length;
    const endOf=new Array(n*n).fill(-1);P.pairs.forEach((ab,k)=>ab.forEach(c=>endOf[c]=k));
    let paths=P.pairs.map(()=>[]),act=-1,drag=false,fin=false,hintUsed=false,win=null,hot=false;
    ctx.body.innerHTML=`<div class="link-bd"><div class="link-cells" style="grid-template-columns:repeat(${n},1fr)">${Array.from({length:n*n},(x,c)=>`<button data-c="${c}" aria-label="${Math.floor(c/n)+1}행 ${c%n+1}열"></button>`).join('')}</div><div class="link-svg"></div></div><div class="link-msg"></div>`;
    const bd=ctx.body.querySelector('.link-bd'),sv=bd.querySelector('.link-svg'),msg=ctx.body.querySelector('.link-msg');
    const say=t=>{msg.innerHTML=`<b>딜러</b><span>${esc(t)}</span>`};
    const own=c=>paths.findIndex(p=>p.includes(c));
    const tail=k=>paths[k][paths[k].length-1];
    const closed=k=>paths[k].length>1&&endOf[tail(k)]===k;
    const linked=()=>P.pairs.filter((x,k)=>closed(k)).length,filled=()=>paths.reduce((a,p)=>a+p.length,0);
    const draw=()=>{sv.innerHTML=lkSvg(P,paths,act)};
    const check=()=>{draw();if(fin)return;if(lkCheck(P,paths)){win&&win(true);return}
      say(linked()===K?`빈칸이 ${n*n-filled()}개 남았습니다. 모든 칸을 채우십시오.`:`이은 쌍 ${linked()} / ${K} · 채운 칸 ${filled()} / ${n*n}`)};
    // 지금 고른 선에 칸 하나 더하기(다른 선 위면 그 선을 끊는다)
    const step=c=>{
      const p=paths[act],i=p.indexOf(c);
      if(i>=0){paths[act]=p.slice(0,i+1);return true}
      if(closed(act)||!lkAdj(n,tail(act),c))return false;
      if(endOf[c]>=0&&endOf[c]!==act)return false;
      const o=own(c);if(o>=0)paths[o]=paths[o].slice(0,paths[o].indexOf(c));
      p.push(c);return true;
    };
    const toward=c=>{ // 끌다가 칸을 건너뛰어도 한 칸씩 따라간다
      for(let g=0;g<2*n&&act>=0&&tail(act)!==c;g++){
        if(paths[act].includes(c)){step(c);break}
        const t=tail(act),dx=c%n-t%n,dy=Math.floor(c/n)-Math.floor(t/n),
          a=dx?t+Math.sign(dx):-1,b=dy?t+n*Math.sign(dy):-1,first=Math.abs(dx)>=Math.abs(dy)?[a,b]:[b,a];
        if(!first.some(x=>x>=0&&step(x)))break;
      }
      check();
    };
    const press=c=>{
      if(fin)return;
      if(endOf[c]>=0){act=endOf[c];paths[act]=[c]}
      else if(own(c)>=0){act=own(c);paths[act]=paths[act].slice(0,paths[act].indexOf(c)+1)}
      else if(act>=0){toward(c);return}
      else return;
      check();
    };
    const cellAt=e=>{const r=bd.getBoundingClientRect(),x=Math.floor((e.clientX-r.left)/r.width*n),y=Math.floor((e.clientY-r.top)/r.height*n);return x>=0&&x<n&&y>=0&&y<n?y*n+x:-1};
    bd.addEventListener('pointerdown',e=>{const c=cellAt(e);if(c<0)return;e.preventDefault();try{bd.setPointerCapture(e.pointerId)}catch(_){}drag=true;press(c)});
    bd.addEventListener('pointermove',e=>{if(!drag||fin||act<0)return;const c=cellAt(e);if(c>=0&&c!==tail(act))toward(c)});
    const up=()=>{drag=false};bd.addEventListener('pointerup',up);bd.addEventListener('pointercancel',up);
    bd.addEventListener('click',e=>{const b=e.target.closest('button');if(b&&e.detail===0)press(+b.dataset.c)}); // 키보드
    const hint=()=>{ // 아직 안 이은 쌍(다 이었으면 정답과 다른 쌍) 하나를 정답 길로 그린다
      const same=i=>[paths[i].join(),paths[i].slice().reverse().join()].includes(P.sol[i].join());
      let k=P.pairs.findIndex((x,i)=>!closed(i));if(k<0)k=P.pairs.findIndex((x,i)=>!same(i));if(k<0||hintUsed)return;
      hintUsed=true;for(const c of P.sol[k]){const o=own(c);if(o>=0&&o!==k)paths[o]=paths[o].slice(0,paths[o].indexOf(c))}
      paths[k]=P.sol[k].slice();act=-1;check();if(!fin)say(`${k+1}번 길을 그려 드렸습니다.`);
    };
    draw();say('점을 누른 채 끌어 같은 숫자 점까지 이으십시오.');
    ctx.card({kick:'PUZZLE 02',big:'선 잇기',sm:`${n}×${n} · ${K}쌍 · 제한 시간 3분`});
    await ctx.wait(1900);
    const t0=ctx.now(),left=()=>Math.max(0,Math.ceil(LK_T*(ctx.players[0].tm||1)-(ctx.now()-t0)/1000)); // tm: 일곱 밤 재도전 방은 짧게(12-20)
    ctx.bar.innerHTML='<button class="btn ghost">지우기</button><button class="btn">힌트 1번</button>';
    const [bClr,bHint]=ctx.bar.querySelectorAll('button');
    bClr.onclick=()=>{if(fin)return;paths=paths.map(()=>[]);act=-1;check()};
    bHint.onclick=()=>{hint();bHint.disabled=true};
    const solved=await ctx.input(res=>{
      win=res;
      (async()=>{while(!fin){ctx.pill(mmss(left()));if(left()<=10&&!hot){hot=true;bd.classList.add('link-hot');say('10초 남았습니다.')}if(!left()){res(false);return}await ctx.wait(250)}})(); // 마지막 10초는 판이 빨갛게 깜빡임
      if(ctx.auto)(async()=>{ // 자동 시험: 정답 길을 한 칸씩 따라 긋는다
        paths=paths.map(()=>[]);
        for(let k=0;k<K;k++){act=k;paths[k]=[P.sol[k][0]];draw();for(const c of P.sol[k].slice(1)){await ctx.wait(220);step(c);check()}}
      })();
    });
    fin=true;const s=left(),got=filled(),gotK=linked();ctx.bar.innerHTML='';act=-1;
    bd.classList.remove('link-hot');ctx.flash(solved?'성공':'실패',solved?'good':'bad',solved?`${mmss(s)} 남기고 풀었습니다`:'시간이 다 됐습니다');
    if(solved){bd.classList.add('link-ok');draw();say(`완성입니다. ${mmss(s)} 남기고 풀었습니다.`);await ctx.wait(1500)}
    else{paths=P.sol.map(p=>p.slice());draw();say('시간이 다 됐습니다. 정답은 이렇습니다.');
      if(ctx.auto)await ctx.wait(800);else await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()});}
    ctx.done({order:['me'],solved,score:{me:solved?s:0},unit:'초',note:'시간 안에 판을 다 채우지 못했습니다.',
      mine:[['남은 시간',solved?mmss(s):'0:00'],['채운 칸',`${got}/${n*n}`],['이은 쌍',`${gotK}/${K}`],['힌트',hintUsed?'씀':'안 씀']],review:lkReview(P,paths,solved)});
  }
});
})();
