(()=>{
// CORE START — 홀덤 한 판 규칙(화면과 상관없음, sim/holdem.test.js가 이 구간을 읽는다)
// 카드: 0~51 정수. 숫자 = (c>>2)+2 (2~14, 14=A), 무늬 = c&3 (♠♥♦♣)
// 단순화: 정해진 단위만 올리는 홀덤(리밋). 블라인드 1·2, 레이즈 앞 두 바퀴 2칩·뒤 두 바퀴 4칩, 한 바퀴에 3번까지
const HD_HANDS=8,HD_START=40,HD_SB=1,HD_BB=2,HD_CAP=3,HD_MC=30;
const HD_NAMES=['하이카드','원페어','투페어','트리플','스트레이트','플러시','풀하우스','포카드','스트레이트 플러시'];
// 족보 값: 카드 5~7장 중 가장 좋은 5장. 값이 클수록 센 손. [종류, 비교 숫자 5개]를 15진수로 묶는다
function hv(cs){
  const rc=new Array(15).fill(0),sr=[[],[],[],[]];let mask=0;
  for(const c of cs){const r=(c>>2)+2;rc[r]++;sr[c&3].push(r);mask|=1<<r}
  const hiStr=m=>{if(m&16384)m|=2;for(let h=14;h>=5;h--)if(((m>>(h-4))&31)===31)return h;return 0}; // A는 5-4-3-2-A에서 1로
  const enc=a=>{let v=0;for(let i=0;i<6;i++)v=v*15+(a[i]||0);return v};
  const fl=sr.find(x=>x.length>=5);
  if(fl){let m=0;for(const r of fl)m|=1<<r;const h=hiStr(m);if(h)return enc([8,h])}
  const by=[];for(let r=14;r>=2;r--)if(rc[r])by.push([rc[r],r]);
  by.sort((a,b)=>b[0]-a[0]||b[1]-a[1]);
  const rest=x=>by.filter(g=>!x.includes(g[1])).map(g=>g[1]).sort((a,b)=>b-a);
  const[n0,r0]=by[0]||[0,0],[n1,r1]=by[1]||[0,0];
  if(n0===4)return enc([7,r0,rest([r0])[0]]);
  if(n0===3&&n1>=2)return enc([6,r0,r1]);
  if(fl)return enc([5,...fl.sort((a,b)=>b-a).slice(0,5)]);
  const h=hiStr(mask);if(h)return enc([4,h]);
  if(n0===3)return enc([3,r0,...rest([r0]).slice(0,2)]);
  if(n0===2&&n1===2)return enc([2,r0,r1,rest([r0,r1])[0]]);
  if(n0===2)return enc([1,r0,...rest([r0]).slice(0,3)]);
  return enc([0,...rest([]).slice(0,5)]);
}
const hvCat=v=>Math.floor(v/759375); // 15^5
const hdName=v=>hvCat(v)===8&&Math.floor(v/50625)%15===14?'로열 플러시':HD_NAMES[hvCat(v)];
function hdNew(R,players){return{R,hand:0,btn:Math.floor(R()*players.length)-1,board:[],deck:[],street:0,bet:0,raises:0,turn:0,sbI:0,bbI:0,
  P:players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,chips:HD_START,hole:[],inh:false,fold:true,allin:false,sb:0,put:0,acted:false,last:'',out:0,won:0,best:0,folds:0,bluffs:0,k:hdMood(p.type||'calc',R)}))}}
const hdLive=S=>S.P.filter(p=>p.inh&&!p.fold);
const hdPot=S=>S.P.reduce((a,p)=>a+p.put,0);
const hdOver=S=>S.hand>=HD_HANDS||S.P.filter(p=>p.chips>0).length<2;
function hdNext(S,i,f){const n=S.P.length;for(let k=1;k<=n;k++){const j=((i+k)%n+n)%n;if(f(S.P[j]))return j}return -1}
function hdPay(p,x){x=Math.max(0,Math.min(x,p.chips));p.chips-=x;p.sb+=x;p.put+=x;if(!p.chips)p.allin=true;return x}
// R=섞기 무작위. null=패를 모르는 기기(온라인 친구): 덱이 비어 손·공용 카드가 undefined → play()가 심판 값으로 채운다
function hdStart(S,R=S.R){
  S.deck=R?shuffle(Array.from({length:52},(x,i)=>i),R):[];S.board=[];S.street=0;S.raises=0;
  for(const p of S.P){p.inh=p.chips>0;p.fold=!p.inh;p.allin=false;p.sb=0;p.put=0;p.acted=false;p.last='';p.hole=p.inh?[S.deck.pop(),S.deck.pop()]:[]}
  const has=p=>p.inh;S.btn=hdNext(S,S.btn,has);
  S.sbI=hdLive(S).length===2?S.btn:hdNext(S,S.btn,has);S.bbI=hdNext(S,S.sbI,has); // 둘이면 시작 자리가 스몰 블라인드
  hdPay(S.P[S.sbI],HD_SB);hdPay(S.P[S.bbI],HD_BB);S.bet=HD_BB;S.turn=S.bbI;
}
const hdUnit=S=>S.street<2?2:4;
function hdOpts(S,p){const unit=hdUnit(S);
  return{toCall:Math.min(S.bet-p.sb,p.chips),unit,canRaise:S.raises<HD_CAP&&p.chips>=S.bet+unit-p.sb&&S.P.some(q=>q!==p&&q.inh&&!q.fold&&!q.allin)}}
