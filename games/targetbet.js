(()=>{
// CORE START — 목표 숫자 베팅 규칙(화면과 상관없음, sim/targetbet.test.js가 이 구간을 읽는다)
// 숫자 카드 1~8 각 4장(32장). 목표 카드는 따로 3~9 한 장씩(7장)을 섞어 두 장: 첫 장은 처음에, 둘째 장은 '한 장 더'가 끝난 뒤 열린다.
// 각자 처음 두 장 중 cards[0]만 숨김, 나머지는 모두 공개. 베팅은 두 번(포기·따라가기·올리기 1~3칩, 베팅마다 올리기 1번 = 한 판 최대 2번)
// (12-07 사람끼리 점검: 베팅마다 2번이면 '정직·조심'(넘으면 포기·2 안쪽이면 올리기·남이 올리면 접기) 무리를 아무도 1.5배 넘게 못 이겼다 → 1번으로, 먼저 올린 쪽이 판을 쥔다)
const TB_HANDS=8,TB_START=20,TB_ANTE=1,TB_UP=3,TB_CAP=1,TB_MORE=3,TB_TG=[3,4,5,6,7,8,9],TB_MC=40;
const tbSum=cs=>cs.reduce((a,b)=>a+b,0);
const tbT=S=>S.tg[0]+S.tg[1];
// 판마다 성향 세기를 조금 흔든다(성격은 그대로, 한두 판에 버릇이 딱 읽히지 않게)
const TB_K={calc:{r:.6,c:0,bl:.07,d:0,up:2},greedy:{r:.5,c:-.1,bl:.1,d:.06,up:3},safe:{r:.7,c:.06,bl:.03,d:-.04,up:1},coward:{r:.8,c:.14,bl:.01,d:-.08,up:1},
  bluff:{r:.56,c:-.04,bl:.3,d:.02,up:3},loyal:{r:.64,c:-.16,bl:.05,d:0,up:2},fox:{r:.56,c:0,bl:.15,d:0,up:2}};
const tbMood=(t,R)=>{const T=TB_K[t]||TB_K.calc;return{...T,r:T.r+(R()-.5)*.1,c:T.c+(R()-.5)*.08,bl:T.bl*(.5+R())}};
function tbNew(R,players){return{R,hand:0,carry:0,lost:0,shown:[],log:[],btn:Math.floor(R()*players.length)-1,deck:[],tg:[],tShow:0,phase:'',bet:0,raises:0,turn:0,
  P:players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,chips:TB_START,cards:[],inh:false,fold:true,allin:false,stop:true,sb:0,put:0,acted:false,last:'',out:0,won:0,exact:0,folds:0,rz:0,ac:0,fr:0,ff:0,up:false,k:tbMood(p.type||'calc',R)}))}}
const tbLive=S=>S.P.filter(p=>p.inh&&!p.fold);
const tbPot=S=>S.carry+S.P.reduce((a,p)=>a+p.put,0);
const tbOver=S=>S.hand>=TB_HANDS||S.P.filter(p=>p.chips>0).length<2;
function tbNext(S,i,f){const n=S.P.length;for(let k=1;k<=n;k++){const j=((i+k)%n+n)%n;if(f(S.P[j]))return j}return -1}
function tbPay(p,x){x=Math.max(0,Math.min(x,p.chips));p.chips-=x;p.sb+=x;p.put+=x;if(!p.chips)p.allin=true;return x}
function tbRound(S,ph){S.phase=ph;S.bet=0;S.raises=0;S.turn=S.btn;for(const p of S.P){p.sb=0;p.acted=false;p.up=false;if(!p.fold&&!p.allin)p.last=''}}
// R=섞기 무작위. null=카드를 모르는 기기(온라인 친구): 덱·목표가 비어 카드가 undefined → play()가 심판 값으로 채운다
function tbStart(S,R=S.R){
  const d=[];for(let v=1;v<=8;v++)for(let i=0;i<4;i++)d.push(v);
  S.deck=R?shuffle(d,R):[];S.tg=R?shuffle(TB_TG.slice(),R).slice(0,2):[];S.tShow=1;
  for(const p of S.P){p.inh=p.chips>0;p.fold=!p.inh;p.allin=false;p.stop=!p.inh;p.put=0;p.last='';p.cards=p.inh?[S.deck.pop(),S.deck.pop()]:[]}
  S.btn=tbNext(S,S.btn,p=>p.inh);
  for(const p of S.P)if(p.inh)tbPay(p,TB_ANTE);
  tbRound(S,'bet1');
}
function tbOpts(S,p){const toCall=Math.min(S.bet-p.sb,p.chips),up=Math.min(TB_UP,p.chips-toCall);
  return{toCall,up,canRaise:S.raises<TB_CAP&&up>=1&&S.P.some(q=>q!==p&&q.inh&&!q.fold&&!q.allin)}}
const tbNeeds=(S,p)=>p.inh&&!p.fold&&!p.allin&&(!p.acted||p.sb<S.bet);
// 다음에 베팅할 자리(없으면 -1: 이번 베팅 끝)
function tbActor(S){
  if(tbLive(S).length<2)return -1;
  const act=tbLive(S).filter(p=>!p.allin);
  if(!act.length||act.length===1&&act[0].sb>=S.bet)return -1;
  return tbNext(S,S.turn,p=>tbNeeds(S,p));
}
// a: 'f' 포기, 'c' 따라가기/그대로, 'r' 올리기(k칩 1~3). 못 하는 건 따라가기로 바꾼다
function tbAct(S,p,a,k){
  const o=tbOpts(S,p);let label;
  if(o.toCall>0)p.fr++;
  if(a==='r'&&!o.canRaise)a='c';
  if(a!=='r'&&a!=='f')a='c';
  if(a==='f'&&o.toCall<=0)a='c';
  if(a==='f'){p.fold=true;p.folds++;p.ff++;label='포기'}
  else if(a==='c'){tbPay(p,o.toCall);label=o.toCall?(p.allin?'전부':'따라감'):'그대로'}
  else{k=Math.max(1,Math.min(o.up,Math.floor(+k)||1));tbPay(p,o.toCall+k);S.bet=p.sb;S.raises++;label=p.allin?'전부':'+'+k;for(const q of S.P)if(q!==p)q.acted=false}
  p.acted=true;p.last=label;p.ac++;if(a==='r'){p.rz++;p.up=true}S.turn=S.P.indexOf(p);
  return{a,k,label};
}
// '한 장 더' 차례: 포기 안 한 사람 중 아직 그만하지 않은 다음 사람(없으면 -1)
function tbDrawer(S){if(tbLive(S).length<2)return -1;return tbNext(S,S.turn,p=>p.inh&&!p.fold&&!p.stop)}
function tbStartDraw(S){S.phase='draw';S.turn=S.btn;for(const p of tbLive(S)){p.stop=false;if(!p.allin)p.last=''}}
function tbDraw(S,p,hit){
  if(hit&&!p.stop&&p.cards.length<2+TB_MORE){p.cards.push(S.deck.pop());p.last='한 장 더'}else{p.stop=true;p.last='그만'}
  if(p.cards.length>=2+TB_MORE)p.stop=true;
  S.turn=S.P.indexOf(p);
}
function tbReveal(S){S.tShow=2;tbRound(S,'bet2')}
// 판정: 목표를 넘으면 짐. 안 넘은 사람 중 목표에 가까운(합이 큰) 쪽 → 카드 수가 적은 쪽 → 나눔
const tbBetter=(a,b)=>a.s!==b.s?a.s>b.s:a.n<b.n;
// ── 화면 안내용(12-20, 규칙·판정은 그대로) ──
// 올리기가 막힌 까닭(올릴 수 있으면 '')
const tbNoUp=(S,p)=>{const o=tbOpts(S,p);return o.canRaise?'':S.raises>=TB_CAP?'이번 베팅은 이미 한 번 올려서 더 못 올려요':o.up<1?'칩이 모자라 올릴 수 없어요':'남은 사람이 모두 칩을 다 걸어 올릴 수 없어요'};
// 판 시작(tbStart 직후)에 불러, 남은 판(이번 판 포함)을 다 크게 이겨도 1등 칩에 못 닿으면 true.
// 한 사람이 한 판에 내는 칩 ≤ 판돈1+올리기3×2 → 내가 얻는 칩 ≤ 남이 낸 칩+이월, 1등이 잃는 칩 ≤ 1등이 낸 칩. 같아지면 동점 추첨이라 '못 닿음'이 아님
function tbFar(S,p){const a=S.P.filter(q=>q.inh),c=q=>q.chips+q.put,o=a.filter(q=>q!==p);if(!p.inh||!o.length)return false;
  return Math.max(...o.map(c))-c(p)>(TB_ANTE+2*TB_UP)*a.length*(TB_HANDS-S.hand)+S.carry}
