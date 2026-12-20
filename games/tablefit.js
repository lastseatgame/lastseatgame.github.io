(()=>{
// CORE START — 합석 규칙(화면과 상관없음, sim/tablefit.test.js가 이 구간을 읽는다)
// 테이블 4개마다 정원(의자 1~4개)과 1인당 칩. 모두 몰래 테이블 하나를 고른다.
// 앉은 사람 수가 정원과 딱 맞으면 앉은 사람 모두 그 칩, 모자라면 0, 넘치면 모두 −1. 고르기 전에 "나는 ○번"이라고 말할 수 있다(거짓도 됨).
// 방금 라운드에 1인석에서 딱 맞은 사람은 이번 라운드 1인석에서 칩을 못 받는다(연달아 차지하기 막기).
const TF_ROUNDS=5,TF_START=5,TF_NT=4,TF_PEN=1,TF_TRUST=.3;
function tfNew(R,players){
  return{R,n:players.length,round:0,T:[],ann:{},av:0,base:[],hist:[],
    P:players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,chips:TF_START,fit:0,over:0,under:0,made:0,kept:0,pals:[],picks:[]}))};
}
// 12-07: 사람끼리(봇 없음) '1인석 말하고 지키기'가 53%(2400판). 1인석 넘침 벌점을 키우면(−2~−6) 5~8명 봇 판에서 봇이 1인석 넘침으로 칩을 잃어
// '2인석 말하고 지키기'가 27~48%가 됨 → 벌점은 −1 그대로 두고, 1인석을 연달아 차지할 때만 칩을 줄인다
const TF_V1R=0;
const tfRep=(S,p)=>{const h=S.hist[S.hist.length-1],k=p.picks[p.picks.length-1];return!!h&&h.T[k].c===1&&h.res[k].st==='fit'};
const tfV=(S,p,t)=>t.c===1&&tfRep(S,p)?TF_V1R:t.v; // p가 이번에 t에서 딱 맞으면 받을 칩
const tfVal=c=>5-c; // 1인당 칩: 1인석 4, 2인석 3, 3인석 2, 4인석 1(1인석 5칩이면 '1인석 말하고 지키기'가 8명 33%)
const tfById=(S,id)=>S.P.find(p=>p.id===id);
// 이번 라운드 테이블: 정원 합은 4~6명 인원~+2, 7~8명 인원−1~+1(6명을 −1~+1로 하면 넘침이 55%라 읽을 틈이 없었다)
// R: 온라인은 ctx.rs로 받은 공개 무작위(모든 기기 같음), 혼자면 S.R
function tfDeal(S,R=S.R){
  const n=S.n,t=n-(n>=7?1:0)+Math.floor(R()*3);
  let cs;do cs=Array.from({length:TF_NT},()=>1+Math.floor(R()*4));while(cs.reduce((a,b)=>a+b,0)!==t);
  S.T=cs.map(c=>({c,v:tfVal(c)}));S.ann={};S.av++;S.base=tfBase(S);return S.T;
}
// 테이블 t에 내가 앉을 때: 딱 맞을 확률 pe, 넘칠 확률 po, 기대 칩 ev(남들이 t를 고를 확률 목록 ps).
// 남이 몇 명 올지를 하나씩 더해 정확히 센다(d[i]=i명, d[c]=c명 이상)
function tfOdds(t,ps){const c=t.c,d=new Float64Array(c+1);d[0]=1;
  for(const p of ps){d[c]+=d[c-1]*p;for(let i=c-1;i>0;i--)d[i]=d[i]*(1-p)+d[i-1]*p;d[0]*=1-p}
  return{pe:d[c-1],po:d[c],ev:t.v*d[c-1]-TF_PEN*d[c]}}
// 아무것도 모를 때 한 사람이 각 테이블로 갈 확률: 정원 비율에서 시작해 '모두가 조금씩 더 나은 쪽으로' 몇 번 고친 값
function tfBase(S){
  const tot=S.T.reduce((a,t)=>a+t.c,0);let p=S.T.map(t=>t.c/tot);
  for(let it=0;it<40;it++){const ev=S.T.map((t,k)=>tfOdds(t,Array(S.n-1).fill(p[k])).ev),m=Math.max(...ev),w=ev.map(e=>Math.exp((e-m)/.8)),z=w.reduce((a,b)=>a+b,0);
    p=p.map((x,k)=>.75*x+.25*w[k]/z)}
  return p;
}
const tfSay=(S,id,k)=>{S.ann[id]=k;S.av++};
// 버릇 묶음: 정원 가장 작은(N)·가장 큰(X) 테이블, 남이 말한 테이블(F)
function tfSets(T,ann,id){const cs=T.map(t=>t.c),mn=Math.min(...cs),mx=Math.max(...cs),ix=T.map((t,k)=>k);
  return{N:ix.filter(k=>cs[k]===mn),X:ix.filter(k=>cs[k]===mx),F:[...new Set(Object.entries(ann).filter(([i])=>i!==id).map(([,k])=>k))]}}