const hdNeeds=(S,p)=>p.inh&&!p.fold&&!p.allin&&(!p.acted||p.sb<S.bet);
// 다음에 고를 사람 자리(없으면 -1: 이번 바퀴 끝)
function hdActor(S){
  if(hdLive(S).length<2)return -1;
  const act=S.P.filter(p=>p.inh&&!p.fold&&!p.allin);
  if(act.length===1&&act[0].sb>=S.bet)return -1; // 나머지가 모두 올인이면 혼자 겨룰 일이 없다
  return hdNext(S,S.turn,p=>hdNeeds(S,p));
}
// a: 'f' 폴드, 'c' 콜/체크, 'r' 레이즈. 못 하는 건 콜/체크로 바꾼다
function hdAct(S,p,a){
  const o=hdOpts(S,p);let label;
  if(a==='r'&&!o.canRaise)a='c';
  if(a!=='r'&&a!=='f')a='c';
  if(a==='f'&&o.toCall<=0)a='c';
  if(a==='f'){p.fold=true;p.folds++;label='폴드'}
  else if(a==='c'){hdPay(p,o.toCall);label=o.toCall?(p.allin?'올인':'콜'):'체크'}
  else{S.bet+=o.unit;S.raises++;hdPay(p,S.bet-p.sb);label=p.allin?'올인':'레이즈';for(const q of S.P)if(q!==p)q.acted=false}
  p.acted=true;p.last=label;S.turn=S.P.indexOf(p);
  return{a,label};
}
function hdStreet(S){
  for(const p of S.P){p.sb=0;p.acted=false;if(!p.fold&&!p.allin)p.last=''}
  S.bet=0;S.raises=0;S.street++;S.turn=S.btn;
  for(let i=S.street===1?3:1;i>0;i--)S.board.push(S.deck.pop());
}
// 정산: 낸 칩 높이별로 팟을 나눠(사이드 팟) 그 높이까지 낸 사람 중 가장 센 손이 가져간다
function hdSettle(S){
  const live=hdLive(S),res={pots:[],show:live.length>1,hands:{}};
  const give=(amt,ws)=>{const each=Math.floor(amt/ws.length);let rem=amt-each*ws.length;
    for(const w of ws){w.chips+=each+(rem-->0?1:0)}
    const ids=ws.map(w=>w.id),last=res.pots[res.pots.length-1];
    if(last&&last.ids.join()===ids.join())last.amt+=amt;else res.pots.push({amt,ids})};
  if(!res.show)give(hdPot(S),live);
  else{
    for(const p of live){const v=hv(p.hole.concat(S.board));res.hands[p.id]=v;p.best=Math.max(p.best,v)}
    const lv=[...new Set(S.P.filter(p=>p.put>0).map(p=>p.put))].sort((a,b)=>a-b);let prev=0;
    for(const L of lv){
      const amt=S.P.reduce((a,p)=>a+Math.max(0,Math.min(p.put,L)-prev),0);prev=L;
      let el=live.filter(p=>p.put>=L);if(!el.length)el=live;
      const top=Math.max(...el.map(p=>res.hands[p.id]));give(amt,el.filter(p=>res.hands[p.id]===top));
    }
  }
  for(const id of new Set(res.pots.flatMap(x=>x.ids)))S.P.find(p=>p.id===id).won++;
  (S.log=S.log||[]).push({h:S.hand+1,board:S.board.slice(),pot:hdPot(S),win:[...new Set(res.pots.flatMap(x=>x.ids))],P:S.P.filter(p=>p.inh).map(p=>({id:p.id,hole:p.hole.slice(),fold:p.fold}))});
  S.hand++;
  for(const p of S.P)if(p.inh&&!p.chips&&!p.out)p.out=S.hand;
  return res;
}
// 승률 어림: 남은 상대 수만큼 무작위 손을 주고 공용 카드를 채워 몇 번 이기는지(몬테카를로)
function hdEq(S,p,n){
  const opp=hdLive(S).length-1;if(opp<1)return 1;
  const known=new Set(p.hole.concat(S.board)),deck=[];for(let c=0;c<52;c++)if(!known.has(c))deck.push(c);
  const need=5-S.board.length,m=need+2*opp,R=S.R;let w=0;
  for(let i=0;i<n;i++){
    for(let k=0;k<m;k++){const j=k+Math.floor(R()*(deck.length-k)),t=deck[k];deck[k]=deck[j];deck[j]=t}
    const bd=S.board.concat(deck.slice(0,need)),mv=hv(p.hole.concat(bd));let lose=false,tie=0;
    for(let o=0;o<opp&&!lose;o++){const v=hv([deck[need+2*o],deck[need+2*o+1]].concat(bd));if(v>mv)lose=true;else if(v===mv)tie++}
    if(!lose)w+=1/(tie+1);
  }
  return w/n;
}
// 성격: r=올리는 문턱(평균 대비 힘), c=콜 여유(+면 깐깐·자주 폴드, −면 끝까지 따라감), bl=허세로 올리는 확률
// 12-07: 케이는 아주 센 손에만 올리고 허세가 없어(올리면 무조건 접으면 됨) 버릇을 읽는 사람이 케이를 7~8할 이겼다 → 올리는 문턱을 낮추고 아주 가끔 허세
const HD_T={calc:{r:.62,c:0,bl:.04},greedy:{r:.55,c:-.12,bl:.08},safe:{r:.75,c:.1,bl:0},coward:{r:.85,c:.2,bl:0},
  bluff:{r:.6,c:-.05,bl:.28},loyal:{r:.66,c:-.25,bl:.05},fox:{r:.58,c:0,bl:.12}};
