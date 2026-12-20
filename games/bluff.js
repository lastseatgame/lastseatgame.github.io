(()=>{
// CORE START — 허세 카드 규칙(화면과 상관없음, sim/bluff.test.js가 이 구간을 읽는다)
// 카드 1~9 네 벌(36장). 모두 칩 12개, 카드 4장. 3바퀴 동안 차례마다 참가비 1칩을 판돈에 내고
// 카드 한 장을 엎어 "N 이상"(3~9)이라고 말한다. 왼쪽 사람이 믿으면 값(N)만큼 칩을 주고, 의심하면 뒤집는다.
const BL_ROUNDS=3,BL_START=12,BL_HAND=4,BL_PAY=[0,0,0,1,1,2,2,3,3,4];
function blNew(R,players){
  const deck=shuffle(Array.from({length:36},(_,i)=>1+i%9),R);
  return{R,round:0,k:0,first:0,pot:0,shown:[],log:[],P:players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,chips:BL_START,hand:deck.splice(0,BL_HAND).sort((a,b)=>a-b),lies:0,truths:0,won:0,lost:0,jq:0,dq:0}))};
}
const blN=S=>S.P.length;
const blWho=S=>(S.first+S.k)%blN(S);                    // 지금 말하는 사람(자리 번호)
const blResp=S=>(blWho(S)+1)%blN(S);                     // 왼쪽 사람이 믿을지 의심할지
const blOver=S=>S.round>=BL_ROUNDS;
// q가 보기에 말이 참일 확률: 남은 카드로 봐서 N 이상을 가졌을 확률 + 아니면 그래도 정직할 믿음(지금까지 뒤집힌 기록)
function blTrue(S,q,c,N){
  const cnt=Array(10).fill(4);for(const x of q.hand)cnt[x]--;for(const x of S.shown)cnt[x]--;
  let pool=0,lo=0;for(let v=1;v<=9;v++){const m=Math.max(0,cnt[v]);pool+=m;if(v<N)lo+=m}
  const hi=pool-lo;if(!hi)return 0; // 남은 카드에 N 이상이 하나도 없으면 확실히 거짓(12-08 벌주기: 모든 성격이 의심)
  // 겁쟁이는 한 사람이 큰 숫자(7 이상)를 세 번째 부르면 다시 센다: 앞의 말(안 뒤집힘)이 다 참이려면 처음 카드(손 + 낸 k장)에
  // 그 숫자 이상이 k+1장 있어야 한다(초기하분포). 예전엔 지금 손만 봐서 '늘 7 이상'이 겁쟁이 판 66%였다(2026-12-07).
  // 12-08: 같은 숫자만 세던 것을 '그 숫자 이상'으로 넓힘 — 9·8·7로 내려 부르는 '늘 3 부풀리기'가 겁쟁이 판 45%였다.
  // 12-08: 봇끼리는 서로 성격(이름)을 알아 말버릇으로 판단하고, 처음 보는 사람(나, 온라인 남의 사람 자리)의 큰 말은 모든 봇이 세어 본다.
  // 기억 정확도가 성격마다 다르다(BL_MEM, 계산은 다·욕심은 흐리게). 셈으로 거의 불가능하면(BL_LOW 밑) 평판으로 봐주지 않는다.
  // (모든 성격이 봇의 말까지 세게 해 보니 봇끼리 헛의심이 늘어 8명 판 1등 칩이 커지고 생각하는 전략이 15.7→11%로 떨어졌다)
  const hu=c.me||c.type==='human',mem=hu?BL_MEM[q.type]??.8:1,k0=(hu||q.type==='coward')&&N>=7?S.log.filter(x=>x.c===c.id&&!x.doubt&&x.N>=N&&(mem>=1||S.R()<mem)).length:0,k=k0>=2?k0:0,m=c.hand.length+k;
  const Cb=(n,r)=>{if(r<0||r>n)return 0;let x=1;for(let i=0;i<r;i++)x=x*(n-i)/(i+1);return x};
  let A=0;for(let j=k+1;j<=m;j++)A+=Cb(hi,j)*Cb(lo,m-j);A/=Cb(pool,m)||1;
  const H=(c.truths+.4)/(c.lies+c.truths+1); // H: 뒤집힌 기록으로 본 '정직할 믿음'(처음 0.4, 참이 드러날수록 오름)
  return hu&&A<BL_LOW?A:A+(1-A)*H;
}
const BL_MEM={calc:1,coward:1,fox:.9,safe:.9,loyal:.9,bluff:.8,greedy:.7},BL_LOW=.1;
// 받는 사람 버릇: 두 번 넘게 판정했는데 한 번도 의심 안 함 = 잘 믿음, 늘 의심 = 잘 의심함
const blSoft=q=>BL_SOFT.includes(q.type)&&!q.me||q.jq>=2&&!q.dq,blHard=q=>q.jq>=2&&q.dq===q.jq;
// 봇이 받는 쪽일 때: 의심했을 때 기대 칩 − 믿었을 때 기대 칩 > 성격 기준 이면 의심(짠돌이·의리 1.5→1, 2026-12-07: '늘 7 이상'이 노아·케이 판 42%)
const BL_DB={calc:0,safe:1,loyal:1,coward:3,greedy:-.5,bluff:-.5,fox:-1};
function blBotDoubt(S,q,c,N){
  const P=blTrue(S,q,c,N),r=BL_PAY[N],pot=S.pot+1,d=P*(-2*r-pot)+(1-P)*(2*r+pot);
  return d-(-r)>(BL_DB[q.type]??0)+(S.R()-.5)*1.2;
}
// 봇이 말하는 쪽일 때: 카드와 말할 숫자. 겁쟁이는 셈을 하니 만만한 상대(BL_SOFT)에서 빼고, 낮춰 말하기는 70%만(2026-12-07)
const BL_SOFT=['loyal','safe'],BL_LIE={greedy:.5,bluff:.7,fox:.8,calc:.6,coward:.2};
function blBotClaim(S,p){
  const R=S.R,h=p.hand,best=h[h.length-1],low=h[0],q=S.P[blResp(S)],soft=blSoft(q),last=S.round===BL_ROUNDS-1;
  const T=c=>({card:c,N:Math.max(3,Math.min(9,c))});
  if(p.type==='loyal'||p.type==='safe'||blHard(q))return T(best);                   // 늘 의심하는 사람에겐 정직하게(의심받으면 2배)
  if(q.jq>=2&&!q.dq&&BL_LIE[p.type]&&R()<BL_LIE[p.type])return{card:low,N:Math.max(7,Math.min(9,best+2))}; // 늘 믿는 사람에겐 부풀린다
  if(p.type==='coward')return R()<.7?{card:best,N:Math.max(3,best-1)}:T(best);
  if(p.type==='greedy')return best<=6&&R()<.6?{card:best,N:best+2}:T(best);      // 낮으면 2 부풀림
  if(p.type==='bluff'&&R()<(soft?.55:.2))return{card:low,N:7+Math.floor(R()*3)};
  if(p.type==='fox'&&soft)return last?{card:best,N:Math.max(3,Math.min(9,best+1))}:{card:low,N:Math.max(7,best)};
  if(p.type==='calc'&&soft&&!last&&low<=4&&R()<.6)return{card:low,N:Math.max(6,best)};
  return T(best);
}
// 한 차례: 말한 사람이 참가비를 내고, 받는 사람이 믿거나(doubt=false) 의심한다
function blPlay(S,card,N,doubt){
  const c=S.P[blWho(S)],q=S.P[blResp(S)];
  if(!c.hand.includes(card))card=c.hand[0];
  N=Math.max(3,Math.min(9,Math.floor(+N)||3));
  c.hand.splice(c.hand.indexOf(card),1);
  const fee=Math.min(1,c.chips);c.chips-=fee;S.pot+=fee;q.jq++;if(doubt)q.dq++;
  const r=BL_PAY[N],res={c:c.id,q:q.id,card,N,doubt:!!doubt,fee,truth:card>=N,pay:0,pot:0,win:null};
  if(!doubt){res.pay=Math.min(r,q.chips);q.chips-=res.pay;c.chips+=res.pay;res.win=c.id}
  else{S.shown.push(card);
    const [w,l]=res.truth?[c,q]:[q,c];
    res.pay=Math.min(2*r,l.chips);l.chips-=res.pay;w.chips+=res.pay+S.pot;res.pot=S.pot;S.pot=0;res.win=w.id;
    if(res.truth)c.truths++;else c.lies++;w.won++;l.lost++}
  S.log.push(res);
  if(++S.k>=blN(S)){S.k=0;S.round++;S.first=(S.first+1)%blN(S)}
  return res;
}
function blRank(S){return shuffle(S.P.slice(),S.R).sort((a,b)=>b.chips-a.chips||a.lies-b.lies).map(p=>p.id)}
// 판 기록(12-08): 차례마다 엎은 카드(믿어 준 말은 판 도중 안 보임)·참거짓·판정, 끝에 남은 카드. nm(id)=부를 이름
function blReview(S,nm){
  const L=S.log.map((x,i)=>`${Math.floor(i/S.P.length)+1}바퀴 ${nm(x.c)}→${nm(x.q)} "${x.N} 이상" 카드 ${x.card?`${x.card} ${x.truth?'참':'거짓'}`:'?'} · ${x.doubt?'의심':'믿음'}`);
  L.push('남은 카드: '+S.P.map(p=>nm(p.id)+' '+p.hand.map(v=>v||'?').join(' ')).join(' · ')); // 0 = 이 기기가 모르는 카드(온라인)
  return L.slice(0,40);
}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const blTie=(S,o)=>{const c=(a,b)=>b.chips-a.chips||a.lies-b.lies,P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
// 33번(12-20): 사람(id)이 낀 결과 중 「계속」을 눌러 멈출 것 = 그 사람이 의심 승부에서 졌을 때(걸린 거짓말·틀린 의심)만. 나머지는 저절로 넘어감
const blStop=(r,id)=>r.doubt&&(r.c===id||r.q===id)&&r.win!==id;
const EXPORT={blStop,blTie,BL_ROUNDS,blReview,BL_START,BL_HAND,BL_PAY,blNew,blWho,blResp,blOver,blTrue,blBotDoubt,blBotClaim,blPlay,blRank};
// CORE END

const LINES={greedy:['이번엔 크게 부른다.','내 카드는 늘 높지.'],safe:['있는 그대로 말할게요.','정직이 제일 싸요.'],calc:['숫자는 거짓말을 안 하죠.','남은 카드를 세 봤습니다.'],
  bluff:['진짜야, 이번엔 진짜!','표정 보면 알잖아?'],loyal:['저는 거짓말 안 해요.','믿어 주세요.'],fox:['믿을지 말지는 네 몫이지.','후후, 뒤집어 볼래?'],coward:['저, 정말이에요…','의심하지 마세요…']};
const CARD=(v,cls='')=>`<span class="bluff-card${v?'':' bluff-back'}${cls}">${v?`<b>${v}</b>`:''}</span>`;
const PAYTXT='3·4는 1칩, 5·6은 2칩, 7·8은 3칩, 9는 4칩';

LS.register({
  id:'bluff',title:'허세 카드',cat:'main',players:8,range:[3,8],
  sim(R,players){const S=blNew(R,players);while(!blOver(S)){const c=S.P[blWho(S)],q=S.P[blResp(S)],cl=blBotClaim(S,c);blPlay(S,cl.card,cl.N,blBotDoubt(S,q,c,cl.N))}
    const score={};for(const p of S.P)score[p.id]=p.chips;const o=blRank(S);return{order:o,tie:blTie(S,o),score}},
  desc:'엎은 카드로 큰소리치고, 믿을지 의심할지.',
  goal:"속이고 간파해 칩을 가장 많이",core:["내 차례엔 카드를 엎어 내며 \"N 이상\"이라고 말해요. 거짓말도 돼요.","왼쪽 사람은 믿거나(칩을 줌) 의심해요(카드를 뒤집음).","뒤집었을 때 말이 맞으면 의심한 쪽이, 틀리면 말한 쪽이 2배를 물어요."],
  ref:`<h4>말한 숫자별 칩</h4><table><tr><th>"N 이상"</th><th>믿으면</th><th>뒤집어 이긴 쪽</th></tr>${[3,4,5,6,7,8,9].map(n=>`<tr><td>${n}</td><td>${BL_PAY[n]}칩</td><td>${2*BL_PAY[n]}칩 + 판돈</td></tr>`).join('')}</table>
<ul><li>차례마다 말하는 사람이 참가비 1칩을 판돈에 내요.</li>
<li>믿으면: 믿은 사람이 말한 사람에게 칩을 줘요. 카드는 끝까지 비밀이에요.</li>
<li>의심하면 뒤집어요. 카드가 N 이상(참)이면 의심한 사람이, 거짓이면 말한 사람이 2배를 물고, 이긴 쪽이 판돈도 가져가요.</li>
<li>칩이 모자라면 가진 만큼만 내요.</li></ul>
<h4>카드 구성</h4><p>1~9가 네 장씩, 모두 36장. 한 사람 ${BL_HAND}장, 칩 ${BL_START}개로 시작해요.</p>`,
  rules:`<ol><li>카드는 1~9가 네 장씩 36장. 모두 <b>칩 ${BL_START}개</b>와 카드 ${BL_HAND}장을 받고 ${BL_ROUNDS}바퀴 돌아요.</li>
<li>내 차례: <b>참가비 1칩</b>을 판돈에 내고, 카드 한 장을 엎어 내며 "<b>N 이상</b>"(3~9)이라고 말해요. 거짓말도 돼요.</li>
<li>왼쪽 사람이 <b>믿으면</b> 카드는 끝까지 비밀이고, 그 사람이 나에게 칩을 줘요(${PAYTXT}).</li>
<li><b>의심하면</b> 카드를 뒤집어요. 말이 맞으면 의심한 사람이 <b>2배</b>를 주고 판돈도 내 것. 거짓이면 내가 2배를 주고 판돈은 의심한 사람 것.</li>
<li>${BL_ROUNDS}바퀴가 끝나면 칩이 가장 많은 사람이 1위(같으면 의심받아 들킨 거짓말이 적은 사람, 그래도 같으면 무작위). 남은 카드 한 장은 쓰지 않아요.</li></ol>`,
  intro:{kick:'GAME 03',slides:[
    {art:`<div class="tcard"><div class="kick">GAME 03</div><div class="tt serif">허세 카드</div><div class="ts">MAIN GAME · 참가자 8인</div><div class="ln2"></div></div>`,line:'세 번째 게임을 소개하겠습니다.'},
    {art:`<div class="tlw"><div class="bluff-hand">${[2,5,7,9].map(v=>CARD(v)).join('')}</div><div class="tlb">칩 ${BL_START}개 · 카드 ${BL_HAND}장</div></div>`,
     line:`모두 칩 ${BL_START}개와, 1부터 9까지 중 카드 ${BL_HAND}장을 받습니다.`,memo:`${BL_ROUNDS}바퀴 동안 차례마다 한 장씩 냅니다.`},
    {art:`<div class="bub">${mono(BOTS.find(b=>b.id==='puff'),1)}<b style="color:${BOTS.find(b=>b.id==='puff').c}">조커</b>${CARD(0,' bluff-sm')}<span>7 이상!</span></div>`,
     line:'차례가 오면 참가비 1칩을 판돈에 넣고, 카드를 엎어 내며 몇 이상인지 말합니다.',memo:'거짓말도 됩니다.'},
    {art:`<div class="tlw"><div class="tl"><span>3·4 → 1칩</span><span>5·6 → 2칩</span></div><div class="tl"><span>7·8 → 3칩</span><span>9 → 4칩</span></div><div class="tlb">믿으면 카드는 끝까지 비밀</div></div>`,
     line:'왼쪽 사람이 믿으면 카드는 공개하지 않습니다. 믿은 사람이 말한 숫자에 따라 칩을 줍니다.'},
    {art:`<div class="bluff-ill"><div>${CARD(8,' bluff-ok')}<span class="bluff-get">"7 이상" 참<br>의심한 쪽이 2배</span></div><div>${CARD(3,' bluff-no')}<span class="bluff-get bluff-neg">"7 이상" 거짓<br>말한 쪽이 2배</span></div></div>`,
     line:'의심하면 카드를 뒤집습니다. 틀린 쪽이 두 배를 물고, 맞힌 쪽이 판돈까지 가져갑니다.',memo:'끝나면 칩이 가장 많은 사람이 1위입니다.'},
    {art:`<div class="tlw"><div class="castrow">${CAST.map(p=>mono(p)).join('')}</div><div class="kick">PLAYERS 8</div></div>`,line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.bluff-card{display:inline-grid;place-items:center;width:44px;height:60px;border-radius:7px;background:linear-gradient(180deg,#f6ecd4,#e2d2ac);border:1px solid #b9a273;box-shadow:0 3px 8px -3px #000;flex:none;animation:fin .35s backwards}
.bluff-card b{font-family:"Noto Sans KR","Apple SD Gothic Neo",sans-serif;font-size:24px;font-weight:900;color:#2a1d0c}
.bluff-card.bluff-back{background:repeating-linear-gradient(45deg,#2b2440 0 4px,#221c33 4px 8px);border-color:#6b5aa8}
.bluff-card.bluff-sm{width:24px;height:33px;border-radius:4px}
.bluff-card.bluff-ok{border-color:var(--grn);box-shadow:0 0 0 2px rgba(91,191,138,.5)}
.bluff-card.bluff-no{border-color:var(--crim);box-shadow:0 0 0 2px rgba(210,58,72,.55)}
.bluff-hand{display:flex;gap:8px;justify-content:center}
.bluff-ill{display:flex;gap:26px;justify-content:center;text-align:center}.bluff-ill>div{display:grid;gap:8px;justify-items:center}
.bluff-get{font-size:12.5px;font-weight:800;color:var(--grn);line-height:1.4}.bluff-get.bluff-neg{color:var(--crim)}
.bluff-stage{display:flex;align-items:center;gap:8px;border:1px solid var(--line);border-radius:12px;padding:6px 8px;background:linear-gradient(180deg,#16161c,#0e0e12);margin-bottom:8px;min-height:62px}
.bluff-pot{flex:none;text-align:center;font-size:11px;color:var(--mu);border-right:1px solid rgba(255,255,255,.08);padding-right:8px;min-width:46px}
.bluff-pot b{display:block;font-size:22px;font-weight:900;color:var(--gold2);line-height:1.1}
.bluff-claim{flex:1;display:flex;align-items:center;justify-content:center;gap:7px;min-width:0}
.bluff-claim .bluff-card{width:32px;height:44px}.bluff-claim .bluff-card b{font-size:19px}
.bluff-claim .bluff-say{font-size:15px;font-weight:900;color:var(--gold2);white-space:nowrap}
.bluff-claim .bluff-arr{color:var(--mu);font-size:13px}
.bluff-claim .bluff-res{font-size:11.5px;font-weight:800;white-space:nowrap}
.bluff-claim .bluff-res.bluff-good{color:var(--grn)}.bluff-claim .bluff-res.bluff-bad{color:var(--red)}
.bluff-claim .mu{font-size:12px}
.bluff-ps{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:8px}
.bluff-p{border:1px solid rgba(255,255,255,.07);border-radius:10px;padding:5px 3px 4px;text-align:center;background:rgba(255,255,255,.02);position:relative}
.bluff-p .mono{margin:0 auto 1px}
.bluff-p .nm{font-size:11.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bluff-p .st{font-size:11px;color:var(--mu)}.bluff-p .st b{color:var(--gold2)}
.bluff-p .bluff-dl{font-style:normal;font-weight:800;margin-left:2px}.bluff-dl.bluff-good{color:var(--grn)}.bluff-dl.bluff-bad{color:var(--red)}
.bluff-p .bluff-rec{font-size:11px;color:var(--mu);white-space:nowrap}
.bluff-p.bluff-c{border-color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.22)}
.bluff-p.bluff-q{border-color:#9d86e0}
.bluff-p.bluff-me{border-color:rgba(236,210,154,.35)}
.bluff-p .bluff-tag{position:absolute;top:-7px;right:3px;font-size:11px;font-weight:900;border-radius:6px;padding:0 4px;line-height:15px;color:#1a140a;background:var(--gold2)}
.bluff-p.bluff-q .bluff-tag{background:#9d86e0}
.bluff-mine{display:flex;gap:8px;align-items:center;justify-content:center;margin-top:8px}
.bluff-mine>small{font-size:11px;color:var(--mu);width:24px;line-height:1.3;text-align:center}
.bluff-mine button{border:0;padding:0;background:none;border-radius:8px;transition:transform .15s}
.bluff-mine button[aria-pressed="true"] .bluff-card{border-color:var(--gold);box-shadow:0 0 0 2px var(--gold2),0 0 16px rgba(201,164,92,.5)}
.bluff-mine button[aria-pressed="true"]{transform:translateY(-4px)}
.bluff-n{display:flex;gap:4px;justify-content:center;margin-top:8px}
.bluff-n button{flex:1;max-width:40px;min-height:44px;border:1px solid var(--line);border-radius:9px;background:#15151a;color:var(--gold2);font-weight:900;font-size:16px;line-height:1.1;padding:2px 0}
.bluff-n button small{display:block;font-size:11px;font-weight:700;color:var(--mu)}
.bluff-n button[aria-pressed="true"]{background:var(--gold2);color:#1a140a;border-color:var(--gold2)}.bluff-n button[aria-pressed="true"] small{color:#4a3a1a}
.bluff-n button.bluff-lie{border-style:dashed}
/* 320폭에서 숫자 단추 7개가 38px였음 → 간격만 줄여 40px. 짧은 폰의 내 카드 단추도 38→40px(아래 740px 규칙). '카드 4 · 들킴 0'이 11px에선 칸을 넘쳐 320폭에서만 칸 여백·글자 간격을 좁힘 */@media (max-width:359px){.bluff-n{gap:2px}.bluff-p{padding-left:1px;padding-right:1px}.bluff-p .bluff-rec{letter-spacing:-.04em;word-spacing:-.1em}}
.bluff-tip{font-size:11.5px;color:var(--mu);text-align:center;margin-top:5px;min-height:15px}
@media (max-height:740px){.bluff-stage{margin-bottom:6px;min-height:56px}.bluff-ps{gap:5px;margin-bottom:6px}.bluff-mine{margin-top:6px}.bluff-mine .bluff-card{width:40px;height:52px}.bluff-mine .bluff-card b{font-size:21px}.bluff-n{margin-top:6px}.bluff-n button{min-height:40px}.bluff-tip{margin-top:3px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    // 온라인: 카드는 숨긴 무작위(방장 기기만 DR, 혼자면 ctx.R)로 나누고 각자 자기 손만 see로. 남의 손은 0(모르는 카드)으로 장수만 센다
    const DR=await ctx.hs('dl'),S=blNew(DR||ctx.R,ctx.players),me=S.P.find(p=>p.me),info=id=>ctx.players.find(p=>p.id===id);
    ctx.live(()=>`<h4>지금까지 뒤집힌 카드</h4><p>${S.shown.length?S.shown.slice().sort((a,b)=>a-b).join(' · ')+` (${S.shown.length}장)`:'아직 없어요.'}</p>`); // 의심으로 공개된 카드만(믿어서 안 뒤집힌 카드는 비밀)
    for(const[i,p]of S.P.entries())p.hand=await ctx.act(null,'h'+i,()=>p.hand,{hide:true,see:p.id,ok:v=>Array.isArray(v)&&v.length===BL_HAND&&v.every(x=>Number.isInteger(x)&&x>=1&&x<=9)})??Array(BL_HAND).fill(0);
    const NM=id=>{const n=info(id).name;return id==='me'&&n==='나'?'당신':n},W=(id,a,b)=>jo(NM(id),a,b); // 내 이름은 닉네임(없으면 '당신')
    const hu=p=>p.type==='human',bt=p=>hu(p)?{...p,type:'calc'}:p; // 온라인 남의 사람 자리: 말은 딜러 줄로, 봇이 맡으면 계산 성격으로
    // 말 한 줄 뒤엔 읽을 틈(0.9초 + 글자당 0.04초), 봇은 ctx.think로 0.7~2초 생각
    const line=async(id,t)=>{const h=id&&hu(S.P.find(p=>p.id===id));ctx.say(h?null:id,h?`${info(id).name}: ${t}`:t);await ctx.wait(900+40*t.length)};
    ctx.body.innerHTML=`<div class="bluff-stage"><div class="bluff-pot">판돈<b>0</b>칩</div><div class="bluff-claim"></div></div><div class="bluff-ps"></div>`;
    ctx.body.appendChild(ctx.talk);
    const mineEl=document.createElement('div');ctx.body.appendChild(mineEl);
    const $b=s=>ctx.body.querySelector(s),pot=$b('.bluff-pot b'),claim=$b('.bluff-claim'),ps=$b('.bluff-ps');
    // dl: 지난 결과로 받은/낸 칩(id→±), 저절로 넘어가도 다음 결과가 날 때까지 칸에 남긴다(33번)
    let dl={};
    const drawPs=(ci,qi)=>{ps.innerHTML=S.P.map((p,i)=>{const q=info(p.id),v=dl[p.id];
      const cls='bluff-p'+(p.me?' bluff-me':'')+(i===ci?' bluff-c':'')+(i===qi?' bluff-q':''),tag=i===ci?'말함':i===qi?'판정':'';
      return`<div class="${cls}">${tag?`<span class="bluff-tag">${tag}</span>`:''}${mono(q,1)}<div class="nm">${esc(q.name)}</div><div class="st">${ctx.ico('chip',null,'칩')} <b>${p.chips}</b>${v?`<i class="bluff-dl ${v>0?'bluff-good':'bluff-bad'}">${v>0?'+':''}${v}</i>`:''}</div><div class="bluff-rec">카드 ${p.hand.length} · 들킴 ${p.lies}</div></div>`}).join('');pot.textContent=S.pot};
    const drawMine=(sel,gone)=>{const h=me.hand.slice(),k=h.indexOf(gone);if(k>=0)h.splice(k,1);mineEl.innerHTML=`<div class="bluff-mine"><small>내 카드</small>${h.map(v=>sel!==undefined?`<button data-c="${v}" aria-pressed="${v===sel}" aria-label="카드 ${v}">${CARD(v)}</button>`:CARD(v)).join('')}</div>`};
    const drawClaim=(c,q,N,card,res)=>{claim.innerHTML=c==null?'<span class="mu">카드를 기다리는 중</span>':
      `${mono(info(c),1)}${CARD(res&&res.doubt?card:0,res&&res.doubt?(res.truth?' bluff-ok':' bluff-no'):'')}<span class="bluff-say">${N} 이상</span><span class="bluff-arr">→</span>${mono(info(q),1)}`+
      (res?`<span class="bluff-res ${res.win===c?'bluff-good':'bluff-bad'}">${res.doubt?(res.truth?'참':'거짓'):'믿음'}</span>`:'')};
    drawPs();drawMine();drawClaim();
    ctx.card({kick:'GAME 03',big:'허세 카드',sm:`칩 ${BL_START}개 · 카드 ${BL_HAND}장 · ${BL_ROUNDS}바퀴`});
    await ctx.wait(1900);
    let lastRound=-1;
    while(!blOver(S)){
      const ci=blWho(S),qi=blResp(S),c=S.P[ci],q=S.P[qi];
      if(S.round!==lastRound){lastRound=S.round;ctx.pill(`${S.round+1}/${BL_ROUNDS} 바퀴`)} // 한 차례 3줄(말·판정·결과)을 넘지 않게 바퀴는 위 표시로만
      drawPs(ci,qi);drawClaim();
      // 말하기: [카드, N]은 숨긴 값(말한 사람·방장만 앎), N만 공개 값으로 한 번 더. t=이번 차례 번호
      const t=S.log.length;
      const cv=await ctx.act(c.id,'c'+t,c.me&&!ctx.auto?()=>ctx.input(res=>{
          let card=me.hand[me.hand.length-1],N=Math.max(3,card);
          const draw=()=>{drawMine(card);
            mineEl.insertAdjacentHTML('beforeend',`<div class="bluff-n">${[3,4,5,6,7,8,9].map(n=>`<button data-n="${n}" aria-pressed="${n===N}" class="${n>card?'bluff-lie':''}" aria-label="${n} 이상">${n}<small>+${BL_PAY[n]}</small></button>`).join('')}</div>
              <div class="bluff-tip">${N>card?`거짓말! 들키면 ${2*BL_PAY[N]}칩을 물고 판돈도 넘어가요`:`참말. 믿으면 +${BL_PAY[N]}칩, 의심받으면 +${2*BL_PAY[N]}칩과 판돈`}</div>`)};
          mineEl.onclick=e=>{const t=e.target.closest('button');if(!t)return;if(t.dataset.c)card=+t.dataset.c;else if(t.dataset.n)N=+t.dataset.n;draw()};
          draw();ctx.hint('카드 한 장과 말할 숫자를 고르세요. 숫자가 카드보다 크면 거짓말이에요.');
          ctx.bar.innerHTML='<button class="btn">엎어서 내기 (참가비 1칩)</button>';ctx.bar.firstChild.onclick=()=>res([card,N]);
        }):async()=>{if(c.me)await ctx.wait(150);else await ctx.think(c.id);const o=blBotClaim(S,c.me?{...c,type:c.type||'calc'}:bt(c));return[o.card,o.N]},
        {hide:true,ok:v=>Array.isArray(v)&&v.length===2&&c.hand.includes(v[0])&&Number.isInteger(v[1])&&v[1]>=3&&v[1]<=9});
      if(c.me){mineEl.onclick=null;ctx.bar.innerHTML='';ctx.hint('')}
      const N=await ctx.act(c.id,'n'+t,()=>cv[1],{ok:v=>Number.isInteger(v)&&v>=3&&v<=9&&(cv==null||v===cv[1])}),cl={card:cv?cv[0]:0,N};
      drawMine(undefined,c.me?cl.card:undefined);drawClaim(c.id,q.id,cl.N); // 낸 카드는 판정 동안에도 내 손에서 뺀다
      await line(c.id,`${cl.N} 이상!`+(!c.me&&!hu(c)&&TK(1,t)()<.35?' '+(LINES[c.type]||['…'])[Math.floor(TK(2,t)()*2)]:''));
      // 판정
      const doubt=await ctx.act(q.id,'d'+t,q.me&&!ctx.auto?()=>ctx.input(res=>{const r=BL_PAY[cl.N];
          ctx.hint(`믿을지 의심할지 고르세요. ${NM(c.id)}의 "${cl.N} 이상", 판돈 ${S.pot+1}칩.`);
          ctx.bar.innerHTML=`<button class="btn ghost">믿는다 (−${r}칩)</button><button class="btn">의심한다!</button>`;
          const [a,b]=ctx.bar.children;a.onclick=()=>res(false);b.onclick=()=>res(true)}):async()=>{if(q.me)await ctx.wait(150);else await ctx.think(q.id);return blBotDoubt(S,q.me?{...q,type:q.type||'calc'}:bt(q),c,cl.N)},
        {ok:v=>typeof v==='boolean'});
      if(q.me){ctx.bar.innerHTML='';ctx.hint('')}
      if(!q.me){const po=['safe','loyal','calc','coward'].includes(q.type);await line(q.id,doubt?(TK(3,t)()<.5?'의심!':po?'뒤집어 보죠.':'뒤집어 봐.'):TK(3,t)()<.5?(po?'믿을게요.':'믿을게.'):po?'믿어 보죠.':'그래, 믿어 주지.')}
      // 의심하면 엎은 카드를 심판 값으로 공개. 이 기기가 그 손을 모르면(0뿐) 한 장을 그 카드로 바꿔 둔다(믿으면 0 한 장이 빠짐)
      if(doubt){cl.card=await ctx.act(null,'v'+t,()=>cv[0],{ok:v=>Number.isInteger(v)&&v>=1&&v<=9&&(cv==null||v===cv[0])});if(cv==null)c.hand[0]=cl.card}
      const r=blPlay(S,cl.card,cl.N,doubt);
      // 대화 줄 「칩 n개를 받습니다/가져갑니다」와 같은 숫자(참가비 1칩은 따로)
      dl={[r.win===r.c?r.q:r.c]:-r.pay,[r.win]:r.pay+r.pot};
      drawPs(ci,qi);drawMine();drawClaim(c.id,q.id,cl.N,cl.card,r);
      // 결과 한 줄(짧게): 누가 몇 칩을 받는지
      const msg=!doubt?`${W(q.id,'이','가')} 믿었습니다. ${W(c.id,'이','가')} 칩 ${r.pay}개를 받습니다.`:
        `카드는 ${r.card}, ${r.truth?'참말':'거짓말'}입니다! ${W(r.win,'이','가')} 칩 ${r.pay+r.pot}개를 가져갑니다.`;
      if(doubt)ctx.flash(r.truth?'참말':'거짓말',r.win==='me'?'good':c.me||q.me?'bad':'',`카드 ${r.card} · ${NM(r.win)} 칩 ${r.pay+r.pot}개`);
      ctx.turn(null,doubt?`카드 ${r.card} · ${r.truth?'참말':'거짓말'}`:`${NM(q.id)} 믿음`);ctx.say(null,msg);
      if(ctx.auto)await ctx.wait(150);
      // 33번(12-20): 「계속」은 내가 의심 승부에서 졌을 때만. 나머지는 판 위(칩 ±)·대화 줄에 결과를 남기고 저절로 넘어감
      else if(blStop(r,me.id))await ctx.input(res=>{ctx.bar.innerHTML=`<button class="btn">${blOver(S)?'결과 보기':'계속'}</button>`;ctx.bar.firstChild.onclick=()=>res()});
      else await ctx.wait(Math.max(1200,900+40*msg.length));
      ctx.bar.innerHTML='';
    }
    // 끝 순위(동점은 무작위)는 심판 값으로 — 온라인 기기마다 같게. 남이 보낸 순서는 칩·들킴 순서가 맞는지 검사
    const o0=blRank(S),cmp=(a,b)=>b.chips-a.chips||a.lies-b.lies,ix=await ctx.act(null,'rk',()=>o0.map(id=>S.P.findIndex(p=>p.id===id)),
      {ok:v=>Array.isArray(v)&&v.length===S.P.length&&new Set(v).size===v.length&&v.every((i,j)=>Number.isInteger(i)&&i>=0&&i<S.P.length&&(!j||cmp(S.P[v[j-1]],S.P[i])<=0))});
    const order=ix.map(i=>S.P[i].id),score={};for(const p of S.P)score[p.id]=p.chips;
    ctx.done({order,tie:blTie(S,order),score,unit:'칩',mine:[['남은 칩',me.chips],['의심 승부 이김',me.won+'번'],['의심 승부 짐',me.lost+'번'],['거짓 들킴',me.lies+'번']],review:blReview(S,id=>id==='me'?'나':info(id).name)});
  }
});
})();
