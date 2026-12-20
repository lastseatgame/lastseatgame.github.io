(()=>{
// CORE START — 떠넘기기 21 규칙(화면과 상관없음, sim/pass21.test.js가 이 구간을 읽는다)
// 1~8 카드 다섯 벌. 판마다 각자 1장. 내 차례엔 '뽑기'(몰래 보고 갖기/떠넘기기) 또는 '멈추기'.
// 떠넘긴 카드는 상대가 엎어서 받아 숫자를 모른다. 떠넘기기는 한 판 1번, 멈춘 사람에겐 못 떠넘긴다. 3판 먼저 이기면 승리
// 12-07 규칙 고침(대표 승인 '떠넘기기에 대가'): 떠넘기면 넘긴 사람도 다음 카드를 엎어서 받는다(둘 다 숫자를 모름, blind).
// (전엔 '처음 뽑은 카드를 바로 떠넘기고 16에서 멈춤'이 리그 평균 59%·최저 48%로 안 졌다. 첫 카드 공개·다음 카드 갖기·떠넘기면 멈춤도 재 봤으나 이 안이 가장 나았다)
// (1~10·두 번이면 카드 한 장이 판을 정해 버려 운이 컸다: 받은 카드를 아는 반칙도 57%. 1~8·한 번은 64%)
const P21_PASS=1,P21_WIN=3,P21_MAXH=7,P21_V=8,P21_CP=5; // 떠넘기기 횟수·이길 판 수·최대 판·카드 1~P21_V 각 P21_CP장
const p21Sum=a=>a.reduce((x,y)=>x+y,0);
// 판 점수: 21 이하면 그 수, 넘으면 넘은 만큼 음수(둘 다 넘으면 덜 넘은 쪽이 이김)
const p21Sc=t=>t<=21?t:21-t;
function p21New(R,players){
  if(players.length!==2)throw new Error('떠넘기기 21은 2명');
  return{R,hand:0,H:null,hist:[],
    P:players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,wins:0,gave:[],kept:[],stopAt:[],mood:R()}))}; // mood: 이 경기의 성격 세기(봇마다 경기마다 다름)
}
const p21Over=S=>S.P.some(p=>p.wins>=P21_WIN)||S.hand>=P21_MAXH;
// 새 판: 먼저 하는 사람은 판마다 번갈아. R: 더미 섞을 무작위(기본 S.R). 온라인 친구 기기는 null → 더미는 모르는 카드(0)
//  (12-18 점검: 공개 방 시드 S.R로 섞어 친구 기기도 더미 순서를 알 수 있었음 → 온라인은 방장만 아는 ctx.hs로)
function p21Deal(S,R=S.R){
  if(p21Over(S))throw new Error('이미 끝남');
  if(S.H&&!S.H.res)throw new Error('판이 아직 안 끝남');
  const d=[];for(let v=1;v<=P21_V;v++)for(let k=0;k<P21_CP;k++)d.push(R?v:0);if(R)shuffle(d,R);
  const f=S.hand%2;
  S.H={deck:d,turn:f,first:f,draw:null,res:null,acts:[],h:[0,1].map(()=>({own:[d.pop()],got:[],blind:[],pass:P21_PASS,stop:false}))};
  return S.H;
}
function p21Can(S){const H=S.H,m=H.h[H.turn],o=H.h[1-H.turn];
  return{draw:!H.res&&H.draw==null&&!m.stop&&H.deck.length>0,stop:!H.res&&H.draw==null&&!m.stop,keep:!H.res&&H.draw!=null,pass:!H.res&&H.draw!=null&&m.pass>0&&!o.stop}}
// 지금 차례 사람의 행동: 'draw'(뽑은 카드를 돌려줌) → 'keep'|'pass', 또는 'stop'. 판이 끝나면 결과를 돌려줌
function p21Act(S,a){
  const H=S.H;if(!H||H.res)throw new Error('진행 중인 판 없음');
  const i=H.turn,m=H.h[i],o=H.h[1-i],c=p21Can(S);
  if(!c[a])throw new Error('할 수 없는 행동 '+a);
  if(a==='draw'){H.draw=H.deck.pop();return H.draw}
  const v=H.draw;H.draw=null;
  if(a==='stop')m.stop=true;else if(a==='keep')m.own.push(v);else{o.got.push(v);m.pass--;if(H.deck.length)m.blind.push(H.deck.pop())} // 떠넘기면 나도 다음 카드를 엎어서 받음
  H.acts.push({i,a,v});
  if(!H.deck.length)H.h.forEach(x=>x.stop=true); // 카드가 떨어지면 모두 멈춤(40장이라 사실상 없음)
  if(H.h.every(x=>x.stop))return p21End(S);
  if(!H.h[1-i].stop)H.turn=1-i;
  return null;
}
function p21End(S){
  const H=S.H,t=H.h.map(x=>p21Sum(x.own)+p21Sum(x.got)+p21Sum(x.blind)),s=t.map(p21Sc),w=s[0]>s[1]?0:s[1]>s[0]?1:-1;
  if(w>=0)S.P[w].wins++;
  // 판이 끝나면 모두 공개 → 서로의 떠넘긴 카드·가진 카드·멈춘 합을 기억(봇이 읽는 공개 정보)
  S.P.forEach((p,i)=>{p.gave.push(...H.h[1-i].got);p.kept.push(...H.h[i].own.slice(1));p.stopAt.push(p21Sum(H.h[i].own))});
  H.res={t,w:w<0?null:S.P[w].id,own:H.h.map(x=>x.own.slice()),got:H.h.map(x=>x.got.slice()),blind:H.h.map(x=>x.blind.slice())};
  S.hist.push(H.res);S.hand++;
  return H.res;
}
// ── 봇: 그 자리 사람이 아는 것만 쓴다(내 카드, 받은·엎은 장수, 내가 떠넘긴 카드, 상대가 가진 장수·멈춤, 지난 판 공개 기록) ──
// T 멈추는 합, g 받은 카드 어림 보정, how 떠넘기는 버릇(big=큰 카드(P21_BIG+big 이상)만, small=작은 카드만(허세), fox=상대가 높아 보이면 작은 것·아니면 큰 것, calc=맞는 카드가 아니면 바로), tmp 무작위 정도
// dr 상대가 멈춘 뒤 한 장 더 뽑는 쪽 덤. 의리는 맞지 않는 카드를 바로 넘기고 크기를 솔직히 말한다(12-07: '큰 카드만'이면 단순 전략이 이득)
const P21_STY={greedy:{T:17.5,g:-.3,how:'big',big:0,tmp:.5,dr:1},safe:{T:16.5,g:.5,how:'big',big:1,tmp:.4,dr:-.5},calc:{T:17,g:0,how:'calc',tmp:.3,dr:0},
  bluff:{T:17,g:0,how:'small',tmp:.6,dr:0},loyal:{T:17,g:0,how:'calc',tmp:.4,dr:0},fox:{T:17.5,g:0,how:'fox',tmp:.4,dr:.5},coward:{T:16.5,g:.3,how:'big',big:-1,tmp:.5,dr:-1}};