// 남이 이번에 어디 갈지 어림(공개 정보만): B = 버릇을 모를 때의 어림. 지난 고른 곳으로 버릇(같은 번호·가장 작은·가장 큰·남이 말한 곳)을 가려 믿고,
// 이번에 말했다면 말한 대로 앉은 비율만큼(최대 TF_TRUST) 그 테이블 쪽으로. 1인석 말은 누구나 탐내니 믿지 않는다(믿어 주면 '1인석 말하고 지키기'가 4명 44%). 사람·봇 모두 같은 잣대(봇도 남의 성격을 미리 알지 않음).
// 버릇(hab)은 견제할 때만 쓴다: 버릇을 보고 비켜 주면 '늘 같은 번호'·'늘 1인석'이 이겼다
const TF_HAB={B:1,I:.15,N:.15,X:.15,F:.15},TF_HIT=.85;
function tfPred(S,id,B,hab){
  const p=tfById(S,id),lik=(set,b,x)=>set&&set.length?(set.includes(x)?TF_HIT/set.length:0)+(1-TF_HIT)/TF_NT:b[x];
  S.hw=S.hw&&S.hw.r===S.round?S.hw:{r:S.round};
  const w=S.hw[id]||(S.hw[id]=(()=>{const w={...TF_HAB};S.hist.forEach((h,r)=>{const x=p.picks[r],s=tfSets(h.T,h.ann,id);
    w.B*=h.base[x];w.I*=lik(r?[p.picks[r-1]]:null,h.base,x);w.N*=lik(s.N,h.base,x);w.X*=lik(s.X,h.base,x);w.F*=lik(s.F,h.base,x)});return w})());
  const s=tfSets(S.T,S.ann,id),dist=set=>set&&set.length?S.T.map((t,k)=>(set.includes(k)?TF_HIT/set.length:0)+(1-TF_HIT)/TF_NT):B;
  const D={B,I:dist(p.picks.length?[p.picks[p.picks.length-1]]:null),N:dist(s.N),X:dist(s.X),F:dist(s.F)};
  let z=0,q=S.T.map(()=>0);if(hab)for(const h in w){z+=w[h];q=q.map((x,k)=>x+w[h]*D[h][k])}q=hab?q.map(x=>x/z):B.slice();
  const a=S.ann[id];if(a!=null){const t=S.T[a].c===1?0:Math.min(TF_TRUST,(p.kept+1)/(p.made+2));q=q.map((x,k)=>x*(1-t)+(k===a?t:0))}
  return q;
}
// 의리: 같이 딱 맞았던 사람이 이번에 말한 테이블(아직 자리가 남은 곳)
function tfPalAnn(S,b){
  for(const id of b.pals){const k=S.ann[id];if(k==null)continue;const n=Object.entries(S.ann).filter(([i,x])=>x===k&&i!==b.id).length;if(n<S.T[k].c)return k}
  return null;
}
// 견제 대상: 나보다 칩이 많은 1등(공동 포함)이 어디 갈지 뻔하면(말했거나 버릇, 어림 50% 이상) 그 테이블.
// 1인석이면 몇몇 봇이 일부러 앉아 막고(TF_SPITE), 여럿 앉는 테이블이면 같이 앉아 주지 않는다(TF_DENY, 기대 칩에서 뺌)
const TF_SPITE={fox:.45,greedy:.3,bluff:.25,calc:.2},TF_DENY={fox:1.5,calc:.9,greedy:.9,bluff:.6,safe:.4,coward:.4,loyal:0};
function tfTarget(S,b){
  const top=Math.max(...S.P.map(p=>p.chips));if(b.chips>=top)return null;
  let best=null;for(const L of S.P){if(L===b||L.chips<top)continue;const q=tfPred(S,L.id,S.base,1),k=q.indexOf(Math.max(...q));if(q[k]>=.5&&(!best||q[k]>best.q))best={k,q:q[k],id:L.id}}
  return best;
}
// 봇 b가 남들의 확률 Q를 보고 정한 자기 확률: 테이블마다 기대 칩을 성격대로 기울여 고르게 섞고(온도 TF_TEMP), 말한 약속·친구·견제를 더한다
const TF_TEMP={calc:1.2,safe:1.3,greedy:1.4,coward:1.4,fox:1.4,loyal:1.4,bluff:2.2}; // 좁으면 봇 흉내만으로 8명 64%(12-07)
function tfResp(S,b,Q,ty=b.type){
  const qs=S.P.filter(p=>p!==b).map(p=>Q[p.id]),o=S.T.map((t,k)=>tfOdds({...t,v:tfV(S,b,t)},qs.map(q=>q[k]))),a=S.ann[b.id],tg=tfTarget(S,b);
  const u=o.map((x,k)=>{const t=S.T[k];let v=x.ev;
    if(ty==='safe')v=2.5*x.pe-x.po;            // 딱 맞을 확률
    else if(ty==='greedy')v+=.2*tfV(S,b,t);           // 1인석(큰 칩)
    else if(ty==='coward')v+=-1.2*x.po+.4*t.c; // 정원 큰 테이블, 넘침이 무서움
    else if(ty==='fox'&&a===k)v-=3;            // 말한 곳은 피함
    if(tg&&tg.k===k&&t.c>1)v-=TF_DENY[ty]||0;
    return v});
  const m=Math.max(...u),T=TF_TEMP[ty]||.5;let d=u.map(x=>Math.exp((x-m)/T));const z=d.reduce((s,x)=>s+x,0);d=d.map(x=>x/z);
  const mix=(k,f)=>{d=d.map((x,j)=>x*(1-f)+(j===k?f:0))};
  if(a!=null){if(ty==='loyal')mix(a,1);else if(ty==='greedy')mix(a,.45);else if(ty==='safe'||ty==='coward')mix(a,.8)}
  else if(ty==='loyal'){const f=tfPalAnn(S,b);if(f!=null)mix(f,.7)}
  if(tg&&S.T[tg.k].c===1&&TF_SPITE[ty])mix(tg.k,TF_SPITE[ty]);
  return d;
}
// 모두가 아는 어림 Q(사람·봇 같은 잣대): 각자 '보통 사람이라면 남들 어림에 맞춰 기대 칩 큰 쪽으로 간다'(B)에 버릇·말을 얹고,
// 서로 맞을 때까지 몇 번 고친다(한쪽만 생각하면 모두 같은 곳으로 몰려 사람이 쉽게 파고듦). 봇은 이 Q를 보고 자기 성격대로 고른다
function tfEq(S){
  if(S.eq&&S.eq.v===S.av&&S.eq.r===S.round)return S.eq.Q;
  const Q={};for(const p of S.P)Q[p.id]=tfPred(S,p.id,S.base);
  for(let it=0;it<10;it++){const nx={};
    for(const b of S.P){const o=S.T.map((t,k)=>tfOdds({...t,v:tfV(S,b,t)},S.P.filter(p=>p!==b).map(p=>Q[p.id][k])).ev),m=Math.max(...o),e=o.map(x=>Math.exp((x-m)/.6)),z=e.reduce((s,x)=>s+x,0);
      nx[b.id]=tfPred(S,b.id,e.map(x=>x/z))}
    for(const p of S.P)Q[p.id]=Q[p.id].map((x,k)=>.5*x+.5*nx[p.id][k])}
  S.eq={v:S.av,r:S.round,Q};return Q;
}
// 앉을 테이블의 확률(무작위 뽑기 전). ty를 주면 그 성격으로(사람 자동 진행은 calc)
const tfDist=(S,b,ty)=>tfResp(S,b,tfEq(S),ty||b.type);
const tfBot=(S,b,R=S.R)=>pickW(tfDist(S,b),R); // R: 화면 판은 방장만 아는 무작위(12-18 점검: 공개 S.R로 모든 기기에서 미리 계산해 친구 기기가 봇 값을 알 수 있었음)
const tfTop=(S,R)=>{const m=Math.max(...S.T.map(t=>t.v)),ix=S.T.map((t,k)=>k).filter(k=>S.T[k].v===m);return ix[Math.floor(R()*ix.length)]};
// 봇 말하기(라운드마다 합쳐 최대 3명): 의리=친구 따라 또는 갈 곳 그대로, 욕심=칩 큰 곳 찜, 허세=아무 데나, 여우=앉을 곳과 다른 곳,
// 신중·겁쟁이=가끔 갈 곳 그대로, 계산=가끔 숫자 한마디. 사람은 봇들 사이 무작위 차례에 말한다(맨 뒤에 다 듣고 말하면 너무 유리했다):
// part 0 = 사람 앞(0~2명), part 1 = 사람 뒤(나머지). 돌려주는 것: [{id,k,how:'own'|'follow'|'quip',of}]
function tfTalk(S,part){
  const R=S.R,out=[];
  if(!part||!S.tq){S.tq=shuffle(S.P.filter(p=>!p.me&&p.type!=='human'),R);S.said=0;S.pre=Math.floor(R()*3)}
  const cap=part?3:S.pre;
  while(S.tq.length&&S.said<cap){const b=S.tq.shift(),ty=b.type;let k=null,how='own',of=null;
    if(ty==='loyal'){const f=tfPalAnn(S,b);if(f!=null){k=f;how='follow';of=b.pals.find(id=>S.ann[id]===f)}else if(R()<.75)k=pickW(tfDist(S,b),R)}
    else if(ty==='greedy'&&R()<.5)k=tfTop(S,R);
    else if(ty==='bluff'&&R()<.6)k=Math.floor(R()*TF_NT);
    else if(ty==='fox'&&R()<.55)k=(pickW(tfDist(S,b),R)+1+Math.floor(R()*(TF_NT-1)))%TF_NT;
    else if((ty==='safe'||ty==='coward')&&R()<.35)k=pickW(tfDist(S,b),R);
    else if(ty==='calc'&&R()<.25){S.said++;out.push({id:b.id,k:null,how:'quip'});continue}
    if(k!=null){tfSay(S,b.id,k);S.said++;out.push({id:b.id,k,how,of})}
  }
  return out;
}
// 공개: picks={id:테이블 번호 0~3}(범위 밖이면 정원 가장 큰 테이블)
function tfPlay(S,picks){
  const rep=Object.fromEntries(S.P.map(p=>[p.id,tfRep(S,p)]));
  const who=S.T.map(()=>[]),big=S.T.reduce((a,t,k)=>t.c>S.T[a].c?k:a,0),gain={};
  for(const p of S.P){let k=+picks[p.id];if(!(Number.isInteger(k)&&k>=0&&k<TF_NT))k=big;who[k].push(p.id);p.picks.push(k);gain[p.id]=0}
  const res=S.T.map((t,k)=>{const ids=who[k],st=ids.length===t.c?'fit':ids.length>t.c?'over':'under',g=st==='fit'?t.v:st==='over'?-TF_PEN:0;
    for(const id of ids){const p=tfById(S,id),g2=st==='fit'&&t.c===1&&rep[id]?TF_V1R:g;p.chips+=g2;gain[id]=g2;p[st]++;if(st==='fit')for(const o of ids)if(o!==id&&!p.pals.includes(o))p.pals.push(o)}
    return{ids,st,g:st==='fit'&&t.c===1&&rep[ids[0]]?TF_V1R:g}});
  for(const[id,a]of Object.entries(S.ann)){const p=tfById(S,id);p.made++;if(p.picks[p.picks.length-1]===a)p.kept++}
  const r={T:S.T.map(t=>({...t})),ann:{...S.ann},base:S.base,res,gain};S.hist.push(r);S.round++;return r;
}
const tfRank=S=>shuffle(S.P.slice(),S.R).sort((a,b)=>b.chips-a.chips||b.fit-a.fit).map(p=>p.id);
function tfSim(R,players){const S=tfNew(R,players);while(S.round<TF_ROUNDS){tfDeal(S);tfTalk(S,0);tfTalk(S,1);const k={};for(const p of S.P)k[p.id]=tfBot(S,p);tfPlay(S,k)}return S}
// 판 기록(12-08): 라운드마다 테이블(정원·칩)과 앉은 사람·결과, "나는 ○번" 말을 지켰는지(✓·✗). nm(id)=부를 이름
function tfReview(S,nm){
  const L=['테이블: 번호 정원석 칩 · 딱=딱 맞음 · 말 ✓지킴 ✗안 지킴'];
  S.hist.forEach((h,r)=>{const items=h.T.map((t,k)=>`${k+1}번 ${t.c}석${t.v}칩:${h.res[k].ids.map(nm).join(',')||'빈'} ${{fit:'딱',over:'넘침',under:'모자람'}[h.res[k].st]}`),
    said=Object.entries(h.ann).map(([id,k])=>`${nm(id)} ${k+1}번${tfById(S,id).picks[r]===k?'✓':'✗'}`);
    let cur=`${r+1}R`;for(const it of[...items,...(said.length?['말:',...said]:[])]){if((cur+' '+it).length>60){L.push(cur);cur='   '+it}else cur+=' '+it}L.push(cur)});
  return L.slice(0,40);
}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const tfTie=(S,o)=>{const c=(a,b)=>b.chips-a.chips||b.fit-a.fit,P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
const EXPORT={tfTie,TF_ROUNDS,tfReview,TF_START,TF_NT,TF_PEN,TF_V1R,tfRep,tfV,tfNew,tfDeal,tfOdds,tfPred,tfDist,tfBot,tfTalk,tfSay,tfPlay,tfRank,tfSim,tfTop};
// CORE END

// 봇 말(15자 안팎, 성격대로): 선언 n=번호, v=1인당 칩
const TF_LINE={loyal:[n=>`저는 ${n}번에 앉을게요. 약속해요.`,n=>`${n}번이요. 한 말은 지켜요.`],
  greedy:[(n,v)=>`${n}번 ${v}칩은 내 자리야.`,n=>`${n}번은 내가 찜했어.`],
  bluff:[n=>`난 무조건 ${n}번! 진짜로.`,n=>`${n}번 간다. 못 믿겠어?`],
  fox:[n=>`${n}번 같이 가실 분?`,n=>`저는 ${n}번으로 갈게요.`],
  safe:[n=>`${n}번이 딱 맞을 것 같아요.`,n=>`저는 ${n}번. 확실한 쪽으로.`],
  coward:[n=>`저… ${n}번 가도 될까요?`,n=>`${n}번에 조용히 앉을게요.`],
  calc:[n=>`${n}번으로 하죠.`]};
const TF_QUIP={lo:['의자가 모자라요. 누군가는 넘쳐요.','사람이 더 많아요. 잘 세 보세요.'],hi:['의자가 남아요. 빈자리 조심.','다 안 차는 테이블이 생겨요.'],eq:['의자와 사람 수가 딱 같네요.','한 명만 어긋나도 줄줄이 틀려요.']};
const TF_FIT={greedy:'역시 내 자리였어.',safe:'딱 맞았네요. 다행이다.',calc:'계산대로예요.',bluff:'봐, 내 말 맞지?',loyal:'함께라서 맞았어요.',fox:'다들 고마워요.',coward:'휴, 살았다…'};
const TF_OVER={greedy:'왜 다 여기로 와!',safe:'아, 너무 몰렸어요.',calc:'이건 계산 밖이네요.',bluff:'다들 내 말을 믿었네?',loyal:'약속이 엇갈렸네요.',fox:'다음엔 안 속아요.',coward:'사람 많은 데는 무서워…'};
// 테이블 한 장. o: btn=누를 수 있음, sel=내가 고름, ann=[{p,kept,made}] 말한 사람, res={ids,st} 공개 결과, pp=id→참가자, anim=들어오는 연출, foot=아래 글 바꾸기
function tfCard(t,k,o={}){
  const r=o.res,seat=[];
  if(r)for(let i=0;i<Math.max(t.c,r.ids.length);i++){const id=r.ids[i];
    seat.push(id?`<span class="tablefit-st${i>=t.c?' tablefit-x':''}" style="animation-delay:${i*70}ms">${mono(o.pp(id),1)}</span>`:`<span class="tablefit-st tablefit-e">${CHAIR}</span>`)}
  else for(let i=0;i<t.c;i++)seat.push(`<span class="tablefit-st">${CHAIR}</span>`);
  const foot=o.foot||(r?(r.st==='fit'?`<b class="tablefit-ok">딱 맞음 · ${r.g!=null?r.g:t.v}칩씩</b>`:r.st==='over'?`<b class="tablefit-no">넘침 · 1칩씩 잃음</b>`:`<span>${r.ids.length?'빈자리 · 0칩':'아무도 없음'}</span>`)
    :o.ann&&o.ann.length?`${ico('speak')} ${o.ann.map(a=>`<span class="tablefit-dc">${mono(a.p,1)}<small>${a.made?a.kept+'/'+a.made:'처음'}</small></span>`).join('')}`:'<span>말한 사람 없음</span>');
  const cls=`tablefit-t${o.sel?' tablefit-sel':''}${r?' tablefit-'+r.st:''}${o.anim?' tablefit-in':''}`,dl=o.anim?` style="animation-delay:${k*80}ms"`:'';
  // o.v = 이 화면 주인이 딱 맞으면 실제로 받을 칩(방금 1인석에서 받았으면 1인석 0). 없으면 테이블 값
  const v=o.v!=null?o.v:t.v;
  const inner=`<span class="tablefit-h"><b>${k+1}번</b><span>${t.c}인석</span><span class="tablefit-v">${ico('chip',null,'칩')} ${v!==t.v?`<s>${t.v}</s>`:''}<b>${v}</b>씩</span></span><span class="tablefit-ss">${seat.join('')}</span><span class="tablefit-top"></span><span class="tablefit-f">${foot}</span>`;
  return o.btn?`<button class="${cls}" data-t="${k}" aria-pressed="${!!o.sel}" aria-label="${k+1}번 테이블, ${t.c}인석, 딱 맞으면 ${v!==t.v?`나는 ${v}칩(방금 1인석에서 받아서)`:`1인당 ${v}칩`}"${dl}>${inner}</button>`:`<div class="${cls}"${dl}>${inner}</div>`;
}
const tfCast=id=>CAST.find(p=>p.id===id);

LS.register({
  id:'tablefit',title:'합석',cat:'main',players:8,range:[4,8],
  sim(R,players){const S=tfSim(R,players),score={};for(const p of S.P)score[p.id]=p.chips;const o=tfRank(S);return{order:o,tie:tfTie(S,o),score}},
  desc:'정원이 딱 차는 테이블에만 칩. 모자라도 넘쳐도 꽝.',
  goal:"정원에 딱 맞게 앉아 칩 모으기",core:["정원(의자 수)이 작을수록 칩이 커요. 1인석 칩은 연달아 못 받아요.","모두 몰래 테이블 하나에 앉아요. 갈 곳을 미리 말해도 돼요(거짓말 가능).","앉은 사람 수가 정원과 딱 맞아야 칩. 모자라면 0, 넘치면 −1."],
  rules:`<ol><li>모두 칩 ${TF_START}개로 시작해 ${TF_ROUNDS}라운드를 해요.</li>
<li>라운드마다 테이블 ${TF_NT}개가 놓여요. <b>의자 수(1~4개)가 정원</b>이고, 정원이 작을수록 1인당 칩이 커요: 1인석 4칩 · 2인석 3칩 · 3인석 2칩 · 4인석 1칩. 단, <b>방금 라운드에 1인석에서 딱 맞은 사람</b>은 이번 라운드 1인석에서는 <b>칩을 못 받아요</b>. 의자는 모두 합쳐 인원과 비슷해요(7명 이상은 인원−1~+1개, 그보다 적으면 인원~+2개).</li>
<li>고르기 전에 원하면 "나는 ○번"이라고 말할 수 있어요. 거짓말도 돼요. 테이블 아래 얼굴 옆 숫자는 '말한 대로 앉은 횟수/말한 횟수'예요.</li>
<li>그다음 모두 동시에, 몰래 테이블 하나에 앉아요.</li>
<li>앉은 사람 수가 정원과 <b>딱 맞으면</b> 그 테이블 모두 1인당 칩을 받아요. <b>모자라면 0칩</b>, <b>넘치면 모두 1칩씩 잃어요</b>.</li>
<li>끝나면 칩이 가장 많은 사람이 1위예요. 같으면 딱 맞은 횟수가 많은 사람이 앞서요.</li></ol>`,
  intro:{kick:'GAME 15',slides:[
    {art:`<div class="tcard"><div class="kick">GAME 15</div><div class="tt serif">합석</div><div class="ts">MAIN GAME · 참가자 4~8인</div><div class="ln2"></div></div>`,line:'열다섯 번째 게임을 소개하겠습니다.'},
    {art:`<div class="tablefit-g tablefit-demo">${[1,2,3,4].map((c,k)=>tfCard({c,v:5-c},k,{anim:1,foot:`<span>${c}명이면 딱 맞음</span>`})).join('')}</div>`,
     line:'라운드마다 테이블 네 개가 놓입니다. 의자 수가 곧 정원입니다.',memo:'정원이 작을수록 1인당 칩이 큽니다. 1인석 4칩, 4인석 1칩. 1인석에서 칩을 받으면 바로 다음 라운드 1인석에선 못 받습니다.'},
    {art:`<div class="annv"><div class="bub">${mono(CAST[1],1)}<b style="color:${CAST[1].c}">${esc(CAST[1].name)}</b>저는 2번에 앉을게요.</div><div class="tablefit-g tablefit-demo tablefit-d1">${tfCard({c:2,v:3},1,{anim:1,ann:[{p:CAST[1],kept:2,made:3}]})}</div><div class="tlb">얼굴 옆 2/3 = 말한 3번 중 2번 그대로 앉음</div></div>`,
     line:'고르기 전에, 원하면 갈 테이블을 말할 수 있습니다.',memo:'말은 안 지켜도 됩니다. 다만 말한 대로 앉았는지는 모두에게 남습니다.'},
    {art:`<div class="tlw"><div class="tl"><span>${ico('speak')} 말하기(원하면)</span>›<span>몰래 앉기</span>›<span>공개</span></div><div class="tlb">모두 동시에 테이블 하나를 고릅니다</div></div>`,
     line:'그리고 모두 동시에, 몰래 테이블 하나에 앉습니다.',memo:`칩 ${TF_START}개로 시작해 ${TF_ROUNDS}라운드를 겨룹니다.`},
    {art:`<div class="tablefit-g tablefit-demo tablefit-d3">${tfCard({c:2,v:3},0,{anim:1,pp:tfCast,res:{ids:['me',CAST[2].id],st:'fit'}})}${tfCard({c:1,v:4},1,{anim:1,pp:tfCast,res:{ids:[CAST[5].id,CAST[6].id],st:'over'}})}${tfCard({c:3,v:2},2,{anim:1,pp:tfCast,res:{ids:[CAST[3].id,CAST[4].id],st:'under'}})}</div>`,
     line:'앉은 사람 수가 정원과 딱 맞으면, 그 테이블 모두 칩을 받습니다.',memo:'모자라면 0칩, 넘치면 모두 1칩씩 잃습니다.'},
    {art:`<div class="tlw"><div class="castrow">${CAST.map(p=>mono(p)).join('')}</div><div class="kick">PLAYERS 8</div></div>`,line:'그럼, 게임을 시작하겠습니다.',memo:'혼자 욕심내면 넘치고, 다들 피하면 자리가 남습니다. 남의 말을 읽으십시오.'},
  ]},
  css:`.tablefit-ps{display:flex;gap:3px;justify-content:space-between;margin:2px 0 6px}
.tablefit-pp{flex:1 1 0;min-width:0;text-align:center;font-size:11px;color:var(--mu);line-height:1.2}
.tablefit-pp .mono{margin:0 auto 1px;width:24px;height:24px;font-size:12px}
.tablefit-pp b{display:block;color:var(--tx);font-size:13px}
.tablefit-pp.tablefit-me b{color:var(--gold2)}
.tablefit-pp i{display:block;font-style:normal;font-size:11px;font-weight:900;line-height:13px;min-height:13px;color:var(--grn)}
.tablefit-pp i.tablefit-m{color:var(--red)}.tablefit-pp i.tablefit-z{color:var(--mu)}
.tablefit-info{display:flex;justify-content:space-between;align-items:baseline;gap:8px;font-size:12px;color:var(--mu);margin:0 2px 5px}
.tablefit-info b{color:var(--gold2);font-size:14px}
.tablefit-g{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin-bottom:8px}
.tablefit-t{display:block;width:100%;min-width:0;text-align:center;font:inherit;color:inherit;border:1px solid var(--line);border-radius:12px;padding:6px 6px 5px;background:radial-gradient(120% 90% at 50% 0%,rgba(236,210,154,.08),transparent 60%),linear-gradient(180deg,#17161b,#0c0c0f);box-shadow:inset 0 1px 0 rgba(236,210,154,.08),0 8px 18px -12px #000;transition:border-color .2s,box-shadow .2s,opacity .2s}
button.tablefit-t{cursor:pointer}button.tablefit-t:active{transform:scale(.96)}
.tablefit-t[aria-pressed="true"],.tablefit-sel{border-color:var(--gold2);box-shadow:0 0 0 1px rgba(236,210,154,.55),0 0 22px -6px rgba(214,170,92,.75)}
.tablefit-h{display:flex;align-items:baseline;gap:5px;font-size:11.5px;color:var(--mu);line-height:1.2;white-space:nowrap}
.tablefit-h>b{font-size:13px;color:var(--tx)}
.tablefit-v{margin-left:auto}.tablefit-v b{font-size:18px;color:var(--gold2);font-weight:900;margin-right:1px}
.tablefit-v s{font-size:12px;color:var(--mu);margin-right:3px}
.tablefit-ss{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:3px;min-height:26px;margin-top:3px}
.tablefit-st{width:24px;height:24px;display:grid;place-items:center;animation:fin .35s backwards}
.tablefit-st svg{width:21px;height:21px}
.tablefit-st .mono{width:22px;height:22px;font-size:11px;border-width:1.5px}
.tablefit-e svg{opacity:.3}
.tablefit-x .mono{box-shadow:0 0 0 2px var(--red)}
.tablefit-top{display:block;height:9px;margin:2px 14% 4px;border-radius:50%;background:radial-gradient(ellipse at 50% 30%,#f3e0ad,#c49a52 55%,#5c4422);box-shadow:0 4px 8px -4px #000,0 0 14px -6px rgba(236,210,154,.7)}
.tablefit-f{min-height:22px;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:3px 5px;font-size:11px;color:var(--mu);line-height:1.2}
.tablefit-dc{display:inline-flex;align-items:center;gap:2px}
.tablefit-dc small{font-size:11px;color:var(--gold2);font-weight:700}
.tablefit-say .it{color:inherit}
.tablefit-f .tablefit-ok{color:var(--grn);font-size:12px}.tablefit-f .tablefit-no{color:var(--red);font-size:12px}
.tablefit-fit{border-color:var(--grn);box-shadow:0 0 0 1px rgba(91,191,138,.35),0 0 20px -8px rgba(91,191,138,.85)}
.tablefit-over{border-color:rgba(224,87,77,.75);animation:tablefit-hit .9s} /* 옆으로 흔들면 판이 잠깐 가로로 넘쳐서 빛만 번쩍 */
@keyframes tablefit-hit{0%,40%{box-shadow:0 0 0 3px rgba(224,87,77,.65),0 0 24px rgba(224,87,77,.55)}100%{box-shadow:none}}
.tablefit-under{opacity:.72}
.tablefit-in{animation:fin .45s backwards}
.tablefit-demo{width:300px;max-width:100%;margin:0}
.tablefit-d1{grid-template-columns:minmax(0,150px);justify-content:center}
.tablefit-d3 .tablefit-t:nth-child(3){grid-column:1/-1;justify-self:center;width:calc(50% - 4px)}
@media (max-height:740px){.tablefit-g{gap:5px;margin-bottom:6px}.tablefit-ps{margin-bottom:4px}.tablefit-t{padding:4px 5px 3px}.tablefit-top{margin:1px 14% 3px}}`,
  async play(ctx){
    const S=tfNew(ctx.R,ctx.players),me=S.P.find(p=>p.me),R=ctx.R,info=id=>ctx.players.find(p=>p.id===id);
    const call=id=>{const n=info(id).name;return n==='나'?'당신':n}; // 딜러·봇이 부르는 이름(닉네임 그대로)
    ctx.body.innerHTML=`<div class="tablefit-ps"></div><div class="tablefit-info"></div><div class="tablefit-g"></div>`;
    ctx.body.appendChild(ctx.talk);
    const q=s=>ctx.body.querySelector(s),ps=q('.tablefit-ps'),inf=q('.tablefit-info'),gs=q('.tablefit-g');
    let shown={},sel=null,first=true; // shown: 화면에 이미 말한 선언(봇 말은 한 줄씩 보여 준다)
    let mv=[]; // 이번 라운드 테이블마다 내가 딱 맞으면 받을 칩(라운드 시작 때 정함 — 공개 뒤에 다시 세면 다음 라운드 값이 됨)
    const drawPs=gain=>{ps.innerHTML=S.P.map(p=>{const g=gain?gain[p.id]:null;
      return`<div class="tablefit-pp${p.me?' tablefit-me':''}">${mono(info(p.id))}<b>${p.chips}</b><i class="${g<0?'tablefit-m':g===0?'tablefit-z':''}">${g==null?'':g>0?'+'+g:g<0?'−'+(-g):'0'}</i></div>`}).join('')};
    const annOf=k=>Object.keys(shown).filter(id=>shown[id]===k).map(id=>{const p=tfById(S,id);return{p:info(id),kept:p.kept,made:p.made}});
    const drawG=(btn,r)=>{gs.innerHTML=S.T.map((t,k)=>tfCard(t,k,{btn,sel:sel===k,res:r&&r.res[k],pp:info,anim:first,ann:annOf(k),v:mv[k]})).join('');first=false};
    const setInf=(l,rt)=>{inf.innerHTML=`<span>${l}</span><span>${rt!=null?rt:`내 ${ctx.ico('chip',null,'칩')} <b>${me.chips}</b>`}</span>`};
    const line=async(id,t)=>{ctx.say(id,t);await ctx.wait(900+t.length*40)}; // 읽을 틈: 0.9초 + 글자당 0.04초
    const botLine=l=>{const b=tfById(S,l.id);
      if(l.how==='quip'){const sum=S.T.reduce((a,t)=>a+t.c,0),x=TF_QUIP[sum<S.n?'lo':sum>S.n?'hi':'eq'];return x[Math.floor(R()*x.length)]}
      if(l.how==='follow')return`${l.k+1}번, ${call(l.of)} 옆에 앉을게요.`;
      const f=TF_LINE[b.type]||TF_LINE.calc;return f[Math.floor(R()*f.length)](l.k+1,S.T[l.k].v)};
    const talk=async ls=>{for(const l of ls){await ctx.think(l.id,700+R()*700);if(l.k!=null){shown[l.id]=l.k;drawG(false)}await line(l.id,botLine(l))}};
    // 봇 말 목록은 심판 값(방장 기기만 tfTalk). 한 줄 = 자리×10 + (0~3 '○번' · 4~7 친구 따라 ○번 · 8 숫자 한마디). 받은 기기는 같은 차례로 tfSay
    const tOk=v=>Array.isArray(v)&&v.length<=3&&new Set(v.map(e=>Math.floor(e/10))).size===v.length&&v.every(e=>{const p=Number.isInteger(e)&&e>=0&&S.P[Math.floor(e/10)];return!!p&&!p.me&&p.type!=='human'&&e%10<=8});
    const talkAct=async part=>{let ls=null;
      const v=await ctx.act(null,'t'+part+S.round,()=>(ls=tfTalk(S,part)).map(l=>S.P.findIndex(p=>p.id===l.id)*10+(l.how==='quip'?8:(l.how==='follow'?4:0)+l.k)),{ok:tOk});
      if(!ls)ls=v.map(e=>{const b=S.P[Math.floor(e/10)],c=e%10;if(c===8)return{id:b.id,k:null,how:'quip'};
        const k=c%4,of=c>3?b.pals.find(id=>S.ann[id]===k):null;tfSay(S,b.id,k);return{id:b.id,k,how:of?'follow':'own',of}});
      await talk(ls)};
    // 테이블 누르기: 같은 테이블을 다시 누르면 취소
    const choose=redraw=>{gs.onclick=e=>{const b=e.target.closest('button[data-t]');if(!b)return;const t=+b.dataset.t;if(!(t>=0&&t<TF_NT))return;sel=sel===t?null:t;redraw()}};
    drawPs();
    ctx.card({kick:'GAME 15',big:'합석',sm:`${TF_ROUNDS}라운드 · 칩 ${TF_START}개로 시작`});
    await ctx.wait(1900);
    while(S.round<TF_ROUNDS){
      const k=S.round+1;tfDeal(S,await ctx.rs('d'+k));shown={};sel=null;first=true;mv=S.T.map(t=>tfV(S,me,t));
      const sum=S.T.reduce((a,t)=>a+t.c,0);
      ctx.pill(`${k}/${TF_ROUNDS} 라운드`);ctx.picked(null);drawPs();drawG(false);setInf(`의자 ${sum}개 · 참가자 ${S.n}명`);
      await line(null,`${k<TF_ROUNDS?k+'라운드':'마지막 라운드'}입니다. 의자 ${sum}개, 참가자 ${S.n}명입니다.`);
      await talkAct(0);
      // 내 말: 테이블을 누르고 📢 말하기, 또는 말 안 함(-1). 온라인 사람은 모두 이 차례에 몰래 동시에 말하고 함께 공개(봇 자리는 -1)
      const ak='a'+k,aok=v=>Number.isInteger(v)&&v>=-1&&v<TF_NT;
      const a=await ctx.act(me.id,ak,async()=>{let a=null;
      if(ctx.auto){await ctx.wait(100);if(R()<.3)a=pickW(tfDist(S,me),R)}
      else a=await ctx.input(res=>{
        ctx.bar.innerHTML='<button class="btn ghost" style="flex:.7">말 안 함</button><button class="btn tablefit-say"></button>';
        const go=ctx.bar.children[1],redraw=()=>{drawG(true);go.disabled=sel==null;go.innerHTML=sel==null?`${ctx.ico('speak')} 말하기`:`${ctx.ico('speak')} ${sel+1}번 말하기`};
        choose(redraw);
        ctx.hint('갈 곳을 말할까요? 테이블을 누르고 말하거나, 말 없이 넘어가요. 거짓말도 돼요.');
        setInf('말할 테이블을 누르거나, 말 안 함');
        ctx.bar.children[0].onclick=()=>res(null);
        go.onclick=()=>{if(sel!=null)res(sel)};
        redraw()});
      return Number.isInteger(a)&&a>=0&&a<TF_NT?a:-1},{secret:true,ok:aok});
      gs.onclick=null;ctx.hint('');ctx.bar.innerHTML='';
      sel=a>=0?a:null;
      if(sel!=null){tfSay(S,'me',sel);shown.me=sel;drawG(false);await line('me',`저는 ${sel+1}번 테이블에 앉을게요.`)}else drawG(false);
      setInf('다른 사람들이 말하는 중…');
      const oa={};await Promise.all(S.P.filter(p=>!p.me).map(p=>ctx.act(p.id,ak,()=>-1,{secret:true,ok:aok}).then(v=>{oa[p.id]=v})));
      for(const p of S.P)if(oa[p.id]>=0){tfSay(S,p.id,oa[p.id]);shown[p.id]=oa[p.id];drawG(false);await line(null,`${call(p.id)} 님은 ${oa[p.id]+1}번에 앉겠다고 했습니다.`)}
      await talkAct(1);
      // 몰래 앉기(내 것부터, 그다음 남의 자리 모두)
      const pk='p'+k,pok=v=>Number.isInteger(v)&&v>=0&&v<TF_NT;
      const pick=await ctx.act(me.id,pk,async()=>{let pick;
      if(ctx.auto){await ctx.wait(100);pick=tfBot(S,me)}
      else pick=await ctx.input(res=>{
        ctx.bar.innerHTML='<button class="btn"></button>';
        const go=ctx.bar.firstChild,redraw=()=>{drawG(true);go.disabled=sel==null;go.textContent=sel==null?'테이블을 고르세요':`${sel+1}번에 앉기`};
        choose(redraw);
        ctx.hint('앉을 곳을 고르세요. 모두 몰래 동시에 앉아요.'+(tfRep(S,me)?' 방금 1인석에서 칩을 받아 이번 1인석은 0칩이에요.':''));
        setInf('앉을 테이블을 누르세요 · 딱 맞아야 칩');
        go.onclick=()=>{if(sel!=null)res(sel)};
        redraw()});
      return pok(pick)?pick:tfBot(S,me)},{secret:true,ok:pok});
      gs.onclick=null;ctx.hint('');ctx.bar.innerHTML='';
      sel=pick;drawG(false);setInf('다른 사람들이 고르는 중…');
      // 내가 고른 뒤 남은 봇이 한 명씩 ✓ → 모두 고르면 공개. 무작위 순서는 예전 그대로(생각 시간 모두 → 봇 고르기 모두), 사람 자리는 그 사람 값을 기다림
      ctx.picked('me');
      const BR=await ctx.hs('tb'+k),ot=S.P.filter(p=>!p.me),dur=ot.map(()=>600+R()*400),pre={},picks={[me.id]:pick};if(BR)for(const p of ot)if(p.type!=='human')pre[p.id]=tfBot(S,p,BR); // 친구 기기(BR=null)는 봇 자리를 정하지 않음
      let ch=Promise.resolve();
      await Promise.all(ot.map((p,j)=>ctx.act(p.id,pk,()=>ch=ch.then(()=>ctx.think(p.id,dur[j])).then(()=>p.id in pre?pre[p.id]:tfBot(S,p,BR||S.R)),{secret:true,ok:pok})
        .then(v=>{picks[p.id]=v;ctx.picked(p.id)})));
      const ann=S.ann.me,r=tfPlay(S,picks),mine=r.res[pick],g=r.gain.me;
      drawPs(r.gain);drawG(false,r);ctx.turn(null,'공개');
      const stT={fit:'딱 맞음',over:'넘침',under:'빈자리'}[mine.st];
      ctx.flash(stT,mine.st==='fit'?'good':mine.st==='over'?'bad':'',`${pick+1}번 테이블 · ${g>0?`칩 ${g}개 얻음`:g<0?'칩 1개 잃음':'0칩'}`);
      setInf(`${pick+1}번 · ${stT}`,`이번 ${ctx.ico('chip',null,'칩')} <b>${g>0?'+'+g:g<0?'−'+(-g):'0'}</b>`);
      const L=s=>r.res.map((x,i)=>x.st===s?i+1+'번':null).filter(Boolean).join('·'),fs=L('fit'),os=L('over');
      await line(null,fs&&os?`딱 맞은 테이블은 ${fs}, 넘친 테이블은 ${os}입니다.`:fs?`딱 맞은 테이블은 ${fs}입니다.`:os?`딱 맞은 테이블은 없고, 넘친 테이블은 ${os}입니다.`:'딱 맞은 테이블이 없습니다.');
      if(ann!=null&&ann!==pick)await line(null,'말한 테이블과 다른 곳에 앉으셨군요. 모두 기억할 겁니다.');
      else{const c=S.P.filter(p=>!p.me&&p.type!=='human'&&r.gain[p.id]!==0);
        if(c.length&&R()<.6){const b=c[Math.floor(R()*c.length)],t=(r.gain[b.id]>0?TF_FIT:TF_OVER)[b.type];if(t)await line(b.id,t)}}
      if(ctx.auto)await ctx.wait(100);
      else await ctx.input(res=>{ctx.bar.innerHTML=`<button class="btn">${S.round<TF_ROUNDS?'다음 라운드':'결과 보기'}</button>`;ctx.bar.firstChild.onclick=()=>res()});
      ctx.bar.innerHTML='';
    }
    // 끝 순위(동점은 무작위)는 심판 값으로 — 온라인 기기마다 같게. 남이 보낸 순서는 칩·딱 맞음 순서가 맞는지 검사
    const cmp=(a,b)=>b.chips-a.chips||b.fit-a.fit,ix=await ctx.act(null,'rk',()=>tfRank(S).map(id=>S.P.findIndex(p=>p.id===id)),
      {ok:v=>Array.isArray(v)&&v.length===S.P.length&&new Set(v).size===v.length&&v.every((i,j)=>Number.isInteger(i)&&i>=0&&i<S.P.length&&(!j||cmp(S.P[v[j-1]],S.P[i])<=0))});
    const score={};for(const p of S.P)score[p.id]=p.chips;
    ctx.done({order:ix.map(i=>S.P[i].id),tie:tfTie(S,ix.map(i=>S.P[i].id)),score,unit:'칩',mine:[['칩',me.chips],['딱 맞음',me.fit+'번'],['넘침',me.over+'번'],['말한 대로',me.made?`${me.kept}/${me.made}`:'-']],review:tfReview(S,id=>id==='me'?'나':info(id).name)});
  }
});
})();
