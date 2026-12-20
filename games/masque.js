(()=>{
// CORE START — 가면 무도회 규칙(화면과 상관없음, sim/masque.test.js가 이 구간을 읽는다)
// 숨은 역할: 도둑 1·탐정 1·나머지 손님. 매 라운드 모두 한 명을 몰래 찾아간다. 대화 없이 행동만으로 추리
const MQ_ROUNDS=6,MQ_START=5,MQ_FALSE=3,MQ_DET=1,MQ_VOTE=[3,6];
function mqNew(R,players){
  const n=players.length,ix=shuffle([...Array(n).keys()],R);
  const P=players.map((p,i)=>({id:p.id,type:p.type||'calc',me:!!p.me,role:i===ix[0]?'thief':i===ix[1]?'det':'guest',
    chips:MQ_START,pouch:0,out:false,clear:false,pairs:0,robbed:0,got:0}));
  const sus={},know={},book={};
  for(const a of P){sus[a.id]={};know[a.id]={};book[a.id]={};for(const b of P){sus[a.id][b.id]=0;book[a.id][b.id]=0}}
  return{R,n,round:0,P,sus,know,book,last:{},partner:{},cnt:{},hit:{},prev:{}};
}
const mqAct=S=>S.P.filter(p=>!p.out);
const mqById=(S,id)=>S.P.find(p=>p.id===id);
const mqVoteNow=S=>MQ_VOTE.includes(S.round); // 이 라운드가 끝난 뒤 고발 투표
const mqOver=S=>S.round>=MQ_ROUNDS||S.P.some(p=>p.out); // 도둑이 잡히면 바로 끝(잡혀 나가는 건 도둑뿐 — 온라인 친구 기기는 남의 가면을 몰라도 같게)
const mqOthers=(S,p)=>mqAct(S).filter(q=>q!==p);
// p가 보기에 도둑일 수 없는 사람: 억울한 고발로 공개 확인됐거나 탐정이 확인
const mqSafe=(S,p,q)=>q.clear||S.know[p.id][q.id]==='ok';
const mqThiefKnown=(S,p)=>{const k=Object.keys(S.know[p.id]).find(id=>S.know[p.id][id]==='thief');return k&&!mqById(S,k).out?k:null};
const mqTop=(arr,f)=>arr.reduce((a,b)=>f(b)>f(a)?b:a,arr[0]);
// 도둑 봇이 이번에 훔칠지(안 훔치면 손님처럼 맞방문을 노려 섞인다)
const MQ_STEAL={greedy:.9,bluff:.75,fox:.7,calc:.6,loyal:.5,safe:.45,coward:.4};
const mqBotSteal=(S,p)=>S.R()<(MQ_STEAL[p.type]||.6)*(MQ_VOTE.includes(S.round+1)&&p.type==='calc'?.6:1)*(S.n<=6?.7:1); // 적은 인원에선 더 조심
const MQ_PA={loyal:5,safe:4,calc:4,greedy:3,coward:3,bluff:2,fox:2};
// 봇이 찾아갈 사람(steal: 도둑이 이번에 훔치는지)
function mqBotVisit(S,p,steal){
  const R=S.R,T=mqOthers(S,p),t=p.type;
  if(p.role==='thief'&&steal){ // 누구를 털까: 욕심=부자, 계산·여우=손님이 몰리는 사람 틈에 숨기, 털었던 사람은 피한다
    const w=T.map(q=>{let x=1+(t==='greedy'?q.chips*.3:0)+((t==='calc'||t==='fox')?(S.cnt[q.id]||0)*1.2:0);
      if(S.hit[q.id])x*=t==='bluff'?1:.35;if(t==='coward'&&S.sus[q.id][p.id]>0)x*=.2;return x});
    return T[pickW(w,R)].id;
  }
  if(p.role==='det'&&!mqThiefKnown(S,p)&&(t!=='coward'||R()<.6)){ // 아직 모르면 의심스러운 사람을 확인하러 간다
    const unk=T.filter(q=>!mqSafe(S,p,q));
    if(unk.length)return mqTop(shuffle(unk,R),q=>S.sus[p.id][q.id]+R()*.5).id;
  }
  // 손님(과 숨는 도둑): 맞방문을 노린다. 지난 짝, 지난번 나를 찾아온 사람, 자주 찾아온 사람
  const pa=S.partner[p.id],came=S.last[p.id]||[];
  if(t==='bluff'&&R()<.5)return T[Math.floor(R()*T.length)].id;
  if(t==='fox'&&pa&&R()<.35){const o=T.filter(q=>q.id!==pa);if(o.length)return o[Math.floor(R()*o.length)].id} // 짝을 버리고 딴 데로
  // 찾아온 사람에게 답방하는 무게는 짝 무게보다 한참 낮게(예전 2~2.5면 한 사람만 줄곧 찾아가도 금방 짝이 돼 그게 필승법이었다 → 2026-12-06)
  const sc=q=>(q.id===pa?MQ_PA[t]||3:0)+(q.id===S.prev[p.id]?(t==='bluff'||t==='fox'?.5:1.5):0)+(came.includes(q.id)?(t==='greedy'||t==='coward'?1.8:1.4):0)
    +S.book[p.id][q.id]*(t==='calc'?.6:.3)+(mqSafe(S,p,q)?(t==='safe'?1.5:.5):0)-S.sus[p.id][q.id]*(t==='calc'?2:1)+R()*(t==='calc'?.6:1.2);
  return mqTop(shuffle(T,R),sc).id;
}
// 한 라운드 결과. steal: 도둑이 이번에 훔치는지(훔치면 그 방문은 맞방문이 되지 않는다)
function mqPlay(S,visits,steal){
  const act=mqAct(S),th=act.find(p=>p.role==='thief'&&steal),vis={},res={pairs:[],rob:null,cnt:{},det:null};
  for(const p of act){let t=visits[p.id];if(!act.some(q=>q.id===t&&q!==p))t=mqOthers(S,p)[0].id;visits[p.id]=t;vis[p.id]=[]}
  for(const p of act){vis[visits[p.id]].push(p.id);S.prev[p.id]=visits[p.id]}
  for(const p of act){res.cnt[p.id]=vis[p.id].length;for(const v of vis[p.id])S.book[p.id][v]++;S.last[p.id]=vis[p.id]}
  S.cnt=res.cnt;
  for(const a of act)for(const b of act)if(a.id<b.id&&a!==th&&b!==th&&visits[a.id]===b.id&&visits[b.id]===a.id){
    a.chips++;b.chips++;a.pairs++;b.pairs++;S.partner[a.id]=b.id;S.partner[b.id]=a.id;res.pairs.push([a.id,b.id])}
  const paired=id=>res.pairs.some(x=>x.includes(id));
  for(const p of act)if(S.partner[p.id]&&!paired(p.id))delete S.partner[p.id];
  if(th){const v=mqById(S,visits[th.id]);S.hit[v.id]=(S.hit[v.id]||0)+1;
    if(v.chips>0){v.chips--;th.pouch++;v.robbed++;res.rob=v.id;
      // 털린 사람만 안다: 이번에 나를 찾아온 사람 중 맞방문하지 않은 누군가가 도둑
      const cand=vis[v.id].filter(id=>!paired(id)&&!mqSafe(S,v,mqById(S,id)));for(const id of cand)S.sus[v.id][id]+=1/cand.length;
      if(cand.length===1)S.know[v.id][cand[0]]='thief'; // 용의자가 하나뿐이면 털린 사람은 확실히 안다(12-08 벌주기)
      // 모두가 안다: 이번에 맞방문한 사람은 이번 도둑질을 하지 않았다
      for(const o of act){if(o===v)continue;const c2=act.filter(q=>q!==o&&!paired(q.id)&&!mqSafe(S,o,q));for(const q of c2)S.sus[o.id][q.id]+=.15/c2.length}}}
  const d=act.find(p=>p.role==='det');
  if(d){const q=mqById(S,visits[d.id]);S.know[d.id][q.id]=q.role==='thief'?'thief':'ok';res.det={id:q.id,thief:q.role==='thief'}}
  (S.log=S.log||[]).push({k:S.round+1,v:{...visits},steal:th?th.id:null,rob:res.rob});
  S.round++;return res;
}
// 투표 전 한마디(공개): 손님은 가장 의심하는 사람, 탐정은 아는 도둑, 도둑은 남을 민다. 없으면 null
function mqClaims(S){
  const R=S.R,out={},act=mqAct(S);
  for(const p of act){if(p.me)continue;const T=mqOthers(S,p).filter(q=>!mqSafe(S,p,q));if(!T.length){out[p.id]=null;continue}
    if(p.role==='thief'){out[p.id]=(p.type==='coward'&&R()<.5)?null:mqTop(shuffle(T,R),q=>(q.robbed?0:.5)+S.cnt[q.id]*.2+R()).id;continue}
    const k=p.role==='det'&&mqThiefKnown(S,p);
    if(k){out[p.id]=R()<(S.n<=6?.25:.6)?k:null;continue} // 탐정은 들킬까 봐 말을 아낀다(적은 인원일수록)
    if(p.type==='bluff'&&R()<.4){out[p.id]=T[Math.floor(R()*T.length)].id;continue}
    const best=mqTop(shuffle(T,R),q=>S.sus[p.id][q.id]);out[p.id]=S.sus[p.id][best.id]>0?best.id:null}
  return out;
}
// 봇 투표: 자기 의심 + 남의 한마디(겁쟁이·의리는 잘 따라간다). 확인된 사람은 안 찍는다
const MQ_FOLLOW={greedy:.2,safe:.3,calc:.25,bluff:.1,loyal:.4,fox:.1,coward:.6};
function mqVote(S,p,claims){
  const R=S.R,T=mqOthers(S,p),k=mqThiefKnown(S,p);
  if(k&&p.role!=='thief')return k; // 확실히 아는 도둑은 성격과 상관없이 찍는다(12-08: 여우가 잘나가는 사람을 찍어 83%였다)
  const sus=T.filter(q=>!mqSafe(S,p,q)),pool=sus.length?sus:T,said=id=>Object.entries(claims).filter(([a,b])=>b===id&&a!==p.id).length;
  if(p.role==='thief')return mqTop(shuffle(pool,R),q=>said(q.id)+R()).id;
  if(p.type==='fox'&&R()<.3)return mqTop(shuffle(pool,R),q=>q.chips).id; // 수상한 사람보다 잘나가는 사람
  return mqTop(shuffle(pool,R),q=>(p.type==='loyal'&&S.partner[p.id]===q.id?-9:0)+S.sus[p.id][q.id]*2+said(q.id)*(MQ_FOLLOW[p.type]||.6)+R()*1.2).id;
}
// 표 세기: 절반 넘게 같은 사람을 찍어야 고발된다(who). 온라인 친구 기기는 그 사람이 도둑인지 심판 값으로 받은 뒤 mqAccuse
function mqCount(S,votes){
  const act=mqAct(S),cnt={};for(const p of act){const t=votes[p.id];if(t&&t!==p.id&&act.some(q=>q.id===t))cnt[t]=(cnt[t]||0)+1}
  const max=Math.max(0,...Object.values(cnt)),tops=Object.keys(cnt).filter(id=>cnt[id]===max);
  return{cnt,who:tops.length===1&&max>act.length/2?tops[0]:null};
}
function mqAccuse(S,votes){
  const act=mqAct(S),{cnt,who}=mqCount(S,votes),res={cnt,who:null,thief:false,share:0,to:[]};
  if(!who)return res;
  const q=mqById(S,who);res.who=q.id;
  if(q.role==='thief'){ // 나머지 모두가 도둑의 칩(가진 칩 + 훔친 칩)을 똑같이 나눈다(나머지는 버림)
    const to=act.filter(p=>p!==q),all=q.chips+q.pouch,each=to.length?Math.floor(all/to.length):0;
    for(const p of to){p.chips+=each;p.got+=each}q.chips=0;q.pouch=0;q.out=true;res.thief=true;res.share=each;res.to=to.map(p=>p.id);
    const d=act.find(p=>p.role==='det');if(d){d.chips+=MQ_DET;res.det=d.id} // 탐정 보너스
    for(const p of S.P)S.know[p.id][q.id]='thief';
  }else{q.chips+=MQ_FALSE;q.clear=true}
  (S.log=S.log||[]).push({vote:1,k:S.round,v:{...votes},who:res.who,thief:res.thief});
  return res;
}
const mqScore=p=>p.chips+(p.role==='thief'&&!p.out?p.pouch*2:0); // 끝까지 안 잡힌 도둑은 훔친 칩을 2배로
const mqRank=S=>shuffle(S.P.slice(),S.R).sort((a,b)=>mqScore(b)-mqScore(a)).map(p=>p.id);
function mqSim(R,players){
  const S=mqNew(R,players);
  while(!mqOver(S)){const th=mqAct(S).find(p=>p.role==='thief'),st=!!th&&mqBotSteal(S,th),v={};for(const p of mqAct(S))v[p.id]=mqBotVisit(S,p,st);mqPlay(S,v,st);
    if(mqVoteNow(S)){const c=mqClaims(S),vt={};for(const p of mqAct(S))vt[p.id]=mqVote(S,p,c);mqAccuse(S,vt)}}
  return S;
}
// 판 기록(12-08): 가면, 라운드마다 누가 누구를 몰래 찾아갔는지(도둑이 훔친 방문 표시), 고발 때 누가 누구를 찍었는지. nm(id)=부를 이름
const mqWrap=(head,items)=>{const L=[];let cur=head;for(const it of items){if((cur+' '+it).length>60){L.push(cur);cur='   '+it}else cur+=' '+it}L.push(cur);return L};
function mqReview(S,nm){
  const th=S.P.find(p=>p.role==='thief'),d=S.P.find(p=>p.role==='det'),L=[`도둑 ${nm(th.id)} · 탐정 ${nm(d.id)} · 나머지 손님`];
  for(const x of S.log||[])L.push(...(x.vote?mqWrap(`${x.k}R 고발`,[...Object.entries(x.v).filter(([,t])=>t).map(([a,t])=>`${nm(a)}→${nm(t)}`),`⇒ ${x.who?nm(x.who)+(x.thief?' 도둑':' 손님'):'표 갈림'}`])
    :mqWrap(`${x.k}R`,Object.entries(x.v).map(([a,t])=>`${nm(a)}→${nm(t)}${a===x.steal&&x.rob?'(훔침)':''}`))));
  return L.length>40?[...L.slice(0,39),`(뒤 ${L.length-39}줄 생략)`]:L;
}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const mqTie=(S,o)=>{const c=(a,b)=>mqScore(b)-mqScore(a),P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
const EXPORT={mqTie,mqReview,mqOver,mqBotSteal,MQ_ROUNDS,MQ_START,MQ_FALSE,MQ_DET,MQ_VOTE,mqNew,mqAct,mqOthers,mqBotVisit,mqPlay,mqClaims,mqVote,mqAccuse,mqVoteNow,mqScore,mqRank,mqSim,mqSafe};
// CORE END

const MQ_ROLE={thief:'도둑',det:'탐정',guest:'손님'};
const MQ_TIP={thief:'찾아간 사람의 칩 1개를 훔쳐요. 훔치지 않고 손님인 척해도 돼요.',det:'찾아간 사람의 정체를 봐요. 도둑을 찾아내세요.',guest:'서로 찾아가면 둘 다 칩 1개. 도둑을 찾아 고발하세요.'};
const MQ_SAY={greedy:n=>`${n}, 딱 봐도 수상해.`,safe:n=>`${n} 쪽이 좀 걸려요.`,calc:n=>`확률상 ${n}입니다.`,bluff:n=>`범인은 ${n}! 감이 와.`,loyal:n=>`${n}, 솔직히 말해 봐요.`,fox:n=>`글쎄, ${n} 아닐까?`,coward:n=>`저, ${jo(n,'이','가')} 무서워요…`};
const MQ_IDK={greedy:'아직 모르겠군.',safe:'섣불리 말 안 할래요.',calc:'정보가 부족합니다.',bluff:'난 다 알지만 비밀이야.',loyal:'아무도 의심하고 싶지 않아요.',fox:'다들 수상한데?',coward:'저, 저는 모르겠어요…'};
const MQ_MASK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8c3-2 6-2 9 0 3-2 6-2 9 0-.5 5-3 8-6 8-1.6 0-2.4-1.5-3-3-.6 1.5-1.4 3-3 3-3 0-5.5-3-6-8z" fill="none" stroke="#e0c180" stroke-width="1.4" stroke-linejoin="round"/><circle cx="8" cy="10.5" r="1.4" fill="#e0c180"/><circle cx="16" cy="10.5" r="1.4" fill="#e0c180"/></svg>';

LS.register({
  id:'masque',title:'가면 무도회',cat:'main',players:8,range:[5,8],
  sim(R,players){const S=mqSim(R,players),score={};for(const p of S.P)score[p.id]=mqScore(p);const o=mqRank(S);return{order:o,tie:mqTie(S,o),score}},
  desc:'숨은 도둑과 탐정. 방문과 고발로 정체를 밝혀요.',
  goal:"칩을 가장 많이(도둑은 끝까지 숨기)",core:["몰래 도둑 1명·탐정 1명, 나머지는 손님이에요.","매 라운드 한 사람을 찾아가요. 서로 찾아가면 둘 다 +1, 도둑이 오면 −1.","3라운드마다 고발 투표. 도둑을 잡으면 도둑 칩을 나눠요."],
  ref:`<h4>칩 규칙</h4><table><tr><td>서로 찾아감</td><td>둘 다 +1</td></tr><tr><td>도둑이 찾아옴</td><td>−1 (칩이 0개면 안 털려요). 도둑이 훔친 라운드엔 맞방문이어도 +1이 없어요.</td></tr>
<tr><td>도둑 고발 성공</td><td>도둑의 칩 + 훔친 칩을 나머지가 똑같이 나눠요(나머지는 버림). 탐정 +${MQ_DET}. 바로 끝나요.</td></tr><tr><td>억울한 고발</td><td>고발된 손님 +${MQ_FALSE}, 손님으로 확인돼요.</td></tr><tr><td>끝까지 안 잡힌 도둑</td><td>훔친 칩 ×2</td></tr></table>
<p class="mu">고발 투표는 ${MQ_VOTE.join('·')}라운드 뒤. 절반 넘게 같은 사람을 찍어야 고발돼요.</p>
<h4>얼굴 표시</h4><table><tr><td>+1 / −1</td><td>이번 라운드 맞방문 / 털림</td></tr><tr><td>왔음 N</td><td>그 사람이 나를 찾아온 횟수</td></tr><tr><td>의심 N</td><td>내가 털린 라운드에 맞방문 없이 찾아온 횟수</td></tr><tr><td>손님 확인</td><td>억울한 고발이나 탐정 조사로 손님이 확실한 사람</td></tr><tr><td>도둑!</td><td>확실히 아는 도둑</td></tr></table>`,
  rules:`<ol><li>몰래 <b>도둑 1</b>, <b>탐정 1</b>, 나머지는 <b>손님</b>이에요. 모두 칩 ${MQ_START}개로 시작해요.</li>
<li>매 라운드 모두 한 사람을 <b>몰래 찾아가요</b>. 서로 찾아가면 둘 다 칩 1개를 받아요.</li>
<li>도둑이 찾아간 사람은 <b>칩 1개를 도둑맞아요</b>. 도둑은 안 훔치고 손님인 척해도 돼요. 털린 사람은 그 라운드에 누가 찾아왔는지 알아요.</li>
<li>탐정은 찾아간 사람이 도둑인지 봐요.</li>
<li>3라운드마다 <b>고발 투표</b>. 절반 넘게 같은 사람을 찍으면 고발돼요. 도둑이면 도둑의 칩을 모두 나누고(탐정은 ${MQ_DET}개 더) 게임이 끝나요. 아니면 억울한 사람이 칩 ${MQ_FALSE}개를 받아요.</li>
<li>${MQ_ROUNDS}라운드 뒤 칩이 가장 많은 사람이 1위. 끝까지 안 잡힌 도둑은 훔친 칩을 <b>2배</b>로 세요.</li></ol>`,
  intro:{kick:'GAME 11',slides:[
    {art:`<div class="tcard"><div class="kick">GAME 11</div><div class="tt serif">가면 무도회</div><div class="ts">MAIN GAME · 참가자 8인</div><div class="ln2"></div></div>`,line:'열한 번째 게임을 소개하겠습니다.'},
    {art:`<div class="masque-demo">${[['도둑',1,'thief'],['탐정',1,'det'],['손님','나머지','guest']].map(([t,n,c],i)=>`<div class="masque-dm masque-${c}" style="animation-delay:${i*120}ms">${MQ_MASK}<b>${t}</b><i>${n}${typeof n==='number'?'명':''}</i></div>`).join('')}</div>`,
     line:'가면 속 정체는 도둑 한 명, 탐정 한 명, 나머지는 손님입니다.',memo:'자기 정체는 자기만 압니다. 모두 칩 다섯 개로 시작합니다.'},
    {art:`<div class="masque-flow">${mono(BOTS.find(b=>b.id==='salt'))}<div><b>⇄</b><span>맞방문 +1씩</span></div>${mono(BOTS.find(b=>b.id==='loyal'))}</div>`,
     line:'매 라운드 한 사람을 몰래 찾아갑니다. 서로 찾아가면 둘 다 칩 한 개를 받습니다.'},
    {art:`<div class="masque-flow">${mono(BOTS.find(b=>b.id==='fox'))}<div><b>→</b><span>1칩 훔침</span></div>${mono(BOTS.find(b=>b.id==='rabbit'))}</div>`,
     line:'도둑이 찾아간 사람은 칩 한 개를 도둑맞습니다. 도둑은 훔치지 않고 손님인 척할 수도 있습니다.',memo:'털린 사람은 그 라운드에 누가 찾아왔는지 압니다.'},
    {art:`<div class="masque-demo"><div class="masque-dm masque-det">${MQ_MASK}<b>탐정</b><i>찾아간 사람의 정체를 봄</i></div></div>`,
     line:'탐정은 찾아간 사람이 도둑인지 아닌지 봅니다.',memo:'라운드 중엔 말이 없습니다. 누가 누구를 찾아갔는지와 칩의 흐름으로 추리하십시오.'},
    {art:`<div class="tlw"><div class="castrow">${CAST.map(p=>mono(p)).join('')}</div><div class="kick">PLAYERS 8</div></div>`,line:'세 라운드마다 고발 투표를 합니다. 도둑이 잡히면 게임이 끝납니다. 그럼, 게임을 시작하겠습니다.',memo:'잡힌 도둑의 칩은 모두가 나눕니다. 끝까지 안 잡힌 도둑은 훔친 칩을 두 배로 셉니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.masque-role{display:flex;align-items:center;gap:8px;border:1px solid var(--line);border-radius:12px;padding:6px 10px;margin:2px 0 8px;font-size:12px;line-height:1.35;color:var(--mu)}
.masque-role svg{width:26px;height:26px;flex:none}
.masque-role b{display:block;font-size:14px;color:var(--gold2)}
.masque-role.masque-thief{border-color:rgba(224,87,77,.5)}.masque-role.masque-thief b{color:var(--red)}
.masque-role.masque-det b{color:#9fc7ff}
.masque-ps{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:8px}
.masque-p{border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:7px 2px 4px;text-align:center;background:rgba(255,255,255,.02);position:relative;min-height:86px;width:100%;color:inherit;font:inherit}
button.masque-p{border-color:var(--line);background:linear-gradient(180deg,#18181e,#0f0f13)}
button.masque-p[aria-pressed="true"]{border-color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.35),0 0 18px rgba(201,164,92,.3)}
.masque-p .mono{margin:0 auto 2px}
.masque-p .masque-nm{font-size:11.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.masque-p .masque-c{font-size:11px;color:var(--mu)}.masque-p .masque-c b{color:var(--tx)}
.masque-p .masque-tg{display:flex;gap:2px;justify-content:center;flex-wrap:wrap;min-height:15px;margin-top:2px}
.masque-tg i{font-style:normal;font-size:11px;font-weight:800;border-radius:4px;padding:0 3px;line-height:14px;background:#2a2a30;color:var(--mu)}
.masque-tg i.masque-bad{background:var(--red);color:#fff}.masque-tg i.masque-ok{background:var(--grn);color:#1a140a}.masque-tg i.masque-gd{background:var(--gold2);color:#1a140a}
.masque-p .masque-bd{position:absolute;top:-7px;right:3px;font-size:11px;font-weight:900;border-radius:6px;padding:0 4px;line-height:16px;background:var(--grn);color:#1a140a}
.masque-p .masque-bd.masque-bad{background:var(--red);color:#fff}
.masque-p .masque-bd.masque-v{background:var(--gold2)}
.masque-p.masque-me{border-color:rgba(236,210,154,.45)}
.masque-p.masque-out{opacity:.45}
.masque-key{font-size:11px;color:var(--mu);text-align:center;margin:-4px 0 8px;line-height:1.35}.masque-key:empty{display:none}
.masque-demo{display:flex;gap:12px;justify-content:center}
.masque-dm{display:grid;justify-items:center;gap:3px;border:1px solid var(--line);border-radius:12px;padding:10px 10px 8px;min-width:78px;animation:fin .4s backwards;background:linear-gradient(180deg,#18181e,#0f0f13)}
.masque-dm svg{width:34px;height:34px}
.masque-dm b{font-size:16px;color:var(--gold2)}.masque-dm i{font-style:normal;font-size:11.5px;color:var(--mu)}
.masque-dm.masque-thief b{color:var(--red)}.masque-dm.masque-det b{color:#9fc7ff}
.masque-flow{display:flex;align-items:center;gap:16px}
.masque-flow .mono{width:46px;height:46px;font-size:18px}
.masque-flow div{text-align:center}.masque-flow b{display:block;font-size:26px;color:var(--gold2)}.masque-flow span{font-size:12px;color:var(--mu)}
@media (max-height:740px){.masque-p{min-height:0;padding:5px 2px 3px}.masque-role{padding:4px 10px;margin-bottom:6px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    // 가면은 숨긴 값: 방장 기기만 아는 무작위(ctx.hs — 혼자 하기는 ctx.R 그대로)로 나누고 각자 자기 가면만 받는다(see, 0 손님·1 도둑·2 탐정 — 길이가 같아 잠근 값으로 안 샘).
    //  친구 기기는 남의 가면을 손님으로 둔 채(판정에 안 씀) 방장이 알려 주는 라운드 결과로 판을 맞추고, 도둑이 잡히거나 판이 끝나면 공개된다
    const DR=await ctx.hs('dl'),RL=['guest','thief','det'],S=mqNew(DR||ctx.R,ctx.players),n=S.n,six=id=>S.P.findIndex(p=>p.id===id);
    for(const[i,p]of S.P.entries()){const r=await ctx.act(null,'r'+i,()=>RL.indexOf(p.role),{hide:true,see:p.id,ok:v=>v===0||v===1||v===2});if(!DR)p.role=RL[r??0]}
    const me=S.P.find(p=>p.me),info=id=>ctx.players.find(p=>p.id===id),nm=id=>info(id).name,dn=id=>{const n=nm(id);return n==='나'?'당신':n}; // dn: 딜러가 부르는 이름(닉네임이 있으면 닉네임)
    const line=async(id,t)=>{ctx.say(id,t);await ctx.wait(900+t.length*40)}; // 줄 간격 0.9초 + 글자당 0.04초
    ctx.body.innerHTML=`<div class="masque-role masque-${me.role}">${MQ_MASK}<div><b></b><span></span></div></div><div class="masque-ps"></div><p class="masque-key"></p>`;
    ctx.body.appendChild(ctx.talk);
    const roleBox=ctx.body.querySelector('.masque-role'),ps=ctx.body.querySelector('.masque-ps'),key=ctx.body.querySelector('.masque-key');
    const hot={}; // 내가 털린 라운드에 나를 찾아온 횟수(내 의심 메모)
    const role=()=>{roleBox.querySelector('b').textContent=`당신은 ${MQ_ROLE[me.role]}`+(me.role==='thief'?` · 훔친 칩 ${me.pouch}`:'');
      roleBox.querySelector('span').textContent=MQ_TIP[me.role]};
    // marks: {id:[글, 색]} 위 오른쪽 표시, pick: 고를 수 있으면 선택한 id(없으면 '')
    const draw=(marks={},pick=null,reveal=false)=>{const keys=new Set();ps.innerHTML=S.P.map(p=>{const q=info(p.id),k=S.know.me[p.id],tg=[];
      if(reveal||p.me&&p.role!=='guest')tg.push([MQ_ROLE[p.role],p.role==='thief'?'masque-bad':p.role==='det'?'masque-gd':'']);
      else if(p.out)tg.push(['잡힌 도둑','masque-bad']);
      else if(!p.me){if(k)tg.push([k==='thief'?'도둑!':'손님 확인',k==='thief'?'masque-bad':'masque-ok']);else if(p.clear)tg.push(['손님 확인','masque-ok']);
        if(S.book.me[p.id])tg.push(['왔음 '+S.book.me[p.id],'','왔음 N = 나를 찾아온 횟수']);if(hot[p.id])tg.push(['의심 '+hot[p.id],'masque-bad','의심 N = 털린 라운드에 찾아온 횟수'])}
      const m=marks[p.id],inner=`${m?`<span class="masque-bd ${m[1]||''}">${m[0]}</span>`:''}${mono(q,1)}<div class="masque-nm">${esc(nm(p.id))}</div><div class="masque-c">${ctx.ico('chip',null,'칩')} <b>${p.chips}</b></div><div class="masque-tg">${tg.map(([t,c,d])=>(d&&keys.add(d),`<i class="${c}"${d?` title="${d}"`:''}>${t}</i>`)).join('')}</div>`;
      const cls='masque-p'+(p.me?' masque-me':'')+(p.out?' masque-out':'');
      return pick!==null&&!p.me&&!p.out?`<button class="${cls}" data-id="${p.id}" aria-pressed="${pick===p.id}">${inner}</button>`:`<div class="${cls}">${inner}</div>`}).join('');key.textContent=[...keys].sort().join(' · ')};
    // 카드 하나 고르기 → 단추(들) 중 하나 누르기. btns: [[글, 값, ghost]]
    const choose=(hint,btns)=>ctx.input(res=>{let sel='';
      const set=()=>{draw({},sel);ctx.bar.querySelectorAll('button').forEach(b=>b.disabled=!sel)};
      ps.onclick=e=>{const t=e.target.closest('button[data-id]');if(!t)return;sel=t.dataset.id;set()};
      ctx.hint(hint);ctx.bar.innerHTML=btns.map(([t,,g])=>`<button class="btn${g?' ghost':''}">${t}</button>`).join('');
      [...ctx.bar.children].forEach((b,i)=>b.onclick=()=>{if(sel)res([sel,btns[i][1]])});set()});
    const next=async label=>{if(ctx.auto)await ctx.wait(100);else await ctx.input(res=>{ctx.bar.innerHTML=`<button class="btn">${label}</button>`;ctx.bar.firstChild.onclick=()=>res()});ctx.bar.innerHTML=''};
    role();draw();
    ctx.card({kick:'당신의 가면',big:MQ_ROLE[me.role],sm:MQ_TIP[me.role]});
    await ctx.wait(1900);
    // 친구 기기: 방장(심판)이 알려 준 이번 라운드 결과로 내 판을 맞춘다 — mqPlay에서 내 시점 몫(공개: 맞방문 짝·털린 사람, 나만: 나를 찾아온 사람·탐정 결과)
    const see=(mine,st,rob,pairs,came,det)=>{
      const act=mqAct(S),paired=id=>pairs.some(x=>x.includes(id));
      S.prev.me=mine;S.last.me=came;for(const id of came)S.book.me[id]++;
      for(const[a,b]of pairs)for(const[x,y]of[[a,b],[b,a]]){const q=mqById(S,x);q.chips++;q.pairs++;S.partner[x]=y}
      for(const p of act)if(S.partner[p.id]&&!paired(p.id))delete S.partner[p.id];
      if(me.role==='thief'&&st)S.hit[mine]=(S.hit[mine]||0)+1;
      if(rob){const v=mqById(S,rob);v.chips--;v.robbed++;S.robs=(S.robs||0)+1;if(me.role==='thief')me.pouch++;
        const c2=v===me?came.filter(id=>!paired(id)&&!mqSafe(S,me,mqById(S,id))):act.filter(q=>q!==me&&!paired(q.id)&&!mqSafe(S,me,q)).map(q=>q.id);
        for(const id of c2)S.sus.me[id]+=(v===me?1:.15)/c2.length;if(v===me&&c2.length===1)S.know.me[c2[0]]='thief'}
      if(det)S.know.me[det.id]=det.thief?'thief':'ok';
      (S.log=S.log||[]).push({k:S.round+1,v:null,steal:null,rob});S.round++};
    const mi=S.P.indexOf(me),vok=p=>v=>Array.isArray(v)&&v.length===2&&Number.isInteger(v[0])&&v[0]>=0&&v[0]<n&&S.P[v[0]]!==p&&!S.P[v[0]].out&&typeof v[1]==='boolean'&&(!v[1]||p.role==='thief');
    const pp=s=>(s.match(/../g)||[]).map(x=>[S.P[+x[0]].id,S.P[+x[1]].id]); // 맞방문 짝 '0312' → [[id,id],…]
    while(!mqOver(S)){
      const k=S.round+1,th=mqAct(S).find(p=>p.role==='thief');
      ctx.pill(`${k}/${MQ_ROUNDS} 라운드`);role();draw();ctx.picked(null);
      ctx.say(null,k===1?`1라운드. 찾아갈 사람을 몰래 고르십시오. 서로 찾아가면 둘 다 칩 1개를 받습니다.`:`${k}라운드. 찾아갈 사람을 몰래 고르십시오.`);
      // 방문은 숨긴 값(hide — 정한 사람과 방장만 앎): [찾아갈 자리, 훔치나]. 봇 도둑이 훔칠지는 내 선택 전에 정한다(사람 도둑은 자기 값으로)
      let st=th&&!th.me&&th.type!=='human'?mqBotSteal(S,th):false;
      const vk='v'+k,mv=await ctx.act(me.id,vk,ctx.auto?async()=>{await ctx.wait(100);if(th&&th.me)st=mqBotSteal(S,th);return[six(mqBotVisit(S,me,st)),me.role==='thief'&&st]}
        :async()=>{const[id,v]=await choose(me.role==='thief'?'한 명을 고르세요. 찾아가서 훔칠지, 손님인 척 그냥 찾아갈지도 골라요.':'한 명을 고르세요. 그 사람을 찾아가요. 누가 누구를 골랐는지는 아무도 미리 못 봐요.',
          me.role==='thief'?[['그냥 방문',false,1],['훔치기',true]]:[['찾아가기',0]]);return[six(id),me.role==='thief'&&v]},{hide:true,ok:vok(me)});
      const mine=S.P[mv[0]].id;if(me.role==='thief')st=mv[1];
      ps.onclick=null;ctx.hint('');ctx.bar.innerHTML='';
      // 몰래 고르기: 나부터 ✓, 남은 사람은 한 명씩(생각 시간은 f를 부를 때 먼저 뽑아 혼자 할 때 무작위 순서가 예전과 같음) → 모두 고르면 공개. 친구 기기는 남의 방문을 모름(null)
      ctx.picked('me');const got={me:mine};let ch=Promise.resolve();
      await Promise.all(mqAct(S).filter(p=>!p.me).map(p=>ctx.act(p.id,vk,()=>{const ms=600+ctx.R()*400;return ch=ch.then(()=>ctx.think(p.id,ms)).then(()=>{const s=p.role==='thief'&&(p.type==='human'?mqBotSteal(S,p):st);return[six(mqBotVisit(S,p,s)),s]})},{hide:true,ok:vok(p)})
        .then(v=>{if(!v)return;got[p.id]=S.P[v[0]].id;if(p.role==='thief')st=v[1];ctx.picked(p.id)})));
      // 결과: 방장(혼자 하기) 기기가 mqPlay로 계산 → 공개(털린 자리, 맞방문 짝), 각자에게만(see): 나를 찾아온 자리 표시 + 탐정 결과('01001'+'t'·'g'·'-', 길이가 늘 같음)
      const V=Object.fromEntries(mqAct(S).map(p=>[p.id,got[p.id]])),came=mqAct(S).filter(p=>V[p.id]==='me').map(p=>p.id); // 이번 라운드 나를 찾아온 사람
      let r=DR&&mqPlay(S,V,st);
      const pv=await ctx.act(null,'p'+k,()=>[r.rob?six(r.rob):-1,r.pairs.map(x=>x.map(six).join('')).join('')],
        {ok:v=>Array.isArray(v)&&v.length===2&&Number.isInteger(v[0])&&v[0]>=-1&&v[0]<n&&typeof v[1]==='string'&&/^\d*$/.test(v[1])&&v[1].length%2===0&&new Set(v[1]).size===v[1].length&&[...v[1]].every(d=>+d<n)&&pp(v[1]).every(x=>!x.includes('me')||x.includes(mine))});
      const sv=await Promise.all(S.P.map((p,i)=>ctx.act(null,'s'+k+'n'+i,()=>S.P.map(q=>S.last[p.id].includes(q.id)?1:0).join('')+(p.role==='det'&&r.det?r.det.thief?'t':'g':'-'),
        {hide:true,see:p.id,ok:v=>typeof v==='string'&&v.length===n+1&&/^[01]+[-tg]$/.test(v)&&v[mi]==='0'&&(v[n]==='-')===(me.role!=='det')})));
      if(!DR){const s=sv[mi],c=S.P.filter((q,j)=>s[j]==='1').map(q=>q.id);came.push(...c);
        r={pairs:pp(pv[1]),rob:pv[0]<0?null:S.P[pv[0]].id,det:s[n]==='-'?null:{id:mine,thief:s[n]==='t'}};see(mine,st,r.rob,r.pairs,c,r.det)}
      ctx.turn(null,'방문 공개');const marks={};
      for(const[a,b]of r.pairs){marks[a]=marks[b]=['+1']}
      if(r.rob){marks[r.rob]=['−1','masque-bad'];if(r.rob==='me')for(const id of came)if(!r.pairs.some(x=>x.includes(id)))hot[id]=(hot[id]||0)+1}
      draw(marks);role();
      // 결과는 한 줄로(이 라운드 대사 3줄까지: 안내·결과·내 메모)
      if(r.rob==='me')ctx.flash('도둑맞음','bad','칩 1개를 잃었습니다');
      await line(null,(r.pairs.length?`서로 찾아간 짝: ${r.pairs.map(([a,b])=>dn(a)+'·'+dn(b)).join(', ')}(칩 1개씩). `:'서로 찾아간 짝은 없습니다. ')+(r.rob?`${jo(dn(r.rob),'이','가')} 칩 1개를 도둑맞았습니다.`:'아무도 도둑맞지 않았습니다.'));
      if(me.role==='det'&&r.det)await line('me',`(탐정 수첩) ${nm(r.det.id)}: ${r.det.thief?'도둑입니다!':'손님입니다.'}`);
      else if(r.rob==='me')await line('me',came.length?`(내 메모) 나를 찾아온 사람: ${came.map(nm).join(', ')}`:'(내 메모) 아무도 안 왔는데…?');
      if(mqVoteNow(S)){ // 6라운드 뒤 투표도 연다(sim과 같게 — 12-18 점검 3번: 빠져서 도둑 1위가 봇끼리 14%·화면 52%)
        await next('고발 투표로');
        ctx.pill(`${S.round}/${MQ_ROUNDS} 고발`);
        ctx.say(null,'고발 투표입니다. 절반 넘게 같은 사람을 찍어야 고발됩니다.');
        // 봇의 한마디는 방장 기기가 정해 공개(자리 번호, 없으면 -1). 사람 자리는 한마디 없음
        const cl=await ctx.act(null,'c'+k,()=>{const c=mqClaims(S);return S.P.map(p=>p.type!=='human'&&c[p.id]?six(c[p.id]):-1)},{ok:v=>Array.isArray(v)&&v.length===n&&v.every((x,j)=>x===-1||Number.isInteger(x)&&x>=0&&x<n&&x!==j&&!S.P[x].out)});
        const c={},said={};S.P.forEach((p,j)=>{if(!p.me&&!p.out&&p.type!=='human')c[p.id]=cl[j]<0?null:S.P[cl[j]].id});
        for(const id in c)if(c[id])said[c[id]]=(said[c[id]]||0)+1;
        const talkers=shuffle(Object.keys(c),TK(1,k)).slice(0,2);
        await ctx.wait(900);
        for(const id of talkers){const p=S.P.find(x=>x.id===id);await line(id,c[id]?MQ_SAY[p.type](nm(c[id])):MQ_IDK[p.type])}
        const sm={};for(const id in said)sm[id]=['지목 '+said[id],'masque-v'];draw(sm);
        // 고발 투표: 모두 몰래 동시에(secret, 내 것부터 — 모두 내면 공개). 봇은 방장 기기가
        const ak='a'+k,aok=p=>v=>Number.isInteger(v)&&v>=0&&v<n&&S.P[v]!==p&&!S.P[v].out;
        const myV=S.P[await ctx.act(me.id,ak,ctx.auto?async()=>{await ctx.wait(100);return six(mqVote(S,me,c))}:async()=>{ps.onclick=null;const[id]=await ctx.input(res=>{let sel='';
          const set=()=>{draw(sm,sel);ctx.bar.firstChild.disabled=!sel};
          ps.onclick=e=>{const t=e.target.closest('button[data-id]');if(!t)return;sel=t.dataset.id;set()};
          ctx.hint('도둑을 찍으세요. 지목 숫자는 다른 사람들이 의심한 수예요.');ctx.bar.innerHTML='<button class="btn">고발하기</button>';
          ctx.bar.firstChild.onclick=()=>{if(sel)res([sel])};set()});return six(id)},{secret:true,ok:aok(me)})].id;
        ps.onclick=null;ctx.hint('');ctx.bar.innerHTML='';
        ctx.picked(null);ctx.picked('me');const gv={me:myV};let cv=Promise.resolve();
        await Promise.all(mqAct(S).filter(p=>!p.me).map(p=>ctx.act(p.id,ak,()=>{const ms=600+ctx.R()*400;return cv=cv.then(()=>ctx.think(p.id,ms)).then(()=>six(mqVote(S,p,c)))},{secret:true,ok:aok(p)})
          .then(v=>{gv[p.id]=S.P[v].id;ctx.picked(p.id)})));
        const vt=Object.fromEntries(mqAct(S).map(p=>[p.id,gv[p.id]]));
        // 고발된 사람이 도둑인지는 숨은 값이라 심판 값으로: 도둑이면 탐정 자리(탐정 보너스), 아니면 -1. 친구 기기는 가면·훔친 칩을 채운 뒤 mqAccuse
        const who=mqCount(S,vt).who,tv=who==null?-1:await ctx.act(null,'x'+k,()=>mqById(S,who).role==='thief'?S.P.findIndex(p=>p.role==='det'):-1,
          {ok:v=>Number.isInteger(v)&&v>=-1&&v<n&&(v<0?!(who==='me'&&me.role==='thief'):S.P[v].id!==who&&(me.role!=='det'||S.P[v]===me)&&(me.role==='thief'?who==='me':who!=='me'))});
        if(tv>=0&&!DR){const q=mqById(S,who);if(q!==me)q.pouch=S.robs||0;q.role='thief';S.P[tv].role='det'}
        const a=mqAccuse(S,vt),vm={};for(const id in a.cnt)vm[id]=[a.cnt[id]+'표','masque-v'];
        draw(vm);role();ctx.turn(null,'투표 공개');ctx.picked(null);
        if(a.who)ctx.flash(a.thief?'도둑 검거':'헛짚음',a.thief===(me.role!=='thief')?'good':'bad',`${dn(a.who)} · ${a.thief?'도둑':'손님'}`);
        if(a.who&&a.thief)ctx.out(a.who);
        if(!a.who)await line(null,'표가 갈렸습니다. 아무도 고발되지 않았습니다.');
        else if(a.thief){await line(null,`${jo(dn(a.who),'은','는')} 도둑이었습니다! 도둑의 칩을 ${a.share}개씩 나눕니다.`);if(a.who!=='me'&&mqById(S,a.who).type!=='human')await line(a.who,'…가면이 벗겨졌네.')}
        else await line(null,`${jo(dn(a.who),'은','는')} 손님이었습니다. 억울한 ${dn(a.who)}에게 칩 ${MQ_FALSE}개를 드립니다.`);
      }
      if(!mqOver(S))await next('다음 라운드');
    }
    // 판 끝: 가면과 라운드마다 방문(자리 번호 한 줄, 도둑이 훔쳤으면 끝에 s) 공개(심판 값) → 친구 기기는 가면·훔친 칩·판 기록을 채운다
    const rs=(S.log||[]).filter(x=>!x.vote);
    const fin=await ctx.act(null,'end',()=>[six(S.P.find(p=>p.role==='thief').id),six(S.P.find(p=>p.role==='det').id),...rs.map(x=>S.P.map(p=>six(x.v[p.id])).join('')+(x.steal?'s':''))],
      {ok:v=>Array.isArray(v)&&v.length===2+rs.length&&v.slice(0,2).every(x=>Number.isInteger(x)&&x>=0&&x<n)&&v[0]!==v[1]&&(v[0]===mi)===(me.role==='thief')&&(v[1]===mi)===(me.role==='det')
        &&(!S.P.some(p=>p.out)||S.P[v[0]].out)&&v.slice(2).every(s=>typeof s==='string'&&RegExp(`^[0-${n-1}]{${n}}s?$`).test(s)&&[...s.slice(0,n)].every((d,j)=>+d!==j))});
    if(!DR){S.P.forEach((p,j)=>p.role=j===fin[0]?'thief':j===fin[1]?'det':'guest');const t=S.P[fin[0]];if(!t.out&&t!==me)t.pouch=S.robs||0;
      rs.forEach((x,j)=>{const s=fin[j+2];x.v=Object.fromEntries(S.P.map((p,q)=>[p.id,S.P[+s[q]].id]));x.steal=s[n]==='s'?t.id:null})}
    const thief=S.P.find(p=>p.role==='thief');
    draw({},null,true);
    await line(null,thief.out?'도둑이 잡혀 무도회가 끝났습니다.':`끝까지 숨은 도둑은 ${jo(dn(thief.id),'이었','였')}습니다. 훔친 칩 ${thief.pouch}개를 2배로 셉니다.`);
    await next('결과 보기');
    const score={};for(const p of S.P)score[p.id]=mqScore(p);
    // 끝 순위(동점은 무작위)는 심판 값으로 — 온라인 기기마다 같게. 남이 보낸 순서는 점수 순서가 맞는지 검사
    const ix=await ctx.act(null,'rk',()=>mqRank(S).map(six),{ok:v=>Array.isArray(v)&&v.length===n&&new Set(v).size===n&&v.every((i,j)=>Number.isInteger(i)&&i>=0&&i<n&&(!j||mqScore(S.P[v[j-1]])>=mqScore(S.P[i])))});
    ctx.done({order:ix.map(i=>S.P[i].id),tie:mqTie(S,ix.map(i=>S.P[i].id)),score,unit:'칩',mine:[['칩',mqScore(me)],['내 가면',MQ_ROLE[me.role]],['맞방문',me.pairs+'번'],['도둑맞음',me.robbed+'번']],review:mqReview(S,id=>id==='me'?'나':nm(id))});
  }
});
})();
