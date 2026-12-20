(()=>{
// CORE START — 모두의 눈금 규칙(화면과 상관없음, sim/gauge.test.js가 이 구간을 읽는다). 게임이론 고전 실험 '평균의 몇 분의 몇 맞히기'
const GA_ROUNDS=6,GA_MULS=[.5,.6,.7,.8],GA_MAX=100,GA_HOUSE=50; // 딜러 몫: 딜러도 늘 50을 내서 평균에 들어간다(3인에서 '남보다 낮게'만 내면 이기는 길·0으로 몰려 비기는 판 막기)
// 배수: 네 가지가 한 번씩 + 무작위 둘, 섞어서
// DR: 배수 섞기용 숨긴 무작위(혼자면 R 그대로 — 무작위 순서 같음). 온라인 친구 기기는 null → 배수는 라운드마다 심판 값으로 채움
function gaNew(R,players,DR=R){
  if(players.length<3)throw new Error('모두의 눈금은 3명 이상');
  const muls=DR?shuffle([...GA_MULS,GA_MULS[Math.floor(DR()*4)],GA_MULS[Math.floor(DR()*4)]],DR):Array(GA_ROUNDS).fill(null);
  return{R,round:0,muls,hist:[],P:players.map(p=>{const k=gaKnob(R,p.type||'calc');k.d-=GA_K.dn*Math.max(0,players.length-4);return{id:p.id,type:p.type||'calc',me:!!p.me,score:0,firsts:0,h:[],k}})};
}
const gaMul=S=>S.muls[S.round];
// 봇마다 판 시작 때 몰래 정하는 성향 값: 생각 깊이 d(성격별 범위 안 소수), 흔들림 sd, 겁쟁이·의리의 기준(40~60), 욕심의 거듭(1.5~2.5), 여우의 빼기(1~3), 허세의 부풀림(1.3~1.7)
function gaKnob(R,t){const st=GA_STY[t]||GA_STY.calc,[lo,hi]=st.dl;
  return{d:lo+(hi-lo)*R(),sd:st.sd*(.7+.6*R()),pw:st.pw,base:40+20*R(),pw2:1.5+R(),off:1+2*R(),up:1.3+.4*R()}}
// 자리 점수: 가장 가까운 +3, 가장 먼 −2, 나머지 모두 +1(혼자면 +3, 둘만 남으면 +3·+1)
// 12-08: 원래 +3·+1·−2만 있어 8인은 무효가 없어도 5명이 0점 → 나머지 모두 +1로(3인은 그대로 +3·+1·−2).
//   둘만 남아도 −2를 주면 4인에서 흩어지는 봇만 꼴찌를 떠안아 '늘 균형값'이 한 성격 판 54~57%로 세져서 둘이면 +3·+1(12-07과 같음)
const gaPts=n=>Array.from({length:n},(_,i)=>i===0?3:i===n-1&&n>=3?-2:1);
const gaClamp=x=>Math.max(0,Math.min(GA_MAX,Math.round(+x||0)));
// 한 라운드: picks={id:0~100}. 같은 거리끼리는 차지한 자리 점수를 더해 똑같이 나누고 소수는 버린다(0 쪽으로)
function gaPlay(S,picks){
  if(S.round>=GA_ROUNDS)throw new Error('이미 끝남');
  const n=S.P.length,mul=gaMul(S),x={};for(const p of S.P)x[p.id]=gaClamp(picks[p.id]);
  const A=[0,1,2,3].map(k=>Object.fromEntries(S.P.map(p=>[p.id,gaLv(S,p,k,false)]))),a1=A[1],a2=A[2]; // 깊이 0~3으로 계산했다면 냈을 숫자(버릇 읽기·깊이 배우기에 씀)
  const mean=(S.P.reduce((a,p)=>a+x[p.id],0)+GA_HOUSE)/(n+1),target=mean*mul,d=id=>Math.abs(x[id]-target);
  // 가장 가까운 숫자를 둘 이상이 냈으면 그 사람들은 무효(0점, 순위에서 빠짐), 그다음 가까운 숫자부터 다시 본다 — 모두 같은 균형값에 몰려 비기는 판·'늘 균형값' 막기
  // 12-08: 원래는 어디서든 같은 숫자면 무효라 8인 무효 62.6%(목표가 4~16이라 8명이 좁은 칸에 몰림). 1등 자리만 무효로 → 34.6%. 3인은 결과가 똑같다(1등 아닌 둘은 (+1−2)/2=0)
  const cnt={};for(const p of S.P)cnt[x[p.id]]=(cnt[x[p.id]]||0)+1;
  const bust=[];let rest=S.P.map(p=>p.id);
  while(rest.length){const md=Math.min(...rest.map(d)),dup=rest.filter(id=>Math.abs(d(id)-md)<1e-9&&cnt[x[id]]>1);if(!dup.length)break;bust.push(...dup);rest=rest.filter(id=>!dup.includes(id))}
  const live=rest,k=live.length;
  const ord=live.sort((a,b)=>d(a)-d(b)),pts=gaPts(k),got={},groups=[];for(const id of bust)got[id]=0;
  for(let i=0;i<k;){let j=i;while(j<k&&Math.abs(d(ord[j])-d(ord[i]))<1e-9)j++;
    const g=ord.slice(i,j),v=Math.trunc(pts.slice(i,j).reduce((a,b)=>a+b,0)/g.length);for(const id of g)got[id]=v;groups.push(g);i=j}
  const first=groups.length&&got[groups[0][0]]>0?groups[0]:[]; // 점수를 받은 가장 가까운 사람(모두 같은 거리로 0점이면 없음)
  for(const p of S.P){p.score+=got[p.id];p.h.push(x[p.id]);if(first.includes(p.id))p.firsts++;
    // 깊이 배우기: 이번 눈금에 가장 가까웠을 깊이(0~3 사이 소수) 쪽으로 성격만큼 옮긴다
    const best=gaBestDepth(A.map(a=>a[p.id]),target);p.k.d+=(GA_STY[p.type]||GA_STY.calc).lr*(best-p.k.d)}
  const r={round:S.round+1,mul,x,mean,target,got,groups,first,bust,a1,a2,a3:A[3]};
  S.hist.push(r);S.round++;return r;
}
// 봇: 공개된 것(지난 라운드 숫자·배수)만 쓴다. '생각 깊이' 단계 추리 — 깊이 0은 남이 지난 숫자를 배수만큼 조정해 낸다고 보고,
// 깊이 k는 남이 깊이 k−1로 낸다고 보고 내 숫자·딜러 50까지 넣은 눈금에 맞춘다. 사람은 지난 숫자들로 버릇을 읽어 어림한다.
// 성격: dl 처음 깊이 범위, lr 깊이 배우는 빠르기, sd 흔들림, pw 성격대로 두는 수 확률(겁쟁이 50×배수, 욕심 50×배수², 허세 부풀림, 의리 지난 1등, 여우 지난 1등보다 조금 아래, 짠돌이 지난 가운데값)
// 12-07 시험: 성격 닻을 늘 섞으면(비율 .1) 한쪽으로 치우쳐 정확한 사람에게 털림(8인 31%·한 성격 판 72%) → 평소엔 깊게, 성격은 가끔 두는 수로만
const GA_STY={coward:{dl:[2.5,4],sd:.97,pw:.06,lr:.25},greedy:{dl:[3.5,5],sd:.8,pw:.06,lr:.4},calc:{dl:[3,4.5],sd:.8,pw:0,lr:.6},bluff:{dl:[3,4.5],sd:.97,pw:.08,lr:.3},
  loyal:{dl:[3,4.5],sd:.8,pw:.06,lr:.35},fox:{dl:[3,5],sd:.8,pw:.06,lr:.55},safe:{dl:[3,4.5],sd:.8,pw:.06,lr:.35}};
// sn: 한 명 늘 때마다 흔들림 +21%. 5인부터는 한 명마다 흔들림 +5%(sx)·처음 생각 깊이 −0.125(dn) 더(3·4인 봇은 12-07 그대로).
// 12-08 새 무효·점수 규칙에서 8인 생각하는 사람이 14%(기준 15 밑) → 8인 봇을 조금 덜 정확하게. 4인까지 걸면 한 성격 판 '늘 균형값' 50.4%
const GA_K={first:35,trend:1,decay:.7,hs:3,sn:.21,sx:.05,dn:.125};
const gaMed=a=>{const s=a.slice().sort((x,y)=>x-y),k=s.length>>1;return s.length%2?s[k]:(s[k-1]+s[k])/2};
// 깊이 0 어림: q의 지난 숫자 × (이번 배수/지난 배수) × 판 흐름(지난 평균/그 전 평균, 0.7~1.05). 처음엔 GA_K.first×배수/0.65
function gaPred(S,q){
  const m=gaMul(S),h=S.hist,l=h[h.length-1];if(!l)return GA_K.first*m/.65;
  const tr=h.length>1?Math.max(.7,Math.min(1.05,l.mean/Math.max(1,h[h.length-2].mean))):1;
  return l.x[q.id]*m/l.mul*Math.pow(tr,GA_K.trend);
}
// 깊이 k로 생각하는 p가 낼 숫자: x = 배수×(남의 어림 합+딜러 50)/(n+1−배수). hum=false면 사람도 깊이 k−1로 본다(버릇 읽기 안에서 끝없이 도는 것 막기). 라운드마다 기억
function gaLv(S,p,k,hum=true){
  if(k<=0)return gaPred(S,p);
  const mm=S._mm&&S._mm.r===S.round?S._mm:(S._mm={r:S.round,m:{}}),key=p.id+'|'+k+'|'+hum;if(key in mm.m)return mm.m[key];
  const n=S.P.length,m=gaMul(S),s=S.P.filter(q=>q.id!==p.id).reduce((a,q)=>a+((q.me||q.type==='human')&&hum?gaHum(S,q):gaLv(S,q,k-1,hum)),0);
  return mm.m[key]=m*(s+GA_HOUSE)/(n+1-m);
}
// 소수 깊이는 두 깊이 사이를 나눈다
// 깊이 0~3 어림 v[0..3] 중 눈금 t에 가장 가까운 깊이(사이는 직선으로 나눠 소수로)
function gaBestDepth(v,t){let bk=0,bd=1e9;for(let k=0;k<3;k++){const a=v[k],b=v[k+1],f=a===b?0:Math.max(0,Math.min(1,(t-a)/(b-a))),y=a+(b-a)*f,d=Math.abs(y-t);if(d<bd-1e-9){bd=d;bk=k+f}}return bk}
function gaDepth(S,p,d,hum=true){const a=Math.floor(d),f=d-a;return f?(1-f)*gaLv(S,p,a,hum)+f*gaLv(S,p,a+1,hum):gaLv(S,p,a,hum)}
// 사람 버릇 읽기: 지난 숫자들에 '같은 숫자', '배수만큼 조정', '깊이 1·2·3' 중 어느 쪽이 잘 맞았는지(최근일수록 무겁게) 보고 그 무게로 섞는다
const GA_HUM=[(S,r,q)=>q.h[r-1],(S,r,q)=>q.h[r-1]*S.muls[r]/S.muls[r-1],(S,r,q)=>S.hist[r].a1[q.id],(S,r,q)=>S.hist[r].a2[q.id],(S,r,q)=>S.hist[r].a3[q.id]];
function gaHum(S,q){
  const r=S.round;if(r<1)return gaLv(S,q,1,false);if(r<2)return .5*gaPred(S,q)+.5*gaLv(S,q,2,false); // 처음엔 '한 번 계산하는 사람'으로 본다
  const now=[q.h[r-1],q.h[r-1]*gaMul(S)/S.muls[r-1],gaLv(S,q,1,false),gaLv(S,q,2,false),gaLv(S,q,3,false)];
  const e=GA_HUM.map(f=>{let t=0;for(let i=1;i<r;i++)t+=Math.abs(f(S,i,q)-q.h[i])*Math.pow(GA_K.decay,r-1-i);return t});
  const mn=Math.min(...e),w=e.map(x=>Math.exp(-(x-mn)/GA_K.hs)),z=w.reduce((a,b)=>a+b,0);
  return now.reduce((a,v,k)=>a+w[k]/z*v,0);
}
function gaAnchor(S,p,T){
  const m=gaMul(S),last=S.hist[S.hist.length-1],k=p.k,win=last&&last.first.length?last.x[last.first[0]]:null;
  switch(p.type){
    case'coward':return k.base*m;
    case'greedy':return k.base*Math.pow(m,k.pw2);
    case'bluff':return T*k.up;
    case'loyal':return win??k.base*m;
    case'fox':return win!=null?win-k.off:k.base*m-k.off;
    case'safe':return last?gaMed(Object.values(last.x)):k.base*m;
    default:return T;
  }
}
const gaZ=R=>Math.sqrt(-2*Math.log(R()||1e-9))*Math.cos(2*Math.PI*R());
// R: 기본 S.R. 화면 판은 방장만 아는 무작위(12-18 점검: 공개 S.R로 모든 기기에서 미리 계산해 친구 기기가 봇 값을 알 수 있었음)
function gaBot(S,p,R=S.R){
  const k=p.k,T=gaDepth(S,p,k.d),z=gaZ(R);
  if(R()<k.pw)return gaClamp(gaAnchor(S,p,T)+z); // 가끔 성격대로 두는 수
  return gaClamp(T+k.sd*(1+GA_K.sn*(S.P.length-3)+GA_K.sx*Math.max(0,S.P.length-4))*z); // 사람이 많을수록 넓게 흩어 같은 숫자(무효)를 피한다
}
// 순위: 점수 → 가장 가까웠던 횟수 → 무작위
function gaRank(S){return shuffle(S.P.slice(),S.R).sort((a,b)=>b.score-a.score||b.firsts-a.firsts).map(p=>p.id)}
function gaSim(R,players){
  const S=gaNew(R,players);
  while(S.round<GA_ROUNDS){const b={};for(const p of S.P)b[p.id]=gaBot(S,p);gaPlay(S,b)}
  const score={};for(const p of S.P)score[p.id]=p.score;const o=gaRank(S);return{order:o,tie:gaTie(S,o),score};
}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const gaTie=(S,o)=>{const c=(a,b)=>b.score-a.score||b.firsts-a.firsts,P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
const EXPORT={gaTie,GA_ROUNDS,GA_MULS,GA_MAX,GA_HOUSE,GA_STY,GA_K,gaNew,gaMul,gaKnob,gaPts,gaClamp,gaPlay,gaPred,gaLv,gaBestDepth,gaDepth,gaHum,gaAnchor,gaZ,gaBot,gaMed,gaRank,gaSim};
// CORE END

const LINES={coward:['저는 무난하게 갈게요…','가운데쯤이면 덜 무섭죠.'],greedy:['한 단계 더 낮게 간다.','다들 생각보다 낮게 낼걸.'],calc:['두 단계 앞을 읽었습니다.','딜러 50까지 넣어 계산했죠.'],
  bluff:['이번엔 크게 질러 볼까?','높게 내야 재밌지!'],loyal:['지난 1등 따라갑니다!','이긴 숫자가 답이죠.'],fox:['1등보다 살짝 아래로…','다들 따라 할 테니 한 칸 비켜야지.'],safe:['지난 가운데값이면 충분해요.','욕심 안 부려요.']};
const r1=v=>Math.round(v*10)/10,MUL=m=>'×'+m;
// 눈금 막대(0~100): 점 = 각자 낸 숫자(겹치면 위로 쌓음), 딜러 50, 평균, 목표
// 12-20: 점 칸 높이는 늘 5층(44px, CSS) — 라운드마다 높이가 바뀌면 아래 막대·「이 숫자로 내기」가 31px 밀려 단추 대신 막대를 누름(대표 아이폰)
function gaugeBar(r,info){
  let dots='';
  if(r){const at=[];for(const [id,v] of Object.entries(r.x).sort((a,b)=>a[1]-b[1])){let l=0;while(l<4&&at.some(([x,ll])=>ll===l&&Math.abs(x-v)<3.5))l++;at.push([v,l]); // 5층까지만 쌓고 그 위는 겹침(작은 화면 높이). 12-18: 이 두 명령이 주석 뒤에 붙어 안 돌아 점이 안 쌓였음
    const q=info(id);dots+=`<span class="gauge-dot${r.bust.includes(id)?' gauge-x':''}${q.id==='me'?' gauge-dme':''}" style="left:${v}%;bottom:${l*8}px;--c:${q.c}" title="${esc(q.name)} ${v}"></span>`}}
  return`<div class="gauge-dots">${dots}</div>
<div class="gauge-trk">${r?`<span class="gauge-fill" style="width:${r.target}%"></span>`:''}<span class="gauge-mk gauge-house" style="left:${GA_HOUSE}%"></span>${r?`<span class="gauge-mk gauge-avg" style="left:${r.mean}%"></span><span class="gauge-mk gauge-tg" style="left:${r.target}%"></span>`:''}</div>
<div class="gauge-sc"><span>0</span><span>25</span><span>50</span><span>75</span><span>100</span></div>
<div class="gauge-lg">${r?`<b>목표 ${r1(r.target)}</b> · 평균 ${r1(r.mean)} · ${MUL(r.mul)}`:'<span>딜러 50</span> · 모두 내면 평균과 목표가 나와요'}</div>`;
}

LS.register({
  id:'gauge',title:'모두의 눈금',cat:'main',players:8,range:[3,8],
  sim(R,players){return gaSim(R,players)},
  desc:'평균×배수 목표에 가장 가까운 숫자를 몰래. 1등 숫자가 겹치면 무효.',
  goal:'목표에 가장 가깝게, 6라운드 점수 1위',
  core:['모두 몰래 0~100을 내요. 딜러도 늘 50을 내요.','목표 = 모두의 평균 × 배수. 1등 +3, 꼴찌 −2, 나머지 +1.','가장 가까운 숫자가 남과 겹치면 무효(0점)예요.'],
  ref:`<h4>자리 점수</h4><table><tr><td>목표에 가장 가까움</td><td>+${gaPts(3)[0]}</td></tr><tr><td>가장 멂</td><td>−${-gaPts(3)[2]} (둘만 남으면 +${gaPts(2)[1]})</td></tr><tr><td>나머지 모두</td><td>+${gaPts(3)[1]}</td></tr>
<tr><td>1등 숫자가 겹침</td><td>그 사람들 무효(0점), 다음 사람이 1등</td></tr><tr><td>거리가 같음</td><td>그 자리 점수를 더해 똑같이 나눠요(소수 버림)</td></tr></table>
<h4>계산 예</h4><p>셋이 20·30·40, 배수 ×0.5<br>평균 (20+30+40+딜러 ${GA_HOUSE}) ÷ 4 = 35<br>목표 35 × 0.5 = 17.5 → 20 +3 · 30 +1 · 40 −2</p>
<p class="mu">배수는 ${GA_MULS.map(m=>'×'+m).join('·')}가 한 번씩 + 무작위 두 번, ${GA_ROUNDS}라운드예요.</p>`,
  rules:`<ol><li>6라운드. 라운드마다 배수(×0.5·0.6·0.7·0.8)가 공개돼요. 네 가지가 한 번씩, 나머지 두 번은 무작위예요.</li>
<li>모두 <b>몰래</b> 0~100 숫자 하나를 내요. 딜러도 늘 <b>50</b>을 내요.</li>
<li><b>목표 = (모두의 숫자 + 딜러 50)의 평균 × 배수</b>.</li>
<li>목표에 가장 가까운 사람 <b>+3</b>, 가장 먼 사람 <b>−2</b>, 나머지는 모두 <b>+1</b>이에요(둘만 남으면 +3·+1).</li>
<li><b>가장 가까운 숫자</b>를 둘 이상이 냈다면 그 사람들은 무효(0점)예요. 그다음 가까운 사람이 1등이 되고, 그 숫자도 겹쳤으면 또 무효예요.</li>
<li>거리가 같으면(1등이 아닌 자리에서 같은 숫자를 낸 사람 포함) 그 자리 점수를 더해 똑같이 나눠요(소수는 버림. 1등이 둘이면 +2씩).</li>
<li>지난 라운드 숫자는 모두 공개. 끝나면 점수 1위가 이기고, 같으면 가장 가까웠던 횟수가 많은 쪽(그래도 같으면 추첨).</li></ol>`,
  intro:{kick:'GAME 17',slides:[
    {art:`<div class="tcard"><div class="kick">GAME 17</div><div class="tt serif">모두의 눈금</div><div class="ts">MAIN GAME · 참가자 8인</div><div class="ln2"></div></div>`,line:'열일곱 번째 게임을 소개하겠습니다.'},
    {art:`<div class="gauge-demo"><div class="gauge-mul big">×0.6</div><div class="gauge-envs">${['gold','fox','salt'].map(id=>`<div>${mono(BOTS.find(b=>b.id===id))}<span class="gauge-env">?</span></div>`).join('')}</div></div>`,
     line:'라운드마다 배수가 공개되고, 모두 0부터 100 사이 숫자 하나를 몰래 냅니다.',memo:'배수는 ×0.5·0.6·0.7·0.8 중 하나입니다.'},
    {art:`<div class="gauge-eq"><span>(모두의 숫자 + 딜러 <b>50</b>) 평균</span><span>× 배수</span><b class="gauge-eqt">= 목표</b></div>`,
     line:'딜러도 늘 50을 냅니다. 모두의 평균에 배수를 곱한 값이 목표입니다.',memo:'예) 셋이 10·20·30, 딜러 50 → 평균 27.5 × 0.6 = 목표 16.5'},
    {art:`<div class="gauge-pts"><div><b>+3</b><span>가장 가까움</span></div><div><b>+1</b><span>나머지</span></div><div class="gauge-neg"><b>−2</b><span>가장 멂</span></div></div>`,
     line:'목표에 가장 가까우면 3점을 얻고, 가장 멀면 2점을 잃습니다. 나머지는 모두 1점입니다.',memo:'거리가 같으면 그 자리 점수를 똑같이 나눕니다.'},
    {art:`<div class="gauge-pts"><div class="gauge-void"><b>14</b><span>무효</span></div><div class="gauge-void"><b>14</b><span>무효</span></div><div><b>15</b><span>+3</span></div></div>`,
     line:'가장 가까운 숫자를 둘 이상이 내면 그 사람들은 무효, 0점입니다.',memo:'그다음 가까운 사람이 1등이 됩니다.'},
    {art:`<div class="tlw"><div class="castrow">${CAST.map(p=>mono(p)).join('')}</div><div class="kick">PLAYERS 8</div></div>`,line:'그럼, 게임을 시작하겠습니다.',memo:'지난 라운드 숫자는 모두 공개됩니다.'},
  ]},
  css:`.gauge-muls{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:5px;margin:2px 0 8px}
.gauge-m{border:1px solid var(--line);border-radius:9px;text-align:center;padding:4px 0 3px;background:#121217}
.gauge-m b{display:block;font-size:14px;font-weight:900;color:var(--gold2);line-height:1.2}
.gauge-m i{display:block;font-style:normal;font-size:11px;color:var(--mu);min-height:14px}
.gauge-m.on{border-color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.3)}
.gauge-m.dim b{color:var(--mu)}
.gauge-ps{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin-bottom:8px}
.gauge-p{border:1px solid rgba(255,255,255,.07);border-radius:10px;padding:5px 3px 4px;text-align:center;background:rgba(255,255,255,.02);position:relative}
.gauge-p .mono{margin:0 auto 1px}
.gauge-p .nm{font-size:11.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gauge-p .st{font-size:11px;color:var(--mu)}.gauge-p .st b{color:var(--gold2)}
.gauge-p .bd{position:absolute;top:-7px;right:3px;font-size:11px;font-weight:900;background:var(--mu);color:#1a140a;border-radius:6px;padding:0 5px;line-height:16px}
.gauge-p.gauge-me{border-color:rgba(236,210,154,.35)}
.gauge-p.gauge-1{border-color:var(--gold2)}.gauge-p.gauge-1 .bd{background:var(--gold2)}
.gauge-p.gauge-2 .bd{background:var(--gold)}
.gauge-p.gauge-far{border-color:var(--red)}.gauge-p.gauge-far .bd{background:var(--red);color:#fff}
.gauge-p.gauge-void{opacity:.55}.gauge-p.gauge-void .bd{text-decoration:line-through}
.gauge-g{border:1px solid var(--line);border-radius:12px;padding:6px 12px 6px;background:#101014;margin-bottom:6px}
.gauge-dots{position:relative;height:44px;margin:0 0 2px}
.gauge-dot{position:absolute;width:10px;height:10px;margin-left:-5px;border-radius:50%;background:var(--c);border:1px solid rgba(0,0,0,.5)}
.gauge-dot.gauge-dme{box-shadow:0 0 0 2px var(--gold2)}
.gauge-dot.gauge-x{opacity:.35}
.gauge-trk{position:relative;height:10px;border-radius:6px;background:linear-gradient(90deg,#1c1c23,#25252e);border:1px solid var(--line)}
.gauge-fill{position:absolute;left:0;top:0;bottom:0;border-radius:6px;background:linear-gradient(90deg,rgba(201,164,92,.15),rgba(201,164,92,.45))}
.gauge-mk{position:absolute;top:-4px;bottom:-4px;width:0;border-left:2px solid var(--mu)}
.gauge-house{border-left:2px dashed var(--mu);opacity:.7}
.gauge-avg{border-left-color:#8f8fa0}
.gauge-tg{border-left:3px solid var(--gold2);top:-7px;bottom:-7px;box-shadow:0 0 8px rgba(236,210,154,.6)}
.gauge-sc{display:flex;justify-content:space-between;font-size:11px;color:var(--mu);margin-top:4px}
.gauge-lg{font-size:12px;color:var(--mu);text-align:center;margin-top:1px}.gauge-lg b{color:var(--gold2)}
.gauge-nums{display:flex;flex-wrap:wrap;gap:4px;justify-content:center;margin-bottom:4px}
.gauge-n{display:inline-flex;align-items:center;gap:3px;border:1px solid var(--line);border-radius:999px;padding:1px 7px 1px 2px;font-size:12px}
.gauge-n b{color:var(--gold2)}.gauge-n i{font-style:normal;font-size:11px;color:var(--mu)}
.gauge-n.gauge-n1{background:linear-gradient(180deg,var(--gold2),var(--gold));border-color:var(--gold2);color:#1a140a}.gauge-n.gauge-n1 b,.gauge-n.gauge-n1 i{color:#1a140a}
.gauge-n.gauge-n2{border:2px solid var(--gold)}
.gauge-n.gauge-nf{border-color:var(--red)}.gauge-n.gauge-nf i{color:var(--red)}
.gauge-n.gauge-nx{opacity:.45;text-decoration:line-through}
.gauge-pick{display:flex;align-items:center;justify-content:center;gap:8px;margin-top:8px}
.gauge-pm{width:46px;height:46px;border-radius:50%;border:1px solid var(--line);background:#15151a;color:var(--gold2);font-size:16px;font-weight:800}
.gauge-pm:disabled{opacity:.3}
.gauge-v{display:block;font-size:34px;font-weight:900;color:var(--gold2);text-align:center;min-width:64px;line-height:1.1}
.gauge-sl{display:block;width:100%;height:40px;margin:2px 0 0;accent-color:#c9a45c}
.gauge-tip{font-size:11.5px;color:var(--mu);text-align:center;padding-bottom:8px}
.gauge-demo{display:grid;gap:14px;justify-items:center}
.gauge-mul.big{font-size:40px;font-weight:900;color:var(--gold2)}
.gauge-envs{display:flex;gap:22px}.gauge-envs>div{display:grid;gap:8px;justify-items:center}
.gauge-env{width:46px;height:32px;border:1px solid var(--line);border-radius:6px;display:grid;place-items:center;font-weight:900;color:var(--gold2);background:#15151a}
.gauge-eq{display:grid;gap:8px;text-align:center;font-size:15px;color:var(--mu)}.gauge-eq b{color:var(--gold2)}.gauge-eq .gauge-eqt{font-size:26px}
.gauge-pts{display:flex;gap:12px}
.gauge-pts>div{width:78px;border:1px solid var(--line);border-radius:10px;padding:8px 0;text-align:center}
.gauge-pts b{display:block;font-size:24px;font-weight:900;color:var(--gold2)}.gauge-pts span{font-size:12px;color:var(--mu)}
.gauge-pts .gauge-neg{border-color:var(--red)}.gauge-pts .gauge-neg b{color:var(--red)}
.gauge-pts .gauge-void{opacity:.5}.gauge-pts .gauge-void b{text-decoration:line-through}
@media (max-height:740px){.gauge-m i{display:none}.gauge-p .nm{display:none}.gauge-ps{margin-bottom:5px}.gauge-muls{margin-bottom:5px}.gauge-pick{margin-top:4px}.gauge-v{font-size:30px}.gauge-pm{width:44px;height:44px}}`,
  async play(ctx){
    // 아직 안 나온 라운드 배수는 숨긴 무작위 ctx.hs로: 혼자면 ctx.R 그대로, 온라인은 방장 기기만 알고 친구 기기는 null
    const S=gaNew(ctx.R,ctx.players,await ctx.hs('dl')),me=S.P.find(p=>p.me),info=id=>ctx.players.find(p=>p.id===id),n=S.P.length;
    const NM=id=>{const v=info(id).name;return id==='me'&&v==='나'?'당신':v};
    ctx.body.innerHTML=`<div class="gauge-muls"></div><div class="gauge-ps"></div><div class="gauge-g"></div><div class="gauge-nums"></div>`;
    ctx.body.appendChild(ctx.talk);
    const inBox=document.createElement('div');ctx.body.appendChild(inBox);
    const $q=c=>ctx.body.querySelector(c),muls=$q('.gauge-muls'),ps=$q('.gauge-ps'),gg=$q('.gauge-g'),nums=$q('.gauge-nums');
    ps.style.gridTemplateColumns=`repeat(${Math.min(4,n)},minmax(0,1fr))`;
    const line=async(id,t)=>{ctx.say(id,t);await ctx.wait(900+40*t.length)};
    const place=(r,id)=>r.bust.includes(id)?'void':r.groups[0]&&r.groups[0].includes(id)&&r.first.length?'1':r.got[id]<0?'far':r.got[id]>0?'2':'';
    const drawMuls=()=>{muls.innerHTML=S.muls.map((m,i)=>{const h=S.hist[i],cur=i===S.round;
      return`<div class="gauge-m${cur?' on':i>S.round?' dim':''}"><b>${m!=null&&(i<=S.round||h)?MUL(m):'?'}</b><i>${h?fmt(h.got.me??0):''}</i></div>`}).join('')};
    const drawPs=r=>{ps.innerHTML=S.P.map(p=>{const q=info(p.id),pl=r?place(r,p.id):'';
      return`<div class="gauge-p${p.me?' gauge-me':''}${pl?' gauge-'+pl:''}">${r?`<span class="bd">${r.x[p.id]}</span>`:''}${mono(q,1)}<div class="nm">${esc(q.name)}</div><div class="st"><b>${p.score}</b>점</div></div>`}).join('')};
    const drawNums=r=>{if(!r){nums.innerHTML='';return}
      const ids=[...r.groups.flat(),...r.bust];
      nums.innerHTML=ids.map(id=>{const pl=place(r,id),c=pl==='void'?'nx':pl==='1'?'n1':pl==='2'?'n2':pl==='far'?'nf':'';
        return`<span class="gauge-n${c?' gauge-'+c:''}">${mono(info(id),1)}<b>${r.x[id]}</b><i>${pl==='void'?'무효':fmt(r.got[id])}</i></span>`}).join('')};
    const last=()=>S.hist[S.hist.length-1];
    drawMuls();drawPs();gg.innerHTML=gaugeBar(null,info);
    ctx.card({kick:'GAME 17',big:'모두의 눈금',sm:`${GA_ROUNDS}라운드 · 딜러는 늘 50`});
    await ctx.wait(1900);
    while(S.round<GA_ROUNDS){
      // 이번 배수 공개: 심판 값으로(친구 기기는 이때 앎). 네 가지가 한 번씩 나올 자리가 남는지 검사
      const k=S.round+1,m=S.muls[S.round]=await ctx.act(null,'m'+k,()=>gaMul(S),{ok:v=>GA_MULS.includes(v)&&GA_MULS.filter(x=>x!==v&&!S.muls.slice(0,S.round).includes(x)).length<=GA_ROUNDS-k});
      ctx.pill(`${k}/${GA_ROUNDS} · ${MUL(m)}`);drawMuls();ctx.picked(null);
      await line(null,`${k}번째 라운드, 배수는 ${MUL(m)}입니다.`);
      // 봇 한마디: 사람 자리(온라인)는 뺌
      {const TR=rng((ctx.seed^Math.imul(k,0x9E3779B1))>>>0);for(const t of shuffle(S.P.filter(p=>!p.me&&p.type!=='human'),TR).slice(0,TR()<.5?1:2)){const L=LINES[t.type]||['…'];await line(t.id,L[Math.floor(TR()*L.length)])}} // 대사는 판 시드+라운드로 — 온라인 기기마다 같게(12-20 고칠 목록 7번)
      // 봇 숫자는 내 숫자를 보기 전에 정한다(지난 라운드 기록만 씀). 온라인: 숫자는 모두 몰래 동시에(ctx.act secret, 내 것부터), 봇 자리는 방장 기기만 계산
      const BR=await ctx.hs('gb'+k),picks={},pre={},gk='g'+k,gok=v=>Number.isInteger(v)&&v>=0&&v<=GA_MAX;if(BR)for(const p of S.P)if(!p.me&&p.type!=='human')pre[p.id]=gaBot(S,p,BR); // 친구 기기(BR=null)는 봇 숫자를 정하지 않음
      const mine=await ctx.act(me.id,gk,ctx.auto?async()=>{await ctx.wait(100);return gaBot(S,me)}:()=>ctx.input(res=>{ // 관전이면 내 자리 봇도 제 성격대로(12-18 점검 17번)
        let v=last()?Math.round(last().target):25;
        inBox.innerHTML=`<div class="gauge-pick"><button class="gauge-pm" data-d="-5" aria-label="5 빼기">−5</button><button class="gauge-pm" data-d="-1" aria-label="1 빼기">−1</button><b class="gauge-v"></b><button class="gauge-pm" data-d="1" aria-label="1 더하기">+1</button><button class="gauge-pm" data-d="5" aria-label="5 더하기">+5</button></div><input class="gauge-sl" type="range" min="0" max="${GA_MAX}" step="1" aria-label="낼 숫자"><div class="gauge-tip">(모두 + 딜러 50) 평균 ${MUL(m)} · 1등 숫자가 겹치면 무효</div>`;
        const sl=inBox.querySelector('.gauge-sl'),draw=()=>{v=gaClamp(v);inBox.querySelector('.gauge-v').textContent=v;sl.value=v;const b=inBox.querySelectorAll('.gauge-pm');b[0].disabled=b[1].disabled=v<=0;b[2].disabled=b[3].disabled=v>=GA_MAX};
        inBox.onclick=e=>{const t=e.target.closest('button');if(t&&t.dataset.d){v+=+t.dataset.d;draw()}};
        sl.oninput=()=>{v=+sl.value;draw()};
        draw();ctx.hint('0~100 숫자 하나를 몰래 내세요.');
        ctx.bar.innerHTML='<button class="btn">이 숫자로 내기</button>';ctx.bar.firstChild.onclick=()=>res(gaClamp(v));
        // 12-20: 키 작은 화면(아이폰 SE 사파리처럼 세로 약 550px)은 아래에 붙은 단추 줄이 막대를 덮어 단추를 잘못 누름 → 덮이면 그만큼만 내려 막대·단추 사이 틈을 늘 같게
        const cov=inBox.getBoundingClientRect().bottom-ctx.bar.getBoundingClientRect().top;if(cov>0)scrollBy(0,cov);
      }),{secret:true,ok:gok});
      inBox.innerHTML='';ctx.hint('');ctx.bar.innerHTML='';
      picks.me=gaClamp(mine);ctx.picked('me');
      // 남은 봇이 한 명씩 고르는 모습 → 모두 고르면 공개(남의 사람 자리는 그 사람 숫자를 기다림. 시간이 지나 봇이 맡으면 그때 계산)
      let ch=Promise.resolve();
      await Promise.all(shuffle(S.P.filter(p=>!p.me),ctx.R).map(p=>ctx.act(p.id,gk,()=>ch=ch.then(()=>ctx.think(p.id,700+ctx.R()*500)).then(()=>p.id in pre?pre[p.id]:gaBot(S,p,BR||S.R)),{secret:true,ok:gok})
        .then(v=>{picks[p.id]=v;ctx.picked(p.id)})));
      await ctx.wait(500);
      const r=gaPlay(S,picks),end=S.round>=GA_ROUNDS;
      gg.innerHTML=gaugeBar(r,info);drawPs(r);drawNums(r);drawMuls();ctx.turn(null,`목표 ${r1(r.target)}`);
      const mp=place(r,'me');
      ctx.flash(mp==='void'?'무효':fmt(r.got.me),mp==='1'?'good':mp==='far'||mp==='void'?'bad':'',`내 숫자 ${r.x.me} · 목표 ${r1(r.target)}`);
      await ctx.wait(600);
      await line(null,`평균 ${r1(r.mean)}, 목표는 ${r1(r.target)}입니다.`);
      if(r.bust.length){const vs=[...new Set(r.bust.map(id=>r.x[id]))].sort((a,b)=>a-b);const lw=String(vs[vs.length-1]);await line(null,`${vs.slice(0,-1).map(v=>v+', ').join('')}${jo(lw,'은','는')} 겹쳐서 무효입니다.`)}
      if(r.first.length)await line(null,`가장 가까운 ${r.first.map(NM).join(', ')}, ${fmt(r.got[r.first[0]])}점입니다.`);
      else if(r.groups.length)await line(null,'모두 거리가 같아 점수가 없습니다.');
      const far=r.groups.length>1?r.groups[r.groups.length-1]:[];
      if(far.length&&r.got[far[0]]<0)await line(null,`가장 먼 ${far.map(NM).join(', ')}, ${fmt(r.got[far[0]])}점입니다.`);
      if(ctx.auto)await ctx.wait(100);
      else await ctx.input(res=>{ctx.bar.innerHTML=`<button class="btn">${end?'결과 보기':'다음 라운드'}</button>`;ctx.bar.firstChild.onclick=()=>res()});
      ctx.bar.innerHTML='';drawNums(null);
    }
    // 끝 순위(같으면 추첨)는 심판 값으로 — 온라인 기기마다 같게. 남이 보낸 순서는 점수·가장 가까움 순서가 맞는지 검사
    const cmp=(a,b)=>b.score-a.score||b.firsts-a.firsts,ix=await ctx.act(null,'rk',()=>gaRank(S).map(id=>S.P.findIndex(p=>p.id===id)),
      {ok:v=>Array.isArray(v)&&v.length===S.P.length&&new Set(v).size===v.length&&v.every((i,j)=>Number.isInteger(i)&&i>=0&&i<S.P.length&&(!j||cmp(S.P[v[j-1]],S.P[i])<=0))});
    const order=ix.map(i=>S.P[i].id),score={};for(const p of S.P)score[p.id]=p.score;
    const voids=S.hist.filter(h=>h.bust.includes('me')).length,dist=S.hist.reduce((a,h)=>a+Math.abs(h.x.me-h.target),0)/S.hist.length;
    // 판 기록: 라운드마다 목표·1등·내 숫자(숫자는 판 중에 다 공개되니 한 줄 요약)
    const RN=id=>id==='me'?'나':info(id).name;
    const review=S.hist.map(h=>{const f=h.first.length?h.first.slice(0,2).map(id=>`${RN(id)} ${h.x[id]}`).join('·')+(h.first.length>2?' 외':''):'없음';
      return`${h.round}R ×${h.mul} 목표 ${r1(h.target)} · 1등 ${f}`+(h.first.includes('me')?` ${fmt(h.got.me)}`:` · 나 ${h.x.me} ${h.bust.includes('me')?'무효':fmt(h.got.me)}`)});
    ctx.done({order,tie:gaTie(S,order),score,unit:'점',mine:[['점수',me.score],['가장 가까움',me.firsts+'번'],['무효',voids+'번'],['평균 거리',r1(dist)]],review});
  }
});
})();
