(()=>{
// CORE START — 약속의 잔 규칙(화면과 상관없음, sim/pact.test.js가 이 구간을 읽는다)
// 고전 실험 '반복 죄수의 딜레마'에 짝 고르기를 더한 우리 규칙: 모두 몰래 한 명을 고르고, 서로 고른 둘이 '약속 짝'.
// 서로 못 고른 사람끼리는 무작위 '낯선 잔' 짝(홀수면 한 명 0칩). 방금 짝과는 다음 라운드에 다시 짝이 될 수 없다(고를 수도 없음).
// 방금 혼자 마신 사람은 다음 라운드 낯선 잔에 못 낀다(누가 서로 골라 줘야 짝, 아니면 0칩).
// 짝끼리 몰래 나누기('s') / 혼자 마시기('t'). 라운드 수는 6~8 중 비밀. 끝날 때 배신 0번이면 보너스
// (보너스가 없으면 '함께 나누던 짝 = 같은 점수 맞수'를 6라운드에 배신하는 단순 전략이 4명 45%였다, 12-07)
// (같은 짝이 끝까지 함께 나누면 칩이 늘 같아 1위를 추첨한 판이 80%였다 → 연속 짝 금지·낯선 잔·'골라진 횟수' 동점 깨기, 12-07.
//  낯선 잔이 약속 잔과 같으면 '늘 나누기'가 8명 31%였다 → 낯선 잔은 1 작게)
// (12-07 점검: 봇 없이 사람끼리면 '늘 혼자 마시기'가 4명 82% → 배신당한 쪽 +1·둘 다 혼자 −2·방금 혼자 마신 사람 낯선 잔 금지·보너스 +4로 36%)
const PA_START=10,PA_MIN=6,PA_MAX=8,PA_CLEAN=4;
// 잔 크기: 둘 다 나누면 잔 크기씩, 혼자 마신 쪽은 잔 크기+2·나눈 쪽 +1, 둘 다 혼자면 −2씩
const PA_CUP={mut:3,str:2},PA_HURT=1,PA_BOTH=2;
const paPay=(x,y,c)=>x==='s'?(y==='s'?[c,c]:[PA_HURT,c+2]):(y==='s'?[c+2,PA_HURT]:[-PA_BOTH,-PA_BOTH]); // [내 칩, 짝 칩]
// RR=비밀 라운드 수 무작위(온라인은 방장 기기만 받는 숨긴 무작위, 다른 기기는 null → 0, 끝은 심판 값으로 앎)
function paNew(R,players,RR=R){
  const P=players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,chips:PA_START,kept:0,bet:0,paired:0,hurt:0,mate:null,voted:0}));
  const mem={};for(const p of P)mem[p.id]={}; // mem[a][b] = b가 a와 짝일 때 마지막으로 한 것
  return{R,n:P.length,round:0,rounds:RR?PA_MIN+Math.floor(RR()*(PA_MAX-PA_MIN+1)):0,P,mem,hist:[]};
}
const paGet=(S,id)=>S.P.find(p=>p.id===id);
const paTrust=q=>(q.kept+1)/(q.kept+q.bet+2);
// k라운드까지 왔을 때 그 뒤로 더 할 라운드 수의 기대값(끝 라운드는 6~8 고르게)
const paN=j=>j>PA_MAX?0:PA_MAX-Math.max(j,PA_MIN)+1;
const paFuture=k=>{let s=0;for(let j=k+1;j<=PA_MAX;j++)s+=paN(j)/paN(k);return s};
// 입력 검사: 고른 사람은 나·방금 짝이 아닌 참가자 id, 아니면 null(안 고름). 행동은 't'만 혼자 마시기, 나머지는 나누기
const paFixPick=(S,p,t)=>t!=null&&t!==p.id&&t!==p.mate&&S.P.some(q=>q.id===t)?t:null;
const paFixAct=a=>a==='t'?'t':'s';
// 방금(지난 라운드) 혼자 마신 사람 = 이번 라운드 낯선 잔에 못 낌
const paOut=(S,p)=>!!S.hist.length&&S.hist[S.hist.length-1].act[p.id]==='t';
// 짝 짓기: 서로 고른 둘(mut)이 먼저, 남은 사람은 섞어서 방금 짝이 아닌 사람끼리 낯선 잔(str). 한 번만 불러 그 결과를 paPlay에 넘긴다
function paMatch(S,pick){
  const pk={};for(const p of S.P)pk[p.id]=paFixPick(S,p,pick[p.id]);
  const mut=[];for(let i=0;i<S.n;i++)for(let j=i+1;j<S.n;j++){const a=S.P[i].id,b=S.P[j].id;if(pk[a]===b&&pk[b]===a)mut.push([a,b])}
  const used=new Set(mut.flat()),left=shuffle(S.P.filter(p=>!used.has(p.id)&&!paOut(S,p)),S.R),str=[];
  while(left.length>1){const a=left.shift(),j=left.findIndex(q=>q.id!==a.mate);if(j>=0)str.push([a.id,left.splice(j,1)[0].id])} // shortcut: 앞에서부터 짝짓기라 드물게 한 명 더 남을 수 있음
  return{pick:pk,mut,str,pairs:mut.concat(str)};
}
const paLead=(S,p)=>S.P.filter(q=>q!==p).reduce((a,b)=>b.chips>a.chips?b:a);
// 봇 짝 고르기(공개 기록만): '그 사람이 나를 고를 가능성' × '짝이 됐을 때 값'이 큰 사람. 방금 짝은 못 고른다.
// 가능성: 지난번 나를 고름·내가 고름·전에 내가 그 사람과 나눔은 올린다.
// 값: 기록(지킴·배신), 방금 배신, 나를 배신함. 의리·겁쟁이·신중은 나를 배신한 사람을 안 고르고, 겁쟁이·신중은 배신 기록이 있는 사람도 피한다(없으면 쉼 → 낯선 잔)
function paPickBot(S,p,said=[]){
  const R=S.R,t=p.type,last=S.hist[S.hist.length-1],mem=S.mem[p.id],lead=paLead(S,p),k=S.round+1;
  let best=null,bs=-1e9;
  for(const q of S.P){if(q===p||q.id===p.mate)continue;
    const m=mem[q.id];
    if(m==='t'&&(t==='loyal'||t==='coward'||t==='safe'))continue;
    if(q.bet>0&&(t==='coward'||(t==='safe'&&paTrust(q)<.75)))continue;
    let w=1,ev=5*paTrust(q)-1-q.bet*(t==='greedy'||t==='fox'?.5:1);
    if(last){
      if(last.pick[p.id]===q.id)w+=1;
      if(last.pick[q.id]===p.id)w+=1.2;
      if(last.act[q.id]==='t')ev-=1.5;                                             // 방금 배신한 사람
    }
    if(S.mem[q.id][p.id]==='s')w+=t==='loyal'?1.5:1;                               // 내가 전에 그 사람과 나눔 → 나를 다시 고를 것
    for(const x of said)if(x.id===q.id)w+=x.tgt===p.id?(q.type==='fox'||q.type==='bluff'?.8:2):(q.type==='fox'||q.type==='bluff'?0:-1); // 한마디(여우·허세는 반쯤 거짓)
    if(m==='t')ev-=2;
    if(t==='greedy'&&q.bet===0&&q.kept>=1)ev+=.8;                                  // 욕심: 늘 지킨 사람을 노림
    if(t==='fox'&&q===lead&&k>=3)ev+=.8;                                           // 여우: 1등 곁으로
    const s=Math.max(.1,w)*Math.max(.1,ev)*(1+(R()-.5)*(t==='bluff'?1.2:.4));
    if(s>bs){bs=s;best=q}
  }
  return best?best.id:null;
}
// 마지막이 확실한 판(8라운드)에서, p가 짝 q를 '혼자 마시기'로 이기면 동점·뒤짐이 1등으로 바뀌는지(공개 칩·기록만)
function paRival(S,p,q){
  const b=o=>o.bet?0:PA_CLEAN,w=PA_CUP.mut+2,top=Math.max(-99,...S.P.filter(o=>o!==p&&o!==q).map(o=>o.chips+b(o)+2));
  return p.chips+b(p)<=q.chips+b(q)&&p.chips+w>top&&p.chips+w>q.chips+PA_HURT+b(q);
}
// 봇 행동(st = 낯선 잔): 겁쟁이 늘 나눔, 의리는 받은 대로 갚기, 신중은 마지막 판에 짝이 나를 배신해 1등이 될 수 있을 때만 혼자,
// 욕심은 5라운드부터 늘 지킨 상대에게 가끔 가지기, 8라운드면 이미 배신했거나 짝보다 뒤질 때 가짐(다른 욕심쟁이와는 서로 손해라 나눔),
// 여우는 4라운드부터 배신 없는 칩 1등 상대·마지막 판 맞수에게 가지기, 허세는 가끔 무작위,
// 계산은 '지금 더 얻는 칩(둘 다 혼자면 −2)'과 '앞으로 짝을 잃는 손해 + 보너스'를 견주고 마지막 판엔 맞수 짝을 노린다
// (배신형 봇이 일찍·자주 배신하면 스스로 약해져 '믿을 만한 봇만 고르는 사람'이 8명 29%였다 → 빈도를 낮춤, 12-07)
// (12-07 둘 다 혼자 −2로 바꾼 뒤: 여우가 일찍부터 1등을 노리면 여우끼리 함께 잃어 '늘 나누기'가 여우 셋 판 54% → 4라운드부터·배신 없는 1등만(3라운드면 43%),
//  허세 8%면 조커 셋 판 44% → 4%, 욕심이 8라운드마다 가지면 보너스를 잃어 봇끼리 1위가 25→12% → 이미 배신했거나 뒤질 때만, 신중이 낯선 잔의 처음 보는 사람을 배신하던 것(노아 셋 판 93%)은 뺌)
function paActBot(S,p,q,st){
  const R=S.R,t=p.type,k=S.round+1,m=S.mem[p.id][q.id],tr=paTrust(q),last=k>=PA_MAX;
  if(t==='coward')return's';
  if(m==='t')return t==='bluff'||t==='greedy'?(R()<.5?'t':'s'):'t';
  if(t==='safe')return last&&paRival(S,q,p)?'t':'s';
  if(t==='loyal')return's';
  if(t==='greedy')return(last&&q.type!=='greedy'&&(p.bet>0||p.chips+PA_CLEAN<=q.chips+(q.bet?0:PA_CLEAN)))||(k>=5&&q.type!=='greedy'&&q.bet===0&&q.kept>=2&&R()<.15)?'t':'s';
  if(t==='fox'){const L=paLead(S,p);return(last&&paRival(S,p,q))||(q===L&&q.chips>p.chips&&q.bet===0&&k>=4)?'t':'s'}
  if(t==='bluff')return R()<.04?'t':'s';
  return(last&&paRival(S,p,q))||tr*2-(1-tr)*(PA_BOTH+PA_HURT)>paFuture(k)*3*.7+(p.bet?0:PA_CLEAN)?'t':'s'; // 계산
}
// 봇 고르기 + 고르기 전 한마디: 봇 k명이 먼저 고르고 '누구를 고를지' 말한다(여우·허세는 반쯤, 욕심은 가끔 거짓).
// 나머지 봇은 그 말을 듣고 고른다(사람과 같은 정보)
const PA_LIE={fox:.5,bluff:.5,greedy:.2};
function paBotPicks(S,k){
  const sp=shuffle(S.P.filter(p=>!p.me&&p.type!=='human'),S.R).slice(0,k),pick={}; // 사람 자리(온라인)는 봇이 대신 고르거나 말하지 않음
  const ann=sp.map(p=>{let t=pick[p.id]=paPickBot(S,p);
    if(t&&S.R()<(PA_LIE[p.type]||0)){const o=S.P.filter(q=>q!==p&&q.id!==t&&q.id!==p.mate);t=o[Math.floor(S.R()*o.length)].id}
    return{id:p.id,tgt:t}});
  for(const p of S.P)if(!p.me&&p.type!=='human'&&!(p.id in pick))pick[p.id]=paPickBot(S,p,ann);
  return{pick,ann};
}
function paPlay(S,m,act){
  const ac={},gain={};for(const p of S.P){gain[p.id]=0;p.mate=null;if(m.pick[p.id])paGet(S,m.pick[p.id]).voted++}
  const sc=new Set(m.str.flat());
  for(const[a,b]of m.pairs){const x=paFixAct(act[a]),y=paFixAct(act[b]),[ga,gb]=paPay(x,y,sc.has(a)?PA_CUP.str:PA_CUP.mut),A=paGet(S,a),B=paGet(S,b);
    ac[a]=x;ac[b]=y;gain[a]=ga;gain[b]=gb;A.chips+=ga;B.chips+=gb;A.paired++;B.paired++;A.mate=b;B.mate=a;
    if(x==='s')A.kept++;else A.bet++;if(y==='s')B.kept++;else B.bet++;
    if(x==='s'&&y==='t')A.hurt++;if(y==='s'&&x==='t')B.hurt++;
    S.mem[a][b]=y;S.mem[b][a]=x}
  const r={k:S.round+1,pick:m.pick,mut:m.mut,str:m.str,pairs:m.pairs,act:ac,gain};S.hist.push(r);S.round++;return r;
}
// 끝: 배신 0번인 사람에게 보너스(한 번만). 순위는 칩 많은 순, 같으면 배신이 적은 사람, 그다음 다른 사람에게 더 많이 골라진 사람, 그래도 같으면 추첨
// ('짝이 된 서로 다른 사람 수'로 깨 보니 4명은 모두 세 사람을 다 만나 동점이 27% 그대로였다)
function paEnd(S){if(S.bonus)return S.bonus;S.bonus={};for(const p of S.P){S.bonus[p.id]=p.bet?0:PA_CLEAN;p.chips+=S.bonus[p.id]}return S.bonus}
const paCmp=(a,b)=>b.chips-a.chips||a.bet-b.bet||b.voted-a.voted; // 0이면 추첨
const paRank=S=>shuffle(S.P.slice(),S.R).sort(paCmp).map(p=>p.id);
function paBotActs(S,m,act){const st=new Set(m.str.flat());for(const[a,b]of m.pairs)for(const[x,y]of[[a,b],[b,a]])if(!(x in act))act[x]=paActBot(S,paGet(S,x),paGet(S,y),st.has(x));return act}
function paSim(R,players){
  const S=paNew(R,players);
  while(S.round<S.rounds){const{pick}=paBotPicks(S,S.round?1:2);for(const p of S.P)if(p.me)pick[p.id]=paPickBot(S,p);const m=paMatch(S,pick);paPlay(S,m,paBotActs(S,m,{}))}
  paEnd(S);return S;
}
// 판 기록(12-08): 비밀이던 라운드 수, 라운드마다 짝과 잔(나눔·혼자, 낯선 잔 표시), 고른 사람을 거짓으로 말한 봇. anns[k-1]=그 라운드 한마디. nm(id)=부를 이름
function paReview(S,nm,anns=[]){
  const L=[`이번 판은 ${S.rounds}라운드(6~8 중 비밀)`],A=a=>a==='t'?'혼자':'나눔';
  for(const x of S.hist){const st=new Set(x.str.map(p=>p.join())),items=x.pairs.map(([a,b])=>`${st.has([a,b].join())?'낯선 ':''}${nm(a)}·${nm(b)} ${A(x.act[a])}/${A(x.act[b])}`);
    const lie=(anns[x.k-1]||[]).filter(a=>a.tgt&&x.pick[a.id]!==a.tgt).map(a=>`${nm(a.id)}(${nm(a.tgt)}라더니 ${x.pick[a.id]?nm(x.pick[a.id]):'안 고름'})`);
    let cur=`${x.k}R`;for(const it of[...(items.length?items:['짝 없음']),...(lie.length?['거짓말:',...lie]:[])]){if((cur+' '+it).length>60){L.push(cur);cur='   '+it}else cur+=' '+it}L.push(cur)}
  return L.slice(0,40);
}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const paTie=(S,o)=>{const c=paCmp,P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
const EXPORT={paTie,PA_START,paReview,PA_MIN,PA_MAX,PA_CLEAN,PA_CUP,PA_HURT,PA_BOTH,paOut,paPay,paNew,paGet,paTrust,paFuture,paFixPick,paFixAct,paMatch,paLead,paPickBot,paRival,paActBot,paBotPicks,paPlay,paEnd,paCmp,paRank,paBotActs,paSim};
// CORE END

const PA_IC='<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="#e0c180" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3h8l-.6 6.2A3.4 3.4 0 0 1 12 12.4a3.4 3.4 0 0 1-3.4-3.2z"/><path d="M12 12.4V19M8.5 20.5h7"/></g><path d="M8.5 6.6h7" stroke="#e0c180" stroke-width="1" opacity=".55"/></svg>';
const PA_CHEERS='<svg viewBox="0 0 34 24" aria-hidden="true"><g fill="none" stroke="#ecd29a" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><g transform="rotate(-14 11 12)"><path d="M7 3h7l-.5 5.6A3 3 0 0 1 10.5 11.4 3 3 0 0 1 7.5 8.6z"/><path d="M10.5 11.4V18M7.5 19.5h6"/></g><g transform="rotate(14 23 12)"><path d="M20 3h7l-.5 5.6A3 3 0 0 1 23.5 11.4 3 3 0 0 1 20.5 8.6z"/><path d="M23.5 11.4V18M20.5 19.5h6"/></g></g></svg>';
// 봇 대사({n} = 부를 이름, {n이} = 조사 붙인 이름). 고르기 전 한마디는 거짓일 수 있다(여우·허세·욕심)
const PA_SAY={
  ann:{loyal:'{n}, 저랑 약속해요.',coward:'저, {n} 고를게요…',safe:'{n}, 기록이 깨끗하네요.',calc:'계산상 {n이} 맞습니다.',greedy:'{n}, 나랑 나눠요. 진짜로.',fox:'{n}, 날 믿어도 돼요.',bluff:'난 {n} 고른다! 아마도.'},
  rest:'이번엔 쉬겠습니다.',
  hurt:{loyal:'잊지 않을게요.',coward:'흑, 믿었는데요…',safe:'역시 조심했어야 했어요.',calc:'기록해 두겠습니다.',greedy:'감히 나를?',fox:'흥, 다음엔 내 차례.',bluff:'괜찮아, 다 계획이야!'},
  took:{greedy:'잔은 먼저 든 사람 거지.',fox:'미안, 1등은 견제해야지.',bluff:'하하, 농담 아니었어!',calc:'지금이 맞는 때였습니다.',safe:'먼저 지킨 겁니다.',loyal:'받은 대로 돌려드렸어요.',coward:'저, 저도 모르게…'},
  kept:{loyal:'약속은 지켰어요.',coward:'다행이다…',safe:'안전하게 한 잔.',calc:'예상대로입니다.',greedy:'이번만 나눈 거야.',fox:'좋아, 아직은 친구.',bluff:'봤지? 난 믿을 만해!'},
};
const paSg=n=>n>0?'+'+n:n<0?'−'+(-n):'0';
const paBot=id=>BOTS.find(b=>b.id===id);

LS.register({
  id:'pact',title:'약속의 잔',cat:'main',players:8,range:[4,8],
  sim(R,players){const S=paSim(R,players),score={};for(const p of S.P)score[p.id]=p.chips;const o=paRank(S);return{order:o,tie:paTie(S,o),score}},
  desc:'서로 고른 둘이 짝. 잔을 나눌지 혼자 마실지 몰래 골라요.',
  goal:"믿을 짝과 잔을 나눠 칩 모으기",core:["라운드마다 잔을 나눌 사람을 몰래 골라요. 서로 고르면 약속 짝(큰 잔).","짝끼리 몰래 나누기·혼자 마시기. 둘 다 나누면 득, 둘 다 혼자면 −2.","혼자 마신 쪽이 더 받지만, 다음 라운드엔 낯선 잔에 못 껴요."],
  // 참고표 창(index.html이 띄움): 칸 숫자는 paPay에서 바로 만든다
  ref:[['약속 짝',PA_CUP.mut],['낯선 잔',PA_CUP.str]].map(([t,c])=>`<h4>${t} (잔 ${c})</h4><table><tr><th></th><th>짝 나눔</th><th>짝 혼자</th></tr>${[['s','나 나눔'],['t','나 혼자']].map(([x,n])=>`<tr><th>${n}</th>${['s','t'].map(y=>`<td>${paPay(x,y,c).map(v=>v<0?'−'+-v:'+'+v).join(' / ')}</td>`).join('')}</tr>`).join('')}</table>`).join('')+
    `<p class="mu">칸 안 = 내 칩 / 짝 칩</p><ul><li>짝이 없으면(홀수) 0칩이에요.</li><li>방금 혼자 마신 사람은 다음 라운드 낯선 잔에 못 껴요. 서로 골라야 짝이 돼요.</li><li>끝까지 배신(혼자 마시기) 0번이면 +${PA_CLEAN}칩. 라운드는 ${PA_MIN}~${PA_MAX} 중 비밀이에요.</li></ul>`,
  rules:`<ol><li>모두 칩 ${PA_START}개로 시작해요. 라운드마다 모두 몰래 <b>잔을 나눌 사람 1명</b>을 골라요. <b>방금 짝</b>과는 다음 라운드에 다시 짝이 될 수 없어요.</li>
<li><b>서로 고른 두 사람</b>은 <b>약속 짝</b>(잔 ${PA_CUP.mut}). 못 만난 사람끼리는 무작위로 <b>낯선 잔</b> 짝(잔 ${PA_CUP.str}). 사람 수가 홀수면 한 명은 0칩.</li>
<li>짝끼리 몰래 <b>나누기</b> 또는 <b>혼자 마시기</b>를 골라요.</li>
<li>둘 다 나누면 <b>잔 크기만큼</b>씩(약속 +${PA_CUP.mut}, 낯선 +${PA_CUP.str}). 한쪽만 혼자 마시면 그쪽 <b>잔+2</b>(+${PA_CUP.mut+2}·+${PA_CUP.str+2}), 나눈 쪽 <b>+${PA_HURT}</b>. 둘 다 혼자 마시면 <b>−${PA_BOTH}</b>씩.</li>
<li><b>방금 혼자 마신 사람</b>은 다음 라운드에 <b>낯선 잔에 못 껴요</b>. 누가 서로 골라 줘야 짝이 되고, 아니면 0칩.</li>
<li>누가 누구를 골랐는지와 결과는 모두 공개돼요. 얼굴 아래에 <b>지킴·배신</b> 기록이 쌓여요.</li>
<li>${PA_MIN}~${PA_MAX}라운드 중 언제 끝날지는 비밀이에요. 끝까지 배신 0번이면 <b>+${PA_CLEAN}칩</b>. 칩이 많은 순(같으면 배신이 적은 사람 → 남에게 더 많이 골라진 사람 → 추첨).</li></ol>`,
  intro:{kick:'GAME 14',slides:[
    {art:`<div class="tcard"><div class="kick">GAME 14</div><div class="tt serif">약속의 잔</div><div class="ts">MAIN GAME · 참가자 8인</div><div class="ln2"></div></div>`,line:'열네 번째 게임을 소개하겠습니다.'},
    {art:`<div class="pact-demo"><div class="pact-dr">${mono(paBot('loyal'))}<span class="pact-ar pact-ok">⇄</span>${mono(paBot('calc'))}<b>약속 짝</b></div><div class="pact-dr" style="animation-delay:.25s">${mono(paBot('fox'))}<span class="pact-ar">→</span>${mono(paBot('salt'))}<i>못 만남 → 낯선 잔</i></div></div>`,
     line:'매 라운드, 모두 몰래 잔을 나눌 사람을 한 명 고릅니다.',memo:'서로 고르면 약속 짝. 못 만난 사람끼리는 낯선 잔으로 묶습니다. 방금 짝은 다시 고를 수 없습니다.'},
    {art:`<div class="pact-demo pact-row2"><div class="pact-ch"><span>${PA_CHEERS}</span><b>나누기</b></div><div class="pact-ch pact-chT" style="animation-delay:.15s"><span>${PA_IC}</span><b>혼자 마시기</b></div></div>`,
     line:'짝이 되면 둘이 몰래 고릅니다. 잔을 나눌지, 혼자 마실지.',memo:'둘이 동시에 고르고, 동시에 공개합니다.'},
    {art:`<table class="pact-tb"><tr><th></th><th>짝 나눔</th><th>짝 혼자</th></tr><tr><th>나 나눔</th><td class="pact-g">+3 / +3</td><td class="pact-x">+1 / +5</td></tr><tr><th>나 혼자</th><td class="pact-y">+5 / +1</td><td class="pact-x">−2 / −2</td></tr></table>`,
     line:'약속 짝이 둘 다 나누면 3칩씩. 한쪽만 혼자 마시면 그쪽이 5칩, 나눈 쪽은 1칩입니다.',memo:'둘 다 혼자 마시면 2칩씩 잃습니다. 낯선 잔은 1칩 작습니다(나누면 2칩, 혼자 4칩).'},
    {art:`<div class="pact-demo pact-row2"><div class="pact-p pact-dp">${mono(paBot('loyal'))}<div class="pact-nm">${esc(paBot('loyal').name)}</div><div class="pact-c"><b>19</b>칩</div><div class="pact-rec"><span>지킴 <b class="pact-k">3</b></span><span>배신 <b>0</b></span></div></div><div class="pact-p pact-dp" style="animation-delay:.15s">${mono(paBot('fox'))}<div class="pact-nm">${esc(paBot('fox').name)}</div><div class="pact-c"><b>17</b>칩</div><div class="pact-rec"><span>지킴 <b class="pact-k">2</b></span><span>배신 <b class="pact-bd">1</b></span></div></div></div>`,
     line:'누가 누구를 골랐는지, 누가 혼자 마셨는지 모두 공개됩니다.',memo:'방금 혼자 마신 사람은 다음 라운드에 낯선 잔에 끼지 못합니다. 서로 골라 줘야 짝이 됩니다.'},
    {art:`<div class="tlw"><div class="castrow">${CAST.map(p=>mono(p)).join('')}</div><div class="kick">PLAYERS 8</div></div>`,line:'라운드는 여섯에서 여덟 사이, 언제 끝날지는 비밀입니다. 그럼, 게임을 시작하겠습니다.',memo:`끝까지 배신이 0번인 사람은 칩 ${PA_CLEAN}개를 더 받습니다. 모두 칩 ${PA_START}개로 시작합니다.`},
  ]},
  css:`.pact-top{display:flex;align-items:center;gap:8px;border:1px solid var(--line);border-radius:12px;padding:7px 10px;margin:2px 0 10px;font-size:13px;min-height:46px;background:linear-gradient(180deg,rgba(236,210,154,.07),rgba(236,210,154,0))}
.pact-top svg{width:22px;height:22px;flex:none}
.pact-top b{color:var(--gold2)}
.pact-top .pact-r{margin-left:auto;text-align:right;font-size:12px;color:var(--mu);line-height:1.3;flex:none}
.pact-top .pact-r b{font-size:16px}
.pact-ps{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:18px 6px;margin:12px 0 10px}
.pact-p{position:relative;border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:10px 2px 9px;text-align:center;background:linear-gradient(180deg,#17171c,#0e0e12);color:inherit;font:inherit;width:100%;min-width:0;min-height:100px;transition:border-color .2s,box-shadow .2s,opacity .3s}
button.pact-p{border-color:var(--line)}
.pact-p .mono{margin:0 auto 2px}
.pact-nm{font-size:11.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 2px}
.pact-c{font-size:11px;color:var(--mu);line-height:1.3}.pact-c b{color:var(--gold2);font-size:13px}
.pact-rec{font-size:11px;line-height:1.3;color:var(--mu);margin-top:1px}
.pact-rec span{display:block}.pact-rec b{color:var(--tx)}
.pact-rec b.pact-k{color:var(--grn)}.pact-rec b.pact-bd{color:var(--red)}
.pact-p.pact-me{border-color:rgba(236,210,154,.5)}
.pact-p.pact-sel{border-color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.35),0 0 18px rgba(201,164,92,.35)}
.pact-p.pact-solo{opacity:.5}
.pact-to{position:absolute;top:-9px;left:1px;display:flex;align-items:center;gap:1px;font-size:11px;color:var(--mu);background:#0c0c10;border-radius:9px;padding:0 3px 0 2px;line-height:18px}
.pact-to .mono{margin:0}
.pact-a{position:absolute;bottom:-9px;left:50%;transform:translateX(-50%);font-size:11px;font-weight:900;border-radius:6px;padding:0 5px;line-height:17px;white-space:nowrap}
.pact-a.pact-as{background:var(--gold2);color:#1a140a}
.pact-a.pact-ah{background:#2a1416;color:var(--red);box-shadow:0 0 0 1px var(--red)}
.pact-a.pact-at{background:var(--crim);color:#fff}
.pact-pr{grid-column:span 2;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;padding:4px;border:1px solid rgba(236,210,154,.5);border-radius:13px;background:radial-gradient(ellipse at 50% 0,rgba(236,210,154,.14),rgba(236,210,154,0) 70%);position:relative;min-width:0}
.pact-pr.pact-mine{border-color:var(--gold2);box-shadow:0 0 22px -6px rgba(236,210,154,.7)}
.pact-pr .pact-p{min-height:92px}
.pact-cup{position:absolute;left:50%;top:-10px;transform:translateX(-50%);width:28px;height:19px;background:var(--bg);border-radius:8px;display:grid;place-items:center;z-index:1}
.pact-cup svg{width:24px;height:17px}
.pact-pr.pact-str{border:1px dashed rgba(255,255,255,.3);background:none}
.pact-pr.pact-str.pact-mine{border-color:rgba(236,210,154,.75);box-shadow:none}
.pact-tag{position:absolute;left:50%;top:-9px;transform:translateX(-50%);font-size:11px;font-weight:800;color:var(--mu);background:var(--bg);border-radius:8px;padding:0 6px;line-height:17px;white-space:nowrap;z-index:1}
.pact-p.pact-off{opacity:.45}
.pact-a.pact-am{background:#1c1c22;color:var(--mu);box-shadow:0 0 0 1px var(--line)}
.pact-bar small{display:block;font-size:11px;font-weight:700;opacity:.75;margin-top:1px}
.pact-demo{display:grid;gap:14px;justify-items:center}
.pact-row2{grid-auto-flow:column;gap:14px}
.pact-dr{display:flex;align-items:center;gap:8px;animation:fin .4s backwards}
.pact-dr .mono{width:40px;height:40px;font-size:16px}
.pact-ar{font-size:20px;color:var(--mu);font-weight:900}.pact-ar.pact-ok{color:var(--gold2)}
.pact-dr b{font-size:14px;color:var(--gold2);margin-left:4px}.pact-dr i{font-style:normal;font-size:12px;color:var(--mu);margin-left:4px}
.pact-ch{display:grid;justify-items:center;gap:6px;border:1px solid var(--line);border-radius:14px;padding:14px 12px;min-width:104px;background:linear-gradient(180deg,#18181e,#0f0f13);animation:fin .4s backwards}
.pact-ch span svg{width:44px;height:32px}.pact-ch b{font-size:15px;color:var(--gold2)}
.pact-chT{border-color:rgba(210,58,72,.55)}.pact-chT b{color:#f0a0a8}
.pact-dp{width:92px;animation:fin .4s backwards}
.pact-tb{border-collapse:separate;border-spacing:4px;font-size:13px}
.pact-tb th{font-size:12px;color:var(--mu);font-weight:700;padding:2px 4px}
.pact-tb td{border:1px solid var(--line);border-radius:9px;padding:9px 10px;font-weight:900;text-align:center;white-space:nowrap}
.pact-tb .pact-g{color:var(--gold2);background:rgba(236,210,154,.1)}.pact-tb .pact-y{color:var(--grn)}.pact-tb .pact-x{color:var(--red)}
@media (max-height:740px){.pact-p{min-height:0;padding:9px 2px 8px}.pact-pr .pact-p{min-height:0}.pact-ps{gap:15px 6px;margin:10px 0 8px}.pact-top{min-height:0;padding:5px 10px;margin-bottom:8px}.pact-p>.mono{width:26px;height:26px;font-size:12px}}`,
  async play(ctx){
    const S=paNew(ctx.R,ctx.players,await ctx.hs('rn')),me=S.P.find(p=>p.me),info=id=>ctx.players.find(p=>p.id===id);
    ctx.body.innerHTML=`<div class="pact-top"></div><div class="pact-ps"></div>`;
    ctx.body.appendChild(ctx.talk);
    const top=ctx.body.querySelector('.pact-top'),ps=ctx.body.querySelector('.pact-ps');
    const call=id=>{const n=info(id).name;return n==='나'?'당신':n}; // 딜러가 부르는 이름
    const tag=id=>id==='me'&&info(id).name==='나'?'당신':info(id).name+' 님'; // 봇이 부르는 이름
    const line=async(id,t)=>{ctx.say(id,t);await ctx.wait(900+t.length*40)}; // 읽을 틈: 0.9초 + 글자당 0.04초
    const head=(html,right)=>{top.innerHTML=`${PA_IC}<div>${html}</div>${right!=null?`<div class="pact-r">${right}</div>`:''}`};
    const myChips=()=>`내 ${ctx.ico('chip',null,'칩')}<br><b>${me.chips}</b>`;
    // 얼굴 칸: o.to=고른 사람(짝 못 됨), o.badge=[글, 클래스], o.solo=짝 없음(흐리게), o.off=방금 짝(못 고름)
    const card=(p,o={})=>{const q=info(p.id),btn=o.pickable&&!p.me&&!o.off;if(o.off)o={...o,badge:['방금 짝','pact-am']};else if(o.pk&&paOut(S,p))o={...o,badge:['낯선 잔 ✕','pact-am']};
      let bd='';if(o.to)bd+=`<span class="pact-to">→${mono(info(o.to),1)}</span>`;if(o.badge)bd+=`<span class="pact-a ${o.badge[1]}">${o.badge[0]}</span>`;
      const cls='pact-p'+(p.me?' pact-me':'')+(o.sel===p.id?' pact-sel':'')+(o.solo?' pact-solo':'')+(o.off?' pact-off':'');
      const inner=`${bd}${mono(q)}<div class="pact-nm">${esc(q.name)}</div><div class="pact-c">${ctx.ico('chip',null,'칩')} <b>${p.chips}</b></div><div class="pact-rec"><span>지킴 <b class="pact-k">${p.kept}</b></span><span>배신 <b class="${p.bet?'pact-bd':''}">${p.bet}</b></span></div>`;
      return btn?`<button class="${cls}" data-pa="${esc(p.id)}" aria-label="${esc(q.name)} 고르기">${inner}</button>`:`<div class="${cls}">${inner}</div>`};
    // 고르기: {pk, sel, pickable, prev=지난 라운드 고름(→)} · 짝 공개: {pairs=약속 짝, str=낯선 잔, pick} · 잔 공개: {pairs, str, pick, r} · 끝: {pairs:[], bonus}
    const draw=(o={})=>{
      if(!o.pairs){ps.innerHTML=S.P.map(p=>card(p,{...o,to:o.prev&&o.prev[p.id],off:o.pk&&p.id===me.mate})).join('');return}
      const stS=new Set(o.str||[]),all=o.pairs.concat(o.str||[]),inP=new Set(all.flat()),prs=all.sort((a,b)=>b.includes('me')-a.includes('me'));
      const badge=id=>{if(o.r&&o.r.act[id]){const a=o.r.act[id],g=o.r.gain[id],y=o.r.act[o.r.pairs.find(pr=>pr.includes(id)).find(x=>x!==id)];return[`${a==='s'?'나눔':'혼자'} ${paSg(g)}`,a==='t'?'pact-at':y==='t'?'pact-ah':'pact-as']}
        return o.bonus&&o.bonus[id]?[`보너스 +${o.bonus[id]}`,'pact-as']:null};
      ps.innerHTML=prs.map(pr=>`<div class="pact-pr${stS.has(pr)?' pact-str':''}${pr.includes('me')?' pact-mine':''}">${stS.has(pr)?'<span class="pact-tag">낯선 잔</span>':`<span class="pact-cup">${PA_CHEERS}</span>`}${pr.map(id=>card(paGet(S,id),{badge:badge(id)})).join('')}</div>`).join('')
        +S.P.filter(p=>!inP.has(p.id)).map(p=>card(p,{solo:!o.bonus,to:o.pick&&o.pick[p.id],badge:badge(p.id)})).join('');
    };
    const annText=a=>{if(!a.tgt)return PA_SAY.rest;const n=tag(a.tgt);return PA_SAY.ann[paGet(S,a.id).type].replace('{n이}',jo(n,'이','가')).replace('{n}',n)};
    draw();head('잔을 나눌 <b>한 사람</b>을 고르는 게임',myChips());
    ctx.card({kick:'GAME 14',big:'약속의 잔',sm:`${PA_MIN}~${PA_MAX}라운드 · 칩 ${PA_START}개로 시작`});
    await ctx.wait(1900);
    const anns=[]; // 라운드마다 봇 한마디(판 기록에서 거짓말 찾기)
    // 온라인: 값은 자리 번호로 주고받음(-1=안 고름). 고르기·잔은 모두 몰래 동시에(secret, 내 것부터), 봇 결정은 방장 기기만
    const ix=id=>S.P.findIndex(p=>p.id===id),pid_=i=>i<0?null:S.P[i].id,seat=(v,lo=0)=>Number.isInteger(v)&&v>=lo&&v<S.n;
    const pkOk=p=>v=>v===-1||seat(v)&&S.P[v]!==p&&S.P[v].id!==p.mate,aOk=v=>v==='s'||v==='t';
    for(;;){
      const k=S.round+1;
      ctx.pill(`${k}라운드`);ctx.picked(null);
      // 봇은 지난 기록과 한마디만 보고 미리 고른다(내 선택과 동시) → 한마디는 그 선택을 말하거나 거짓말. 한마디(누가·누구를)는 심판 값으로 공개
      let pre={};
      const av=await ctx.act(null,'n'+k,()=>{const b=paBotPicks(S,k===1?2:1);pre=b.pick;return b.ann.flatMap(a=>[ix(a.id),ix(a.tgt)])},
        {ok:v=>Array.isArray(v)&&v.length%2===0&&v.length<=4&&v.every((x,j)=>j%2?seat(x,-1)&&x!==v[j-1]:seat(x)&&!S.P[x].me&&S.P[x].type!=='human')});
      const ann=[];for(let j=0;j<av.length;j+=2)ann.push({id:S.P[av[j]].id,tgt:pid_(av[j+1])});anns.push(ann);
      const prev=k>1?S.hist[k-2].pick:null; // 누가 누구를 골랐는지는 공개 → 고르는 동안에도 보여 준다
      draw({pk:1,prev});head('잔을 나눌 <b>한 사람</b>을 고르세요',myChips());
      await line(null,k===1?'1라운드. 잔을 나눌 사람을 한 명 고르십시오.':`${k}라운드. 다시 잔을 나눌 사람을 고르십시오.`);
      for(const a of ann)await line(a.id,annText(a));
      const mine=await ctx.act(me.id,'p'+k,ctx.auto?async()=>{await ctx.wait(100);return ix(paPickBot(S,me,ann))}:()=>ctx.input(res=>{
        let sel=null;const others=S.P.filter(p=>!p.me&&p.id!==me.mate);
        const redraw=()=>{draw({pk:1,pickable:true,sel,prev});
          ctx.bar.innerHTML=`<button class="btn ghost">아무나</button><button class="btn"${sel?'':' disabled'}>${sel?esc(info(sel).name)+' 고르기':'얼굴을 누르세요'}</button>`;
          ctx.bar.children[0].onclick=()=>res(ix(others[Math.floor(Math.random()*others.length)].id));
          ctx.bar.children[1].onclick=()=>{if(sel)res(ix(sel))}};
        ps.onclick=e=>{const b=e.target.closest('button[data-pa]');if(!b)return;sel=b.dataset.pa;redraw()};
        ctx.hint(paOut(S,me)?'방금 혼자 마셔서 이번엔 낯선 잔에 못 껴요. 서로 골라야 짝이 돼요.':prev?'방금 짝은 못 골라요. →는 지난 라운드에 고른 사람.':`서로 고르면 약속 짝(+${PA_CUP.mut}). 못 만나면 낯선 잔(+${PA_CUP.str}).`);redraw();
      }),{secret:true,ok:pkOk(me)});
      ps.onclick=null;ctx.hint('');ctx.bar.innerHTML='';
      const pick={me:paFixPick(S,me,pid_(mine))};
      draw({pk:1,sel:pick.me,prev});head(`<b>${esc(info(pick.me).name)}</b> 고름 · 다른 사람들이 고르는 중…`,myChips());
      // 몰래 고르기: 내가 고른 뒤 남은 사람이 한 명씩 ✓ → 모두 고르면 공개(온라인 친구 기기는 모두 낸 뒤 한꺼번에).
      //  생각 시간 무작위는 f를 부를 때 먼저 뽑음(혼자 할 때 ctx.R 순서 그대로). 사람 자리가 시간이 지나 봇이 되면 그때 계산
      ctx.picked('me');let ch=Promise.resolve();
      await Promise.all(S.P.filter(p=>!p.me).map(p=>ctx.act(p.id,'p'+k,()=>{const ms=600+ctx.R()*400;return ch=ch.then(()=>ctx.think(p.id,ms)).then(()=>ix(p.id in pre?pre[p.id]:paPickBot(S,p,ann)))},{secret:true,ok:pkOk(p)})
        .then(v=>{pick[p.id]=pid_(v);ctx.picked(p.id)})));
      // 낯선 잔 짝(무작위)은 심판 값으로: 자리 번호 둘씩. 서로 고른 짝·방금 혼자 마신 사람이 아니고, 방금 짝끼리가 아닌지 검사
      const m=paMatch(S,pick),used=new Set(m.mut.flat()),sv=await ctx.act(null,'m'+k,()=>m.str.flat().map(ix),{ok:v=>Array.isArray(v)&&v.length%2===0&&new Set(v).size===v.length
        &&v.every((x,j)=>seat(x)&&!used.has(S.P[x].id)&&!paOut(S,S.P[x])&&(j%2===0||S.P[v[j-1]].mate!==S.P[x].id))});
      m.str=[];for(let j=0;j<sv.length;j+=2)m.str.push([S.P[sv[j]].id,S.P[sv[j+1]].id]);m.pairs=m.mut.concat(m.str);
      const mp=m.pairs.find(pr=>pr.includes('me')),pid=mp&&mp.find(id=>id!=='me'),pq=pid&&paGet(S,pid),mst=!!mp&&m.str.includes(mp),cup=mst?PA_CUP.str:PA_CUP.mut;
      draw({pairs:m.mut,str:m.str,pick:m.pick});ctx.turn(null,'짝 공개');
      if(mp)head(`${mst?'낯선 잔 · ':''}<b>${esc(jo(info(pid).name,'과','와'))}</b> ${mst?'':'약속 '}짝 · 지킴 ${pq.kept} · 배신 ${pq.bet}`,myChips());
      else{head('짝이 없어요 · 이번 라운드 0칩',myChips());ctx.flash('짝 없음','bad','이번 라운드 0칩')}
      const cnt=m.mut.length?`약속 짝 ${m.mut.length}쌍`+(m.str.length?`, 낯선 잔 ${m.str.length}쌍. `:'. '):m.str.length?'서로 고른 사람이 없어 모두 낯선 잔입니다. ':'';
      await line(null,!m.pairs.length?'짝이 된 사람이 없습니다. 모두 0칩입니다.':cnt+(mp?`${call('me')}의 짝은 ${call(pid)}입니다.`:paOut(S,me)?`${jo(call('me'),'은','는')} 방금 혼자 마셔 낯선 잔에 못 낍니다.`:`${jo(call('me'),'은','는')} 짝이 없습니다.`));
      const act={};
      if(m.pairs.length){
        ctx.picked(null);
        // 잔 고르기도 모든 자리가 같은 이름으로 몰래 냄(짝 없는 자리는 바로 's', 쓰지 않음 — 모두 내야 공개되니까)
        const ck='c'+k,inP=new Set(m.pairs.flat()),am=await ctx.act(me.id,ck,!mp?()=>'s':ctx.auto?async()=>{await ctx.wait(100);return paActBot(S,me,pq,mst)}:()=>ctx.input(res=>{
            ctx.hint(`나눌지 혼자 마실지 고르세요. 둘 다 나누면 ${cup}칩씩. 혼자 마시면 더 받지만 다음 라운드 낯선 잔에 못 껴요.`);
            ctx.bar.innerHTML=`<button class="btn ghost pact-bar">혼자 마시기<small>+${cup+2} 또는 −${PA_BOTH}</small></button><button class="btn pact-bar">나누기<small>+${cup} 또는 +${PA_HURT}</small></button>`;
            ctx.bar.children[0].onclick=()=>res('t');ctx.bar.children[1].onclick=()=>res('s');
          }),{secret:true,ok:aOk});
        if(mp){act.me=am;ctx.hint('');ctx.bar.innerHTML='';ctx.picked('me')}
        // 짝이 된 봇이 한 명씩 고민 → 모두 정하면 공개('n/N명 골랐어요'는 짝 없는 사람까지 세니 차례 글을 직접 쓴다)
        const ds=m.pairs.flat().filter(id=>id!=='me');let done=mp?1:0;const all=ds.length+done;
        head(mp?`<b>${act.me==='t'?'혼자 마시기':'나누기'}</b>를 골랐어요 · 짝을 기다리는 중…`:'짝들이 잔을 고르는 중…',myChips());
        //  짝 순서대로(혼자 할 때 ctx.R 순서 그대로: 생각 시간 모두 → 봇 잔 고르기), 짝 없는 자리는 맨 뒤
        const other=id=>m.pairs.find(pr=>pr.includes(id)).find(x=>x!==id);let ch2=Promise.resolve();
        await Promise.all([...ds,...S.P.map(p=>p.id).filter(id=>id!=='me'&&!inP.has(id))].map(id=>ctx.act(id,ck,!inP.has(id)?()=>'s':()=>{const ms=600+ctx.R()*400;
          return ch2=ch2.then(()=>{ctx.turn(id,jo(info(id).name,'이','가')+' 고민 중…');return ctx.wait(ms)}).then(()=>paActBot(S,paGet(S,id),paGet(S,other(id)),m.str.some(pr=>pr.includes(id))))},{secret:true,ok:aOk})
          .then(v=>{if(!inP.has(id))return;act[id]=v;ctx.picked(id);ctx.turn(null,`${++done}/${all}명 정했어요`)})));
      }
      const r=paPlay(S,m,act);
      draw({pairs:r.mut,str:r.str,pick:r.pick,r});ctx.turn(null,'잔 공개');
      if(mp){const x=r.act.me,y=r.act[pid],g=r.gain.me,t=x==='s'?(y==='s'?'둘 다 나눔':'배신당함'):(y==='s'?'혼자 마심':'둘 다 혼자');
        head(`${t} · <b>${paSg(g)}</b>칩`,myChips());ctx.flash(t,y==='s'?'good':'bad',`${paSg(g)}칩`)}
      if(m.pairs.length){
        const tk=Object.keys(r.act).filter(id=>r.act[id]==='t');
        await line(null,!tk.length?'모든 짝이 잔을 나눴습니다.':tk.length===1?`${jo(call(tk[0]),'이','가')} 혼자 마셨습니다.`:`혼자 마신 사람이 ${tk.length}명입니다.`);
        // 한마디: 배신당한 봇 > 배신한 봇 > 반쯤은 나눈 봇 하나
        const bots=r.pairs.flat().filter(id=>id!=='me'&&paGet(S,id).type!=='human'),other=id=>r.pairs.find(pr=>pr.includes(id)).find(x=>x!==id);
        const hurt=bots.find(id=>r.act[id]==='s'&&r.act[other(id)]==='t'),took=bots.find(id=>r.act[id]==='t'&&r.act[other(id)]==='s');
        const b=hurt||took||(S.R()<.5&&bots.length?bots[Math.floor(S.R()*bots.length)]:null);
        if(b)await line(b,PA_SAY[b===hurt?'hurt':b===took?'took':'kept'][paGet(S,b).type]);
      }
      // 비밀 라운드 수: 끝났는지는 심판 값으로(6·7라운드 뒤에만 물음 — 8라운드면 늘 끝)
      const fin=S.round>=PA_MAX||S.round>=PA_MIN&&await ctx.act(null,'e'+S.round,()=>S.round>=S.rounds,{ok:v=>typeof v==='boolean'});
      if(ctx.auto)await ctx.wait(100);
      else await ctx.input(res=>{ctx.bar.innerHTML=`<button class="btn">${fin?'결과 보기':'다음 라운드'}</button>`;ctx.bar.firstChild.onclick=()=>res()});
      ctx.bar.innerHTML='';
      if(fin)break;
    }
    S.rounds=S.round; // 온라인 친구 기기는 끝나서야 앎
    // 끝: 배신 0번 보너스
    const bonus=paEnd(S),clean=S.P.filter(p=>bonus[p.id]);
    ctx.pill('끝');ctx.picked(null);draw({pairs:[],bonus});ctx.turn(null,'마지막 잔');
    head(bonus.me?`약속을 끝까지 지켰어요 · <b>+${PA_CLEAN}</b>칩`:`끝까지 배신 0번 → <b>+${PA_CLEAN}</b>칩`,myChips());
    await line(null,`${S.rounds}라운드가 마지막 잔이었습니다.`);
    await line(null,clean.length?`끝까지 약속을 지킨 ${clean.length}명에게 칩 ${PA_CLEAN}개를 드립니다.`:'끝까지 약속을 지킨 사람은 없습니다.');
    // 1위가 칩·배신까지 같으면 어떻게 정했는지 알린다(골라진 횟수 → 추첨)
    // 끝 순위(동점은 추첨)는 심판 값으로 — 온라인 기기마다 같게. 남이 보낸 순서는 칩·배신·골라진 횟수 순서가 맞는지 검사
    const o0=paRank(S),oi=await ctx.act(null,'rk',()=>o0.map(ix),{ok:v=>Array.isArray(v)&&v.length===S.n&&new Set(v).size===v.length&&v.every((i,j)=>seat(i)&&(!j||paCmp(S.P[v[j-1]],S.P[i])<=0))});
    const order=oi.map(i=>S.P[i].id),w=paGet(S,order[0]),T=order.filter(id=>{const q=paGet(S,id);return q.chips===w.chips&&q.bet===w.bet}),V=T.filter(id=>paGet(S,id).voted===w.voted);
    if(T.length>1)await line(null,V.length>1?`${V.map(call).join('·')} 모두 ${w.chips}칩, 골라진 횟수도 같아 추첨으로 ${jo(call(order[0]),'이','가')} 1위입니다.`:`${T.map(call).join('·')} 모두 ${w.chips}칩. 가장 많이(${w.voted}번) 골라진 ${jo(call(order[0]),'이','가')} 1위입니다.`);
    const score={};for(const p of S.P)score[p.id]=p.chips;
    ctx.done({order,tie:paTie(S,order),score,unit:'칩',mine:[['칩',me.chips],['지킴',me.kept+'번'],['배신',me.bet+'번'],['약속 짝',S.hist.filter(h=>h.mut.some(x=>x.includes('me'))).length+'번']],review:paReview(S,id=>id==='me'?'나':info(id).name,anns)});
  }
});
})();
