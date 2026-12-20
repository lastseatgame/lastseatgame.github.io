(()=>{
// CORE START — 가짜 칩 저울 규칙(화면과 상관없음). sim/scale.test.js가 이 구간을 읽는다
// 고전 '가짜 동전' 퍼즐을 판마다 조건을 바꿔 낸다(12-07 '외운 풀이 하나로 다 풀림' → 조건 종류 21가지)
const SC_T=240,SC_ODDS=.55; // 두 단계 합쳐 4분, 봇이 풀 확률
// 조건 종류: one 가짜 1개·무거운지 가벼운지 모름 / ref 거기에 '진짜' 표시 칩(기준 칩) 하나 / two 가짜 2개·둘 다 무거움(또는 가벼움)을 알려 줌
// ns=[1단계 칩 수, 2단계 칩 수](기준 칩 포함). 1단계는 ref·two 중 하나, 2단계는 1단계와 다른 종류. 저울 횟수는 늘 꼭 필요한 만큼(scNeed)
const SC_KIND={one:{f:1,known:0,ref:0,ns:[[],[5,6,7,8,9,10,11,12]]},ref:{f:1,known:0,ref:1,ns:[[6],[6,7,8,9,10,11,12]]},two:{f:2,known:1,ref:0,ns:[[4],[5,6,7,8,9]]}};
const SC_FIRST=['ref','two'];
// 저울 결과: 1=왼쪽이 무거움, -1=오른쪽이 무거움, 0=평형(가짜 둘이 양쪽에 하나씩이어도 평형)
const scRes=(F,L,Rt,d)=>Math.sign(F.reduce((s,f)=>s+(L.includes(f)?1:Rt.includes(f)?-1:0),0))*d;
function scStage(R,kind,t){const K=SC_KIND[kind],n=K.ns[t][Math.floor(R()*K.ns[t].length)],fd=R()<.5?1:-1,ids=shuffle([...Array(n).keys()],R),fakes=ids.slice(0,K.f).sort((a,b)=>a-b);
  const P={kind,n,f:K.f,known:!!K.known,dir:K.known?fd:0,ref:K.ref?ids[K.f]:-1,fakes,fd,log:[]};P.w=scNeed(P);return P}
function scNew(R){const k1=SC_FIRST[Math.floor(R()*SC_FIRST.length)],rest=Object.keys(SC_KIND).filter(k=>k!==k1),k2=rest[Math.floor(R()*rest.length)];
  return{st:[scStage(R,k1,0),scStage(R,k2,1)],k:0,miss:0}}
// 저울 달기: 양쪽 같은 수(1개 이상), 겹침·범위 밖 없음, 남은 횟수 안. 잘못이면 null
function scWeigh(P,L,Rt){
  if(!Array.isArray(L)||!Array.isArray(Rt)||!L.length||L.length!==Rt.length||P.log.length>=P.w)return null;
  const all=[...L,...Rt];if(!all.every(i=>Number.isInteger(i)&&i>=0&&i<P.n)||new Set(all).size!==all.length)return null;
  const r=scRes(P.fakes,L,Rt,P.fd);P.log.push({L:L.slice(),R:Rt.slice(),r});return r}
// 가짜 2개: 지금까지 결과와 맞는 짝
function scPairs(P){const out=[];for(let a=0;a<P.n;a++)for(let b=a+1;b<P.n;b++)if(a!==P.ref&&b!==P.ref&&P.log.every(x=>scRes([a,b],x.L,x.R,P.dir)===x.r))out.push([a,b]);return out}
// 지금까지 결과와 맞는 '가짜 후보'(칩 번호, 무거울 수 있나 h, 가벼울 수 있나 l). 기준 칩은 늘 진짜
function scCands(P){const out=[];
  if(P.f===2){const s=new Set(scPairs(P).flat());for(let i=0;i<P.n;i++)if(s.has(i))out.push({i,h:P.dir>0,l:P.dir<0});return out}
  for(let i=0;i<P.n;i++){if(i===P.ref)continue;const ok=d=>P.log.every(x=>(x.L.includes(i)?d:x.R.includes(i)?-d:0)===x.r);
    const h=(P.dir>=0)&&ok(1),l=(P.dir<=0)&&ok(-1);if(h||l)out.push({i,h,l})}
  return out}
// 답: 칩 번호 하나 또는 배열(가짜 2개면 둘 다 맞아야 정답)
const scCheck=(P,a)=>{const s=[].concat(a).sort((x,y)=>x-y);return s.length===P.f&&s.every((v,i)=>v===P.fakes[i])};
// 가짜 1개 풀이기: 후보를 '양쪽 다 가능 u · 무거울 수만 h · 가벼울 수만 l · 진짜 g' 칸 수로 보고, k번 안에 반드시 찾는지
const SC_MEMO=new Map();
function scSplits(u,h,l,g){const out=[];
  for(let u1=0;u1<=u;u1++)for(let u2=0;u1+u2<=u;u2++)for(let h1=0;h1<=h;h1++)for(let h2=0;h1+h2<=h;h2++)for(let l1=0;l1<=l;l1++)for(let l2=0;l1+l2<=l;l2++){
    const a=u1+h1+l1,b=u2+h2+l2;
    for(let g1=0;g1<=g;g1++){const g2=a+g1-b;if(g2<0||g1+g2>g||a+g1===0)continue;out.push([u1,h1,l1,g1,u2,h2,l2,g2])}}
  return out}
function scNext(s,x){const[u,h,l,g]=s,[u1,h1,l1,,u2,h2,l2]=x,N=u+h+l+g,f=(a,b,c)=>[a,b,c,N-a-b-c];
  return[f(0,u1+h1,u2+l2),f(0,u2+h2,u1+l1),f(u-u1-u2,h-h1-h2,l-l1-l2)]} // 왼쪽 무거움 / 오른쪽 무거움 / 평형
function scOk(s,k){const c=s[0]+s[1]+s[2];if(c<=1)return true;if(k<=0)return false;
  const key=s.join()+'|'+k;if(SC_MEMO.has(key))return SC_MEMO.get(key);
  let ok=false;for(const x of scSplits(...s))if(scNext(s,x).every(t=>scOk(t,k-1))){ok=true;break}
  SC_MEMO.set(key,ok);return ok}
function scState(P){const C=scCands(P),u=C.filter(c=>c.h&&c.l),h=C.filter(c=>c.h&&!c.l),l=C.filter(c=>!c.h&&c.l),cs=new Set(C.map(c=>c.i)),g=[...Array(P.n).keys()].filter(i=>!cs.has(i));
  return{C,cls:[u.map(c=>c.i),h.map(c=>c.i),l.map(c=>c.i),g],s:[u.length,h.length,l.length,g.length]}}
// 가짜 2개 풀이기: 지금까지 기록이 같은 칩끼리는 바꿔도 같으니, 묶음마다 몇 개를 어느 쪽에 올릴지만 고른다
function sc2Cls(n,pairs,log){const inP=new Set(pairs.flat()),m=new Map();
  for(let i=0;i<n;i++){const k=inP.has(i)?log.map(x=>x.L.includes(i)?'L':x.R.includes(i)?'R':'.').join(''):'G';if(!m.has(k))m.set(k,[]);m.get(k).push(i)}
  return[...m.values()]}
function sc2Moves(cls){const out=[];
  (function go(j,L,Rt){if(j===cls.length){if(L.length&&L.length===Rt.length)out.push([L,Rt]);return}
    const c=cls[j];for(let a=0;a<=c.length;a++)for(let b=0;a+b<=c.length;b++)go(j+1,a?L.concat(c.slice(0,a)):L,b?Rt.concat(c.slice(a,a+b)):Rt)})(0,[],[]);
  return out}
function sc2Ok(n,d,pairs,log,k){if(pairs.length<=1)return true;if(k<=0||pairs.length>3**k)return false;
  const key='2|'+n+'|'+d+'|'+k+'|'+pairs.join(';');if(SC_MEMO.has(key))return SC_MEMO.get(key);
  let ok=false;for(const[L,Rt]of sc2Moves(sc2Cls(n,pairs,log)))if(sc2Good(n,d,pairs,log,k,L,Rt)){ok=true;break}
  SC_MEMO.set(key,ok);return ok}
function sc2Good(n,d,pairs,log,k,L,Rt){const parts=[[],[],[]];for(const p of pairs)parts[1-scRes(p,L,Rt,d)].push(p);
  if(parts.some(x=>x.length>3**(k-1)))return false;
  return parts.every((x,j)=>sc2Ok(n,d,x,[...log,{L,R:Rt,r:1-j}],k-1))}
// 지금 상태에서 남은 저울로 반드시 찾을 수 있나
function scSolvable(P){const k=P.w-P.log.length;return P.f===2?sc2Ok(P.n,P.dir,scPairs(P),P.log,k):scOk(scState(P).s,k)}
// 이 조건을 반드시 푸는 가장 적은 저울 횟수(무거움·가벼움은 같은 문제)
function scNeed(P){const key='need|'+P.n+'|'+P.f+'|'+(P.dir?1:0)+'|'+(P.ref>=0);if(SC_MEMO.has(key))return SC_MEMO.get(key);
  const Q={...P,dir:P.dir?1:0,log:[]};let k=1;for(;k<8;k++){Q.w=k;if(scSolvable(Q))break}SC_MEMO.set(key,k);return k}
// 반드시 찾는 다음 저울(없으면 null). R을 주면 같은 값의 수 가운데 무작위, tight면 가장 나쁜 결과에도 후보가 가장 적게 남는 수(복기용)
function scBest(P,R,tight){const k=P.w-P.log.length;if(k<=0)return null;
  if(P.f===2){const pairs=scPairs(P);if(pairs.length<=1)return null;
    const cls=sc2Cls(P.n,pairs,P.log).map(a=>R?shuffle(a.slice(),R):a),good=sc2Moves(cls).filter(([L,Rt])=>sc2Good(P.n,P.dir,pairs,P.log,k,L,Rt));
    if(!good.length)return null;const w2=([L,Rt])=>Math.max(...[1,0,-1].map(r=>pairs.filter(p=>scRes(p,L,Rt,P.dir)===r).length));
    const[L,Rt]=tight?good.reduce((a,b)=>w2(b)<w2(a)?b:a):good[R?Math.floor(R()*good.length):0];return{L:L.slice(),R:Rt.slice()}}
  const{cls,s}=scState(P);if(s[0]+s[1]+s[2]<=1)return null;
  const good=scSplits(...s).filter(x=>scNext(s,x).every(t=>scOk(t,k-1)));if(!good.length)return null;
  const w1=x=>Math.max(...scNext(s,x).map(t=>t[0]+t[1]+t[2])),x=tight?good.reduce((a,b)=>w1(b)<w1(a)?b:a):good[R?Math.floor(R()*good.length):0],L=[],Rt=[],pool=cls.map(a=>R?shuffle(a.slice(),R):a.slice());
  for(let c=0;c<4;c++){for(let j=0;j<x[c];j++)L.push(pool[c].shift());for(let j=0;j<x[4+c];j++)Rt.push(pool[c].shift())}
  return{L,R:Rt}}
// 끝난 뒤 복기(글자 줄): 푼 단계는 답·쓴 저울, 못 푼 단계는 가짜 칩 + 그걸 반드시 찾는 저울 순서(이 가짜일 때 나오는 결과) + 내가 단 저울
const scLine=(x,j)=>`${'①②③④⑤⑥⑦'[j]} ${x.L.map(i=>i+1).join(' ')} ${x.r>0?'>':x.r<0?'<':'='} ${x.R.map(i=>i+1).join(' ')}`;
const scNo=a=>a.map(i=>i+1+'번').join('·');
function scPath(P){const Q={...P,log:[]};for(let b;(b=scBest(Q,null,true));)scWeigh(Q,b.L,b.R);return Q.log} // 같은 조건·같은 가짜로 처음부터 최선 수
function scReview(S){const out=[];
  S.st.forEach((P,k)=>{if(k>S.k)return;
    if(k<S.k){out.push(`${k+1}단계 ✓ 가짜 ${scNo(P.fakes)} · 저울 ${P.log.length}/${P.w}번`);return}
    out.push(`${k+1}단계 정답: 가짜 ${scNo(P.fakes)} (${P.f===2?'둘 다 ':''}더 ${P.fd>0?'무거움':'가벼움'})`,
      `  칩 ${P.n}개 · ${P.f===2?'가짜 2개':'가짜 1개'}${P.ref>=0?` · ★${P.ref+1}번 진짜`:''} · 저울 ${P.w}번`,'  찾는 순서(> 왼쪽이 무거움):');
    scPath(P).forEach((x,j)=>out.push('    '+scLine(x,j)));
    out.push(`    → 남은 후보: ${scNo(P.fakes)}`,P.log.length?'  내가 단 저울:':'  내가 단 저울: 없음');
    P.log.forEach((x,j)=>out.push('    '+scLine(x,j)))});
  return out}
const scSim=R=>({solved:R()<SC_ODDS});
const EXPORT={scReview,scPath,SC_T,SC_ODDS,SC_KIND,SC_FIRST,scRes,scStage,scNew,scWeigh,scPairs,scCands,scCheck,scSplits,scNext,scOk,scState,sc2Ok,scSolvable,scNeed,scBest,scSim};
// CORE END

const mmss=t=>`${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`;
const SC_RES={1:'왼쪽이 무겁습니다',[-1]:'오른쪽이 무겁습니다',0:'평형입니다'};
const SC_SYM={1:'&gt;',[-1]:'&lt;',0:'='};
// 조건 글: 판 위 조건 줄·단계 카드·딜러 말이 함께 쓴다
const scWt=P=>P.dir>0?'무거움':'가벼움';
const scDirTx=P=>(P.f===2?`가짜 2개 · 둘 다 더 ${scWt(P)}`:'가짜 1개 · 무거운지 가벼운지 모름')+(P.ref>=0?` · ★${P.ref+1}번은 진짜`:'');
const scCard=(P,k)=>({kick:`${k+1}단계 · 칩 ${P.n}개`,big:P.f===2?'가짜 2개':P.ref>=0?`★${P.ref+1}번은 진짜`:'가짜 1개',
  sm:(P.f===2?`둘 다 더 ${scWt(P)}`:'무거운지 가벼운지 모름')+` · 저울 ${P.w}번`});
const scSay=(P,k)=>`${k+1}단계입니다. `+(P.f===2?`가짜가 2개, 둘 다 더 ${P.dir>0?'무겁습니다':'가볍습니다'}.`:P.ref>=0?`★${P.ref+1}번은 진짜 칩입니다.`:'가짜가 무거운지 가벼운지는 모릅니다.');
const scNums=a=>a.map(i=>i+1).join('·')+'번';
// 저울 그림: L·R=올린 칩 번호 목록, r=기운 방향(1 왼쪽 아래, -1 오른쪽 아래, 0/null 수평)
function scSvg(L,R,r){const a=r===1?-8:r===-1?8:0,dy=Math.round(110*Math.sin(a*Math.PI/180)),tx=a=>a.length?a.map(i=>i+1).join(' '):'';
  const pan=(x,y,t,cls)=>`<g class="scale-pan" style="transform:translateY(${y}px)"><line x1="${x}" y1="40" x2="${x-38}" y2="84"/><line x1="${x}" y1="40" x2="${x+38}" y2="84"/><path d="M${x-46} 84 h92 a46 14 0 0 1 -92 0z" class="${cls}"/><text x="${x}" y="78" text-anchor="middle">${t}</text></g>`;
  return`<svg viewBox="0 0 300 132" class="scale-svg" role="img" aria-label="저울: 왼쪽 ${tx(L)||'비어 있음'}, 오른쪽 ${tx(R)||'비어 있음'}${r!=null&&(L.length||R.length)?', '+SC_RES[r]:''}">
<path d="M150 40 V118 M118 122 h64" class="scale-post"/>
${pan(40,-dy,tx(L),'scale-pl')}${pan(260,dy,tx(R),'scale-pr')}
<g class="scale-beam" style="transform:rotate(${a}deg)"><line x1="40" y1="40" x2="260" y2="40"/><circle cx="150" cy="40" r="6"/></g></svg>`}

LS.register({
  id:'scale',title:'가짜 칩 저울',cat:'puzzle',players:1,range:[1,1],limit:SC_T,
  sim:scSim,
  desc:'단계마다 조건이 바뀌는 저울 퍼즐. 딱 필요한 횟수만 달아 가짜 칩을 찾아요.',
  goal:"조건을 읽고 가짜 칩 찾아내기",core:["단계마다 조건이 달라요. 가짜 수·무게·진짜 칩을 먼저 봐요.","칩을 눌러 양쪽에 같은 수로 올리고 저울을 달아요.","저울은 딱 필요한 횟수만큼. 답은 한 번, 틀리면 실패예요."],
  rules:`<ol><li>칩 가운데 <b>가짜</b>가 섞여 있어요. 가짜는 진짜와 무게가 조금 달라요.</li>
<li>단계마다 <b>조건</b>이 달라요(판 위 조건 줄에 늘 보여요): 가짜 2개(둘 다 무겁거나 둘 다 가벼움) · ★ 표시 칩은 진짜 · 무거운지 가벼운지 모름.</li>
<li>칩을 누를 때마다 <b>왼쪽 → 오른쪽 → 내려놓기</b>. 양쪽 칩 수가 같아야 저울을 달 수 있어요. 가짜가 양쪽에 하나씩 있으면 평형이에요.</li>
<li>저울은 그 조건에서 <b>꼭 필요한 횟수만큼</b>만 줘요.</li>
<li>찾았으면 <b>답하기</b> → 칩 고르기(가짜 2개면 둘 다). 답은 단계마다 한 번, 틀리면 실패예요.</li>
<li>두 단계를 <b>4분</b> 안에 풀면 성공. 힌트는 한 번(아직 가짜일 수 있는 칩만 남겨 보여 줘요).</li></ol>`,
  intro:{kick:'PUZZLE 07',slides:[
    {art:`<div class="tcard"><div class="kick">PUZZLE 07</div><div class="tt serif">가짜 칩 저울</div><div class="ts">RETRY ROOM · 혼자 풀기</div><div class="ln2"></div></div>`,line:'재도전 방입니다. 이번 퍼즐은 가짜 칩 저울입니다.'},
    {art:`<div class="scale-demo">${scSvg([],[],0)}<div class="scale-dchips">${[1,2,3,4,5,6,7,8,9].map(i=>`<i>${i}</i>`).join('')}</div></div>`,line:'칩 가운데 가짜가 섞여 있습니다. 무게가 조금 다릅니다.',memo:'눈으로는 구별할 수 없습니다. 양팔 저울만 쓸 수 있습니다.'},
    {art:`<div class="scale-demo">${scSvg([0,1,2],[3,4,5],1)}<div class="scale-rec"><span>①</span><b>1 2 3</b><em>&gt;</em><b>4 5 6</b></div></div>`,line:'양쪽에 같은 수의 칩을 올리면 무거운 쪽으로 기웁니다.',memo:'칩을 한 번 누르면 왼쪽, 두 번 누르면 오른쪽, 세 번 누르면 내려옵니다.'},
    {art:`<div class="scale-kinds"><div><b>가짜 2개</b><span>둘 다 더 무거움(또는 가벼움)</span></div><div><b>★ 기준 칩</b><span>★ 표시 칩은 진짜</span></div><div><b>무게 방향 모름</b><span>무거운지 가벼운지 모름</span></div></div>`,line:'단계마다 조건이 바뀝니다. 판 위 조건 줄을 먼저 읽으십시오.',memo:'저울은 그 조건에서 꼭 필요한 횟수만큼만 드립니다.'},
    {art:`<div class="tlw"><div class="tl"><span>1단계 · 작은 판</span>›<span>2단계 · 다른 조건</span></div><div class="tlb">제한 4분 · 답은 한 번 · 힌트 1회</div></div>`,line:'두 단계를 4분 안에 찾으면 재도전 성공입니다.',memo:'가짜가 2개면 두 칩을 모두 골라야 정답입니다.'},
    {art:`<div class="scale-demo"><div class="scale-dchips">${[1,2,3,4,5,6,7,8,9].map(i=>`<i class="${i<4?'':'scale-dk'}">${i}</i>`).join('')}</div></div>`,line:'답은 단계마다 한 번뿐입니다. 틀리면 실패입니다.',memo:'힌트를 누르면 아직 가짜일 수 있는 칩만 남겨 보여 드립니다.'},
    {art:`<div class="tcard"><div class="kick">PUZZLE 07</div><div class="tt serif">조건이 바뀐다</div><div class="ts">가짜 수 · 무게 · 기준 칩</div><div class="ln2"></div></div>`,line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.scale-demo{display:flex;flex-direction:column;align-items:center;gap:10px;width:min(300px,100%)}
.scale-dchips{display:grid;grid-template-columns:repeat(9,minmax(0,1fr));gap:4px;width:100%}
.scale-dchips i{aspect-ratio:1;border-radius:50%;display:grid;place-items:center;font-style:normal;font-weight:900;font-size:13px;color:#1a140a;background:radial-gradient(circle at 35% 30%,#f6e3b2,#c9a45c)}
.scale-dchips i.scale-dk{opacity:.22}
.scale-st{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin:4px 2px 2px}
.scale-lv{font-size:12.5px;color:var(--mu);font-weight:700;white-space:nowrap}
.scale-tg{font-size:13px;color:var(--mu);font-weight:700;white-space:nowrap}.scale-tg b{font-size:18px;color:var(--gold2);margin:0 2px}
.scale-dir{width:fit-content;max-width:100%;margin:2px auto 4px;padding:4px 10px;border:1px solid rgba(201,164,92,.5);border-radius:8px;background:rgba(201,164,92,.08);text-align:center;font-size:13px;line-height:1.35;font-weight:800;color:var(--gold2);letter-spacing:.02em}
.scale-kinds{display:flex;flex-direction:column;gap:6px;width:min(280px,100%)}
.scale-kinds div{display:flex;flex-direction:column;align-items:center;padding:6px 8px;border:1px solid rgba(201,164,92,.45);border-radius:8px;background:rgba(201,164,92,.06)}
.scale-kinds b{font-size:15px;color:var(--gold2)}.scale-kinds span{font-size:12px;color:var(--mu)}
.scale-svg{display:block;width:100%;max-width:300px;margin:0 auto;overflow:visible}
.scale-svg line,.scale-post{stroke:#8a7a5a;stroke-width:2;fill:none}
.scale-beam line{stroke:var(--gold2);stroke-width:5;stroke-linecap:round}.scale-beam circle{fill:var(--gold)}
.scale-beam,.scale-pan{transform-origin:150px 40px;transition:transform .7s cubic-bezier(.3,1.4,.5,1)}
.scale-pan path{fill:#211c13;stroke:var(--gold);stroke-width:1.5}.scale-pan path.scale-pr{stroke:#e0566f}
.scale-pan text{fill:var(--gold2);font-size:13px;font-weight:900}
.scale-res{text-align:center;font-size:13px;font-weight:800;min-height:18px;color:var(--mu)}.scale-res b{color:var(--gold2)}
.scale-chips{display:grid;grid-template-columns:repeat(6,minmax(0,46px));gap:6px;justify-content:center;margin-top:6px}
.scale-c{aspect-ratio:1;min-width:0;padding:0;border-radius:50%;border:2px solid transparent;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.05;font-size:16px;font-weight:900;color:#1a140a;background:radial-gradient(circle at 35% 30%,#f6e3b2,#c9a45c);position:relative;box-shadow:0 2px 0 rgba(0,0,0,.4)}
.scale-c small{font-size:11px;font-weight:900;padding:0 3px;border-radius:4px;background:#111;color:var(--gold2);line-height:1.3}
.scale-c.scale-l{border-color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.35)}
.scale-c.scale-r{border-color:#e0566f;box-shadow:0 0 0 2px rgba(224,86,111,.35)}.scale-c.scale-r small{color:#e0566f}
.scale-c.scale-dk{opacity:.25}
.scale-c.scale-ref{background:radial-gradient(circle at 35% 30%,#f4f1e8,#9aa3a8);box-shadow:0 0 0 2px #cfd6da,0 2px 0 rgba(0,0,0,.4)}
.scale-c.scale-pick{border-color:var(--grn);box-shadow:0 0 0 3px var(--grn)}
.scale-recs{display:flex;flex-direction:column;gap:3px;margin-top:8px;min-height:18px}
.scale-rec{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--mu)}
.scale-rec span{flex:none;color:var(--gold)}.scale-rec b{font-weight:800;color:#d8ceb8}.scale-rec em{font-style:normal;font-weight:900;color:var(--gold2);font-size:14px}
.scale-talk{margin-top:8px}.scale-talk .talk{height:auto;min-height:50px;justify-content:center}.scale-talk .ln:not(:last-child){display:none}
.scale-clear .scale-c.scale-pick{animation:scale-glow 1s 2}
.scale-hot{border-radius:12px;animation:scale-hot 1s infinite}
@keyframes scale-glow{50%{box-shadow:0 0 0 5px var(--grn),0 0 18px var(--grn)}}
@keyframes scale-hot{50%{box-shadow:0 0 0 2px var(--red),0 0 18px rgba(224,87,77,.45)}}`,
  async play(ctx){
    const S=scNew(ctx.R),N=S.st.length;let left=Math.round(SC_T*(ctx.players[0].tm||1)),hints=1,showC=false,lock=true,over=false,hold=false,fin=null,pos=[],mode='weigh',picks=[],last=null;
    ctx.body.innerHTML=`<div class="scale-st"><span class="scale-lv"></span><span class="scale-tg"></span></div><div class="scale-dir"></div><div class="scale-box"></div><div class="scale-res"></div><div class="scale-chips"></div><div class="scale-recs"></div><div class="scale-talk"></div>`;
    const q=s=>ctx.body.querySelector(s),chips=q('.scale-chips');
    q('.scale-talk').appendChild(ctx.talk);
    const P=()=>S.st[Math.min(S.k,N-1)];
    const tick=()=>ctx.pill(`${Math.min(S.k+1,N)}/${N} · ${mmss(Math.max(0,left))}`);
    const side=c=>pos.map((v,i)=>v===c?i:-1).filter(i=>i>=0);
    const draw=()=>{const p=P(),L=side(1),R=side(2),cur=L.length||R.length,cand=showC?new Map(scCands(p).map(c=>[c.i,c])):null;
      const k=p.w-p.log.length;q('.scale-lv').textContent=`${S.k+1}단계 · 칩 ${p.n}개`;q('.scale-tg').innerHTML=k?`저울 <b>${k}</b>번 남음`:'저울 끝';q('.scale-dir').textContent=scDirTx(p);
      q('.scale-box').innerHTML=cur||!last?scSvg(L,R,null):scSvg(last.L,last.R,last.r);
      q('.scale-res').innerHTML=mode==='ans'?(p.f===2?'가짜라고 생각하는 칩 2개를 누르세요':'가짜라고 생각하는 칩을 누르세요'):cur?`왼쪽 ${L.length}개 · 오른쪽 ${R.length}개`:last?`<b>${SC_RES[last.r]}</b>`:'칩을 눌러 저울에 올리세요';
      chips.innerHTML=Array.from({length:p.n},(x,i)=>{const c=cand&&cand.get(i),dk=cand&&!c,rf=i===p.ref,pk=picks.includes(i),mark=pos[i]===1?'왼':pos[i]===2?'오':rf?'★':c&&!p.known?(c.h&&c.l?'':c.h?'↑':'↓'):'';
        return`<button class="scale-c${pos[i]===1?' scale-l':pos[i]===2?' scale-r':''}${rf?' scale-ref':''}${dk?' scale-dk':''}${pk?' scale-pick':''}" data-i="${i}" aria-label="${i+1}번 칩${rf?' 진짜(기준)':''}${pos[i]===1?' 왼쪽':pos[i]===2?' 오른쪽':''}${dk&&!rf?' 진짜':''}${pk?' 고름':''}">${i+1}${mark?`<small>${mark}</small>`:''}</button>`}).join('');
      q('.scale-recs').innerHTML=p.log.map((x,j)=>`<div class="scale-rec"><span>${'①②③④'[j]}</span><b>${x.L.map(i=>i+1).join(' ')}</b><em>${SC_SYM[x.r]}</em><b>${x.R.map(i=>i+1).join(' ')}</b></div>`).join('');
      const b=a=>ctx.bar.querySelector(`[data-a="${a}"]`);
      if(mode==='ans'){b('no').disabled=lock;b('ok').disabled=lock||picks.length!==p.f;b('ok').textContent=picks.length<p.f?(p.f===2?`칩 2개를 고르세요 ${picks.length}/2`:'칩을 고르세요'):`${scNums(picks)}이 가짜`}
      else{b('hint').disabled=lock||!hints;b('hint').textContent=hints?'힌트 1':'힌트 끝';b('ans').disabled=lock;
        b('go').disabled=lock||!k||!L.length||L.length!==R.length}};
    const barW=()=>{mode='weigh';picks=[];ctx.bar.innerHTML='<button class="btn ghost" data-a="hint">힌트 1</button><button class="btn ghost" data-a="ans">답하기</button><button class="btn" data-a="go">저울 달기</button>';
      const b=a=>ctx.bar.querySelector(`[data-a="${a}"]`);b('hint').onclick=useHint;b('ans').onclick=toAns;b('go').onclick=weigh;draw()};
    const barA=()=>{mode='ans';picks=[];ctx.bar.innerHTML='<button class="btn ghost" data-a="no">취소</button><button class="btn" data-a="ok">칩을 고르세요</button>';
      const b=a=>ctx.bar.querySelector(`[data-a="${a}"]`);b('no').onclick=barW;b('ok').onclick=answer;draw()};
    // 답 고르기: 가짜 수만큼 고르고, 더 누르면 가장 먼저 고른 칩이 빠진다. 고른 칩을 다시 누르면 취소
    const tap=i=>{if(lock)return;if(mode==='ans'){const p=P();picks=picks.includes(i)?picks.filter(j=>j!==i):[...picks,i].slice(-p.f);draw();return}pos[i]=((pos[i]||0)+1)%3;draw()};
    const weigh=()=>{const p=P(),L=side(1),R=side(2);if(lock)return;
      if(!L.length||L.length!==R.length){ctx.say(null,'양쪽에 같은 수의 칩을 올리십시오.');return}
      const r=scWeigh(p,L,R);if(r==null)return;last=p.log[p.log.length-1];pos=[];draw();
      const k=p.w-p.log.length;ctx.say(null,`${SC_RES[r]}.${k?` 저울은 ${k}번 남았습니다.`:' 저울을 다 썼습니다. 답하기를 누르십시오.'}`)};
    const toAns=()=>{if(lock)return;pos=[];barA();ctx.say(null,P().f===2?'가짜라고 생각하는 칩 2개를 누르고, 아래 단추로 정하십시오.':'가짜라고 생각하는 칩을 누르고, 아래 단추로 정하십시오.')};
    const useHint=()=>{if(lock||!hints)return;hints=0;showC=true;draw();
      const c=scCands(P()).length;ctx.say(null,`힌트입니다. 아직 가짜일 수 있는 칩은 ${c}개입니다. 흐린 칩은 진짜입니다.`)};
    // 단계 시작: 조건 카드(그동안 시계는 멈춤) → 딜러가 조건을 읽음
    const stageOpen=async()=>{const p=P();hold=true;ctx.card(scCard(p,S.k));await ctx.wait(1900);hold=false;if(over)return;lock=false;tick();barW();ctx.say(null,scSay(p,S.k))};
    const answer=async()=>{const p=P();if(lock||picks.length!==p.f)return;lock=true;draw();
      if(!scCheck(p,picks)){S.miss++;over=true;ctx.say(null,`아닙니다. 가짜는 ${scNums(p.fakes)}이었습니다.`);fin(false);return}
      chips.classList.add('scale-clear');
      ctx.flash(S.k+1<N?'정답':'성공','good',S.k+1<N?`${scNums(picks)}이 가짜 · 다음은 조건이 바뀝니다`:`${mmss(left)} 남기고 풀었습니다`);
      ctx.say(null,`정답입니다. ${scNums(picks)}이 가짜입니다.`);
      if(S.k+1>=N)hold=true; // 마지막 정답이면 축하 중에 시계가 0이 돼 실패로 바뀌지 않게 먼저 멈춤(12-18 점검 4번)
      await ctx.wait(1700);chips.classList.remove('scale-clear');S.k++;
      if(S.k<N){pos=[];last=null;showC=false;barW();await stageOpen()}else{over=true;fin(true)}};
    chips.onclick=e=>{const t=e.target.closest('button[data-i]');if(t)tap(+t.dataset.i)};
    barW();tick();
    const ok=await new Promise(res=>{fin=res;
      (async()=>{while(!over){await ctx.clock(1000);if(over)return;if(hold)continue;left--;tick();
        if(left===10){chips.classList.add('scale-hot');ctx.say(null,'10초 남았습니다.')}
        if(left<=0){over=true;lock=true;draw();res(false)}}})();
      (async()=>{await stageOpen();
        if(ctx.auto){ // 자동 시험: 1단계는 수가 다른 저울을 먼저 눌러 본 뒤 최선 수로, 2단계는 힌트를 쓰고 최선 수로 푼다
          const step=()=>ctx.wait(250);
          await step();tap(0);tap(1);tap(1);tap(2);await step();weigh();await step();tap(0);tap(0);tap(1);tap(2);tap(2); // 왼쪽은 두 번, 오른쪽은 한 번 더 누르면 내려옴
          for(let k=0;k<N&&!over;k++){while(lock&&!over)await ctx.wait(200);if(over)break;
            if(S.k===1){await step();useHint()}
            for(let b;(b=scBest(P(),ctx.R));){for(const i of b.L){await step();tap(i)}for(const i of b.R){await step();tap(i);tap(i)}await step();weigh()}
            await step();toAns();const p=P();for(const i of p.f===2?scPairs(p)[0]:[scCands(p)[0].i]){await step();tap(i)}await step();await answer()}}
      })();
    });
    ctx.bar.innerHTML='';chips.classList.remove('scale-hot');
    const why=S.miss?'답이 틀렸습니다':'시간이 다 됐습니다';
    if(!ok)ctx.flash('실패','bad',why);
    if(ok)ctx.say(null,'두 단계를 모두 풀었습니다. 재도전 성공입니다.');else if(!S.miss)ctx.say(null,why+'.');
    await ctx.wait(1300);
    ctx.done({order:['me'],solved:ok,score:{me:ok?Math.max(0,left):0},unit:'초',
      mine:[['푼 단계',`${Math.min(S.k,N)}/${N}`],['남은 시간',`${ok?Math.max(0,left):0}초`],['쓴 저울',`${S.st.reduce((a,p)=>a+p.log.length,0)}번`],['힌트',hints?'안 씀':'1회']],review:scReview(S),
      note:ok?'':S.k?`${Math.min(S.k,N)}단계까지 풀었습니다. 다음엔 풀 수 있습니다.`:why+'. 다음엔 풀 수 있습니다.'});
  }
});
})();