// 이 몫(ids)을 '합이 같아 카드 수로' 가져갔는지: 같은 합에 카드가 더 많은 사람이 있었음
const tbByCount=(res,ids)=>{const h=res.hands[ids[0]];return!!(res.show&&h)&&Object.entries(res.hands).some(([id,x])=>!ids.includes(id)&&!x.bust&&x.s===h.s&&x.n>h.n)};
// 정산: 낸 칩 높이별로 판돈을 나눠(모자라 전부 낸 사람은 낸 만큼만 겨룸) 그 높이까지 낸 사람 중 이긴 사람이 가져간다. 그 높이 사람이 모두 넘으면 다음 판으로
function tbSettle(S){
  const live=tbLive(S),res={pots:[],show:live.length>1,T:tbT(S),hands:{},carry:0,lost:0};
  const give=(amt,ws)=>{if(!amt)return;const each=Math.floor(amt/ws.length);let rem=amt-each*ws.length;
    for(const w of ws)w.chips+=each+(rem-->0?1:0);
    const ids=ws.map(w=>w.id),last=res.pots[res.pots.length-1];
    if(last&&last.ids.join()===ids.join())last.amt+=amt;else res.pots.push({amt,ids})};
  if(!res.show)give(tbPot(S),live);
  else{
    for(const p of live){const s=tbSum(p.cards);res.hands[p.id]={s,n:p.cards.length,bust:s>res.T};if(s===res.T)p.exact++;
      S.shown.push({id:p.id,cards:p.cards.slice(),t1:S.tg[0]})} // 공개된 손(누구나 본 기록)
    const lv=[...new Set(S.P.filter(p=>p.put>0).map(p=>p.put))].sort((a,b)=>a-b);let prev=0,first=true;
    for(const L of lv){
      let amt=S.P.reduce((a,p)=>a+Math.max(0,Math.min(p.put,L)-prev),0);if(first){amt+=S.carry;first=false}prev=L;
      let el=live.filter(p=>p.put>=L);if(!el.length)el=live;
      const ok=el.filter(p=>!res.hands[p.id].bust);
      if(!ok.length){res.carry+=amt;continue}
      const h=id=>res.hands[id],best=ok.reduce((a,b)=>tbBetter(h(b.id),h(a.id))?b:a);
      give(amt,ok.filter(p=>!tbBetter(h(best.id),h(p.id))));
    }
  }
  for(const id of new Set(res.pots.flatMap(x=>x.ids)))S.P.find(p=>p.id===id).won++;
  S.carry=res.carry;S.hand++;
  for(const p of S.P)if(p.inh&&!p.chips&&!p.out)p.out=S.hand;
  if(S.carry&&tbOver(S)){res.lost=S.carry;S.lost+=S.carry;S.carry=0} // 마지막 판에 모두 넘으면 판돈은 사라진다
  S.log.push({tg:S.tg.slice(),P:S.P.filter(p=>p.inh).map(p=>({id:p.id,c:p.cards.slice(),f:p.fold})),win:[...new Set(res.pots.flatMap(x=>x.ids))],lost:res.lost}); // 판 기록용
  return res;
}
// ── 봇: 그 자리에서 보이는 것만 쓴다(남의 숨긴 카드는 남은 카드에서 무작위로 어림) ──
// 내가 모르는 카드 묶음: 32장 − 내 카드 − 남의 공개 카드
function tbPool(S,p){const n=new Array(9).fill(4);for(const c of p.cards)n[c]--;for(const q of S.P)if(q!==p)for(const c of q.cards.slice(1))n[c]--;
  const o=[];for(let v=1;v<=8;v++)for(let i=0;i<n[v];i++)o.push(v);return o}
