(()=>{
// CORE START — 나누고 고르기 규칙(화면과 상관없음, sim/halves.test.js가 이 구간을 읽는다)
const HV_G=6,HV_RN=6,HV_LO=-3,HV_HI=5,HV_SEE=2,HV_MU=(HV_LO+HV_HI)/2,HV_F=(1<<HV_G)-1; // 보석 6개(-3~+5), 6판, 각자 2개씩 몰래 봄
const hvIn=(m,i)=>(m>>i&1)===1; // m: 왼쪽 무더기에 든 보석(비트), i번 보석이 왼쪽인가
const hvCnt=m=>{let c=0;for(let i=0;i<HV_G;i++)c+=m>>i&1;return c};
const hvOk=m=>Number.isInteger(m)&&m>=0&&m<=HV_F;
// 한 판 보석: v 값, see[p] = p가 몰래 본 칸 2개(서로 다른 칸, 남은 2개는 아무도 모름). 누가 어느 칸을 봤는지는 서로 모른다
function hvDeal(R){const v=[],p=shuffle([...Array(HV_G).keys()],R);for(let i=0;i<HV_G;i++)v.push(HV_LO+Math.floor(R()*(HV_HI-HV_LO+1)));return{v,see:[p.slice(0,HV_SEE),p.slice(HV_SEE,2*HV_SEE)]}}
const hvKn=(g,p)=>{const k={};for(const i of g.see[p])k[i]=g.v[i];return k};
// 어림값: 아는 보석은 값, 모르는 보석은 평균(1). left=true면 왼쪽 무더기
const hvEst=(kn,m,left)=>{let s=0;for(let i=0;i<HV_G;i++)if(hvIn(m,i)===left)s+=i in kn?kn[i]:HV_MU;return s};
const hvSum=(v,m,left)=>{let s=0;for(let i=0;i<HV_G;i++)if(hvIn(m,i)===left)s+=v[i];return s};
const hvFlip=(R,m)=>R()<.5?m:HV_F^m; // 왼쪽·오른쪽은 아무 뜻 없음
// ── 나누기(돌려줌: 왼쪽 무더기 비트) ──
// 반반: 아는 값 기준 두 무더기 어림이 가장 비슷하게(only33=3:3만)
function hvEqSet(kn,only33){let best=1e9,o=[];for(let m=1;m<HV_F;m++){if(only33&&hvCnt(m)!==HV_G>>1)continue;const d=Math.abs(hvEst(kn,m,true)-hvEst(kn,m,false));if(d<best-1e-9){best=d;o=[m]}else if(d<best+1e-9)o.push(m)}return o}
const hvDivEq=(kn,R,only33)=>{const o=hvEqSet(kn,only33);return o[Math.floor(R()*o.length)]};
// 미끼: 내가 아는 나쁜 보석을 모르는 것들과 큰 무더기로, 아는 좋은 보석은 작은 무더기로
function hvLureBase(kn){const good=[],rest=[];for(let i=0;i<HV_G;i++)(i in kn&&kn[i]>HV_MU?good:rest).push(i);let m=0;for(const i of rest)m|=1<<i;return{m,good,unk:rest.filter(i=>!(i in kn))}}
function hvDivLure(kn,R){const{m,good,unk}=hvLureBase(kn);return hvFlip(R,good.length?m:m&~(1<<unk[Math.floor(R()*unk.length)]))}
// 이상한 나누기: 아는 게 나쁘면 6:0으로 통째 넘기기, 좋으면 가장 좋은 하나만 따로(5:1)
function hvDivOdd(kn,R){const ks=Object.keys(kn).map(Number),s=ks.reduce((a,i)=>a+kn[i],0);
  if(s<HV_SEE*HV_MU)return hvFlip(R,HV_F);const b=ks.sort((a,c)=>kn[c]-kn[a])[0];return hvFlip(R,HV_F^(1<<b))}
// ── 고르기(돌려줌: true=왼쪽 무더기를 가져감) ──
const hvChEV=(kn,m,R)=>{const a=hvEst(kn,m,true),b=hvEst(kn,m,false);return a>b||a===b&&R()<.5};
const hvChBig=(kn,m,R)=>{const c=2*hvCnt(m);return c!==HV_G?c>HV_G:hvChEV(kn,m,R)};
const hvChGood=(kn,m,R)=>{let a=0,b=0;for(const i in kn)if(kn[i]>HV_MU)hvIn(m,+i)?a++:b++;return a!==b?a>b:hvChEV(kn,m,R)};
// 읽는 고르기: 상대가 본 2칸과 모르는 값을 표본으로 깔고, 그 세계의 상대가 이 나누기를 할 법한 만큼 무게를 준다
// (상대 모형: 반반 50% · 미끼 30% · 이상한 나누기 10% · 아무렇게 10%). 무게 준 평균이 큰 무더기를 가져간다
const HV_MIX={eq:.5,lure:.3,odd:.1,any:.1};
function hvLike(kd,m,mix=HV_MIX){
  const eq=hvEqSet(kd),pe=eq.filter(x=>x===m).length/eq.length,e3=mix.eq33?hvEqSet(kd,true):null,p3=e3?e3.filter(x=>x===m).length/e3.length:0;
  const{m:lm,good,unk}=hvLureBase(kd);let pl=0;
  if(good.length)pl=(m===lm||m===(HV_F^lm))?.5:0;else for(const u of unk){const x=lm&~(1<<u);if(m===x||m===(HV_F^x))pl+=.5/unk.length}
  const ks=Object.keys(kd).map(Number),s=ks.reduce((a,i)=>a+kd[i],0);let po=0;
  if(s<HV_SEE*HV_MU)po=m===HV_F||m===0?.5:0;else{const b=ks.sort((a,c)=>kd[c]-kd[a])[0],x=HV_F^(1<<b);po=m===x||m===(HV_F^x)?.5:0}
  return(mix.eq||0)*pe+(mix.eq33||0)*p3+(mix.lure||0)*pl+(mix.odd||0)*po+(mix.any||0)/(HV_F+1)}
function hvChInf(kn,m,R,S=160,mix=HV_MIX){
  const unk=[];for(let i=0;i<HV_G;i++)if(!(i in kn))unk.push(i);
  let W=0,L=0,Rt=0;
  for(let s=0;s<S;s++){const v={...kn};for(const i of unk)v[i]=HV_LO+Math.floor(R()*(HV_HI-HV_LO+1));
    const sh=shuffle(unk.slice(),R),kd={};for(const i of sh.slice(0,HV_SEE))kd[i]=v[i];
    const w=hvLike(kd,m,mix);W+=w;let a=0,b=0;for(let i=0;i<HV_G;i++)hvIn(m,i)?a+=v[i]:b+=v[i];L+=w*a;Rt+=w*b}
  return L>Rt||L===Rt&&R()<.5}
// 생각하는 나누기: 상대가 아는 칸·값을 표본으로 놓고, 상대가 '어림값 큰 쪽'(70%)이나 '아는 좋은 보석 쪽'(30%)을 고른다고 볼 때 내 몫 기대가 가장 큰 나누기
function hvDivMC(kn,R,S=100,noise=.4,cm={ev:.7,good:.3}){
  const unk=[];for(let i=0;i<HV_G;i++)if(!(i in kn))unk.push(i);
  const ws=[];for(let s=0;s<S;s++){const v={...kn};for(const i of unk)v[i]=HV_LO+Math.floor(R()*(HV_HI-HV_LO+1));const kc={};for(const i of shuffle(unk.slice(),R).slice(0,HV_SEE))kc[i]=v[i];ws.push({v,kc})}
  let best=-1e9,bm=0;
  for(let m=0;m<=HV_F;m++){let t=0;
    for(const{v,kc}of ws){const a=hvEst(kc,m,true),b=hvEst(kc,m,false);let g1=0,g2=0;for(const i in kc)if(kc[i]>HV_MU)hvIn(m,+i)?g1++:g2++;
      const c=2*hvCnt(m),ev=a>b?1:a<b?0:.5,pL=(cm.ev||0)*ev+(cm.good||0)*(g1>g2?1:g1<g2?0:ev)+(cm.big||0)*(c>HV_G?1:c<HV_G?0:ev)+(cm.any||0)*.5,sl=hvSum(v,m,true),sr=hvSum(v,m,false);t+=pL*sr+(1-pL)*sl}
    const e=t/S+(R()-.5)*noise;if(e>best){best=e;bm=m}}
  return bm}
// ── 봇 성격: 나누기·고르기 방법을 판마다 이 비율로 섞는다(늘 같은 수면 사람이 1~2판에 읽는다)
// 12-07 고르기에 '읽기'를 섞음: 섞기 전엔 단순한 '미끼 나누기+아는 좋은 보석 쪽'이 봇 평균 55%(기준선)였다 → 53% ──
const HV_BOT={
  greedy:{div:{lure:.55,eq:.45},ch:{big:.3,ev:.35,inf:.35}},          // 욕심: 큰 미끼 무더기에 나쁜 걸 숨김, 고를 땐 큰 무더기
  safe:{div:{eq:1},ch:{ev:.75,inf:.25}},                                   // 짠돌이: 아는 값 반반
  calc:{div:{mc:.75,eq:.25},ch:{inf:.8,ev:.2}},                  // 계산: 기대값, 나눈 모양을 읽음
  bluff:{div:{odd:.4,lure:.2,eq:.4},ch:{ev:.5,inf:.3,any:.2}},        // 허세: 6:0·5:1 같은 이상한 나누기
  loyal:{div:{eq33:1},ch:{ev:.55,inf:.45}},                                // 의리: 늘 3:3
  fox:{div:{mc:.55,lure:.3,eq:.15},ch:{inf:.8,good:.2}},         // 여우: 상대가 아는 칸을 추리해 반대로
  coward:{div:{eq:1},ch:{good:.7,inf:.15,ev:.15}},                      // 겁쟁이: 내가 아는 좋은 보석 쪽
};
const HV_DIV={eq:(kn,R)=>hvDivEq(kn,R),eq33:(kn,R)=>hvDivEq(kn,R,true),lure:hvDivLure,odd:hvDivOdd,mc:(kn,R)=>hvDivMC(kn,R)};
const HV_CH={ev:hvChEV,big:hvChBig,good:hvChGood,inf:(kn,m,R)=>hvChInf(kn,m,R),any:(kn,m,R)=>R()<.5};
const hvMix=(o,R)=>{const k=Object.keys(o);return k[pickW(k.map(x=>o[x]),R)]};
const hvAgent=type=>{const b=HV_BOT[type]||HV_BOT.calc;return{div:(kn,R)=>HV_DIV[hvMix(b.div,R)](kn,R),ch:(kn,m,R)=>HV_CH[hvMix(b.ch,R)](kn,m,R)}};
// 상대 성격의 버릇 모형: 나누기는 mc→미끼로, 고르기는 inf→어림값으로 어림잡고 아무렇게 5%를 더한다
function hvModel(type){const b=HV_BOT[type]||HV_BOT.calc,dm={any:.05},cm={any:.05};
  for(const k in b.div){const t=k==='mc'?'lure':k;dm[t]=(dm[t]||0)+.95*b.div[k]}
  for(const k in b.ch){const t=k==='inf'?'ev':k;cm[t]=(cm[t]||0)+.95*b.ch[k]}
  return{dm,cm}}
// 시험의 '생각하는 사람' 잣대: 상대 성격을 알면 그 버릇으로, 모르면 일반 모형으로 읽는다
const hvThink=type=>{const M=type?hvModel(type):{dm:HV_MIX,cm:{ev:.7,good:.3}};return{div:(kn,R)=>hvDivMC(kn,R,100,.4,M.cm),ch:(kn,m,R)=>hvChInf(kn,m,R,160,M.dm)}};
const HV_THINK=hvThink();
// 한 판 결과: 고른 사람이 고른 무더기, 나눈 사람이 남은 무더기
function hvRound(g,d,m,left){const c=1-d,got=[0,0];got[c]=hvSum(g.v,m,left);got[d]=hvSum(g.v,m,!left);return got}
// 한 경기: 6판, 나누는 사람 번갈아(첫 판은 무작위). 합이 같으면 마지막 판에 고른 사람이 이김
const hvWinner=(tot,lastCh)=>tot[0]>tot[1]?0:tot[0]<tot[1]?1:lastCh;
function hvMatch(R,ag){const tot=[0,0],log=[];let d=R()<.5?0:1;
  for(let r=0;r<HV_RN;r++){const g=hvDeal(R),m=ag[d].div(hvKn(g,d),R);if(!hvOk(m))throw new Error('잘못된 나누기 '+m);
    const left=!!ag[1-d].ch(hvKn(g,1-d),m,R),got=hvRound(g,d,m,left);tot[0]+=got[0];tot[1]+=got[1];log.push({d,m,left,got,g});d=1-d}
  const lastCh=1-log[HV_RN-1].d;return{w:hvWinner(tot,lastCh),tot,log,tie:tot[0]===tot[1]}}
// 판 기록: 판마다 보석 값 전부, 누가 어느 보석을 몰래 봤는지, 나눈 모양과 고른 쪽. log=hvMatch의 log 모양, nm=[이름0, 이름1]
function hvReview(log,nm){
  const o=[`몰래 본 보석: ( ) ${nm[0]} · [ ] ${nm[1]}`];
  log.forEach((x,k)=>{const gem=i=>{const t='ABCDEF'[i]+fmt(x.g.v[i]);return x.g.see[0].includes(i)?`(${t})`:x.g.see[1].includes(i)?`[${t}]`:t},
    pile=lf=>[...Array(HV_G).keys()].filter(i=>hvIn(x.m,i)===lf).map(gem).join(' ')||'없음';
    o.push(`${k+1}판 ${nm[x.d]} 나눔 · ${nm[1-x.d]} ${x.left?'왼쪽':'오른쪽'} → ${nm[0]} ${fmt(x.got[0])} : ${nm[1]} ${fmt(x.got[1])}`);
    o.push(`  왼쪽 ${pile(true)} | 오른쪽 ${pile(false)}`)});
  return o;
}
const EXPORT={hvReview,HV_F,HV_G,HV_RN,HV_LO,HV_HI,HV_SEE,HV_MU,HV_BOT,HV_MIX,HV_DIV,HV_CH,HV_THINK,hvModel,hvThink,hvIn,hvCnt,hvOk,hvDeal,hvKn,hvEst,hvSum,hvFlip,hvEqSet,hvDivEq,hvLureBase,hvDivLure,hvDivOdd,hvChEV,hvChBig,hvChGood,hvLike,hvChInf,hvDivMC,hvMix,hvAgent,hvRound,hvWinner,hvMatch};
// CORE END

// 대사: 0 시작, 1 나눌 때, 2 고를 때, 3 더 받았을 때, 4 덜 받았을 때
const HV_TALK={
  greedy:['보석은 전부 내 거야.','골라 봐. 큰 게 좋지?','많은 쪽이 내 거야!','하하, 많이 챙겼다!','이건 계산 밖인데…'],
  safe:['반반이면 충분해요.','공평하게 나눴어요.','이쪽이 확실해요.','휴, 다행이에요.','아이고, 손해네요.'],
  calc:['기댓값대로 갑니다.','어느 쪽이든 같습니다.','이쪽 기댓값이 큽니다.','예상대로입니다.','흥미로운 결과군요.'],
  bluff:['이번엔 크게 간다!','자, 마음대로 골라.','이건 안 봐도 알아.','봤지? 내가 이겼어!','…일부러 준 거야.'],
  loyal:['정직하게 나누겠습니다.','셋씩 나눴습니다.','이쪽으로 하겠습니다.','감사히 받겠습니다.','좋은 수였습니다.'],
  fox:['네가 본 게 뭘까?','어디 한번 골라 봐.','그쪽은 함정이지?','걸려들었네.','흠, 이번만 봐준다.'],
  coward:['저, 잘 못해요…','이, 이렇게 나눌게요.','아는 쪽으로 할게요.','어? 많이 받았다!','으앗, 손해다…'],
};
const HV_ABC='ABCDEF';
// 보석 하나: v=보이는 값(null이면 ?), mine=내가 본 보석, op=상대가 본 보석(공개 뒤), c=상대 색
const hvGem=(i,v,o={})=>`<button class="halves-gem${o.mine?' halves-mine':''}${v==null?' halves-hid':v>0?' halves-pos':v<0?' halves-neg':''}" data-i="${i}"${o.dis?' disabled':''} aria-label="${HV_ABC[i]} 보석 ${v==null?'모름':fmt(v)}"><i><b>${v==null?'?':fmt(v)}</b></i><small>${HV_ABC[i]}${o.op?`<em style="--c:${o.c}"></em>`:''}</small></button>`;
const hvDemoPile=(t,gems,sm)=>`<div class="halves-pile"><div class="halves-ph"><b>${t}</b><small>${sm}</small></div><div class="halves-gs">${gems}</div></div>`;

LS.register({
  id:'halves',title:'나누고 고르기',cat:'cliff',players:2,range:[2,2],
  desc:'한 사람이 보석을 둘로 나누고, 다른 사람이 한 무더기를 골라요. 서로 아는 보석이 달라요.',
  sim(R,players){const ag=players.map(p=>p.type?hvAgent(p.type):HV_THINK),r=hvMatch(R,ag),w=players[r.w],l=players[1-r.w];
    return{order:[w.id,l.id],score:{[players[0].id]:r.tot[0],[players[1].id]:r.tot[1]}}},
  goal:"6판 동안 보석 합을 더 많이 모으기",
  core:["나누는 사람이 보석 6개를 두 무더기로 나눠요.","고르는 사람이 한 무더기를 가져가고, 남은 건 나눈 사람 몫.","나는 2개, 상대는 다른 2개의 값만 몰래 알아요."],
  rules:`<ol><li>판마다 보석 ${HV_G}개를 엎어 둬요. 값은 ${HV_LO}~${fmt(HV_HI)} 사이예요.</li>
<li>나는 그중 <b>${HV_SEE}개</b>, 상대는 <b>다른 ${HV_SEE}개</b>의 값을 몰래 봐요. 남은 ${HV_G-2*HV_SEE}개는 아무도 몰라요. 상대가 어느 보석을 봤는지는 알 수 없어요.</li>
<li><b>나누는 사람</b>이 보석을 두 무더기로 나눠요. 크기는 자유(6:0도 돼요).</li>
<li><b>고르는 사람</b>이 한 무더기를 가져가고, 남은 무더기는 나눈 사람 몫이에요.</li>
<li>역할을 번갈아 <b>${HV_RN}판</b>. 보석 값의 합이 큰 사람이 이겨요.</li>
<li>합이 같으면 <b>마지막 판에 고른 사람</b>이 이겨요. 첫 판에 나누는 사람은 무작위예요.</li></ol>`,
  intro:{kick:'CLIFF 13',slides:[
    {art:`<div class="tcard"><div class="kick">CLIFF 13</div><div class="tt serif">나누고 고르기</div><div class="ts">CLIFF · 1:1</div><div class="ln2"></div></div>`,
     line:'벼랑 끝 탈락전, 나누고 고르기를 소개하겠습니다.'},
    {art:`<div class="halves-row">${[null,4,null,null,-2,null].map((v,i)=>hvGem(i,v,{mine:v!=null,dis:1})).join('')}</div>`,
     line:`판마다 보석 ${HV_G}개를 엎어 둡니다. 값은 ${HV_LO}부터 ${fmt(HV_HI)}까지입니다.`,memo:`당신은 ${HV_SEE}개, 상대는 다른 ${HV_SEE}개의 값만 몰래 봅니다. 상대가 어느 것을 봤는지는 모릅니다.`},
    {art:`<div class="halves-piles halves-demo">${hvDemoPile('왼쪽',[0,2,3,4].map(i=>hvGem(i,i===4?-2:null,{mine:i===4,dis:1})).join(''),'아는 합 -2 · 모름 3')}${hvDemoPile('오른쪽',hvGem(1,4,{mine:1,dis:1})+hvGem(5,null,{dis:1}),'아는 합 +4 · 모름 1')}</div>`,
     line:'나누는 사람이 보석을 두 무더기로 나눕니다. 크기는 자유입니다.',memo:'보석을 누르면 반대쪽 무더기로 옮겨집니다.'},
    {art:`<div class="halves-piles halves-demo">${hvDemoPile('왼쪽',[[0,2],[2,-1],[3,3],[4,-2]].map(([i,v])=>hvGem(i,v,{mine:i===4,op:i===0||i===3,c:'#b59bf6',dis:1})).join(''),'고른 사람 +2')}${hvDemoPile('오른쪽',hvGem(1,4,{mine:1,dis:1})+hvGem(5,1,{dis:1}),'나눈 사람 +5')}</div>`,
     line:'고르는 사람이 한 무더기를 가져가고, 남은 무더기는 나눈 사람이 가집니다.',memo:'공개 때 상대가 봤던 보석에 점이 찍힙니다. 상대의 나누기 버릇을 읽으십시오.'},
    {art:`<div class="tlw"><div class="tl"><span>${HV_RN}판</span>·<span>역할 교대</span></div><div class="tlb">합이 같으면 마지막 판에 고른 사람 승</div></div>`,
     line:'그럼, 게임을 시작하겠습니다.',memo:`역할을 번갈아 ${HV_RN}판, 보석 합이 큰 사람이 이깁니다.`},
  ]},
  css:`
.halves-wrap{display:flex;flex-direction:column;gap:8px}
.halves-info{display:flex;align-items:stretch;gap:6px}
.halves-side{flex:1 1 0;min-width:0;display:flex;align-items:center;gap:6px;border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:4px 7px;transition:border-color .2s,box-shadow .2s}
.halves-side.halves-turn{border-color:var(--gold2);box-shadow:0 0 0 1px rgba(236,210,154,.25),0 0 14px -4px rgba(236,210,154,.5)}
.halves-side div{flex:1;min-width:0;line-height:1.2}
.halves-side b{display:block;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.halves-side small{display:block;font-size:11px;color:var(--mu);white-space:nowrap}
.halves-side em{flex:none;font-style:normal;font-size:17px;font-weight:900;color:var(--gold2)}
.halves-dot{flex:none;width:12px;height:12px;border-radius:50%;background:var(--c)}
.halves-mid{flex:none;display:grid;place-items:center;font-size:11px;font-weight:800;color:var(--gold2);min-width:34px;text-align:center}
.halves-piles{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.halves-pile{min-width:0;border:1px solid var(--line);border-radius:12px;padding:6px 5px 8px;background:rgba(255,255,255,.02);transition:border-color .2s,box-shadow .2s,opacity .2s}
.halves-pile.halves-tap{cursor:pointer}
.halves-pile.halves-all{grid-column:1/-1}
.halves-pile.halves-got{border-color:var(--gold2);box-shadow:0 0 0 1px rgba(236,210,154,.3),0 0 18px -4px rgba(236,210,154,.6)}
.halves-pile.halves-left{opacity:.75}
.halves-ph{display:flex;flex-direction:column;align-items:center;gap:1px;padding:0 3px 5px;text-align:center}
.halves-ph b{font-size:12.5px;color:var(--gold2);white-space:nowrap}
.halves-ph small{font-size:11px;color:var(--mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.halves-gs{display:flex;flex-wrap:wrap;justify-content:center;gap:4px;min-height:66px;align-content:flex-start}
.halves-gem{width:44px;height:62px;border:0;background:none;padding:0;display:flex;flex-direction:column;align-items:center;gap:2px;-webkit-tap-highlight-color:transparent;color:var(--tx)}
.halves-gem i{display:grid;place-items:center;width:44px;height:46px;clip-path:polygon(50% 0,100% 26%,100% 74%,50% 100%,0 74%,0 26%);background:linear-gradient(160deg,#3a3646,#1a1820);font-style:normal;transition:transform .15s}
.halves-gem b{font-size:15px;font-weight:900}
.halves-gem small{font-size:11px;color:var(--mu);display:flex;align-items:center;gap:3px;line-height:12px}
.halves-gem small em{width:7px;height:7px;border-radius:50%;background:var(--c)}
.halves-hid b{color:var(--mu)}
.halves-mine i{background:linear-gradient(160deg,#ecd29a,#8a6a33)}.halves-mine b{color:#1a140a}
.halves-pos:not(.halves-mine) i{background:linear-gradient(160deg,#2f6b4f,#173527)}.halves-pos:not(.halves-mine) b{color:#c9f2dc}
.halves-neg:not(.halves-mine) i{background:linear-gradient(160deg,#7a2c29,#3a1514)}.halves-neg:not(.halves-mine) b{color:#ffd3cf}
.halves-gem:not(:disabled):active i{transform:scale(.92)}
.halves-row{display:flex;gap:4px;flex-wrap:wrap;justify-content:center;max-width:300px}
.halves-demo{width:min(300px,86vw)}
.halves-msg{font-size:13px;color:var(--gold2);text-align:center;min-height:20px}
@media (max-height:700px){.halves-wrap{gap:6px}.halves-gs{min-height:62px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    const PL=ctx.players,me=PL.find(p=>p.me)||PL[0],op=PL.find(p=>p!==me),fl=me===PL[0]?0:1,hum=op.type==='human',ag=hvAgent(op.type),line=k=>(HV_TALK[op.type]||HV_TALK.calc)[k];
    const nm=i=>i?op.name:'당신',ga=i=>i?jo(op.name,'이','가'):'당신이';
    const tot=[0,0],hist=[],log=[];let d=ctx.R()<.5?0:1,r=0,g=null,m=0,kn=null,phase='',got=null,left=null,lastCh=-1;
    // 온라인: 값은 늘 자리 0 기준, 이 기기 화면(0=나)으로는 fl만큼 바꿔 읽는다
    d=fl^await ctx.act(null,'d',()=>d^fl,{ok:v=>v===0||v===1});
    const seeOk=v=>Array.isArray(v)&&v.length===4&&v[0]!==v[1]&&v.every((x,q)=>Number.isInteger(x)&&(q<2?x>=0&&x<HV_G:x>=HV_LO&&x<=HV_HI));
    ctx.body.innerHTML=`<div class="halves-wrap"><div class="halves-info"></div><div class="halves-piles"></div><div class="halves-msg"></div></div>`;
    const wrap=ctx.body.firstChild,info=wrap.querySelector('.halves-info'),piles=wrap.querySelector('.halves-piles'),msg=wrap.querySelector('.halves-msg');
    wrap.appendChild(ctx.talk);
    let sayT=0;
    const say=async(id,t)=>{const w=sayT-Date.now();if(w>0)await ctx.wait(w);ctx.say(id,t);sayT=Date.now()+900+40*t.length};
    const think=async f=>{const w=ctx.think(op.id);await ctx.wait(30);const x=f();await w;return x};
    const side=i=>{const t=phase==='div'&&d===i||phase==='ch'&&d!==i;return`<div class="halves-side${t?' halves-turn':''}"><span class="halves-dot" style="--c:${i?op.c:'#ecd29a'}"></span><div><b>${esc(nm(i))}</b><small>${r<HV_RN?(d===i?'나누는 사람':'고르는 사람'):'끝'}</small></div><em>${fmt(tot[i])}</em></div>`};
    const est=lf=>{let s=0,u=0;for(let i=0;i<HV_G;i++)if(hvIn(m,i)===lf){if(i in kn[0])s+=kn[0][i];else u++}return`아는 합 ${fmt(s)}${u?` · 모름 ${u}`:''}`};
    const draw=()=>{
      info.innerHTML=side(0)+`<div class="halves-mid">${Math.min(r+1,HV_RN)}/${HV_RN}판</div>`+side(1);
      if(!g){piles.innerHTML='';return}
      const shown=i=>phase==='show'?g.v[i]:i in kn[0]?kn[0][i]:null;
      const gem=i=>hvGem(i,shown(i),{mine:i in kn[0],op:phase==='show'&&i in kn[1],c:op.c,dis:phase!=='div'||d!==0});
      const pile=lf=>{const ids=[];for(let i=0;i<HV_G;i++)if(hvIn(m,i)===lf)ids.push(i);
        const who=phase==='show'?(left===lf?1-d:d):-1,cls=phase==='show'?(who===0?' halves-got':' halves-left'):phase==='ch'&&d===1?' halves-tap':'';
        const sm=phase==='show'?`${nm(who)} ${fmt(hvSum(g.v,m,lf))}`:est(lf);
        return`<div class="halves-pile${cls}" data-s="${lf?1:0}"><div class="halves-ph"><b>${lf?'왼쪽':'오른쪽'}</b><small>${esc(sm)}</small></div><div class="halves-gs">${ids.map(gem).join('')}</div></div>`};
      // 36번(12-20): 상대가 나누는 동안엔 가짜 3:3(기본 m) 대신 한 무더기로. 다 나눈 뒤에만 두 무더기가 보인다
      piles.innerHTML=d===1&&(phase==='wait'||phase==='div')?`<div class="halves-pile halves-all"><div class="halves-ph"><b>${esc(ga(1))} 나누는 중…</b><small>다 나누면 고를 수 있어요</small></div><div class="halves-gs">${[...Array(HV_G).keys()].map(gem).join('')}</div></div>`:pile(true)+pile(false);
      ctx.pill(`${Math.min(r+1,HV_RN)}/${HV_RN}판 · ${fmt(tot[0])} : ${fmt(tot[1])}`)};
    // 내가 나누기: 보석을 누르면 반대 무더기로. '이대로 나누기'
    const myDivide=()=>ctx.input(res=>{
      m=0b000111;phase='div';draw();
      msg.textContent='보석을 눌러 무더기를 옮기세요';ctx.hint('보석을 눌러 두 무더기로 나누세요.');
      ctx.bar.innerHTML='<button class="btn">이대로 나누기</button>';
      piles.onclick=e=>{const b=e.target.closest('.halves-gem');if(!b)return;const i=+b.dataset.i;if(!(i>=0&&i<HV_G))return;m^=1<<i;draw()};
      ctx.bar.firstChild.onclick=()=>{if(!hvOk(m))return;piles.onclick=null;ctx.bar.innerHTML='';ctx.hint('');msg.textContent='';res(m)}});
    // 내가 고르기: 무더기를 누르거나 단추
    const myChoose=()=>ctx.input(res=>{
      phase='ch';draw();msg.textContent='가져갈 무더기를 고르세요';ctx.hint('가져갈 무더기를 고르세요.');
      ctx.bar.innerHTML='<button class="btn">왼쪽 가져가기</button><button class="btn">오른쪽 가져가기</button>';
      const fin=v=>{piles.onclick=null;ctx.bar.innerHTML='';ctx.hint('');msg.textContent='';res(v)};
      const[bL,bR]=ctx.bar.querySelectorAll('button');bL.onclick=()=>fin(true);bR.onclick=()=>fin(false);
      piles.onclick=e=>{const p=e.target.closest('.halves-pile');if(p)fin(p.dataset.s==='1')}});
    draw();
    ctx.card({kick:'CLIFF 13',big:'나누고 고르기',sm:`${ga(d)} 먼저 나눕니다 · ${HV_RN}판`});
    await ctx.wait(1900);
    if(!hum)await say(op.id,line(0));
    for(r=0;r<HV_RN;r++){
      g=hvDeal((await ctx.hs('g'+r))||(()=>0)); // 보석은 방장만 아는 무작위로(공개 ctx.R로 만들면 친구 기기가 상대가 본 보석까지 계산했음, 12-18 점검). 친구 기기는 아래에서 아는 것만으로 다시 만든다
      // 본 보석 2개 [번호,번호,값,값]: 그 자리 사람(과 방장)만 안다. 상대 것을 모르는 기기는 아는 것만으로 g를 다시 만든다(판 끝 공개 때 채움)
      const sv=[];for(const s of[0,1]){const j=s^fl;sv[j]=await ctx.act(null,'k'+r+'s'+s,()=>[...g.see[j],...g.see[j].map(i=>g.v[i])],{hide:true,see:PL[s].id,ok:seeOk})}
      if(!sv[1]){g={v:Array(HV_G).fill(null),see:[sv[0].slice(0,2),[]]};g.see[0].forEach((i,q)=>g.v[i]=sv[0][2+q])}
      kn=[hvKn(g,0),hvKn(g,1)];m=0b000111;phase=d?'wait':'div';draw();
      await say(null,`${r+1}판. ${ga(d)} 나누고 ${ga(1-d)} 고릅니다.`);
      // 상대가 나누는 동안 가져가기 단추는 꺼진 채로 보여 두고, 다 나눈 뒤 잠깐 있다 myChoose에서 켠다(36번)
      if(d===1){phase='div';draw();if(!ctx.auto)ctx.bar.innerHTML='<button class="btn" disabled>왼쪽 가져가기</button><button class="btn" disabled>오른쪽 가져가기</button>'}
      m=await ctx.act((d?op:me).id,'m'+r,async()=>d===0?(ctx.auto?(await ctx.wait(200),me.type?hvAgent(me.type).div(kn[0],ctx.R):hvDivMC(kn[0],ctx.R)):await myDivide()):think(()=>ag.div(kn[1],ctx.R)),{ok:hvOk});
      if(d===1&&!hum&&TK(1,r)()<.5)await say(op.id,line(1));
      const c=hvCnt(m);phase='ch';draw();
      await say(null,`${c}개와 ${HV_G-c}개로 나눴습니다.`);
      left=await ctx.act((d?me:op).id,'l'+r,async()=>!!(d===1?(ctx.auto?(await ctx.wait(200),me.type?hvAgent(me.type).ch(kn[0],m,ctx.R):hvChInf(kn[0],m,ctx.R)):(await ctx.wait(400),await myChoose())):await think(()=>ag.ch(kn[1],m,ctx.R))),{ok:v=>typeof v==='boolean'});
      if(d===0&&!hum&&TK(2,r)()<.5)await say(op.id,line(2));
      // 공개(심판): 보석 값 6개, 두 사람이 본 보석 번호 [자리0 2개, 자리1 2개]. 아는 값은 같은지 확인
      const vv=await ctx.act(null,'v'+r,()=>g.v,{ok:v=>Array.isArray(v)&&v.length===HV_G&&v.every((x,i)=>Number.isInteger(x)&&x>=HV_LO&&x<=HV_HI&&(g.v[i]==null||g.v[i]===x))});
      const ww=await ctx.act(null,'w'+r,()=>[...g.see[fl],...g.see[1^fl]],{ok:v=>Array.isArray(v)&&v.length===4&&v.every(i=>Number.isInteger(i)&&i>=0&&i<HV_G)&&v.slice(2*fl,2*fl+2).every((i,q)=>i===g.see[0][q])});
      g={v:vv,see:[ww.slice(2*fl,2*fl+2),ww.slice(2-2*fl,4-2*fl)]};kn[1]=hvKn(g,1);
      await say(null,`${ga(1-d)} ${left?'왼쪽':'오른쪽'} 무더기를 가져갑니다.`);
      got=hvRound(g,d,m,left);phase='show';tot[0]+=got[0];tot[1]+=got[1];lastCh=1-d;hist.push(got);log.push({d,m,left,got,g});draw();
      ctx.flash(`${fmt(got[0])} : ${fmt(got[1])}`,got[0]>got[1]?'good':got[0]<got[1]?'bad':'',`${r+1}판 공개`);
      await say(null,`공개합니다. 당신 ${fmt(got[0])}, ${op.name} ${fmt(got[1])}.`);
      if(got[0]!==got[1]&&!hum&&TK(3,r)()<.6)await say(op.id,line(got[1]>got[0]?3:4));
      await ctx.wait(ctx.auto?300:1600);
      d=1-d;
    }
    r=HV_RN;phase='';g=null;draw();
    const w=hvWinner(tot,lastCh),win=w===0,tie=tot[0]===tot[1];
    ctx.turn(null,`${win?'당신':op.name} 승리`);ctx.flash(win?'승리':'패배',win?'good':'bad',`합 ${fmt(tot[0])} : ${fmt(tot[1])}`);
    await say(null,tie?`합이 ${fmt(tot[0])}로 같습니다. 마지막 판에 고른 ${ga(lastCh)} 이깁니다.`:`합 ${fmt(tot[0])} 대 ${fmt(tot[1])}. ${ga(w)} 이깁니다.`);
    ctx.card({kick:'CLIFF 13',big:win?'생존':'탈락',sm:`보석 합 ${fmt(tot[0])} : ${fmt(tot[1])}`});
    await ctx.wait(1900);
    if(!ctx.auto)await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()});
    ctx.bar.innerHTML='';
    ctx.done({order:win?[me.id,op.id]:[op.id,me.id],score:{[me.id]:tot[0],[op.id]:tot[1]},unit:'점',note:tie?'합이 같아 마지막 판에 고른 사람이 이겼습니다.':undefined,
      mine:[['보석 합',fmt(tot[0])],['상대 합',fmt(tot[1])],['더 받은 판',`${hist.filter(x=>x[0]>x[1]).length}/${HV_RN}`],['결과',win?'승리':'패배']],review:hvReview(log,['나',op.name])});
  }
});
})();
