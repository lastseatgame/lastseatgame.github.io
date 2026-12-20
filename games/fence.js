(()=>{
// CORE START — 울타리 규칙(화면과 상관없음, sim/fence.test.js가 이 구간을 읽는다)
const FC_N=5,FC_T=240; // 5×5 판, 제한 시간(초)
// 변: 가로 h(r,c)=r*n+c (r 0..n), 세로 v(r,c)=(n+1)*n+r*(n+1)+c (c 0..n). 꼭짓점 id=r*(n+1)+c
function fcGraph(n){
  const E=[];
  for(let r=0;r<=n;r++)for(let c=0;c<n;c++)E.push({h:1,r,c,a:r*(n+1)+c,b:r*(n+1)+c+1,cells:[r>0?(r-1)*n+c:-1,r<n?r*n+c:-1].filter(x=>x>=0)});
  for(let r=0;r<n;r++)for(let c=0;c<=n;c++)E.push({h:0,r,c,a:r*(n+1)+c,b:(r+1)*(n+1)+c,cells:[c>0?r*n+c-1:-1,c<n?r*n+c:-1].filter(x=>x>=0)});
  const vE=Array.from({length:(n+1)*(n+1)},()=>[]);E.forEach((e,i)=>{vE[e.a].push(i);vE[e.b].push(i)});
  return{E,vE};
}
// 켜진 변이 고리 하나면 그 변들을 고리 순서로, 아니면 null
function fcLoop(n,on){
  const{E,vE}=fcGraph(n),ids=E.map((e,i)=>i).filter(i=>on[i]===1);
  if(!ids.length||vE.some(l=>{const d=l.filter(i=>on[i]===1).length;return d!==0&&d!==2}))return null;
  const out=[ids[0]];let v=E[ids[0]].b,prev=ids[0];const start=E[ids[0]].a;
  while(v!==start){const nx=vE[v].find(i=>i!==prev&&on[i]===1);out.push(nx);prev=nx;v=E[nx].a===v?E[nx].b:E[nx].a}
  return out.length===ids.length?out:null;
}
const fcCount=(n,on,c)=>fcGraph(n).E.reduce((s,e,i)=>s+(on[i]===1&&e.cells.includes(c)?1:0),0);
// 정답 판정: 보이는 숫자가 모두 맞고, 선이 끊김·갈래 없는 고리 하나(만든 답과 같을 필요 없음)
function fcCheck(n,clue,on){
  if(!Array.isArray(on)||on.length!==fcGraph(n).E.length)return false;
  return!!fcLoop(n,on)&&clue.every((k,c)=>k<0||fcCount(n,on,c)===k);
}
// 답 개수 세기(lim개까지). 예산을 넘기면 '하나가 아님'으로 본다
function fcSolve(n,clue,lim=2,budget=300000){
  const{E,vE}=fcGraph(n),M=E.length,ord=[];
  for(let r=0;r<=n;r++){for(let c=0;c<n;c++)ord.push(r*n+c);if(r<n)for(let c=0;c<=n;c++)ord.push((n+1)*n+r*(n+1)+c)}
  const vOn=new Int8Array(vE.length),vUn=Int8Array.from(vE,l=>l.length),cOn=new Int8Array(n*n),cUn=new Int8Array(n*n).fill(4);
  const val=new Array(M).fill(0);let cnt=0,nodes=0;
  const okV=v=>vOn[v]<=2&&!(vUn[v]===0&&vOn[v]===1),okC=c=>clue[c]<0||(cOn[c]<=clue[c]&&cOn[c]+cUn[c]>=clue[c]);
  (function rec(i){
    if(cnt>=lim||++nodes>budget)return;
    if(i===M){if(fcLoop(n,val))cnt++;return}
    const k=ord[i],e=E[k];
    for(let s=0;s<2;s++){
      val[k]=s;vUn[e.a]--;vUn[e.b]--;vOn[e.a]+=s;vOn[e.b]+=s;for(const c of e.cells){cUn[c]--;cOn[c]+=s}
      if(okV(e.a)&&okV(e.b)&&e.cells.every(okC))rec(i+1);
      vUn[e.a]++;vUn[e.b]++;vOn[e.a]-=s;vOn[e.b]-=s;for(const c of e.cells){cUn[c]++;cOn[c]-=s}
    }
    val[k]=0;
  })(0);
  return nodes>budget?lim:cnt;
}
// 영역이 '구멍 없음 + 꼭짓점에서만 맞닿는 곳 없음'이면 그 둘레가 고리 하나가 된다
function fcRegionOk(n,inR){
  const at=(r,c)=>r>=0&&r<n&&c>=0&&c<n&&inR[r*n+c]?1:0;
  for(let r=0;r<=n;r++)for(let c=0;c<=n;c++){const a=at(r-1,c-1),b=at(r-1,c),d=at(r,c-1),e=at(r,c);if((a&&e&&!b&&!d)||(b&&d&&!a&&!e))return false}
  const m=n+2,seen=new Uint8Array(m*m),st=[0];seen[0]=1;let k=0; // 바깥에서 빈 칸 따라 퍼지기
  while(st.length){const p=st.pop(),r=Math.floor(p/m)-1,c=p%m-1;k++;
    for(const[dr,dc]of[[1,0],[-1,0],[0,1],[0,-1]]){const rr=r+dr,cc=c+dc,q=(rr+1)*m+cc+1;if(rr<-1||rr>n||cc<-1||cc>n||seen[q]||at(rr,cc))continue;seen[q]=1;st.push(q)}}
  return k===m*m-inR.reduce((s,x)=>s+x,0);
}
// 처음 하는 사람도 쓰는 쉬운 규칙(기본 요령 5가지)으로 채운다. v: 변마다 -1 모름 / 0 × / 1 선. 모순이면 false
// 칸: 숫자만큼 선이 있으면 나머지 ×, 남은 변을 다 그어야 숫자가 되면 다 선. 점: 선 2개면 나머지 ×, 선 1개에 열린 변 1개면 선, 선 0개에 열린 변 1개면 ×
function fcProp(g,clue,v){
  let ch=true;const fix=(ids,x)=>{for(const i of ids)if(v[i]<0){v[i]=x;ch=true}};
  while(ch){ch=false;
    for(let c=0;c<clue.length;c++){const k=clue[c];if(k<0)continue;const on=g.cE[c].filter(i=>v[i]===1).length,un=g.cE[c].filter(i=>v[i]<0);
      if(on>k||on+un.length<k)return false;if(un.length&&on===k)fix(un,0);else if(un.length&&on+un.length===k)fix(un,1)}
    for(const es of g.vE){const on=es.filter(i=>v[i]===1).length,un=es.filter(i=>v[i]<0);
      if(on>2||(on===1&&!un.length))return false;if(un.length&&on===2)fix(un,0);else if(un.length===1)fix(un,on)}}
  return true}
// 선이 이미 닫힌 고리를 이뤘는데 그 밖에 선이 더 있거나, 그 고리로 숫자가 안 맞으면 모순
function fcLoopOk(g,clue,v){const seen=new Set();
  for(let i=0;i<v.length;i++){if(v[i]!==1||seen.has(i))continue;const comp=[],st=[i];seen.add(i);
    while(st.length){const e=st.pop();comp.push(e);for(const x of[g.E[e].a,g.E[e].b])for(const f of g.vE[x])if(v[f]===1&&!seen.has(f)){seen.add(f);st.push(f)}}
    const deg={};for(const e of comp)for(const x of[g.E[e].a,g.E[e].b])deg[x]=(deg[x]||0)+1;
    if(!Object.values(deg).every(d=>d===2))continue;
    if(comp.length<v.filter(x=>x===1).length)return false;
    return clue.every((k,c)=>k<0||g.cE[c].filter(f=>v[f]===1).length===k)}
  return true}
const fcG=n=>{const g=fcGraph(n);g.cE=Array.from({length:n*n},()=>[]);g.E.forEach((e,i)=>e.cells.forEach(c=>g.cE[c].push(i)));return g};
// 쉬운 규칙만으로 채울 때 정해지지 않고 남는 변 수(0이면 쉬운 규칙만으로 풀림)
function fcEasy(n,clue){const g=fcG(n),v=new Array(g.E.length).fill(-1);fcProp(g,clue,v);return v.filter(x=>x<0).length}
// 쉬운 규칙으로 막힌 곳에서 '이 변을 그어(지워) 보면 모순 → 반대'를 몇 번 써야 끝까지 풀리나. left=끝내 남은 변 수, tries=쓴 횟수(lim번까지)
function fcDeduce(n,clue,lim=9){const g=fcG(n),v=new Array(g.E.length).fill(-1);let tries=0;
  if(!fcProp(g,clue,v))return{left:-1,tries};
  while(v.includes(-1)&&tries<lim){let hit=false;
    for(let e=0;e<v.length&&!hit;e++){if(v[e]>=0)continue;
      for(const x of[1,0]){const w=v.slice();w[e]=x;if(fcProp(g,clue,w)&&fcLoopOk(g,clue,w))continue;
        v[e]=1-x;tries++;hit=true;if(!fcProp(g,clue,v))return{left:-1,tries};break}}
    if(!hit)break}
  return{left:v.filter(x=>x<0).length,tries}}
// 문제 만들기: 절반쯤(FC_HARD)은 쉬운 규칙으로 막히는 곳이 1~2군데(fcDeduce tries 1~2)인 판, 나머지는 쉬운 규칙만으로 풀리는 판
const FC_HARD=.5;
function fcGen(R,n=FC_N){
  const{E}=fcGraph(n),nb=c=>[c-n,c+n,c%n?c-1:-1,c%n<n-1?c+1:-1].filter(d=>d>=0&&d<n*n),hard=R()<FC_HARD;
  for(let t=0;t<300;t++){
    const inR=new Array(n*n).fill(0),target=Math.floor(n*n*(.36+.2*R()));let size=1;
    inR[Math.floor(R()*n*n)]=1;
    for(let k=0;k<200&&size<target;k++){
      const cand=[];for(let c=0;c<n*n;c++)if(!inR[c]&&nb(c).some(d=>inR[d]))cand.push(c);
      const c=cand[Math.floor(R()*cand.length)];inR[c]=1;
      if(fcRegionOk(n,inR))size++;else inR[c]=0;
    }
    if(size<target)continue;
    const sol=E.map(e=>e.cells.length===2?+(inR[e.cells[0]]!==inR[e.cells[1]]):inR[e.cells[0]]);
    const clue=Array.from({length:n*n},(x,c)=>fcCount(n,sol,c));
    if(fcEasy(n,clue))continue;
    // 풀 수 있는 동안만 숫자를 숨긴다(끝까지 논리로 풀리면 답도 하나뿐). 쉬운 판: 쉬운 규칙만으로 / 어려운 판: 막힌 곳 2군데까지
    const ok=hard?c=>{const d=fcDeduce(n,c,2);return d.left===0}:c=>!fcEasy(n,c);
    const keep=11+Math.floor(R()*3);let shown=n*n;
    for(const c of shuffle([...clue.keys()],R)){if(shown<=keep)break;const k=clue[c];clue[c]=-1;if(ok(clue))shown--;else clue[c]=k}
    if(hard&&!fcEasy(n,clue))continue; // 어려운 판인데 쉬운 규칙으로 다 풀리면 다시
    return{n,clue,sol,hard};
  }
  throw new Error('울타리 문제를 만들지 못함');
}
// 끝난 뒤 복기(글자 줄): 성공은 검산, 실패는 정답 고리 그림(. 점, --- | 선, 숫자는 보인 숫자)
function fcReview(P,on,ok){const n=P.n,sh=P.clue.filter(k=>k>=0).length;
  if(ok){const hit=P.clue.filter((k,c)=>k>=0&&fcCount(n,on,c)===k).length,L=fcLoop(n,on);return[`숫자 ${hit}/${sh}개 맞음 · 선 ${L?L.length:0}개가 고리 하나 ✓`]}
  const H=(r,c)=>r*n+c,V=(r,c)=>(n+1)*n+r*(n+1)+c,out=['정답 고리 · 숫자는 그 칸 둘레의 선 수'];
  for(let r=0;r<=n;r++){let a='.';for(let c=0;c<n;c++)a+=(P.sol[H(r,c)]?'---':'   ')+'.';out.push(a);
    if(r<n){let b='';for(let c=0;c<=n;c++)b+=(P.sol[V(r,c)]?'|':' ')+(c<n?` ${P.clue[r*n+c]>=0?P.clue[r*n+c]:' '} `:'');out.push(b.trimEnd())}}
  return out}
const FC_ODDS=.55; // 봇이 풀 확률
const EXPORT={fcReview,FC_N,FC_T,FC_ODDS,FC_HARD,fcGraph,fcLoop,fcCheck,fcSolve,fcEasy,fcDeduce,fcRegionOk,fcGen,fcCount};
// CORE END

const mmss=s=>`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
const PD=.5; // 판 바깥 여백(칸 단위). 45° 돌린 선 단추의 반대각(0.5칸)이 판 밖으로 안 나가게
// 판 그림(게임·소개 함께 씀). st: 변마다 0 빈칸 / 1 선 / 2 ×
function fcSvg(n,clue,st){
  const{E}=fcGraph(n),w=n+2*PD;let s=`<svg viewBox="${-PD} ${-PD} ${w} ${w}" aria-hidden="true">`;
  E.forEach((e,i)=>{const x2=e.c+(e.h?1:0),y2=e.r+(e.h?0:1);
    if(st[i]===1)s+=`<line x1="${e.c}" y1="${e.r}" x2="${x2}" y2="${y2}" stroke="#ecd29a" stroke-width=".12" stroke-linecap="round"/>`;
    else{s+=`<line x1="${e.c}" y1="${e.r}" x2="${x2}" y2="${y2}" stroke="rgba(201,164,92,.13)" stroke-width=".025"/>`;
      if(st[i]===2){const mx=(e.c+x2)/2,my=(e.r+y2)/2,d=.09;s+=`<path d="M${mx-d} ${my-d}L${mx+d} ${my+d}M${mx+d} ${my-d}L${mx-d} ${my+d}" stroke="#8e8a80" stroke-width=".04"/>`}}});
  for(let r=0;r<=n;r++)for(let c=0;c<=n;c++)s+=`<circle cx="${c}" cy="${r}" r=".07" fill="#d8cfb8"/>`;
  const any=st.includes(1); // 빈 판에서 0이 미리 초록으로 보이지 않게
  clue.forEach((k,c)=>{if(k<0)return;const on=fcCount(n,st,c),col=on===k&&any?'#5bbf8a':on>k?'#e0574d':'#ece6d8';
    s+=`<text x="${c%n+.5}" y="${Math.floor(c/n)+.69}" font-size=".55" font-weight="800" text-anchor="middle" fill="${col}">${k}</text>`});
  return s+'</svg>';
}
// 소개용 3×3 본보기: 영역 {0,1,3}의 둘레
const DN=3,DCL=[2,3,-1,3,-1,0,1,-1,0],DSOL=(()=>{const{E}=fcGraph(DN),inR=[1,1,0,1,0,0,0,0,0];return E.map(e=>e.cells.length===2?+(inR[e.cells[0]]!==inR[e.cells[1]]):inR[e.cells[0]])})();
const DL=fcLoop(DN,DSOL),DPART=DSOL.map((x,i)=>DL.slice(0,4).includes(i)?1:!x&&i%5===0?2:0);
const DEMO=(st,cl=DCL)=>`<div class="fence-demo">${fcSvg(DN,cl,st)}</div>`;

LS.register({
  id:'fence',title:'울타리',cat:'puzzle',players:1,range:[1,1],limit:FC_T,
  sim(R,players){const id=players&&players[0]?players[0].id:'me',solved=R()<FC_ODDS;return{order:[id],solved,score:{[id]:solved?Math.floor(FC_T*(.2+.6*R())):0}}},
  desc:'숫자만큼 둘러싼 고리 하나 그리기.',
  goal:"끊기지 않는 고리 하나 그리기",core:["점과 점 사이를 눌러 선을 그어요.","칸 안 숫자 = 그 칸을 둘러싼 선의 개수예요.","선은 갈라지지 않는 고리 하나로 닫혀야 해요."],
  rules:`<ol><li>점과 점 사이를 눌러 <b>울타리 선</b>을 그어요.</li>
<li>칸 안의 숫자는 그 칸의 네 변 중 <b>선이 그어진 변의 개수</b>예요.</li>
<li>숫자가 없는 칸은 몇 개든 괜찮아요.</li>
<li>선은 끊기거나 갈라지지 않는 <b>고리 하나</b>로 닫혀야 해요.</li>
<li>한 번 누르면 선, 두 번 누르면 ×(선 없음 표시), 세 번 누르면 지워져요.</li>
<li>제한 시간 <b>4분</b>, 힌트 <b>1번</b>(틀린 선을 지우고 맞는 선을 몇 개 그어 줌).</li></ol>`,
  intro:{kick:'PUZZLE 04',slides:[
    {art:`<div class="tcard"><div class="kick">PUZZLE 04</div><div class="tt serif">울타리</div><div class="ts">RETRY ROOM · 혼자 도전</div><div class="ln2"></div></div>`,
     line:'재도전 방의 퍼즐, 울타리를 소개하겠습니다.'},
    {art:DEMO(DSOL.map(()=>0)),line:'칸 안의 숫자는 그 칸을 둘러싼 울타리 선의 개수입니다.',memo:'숫자가 없는 칸은 몇 개든 괜찮습니다.'},
    {art:DEMO(DSOL),line:'숫자를 모두 맞추는 고리 하나를 그으십시오.',memo:'고리는 끊기거나 갈라지면 안 됩니다. 맞춘 숫자는 초록색이 됩니다.'},
    {art:DEMO(DPART),line:'점과 점 사이를 누르면 선이 생깁니다. 한 번 더 누르면 ×, 또 누르면 지워집니다.',memo:'×는 "여기엔 선이 없다"는 표시입니다.'},
    {art:`<div class="tlw"><div class="tl"><span>4:00</span>·<span>힌트 1번</span></div><div class="tlb">시간 안에 고리를 닫으면 재도전 성공</div></div>`,
     line:'그럼, 게임을 시작하겠습니다.',memo:'힌트는 틀린 선을 지우고 맞는 선 몇 개를 그어 줍니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.fence-demo{width:min(180px,50vw)}.fence-demo svg{display:block;width:100%}
.fence-bd{position:relative;width:min(100%,calc(100svh - 236px));aspect-ratio:1;margin:2px auto 0;border:1px solid var(--line);border-radius:12px;background:#101015;touch-action:none}
.fence-bd svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.fence-e{position:absolute;width:${(100/Math.SQRT2/(FC_N+2*PD)).toFixed(3)}%;height:${(100/Math.SQRT2/(FC_N+2*PD)).toFixed(3)}%;transform:translate(-50%,-50%) rotate(45deg);border:0;padding:0;background:transparent;border-radius:3px;touch-action:none}
.fence-e:focus-visible{outline-offset:-2px}
.fence-bd.fence-ok{border-color:var(--grn);box-shadow:0 0 0 2px rgba(91,191,138,.3),0 0 24px rgba(91,191,138,.25)}
.fence-bd.fence-hot{animation:fence-hot 1s infinite}
@keyframes fence-hot{50%{border-color:var(--red);box-shadow:0 0 0 2px var(--red),0 0 18px rgba(224,87,77,.45)}}
.fence-msg{font-size:13px;line-height:1.45;color:var(--gold2);text-align:center;min-height:38px;margin-top:8px;display:flex;align-items:center;justify-content:center;gap:6px}
.fence-msg b{flex:none;font-size:11px;font-weight:900;color:#1a140a;background:var(--gold);border-radius:4px;padding:0 5px;line-height:17px}`,
  async play(ctx){
    const n=FC_N,P=fcGen(ctx.R,n),{E}=fcGraph(n),w=n+2*PD;
    let st=E.map(()=>0),fin=false,hintUsed=false,win=null,hot=false;
    const pos=e=>[(e.c+(e.h?.5:0)+PD)/w*100,(e.r+(e.h?0:.5)+PD)/w*100];
    ctx.body.innerHTML=`<div class="fence-bd"><div class="fence-svg"></div>${E.map((e,i)=>{const[x,y]=pos(e);return`<button class="fence-e" data-e="${i}" style="left:${x.toFixed(2)}%;top:${y.toFixed(2)}%" aria-label="${e.h?'가로':'세로'} 선 ${e.r+1}-${e.c+1}"></button>`}).join('')}</div><div class="fence-msg"></div>`;
    const bd=ctx.body.querySelector('.fence-bd'),sv=bd.querySelector('.fence-svg'),msg=ctx.body.querySelector('.fence-msg');
    const say=t=>{msg.innerHTML=`<b>딜러</b><span>${esc(t)}</span>`};
    const lines=()=>st.filter(x=>x===1).length;
    const check=()=>{sv.innerHTML=fcSvg(n,P.clue,st);if(fin)return;
      if(fcCheck(n,P.clue,st)){win&&win(true);return}
      const cluesOk=P.clue.every((k,c)=>k<0||fcCount(n,st,c)===k);
      say(cluesOk&&lines()?'숫자는 다 맞습니다. 선이 고리 하나로 닫혀야 합니다.':`그은 선 ${lines()}개`)};
    bd.addEventListener('click',e=>{const b=e.target.closest('.fence-e');if(!b||fin)return;const i=+b.dataset.e;if(!(i>=0&&i<E.length))return;st[i]=(st[i]+1)%3;check()});
    const order=fcLoop(n,P.sol);
    const hint=()=>{ // 틀린 선을 지우고, 고리를 따라 이어진 맞는 선 4개를 긋는다
      if(hintUsed)return;hintUsed=true;
      st=st.map((x,i)=>x===1&&!P.sol[i]?0:x===2&&P.sol[i]?0:x);
      const miss=order.filter(i=>st[i]!==1),k0=miss.length?order.indexOf(miss[Math.floor(ctx.R()*miss.length)]):0;
      let k=0;for(let j=0;j<order.length&&k<4;j++){const i=order[(k0+j)%order.length];if(st[i]!==1){st[i]=1;k++}}
      check();if(!fin)say('틀린 선을 지우고 맞는 선을 그어 드렸습니다.');
    };
    check();say('점과 점 사이를 눌러 선을 그으십시오. 숫자에 맞는 고리 하나를 만듭니다.');
    ctx.card({kick:'PUZZLE 04',big:'울타리',sm:`${n}×${n} · 제한 시간 4분`});
    await ctx.wait(1900);
    const t0=ctx.now(),left=()=>Math.max(0,Math.ceil(FC_T*(ctx.players[0].tm||1)-(ctx.now()-t0)/1000)); // tm: 일곱 밤 재도전 방은 짧게(12-20)
    ctx.bar.innerHTML='<button class="btn ghost">지우기</button><button class="btn">힌트 1번</button>';
    const [bClr,bHint]=ctx.bar.querySelectorAll('button');
    bClr.onclick=()=>{if(fin)return;st=E.map(()=>0);check()};
    bHint.onclick=()=>{hint();bHint.disabled=true};
    const solved=await ctx.input(res=>{
      win=res;
      (async()=>{while(!fin){ctx.pill(mmss(left()));if(left()<=10&&!hot){hot=true;bd.classList.add('fence-hot');say('10초 남았습니다.')}if(!left()){res(false);return}await ctx.wait(250)}})(); // 마지막 10초는 판이 빨갛게 깜빡임
      if(ctx.auto)(async()=>{ // 자동 시험: 고리를 따라 한 변씩 긋는다
        await ctx.wait(600);for(const i of order){st[i]=1;check();await ctx.wait(400)}
      })();
    });
    fin=true;const s=left();ctx.bar.innerHTML='';
    bd.classList.remove('fence-hot');ctx.flash(solved?'성공':'실패',solved?'good':'bad',solved?`${mmss(s)} 남기고 풀었습니다`:'시간이 다 됐습니다');
    if(solved){bd.classList.add('fence-ok');check();say(`완성입니다. ${mmss(s)} 남기고 풀었습니다.`);await ctx.wait(1500)}
    else{st=P.sol.slice();check();say('시간이 다 됐습니다. 정답은 이렇습니다.');
      if(ctx.auto)await ctx.wait(800);else await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()});}
    ctx.done({order:['me'],solved,score:{me:solved?s:0},unit:'초',note:'시간 안에 고리를 닫지 못했습니다.',
      mine:[['남은 시간',solved?mmss(s):'0:00'],['판',`${n}×${n}`],['보인 숫자',P.clue.filter(k=>k>=0).length+'개'],['힌트',hintUsed?'씀':'안 씀']],review:fcReview(P,st,solved)});
  }
});
})();
