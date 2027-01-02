// 서바이벌 「일곱 밤」(여섯 밤 동안 한 명씩 떠나고 일곱째 밤이 결승 — 재도전에 성공하면 하룻밤 더): 아침 공동 금고 → 낮 메인 게임 → 저녁 투표 → 밤 지목 → 1:1 벼랑 끝 → 탈락(빈 의자 표, 나는 재도전 한 번)
// 셋 남은 아침엔 나눠 앉기 찬반, 둘 남으면 배심원 표를 받고 결승 세 판 중 두 판. 치워진 의자의 칩은 우승 상금으로 쌓인다.
// index.html의 공용 값·함수(BOTS, CAST, GAMES, PLAN, INTRO, startGame, openIntro, titleCard, openDlg, sayTo, mono, esc …)를 쓴다.
// index.html 본 스크립트보다 먼저 읽히므로, 읽힐 때는 함수만 만들고 아무것도 부르지 않는다.

// CORE START — 화면과 상관없는 규칙(시험 sim/survival.test.js가 이 구간을 읽는다). 공용: rng, shuffle, BOTS
const SV_START=5,SV_JP=2,SV_SHIELD=8,SV_BET=2,SV_REWARD=[4,2,1],SV_GHOST=2,SV_RAND=.3;// SV_RAND: 봇이 표·지목을 아무나 하는 비율(12-07 금고를 바꾼 뒤 .25면 칩 가장 적은 사람 지목이 30%를 넘었다)
const SV_JP_P={loyal:.9,coward:.7,calc:.5,bluff:.5,greedy:.35,fox:.3,safe:.25};
const SV_BUY_P={coward:.8,safe:.6,calc:.5,loyal:.3};
const SV_SPLIT_P={coward:.9,loyal:.8,safe:.7,bluff:.4,fox:.3,greedy:.1};
// 게임 배치표 — 서바이벌에 나올 게임은 여기 한곳만 고치면 된다(GAMES에 아직 없거나 인원이 안 맞는 게임은 저절로 빠짐 — 새로 만드는 중인 pass21·rps·bomb·tug·bid4·seize·liar·scale 포함)
// main: [최소 인원, 게임들] 묶음 중 남은 인원이 처음 맞는 것(7명 이상 눈치·경매, 5~6명 추리·투표, 4명 이하 수읽기)
const SV_SET={
  main:[[7,['chair','auction','dutch','bridge','market','race','bluff','dice','masque','tablefit','pact','jar','gauge','wordtemp']],[5,['cards3','vault','council','masque','dots','tablefit','pact','jar','gauge','wordtemp']],[0,['dots','bluff','dice','bridge','auction','jar','gauge']]],
  cliff:['chicken','duel9','holdem','buzzer','pass21','rps','bomb','tug','eqguess','flippoker','memcalc','targetbet','halves'], // 밤 1:1 벼랑 끝(지목당한 사람이 2개 중 고름)
  puzzle:['magic','link','knight','fence','tangram','liar','scale','skyline','pixel'],      // 재도전 방
  final:['tiger','mill','umul','kalah','bid4','seize','linkduel','reversi'],                   // 결승 보드(배심원 표를 더 받은 쪽이 3개 중 첫 판을 고름)
};
const svSet=(cat,n)=>cat==='main'?SV_SET.main.find(([m])=>n>=m)[1]:SV_SET[cat];
const svIds=()=>['me',...BOTS.map(b=>b.id)];
const svType=id=>(BOTS.find(b=>b.id===id)||{}).type||'calc';
// 판 id(12-20, 12번): 계정 합치기가 같은 판인지 가르고, 끝난 판 id는 서바이벌 기록 f에 남아 다시 못 함
const SV_IDR=/^[a-z0-9]{6,16}$/,svId=()=>Array.from({length:10},()=>'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random()*36)]).join('');
function svNew(){return{v:2,id:svId(),day:1,phase:'day',ps:svIds().map(id=>({id,chips:SV_START,alive:true,out:0,shield:false,firsts:0,buys:0,lastBuy:0})),
  outs:[],retry:false,back:false,used:{main:[],cliff:[]},seen:[],ghost:{},idol:null,streak:{},split:false,trust:{}}}
const svP=(st,id)=>st.ps.find(p=>p.id===id);
const svAlive=st=>st.ps.filter(p=>p.alive);
// 우승 상금 = 치워진 의자들의 칩(탈락자는 칩이 그대로 멈춰 있다)
const svPot=st=>st.ps.reduce((s,p)=>s+(p.alive?0:p.chips),0);
// 아침 공동 금고: 넣은 사람이 절반 넘게(svNeed) 넣으면 넣은 사람은 칩 4개(SV_JPR)를 돌려받고(+2), 모두가 보너스(넣은 칩×1.2를 똑같이)를 받음. 모자라면 넣은 칩은 사라짐
// (12-20 고칠 목록 37번 「넣은 사람과 안 넣은 사람 차이가 1칩뿐」 → +1·1.5배에서 +2·1.2배. 늘 넣기−늘 안 넣기 우승 차 0.5→1.4%p, 칩 꼴찌 지목 29.6→29.9%: sim/survival.test.js)
// (예전엔 절반 이상이면 넣은 칩×3을 모두 똑같이 나눠서 안 넣은 사람이 늘 2개 앞섰다 → 대표 12-07 '안 넣는 게 무조건 이득'. 이제 성공 확률 2/3쯤이 손익 갈림.
//  '절반 이상'으로 두면 봇이 70% 넘게 성공시켜 늘 넣기가 이득이라 '봇 표 읽기'가 1.17배 → 절반 넘게)
const svNeed=n=>Math.floor(n/2)+1,SV_JPR=SV_JP+2;
function svJackpot(st,puts){
  const al=svAlive(st),n=al.length,need=svNeed(n),ok=puts.length>=need,each=ok?Math.floor(puts.length*SV_JP*1.2/n):0;
  for(const id of puts)svP(st,id).chips+=(ok?SV_JPR:0)-SV_JP;
  if(ok)for(const p of al)p.chips+=each;
  return{ok,need,each,n};
}
function svJpBot(st,id,R){return svP(st,id).chips>=SV_JP&&R()<(SV_JP_P[svType(id)]||.5)}
// 숨은 방패: 금고가 성공하면 넣은 사람 중 1명이 몰래 받는다. 판에 1개만, 4명 이상 남았을 때만
function svIdolDraw(st,puts,ok,R){if(!ok||st.idol||!puts.length||svAlive(st).length<4)return null;return st.idol=puts[Math.floor(R()*puts.length)]}
function svCanIdol(st,id,nom){return st.idol===id&&svAlive(st).length>3&&svCands(st,nom).some(x=>x!==id)}
function svUseIdol(st,id){st.idol=null;svP(st,id).shield=true}
const svIdolBot=(st,id,rank)=>svType(id)==='coward'||rank===0;
// 낮 메인 게임 순위 → 칩(1·2·3등 +4·+2·+1, 꼴찌는 0), 1등은 오늘 밤 방패
function svMain(st,order){const gains={};
  order.forEach((id,i)=>{const g=i===order.length-1?0:(SV_REWARD[i]||0);svP(st,id).chips+=g;gains[id]=g});
  const f=svP(st,order[0]);f.shield=true;f.firsts++;return gains}
// 방패 사기: 값은 살 때마다 3씩 오름(6→9→12), 이틀 연속은 못 삼. 사고 나서도 지목당할 수 있는 사람이 한 명은 남아야 한다
const svPrice=(st,id)=>SV_SHIELD+3*svP(st,id).buys;
function svCanBuy(st,nom,id){const p=svP(st,id);return p.alive&&id!==nom&&!p.shield&&!(p.lastBuy&&p.lastBuy===st.day-1)&&p.chips>=svPrice(st,id)&&svAlive(st).some(q=>q.id!==nom&&q.id!==id&&!q.shield)}
function svBuy(st,id){const p=svP(st,id);p.chips-=svPrice(st,id);p.buys++;p.lastBuy=st.day;p.shield=true}
function svBuyBot(st,nom,id,order,R){if(!svCanBuy(st,nom,id))return false;const low=order.indexOf(id)>=order.length/2;return R()<(SV_BUY_P[svType(id)]||.2)*(low?1:.3)}
function svCands(st,nom){return svAlive(st).filter(p=>p.id!==nom&&!p.shield).map(p=>p.id)}
// 저녁 표를 받을 수 있는 사람: 방패 없는 사람(꼴찌 빼고). 이틀 연속 후보였던 사람은 하루 쉰다(모자라면 다시 넣음)
function svTargets(st,nom){const c=svCands(st,nom),f=c.filter(id=>(st.streak[id]||0)<2);return f.length>=2?f:c}
// 투표 할지(12-20, 17번): 5명 이상이고 표 받을 사람이 셋 이상일 때만. 둘 이하면 표가 후보를 못 바꿔서 투표 없이 그 사람들이 후보(꼴찌가 바로 지목)
const svVote=(st,nom)=>svAlive(st).length>=5&&svTargets(st,nom).length>2;
// 투표 없는 밤의 후보: 4명 이하면 방패 없는 모두, 5명 이상이면 쉬는 사람을 뺀 표 받을 사람(후보가 된 날도 셈)
function svNoVote(st,nom){if(svAlive(st).length<5)return svCands(st,nom);return svPickCands(st,nom,svTargets(st,nom),()=>false).c}
// 봇 표·지목 기준: 성격마다 둘, 날마다 봇마다 둘 중 하나(0번이 원래 기준). 화면에 보이는 칩·오늘 순위·1등 횟수·금고 넣은 사람만 쓴다
// 욕심=칩 많은/오늘 순위 높은, 신중=칩 적은/오늘 순위 낮은, 계산=오늘 순위 낮은/1등 많이 한, 여우=1등 많이 한/칩 적은, 의리=금고에 안 넣은/오늘 순위 낮은. 허세·겁쟁이는 기준 없음
const SV_CRIT={greedy:['chips','top'],safe:['poor','low'],calc:['low','firsts'],fox:['firsts','poor'],loyal:['free','low']};
function svCrit(st,id,order,puts,R){
  const k=SV_CRIT[svType(id)];if(!k)return null;
  const d=st.pick&&st.pick.day===st.day?st.pick:(st.pick={day:st.day}),ch=x=>svP(st,x).chips;
  return{chips:ch,poor:x=>-ch(x),top:x=>-order.indexOf(x),low:x=>order.indexOf(x),firsts:x=>svP(st,x).firsts,free:x=>puts.includes(x)?0:1}[k[d[id]??(d[id]=R()<.5?0:1)]];
}
// 봇 저녁 표: 25%는 무작위, 아니면 오늘 기준대로(같으면 무작위 — '나'를 따로 보지 않음)
// plan: 말 걸기 전에 정해 둔 표(소문 — 심리전 쉽게 12-19). 들은 말·선언으로 빠지지 않았으면 그대로 찍음(말 안 하면 소문대로)
function svVoteBot(st,id,nom,order,puts,hint,R,plan){
  let T=shuffle(svTargets(st,nom).filter(x=>x!==id),R);if(!T.length)return null;
  T=svSoc(st,id,T,R)||T; // 사람과 한 말·믿음(심리전 12-19). 상관없으면 그대로
  T=svClaimSee(st,id,T,R)||T; // 숨은 방패 선언(심리전 2차). 선언이 없으면 그대로
  if(plan&&T.includes(plan))return plan;
  if(R()<SV_RAND)return T[0];
  const f=svCrit(st,id,order,puts,R);if(f)return T.reduce((a,b)=>f(b)>f(a)?b:a);
  return hint&&T.includes(hint.shown)?hint.shown:T[0]; // 허세·겁쟁이: 속마음에 나온 사람을 따라감
}
// 속마음: 봇 1명이 오늘 표를 누구에게 줄지. 여우·허세는 30% 거짓
function svHint(st,nom,order,puts,R){
  const bots=svAlive(st).filter(p=>p.id!=='me').map(p=>p.id);if(!bots.length)return null;
  const id=bots[Math.floor(R()*bots.length)],real=svVoteBot(st,id,nom,order,puts,null,R);if(!real)return null;
  const T=svTargets(st,nom).filter(x=>x!==id&&x!==real),lie=['fox','bluff'].includes(svType(id))&&T.length&&R()<.3;
  return{id,real,shown:lie?T[Math.floor(R()*T.length)]:real,lie:!!lie}}
// 모두 1표(mine(st,T)=내 표). 속마음을 말한 봇은 진짜 표대로. plans: 봇마다 말 걸기 전 계획(svPlans — 사람이 있는 저녁)
function svVotes(st,nom,order,puts,hint,R,mine,plans){const v={},T=svTargets(st,nom);
  for(const p of svAlive(st)){const t=p.id==='me'&&mine?mine(st,T.filter(x=>x!=='me')):hint&&p.id===hint.id?hint.real:svVoteBot(st,p.id,nom,order,puts,hint,R,plans&&plans[p.id]);
    if(t&&t!==p.id&&T.includes(t))v[p.id]=t}
  return v}
// 표 + 빈 의자 표(한 사람에게 2장까지) → 순위. 같으면 추첨(rank). 후보 두 자리 경계에 동점이 걸리면 tie로 알려 줌(오늘 1등이 정함 — svTieBot·svTieSet)
function svTally(st,nom,order,votes,R){const T=svTargets(st,nom),cnt={},gh={};
  for(const t of T){cnt[t]=0;gh[t]=0}
  for(const t of Object.values(votes))if(T.includes(t))cnt[t]++;
  for(const[o,t]of Object.entries(st.ghost))if(T.includes(t)&&!svP(st,o).alive&&gh[t]<SV_GHOST)gh[t]++;
  const rank=shuffle(T.slice(),R).sort((a,b)=>cnt[b]+gh[b]-cnt[a]-gh[a]);
  return{cnt,gh,rank,tie:svTieOf(rank,x=>cnt[x]+gh[x])}}
// 동점 묶음: {ids:2위와 표가 같은 사람(순위 차례), n:그중 후보에 오를 자리 수}. 3위가 2위와 같을 때만, 아니면 null
const svTieOf=(rank,sc)=>rank.length>2&&sc(rank[2])===sc(rank[1])?{ids:rank.filter(x=>sc(x)===sc(rank[1])),n:2-rank.filter(x=>sc(x)>sc(rank[1])).length}:null;
// 봇 지목(후보 c 중에서, 그날 표 기준과 같음). 의리는 투표한 밤엔 표를 더 받은 사람, 허세·겁쟁이는 무작위
function svNominate(st,nom,order,R,c=svCands(st,nom),puts=[],ranked=false){
  c=svSoc(st,nom,c,R)||c; // 사람과 한 말·믿음(약속한 사람은 빼 주기 등)
  const c0=c[0];c=shuffle(c.slice(),R);if(ranked&&svType(nom)==='loyal')return c0;
  const f=R()<SV_RAND?null:svCrit(st,nom,order,puts,R);return f?c.reduce((a,b)=>f(b)>f(a)?b:a):c[0];
}
// 표 순위에서 후보 둘: 1·2위가 숨은 방패를 꺼내면(use(id,순위)→true) 방패가 되고 다음 사람이 올라온다. 이어서 후보가 된 날을 센다
function svPickCands(st,nom,rank,use){const rk=rank.slice(),i=rk.slice(0,2).findIndex((id,r)=>svCanIdol(st,id,nom)&&use(id,r));let idol=null;
  if(i>=0){idol=rk[i];svUseIdol(st,idol);rk.splice(i,1)}
  const c=rk.slice(0,2);for(const p of svAlive(st))st.streak[p.id]=c.includes(p.id)?(st.streak[p.id]||0)+1:0;
  return{c,idol}}
// 저녁·밤: 5명 이상이면 투표(1·2위가 후보), 4명 이하면 꼴찌가 바로 지목. 후보가 숨은 방패를 꺼내면 다음 사람이 올라온다
// 시험용 '나'의 심리전: my.talk(st,{nom,order,puts})→[[봇,말,대상]] 투표 전 2개까지, my.plead(st,봇,후보들)→[말,대상] 동점·지목 전, my.tie(st,tie)→고른 사람들(null=돌림판)
// 2차: my.claim(st)→숨은 방패 선언할지, my.doubt(st,선언)→봇 선언을 의심할지, my.bribe(st,꼴찌,후보들)→내밀 칩 수, my.nom(st,후보들,{봇:칩})→내가 꼴찌일 때 지목
// 쉽게(12-19): 사람이 살아 있으면 말 걸기 전에 봇 계획(svPlans)·내 소문(svRumor)·봇 제안(svOffer → my.offer(st,제안)→받을지). my.talk의 둘째 인자에 rumor도
function svEvening(st,nom,order,puts,R,my={}){
  const vote=svVote(st,nom),use=(id,r)=>svCanIdol(st,id,nom)&&(id==='me'&&my.idol?my.idol(st,r):svIdolBot(st,id,r)),me=svP(st,'me');
  const plead=(b,o)=>{if(my.plead&&me&&me.alive&&svBot(b)&&o.includes('me')){const s=my.plead(st,b,o);if(s)svSay(st,'me',b,s[0],s[1],R)}};
  let hint=null,votes={},tl=null,idol=null,c,pacts=[],tie=null,claims=[],plans=null,rumor=null,offer=null;
  if(vote){
    const bc=svClaimBot(st,R);if(bc){claims.push(bc);if(my.doubt&&me&&me.alive&&my.doubt(st,bc))svDoubt(st,bc,'me')} // 허세 선언(2차): 봇 1명까지 → 내가 의심
    if(my.claim&&me&&me.alive&&my.claim(st)){const r=svClaim(st,'me');claims.push(r);svDoubtBot(st,r,R)}
    if(svAlive(st).some(p=>!svBot(p.id))){plans=svPlans(st,nom,order,puts,R); // 사람이 있는 저녁만(봇끼리 판은 아래 svHint — 난수 차례도 예전 그대로)
      if(me&&me.alive){rumor=svRumor(st,'me',nom,plans,R);offer=svOffer(st,'me',plans,R);if(offer&&my.offer&&my.offer(st,offer))svOfferTake(st,offer)}}
    if(my.talk&&me&&me.alive)for(const[b,k,x]of(my.talk(st,{nom,order,puts,rumor})||[]).slice(0,2))if(svBot(b)&&svP(st,b).alive)svSay(st,'me',b,k,x,R);
    if(!plans)hint=svHint(st,nom,order,puts,R);votes=svVotes(st,nom,order,puts,hint,R,my.vote,plans);tl=svTally(st,nom,order,votes,R);pacts=svVoteAfter(st,votes);
    if(tl.tie){const dec=order[0];plead(dec,tl.tie.ids);
      const pk=dec==='me'&&my.tie?my.tie(st,tl.tie):svTieBot(st,dec,tl.tie,order,puts,R);if(pk)svPicked(st,dec,pk);
      tl.rank=svTieSet(tl.rank,tl.tie,pk);tie={dec,pk}}
    ({c,idol}=svPickCands(st,nom,tl.rank,use))}
  else c=svNoVote(st,nom);
  plead(nom,c);
  const offers={},pick=(c,v)=>!svBot(nom)&&my.nom?my.nom(st,c,offers):svNominate(st,nom,order,R,c,puts,v); // 뒷거래(2차): 내가 후보면 꼴찌 봇에게 칩, 내가 꼴찌면 후보 봇들이 칩
  if(c.length>1){if(!svBot(nom))for(const b of c){const n=svBotDeal(st,b,nom,R);if(n)offers[b]=n}
    else if(my.bribe&&me&&me.alive&&c.includes('me')){const n=my.bribe(st,nom,c);if(n)svDeal(st,'me',nom,n,R)}}
  let t=pick(c,vote);
  if(!vote&&use(t,0)){idol=t;svUseIdol(st,t);c=svAlive(st).length>=5?svTargets(st,nom):svCands(st,nom);t=pick(c,false)}
  svPicked(st,nom,[t]);
  return{t,c,hint,votes,tl,idol,vote,pacts,tie,claims,rumor,offer,deals:svDealDone(st,nom,t)}}
// 빈 의자 표: 탈락자가 남은 1명에게. 60%는 자기를 이긴 사람, 30%는 자기에게 표를 준 사람, 10%는 무작위
function svGhostBot(st,id,w,votes,R){const al=svAlive(st).map(p=>p.id);if(!al.length)return null;
  const r=R(),vs=Object.keys(votes||{}).filter(x=>votes[x]===id&&al.includes(x));
  if(r<.6&&al.includes(w))return w;if(r<.9&&vs.length)return vs[Math.floor(R()*vs.length)];return al[Math.floor(R()*al.length)]}
function svGhostSet(st,lo,t){const p=t&&svP(st,t);if(p&&p.alive&&t!==lo)st.ghost[lo]=t}
function svOut(st,id){const p=svP(st,id);p.alive=false;p.out=st.day;st.outs.push(id);if(st.idol===id)st.idol=null;for(const q of st.ps)q.shield=false}
// 나눠 앉기(셋 남은 아침): 셋 다 찬성하면 공동 우승. 계산왕은 칩이 가장 적을 때만 찬성 쪽
function svSplitBot(st,id,R){const t=svType(id),mine=svP(st,id).chips,p=t==='calc'?(svAlive(st).every(q=>q.chips>=mine)?.8:.2):(SV_SPLIT_P[t]??.5);return R()<p}
// 화면 없이 하루: mainFn(ids)→순위, duelFn(a,b)→이긴 id. my={put,buy,vote,idol,split,ghost}='나'의 고정 전략(없으면 봇처럼)
function svSimDay(st,R,mainFn,duelFn,my={}){
  const ids=svAlive(st).map(p=>p.id),n=ids.length;let puts=[],yes=null;
  if(n===3&&!st.split){st.split=true;yes=ids.filter(id=>id==='me'&&my.split?my.split(st):svSplitBot(st,id,R)).length;if(yes===3)return{co:true,yes}}
  else if(st.am&&st.am.day===st.day)puts=st.am.puts.filter(id=>ids.includes(id)); // 그날 아침이 이미 끝나 저장된 판(관전 그만두기 등): 금고를 다시 하지 않음(12-23 감사 4번)
  else{puts=ids.filter(id=>svP(st,id).chips>=SV_JP&&(id==='me'&&my.put?my.put(st):svJpBot(st,id,R)));svIdolDraw(st,puts,svJackpot(st,puts).ok,R)}
  const order=mainFn(ids);svMain(st,order);const nom=order[n-1];if(my.see)my.see(st,{order,nom,puts}); // 시험용: '나'가 그날 화면에서 보는 것
  for(const id of shuffle(ids.slice(),R))if(id==='me'&&my.buy?svCanBuy(st,nom,id)&&my.buy(st):svBuyBot(st,nom,id,order,R))svBuy(st,id);
  const ev=svEvening(st,nom,order,puts,R,my),w=duelFn(nom,ev.t),lo=w===nom?ev.t:nom;
  svOut(st,lo);svGhostSet(st,lo,lo==='me'&&my.ghost?my.ghost(st,w):svGhostBot(st,lo,w,ev.votes,R));st.day++;
  return{order,nom,w,lo,puts,yes,...ev};
}
// 배심원: 탈락자 모두가 결승 두 사람 중 1명에게. 빈 의자 표를 남긴 사람에게는 주지 않는다. 많이 받은 쪽(같으면 칩 많은 쪽, 그래도 같으면 추첨 — 전엔 늘 앞사람인 나, 12-23 감사 12번)이 유리
function svJury(st,a,b,R){const v={[a]:0,[b]:0},by={};
  for(const p of st.ps)if(!p.alive){const g=st.ghost[p.id],t=g===a?b:g===b?a:R()<.5?a:b;by[p.id]=t;v[t]++}
  const ca=svP(st,a).chips,cb=svP(st,b).chips;return{v,by,fav:v[a]!==v[b]?(v[a]>v[b]?a:b):ca!==cb?(ca>cb?a:b):R()<.5?a:b}}
// 결승: 먼저 2승(비긴 판은 세지 않음, 최대 5판). 그래도 같으면 배심원이 고른 쪽
function svFinal(st,a,b,gameFn,fav){let wa=0,wb=0;
  for(let k=0;k<5&&wa<2&&wb<2;k++){const w=gameFn(k);if(w===a)wa++;else if(w===b)wb++}
  return wa!==wb?(wa>wb?a:b):fav}
function svRanking(st){return[...svAlive(st).map(p=>p.id),...st.outs.slice().reverse()]}
// ── 심리전(12-19 대표 '추천대로 끝까지'): 한마디(정해진 말 고르기)·약속·믿음 ──
// 사람 id는 인자로만 받는다('me'에 묶지 않음 — 온라인 일곱 밤도 같은 함수). 봇 = BOTS에 있는 id, 그 밖은 사람
// 믿음 st.trust[봇][사람] 0~3(없으면 2 — 옛 저장도 그대로). 오늘 한 말 st.talk={day,ls:[{f:사람,to:봇,k,x,ok,keep}]}(날이 바뀌면 새로)
const SV_TR0=2,svBot=id=>BOTS.some(b=>b.id===id);
const svTr=(st,b,h)=>{const v=st.trust&&st.trust[b]&&st.trust[b][h];return Number.isInteger(v)?v:SV_TR0};
function svTrAdd(st,b,h,d){if(!svBot(b)||svBot(h)||!d)return;const m=(st.trust||(st.trust={}))[b]||(st.trust[b]={});m[h]=Math.max(0,Math.min(3,svTr(st,b,h)+d))}
function svTalk(st){if(!st.talk||st.talk.day!==st.day)st.talk={day:st.day,ls:[]};return st.talk}
// 성격마다 말을 받아 주는 비율(믿음 1칸마다 ±0.1): pact 약속 받기·keep 약속 지키기·beg 부탁 들어주기·push 같이 찍기 따르기·warn 경고에 움츠러듦(+)/맞섬(−)
const SV_SOC={pact:{loyal:.85,coward:.8,fox:.75,safe:.65,bluff:.6,calc:.5,greedy:.4},keep:{loyal:.95,safe:.9,coward:.85,calc:.8,bluff:.7,greedy:.6,fox:.45},
  beg:{coward:.3,loyal:.25,safe:.25,fox:.15,bluff:.15,calc:.1,greedy:.05},push:{coward:.4,bluff:.3,loyal:.25,safe:.25,fox:.25,greedy:.15,calc:.1},
  warn:{coward:.45,safe:.3,calc:.1,loyal:0,fox:-.2,bluff:-.3,greedy:-.35}};
// 사람 h가 봇 b에게 한마디. k: pact 「우리 서로 찍지 말아요」·push 「오늘은 x 찍어요」·beg 「저 좀 봐주세요」·warn 「저 찍으면 기억할게요」
// 받았는지(ok — warn은 1 움츠러듦/0/−1 맞섬)와 약속을 지킬지(keep, 몰래)를 정해 오늘 기록에 넣고 돌려줌. 믿음 0이면 약속은 늘 거절, 경고는 믿음 −1
function svSay(st,h,b,k,x,R){const t=svType(b),v=svTr(st,b,h),p=q=>R()<(SV_SOC[q][t]??.3)+.1*(v-SV_TR0);let ok=false,keep=false;
  if(k==='pact'){ok=v>0&&p('pact');keep=ok&&R()<(SV_SOC.keep[t]??.8)}
  else if(k==='beg'||k==='push')ok=p(k);
  else if(k==='warn'){const w=SV_SOC.warn[t]||0;ok=R()<Math.abs(w)?Math.sign(w):0;svTrAdd(st,b,h,-1)}
  const r={f:h,to:b,k,x:k==='push'?x:null,ok,keep};svTalk(st).ls.push(r);return r}
// 봇 b가 opts(표·지목·동점 후보) 중에서 고를 때: 빼 줄 사람(약속 지킴·부탁 들어줌·움츠러든 경고·믿음 3이면 가끔)을 빼고,
// 몰아줄 사람(같이 찍기·맞선 경고·믿음 0~1이면 가끔)이 있으면 그 사람만. 상관없으면 null(난수도 안 씀 — 봇끼리 판은 예전과 같음)
function svSoc(st,b,opts,R){if(!svBot(b))return null;
  const ls=st.talk&&st.talk.day===st.day?st.talk.ls.filter(r=>r.to===b):[],hs=opts.filter(x=>!svBot(x));
  if(!ls.length&&hs.every(h=>svTr(st,b,h)===SV_TR0))return null;
  const ex=new Set();let go=null;
  for(const r of ls){if(r.k==='pact'&&r.keep||r.k==='beg'&&r.ok||r.k==='warn'&&r.ok>0||r.k==='bribe'&&r.keep)ex.add(r.f);
    else if(r.k==='warn'&&r.ok<0||r.k==='push'&&r.ok)go=go||(r.k==='push'?r.x:r.f)}
  for(const h of hs){const v=svTr(st,b,h);if(v>=3&&R()<.1)ex.add(h);else if(v<2&&R()<(v?.1:.25))go=go||h}
  const o=opts.filter(x=>!ex.has(x));
  return go&&o.includes(go)?[go]:o.length?o:null}
// 사람 h가 약속한 봇 b를 찍음(깸): b는 믿음 −2, 다른 봇도 모두 봤으니 −1(약속만 하고 깨는 전략 막기)
function svBroke(st,h,b){svTrAdd(st,b,h,-2);for(const p of svAlive(st))if(p.id!==b)svTrAdd(st,p.id,h,-1)}
// 개표 뒤 믿음: 사람이 봇을 찍으면 −1(약속한 봇이면 깸 — svBroke), 서로 약속을 지키면 +1. 돌려줌: 약속마다 {h,b,hk:사람이 지킴,bk:봇이 지킴}
function svVoteAfter(st,votes){const ps=svTalk(st).ls.filter((r,i,a)=>r.k==='pact'&&r.ok&&a.findIndex(q=>q.k==='pact'&&q.ok&&q.f===r.f&&q.to===r.to)===i),res=[];
  for(const[h,t]of Object.entries(votes))if(!ps.some(r=>r.f===h&&r.to===t))svTrAdd(st,t,h,-1);
  for(const r of ps){const hk=votes[r.f]!==r.to,bk=votes[r.to]!==r.f;if(!hk)svBroke(st,r.f,r.to);else if(bk)svTrAdd(st,r.to,r.f,1);res.push({h:r.f,b:r.to,hk,bk,k:'pact'})}
  // 봇이 먼저 건 「x 같이 찍어요」를 받았으면(o:1) 둘 다 x를 찍었는지: 사람이 안 찍으면 그 봇만 −1, 둘 다 찍으면 +1(쉽게 12-19)
  for(const r of svTalk(st).ls)if(r.o&&r.k==='push'&&r.ok){const hk=votes[r.f]===r.x,bk=votes[r.to]===r.x;svTrAdd(st,r.to,r.f,hk?bk?1:0:-1);res.push({h:r.f,b:r.to,hk,bk,k:'push',x:r.x})}
  return res}
// 사람 h가 동점 결정·밤 지목으로 봇들 xs를 고름: 믿음 −1(약속한 봇이면 깸). h가 봇이면 아무 일 없음
function svPicked(st,h,xs){const ls=st.talk&&st.talk.day===st.day?st.talk.ls:[];for(const x of xs||[])if(ls.some(r=>r.k==='pact'&&r.ok&&r.f===h&&r.to===x))svBroke(st,h,x);else svTrAdd(st,x,h,-1)}
// 동점 결정(오늘 1등 dec가 tie.ids 중 tie.n명을 후보로): 봇은 그날 표 기준·말·믿음대로 고름. 가끔은 돌림판(null — 순위의 무작위 그대로)
// 결승 보드 봇 단계(12-20 「너무 쉬움」 → 메인 「강함까지는 말고 보통 정도로」): 사람과 붙는 결승에서만 약함(w)인 성격도 보통(m). 계산·여우는 원래대로 강함(s)
// 대사·성격 버릇(입찰 기울기·의자 노리기 등)은 그대로, 봇끼리·관전 결승은 성격대로. 전후 숫자: node sim/final-lv.js
const SV_FINLV={calc:'s',fox:'s'},svFinLv=t=>SV_FINLV[t]||'m';
// 재도전 방 퍼즐 제한 시간 배율(12-20, 연습장 퍼즐 97% 풀림 → 목표 60~70%): 연습장 시간 × 이 값. 퍼즐은 참가자 칸 tm으로 받음(없으면 1)
// 풀이 시간이 로그 정규(퍼짐 σ 0.3~0.5)라 보면 연습장 97% → 이 배율에서 57~80%(가운데 약 70%). 서바이벌 판은 게임 기록에 안 남아 실제 비율은 아직 모름
const SV_RETRY_TM=.6;
const SV_WHEEL={bluff:.3,coward:.3,safe:.15,loyal:.15,greedy:.1,calc:.1,fox:.1};
function svTieBot(st,dec,tie,order,puts,R){if(R()<(SV_WHEEL[svType(dec)]??.15))return null;
  let o=tie.ids.slice();const pk=[];
  while(pk.length<tie.n&&o.length){const so=svSoc(st,dec,o,R)||o,f=svCrit(st,dec,order,puts,R),s=shuffle(so.slice(),R),x=f?s.reduce((a,b)=>f(b)>f(a)?b:a):s[0];pk.push(x);o=o.filter(y=>y!==x)}
  return pk}
// 동점 결정 반영: 고른 사람(picks)을 동점 묶음 맨 앞으로(나머지 차례는 그대로). picks가 없으면 그대로
function svTieSet(rank,tie,picks){if(!tie||!picks)return rank;const p=picks.filter(x=>tie.ids.includes(x)),i=rank.indexOf(tie.ids[0]);
  return[...rank.slice(0,i),...p,...tie.ids.filter(x=>!p.includes(x)),...rank.slice(i+tie.ids.length)]}
// 사람 h가 동점 결정·지목할 때 후보 봇 b가 먼저 거는 말(성격·믿음대로): {k:'beg'|'warn'|'push'|'deal',x}. deal 「봐주면 저도 봐줄게요」는 봐주면 믿음 +1(svAskDone)
const SV_ASK={coward:'beg',safe:'beg',loyal:'deal',greedy:'warn',bluff:'warn',fox:'push',calc:'push'};
function svBotAsk(st,b,h,opts,R){const o=opts.filter(x=>x!==b&&x!==h);let k=SV_ASK[svType(b)]||'beg';
  if(k==='push'&&!o.length)k='beg';if(k!=='warn'&&svTr(st,b,h)<=0)k='warn';return{k,x:k==='push'?o[Math.floor(R()*o.length)]:null}}
function svAskDone(st,h,asks,picked){for(const a of asks||[])if(a.k==='deal'&&!(picked||[]).includes(a.b))svTrAdd(st,a.b,h,1)}
// ── 심리전 2차(12-19): ③ 뒷거래 · ④ 허세 선언. 1차처럼 사람 id는 인자로만, 봇끼리 판에선 난수도 안 씀 ──
// ③ 뒷거래: 밤 지목 직전 후보 h가 지목하는 봇 b에게 칩 n개(1~3)를 내밀며 「나 말고요」. 받는 비율은 성격 + 칩 1개마다 ±.1 + 믿음 1칸마다 ±.1,
// 받은 봇이 지킬지(keep)는 따로 정함(여우는 잘 안 지킴). 칩은 지목이 끝난 뒤 약속대로 됐을 때만 건너감(svDealDone). 기록 {f,to,k:'bribe',x:칩,ok,keep}
const SV_DEAL={take:{greedy:.45,fox:.4,calc:.35,bluff:.3,coward:.2,safe:.15,loyal:.1},keep:{loyal:.95,safe:.9,coward:.9,calc:.85,greedy:.75,bluff:.7,fox:.5},
  pay:{coward:.55,safe:.45,loyal:.3,calc:.3,fox:.25,bluff:.25,greedy:.15}};
function svDeal(st,h,b,n,R){n=Math.min(3,n|0,svP(st,h).chips);if(n<1||!svBot(b))return null;const t=svType(b);
  const ok=R()<(SV_DEAL.take[t]??.3)+.1*(n-2)+.1*(svTr(st,b,h)-SV_TR0),keep=ok&&R()<(SV_DEAL.keep[t]??.8);
  const r={f:h,to:b,k:'bribe',x:n,ok,keep};svTalk(st).ls.push(r);return r}
// 사람 h가 지목할 때 후보 봇 b가 칩을 내밂(성격대로, 1~2개 · 겁쟁이는 1개 더). 돌려줌 칩 수(0이면 안 냄)
function svBotDeal(st,b,h,R){const c=svP(st,b).chips;if(!svBot(b)||svBot(h)||c<1||R()>=(SV_DEAL.pay[svType(b)]??.3))return 0;
  const n=Math.min(c,3,1+Math.floor(R()*2)+(svType(b)==='coward'?1:0));svTalk(st).ls.push({f:b,to:h,k:'bribe',x:n,ok:true,keep:true});return n}
// 지목(t)이 정해진 뒤 정산: 지목한 사람 nom에게 칩을 내밀고 받아들여진 사람 중 지목되지 않은 사람만 칩을 냄. 돌려줌 [{f,n,kept}](kept=false: 받고도 지목 — 칩은 안 건너감)
function svDealDone(st,nom,t){const res=[];for(const r of st.talk&&st.talk.day===st.day?st.talk.ls:[])if(r.k==='bribe'&&r.to===nom&&r.ok){
  const p=svP(st,r.f),n=r.f===t?0:Math.min(r.x,p.chips);p.chips-=n;svP(st,nom).chips+=n;res.push({f:r.f,n,kept:r.f!==t})}return res}
// ④ 허세 선언: 저녁 투표 전 「저 숨은 방패 있어요」(거짓도 됨). 한 사람이 「의심」하면 바로 확인 — 거짓이면 선언한 쪽이, 진짜면 의심한 쪽이 칩 SV_DOUBT개를 상대에게.
// 거짓이 드러나면 봇 모두 믿음 −1. 기록 {f,to:null,k:'claim',ok:진짜인지,by:의심한 사람,res:1 진짜로 드러남/−1 거짓으로 드러남/0 의심 안 받음}
const SV_DOUBT=2,SV_CLAIM={believe:{coward:.5,loyal:.45,safe:.4,bluff:.3,greedy:.3,calc:.2,fox:.15},doubt:{fox:.35,calc:.3,greedy:.25,bluff:.2,safe:.1,loyal:.05,coward:.05},
  lie:{bluff:.15,fox:.12,greedy:.06,calc:.03,safe:.03,coward:.02,loyal:0}};
function svClaim(st,id){const r={f:id,to:null,k:'claim',ok:st.idol===id,by:null,res:0,n:0};svTalk(st).ls.push(r);return r}
function svDoubt(st,r,by){if(!r||r.by||by===r.f)return r;const p=svP(st,r.f),q=svP(st,by),lo=r.ok?q:p,hi=r.ok?p:q,n=Math.min(SV_DOUBT,lo.chips);
  lo.chips-=n;hi.chips+=n;r.by=by;r.res=r.ok?1:-1;r.n=n;if(!r.ok)for(const b of svAlive(st))svTrAdd(st,b.id,r.f,-1);return r}
// 봇 선언(사람이 살아 있을 때만 — 봇끼리 판은 그대로): 봇 1명까지. 숨은 방패가 있으면 .3, 없으면 성격대로 거짓말. 돌려줌 선언 기록 또는 null
function svClaimBot(st,R){const al=svAlive(st);if(!al.some(p=>!svBot(p.id)))return null;
  const b=shuffle(al.filter(p=>svBot(p.id)).map(p=>p.id),R).find(x=>R()<(st.idol===x?.3:SV_CLAIM.lie[svType(x)]??.05));return b?svClaim(st,b):null}
// 사람의 선언 r에 봇 1명(무작위)이 의심할지(성격 + 믿음이 낮을수록 더). 돌려줌 의심한 봇 또는 null
function svDoubtBot(st,r,R){const bs=svAlive(st).filter(p=>svBot(p.id)&&p.id!==r.f).map(p=>p.id);if(!bs.length||r.by)return null;
  const b=bs[Math.floor(R()*bs.length)];return R()<(SV_CLAIM.doubt[svType(b)]??.15)+.1*(SV_TR0-svTr(st,b,r.f))?(svDoubt(st,r,b),b):null}
// 봇 b가 표를 고를 때 오늘 선언을 봄: 거짓이 드러난 사람이 있으면 가끔(.3) 그쪽으로, 의심 안 받은 선언(믿는 비율만큼)·진짜로 드러난 사람(.8)은 뺌. 선언이 없으면 null(난수 안 씀)
function svClaimSee(st,b,opts,R){const cs=st.talk&&st.talk.day===st.day?st.talk.ls.filter(r=>r.k==='claim'&&r.f!==b&&opts.includes(r.f)):[];if(!cs.length)return null;
  const liar=cs.find(r=>r.res<0);if(liar&&R()<.3)return[liar.f];
  const ex=cs.filter(r=>r.res>0?R()<.8:!r.res&&R()<(SV_CLAIM.believe[svType(b)]??.3)).map(r=>r.f),o=opts.filter(x=>!ex.includes(x));return o.length<opts.length&&o.length?o:null}
// ── 심리전 쉽게(12-19 대표 '쉽고 재밌게'): 🔥 소문 · 🤝 봇이 먼저 제안 · 😊😐😠 얼굴 · 자동 대상. 사람 id는 인자로, 봇끼리 판(사람 없음)에선 안 부름 ──
// 오늘 봇마다 찍으려는 사람(계획): 사람이 있는 저녁, 말 걸기 전에. 표를 낼 때 svVotes(…,plans)로 넘기면 말로 빠지지 않은 봇은 계획대로 찍음
function svPlans(st,nom,order,puts,R){const o={};for(const p of svAlive(st))if(svBot(p.id)){const t=svVoteBot(st,p.id,nom,order,puts,null,R);if(t)o[p.id]=t}return o}
// 🔥 소문(사람 h에게만 보임): h를 찍으려는 봇이 있으면 그 봇, 없으면 아무 봇의 계획. 틀릴 확률 여우·허세 .45, 나머지 .15 → 대개(¾쯤) 맞음
// 돌려줌 {h,id:봇,real:진짜 계획,shown:소문에 나온 사람,lie}. 틀리면 shown은 표를 받을 수 있는 다른 사람(h일 수도 — 헛소문)
const SV_RUMOR={fox:.45,bluff:.45};
function svRumor(st,h,nom,plans,R){const bs=Object.keys(plans||{}).filter(b=>svP(st,b).alive);if(!bs.length)return null;
  const at=bs.filter(b=>plans[b]===h),from=at.length?at:bs,id=from[Math.floor(R()*from.length)],real=plans[id];
  const T=svTargets(st,nom).filter(x=>x!==id&&x!==real),lie=T.length>0&&R()<(SV_RUMOR[svType(id)]??.15);
  return{h,id,real,shown:lie?T[Math.floor(R()*T.length)]:real,lie}}
// 개표 뒤 소문 결과: 1 맞음(소문대로 찍음) · 2 말이 통함(h가 그 봇에게 말했고 계획과 다르게 찍음) · 0 틀림
function svRumorRes(st,r,votes){if(!r)return null;const v=votes[r.id];if(v===r.shown)return 1;
  return v!==r.real&&svTalk(st).ls.some(x=>x.f===r.h&&x.to===r.id&&['pact','beg','push','warn'].includes(x.k))?2:0}
// 🤝 봇이 먼저 제안(사람 h에게, 하루 0~1번): 성격·믿음대로 봇 1명이 「서로 찍지 말아요」(pact) 또는 「x 같이 찍어요」(push, x=그 봇의 계획).
// 믿음 0이면 안 옴. 지킬지(keep — pact만, 여우는 잘 깸)는 몰래 미리. 돌려줌 {f:봇,to:h,k,x,keep} 또는 null. 받으면 svOfferTake
const SV_OFFER={loyal:.16,fox:.16,coward:.12,safe:.1,bluff:.1,calc:.08,greedy:.06};
function svOffer(st,h,plans,R){const bs=shuffle(Object.keys(plans||{}).filter(b=>svP(st,b).alive),R);
  for(const b of bs){const t=svType(b),v=svTr(st,b,h);if(v<1||R()>=(SV_OFFER[t]??.1)+.05*(v-SV_TR0))continue;
    const x=plans[b]!==h?plans[b]:null,k=x&&R()<.35?'push':'pact';
    return{f:b,to:h,k,x:k==='push'?x:null,keep:k==='push'||R()<(SV_SOC.keep[t]??.8)}}
  return null}
// 제안 받기: 내가 건 말과 같은 기록 {f:h,to:봇,k,x,ok:true,keep,o:1}(o=봇이 먼저) → 표(svSoc)·개표(svVoteAfter)·지목(svPicked)이 그대로 셈. 거절은 기록 없음(벌 없음)
function svOfferTake(st,o){const r={f:o.to,to:o.f,k:o.k,x:o.x,ok:true,keep:o.keep,o:1};svTalk(st).ls.push(r);return r}
// 「👉 x 찍어요/골라요」의 x를 자동으로 1명: opts 중 h·b를 뺀 칩 가장 많은 사람(같으면 opts 차례 앞). 없으면 null
function svPushTo(st,h,b,opts){const o=opts.filter(x=>x!==h&&x!==b);return o.length?o.reduce((a,x)=>svP(st,x).chips>svP(st,a).chips?x:a):null}
// 밤 뒷거래 칩 수(자동): 칩 1~3개 → 1, 4~7개 → 2, 8개 이상 → 3
const svDealN=(st,h)=>Math.min(3,svP(st,h).chips,1+Math.floor(svP(st,h).chips/4));
// 나를 대하는 마음(믿음 0~3)을 얼굴로: 3 😊 좋아해요 · 2 😐 보통 · 0~1 😠 싫어해요
const svFace=v=>v>=3?'😊':v>=2?'😐':'😠',svFaceT=v=>v>=3?'좋아해요':v>=2?'보통':'싫어해요';
const EXPORT={SV_JPR,svVote,svNoVote,svId,SV_IDR,SV_RUMOR,svRumor,svRumorRes,SV_OFFER,svOffer,svOfferTake,svPushTo,svDealN,svFace,svFaceT,SV_DEAL,svDeal,svBotDeal,svDealDone,SV_DOUBT,SV_CLAIM,svClaim,svDoubt,svClaimBot,svDoubtBot,svClaimSee,SV_CRIT,svCrit,SV_START,SV_JP,SV_SHIELD,SV_GHOST,SV_SET,svSet,svNew,svP,svAlive,svPot,svJackpot,svJpBot,svIdolDraw,svCanIdol,svUseIdol,svMain,svPrice,svCanBuy,svBuy,svBuyBot,svCands,svTargets,svVoteBot,svHint,svVotes,svTally,svNominate,svPickCands,svEvening,svGhostBot,svGhostSet,svOut,svSplitBot,svSimDay,svJury,svFinal,svRanking,
  SV_TR0,SV_SOC,svBot,svTr,svTrAdd,svTalk,svSay,svSoc,svBroke,svVoteAfter,svPicked,svTieOf,svTieBot,svTieSet,svBotAsk,svAskDone};
// CORE END

const SURV=(()=>{
const KEY='lastseat_surv',RKEY='lastseat_surv_rec';
let st=null,run={dead:true},el=null,hot=[],splitting=false,lastFz=null;
const info=id=>CAST.find(c=>c.id===id);
const nm=id=>info(id).name;
const who=id=>id==='me'?'당신':nm(id);
const PL=id=>{const c=info(id);return{id,name:c.name,c:c.c,type:c.type||null,me:id==='me'}};
const alive=()=>svAlive(st);
const q=s=>el.querySelector(s);
const ms=n=>AUTO?(SLOW?250:20):n*PACE;// PACE=게임 진행 빠르기 배율(index.html)
const one=a=>a[Math.floor(Math.random()*a.length)];

// ── 저장(하루 아침·결승 시작, 그리고 내 탈락·재도전 성공·결승 승부가 정해지는 순간). 읽을 때는 늘 검사 ──
function raw(){try{return JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){return null}}
function load(){try{
  const o=raw(),ids=svIds(),gid=PLAN.map(x=>x.id),isN=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b,obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
  if(!o||o.v!==2||!isN(o.day,1,30)||!['day','final'].includes(o.phase)||!Array.isArray(o.ps)||o.ps.length!==ids.length)return null;
  const ps=o.ps.map((p,i)=>p&&p.id===ids[i]&&isN(p.chips,0,999)&&typeof p.alive==='boolean'&&isN(p.out,0,30)&&isN(p.firsts,0,30)&&isN(p.buys,0,30)&&isN(p.lastBuy,0,30)
    ?{id:p.id,chips:p.chips,alive:p.alive,out:p.out,shield:false,firsts:p.firsts,buys:p.buys,lastBuy:p.lastBuy}:null);
  if(ps.includes(null)||!ps.some(p=>p.alive))return null; // 내가 탈락한 판·결승이 끝난 판도 받음(begin이 결과로 마무리)
  const live=id=>ps.find(p=>p.id===id).alive;
  const outs=(Array.isArray(o.outs)?o.outs:[]).filter((id,i,a)=>ids.includes(id)&&a.indexOf(id)===i&&!live(id));
  if(outs.length!==ps.filter(p=>!p.alive).length)return null;
  const L=a=>(Array.isArray(a)?a:[]).filter(id=>gid.includes(id)).slice(-30),ghost={},streak={};
  for(const[k,v]of Object.entries(obj(o.ghost)))if(ids.includes(k)&&ids.includes(v)&&k!==v&&!live(k))ghost[k]=v;
  for(const[k,v]of Object.entries(obj(o.streak)))if(ids.includes(k)&&isN(v,0,30))streak[k]=v;
  // 1:1 도중 표시(duel: 벼랑 끝, fin.on: 결승 판)와 결승 점수 — 틀린 값은 버림(그러면 그날 아침·결승 처음부터)
  const du=obj(o.duel),fi=obj(o.fin),al=ids.filter(live),x={};
  if(o.phase==='day'&&du.nom!==du.t&&[du.nom,du.t].includes('me')&&al.includes(du.nom)&&al.includes(du.t))x.duel={nom:du.nom,t:du.t};
  if(o.phase==='day'&&o.dodge===o.day)x.dodge=o.dodge; // 숨은 방패로 지목을 피한 날(12-23): 1:1 표시가 지워져도 계정 합치기 순서값(accMerge key)이 줄지 않게
  // 아침이 끝나고 뽑힌 메인 게임(am): 메인 게임 도중 나갔다 이어 하면 금고를 건너뛰고 이 게임부터(대표 12-18 '같은 게임부터')
  const am=obj(o.am);if(o.phase==='day'&&am.day===o.day&&(am.id===null||gid.includes(am.id))&&Array.isArray(am.puts))x.am={day:am.day,id:am.id,puts:am.puts.filter((id,i,a)=>al.includes(id)&&a.indexOf(id)===i)};
  if(o.phase==='final'&&al.length===2&&isN(fi.wa,0,1)&&isN(fi.wb,0,1)&&isN(fi.k,0,4)&&al.includes(fi.fav))x.fin={wa:fi.wa,wb:fi.wb,k:fi.k,fs:L(fi.fs),fav:fi.fav,on:fi.on===true&&live('me')};
  // 믿음(12-19 새 칸 — 옛 저장엔 없으면 모두 2): 봇마다 나에 대한 0~3만 받음
  const trust={};for(const[b,m]of Object.entries(obj(o.trust)))if(ids.includes(b)&&b!=='me'&&isN(obj(m).me,0,3))trust[b]={me:m.me};
  if(SV_IDR.test(o.id))x.id=o.id; // 옛 저장(id 없음)은 그대로
  const jl=obj(o.jl);if(isN(jl.day,1,30)&&Array.isArray(jl.ids))x.jl={day:jl.day,ids:jl.ids.filter((id,i,a)=>ids.includes(id)&&id!=='me'&&a.indexOf(id)===i)}; // 어제 금고에 넣겠다고 하고 안 넣은 봇(12-20, 18번)
  return{...x,v:2,day:o.day,phase:o.phase,ps,outs,retry:o.retry===true,back:o.back===true&&!ps[0].alive,rec:o.rec===true,used:{main:L(o.used&&o.used.main),cliff:L(o.used&&o.used.cliff)},seen:L(o.seen),
    ghost,idol:ids.includes(o.idol)&&live(o.idol)?o.idol:null,streak,split:o.split===true,trust};
}catch(e){return null}}
// 앞선 다른 창 막기(12-20, 12번): held=이 화면이 마지막으로 읽거나 쓴 저장 글. 쓰기·기록 전에 지금 글이 다르면 다른 탭이나 계정 합치기가 더 앞선 판으로 바꾼 것
// → 쓰지도 기록하지도 않고 이 화면을 멈춰 로비로(이어 하기는 그 앞선 판으로)
let held=null,lost=false;
function gone(){if(lost)return true;let t;try{t=localStorage.getItem(KEY)}catch(e){return false}
  if(t===held)return false;lost=true;run.dead=true;try{stopGame()}catch(e){}
  // 로비는 한 박자 뒤에: 부른 쪽(day 등)이 save 뒤에 바로 show('surv')를 해서 덮음
  setTimeout(()=>{spectOff();alert('다른 창이나 기기에서 이 판이 더 진행됐어요. 로비에서 이어 하기를 눌러 주세요.');show('lobby');lobby()},0);return true}
function save(o=st){if(gone())return;try{const t=JSON.stringify(o);localStorage.setItem(KEY,t);held=t}catch(e){}}
// 어느 단계에서 나갔는지(sp: day 메인 게임 전 · play 게임 중 · pm 저녁 · night 지목 · cliff 1:1. sp가 없을 때: duel이 있으면 1:1, am이 있으면 메인 게임 전, 둘 다 없으면 아침) — 첫날 이탈 세는 용(대표 2027-01-03, sim/first-day.js)
// 마지막 저장 글에 sp만 덧붙인다: 지금 st를 저장하면 메인 게임 보상이 든 채라 이어 할 때 두 번 받음. 읽을 때(load)는 버려서 진행에는 안 쓰임
function mark(k){try{if(!held||lost||localStorage.getItem(KEY)!==held)return;const t=JSON.stringify({...JSON.parse(held),sp:k});localStorage.setItem(KEY,t);held=t}catch(e){}}
// 서바이벌을 한 판도 안 끝낸 사람의 1일째(대표 2027-01-03 「추천대로 고쳐줘」 — 새 회원 16명 중 11명이 첫날을 못 넘김): 금고 없이 가장 짧은 「마지막 의자」부터, 처음 설명은 1장
const first=()=>st.day===1&&!rec().p;
// 이어 할 수 없는 판(내가 탈락했고 재도전 성공도 아님, 또는 결승까지 끝남) → 남은 승부를 봇끼리 계산해 결과로
const over=s=>!svP(s,'me').alive&&!s.back||svAlive(s).length<2;
function clear(){try{localStorage.removeItem(KEY)}catch(e){}held=null}
function rec(){try{const r=JSON.parse(localStorage.getItem(RKEY)||'{}'),ok=v=>Number.isInteger(v)&&v>=0&&v<1e6;
  return{p:ok(r.p)?r.p:0,w:ok(r.w)?r.w:0,c:ok(r.c)?r.c:0,b:ok(r.b)&&r.b<=8?r.b:0,f:Array.isArray(r.f)?r.f.filter(x=>SV_IDR.test(x)).slice(-20):[]}}catch(e){return{p:0,w:0,c:0,b:0,f:[]}}} // f: 끝난 판 id(최근 20개)

// ── 로비 카드(로비에 올 때마다 다시 그림; 진행 중이던 흐름은 여기서 멈추고 저장된 아침부터 이어 함) ──
function card(){
  run.dead=true;
  const box=document.getElementById('svcard');if(!box)return;css();
  const s=load(),r=rec(),old=!s&&!!raw(),end=s&&over(s);
  box.innerHTML=`<div class="gm feat"><div class="t"><span class="no">SURVIVAL</span><b>일곱 밤의 서바이벌</b>
<div class="d">아침엔 공동 금고, 낮엔 메인 게임, 저녁엔 투표, 밤엔 1:1 벼랑 끝. 떠난 사람은 빈 의자 표를 남기고, 마지막 둘은 배심원 앞에서 결승을 치러요.</div>
${r.p?`<div class="d">내 기록 ${r.p}판 · 우승 ${r.w}번${r.c?` · 공동 우승 ${r.c}번`:''} · 최고 ${r.b}위</div>`:''}
${old?'<div class="d sv-old">규칙이 바뀌어 예전에 저장된 판은 이어 할 수 없어요. 새로 시작해 주세요.</div>':''}</div>
<div class="sv-btns">${s?`<button class="btn cta" data-sv="resume">${end?'결과 보기':'이어 하기'}<small>${end?'지난 판 마무리':s.duel||s.fin&&s.fin.on?'나간 1:1은 패배':s.phase==='final'?'결승':s.day+(s.am?'일째 메인 게임':'일째 아침')}</small></button><button class="btn ghost" data-sv="new">새로 시작</button>`:`<button class="btn cta" data-sv="new">${old?'새로 시작':'서바이벌 입장'}</button>`}</div></div>`;
}

// ── 화면(공용 .btn .box .stc .flash .mono .frame을 쓰고, 여기만의 모양은 sv-) ──
// 12-06 UI 최적화: 11px 미만 글씨(.sv-air·.sv-st small 9.5px)를 11px로
const CSS=`.sv-btns{display:flex;gap:8px}.sv-btns .btn{flex:1;font-size:15px;padding:13px 8px}.sv-btns .btn small{display:block;margin-top:2px;font-size:12.5px;font-weight:700;opacity:.75}.sv-old{color:#f3c9ce}
.sv-hud{display:flex;align-items:center;gap:8px;margin:-2px 0 8px;min-height:24px}
.sv-air{display:flex;align-items:center;gap:6px;flex:none;font-size:11px;font-weight:800;letter-spacing:.26em;color:#f3c9ce;padding:3px 7px 3px 6px;border:1px solid rgba(210,43,63,.45);border-radius:3px;background:rgba(210,43,63,.08)}
.sv-air i{width:6px;height:6px;border-radius:50%;background:var(--crim);box-shadow:0 0 8px var(--crim);animation:blink 1.6s infinite}
.sv-now{flex:1;min-width:0;font-size:11.5px;color:var(--gold);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:center}
.sv-pot{flex:none;font-size:11.5px;color:var(--mu);font-weight:700}.sv-pot b{font-size:16px;color:var(--gold2);font-variant-numeric:tabular-nums;margin:0 2px}
.sv-tl{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:3px}.sv-tl.fin{grid-template-columns:1fr}
.sv-st{position:relative;text-align:center;font-size:12.5px;font-weight:800;padding:5px 1px 6px;border-radius:4px;color:#6f695e;background:rgba(255,255,255,.02);border:1px solid rgba(203,165,94,.1);line-height:1.25;white-space:nowrap;overflow:hidden}
.sv-st small{display:block;font-size:11px;font-weight:700;opacity:.85;overflow:hidden;text-overflow:ellipsis}
.sv-st.done{color:#a08a5c;border-color:rgba(203,165,94,.22)}
.sv-st.on{color:#1b1407;background:linear-gradient(180deg,#f6e3b2,#dcb974 45%,#b58c45);border-color:transparent;box-shadow:inset 0 1px 0 rgba(255,255,255,.5),0 8px 18px -10px rgba(214,170,92,.8)}
.sv-st.on::after{content:"";position:absolute;top:4px;right:4px;width:5px;height:5px;border-radius:50%;background:var(--crim);box-shadow:0 0 6px var(--crim);animation:blink 1.6s infinite}
.sv-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:10px 0}
.sv-p{position:relative;border:1px solid rgba(203,165,94,.16);border-radius:5px;padding:7px 2px 5px;text-align:center;font-size:11.5px;background:linear-gradient(180deg,rgba(255,255,255,.045),rgba(255,255,255,.01));min-width:0;transition:border-color .25s,box-shadow .25s}
.sv-p b{display:block;font-size:12px;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.sv-p span{color:var(--gold2);font-variant-numeric:tabular-nums}
.sv-p .mono{margin:0 auto}.sv-p.me{border-color:rgba(203,165,94,.5);background:radial-gradient(100% 80% at 50% 0%,rgba(214,170,92,.12),transparent 70%)}
.sv-p.out{opacity:.36;filter:grayscale(.6)}.sv-p.out span{color:var(--red)}
.sv-p.hot{border-color:var(--crim);box-shadow:0 0 18px -6px var(--crim),inset 0 0 0 1px rgba(210,43,63,.4)}
.sv-sh{position:absolute;top:3px;left:4px;font-style:normal;font-size:12px;line-height:1}.sv-gd~.sv-sh{top:15px}.sv-sh.sv-hid{opacity:.7;filter:drop-shadow(0 0 3px var(--gold));outline:1px dashed rgba(203,165,94,.7);outline-offset:1px;border-radius:3px}
.sv-gd{position:absolute;top:5px;left:5px;display:flex;gap:2px}.sv-gd i{width:6px;height:6px;border-radius:50%;border:1.5px solid var(--crim);box-shadow:0 0 5px rgba(210,43,63,.6)}
.sv-talk{height:112px}
.box .sv-opts{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}.box .sv-opts .btn{margin-top:0;padding:10px 6px}
.sv-sub{display:block;font-size:11px;font-weight:600;opacity:.75;margin-top:2px}.box .sv-ms{display:flex;flex-wrap:wrap;gap:4px;margin:8px 0}
.sv-big{font-size:28px;font-weight:900;color:var(--gold2);text-align:center;margin:8px 0;font-variant-numeric:tabular-nums}.sv-big.sm{font-size:18px}.box .row b.sv-g{color:var(--gold2)}
.sv-idol,.sv-ghost{margin:10px 0 4px;padding:8px 10px;border-radius:4px;font-size:13px;line-height:1.5}
.sv-idol{border:1px dashed rgba(203,165,94,.55);background:rgba(214,170,92,.07);color:var(--tx)}
.sv-ghr{font-size:12px;line-height:1.5;margin:0 0 6px}
.sv-ghost{display:flex;align-items:center;justify-content:center;gap:6px;border:1px solid rgba(210,43,63,.45);background:rgba(210,43,63,.08);color:#f3c9ce}
.sv-potl{font-size:12px;margin-top:8px}
.sv-vt{display:flex;flex-direction:column;gap:4px;margin:10px 0 6px}
.sv-vr{display:flex;align-items:center;gap:8px;padding:6px 8px;border:1px solid rgba(255,255,255,.07);border-radius:4px;background:rgba(0,0,0,.25);font-size:13.5px;transition:border-color .2s,background .2s,box-shadow .2s}
.sv-vr .n{flex:none;max-width:42%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sv-pips{flex:1;display:flex;flex-wrap:wrap;gap:3px;justify-content:flex-end}
.sv-pips i{width:9px;height:9px;border-radius:50%;background:var(--gold2);box-shadow:0 0 6px rgba(241,219,166,.6);animation:fin .3s}
.sv-pips i.g{background:transparent;border:1.5px solid var(--crim);box-shadow:0 0 6px rgba(210,43,63,.6)}
.sv-vr b{width:16px;text-align:right;color:var(--gold2);font-variant-numeric:tabular-nums}
.sv-vr.sv-hit{background:rgba(214,170,92,.14)}
.sv-vr.sv-c{border-color:rgba(241,219,166,.7);background:rgba(214,170,92,.1)}
.sv-vr.sv-mec{border-color:var(--crim);background:rgba(210,43,63,.16);box-shadow:0 0 18px -6px var(--crim)}
.sv-cur{min-height:26px;display:flex;align-items:center;justify-content:center;gap:6px;font-size:13px;text-align:center}
.sv-red{color:#ffb3bc}
.sv-sp{display:flex;justify-content:center;gap:10px;margin:14px 0 6px}
.sv-cd{width:72px;height:88px;display:grid;place-items:center;border-radius:5px;border:1px solid rgba(203,165,94,.35);background:linear-gradient(160deg,#1c1a20,#0c0c10);font-size:22px;font-weight:900;color:var(--gold);transition:transform .3s}
.sv-cd.y{color:#1b1407;background:linear-gradient(180deg,#f6e3b2,#b58c45);font-size:16px;animation:fin .3s}.sv-cd.n{color:#ffd9dd;border-color:var(--crim);background:rgba(210,43,63,.2);font-size:16px;animation:fin .3s}
.sv-jury{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:12px 0 6px}
.sv-js{display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 6px;border:1px solid rgba(203,165,94,.2);border-radius:5px;background:rgba(0,0,0,.25);min-width:0}
.sv-js b{font-size:13px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.sv-js em{font-style:normal;font-size:26px;font-weight:900;color:var(--gold2)}
.sv-jm{display:flex;flex-wrap:wrap;justify-content:center;gap:3px;min-height:20px}.sv-js.on{border-color:var(--gold2);box-shadow:0 0 20px -8px var(--gold)}
.sv-pc{white-space:nowrap}.sv-fc{position:absolute;top:3px;right:4px;font-style:normal;font-size:13px;line-height:1}
.sv-band[hidden]{display:none}.sv-band{margin:8px 0 0;padding:10px 12px;border:1px solid rgba(210,43,63,.45);border-radius:8px;background:linear-gradient(180deg,rgba(120,14,28,.3),rgba(70,8,18,.16));box-shadow:inset 0 1px 0 rgba(255,255,255,.04);font-size:14px;line-height:1.4;animation:svIn .35s ease-out}
.sv-band>span{font-weight:700}.sv-band b{color:#fff;font-weight:800}.sv-band small{display:block;color:var(--mu);font-size:12px;font-weight:500;margin-top:2px}
.sv-band.good{border-color:rgba(79,208,138,.5);background:linear-gradient(180deg,rgba(30,110,60,.24),rgba(20,70,40,.12));animation:svIn2 .35s ease-out}.sv-band.good>span{color:#9be8bd}
.sv-band.bad{text-align:center;padding:12px;border-color:rgba(255,90,110,.55);animation:svHit .55s ease-out}.sv-band.bad>span{color:#ff6b7d;font-weight:900;font-size:16px}.sv-band.bad b{color:inherit;font-weight:900}
@keyframes svIn{from{opacity:0;transform:translateY(-4px)}}@keyframes svIn2{from{opacity:0;transform:translateY(-4px)}}
@keyframes svHit{0%{opacity:0;transform:scale(1.04)}35%{opacity:1;transform:none;box-shadow:0 0 0 2px rgba(255,90,110,.3),0 0 28px -6px #ff5a6e}100%{box-shadow:inset 0 1px 0 rgba(255,255,255,.04)}}
.sv-p.sv-can{cursor:pointer;border-color:rgba(203,165,94,.42);transition:border-color .2s,transform .12s}.sv-p.sv-can:hover,.sv-p.sv-can:focus-visible{border-color:rgba(203,165,94,.85);outline:none}.sv-p.sv-can:active{transform:scale(.97)}
.sv-p.sv-sel{border-color:var(--gold);box-shadow:0 0 0 1px var(--gold),0 0 16px -4px rgba(214,170,92,.6)}
.sv-p.sv-done{border-color:rgba(203,165,94,.08)}.sv-p.sv-done>:not(.sv-bub):not(.sv-bd):not(.sv-stamp){opacity:.4}
.sv-bd{position:absolute;top:3px;left:4px;font-style:normal;font-size:12px;line-height:1}.sv-sh~.sv-bd,.sv-gd~.sv-bd{top:17px}.sv-gd~.sv-sh~.sv-bd{top:30px}
.sv-p .sv-bub{position:absolute;left:50%;top:calc(100% + 7px);transform:translateX(-50%);z-index:6;width:max-content;max-width:min(210px,62vw);text-align:center;line-height:1.3;background:#f3e2b8;color:#1a1408;font-size:12px;font-weight:700;padding:5px 10px;border-radius:10px;box-shadow:0 6px 16px rgba(0,0,0,.55);pointer-events:none;animation:svPop .22s ease-out}
.sv-bub small{display:block;font-size:10.5px;font-weight:600;opacity:.7}.sv-p.sv-spk{border-color:var(--gold2);box-shadow:0 0 0 1px var(--gold2)}
.sv-bub::before{content:"";position:absolute;left:50%;top:-5px;margin-left:-5px;border:5px solid transparent;border-top:0;border-bottom-color:#f3e2b8}@keyframes svPop{from{opacity:0;scale:.9}}
.sv-grid>.sv-p:nth-child(4n+1) .sv-bub{transform:translateX(-22px)}.sv-grid>.sv-p:nth-child(4n+1) .sv-bub::before{left:22px}
.sv-grid>.sv-p:nth-child(4n) .sv-bub{left:auto;right:50%;transform:translateX(22px)}.sv-grid>.sv-p:nth-child(4n) .sv-bub::before{left:auto;right:22px;margin:0 -5px 0 0}
.sv-stamp{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) rotate(-12deg);font-style:normal;font-weight:900;font-size:15px;letter-spacing:.02em;padding:2px 7px;border:2.5px solid;border-radius:6px;white-space:nowrap;background:rgba(12,10,12,.9);box-shadow:0 0 0 1px rgba(0,0,0,.6),0 6px 14px -4px rgba(0,0,0,.7);z-index:2;pointer-events:none}
.sv-stamp.bad{color:#ff5a6e;border-color:#ff5a6e;text-shadow:0 0 10px rgba(255,90,110,.45)}.sv-stamp.good{color:#4fd08a;border-color:#4fd08a;font-size:12px}
.sv-stamp.sv-new{animation:svStamp .34s cubic-bezier(.3,1.5,.5,1)}@keyframes svStamp{from{opacity:0;scale:1.7}}
.sv-say{display:grid;gap:8px;margin:4px 0 10px;padding:12px;border:1px solid rgba(203,165,94,.5);border-radius:10px;background:linear-gradient(180deg,#18161c,#0d0d10);box-shadow:0 14px 30px -18px #000,inset 0 1px 0 rgba(255,255,255,.04);animation:svIn .25s ease-out}.sv-say[hidden]{display:none}
.sv-say .btn{margin:0;padding:11px 8px;font-size:15px}.sv-say .btn .sv-sub{font-size:11.5px}.sv-sayh{color:var(--gold2);font-weight:800;font-size:15px;padding:0 2px 2px}
.dlg.sv-sheet{place-items:end center;padding:0;background:rgba(0,0,0,.35);-webkit-backdrop-filter:none;backdrop-filter:none;animation:svFade .25s}@keyframes svFade{from{opacity:0}to{opacity:1}}
.box.sv-sheet{max-width:520px;border-radius:18px 18px 0 0;border-bottom:0;border-color:rgba(203,165,94,.45);padding:18px 18px calc(18px + env(safe-area-inset-bottom));display:grid;grid-template-columns:1.35fr 1fr;gap:10px;align-items:center;box-shadow:0 -18px 40px -12px #000,inset 0 1px 0 rgba(241,219,166,.18);animation:svUp .32s cubic-bezier(.2,.8,.2,1)}
.box.sv-sheet>:not(.btn){grid-column:1/-1}.box.sv-sheet .btn{margin:4px 0 0}.box.sv-sheet .mu{margin:0}@keyframes svUp{from{transform:translateY(100%)}}
.sv-vr.sv-tie{border-style:dashed;border-color:rgba(241,219,166,.75);background:rgba(214,170,92,.07)}
.sv-one .sv-opts{grid-template-columns:1fr}
@media (max-width:359px){.sv-tw{display:none}}
@media (max-height:700px){.sv-grid{gap:4px;margin:8px 0}.sv-p{padding:5px 2px 4px}.sv-hud{margin-bottom:6px}.sv-vr{padding:4px 8px}}`;
let cssOn=false;
function css(){if(cssOn)return;cssOn=true;const s=document.createElement('style');s.textContent=CSS;document.head.appendChild(s)}
function dom(){
  css();if(el)return;
  el=document.createElement('section');el.id='surv';el.className='screen';el.hidden=true;
  el.innerHTML=`<div class="top"><button class="ib" data-sv="quit" aria-label="나가기">←</button><div class="ttl">일곱 밤<span class="sv-tw">의 서바이벌</span></div><span class="pill sv-pill"></span><button class="ib" data-sv="rules" aria-label="규칙">?</button></div>
<div class="sv-hud"><span class="sv-air"><i></i>ON AIR</span><span class="sv-now"></span><span class="sv-pot">상금 <b>0</b>칩</span></div>
<div class="sv-tl"></div><div class="sv-band" hidden aria-live="polite"></div><div class="sv-grid"></div><div class="sv-say" hidden></div><div class="talk sv-talk" aria-live="polite"></div><div class="hint sv-hint"></div><div class="bar sv-bar"></div>`;
  document.querySelector('main').appendChild(el);
  // 칸 눌러 한마디(심리전 쉽게 12-19): 말 걸 수 있는 칸만(canTalk), 키보드는 Enter·Space
  const gr=el.querySelector('.sv-grid'),hit=e=>{const c=e.target.closest('[data-p]');if(!c||!tk||!tk.res||!canTalk(c.dataset.p))return false;const r=tk.res;tk.res=null;r(c.dataset.p);return true};
  gr.onclick=hit;gr.onkeydown=e=>{if((e.key==='Enter'||e.key===' ')&&hit(e))e.preventDefault()};
}
const STEPS=[['am','아침'],['day','낮'],['pm','저녁'],['night','밤'],['cliff','벼랑 끝']];
let STEP='am';
// 심리전 쉽게(12-19) 화면 상태: band 판 위 띠({t:HTML,s,c:'fire'|'bad'|'good'}), rum 오늘 소문(🔥 칸), tk 칸 눌러 한마디 중({left,done,res,sel}), bub 칸 말풍선({id,t}), stamp 칸 도장({id:{c,t}})
let band=null,rum=null,tk=null,bub=null,stamp={};
const psyOff=()=>{band=null;rum=null;tk=null;bub=null;stamp={}};
function render(step){
  if(step&&step!==STEP){STEP=step;mark(step)}
  const fin=st.phase==='final',n=alive().length,cur=STEPS.findIndex(s=>s[0]===STEP),
    SUB={am:splitting?'나눠 앉기':'금고',day:'메인 게임',pm:n>=5?'투표':'방패',night:'지목',cliff:'1:1'};
  q('.sv-pill').textContent=fin?'결승':`DAY ${st.day} · ${n}명`;
  q('.sv-pot b').textContent=svPot(st);
  const idol=!fin&&st.idol; // 결승에선 숨은 방패를 못 쓰니 안 보임
  q('.sv-now').textContent=idol==='me'?'숨은 방패 · 내 손에':idol?'숨은 방패 · 누군가의 손에':'';
  const tl=q('.sv-tl');tl.classList.toggle('fin',fin);
  tl.innerHTML=fin?'<div class="sv-st on"><small>FINAL</small>결승 · 세 판 중 두 판</div>':STEPS.map(([k,a],i)=>`<div class="sv-st${i===cur?' on':i<cur?' done':''}"><small>${SUB[k]}</small>${a}</div>`).join('');
  const gh={};for(const[o,t]of Object.entries(st.ghost))if(!svP(st,o).alive)gh[t]=(gh[t]||0)+1;
  const bd=q('.sv-band');bd.hidden=fin||!band;if(band&&!fin){bd.className='sv-band'+(band.c?' '+band.c:'');bd.innerHTML=`<span>${band.t}</span>${band.s?`<small>${esc(band.s)}</small>`:''}`}
  q('.sv-grid').innerHTML=st.ps.map(p=>{const c=info(p.id),me=p.id==='me',g=p.alive?Math.min(gh[p.id]||0,SV_GHOST):0;
    const tr=p.alive&&!me&&!fin?svTr(st,p.id,'me'):-1,sh=p.alive&&p.shield||me&&idol==='me'; // 얼굴: 나를 대하는 마음(믿음 0~3, 심리전 12-19 — 하트 대신 쉽게)
    const sp=stamp[p.id],can=!!tk&&!!tk.res&&canTalk(p.id),bg=!me&&p.alive&&!fin&&!sp?(ally(p.id)?'🤝':rum&&rum.id===p.id?'🔥':''):''; // 도장이 찍힌 칸은 🤝·🔥 대신 도장
    return`<div class="sv-p${p.alive?'':' out'}${me?' me frame':''}${hot.includes(p.id)?' hot':''}${can?' sv-can':''}${tk&&tk.done.includes(p.id)?' sv-done':''}${tk&&tk.sel===p.id?' sv-sel':''}${bub&&bub.id===p.id?' sv-spk':''}" data-p="${p.id}"${can?` role="button" tabindex="0" aria-label="${esc(c.name)}에게 말 걸기"`:''}>${mono(c)}<b>${esc(c.name)}</b><span class="sv-pc">${p.alive?p.chips+'칩':'OUT · '+p.out+'일'}${tr<0?'':`<i class="sv-fc" role="img" aria-label="${svFaceT(tr)}" title="나를 대하는 마음 · ${svFaceT(tr)}">${svFace(tr)}</i>`}</span>`+
      (g?`<em class="sv-gd" title="빈 의자 표 ${g}장">${'<i></i>'.repeat(g)}</em>`:'')+
      (p.alive&&p.shield?'<i class="sv-sh" title="방패">🛡</i>':me&&idol==='me'?'<i class="sv-sh sv-hid" title="숨은 방패">🛡</i>':'')+
      (bg?`<i class="sv-bd${sh?' sh':''}" title="${bg==='🤝'?'오늘 같은 편':'소문'}">${bg}</i>`:'')+(sp?`<em class="sv-stamp ${sp.c}${sp.on?'':' sv-new'}">${esc(sp.t)}</em>`:'')+
      (bub&&bub.id===p.id?`<span class="sv-bub"><small>${esc(c.name)}</small>${esc(bub.t)}</span>`:'')+'</div>'}).join('');
  for(const k in stamp)stamp[k].on=1; // 「쾅」(sv-new)은 처음 그릴 때만 — 칸을 매번 새로 만들어서 없으면 render마다 다시 찍힘
  // 얼굴이 바뀌면 이유 한 줄(12-20, 34번). 약속 도장이 찍힌 칸(띠가 이미 「더/덜 좋아해요」라고 말함)은 빼고, 내가 약속을 깬 때(띠 「다들 덜 좋아해요」)는 안 말함. 소문 띠(🔥)는 얼굴과 상관없어 막지 않음
  const fz=fin||!svP(st,'me').alive?null:Object.fromEntries(alive().filter(p=>p.id!=='me').map(p=>[p.id,svFace(svTr(st,p.id,'me'))]));
  const fc=fz&&lastFz&&!stamp.me?Object.keys(fz).filter(id=>lastFz[id]&&lastFz[id]!==fz[id]&&!stamp[id]):[];
  if(fc.length)say(null,`얼굴이 바뀌었어요: ${fc.map(id=>`${nm(id)} ${lastFz[id]}→${fz[id]}`).join(', ')}. 얼굴은 나를 대하는 마음이에요(약속을 지키면 좋아지고, 찍거나 약속을 깨면 나빠져요).`);
  lastFz=fz;
}
// 오늘 나와 같은 편(내가 건 약속이 받아졌거나, 봇이 먼저 건 같이 찍기를 받음) — 칸 🤝
const tls=()=>st.talk&&st.talk.day===st.day?st.talk.ls:[];
const ally=b=>tls().some(r=>r.f==='me'&&r.to===b&&r.ok&&(r.k==='pact'||r.o&&r.k==='push'));
const canTalk=id=>!!tk&&!tk.done.includes(id)&&svBot(id)&&!!svP(st,id)&&svP(st,id).alive;
function say(id,t){if(!run.dead)sayTo(q('.sv-talk'),st.ps.map(p=>PL(p.id)),id,t)}
// 연출 기다림. 화면을 탭하면(hurry) 지금 기다림 하나만 바로 끝남 — 순서·결과는 그대로
let hurry=null;
function wait(n){const R=run;return new Promise(r=>{const go=()=>{clearTimeout(h);if(hurry===go)hurry=null;if(!R.dead)r()},h=setTimeout(go,ms(n));hurry=go})}
function flash(t,kind,sub){if(run.dead||AUTO)return;const f=document.createElement('div');f.className='flash'+(kind?' '+kind:'');f.innerHTML=`<b>${esc(t)}</b>${sub?`<small>${esc(sub)}</small>`:''}`;document.body.appendChild(f);setTimeout(()=>f.remove(),1500)}
// 아래 단추 하나 누를 때까지(자동 시험은 알아서 누름)
function next(label,hint){const R=run;return new Promise(res=>{if(R.dead)return;
  show('surv');const b=document.createElement('button');b.className='btn';b.textContent=label;q('.sv-hint').textContent=hint||'';
  b.onclick=()=>{q('.sv-bar').innerHTML='';q('.sv-hint').textContent='';if(!R.dead)res()};
  q('.sv-bar').replaceChildren(b);if(AUTO)setTimeout(()=>b.click(),ms(0))})}
// 아래 줄 단추 둘: 앞 단추면 true. 자동 시험은 true
function next2(a,b,hint){const R=run;return new Promise(res=>{if(R.dead)return;
  show('surv');q('.sv-hint').textContent=hint||'';
  const mk=(t,v,g)=>{const e=document.createElement('button');e.className='btn'+(g?' ghost':'');e.textContent=t;e.onclick=()=>{q('.sv-bar').innerHTML='';q('.sv-hint').textContent='';if(!R.dead)res(v)};return e};
  const x=mk(a,true);q('.sv-bar').replaceChildren(x,mk(b,false,1));if(AUTO)setTimeout(()=>x.click(),ms(0))})}
// 탈락 뒤 관전을 그만두면: 남은 승부를 봇끼리 계산하고 결과
function quitWatch(){stopGame();spectOff();finishRest()}
// 고르는 창: opts=[{t,v,sub,ghost}] 중 하나의 v. auto=자동 시험 때 고를 v
function ask(html,opts,auto,cls){const R=run;return new Promise(res=>{if(R.dead)return;
  const bs=opts.map((o,i)=>`<button class="btn${o.ghost?' ghost':''}" data-svo="${i}">${esc(o.t)}${o.sub?`<small class="sv-sub">${esc(o.sub)}</small>`:''}</button>`).join('');
  openDlg(html+(opts.length>3?`<div class="sv-opts">${bs}</div>`:bs),cls);
  const btns=[...document.querySelectorAll('#box [data-svo]')];
  btns.forEach(b=>b.onclick=()=>{closeDlg();if(!R.dead)res(opts[+b.dataset.svo].v)});
  if(AUTO)setTimeout(()=>{const i=opts.findIndex(o=>o.v===auto);btns[Math.max(0,i)].click()},SLOW?900:20)})}
// 연출이 끝난 창(.sv-cta 자리)에 단추를 달고 누를 때까지
function btn(label){const R=run;return new Promise(res=>{if(R.dead)return;
  const b=document.createElement('button');b.className='btn';b.textContent=label;b.onclick=()=>{closeDlg();if(!R.dead)res()};
  document.querySelector('#box .sv-cta').replaceChildren(b);b.focus({preventScroll:true});if(AUTO)setTimeout(()=>b.click(),SLOW?900:20)})}
const ok1=(t='계속')=>[{t,v:1}];
const ms1=ids=>`<div class="sv-ms">${ids.map(id=>mono(info(id),1)).join('')||'<span class="mu">없음</span>'}</div>`;

// ── 게임 돌리기(나올 게임은 CORE의 SV_SET 배치표) ──
function fits(g,n){const r=Array.isArray(g.range)?g.range:[g.players,g.players];return n>=r[0]&&n<=r[1]}
const T=id=>GAMES[id]?GAMES[id].title:PLAN.find(x=>x.id===id).t;
const D=id=>PLAN.find(x=>x.id===id).d;
// 마지막 의자(chair)는 GAMES가 아니라 index.html의 start()로 돈다: 3~8명이면 한 바퀴(세 라운드)를 메인 게임으로
const okGame=(id,n)=>id==='chair'?n>=3&&n<=8:!!GAMES[id]&&fits(GAMES[id],n);
// 배치표에서 지금 인원에 맞고 이번 판에 아직 안 나온 게임(다 나왔으면 처음부터). 하나도 없으면 빈 배열(메인=추첨, 벼랑 끝=결승 보드→동전)
function pool(cat,n){const u=st.used[cat]||(st.used[cat]=[]),ok=svSet(cat,n).filter(id=>okGame(id,n));
  let c=ok.filter(id=>!u.includes(id));if(!c.length){c=ok.slice();u.length=0}return shuffle(c,Math.random)}
function pick(cat,n){const id=pool(cat,n)[0];if(id)st.used[cat].push(id);return id||null}
function norm(order,ids){const o=(Array.isArray(order)?order:[]).filter((id,i,a)=>ids.includes(id)&&a.indexOf(id)===i);for(const id of ids)if(!o.includes(id))o.push(id);return o}
// 내가 하는 판: 이번 서바이벌에서 처음 나온 게임이면 딜러 소개부터
// cam: 관전할 때 내 자리에 앉힐 봇(그 봇 시점, index.html spectOn). 결과의 'me'는 cam으로 되돌린다
// drawOk: 무승부를 그대로 쓰는 판(결승 — 비긴 판은 세지 않음) → index.html이 무승부 돌림판을 안 띄움(디자인 12-19)
// up: 참가자에 덧붙일 칸 {id:{lv|tm}} — 결승 봇 단계·재도전 시간(12-20)
function play(id,ids,cam,drawOk,up){const R=run;return new Promise(res=>{let fin=false;
  const end=r=>{if(fin||R.dead)return;fin=true;spectOff();res(r||{})},
    then=r=>end(cam&&r?{...r,order:(Array.isArray(r.order)?r.order:[]).map(x=>x==='me'?cam:x)}:r),
    seat=cam&&{name:nm(cam),c:info(cam).c,type:svType(cam)},
    go=()=>{if(R.dead)return;if(STEP==='day')mark('play');
      if(cam)spectOn({name:seat.name,skip:()=>{if(fin)return;stopGame();end(simRes(id,ids))},quit:svP(st,'me').alive?null:quitWatch},id==='chair'?'game':'play');
      if(id==='chair')start({ids:cam?ids.map(x=>x===cam?'me':x):ids,then,spect:seat});
      else startGame(id,{players:cam?[{...seat,id:'me',me:true},...ids.filter(x=>x!==cam).map(PL)]:['me',...ids.filter(x=>x!=='me')].map(x=>({...PL(x),...(up&&up[x])})),then,spect:!!cam,drawOk:!!drawOk,
        onErr:()=>{stopGame();say(null,'게임에 문제가 생겨 이 판은 봇 계산 결과로 정합니다.');end(simRes(id,ids))}})}; // 게임 오류: 로비로 나가면 1:1 도중이 패배로 남았음(12-23)
  // 요약까지 본 게임(index.html markSum·sumSeen)은 판이 바뀌어도 설명 생략
  if(AUTO||st.seen.includes(id)||sumSeen()[id]||!INTRO[id])go();else{st.seen.push(id);openIntro('start',id,go)}})}
// 마지막 의자 한 바퀴를 봇끼리(index.html CORE 함수)
function simChair(ids){const S=newGame(Math.random,null,ids);for(let r=0;r<ROUNDS;r++){startRound(S);playRound(S)}
  const o=shuffle(S.P.slice(),Math.random).sort((a,b)=>b.stage-a.stage).map(p=>p.id),sg=x=>S.P.find(p=>p.id===x).stage;
  return{order:o,tie:[o[0],o[o.length-1]].map(x=>o.filter(y=>sg(y)===sg(x))).filter((g,i,a)=>g.length>1&&!(i&&g[0]===a[0][0])).map(ids=>({ids}))}} // tie: 1등·꼴찌 자리 동점(돌림판용)
// 봇끼리 하는 판: 게임의 sim으로 {order, draw}
function simRes(id,ids){if(id==='chair')return simChair(ids);
  try{const r=GAMES[id].sim(Math.random,ids.map(x=>({id:x,type:svType(x)})));return{order:norm(r&&r.order,ids),draw:!!(r&&r.draw),tie:r&&r.tie}}
  catch(e){console.error('sim 실패',id,e);return{order:shuffle(ids.slice(),Math.random)}}}
const simGame=(id,ids)=>simRes(id,ids).order;
const coin=(a,b)=>Math.random()<.5?a:b;
// 벼랑 끝 후보 2개(없으면 결승 보드 1개)
function cliffPair(){const p=pool('cliff',2);return p.length?p.slice(0,2):pool('final',2).slice(0,1)}
function finals(){const f=shuffle(svSet('final').filter(id=>okGame(id,2)),Math.random);return f.length?f:shuffle(svSet('cliff').filter(id=>okGame(id,2)),Math.random)}

// ── 대사(봇은 성격대로 15자 안팎, 딜러는 하십시오체) ──
const JP_LINE={loyal:()=>'다 같이 넣어요. 저는 넣습니다.',fox:()=>'저도 넣을게요. 믿으세요.',greedy:p=>p?'이번만 넣어 준다.':'남 좋은 일은 안 해.',
  safe:()=>'칩은 아껴야죠.',calc:()=>'절반만 넘으면 모두 이득입니다.',bluff:()=>'난 무조건 넣어!',coward:p=>p?'넣을게요… 다들 넣는 거죠?':'저, 저는 이번엔…'};
// 기준이 있는 성격은 그날 기준(SV_CRIT)에 맞는 대사 — 12-07 기준이 날마다 바뀐 뒤 대사가 엇나가지 않게
const HINT={greedy:{chips:[t=>`${t} 칩이 제일 탐나.`,t=>`칩 많은 ${t}부터 치워야지.`],top:[t=>`오늘 잘나간 ${t}부터 치워야지.`,t=>`${t}, 오늘 너무 앞섰어.`]},
  safe:{poor:[t=>`칩이 적은 ${t} 이름을 쓸게요.`,t=>`조용히 ${t} 이름을 쓸게요.`],low:[t=>`${jo(t,'이','가')} 오늘 제일 약했어요.`,t=>`오늘 처진 ${t} 이름을 쓸게요.`]},
  calc:{low:[t=>`오늘 순위로는 ${t}입니다.`,t=>`오늘 결과로 보면 ${t} 쪽입니다.`],firsts:[t=>`1등 횟수로는 ${t}입니다.`,t=>`길게 보면 ${jo(t,'이','가')} 제일 위험합니다.`]},
  fox:{firsts:[t=>`${t}, 너무 잘나가.`,t=>`1등 많이 한 ${jo(t,'을','를')} 끌어내려야지.`],poor:[t=>`칩 없는 ${t}부터 정리하자.`,t=>`약할 때 ${jo(t,'을','를')} 보내야지.`]},
  loyal:{free:[t=>`금고에 안 넣었죠, ${t}. 이번엔 안 봐줘요.`,t=>`원칙대로 ${t} 이름을 씁니다.`],low:[t=>`오늘 순위대로 ${t} 이름을 씁니다.`,t=>`${t}, 원칙대로 갑니다.`]},
  bluff:[t=>`다들 ${t} 찍어! 내 말 믿어.`,t=>`${t}? 오늘로 끝이지.`],
  coward:[t=>`저… ${t} 쪽으로 할래요.`,t=>`다들 ${jo(t,'이라면','라면')}… 저도요.`]};
const VOTE_LINE={greedy:'칩 많은 게 죄지.',safe:'미안해요, 안전하게 갔어요.',calc:'숫자는 거짓말을 안 합니다.',bluff:'거 봐, 내 말 맞지!',loyal:'원칙대로 했습니다.',fox:'미안, 견제는 기본이야.',coward:'다들 그쪽이라서…'};
const NOM_LINE={greedy:t=>`${t}, 칩 좀 내놔 봐.`,calc:t=>`${t} 쪽이 확률상 낫습니다.`,fox:t=>`${t}, 네가 제일 무서워.`,
  safe:t=>`${t}… 미안해요.`,loyal:t=>`${t}, 정정당당하게 해요.`,bluff:t=>`${t}! 나와! 한 방이면 끝나.`,coward:t=>`저… ${t}… 고를게요.`};
// 빈 의자 표를 왜 그 사람에게(봇 규칙 svGhostBot과 같은 차례로 읽음): w 나를 이김 · v 나에게 표 · r 무작위
const svGhostWhy=(lo,w,votes,g)=>g===w?'w':votes&&votes[g]===lo?'v':'r',GHOST_WHY={w:'나를 이긴 사람',v:'나에게 표를 준 사람',r:'무작위(고른 이유 없음)'};
const GHOST_LINE={greedy:t=>`${t}, 이 빚은 갚는다.`,safe:t=>`${t}, 조심하세요.`,calc:t=>`${t}, 계산은 안 끝났어요.`,bluff:t=>`${t}! 두고 보자!`,
  loyal:t=>`${t}, 잊지 않을게요.`,fox:t=>`다음은 ${t} 차례야.`,coward:t=>`${t}… 미워할 거예요.`};
const SPLIT_LINE={greedy:'나눠? 난 혼자 다 가져.',safe:'셋이 나누면 확실하죠.',calc:'칩부터 세 보겠습니다.',bluff:'나눠도 좋고, 이겨도 좋고!',
  loyal:'셋이 같이 내려가요.',fox:'좋아, 나누자. 진심이야.',coward:'나눠요… 제발요.'};
// 한마디(정해진 말 고르기만 — 대표 12-19 '채팅을 직접 치는 방식이 아니라 선택지중 고르는거지??', '말이 어렵지 않게': 쉬운 말 한 줄 15자 안팎)
const MY_LINE={pact:()=>'우리 같은 편 해요. 서로 찍지 말아요.',push:(x,pm)=>pm?`오늘은 ${x} 찍어요.`:`${x} 쪽을 골라요.`,beg:()=>'저 좀 봐주세요.',warn:(x,pm)=>pm?'저 찍으면 기억할게요.':'저 고르면 기억할게요.'};
const PACT_YES={loyal:'좋아요, 약속해요.',coward:'네… 약속할게요.',safe:'좋아요, 서로 조심해요.',calc:'좋습니다. 서로 이득이죠.',greedy:'좋아, 이번만이야.',fox:'물론이죠. 믿어요.',bluff:'콜! 약속이다!'};
const PACT_NO={loyal:'오늘은 원칙대로 할게요.',coward:'저, 약속은 좀…',safe:'약속은 안 할래요.',calc:'지금은 안 됩니다.',greedy:'약속? 난 안 해.',fox:'글쎄, 생각해 볼게.',bluff:'약속 같은 건 안 해!'};
// 봇 대답. 여우·허세는 부탁·같이 찍기에 늘 좋다고 함(진짜로 들어줄지는 따로 — 믿을지는 내가 판단)
function reply(b,r){const t=svType(b),liar=t==='fox'||t==='bluff';
  if(r.k==='pact')return!r.ok&&svTr(st,b,r.f)<=0?'당신은 못 믿어요.':(r.ok?PACT_YES:PACT_NO)[t]||'글쎄요.';
  if(r.k==='push')return r.ok||liar?`좋아요, ${who(r.x)} 쪽으로요.`:'제 생각은 달라요.';
  if(r.k==='beg')return r.ok||liar?'알겠어요, 봐줄게요.':'그건 어렵겠어요.';
  return r.ok>0?'아, 알겠어요…':r.ok<0?'협박이야? 두고 봐.':'기억해 둘게요.'}
// 내가 동점 결정·지목할 때 후보 봇이 먼저 거는 말(svBotAsk)
const ASK_LINE={beg:b=>svType(b)==='coward'?'제발 저는 빼 주세요…':'저 좀 봐주세요.',warn:b=>svType(b)==='greedy'?'날 고르면 후회할걸.':svType(b)==='bluff'?'나 고르면 두고 봐!':'저 고르면 기억할게요.',
  push:(b,x)=>`${x} 쪽이 낫죠.`,deal:()=>'봐주면 저도 봐줄게요.'};
// 2차(12-19) 뒷거래·허세 선언 말(쉬운 말, 한 줄 15자 안팎). 여우·허세는 거래를 받고도 안 지킬 수 있음(속은 CORE keep)
const DEAL_YES={greedy:'좋아, 거래 성립.',fox:'좋아요, 믿어 봐요.',calc:'좋습니다. 거래하죠.',bluff:'콜! 거래다!',coward:'네… 알겠어요.',safe:'좋아요, 이번만요.',loyal:'이번만 받을게요.'};
const DEAL_NO={greedy:'그걸로는 부족해.',fox:'글쎄, 안 할래.',calc:'안 맞는 거래네요.',bluff:'싫은데?',coward:'저, 그런 건 좀…',safe:'그런 건 안 받아요.',loyal:'칩으로는 안 돼요.'};
const DOUBT_LINE={fox:'의심! 거짓말이지?',calc:'의심합니다. 확인하죠.',greedy:'의심! 보여 줘 봐.',bluff:'의심! 허세 같은데?',safe:'의심할게요.',loyal:'확인해 봐도 될까요?',coward:'혹시… 의심해도 돼요?'};
const claimOf=id=>svTalk(st).ls.find(r=>r.k==='claim'&&r.f===id);
const claimTag=id=>{const r=claimOf(id);return!r?'':r.res<0?' · 🤥 거짓 선언':r.res>0?' · 🛡 숨은 방패 있음':' · 📢 방패 있대요'};
const pacted=b=>svTalk(st).ls.some(r=>r.k==='pact'&&r.ok&&r.f==='me'&&r.to===b);
// 내 한마디 → 봇 대답(받았는지는 CORE svSay). pm=저녁 투표 전(말 모양이 조금 다름)
async function talkTo(b,k,x,pm){const R=run,r=svSay(st,'me',b,k,x,Math.random);
  say('me',`${nm(b)}, ${MY_LINE[k](x&&who(x),pm)}`);await wait(900);if(R.dead)return null;
  const t=reply(b,r);say(b,t);bub={id:b,t};render();await wait(1500);if(bub&&bub.id===b)bub=null;if(!R.dead)render();return R.dead?null:r}
// 판 아래 패널(모달 아님 — 판을 보며 고름, 심리전 쉽게 12-19): opts=[{t,v,sub,ghost}] 중 하나의 v. auto=자동 시험 때 고를 v
function panel(h,opts,auto){const R=run;return new Promise(res=>{if(R.dead)return;const p=q('.sv-say');
  p.innerHTML=`<div class="sv-sayh">${h}</div>`+opts.map((o,i)=>`<button class="btn${o.ghost?' ghost':''}" data-svk="${i}">${esc(o.t)}${o.sub?`<small class="sv-sub">${esc(o.sub)}</small>`:''}</button>`).join('');
  p.hidden=false;const bs=[...p.querySelectorAll('[data-svk]')];
  bs.forEach(b=>b.onclick=()=>{p.hidden=true;p.innerHTML='';if(!R.dead)res(opts[+b.dataset.svk].v)});
  bs[0].focus({preventScroll:true});p.scrollIntoView({block:'nearest'});
  if(AUTO)setTimeout(()=>{if(p.hidden)return;const i=opts.findIndex(o=>o.v===auto);bs[Math.max(0,i)].click()},SLOW?900:20)})}
// 저녁 투표 전 한마디(쉽게 12-19 — 창 대신 판 위에서): 사람 칸을 누르면 판 아래 패널에 말 3개(2번까지). 아래 단추: 투표하러 가기 · 숨은 방패 있다고 하기
// 「👉 찍어요」 대상은 자동 1명(svPushTo — 칩 가장 많은 사람). 대답은 그 칸 말풍선, 약속이 되면 🤝, 말 건 칸은 흐리게. tg=오늘 표를 받을 수 있는 사람
async function talks(tg){const R=run;tk={left:2,done:[],res:null,sel:null};
  while(tk.left>0&&!R.dead){const cl=!claimOf('me')&&!first(),bs=alive().map(p=>p.id).filter(canTalk);
    const c=await new Promise(res=>{tk.res=res;render();q('.sv-hint').textContent=bs.length?`사람 칸을 눌러 한마디 해요 · ${tk.left}번 남음`:'';
      const mk=(t,v,g)=>{const e=document.createElement('button');e.className='btn'+(g?' ghost':'');e.textContent=t;e.onclick=()=>{if(tk&&tk.res===res){tk.res=null;res(v)}};return e};
      q('.sv-bar').replaceChildren(mk('투표하러 가기','vote'),...(cl?[mk('📢 숨은 방패 있다고 하기','claim',1)]:[]));
      if(AUTO)setTimeout(()=>{if(!tk||tk.res!==res)return;const r=Math.random(),g=bs.length&&q(`.sv-grid [data-p="${one(bs)}"]`);
        if(cl&&r<.15)q('.sv-bar .ghost').click();else if(g&&r<.6)g.click();else q('.sv-bar .btn').click()},SLOW?900:20)});
    q('.sv-bar').innerHTML='';q('.sv-hint').textContent='';
    if(R.dead||c==='vote')break;
    if(c==='claim'){render();await myClaim();continue}
    tk.sel=c;render();
    const x=svPushTo(st,'me',c,tg),L=[{t:'🙏 저 좀 봐주세요',v:'beg'},{t:'🤝 우리 같은 편 해요',sub:'약속 · 오늘 밤 서로 안 찍기',v:'pact'},
      ...(x?[{t:'👉 오늘은 ○○ 찍어요',sub:'같이 찍을 사람을 골라요',v:'push'}]:[]),{t:'닫기',v:0,ghost:1}];
    const k=await panel(`${esc(nm(c))}에게 한마디<small class="sv-sub">${esc(info(c).hint)}</small>`,L,one(L.slice(0,-1)).v);
    if(!tk)break;if(R.dead)break;if(!k){tk.sel=null;continue}
    // 같이 찍을 사람 고르기(12-20, 16번 — 전엔 칩 1위로 고정). 자동 시험은 칩 1위
    let y=null;if(k==='push'){const o=tg.filter(z=>z!=='me'&&z!==c);y=await panel(`${esc(nm(c))}에게 「오늘은 누구 찍어요」`,[...o.map(z=>({t:who(z),sub:`칩 ${svP(st,z).chips}개`,v:z})),{t:'닫기',v:0,ghost:1}],x);
      if(!tk)break;if(R.dead)break;if(!y){tk.sel=null;continue}}
    tk.sel=null;tk.done.push(c);tk.left--;if(!await talkTo(c,k,y,1))break}
  tk=null;if(!R.dead)render()}
// 봇이 먼저 제안(쉽게 12-19, 하루 0~1번): 아래에서 올라오는 창 1개. 받으면 내가 건 약속과 똑같이 셈(svOfferTake), 거절은 벌 없음
const OFFER_LINE=o=>o.k==='push'?`오늘 ${who(o.x)} 같이 찍어요.`:'오늘 밤 우리 서로 찍지 말아요.';
async function offerAsk(o){const R=run,b=o.f,n=esc(nm(b));say(b,OFFER_LINE(o));await wait(700);if(R.dead)return;
  const v=await ask(`<div class="kick">PROPOSAL</div><h3>${o.k==='push'?`👉 ${esc(jo(nm(b),'이','가'))} 같이 하재요`:`🤝 ${esc(jo(nm(b),'이','가'))} 손을 내밀어요`}</h3>
<p class="mu">「${esc(OFFER_LINE(o))}」<br><small>${esc(nm(b))}: ${esc(info(b).hint)}</small><br>${o.k==='push'?`받으면 나도 ${esc(jo(who(o.x),'을','를'))} 찍기로 해요. ${n} 칸에 🤝가 붙어요.`:`받으면 ${n} 칸에 🤝가 붙어요. ${esc(jo(nm(b),'이','가'))} 약속을 깨면 개표 때 크게 알려 드려요.`}</p>`,
    [{t:'🤝 좋아요',v:1},{t:'거절',v:0,ghost:1}],AUTO?(Math.random()<.6?1:0):1,'sv-sheet');
  if(R.dead)return;if(v)svOfferTake(st,o);say('me',v?'좋아요!':'이번엔 거절할게요.');bub={id:b,t:v?'좋아요, 약속!':'아쉽네요.'};render();await wait(1200);if(bub&&bub.id===b)bub=null;if(!R.dead)render()}
// 동점 결정·밤 지목 전 한마디(내가 후보, 정하는 사람 b가 봇): 1번. 밤은 창 1개(👉 대상·🪙 칩 수 자동 — 쉽게 12-19), 저녁 동점은 판 아래 패널(저녁 창을 늘리지 않게)
async function plead(b,opts,tie){const R=run,o=opts.filter(x=>x!=='me'&&x!==b),x=svPushTo(st,'me',b,o),n=tie?0:svDealN(st,'me');
  const L=[{t:'🙏 저 좀 봐주세요',v:'beg'},...(x?[{t:`👉 ${who(x)} 쪽을 골라요`,v:'push'}]:[]),
    ...(n>0?[{t:`🪙 칩 ${n}개 드릴게요. 저 말고요`,sub:'나를 안 고르면 그때 칩이 건너가요',v:'bribe'}]:[]),{t:'말 안 하기',v:0,ghost:1}];
  const k=tie?await panel(`${esc(jo(nm(b),'이','가'))} 동점인 사람 중에서 골라요 · 한마디 할까요?`,L,AUTO?one(L).v:0)
    :await ask(`<div class="kick">NIGHT · TALK</div><h3>${esc(nm(b))}에게 한마디 할까요?</h3><p class="mu">${esc(jo(nm(b),'이','가'))} 후보 중에서 골라요. 말 하나를 할 수 있어요.</p>`,L,AUTO?one(L).v:0,'sv-one');
  if(R.dead||!k)return;
  if(k==='bribe'){const r=svDeal(st,'me',b,n,Math.random);say('me',`${nm(b)}, 칩 ${n}개 드릴게요. 저 말고요.`);await wait(900);if(R.dead)return;
    const t=r&&r.ok?DEAL_YES[svType(b)]:DEAL_NO[svType(b)];say(b,t);bub={id:b,t};render();await wait(1200);if(bub&&bub.id===b)bub=null;if(!R.dead)render();return}
  await talkTo(b,k,k==='push'?x:null,0)}
// 내가 동점 결정·지목할 때: 후보 봇들(3명까지)이 먼저 말을 걸어옴. 돌려줌: 건 말(svAskDone — 약속을 건 봇을 봐주면 믿음 +1)
async function botAsks(opts,night){const R=run,asks=[];
  for(const b of opts.filter(svBot).slice(0,3)){const n=night?svBotDeal(st,b,'me',Math.random):0; // 밤엔 칩을 내밀기도(뒷거래 2차 — 내가 이 봇 말고 다른 사람을 고르면 칩이 들어옴)
    const a=n?{k:'bribe',x:n}:svBotAsk(st,b,'me',opts,Math.random);asks.push({b,...a});await wait(800);if(R.dead)return asks;say(b,n?`칩 ${n}개 드릴게요. 저 말고요.`:ASK_LINE[a.k](b,a.x&&who(a.x)))}
  await wait(900);return asks}
// 허세 선언(2차): 봇 1명까지 「저 숨은 방패 있어요」 → 내가 의심하거나 믿기. 의심하면 바로 확인
async function botClaim(){const R=run,r=svClaimBot(st,Math.random);if(!r)return;
  say(r.f,'저 숨은 방패 있어요.');await wait(1100);if(R.dead||!svP(st,'me').alive)return;
  const v=await ask(`<div class="kick">EVENING · BLUFF</div><h3>${esc(jo(nm(r.f),'이','가'))} “숨은 방패 있어요”래요</h3><p class="mu">거짓말 같으면 의심해요. 바로 확인해서 거짓이면 ${esc(jo(nm(r.f),'이','가'))}, 진짜면 내가 칩 ${SV_DOUBT}개를 내요.</p>`,
    [{t:'🤨 거짓말 같아요',v:1},{t:'믿을게요',v:0,ghost:1}],AUTO&&Math.random()<.4?1:0,'sv-one');
  if(R.dead||!v)return;svDoubt(st,r,'me');say('me','의심! 보여 주세요.');await wait(900);if(R.dead)return;await claimShow(r)}
// 내 선언: 봇 1명(무작위)이 의심할 수도
async function myClaim(){const R=run,r=svClaim(st,'me');say('me','저 숨은 방패 있어요.');await wait(1100);if(R.dead)return;
  const d=svDoubtBot(st,r,Math.random);if(!d){say(null,'아무도 의심하지 않았습니다.');await wait(900);return}
  say(d,DOUBT_LINE[svType(d)]||'의심할게요.');await wait(1000);if(R.dead)return;await claimShow(r)}
// 의심받은 선언 결과: 거짓이면 선언한 쪽이, 진짜면 의심한 쪽이 칩을 냄
async function claimShow(r){const liar=r.res<0,pay=liar?r.f:r.by,get=liar?r.by:r.f,bad=pay==='me';render();
  flash(liar?'거짓말':'진짜',bad?'bad':get==='me'?'good':'',`${who(r.f)} · 숨은 방패 ${liar?'없음':'있음'}`);
  say(null,`${liar?'거짓말이었습니다':'진짜였습니다'}. ${r.n?`${jo(who(pay),'이','가')} ${who(get)}에게 칩 ${r.n}개를 냅니다.`:`${jo(who(pay),'은','는')} 낼 칩이 없습니다.`}`);await wait(1500)}
// 돌림판(디자인 부서 wheel.js의 WHEEL.spin — 아직 없으면 그냥 넘어감). 결과는 이미 정해진 pick, 돌림판은 보여 주기만
async function spin(title,ids,pick,note){const W=window.WHEEL;if(run.dead||!W||typeof W.spin!=='function')return;
  try{await W.spin({title,names:ids.map(id=>({id,name:nm(id),c:info(id).c})),pick,note})}catch(e){console.error('돌림판',e)}}
// 게임 끝 순위를 무작위로 가른 동점(r.tie — 1등·꼴찌 자리) → 돌림판. 순서(order)는 그대로. shortcut: 모두 동점이면 1등만 돌림
async function spinTie(r){const o=r&&Array.isArray(r.order)?r.order:[];if(!o.length||!Array.isArray(r.tie))return;
  for(const g of r.tie){const ids=(g&&Array.isArray(g.ids)?g.ids:[]).filter((x,i,a)=>o.includes(x)&&a.indexOf(x)===i);if(ids.length<2)continue;
    const top=ids.includes(o[0]);await spin(top?'1등 동점':'꼴찌 동점',ids,top?o[0]:o[o.length-1],top?'점수가 같아 돌림판으로 1등을 정해요':'점수가 같아 돌림판으로 꼴찌를 정해요');if(run.dead)return}}
// 저녁 투표 동점(후보 두 자리 경계): 오늘 1등(방패 — 늘 후보 밖)이 정함. 내가 1등이면 고르기·돌림판, 봇이면 성격·말·믿음대로(가끔 돌림판)
async function tieDecide(tl,order,puts){const R=run,T=tl.tie,dec=order[0];let left=T.ids.slice(),pk=[],wheel=false;
  say(null,`동점입니다. 오늘 1등 ${jo(who(dec),'이','가')} 후보 ${T.n}명을 정합니다.`);await wait(1300);if(R.dead)return;
  if(dec==='me'){const asks=await botAsks(left);if(R.dead)return;
    while(pk.length<T.n){const v=await ask(`<div class="kick">EVENING · TIE</div><h3>동점이에요. 오늘 1등인 당신이 정해요</h3><p class="mu">표가 같은 ${left.length}명 가운데 <b>${T.n-pk.length}명</b>을 후보에 올려요. 고른 사람은 나를 덜 믿게 돼요.</p>`,
        [...left.map(id=>({t:nm(id),sub:`칩 ${svP(st,id).chips}개 · ${svFace(svTr(st,id,'me'))} ${svFaceT(svTr(st,id,'me'))}`,v:id})),{t:'돌림판에 맡기기',v:0,ghost:1}],AUTO&&Math.random()<.4?0:one(left));
      if(R.dead)return;if(!v){wheel=true;break}pk.push(v);left=left.filter(x=>x!==v)}
    svPicked(st,'me',pk);svAskDone(st,'me',asks,wheel?T.ids:pk)} // 돌림판에 맡기면 봐준 게 아니라 약속 믿음 +1 없음
  else{if(T.ids.includes('me')&&svP(st,'me').alive){await plead(dec,T.ids,1);if(R.dead)return}
    const b=svTieBot(st,dec,T,order,puts,Math.random);await wait(700);if(R.dead)return;
    if(b){pk=b;say(dec,`${pk.map(who).join(', ')} 쪽으로 할게요.`)}else{wheel=true;say(dec,'돌림판에 맡길게요.')}}
  while(pk.length<T.n){const x=one(left);await spin('누가 후보에 오를까요?',left,x,'돌림판이 멈춘 사람이 후보에 올라요');if(R.dead)return;pk.push(x);left=left.filter(y=>y!==x);say(null,`돌림판이 ${who(x)}에게 멈췄습니다.`)}
  tl.rank=svTieSet(tl.rank,T,pk);render();await wait(1200)}

// ── 하루 ──
function comeback(){if(!st.back)return;const m=svP(st,'me');m.alive=true;m.out=0;st.outs=st.outs.filter(id=>id!=='me');delete st.ghost.me;st.back=false;
  say(null,'재도전에 성공한 당신의 의자가 다시 놓였습니다. 남긴 빈 의자 표는 거둬들입니다.')}
// 아침이 끝난 순간(결과를 보여 주기 전) 저장: 새로 고침으로 금고·숨은 방패·나눠 앉기를 다시 뽑지 못하고, 메인 게임 도중 나가면 이 게임 처음부터(대표 12-18, 12-23 감사 3번)
function amSave(puts,id=pick('main',alive().length)){st.am={day:st.day,id,puts};save()}
async function jackpot(){
  const R=run,al=alive(),n=al.length,need=svNeed(n),me=svP(st,'me'),poor=me.alive&&me.chips<SV_JP;render('am');
  say(null,`공동 금고입니다. ${need}명 이상이 칩 ${SV_JP}개씩 넣으면 열립니다. 넣은 사람은 ${SV_JPR}개를 돌려받고, 모두 보너스를 받습니다.`);
  const plan={};for(const p of al)if(p.id!=='me')plan[p.id]=svJpBot(st,p.id,Math.random);
  const spk=shuffle(al.filter(p=>p.id!=='me'),Math.random).slice(0,3);
  for(const p of spk){await wait(700);say(p.id,JP_LINE[svType(p.id)](plan[p.id]))}
  await wait(500);
  // 판단 재료(12-20, 18번): 칩이 모자라 못 넣는 사람 · 어제 넣겠다고 하고 안 넣은 사람(st.jl)
  const broke=al.filter(p=>p.id!=='me'&&p.chips<SV_JP).map(p=>p.id),lied=st.jl&&st.jl.day===st.day-1?st.jl.ids.filter(id=>al.some(p=>p.id===id)):[];
  const info2=(broke.length?`<br>칩이 모자라 못 넣는 사람: <b>${esc(broke.map(nm).join(', '))}</b>`:'')+(lied.length?`<br>어제 넣겠다고 하고 안 넣은 사람: <b>${esc(lied.map(nm).join(', '))}</b>`:'');
  const mine=me.alive&&me.chips>=SV_JP?await ask(`<div class="kick">MORNING</div><h3>공동 금고에 넣을까요?</h3>
<p class="mu">넣은 사람이 <b>${need}명 이상</b>이면 성공: 넣은 사람은 칩 ${SV_JPR}개를 돌려받고(+${SV_JPR-SV_JP}), <b>모두</b>가 보너스를 똑같이 받습니다(넣은 사람이 많을수록 큼). 모자라면 넣은 칩 ${SV_JP}개는 사라집니다.${n>=4?'<br>성공하면 넣은 사람 가운데 한 명이 <b>숨은 방패</b>를 몰래 받습니다.':''}<br>지금 칩 ${me.chips}개.${info2}</p>`,
    [{t:`넣는다 (칩 ${SV_JP}개)`,v:1},{t:'안 넣는다',v:0,ghost:1}],Math.random()<.5?1:0):0;
  if(R.dead)return null;
  const puts=al.map(p=>p.id).filter(id=>id==='me'?mine:plan[id]),jp=svJackpot(st,puts),idol=svIdolDraw(st,puts,jp.ok,Math.random);render('am');
  // 넣겠다고 말한 사람만(의리·여우·허세 대사는 늘 「넣는다」, 욕심·겁쟁이는 정한 대로 말함). 말 안 한 봇·칩이 모자라 못 넣은 봇은 안 셈
  const liars=spk.filter(p=>['loyal','fox','bluff'].includes(svType(p.id))&&!plan[p.id]&&!broke.includes(p.id)).map(p=>p.id);st.jl={day:st.day,ids:liars};
  amSave(puts);
  await ask(`<div class="kick">MORNING · RESULT</div><h3>${jp.ok?'금고가 열렸습니다':'금고가 안 열렸습니다'}</h3>
${poor?'<div class="mu sv-red">칩이 모자라 넣지 못했어요.</div>':''}<div class="mu">넣은 사람 ${puts.length}명 / 필요 ${need}명</div>${ms1(puts)}
<div class="sv-big${jp.ok?'':' sm'}">${jp.ok?`넣은 사람 +${jp.each+SV_JPR-SV_JP} · 안 넣은 사람 +${jp.each}`:'넣은 칩은 사라졌습니다'}</div>
${idol?`<div class="sv-idol">${idol==='me'?'금고에서 <b>숨은 방패</b>가 나왔습니다. <b>당신이</b> 받았습니다. 다른 사람은 모릅니다.':'넣은 사람 가운데 누군가 <b>숨은 방패</b>를 받았습니다.'}</div>`:''}
${liars.length?`<div class="mu" style="font-size:12.5px">넣겠다던 ${esc(liars.map(nm).join(', '))}의 칩은 금고에 없었습니다.</div>`:''}`,ok1('낮으로'),1);
  say(null,jp.ok?`넣은 사람은 칩 ${jp.each+SV_JPR-SV_JP}개, 안 넣은 사람은 ${jp.each}개를 얻었습니다.`:'넣은 사람만 칩을 잃었습니다.');
  return puts;
}
// 셋 남은 아침: 금고 대신 나눠 앉기. 셋 다 찬성했는지만 공개(12-20, 20번 — 찬반 숫자를 보이면 셋뿐이라 반대한 사람이 드러남)
async function splitVote(){
  const R=run,ids=alive().map(p=>p.id),pot=svPot(st),each=Math.floor(pot/3);render('am');
  say(null,'세 분이 남았습니다. 오늘 아침은 금고 대신 나눠 앉기 투표입니다.');
  for(const id of ids.filter(x=>x!=='me')){await wait(800);say(id,SPLIT_LINE[svType(id)])}
  await wait(500);
  const mine=!svP(st,'me').alive?0:await ask(`<div class="kick">MORNING · SPLIT</div><h3>셋이 나눠 앉을까요?</h3>
<p class="mu">셋 다 찬성하면 여기서 끝나고 <b>공동 우승</b>입니다. 우승 상금 칩 ${pot}개를 나눠 <b>칩 ${each}개씩</b> 갖습니다.<br>한 명이라도 반대하면 계속합니다. 누가 반대했는지는 밝히지 않습니다.</p>`,
    [{t:'찬성',v:1},{t:'반대',v:0,ghost:1}],svSplitBot(st,'me',Math.random)?1:0);
  if(R.dead)return null;
  st.split=true;
  const yes=ids.filter(id=>id==='me'?mine:svSplitBot(st,id,Math.random)).length,cards=shuffle([0,1,2].map(i=>i<yes),Math.random),co=yes===3;
  if(co){book(true);clear()}else amSave([]); // 카드를 뒤집기 전에: 공동 우승은 바로 기록하고 저장을 지움, 무산이면 메인 게임까지 저장(12-23 감사 3번)
  openDlg(`<div class="kick">SPLIT · RESULT</div><h3>셋 다 찬성했을까요?</h3><div class="sv-sp">${cards.map(()=>'<div class="sv-cd">?</div>').join('')}</div><div class="sv-cur mu">&nbsp;</div><div class="sv-cta"></div>`);
  const cds=[...document.querySelectorAll('#box .sv-cd')];
  if(co)for(let i=0;i<3;i++){await wait(800);if(R.dead)return null;cds[i].textContent='찬성';cds[i].classList.add('y')}else{await wait(1200);if(R.dead)return null}
  document.querySelector('#box .sv-cur').innerHTML=co?'<b>셋 다 찬성.</b>&nbsp;공동 우승입니다.':'<b>반대가 있었습니다.</b>&nbsp;몇 명이 반대했는지, 누가 반대했는지는 밝히지 않습니다. 서바이벌은 계속됩니다.';
  await wait(1300);if(R.dead)return null;await btn(co?'결과 보기':'낮으로');
  if(co){result(true);return true}
  say(null,'나눠 앉기는 무산되었습니다. 누가 반대했는지는 밝히지 않습니다.');return false;
}
async function mainGame(id){
  const R=run,ids=alive().map(p=>p.id),n=ids.length;render('day');
  let order;
  if(!id){order=shuffle(ids.slice(),Math.random);say(null,'오늘은 메인 게임 대신 추첨으로 순위를 정합니다.');await wait(900)}
  else{say(null,`오늘의 메인 게임은 「${T(id)}」입니다. 1등은 오늘 밤 방패를 받습니다.`);
    const cam=svP(st,'me').alive?null:one(ids);
    if(cam?await next2('관전하기','결과만 보기',`${T(id)} · ${n}명`):(await next('메인 게임 시작',`${T(id)} · ${n}명`),true)){if(R.dead)return;
      const r=await play(id,ids,cam);if(R.dead)return;order=norm(r.order,ids)}
    else{if(R.dead)return;const r=simRes(id,ids);order=r.order;await spinTie(r);if(R.dead)return}}
  const gains=svMain(st,order);show('surv');render('day');
  const nom=order[order.length-1];
  await ask(`<div class="kick">MAIN GAME · RESULT</div><h3>${id?esc(T(id)):'추첨'} 결과</h3><div class="rows">${order.map((x,i)=>
    `<div class="row">${i+1}. ${mono(info(x),1)}<span class="n">${esc(nm(x))}${i===0?' 🛡':''}</span><b class="sv-g">${gains[x]?'+'+gains[x]+'칩':''}</b></div>`).join('')}</div>
<div class="mu" style="font-size:12.5px">1등 ${esc(jo(who(order[0]),'은','는'))} 오늘 밤 방패를 받습니다. 꼴찌 ${esc(jo(who(nom),'이','가'))} 오늘 밤 지목합니다.</div>`,ok1('저녁으로'),1);
  return order;
}
// 저녁 투표 개표: 한 표씩 공개(0.5~0.8초), 빈 의자 표, 1·2위 표시. 내 이름이 후보권이면 빨갛게
async function count(tg,votes,tl,dec){const R=run;
  openDlg(`<div class="kick">EVENING · COUNT</div><h3>저녁 투표 개표</h3>
<div class="sv-vt">${tg.map(id=>`<div class="sv-vr" data-v="${id}">${mono(info(id),1)}<span class="n">${esc(nm(id))}</span><span class="sv-pips"></span><b>0</b></div>`).join('')}</div>
<div class="sv-cur mu">${Object.keys(votes).length}표를 하나씩 공개합니다</div><div class="sv-cta"></div>`);
  const box=document.getElementById('box'),row=id=>box.querySelector(`[data-v="${id}"]`),cur=box.querySelector('.sv-cur'),n={};
  const add=(id,g)=>{const r=row(id);n[id]=(n[id]||0)+1;r.querySelector('.sv-pips').insertAdjacentHTML('beforeend',g?'<i class="g"></i>':'<i></i>');r.querySelector('b').textContent=n[id];
    r.classList.remove('sv-hit');void r.offsetWidth;r.classList.add('sv-hit');
    if(tg.includes('me'))row('me').classList.toggle('sv-mec',!!n.me&&tg.filter(x=>x!=='me'&&(n[x]||0)>n.me).length<2)};
  for(const[v,t]of shuffle(Object.entries(votes),Math.random)){await wait(500+Math.random()*300);if(R.dead)return;add(t);cur.innerHTML=`${mono(info(v),1)}<span>${esc(who(v))} → <b>${esc(who(t))}</b></span>`}
  for(const t of tg)for(let k=0;k<tl.gh[t];k++){await wait(650);if(R.dead)return;add(t,1);cur.innerHTML=`<span class="sv-red">빈 의자 표 +1 → <b>${esc(who(t))}</b></span>`}
  const top=tl.rank.slice(0,2),T=tl.tie; // T: 후보 두 자리 경계 동점(점선 — 오늘 1등이 정함)
  tl.rank.forEach((id,i)=>{const r=row(id);r.style.order=i;r.classList.remove('sv-mec','sv-hit');if(T&&T.ids.includes(id))r.classList.add('sv-tie');else if(i<2)r.classList.add(id==='me'?'sv-mec':'sv-c')});
  cur.innerHTML=T?`<span><b>동점!</b> 오늘 1등 ${esc(jo(who(dec),'이','가'))} 정해요</span>`:top.includes('me')?'<b class="sv-red">당신의 이름이 후보에 올랐습니다</b>':`후보 <b>${top.map(id=>esc(who(id))).join(' · ')}</b>`;
  await wait(1300);if(R.dead)return;await btn('계속');
}
// 개표 뒤 크게(심리전 쉽게 12-19): 내 약속·같이 찍기 결과를 칸 도장(「배신!」·「약속 지킴 ✓」)과 판 위 띠로, 소문이 맞았는지 한 줄. 표는 모두 공개라 다들 봄
async function verdict(pacts,r,votes){const R=run,my=pacts.filter(p=>p.h==='me'),rs=svRumorRes(st,r,votes);if(!my.length&&rs==null)return;
  let bad=null,mb=null,good=null;stamp={};
  for(const p of my){if(!p.bk){stamp[p.b]={c:'bad',t:'배신!'};bad=bad||p}else if(p.hk){stamp[p.b]={c:'good',t:p.k==='push'?'같이 찍음 ✓':'표 안 줌 ✓'};good=good||p}
    if(!p.hk){stamp.me={c:'bad',t:'배신!'};mb=mb||p}}
  const B=x=>`<b>${esc(nm(x))}</b>${esc(jo(nm(x),'이','가').slice(nm(x).length))}`;
  band=bad?{c:'bad',t:`💥 배신! ${B(bad.b)} 약속을 깼어요`,s:'약속하고도 당신을 찍었어요'}:mb?{c:'bad',t:'💥 배신! 당신이 약속을 깼어요',s:mb.k==='push'?`${jo(nm(mb.b),'이','가')} 나를 덜 좋아해요 😠`:'다들 나를 덜 좋아해요 😠'}
    :good?{c:'good',t:good.k==='push'?`🤝 같이 찍었어요! ${B(good.b)} 지켰어요`:`🤝 ${B(good.b)} 나에게 표를 안 줬어요`,s:`${jo(nm(good.b),'이','가')} 나를 더 좋아해요 😊${good.k==='push'?'':' · 밤 지목은 따로 정해요'}`}:null;
  const rl=rs==null?null:rs===1?'🔥 소문이 맞았어요.':rs===2?`🔥 말이 통했어요! ${jo(nm(r.id),'이','가')} 마음을 바꿨어요.`:'🔥 소문이 틀렸어요.';
  if(!band&&rl)band={c:rs===0?'':'fire',t:esc(rl)};
  rum=null;render();if(bad||mb||good)window.SND?.play(bad||mb?'betray':'keep');if(bad)flash('배신!','bad',`${jo(nm(bad.b),'이','가')} 약속을 깼어요`);
  if(bad){say(null,`${jo(nm(bad.b),'이','가')} 약속을 깨고 당신을 찍었습니다.`);await wait(700);if(R.dead)return;say(bad.b,'미안, 살아야 해서요.')}
  else if(mb){say(mb.b,mb.k==='push'?'같이 찍자고 했잖아요!':'약속했잖아요! 다들 봤어요.')}
  else if(good)say(good.b,good.k==='push'?'같이 찍었네요!':'약속 지켰어요.');
  if(rl){await wait(800);if(R.dead)return;say(null,rl)}
  await wait(1500)}
async function evening(order,puts){
  const R=run,nom=order[order.length-1],me=svP(st,'me'),n=alive().length,vote=n>=5;hot=[];psyOff();render('pm');
  titleCard({kick:'EVENING',big:'저녁',sm:vote?'투표로 오늘 밤 후보 둘을 가립니다':'남은 사람이 적어 투표 없이 진행합니다'});
  say(null,vote?'저녁입니다. 투표 전에 방패를 살 수 있습니다.':'저녁입니다. 오늘은 꼴찌가 투표 없이 바로 지목합니다.');
  await wait(1900);
  if(me.alive&&svCanBuy(st,nom,'me')){const pr=svPrice(st,'me');
    const b=await ask(`<div class="kick">EVENING · SHIELD</div><h3>방패를 살까요?</h3><p class="mu">칩 ${pr}개를 내면 오늘 밤 표도 지목도 받지 않습니다. 지금 칩 ${me.chips}개.<br>방패 값은 살 때마다 칩 3개씩 오르고, 이틀 연속으로는 살 수 없습니다.</p>`,
      [{t:`산다 (칩 ${pr}개)`,v:1},{t:'안 산다',v:0,ghost:1}],0);
    if(R.dead)return null;if(b){svBuy(st,'me');say('me','방패를 사겠습니다.');render()}}
  for(const p of shuffle(alive().filter(p=>p.id!=='me'),Math.random))if(svBuyBot(st,nom,p.id,order,Math.random)){svBuy(st,p.id);render();say(p.id,['greedy','bluff','fox'].includes(svType(p.id))?'방패, 내가 산다.':'방패, 제가 사겠습니다.');await wait(700)}
  if(!svVote(st,nom)){if(vote){say(null,'방패와 쉬는 사람을 빼면 표 받을 사람이 둘뿐이라, 오늘은 투표 없이 꼴찌가 바로 지목합니다.');await wait(1500);if(R.dead)return null}
    return{vote:false,votes:{},c:svNoVote(st,nom),puts}}
  const tg=svTargets(st,nom),mt=tg.filter(x=>x!=='me'),rest=svCands(st,nom).filter(x=>!tg.includes(x));
  // 허세 선언(2차) → 🔥 소문(봇마다 계획 svPlans — 말 안 하면 계획대로 찍음) → 🤝 봇 제안 → 칸 눌러 한마디(심리전 쉽게 12-19). 내가 떠났으면 예전처럼 속마음
  let plans=null,rm=null;
  if(me.alive){if(!first())await botClaim();if(R.dead)return null;
    plans=svPlans(st,nom,order,puts,Math.random);rm=svRumor(st,'me',nom,plans,Math.random);
    if(rm){rum=rm;band={c:'fire',t:`🔥 <b>${esc(nm(rm.id))}</b>${esc(jo(nm(rm.id),'이','가').slice(nm(rm.id).length))} ${rm.shown==='me'?'당신을':`<b>${esc(who(rm.shown))}</b>${esc(jo(who(rm.shown),'을','를').slice(who(rm.shown).length))}`} 찍을 것 같대요`,s:'소문이라 틀릴 수도 있어요'};
      render();window.SND?.play('rumor');say(null,'저녁 수군수군. 소문이 하나 돌고 있습니다.');await wait(1500);if(R.dead)return null}
    const of=svOffer(st,'me',plans,Math.random);if(of){await offerAsk(of);if(R.dead)return null}
    if(band)band.s='사람 칸을 누르면 바로 말을 걸 수 있어요';await talks(tg);if(R.dead)return null}
  const hint=plans?null:svHint(st,nom,order,puts,Math.random);
  if(hint){say(null,`${nm(hint.id)}의 속마음을 엿보겠습니다.`);await wait(1000);const ty=svType(hint.id),hl=HINT[ty],ck=SV_CRIT[ty]&&st.pick&&st.pick.day===st.day?SV_CRIT[ty][st.pick[hint.id]]:null;say(hint.id,one(Array.isArray(hl)?hl:hl[ck]||Object.values(hl)[0])(who(hint.shown)));await wait(1600)}
  let mine=null;
  if(svP(st,'me').alive&&mt.length){mine=await ask(`<div class="kick">EVENING · VOTE</div><h3>누구의 의자가 위태로울까요?</h3>
<p class="mu">한 사람에게 몰래 한 표를 줍니다. 빈 의자 표까지 더해 <b>1·2위</b>가 오늘 밤 후보가 됩니다. 방패가 있는 사람과 꼴찌는 표를 받지 않습니다.${rest.length?`<br>이틀 연속 후보였던 ${esc(jo(rest.map(who).join(', '),'은','는'))} 오늘 쉽니다.`:''}</p>`,
    mt.map(id=>{const px=tls().find(r=>r.o&&r.k==='push'&&r.f==='me'&&r.ok&&r.x===id);
      return{t:nm(id),sub:`칩 ${svP(st,id).chips}개 · ${svFace(svTr(st,id,'me'))}${pacted(id)?' · 🤝 약속':''}${px?` · 👉 ${jo(nm(px.to),'과','와')} 같이 찍기로`:''}${claimTag(id)}`,v:id}}),svVoteBot(st,'me',nom,order,puts,hint,Math.random));if(R.dead)return null}
  const votes=svVotes(st,nom,order,puts,hint,Math.random,()=>mine,plans),tl=svTally(st,nom,order,votes,Math.random),pacts=svVoteAfter(st,votes);
  await count(tg,votes,tl,order[0]);if(R.dead)return null;
  await verdict(pacts,rm,votes);if(R.dead)return null;
  if(tl.tie){await tieDecide(tl,order,puts);if(R.dead)return null}
  const top=tl.rank.slice(0,2);let myUse=false;
  if(top.includes('me')&&svCanIdol(st,'me',nom)){const r=top.indexOf('me');
    myUse=await ask(`<div class="kick">EVENING · HIDDEN SHIELD</div><h3>숨은 방패를 꺼낼까요?</h3><p class="mu">지금 표 ${r+1}위입니다. 꺼내면 오늘 밤 지목되지 않고, 다음 순위가 후보에 오릅니다. 꺼내는 순간 모두가 알게 되고 숨은 방패는 사라집니다.</p>`,
      [{t:'꺼낸다',v:1},{t:'아껴 둔다',v:0,ghost:1}],svIdolBot(st,'me',r)?1:0);if(R.dead)return null}
  const{c,idol}=svPickCands(st,nom,tl.rank,(id,r)=>id==='me'?!!myUse:svIdolBot(st,id,r));
  if(idol){render();flash('숨은 방패','good',`${who(idol)} · 후보에서 빠집니다`);say(idol,idol==='me'?'숨은 방패를 꺼내겠습니다.':'숨은 방패, 여기!');await wait(1000);
    say(null,`${jo(who(idol),'이','가')} 숨은 방패를 꺼냈습니다. 다음 순위가 후보에 오릅니다.`);await wait(1600)}
  hot=c;render();
  say(null,c.length>1?`오늘 밤 후보는 ${jo(who(c[0]),'과','와')} ${who(c[1])}입니다.`:`오늘 밤 후보는 ${who(c[0])}입니다.`);
  if(c.includes('me'))flash('후보','bad','당신의 이름이 올랐습니다');
  const vs=Object.keys(votes).filter(x=>x!=='me'&&votes[x]===c[0]);if(vs.length){await wait(900);const v=one(vs);say(v,VOTE_LINE[svType(v)])}
  await wait(1400);
  return{vote:true,votes,c,puts};
}
async function night(order,ev){
  const R=run,nom=order[order.length-1],me=svP(st,'me');let c=ev.c;psyOff();render('night');
  titleCard({kick:'NIGHT',big:'지목의 밤',sm:`${who(nom)}의 지목 · 1:1 벼랑 끝`});
  say(null,`밤입니다. 꼴찌 ${jo(who(nom),'이','가')} ${ev.vote||alive().length>=5?'후보 가운데':'방패 없는'} 한 사람을 지목합니다.`);
  await wait(1900);
  const choose=async c=>{if(nom==='me'){const v=await ask(`<div class="kick">NIGHT · NOMINATE</div><h3>누구와 붙을까요?</h3><p class="mu">이긴 사람은 남고 진 사람의 의자가 치워집니다. 지목당한 사람이 벼랑 끝 게임을 고릅니다.</p>`,
      c.map(id=>{const o=asks.find(a=>a.b===id&&a.k==='bribe');return{t:nm(id),sub:`칩 ${svP(st,id).chips}개${o?` · 🪙 ${o.x}개 준대요`:''}`,v:id}}),svNominate(st,'me',order,Math.random,c,ev.puts,ev.vote&&c===ev.c));if(!R.dead)say('me',`${nm(v)}, 나와 주세요.`);return v}
    const v=svNominate(st,nom,order,Math.random,c,ev.puts,ev.vote&&c===ev.c);await wait(700);say(nom,NOM_LINE[svType(nom)](who(v)));return v};
  // 심리전(12-19): 내가 지목하면 후보 봇들이 먼저 말을 걸고, 내가 후보이고 꼴찌가 봇이면 한마디 1번
  let asks=[];if(nom==='me'&&c.length>1){asks=await botAsks(c,1);if(R.dead)return}
  else if(nom!=='me'&&me.alive&&c.length>1&&c.includes('me')){await plead(nom,c,0);if(R.dead)return}
  let t=await choose(c);if(R.dead)return;
  // 내가 낀 지목이 정해지는 순간 저장: 1:1이 시작되기 전(숨은 방패 창 포함) ←·새로 고침도 진 것(대표 12-23, begin→left). 방패로 빠지면 표시를 지우고 저장
  const mark=()=>{const m=nom==='me'||t==='me';if(m||st.duel){if(m)st.duel={nom,t};else delete st.duel;save()}};mark();
  // 투표 없는 밤: 지목당한 사람이 숨은 방패를 꺼내면 꼴찌가 다시 지목
  if(!ev.vote&&svCanIdol(st,t,nom)){
    const u=t==='me'?await ask(`<div class="kick">NIGHT · HIDDEN SHIELD</div><h3>숨은 방패를 꺼낼까요?</h3><p class="mu">꺼내면 오늘 밤 지목을 피하고, ${esc(jo(who(nom),'이','가'))} 다시 지목합니다. 꺼내는 순간 모두가 알게 됩니다.</p>`,
      [{t:'꺼낸다',v:1},{t:'아껴 둔다',v:0,ghost:1}],1):svIdolBot(st,t,0);
    if(R.dead)return;
    if(u){svUseIdol(st,t);if(t==='me'){delete st.duel;st.dodge=st.day;save()}render();flash('숨은 방패','good',`${who(t)} · 지목을 피합니다`);say(t,t==='me'?'숨은 방패를 꺼내겠습니다.':'숨은 방패, 여기!');await wait(1600);
      c=alive().length>=5?svTargets(st,nom):svCands(st,nom);t=await choose(c);if(R.dead)return;mark()}}
  let btr=false; // 지목 배신이 나면 띠·도장을 잠깐 보여 준 뒤 벼랑 끝으로
  if(nom==='me'){const br=pacted(t);svPicked(st,'me',[t]);svAskDone(st,'me',asks,[t]);btr=!!br;
    if(br){stamp={me:{c:'bad',t:'배신!'}};band={c:'bad',t:'💥 배신! 당신이 약속을 깼어요',s:'다들 나를 덜 좋아해요 😠'};render();window.SND?.play('betray');say(t,'약속했잖아요!')}}
  else if(t==='me'&&pacted(nom)){btr=true;stamp={[nom]:{c:'bad',t:'배신!'}};band={c:'bad',t:`💥 배신! <b>${esc(nm(nom))}</b>${esc(jo(nm(nom),'이','가').slice(nm(nom).length))} 약속을 깼어요`,s:'약속하고도 당신을 지목했어요'};render();window.SND?.play('betray');
    flash('배신!','bad',`${jo(nm(nom),'이','가')} 약속을 깼어요`);say(null,`${jo(nm(nom),'이','가')} 약속을 깨고 당신을 지목했습니다.`)}
  for(const d of svDealDone(st,nom,t)){await wait(700);if(R.dead)return; // 뒷거래 정산(2차): 약속대로 됐을 때만 칩이 건너감
    if(d.f==='me'&&d.kept)say(null,`약속대로 당신이 ${nm(nom)}에게 칩 ${d.n}개를 건넸습니다.`);
    else if(d.f==='me'){flash('거래 깸','bad',`${jo(nm(nom),'이','가')} 거래를 깼어요!`);say(null,`${jo(nm(nom),'이','가')} 거래를 깨고 당신을 지목했습니다. 칩은 건너가지 않습니다.`)}
    else if(d.kept&&d.n)say(d.f,`약속대로 칩 ${d.n}개 드릴게요.`);render()}
  if(st.duel)save(); // 뒷거래 칩·약속 정산까지 저장
  if(btr){await wait(1600);if(R.dead)return}
  hot=[t];psyOff();render('cliff');
  const pair=cliffPair();let gid=pair[0]||null;
  if(pair.length>1){
    if(t==='me')gid=await ask(`<div class="kick">NIGHT · GAME PICK</div><h3>어떤 게임으로 붙을까요?</h3><p class="mu">지목당한 사람이 벼랑 끝 게임 두 개 중 하나를 고릅니다.</p>`,
      pair.map(id=>({t:T(id),sub:D(id),v:id})),pair[0]);
    else{await wait(700);gid=one(pair)}
    if(R.dead)return;
  }
  if(gid)(st.used.cliff=st.used.cliff||[]).push(gid);
  if(gid)say(null,`${who(t)}의 선택은 「${T(gid)}」입니다.`);
  await wait(900);say(null,`${jo(who(nom),'과','와')} ${who(t)}, 1:1 벼랑 끝 승부입니다.`);
  let w;
  if(nom==='me'||t==='me'){const opp=nom==='me'?t:nom;
    await next('벼랑 끝 승부 시작',`나 vs ${nm(opp)}${gid?' · '+T(gid):''}`);if(R.dead)return;
    save(); // 고른 게임(used.cliff)까지 다시 저장 — 1:1 표시는 지목 때 이미 남김
    if(gid){const r=await play(gid,['me',opp]);if(R.dead)return;w=norm(r.order,['me',opp])[0]}else w=coin('me',opp);
    show('surv');render('cliff');
  }else{
    let bet=null;
    if(me.alive&&me.chips>=SV_BET){bet=await ask(`<div class="kick">LOUNGE · BET</div><h3>누가 이길까요?</h3>${gid?`<p class="mu"><b>「${esc(T(gid))}」</b> 1:1 · ${esc(D(gid))}</p>`:''}<p class="mu">라운지에서 칩 ${SV_BET}개를 걸 수 있습니다. 맞히면 칩 ${SV_BET}개를 더 받고, 틀리면 건 칩을 잃습니다.</p>`,
      [{t:nm(nom),sub:'지목한 사람',v:nom},{t:nm(t),sub:'지목당한 사람',v:t},{t:'걸지 않기',v:0,ghost:1}],Math.random()<.5?nom:0);if(R.dead)return}
    if(gid&&await next2('관전하기','결과만 보기',`${nm(nom)} vs ${nm(t)} · ${T(gid)}`)){if(R.dead)return;
      const r=await play(gid,[nom,t],bet||t);if(R.dead)return;w=norm(r.order,[nom,t])[0];show('surv');render('cliff')}
    else{if(R.dead)return;say(null,'라운지에서 승부를 지켜봅니다.');await wait(1600);if(gid){const r=simRes(gid,[nom,t]);await spinTie(r);if(R.dead)return;w=r.order[0]}else w=coin(nom,t)}
    if(bet){const hit=bet===w;me.chips+=hit?SV_BET:-SV_BET;render();say('me',hit?`맞혔다! 칩 ${SV_BET}개 더.`:`틀렸네… 칩 ${SV_BET}개 잃었다.`)}
  }
  const lo=w===nom?t:nom,mine=!!st.duel;delete st.duel;svOut(st,lo);
  return cliffOut(w,lo,ev.votes,mine);
}
// 벼랑 끝에서 진 사람이 떠남(빈 의자 표·재도전 방). mine=내가 낀 1:1. 'over'면 내 서바이벌이 끝남
async function cliffOut(w,lo,votes,mine){
  const R=run;hot=[];window.SND?.play(lo==='me'?'out':svP(st,'me').alive?'survive':'');
  // 내 탈락은 그 자리에서 저장(새로 고침·←으로 그날 아침에 못 돌아감, 다음은 늘 다음 날). 재도전을 이미 썼으면 패배도 지금 기록
  if(lo==='me'){if(st.retry)book();save({...st,day:st.day+1})}
  let g=null;if(lo!=='me'){g=svGhostBot(st,lo,w,votes,Math.random);svGhostSet(st,lo,g)}
  if(mine&&lo!=='me')save({...st,day:st.day+1,phase:alive().length<=2?'final':'day'}); // 내가 이긴 1:1도 바로 저장(1:1 표시가 남아 패배로 치지 않게, 다음은 다음 날)
  render('cliff');
  const c2=info(lo),gw=g?svGhostWhy(lo,w,votes,g):null; // 빈 의자 표 이유(12-20, 15번): 무작위면 원망 대사 대신 무작위 대사
  await ask(`<div class="kick">ELIMINATED</div><div class="elav" style="--c:${c2.c}">${face(c2)}</div>
<h3 class="serif">${lo==='me'?'당신의 의자가 치워졌습니다':esc(c2.name)+' 탈락'}</h3><div class="sub">${esc(jo(who(w),'이','가'))} 벼랑 끝 승부에서 이겼습니다 · 남은 의자 ${alive().length}개</div>
${lo==='me'?'':`<p class="say">“${esc(BYE[lo]||'')}”</p>`}
${g?`<div class="sv-ghost">빈 의자 표 → ${mono(info(g),1)}<b>${esc(who(g))}</b></div><div class="mu sv-ghr">이유: ${GHOST_WHY[gw]} · 받은 사람은 매일 저녁 표 +1, 결승에선 이 표를 남긴 사람의 배심원 표가 상대에게 가요</div>`:''}
<div class="mu sv-potl">치워진 의자의 칩 ${svP(st,lo).chips}개가 우승 상금에 쌓입니다.<br>지금 상금 칩 ${svPot(st)}개</div>`,ok1(lo==='me'?'계속':'다음으로'),1,'el');
  if(R.dead)return;
  if(g)say(lo,gw==='r'?`특별한 이유는 없어요. ${who(g)}, 당신으로 할게요.`:GHOST_LINE[svType(lo)](who(g)));
  if(lo==='me'){
    const al=alive().map(p=>p.id);
    const gt=await ask(`<div class="kick">EMPTY CHAIR</div><h3>빈 의자 표를 남기십시오</h3><p class="mu">고른 사람은 앞으로 매일 저녁 투표에서 1표를 더 받습니다(한 사람에게 빈 의자 표는 2장까지). 결승에서 당신은 이 사람에게 배심원 표를 주지 않습니다.</p>`,
      al.map(id=>({t:nm(id),sub:`칩 ${svP(st,id).chips}개`,v:id})),svGhostBot(st,'me',w,votes,Math.random));
    if(R.dead)return;svGhostSet(st,'me',gt);save({...st,day:st.day+1});render();say(null,`당신의 빈 의자 표는 ${who(gt)}에게 남았습니다.`); // 표도 바로 저장(재도전 도중 나가도 남게, 12-23)
    if(!(await retryRoom()))return'over';
  }
  return'ok';
}
async function retryRoom(){
  const R=run;if(st.retry)return false;
  const id=pick('puzzle',1);if(!id)return false;
  const go=await ask(`<div class="kick">RETRY ROOM</div><h3>재도전 방</h3><p class="mu">제한 시간 안에 「${esc(T(id))}」 퍼즐을 풀면 다음 날 아침 다시 돌아옵니다. 제한 시간은 연습장보다 짧고(${Math.round(SV_RETRY_TM*100)}%), 서바이벌에서 단 한 번뿐입니다.</p>`,
    [{t:'도전하기',v:1},{t:'포기하기',v:0,ghost:1}],1);
  if(R.dead||!go)return false;st.retry=true;
  const r=await play(id,['me'],null,0,{me:{tm:SV_RETRY_TM}});if(R.dead)return false;show('surv');render();
  if(r.solved){st.back=true;save({...st,day:st.day+1});window.SND?.play('survive');await ask(`<div class="kick">CLEAR</div><h3>재도전 성공</h3><p class="mu">다음 날 아침, 당신의 의자가 다시 놓입니다. 남긴 빈 의자 표는 거둬들입니다.</p>`,ok1('다음 날로'),1);return!R.dead}
  await ask(`<div class="kick">FAILED</div><h3>재도전 실패</h3><p class="mu">당신의 의자는 돌아오지 않습니다.</p>`,ok1('계속'),1);
  return false;
}
// 내가 빠진 뒤: 남은 날과 결승을 봇끼리 빠르게
function finishRest(){
  st=load()||st; // 메모리 st엔 그날 금고·1등 보상·방패가 이미 들어 있을 수 있음 → 마지막 저장에서 다시(두 번 계산·후보 0명 멈춤 막기, 12-23 감사 4번)
  const mainFn=ids=>{const id=pick('main',ids.length);return id?simGame(id,ids):shuffle(ids.slice(),Math.random)},
    duelFn=(a,b)=>{const id=pick('cliff',2);return id?simGame(id,[a,b])[0]:coin(a,b)};
  while(alive().length>2)if(svSimDay(st,Math.random,mainFn,duelFn).co)return result(true);
  if(alive().length<2)return result(); // 결승이 이미 끝난 채 저장된 판
  // 결승 도중이면 저장된 점수·보드·배심원에서 이어 감(전엔 0:0부터)
  const[a,b]=alive().map(p=>p.id),f=st.fin,fav=f?f.fav:svJury(st,a,b,Math.random).fav,fs=f?f.fs.filter(id=>GAMES[id]):finals();
  let wa=f?f.wa:0,wb=f?f.wb:0,ch=null;
  for(let k=f?f.k:0;!ch;k++){const r=fs.length?simRes(fs[k%fs.length],[a,b]):null,w=r?(r.draw?null:r.order[0]):coin(a,b);if(w===a)wa++;else if(w===b)wb++;ch=finCh(wa,wb,k,a,b,fav)}
  svOut(st,ch===a?b:a);result();
}
// 결승 배심원: 떠난 사람이 한 명씩 표를 공개
async function jury(a,b,j){const R=run;
  openDlg(`<div class="kick">FINAL · JURY</div><h3>배심원 표</h3><p class="mu">떠난 사람들이 결승의 두 사람 중 한 명에게 표를 줍니다. 빈 의자 표를 남긴 상대에게는 주지 않습니다.</p>
<div class="sv-jury">${[a,b].map(x=>`<div class="sv-js" data-j="${x}">${mono(info(x))}<b>${esc(nm(x))}</b><div class="sv-jm"></div><em>0</em></div>`).join('')}</div><div class="sv-cur mu">&nbsp;</div><div class="sv-cta"></div>`);
  const box=document.getElementById('box'),cnt={[a]:0,[b]:0};
  for(const x of shuffle(Object.keys(j.by),Math.random)){await wait(600+Math.random()*200);if(R.dead)return;const t=j.by[x],s=box.querySelector(`[data-j="${t}"]`);cnt[t]++;
    s.querySelector('.sv-jm').insertAdjacentHTML('beforeend',mono(info(x),1));s.querySelector('em').textContent=cnt[t];box.querySelector('.sv-cur').innerHTML=`${mono(info(x),1)}<span>${esc(nm(x))} → <b>${esc(who(t))}</b></span>`}
  box.querySelector(`[data-j="${j.fav}"]`).classList.add('on');
  box.querySelector('.sv-cur').innerHTML=`<span><b>${esc(jo(who(j.fav),'이','가'))}</b> 첫 판 보드를 고르고, 비기면 우승합니다.${cnt[a]===cnt[b]?svP(st,a).chips===svP(st,b).chips?'<br>표가 같고 칩도 같아 추첨으로 정했습니다.':'<br>표가 같아 칩이 많은 쪽으로 정했습니다.':''}</span>`;
  await wait(1300);if(R.dead)return;await btn('계속');
}
// 결승 우승자(아직이면 null): wa·wb=a·b의 승수, k=방금 끝난 판 번호(0부터, 다섯째 판이면 끝). 비기면 배심원 표를 더 받은 fav
const finCh=(wa,wb,k,a,b,fav)=>wa>=2||wb>=2||k===4?(wa!==wb?(wa>wb?a:b):fav):null;
async function final(){
  const R=run;comeback();st.phase='final';save();show('surv');hot=[];render();
  const[a,b]=alive().map(p=>p.id),opp=a==='me'?b:a,f=st.fin,cut=!!(f&&f.on); // f: 결승 도중 저장한 점수(다시 열면 거기서), cut: 내 판 도중 나갔음
  const nth=st.day>7?'여덟째':'일곱째';
  titleCard({fin:1,kick:`FINAL · ${nth} 밤`,big:'결승',sm:`${who(a)} vs ${who(b)} · 세 판 중 두 판`});
  let j,fs,wa=0,wb=0,k0=0,ch=null;
  // 이어 하기: 저장된 결승 보드 중 아직 안 받은 게임 파일은 뺌(느린 인터넷 — 다 빠지면 동전, 12-23 감사 13번)
  if(f){j={fav:f.fav};fs=f.fs.filter(id=>GAMES[id]);wa=f.wa;wb=f.wb;k0=f.k;say(null,`결승을 이어 갑니다. ${nm(a)} ${wa} : ${wb} ${nm(b)}`);await wait(1500);if(R.dead)return}
  else{
  say(null,`${nth} 밤, 결승입니다. 먼저 배심원 ${st.ps.length-2}명의 표를 공개합니다.`);
  await wait(1900);
  j=svJury(st,a,b,Math.random);await jury(a,b,j);if(R.dead)return;
  fs=finals();const opts=fs.slice(0,3);
  if(opts.length){let first=opts[0];
    if(opts.length>1){if(j.fav==='me')first=await ask(`<div class="kick">FINAL · BOARD</div><h3>첫 판 보드를 고르십시오</h3><p class="mu">배심원 표를 더 받은 당신이 고릅니다. 다음 판부터는 남은 보드가 차례로 나옵니다.</p>`,
        opts.map(id=>({t:T(id),sub:D(id),v:id})),opts[0]);else{await wait(800);first=one(opts)}if(R.dead)return}
    fs=[first,...fs.filter(x=>x!==first)];say(null,`첫 판은 「${T(first)}」입니다.`);await wait(900)}
  }
  for(let k=k0;k<5&&wa<2&&wb<2;k++){const id=fs.length?fs[k%fs.length]:null;
    const watch=!svP(st,'me').alive,lab=id?T(id):'',two=watch?[a,b]:['me',opp],gone=cut&&k===k0;let w=null;
    if(gone)w=opp; // 내 판 도중 ←·새로 고침·탭 닫기로 나갔다 들어옴: 그 판은 진 것(대표 12-18)
    else{const see=watch?await next2('관전하기','결과만 보기',`${nm(a)} vs ${nm(b)}${lab?' · '+lab:''}`):(await next(`결승 ${k+1}판 시작`,lab),true);if(R.dead)return;
      st.fin={wa,wb,k,fs,fav:j.fav,on:!watch};save(); // 판이 시작되는 순간 저장: 내 판 도중 나가면 이 판은 진 것
      if(id){const r=see?await play(id,two,watch?j.fav:null,1,watch?null:{[opp]:{lv:svFinLv(svType(opp))}}):simRes(id,two);if(R.dead)return;if(!see&&!r.draw){await spinTie(r);if(R.dead)return}w=r.draw?null:norm(r.order,two)[0]}else w=coin(...two)}
    if(w===a)wa++;else if(w===b)wb++;
    // 판마다 점수 저장(새로 고침해도 결승을 처음부터 다시 하지 않음). 결승이 정해지는 순간엔 기록도(이 창에서 새로 고침하면 결과로)
    st.fin={wa,wb,k:k+1,fs,fav:j.fav};ch=finCh(wa,wb,k,a,b,j.fav);if(ch){svOut(st,ch===a?b:a);book()}save();
    show('surv');render();
    // 결승이 내가 둔 판으로 정해지면 그 게임 결과 창을 이미 눌렀으니 이 창은 건너뛰고 바로 결과(12-20, 32번 — 「결과 보기」 두 번)
    if(!(ch&&id&&!watch&&!gone))await ask(`<div class="kick">FINAL · ${k+1}판</div><h3>${w?esc(jo(who(w),'이','가'))+' 이겼습니다':'비겼습니다'}</h3>${gone?'<p class="mu">판 도중 자리를 떠나 진 것으로 처리했습니다.</p>':''}
<div class="sv-big">${esc(nm(a))} ${wa} : ${wb} ${esc(nm(b))}</div>`,ok1(ch?'결과 보기':'다음 판'),1);if(R.dead)return;
    say(null,`${nm(a)} ${wa} : ${wb} ${nm(b)}`);
  }
  if(wa===wb){say(null,`승부가 나지 않아 배심원 표를 더 받은 ${jo(who(j.fav),'이','가')} 우승합니다.`);await wait(1500);if(R.dead)return}
  result();
}
// 내 기록·전체 순위는 한 판에 한 번: 탈락·결승이 정해지는 순간이나 결과 화면에서. st.rec로 두 번 세지 않음
function book(co){if(st.rec||gone())return;st.rec=true;
  const pos=svRanking(st).indexOf('me')+1,won=pos<=(co?3:1),r=rec();
  if(st.id&&!r.f.includes(st.id))r.f=[...r.f,st.id].slice(-20);
  r.p++;if(won)co?r.c++:r.w++;const best=won?1:pos;if(!r.b||best<r.b)r.b=best;try{localStorage.setItem(RKEY,JSON.stringify(r))}catch(e){}
  if(window.RANK)RANK.add('s',won)} // 전체 순위(공동 우승도 우승)
function result(co){
  if(gone())return;clear();run.dead=true;LASTID='survival';book(co);
  const rk=svRanking(st),pos=rk.indexOf('me')+1,me=svP(st,'me'),pot=svPot(st),top=co?3:1,won=pos<=top;
  window.SND?.play(won?'win':'lose');
  $('#rview').hidden=$('#retry').hidden=$('#rvrow').hidden=true; // 앞 게임의 '판 기록 보기'·'같은 문제 다시'가 남지 않게(서바이벌엔 판 기록이 없음)
  $('#rk').innerHTML=won&&!co?`<div class="cone"></div><div class="bc">${CHAIR}</div><div class="kick">WINNER</div><div class="w serif" style="margin-top:6px">LAST SEAT</div><div class="mu" style="margin-top:8px">${st.day>7?'여덟':'일곱'} 밤을 버틴 단 한 사람, 당신입니다. 우승 상금 칩 ${pot}개.</div>`:
    won?`<div class="cone"></div><div class="bc">${CHAIR}</div><div class="kick">SHARED SEAT</div><div class="w serif" style="margin-top:6px">공동 우승</div><div class="mu" style="margin-top:8px">셋이 의자를 나눠 앉았습니다. 상금은 한 사람당 칩 ${Math.floor(pot/3)}개.</div>`:
    `<div class="kick">SURVIVAL OVER</div><div class="r serif">${pos}위</div><div class="mu">${co?esc(rk.slice(0,3).map(nm).join(', '))+' 셋이 의자를 나눠 앉았습니다.':esc(jo(nm(rk[0]),'이','가'))+' 마지막 의자에 앉았습니다.'}</div>`;
  $('#final').innerHTML=rk.map((id,i)=>`<div class="row">${i+1}. ${mono(info(id))}<span class="n">${esc(nm(id))}</span><b${i<top?' style="color:var(--gold2)"':''}>${i<top?(co?'공동 우승':'우승'):i===1&&!co?'준우승':svP(st,id).out+'일째 탈락'}</b></div>`).join('');
  $('#mystats').innerHTML=`<div><b>${me.alive?'끝까지':pos===2&&!co?'결승':me.out+'일'}</b><span>버틴 날</span></div><div><b>${me.chips}</b><span>남은 칩</span></div><div><b>${me.firsts}</b><span>메인 1등</span></div><div><b>${st.retry?'씀':'안 씀'}</b><span>재도전</span></div>`;
  show('result');
}
async function day(){
  const R=run;comeback();st.phase='day';
  const n=alive().length,am=st.am&&st.am.day===st.day?st.am:null; // 메인 게임 도중 나갔다 이어 하기: 아침은 끝났으니 같은 메인 게임부터
  if(!am)delete st.am;else if(am.id&&!okGame(am.id,n))am.id=pick('main',n); // 그 게임 파일이 아직 안 붙었으면(느린 인터넷) 게임만 다시 뽑음 — 금고는 다시 안 함(12-23 감사 13번)
  save();show('surv');q('.sv-bar').innerHTML='';hot=[];psyOff();
  const f1=!am&&first();
  splitting=!am&&n===3&&!st.split;render(am||f1?'day':'am');
  titleCard({kick:'DAY '+st.day,big:st.day+'일째',sm:am?'메인 게임부터 이어 합니다':splitting?'남은 사람 3명 · 나눠 앉기 투표가 있습니다':`남은 사람 ${n}명 · 오늘 밤 한 명이 떠납니다`});
  say(null,am?`${st.day}일째 낮, 메인 게임부터 이어 합니다. 남은 참가자는 ${n}명입니다.`:f1?`첫날은 금고 없이 메인 게임부터 시작합니다. 금고는 내일 아침에 열립니다.`:`${st.day}일째 아침입니다. 남은 참가자는 ${n}명입니다.`);
  await wait(1500);
  let puts=[];
  if(am)puts=am.puts;
  else if(f1){st.used.main.push('chair');amSave([],'chair')}
  else if(splitting){const co=await splitVote();splitting=false;if(R.dead||co)return}
  else{puts=await jackpot();if(R.dead)return}
  const order=await mainGame(st.am.id);if(R.dead)return;
  const ev=await evening(order,puts);if(R.dead||!ev)return;
  const r=await night(order,ev);if(R.dead)return;
  return dayEnd(r);
}
// 밤이 끝난 뒤: 내가 끝났으면 관전 여부, 아니면 다음 날·결승
async function dayEnd(r){const R=run;
  if(r==='over'){
    st.day++;book();save(); // 탈락이 정해지는 순간(재도전 없음·포기·실패): 기록하고 저장 — 다시 열면 남은 승부를 계산해 결과로
    const wv=await ask(`<div class="kick">SPECTATE</div><h3>남은 승부를 지켜볼까요?</h3><p class="mu">남은 날의 금고·게임·투표·1:1·결승을 봇들이 그대로 치릅니다. 게임마다 결과로 건너뛸 수 있고, ← 를 누르면 바로 최종 결과로 갑니다.</p>`,
      [{t:'관전하기',v:1},{t:'결과 바로 보기',v:0,ghost:1}],1);if(R.dead)return;
    if(!wv){say(null,'남은 승부를 진행합니다.');await wait(900);if(!R.dead)finishRest();return}
    say(null,'지금부터는 라운지 밖에서 지켜봅니다.');await wait(900);if(R.dead)return}
  else st.day++;
  if(alive().length+(st.back?1:0)<=2)return final();
  return day();
}

// 소개는 3장만: 하루 흐름만 먼저 말하고 금고·투표·방패는 그 단계가 올 때 창에서 설명한다(대표 12-07 '게임 설명이 어렵다'). 마지막 장 그림은 요약 카드(SUMS)
const SV_SUM={goal:'일곱 밤을 버텨 마지막 한 사람 되기',core:['낮 메인 게임 1등은 그날 밤 방패를 받고, 꼴찌는 1:1 승부를 해요.','저녁엔 투표로 후보 둘을 뽑고, 꼴찌가 그중 한 명과 붙어요. 진 사람이 떠나요.','칩으로 방패를 살 수 있어요. 마지막 둘은 세 판 중 두 판으로 결승을 치러요.']};
const INTRO_SV=()=>({kick:'SURVIVAL',slides:[
  {art:`<div class="tcard"><div class="kick">SURVIVAL</div><div class="tt serif">일곱 밤</div><div class="ts">SURVIVAL · 참가자 8인</div><div class="ln2"></div></div>`,
   line:'일곱 밤의 서바이벌을 소개하겠습니다.'},
  {art:`<div class="tlw"><div class="tl"><span>아침</span>›<span>낮</span>›<span>저녁</span>›<span>밤</span></div><div class="tlb">금고 › 메인 게임 › 투표 › 1:1 승부</div><div class="tlb">= 하루 · 매일 밤 한 명이 떠납니다</div></div>`,
   line:'하루는 아침 금고, 낮 메인 게임, 저녁 투표, 밤 1:1 승부로 흐릅니다.',memo:'처음 보는 단계는 그때마다 짧게 알려 드립니다.'},
  {art:'',line:'그럼, 서바이벌을 시작하겠습니다.'},
]});
function rules(){SUMS.survival=SV_SUM;INTRO.survival=INTRO.survival||INTRO_SV();openDlg(`<h3>서바이벌 규칙</h3>${ruleBody(SV_SUM,`<ol>
<li>모두 칩 ${SV_START}개로 시작해요. 하루는 아침·낮·저녁·밤이에요.${rec().p?'':' 처음 하는 판은 첫날 금고가 없어요.'}</li>
<li><b>아침 공동 금고</b>: 칩 ${SV_JP}개를 넣을지 몰래 정해요. 절반 넘게 넣으면 넣은 사람은 칩 ${SV_JPR}개를 돌려받고(+${SV_JPR-SV_JP}) 모두가 보너스를 똑같이 받으며, 넣은 사람 중 한 명이 <b>숨은 방패</b>를 받아요. 모자라면 넣은 칩은 사라져요.</li>
<li><b>낮 메인 게임</b>: 1·2·3등은 칩 4·2·1개, 1등은 그날 밤 <b>방패</b>. 방패는 칩 ${SV_SHIELD}개부터 살 수 있고, 살 때마다 3개씩 비싸지며 이틀 연속은 안 돼요.</li>
<li><b>저녁 투표</b>(5명 이상): 방패 없는 사람에게 한 표씩. 빈 의자 표를 더해 1·2위가 후보예요. 후보가 숨은 방패를 꺼내면 다음 순위가 올라와요. 이틀 연속 후보였던 사람은 하루 쉬어요. 방패와 쉬는 사람을 빼고 표 받을 사람이 둘 이하면 투표 없이 꼴찌가 바로 지목해요.</li>
<li><b>동점</b>: 표가 같아 후보가 안 갈리면 그날 1등이 정해요. 돌림판에 맡길 수도 있어요.</li>
<li><b>🔥 소문</b>: 저녁마다 누가 누구를 찍을 것 같은지 소문이 돌아요. 대개 맞지만 가끔 틀려요. 말을 걸어 바꿀 수 있어요.</li>
<li><b>한마디</b>: 투표 전에 사람 칸을 눌러 말을 걸어요(2번까지). 약속한 봇은 대개 나를 안 찍어요. 봇이 먼저 손을 내밀 때도 있어요.</li>
<li><b>얼굴</b>: 봇이 나를 대하는 마음이에요. 😊 좋아해요 · 😐 보통 · 😠 싫어해요. 약속을 지키면 좋아지고, 찍거나 약속을 깨면 나빠져요.</li>
<li><b>허세 선언</b>: 투표 전에 「숨은 방패 있어요」라고 할 수 있어요(거짓도 돼요). 누가 의심하면 바로 확인해요. 거짓이면 선언한 사람이, 진짜면 의심한 사람이 칩 ${SV_DOUBT}개를 내요.</li>
<li><b>뒷거래</b>: 밤 지목 전에 후보는 꼴찌에게 칩을 내밀 수 있어요. 꼴찌가 다른 사람을 고르면 그때 칩이 건너가요.</li>
<li><b>밤</b>: 꼴찌가 후보 중 한 명을 지목하고(4명 이하면 투표 없이), 지목당한 사람이 게임을 골라 1:1 벼랑 끝. 진 사람은 떠나며 <b>빈 의자 표</b>를 남기고(받은 사람은 매일 저녁 표 +1, 결승에선 그 탈락자의 배심원 표가 상대에게 가요), 칩은 우승 상금이 돼요.</li>
<li><b>셋이 남은 아침</b>: 셋 다 찬성하면 공동 우승(상금을 셋이 나눔).</li>
<li><b>재도전 방</b>: 내가 탈락하면 퍼즐을 풀어 한 번 돌아올 수 있어요.</li>
<li><b>결승</b>: 배심원 표를 더 받은 쪽이 첫 판 보드를 고르고, 비기면 이겨요. 세 판 중 두 판을 먼저 이기면 <b>우승</b>이에요.</li></ol>`)}
<button class="btn" data-close>알겠어요</button><button class="btn ghost" data-intro="survival" style="margin-top:8px">딜러 설명 다시 보기</button>`)}
// 1:1 도중(지목된 뒤부터, 12-23) ←·새로 고침·탭 닫기로 나간 판(대표 12-18 '1:1 도중 나가면 패배'): 저장된 표시대로 그 판은 내가 진 것(화면 없이 — 새로 시작할 때 기록용)
function forfeit(s){if(s.duel){svOut(s,'me');delete s.duel}
  const f=s.fin;if(f&&f.on){const[a,b]=svAlive(s).map(p=>p.id);f.on=false;a==='me'?f.wb++:f.wa++;const ch=finCh(f.wa,f.wb,f.k,a,b,f.fav);f.k++;if(ch)svOut(s,ch===a?b:a)}}
// 벼랑 끝 1:1 도중 나갔다가 이어 하기: 진 것으로 치고 실제로 졌을 때와 같은 흐름(빈 의자 표·재도전 방). 결승은 final()이 이어 감
async function left(){const R=run,{nom,t}=st.duel,w=nom==='me'?t:nom;forfeit(st);show('surv');render('cliff');
  say(null,`1:1 승부에서 자리를 떠나 ${jo(who(w),'이','가')} 이긴 것으로 처리했습니다.`);
  const r=await cliffOut(w,'me',{});if(R.dead)return;return dayEnd(r)}
let booting=false; // 파일을 받는 동안 「이어 하기」를 또 누르면 서바이벌이 둘 돌던 것 막기
async function begin(resume){
  if(booting)return;booting=true;
  try{await GREADY;
  // 게임 파일이 다 붙기 전에 날이 시작되면 '마지막 의자'만 남는다: 목록의 파일이 모두 등록될 때까지 기다림(최대 5초, 그 뒤엔 있는 것만)
  for(let i=0;i<50&&PLAN.some(x=>x.f&&!GAMES[x.id]);i++)await new Promise(r=>setTimeout(r,100))}finally{booting=false}
  const o=load(),s=resume?o:null;lost=false;lastFz=null;try{held=localStorage.getItem(KEY)}catch(e){held=null}
  if(o&&!s){forfeit(o);if(over(o)){st=o;book()}} // 탈락한 채(1:1 도중 나간 판 포함) 남은 판을 두고 새로 시작해도 패배는 기록(되돌리기 막기)
  st=s||svNew();if(!s)clear();
  if(AUTO&&!s&&/[?&]svout/.test(location.search)){svOut(st,'me');st.retry=true} // 화면 시험 전용: 처음부터 탈락한 채 관전 흐름 돌리기
  run={dead:false};const R=run;INTRO.survival=INTRO.survival||INTRO_SV();SUMS.survival=SV_SUM;
  dom();q('.sv-talk').innerHTML='';
  const iv=INTRO.survival;if(first())INTRO.survival={...iv,slides:iv.slides.slice(-1)}; // 처음 하는 사람은 마지막 장(요약 카드)만. 「설명 다시 보기」는 3장 그대로
  const ip=!s&&!AUTO&&new Promise(r=>openIntro('start','survival',r));INTRO.survival=iv;await ip;
  if(R.dead)return;
  if(s&&over(st))return finishRest(); // 관전하다 나간 판·탈락한 채 닫은 판: 남은 승부는 봇끼리 계산해 결과로
  if(st.duel)return left();
  return st.phase==='final'?final():day();
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-sv]');
  if(!b){if(hurry&&!e.target.closest('button,a,input,select,#intro'))hurry();return} // 단추가 아닌 곳을 탭 → 연출 기다림 건너뛰기
  const k=b.dataset.sv;
  if(k==='new'){if(load()&&!confirm('저장된 서바이벌이 지워져요. 새로 시작할까요?'))return;begin(false)}
  else if(k==='resume')begin(true);
  else if(k==='quit'&&run&&!run.dead&&st&&!svP(st,'me').alive){if(confirm('관전을 그만두고 최종 결과를 볼까요?'))quitWatch()}
  else if(k==='quit'){if(confirm(quitMsg()))lobby()}
  else if(k==='rules')rules();
});
// 나가기 확인 글: 1:1 판 중이면 패배, 탈락한 뒤(재도전 퍼즐 — 관전은 따로)면 결과로, 메인 게임이 뽑힌 뒤면 그 게임 처음부터, 아니면 오늘 아침부터
const duel=()=>!run.dead&&!!st&&!!(st.duel||st.fin&&st.fin.on);
function quitMsg(){return duel()?'지금 나가면 이 승부는 패배예요. 나갈까요?':st&&over(st)?'지금 나가면 재도전은 실패로 끝나고, 다시 들어오면 바로 최종 결과로 가요. 나갈까요?':`서바이벌을 멈추고 로비로 갈까요? ${st&&st.phase==='final'?'결승 지금 점수부터':st&&st.phase==='day'&&st.am&&st.am.day===st.day?'오늘 메인 게임 처음부터':'오늘 아침부터'} 이어 할 수 있어요.`}
return{card,start:begin,duel,quitMsg};
})();
