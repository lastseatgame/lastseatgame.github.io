(()=>{
// CORE START — 경매 사목 규칙(화면과 상관없음). sim/bid4.test.js가 이 구간을 읽는다
// 5×5 판. 매 차례 둘이 몰래 칩을 걸고 많이 건 쪽이 돌 하나를 놓는다. 이긴 쪽이 건 칩은 상대에게 간다(칩 합은 늘 20).
// 같은 수면 ★를 가진 쪽이 이기고 ★는 상대에게 넘어간다. 한 줄 넷이면 승, 판이 다 차면 칩이 많은 쪽(같으면 ★) 승 → 무승부 없음
const B4_N=5,B4_K=4,B4_CH=10;
const B4_LINES=(()=>{const L=[],n=B4_N,k=B4_K;
  for(let r=0;r<n;r++)for(let c=0;c<n;c++)for(const[dr,dc]of[[0,1],[1,0],[1,1],[1,-1]]){
    const er=r+dr*(k-1),ec=c+dc*(k-1);if(er<0||er>=n||ec<0||ec>=n)continue;
    L.push(Array.from({length:k},(x,i)=>(r+dr*i)*n+c+dc*i))}
  return L})();
const B4_CL=Array.from({length:B4_N*B4_N},(x,i)=>B4_LINES.map((l,j)=>l.includes(i)?j:-1).filter(j=>j>=0)); // 칸마다 지나는 줄
function b4New(R,star){return{b:Array(B4_N*B4_N).fill(0),c:[0,B4_CH,B4_CH],star:star||(R()<.5?1:2),n:0,win:0,line:null,full:false,bidder:0,hist:[],lw:{1:null,2:null},pend:{}}}
const b4Ok=(S,p,x)=>Number.isInteger(x)&&x>=0&&x<=S.c[p];
// 입찰 공개: x1=1번(사람 쪽) 칩, x2=2번 칩. 이긴 쪽이 낸 칩은 상대에게, 같으면 ★ 주인이 이기고 ★는 넘어간다
function b4Bid(S,x1,x2){
  if(S.win||S.bidder)throw new Error('지금은 입찰 차례가 아님');
  const x=[0,x1,x2];for(const p of[1,2])if(!b4Ok(S,p,x[p]))throw new Error('잘못된 칩 '+x[p]);
  for(const p of[1,2])if(S.pend[p])b4Learn(S,p,x[3-p]); // 봇은 공개된 뒤에야 상대 입찰을 배운다
  const tie=x1===x2,w=tie?S.star:x1>x2?1:2,c0=S.c.slice();
  S.c[w]-=x[w];S.c[3-w]+=x[w];if(tie)S.star=3-w;
  const h={x1,x2,w,tie,c:c0,at:-1};S.hist.push(h);S.bidder=w;return h}
function b4Place(S,p,i){
  if(S.win||S.bidder!==p||!Number.isInteger(i)||i<0||i>=S.b.length||S.b[i])throw new Error('둘 수 없는 칸 '+i);
  S.b[i]=p;S.n++;S.bidder=0;S.hist[S.hist.length-1].at=i;
  for(const j of B4_CL[i]){const l=B4_LINES[j];if(l.every(k=>S.b[k]===p)){S.win=p;S.line=l;return S.win}}
  if(S.n===S.b.length){S.full=true;S.win=S.c[1]>S.c[2]?1:S.c[2]>S.c[1]?2:S.star}
  return S.win}
// 판 읽기: 내 돌만 있는 줄(1·2·3개 → 1·4·12점), 상대 돌만 있는 줄은 빼기. 바로 이기는 칸 수(tp 나, to 상대)
const B4_W=[0,1,4,12];
function b4Sum(b,p){let s=0;const wp=new Set(),wo=new Set();
  for(const l of B4_LINES){let a=0,o=0,e=-1;for(const k of l){if(b[k]===p)a++;else if(b[k])o++;else e=k}
    if(!o&&a){s+=B4_W[Math.min(a,3)];if(a===3)wp.add(e)}else if(!a&&o){s-=B4_W[Math.min(o,3)];if(o===3)wo.add(e)}}
  return{s,tp:wp.size,to:wo.size,full:b.every(x=>x)}}
// 바로 이기는 칸이 t개인 쪽(칩 a)이 매번 전부 걸 때 상대(칩 o)가 t번 연달아 막을 수 있는가
function b4Hold(t,a,o,starO){for(let i=0;i<t;i++){const need=a+(starO?0:1);if(o<need)return false;o-=need;a+=need;starO=false}return true}
// 이길 가능성(0~1). 다음은 늘 입찰이다
const B4_E={line:.09,chip:.16,thr:.55,star:.12};
function b4Eval(m,cp,co,starP){
  if(m.full)return cp>co||cp===co&&starP?1:0;
  if(m.tp&&m.to)return cp>co||cp===co&&starP?1:0; // 둘 다 한 칸만 남음: 다음 입찰을 이기는 쪽이 이긴다
  if(m.tp&&!b4Hold(m.tp,cp,co,!starP))return 1;
  if(m.to&&!b4Hold(m.to,co,cp,starP))return 0;
  const z=B4_E.line*m.s+B4_E.chip*(cp-co)+B4_E.thr*(m.tp-m.to)+B4_E.star*(starP?1:-1);
  return 1/(1+Math.exp(-z))}
// p가 놓을 수 있는 칸마다 값(칩·★는 지금 그대로)
function b4Cells(S,p){const o=3-p,out=[];
  for(let i=0;i<S.b.length;i++)if(!S.b[i]){S.b[i]=p;
    const win=B4_CL[i].some(j=>B4_LINES[j].every(k=>S.b[k]===p)),m=b4Sum(S.b,p);
    out.push({i,v:win?1:b4Eval(m,S.c[p],S.c[o],S.star===p),m,win});S.b[i]=0}
  return out}
// 봇 실력: s 강함 / m 보통(12-07 약함 없앰). t=입찰 무작위 폭, eps=비슷한 칸 폭, miss=엉뚱한 칸, learn=상대 버릇 배우기
const B4_LV={s:{t:.012,eps:.012,miss:0,learn:1},m:{t:.04,eps:.04,miss:.1,learn:.5}};
const b4Level=t=>({calc:'s',fox:'s'})[t]||'m'; // 12-07 노아·코코도 보통: 약함(w)은 어떻게 맞춰도 생각하는 사람에게 77~96% 짐
const B4_TILT={greedy:.03,bluff:.01,safe:-.015,coward:-.025}; // 성격: 크게 걸기(+)·작게 걸기(−). 12-07 노아·코코 작게 걸기를 반으로(사람이 읽고 싸게 이겨 80% 짐)
function b4Place1(S,p,R,lv){const L=B4_LV[lv]||B4_LV.m,cs=b4Cells(S,p);
  const w=cs.find(x=>x.win);if(w)return w.i;
  cs.sort((a,b)=>b.v-a.v);
  if(R()<L.miss)return cs[Math.floor(R()*Math.min(4,cs.length))].i;
  const top=cs.filter(x=>x.v>=cs[0].v-L.eps);return top[Math.floor(R()*top.length)].i}
const b4Best=(S,p)=>{const cs=b4Cells(S,p);let b=cs[0];for(const x of cs)if(x.win||x.v>b.v&&!b.win)b=x;return b};
// 값 표 M[b][x]: p가 b, 상대가 x를 걸었을 때 p의 이길 가능성(각자 가장 좋은 칸에 놓는다고 보고)
function b4Matrix(S,p){const o=3-p,cp=S.c[p],co=S.c[o],mb=b4Best(S,p),ob=b4Best(S,o);
  const om={s:-ob.m.s,tp:ob.m.to,to:ob.m.tp,full:ob.m.full};
  const M=[];for(let b=0;b<=cp;b++){const row=[];for(let x=0;x<=co;x++){
    const tie=b===x,wn=tie?S.star===p:b>x,st=tie?3-S.star:S.star;
    row.push(wn?(mb.win?1:b4Eval(mb.m,cp-b,co+b,st===p)):(ob.win?0:b4Eval(om,cp+x,co-x,st===p)))}M.push(row)}
  return M}
// 상대 입찰 짐작: 버릇 후보마다 분포, 지금까지 맞은 정도로 무게(공개된 입찰만 씀, 엿보지 않음)
const B4_HY={rat:1,uni:.5,zero:.3,all:.3,half:.3,same:.3,mir:.3,mir1:.3,ratio:.3};
function b4Pt(n,t){const d=[];let z=0;for(let x=0;x<=n;x++){const v=Math.exp(-((x-t)**2)/.6);d.push(v);z+=v}return d.map(v=>.88*v/z+.12/(n+1))}
function b4Hyp(S,p,M){const o=3-p,co=S.c[o],cp=S.c[p],last=S.hist[S.hist.length-1],H={};
  const ox=h=>p===1?h.x2:h.x1,px=h=>p===1?h.x1:h.x2,cl=v=>Math.max(0,Math.min(co,v));
  // 생각하는 상대: 내가 아무 수나 낸다고 보고 상대가 가장 좋은 수 근처
  const ev=[];for(let x=0;x<=co;x++){let s=0;for(let b=0;b<=cp;b++)s+=1-M[b][x];ev.push(s/(cp+1))}
  const mx=Math.max(...ev),ex=ev.map(v=>Math.exp((v-mx)/.02)),z=ex.reduce((a,b)=>a+b,0);H.rat=ex.map(v=>.9*v/z+.1/(co+1));
  H.uni=Array(co+1).fill(1/(co+1));H.zero=b4Pt(co,0);H.all=b4Pt(co,co);H.half=b4Pt(co,co/2);
  if(last){H.same=b4Pt(co,cl(ox(last)));H.mir=b4Pt(co,cl(px(last)));H.mir1=b4Pt(co,cl(px(last)+1))}
  const rs=S.hist.filter(h=>h.c[o]>0).map(h=>ox(h)/h.c[o]);if(rs.length)H.ratio=b4Pt(co,co*rs.reduce((a,b)=>a+b,0)/rs.length);
  return H}
function b4Learn(S,p,x){const P=S.pend[p];S.pend[p]=null;if(!S.lw[p])S.lw[p]={};
  for(const h in P)S.lw[p][h]=(S.lw[p][h]||0)+Math.log(Math.max(1e-3,P[h][x]||0))}
function b4Pred(S,p,H,learn){const co=S.c[3-p],lw=S.lw[p]||{},ks=Object.keys(H);
  const l=ks.map(h=>Math.log(B4_HY[h])+learn*(lw[h]||0)),mx=Math.max(...l),w=l.map(v=>Math.exp(v-mx)),z=w.reduce((a,b)=>a+b,0);
  const q=Array(co+1).fill(0);ks.forEach((h,j)=>H[h].forEach((v,x)=>q[x]+=w[j]/z*v));return q}
// 봇 입찰. 상대가 이번에 건 칩은 받지 않는다(엿보기 없음)
function b4Bot(S,p,R,type,lv){ // lv: 이 판만 단계(일곱 밤 결승) — 없으면 성격대로
  if(type==='bluff'&&S.c[p]&&R()<.12){b4Choose(S,p,R,B4_LV.m,0);return Math.floor(R()*(S.c[p]+1))} // 허세: 가끔 엉뚱하게(그래도 상대 입찰은 배운다)
  return b4Choose(S,p,R,B4_LV[lv]||B4_LV[b4Level(type)],B4_TILT[type]||0)}
function b4Choose(S,p,R,L,tilt){
  const cp=S.c[p];if(!cp){S.pend[p]=null;return 0}
  const M=b4Matrix(S,p),H=b4Hyp(S,p,M);S.pend[p]=H;
  const q=b4Pred(S,p,H,L.learn),ev=M.map((row,b)=>row.reduce((s,v,x)=>s+q[x]*v,0)+tilt*b/cp),mx=Math.max(...ev),w=ev.map(v=>Math.exp((v-mx)/L.t));
  let r=R()*w.reduce((a,b)=>a+b,0);for(let b=0;b<=cp;b++){r-=w[b];if(r<=0)return b}return cp}
// 봇끼리 한 판 / 3판 2선승. side={1:{type},2:{type}}. star=그 판 ★를 먼저 가진 쪽
const B4_NEED=2,B4_GAMES=3;
function b4Game(R,side,star){const S=b4New(R,star);let k=0;
  while(!S.win){const h=b4Bid(S,b4Bot(S,1,R,side[1].type,side[1].lv),b4Bot(S,2,R,side[2].type,side[2].lv));b4Place(S,h.w,b4Place1(S,h.w,R,B4_LV[side[h.w].lv]?side[h.w].lv:b4Level(side[h.w].type)));if(++k>40)throw new Error('끝나지 않음')}
  return S}
// 1판 ★는 무작위, 다음 판부터는 앞 판에서 진 쪽이 ★를 받는다
function b4Match(R,side){const M={wins:[0,0,0],games:0};let star=R()<.5?1:2;
  while(Math.max(M.wins[1],M.wins[2])<B4_NEED){const S=b4Game(R,side,star);M.games++;M.wins[S.win]++;star=3-S.win}
  return M}
const EXPORT={B4_N,B4_K,B4_CH,B4_NEED,B4_GAMES,B4_LINES,B4_CL,B4_LV,B4_E,b4New,b4Bid,b4Place,b4Sum,b4Hold,b4Eval,b4Cells,b4Level,b4Place1,b4Best,b4Matrix,b4Hyp,b4Pred,b4Bot,b4Choose,b4Game,b4Match};
// CORE END

const B4_TALK={ // 0 시작 · 1 봇이 판을 이김 · 2 봇이 판을 짐 · 3 입찰을 따냄
  greedy:['칩은 쓰라고 있는 거지.','한 줄 완성이다!','칩을 너무 아꼈나.','이 칸은 내 거야.'],
  safe:['칩은 아껴 두겠습니다.','휴, 겨우 이겼네요.','아이고, 막혔네요.','이번만 써 보죠.'],
  calc:['칩 흐름이 다 보입니다.','계산대로입니다.','흥미로운 입찰이군요.','적당한 값입니다.'],
  bluff:['난 전부 걸 거야.','봤지? 이게 배짱이야!','…일부러 져 준 거야.','겁먹었지?'],
  loyal:['정정당당하게 걸겠습니다.','한 판 얻었습니다.','좋은 판이었어요.','여기 두겠습니다.'],
  fox:['얼마 걸지 다 보여.','걸려들었네.','흠, 이번만 봐준다.','딱 한 끗 차이네.'],
  coward:['저, 조금만 걸게요…','어? 이겼다!','으앗, 안 돼…','제, 제가 이겼어요?'],
};
const b4St=(me,c)=>`<span class="bid4-st ${me?'bid4-w':'bid4-k'}"${me?'':` style="--c:${c}"`}></span>`;
// 소개용 작은 판: cells={칸:1|2}, hot=빛나는 칸
const b4Mini=(cells,hot=[],d=0)=>`<div class="bid4-mini" style="animation-delay:${d}ms">${Array.from({length:25},(x,i)=>`<i class="${hot.includes(i)?'bid4-hot':''}">${cells[i]?b4St(cells[i]===1,'#e0566f'):''}</i>`).join('')}</div>`;
const b4Chip=(t,c='')=>`<span class="bid4-chip ${c}">${t}</span>`;

LS.register({
  id:'bid4',title:'경매 사목',cat:'final',players:2,range:[2,2],
  desc:'차례 대신 몰래 칩을 걸어, 이긴 쪽이 돌을 놓는 사목. 건 칩은 상대에게. 3판 2선승.',
  sim(R,players){players=players.map(p=>({...p,type:p.type||'calc'})); // 나는 type이 없으면 calc
    const side={1:players[0],2:players[1]},M=b4Match(R,side),w=M.wins[1]>M.wins[2]?1:2;
    return{order:[side[w].id,side[3-w].id],score:{[side[1].id]:M.wins[1],[side[2].id]:M.wins[2]}}},
  goal:"돌 넷을 한 줄로 먼저(3판 2선승)",core:["차례 대신 매번 몰래 칩을 걸어요. 많이 건 쪽이 돌을 놓아요.","이긴 쪽이 건 칩은 상대에게 가요.","같은 수를 걸면 ★를 가진 쪽이 이기고 ★는 넘어가요."],
  ref:`<h4>걸기 결과</h4><table><tr><td>내가 더 많이 걸음</td><td>내가 돌을 놓고, 건 칩은 상대에게</td></tr><tr><td>상대가 더 많이 걸음</td><td>상대가 놓고, 상대가 건 칩이 나에게</td></tr><tr><td>같은 수</td><td>★ 가진 쪽이 이기고, ★는 상대에게 넘어가요</td></tr></table>
<p class="mu">진 쪽은 칩을 내지 않아요. 0개도 걸 수 있고, 둘의 칩 합은 늘 ${B4_CH*2}개예요.</p>
<h4>이기기</h4><p>● ● ● ● 가로·세로·대각선 한 줄 ${B4_K}개 (${B4_N}×${B4_N} 판)</p>
<ul><li>판이 다 차도 줄이 없으면 칩이 많은 쪽(같으면 ★ 주인)이 이겨요.</li><li>${B4_GAMES}판 ${B4_NEED}선승. 판마다 칩 ${B4_CH}개씩, 앞 판에서 진 쪽이 ★를 받아요.</li></ul>`,
  rules:`<ol><li>5×5 판에 돌을 놓아 <b>가로·세로·대각선 한 줄 넷</b>을 먼저 만들면 판을 이겨요.</li>
<li>차례는 없어요. 매번 둘이 <b>몰래 칩을 걸고</b>, 많이 건 쪽이 돌 하나를 놓아요. 0개도 걸 수 있어요.</li>
<li>이긴 쪽이 건 칩은 <b>상대에게</b> 가요. 진 쪽은 칩을 내지 않아요. 그래서 칩 합은 늘 20개예요.</li>
<li>같은 수를 걸면 <b>★</b>를 가진 쪽이 이기고, ★는 상대에게 넘어가요.</li>
<li>판이 다 차도 한 줄이 없으면 칩이 많은 쪽(같으면 ★ 주인)이 이겨요.</li>
<li><b>3판 2선승</b>. 판마다 칩 10개씩 다시 시작하고, 앞 판에서 진 쪽이 ★를 받아요(1판은 무작위).</li></ol>`,
  intro:{kick:'FINAL 05',slides:[
    {art:`<div class="tcard"><div class="kick">FINAL 05</div><div class="tt serif">경매 사목</div><div class="ts">FINAL · 1:1 BOARD</div><div class="ln2"></div></div>`,line:'결승 보드, 경매 사목을 소개하겠습니다.'},
    {art:b4Mini({6:1,12:1,18:1,24:1,7:2,8:2,13:2},[6,12,18,24]),
     line:'5×5 판에서 가로, 세로, 대각선으로 한 줄 넷을 먼저 만들면 이깁니다.'},
    {art:`<div class="bid4-demo"><div>${b4St(1)}${b4Chip('?','bid4-back')}</div><b class="serif">VS</b><div>${b4Chip('?','bid4-back')}${b4St(0,'#e0566f')}</div></div>`,
     line:'다만 차례가 없습니다. 매번 둘이 몰래 칩을 걸고, 많이 건 쪽이 돌 하나를 놓습니다.',memo:'처음 칩은 10개씩입니다. 0개도 걸 수 있습니다.'},
    {art:`<div class="tlw"><div class="tl"><span>나 3</span>vs<span>상대 5</span></div><div class="tlb">상대가 놓고, 칩 5개는 나에게</div></div>`,
     line:'이긴 쪽이 건 칩은 상대에게 갑니다.',memo:'크게 걸어 이길수록 상대가 부자가 됩니다. 칩 합은 늘 20개입니다.'},
    {art:`<div class="tlw"><div class="tl"><span>나 4 ★</span>vs<span>상대 4</span></div><div class="tlb">같으면 ★ 주인이 놓고, ★는 넘어갑니다</div></div>`,
     line:'같은 수를 걸면 ★를 가진 쪽이 이기고, ★는 상대에게 넘어갑니다.',memo:'판이 다 차면 칩이 많은 쪽이 이깁니다.'},
    {art:`<div class="bid4-demo"><div>${b4St(1)}<span>당신</span></div><b class="serif">3판 2선승</b><div>${b4St(0,'#e0566f')}<span>상대</span></div></div>`,
     line:'그럼, 게임을 시작하겠습니다.',memo:'판마다 칩은 10개로 다시 시작하고, 앞 판에서 진 쪽이 ★를 받습니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.bid4-wrap{display:flex;flex-direction:column;gap:8px}
.bid4-info{display:flex;align-items:stretch;gap:6px}
.bid4-side{flex:1 1 0;min-width:0;display:flex;align-items:center;gap:6px;border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:4px 7px;transition:border-color .2s,box-shadow .2s}
.bid4-side.bid4-on{border-color:var(--gold2);box-shadow:0 0 0 1px rgba(236,210,154,.25),0 0 14px -4px rgba(236,210,154,.5)}
.bid4-side>.bid4-st{width:22px;height:22px;flex:none}
.bid4-side div{min-width:0;line-height:1.2;flex:1}
.bid4-side b{display:block;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bid4-side small{display:block;font-size:11px;color:var(--mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.bid4-side small em{font-style:normal;color:var(--gold2);font-weight:800}
.bid4-side .bid4-bet{flex:none;min-width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-size:13px;font-weight:900;color:#1a140a;background:radial-gradient(circle at 35% 30%,#f6e3b2,#c9a45c);box-shadow:0 0 0 2px rgba(0,0,0,.4);animation:bid4-pop .35s}
.bid4-side .bid4-bet.bid4-lose{opacity:.45}
.bid4-mid{flex:none;display:grid;place-items:center;text-align:center;min-width:52px;line-height:1.15}
.bid4-mid b{font-size:20px;color:var(--gold2);font-weight:900;letter-spacing:.04em}
.bid4-dots{display:flex;justify-content:center;gap:6px;margin-top:2px}
.bid4-dots i{width:9px;height:9px;border-radius:50%;border:1px solid var(--line)}
.bid4-dots i.bid4-me{background:var(--gold2);border-color:var(--gold2)}.bid4-dots i.bid4-op{background:var(--red);border-color:var(--red)}
.bid4-st{display:block;border-radius:50%;box-shadow:0 2px 4px rgba(0,0,0,.6)}
.bid4-w{background:radial-gradient(circle at 35% 30%,#fff,#ddd5c2 60%,#a89f8a);border:1.5px solid #8f8572}
.bid4-k{background:radial-gradient(circle at 35% 30%,#55525e,#26252c 60%,#121116);border:2px solid var(--c,var(--red))}
.bid4-bd{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;width:100%;max-width:min(290px,calc(100vh - 360px));max-width:min(290px,calc(100dvh - 360px));min-width:220px;margin:0 auto;padding:6px;border:1px solid rgba(201,164,92,.35);border-radius:12px;background:#111015}
.bid4-c{aspect-ratio:1;min-width:0;padding:0;border:1px solid rgba(201,164,92,.18);border-radius:8px;background:#17161c;display:grid;place-items:center;position:relative;-webkit-tap-highlight-color:transparent}
.bid4-c .bid4-st{width:74%;height:74%}
.bid4-c.bid4-can{border-color:rgba(236,210,154,.55);background:#1f1b14;box-shadow:inset 0 0 12px rgba(236,210,154,.12)}
.bid4-c.bid4-can::after{content:"";width:16%;height:16%;border-radius:50%;background:rgba(236,210,154,.45)}
.bid4-c.bid4-last .bid4-st{animation:bid4-pop .35s}
.bid4-c.bid4-last::before{content:"";position:absolute;inset:6%;border-radius:8px;border:2px solid rgba(236,210,154,.7)}
.bid4-c.bid4-line{border-color:var(--gold2);box-shadow:0 0 0 2px rgba(236,210,154,.4),0 0 14px rgba(236,210,154,.45)}
.bid4-c.bid4-line.bid4-lop{border-color:var(--red);box-shadow:0 0 0 2px rgba(224,87,77,.45),0 0 14px rgba(224,87,77,.45)}
.bid4-tip{font-size:11.5px;color:var(--mu);text-align:center;line-height:1.35;min-height:16px}
.bid4-tip b{color:var(--gold2)}
.bid4-pm{flex:none!important;width:48px;padding:0!important;font-size:22px!important}
.bid4-num{flex:none;width:58px;display:grid;place-items:center;align-content:center;line-height:1.05;border:1px solid var(--line);border-radius:8px;background:#121116}
.bid4-num b{font-size:22px;color:var(--gold2);font-weight:900}.bid4-num small{font-size:11px;color:var(--mu)}
@keyframes bid4-pop{0%{transform:scale(.6)}70%{transform:scale(1.12)}100%{transform:scale(1)}}
.bid4-mini{display:grid;grid-template-columns:repeat(5,34px);gap:4px;padding:6px;border:1px solid rgba(201,164,92,.35);border-radius:10px;background:#111015;animation:fin .5s backwards}
.bid4-mini i{height:34px;border-radius:6px;border:1px solid rgba(201,164,92,.18);background:#17161c;display:grid;place-items:center}
.bid4-mini i .bid4-st{width:26px;height:26px}.bid4-mini i.bid4-hot{border-color:var(--gold2);box-shadow:0 0 10px rgba(236,210,154,.45)}
.bid4-demo{display:flex;align-items:center;gap:16px}.bid4-demo div{display:grid;grid-template-columns:auto auto;gap:8px;align-items:center;justify-items:center;font-size:13px;color:var(--mu);font-weight:700}
.bid4-demo .bid4-st{width:40px;height:40px;animation:fin .5s backwards}.bid4-demo b{font-size:16px;color:var(--gold);white-space:nowrap}.bid4-demo span:last-child:not(.bid4-chip){grid-column:1/3}
.bid4-chip{display:grid;place-items:center;width:40px;height:40px;border-radius:50%;font-weight:900;font-size:17px;color:#1a140a;background:radial-gradient(circle at 35% 30%,#f6e3b2,#c9a45c)}
.bid4-chip.bid4-back{color:#b9a0f5;background:repeating-linear-gradient(45deg,#17151f,#17151f 4px,#1d1a27 4px,#1d1a27 8px);border:1px solid #b9a0f5}
@media (max-width:359px){.bid4-mini{grid-template-columns:repeat(5,30px)}.bid4-mini i{height:30px}.bid4-mini i .bid4-st{width:22px;height:22px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    const PL=ctx.players,me=PL.find(p=>p.me)||PL[0],op=PL.find(p=>p!==me),lv=B4_LV[op.lv]?op.lv:b4Level(op.type),line=k=>(B4_TALK[op.type]||B4_TALK.calc)[k];
    // 편은 화면 기준(나 1, 상대 2). 첫 ★ 주인은 심판 값(자리 0이 1인 기준) → 자리 1 기기는 1↔2를 바꿔 읽는다
    const G=p=>me!==PL[0]?3-p:p,M={wins:[0,0,0],games:0},res=[];let star0=G(await ctx.act(null,'c',()=>ctx.R()<.5?1:2,{ok:v=>v===1||v===2}));
    let S=b4New(ctx.R,star0),last=-1,can=false,bet=null,sayT=0,tip=0,myBids=0,myStones=0,pick=1;
    const nm=p=>p===1?'당신':op.name,sub=p=>p===1?'당신이':jo(op.name,'이','가'),toWho=p=>p===1?'당신에게':op.name+'에게';
    // 대사는 앞 줄을 읽을 시간(0.9초 + 글자당 0.04초)을 두고
    const say=async(id,t)=>{const w=sayT-Date.now();if(w>0)await ctx.wait(w);ctx.say(id,t);sayT=Date.now()+900+40*t.length};
    ctx.body.innerHTML=`<div class="bid4-wrap"><div class="bid4-info"></div><div class="bid4-bd"></div><div class="bid4-tip"></div></div>`;
    const wrap=ctx.body.firstChild,info=wrap.querySelector('.bid4-info'),bd=wrap.querySelector('.bid4-bd'),tipEl=wrap.querySelector('.bid4-tip');
    wrap.appendChild(ctx.talk);
    const side=(p,on)=>{const q=p===1?me:op,b=bet&&bet[p]!=null?`<span class="bid4-bet${bet.w!==p?' bid4-lose':''}" aria-label="건 칩 ${bet[p]}개">${bet[p]}</span>`:'';
      return`<div class="bid4-side${on?' bid4-on':''}">${b||b4St(p===1,op.c)}<div><b>${esc(q.name)}</b><small>${ctx.ico('chip',null,'칩')} <em>${S.c[p]}</em>${S.star===p?' · ★':''}</small></div></div>`}; // 건 칩은 돌 자리에(320 폭에서 글자가 밀리지 않게)
    const draw=(on=0)=>{
      info.innerHTML=side(1,on===1)+`<div class="bid4-mid"><b>${M.wins[1]} : ${M.wins[2]}</b><div class="bid4-dots">${Array.from({length:B4_GAMES},(x,i)=>`<i class="${res[i]===1?'bid4-me':res[i]===2?'bid4-op':''}"></i>`).join('')}</div></div>`+side(2,on===2);
      bd.innerHTML=S.b.map((v,i)=>{let c='bid4-c';if(i===last)c+=' bid4-last';if(can&&!v)c+=' bid4-can';if(S.line&&S.line.includes(i))c+=' bid4-line'+(S.win===2?' bid4-lop':'');
        return`<button class="${c}" data-i="${i}"${can&&!v?'':' tabindex="-1"'} aria-label="${Math.floor(i/5)+1}행 ${i%5+1}열 ${v?v===1?'내 돌':'상대 돌':'빈칸'}">${v?b4St(v===1,op.c):''}</button>`}).join('');
      ctx.pill(`${Math.min(M.games+1,B4_GAMES)}/${B4_GAMES}판 · ${S.n}수`);
    };
    // 내 입찰: − / 숫자 / + / 걸기
    const myBid=()=>ctx.input(resolve=>{
      pick=Math.max(0,Math.min(S.c[1],pick));
      ctx.bar.innerHTML=`<button class="btn ghost bid4-pm" aria-label="하나 줄이기">−</button><div class="bid4-num" aria-live="polite"><b></b><small>/ ${S.c[1]}개</small></div><button class="btn ghost bid4-pm" aria-label="하나 늘리기">+</button><button class="btn bid4-go"></button>`;
      const [dn,,up,go]=ctx.bar.children,num=ctx.bar.querySelector('.bid4-num b');
      const show=()=>{num.textContent=pick;go.textContent=`칩 ${pick}개 걸기`;dn.disabled=pick<=0;up.disabled=pick>=S.c[1]};show();
      dn.onclick=()=>{if(pick>0){pick--;show()}};up.onclick=()=>{if(pick<S.c[1]){pick++;show()}};
      go.onclick=()=>{if(b4Ok(S,1,pick)){ctx.bar.innerHTML='';resolve(pick)}};
      ctx.hint(`걸 칩 수를 정하고 걸기를 누르세요. 많이 건 쪽이 돌을 놓아요.`);
    });
    const myPlace=()=>ctx.input(resolve=>{
      can=true;draw(1);ctx.hint('돌을 놓을 빈칸을 누르세요.');
      bd.onclick=e=>{const t=e.target.closest('[data-i]');if(!t)return;const i=+t.dataset.i;if(!(i>=0&&i<25)||S.b[i])return;bd.onclick=null;can=false;resolve(i)};
    });
    draw();
    ctx.card({kick:'FINAL 05',big:'경매 사목',sm:`3판 2선승 · 칩 10개씩 · ★ ${star0===1?'당신':op.name}`});
    await ctx.wait(1900);
    await say(null,'3판 2선승입니다. 매번 몰래 칩을 걸고, 많이 건 쪽이 돌을 놓습니다.');
    await say(op.id,line(0));
    while(Math.max(M.wins[1],M.wins[2])<B4_NEED){
      if(M.games){S=b4New(ctx.R,star0);last=-1;bet=null;draw();ctx.card({kick:'FINAL 05',big:`${M.games+1}판`,sm:`${M.wins[1]} : ${M.wins[2]} · ★ ${star0===1?'당신':op.name}`});await ctx.wait(1900)}
      draw();
      while(!S.win){
        ctx.picked(null);bet=null;draw();ctx.turn(null,'몰래 칩을 거는 중');
        if(!tip++&&!ctx.auto)await say(null,'이긴 쪽이 건 칩은 상대에게 갑니다. 같으면 ★ 주인이 이깁니다.');
        tipEl.innerHTML=`많이 건 쪽이 놓고, 그 칩은 상대에게 · 같으면 <b>★ ${esc(S.star===1?'당신':op.name)}</b>`;
        // 몰래 동시에: 내 것부터 정하고(온라인이면 방장만 모아 두었다가 둘 다 낸 뒤 공개) 상대를 기다린다
        const bk='b'+M.games+'n'+S.n;
        const x1=await ctx.act(me.id,bk,async()=>{if(ctx.auto){await ctx.wait(150);return me.type?b4Bot(S,1,ctx.R,me.type):b4Choose(S,1,ctx.R,B4_LV.m,0)}return myBid()},{secret:true,ok:x=>b4Ok(S,1,x)});
        ctx.hint('');myBids++;
        // 상대는 내 입찰을 보지 않고 고른다. 둘 다 고르면 공개
        ctx.picked(me.id);const x2=await ctx.act(op.id,bk,async()=>{await ctx.think(op.id,700+ctx.R()*900);return b4Bot(S,2,ctx.R,op.type,op.lv)},{secret:true,ok:x=>b4Ok(S,2,x)});ctx.picked(op.id);
        const h=b4Bid(S,x1,x2);bet={1:x1,2:x2,w:h.w};pick=x1;draw(h.w);
        const pay=h.w===1?x1:x2;
        if(h.tie)ctx.flash('동점','',`★ 주인 ${sub(h.w)} 놓습니다`);
        await say(null,h.tie?`둘 다 ${x1}개, ★를 가진 ${h.w===1?'당신이':jo(op.name,'이','가')} 놓습니다.`:`당신 ${x1} : ${op.name} ${x2}. ${sub(h.w)} 놓습니다.`);
        if(pay)await say(null,`칩 ${pay}개는 ${toWho(3-h.w)} 갑니다.${h.tie?' ★도 넘어갑니다.':''}`);
        else if(h.tie)await say(null,'★는 넘어갑니다.');
        let at;const pk='p'+M.games+'n'+S.n,pok={ok:i=>Number.isInteger(i)&&i>=0&&i<25&&!S.b[i]};
        if(h.w===1){at=await ctx.act(me.id,pk,async()=>{if(ctx.auto){await ctx.wait(200);return b4Place1(S,1,ctx.R,me.type?b4Level(me.type):'s')}return myPlace()},pok);myStones++} // 관전: 내 자리 봇도 제 성격대로(12-18 점검 17번)
        else{if(op.type!=='human'&&TK(1,M.games,S.n)()<.3)say(op.id,line(3));at=await ctx.act(op.id,pk,async()=>{const w=ctx.think(op.id);await ctx.wait(30);const m=b4Place1(S,2,ctx.R,lv);await w;return m},pok)}
        ctx.hint('');b4Place(S,h.w,at);last=at;can=false;draw(h.w);await ctx.wait(350);
      }
      const o=S.win;M.games++;res.push(o);M.wins[o]++;star0=3-o;draw();
      const more=Math.max(M.wins[1],M.wins[2])<B4_NEED;ctx.turn(null,`${M.wins[1]} : ${M.wins[2]}`);
      ctx.flash(more?(o===1?'이 판 승리':'이 판 패배'):(o===1?'승리':'패배'),o===1?'good':'bad',`${M.wins[1]} : ${M.wins[2]}`);
      await say(null,S.full?`판이 다 찼습니다. 칩이 ${S.c[1]===S.c[2]?'같아 ★를 가진 ':'많은 '}${sub(o)} 이 판을 가져갑니다.`:`${sub(o)} 한 줄 넷을 만들었습니다. 이 판은 ${nm(o)}의 것입니다.`);
      if(op.type!=='human'&&TK(2,M.games)()<.7)await say(op.id,line(o===2?1:2));
      if(ctx.auto)await ctx.wait(400);
      else await ctx.input(r=>{ctx.bar.innerHTML=`<button class="btn">${more?'다음 판':'결과 보기'}</button>`;ctx.bar.firstChild.onclick=()=>r()});
      ctx.bar.innerHTML='';
    }
    const win=M.wins[1]>M.wins[2];
    await say(null,`${M.wins[1]} 대 ${M.wins[2]}, ${win?'당신이':jo(op.name,'이','가')} 이겼습니다.`);
    ctx.card({kick:'FINAL 05',big:win?'승리':'패배',sm:`${M.wins[1]} : ${M.wins[2]}`});
    await ctx.wait(1900);
    ctx.done({order:win?['me',op.id]:[op.id,'me'],score:{me:M.wins[1],[op.id]:M.wins[2]},unit:'승',
      mine:[['이긴 판',M.wins[1]],['진 판',M.wins[2]],['입찰',myBids+'번'],['놓은 돌',myStones+'개']]});
  }
});
})();
