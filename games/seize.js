(()=>{
// CORE START — 의자 쟁탈 규칙(화면과 상관없음). sim/seize.test.js가 이 구간을 읽는다
// 5×5 판. 의자 9개(가운데 3점 + 판마다 흩어 놓는 1점 넷·2점 넷, 합 15점). 말은 각자 하나, 맞은편 구석(0, 24)에서 시작.
// 매 라운드 둘이 몰래 '제자리 또는 위·아래·왼쪽·오른쪽 한 칸'을 고르고 함께 움직인다.
// 같은 칸으로 가면 부딪혀 둘 다 제자리. 의자 칸에 들어가면 그 의자를 차지(상대 의자면 빼앗음). 14라운드 뒤 점수 합이 큰 쪽 승
const SZ_N=5,SZ_RD=14,SZ_MID=12,SZ_MOVES=['S','U','D','L','R'];
const szRC=i=>[Math.floor(i/SZ_N),i%SZ_N],szD=(a,b)=>{const[r1,c1]=szRC(a),[r2,c2]=szRC(b);return Math.abs(r1-r2)+Math.abs(c1-c2)};
function szDest(i,m){const[r,c]=szRC(i);return m==='S'?i:m==='U'?(r?i-SZ_N:-1):m==='D'?(r<SZ_N-1?i+SZ_N:-1):m==='L'?(c?i-1:-1):m==='R'?(c<SZ_N-1?i+1:-1):-1}
const szMoves=(S,p)=>SZ_MOVES.filter(m=>szDest(S.pos[p],m)>=0);
// 의자 놓기: 가운데·출발 구석을 뺀 칸 아무 데나 8개(1점 넷·2점 넷). 두 구석에서 잰 거리 이득(점수×(상대 거리−내 거리))의 합이 0이 될 때까지 다시 뽑는다(평균 17번)
// 12-07 전엔 점대칭 판이라 같은 수를 따라 두는 두 사람이 늘 비겼다(같은 규칙끼리 92~100% 무승부)
const SZ_CELLS=[...Array(SZ_N*SZ_N).keys()].filter(i=>i&&i!==24&&i!==SZ_MID);
const szAdv=val=>val.reduce((a,v,i)=>a+v*(szD(24,i)-szD(0,i)),0);
function szNew(R){
  const val=Array(SZ_N*SZ_N).fill(0);
  do{val.fill(0);const at=shuffle(SZ_CELLS.slice(),R).slice(0,8),vs=shuffle([1,1,1,1,2,2,2,2],R);at.forEach((i,k)=>{val[i]=vs[k]})}while(szAdv(val));
  val[SZ_MID]=3;
  return{R,val,own:Array(SZ_N*SZ_N).fill(0),pos:[0,0,24],round:0,hist:[],lw:{1:null,2:null},pend:{}}}
const szScore=(S,p)=>S.val.reduce((a,v,i)=>a+(S.own[i]===p?v:0),0);
// 한 라운드: m1=1번(사람 쪽), m2=2번의 이동
function szStep(S,m1,m2){
  if(S.round>=SZ_RD)throw new Error('이미 끝남');
  const d=[0,szDest(S.pos[1],m1),szDest(S.pos[2],m2)];if(d[1]<0||d[2]<0)throw new Error('갈 수 없는 칸');
  for(const p of[1,2])if(S.pend[p])szLearn(S,p,p===1?m2:m1); // 봇은 공개된 뒤에야 상대 이동을 배운다
  const from=S.pos.slice(),bump=d[1]===d[2],cap=[];
  if(!bump){S.pos=[0,d[1],d[2]];for(const p of[1,2]){const i=S.pos[p];if(S.val[i]&&S.own[i]!==p){cap.push({p,i,v:S.val[i],stole:S.own[i]===3-p});S.own[i]=p}}}
  S.round++;const h={m:[0,m1,m2],from,to:S.pos.slice(),bump,cap};S.hist.push(h);return h}
// 이긴 쪽: 끝날 때 가진 의자 점수 합, 같으면 가운데 3점 의자 주인, 그래도 없으면 끝날 때 가운데에 더 가까이 있는 쪽, 거리도 같으면 0(무승부)
function szWinner(S){const a=szScore(S,1),b=szScore(S,2),n=p=>szD(S.pos[p],SZ_MID);return a>b?1:b>a?2:S.own[SZ_MID]||(n(1)<n(2)?1:n(2)<n(1)?2:0)}
// 끝까지 어림: 둘 다 '가장 값진 의자(빼앗으면 두 배)÷거리'로 한 칸씩 간다고 보고 남은 라운드를 굴려 끝날 때 점수 차(p 기준)
// 마지막에 가진 의자만 세므로 일찍 잡은 의자는 빼앗기기 쉽다 → 봇은 막판에 잡으려고 자리를 잡는다(음악이 멈출 때 앉아 있는 쪽이 임자)
function szAim(val,own,pos,p,left,block=-1){let best=-1,bs=0; // block=버티는 상대가 앉은 칸(못 들어감)
  for(let i=0;i<val.length;i++)if(val[i]&&own[i]!==p&&i!==block){const d=szD(pos,i);if(d>left)continue;const g=(own[i]?2:1)*val[i]/(d+.5);if(g>bs){bs=g;best=i}}
  return best}
function szToward(a,b){if(b<0||a===b)return'S';const[r1,c1]=szRC(a),[r2,c2]=szRC(b);
  return Math.abs(r2-r1)>=Math.abs(c2-c1)?(r2>r1?'D':'U'):(c2>c1?'R':'L')}
// still=굴려 보는 동안 제자리에 있는 쪽(늘 제자리에 버티는 상대로 보일 때)
function szRoll(val,own0,pos0,left,p,still=0){const own=own0.slice(),pos=pos0.slice(),hd=()=>{let s=0;for(let i=0;i<val.length;i++)s+=own[i]===p?val[i]:own[i]?-val[i]:0;return s};
  let hs=hd();
  for(let t=left;t>0;t--){const d=[0,0,0];for(const q of[1,2])d[q]=q===still?pos[q]:szDest(pos[q],szToward(pos[q],szAim(val,own,pos[q],q,t,still?pos[still]:-1)));
    if(d[1]!==d[2]){pos[1]=d[1];pos[2]=d[2];for(const q of[1,2])if(val[pos[q]])own[pos[q]]=q}hs+=hd()}
  return hd()+(own[SZ_MID]===p?.5:own[SZ_MID]?-.5:.25*Math.sign(szD(pos[3-p],SZ_MID)-szD(pos[p],SZ_MID)))+SZ_HOLD*hs/(left+1)} // 같은 점수면 가운데 주인(없으면 가운데에 가까운 쪽)이 이기므로 반 점(¼점). 끝 점수가 같으면 일찍·오래 가진 쪽(머뭇거리지 않게)
const SZ_HOLD=.3;
// 값 표 Q[a][b]: p가 a, 상대가 b로 움직였을 때 끝까지 어림한 점수 차(p 기준)
function szMatrix(S,p,still=0){const o=3-p,ma=szMoves(S,p),mb=szMoves(S,o),left=SZ_RD-S.round-1;
  const Q=ma.map(a=>mb.map(b=>{const d=[0,0,0];d[p]=szDest(S.pos[p],a);d[o]=szDest(S.pos[o],b);
    const own=S.own.slice(),pos=S.pos.slice();
    if(d[1]!==d[2]){pos[1]=d[1];pos[2]=d[2];for(const q of[1,2])if(S.val[pos[q]])own[pos[q]]=q}
    return szRoll(S.val,own,pos,left,p,still)}));
  return{Q,ma,mb}}
// 상대 이동 짐작: 버릇 후보마다 분포, 지금까지 맞은 정도로 무게(공개된 이동만 씀)
const SZ_HY={rat:1,uni:.5,near:.4,big:.3,stay:.2,chase:.2,same:.2,mir:.2};
function szHyp(S,p,T){const o=3-p,{Q,ma,mb}=T,n=mb.length,H={},last=S.hist[S.hist.length-1],left=SZ_RD-S.round;
  const pt=m=>{const k=mb.indexOf(m);return mb.map((x,j)=>(j===k?.8:0)+(k<0?1:.2)/n)};
  const ev=mb.map((b,j)=>-ma.reduce((s,a,i)=>s+Q[i][j],0)/ma.length),mx=Math.max(...ev),ex=ev.map(v=>Math.exp((v-mx)/.5)),z=ex.reduce((a,b)=>a+b,0);
  H.rat=ex.map(v=>.9*v/z+.1/n);H.uni=mb.map(()=>1/n);
  H.near=pt(szToward(S.pos[o],szAim(S.val,S.own,S.pos[o],o,left)));
  let bi=-1;for(let i=0;i<S.val.length;i++)if(S.val[i]&&S.own[i]!==o&&(bi<0||S.val[i]>S.val[bi]||S.val[i]===S.val[bi]&&szD(S.pos[o],i)<szD(S.pos[o],bi)))bi=i;
  H.big=pt(szToward(S.pos[o],bi));H.stay=pt('S');H.chase=pt(szToward(S.pos[o],S.pos[p]));
  if(last){H.same=pt(last.m[o]);H.mir=pt(last.m[p])}
  return H}
function szLearn(S,p,m){const P=S.pend[p];S.pend[p]=null;if(!S.lw[p])S.lw[p]={};const k=P.mb.indexOf(m);if(k<0)return;
  for(const h in P.H)S.lw[p][h]=(S.lw[p][h]||0)+Math.log(Math.max(1e-3,P.H[h][k]))}
// 봇 실력: s 강함 / m 보통 / w 약함. t=무작위 폭(점수 차 단위), miss=아무 데나, learn=상대 버릇 배우기
const SZ_LV={s:{t:.25,eps:.3,miss:0,learn:1},m:{t:.6,eps:.3,miss:.08,learn:.5},w:{t:.85,eps:.3,miss:.13,learn:.25}}; // eps: 최선과 이만큼 안쪽인 수는 똑같이 무작위
const szLevel=t=>({calc:'s',fox:'s',safe:'w',coward:'w'})[t]||'m';
// 성격: 욕심=가장 큰 의자 쪽, 여우=빼앗기 좋아함, 겁쟁이=상대 옆으로 안 감
function szTilt(S,p,type,m){const d=szDest(S.pos[p],m),o=3-p;
  if(type==='fox')return S.own[d]===o?.4:0;
  if(type==='coward')return d!==S.pos[p]&&szD(d,S.pos[o])<=1?-.5:0;
  if(type==='greedy'){let bi=-1;for(let i=0;i<S.val.length;i++)if(S.val[i]&&S.own[i]!==p&&(bi<0||S.val[i]>S.val[bi]))bi=i;return bi>=0&&szD(d,bi)<szD(S.pos[p],bi)?.4:0}
  return 0}
function szChoose(S,p,R,L,type){
  let T=szMatrix(S,p);const H=szHyp(S,p,T);S.pend[p]={H,mb:T.mb};
  if(R()<L.miss)return T.ma[Math.floor(R()*T.ma.length)];
  const lw=S.lw[p]||{},ks=Object.keys(H),l=ks.map(h=>Math.log(SZ_HY[h])+L.learn*(lw[h]||0)),mx=Math.max(...l),w=l.map(v=>Math.exp(v-mx)),z=w.reduce((a,b)=>a+b,0);
  let q=T.mb.map((x,j)=>ks.reduce((s,h,k)=>s+w[k]/z*H[h][j],0));
  const h2=S.hist.slice(-2);if(w[ks.indexOf('stay')]/z>.5||h2.length===2&&h2.every(h=>h.m[3-p]==='S')){T=szMatrix(S,p,3-p);q=T.mb.map(b=>b==='S'?1:0)} // 상대가 늘(또는 두 번 잇달아) 제자리에 버티면 이번에도·끝까지 그렇게 본다
  const ev=T.ma.map((a,i)=>T.Q[i].reduce((s,v,j)=>s+q[j]*v,0)+szTilt(S,p,type,a)),top=Math.max(...ev),e0=(L.eps||0)+(S.round<3?.4:0),ws=ev.map(v=>v>=top-e0?1:Math.exp((v-top+e0)/L.t));
  let r=R()*ws.reduce((a,b)=>a+b,0);for(let i=0;i<ws.length;i++){r-=ws[i];if(r<=0)return T.ma[i]}return T.ma[T.ma.length-1]}
// 봇 이동. 상대가 이번에 고른 이동은 받지 않는다(엿보기 없음). 처음 세 라운드는 비슷한 수의 폭을 넓혀 판마다 길이 달라지게
const szBot=(S,p,R,type,lv)=>szChoose(S,p,R,SZ_LV[lv||szLevel(type)],type); // lv: 이 판만 단계(일곱 밤 결승) — 없으면 성격대로
function szGame(R,side){const S=szNew(R);while(S.round<SZ_RD)szStep(S,szBot(S,1,R,side[1].type,side[1].lv),szBot(S,2,R,side[2].type,side[2].lv));return S}
const szTie=(o,draw)=>draw?[{ids:o.slice()}]:[]; // 비기면 공개 무작위로 가른 두 사람 — 돌림판용(12-19)
const EXPORT={szTie,SZ_N,SZ_RD,SZ_MID,SZ_MOVES,SZ_LV,SZ_CELLS,szAdv,szRC,szD,szDest,szMoves,szNew,szScore,szStep,szWinner,szAim,szToward,szRoll,szMatrix,szHyp,szLevel,szChoose,szBot,szGame};
// CORE END

const SZ_TALK={ // 0 시작 · 1 봇이 이김 · 2 봇이 짐 · 3 봇이 빼앗음 · 4 부딪힘
  greedy:['큰 의자는 다 내 거야.','전부 내 의자다!','의자가 모자랐어.','그 의자, 내가 가져간다.','비켜, 내 자리야!'],
  safe:['가까운 의자부터 챙길게요.','휴, 지켜냈네요.','아이고, 다 뺏겼네요.','이 정도는 가져가도 되죠?','어이쿠, 부딪혔네요.'],
  calc:['동선은 이미 계산했습니다.','예상대로입니다.','흥미로운 움직임이었군요.','빈틈이 보였습니다.','같은 계산을 했군요.'],
  bluff:['난 가운데로 간다. 진짜야.','봤지? 다 내 의자야!','…일부러 양보한 거야.','봤냐, 이게 실력이야!','내가 거기 갈 줄 알았지?'],
  loyal:['정정당당하게 가겠습니다.','좋은 승부였습니다.','제가 졌습니다. 인정합니다.','미안하지만 가져가겠습니다.','같은 생각이었네요.'],
  fox:['어디로 갈지 다 보여.','걸려들었네.','흠, 이번만 봐준다.','네 의자, 잘 쓸게.','거기 올 줄 알았어.'],
  coward:['저, 저는 구석에 있을게요…','어? 제가 이겼어요?','으앗, 안 돼…','죄, 죄송해요!','으악, 부딪혔다!'],
};
const SZ_GO={U:'위로',D:'아래로',L:'왼쪽으로',R:'오른쪽으로'};
const szSt=(me,c)=>`<span class="seize-st ${me?'seize-w':'seize-k'}"${me?'':` style="--c:${c}"`}></span>`;
// 소개용 작은 판: ch={칸:[점수,주인]}, pc={칸:1|2}, hot=빛나는 칸
const szMini=(ch,pc={},hot=[])=>`<div class="seize-mini">${Array.from({length:25},(x,i)=>{const c=ch[i];
  return`<i class="${c?'seize-ch'+(c[1]?' seize-o'+c[1]:''):''}${hot.includes(i)?' seize-hot':''}">${c?`<b>${c[0]}</b>`:''}${pc[i]?szSt(pc[i]===1,'#e0566f'):''}</i>`}).join('')}</div>`;
const SZ_DEMO={12:[3,0],6:[2,0],3:[2,0],13:[2,0],18:[2,0],10:[1,0],7:[1,0],21:[1,0],14:[1,0]}; // 거리 이득 합 0인 배치 예

LS.register({
  id:'seize',title:'의자 쟁탈',cat:'final',players:2,range:[2,2],
  desc:'둘이 동시에 몰래 움직여 의자를 차지하고 빼앗는 1:1 수읽기. 끝날 때 가진 의자만 셉니다.',
  sim(R,players){players=players.map(p=>({...p,type:p.type||'calc'})); // 나는 type이 없으면 calc
    const side={1:players[0],2:players[1]},S=szGame(R,side),w=szWinner(S),a=szScore(S,1),b=szScore(S,2);
    const order=w===2||(!w&&R()<.5)?[side[2].id,side[1].id]:[side[1].id,side[2].id];
    return{order,tie:szTie(order,!w),score:{[side[1].id]:a,[side[2].id]:b},draw:!w}},
  goal:"끝날 때 의자 점수를 더 많이",core:["둘이 몰래 갈 칸(한 칸 또는 제자리)을 골라 함께 움직여요.","의자에 들어가면 차지하고, 상대 의자에 들어가면 빼앗아요.","같은 칸으로 가면 둘 다 제자리로. 앉아 버티면 지켜요."],
  ref:`<h4>움직임</h4><p>위·아래·왼쪽·오른쪽 한 칸, 또는 제자리. 둘이 몰래 골라 함께 움직여요.</p>
<table><tr><td>빈 의자에 들어감</td><td>차지</td></tr><tr><td>상대 의자에 들어감</td><td>빼앗음</td></tr><tr><td>둘이 같은 칸으로</td><td>부딪혀 둘 다 제자리(의자에 앉아 버티면 지켜요)</td></tr></table>
<h4>의자 점수</h4><p>가운데 3점 1개 · 2점 4개 · 1점 4개. 가운데 말고는 판마다 자리가 달라요.</p>
<h4>끝</h4><p>${SZ_RD}라운드 뒤 가진 의자 점수 합 → 같으면 가운데 의자 주인 → 없으면 가운데에 더 가까운 쪽 → 그래도 같으면 무승부</p>`,
  rules:`<ol><li>5×5 판에 의자 9개가 있어요. 가운데는 <b>3점</b>, 나머지 1점 넷·2점 넷은 <b>판마다 다르게</b> 흩어 놓아요. 두 구석에서 잰 거리로 따지면 양쪽이 공평해요.</li>
<li>말은 각자 하나, 맞은편 구석에서 시작해요.</li>
<li>매 라운드 둘이 <b>몰래</b> 갈 칸을 골라요(위·아래·왼쪽·오른쪽 한 칸 또는 제자리). 그리고 함께 움직여요.</li>
<li>의자 칸에 들어가면 그 의자를 <b>차지</b>해요. 상대 의자에 들어가면 <b>빼앗아요</b>.</li>
<li>둘이 <b>같은 칸</b>으로 가면 부딪혀 둘 다 제자리로 돌아가요. 그래서 의자에 버티고 앉아 있으면 지킬 수 있어요.</li>
<li><b>14라운드</b>가 끝날 때 <b>가지고 있는</b> 의자 점수 합이 큰 쪽이 이겨요. 같으면 가운데 의자 주인, 주인이 없으면 끝날 때 <b>가운데에 더 가까이</b> 있는 쪽이 이겨요. 거리도 같으면 무승부예요.</li></ol>`,
  intro:{kick:'FINAL 06',slides:[
    {art:`<div class="tcard"><div class="kick">FINAL 06</div><div class="tt serif">의자 쟁탈</div><div class="ts">FINAL · 1:1 BOARD</div><div class="ln2"></div></div>`,line:'결승 보드, 의자 쟁탈을 소개하겠습니다.'},
    {art:szMini(SZ_DEMO,{0:1,24:2},[12]),line:'5×5 판에 점수가 다른 의자 아홉 개가 있습니다.',memo:'가운데 의자가 3점, 나머지는 1점이나 2점입니다. 놓이는 자리는 판마다 다릅니다.'},
    {art:szMini(SZ_DEMO,{0:1,24:2},[1,5,0,19,23,24]),line:'매 라운드 두 분이 몰래 갈 칸을 고르고, 함께 움직입니다.',memo:'위, 아래, 왼쪽, 오른쪽 한 칸. 또는 제자리입니다.'},
    {art:szMini({...SZ_DEMO,6:[2,1],13:[2,2]},{6:1,13:2},[6,13]),line:'의자 칸에 들어가면 그 의자를 차지합니다. 상대 의자도 빼앗을 수 있습니다.'},
    {art:szMini({...SZ_DEMO,12:[3,1]},{12:1,17:2},[12]),line:'같은 칸으로 가면 부딪혀 둘 다 제자리로 돌아갑니다.',memo:'그래서 의자에 버티고 앉아 있으면 지킬 수 있습니다.'},
    {art:`<div class="tlw"><div class="tl"><span>14라운드</span>›<span>끝날 때 가진 의자</span></div><div class="tlb">같으면 가운데 의자 주인, 없으면 가운데에 가까운 쪽</div></div>`,
     line:'그럼, 게임을 시작하겠습니다.',memo:'14라운드가 끝날 때 가지고 있는 의자만 셉니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.seize-wrap{display:flex;flex-direction:column;gap:8px}
.seize-info{display:flex;align-items:stretch;gap:6px}
.seize-side{flex:1 1 0;min-width:0;display:flex;align-items:center;gap:6px;border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:4px 7px}
.seize-side.seize-me{border-color:rgba(236,210,154,.4)}
.seize-side>.seize-st{width:22px;height:22px;flex:none}
.seize-side div{min-width:0;line-height:1.2;flex:1}
.seize-side b{display:block;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.seize-side small{display:block;font-size:11px;color:var(--mu);white-space:nowrap}
.seize-side em{flex:none;font-style:normal;font-size:20px;font-weight:900;color:var(--gold2)}.seize-side.seize-op em{color:#ff9c94}
.seize-mid{flex:none;display:grid;place-items:center;text-align:center;min-width:50px;line-height:1.15}
.seize-mid b{font-size:17px;color:var(--gold2);font-weight:900}.seize-mid small{font-size:11px;color:var(--mu)}
.seize-st{display:block;border-radius:50%;box-shadow:0 2px 5px rgba(0,0,0,.7)}
.seize-w{background:radial-gradient(circle at 35% 30%,#fff,#ddd5c2 60%,#a89f8a);border:1.5px solid #8f8572}
.seize-k{background:radial-gradient(circle at 35% 30%,#55525e,#26252c 60%,#121116);border:2px solid var(--c,var(--red))}
.seize-bd{position:relative;width:100%;max-width:min(300px,calc(100vh - 350px));max-width:min(300px,calc(100dvh - 350px));min-width:225px;aspect-ratio:1;margin:0 auto;padding:5px;border:1px solid rgba(201,164,92,.35);border-radius:12px;background:#111015}
.seize-g{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;width:100%;height:100%}
.seize-c{min-width:0;padding:0;border:1px solid rgba(255,255,255,.06);border-radius:8px;background:#16151b;display:grid;place-items:center;position:relative;-webkit-tap-highlight-color:transparent}
.seize-c svg{position:absolute;width:56%;height:56%;opacity:.55}
.seize-c b{position:absolute;right:3px;bottom:1px;font-size:12px;font-weight:900;color:#e0c180;line-height:1.1}
.seize-c.seize-ch{background:#1d1a14;border-color:rgba(201,164,92,.3)}
.seize-c.seize-o1{background:linear-gradient(180deg,#3a301c,#241d10);border-color:var(--gold2)}.seize-c.seize-o1 b{color:var(--gold2)}.seize-c.seize-o1 svg{opacity:.9}
.seize-c.seize-o2{background:linear-gradient(180deg,#3a1a1c,#22100f);border-color:var(--red)}.seize-c.seize-o2 b{color:#ff9c94}.seize-c.seize-o2 svg{opacity:.9}
.seize-c.seize-can{box-shadow:inset 0 0 0 2px rgba(236,210,154,.55);cursor:pointer}
.seize-c.seize-can::after{content:"";position:absolute;width:18%;height:18%;border-radius:50%;background:rgba(236,210,154,.55)}
.seize-c.seize-sel{box-shadow:inset 0 0 0 3px var(--gold2),0 0 14px rgba(236,210,154,.5)}
.seize-c.seize-flip{animation:seize-flip .5s}
.seize-pw{position:absolute;width:calc((100% - 10px) / 5 * .62);aspect-ratio:1;transform:translate(-50%,-50%);transition:left .42s ease,top .42s ease;pointer-events:none;z-index:2}
.seize-pw .seize-st{width:100%;height:100%}
.seize-pw.seize-bump{animation:seize-shake .45s}
.seize-tip{font-size:11.5px;color:var(--mu);text-align:center;line-height:1.35;min-height:16px}.seize-tip b{color:var(--gold2)}
@keyframes seize-shake{20%{margin-left:-5px}40%{margin-left:5px}60%{margin-left:-4px}80%{margin-left:3px}}
@keyframes seize-flip{0%{transform:scale(1)}40%{transform:scale(1.12)}100%{transform:scale(1)}}
.seize-mini{display:grid;grid-template-columns:repeat(5,36px);gap:4px;padding:5px;border:1px solid rgba(201,164,92,.35);border-radius:10px;background:#111015;animation:fin .5s backwards}
.seize-mini i{height:36px;border-radius:7px;border:1px solid rgba(255,255,255,.06);background:#16151b;position:relative;display:grid;place-items:center}
.seize-mini i b{position:absolute;right:3px;bottom:1px;font-size:11px;font-weight:900;color:#e0c180;font-style:normal}
.seize-mini i.seize-ch{background:#1d1a14;border-color:rgba(201,164,92,.3)}
.seize-mini i.seize-o1{background:#3a301c;border-color:var(--gold2)}.seize-mini i.seize-o2{background:#3a1a1c;border-color:var(--red)}
.seize-mini i.seize-hot{box-shadow:0 0 0 2px rgba(236,210,154,.6),0 0 10px rgba(236,210,154,.4)}
.seize-mini i .seize-st{width:24px;height:24px}
@media (max-width:359px){.seize-mini{grid-template-columns:repeat(5,32px)}.seize-mini i{height:32px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    const PL=ctx.players,me=PL.find(p=>p.me)||PL[0],op=PL.find(p=>p!==me),lv=op.lv||szLevel(op.type),line=k=>(SZ_TALK[op.type]||SZ_TALK.calc)[k];
    // 판은 화면 기준(나 1·왼쪽 위 0번 칸). 온라인 값은 자리 0이 1인 판 기준: 자리 1 기기는 판을 180도 돌려(칸 24-i, 위↔아래·왼쪽↔오른쪽) 읽는다
    const S=szNew(await ctx.rs('s')),fl=me!==PL[0],RM={S:'S',U:'D',D:'U',L:'R',R:'L'},gm=m=>fl?RM[m]:m;
    if(fl)S.val=S.val.map((v,i)=>S.val[24-i]);
    const mv=(pid,p,f)=>ctx.act(pid,'m'+S.round,async()=>gm(await f()),{secret:true,ok:v=>szMoves(S,p).includes(gm(v))}).then(gm);
    let sel=null,can=[],sayT=0,tip=0,flips=new Set(),bumped=false,myCaps=0,mySteal=0,myBump=0;
    const nm=p=>p===1?'당신':op.name,sub=p=>p===1?'당신이':jo(op.name,'이','가');
    const say=async(id,t)=>{const w=sayT-Date.now();if(w>0)await ctx.wait(w);ctx.say(id,t);sayT=Date.now()+900+40*t.length};
    ctx.body.innerHTML=`<div class="seize-wrap"><div class="seize-info"></div><div class="seize-bd"><div class="seize-g"></div><span class="seize-pw" data-p="1">${szSt(1)}</span><span class="seize-pw" data-p="2">${szSt(0,op.c)}</span></div><div class="seize-tip"></div></div>`;
    const wrap=ctx.body.firstChild,info=wrap.querySelector('.seize-info'),g=wrap.querySelector('.seize-g'),tipEl=wrap.querySelector('.seize-tip'),pw=[0,...wrap.querySelectorAll('.seize-pw')];
    wrap.appendChild(ctx.talk);
    const chairs=p=>S.own.filter((o,i)=>o===p&&S.val[i]).length;
    const side=p=>{const q=p===1?me:op;return`<div class="seize-side ${p===1?'seize-me':'seize-op'}">${szSt(p===1,op.c)}<div><b>${esc(q.name)}</b><small>의자 ${chairs(p)}개</small></div><em>${szScore(S,p)}</em></div>`};
    const xy=i=>{const[r,c]=szRC(i);return[(c+.5)/5*100,(r+.5)/5*100]};
    const draw=()=>{
      info.innerHTML=side(1)+`<div class="seize-mid"><b>${Math.min(S.round+1,SZ_RD)}/${SZ_RD}</b><small>라운드</small></div>`+side(2);
      g.innerHTML=S.val.map((v,i)=>{let c='seize-c';if(v)c+=' seize-ch';if(S.own[i])c+=' seize-o'+S.own[i];if(can.includes(i))c+=' seize-can';if(i===sel)c+=' seize-sel';if(flips.has(i))c+=' seize-flip';
        const[r,cc]=szRC(i);return`<button class="${c}" data-i="${i}"${can.includes(i)?'':' tabindex="-1"'} aria-label="${r+1}행 ${cc+1}열${v?` ${v}점 의자${S.own[i]?S.own[i]===1?' 내 것':' 상대 것':''}`:''}${S.pos[1]===i?' 내 말':''}${S.pos[2]===i?' 상대 말':''}">${v?CHAIR+`<b>${v}</b>`:''}</button>`}).join('');
      for(const p of[1,2]){const[x,y]=xy(S.pos[p]);pw[p].style.left=`calc(5px + (100% - 10px) * ${x/100})`;pw[p].style.top=`calc(5px + (100% - 10px) * ${y/100})`}
      ctx.pill(`${Math.min(S.round+1,SZ_RD)}/${SZ_RD} 라운드`);
    };
    const myMove=()=>ctx.input(resolve=>{
      const ms=szMoves(S,1);can=ms.map(m=>szDest(S.pos[1],m));sel=null;draw();
      ctx.bar.innerHTML='<button class="btn" disabled>갈 칸을 누르세요</button>';const go=ctx.bar.firstChild;
      ctx.hint('빛나는 칸을 눌러 갈 곳을 고르세요. 내 칸을 누르면 제자리예요.');
      g.onclick=e=>{const t=e.target.closest('[data-i]');if(!t)return;const i=+t.dataset.i;if(!can.includes(i))return;sel=i;draw();
        go.disabled=false;go.textContent=i===S.pos[1]?'제자리에 있기':`${SZ_GO[ms[can.indexOf(i)]]} 가기`};
      go.onclick=()=>{if(sel==null||!can.includes(sel))return;const m=ms[can.indexOf(sel)];g.onclick=null;can=[];sel=null;ctx.bar.innerHTML='';resolve(m)};
    });
    draw();
    ctx.card({kick:'FINAL 06',big:'의자 쟁탈',sm:`${SZ_RD}라운드 · 의자 9개 · 합 15점`});
    await ctx.wait(1900);
    await say(null,'둘이 동시에 몰래 움직입니다. 의자에 들어가면 차지합니다.');
    await say(op.id,line(0));
    while(S.round<SZ_RD){
      ctx.picked(null);flips=new Set();draw();
      const left=SZ_RD-S.round;
      tipEl.innerHTML=left===1?'<b>마지막 라운드</b> · 끝날 때 가진 의자만 셉니다':`끝날 때 가진 의자만 셉니다 · 남은 라운드 <b>${left}</b>`;
      if(!tip++&&!ctx.auto)await say(null,'빛나는 칸을 눌러 갈 곳을 고르십시오. 상대도 몰래 고릅니다.');
      const m1=await mv(me.id,1,async()=>{if(ctx.auto){await ctx.wait(150);return szBot(S,1,ctx.R,me.type||'loyal')}return myMove()}); // 관전: 내 자리 봇도 제 성격대로(12-18 점검 17번)
      ctx.hint('');
      // 상대는 내 이동을 보지 않고 고른다(몰래 동시에, 내 것부터). 둘 다 고르면 함께 움직인다
      ctx.picked(me.id);const m2=await mv(op.id,2,async()=>{await ctx.think(op.id,700+ctx.R()*900);return szBot(S,2,ctx.R,op.type,lv)});ctx.picked(op.id);
      const h=szStep(S,m1,m2);
      if(h.bump){ // 부딪힘: 같은 칸까지 반쯤 갔다가 제자리로
        const d=szDest(h.from[1],m1),[x,y]=xy(d);for(const p of[1,2]){if(h.from[p]===d)continue;const[fx,fy]=xy(h.from[p]);pw[p].style.left=`calc(5px + (100% - 10px) * ${(fx+(x-fx)*.45)/100})`;pw[p].style.top=`calc(5px + (100% - 10px) * ${(fy+(y-fy)*.45)/100})`}
        await ctx.wait(420);for(const p of[1,2]){pw[p].classList.remove('seize-bump');void pw[p].offsetWidth;pw[p].classList.add('seize-bump')}}
      h.cap.forEach(c=>flips.add(c.i));draw();await ctx.wait(450);
      const mine=h.cap.find(c=>c.p===1),his=h.cap.find(c=>c.p===2);
      if(mine){myCaps++;if(mine.stole)mySteal++}if(h.bump)myBump++;
      if(his&&his.stole)ctx.flash('빼앗김','bad',`${his.v}점 의자`);else if(mine&&mine.stole)ctx.flash('빼앗음','good',`${mine.v}점 의자`);else if(h.bump)ctx.flash('부딪힘','',`둘 다 제자리`);
      const ln=[];
      if(h.bump)ln.push('부딪혔습니다. 둘 다 제자리로 돌아갑니다.');
      for(const c of h.cap)ln.push(`${sub(c.p)} ${c.v}점 의자를 ${c.stole?'빼앗았':'차지했'}습니다.`);
      if(!ln.length)ln.push(`${jo(op.name,'은','는')} ${m2==='S'?'제자리에 있었습니다':SZ_GO[m2]+' 갔습니다'}.`);
      await say(null,ln.join(' '));
      if(his&&his.stole&&op.type!=='human'&&TK(1,S.round)()<.6)await say(op.id,line(3));else if(h.bump&&!bumped&&op.type!=='human'&&TK(2,S.round)()<.6){bumped=true;await say(op.id,line(4))}
      await ctx.wait(ctx.auto?100:500);
    }
    const w=szWinner(S),a=szScore(S,1),b=szScore(S,2),tieMid=a===b;
    draw();ctx.turn(null,w===1?'당신 승리':w===2?op.name+' 승리':'무승부');
    ctx.flash(w===1?'승리':w===2?'패배':'무승부',w===1?'good':w===2?'bad':'',`${a} : ${b}`);
    await say(null,tieMid?(w?`${a} 대 ${b} 동점. ${S.own[SZ_MID]?'가운데 의자 주인':'가운데에 더 가까운'} ${sub(w)} 이깁니다.`:`${a} 대 ${b}, 가운데까지 거리도 같아 무승부입니다.`):`${a} 대 ${b}, ${sub(w)} 이겼습니다.`);
    if(w&&op.type!=='human'&&TK(3)()<.8)await say(op.id,line(w===2?1:2));
    if(ctx.auto)await ctx.wait(400);
    else await ctx.input(r=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>r()});
    ctx.bar.innerHTML='';
    const order=w===2||(!w&&(await ctx.rs('dr'))()<.5)?[op.id,'me']:['me',op.id];
    ctx.done({order,tie:szTie(order,!w),draw:!w,score:{me:a,[op.id]:b},unit:'점',note:'점수가 같고 가운데 의자 주인도 없으며, 가운데까지 거리도 같아 무승부입니다.',
      mine:[['의자 점수',a+'점'],['차지',myCaps+'번'],['빼앗음',mySteal+'번'],['부딪힘',myBump+'번']]});
  }
});
})();