// 판마다 성향 세기를 조금 흔든다(r·c ±0.05, bl 0.5~1.5배): 성격은 그대로, 한두 판에 버릇이 딱 읽히지 않게
const hdMood=(t,R)=>{const T=HD_T[t]||HD_T.calc;return{r:T.r+(R()-.5)*.1,c:T.c+(R()-.5)*.1,bl:T.bl*(.5+R())}};
function hdBot(S,p){
  const T=p.k||HD_T[p.type]||HD_T.calc,o=hdOpts(S,p),R=S.R,e=hdEq(S,p,HD_MC),rs=e*hdLive(S).length;
  if(o.canRaise){
    if(p.type==='fox'&&rs>1.6&&S.street<2&&R()<.5)return'c'; // 여우는 센 손을 숨겼다가 나중에 올린다
    if(rs>2*T.r)return'r';
    if(R()<T.bl){if(rs<.8)p.bluffs++;return'r'}
  }
  if(o.toCall<=0)return'c';
  return e>=o.toCall/(hdPot(S)+o.toCall)+T.c?'c':'f';
}
function hdHand(S,decide){
  hdStart(S);
  for(;;){let i;while((i=hdActor(S))>=0)hdAct(S,S.P[i],decide(S,S.P[i]));
    if(hdLive(S).length<2||S.street===3)break;hdStreet(S)}
  return hdSettle(S);
}
function hdOrder(S){return shuffle(S.P.slice(),S.R).sort((a,b)=>b.chips-a.chips||(b.out||99)-(a.out||99)).map(p=>p.id)}
function hdSim(R,players){const S=hdNew(R,players);while(!hdOver(S))hdHand(S,hdBot);return S}
// 판 기록(12-08): 판마다 공용 카드·가져간 사람, 모두의 손 카드(접은 손은 판 도중 안 보임). nm(id)=부를 이름
const hdCard=c=>{if(c==null)return'?';const r=(c>>2)+2;return(r===14?'A':r===13?'K':r===12?'Q':r===11?'J':String(r))+'♠♥♦♣'[c&3]};
function hdReview(S,nm){
  const L=[];
  for(const x of S.log||[]){L.push(`${x.h}판 보드 ${x.board.map(hdCard).join(' ')||'-'} · ${x.win.map(nm).join('·')} +${x.pot}칩`);
    L.push('   '+x.P.map(p=>`${nm(p.id)} ${p.hole.map(hdCard).join('')}${p.fold?'(폴드)':''}`).join(' · '))}
  return L.slice(0,40);
}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const hdTie=(S,o)=>{const c=(a,b)=>b.chips-a.chips||(b.out||99)-(a.out||99),P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
const EXPORT={hdTie,HD_HANDS,hdReview,HD_START,HD_SB,HD_BB,HD_CAP,hv,hvCat,hdName,hdNew,hdLive,hdPot,hdOver,hdStart,hdOpts,hdActor,hdAct,hdStreet,hdSettle,hdEq,hdBot,hdHand,hdOrder,hdSim};
// CORE END

const SU='♠♥♦♣',SN=['스페이드','하트','다이아','클로버'],ST=['프리플롭','플롭','턴','리버'];
const RK=r=>r===14?'A':r===13?'K':r===12?'Q':r===11?'J':String(r);
const CARD=(c,sm,nw)=>{const r=(c>>2)+2,s=c&3;return`<span class="holdem-c${s===1||s===2?' holdem-red':''}${sm?' holdem-sm':''}${nw?' holdem-nw':''}" role="img" aria-label="${SN[s]} ${RK(r)}"><b>${RK(r)}</b><i>${SU[s]}</i></span>`};
const BACK=sm=>`<span class="holdem-c holdem-bk${sm?' holdem-sm':''}" role="img" aria-label="엎은 카드"></span>`;
const SLOT='<span class="holdem-c holdem-sl" aria-hidden="true"></span>';
const C=(r,s)=>(r-2)*4+s; // 소개 그림용
const LINES={
  r:{greedy:'올린다. 따라올 테면 와.',safe:'좋은 패예요. 올립니다.',calc:'확률상 올립니다.',bluff:'레이즈! 내 패가 궁금하지?',loyal:'정직하게 올릴게요.',fox:'살짝만 올려 볼까.',coward:'저, 정말 좋은 패예요…'},
  c:{greedy:'받아 주지.',safe:'보기만 할게요.',calc:'콜. 비율이 맞습니다.',bluff:'콜! 다음 장에 뒤집는다.',loyal:'끝까지 같이 가요.',fox:'음, 따라가 볼게.',coward:'따, 따라갈게요…'},
  f:{greedy:'이번만 봐준다.',safe:'아깝지만 접습니다.',calc:'기댓값이 모자랍니다.',bluff:'재미없어서 접는다.',loyal:'이번엔 물러날게요.',fox:'다음에 보자.',coward:'무서워서 접을게요…'},
  w:{greedy:'역시 다 내 거야!',safe:'조금씩 모으면 됩니다.',calc:'계산대로입니다.',bluff:'하하, 뭐였을 것 같아?',loyal:'정직하게 이겼어요.',fox:'고마워, 잘 먹을게.',coward:'이, 이겼어요?'},
};
const RANKS=[['스트레이트 플러시','같은 무늬 연속 5장'],['포카드','같은 숫자 4장'],['풀하우스','3장 + 2장'],['플러시','같은 무늬 5장'],['스트레이트','연속 숫자 5장'],['트리플','같은 숫자 3장'],['투페어','2장 + 2장'],['원페어','같은 숫자 2장'],['하이카드','가장 높은 카드']];

LS.register({
  id:'holdem',title:'홀덤 한 판',cat:'cliff',players:4,range:[2,4],
  sim(R,players){const S=hdSim(R,players),score={};for(const p of S.P)score[p.id]=p.chips;const o=hdOrder(S);return{order:o,tie:hdTie(S,o),score}},
  desc:'간단한 텍사스 홀덤. 레이즈는 정해진 만큼만, 여덟 판 뒤 칩이 많은 순.',
  goal:"좋은 패와 배짱으로 칩 모으기",core:["내 카드 2장 + 가운데 공용 카드 5장 중 좋은 5장으로 겨뤄요.","차례마다 폴드(포기)·콜(따라 내기)·레이즈(올리기) 중 하나를 골라요.","끝까지 남은 사람 중 족보가 가장 높은 사람이 가운데 칩을 가져가요."],
  // 족보·참고표 창(index.html이 띄움). 예시 5장은 hv로 족보를 확인함(12-18)
  ref:`<h4>족보 (위가 높아요)</h4><table>${RANKS.map(([a,b],i)=>`<tr><td><b>${a}</b><br><span class="mu">${b}</span></td><td>${['9♠8♠7♠6♠5♠','7♠7♥7♦7♣ K♠','Q♠Q♥Q♦ 5♣5♠','A♥J♥8♥4♥2♥','10♠9♥8♦7♣6♠','8♠8♥8♦ K♣3♠','J♠J♥ 4♦4♣ A♠','10♠10♥ A♦7♣3♠','A♠J♥8♦6♣2♠'][i]}</td></tr>`).join('')}</table>
<h4>같은 족보끼리</h4><ul><li>족보를 만든 숫자가 높은 쪽이 이겨요. A가 가장 높고 2가 가장 낮아요.</li>
<li>투페어는 높은 페어 → 낮은 페어, 풀하우스는 3장 쪽 → 2장 쪽 순서로 봐요.</li>
<li>그래도 같으면 남은 카드를 큰 것부터 하나씩 비교해요. 플러시·하이카드는 5장 모두 큰 것부터예요.</li>
<li>5-4-3-2-A도 스트레이트예요(A를 1로 쳐서 가장 낮은 스트레이트). A♠K♠Q♠J♠10♠는 로열 플러시예요.</li>
<li>무늬에는 높낮이가 없어요. 7장 중 가장 좋은 5장만 세고, 5장이 똑같으면 칩을 나눠요.</li></ul>`,refT:'족보',
  rules:`<ol><li>모두 칩 ${HD_START}개. 각자 카드 2장을 받고, 가운데 공용 카드 5장이 차례로 열려요(3장 → 1장 → 1장).</li>
<li>판마다 두 사람이 <b>블라인드</b> 1칩·2칩을 먼저 내요. 시작 자리(D)는 판마다 옆으로 옮겨요.</li>
<li>내 차례: <b>폴드</b>(포기) · <b>콜/체크</b>(같은 만큼 내기) · <b>레이즈</b>(올리기). 레이즈는 앞 두 바퀴 2칩, 뒤 두 바퀴 4칩씩, 한 바퀴에 3번까지.</li>
<li>끝까지 남은 사람끼리 카드를 열어, 7장 중 <b>가장 좋은 5장</b>의 족보가 높은 사람이 가운데 칩(팟)을 가져가요. 같으면 나눠요.</li>
<li>족보: 스트레이트 플러시 › 포카드 › 풀하우스 › 플러시 › 스트레이트 › 트리플 › 투페어 › 원페어 › 하이카드.</li>
<li>칩이 모자라면 가진 만큼만 내고(올인) 낸 만큼의 팟만 겨뤄요. ${HD_HANDS}판 뒤, 또는 한 명만 남으면 끝. <b>칩이 많은 순</b>.</li></ol>`,
  intro:{kick:'CLIFF 03',slides:[
    {art:`<div class="tcard"><div class="kick">CLIFF 03</div><div class="tt serif">홀덤 한 판</div><div class="ts">CLIFF MATCH · 2~4인</div><div class="ln2"></div></div>`,line:'벼랑 끝 게임을 소개하겠습니다.'},
    {art:`<div class="holdem-ix"><div class="holdem-bd">${[C(14,1),C(10,0),C(7,1),C(13,3),C(2,2)].map(c=>CARD(c)).join('')}</div><div class="holdem-lb">공용 카드 5장</div><div class="holdem-cs">${CARD(C(14,0))}${CARD(C(13,1))}</div><div class="holdem-lb">내 카드 2장</div></div>`,
     line:'각자 나만 보는 카드 두 장, 그리고 모두가 함께 쓰는 공용 카드 다섯 장입니다.',memo:'일곱 장 가운데 가장 좋은 다섯 장으로 겨룹니다.'},
    {art:`<div class="holdem-rk">${RANKS.map(([a,b],i)=>`<div style="animation-delay:${i*50}ms"><b>${a}</b><span>${b}</span></div>`).join('')}</div>`,
     line:'족보는 위에서부터 높습니다. 같은 족보면 숫자가 높은 쪽이 이깁니다.',memo:'A로 끝나는 스트레이트 플러시를 로열 플러시라 부릅니다.'},
    {art:`<div class="holdem-acts"><div><b>폴드</b><span>이번 판 포기</span></div><div><b>콜 · 체크</b><span>같은 만큼 내기</span></div><div><b>레이즈</b><span>정해진 만큼 올리기</span></div></div>`,
     line:'차례가 오면 폴드, 콜, 레이즈 가운데 하나를 고르십시오.',memo:'판마다 두 사람이 블라인드 1칩·2칩을 먼저 냅니다. 레이즈는 2칩씩, 마지막 두 바퀴는 4칩씩입니다.'},
    {art:`<div class="tlw"><div class="tl"><span>플롭 3</span>›<span>턴 1</span>›<span>리버 1</span></div><div class="tlb">열릴 때마다 한 바퀴씩</div></div>`,
     line:'공용 카드는 세 장, 한 장, 한 장 차례로 열립니다.',memo:'카드를 받자마자 한 바퀴, 열릴 때마다 또 한 바퀴씩 고릅니다.'},
    {art:`<div class="holdem-fan">${CARD(C(14,0))}${CARD(C(14,1))}</div>`,line:'그럼, 게임을 시작하겠습니다.',memo:`모두 폴드하면 남은 한 사람이 가져갑니다. ${HD_HANDS}판 뒤 칩이 가장 많은 사람이 1위입니다.`},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.holdem-c{display:inline-flex;flex-direction:column;align-items:center;justify-content:center;flex:none;width:44px;height:62px;border-radius:6px;background:linear-gradient(180deg,#fbf6ea,#e4d9c2);color:#16161b;font-weight:900;line-height:1;box-shadow:0 2px 6px rgba(0,0,0,.55)}
.holdem-nw{animation:fin .35s backwards}
.holdem-c b{font-size:20px;letter-spacing:-.04em}
.holdem-c i{font-style:normal;font-size:18px;margin-top:3px}
.holdem-red{color:#c42c3a}
.holdem-bk{background:repeating-linear-gradient(45deg,#2e2412 0 4px,#3f3017 4px 8px);border:1px solid rgba(224,193,128,.6)}
.holdem-sl{background:rgba(255,255,255,.02);border:1px dashed rgba(224,193,128,.28);box-shadow:none}
.holdem-sm{width:24px;height:34px;border-radius:4px}.holdem-sm b{font-size:12px}.holdem-sm i{font-size:11px;margin-top:1px}
.holdem-cs{display:flex;justify-content:center;gap:3px;min-height:34px}
.holdem-ops{display:grid;gap:6px;margin:12px 0 8px}
.holdem-p{border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:6px 3px 4px;text-align:center;background:rgba(255,255,255,.02);position:relative;min-width:0;transition:border-color .2s,opacity .2s}
.holdem-hd{display:flex;align-items:center;justify-content:center;gap:4px;font-size:11.5px;font-weight:700;white-space:nowrap;overflow:hidden;margin-bottom:3px}
.holdem-hd span{min-width:0;overflow:hidden;text-overflow:ellipsis}
.holdem-tip{font-size:11.5px;color:var(--mu);text-align:center;margin-top:6px;min-height:1em}
.holdem-st{font-size:11px;color:var(--mu);margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.holdem-st b{color:var(--gold2)}
.holdem-turn{border-color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.22)}
.holdem-fold{opacity:.42}
.holdem-win{border-color:var(--grn);box-shadow:0 0 0 2px rgba(91,191,138,.25)}
.holdem-pos{position:absolute;top:-8px;left:4px;font-size:11px;font-weight:900;border-radius:6px;padding:0 5px;line-height:16px;background:var(--gold2);color:#1a140a}
.holdem-act{position:absolute;top:-8px;right:4px;font-size:11px;font-weight:900;border-radius:6px;padding:0 5px;line-height:16px;background:#5d5a53;color:#fff;white-space:nowrap}
.holdem-act.holdem-up{background:var(--gold);color:#1a140a}.holdem-act.holdem-ok{background:var(--grn);color:#1a140a}
.holdem-tb{border:1px solid var(--line);border-radius:14px;padding:6px 6px 9px;background:radial-gradient(ellipse at 50% 30%,#22212a,#111116 75%);text-align:center}
.holdem-pot{font-size:12px;color:var(--mu);margin-bottom:5px}.holdem-pot b{color:var(--gold2);font-size:16px}
.holdem-bd{display:flex;justify-content:center;gap:5px}
.holdem-me{display:flex;align-items:center;gap:10px;margin:8px 0;padding:7px 10px;text-align:left;border-color:rgba(236,210,154,.35)}
.holdem-me .holdem-cs{gap:5px;flex:none}
.holdem-me .holdem-hd{justify-content:flex-start;font-size:12.5px}
.holdem-me .holdem-st{font-size:12px}
.holdem-mi{flex:1;min-width:0}
.holdem-hn{font-size:17px;font-weight:900;color:var(--gold2);line-height:1.25}
.holdem-x{font-size:11px;color:var(--red);font-weight:800;line-height:34px}
.holdem-ix{display:grid;gap:8px;justify-items:center}
.holdem-lb{font-size:12px;color:var(--mu);margin-bottom:6px}
.holdem-rk{display:grid;gap:3px;width:260px}
.holdem-rk div{display:flex;justify-content:space-between;gap:8px;font-size:13px;border-bottom:1px solid rgba(255,255,255,.06);padding:3px 2px;animation:fin .4s backwards}
.holdem-rk b{color:var(--gold2)}.holdem-rk span{color:var(--mu);font-size:12px}
.holdem-acts{display:grid;gap:8px;width:230px}
.holdem-acts div{display:flex;justify-content:space-between;align-items:center;border:1px solid var(--line);border-radius:10px;padding:9px 14px;animation:fin .4s backwards}
.holdem-acts div:nth-child(2){animation-delay:.15s}.holdem-acts div:nth-child(3){animation-delay:.3s}
.holdem-acts b{color:var(--gold2)}.holdem-acts span{font-size:12.5px;color:var(--mu)}
.holdem-fan{display:flex;justify-content:center;padding:12px 0}
.holdem-fan .holdem-c{width:66px;height:92px;margin:0 -6px}.holdem-fan b{font-size:30px}.holdem-fan i{font-size:26px}
.holdem-fan .holdem-c:first-child{transform:rotate(-9deg)}.holdem-fan .holdem-c:last-child{transform:rotate(9deg) translateY(4px)}
@media (max-height:740px){.holdem-ops{margin:10px 0 6px}.holdem-me{margin:6px 0;padding:5px 10px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    const S=hdNew(ctx.R,ctx.players),me=S.P.find(p=>p.me),info=id=>ctx.players.find(p=>p.id===id);
    const others=S.P.filter(p=>!p.me),NM=id=>{const n=info(id).name;return id==='me'&&n==='나'?'당신':n};
    ctx.body.innerHTML=`<div class="holdem-ops" style="grid-template-columns:repeat(${others.length},minmax(0,1fr))"></div><div class="holdem-tb"><div class="holdem-pot"></div><div class="holdem-bd"></div></div><div class="holdem-p holdem-me"></div>`;
    ctx.body.appendChild(ctx.talk);
    const tip=document.createElement('div');tip.className='holdem-tip';ctx.body.appendChild(tip);
    const ops=ctx.body.querySelector('.holdem-ops'),pot=ctx.body.querySelector('.holdem-pot'),bd=ctx.body.querySelector('.holdem-bd'),mb=ctx.body.querySelector('.holdem-me');
    let show=null,wins=[],turn=null,fast=false;
    const seen=new Set(),nw=k=>!seen.has(k)&&!!seen.add(k); // 새로 열린 카드만 움직인다
    const W=ms=>fast?null:ctx.wait(ms);
    // 말 한 줄은 0.9초 + 글자당 0.04초 읽을 시간, 봇은 0.7~2초 고민(내가 접은 뒤엔 0.7~1초로 빠르게)
    let read=0;const say=(id,t)=>{ctx.say(id,t);read=900+40*t.length};
    const think=(span=1300,id)=>{if(fast)return null;const w=Math.max(read,700+Math.floor(ctx.R()*span));read=0;return id?ctx.think(id,w):ctx.wait(w)};
    const line=(id,t)=>{if(fast)return null;say(id,t);return think(0)};
    const pos=p=>{const i=S.P.indexOf(p);return!p.inh?'':i===S.btn?(i===S.sbI?'D·SB':'D'):i===S.sbI?'SB':i===S.bbI?'BB':''};
    const act=p=>{if(show&&show[p.id]!=null)return`<span class="holdem-act holdem-ok">${hdName(show[p.id])}</span>`;
      if(!p.last)return'';const up=p.last==='레이즈'||p.last==='올인';
      return`<span class="holdem-act${up?' holdem-up':''}">${p.last}${p.sb&&p.last!=='폴드'&&p.last!=='체크'?' '+p.sb:''}</span>`};
    const cls=p=>'holdem-p'+(p.me?' holdem-me':'')+(turn===p?' holdem-turn':'')+(p.inh&&p.fold?' holdem-fold':'')+(wins.includes(p.id)?' holdem-win':'');
    const draw=()=>{
      ops.innerHTML=others.map(p=>{const q=info(p.id),ps=pos(p);
        const cs=!p.inh?`<span class="holdem-x">${p.out?'칩 없음':''}</span>`:show&&show[p.id]!=null?p.hole.map((c,i)=>CARD(c,1,nw(p.id+i))).join(''):BACK(1)+BACK(1);
        return`<div class="${cls(p)}">${ps?`<span class="holdem-pos">${ps}</span>`:''}${act(p)}<div class="holdem-hd">${mono(q,1)}<span>${esc(q.name)}</span></div><div class="holdem-cs">${cs}</div><div class="holdem-st">${ctx.ico('chip',null,'칩')} <b>${p.chips}</b></div></div>`}).join('');
      pot.innerHTML=`팟 <b>${hdPot(S)}</b>`;
      bd.innerHTML=[0,1,2,3,4].map(i=>S.board[i]!=null?CARD(S.board[i],0,nw('B'+i)):SLOT).join('');
      const ps=pos(me),hn=me.hole.length?hdName(hv(me.hole.concat(S.board))):'–';
      mb.className=cls(me);
      mb.innerHTML=`${ps?`<span class="holdem-pos">${ps}</span>`:''}${act(me)}<div class="holdem-cs">${me.hole.length?me.hole.map((c,i)=>CARD(c,0,nw('m'+i))).join(''):BACK()+BACK()}</div><div class="holdem-mi"><div class="holdem-hd">${mono(info('me'),1)}<span>${esc(info('me').name)}</span></div><div class="holdem-hn">${me.inh?hn:'칩 없음'}</div><div class="holdem-st">${ctx.ico('chip',null,'칩')} <b>${me.chips}</b>${me.put?` · 이번 판 낸 칩 ${me.put}`:''}</div></div>`;
    };
    draw();
    ctx.card({kick:'CLIFF 03',big:'홀덤 한 판',sm:`${HD_HANDS}판 · 칩 ${HD_START}개로 시작`});
    await ctx.wait(1900);
    // 온라인: 섞기는 방장 기기만(숨긴 무작위 ctx.hs). 손 카드는 그 사람에게만(see), 공용 카드는 열 때, 남은 손은 쇼다운 때 심판 값으로 받는다
    const cOk=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(c=>Number.isInteger(c)&&c>=0&&c<52)&&new Set(v).size===n;
    while(!hdOver(S)){
      show=null;wins=[];turn=null;seen.clear();const k=S.hand+1;let n=0;
      hdStart(S,await ctx.hs('dl'+k));
      for(const[j,p]of S.P.entries())if(p.inh){const v=await ctx.act(null,'h'+k+'p'+j,()=>p.hole,{hide:true,see:p.id,ok:v=>cOk(v,2)});if(v)p.hole=v}
      const away=()=>ctx.away(S.P.some(q=>q.me&&(!q.inh||q.fold))); // 내가 폴드·빠진 동안은 봇 차례를 빠르게(12-18 '폴드 뒤 33초')
      ctx.pill(`${k}/${HD_HANDS} 판`);draw();away();
      await line(null,`${k}번째 판입니다.`);
      for(;;){
        let i;
        while((i=hdActor(S))>=0){
          const p=S.P[i],o=hdOpts(S,p);turn=p;draw();away();
          // 차례인 자리가 정함(남이 보낸 값은 지금 할 수 있는 것인지 검사)
          const a=await ctx.act(p.id,'a'+k+'n'+(n++),async()=>{
          if(p.me&&!ctx.auto){
            const a=await ctx.input(res=>{
              ctx.bar.innerHTML=(o.toCall>0?`<button class="btn ghost" data-a="f">폴드</button><button class="btn" data-a="c">${o.toCall>=p.chips?'올인':'콜'} ${o.toCall}</button>`:`<button class="btn" data-a="c">체크</button>`)+
                `<button class="btn" data-a="r"${o.canRaise?'':' disabled'}>레이즈 ${o.toCall+o.unit}</button>`;
              ctx.bar.onclick=e=>{const t=e.target.closest('button');if(t&&!t.disabled&&t.dataset.a)res(t.dataset.a)};
              tip.textContent=o.toCall>0?`폴드는 포기 · 콜은 ${o.toCall}칩 따라가기 · 레이즈는 ${o.unit}칩 더`:`체크는 칩 없이 넘기기 · 레이즈는 ${o.unit}칩 올리기`;
              ctx.hint(o.toCall>0?`셋 중 하나를 고르세요. 콜은 ${o.toCall}칩, 레이즈는 ${o.toCall+o.unit}칩.`:'둘 중 하나를 고르세요. 체크는 칩 없이 넘겨요.');
            });
            ctx.bar.innerHTML='';ctx.bar.onclick=null;ctx.hint('');tip.textContent='';return a;
          }
          await(p.me?W(150):think(me.fold||!me.inh?300:1300,p.id));return hdBot(S,p)},{ok:v=>v==='c'||v==='r'&&o.canRaise||v==='f'&&o.toCall>0});
          const r=hdAct(S,p,a);turn=null;draw();
          if(!p.me&&p.type!=='human'&&!fast&&(r.a==='r'||(r.a==='f'&&TK(1,k,n)()<.5)||(r.a==='c'&&r.label!=='체크'&&TK(1,k,n)()<.25)))say(p.id,LINES[r.a][p.type]||'…');
        }
        if(hdLive(S).length<2||S.street===3)break;
        hdStreet(S);const nb=S.street===1?3:1,b=await ctx.act(null,'b'+k+'s'+S.street,()=>S.board.slice(-nb),{ok:v=>cOk(v,nb)&&!v.some(c=>S.board.slice(0,-nb).includes(c)||me.hole.includes(c))});
        S.board.splice(-nb,nb,...b);draw();
        await line(null,`${ST[S.street]}입니다. 공용 카드 ${S.street===1?'세 장이':'한 장이 더'} 열립니다.`);
      }
      const live=hdLive(S);
      if(live.length>1){const v=await ctx.act(null,'s'+k,()=>live.flatMap(p=>p.hole),{ok:v=>cOk(v,2*live.length)&&!v.some(c=>S.board.includes(c))&&live.every((p,j)=>p.hole[0]==null||p.hole[0]===v[2*j]&&p.hole[1]===v[2*j+1])});
        live.forEach((p,j)=>p.hole=v.slice(2*j,2*j+2))}
      const res=hdSettle(S);
      show=res.show?res.hands:null;wins=res.pots.flatMap(x=>x.ids);draw();
      for(const p of S.P)if(p.out)ctx.out(p.id);
      if(!fast){
        await think(0);
        // 판 승부 알림 하나: 내가 칩을 다 잃음 > 카드 공개 > 모두 접어 내가 가져감
        const mw=wins.includes('me'),top=res.pots[0];ctx.turn(null,`${top.ids.map(NM).join(', ')} 승리`);
        if(!me.chips&&me.out)ctx.flash('탈락','bad','칩이 모두 떨어졌습니다');
        else if(res.show)ctx.flash(hdName(res.hands[top.ids[0]]),mw?'good':me.inh&&!me.fold?'bad':'',`${top.ids.map(NM).join(', ')} · 칩 ${top.amt}개`);
        else if(mw)ctx.flash('승리','good','모두 접었습니다');
        for(const x of res.pots.slice(0,3)){const nm=jo(x.ids.map(NM).join(', '),'이','가');
          await line(null,res.show?`${nm} ${hdName(res.hands[x.ids[0]])}로 칩 ${x.amt}개를 가져갑니다.`:`모두 접었습니다. ${nm} 칩 ${x.amt}개를 가져갑니다.`)}
        const bw=S.P.find(p=>!p.me&&p.type!=='human'&&wins.includes(p.id));if(bw&&res.pots.length<3&&TK(2,k)()<.6)await line(bw.id,LINES.w[bw.type]||'…');
      }
      if(!me.chips&&!fast&&!hdOver(S)){await line(null,'칩이 모두 떨어졌습니다. 남은 판은 빠르게 진행합니다.');fast=true}
      if(fast||ctx.auto)await W(150);
      else await ctx.input(res=>{ctx.bar.innerHTML=`<button class="btn">${hdOver(S)?'결과 보기':'다음 판'}</button>`;ctx.bar.firstChild.onclick=()=>res()});
      ctx.bar.innerHTML='';
    }
    // 끝 순위(동점은 무작위)는 심판 값으로 — 온라인 기기마다 같게. 남이 보낸 순서는 칩·탈락 순서가 맞는지 검사
    const o0=hdOrder(S),cmp=(a,b)=>b.chips-a.chips||(b.out||99)-(a.out||99),ix=await ctx.act(null,'rk',()=>o0.map(id=>S.P.findIndex(p=>p.id===id)),
      {ok:v=>Array.isArray(v)&&v.length===S.P.length&&new Set(v).size===v.length&&v.every((i,j)=>Number.isInteger(i)&&i>=0&&i<S.P.length&&(!j||cmp(S.P[v[j-1]],S.P[i])<=0))});
    const order=ix.map(i=>S.P[i].id),score={};for(const p of S.P)score[p.id]=p.chips;
    const dr=S.P.length===2&&!cmp(S.P[0],S.P[1]); // 1:1 칩·탈락 차례까지 같으면 무승부(12-18 점검 19번)
    ctx.done({order,tie:hdTie(S,order),score,unit:'칩',draw:dr,mine:[['남은 칩',me.chips],['가져간 판',me.won+'번'],['최고 족보',me.best?hdName(me.best):'-'],['폴드',me.folds+'번']],review:hdReview(S,id=>id==='me'?'나':info(id).name)});
  }
});
})();