// 큰 카드 기준(P21_BIG 이상)·작은 카드(P21_BIG−2 이하).
// K: 받은 카드 처음 어림(무게 gW)·가진 카드 어림·첫 카드 평균·한 장 불확실 폭·계산 봇이 떠넘기는 정도·상대가 sooAt 넘어 보이면 더 떠넘김(soon)·모르는 카드만큼 일찍 멈춤(risk)·보통 멈추는 합 처음 어림(stop)
//    ·멈춘 상대 합 어림 폭(osd)·더 뽑기 덤 단위(drawB)·버릇에 안 맞는 카드를 안 넘기는 고집(stick, 경기마다 mood로 흔들림)·받은 카드 분포 처음 믿음 무게(gq)
const P21_BIG=Math.ceil(P21_V*.6),P21_MV=(P21_V+1)/2;
const P21_K={gPri:P21_V*.7,gW:1.5,kPri:P21_V*.5,kW:3,start:P21_MV,sd:P21_V*.24,info:1.7,soon:1.5,soonAt:12,risk:.35,stop:16,osd:2,drawB:.03,stick:3,gq:.5};
const p21Mean=(a,pri,w)=>(pri*w+p21Sum(a))/(w+a.length);
// 상대가 떠넘긴 카드 한 장의 어림값: 지난 판들에서 상대가 떠넘긴 카드 평균
const p21EGot=(o,st)=>p21Mean(o.gave,P21_K.gPri,P21_K.gW)+(st?st.g:0);
function p21View(S,p){
  const H=S.H,i=S.P.findIndex(x=>x.id===p.id),me=H.h[i],oh=H.h[1-i],o=S.P[1-i],st=P21_STY[p.type]||P21_STY.calc;
  const eg=p21EGot(o,st),known=p21Sum(me.own),E=known+me.got.length*eg+me.blind.length*P21_MV;
  const ok=p21Mean(o.kept,P21_K.kPri,P21_K.kW);let oE=P21_K.start+(oh.own.length-1)*ok+p21Sum(oh.got)+oh.blind.length*P21_MV; // 엎은 카드는 아무도 모름 → 평균
  if(oh.stop)oE=(oE+p21Mean(o.stopAt,P21_K.stop,2)+p21Sum(oh.got))/2; // 멈춘 상대: 지난 판들에서 보통 몇에서 멈췄는지도 본다
  return{H,i,me,oh,o,st,eg,known,E,oE,sdMe:P21_K.sd*Math.sqrt(me.got.length+me.blind.length)};
}
// 상대가 멈춘 뒤: 상대 합(어림 oE ± osd)과 내 합(아는 카드 + 받은 카드)을 분포로 놓고
// [지금 멈출 때, 한 장 더 뽑고 다시 판단할 때(두 장 앞까지)]의 이길 확률을 센다. 멈춘 상대에겐 못 떠넘기니 뽑은 카드는 갖는다.
// 받은 카드 한 장의 분포 = 고른 처음 믿음(무게 gq, 평균 pri 쪽으로 기울임) + 이 상대가 지난 판에 넘긴 카드 기록(1~8은 고르게 나와 정규분포로 보면 넘칠 확률을 잘못 센다)
function p21AfterStop(v){
  const nd=(m,sd)=>{if(sd<.01)return[[Math.round(m),1]];const d=[];let z=0;for(let x=Math.floor(m-3*sd);x<=Math.ceil(m+3*sd);x++){const w=Math.exp(-((x-m)**2)/(2*sd*sd));d.push([x,w]);z+=w}return d.map(([x,w])=>[x,w/z])};
  const F={};for(const[x,w]of nd(v.oE,P21_K.osd)){const o=p21Sc(x);for(let s=-30;s<=21;s++)F[s]=(F[s]||0)+(o<s?w:o===s?w/2:0)}
  const pri=v.pri??P21_MV+v.st.g,q=[];let z=0,Rd=[[0,1]];
  for(let c=1;c<=P21_V;c++){const w=P21_K.gq*Math.max(.05,1+(pri-P21_MV)*(c-P21_MV)*12/(P21_V*P21_V-1))+v.o.gave.filter(x=>x===c).length;q.push([c,w]);z+=w}
  const U=q.map(([c])=>[c,1]); // 엎은 카드는 덱에서 무작위 → 1~8 고르게
  for(let j=0;j<v.me.got.length+v.me.blind.length;j++){const g=j<v.me.got.length,D=g?q:U,dz=g?z:P21_V,nx={};for(const[a,wa]of Rd)for(const[c,wc]of D)nx[a+c]=(nx[a+c]||0)+wa*wc/dz;Rd=Object.entries(nx).map(([x,w])=>[+x,w])}
  const memo={},G=t=>Rd.reduce((a,[r,w])=>a+w*F[Math.max(-30,p21Sc(t+r))],0);
  const V=(t,d)=>{const key=t*9+d;if(memo[key]==null){let s=G(t);if(d>0&&t<21){let dr=0;for(let c=1;c<=P21_V;c++)dr+=V(t+c,d-1);s=Math.max(s,dr/P21_V)}memo[key]=s}return memo[key]};
  let dr=0;for(let c=1;c<=P21_V;c++)dr+=V(v.known+c,1);
  return[G(v.known),dr/P21_V];
}
// 뽑기/멈추기
function p21BotTurn(S,p){
  const v=p21View(S,p),{me,oh,st,E}=v,R=S.R;
  if(v.known>=21)return'stop';
  if(oh.stop){const[ps,pd]=p21AfterStop(v);return pd+P21_K.drawB*st.dr>ps?'draw':'stop'} // 성격 덤: 욕심은 더 뽑고 겁쟁이는 덜
  let T=st.T;
  if(oh.pass>0)T-=.7;if(me.pass>0)T+=.8; // 상대가 더 떠넘길 수 있으면 일찍, 내가 떠넘길 수 있으면 더
  T+=(R()-.5)*2*st.tmp*2-P21_K.risk*v.sdMe; // 모르는 카드가 많을수록 일찍 멈춘다
  return E>=T?'stop':'draw';
}
// 뽑은 카드 c: 갖기/떠넘기기. 성격마다 버릇이 다르고(사람이 읽을 거리), 내가 넘칠 카드·딱 맞는 카드는 누구나 따진다
function p21BotCard(S,p,c){
  const v=p21View(S,p),{me,oh,st,E,oE}=v,R=S.R;
  if(!p21Can(S).pass)return'keep';
  let d;
  const no=-P21_K.stick*(1.5-(p.mood??.5)); // 버릇에 안 맞는 카드: 경기마다 고집 세기가 다르다(세면 거의 안 넘기고, 약하면 가끔 넘긴다)
  if(st.how==='big')d=c>=P21_BIG+st.big?2:no;
  else if(st.how==='small')d=c<=P21_BIG-2?2:no;
  else if(st.how==='fox')d=oE>=13?(c<=P21_BIG-2?2:-.8):(c>=P21_BIG?2:-1.2);
  else d=(c-P21_MV)*P21_K.info; // 계산: 넘기면 나도 모르는 카드(평균 4.5)를 받으니, 그보다 큰 카드를 넘긴다
  if(st.how!=='calc'&&oE>=P21_K.soonAt)d+=P21_K.soon; // 상대가 멈추면 못 떠넘기니, 상대가 높아 보이면 지금 쓴다
  if(E+c>21.5)d+=2.5;else if(E+c>=19&&v.sdMe<1)d-=2.5; // 넘칠 카드는 떠넘기고, 19~21을 만드는 카드는 갖는다
  return R()<1/(1+Math.exp(-d/(st.tmp*2)))?'pass':'keep';
}
// 떠넘길 때 하는 말: 의리는 크기를 솔직히, 허풍선은 늘 '크다', 여우는 반반 거짓, 나머지는 크기를 말하지 않음(null)
function p21Tell(p,c,R){
  const big=c>=P21_BIG;
  if(p.type==='loyal')return big?'big':'small';
  if(p.type==='bluff')return'big';
  if(p.type==='fox')return R()<.5?(big?'big':'small'):(big?'small':'big');
  return null;
}
// 멈출 때 하는 말(자기 어림 합 기준): 의리는 솔직히, 짠돌이·겁쟁이는 낮으면 티가 나고, 허풍선은 늘 '높다', 여우는 반반, 나머지는 말 없음
function p21StopTell(S,p){
  const hi=p21View(S,p).E>=18,R=S.R;
  if(p.type==='loyal')return hi?'hi':'lo';
  if(p.type==='safe'||p.type==='coward')return hi||R()<.3?'hi':'lo';
  if(p.type==='bluff')return'hi';
  if(p.type==='fox')return R()<.5?'hi':'lo';
  return null;
}
function p21Bot(S,p){return S.H.draw!=null?p21BotCard(S,p,S.H.draw):p21BotTurn(S,p)}
function p21Rank(S){return shuffle(S.P.slice(),S.R).sort((a,b)=>b.wins-a.wins).map(p=>p.id)}
function p21Sim(R,players){
  const S=p21New(R,players);
  while(!p21Over(S)){p21Deal(S);while(!S.H.res){const p=S.P[S.H.turn],a=p21Bot(S,p);p21Act(S,a)}}
  const score={};for(const p of S.P)score[p.id]=p.wins;const o=p21Rank(S);return{order:o,tie:p21Tie(S,o),score};
}
// 판 기록: 판마다 두 사람의 가진 카드(처음+갖기)·받은 카드(상대가 떠넘김)·엎은 카드(떠넘긴 대가). N(id)=보일 이름
function p21Review(S,N){
  const nm=S.P.map(p=>N(p.id)),vw=t=>[...t].reduce((a,c)=>a+(c>'ÿ'?2:1),0),W=Math.max(...nm.map(vw)),pad=t=>t+' '.repeat(W-vw(t));
  const o=['가진=처음 카드+가져간 카드 · 받은=상대가 떠넘김 · 엎은=떠넘긴 대가'];
  S.hist.forEach((r,k)=>{
    o.push(`${k+1}판 ${nm[0]} ${r.t[0]} : ${nm[1]} ${r.t[1]} → ${r.w?N(r.w)+' 승':'무승부'}`);
    nm.forEach((n,i)=>o.push(`  ${pad(n)} 가진 ${r.own[i].join(' ')}${r.got[i].length?' · 받은 '+r.got[i].join(' '):''}${r.blind[i].length?' · 엎은 '+r.blind[i].join(' '):''}`))});
  return o;
}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const p21Tie=(S,o)=>{const c=(a,b)=>b.wins-a.wins,P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
const EXPORT={p21Tie,p21Review,P21_BIG,P21_MV,p21Tell,p21StopTell,P21_V,P21_CP,P21_PASS,P21_WIN,P21_MAXH,P21_STY,P21_K,p21Sum,p21Sc,p21New,p21Over,p21Deal,p21Can,p21Act,p21End,p21EGot,p21View,p21AfterStop,p21BotTurn,p21BotCard,p21Bot,p21Rank,p21Sim};
// CORE END

// 봇 한마디(15자 안팎): 판 시작, 떠넘길 때(p21Tell 크기 말), 멈출 때(p21StopTell)
const P21_HI={greedy:['이번 판도 내 거야.','21은 내가 만든다.'],safe:['조심조심 갑시다.','욕심은 금물이에요.'],calc:['남은 카드를 세는 중입니다.','확률대로 갑니다.'],
  bluff:['내 패는 벌써 21이야!','오늘 운이 좋은데?'],loyal:['솔직하게 할게요.','넘기면 크기를 말할게요.'],fox:['무엇을 줄지 맞혀 봐.','내 말은 반만 믿어.'],coward:['큰 카드는 무서워요…','저, 일찍 멈출래요…']};
function p21PassLine(p,tell){
  if(tell==='big')return p.type==='loyal'?'큰 카드예요. 미안해요.':p.type==='bluff'?'엄청 큰 거 보낸다!':'이거 꽤 클걸?';
  if(tell==='small')return p.type==='loyal'?'작은 카드예요.':'작은 거야, 진짜로.';
  return{greedy:'이건 네 몫이다!',safe:'이건 넘길게요.',calc:'계산대로 넘깁니다.',coward:'이, 이거 받아 주세요…'}[p.type]||'받으십시오.';
}
function p21StopLine(p,t){
  if(p.type==='loyal')return t==='hi'?'자신 있어요.':'조금 모자라요.';
  if(p.type==='safe')return t==='hi'?'이 정도면 충분해요.':'여기까지만 할게요.';
  if(p.type==='coward')return t==='hi'?'이 정도면 됐어요…':'더는 무서워요…';
  if(p.type==='bluff')return'21 완성! 멈춘다.';
  if(p.type==='fox')return t==='hi'?'충분히 높아.':'음, 애매하네.';
  return p.type==='greedy'?'여기서 멈춘다.':'멈추겠습니다.';
}
const P21_CD=(v,c='')=>`<span class="pass21-cd${c?' '+c:''}">${v}</span>`;

LS.register({
  id:'pass21',title:'떠넘기기 21',cat:'cliff',players:2,range:[2,2],sim:p21Sim,
  desc:'뽑은 카드를 갖거나 상대에게 엎어서 떠넘겨 21에 가깝게. 떠넘기면 나도 한 장을 엎어 받아요.',
  goal:"21에 더 가깝게(3판 먼저)",core:["차례마다 카드를 몰래 보고 \"갖기\"나 \"떠넘기기\"를 골라요.","떠넘기면 상대는 모른 채 받고, 나도 한 장을 엎어 받아요(판에 1번).","둘 다 멈추면 공개해서 21에 가까운 쪽이 이겨요. 넘으면 져요."],
  ref:`<h4>카드 구성</h4><p>1~${P21_V}가 ${P21_CP}장씩, 모두 ${P21_V*P21_CP}장. 판마다 새로 섞어요.</p>
<h4>판 점수</h4><table><tr><td>합 21 이하</td><td>21에 가까운 쪽 승</td></tr><tr><td>한쪽만 21 넘음</td><td>넘은 쪽 패</td></tr><tr><td>둘 다 넘음</td><td>덜 넘은 쪽 승</td></tr><tr><td>같음</td><td>그 판 무승부</td></tr></table>
<ul><li>떠넘기기는 판에 ${P21_PASS}번. 떠넘기면 나도 다음 카드를 엎어 받아요.</li><li>${P21_WIN}판을 먼저 이기면 승리(최대 ${P21_MAXH}판).</li></ul>`,
  rules:`<ol><li>카드는 1~8(다섯 벌). 판마다 각자 1장을 받고 시작해요. 내 카드는 나만 봐요.</li>
<li>내 차례엔 카드를 한 장 몰래 보고 <b>갖기</b> 또는 <b>떠넘기기</b>. 떠넘긴 카드는 상대가 꼭 받아요.</li>
<li>받은 카드는 엎어 둬서 <b>숫자를 몰라요</b>. 판이 끝나면 공개돼요.</li>
<li>떠넘기면 <b>대신 나도</b> 다음 카드 한 장을 엎어서 받아요. 나도 숫자를 몰라요.</li>
<li>떠넘기기는 <b>한 판에 1번</b>. 이미 멈춘 사람에겐 못 떠넘겨요.</li>
<li>뽑는 대신 <b>멈추기</b>. 둘 다 멈추면 공개해서 21에 가까운 쪽이 이겨요. 21을 넘으면 지고, 둘 다 넘으면 덜 넘은 쪽이 이겨요.</li>
<li><b>3판</b>을 먼저 이기면 승리예요(최대 7판).</li></ol>`,
  intro:{kick:'CLIFF 05',slides:[
    {art:`<div class="tcard"><div class="kick">CLIFF 05</div><div class="tt serif">떠넘기기 21</div><div class="ts">CLIFF MATCH · 1:1</div><div class="ln2"></div></div>`,line:'벼랑 끝 다섯 번째 게임을 소개하겠습니다.'},
    {art:`<div class="pass21-fan">${[1,2,3,4,5,6,7,8].map((v,i)=>`<span class="pass21-cd pass21-nw" style="animation-delay:${i*60}ms">${v}</span>`).join('')}</div>`,
     line:'카드는 1부터 8까지 다섯 벌입니다. 21에 가까운 쪽이 이기고, 21을 넘으면 집니다.',memo:'둘 다 넘으면 덜 넘은 쪽이 이깁니다.'},
    {art:`<div class="tlw">${P21_CD(6,'pass21-big')}<div class="tl"><span>갖기</span>또는<span>떠넘기기</span></div></div>`,
     line:'내 차례엔 카드를 한 장 몰래 봅니다. 내가 가질지, 상대에게 떠넘길지 고르십시오.',memo:'떠넘기기는 한 판에 한 번뿐입니다.'},
    {art:`<div class="tlw"><div class="pass21-two">${P21_CD('?','pass21-back pass21-recv pass21-big')}${P21_CD('?','pass21-back pass21-bl pass21-big')}</div><div class="tlb">받은 카드 · 엎은 카드 · 판 끝에 공개</div></div>`,
     line:'떠넘긴 카드는 엎어서 줍니다. 받은 사람은 숫자를 모릅니다.',memo:'대신 떠넘긴 사람도 다음 카드 한 장을 엎어서 받습니다.'},
    {art:`<div class="tlw"><div class="tl"><span>멈추기</span>›<span>더 안 받음</span></div><div class="tlb">둘 다 멈추면 모두 공개</div></div>`,
     line:'더 받고 싶지 않으면 멈추십시오. 멈춘 사람에게는 떠넘길 수 없습니다.',memo:'카드를 뽑는 대신 멈출 수 있습니다.'},
    {art:`<div class="tlw"><div class="castrow">${mono(CAST[0])}<span class="pass21-vs">VS</span>${mono(CAST[4])}</div><div class="kick">1 : 1</div></div>`,line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`
.pass21-sc{display:grid;grid-template-columns:1fr auto 1fr;gap:8px;align-items:center;margin-bottom:8px}
.pass21-pl{display:flex;align-items:center;gap:7px;border:1px solid rgba(255,255,255,.08);border-radius:8px;padding:5px 8px;min-width:0}
.pass21-pl.pass21-mine{border-color:rgba(236,210,154,.4)}
.pass21-pl div{min-width:0;line-height:1.25}.pass21-pl b{display:block;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pass21-pips{display:flex;gap:4px;margin-top:3px}.pass21-pips i{width:9px;height:9px;border-radius:50%;background:rgba(255,255,255,.14)}.pass21-pips i.pass21-on{background:var(--gold2);box-shadow:0 0 8px rgba(236,210,154,.6)}
.pass21-vs{font-size:11px;font-weight:900;color:var(--gold);letter-spacing:.1em}
.pass21-row{border:1px solid rgba(255,255,255,.07);border-radius:8px;padding:6px 8px;margin-bottom:8px;background:rgba(255,255,255,.02)}
.pass21-row.pass21-m{border-color:rgba(236,210,154,.32)}
.pass21-lab{display:flex;align-items:center;gap:5px;font-size:12px;margin-bottom:5px;min-width:0}
.pass21-lab b{flex:none}.pass21-lab span{flex:1;min-width:0;color:var(--mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pass21-lab strong{color:var(--gold2);font-size:14px}
.pass21-lab em{flex:none;font-style:normal;font-size:11px;font-weight:800;border:1px solid var(--line);border-radius:4px;padding:0 5px;line-height:17px;color:var(--gold2)}
.pass21-lab em.pass21-used{opacity:.35}.pass21-lab em.pass21-stp{border-color:rgba(210,43,63,.6);color:#f3c9ce;background:rgba(210,43,63,.12)}
.pass21-cards{display:flex;flex-wrap:wrap;gap:4px;min-height:44px}
.pass21-cd{display:inline-grid;place-items:center;flex:none;width:32px;height:44px;border:1px solid var(--line);border-radius:6px;background:linear-gradient(180deg,#1d1b22,#111116);font-weight:900;font-size:18px;color:var(--gold2);position:relative}
.pass21-back{color:#b9a0f5;background:repeating-linear-gradient(45deg,#17141d,#17141d 4px,#201a28 4px,#201a28 8px)}
.pass21-gave{border-style:dashed;color:#cfc3a8;background:#141318}
.pass21-gave::after,.pass21-recv::after{position:absolute;bottom:-1px;left:0;right:0;font-size:8.5px;font-weight:800;line-height:12px;text-align:center;border-radius:0 0 5px 5px}
.pass21-gave::after{content:"준 카드";color:var(--mu)}
.pass21-recv{border-color:rgba(210,58,72,.6)}.pass21-recv::after{content:"받음";color:#f3c9ce;background:rgba(210,43,63,.35)}
.pass21-two{display:flex;gap:12px}.pass21-bl{border-style:dotted}.pass21-bl::after{position:absolute;bottom:-1px;left:0;right:0;font-size:8.5px;font-weight:800;line-height:12px;text-align:center;border-radius:0 0 5px 5px;content:"엎음";color:var(--mu);background:rgba(255,255,255,.08)}
.pass21-big{width:54px;height:74px;font-size:30px;border-radius:8px}
.pass21-nw{animation:fin .35s backwards}
.pass21-mid{display:flex;align-items:center;gap:10px;margin-bottom:8px;min-height:74px}
.pass21-deck{flex:none;text-align:center}.pass21-deck small{display:block;font-size:11px;color:var(--mu);margin-top:2px;white-space:nowrap}
.pass21-slot{flex:none;width:54px;height:74px;display:grid;place-items:center}
.pass21-empty{width:54px;height:74px;border:1px dashed rgba(255,255,255,.12);border-radius:8px}
.pass21-msg{flex:1;min-width:0;margin:0;font-size:12.5px;line-height:1.45;color:var(--tx)}
.pass21-msg b{color:var(--gold2)}
.pass21-fan{display:grid;grid-template-columns:repeat(4,38px);gap:8px}.pass21-fan .pass21-cd{width:38px;height:52px;font-size:21px}
@media (max-height:700px){.pass21-cd{height:38px;font-size:16px}.pass21-cards{min-height:38px}.pass21-big,.pass21-slot,.pass21-empty{height:62px}.pass21-mid{min-height:62px;margin-bottom:6px}.pass21-row{padding:5px 8px;margin-bottom:6px}.pass21-lab{margin-bottom:4px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    const S=p21New(ctx.R,ctx.players),me=S.P.find(p=>p.me),op=S.P.find(p=>!p.me),mi=S.P.indexOf(me),oi=1-mi;
    const info=id=>ctx.players.find(p=>p.id===id),on=info(op.id),hum=on.type==='human'; // 상대가 사람이면 봇 대사는 뺀다
    ctx.body.innerHTML=`<div class="pass21-sc"></div><div class="pass21-row pass21-o"></div><div class="pass21-mid"></div><div class="pass21-row pass21-m"></div>`;
    ctx.body.appendChild(ctx.talk);
    const q=s=>ctx.body.querySelector(s);
    let open=false,msg='';const seen=new Set(),busts=[0,0];
    // 참고표 창: 이번 판 덱에서 숫자별 남은 장수. 내가 본 카드(내 패·내가 떠넘긴 카드·지금 내가 뽑은 카드)만 뺀다. 공개 뒤엔 모든 카드
    ctx.live(()=>{const H=S.H;if(!H)return'';const c=Array(P21_V+1).fill(P21_CP),hm=H.h[mi],ho=H.h[oi];
      for(const v of open?H.h.flatMap(x=>[...x.own,...x.got,...x.blind]):[...hm.own,...ho.got,...(H.turn===mi&&H.draw!=null?[H.draw]:[])])if(v>0)c[v]--;
      return`<h4>이번 판 남은 카드</h4><table><tr><th>숫자</th><th>남음</th><th>숫자</th><th>남음</th></tr>${[1,2,3,4].map(v=>`<tr><td>${v}</td><td>${c[v]}장</td><td>${v+4}</td><td>${c[v+4]}장</td></tr>`).join('')}</table>
        <p class="mu">${open?'판이 끝나 모든 카드를 뺐어요.':'내 패·내가 떠넘긴 카드·지금 뽑은 카드만 뺐어요. 상대 패와 엎어 받은 카드는 몰라서 남은 쪽에 들어 있어요.'}</p>`});
    const line=async(id,t)=>{ctx.say(id,t);await ctx.wait(900+40*t.length)}; // 다음 줄까지 읽을 시간
    const pick=(a,T)=>a[Math.floor(T()*a.length)];
    // 처음 그리는 카드에만 나타나는 움직임(매번 다시 그려도 깜빡이지 않게)
    const cd=(v,c,key)=>{const nw=!seen.has(key);seen.add(key);return P21_CD(v,(c||'')+(nw?' pass21-nw':''))};
    const badge=h=>(h.stop?'<em class="pass21-stp">멈춤</em>':'')+`<em class="${h.pass?'':'pass21-used'}">떠넘기기 ${h.pass}</em>`;
    const draw=()=>{
      q('.pass21-sc').innerHTML=[me,null,op].map(p=>p?`<div class="pass21-pl${p.me?' pass21-mine':''}">${mono(info(p.id),1)}<div><b>${esc(info(p.id).name)}</b><span class="pass21-pips">${[0,1,2].map(i=>`<i class="${i<p.wins?'pass21-on':''}"></i>`).join('')}</span></div></div>`:'<span class="pass21-vs">VS</span>').join('');
      const H=S.H;if(!H)return;
      const hm=H.h[mi],ho=H.h[oi],t=H.res&&H.res.t;
      q('.pass21-o').innerHTML=`<div class="pass21-lab"><b>${esc(on.name)}</b><span>${open?`합 <strong>${t[oi]}</strong>`:`카드 ${ho.own.length+ho.got.length+ho.blind.length}장`}</span>${badge(ho)}</div><div class="pass21-cards">${
        ho.own.map((v,k)=>open?cd(v,'','o'+k+'r'):cd('','pass21-back','o'+k)).join('')}${ho.got.map((v,k)=>cd(v,'pass21-gave','g'+k)).join('')}${ho.blind.map((v,k)=>open?cd(v,'pass21-bl','ob'+k+'r'):cd('?','pass21-back pass21-bl','ob'+k)).join('')}</div>`;
      q('.pass21-m').innerHTML=`<div class="pass21-lab"><b>내 패</b><span>합 <strong>${open?t[mi]:p21Sum(hm.own)}</strong>${!open&&hm.got.length+hm.blind.length?' + 모르는 카드 ?':''}</span>${badge(hm)}</div><div class="pass21-cards">${
        hm.own.map((v,k)=>cd(v,'','m'+k)).join('')}${hm.got.map((v,k)=>open?cd(v,'pass21-recv','r'+k+'r'):cd('?','pass21-back pass21-recv','r'+k)).join('')}${hm.blind.map((v,k)=>open?cd(v,'pass21-bl','mb'+k+'r'):cd('?','pass21-back pass21-bl','mb'+k)).join('')}</div>`;
      const mine=H.turn===mi;
      q('.pass21-mid').innerHTML=`<div class="pass21-deck">${P21_CD('','pass21-back')}<small>남은 ${H.deck.length}장</small></div><div class="pass21-slot">${
        H.draw!=null?(mine?cd(H.draw,'pass21-big','d'+H.deck.length):cd('?','pass21-back pass21-big','d'+H.deck.length)):'<span class="pass21-empty"></span>'}</div><p class="pass21-msg">${msg}</p>`;
    };
    draw();
    ctx.card({kick:'CLIFF 05',big:'떠넘기기 21',sm:'21에 가깝게 · 3판을 먼저 이기면 승리'});
    await ctx.wait(1900);
    // 판 끝 공개(심판): 자리마다 [가진, 받은, 엎은] 카드를 숫자 글자로. 아는 카드(0 아님)는 같은지 확인하고 모르던 카드를 채운다
    const enc=H=>H.h.flatMap(x=>[x.own,x.got,x.blind].map(a=>a.join('')));
    const reveal=async()=>{const H=S.H,loc=enc(H);
      const v=await ctx.act(null,'r'+(S.hand+1),()=>enc(H),{ok:v=>Array.isArray(v)&&v.length===6&&v.every((x,j)=>typeof x==='string'&&/^[1-8]*$/.test(x)&&x.length===loc[j].length&&[...x].every((d,q)=>loc[j][q]==='0'||loc[j][q]===d))});
      H.h.forEach((x,j)=>{x.own=[...v[3*j]].map(Number);x.got=[...v[3*j+1]].map(Number);x.blind=[...v[3*j+2]].map(Number)})};
    while(!p21Over(S)){
      const H=p21Deal(S,await ctx.hs('dl'+(S.hand+1))),k=S.hand+1;open=false;seen.clear();msg='';
      // 처음 한 장: 그 사람(과 방장)만 안다. 모르는 기기는 0(카드 뒷면)
      for(const j of[0,1])H.h[j].own[0]=await ctx.act(null,'o'+k+'s'+j,()=>H.h[j].own[0],{hide:true,see:S.P[j].id,ok:v=>Number.isInteger(v)&&v>=1&&v<=P21_V})??0;
      ctx.pill(`${k}판 · ${me.wins}:${op.wins}`);draw();
      await line(null,`${k}번째 판입니다. ${jo(H.turn===mi?'당신':on.name,'이','가')} 먼저 합니다.`);
      if(!hum&&(k===1||TK(1,k)()<.35))await line(op.id,pick(P21_HI[op.type]||P21_HI.calc,TK(2,k)));
      while(!H.res){
        const t=H.turn,mine=t===mi,P=S.P[t],n=H.acts.length;
        // 1) 뽑기·멈추기: 그 차례 사람이 정함(온라인이면 그 사람 기기, 봇은 방장 기기)
        const a=await ctx.act(P.id,'a'+k+'n'+n,async()=>{
          if(!mine){await ctx.think(op.id);return p21Bot(S,op)} // 봇은 바로 두지 않고 0.7~2초 생각
          if(ctx.auto){await ctx.wait(150);return p21Bot(S,{...me,type:me.type||'calc'})}
          const v=await ctx.input(res=>{
            msg=H.h[oi].stop?'상대는 멈췄어요. <b>카드 뽑기</b> 또는 <b>멈추기</b>.':'<b>카드 뽑기</b>: 몰래 보고 갖거나 떠넘겨요. <b>멈추기</b>: 더 받지 않아요.';draw();
            ctx.hint('카드를 뽑거나 멈추세요. 멈추면 더는 떠넘겨 받지 않아요.');
            ctx.bar.innerHTML='<button class="btn ghost">멈추기</button><button class="btn">카드 뽑기</button>';
            const[x,y]=ctx.bar.children;x.onclick=()=>res('stop');y.onclick=()=>res('draw');
          });
          ctx.bar.innerHTML='';ctx.hint('');return v},{ok:v=>v==='stop'&&p21Can(S).stop||v==='draw'&&p21Can(S).draw});
        if(a==='stop'){
          if(H.h[1-t].stop)await reveal(); // 이 멈춤으로 판이 끝남 → 모르던 카드 공개
          if(mine){p21Act(S,'stop');msg='';draw();await line(null,'멈추셨습니다. 이제 카드를 받지 않습니다.')}
          else{const tl=p21StopTell(S,op);p21Act(S,'stop');draw();
            if(!hum)await line(op.id,p21StopLine(op,tl));await line(null,`${jo(on.name,'이','가')} 멈췄습니다. 이제 떠넘길 수 없습니다.`)}
          continue;
        }
        // 2) 뽑은 카드: 뽑은 사람(과 방장)만 안다. 모르는 기기는 0
        p21Act(S,'draw');
        H.draw=await ctx.act(null,'d'+k+'n'+n,()=>H.draw,{hide:true,see:P.id,ok:v=>Number.isInteger(v)&&v>=1&&v<=P21_V})??0;
        const c=H.draw,can=p21Can(S).pass;
        if(!mine){msg=`${esc(jo(on.name,'이','가'))} 뽑은 카드를 봐요.`;draw()}
        // 3) 갖기·떠넘기기
        const b=await ctx.act(P.id,'b'+k+'n'+n,async()=>{
          if(!mine){await ctx.wait(800);return p21Bot(S,op)}
          if(ctx.auto){msg=`뽑은 카드 <b>${c}</b>`;draw();await ctx.wait(150);return p21Bot(S,{...me,type:me.type||'calc'})}
          const v=await ctx.input(res=>{
            msg=can?`뽑은 카드는 <b>${c}</b>. 내가 가질까요, 떠넘길까요?`:`뽑은 카드는 <b>${c}</b>. 떠넘길 수 없어 가져야 해요.`;draw();
            ctx.hint(can?'떠넘기면 상대는 숫자를 모르고, 나는 다음 카드를 엎어서 받아요.':'떠넘길 수 없어요. 카드를 가지세요.');
            ctx.bar.innerHTML=`<button class="btn ghost"${can?'':' disabled'}>${can?'떠넘기기':'떠넘기기 못 함'}</button><button class="btn">갖기</button>`;
            const[x,y]=ctx.bar.children;x.onclick=()=>{if(p21Can(S).pass)res('pass')};y.onclick=()=>res('keep');
          });
          ctx.bar.innerHTML='';ctx.hint('');return v},{ok:v=>v==='keep'||v==='pass'&&p21Can(S).pass});
        const tell=!mine&&b==='pass'?p21Tell(op,c,S.R):null,hb=H.h[t],nb=hb.blind.length;
        // shortcut: 덱이 떨어져 갖기·떠넘기기로 판이 끝나면(40장이라 사실상 없음) 모르던 카드를 공개하지 못한 채 셈한다
        p21Act(S,b);msg='';
        if(hb.blind.length>nb)hb.blind[nb]=await ctx.act(null,'x'+k+'n'+n,()=>hb.blind[nb],{hide:true,ok:v=>Number.isInteger(v)&&v>=1&&v<=P21_V})??0; // 엎어 받은 카드: 아무도 모름(방장만)
        draw();
        if(mine){if(b==='pass')await line(null,'엎어서 떠넘겼습니다. 대신 덱 맨 위 카드를 엎어서 받습니다.');else await ctx.wait(500)}
        else if(b==='pass'){if(!hum)await line(op.id,p21PassLine(op,tell));await line(null,`${jo(on.name,'이','가')} 카드 한 장을 당신에게 떠넘기고, 덱 맨 위 카드를 엎어서 받았습니다.`)}
        else await line(null,`${jo(on.name,'이','가')} 카드를 가졌습니다.`);
      }
      // 공개
      const r=H.res,tm=r.t[mi],to=r.t[oi],win=r.w===me.id;
      r.t.forEach((x,i)=>{if(x>21)busts[i]++});
      open=true;ctx.turn(null,'공개');await ctx.wait(400);draw();
      ctx.flash(r.w?(win?'승리':'패배'):'무승부',r.w?(win?'good':'bad'):'',`${tm} 대 ${to}`);
      const unk=[...H.h[mi].got,...H.h[mi].blind];
      await line(null,`공개합니다. 당신 ${tm}, ${on.name} ${to}.`+(unk.length?` 당신이 모르던 카드는 ${unk.join('·')}입니다.`:''));
      ctx.pill(`${k}판 · ${me.wins}:${op.wins}`);
      await line(null,!r.w?(tm===to?'같은 수입니다. 이 판은 무승부입니다.':'비겼습니다.'):
        (tm>21&&to>21?`둘 다 넘었습니다. 덜 넘은 ${win?'당신':on.name}의 승리입니다.`:
         (win?to:tm)>21?`${jo(win?on.name:'당신','이','가')} 21을 넘었습니다. ${win?'당신':on.name}의 승리입니다.`:`${win?'당신':on.name}의 승리입니다.`));
      if(ctx.auto)await ctx.wait(150);
      else if(!p21Over(S))await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">다음 판</button>';ctx.bar.firstChild.onclick=()=>res()});
      ctx.bar.innerHTML='';
    }
    // 순위: 같은 승수면 무작위라 1위 자리를 심판 값으로(두 기기가 같게)
    const w0=await ctx.act(null,'rk',()=>{const top=p21Rank(S)[0];return S.P.findIndex(p=>p.id===top)},{ok:v=>(v===0||v===1)&&S.P[v].wins>=S.P[1-v].wins});
    const order=[S.P[w0].id,S.P[1-w0].id],score={};for(const p of S.P)score[p.id]=p.wins;
    const draw2=me.wins===op.wins,win=!draw2&&me.wins>op.wins;
    ctx.turn(null,draw2?'무승부':`${win?info(me.id).name:on.name} 승리`);
    ctx.flash(draw2?'무승부':win?'최종 승리':'최종 패배',draw2?'':win?'good':'bad',`이긴 판 ${me.wins} 대 ${op.wins}`);
    await ctx.wait(1600);
    if(!ctx.auto)await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()});
    ctx.bar.innerHTML='';
    ctx.done({order,tie:p21Tie(S,order),score,unit:'판',draw:draw2,mine:[['이긴 판',me.wins+'판'],['진 판',op.wins+'판'],['21 넘은 판',busts[mi]+'판']],note:`${jo(on.name,'이','가')} 21을 넘은 판: ${busts[oi]}번`,review:p21Review(S,id=>id===me.id?'나':on.name)});
  }
});
})();