// 한 장 더 받는 버릇(어림용, 봇들이 실제로 받는 모습에 맞춤): 첫 목표 카드 + 2 아래면 받는다. tilt만큼 더 대담(+)·조심(−)
const tbWant=(s,n,t1,tilt=0)=>n<2+TB_MORE&&s<t1+2+tilt;
// 끝까지 한 번 굴려 p가 받을 몫(0~1). first='h'|'s'면 p의 이번 한 수를 정해 두고, 그 뒤는 버릇대로
function tbRoll(S,p,R,pool,first,tilt,see){
  let k=0;const take=()=>{const j=k+Math.floor(R()*(pool.length-k)),t=pool[j];pool[j]=pool[k];pool[k]=t;return pool[k++]};
  const t1=S.tg[0],live=tbLive(S),H=live.map(q=>q===p?{q,c:q.cards.slice()}:{q,c:[see&&see[q.id]!=null?see[q.id]:take(),...q.cards.slice(1)]});
  let t2;if(S.tShow>1)t2=S.tg[1];else{const r=TB_TG.filter(x=>x!==t1);t2=r[Math.floor(R()*r.length)]}
  if(S.phase!=='bet2')for(const h of H){if(h.q.stop&&S.phase==='draw')continue;
    const mine=h.q===p;let go=mine&&first?first==='h':tbWant(tbSum(h.c),h.c.length,t1,mine?tilt:0);
    while(go&&h.c.length<2+TB_MORE){h.c.push(take());go=tbWant(tbSum(h.c),h.c.length,t1,mine?tilt:0)}}
  const T=t1+t2,sc=H.map(h=>({q:h.q,s:tbSum(h.c),n:h.c.length})).filter(x=>x.s<=T);
  if(!sc.find(x=>x.q===p))return 0;
  const best=sc.reduce((a,b)=>tbBetter(b,a)?b:a),w=sc.filter(x=>!tbBetter(best,x));
  return w.some(x=>x.q===p)?1/w.length:0;
}
function tbEq(S,p,n,first,tilt=0){const pool=tbPool(S,p);let w=0;for(let i=0;i<n;i++)w+=tbRoll(S,p,S.R,pool,first,tilt);return w/n}
// 한 장 더 / 그만: 둘 다 굴려 보고 나은 쪽. 성격만큼 기운다(욕심 +, 겁쟁이 −)
function tbBotDraw(S,p){
  const T=p.k||TB_K.calc,s=tbSum(p.cards),t1=S.tg[0];
  const lo=t1+Math.min(...TB_TG.filter(x=>x!==t1)),hi=t1+Math.max(...TB_TG.filter(x=>x!==t1));
  if(s+8<=lo)return true;                   // 무엇을 받아도 가장 작은 목표를 못 넘으면 받는다
  if(s>=hi)return false;                    // 가장 큰 목표에 닿았으면 그만
  const h=tbEq(S,p,TB_MC,'h'),st=tbEq(S,p,TB_MC,'s');
  return h+T.d+(p.type==='bluff'?(S.R()-.5)*.1:0)>st;
}
// 올리는 버릇(공개된 베팅 기록): 처음엔 .25로 본다
const tbAgg=q=>(q.rz+.5)/(q.ac+2);
// 남이 올렸을 때 포기한 비율(공개): 처음엔 1/3로 본다
const tbFoldR=q=>(q.ff+1)/(q.fr+3);
const TB_READ={calc:.75,fox:.75,safe:.7,coward:.65,loyal:.85,greedy:.95,bluff:.95};
// 베팅: 이길 몫 e × 남은 인원이 성격 문턱을 넘으면 올리고, 가끔 허세. 아니면 판돈 비율로 따라가기/포기.
// 이번 베팅에 올린 사람이 올리기가 드문 사람이면 센 손으로 보고(몫을 낮춤), 늘 올리는 사람이면 믿지 않고 더 따라간다
function tbBot(S,p){
  const T=p.k||TB_K.calc,o=tbOpts(S,p),R=S.R,n=tbLive(S).length,ups=tbLive(S).filter(q=>q!==p&&q.up);
  let e=tbEq(S,p,TB_MC,null,T.d*10),c=T.c;
  for(const q of ups){const g=tbAgg(q);if(g<.3)e*=TB_READ[p.type]||.8;else if(g>.5&&q.ac>=3)c=Math.min(c,0)-.15}
  const rs=e*n,size=x=>Math.max(1,Math.min(o.up,x+(R()<.3?-1:0)));
  if(o.canRaise){
    if(p.type==='fox'&&S.phase==='bet1'&&rs>1.5&&R()<.5)return{a:'c'}; // 여우는 센 손을 숨겼다가 마지막에 올린다
    if(rs>2*T.r)return{a:'r',k:size(T.up+(rs>2.6?1:0))};
    if(R()<T.bl)return{a:'r',k:size(T.up),bl:rs<1};
  }
  if(o.toCall<=0)return{a:'c'};
  return{a:e>=o.toCall/(tbPot(S)+o.toCall)+c?'c':'f'};
}
// 한 판 끝까지(시험·봇끼리 판). bet(S,p)→{a,k}, draw(S,p)→true(한 장 더)
function tbHand(S,bet=tbBot,draw=tbBotDraw){
  tbStart(S);let i;
  const betting=()=>{while((i=tbActor(S))>=0){const p=S.P[i],d=bet(S,p);tbAct(S,p,d.a,d.k)}};
  betting();
  if(tbLive(S).length>1){tbStartDraw(S);while((i=tbDrawer(S))>=0){const p=S.P[i];tbDraw(S,p,draw(S,p))}}
  tbReveal(S);
  if(tbLive(S).length>1)betting();
  return tbSettle(S);
}
function tbOrder(S){return shuffle(S.P.slice(),S.R).sort((a,b)=>b.chips-a.chips||(b.out||99)-(a.out||99)).map(p=>p.id)}
function tbSim(R,players){const S=tbNew(R,players);while(!tbOver(S))tbHand(S);return S}
// 판 기록: 판마다 목표와 모두의 카드([ ]=숨긴 첫 카드. 포기한 사람 것은 판 도중 끝까지 안 보였다). N(id)=보일 이름
function tbReview(S,N){
  const o=['[ ]=숨긴 첫 카드 · 포기한 사람 카드는 판 도중 안 보였음'];
  S.log.forEach((h,k)=>{const T=h.tg[0]+h.tg[1];
    o.push(`${k+1}판 목표 ${h.tg[0]}+${h.tg[1]}=${T} → ${h.win.length?h.win.map(N).join(', ')+' 가져감':h.lost?'모두 넘음, 판돈 사라짐':'모두 넘음, 이월'}`);
    // 온라인 친구 기기는 안 열린 남의 숨긴 카드를 모름(?)
    for(let i=0;i<h.P.length;i+=2)o.push('  '+h.P.slice(i,i+2).map(p=>{const u=p.c[0]==null,s=tbSum(p.c);return`${N(p.id)} [${u?'?':p.c[0]}]${p.c.slice(1).join(' ')}=${u?'?':s}${p.f?' 포기':!u&&s>T?' 넘음':''}`}).join(' · '))});
  return o;
}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const tbTie=(S,o)=>{const c=(a,b)=>b.chips-a.chips||(b.out||99)-(a.out||99),P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
const EXPORT={tbTie,tbReview,TB_HANDS,TB_START,TB_ANTE,TB_UP,TB_CAP,TB_MORE,TB_TG,TB_K,tbSum,tbT,tbNew,tbLive,tbPot,tbOver,tbStart,tbOpts,tbActor,tbAct,tbDrawer,tbStartDraw,tbDraw,tbReveal,tbBetter,tbNoUp,tbFar,tbByCount,tbSettle,tbPool,tbAgg,tbFoldR,tbWant,tbRoll,tbEq,tbBotDraw,tbBot,tbHand,tbOrder,tbSim};
// CORE END

const LINES={
  r:{greedy:'더 올린다. 따라와 봐.',safe:'이번엔 자신 있어요.',calc:'숫자가 맞습니다. 올립니다.',bluff:'올린다! 겁나지?',loyal:'정직하게 올릴게요.',fox:'조금만 얹어 볼까.',coward:'저, 올려도 되죠…?'},
  c:{greedy:'받아 주지.',safe:'따라갈게요.',calc:'따라갑니다.',bluff:'그 정도야 뭐.',loyal:'끝까지 함께 가요.',fox:'구경 좀 할게.',coward:'따, 따라갈게요…'},
  f:{greedy:'이번 판은 넘긴다.',safe:'여기서 접을게요.',calc:'기댓값이 모자랍니다.',bluff:'재미없어서 빠진다.',loyal:'이번엔 물러날게요.',fox:'다음 판에 보자.',coward:'무서워서 빠질게요…'},
  h:{greedy:'한 장 더!',safe:'조심히 한 장만.',calc:'한 장 더 받습니다.',bluff:'더 줘, 더!',loyal:'한 장만 더요.',fox:'하나 더 볼까.',coward:'으, 한 장만…'},
  s:{greedy:'이걸로 충분해.',safe:'여기서 그만할게요.',calc:'그만. 여기가 맞습니다.',bluff:'그만. 다 보이지?',loyal:'여기까지예요.',fox:'난 여기서 멈출래.',coward:'더는 무서워요…'},
  w:{greedy:'역시 다 내 거야!',safe:'딱 좋게 멈췄네요.',calc:'계산대로입니다.',bluff:'하하, 숨긴 게 뭐였게?',loyal:'정직하게 이겼어요.',fox:'고마워, 잘 먹을게.',coward:'이, 이겼어요?'},
};
// 숫자 카드: 판 위 작은 패(무늬 없음). hid=내 숨긴 카드(나만 보임), back=엎은 카드
const NUM=(v,o={})=>`<span class="targetbet-n${o.sm?' targetbet-sm':''}${o.hid?' targetbet-hid':''}${o.nw?' targetbet-nw':''}" role="img" aria-label="${o.hid?'숨긴 카드 ':''}${v}">${v}</span>`;
const BACK=sm=>`<span class="targetbet-n targetbet-bk${sm?' targetbet-sm':''}" role="img" aria-label="엎은 카드"></span>`;
const TG=(v,nw)=>v==null?`<span class="targetbet-tg targetbet-tq" role="img" aria-label="아직 안 열린 목표 카드">?</span>`:`<span class="targetbet-tg${nw?' targetbet-nw':''}" role="img" aria-label="목표 카드 ${v}"><i>목표</i>${v}</span>`;

LS.register({
  id:'targetbet',title:'목표 숫자 베팅',cat:'cliff',players:4,range:[2,4],
  sim(R,players){const S=tbSim(R,players),score={};for(const p of S.P)score[p.id]=p.chips;const o=tbOrder(S);return{order:o,tie:tbTie(S,o),score}},
  desc:'목표 카드 두 장의 합을 넘지 않고 가장 가깝게. 두 번째 목표는 늦게 열려요.',
  goal:'카드 합을 목표에 가장 가깝게, 넘으면 꽝',
  core:['목표 = 목표 카드 두 장의 합. 두 번째 카드는 늦게 열려요.','내 카드 2장 중 1장만 숨기고, 원하면 한 장씩 더 받아요(공개).','두 번 베팅. 목표를 넘으면 지고, 가장 가까운 사람이 판돈을 가져요.'],
  ref:`<h4>카드 구성</h4><table><tr><td>숫자 카드</td><td>1~8 네 장씩, 32장(판마다 새로 섞음)</td></tr><tr><td>목표 카드</td><td>${TB_TG[0]}~${TB_TG[TB_TG.length-1]} 한 장씩 ${TB_TG.length}장 중 2장 → 목표 ${TB_TG[0]+TB_TG[1]}~${TB_TG[TB_TG.length-2]+TB_TG[TB_TG.length-1]}</td></tr></table>
<h4>판정</h4><ul><li>카드 합이 목표를 넘으면 져요.</li><li>안 넘은 사람 중 가장 가까운 사람 → 같으면 카드가 적은 쪽 → 그래도 같으면 나눠요.</li><li>모두 넘으면 판돈은 다음 판으로(마지막 판이면 사라져요).</li><li>올리기는 ${TB_UP}칩까지, 베팅마다 한 사람만 한 번. 한 장 더는 ${TB_MORE}장까지예요.</li></ul>`,
  rules:`<ol><li>숫자 카드 1~8이 네 장씩 있어요. 모두 칩 ${TB_START}개로 시작하고, 판마다 판돈 1개를 먼저 내요.</li>
<li>목표 카드(3~9) 두 장 중 <b>한 장만</b> 먼저 열려요. 각자 카드 2장을 받아 1장은 공개, 1장은 숨겨요.</li>
<li>첫 베팅: <b>포기</b> · <b>따라가기</b> · <b>올리기</b>(1~3칩). 올리기는 베팅마다 <b>한 사람만 한 번</b>이에요.</li>
<li>남은 사람이 차례로 <b>한 장 더</b>(공개) 또는 <b>그만</b>. 한 사람 ${TB_MORE}장까지, 모두 그만하면 <b>두 번째 목표 카드</b>가 열리고 마지막 베팅.</li>
<li>카드 합이 목표를 넘으면 져요. 안 넘은 사람 중 <b>가장 가까운 사람</b>이 판돈을 가져요. 같으면 카드가 적은 쪽, 그래도 같으면 나눠요.</li>
<li>모두 넘으면 판돈은 <b>다음 판으로</b> 넘어가요(마지막 판이면 사라져요). 칩이 모자라면 가진 만큼만 내고, 낸 만큼의 판돈만 겨뤄요.</li>
<li>${TB_HANDS}판 뒤 <b>칩이 많은 순</b>. 칩이 0개가 되면 빠져요.</li></ol>`,
  intro:{kick:'CLIFF 12',slides:[
    {art:`<div class="tcard"><div class="kick">CLIFF 12</div><div class="tt serif">목표 숫자 베팅</div><div class="ts">CLIFF MATCH · 2~4인</div><div class="ln2"></div></div>`,line:'벼랑 끝 게임을 소개하겠습니다.'},
    {art:`<div class="targetbet-deck">${[1,2,3,4,5,6,7,8].map((v,i)=>`<span style="animation-delay:${i*60}ms">${NUM(v)}</span>`).join('')}</div>`,
     line:'숫자 카드는 1부터 8까지, 네 장씩입니다.',memo:`모두 칩 ${TB_START}개로 시작하고, 판마다 판돈 1개를 먼저 냅니다.`},
    {art:`<div class="targetbet-eq">${TG(6)}<b>+</b>${TG(null)}<b>=</b><span class="targetbet-eqv">?</span></div>`,
     line:'목표는 목표 카드 두 장의 합입니다. 처음엔 한 장만 열립니다.',memo:'목표 카드는 3부터 9까지입니다. 두 번째 카드는 한참 뒤에 열립니다.'},
    {art:`<div class="targetbet-ix"><div class="targetbet-cs">${NUM(5,{hid:1})}${NUM(3)}</div><div class="targetbet-lb">내 카드 · 왼쪽은 나만 봅니다</div><div class="targetbet-cs">${BACK()}${NUM(3)}${NUM(2)}</div><div class="targetbet-lb">남에게 보이는 모습</div></div>`,
     line:'각자 두 장을 받아 한 장은 공개하고, 한 장은 숨깁니다.',memo:'더 받는 카드는 모두에게 보입니다. 한 사람 세 장까지입니다.'},
    {art:`<div class="tlw"><div class="tl targetbet-flow"><span>베팅</span>›<span>한 장 더</span>›<span>목표 공개</span>›<span>베팅</span></div><div class="tlb">포기 · 따라가기 · 올리기(1~3칩)</div></div>`,
     line:'베팅하고, 한 장 더 받을지 정한 뒤, 두 번째 목표 카드가 열립니다.',memo:'두 번째 목표가 열리면 한 번 더 베팅합니다.'},
    {art:`<div class="targetbet-eq targetbet-big">${TG(4)}<b>+</b>${TG(9)}</div>`,line:'그럼, 게임을 시작하겠습니다.',memo:'같으면 카드가 적은 쪽이 이깁니다. 모두 넘으면 판돈은 다음 판으로 넘어갑니다.'},
  ]},
  css:`.targetbet-n{display:inline-grid;place-items:center;flex:none;width:38px;height:52px;border-radius:7px;background:linear-gradient(180deg,#1d2230,#11141c);border:1.5px solid rgba(236,210,154,.55);color:var(--gold2);font-weight:900;font-size:22px;line-height:1;box-shadow:0 2px 6px rgba(0,0,0,.5);position:relative}
.targetbet-nw{animation:fin .35s backwards}
.targetbet-sm{width:22px;height:30px;border-radius:5px;font-size:13px;border-width:1px}
.targetbet-bk{background:repeating-linear-gradient(-45deg,#1a2030 0 4px,#252c3e 4px 8px);border-color:rgba(236,210,154,.3)}
.targetbet-hid{border-style:dashed;color:#b9c6e6;background:linear-gradient(180deg,#1a1f2c,#0e1118)}
.targetbet-hid::after{content:'숨김';position:absolute;bottom:-7px;left:50%;transform:translateX(-50%);font-size:11px;font-weight:800;line-height:13px;padding:0 3px;border-radius:4px;background:#2a3246;color:#b9c6e6}
.targetbet-cs{display:flex;justify-content:center;gap:3px;min-height:30px}
.targetbet-cs.targetbet-many .targetbet-n+.targetbet-n{margin-left:-9px}
.targetbet-ops{display:grid;gap:6px;margin-bottom:8px}
.targetbet-p{border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:6px 3px 4px;text-align:center;background:rgba(255,255,255,.02);position:relative;min-width:0;transition:border-color .2s,opacity .2s}
.targetbet-hd{display:flex;align-items:center;justify-content:center;gap:4px;font-size:11.5px;font-weight:700;white-space:nowrap;overflow:hidden;margin-bottom:3px}
.targetbet-hd span{min-width:0;overflow:hidden;text-overflow:ellipsis}
.targetbet-st{font-size:11px;color:var(--mu);margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.targetbet-st b{color:var(--gold2)}
.targetbet-turn{border-color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.22)}
.targetbet-fold{opacity:.42}
.targetbet-wn{border-color:var(--grn);box-shadow:0 0 0 2px rgba(91,191,138,.25)}
.targetbet-act{position:absolute;top:-8px;right:4px;font-size:11px;font-weight:900;border-radius:6px;padding:0 5px;line-height:16px;background:#5d5a53;color:#fff;white-space:nowrap}
.targetbet-act.targetbet-upb{background:var(--gold);color:#1a140a}.targetbet-act.targetbet-okb{background:var(--grn);color:#1a140a}.targetbet-act.targetbet-ngb{background:var(--red)}
.targetbet-tb{display:flex;align-items:center;gap:10px;border:1px solid var(--line);border-radius:14px;padding:7px 10px;background:radial-gradient(ellipse at 30% 30%,#1c2130,#0f1117 75%)}
.targetbet-eq{display:flex;align-items:center;gap:5px}
.targetbet-eq b{color:var(--mu);font-size:16px}
.targetbet-tg{display:inline-grid;place-items:center;flex:none;width:40px;height:54px;border-radius:7px;background:linear-gradient(160deg,#f4dfa8,#c99a4c);color:#1b1407;font-weight:900;font-size:24px;line-height:1;box-shadow:0 0 14px -4px rgba(236,210,154,.7);position:relative;padding-top:8px}
.targetbet-tg i{position:absolute;top:3px;left:0;right:0;text-align:center;font-style:normal;font-size:11px;letter-spacing:.05em;opacity:.7}
.targetbet-tq{background:repeating-linear-gradient(45deg,#3a2f18 0 4px,#4a3b1d 4px 8px);color:var(--gold2);border:1px dashed rgba(236,210,154,.6);padding-top:0}
.targetbet-eqv{min-width:40px;text-align:center;font-size:30px;font-weight:900;color:var(--gold2)}
.targetbet-pot{flex:1;text-align:right;font-size:12px;color:var(--mu);line-height:1.4}
.targetbet-pot b{display:block;font-size:22px;color:var(--gold2)}
.targetbet-rng{display:flex;align-items:center;gap:4px;margin:6px 0 0;font-size:11px;color:var(--mu)}
.targetbet-rng>span:first-child{flex:none;margin-right:2px}
.targetbet-rng i{flex:1;min-width:0;font-style:normal;text-align:center;border:1px solid rgba(255,255,255,.1);border-radius:6px;line-height:22px;font-weight:800;font-size:12px;color:var(--tx)}
.targetbet-rng i.targetbet-over{color:var(--red);border-color:rgba(224,87,77,.35);text-decoration:line-through}
.targetbet-rng i.targetbet-hit{color:#1a140a;background:var(--gold2);border-color:var(--gold2)}
.targetbet-rng i.targetbet-gone{opacity:.25}
.targetbet-me{display:flex;align-items:center;gap:8px;margin:8px 0;padding:8px 8px 10px;text-align:left;border-color:rgba(236,210,154,.35)}
.targetbet-me .targetbet-cs{justify-content:flex-start;flex:1;min-width:0;min-height:52px}
.targetbet-me .targetbet-cs.targetbet-many .targetbet-n+.targetbet-n{margin-left:-6px}
.targetbet-mi{flex:none;width:92px;text-align:right}
.targetbet-mi .targetbet-hd{justify-content:flex-end;font-size:12.5px}
.targetbet-sum{font-size:24px;font-weight:900;color:var(--gold2);line-height:1.1}
.targetbet-sum small{font-size:11px;color:var(--mu);font-weight:700;margin-right:3px}
.targetbet-me .targetbet-st{font-size:12px}
.targetbet-tip{font-size:11.5px;color:var(--mu);text-align:center;margin-top:6px;min-height:1em}
.targetbet-ups{display:flex;align-items:center;justify-content:center;gap:6px;margin-top:6px}
.targetbet-ups span{font-size:12px;color:var(--mu);margin-right:2px}
.targetbet-ups button{min-width:48px;min-height:40px;border:1px solid var(--line);background:transparent;border-radius:999px;font-size:14px;font-weight:800;color:var(--gold2)}
.targetbet-ups button[aria-pressed="true"]{background:var(--gold2);color:#1a140a;border-color:var(--gold2)}
.targetbet-ups button:disabled{opacity:.3}
.targetbet-deck{display:grid;grid-template-columns:repeat(4,auto);gap:8px}.targetbet-deck span{animation:fin .4s backwards}
.targetbet-ix{display:grid;gap:8px;justify-items:center}
.targetbet-lb{font-size:12px;color:var(--mu);margin-bottom:6px}
.targetbet-flow span{padding:6px 8px;font-size:13px}
.targetbet-res{display:flex;gap:14px}
.targetbet-res>div{display:flex;flex-wrap:wrap;justify-content:center;gap:3px;width:120px}
.targetbet-res em{flex-basis:100%;text-align:center;font-style:normal;font-weight:900;font-size:13px;margin-top:4px}
.targetbet-ok em{color:var(--grn)}.targetbet-ng em{color:var(--red)}.targetbet-ng .targetbet-n{opacity:.55}
.targetbet-big .targetbet-tg{width:62px;height:84px;font-size:38px;padding-top:12px}.targetbet-big .targetbet-tg i{font-size:12px;top:6px}
@media (max-height:740px){.targetbet-ops{margin-bottom:6px}.targetbet-me{margin:6px 0;padding:6px 8px 9px}.targetbet-tb{padding:5px 10px}.targetbet-tg{width:36px;height:48px;font-size:21px}.targetbet-n{width:34px;height:47px;font-size:20px}.targetbet-me .targetbet-cs{min-height:47px}.targetbet-sm{width:22px;height:30px;font-size:13px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    const S=tbNew(ctx.R,ctx.players),me=S.P.find(p=>p.me),info=id=>ctx.players.find(p=>p.id===id);
    const others=S.P.filter(p=>!p.me),NM=id=>{const n=info(id).name;return id==='me'&&n==='나'?'당신':n};
    // 참고표 창: 봇과 같은 tbPool(32장 − 내 카드 − 남의 공개 카드)로 숫자별 남은 장수, 목표 카드는 열린 것만
    ctx.live(()=>{const c=Array(9).fill(0);for(const v of tbPool(S,me))c[v]++;
      const t=S.tg[0]==null?'':S.tShow>1&&S.tg[1]!=null?`목표 ${S.tg[0]} + ${S.tg[1]} = <b>${tbT(S)}</b>`:`첫 목표 ${S.tg[0]}. 둘째 장은 ${TB_TG.filter(v=>v!==S.tg[0]).join('·')} 중 하나예요.`;
      return`<h4>아직 안 보인 숫자 카드</h4><table><tr><th>숫자</th><th>남음</th><th>숫자</th><th>남음</th></tr>${[1,2,3,4].map(v=>`<tr><td>${v}</td><td>${c[v]}장</td><td>${v+4}</td><td>${c[v+4]}장</td></tr>`).join('')}</table>
        <p class="mu">32장에서 내 카드와 남의 공개 카드를 뺐어요. 남의 숨긴 카드도 여기 들어 있어요.</p>${t?`<p>${t}</p>`:''}`});
    ctx.body.innerHTML=`<div class="targetbet-ops" style="grid-template-columns:repeat(${others.length},minmax(0,1fr))"></div><div class="targetbet-tb"><div class="targetbet-eq"></div><div class="targetbet-pot"></div></div><div class="targetbet-rng"></div><div class="targetbet-p targetbet-me"></div>`;
    ctx.body.appendChild(ctx.talk);
    const tip=document.createElement('div');tip.className='targetbet-tip';ctx.body.appendChild(tip);
    const upBox=document.createElement('div');ctx.body.appendChild(upBox);
    const q=s=>ctx.body.querySelector(s),ops=q('.targetbet-ops'),eq=q('.targetbet-eq'),pot=q('.targetbet-pot'),rgEl=q('.targetbet-rng'),mb=q('.targetbet-me');
    let show=null,wins=[],turn=null,fast=false,far=false;
    const seen=new Set(),nw=k=>!seen.has(k)&&!!seen.add(k); // 새로 받은 카드만 움직인다
    const W=ms=>fast?null:ctx.wait(ms);
    // 말 한 줄은 0.9초 + 글자당 0.04초 읽을 시간, 봇은 0.7~2초 고민(내가 빠진 뒤엔 짧게)
    let read=0;const say=(id,t)=>{ctx.say(id,t);read=900+40*t.length};
    const think=(span=1300,id)=>{if(fast)return null;const w=Math.max(read,700+Math.floor(ctx.R()*span));read=0;return id?ctx.think(id,w):ctx.wait(w)};
    const line=(id,t)=>{if(fast)return null;say(id,t);return think(0)};
    const isUp=l=>/^\+|전부/.test(l);
    const act=p=>{if(show&&show.hands[p.id]){const h=show.hands[p.id];return`<span class="targetbet-act ${h.bust?'targetbet-ngb':wins.includes(p.id)?'targetbet-okb':''}">${h.bust?'넘음':h.s}</span>`}
      if(!p.last)return'';return`<span class="targetbet-act${isUp(p.last)?' targetbet-upb':''}">${p.last}</span>`};
    const cls=p=>'targetbet-p'+(p.me?' targetbet-me':'')+(turn===p?' targetbet-turn':'')+(p.inh&&p.fold?' targetbet-fold':'')+(wins.includes(p.id)?' targetbet-wn':'');
    const vis=p=>tbSum(p.cards.slice(1));
    const draw=()=>{
      ops.innerHTML=others.map(p=>{const qn=info(p.id),open=show&&show.show&&!p.fold;
        const cs=!p.inh?`<span class="targetbet-st">${p.out?'칩 없음':''}</span>`:p.cards.map((c,i)=>i===0&&!open?BACK(1):NUM(c,{sm:1,nw:nw(p.id+i)&&i>0})).join('');
        const sm=!p.inh?'':open?`합 <b>${tbSum(p.cards)}</b>`:`보임 <b>${vis(p)}</b>+?`;
        return`<div class="${cls(p)}">${act(p)}<div class="targetbet-hd">${mono(qn,1)}<span>${esc(qn.name)}</span></div><div class="targetbet-cs${p.cards.length>=4?' targetbet-many':''}">${cs}</div><div class="targetbet-st">${sm}${sm?' · ':''}${ctx.ico('chip',null,'칩')} <b>${p.chips}</b></div></div>`}).join('');
      const t1=S.tg[0],t2=S.tShow>1?S.tg[1]:null;
      eq.innerHTML=S.tg.length?`${TG(t1,nw('T1'))}<b>+</b>${TG(t2,t2!=null&&nw('T2'))}<b>=</b><span class="targetbet-eqv">${t2!=null?t1+t2:'?'}</span>`:`${TG(null)}<b>+</b>${TG(null)}`;
      pot.innerHTML=`판돈<b>${tbPot(S)}</b>${S.carry?`이월 ${S.carry} 포함`:''}`;
      if(S.tg.length){const ms=tbSum(me.cards),vals=TB_TG.filter(x=>x!==t1).map(x=>t1+x);
        rgEl.innerHTML=`<span>목표 후보</span>`+vals.map(v=>`<i class="${t2!=null?(v===t1+t2?'targetbet-hit':'targetbet-gone'):me.inh&&ms>v?'targetbet-over':''}">${v}</i>`).join('')}
      else rgEl.innerHTML='';
      const ms=tbSum(me.cards);
      mb.className=cls(me);
      mb.innerHTML=`${act(me)}<div class="targetbet-cs${me.cards.length>=4?' targetbet-many':''}">${me.cards.length?me.cards.map((c,i)=>NUM(c,{hid:i===0,nw:nw('m'+i)})).join(''):BACK()+BACK()}</div><div class="targetbet-mi"><div class="targetbet-hd">${mono(info('me'),1)}<span>${esc(info('me').name)}</span></div><div class="targetbet-sum">${me.inh?`<small>내 합</small>${ms}`:'<small>칩 없음</small>'}</div><div class="targetbet-st">${ctx.ico('chip',null,'칩')} <b>${me.chips}</b>${me.put?` · 낸 칩 ${me.put}`:''}</div></div>`;
    };
    const clearIn=()=>{ctx.bar.innerHTML='';ctx.bar.onclick=null;upBox.innerHTML='';upBox.onclick=null;ctx.hint('');tip.textContent=''};
    // 내 베팅: 올릴 칩(1~3)을 고르고 단추로
    const myBet=()=>{const o=tbOpts(S,me);let k=Math.min(2,Math.max(1,o.up));
      return ctx.input(res=>{
        const paint=()=>{
          upBox.innerHTML=o.canRaise?`<div class="targetbet-ups"><span>올릴 칩</span>${[1,2,3].map(x=>`<button aria-pressed="${x===k}" data-u="${x}"${x>o.up?' disabled':''}>+${x}</button>`).join('')}</div>`:'';
          ctx.bar.innerHTML=(o.toCall>0?`<button class="btn ghost" data-a="f">포기</button><button class="btn" data-a="c">${o.toCall>=me.chips?'전부':'따라가기'} ${o.toCall}</button>`:`<button class="btn ghost" data-a="c">그대로</button>`)+
            `<button class="btn" data-a="r"${o.canRaise?'':' disabled'}>올리기 +${k}</button>`};
        upBox.onclick=e=>{const t=e.target.closest('button');if(t&&!t.disabled){k=Math.max(1,Math.min(o.up,+t.dataset.u||1));paint()}};
        ctx.bar.onclick=e=>{const t=e.target.closest('button');if(t&&!t.disabled&&t.dataset.a)res({a:t.dataset.a,k})};
        paint();
        // 올리기가 막혔으면 그 까닭을 보여 준다(12-20 플레이: 남이 먼저 올려 못 올리는데 안내가 없었음)
        const no=tbNoUp(S,me);
        tip.textContent=no?(o.toCall>0?`따라가기 ${o.toCall}칩 · `:'')+no:o.toCall>0?`포기하면 낸 칩을 잃어요 · 따라가기 ${o.toCall}칩 · 올리기는 ${o.toCall}칩 + 올릴 칩`:'그대로는 칩 없이 넘기기 · 올리기는 올릴 칩만큼';
        ctx.hint(o.toCall>0?`${no?'포기·따라가기':'포기·따라가기·올리기'} 중 고르세요. 따라가기는 ${o.toCall}칩.`:no?'그대로 넘기세요.':'그대로 넘기거나 올리세요.');
      })};
    const myDraw=()=>ctx.input(res=>{
      ctx.bar.innerHTML=`<button class="btn ghost" data-h="0">그만</button><button class="btn" data-h="1">한 장 더</button>`;
      ctx.bar.onclick=e=>{const t=e.target.closest('button');if(t&&t.dataset.h)res(t.dataset.h==='1')};
      tip.textContent=`내 합 ${tbSum(me.cards)} · 받은 카드는 모두에게 보여요 (${2+TB_MORE-me.cards.length}장 더 가능) · 합이 같으면 카드 적은 쪽이 이겨요`;
      ctx.hint('한 장 더 받을지, 여기서 그만할지 고르세요.');
    });
    const betting=async()=>{let i;
      while((i=tbActor(S))>=0){
        const p=S.P[i],o=tbOpts(S,p);turn=p;draw();
        // 차례인 자리가 정함: 'f'·'c'·'r1'~'r3'(올릴 칩). 남이 보낸 값은 지금 할 수 있는 것인지 검사
        const v=await ctx.act(p.id,'a'+hk+'n'+(n++),async()=>{let d;
          if(p.me&&!ctx.auto){d=await myBet();clearIn()}
          else{await(p.me?W(150):think(me.fold||!me.inh?300:1300,p.id));d=tbBot(S,p)}
          return d.a==='r'?'r'+d.k:d.a},{ok:v=>v==='c'||v==='f'&&o.toCall>0||/^r[1-3]$/.test(v)&&o.canRaise&&+v[1]<=o.up});
        const r=tbAct(S,p,v[0],+v[1]||0);turn=null;draw();
        if(!p.me&&p.type!=='human'&&!fast&&(r.a==='r'||(r.a==='f'&&TK(1,hk,n)()<.5)||(r.a==='c'&&r.label==='따라감'&&TK(1,hk,n)()<.25)))say(p.id,LINES[r.a][p.type]||'…');
      }};
    // 온라인: 섞기는 방장 기기만(숨긴 무작위 ctx.hs). 숨긴 첫 카드는 그 사람에게만(see), 공개 카드·받은 카드·목표 카드는 열 때, 남은 숨긴 카드는 판 끝에 심판 값으로
    const nOk=v=>Number.isInteger(v)&&v>=1&&v<=8;let hk=0,n=0;
    draw();
    ctx.card({kick:'CLIFF 12',big:'목표 숫자 베팅',sm:`${TB_HANDS}판 · 칩 ${TB_START}개로 시작`});
    await ctx.wait(1900);
    while(!tbOver(S)){
      show=null;wins=[];turn=null;seen.clear();const cr=S.carry,k=hk=S.hand+1;n=0;tbStart(S,await ctx.hs('dl'+k));
      const ins=S.P.filter(p=>p.inh);
      for(const p of ins){const v=await ctx.act(null,'c'+k+'p'+S.P.indexOf(p),()=>p.cards[0],{hide:true,see:p.id,ok:nOk});if(v!=null)p.cards[0]=v}
      const u=await ctx.act(null,'u'+k,()=>[S.tg[0],...ins.map(p=>p.cards[1])],{ok:v=>Array.isArray(v)&&v.length===ins.length+1&&TB_TG.includes(v[0])&&v.slice(1).every(nOk)});
      S.tg[0]=u[0];ins.forEach((p,j)=>p.cards[1]=u[j+1]);
      ctx.pill(`${k}/${TB_HANDS}판`);draw();
      await line(null,`${k}번째 판입니다. 모두 판돈 1개를 냅니다.`+(cr?` 이월 칩 ${cr}개가 더해집니다.`:''));
      // 역전이 수학적으로 끝났으면 한 번만 알린다(12-20 플레이: 마지막 판 전에 이미 못 따라잡는데 안내가 없었음)
      if(!far&&tbFar(S,me)){far=true;await line(null,'남은 판을 모두 크게 이겨도 1등 칩에는 닿을 수 없습니다.')}
      await line(null,`첫 목표 카드는 ${S.tg[0]}입니다. 첫 베팅을 시작합니다.`);
      await betting();
      if(tbLive(S).length>1){
        tbStartDraw(S);draw();await line(null,'이제 차례로 한 장 더 받을지 정하십시오.');let i;
        while((i=tbDrawer(S))>=0){
          const p=S.P[i];turn=p;draw();let h;
          h=await ctx.act(p.id,'w'+k+'n'+(n++),async()=>{if(p.me&&!ctx.auto){const h=await myDraw();clearIn();return h}
            await(p.me?W(150):think(me.fold||!me.inh?300:1100,p.id));return tbBotDraw(S,p)},{ok:v=>typeof v==='boolean'});
          const nc=p.cards.length;tbDraw(S,p,h);
          if(p.cards.length>nc)p.cards[nc]=await ctx.act(null,'x'+k+'n'+(n++),()=>p.cards[nc],{ok:nOk}); // 받은 카드(공개)
          turn=null;draw();
          if(!p.me&&p.type!=='human'&&!fast&&TK(2,k,n)()<.3)say(p.id,LINES[h?'h':'s'][p.type]||'…');
        }
      }
      S.tg[1]=await ctx.act(null,'r'+k,()=>S.tg[1],{ok:v=>TB_TG.includes(v)&&v!==S.tg[0]});tbReveal(S);draw();
      if(!fast){ctx.flash(`목표 ${tbT(S)}`,'',`${S.tg[0]} + ${S.tg[1]}`);await W(500)}
      await line(null,`두 번째 목표 카드는 ${S.tg[1]}, 목표는 ${tbT(S)}입니다.`+(tbLive(S).length>1?' 마지막 베팅입니다.':''));
      if(tbLive(S).length>1)await betting();
      const live=tbLive(S);
      if(live.length>1){const v=await ctx.act(null,'s'+k,()=>live.map(p=>p.cards[0]),{ok:v=>Array.isArray(v)&&v.length===live.length&&v.every((x,j)=>nOk(x)&&(live[j].cards[0]==null||live[j].cards[0]===x))});live.forEach((p,j)=>p.cards[0]=v[j])}
      const res=tbSettle(S);show=res;wins=res.pots.flatMap(x=>x.ids);draw();
      for(const p of S.P)if(p.out)ctx.out(p.id);
      if(!fast){
        await think(0);
        const top=res.pots[0];ctx.turn(null,top?`${top.ids.map(NM).join(', ')} 승리`:'모두 넘음');
        if(!me.chips&&me.out)ctx.flash('탈락','bad','칩이 모두 떨어졌습니다');
        if(!res.pots.length)await line(null,res.lost?'모두 목표를 넘었습니다. 마지막 판이라 판돈은 사라집니다.':`모두 목표를 넘었습니다. 판돈 ${res.carry}개는 다음 판으로 넘어갑니다.`);
        for(const x of res.pots.slice(0,2)){const nm=jo(x.ids.map(NM).join(', '),'이','가'),h=res.hands[x.ids[0]];
          // 합이 같아 카드 수로 갈렸으면 동점 규칙을 같이 말한다
          await line(null,!res.show?`모두 포기했습니다. ${nm} 판돈 ${x.amt}개를 가져갑니다.`:tbByCount(res,x.ids)?`합이 같으면 카드가 적은 쪽이 이깁니다. ${nm} 합 ${h.s}, 카드 ${h.n}장으로 판돈 ${x.amt}개를 가져갑니다.`:`${nm} 합 ${h.s}로 판돈 ${x.amt}개를 가져갑니다.`)}
        if(res.pots.length&&res.carry)await line(null,res.lost?`남은 판돈 ${res.lost}개는 사라집니다.`:`남은 판돈 ${res.carry}개는 다음 판으로 넘어갑니다.`);
        const bw=S.P.find(p=>!p.me&&p.type!=='human'&&wins.includes(p.id));if(bw&&TK(3,k)()<.5)await line(bw.id,LINES.w[bw.type]||'…');
      }
      if(!me.chips&&!fast&&!tbOver(S)){await line(null,'칩이 모두 떨어졌습니다. 남은 판은 빠르게 진행합니다.');fast=true}
      if(fast||ctx.auto)await W(150);
      else await ctx.input(res=>{ctx.bar.innerHTML=`<button class="btn">${tbOver(S)?'결과 보기':'다음 판'}</button>`;ctx.bar.firstChild.onclick=()=>res()});
      ctx.bar.innerHTML='';
    }
    // 끝 순위(동점은 무작위)는 심판 값으로 — 온라인 기기마다 같게. 남이 보낸 순서는 칩·탈락 순서가 맞는지 검사
    const o0=tbOrder(S),cmp=(a,b)=>b.chips-a.chips||(b.out||99)-(a.out||99),ix=await ctx.act(null,'rk',()=>o0.map(id=>S.P.findIndex(p=>p.id===id)),
      {ok:v=>Array.isArray(v)&&v.length===S.P.length&&new Set(v).size===v.length&&v.every((i,j)=>Number.isInteger(i)&&i>=0&&i<S.P.length&&(!j||cmp(S.P[v[j-1]],S.P[i])<=0))});
    const order=ix.map(i=>S.P[i].id),score={};for(const p of S.P)score[p.id]=p.chips;
    ctx.done({order,tie:tbTie(S,order),score,unit:'칩',mine:[['남은 칩',me.chips],['가져간 판',me.won+'번'],['목표 딱 맞힘',me.exact+'번'],['포기',me.folds+'번']],review:tbReview(S,id=>id===me.id?'나':info(id).name)});
  }
});
})();
