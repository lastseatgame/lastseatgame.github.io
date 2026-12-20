(()=>{
// CORE START — 뒤집힌 포커 규칙(화면과 상관없음, sim/flippoker.test.js가 이 구간을 읽는다)
// 카드: 0~51 정수. 숫자 = (c>>2)+2 (2~14, 14=A), 무늬 = c&3 (♠♥♦♣)
// 한 판: 12장을 4×3으로 8초 보여 주고 덮음 → 공용 1장 → 선·후 한 칸씩(고른 카드는 바로 공개) → 공용 2장 더 → 후·선 한 칸씩 → 공용 3장 + 내 2장으로 족보 비교
const FP_ROUNDS=5,FP_NEED=3,FP_N=12,FP_COLS=4,FP_SHOW=8000;
const FP_NAMES=['하이카드','원페어','투페어','트리플','스트레이트','플러시','풀하우스','포카드','스트레이트 플러시'];
const FP_RC=new Int8Array(15);
// 족보 값(정확히 5장): 값이 클수록 센 손. [종류, 비교 숫자 5개]를 15진수로 묶는다. 무늬는 플러시에만 쓰인다
function fpHv(cs){
  FP_RC.fill(0);let mask=0,fl=true;const s0=cs[0]&3;
  for(const c of cs){const r=(c>>2)+2;FP_RC[r]++;mask|=1<<r;if((c&3)!==s0)fl=false}
  let st=0;const lo=mask&-mask;
  if(mask===0x403C)st=5;else if(mask===lo*31)st=31-Math.clz32(lo)+4; // A-2-3-4-5는 5 높이 스트레이트
  const g=[];for(let r=14;r>=2;r--)if(FP_RC[r])g.push(FP_RC[r]*16+r);
  g.sort((a,b)=>b-a);
  const n0=g[0]>>4,n1=g.length>1?g[1]>>4:0,enc=(k,a)=>{let v=k;for(let i=0;i<5;i++)v=v*15+(a[i]||0);return v},rs=g.map(x=>x&15);
  if(st&&fl)return enc(8,[st]);
  if(n0===4)return enc(7,rs);
  if(n0===3&&n1===2)return enc(6,rs);
  if(fl)return enc(5,rs);
  if(st)return enc(4,[st]);
  if(n0===3)return enc(3,rs);
  if(n0===2&&n1===2)return enc(2,rs);
  return enc(n0===2?1:0,rs);
}
const fpCat=v=>Math.floor(v/759375); // 15^5
const fpName=v=>fpCat(v)===8&&Math.floor(v/50625)%15===14?'로열 플러시':FP_NAMES[fpCat(v)];
// 봇 기억: mem=카드 한 장을 기억할 확률(판마다 ±15% 흔들림), n=굴려 보는 횟수(실력), t=고를 때 흔들림, hi=큰 숫자 좋아함, kn=모르는 칸 싫어함(−면 모험)
const FP_BOT={greedy:{mem:.58,n:10,t:.1,hi:.08,kn:0},safe:{mem:.6,n:8,t:.08,hi:0,kn:.12},calc:{mem:.7,n:12,t:.04,hi:0,kn:0},bluff:{mem:.58,n:10,t:.1,hi:.04,kn:-.05},
  loyal:{mem:.62,n:8,t:.08,hi:0,kn:.04},fox:{mem:.65,n:10,t:.08,hi:0,kn:0},coward:{mem:.55,n:10,t:.05,hi:0,kn:.1}};
function fpNew(R,players){
  if(players.length!==2)throw new Error('뒤집힌 포커는 2명');
  return{R,round:0,first:Math.floor(R()*2),hist:[],cur:null,
    P:players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,wins:0,mem:new Set()}))};
}
// 봇이 이번 판에 기억한 칸(그 자리 사람처럼 칸마다 따로 기억하거나 놓친다)
// R: 기본 S.R. 화면 판은 fpDeal이 받은 방장만 아는 무작위(12-18 점검: 공개 S.R이면 친구 기기가 봇이 외운 칸을 계산했음)
function fpRemember(S,p,rate,R=S.R){
  const b=FP_BOT[p.type]||FP_BOT.calc,m=rate??Math.max(.25,Math.min(.9,b.mem*(.85+.3*R()))),s=new Set();
  for(let i=0;i<FP_N;i++)if(R()<m)s.add(i);
  return s;
}
// 새 판: 선(a)은 판마다 바뀐다. 고르는 차례 a,b,(공용 2장),b,a. R: 카드 섞을 무작위(기본 S.R, 온라인은 방장만 아는 ctx.hs — 12-18 점검: 공개 S.R로 섞어 친구 기기가 열기 전 공용 카드를 알았음)
function fpDeal(S,R=S.R){
  const d=shuffle(Array.from({length:52},(x,i)=>i),R),a=(S.first+S.round)%2;
  S.cur={grid:d.slice(0,FP_N),comm:d.slice(FP_N,FP_N+3),own:Array(FP_N).fill(null),k:0,seq:[a,1-a,1-a,a],hands:[[],[]]};
  for(const p of S.P)p.mem=fpRemember(S,p,undefined,R);
  return S.cur;
}
const fpOpen=S=>S.cur.k<2?1:3; // 열린 공용 카드 수
const fpWho=S=>S.cur.seq[S.cur.k]; // 지금 고를 사람(P 번호)
// 칸 가져가기: 남은 칸만, 차례인 사람만. 가져간 카드는 바로 둘 다 본다
function fpTake(S,i){
  const c=S.cur;if(!c||c.k>=4)throw new Error('고를 차례가 아님');
  if(!(Number.isInteger(i)&&i>=0&&i<FP_N)||c.own[i]!=null)throw new Error('고를 수 없는 칸 '+i);
  const pi=c.seq[c.k];c.own[i]=pi;c.hands[pi].push(c.grid[i]);c.k++;
  return pi;
}
function fpResolve(S){
  const c=S.cur;if(c.k<4)throw new Error('아직 다 안 고름');
  const v=c.hands.map(h=>fpHv(h.concat(c.comm))),w=v[0]>v[1]?0:v[1]>v[0]?1:-1;
  if(w>=0)S.P[w].wins++;
  const r={round:S.round+1,v,w,first:c.seq[0],hands:c.hands.map(h=>h.slice()),comm:c.comm.slice(),grid:c.grid.slice(),mem:S.P.map(p=>[...p.mem])};
  S.hist.push(r);S.round++;S.cur=null;return r;
}
const fpOver=S=>S.round>=FP_ROUNDS||S.P.some(p=>p.wins>=FP_NEED);
// 승자 P 번호(−1 = 무승부): 이긴 판이 많은 쪽, 같으면 마지막으로 판을 이긴 사람
function fpWinner(S){
  const[a,b]=S.P;if(a.wins!==b.wins)return a.wins>b.wins?0:1;
  for(let i=S.hist.length-1;i>=0;i--)if(S.hist[i].w>=0)return S.hist[i].w;
  return -1;
}
// 칸마다 이길 확률 어림: pi가 아는 것(기억한 칸·공개된 카드)만 쓴다. 모르는 칸·안 열린 공용 카드는 남은 카드에서 무작위로 채워 n번 굴린다.
// 남은 고르기는 둘 다 '아는 칸 중 가장 좋은 것'(상대는 내가 모르는 칸도 반쯤 안다고 친다). 모르는 칸은 다 같아 보여 하나로 잰다
function fpEval(S,pi,n=8){
  const c=S.cur,R=S.R,open=fpOpen(S),comm=c.comm.slice(0,open),mem=S.P[pi].mem,op=1-pi;
  const free=[],seen=new Set(comm.concat(c.hands[0],c.hands[1]));
  for(let i=0;i<FP_N;i++)if(c.own[i]==null){free.push(i);if(mem.has(i))seen.add(c.grid[i])}
  const U=[];for(let x=0;x<52;x++)if(!seen.has(x))U.push(x);
  const K=free.filter(i=>mem.has(i)),unk=free.filter(i=>!mem.has(i)),cand=K.slice();if(unk.length)cand.push(unk[0]);
  const rest=c.seq.slice(c.k+1),need=3-open+unk.length,sc=cand.map(()=>0),card=[],okn=[];
  for(const i of K)card[i]=c.grid[i];
  for(let s=0;s<n;s++){
    for(let j=0;j<need;j++){const t=j+Math.floor(R()*(U.length-j)),x=U[j];U[j]=U[t];U[t]=x}
    const cm=comm.concat(U.slice(0,3-open));unk.forEach((i,j)=>{card[i]=U[3-open+j];okn[i]=R()<.5});
    const vis=(q,i)=>mem.has(i)||(q===op&&okn[i]);
    // 한 장으로 손을 채울 때 가장 좋은 칸(볼 수 있는 칸이 없으면 아무 칸)
    const best1=(q,h,av)=>{let b=-1,bv=-1;for(const i of av)if(vis(q,i)){const v=fpHv(h.concat(card[i],cm));if(v>bv){bv=v;b=i}}return b>=0?b:av[0]};
    // 두 장 연달아(후가 공용 전·후로 두 번): 가장 좋은 짝. x를 뺀 짝 중 첫째를 찾게 미리 줄 세운다
    let pairs=null;
    if(rest.length===3){pairs=[];const av=free.filter(i=>vis(op,i));
      for(let a=0;a<av.length;a++)for(let b=a+1;b<av.length;b++)pairs.push([fpHv([card[av[a]],card[av[b]]].concat(cm)),av[a],av[b]]);
      pairs.sort((p,q)=>q[0]-p[0])}
    cand.forEach((x,ci)=>{
      const h=[c.hands[0].slice(),c.hands[1].slice()];h[pi].push(card[x]);let av=free.filter(i=>i!==x);
      if(pairs){const pr=pairs.find(p=>p[1]!==x&&p[2]!==x);
        const two=pr?[pr[1],pr[2]]:av.filter(i=>i!==x).slice(0,2);for(const i of two)h[op].push(card[i]);av=av.filter(i=>!two.includes(i));
        const m=best1(pi,h[pi],av);h[pi].push(card[m])}
      else for(const q of rest){const m=best1(q,h[q],av);h[q].push(card[m]);av=av.filter(i=>i!==m)}
      const v0=fpHv(h[pi].concat(cm)),v1=fpHv(h[op].concat(cm));sc[ci]+=v0>v1?1:v0===v1?.5:0;
    });
  }
  return{cand,p:sc.map(x=>x/n),unk,card};
}
// 고르기: 이길 확률 + 성격(큰 숫자 좋아함·모르는 칸 싫어함) + 흔들림 중 가장 큰 칸. 같은 점수는 무작위, 모르는 칸이면 모르는 칸 중 무작위
function fpChoose(S,pi,st){
  const b0=st||FP_BOT[S.P[pi].type]||FP_BOT.calc,e=fpEval(S,pi,b0.n||8),c=S.cur,R=S.R,b=b0;let best=[],bv=-1e9;
  e.cand.forEach((x,i)=>{const kn=S.P[pi].mem.has(x),r=kn?(c.grid[x]>>2)+2:8;
    const v=e.p[i]+(b.hi||0)*(r-8)/6-(kn?0:b.kn||0)+(b.t||0)*(R()+R()-1);
    if(v>bv+1e-9){bv=v;best=[x]}else if(v>bv-1e-9)best.push(x)});
  const x=best[Math.floor(R()*best.length)];
  return S.P[pi].mem.has(x)?x:e.unk[Math.floor(R()*e.unk.length)];
}
// 한 판을 끝까지(f(S,pi): 고를 칸, 없으면 봇)
function fpPlayRound(S,f){
  fpDeal(S);
  while(S.cur.k<4){const pi=fpWho(S);fpTake(S,f?f(S,pi):fpChoose(S,pi))}
  return fpResolve(S);
}
function fpRank(S){const w=fpWinner(S),ids=S.P.map(p=>p.id);return w<0?shuffle(ids,S.R):w===0?ids:ids.reverse()}
function fpSim(R,players){const S=fpNew(R,players);while(!fpOver(S))fpPlayRound(S);const score={};for(const p of S.P)score[p.id]=p.wins;const o=fpRank(S);return{order:o,tie:fpTie(S,o),score}}
// 판 기록: 판마다 두 사람의 카드·족보, 그리고 4×3 판 전체에 상대(봇)가 8초 동안 외운 칸(*). N(id)=보일 이름
function fpReview(S,N){
  const tx=c=>'♠♥♦♣'[c&3]+'2 3 4 5 6 7 8 9 10 J Q K A'.split(' ')[c>>2],o=[];
  for(const r of S.hist){
    o.push(`${r.round}판 선 ${N(S.P[r.first].id)} · 공용 ${r.comm.map(tx).join(' ')} → ${r.w<0?'비김':N(S.P[r.w].id)+' 승'}`);
    o.push('  '+S.P.map((p,i)=>`${N(p.id)} ${r.hands[i].map(tx).join(' ')} ${fpName(r.v[i])}`).join(' · '));
    S.P.forEach((p,i)=>{if(p.me||p.type==='human'||!r.mem)return; // 사람 자리·외운 칸을 모르는 기기(온라인 친구, r.mem=null)는 줄을 뺌
      o.push(`  ${jo(N(p.id),'이','가')} 외운 칸 *표 (${r.mem[i].length}/${FP_N})`);
      for(let y=0;y<FP_N;y+=FP_COLS)o.push('   '+r.grid.slice(y,y+FP_COLS).map((c,x)=>(tx(c)+(r.mem[i].includes(y+x)?'*':'')).padEnd(5)).join('').trimEnd())})}
  return o;
}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const fpTie=(S,o)=>{const c=(a,b)=>a!==b&&fpWinner(S)>=0,P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
const EXPORT={fpTie,fpReview,FP_ROUNDS,FP_NEED,FP_N,FP_COLS,FP_SHOW,FP_BOT,fpHv,fpCat,fpName,fpNew,fpRemember,fpDeal,fpOpen,fpWho,fpTake,fpResolve,fpOver,fpWinner,fpEval,fpChoose,fpPlayRound,fpRank,fpSim};
// CORE END

const SU='♠♥♦♣',SN=['스페이드','하트','다이아','클로버'],RK=r=>r===14?'A':r===13?'K':r===12?'Q':r===11?'J':String(r);
const CARD=(c,cls='')=>`<span class="flippoker-c${(c&3)===1||(c&3)===2?' flippoker-red':''}${cls?' '+cls:''}" role="img" aria-label="${SN[c&3]} ${RK((c>>2)+2)}"><b>${RK((c>>2)+2)}</b><i>${SU[c&3]}</i></span>`;
const BACK=(cls='')=>`<span class="flippoker-c flippoker-bk${cls?' '+cls:''}" role="img" aria-label="덮인 카드"></span>`;
const C=(r,s)=>(r-2)*4+s; // 소개 그림용
const DEMO=[C(14,0),C(7,1),C(9,3),C(12,2),C(3,0),C(9,1),C(13,3),C(5,2),C(11,0),C(2,1),C(10,2),C(6,3)];
const LINES={greedy:['큰 카드는 내 거야.','이 칸이 제일 좋아.'],safe:['아는 칸만 고를게요.','확실한 쪽으로요.'],calc:['계산대로 갑니다.','이 칸입니다.'],
  bluff:['감으로 간다!','아무거나 다 좋아!'],loyal:['봐 둔 칸이에요.','정직하게 고를게요.'],fox:['그 카드, 내가 가질게.','네가 원하던 거지?'],coward:['이, 이 칸이요…','틀려도 몰라요…']};
const RANKS=[['스트레이트 플러시','같은 무늬 연속 5장'],['포카드','같은 숫자 4장'],['풀하우스','3장 + 2장'],['플러시','같은 무늬 5장'],['스트레이트','연속 숫자 5장'],['트리플','같은 숫자 3장'],['투페어','2장 + 2장'],['원페어','같은 숫자 2장'],['하이카드','가장 높은 숫자']];

LS.register({
  id:'flippoker',title:'뒤집힌 포커',cat:'cliff',players:2,range:[2,2],sim:fpSim,
  desc:'8초 동안 본 카드 12장을 외워, 번갈아 한 칸씩 가져가 포커 족보를 겨루는 1:1 기억전.',
  goal:"외운 카드로 더 센 패 만들기",core:["카드 12장을 8초 보여 준 뒤 덮어요. 자리를 외워 두세요.","공용 카드가 열리면 둘이 번갈아 칸을 하나씩 가져가요.","공용 3장 + 내 2장의 포커 족보가 센 쪽이 판을 이겨요."],
  // 족보·참고표 창(index.html이 띄움). 예시 5장은 fpHv로 족보를 확인함(12-18)
  ref:`<h4>족보 (위가 높아요)</h4><table>${RANKS.map(([a,b],i)=>`<tr><td><b>${a}</b><br><span class="mu">${b}</span></td><td>${['9♠8♠7♠6♠5♠','7♠7♥7♦7♣ K♠','Q♠Q♥Q♦ 5♣5♠','A♥J♥8♥4♥2♥','10♠9♥8♦7♣6♠','8♠8♥8♦ K♣3♠','J♠J♥ 4♦4♣ A♠','10♠10♥ A♦7♣3♠','A♠J♥8♦6♣2♠'][i]}</td></tr>`).join('')}</table>
<h4>같은 족보끼리</h4><ul><li>족보를 만든 숫자가 높은 쪽이 이겨요. A가 가장 높고 2가 가장 낮아요.</li>
<li>투페어는 높은 페어 → 낮은 페어, 풀하우스는 3장 쪽 → 2장 쪽 순서로 봐요.</li>
<li>그래도 같으면 남은 카드를 큰 것부터 하나씩 비교해요. 플러시·하이카드는 5장 모두 큰 것부터예요.</li>
<li>5-4-3-2-A도 스트레이트예요(A를 1로 쳐서 가장 낮은 스트레이트). A♠K♠Q♠J♠10♠는 로열 플러시예요.</li>
<li>공용 3장 + 내 2장, 딱 5장으로 겨뤄요. 무늬에는 높낮이가 없고, 5장 숫자가 똑같으면 그 판은 비겨요.</li></ul>`,refT:'족보',
  rules:`<ol><li>카드 52장 중 <b>12장</b>을 4×3으로 깔아 <b>8초</b> 보여 주고 모두 덮어요.</li>
<li>공용 카드 1장이 열리면 <b>선</b>이 칸 하나를 골라요. 고른 카드는 바로 열리고 그 사람 것이 돼요. 이어서 후가 남은 칸 중 하나를 골라요.</li>
<li>공용 카드 2장이 더 열리면 이번엔 <b>후가 먼저</b>, 그다음 선이 한 칸씩 골라요. 남이 가져간 칸은 못 골라요.</li>
<li>공용 3장 + 내 2장, 5장으로 포커 족보를 겨뤄요. 무늬가 모두 같으면 플러시예요. 족보가 같으면 높은 숫자 순, 완전히 같으면 그 판은 비겨요.</li>
<li>족보: 스트레이트 플러시 › 포카드 › 풀하우스 › 플러시 › 스트레이트 › 트리플 › 투페어 › 원페어 › 하이카드.</li>
<li>${FP_ROUNDS}판 중 <b>${FP_NEED}판</b>을 먼저 이기면 승리. 판마다 선이 바뀌어요. ${FP_ROUNDS}판 뒤 이긴 판 수가 같으면 마지막으로 판을 이긴 사람이 이겨요.</li></ol>`,
  intro:{kick:'CLIFF 10',slides:[
    {art:`<div class="tcard"><div class="kick">CLIFF 10</div><div class="tt serif">뒤집힌 포커</div><div class="ts">CLIFF MATCH · 1:1</div><div class="ln2"></div></div>`,line:'벼랑 끝 열 번째 게임을 소개하겠습니다.'},
    {art:`<div class="flippoker-ig">${DEMO.map((c,i)=>CARD(c,'flippoker-nw" style="animation-delay:'+i*40+'ms')).join('')}</div>`,
     line:'카드 열두 장을 8초 동안 보여 드립니다.',memo:'그다음 모두 덮습니다. 어느 자리에 무엇이 있었는지 외워 두십시오.'},
    {art:`<div class="tlw"><div class="flippoker-icm"><small>공용</small>${CARD(C(9,0))}${BACK()}${BACK()}</div><div class="flippoker-ig">${DEMO.map((c,i)=>i===5?CARD(c,'flippoker-mine'):i===0?CARD(c,'flippoker-his'):BACK()).join('')}</div></div>`,
     line:'공용 카드 한 장이 열리면 선부터 칸을 하나씩 고릅니다.',memo:'고른 카드는 바로 공개되고 그 사람 것이 됩니다. 남이 가져간 칸은 고를 수 없습니다.'},
    {art:`<div class="tlw"><div class="flippoker-icm"><small>공용</small>${CARD(C(9,0))}${CARD(C(13,1))}${CARD(C(4,2))}</div><div class="tl"><span>후 한 칸</span>›<span>선 한 칸</span></div></div>`,
     line:'공용 카드 두 장이 더 열리면 이번엔 후부터 한 칸씩 고릅니다.',memo:'한 판에 각자 두 칸씩 가져갑니다.'},
    {art:`<div class="flippoker-rk">${RANKS.map(([a,b],i)=>`<div style="animation-delay:${i*50}ms"><b>${a}</b><span>${b}</span></div>`).join('')}</div>`,
     line:'공용 세 장과 내 두 장, 다섯 장으로 족보를 겨룹니다.',memo:'무늬도 따집니다. 족보가 같으면 높은 숫자가 이깁니다.'},
    {art:`<div class="tlw"><div class="castrow">${mono(CAST[0])}<span class="flippoker-vs">VS</span>${mono(CAST[6])}</div><div class="kick">1 : 1</div></div>`,line:`${FP_ROUNDS}판 중 세 판을 먼저 이기면 승리입니다. 그럼, 게임을 시작하겠습니다.`,memo:'끝까지 같으면 마지막으로 판을 이긴 사람이 이깁니다.'},
  ]},
  css:`
.flippoker-sc{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:6px;align-items:center;margin-bottom:6px}
.flippoker-pl{border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:5px 6px;min-width:0;display:grid;grid-template-columns:auto minmax(0,1fr);gap:3px 6px;align-items:center}
.flippoker-pl.flippoker-me{border-color:rgba(236,210,154,.4)}.flippoker-pl.flippoker-turn{box-shadow:0 0 0 2px rgba(236,210,154,.35)}
.flippoker-pl>b{font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.flippoker-pl>b small{font-size:11px;color:var(--gold);margin-left:4px;font-weight:800}
.flippoker-dots{font-style:normal;font-size:12px;color:var(--gold2);letter-spacing:1px;white-space:nowrap}
.flippoker-ph{grid-column:1/-1;display:flex;align-items:center;gap:4px;min-width:0;height:36px}
.flippoker-ph em{font-style:normal;font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;margin-left:2px}
.flippoker-ph em.flippoker-hn{color:var(--gold2);font-weight:800}
.flippoker-ph .flippoker-c{width:26px;height:36px}.flippoker-ph .flippoker-c b{font-size:13px}.flippoker-ph .flippoker-c i{font-size:11px}
.flippoker-vs{font-size:11px;font-weight:900;color:var(--gold);letter-spacing:.1em}
.flippoker-mid{display:flex;align-items:center;gap:8px;margin-bottom:6px}
.flippoker-cm{display:flex;align-items:center;gap:5px;flex:none}.flippoker-cm small,.flippoker-icm small{font-size:11px;color:var(--mu);margin-right:2px}
.flippoker-cm .flippoker-c{width:36px;height:50px}
.flippoker-msg{flex:1;min-width:0;font-size:12.5px;font-weight:800;color:var(--gold2);line-height:1.35;text-align:right}
.flippoker-tm{height:4px;border-radius:2px;background:rgba(255,255,255,.08);margin:0 0 6px;overflow:hidden}
.flippoker-tm i{display:block;height:100%;background:var(--gold);transform-origin:left}
.flippoker-tm i.flippoker-run{animation:flippoker-shrink linear forwards}
@keyframes flippoker-shrink{from{transform:scaleX(1)}to{transform:scaleX(0)}}
.flippoker-g{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:6px}
.flippoker-cell{position:relative;height:60px;padding:0;border:0;border-radius:8px;background:none;display:grid;place-items:center}
.flippoker-cell .flippoker-c{width:100%;height:100%;border-radius:8px}
.flippoker-cell .flippoker-c b{font-size:22px}.flippoker-cell .flippoker-c i{font-size:17px}
.flippoker-cell:disabled{cursor:default}
.flippoker-cell[aria-pressed="true"] .flippoker-c{box-shadow:0 0 0 3px var(--gold2),0 0 16px rgba(236,210,154,.5)}
.flippoker-cell.flippoker-can .flippoker-bk{border-color:rgba(236,210,154,.45)}
.flippoker-cell.flippoker-new .flippoker-c{animation:fin .35s backwards}
.flippoker-cell.flippoker-left .flippoker-c{opacity:.4}
.flippoker-tag{position:absolute;right:3px;top:3px;font-style:normal;font-size:11px;font-weight:900;line-height:1;padding:2px 4px;border-radius:5px;color:#1a140a;background:var(--gold2)}
.flippoker-tag.flippoker-his{color:#fff;background:var(--red)}
.flippoker-c{display:inline-flex;flex-direction:column;align-items:center;justify-content:center;flex:none;width:40px;height:56px;border-radius:6px;background:linear-gradient(180deg,#fbf6ea,#e4d9c2);color:#16161b;font-weight:900;line-height:1;box-shadow:0 2px 6px rgba(0,0,0,.55);border:1px solid transparent}
.flippoker-c b{font-size:16px}.flippoker-c i{font-style:normal;font-size:14px;margin-top:2px}
.flippoker-red{color:#c0322b}
.flippoker-bk{background:repeating-linear-gradient(45deg,#17151f,#17151f 5px,#1f1b2b 5px,#1f1b2b 10px);border-color:var(--line)}
.flippoker-c.flippoker-mine{box-shadow:0 0 0 2px var(--gold2)}.flippoker-c.flippoker-his{box-shadow:0 0 0 2px var(--red)}
.flippoker-nw{animation:fin .35s backwards}
.flippoker-ig{display:grid;grid-template-columns:repeat(4,40px);gap:5px}
.flippoker-icm{display:flex;align-items:center;gap:5px;justify-content:center;margin-bottom:8px}
.flippoker-rk{display:grid;gap:3px;width:250px}.flippoker-rk div{display:flex;justify-content:space-between;gap:8px;font-size:12px;padding:3px 8px;border:1px solid var(--line);border-radius:6px;animation:fin .35s backwards}
.flippoker-rk b{color:var(--gold2)}.flippoker-rk span{color:var(--mu);font-size:11px}
@media (max-height:740px){.flippoker-cell{height:52px}.flippoker-cm .flippoker-c{width:32px;height:44px}.flippoker-rk div{padding:2px 8px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    const S=fpNew(ctx.R,ctx.players),mi=S.P.findIndex(p=>p.me),oi=1-mi,me=S.P[mi],op=S.P[oi];
    // 온라인: 선·격자는 심판이 정해 공개, 공용 카드는 열 때 심판이 공개(그 전엔 방장 기기만 앎 — 섞기를 ctx.hs로 해서. 친구 기기는 ()=>0로 섞은 가짜 카드를 공개 값으로 바꾼다). 8초는 기기마다 따로 센다
    S.first=await ctx.act(null,'f',()=>S.first,{ok:v=>v===0||v===1});
    const cOk=x=>Number.isInteger(x)&&x>=0&&x<52&&!S.cur.grid.includes(x);
    const info=i=>ctx.players.find(p=>p.id===S.P[i].id),nm=i=>i===mi?'당신':info(i).name;
    ctx.body.innerHTML=`<div class="flippoker-sc"></div><div class="flippoker-mid"><div class="flippoker-cm"></div><div class="flippoker-msg"></div></div><div class="flippoker-tm"><i></i></div><div class="flippoker-g"></div>`;
    ctx.body.appendChild(ctx.talk);
    const q=s=>ctx.body.querySelector(s),g=q('.flippoker-g'),msg=q('.flippoker-msg'),tm=q('.flippoker-tm i');
    let phase='wait',sel=null,fresh=-1,last=null;
    const handName=pi=>{const c=S.cur||last;if(!c)return'';const h=c.hands[pi];if(h.length<2||(S.cur&&fpOpen(S)<3))return'';return fpName(fpHv(h.concat(c.comm)))};
    const drawSc=()=>{const c=S.cur||last,who=S.cur&&phase==='pick'?fpWho(S):-1;
      q('.flippoker-sc').innerHTML=[mi,null,oi].map(i=>{if(i==null)return'<span class="flippoker-vs">VS</span>';const p=S.P[i],h=c?c.hands[i]:[],hn=handName(i);
        return`<div class="flippoker-pl${i===mi?' flippoker-me':''}${who===i?' flippoker-turn':''}">${mono(info(i),1)}<b>${esc(info(i).name)}${c&&c.seq[0]===i?'<small>선</small>':''}</b>
          <div class="flippoker-ph">${[0,1].map(k=>h[k]!=null?CARD(h[k]):BACK()).join('')}${hn?`<em class="flippoker-hn">${hn}</em>`:`<em class="flippoker-dots" aria-label="${p.wins}승">${'●'.repeat(p.wins)}${'○'.repeat(Math.max(0,FP_NEED-p.wins))}</em>`}</div></div>`}).join('')};
    const drawCm=()=>{const c=S.cur||last,open=!c?0:S.cur?(phase==='show'?0:fpOpen(S)):3;q('.flippoker-cm').innerHTML='<small>공용</small>'+[0,1,2].map(k=>c&&k<open?CARD(c.comm[k]):BACK()).join('')};
    const drawG=(can=false)=>{const c=S.cur||last;if(!c){g.innerHTML='';return}
      g.innerHTML=c.grid.map((x,i)=>{const o=c.own[i],up=phase==='show'||phase==='end'||o!=null;
        const lab=o!=null?`${o===mi?'내':esc(info(o).name)} 카드 `:'';
        return`<button class="flippoker-cell${can&&o==null?' flippoker-can':''}${i===fresh?' flippoker-new':''}${phase==='end'&&o==null?' flippoker-left':''}" data-i="${i}" aria-pressed="${sel===i}"${can&&o==null?'':' disabled'} aria-label="${Math.floor(i/FP_COLS)+1}행 ${i%FP_COLS+1}열 ${up?lab+SN[x&3]+' '+RK((x>>2)+2):'덮인 칸'}">${up?CARD(x):BACK()}${o!=null?`<em class="flippoker-tag${o===mi?'':' flippoker-his'}">${o===mi?'나':esc(info(o).name[0])}</em>`:''}</button>`}).join('')};
    const draw=(can)=>{drawSc();drawCm();drawG(can)};
    const pace=t=>ctx.wait(900+40*t.length); // 대사 읽을 시간
    draw();
    ctx.card({kick:'CLIFF 10',big:'뒤집힌 포커',sm:`${FP_ROUNDS}판 중 ${FP_NEED}판 먼저 · 카드 12장을 8초 기억`});
    await ctx.wait(1900);
    while(!fpOver(S)){
      const k=S.round+1,HR=await ctx.hs('dl'+k);fpDeal(S,HR||(()=>0));if(!HR)for(const p of S.P)p.mem=new Set();last=null;sel=null;fresh=-1; // 친구 기기는 봇이 외운 칸을 모름
      const gs=await ctx.act(null,'g'+k,()=>S.cur.grid.map(c=>String(c).padStart(2,'0')).join(''),{ok:v=>typeof v==='string'&&/^\d{24}$/.test(v)&&v.match(/../g).every(x=>+x<52)&&new Set(v.match(/../g)).size===FP_N});
      S.cur.grid=gs.match(/../g).map(Number);
      const A=S.cur.seq[0];ctx.pill(`${k}/${FP_ROUNDS}판`);
      // 1) 8초 보여 주기
      phase='show';draw();msg.textContent='외우세요';
      let t=`${k}판, 선은 ${nm(A)}입니다. 카드 열두 장을 8초 동안 보여 드립니다.`;ctx.say(null,t);ctx.turn(null,'모두 외우는 중');
      tm.className='';void tm.offsetWidth;tm.style.animationDuration=FP_SHOW+'ms';tm.className='flippoker-run';
      for(let s=FP_SHOW/1000;s>0;s--){msg.textContent=`외우세요 · ${s}초`;await ctx.clock(1000)}
      S.cur.comm[0]=await ctx.act(null,'c'+k,()=>S.cur.comm[0],{ok:cOk});
      tm.className='';phase='hide';draw();msg.textContent='카드를 덮었어요';ctx.turn(null,'공용 카드 공개');
      // 2) 공용 1장 → 선·후 한 칸씩, 3) 공용 2장 더 → 후·선 한 칸씩
      ctx.say(null,'카드를 덮었습니다. 공용 카드 한 장을 엽니다.');await ctx.wait(1300);
      while(S.cur.k<4){
        const pi=fpWho(S),kk=S.cur.k;
        if(kk===2){const cb=await ctx.act(null,'e'+k,()=>S.cur.comm.slice(1),{ok:v=>Array.isArray(v)&&v.length===2&&v.every(cOk)&&v[0]!==v[1]&&!v.includes(S.cur.comm[0])});
          S.cur.comm[1]=cb[0];S.cur.comm[2]=cb[1];draw();msg.textContent='공용 카드 두 장 더';t=`공용 카드 두 장을 더 엽니다. 이번엔 ${nm(pi)}부터 고릅니다.`;ctx.say(null,t);await pace(t)}
        phase='pick';
        if(pi!==mi&&S.P[pi].type==='human'){draw();msg.textContent=`${jo(info(pi).name,'이','가')} 고르는 중`;ctx.turn(S.P[pi].id)}
        const cell=await ctx.act(S.P[pi].id,'p'+k+'n'+kk,async()=>{let cell;
        if(pi===mi&&!ctx.auto){
          sel=null;draw(true);msg.textContent=kk<2?'덮인 칸 하나를 고르세요':'마지막 한 칸을 고르세요';
          cell=await ctx.input(res=>{
            ctx.hint('가져갈 칸을 누르고 아래 단추로 정하세요.');
            ctx.bar.innerHTML='<button class="btn" disabled>칸을 고르세요</button>';const go=ctx.bar.firstChild;
            g.onclick=e=>{const b=e.target.closest('button[data-i]');if(!b||b.disabled)return;const i=+b.dataset.i;if(!(i>=0&&i<FP_N)||S.cur.own[i]!=null)return;
              sel=i;drawG(true);go.disabled=false;go.textContent='이 칸 가져가기'};
            go.onclick=()=>{if(sel!=null&&S.cur.own[sel]==null)res(sel)};
          });
          g.onclick=null;ctx.hint('');ctx.bar.innerHTML='';sel=null;
        }else{
          draw();msg.textContent=pi===mi?'당신이 고르는 중':`${jo(info(pi).name,'이','가')} 고르는 중`;
          if(pi!==mi)await ctx.think(S.P[pi].id,800+ctx.R()*900);else{ctx.turn('me','당신이 고르는 중');await ctx.wait(400)}
          cell=fpChoose(S,pi);
        }
        return cell},{ok:v=>Number.isInteger(v)&&v>=0&&v<FP_N&&S.cur.own[v]==null});
        fpTake(S,cell);fresh=cell;phase='hide';draw();
        const x=S.cur.grid[cell],said=`${jo(nm(pi),'이','가')} ${SN[x&3]} ${jo(RK((x>>2)+2),'을','를')} 가져갑니다.`;
        msg.textContent=`${nm(pi)}: ${SN[x&3]} ${RK((x>>2)+2)}`;ctx.say(null,said);
        if(pi!==mi&&S.P[pi].type!=='human'&&TK(1,k,kk,pi)()<.35){await pace(said);const L=LINES[S.P[pi].type]||LINES.calc;ctx.say(S.P[pi].id,L[Math.floor(TK(2,k,kk,pi)()*L.length)])}
        await ctx.wait(ctx.auto?150:1100);
      }
      // 4) 결과
      const cur=S.cur,r=fpResolve(S);if(!HR)r.mem=null;last=cur;phase='end';fresh=-1;draw();
      const hn=[0,1].map(i=>fpName(r.v[i])),wm=r.w===mi,wo=r.w===oi;
      msg.textContent=r.w<0?'비김':wm?'이번 판 승리':'이번 판 패배';
      ctx.flash(r.w<0?'비김':wm?'승리':'패배',wm?'good':wo?'bad':'',`${hn[mi]} 대 ${hn[oi]}`);
      t=`당신 ${hn[mi]}, ${info(oi).name} ${hn[oi]}. `+(r.w<0?'완전히 같아 비깁니다.':wm?'당신이 이깁니다.':`${jo(info(oi).name,'이','가')} 이깁니다.`);ctx.say(null,t);
      if(ctx.auto)await ctx.wait(300);
      else{await ctx.wait(1300);if(!fpOver(S))await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">다음 판</button>';ctx.bar.firstChild.onclick=()=>res()});}
      ctx.bar.innerHTML='';
    }
    // 순위: 비기면 무작위 순서라 1위 자리를 심판 값으로(두 기기가 같게)
    const w=fpWinner(S),o0=fpRank(S),w0=await ctx.act(null,'rk',()=>S.P.findIndex(p=>p.id===o0[0]),{ok:v=>(v===0||v===1)&&(w<0||v===w)}),order=[S.P[w0].id,S.P[1-w0].id],score={};for(const p of S.P)score[p.id]=p.wins;
    const dr=S.hist.filter(h=>h.w<0).length,lost=S.hist.filter(h=>h.w===oi).length;
    await ctx.wait(1600);
    ctx.turn(null,w<0?'무승부':`${w===mi?'당신':info(oi).name} 승리`);
    ctx.flash(w<0?'무승부':w===mi?'최종 승리':'최종 패배',w===mi?'good':w<0?'':'bad',`이긴 판 ${me.wins} 대 ${op.wins}`);
    if(me.wins===op.wins&&w>=0)ctx.say(null,`이긴 판이 같아, 마지막으로 이긴 ${w===mi?'당신':info(oi).name}의 승리입니다.`);
    await ctx.wait(1600);
    if(!ctx.auto)await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()});
    ctx.bar.innerHTML='';
    ctx.done({order,tie:fpTie(S,order),score,unit:'승',draw:w<0,mine:[['이긴 판',me.wins+'판'],['진 판',lost+'판'],['비긴 판',dr+'판']],review:fpReview(S,id=>id===me.id?'나':info(oi).name)});
  }
});
})();
