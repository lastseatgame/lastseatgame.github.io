(()=>{
// CORE START — 선 잇기 대결 규칙(화면과 상관없음, sim/linkduel.test.js가 이 구간을 읽는다)
// 12-07 규칙 손질(시험으로 확인): 처음 안대로 '아무 숫자나 열거나 닫기'면 홀수 번째 수를 두는 후공은 늘 '열린 숫자의 짝을 증명 자리에 놓는' 안전한 수가 있어
// 10번째 말까지 놓고 95~100% 이겼다(강한 봇끼리). 그래서 역할을 나눴다: 선공=닫는 쪽(1을 열고, 그 뒤로는 먼저 열린 숫자의 짝만 놓아 자리를 조인다),
// 후공=여는 쪽(2·3·4·5를 차례로 열고 마지막에 5의 짝을 놓는다). 여는 수만 막힐 수 있어서, 막힌 칸이 2~4개면 넉넉해 후공이 늘 이겼고 12~14개에서 반반이 됐다(강한 봇끼리 600판 49%)
const LD_N=6,LD_K=5,LD_WIN=2,LD_T=60; // 6×6 판, 숫자 1~5 두 개씩, 2판 먼저 이기면 승, 사람 증명 60초
const LD_SEQ=[[0,1],[1,2],[0,1],[1,3],[0,2],[1,4],[0,3],[1,5],[0,4],[1,5]]; // [놓는 쪽(0 선공·1 후공), 숫자]
const LD_BLK=[12,14]; // 막힌 칸 수(2~4면 여는 자리가 늘 남아 후공 100%)
const ldNbs={};
const ldNb=n=>ldNbs[n]||(ldNbs[n]=Array.from({length:n*n},(x,c)=>{const r=[],i=c%n;if(c>=n)r.push(c-n);if(i>0)r.push(c-1);if(i<n-1)r.push(c+1);if(c<n*n-n)r.push(c+n);return r}));
const ldMd=(n,a,b)=>Math.abs(a%n-b%n)+Math.abs((a/n|0)-(b/n|0));
// 판: -1 막힌 칸, 0 빈 칸, k 숫자 말. 막힌 칸은 무작위(대칭 아님), 빈 칸은 한 덩어리
function ldBoard(R,n=LD_N){
  for(;;){const N=n*n,b=new Int8Array(N),k=LD_BLK[0]+Math.floor(R()*(LD_BLK[1]-LD_BLK[0]+1));
    for(let i=0;i<k;){const c=Math.floor(R()*N);if(!b[c]){b[c]=-1;i++}}
    const NB=ldNb(n),seen=new Uint8Array(N),st=[b.indexOf(0)];seen[st[0]]=1;let m=1;
    while(st.length){const x=st.pop();for(const y of NB[x])if(!b[y]&&!seen[y]){seen[y]=1;m++;st.push(y)}}
    if(m===N-k)return b}
}
// 판 상태: first=선공(0·1), cnt=놓인 말 수, pos[k]=k가 놓인 칸들
function ldNew(R,first=0,n=LD_N){return{n,b:ldBoard(R,n),pos:Array.from({length:LD_K+1},()=>[]),cnt:0,first}}
// 이번에 놓을 말: who=놓을 사람(0·1), role=0 선공·1 후공, k=숫자, open=첫 말인가
function ldStep(S){const q=LD_SEQ[S.cnt];if(!q)return null;return{who:q[0]?1-S.first:S.first,role:q[0],k:q[1],open:!S.pos[q[1]].length}}
const ldFull=S=>S.cnt>=LD_SEQ.length;
function ldLegal(S,c){const n=S.n,st=ldStep(S);
  if(!st||!Number.isInteger(c)||c<0||c>=n*n||S.b[c]!==0)return false;
  return st.open||!ldNb(n)[S.pos[st.k][0]].includes(c)} // 같은 숫자 두 말은 바로 옆 금지
function ldMoves(S){const N=S.n*S.n,ms=[];for(let c=0;c<N;c++)if(ldLegal(S,c))ms.push(c);return ms}
function ldPlace(S,c){if(!ldLegal(S,c))throw new Error('놓을 수 없는 자리 '+c);const k=ldStep(S).k,b=S.b.slice();b[c]=k;
  return{n:S.n,b,pos:S.pos.map((p,i)=>i===k?[...p,c]:p),cnt:S.cnt+1,first:S.first}}
// 판정기: 모든 쌍을 서로 겹치지 않는 길로 이을 수 있나. 짝 없는 숫자는 '말-빈칸-빈칸'(셋째 칸이 짝 자리, 바로 옆이 아님)으로 충분하다
// 같은 판이면 길은 늘 '자기와 닿지 않는 길'로 줄일 수 있어서 그런 길만 찾는다. 돌려줌 {ok:true,paths:{k:[칸…]}} · {ok:false} · {ok:null}(cap 넘음)
function ldSolve(S,cap=60000){
  const n=S.n,N=n*n,NB=ldNb(n),occ=new Uint8Array(N),onP=new Uint8Array(N),comp=new Int16Array(N),q=new Int16Array(N),size=[];
  for(let c=0;c<N;c++)if(S.b[c])occ[c]=1;
  const items=[];
  for(let k=1;k<S.pos.length;k++){const p=S.pos[k];if(p.length===2)items.push({k,a:p[0],b:p[1],d:ldMd(n,p[0],p[1])});else if(p.length===1)items.push({k,s:1,a:p[0],d:99})}
  items.sort((x,y)=>x.d-y.d); // 가까운 쌍부터, 짝 없는 숫자는 끝에
  const label=()=>{comp.fill(-1);size.length=0;for(let c=0;c<N;c++)if(!occ[c]&&comp[c]<0){let h=0,t=0;q[t++]=c;comp[c]=size.length;while(h<t){const x=q[h++];for(const y of NB[x])if(!occ[y]&&comp[y]<0){comp[y]=size.length;q[t++]=y}}size.push(t)}};
  const link=(a,b)=>{if(NB[a].includes(b))return true;for(const x of NB[a])if(!occ[x]){const g=comp[x];for(const y of NB[b])if(!occ[y]&&comp[y]===g)return true}return false};
  const stub=p=>NB[p].some(x=>!occ[x]&&size[comp[x]]>=2);
  const rest=(i,h,t)=>{label();if(h>=0&&!link(h,t))return false;for(let j=i;j<items.length;j++){const it=items[j];if(it.s?!stub(it.a):!link(it.a,it.b))return false}return true};
  let nodes=0;const STOP={},paths={};
  const rec=i=>{
    if(i===items.length)return true;
    const it=items[i];
    if(it.s){for(const x of NB[it.a])if(!occ[x]){occ[x]=1;
        for(const y of NB[x])if(!occ[y]){if(++nodes>cap)throw STOP;occ[y]=1;
          if(rest(i+1,-1,-1)&&rec(i+1)){paths[it.k]=[it.a,x,y];return true}occ[y]=0}
        occ[x]=0}
      return false}
    onP[it.a]=i+1;const pth=[it.a],r=ext(i,it,pth);onP[it.a]=0;return r};
  const ext=(i,it,pth)=>{
    if(++nodes>cap)throw STOP;
    const h=pth[pth.length-1],t=it.b;
    if(NB[h].includes(t)){if(rest(i+1,-1,-1)&&rec(i+1)){paths[it.k]=[...pth,t];return true}return false} // 끝이 바로 옆이면 닫기만
    const cs=[];
    for(const x of NB[h])if(!occ[x]){let ch=false;for(const y of NB[x])if(y!==h&&onP[y]===i+1){ch=true;break}if(!ch)cs.push(x)}
    cs.sort((x,y)=>ldMd(n,x,t)-ldMd(n,y,t));
    for(const x of cs){occ[x]=1;onP[x]=i+1;pth.push(x);
      if(rest(i+1,x,t)&&ext(i,it,pth))return true;
      pth.pop();onP[x]=0;occ[x]=0}
    return false};
  try{label();if(!rest(0,-1,-1))return{ok:false,nodes};return rec(0)?{ok:true,paths,nodes}:{ok:false,nodes}}
  catch(e){if(e!==STOP)throw e;return{ok:null,nodes}}
}
// 판정 결과 기억(같은 상태를 여러 번 묻는다)
const ldMemo=new WeakMap();
function ldJudge(S,cap=60000){const m=ldMemo.get(S);if(m&&(m.ok!==null||m.cap>=cap))return m;const r=ldSolve(S,cap);r.cap=cap;ldMemo.set(S,r);return r}
// 빠른 판정: 놓기 전 판의 길 sol과 새 말이 안 부딪히면 새로 찾지 않고 바로 '이어짐'을 보인다
function ldQuick(S2,k,c,sol){
  const n=S2.n,NB=ldNb(n),used=new Uint8Array(n*n);
  for(const j in sol)if(+j!==k)for(const x of sol[j])used[x]=1;
  if(used[c])return null;
  const p=S2.pos[k],ok=x=>S2.b[x]===0&&!used[x];
  if(p.length===1){for(const x of NB[c])if(ok(x))for(const y of NB[x])if(ok(y))return{...sol,[k]:[c,x,y]};return null}
  const prev=new Int16Array(n*n).fill(-2),qq=[p[0]];prev[p[0]]=-1;
  for(let h=0;h<qq.length&&prev[c]===-2;h++)for(const d of NB[qq[h]])if(prev[d]===-2&&(d===c||ok(d))){prev[d]=qq[h];qq.push(d)}
  if(prev[c]===-2)return null;const path=[];for(let x=c;x!==-1;x=prev[x])path.push(x);
  return{...sol,[k]:path.reverse()}}
// c에 놓은 뒤에도 이을 수 있나: {S2, ok:true/false/null(모름)}. 찾은 길은 기억해 다음 판정에 쓴다
function ldSafe(S,c,cap=4000){
  const k=ldStep(S).k,S2=ldPlace(S,c),J=ldJudge(S);
  if(J.ok){const p=ldQuick(S2,k,c,J.paths);if(p){ldMemo.set(S2,{ok:true,paths:p,cap:1e9});return{S2,ok:true}}}
  return{S2,ok:ldJudge(S2,cap).ok}}
// 새 숫자를 열 자리(이번 차례가 첫 말일 때 기준): 지금 길과 안 부딪히고 '말-빈칸-빈칸'이 남는 칸 수(빠른 어림, 아래쪽 값)
function ldRoomQ(S){const J=ldJudge(S);if(!J.ok)return 0;const n=S.n,N=n*n,NB=ldNb(n),used=new Uint8Array(N);
  for(const j in J.paths)for(const x of J.paths[j])used[x]=1;const ok=x=>S.b[x]===0&&!used[x];let r=0;
  for(let c=0;c<N;c++)if(ok(c)&&NB[c].some(x=>ok(x)&&NB[x].some(y=>y!==c&&ok(y))))r++;
  return r}
// 정확한 '여는 자리' 수(lim개 찾으면 멈춤). 이번 차례가 첫 말일 때만
function ldRoom(S,lim=99){let r=0;for(const c of ldMoves(S)){if(ldSafe(S,c,20000).ok!==false&&++r>=lim)break}return r}
// 봇 실력. err: 판정 없이 아무 데나 둘 확률, miss: 막힌 판을 못 알아챌 확률, cry: 이어지는 판에 '막혔다'를 외칠 확률(빈칸이 적을 때),
// d: 몇 수 앞까지 읽나(다음 '여는 수'까지), w: 수마다 읽는 후보 수, noise: 비슷한 수 섞기
const LD_LV={
  s:{err:.03,miss:.06,cry:0,d:3,w:4,noise:.06}, // 12-07 4수 앞이면 생각하는 사람이 경기 10%만 이김(기준 20~35%)
  m:{err:.07,miss:.18,cry:.03,d:2,w:4,noise:.08},
  w:{err:.04,miss:.25,cry:.05,d:2,w:3,noise:.14}, // 12-07 1수 앞·실수 14%면 생각하는 사람에게 경기 83% 짐(기준 75% 이하)
  h:{err:.05,miss:.12,cry:0,d:2,w:4,noise:.06}, // 시험의 '생각하는 사람' 잣대(봇 단계를 바꿔도 그대로)
};
const ldLevel=t=>({calc:'s',fox:'s',safe:'w',coward:'w'})[t]||'m';
// 짝을 멀리(벽) 놓는 버릇: 욕심·여우는 멀리, 겁쟁이·짠돌이는 가까이
const LD_FAR={greedy:.8,calc:.5,fox:.7,bluff:.6,loyal:.4,safe:.2,coward:.1};
// 마지막 말을 놓는 쪽(0 선공·1 후공), 이번 수 뒤에 '여는 수'(3번째 수부터)가 남았나
const ldLastRole=()=>LD_SEQ[LD_SEQ.length-1][0];
const ldOpensLeft=S=>{const seen=new Set();for(let i=0;i<S.cnt;i++)seen.add(LD_SEQ[i][1]);for(let i=S.cnt;i<LD_SEQ.length;i++){const k=LD_SEQ[i][1];if(!seen.has(k)&&i>=3)return true;seen.add(k)}return false};
// 선공 쪽에서 본 판세 0~1: 빈 자리가 넉넉하면 마지막에 놓는 쪽이 편하고, 좁으면 몰아가는 쪽이 편하다
const ldH=S=>{const s=Math.min(1,ldRoomQ(S)/14);return .25+.5*(ldLastRole()===0?s:1-s)};
// 읽기: 선공 쪽 값(1=선공 이김). 놓은 쪽 말이 막히면 상대가 외친다고 본다
function ldVal(S,d,L,R){
  const lw=ldLastRole()===0?1:0;
  if(ldFull(S)||!ldOpensLeft(S)&&!(ldStep(S).open&&S.cnt>=3))return lw; // 남은 수가 모두 짝이면 마지막에 놓는 쪽이 이긴다(짝은 늘 이을 자리가 있다)
  const st=ldStep(S),mine=st.role===0;
  if(st.open&&S.cnt>=3){if(!ldRoom(S,1))return mine?0:1;if(!ldOpensLeft({...S,cnt:S.cnt+1}))return lw}
  if(d<=0)return ldH(S);
  const kids=[];for(const c of ldMoves(S)){const r=ldSafe(S,c,3000);if(r.ok!==false)kids.push({c,S2:r.S2,h:ldH(r.S2)+(R()-.5)*L.noise})}
  if(!kids.length)return mine?0:1;
  kids.sort((a,b)=>mine?b.h-a.h:a.h-b.h);
  let best=mine?-1:2;for(const x of kids.slice(0,L.w)){const v=ldVal(x.S2,d-1,L,R);if(mine?v>best:v<best)best=v;if(mine?best>=1:best<=0)break}
  return best}
// 봇 한 수: 놓은 뒤에도 이어지는 칸 중 읽기 값이 가장 좋은 칸(비슷하면 무작위·성격대로 짝 거리)
function ldBot(S,lv,R,type){
  const L=LD_LV[lv]||LD_LV.m,ms=ldMoves(S),st=ldStep(S),mine=st.role===0,n=S.n;
  if(R()<L.err)return ms[Math.floor(R()*ms.length)];
  ldJudge(S);
  const far=type in LD_FAR?LD_FAR[type]:.5,kids=[];
  for(const c of ms){const r=ldSafe(S,c);if(r.ok)kids.push({c,S2:r.S2})}
  if(!kids.length)return ms[Math.floor(R()*ms.length)]; // 어디에 둬도 막힌다: 상대가 못 알아채길 바랄 뿐
  for(const x of kids){const h=ldH(x.S2);x.h=mine?h:1-h;
    if(!st.open)x.h+=(far-.5)*.02*ldMd(n,S.pos[st.k][0],x.c);x.h+=(R()-.5)*L.noise}
  kids.sort((a,b)=>b.h-a.h);
  for(const x of kids.slice(0,L.w+2)){const v=ldVal(x.S2,L.d-1,L,R);x.v=(mine?v:1-v)+(R()-.5)*L.noise}
  const top=kids.slice(0,L.w+2).sort((a,b)=>b.v-a.v);
  return top[0].c}
// 상대가 놓은 직후 '막혔다!'를 외칠까
function ldCall(S,lv,R){const L=LD_LV[lv]||LD_LV.m,J=ldJudge(S,60000);
  if(J.ok===false)return R()>=L.miss;
  if(J.ok&&L.cry&&R()<L.cry)return S.b.reduce((a,v)=>a+(v===0),0)<14;
  return false}
// 증명: 이을 수 있으면 길, 아니면 null
function ldProve(S){const J=ldJudge(S,400000);return J.ok?J.paths:null}
// 온라인으로 길 주고받기: 숫자 1~5마다 칸 번호를 36진수 한 글자씩 이은 글자(없으면 '') ↔ {숫자:[칸…]}
const ldEnc=p=>Array.from({length:LD_K},(x,i)=>(p&&p[i+1]||[]).map(c=>c.toString(36)).join(''));
const ldDec=a=>{const p={};a.forEach((t,i)=>{if(t)p[i+1]=[...t].map(ch=>parseInt(ch,36))});return p};
// 사람이 그린 길 검사: 모든 놓인 숫자가 이어졌나(짝 없는 숫자는 바로 옆이 아닌 빈 칸에서 끝남), 길끼리 안 겹치고 막힌 칸·다른 말 칸을 안 지나감
function ldCheck(S,paths){const n=S.n,NB=ldNb(n),seen=new Set();
  for(let k=1;k<S.pos.length;k++){const P=S.pos[k];if(!P.length)continue;const p=paths&&paths[k];
    if(!Array.isArray(p)||p.length<3)return false;
    const s=p[0],e=p[p.length-1];
    if(P.length===2){if(!((s===P[0]&&e===P[1])||(s===P[1]&&e===P[0])))return false}
    else if(s!==P[0]||S.b[e]!==0||NB[s].includes(e))return false;
    for(let i=0;i<p.length;i++){const c=p[i];if(!Number.isInteger(c)||c<0||c>=n*n||seen.has(c))return false;seen.add(c);
      if(i&&!NB[p[i-1]].includes(c))return false;
      if(i>0&&i<p.length-1&&S.b[c]!==0)return false}}
  return true}
// 한 판: ag[0]·ag[1] = {move(S,R)→칸, call(S,R)→bool}. 돌려줌 {w:이긴 쪽, why:'full'|'call-ok'|'call-fail', S}
function ldRound(R,ag,first,n=LD_N){
  let S=ldNew(R,first,n);
  while(!ldFull(S)){
    const me=ldStep(S).who,c=ag[me].move(S,R);
    S=ldPlace(S,c);
    if(ag[1-me].call(S,R))return ldProve(S)?{w:me,why:'call-fail',S}:{w:1-me,why:'call-ok',S};
  }
  return{w:ldLastRole()?1-first:first,why:'full',S}}
// 한 경기: 2판 먼저. 첫 판 선공은 무작위, 그 뒤는 진 사람이 선공
function ldMatch(R,ag){const w=[0,0],log=[];let first=R()<.5?0:1;
  while(w[0]<LD_WIN&&w[1]<LD_WIN){const r=ldRound(R,ag,first);w[r.w]++;log.push({first,w:r.w,why:r.why});first=1-r.w}
  return{w:w[0]>w[1]?0:1,score:w,log}}
const ldAgent=(lv,type)=>({move:(S,R)=>ldBot(S,lv,R,type),call:(S,R)=>ldCall(S,lv,R)});
const EXPORT={ldLastRole,ldOpensLeft,LD_N,LD_K,LD_WIN,LD_T,LD_SEQ,LD_BLK,LD_LV,LD_FAR,ldNb,ldMd,ldBoard,ldNew,ldStep,ldFull,ldLegal,ldMoves,ldPlace,ldSolve,ldJudge,ldQuick,ldSafe,ldRoomQ,ldRoom,ldH,ldVal,ldLevel,ldBot,ldCall,ldProve,ldCheck,ldRound,ldMatch,ldAgent};
// CORE END

const LD_COL=['#e0574d','#5587dc','#5bbf8a','#e8b93c','#b59bf6'];
// 대사: 0 시작, 1 봇이 1점, 2 봇이 실점, 3 '막혔다!' 외침, 4 증명할 때
const LD_TALK={
  greedy:['판은 전부 내 거야.','봤지? 내 점수야!','이건 계산 밖이었어.','막혔어! 증명해 봐!','봐, 다 이어지잖아.'],
  safe:['천천히, 확실하게요.','휴, 다행이에요.','아이고, 놓쳤네요.','저… 막힌 것 같아요.','이어지네요, 휴.'],
  calc:['길은 이미 다 보입니다.','예상대로입니다.','흥미로운 수군요.','이 판은 막혔습니다.','증명은 간단합니다.'],
  bluff:['눈 감고도 잇지.','이게 실력이야!','…일부러 준 거야.','막혔지? 다 알아!','거봐, 이어지지?'],
  loyal:['정정당당하게 두겠습니다.','한 판 얻었습니다.','좋은 수네요. 인정합니다.','막힌 것 같습니다.','이렇게 이어집니다.'],
  fox:['네 길, 다 보여.','걸려들었네.','흠, 이번만 봐준다.','막혔어. 증명해 봐.','이 길이 안 보였어?'],
  coward:['저, 저 잘 못해요…','어? 됐다!','으앗, 안 돼…','마, 막힌 거 맞죠?','이, 이어졌어요!'],
};
const ldXY=(n,c)=>[c%n+.5,(c-c%n)/n+.5];
const ldDisc=(n,c,k,o='')=>{const[x,y]=ldXY(n,c);return`<circle cx="${x}" cy="${y}" r=".34" fill="${LD_COL[k-1]}"${o}/><text x="${x}" y="${y+.14}" font-size=".4" font-weight="900" text-anchor="middle" fill="#15110a">${k}</text>`};
// 판 그림(게임·소개 함께): 막힌 칸, 길(paths), 놓을 수 있는 칸 점(can), 고른 칸(sel·k), 방금 놓은 말(last), 짝을 강조할 숫자(hi)
function ldSvg(S,o={}){
  const n=S.n,NB=ldNb(n),P=o.paths||{};let s=`<svg viewBox="0 0 ${n} ${n}" aria-hidden="true">`;
  for(let c=0;c<n*n;c++){const x=c%n,y=(c-x)/n;
    s+=S.b[c]<0?`<rect x="${x+.03}" y="${y+.03}" width=".94" height=".94" rx=".1" fill="#050506" stroke="#2a2519" stroke-width=".03"/><path d="M${x+.25} ${y+.75}L${x+.75} ${y+.25}M${x+.25} ${y+.25}L${x+.75} ${y+.75}" stroke="#2f2a1f" stroke-width=".06" stroke-linecap="round"/>`
      :`<rect x="${x+.03}" y="${y+.03}" width=".94" height=".94" rx=".1" fill="#20202a"/>`} // 막힌 칸은 검은 벽(길 칠한 칸과 헷갈리지 않게)
  for(const k in P)for(const c of P[k]){const[x,y]=ldXY(n,c);s+=`<rect x="${x-.45}" y="${y-.45}" width=".9" height=".9" rx=".12" fill="${LD_COL[k-1]}" opacity=".2"/>`}
  for(const k in P)if(P[k].length>1)s+=`<polyline points="${P[k].map(c=>ldXY(n,c).join(',')).join(' ')}" fill="none" stroke="${LD_COL[k-1]}" stroke-width=".26" stroke-linecap="round" stroke-linejoin="round"/>`;
  for(const k in P){const p=P[k],e=p[p.length-1]; // 짝 없는 숫자: 길 끝이 짝을 그려 넣는 자리
    if(S.pos[k]&&S.pos[k].length===1&&p.length>=3&&S.b[e]===0&&!NB[p[0]].includes(e))s+=ldDisc(n,e,+k,` fill-opacity=".35" stroke="${LD_COL[k-1]}" stroke-width=".06" stroke-dasharray=".12 .08"`)}
  if(o.can)for(const c of o.can){const[x,y]=ldXY(n,c);s+=`<circle cx="${x}" cy="${y}" r=".08" fill="#ecd29a" opacity=".5"/>`}
  for(let c=0;c<n*n;c++)if(S.b[c]>0){const[x,y]=ldXY(n,c),k=S.b[c];
    if(c===o.last)s+=`<circle cx="${x}" cy="${y}" r=".45" fill="none" stroke="#ecd29a" stroke-width=".05"/>`;
    if(o.hi===k)s+=`<circle cx="${x}" cy="${y}" r=".45" fill="none" stroke="${LD_COL[k-1]}" stroke-width=".06" stroke-dasharray=".1 .07"/>`;
    s+=ldDisc(n,c,k)}
  if(o.sel>=0&&o.k)s+=ldDisc(n,o.sel,o.k,' fill-opacity=".6" stroke="#ecd29a" stroke-width=".06"');
  return s+'</svg>'}
const ldChip=(k,open)=>`<span class="linkduel-chip${open?' linkduel-open':''}" style="--k:${LD_COL[k-1]}">${k}</span>`;
// 소개 그림용 판(시뮬에서 고른 실제 판)
const LD_D=(b,pos)=>({n:6,b:Int8Array.from(b),pos,cnt:pos.reduce((a,p)=>a+p.length,0),first:0});
const LD_DB=[0,-1,0,-1,4,0,1,0,0,-1,-1,0,0,0,0,-1,0,0,-1,-1,1,2,-1,3,-1,0,2,0,0,0,-1,-1,-1,3,0,-1];
const LD_D3=LD_D(LD_DB.map((v,c)=>[4,21,23,33].includes(c)?0:v),[[],[20,6],[26],[],[],[]]);
const LD_D7=LD_D(LD_DB,[[],[20,6],[26,21],[33,23],[4],[]]);
const LD_DX=LD_D([-1,-1,-1,0,-1,0,-1,3,-1,0,1,0,-1,0,0,3,-1,0,-1,4,5,0,-1,0,0,0,0,2,1,0,2,0,-1,-1,-1,-1],[[],[10,28],[30,27],[15,7],[19],[20]]);
const LD_ORDER=`<div class="linkduel-ord"><span style="grid-row:1">선공</span><span style="grid-row:2">후공</span>${LD_SEQ.map(([r,k],i)=>`<div style="grid-row:${r+1};grid-column:${i+2}">${ldChip(k,LD_SEQ.findIndex(q=>q[1]===k)===i)}</div>`).join('')}</div>`;

LS.register({
  id:'linkduel',title:'선 잇기 대결',cat:'final',players:2,range:[2,2],
  desc:'숫자 말을 번갈아 놓으며 상대가 길을 못 잇게 몰아가는 1:1 보드.',
  sim(R,players){const ag=players.map(p=>ldAgent(p.type?ldLevel(p.type):'h',p.type||'calc')),r=ldMatch(R,ag),w=players[r.w],l=players[1-r.w];
    return{order:[w.id,l.id],score:{[w.id]:r.score[r.w],[l.id]:r.score[1-r.w]}}},
  goal:"상대를 막히게 몰아 2판 먼저 이기기",
  core:["정해진 숫자 말을 번갈아 놓아요. 같은 숫자는 바로 옆 금지.","못 잇는 판이면 '막혔다!'. 놓은 쪽이 60초 안에 증명해요.","외침 없이 10개가 다 놓이면 마지막에 놓은 쪽이 1점."],
  ref:`<h4>놓는 순서</h4><table>${['선공','후공'].map((t,r)=>`<tr><th>${t}</th><td>${LD_SEQ.filter(q=>q[0]===r).map(q=>q[1]).join(' → ')}</td></tr>`).join('')}</table>
<p class="mu">선공·후공이 번갈아 하나씩. 같은 숫자 두 말은 바로 옆(가로·세로)에 못 둬요.</p>
<h4>잇기</h4><p>1 □ □ 1 → 1 ━ ━ 1</p><ul><li>같은 숫자끼리 가로·세로 길로 이어요. 길끼리 겹치거나 막힌 칸·다른 말을 지날 수 없어요.</li><li>빈칸은 남아도 돼요. 짝이 없는 숫자는 빈칸에 짝을 그려 넣고 이어요.</li></ul>
<h4>점수</h4><table><tr><td>'막혔다!' → ${LD_T}초 안에 증명</td><td>놓은 사람 1점</td></tr><tr><td>증명 못 함</td><td>외친 사람 1점</td></tr><tr><td>외침 없이 10개 다 놓임</td><td>마지막에 놓은 사람(후공) 1점</td></tr></table>
<p class="mu">${LD_WIN}판 먼저 이기면 승리. 다음 판은 진 사람이 선공이에요.</p>`,
  rules:`<ol><li>막힌 칸이 ${LD_BLK[0]}~${LD_BLK[1]}개 있는 6×6 판에 숫자 말 1~5를 두 개씩, 모두 10개를 <b>번갈아 하나씩</b> 놓아요.</li>
<li>놓을 말은 정해져 있어요. <b>선공</b>은 1을 연 뒤 먼저 열린 숫자의 짝을, <b>후공</b>은 2·3·4·5를 차례로 열고 마지막에 5의 짝을 놓아요. 같은 숫자 두 말은 <b>바로 옆(가로·세로)</b>에 둘 수 없어요.</li>
<li>말을 놓는 것은 '모든 숫자를 아직 이을 수 있다'는 뜻이에요. 같은 숫자끼리 가로·세로 길로 잇고, 길끼리 겹치거나 막힌 칸·다른 말을 지날 수 없어요. 빈칸은 남아도 돼요. 짝이 없는 숫자는 빈칸에 짝을 그려 넣고 그것까지 이어요.</li>
<li>상대가 말을 놓은 직후 <b>'막혔다!'</b>를 외칠 수 있어요. 놓은 사람이 <b>${LD_T}초</b> 안에 길을 그려 증명하면 놓은 사람이, 못 하면 외친 사람이 1점이에요.</li>
<li>외침 없이 10개가 다 놓이면 <b>마지막 말을 놓은 사람</b>(후공)이 1점이에요.</li>
<li>점수가 나면 새 판이에요. <b>2판 먼저</b> 이기면 승리. 첫 판 선공은 무작위, 그다음은 진 사람이 선공이에요.</li></ol>`,
  intro:{kick:'FINAL 07',slides:[
    {art:`<div class="tcard"><div class="kick">FINAL 07</div><div class="tt serif">선 잇기 대결</div><div class="ts">FINAL · 1:1 BOARD</div><div class="ln2"></div></div>`,
     line:'결승 보드, 선 잇기 대결을 소개하겠습니다.'},
    {art:`<div class="linkduel-demo">${ldSvg(LD_D3,{hi:2})}</div>`,
     line:'막힌 칸이 있는 6×6 판에, 숫자 말 1~5를 두 개씩 번갈아 하나씩 놓습니다.',memo:'같은 숫자 두 말은 바로 옆 칸에 둘 수 없습니다.'},
    {art:LD_ORDER,
     line:'놓을 말은 정해져 있습니다. 선공은 짝을 놓아 자리를 조이고, 후공은 새 숫자를 엽니다.',memo:'빈 동그라미는 새로 여는 말입니다. 후공은 마지막에 5의 짝을 놓습니다.'},
    {art:`<div class="linkduel-demo">${ldSvg(LD_D7,{paths:(ldSolve(LD_D7).paths)||{}})}</div>`,
     line:'말을 놓는 것은 모든 숫자를 아직 이을 수 있다는 뜻입니다.',memo:'길은 가로·세로로 겹치지 않게. 짝 없는 숫자는 빈칸에 짝을 그려 넣고 잇습니다.'},
    {art:`<div class="linkduel-demo linkduel-x">${ldSvg(LD_DX,{last:20})}<b>막혔다!</b></div>`,
     line:`상대가 놓은 직후 '막혔다!'를 외치면, 놓은 사람이 ${LD_T}초 안에 길을 그려 증명합니다.`,memo:'증명하면 놓은 사람이, 못 하면 외친 사람이 1점입니다.'},
    {art:`<div class="tlw"><div class="tl"><span>3판 2선승</span>·<span>증명 ${LD_T}초</span></div><div class="tlb">외침 없이 10개가 다 놓이면 마지막에 놓은 후공이 1점</div></div>`,
     line:'그럼, 게임을 시작하겠습니다.',memo:'첫 판 선공은 무작위, 그다음 판은 진 사람이 선공입니다.'},
  ]},
  css:`
.linkduel-wrap{display:flex;flex-direction:column;gap:8px}
.linkduel-info{display:flex;align-items:stretch;gap:6px}
.linkduel-side{flex:1 1 0;min-width:0;display:flex;align-items:center;gap:6px;border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:4px 7px;transition:border-color .2s,box-shadow .2s}
.linkduel-side.linkduel-turn{border-color:var(--gold2);box-shadow:0 0 0 1px rgba(236,210,154,.25),0 0 14px -4px rgba(236,210,154,.5)}
.linkduel-side div{flex:1;min-width:0;line-height:1.2}
.linkduel-side b{display:block;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.linkduel-side small{display:block;font-size:11px;color:var(--mu);white-space:nowrap}
.linkduel-side em{flex:none;font-style:normal;font-size:12px;color:var(--gold);letter-spacing:1px}
.linkduel-dot{flex:none;width:12px;height:12px;border-radius:50%;background:var(--c)}
.linkduel-mid{flex:none;display:grid;place-items:center;font-size:11px;font-weight:800;color:var(--gold2);min-width:32px}
.linkduel-bd{position:relative;width:min(100%,calc(100svh - 360px));min-width:240px;aspect-ratio:1;margin:0 auto;border:1px solid var(--line);border-radius:12px;background:#0e0e13;touch-action:none;overflow:hidden}
.linkduel-svg,.linkduel-svg svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.linkduel-cells{position:absolute;inset:0;display:grid;grid-template-columns:repeat(6,1fr)}
.linkduel-cells button{border:0;background:transparent;padding:0;min-width:0;touch-action:none;-webkit-tap-highlight-color:transparent}
.linkduel-hot{animation:linkduel-hot 1s infinite}
@keyframes linkduel-hot{50%{border-color:var(--red);box-shadow:0 0 0 2px var(--red),0 0 18px rgba(224,87,77,.45)}}
.linkduel-next{display:flex;align-items:center;justify-content:center;gap:6px;font-size:13px;color:var(--gold2);min-height:28px;text-align:center}
.linkduel-next small{font-size:11px;color:var(--mu)}
.linkduel-chip{flex:none;display:inline-grid;place-items:center;width:24px;height:24px;border-radius:50%;background:var(--k);color:#15110a;font-weight:900;font-size:13px}
.linkduel-chip.linkduel-open{background:transparent;color:var(--k);box-shadow:inset 0 0 0 2px var(--k)}
.btn.linkduel-call{color:var(--red);box-shadow:inset 0 0 0 1px var(--red)}
.linkduel-demo{position:relative;width:min(220px,60vw)}.linkduel-demo svg{display:block;width:100%;border:1px solid var(--line);border-radius:10px;background:#0e0e13}
.linkduel-x b{position:absolute;left:68%;top:94%;transform:translate(-50%,-50%) rotate(-8deg);border:3px solid var(--red);color:var(--red);font-size:22px;font-weight:900;padding:2px 10px;border-radius:8px;background:rgba(9,10,14,.8);white-space:nowrap}
.linkduel-ord{display:grid;grid-template-columns:32px repeat(10,22px);grid-template-rows:30px 30px;gap:4px 2px;align-items:center;justify-items:center}
.linkduel-ord>span{grid-column:1;font-size:11px;font-weight:800;color:var(--gold2)}
.linkduel-ord .linkduel-chip{width:20px;height:20px;font-size:11px}
@media (max-height:700px){.linkduel-wrap{gap:6px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    const PL=ctx.players,me=PL.find(p=>p.me)||PL[0],op=PL.find(p=>p!==me),fl=me===PL[0]?0:1,hum=op.type==='human',lv=op.lv||ldLevel(op.type),mlv=ldLevel(me.type),line=k=>(LD_TALK[op.type]||LD_TALK.calc)[k]; // mlv: 관전이면 내 자리 봇 실력(12-18 점검 17번)
    const ga=i=>i?jo(op.name,'이','가'):'당신이',nm=i=>i?op.name:'당신';
    let first=ctx.R()<.5?0:1,bn=0,S=null,view={},lastBy=-1;const score=[0,0],calls=[0,0],hits=[0,0],proofs=[0,0];
    // 온라인: 값은 자리 0 기준(이 기기 화면은 0=나라 fl만큼 바꿔 읽음). 판은 두 기기가 같은 공개 무작위로 만든다
    first=fl^await ctx.act(null,'f',()=>first^fl,{ok:v=>v===0||v===1});
    ctx.body.innerHTML=`<div class="linkduel-wrap"><div class="linkduel-info"></div><div class="linkduel-bd"><div class="linkduel-svg"></div><div class="linkduel-cells">${Array.from({length:LD_N*LD_N},(x,c)=>`<button data-c="${c}" aria-label="${(c/LD_N|0)+1}행 ${c%LD_N+1}열"></button>`).join('')}</div></div><div class="linkduel-next"></div></div>`;
    const wrap=ctx.body.firstChild,info=wrap.querySelector('.linkduel-info'),bd=wrap.querySelector('.linkduel-bd'),sv=wrap.querySelector('.linkduel-svg'),cells=wrap.querySelector('.linkduel-cells'),nx=wrap.querySelector('.linkduel-next');
    wrap.appendChild(ctx.talk);
    // 대사는 앞 줄을 읽을 시간(0.9초 + 글자당 0.04초)을 두고, 봇은 '생각 중…'을 띄운 채 0.7~2초 뒤에 둔다
    let sayT=0;
    const say=async(id,t)=>{const w=sayT-Date.now();if(w>0)await ctx.wait(w);ctx.say(id,t);sayT=Date.now()+900+40*t.length};
    const think=async f=>{const w=ctx.think(op.id);await ctx.wait(30);const m=f();await w;return m};
    const side=i=>{const t=!view.paths&&!ldFull(S)&&ldStep(S).who===i;
      return`<div class="linkduel-side${t?' linkduel-turn':''}"><span class="linkduel-dot" style="--c:${i?op.c:'#ecd29a'}"></span><div><b>${esc(nm(i))}</b><small>${S.first===i?'선공 · 짝 놓기':'후공 · 새 숫자'}</small></div><em>${'●'.repeat(score[i])}${'○'.repeat(LD_WIN-score[i])}</em></div>`};
    const draw=()=>{info.innerHTML=side(0)+`<div class="linkduel-mid">${bn}판</div>`+side(1);sv.innerHTML=ldSvg(S,view);
      if(view.msg!=null){nx.innerHTML=view.msg;return}
      const st=ldStep(S);if(!st){nx.innerHTML='<span>말 10개를 모두 놓았습니다</span>';return}
      nx.innerHTML=`<span>${st.who?esc(op.name):'당신'}</span>${ldChip(st.k,st.open)}<span>${st.open?'새로 열기':`${st.k}의 짝 · 바로 옆 금지`}</span><small>${S.cnt+1}/10</small>`;
      ctx.pill(`${bn}판 · ${score[0]} : ${score[1]}`)};
    const place=(i,c)=>{S=ldPlace(S,c);lastBy=i;view={last:c};draw()};
    // 내 차례: 칸을 고르고(한 번 더 누르거나 '여기에 놓기'), 상대가 방금 놓았으면 '막혔다!'도 고를 수 있다
    const myTurn=canCall=>ctx.input(res=>{
      const st=ldStep(S),ms=ldMoves(S);let sel=-1;
      const fin=v=>{cells.onclick=null;ctx.bar.innerHTML='';ctx.hint('');res(v)};
      const upd=()=>{view={can:sel<0?ms:[],sel,k:st.k,hi:st.open?0:st.k,last:view.last};draw();
        ctx.bar.innerHTML=(canCall?'<button class="btn ghost linkduel-call">막혔다!</button>':'')+`<button class="btn"${sel<0?' disabled':''}>여기에 놓기</button>`;
        const bs=ctx.bar.querySelectorAll('button');if(canCall)bs[0].onclick=()=>fin({call:true});bs[bs.length-1].onclick=()=>{if(sel>=0)fin({c:sel})};
        ctx.hint(sel>=0?'한 번 더 누르면 놓아요.':st.open?'빈칸을 눌러 새 숫자를 놓으세요.':`${st.k}의 짝 자리를 누르세요. 바로 옆은 안 돼요.`)};
      cells.onclick=e=>{const b=e.target.closest('[data-c]');if(!b)return;const c=+b.dataset.c;if(!ms.includes(c))return;if(c===sel)fin({c});else{sel=c;upd()}};
      upd()});
    const lastAsk=()=>ctx.input(res=>{ // 상대가 마지막 말을 놓았을 때
      ctx.bar.innerHTML='<button class="btn ghost linkduel-call">막혔다!</button><button class="btn">이어진다, 인정</button>';
      const[b1,b2]=ctx.bar.querySelectorAll('button');b1.onclick=()=>{ctx.bar.innerHTML='';res(true)};b2.onclick=()=>{ctx.bar.innerHTML='';res(false)};
      ctx.hint('마지막 말이에요. 막혔으면 외치세요.')});
    // 내가 증명: 링크 퍼즐처럼 말을 누른 채 끌어 긋는다. 짝 없는 숫자는 빈칸에서 끝내면 그 칸이 짝 자리
    let pf=null;
    const cellAt=e=>{const r=bd.getBoundingClientRect(),x=Math.floor((e.clientX-r.left)/r.width*LD_N),y=Math.floor((e.clientY-r.top)/r.height*LD_N);return x>=0&&x<LD_N&&y>=0&&y<LD_N?y*LD_N+x:-1};
    bd.addEventListener('pointerdown',e=>{if(!pf)return;const c=cellAt(e);if(c<0)return;e.preventDefault();try{bd.setPointerCapture(e.pointerId)}catch(_){}pf.drag=true;pf.press(c)});
    bd.addEventListener('pointermove',e=>{if(!pf||!pf.drag)return;const c=cellAt(e);if(c>=0)pf.toward(c)});
    const up=()=>{if(pf)pf.drag=false};bd.addEventListener('pointerup',up);bd.addEventListener('pointercancel',up);
    bd.addEventListener('click',e=>{const b=e.target.closest('button');if(pf&&b&&e.detail===0)pf.press(+b.dataset.c)}); // 키보드
    const myProof=async()=>{
      const n=S.n,NB=ldNb(n),paths={},ks=[];for(let k=1;k<=LD_K;k++)if(S.pos[k].length){paths[k]=[];ks.push(k)}
      let act=-1,fin=false,win=null,hot=false;
      const own=c=>ks.find(k=>paths[k].includes(c))||-1,tail=k=>paths[k][paths[k].length-1],pair=k=>S.pos[k].length===2;
      const shut=k=>pair(k)&&paths[k].length>1&&S.pos[k].includes(tail(k))&&tail(k)!==paths[k][0];
      const ok1=k=>pair(k)?shut(k):paths[k].length>=3&&S.b[tail(k)]===0&&!NB[paths[k][0]].includes(tail(k));
      const show=()=>{view={paths,hi:act>0?act:0,msg:`<span>이은 숫자 ${ks.filter(ok1).length} / ${ks.length}</span><small>말을 누른 채 끌어 이으세요</small>`};draw()};
      const check=()=>{show();if(!fin&&ldCheck(S,paths))win(true)};
      const step=c=>{const p=paths[act],i=p.indexOf(c);
        if(i>=0){paths[act]=p.slice(0,i+1);return true}
        if(shut(act)||!NB[tail(act)].includes(c)||S.b[c]<0||S.b[c]>0&&!(pair(act)&&S.b[c]===act))return false;
        const o=own(c);if(o>0)paths[o]=paths[o].slice(0,paths[o].indexOf(c));
        p.push(c);return true};
      pf={drag:false,
        press(c){if(fin||!(c>=0&&c<n*n))return;
          if(S.b[c]>0){act=S.b[c];paths[act]=[c]}
          else if(own(c)>0){act=own(c);paths[act]=paths[act].slice(0,paths[act].indexOf(c)+1)}
          else if(act>0){pf.toward(c);return}else return;
          check()},
        toward(c){if(fin||act<0)return;
          for(let g=0;g<2*n&&tail(act)!==c;g++){
            if(paths[act].includes(c)){step(c);break}
            const t=tail(act),dx=c%n-t%n,dy=Math.floor(c/n)-Math.floor(t/n),a=dx?t+Math.sign(dx):-1,b=dy?t+n*Math.sign(dy):-1,fs=Math.abs(dx)>=Math.abs(dy)?[a,b]:[b,a];
            if(!fs.some(x=>x>=0&&step(x)))break}
          check()}};
      const t0=ctx.now(),left=()=>Math.max(0,Math.ceil(LD_T-(ctx.now()-t0)/1000));
      const ok=await ctx.input(res=>{
        win=v=>{if(fin)return;fin=true;res(v)};
        ctx.bar.innerHTML='<button class="btn ghost">지우기</button><button class="btn ghost">포기</button>';
        const[bC,bG]=ctx.bar.querySelectorAll('button');bC.onclick=()=>{if(fin)return;for(const k of ks)paths[k]=[];act=-1;check()};bG.onclick=()=>win(false);
        ctx.hint('말을 끌어 모두 이으세요.');show();
        (async()=>{while(!fin){ctx.pill(`증명 0:${String(left()).padStart(2,'0')}`);if(left()<=10&&!hot){hot=true;bd.classList.add('linkduel-hot')}if(!left()){win(false);return}await ctx.wait(250)}})();
        if(ctx.auto)(async()=>{const sol=ldProve(S);if(!sol){await ctx.wait(400);win(false);return}
          for(const k of ks){act=k;paths[k]=[sol[k][0]];for(const c of sol[k].slice(1)){await ctx.wait(60);if(fin)return;step(c);check()}}})();
      });
      pf=null;ctx.bar.innerHTML='';ctx.hint('');bd.classList.remove('linkduel-hot');
      if(ok){view={paths,msg:'<span>모두 이었습니다</span>'};draw()}
      return ok&&paths};
    const botProof=async()=>{
      const sol=ldProve(S);await say(op.id,sol?line(4):'…');
      if(!sol){view={msg:`<span>${esc(op.name)}의 길이 이어지지 않습니다</span>`};draw();await ctx.wait(900);return false}
      const paths={};for(const k in sol)paths[k]=[];
      for(const k in sol)for(const c of sol[k]){paths[k].push(c);view={paths,msg:`<span>${esc(op.name)}의 증명</span>`};draw();await ctx.wait(110)}
      await ctx.wait(500);return sol};
    while(score[0]<LD_WIN&&score[1]<LD_WIN){
      bn++;S=ldNew(await ctx.rs('b'+bn),first);view={};lastBy=-1;draw();
      ctx.card({kick:'FINAL 07',big:`${bn}판`,sm:`${first?jo(op.name,'이','가'):'당신이'} 선공 · ${score[0]} : ${score[1]}`});
      await ctx.wait(1900);
      await say(null,`${bn}판. ${ga(first)} 선공으로 짝을 놓고, ${ga(1-first)} 새 숫자를 엽니다.`);
      if(bn===1&&!hum)await say(op.id,line(0));
      let caller=-1;
      for(;;){
        if(ldFull(S)){ // 마지막 말을 놓지 않은 쪽의 외칠 기회
          const cw=1-lastBy;
          if(await ctx.act((cw?op:me).id,'z'+bn,async()=>!!(cw===0?(ctx.auto?ldCall(S,mlv,ctx.R):await lastAsk()):await think(()=>ldCall(S,lv,ctx.R))),{ok:v=>typeof v==='boolean'}))caller=cw;
          break}
        // 놓을 칸 또는 -1('막혔다!' — 바로 앞에 상대가 놓았을 때만)
        const wh=ldStep(S).who,can=lastBy===1-wh;
        const mv=await ctx.act((wh?op:me).id,'m'+bn+'n'+S.cnt,async()=>{
          const v=wh===0?(ctx.auto?(await ctx.wait(150),lastBy===1&&ldCall(S,mlv,ctx.R)?{call:true}:{c:ldBot(S,mlv,ctx.R,me.type||'calc')}):await myTurn(lastBy===1))
            :await think(()=>lastBy===0&&ldCall(S,lv,ctx.R)?{call:true}:{c:ldBot(S,lv,ctx.R,op.type)});
          return v.call?-1:v.c},{ok:v=>v===-1?can:Number.isInteger(v)&&v>=0&&v<S.n*S.n&&ldLegal(S,v)});
        if(mv<0){caller=wh;break}
        place(wh,mv);
      }
      let w;
      if(caller<0){w=lastBy;ctx.flash(w?'실점':'1점',w?'bad':'good','말 10개를 다 놓음');
        await say(null,`말 10개가 모두 놓였습니다. 마지막 말을 놓은 ${ga(w)} 1점을 얻습니다.`)}
      else{const pl=1-caller;calls[caller]++;
        ctx.flash('막혔다!',caller?'bad':'good',`${nm(caller)}의 외침`);
        if(caller&&!hum)await say(op.id,line(3));
        await say(null,`${ga(caller)} '막혔다!'를 외쳤습니다. ${ga(pl)} ${LD_T}초 안에 모든 숫자를 이어 증명해야 합니다.`);
        // 증명: 증명하는 사람 기기(봇이면 방장)가 길을 보내고, 받은 기기는 ldCheck로 직접 검사
        if(pl&&hum)ctx.turn(op.id,`${op.name} 증명하는 중`);
        let ran=false;
        const pv=await ctx.act((pl?op:me).id,'p'+bn,async()=>{ran=true;const p=pl?await botProof():await myProof();return p?ldEnc(p):0},
          {ok:v=>v===0||Array.isArray(v)&&v.length===LD_K&&v.every(t=>typeof t==='string'&&/^[0-9a-z]*$/.test(t))&&ldCheck(S,ldDec(v))});
        if(pv&&!ran){view={paths:ldDec(pv),msg:`<span>${esc(nm(pl))}의 증명</span>`};draw();await ctx.wait(1200)}
        const ok=!!pv;
        w=ok?pl:caller;if(ok)proofs[pl]++;else hits[caller]++;
        ctx.flash(w?'실점':'1점',w?'bad':'good',ok?'증명 성공':'증명 실패');
        if(ok)await say(null,`증명했습니다. ${nm(pl)}${pl?'의':''} 말은 모두 이어집니다. ${ga(pl)} 1점을 얻습니다.`);
        else{await say(null,`증명하지 못했습니다. 외친 ${ga(caller)} 1점을 얻습니다.`);
          if(!pl){const sol=ldProve(S);if(sol){view={paths:sol,msg:'<span>이렇게 이을 수 있었습니다</span>'};draw();await say(null,'이렇게 이을 수 있었습니다.')}}}}
      score[w]++;draw();
      if(!hum&&TK(1,bn)()<.7)await say(op.id,line(w?1:2));
      await ctx.wait(1200);
      first=1-w; // 진 사람이 다음 판 선공
    }
    const win=score[0]>score[1];
    ctx.turn(null,`${win?'당신':op.name} 승리`);ctx.flash(win?'승리':'패배',win?'good':'bad',`판 점수 ${score[0]} : ${score[1]}`);
    ctx.card({kick:'FINAL 07',big:win?'승리':'패배',sm:`판 점수 ${score[0]} : ${score[1]}`});
    await ctx.wait(1900);
    if(!ctx.auto)await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()});
    ctx.bar.innerHTML='';
    ctx.done({order:win?[me.id,op.id]:[op.id,me.id],score:{[me.id]:score[0],[op.id]:score[1]},unit:'판',
      mine:[['판 점수',`${score[0]} : ${score[1]}`],['막혔다 외침',`${calls[0]}번 · 맞힘 ${hits[0]}`],['증명 성공',`${proofs[0]}번`],['결과',win?'승리':'패배']]});
  }
});
})();
