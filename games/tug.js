(()=>{
// CORE START — 칩 줄다리기 규칙(화면과 상관없음, sim/tug.test.js가 이 구간을 읽는다)
// 둘 다 칩 20개. 매 차례 몰래 1~10개 걸고, 많이 건 쪽이 줄을 한 칸 당긴다(같으면 줄이 가운데로 한 칸, 건 칩은 둘 다 사라짐, 걸고 나면 공개). 3칸 먼저 당기면 그 판 승리. 3판 2선승
const TG_CH=20,TG_END=3,TG_WIN=2,TG_MAXG=5,TG_MAX=10;
function tgNew(R,players){
  if(players.length!==2)throw new Error('칩 줄다리기는 2명');
  return{R,g:0,G:null,hist:[],games:[],said:[],P:players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,wins:0,pulls:0,m:[R(),R(),R(),R()]}))};
}
// 새 판: pos는 P[0] 쪽에서 본 줄 위치(+면 P[0]이 당겨 옴), last=마지막으로 당긴 사람 번호(-1 없음)
function tgGame(S){S.G={pos:0,ch:[TG_CH,TG_CH],last:-1,t:0,prev:[null,null],log:[],end:null};return S.G}
const tgOver=S=>S.P.some(p=>p.wins>=TG_WIN)||S.g>=TG_MAXG;
const tgCap=c=>Math.min(c,TG_MAX); // 한 번에 걸 수 있는 최대
const tgOk=(c,x)=>Number.isInteger(x)&&(c?x>=1&&x<=Math.min(c,TG_MAX):x===0);
// 한 차례: x=P[0]이 건 칩, y=P[1]이 건 칩
function tgStep(S,x,y){
  const G=S.G;if(!G||G.end)throw new Error('진행 중인 판 없음');
  if(!tgOk(G.ch[0],x)||!tgOk(G.ch[1],y))throw new Error('걸 수 없는 칩 '+x+'/'+y);
  S.hist.push({g:S.g,pos:G.pos,ch:G.ch.slice(),last:G.last,prev:G.prev.slice(),b:[x,y]});
  G.ch[0]-=x;G.ch[1]-=y;G.t++;G.prev=[x,y];
  const pull=x>y?0:y>x?1:null,back=pull==null&&G.pos!==0;
  G.pos=tgNext(G.pos,0,0,0,x,y)[0];if(pull!=null){G.last=pull;S.P[pull].pulls++}
  let end=null;
  if(Math.abs(G.pos)>=TG_END)end={winner:G.pos>0?0:1,why:'end'};
  else if(!G.ch[0]&&!G.ch[1])end=G.pos?{winner:G.pos>0?0:1,why:'chips'}:G.last>=0?{winner:G.last,why:'last'}:{winner:null,why:'replay'};
  const r={t:G.t,b:[x,y],pull,back,pos:G.pos,ch:G.ch.slice(),end};
  G.log.push(r);
  if(end){G.end=end;S.g++;if(end.winner!=null)S.P[end.winner].wins++;S.games.push({winner:end.winner,why:end.why,t:G.t})}
  return r;
}
// 한 차례 뒤 판세(내 쪽에서 본 pos·내 칩 a·상대 칩 b·L): 많이 건 쪽이 한 칸 당기고, 같으면 줄이 가운데로 한 칸 돌아온다(앞선 쪽이 따라 걸기로 버티지 못하게)
function tgNext(pos,a,b,L,x,y){return x>y?[pos+1,a-x,b-y,1]:y>x?[pos-1,a-x,b-y,-1]:[pos-Math.sign(pos),a-x,b-y,L]}
// 내가 x개 걸 때 값: 상대 걸기 확률 q(0..b)로 판세 값 V를 평균
function tgEv(V,v,x,q){let s=0;for(let y=0;y<q.length;y++)if(q[y])s+=q[y]*V(...tgNext(v.pos,v.a,v.b,v.L,x,y));return s}
// 판세 값: 내 쪽에서 본 이길 확률(둘 다 가장 잘 섞어 걸 때). pos>0=내 쪽으로 당겨짐, L=마지막으로 당긴 쪽(1 나, -1 상대, 0 없음)
// 칩이 줄기만 하므로 작은 판부터 차례로 풀린다. 각 판은 '서로 몰래 고르기' 표를 가상 대전(fictitious play)으로 푼다
const TG_M=new Map();
function tgV(pos,a,b,L){
  if(pos>=TG_END)return 1;if(pos<=-TG_END)return 0;
  if(!a&&!b)return pos>0?1:pos<0?0:L>0?1:L<0?0:.5;
  return tgEq(pos,a,b,L).v;
}
function tgEq(pos,a,b,L){
  const k=pos*10000+a*400+b*20+L+1;let e=TG_M.get(k);if(e)return e;
  const xs=a?Array.from({length:Math.min(a,TG_MAX)},(_,i)=>i+1):[0],ys=b?Array.from({length:Math.min(b,TG_MAX)},(_,i)=>i+1):[0];
  const M=xs.map(x=>ys.map(y=>tgV(...tgNext(pos,a,b,L,x,y))));
  const nr=xs.length,nc=ys.length,rp=new Float64Array(nr),cp=new Float64Array(nc),rc=new Float64Array(nr),cc=new Float64Array(nc),T=nr>1&&nc>1?300:1;
  let i=0,j=0;
  for(let t=0;t<T;t++){rc[i]++;cc[j]++;for(let r=0;r<nr;r++)rp[r]+=M[r][j];for(let c=0;c<nc;c++)cp[c]+=M[i][c];
    i=0;for(let r=1;r<nr;r++)if(rp[r]>rp[i])i=r;j=0;for(let c=1;c<nc;c++)if(cp[c]<cp[j])j=c}
  let hi=-1,lo=2;for(let r=0;r<nr;r++)hi=Math.max(hi,rp[r]/T);for(let c=0;c<nc;c++)lo=Math.min(lo,cp[c]/T);
  if(nr===1)hi=lo;if(nc===1)lo=hi;
  e={v:(hi+lo)/2,xs,row:Array.from(rc,v=>v/T)};TG_M.set(k,e);return e;
}
// 눈대중 판세: 남은 칩 차 + 줄 위치(한 칸 ≈ 칩 1.3개) + 마지막으로 당긴 쪽, 남은 칩이 많을수록 아직 모른다(정확한 tgV에 맞춘 식, 둘 중 하나가 칩이 없으면 정확히 셈)
function tgH(pos,a,b,L){
  if(pos>=TG_END)return 1;if(pos<=-TG_END)return 0;
  if(!a&&!b)return pos>0?1:pos<0?0:L>0?1:L<0?0:.5;
  if(!b)return pos+a>=0?1:0;if(!a)return pos>b?1:0;
  return 1/(1+Math.exp(-2.46*(a-b+1.34*pos+.2*L)/(1.71+.07*(a+b))));
}
// 사람 i가 본 판세(줄 위치·남은 칩·마지막으로 당긴 쪽)
function tgView(G,i,h){const o=h||G,pos=i?-o.pos:o.pos,L=o.last<0?0:o.last===i?1:-1;return{pos,a:o.ch[i],b:o.ch[1-i],L}}
// 상대 버릇 짐작: 버릇 후보(지난번과 같게, 내 지난번+1, 남은 칩÷남은 당김, 자주 건 수, 늘 1개, 다 걸기, 가장 잘 섞기, 아무렇게나)를
// 공개된 지난 차례들(건 칩·줄·남은 칩)에 맞춰 보고 무게를 매긴다. 상대 몰래 고른 수를 엿보지 않는다
// mood=경기마다 봇 성향 세기 흔들기 폭, loy=의리가 말과 다르게 걸 확률[처음, 읽힐 때마다 더함, 최대], bl=허풍선이 부르는 수 − 실제 건 수 범위
const TG_K={hit:.6,sig:2,prior:{eq:.35,rnd:.15},mood:.6,loy:[.25,.2,.55],bl:[-1,5]};
const TG_EX=['same','beat','frac','mode','min','all','eq','rnd'];
function tgPt(e,c){ // 버릇 e로 본 상대의 다음 걸기(점), 해당 없으면 null
  switch(e){case'same':return c.pvo;case'beat':return c.pvm==null?null:c.pvm+1;case'frac':return Math.round(c.co/(TG_END-c.po));
    case'mode':return c.mode;case'min':return 1;case'all':return tgCap(c.co)}return null}
function tgDist(e,c){ // 1..co 위 확률
  const n=tgCap(c.co),d=new Array(n+1).fill(0);
  if(e==='rnd'){for(let y=1;y<=n;y++)d[y]=1/n;return d}
  if(e==='eq'){const q=tgEq(c.po,c.co,c.cm,c.Lo);q.xs.forEach((y,k)=>d[y]=q.row[k]);return d}
  let p=tgPt(e,c);if(p==null)p=Math.round(c.co/(TG_END-c.po));p=Math.max(1,Math.min(n,p));
  let z=0;for(let y=1;y<=n;y++)if(y!==p){d[y]=Math.exp(-((y-p)**2)/TG_K.sig);z+=d[y]}
  for(let y=1;y<=n;y++)d[y]=y===p?(n===1?1:TG_K.hit):z?(1-TG_K.hit)*d[y]/z:0;
  return d;
}
function tgCtx(h,o,mode){const v=tgView(h,o);return{co:v.a,cm:v.b,po:v.pos,Lo:v.L,pvo:h.prev[o],pvm:h.prev[1-o],mode}}
function tgGuess(S,i){
  const o=1-i,w={},cnt={};
  for(const e of TG_EX)w[e]=Math.log(TG_K.prior[e]||(1-TG_K.prior.eq-TG_K.prior.rnd)/(TG_EX.length-2));
  for(const h of S.hist){
    const y=h.b[o],c=tgCtx(h,o,null);
    if(c.co&&c.cm){let m=null,mc=0;for(const k in cnt)if(cnt[k]>mc){mc=cnt[k];m=+k}c.mode=m;
      for(const e of TG_EX)w[e]+=Math.log(Math.max(.02,tgDist(e,c)[y]))}
    if(c.co)cnt[y]=(cnt[y]||0)+1;
  }
  const mx=Math.max(...Object.values(w));let z=0;for(const e in w){w[e]=Math.exp(w[e]-mx);z+=w[e]}
  const G=S.G,c=tgCtx(G,o,null);let m=null,mc=0;for(const k in cnt)if(cnt[k]>mc){mc=cnt[k];m=+k}c.mode=m;
  const q=new Array(tgCap(c.co)+1).fill(0);
  if(!c.co){q[0]=1;return{q,post:w}}
  for(const e of TG_EX){const d=tgDist(e,c),v=w[e]/z;for(let y=1;y<q.length;y++)q[y]+=v*d[y]}
  for(const e in w)w[e]/=z;
  return{q,post:w};
}
// 봇 성격: read=버릇 읽기를 믿는 정도(나머지는 '가장 잘 섞기'로 봄), big=큰 걸기 선호(칩 1개당), t=무작위 정도(이길 확률 단위)
// skill=정확한 판세(tgV)를 쓰는 정도(나머지는 눈대중 tgH)
const TG_STY={greedy:{read:.7,big:.006,t:.05,skill:.4},safe:{read:.7,big:-.008,t:.05,skill:.15},calc:{read:1,big:0,t:.03,skill:.4},bluff:{read:.7,big:.004,t:.05,skill:.4},
  loyal:{read:.6,big:0,t:.05,skill:.2},fox:{read:1,big:0,t:.03,skill:.4},coward:{read:.45,big:-.015,t:.06,skill:.2}};
// 경기마다 봇 성향 세기를 조금씩 흔든다(m: 경기 시작 때 정한 0~1, 폭 TG_K.mood). 나와 '봇 흉내'는 안 흔든다
function tgSt(S,i,type){
  const p=S.P[i],s=TG_STY[type]||TG_STY.calc,m=p.m,k=TG_K.mood,c=x=>Math.max(0,Math.min(1,x));
  if(p.me||!m||type!==p.type)return s;
  return{read:c(s.read*(1+k*(m[0]-.5))),big:s.big*(1+2*k*(m[1]-.5)),t:s.t*(1+k*(m[2]-.5)),skill:c(s.skill+k/2*(m[3]-.5))};
}
function tgVals(S,i,type){
  const G=S.G,st=tgSt(S,i,type),v=tgView(G,i);
  const g=tgGuess(S,i),eq=v.b?tgEq(-v.pos,v.b,v.a,-v.L):null,q=g.q.slice();
  if(eq){const d=new Array(q.length).fill(0);eq.xs.forEach((y,k)=>d[y]=eq.row[k]);for(let y=1;y<q.length;y++)q[y]=st.read*q[y]+(1-st.read)*d[y]}
  const xs=Array.from({length:tgCap(v.a)},(_,k)=>k+1),k=st.skill,V=(p,a,b,L)=>k*tgV(p,a,b,L)+(1-k)*tgH(p,a,b,L);
  return{xs,val:xs.map(x=>tgEv(V,v,x,q)+st.big*x)};
}
function tgBot(S,i,type,R=S.R){
  const G=S.G,p=S.P[i],ty=type||p.type,st=tgSt(S,i,ty),a=G.ch[i],b=G.ch[1-i];
  if(!a)return 0;if(!b)return 1; // 상대 칩이 없으면 1개로 충분
  // 막판 셈: 한 칸 남았고 상대 칩보다 하나 더 걸 수 있으면 확실히 끝낸다(겁쟁이·허풍선은 가끔 놓친다)
  const pos=i?-G.pos:G.pos,bm=tgCap(b);
  if(pos===TG_END-1&&bm+1<=tgCap(a)&&R()<(ty==='coward'||ty==='bluff'?.6:.95))return bm+1;
  // 막기: 상대가 한 칸 남았으면 상대가 걸 수 있는 최대보다 하나 더(안 되면 같은 수로 비겨 줄을 돌린다)
  if(pos===1-TG_END&&bm<=tgCap(a)&&R()<({calc:.9,fox:.9,safe:.8,loyal:.8,greedy:.5,coward:.4,bluff:.3}[ty]||.8))return Math.min(tgCap(a),bm+1);
  if(ty==='bluff'&&R()<.07)return tgCap(Math.min(a,3+Math.floor(R()*3))); // 허세: 가끔 크게 지른다
  const{xs,val}=tgVals(S,i,ty),top=Math.max(...val),ws=val.map(v=>Math.exp((v-top)/st.t));
  return xs[pickW(ws,R)];
}
// 봇 한마디(걸기 전). 의리는 걸 칩 수를 대개 정직하게, 허풍선은 들쭉날쭉 크게 부르고, 여우는 반반. n=말한 칩 수(없으면 null)
// 의리: 말한 수를 상대가 바로 위로 넘겨 당긴 적(공개된 지난 차례)이 쌓일수록 가끔 말과 다르게 건다(loy=[처음, 한 번마다 더함, 최대])
function tgTalk(S,i,bid,R=S.R){
  const p=S.P[i],a=S.G.ch[i],o=1-i,said=S.said;
  if(!a)return{t:R()<.5?'칩이 바닥났네…':'버티는 수밖에.',n:null};
  switch(p.type){
    case'loyal':{if(R()>=.5)return{t:'정직하게 갑니다.',n:null};
      const read=said.filter(x=>x.i===i&&x.n===x.bid&&S.hist[x.k]&&S.hist[x.k].b[o]>x.n&&S.hist[x.k].b[o]<=x.n+2).length,L=TG_K.loy;
      let n=bid;if(R()<Math.min(L[2],L[0]+L[1]*read))n=Math.max(1,Math.min(tgCap(a),bid+(bid>1&&R()<.6?-1-Math.floor(R()*2):1+Math.floor(R()*2))));
      said.push({k:S.hist.length,i,n,bid});return{t:`이번엔 칩 ${n}개 겁니다.`,n}}
    case'bluff':{const B=TG_K.bl,n=Math.max(1,tgCap(Math.min(a,bid+B[0]+Math.floor(R()*(B[1]-B[0]+1)))));return R()<.6?{t:`칩 ${n}개 간다!`,n}:{t:'이번에 끝낸다!',n:null}}
    case'fox':{const n=R()<.5?bid:Math.max(1,tgCap(Math.min(a,bid+(R()<.5?-2:2))));return R()<.5?{t:`${n}개쯤 걸까?`,n}:{t:'네 손이 보이는데.',n:null}}
    case'greedy':return{t:R()<.5?'크게 당긴다.':'한 번에 끝내지.',n:null};
    case'safe':return{t:R()<.5?'아껴 두는 중이에요.':'조금씩 갑니다.',n:null};
    case'coward':return{t:R()<.5?'조, 조금만 걸게요…':'칩이 아까워요…',n:null};
    default:return{t:R()<.5?'계산 끝났습니다.':'남은 칩을 셉니다.',n:null};
  }
}
function tgRank(S){return shuffle(S.P.slice(),S.R).sort((a,b)=>b.wins-a.wins||b.pulls-a.pulls).map(p=>p.id)}
function tgSim(R,players){
  const S=tgNew(R,players);
  while(!tgOver(S)){tgGame(S);while(!S.G.end)tgStep(S,tgBot(S,0),tgBot(S,1))}
  const score={};for(const p of S.P)score[p.id]=p.wins;const o=tgRank(S);return{order:o,tie:tgTie(S,o),score};
}
// 판 기록: 판마다 차례별로 건 칩 + 봇이 '칩 n개' 하고 말한 수와 실제로 건 수(h.say, 화면에서 붙임). N(id)=보일 이름
function tgReview(S,N){
  const nm=S.P.map(p=>N(p.id)),vw=t=>[...t].reduce((a,c)=>a+(c>'ÿ'?2:1),0),W=Math.max(...nm.map(vw)),pad=t=>t+' '.repeat(W-vw(t)),o=[];
  S.games.forEach((e,g)=>{const hs=S.hist.filter(h=>h.g===g),sd=hs.filter(h=>h.say);
    o.push(`${g+1}판 ${hs.length}차례 → ${e.winner==null?'아무도 못 당겨 다시':nm[e.winner]+' 승'}`);
    for(let k=0;k<hs.length;k+=12)[0,1].forEach(i=>o.push(`  ${pad(nm[i])} ${hs.slice(k,k+12).map(h=>String(h.b[i]).padStart(2)).join(' ')}`));
    if(sd.length)o.push(`  ${nm[sd[0].say.i]} 말한 수→건 수: ${sd.map(h=>h.say.n+'→'+h.b[h.say.i]).join(' ')}`)});
  return o.map(l=>l.length>60?l.slice(0,59)+'…':l);
}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const tgTie=(S,o)=>tieBy(S,o,(a,b)=>b.wins-a.wins||b.pulls-a.pulls);
const EXPORT={tgTie,tgReview,TG_CH,TG_END,TG_WIN,TG_MAXG,TG_MAX,tgCap,TG_STY,TG_K,tgSt,tgNew,tgGame,tgOver,tgStep,tgNext,tgEv,tgV,tgH,tgEq,tgView,tgGuess,tgVals,tgBot,tgTalk,tgRank,tgSim};
// CORE END

const TG_WINL={greedy:'역시 힘이 최고야.',safe:'아껴 둔 보람이 있네요.',calc:'계산대로입니다.',bluff:'봤지? 내 팔 힘.',loyal:'정직하게 당겼어요.',fox:'끝까지 숨겼지.',coward:'어, 어떻게 이겼지…'};
const TG_X=p=>50-p*14; // 줄 위치(내 쪽에서 본 -3~3) → 왼쪽부터 %. 내 승리선이 왼쪽
const TG_TICKS=[-3,-2,-1,0,1,2,3].map(p=>`<i class="tug-tk${p?'':' tug-c'}" style="left:${TG_X(p)}%"></i>`).join('');
const TG_ROPE=(p,l,r)=>`<div class="tug-rope"><div class="tug-zone tug-zl"></div><div class="tug-zone tug-zr"></div>${TG_TICKS}<span class="tug-end tug-el">${l}</span><span class="tug-end tug-er">${r}</span><div class="tug-ln"></div><div class="tug-rib" style="left:${TG_X(p)}%"></div></div>`;

LS.register({
  id:'tug',title:'칩 줄다리기',cat:'cliff',players:2,range:[2,2],sim:tgSim,
  desc:'몰래 건 칩이 많은 쪽이 줄을 한 칸 당겨요. 같으면 가운데 쪽으로 한 칸 돌아가요.',
  goal:"줄을 상대 쪽으로 세 칸 먼저(3판 2선승)",core:["둘 다 칩 20개. 매 차례 1~10개를 몰래 걸어요.","많이 건 쪽이 줄을 한 칸 당겨요. 건 칩은 이기든 지든 사라져요.","같은 수면 줄이 가운데 쪽으로 돌아가요."],
  rules:`<ol><li>둘 다 칩 20개로 시작해요. 줄은 가운데에서 시작하고, 상대 쪽으로 <b>세 칸</b> 먼저 당기면 그 판을 이겨요.</li>
<li>매 차례 칩을 <b>1~10개</b> 몰래 걸어요. 많이 건 쪽이 줄을 한 칸 당겨요.</li>
<li>건 칩은 이기든 지든 <b>사라져요</b>. 걸고 나면 서로 몇 개 걸었는지 보여 줘요.</li>
<li>같은 수면 줄이 <b>가운데 쪽으로 한 칸</b> 돌아가요(가운데면 그대로).</li>
<li>칩이 없으면 0개를 낸 것으로 쳐요. 둘 다 없으면 줄이 넘어가 있는 쪽이 이기고, 가운데면 마지막으로 당긴 사람이 이겨요(아무도 못 당겼으면 그 판 다시).</li>
<li>3판 중 <b>2판</b>을 먼저 이기면 최종 승리예요. 다시 하는 판까지 5판을 해도 안 끝나면 이긴 판, 그다음 당긴 횟수가 많은 쪽이 이기고, 그래도 같으면 추첨이에요.</li></ol>`,
  intro:{kick:'CLIFF 08',slides:[
    {art:`<div class="tcard"><div class="kick">CLIFF 08</div><div class="tt serif">칩 줄다리기</div><div class="ts">CLIFF MATCH · 1:1</div><div class="ln2"></div></div>`,line:'벼랑 끝 여덟 번째 게임을 소개하겠습니다.'},
    {art:`<div class="tlw tug-mini">${TG_ROPE(0,'나','상대')}<div class="tl"><span>칩 20</span>vs<span>칩 20</span></div></div>`,
     line:'두 분이 줄 하나를 마주 잡습니다. 칩은 20개씩 드립니다.',memo:'상대 쪽으로 세 칸 먼저 당기면 그 판을 이깁니다.'},
    {art:`<div class="tlw"><div class="tl"><span>나 4</span>vs<span>상대 2</span></div><div class="tlb">많이 건 내가 한 칸 당김</div></div>`,
     line:'매 차례 칩을 1개에서 10개까지 몰래 겁니다. 많이 건 쪽이 줄을 한 칸 당깁니다.',memo:'건 칩은 이기든 지든 사라집니다. 걸고 나면 서로 몇 개 걸었는지 공개됩니다.'},
    {art:`<div class="tlw tug-mini">${TG_ROPE(1,'나','상대')}<div class="tl"><span>3</span>=<span>3</span></div><div class="tlb">줄이 가운데 쪽으로 한 칸</div></div>`,
     line:'같은 수를 걸면 줄이 가운데 쪽으로 한 칸 돌아갑니다.',memo:'앞서 있어도 따라 걸기만으로는 버틸 수 없습니다.'},
    {art:`<div class="tlw"><div class="tl"><span>칩 0</span>›<span>0개를 낸 셈</span></div><div class="tlb">둘 다 떨어지면 줄이 넘어간 쪽 승리</div></div>`,
     line:'칩이 떨어지면 0개를 낸 것으로 칩니다. 둘 다 떨어지면 줄이 넘어가 있는 쪽이 이깁니다.',memo:'줄이 가운데면 마지막으로 당긴 사람이 이깁니다. 칩을 아끼는 쪽이 막판에 유리합니다.'},
    {art:`<div class="tlw"><div class="castrow">${mono(CAST[0])}<span class="tug-vs">VS</span>${mono(CAST[5])}</div><div class="kick">1 : 1</div></div>`,line:'그럼, 게임을 시작하겠습니다.',memo:'판마다 칩은 다시 20개씩 드립니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.tug-sc{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:8px;align-items:center;margin-bottom:8px}
.tug-pl{display:flex;align-items:center;gap:7px;border:1px solid rgba(255,255,255,.08);border-radius:6px;padding:5px 8px;min-width:0;background:rgba(0,0,0,.2)}
.tug-pl.tug-me{border-color:rgba(236,210,154,.4)}.tug-pl.tug-r{flex-direction:row-reverse;text-align:right}
.tug-pl>div{min-width:0;flex:1;line-height:1.25}.tug-pl b{display:block;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tug-pl em{flex:none;font-style:normal;font-size:20px;font-weight:900;color:var(--gold2);font-variant-numeric:tabular-nums;line-height:1}
.tug-pl em small{display:block;font-size:11px;color:var(--mu);font-weight:700;text-align:center;margin-top:2px}
.tug-dots{display:flex;gap:3px;margin-top:2px}.tug-r .tug-dots{justify-content:flex-end}
.tug-dots i{width:8px;height:8px;border-radius:50%;border:1px solid var(--gold)}.tug-dots i.tug-f{background:var(--gold2)}
.tug-vs{font-size:11px;font-weight:900;color:var(--crim);letter-spacing:.1em}
.tug-rope{position:relative;height:74px;border:1px solid var(--line);border-radius:6px;background:linear-gradient(180deg,#121217,#0b0b0f);margin-bottom:8px;overflow:hidden}
.tug-zone{position:absolute;top:0;bottom:0;width:8%}.tug-zl{left:0;background:linear-gradient(90deg,rgba(236,210,154,.22),transparent)}.tug-zr{right:0;background:linear-gradient(270deg,rgba(210,58,72,.28),transparent)}
.tug-tk{position:absolute;bottom:9px;width:1px;height:8px;background:rgba(236,210,154,.3);transform:translateX(-50%)}.tug-tk.tug-c{height:14px;width:2px;background:var(--gold)}
.tug-end{position:absolute;top:5px;max-width:44%;font-size:11px;font-weight:800;color:var(--mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tug-el{left:8px;color:var(--gold)}.tug-er{right:8px;color:#e58b94}
.tug-ln{position:absolute;left:3%;right:3%;top:36px;height:6px;border-radius:3px;background:repeating-linear-gradient(115deg,#c09a58 0 6px,#7a5f2e 6px 10px);box-shadow:0 2px 6px #000}
.tug-rib{position:absolute;top:26px;width:10px;height:26px;margin-left:-5px;border-radius:2px;background:var(--crim);box-shadow:0 0 14px rgba(210,58,72,.8);transition:left .6s cubic-bezier(.3,1.4,.5,1)}
.tug-rope.tug-jerk .tug-ln{animation:tugjerk .45s}
@keyframes tugjerk{30%{transform:translateY(-3px)}60%{transform:translateY(2px)}}
.tug-mini{width:270px;max-width:100%}.tug-mini .tug-rope{width:100%}
.tug-rv{display:grid;grid-template-columns:58px minmax(0,1fr) 58px;gap:8px;align-items:center;margin-bottom:6px}
.tug-bt{height:50px;border:1px solid var(--line);border-radius:6px;display:grid;place-items:center;align-content:center;background:#121216;line-height:1.15}
.tug-bt small{font-size:11px;color:var(--mu);max-width:54px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tug-bt b{font-size:21px;font-weight:900;color:var(--gold2)}
.tug-bt.tug-hid b{color:#6b6658}.tug-bt.tug-w{border-color:var(--grn);box-shadow:0 0 12px -4px var(--grn)}.tug-bt.tug-l{opacity:.55}
.tug-log{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:3px}
.tug-lc{border:1px solid rgba(255,255,255,.08);border-radius:5px;text-align:center;font-size:11px;font-weight:800;color:var(--mu);padding:3px 0;line-height:1.3;min-height:34px;white-space:nowrap}
.tug-lc small{display:block;font-size:11px;font-weight:700}
.tug-lc.tug-w{border-color:var(--grn);color:var(--grn)}.tug-lc.tug-l{border-color:var(--red);color:var(--red)}.tug-lc.tug-t{border-color:var(--gold);color:var(--gold)}
.tug-gd{font-size:12px;color:var(--gold2);text-align:center;margin:0 0 6px;min-height:17px;line-height:1.4}
.tug-pad{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;margin-top:8px}
.tug-b{min-height:44px;border:1px solid var(--line);border-radius:6px;background:linear-gradient(180deg,#1b1b22,#111116);font-size:18px;font-weight:900;color:var(--gold2)}
.tug-b:disabled{opacity:.22;cursor:default}
.tug-b[aria-pressed="true"]{border-color:var(--gold2);background:#2a2314;box-shadow:0 0 0 2px rgba(236,210,154,.35)}
@media (max-height:700px){.tug-rope{height:64px}.tug-ln{top:31px}.tug-rib{top:21px}.tug-b{min-height:40px}.tug-bt{height:44px}}`,
  async play(ctx){
    const TK=(...k)=>tkRng(ctx.seed,k); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    const S=tgNew(ctx.R,ctx.players),mi=S.P.findIndex(p=>p.me),oi=1-mi,me=S.P[mi],op=S.P[oi];
    const I=id=>ctx.players.find(p=>p.id===id),mI=I(me.id),oI=I(op.id),nm=oI.name;
    ctx.body.innerHTML=`<div class="tug-sc"></div>${TG_ROPE(0,esc(mI.name)+' 쪽',esc(nm)+' 쪽')}<div class="tug-rv"><div class="tug-bt tug-bm"></div><div class="tug-log"></div><div class="tug-bt tug-bo"></div></div><div class="tug-gd"></div>`;
    ctx.body.appendChild(ctx.talk);
    const pad=document.createElement('div');pad.className='tug-pad';ctx.body.appendChild(pad);
    const q=s=>ctx.body.querySelector(s),rope=q('.tug-rope'),rib=q('.tug-rib'),bm=q('.tug-bm'),bo=q('.tug-bo'); // 공개 칸은 class를 바꾸니 처음에 잡아 둔다
    const line=lineQ(ctx); // 다음 줄까지 읽을 시간
    const ch=i=>S.G?S.G.ch[i]:TG_CH,myPos=()=>S.G?(mi?-S.G.pos:S.G.pos):0;
    const dots=w=>`<span class="tug-dots">${Array.from({length:TG_WIN},(_,k)=>`<i class="${k<w?'tug-f':''}"></i>`).join('')}</span>`;
    const pl=(p,inf,i,r)=>`<div class="tug-pl${p.me?' tug-me':''}${r?' tug-r':''}">${mono(inf,1)}<div><b>${esc(inf.name)}</b>${dots(p.wins)}</div><em>${ch(i)}<small>${ctx.ico('chip',null,'칩')}</small></em></div>`;
    const drawSc=()=>{q('.tug-sc').innerHTML=pl(me,mI,mi,0)+'<span class="tug-vs">VS</span>'+pl(op,oI,oi,1)};
    const drawRope=()=>{rib.style.left=TG_X(myPos())+'%'};
    // 공개 칸: show=null 숨김(?), 아니면 [내 것, 상대 것]과 결과
    const drawRv=(show,res)=>{
      const t=(el,lab,v,c)=>{el.className='tug-bt'+(c?' '+c:'');el.innerHTML=`<small>${esc(lab)}</small><b>${v}</b>`};
      const w=res==null?'':res===mi?['tug-w','tug-l']:res===oi?['tug-l','tug-w']:['',''];
      t(bm,'내 걸기',show?show[0]:'?',show?w[0]:'tug-hid');t(bo,nm,show?show[1]:'?',show?w[1]:'tug-hid');
      const L=S.G?S.G.log.slice(-5):[];
      q('.tug-log').innerHTML=Array.from({length:5},(_,k)=>{const r=L[k];if(!r)return'<div class="tug-lc">·<small>&nbsp;</small></div>';
        const a=r.b[mi],b=r.b[oi],c=r.pull===mi?'tug-w':r.pull===oi?'tug-l':'tug-t';
        return`<div class="tug-lc ${c}">${a}:${b}<small>${r.pull===mi?'당김':r.pull===oi?'끌림':r.back?'돌아감':'그대로'}</small></div>`}).join('');
    };
    const guide=()=>{const a=ch(mi),b=ch(oi),p=myPos();
      return!a?'칩이 없어요. 이번엔 0개를 내요.':!b?'상대 칩이 없어요. 1개만 걸어도 당겨요.':p===TG_END-1?(tgCap(b)+1<=tgCap(a)?`한 칸 남았어요. 칩 ${tgCap(b)+1}개면 확실히 이겨요.`:'한 칸 남았어요. 상대보다 많이 걸면 이겨요.'):
        p===1-TG_END?(tgCap(b)+1<=tgCap(a)?`상대가 한 칸 남았어요. 칩 ${tgCap(b)+1}개면 확실히 막아요.`:'상대가 한 칸 남았어요. 상대보다 많이 걸어 막으세요.'):`걸 칩을 고르세요(1~${tgCap(a)}개). 많이 건 쪽이 당겨요.`};
    let sel=null;
    const drawPad=on=>{const a=tgCap(ch(mi));pad.innerHTML=Array.from({length:TG_MAX},(_,k)=>k+1).map(v=>`<button class="tug-b" data-v="${v}" aria-pressed="${sel===v}"${!on||v>a?' disabled':''} aria-label="칩 ${v}개">${v}</button>`).join('')};
    const all=()=>{drawSc();drawRope();drawPad(false)};
    all();drawRv(null);
    ctx.card({kick:'CLIFF 08',big:'칩 줄다리기',sm:`칩 ${TG_CH}개 · 세 칸 먼저 · ${TG_WIN}판 먼저 이기면 승리`});
    await ctx.wait(1900);
    tgEq(0,TG_CH,TG_CH,0); // 판세 표를 미리 만들어 둔다(첫 봇 차례가 멈칫하지 않게)
    while(!tgOver(S)){
      tgGame(S);const k=S.g+1;all();drawRv(null);rope.classList.remove('tug-jerk');
      ctx.pill(`${k}판 · ${me.wins}:${op.wins}`);
      await line(null,k===1?`첫 판입니다. 줄은 가운데, 칩은 ${TG_CH}개씩입니다.`:`${k}번째 판입니다. 칩은 다시 ${TG_CH}개씩입니다.`);
      while(!S.G.end){
        const t=S.G.t+1;ctx.picked(null);ctx.pill(`${k}판 · ${t}차례`);drawRv(null);
        // 봇은 지금까지 공개된 것만 보고 먼저 정해 둔다(몰래 동시에). 상대가 사람(온라인)이면 그 사람 값을 기다린다
        // 봇 칩 수·대사의 무작위는 판 시드+판·차례 번호로(TK) — 방장 기기만 ctx.R을 더 써서 관전 기기 대사가 달랐음(12-21)
        const hum=oI.type==='human',y0=hum?null:tgBot(S,oi,null,TK(3,k,t)),talk=hum?null:tgTalk(S,oi,y0,TK(4,k,t));
        if(talk&&(talk.n!=null||TK(1,k,t)()<.35))ctx.say(op.id,talk.t);
        // 탈락 뒤 관전(내 자리도 봇): 그 시점의 봇도 말한다(27-01-01). 온라인 심판·자리 비움은 type이 없어 그대로 조용함
        const ym=ctx.auto&&mI.type?tgBot(S,mi,null,TK(5,k,t)):null,tm=ym==null?null:tgTalk(S,mi,ym,TK(6,k,t));
        if(tm&&(tm.n!=null||TK(7,k,t)()<.35))ctx.say(me.id,tm.t);
        const bk='b'+S.g+'t'+S.G.t,mok={secret:true,ok:v=>tgOk(ch(mi),v)};
        let x;
        if(ctx.auto)x=await ctx.act(me.id,bk,async()=>{await ctx.wait(150);return ch(mi)?ym??tgBot(S,mi,me.type):0},mok); // 관전: 내 자리 봇도 제 성격대로(12-18 점검 17번)
        else{
          sel=null;const a=ch(mi);q('.tug-gd').textContent=guide();
          x=await ctx.act(me.id,bk,()=>ctx.input(res=>{
            if(!a){ctx.hint('칩이 없어요. 0개를 내요.');ctx.bar.innerHTML='<button class="btn">칩 없음 · 0개 내기</button>';ctx.bar.firstChild.onclick=()=>res(0);return}
            drawPad(true);ctx.hint('걸 칩 수를 고르세요. 많이 건 쪽이 당겨요.');
            ctx.bar.innerHTML='<button class="btn" disabled>칩 수를 고르세요</button>';const go=ctx.bar.firstChild;
            pad.onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled)return;const v=+b.dataset.v;if(!(v>=1&&v<=tgCap(ch(mi))))return;
              sel=v;drawPad(true);go.disabled=false;go.textContent=`칩 ${v}개 걸기`};
            go.onclick=()=>{if(sel!=null&&sel>=1&&sel<=tgCap(ch(mi)))res(sel)};
          }),mok);
          pad.onclick=null;ctx.hint('');drawPad(false);
          ctx.bar.innerHTML=`<button class="btn" disabled>${esc(jo(nm,'이','가'))} 고르는 중…</button>`;
        }
        // 상대도 바로 공개하지 않고 잠깐 고민(차례 띠에 '생각 중…') → 둘 다 고르면 공개
        ctx.picked(me.id);const yb=await ctx.act(op.id,bk,async()=>{await ctx.think(op.id,700+ctx.R()*900);return y0??tgBot(S,oi)},{secret:true,ok:v=>tgOk(ch(oi),v)});
        ctx.picked(op.id);ctx.bar.innerHTML='';
        const bids=[0,0];bids[mi]=x;bids[oi]=yb;
        const r=tgStep(S,bids[0],bids[1]);if(talk&&talk.n!=null)S.hist[S.hist.length-1].say={i:oi,n:talk.n};
        drawRv([x,yb],r.pull);drawSc();drawRope();q('.tug-gd').textContent='';
        if(r.pull!=null){rope.classList.remove('tug-jerk');void rope.offsetWidth;rope.classList.add('tug-jerk')}
        await ctx.wait(350);
        const who=i=>i===mi?'당신':nm;
        await line(null,r.pull!=null?`${x} 대 ${yb}. ${jo(who(r.pull),'이','가')} 한 칸 당깁니다.`:`${x} 대 ${yb}, 같은 수입니다. ${r.back?'줄이 가운데로 한 칸 돌아갑니다.':'줄은 그대로입니다.'}`);
        if(r.end){
          const e=r.end,W=e.winner;
          if(W==null){ctx.flash('다시','', '아무도 당기지 못했습니다');await line(null,'아무도 당기지 못했습니다. 이 판은 다시 합니다.')}
          else{
            ctx.flash(W===mi?'판 승리':'판 패배',W===mi?'good':'bad',`${me.wins} 대 ${op.wins}`);
            await line(null,e.why==='end'?`줄이 끝까지 넘어갔습니다. ${who(W)}의 승리입니다.`:e.why==='chips'?`둘 다 칩이 떨어졌습니다. 줄이 넘어간 ${who(W)}의 승리입니다.`:`칩이 떨어졌고 줄은 가운데. 마지막으로 당긴 ${who(W)}의 승리입니다.`);
            if(W===oi&&TK(2,k)()<.6)await line(op.id,TG_WINL[op.type]||'…');
          }
          drawSc();
        }
      }
      if(ctx.auto)await ctx.wait(150);
      else if(!tgOver(S))await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">다음 판</button>';ctx.bar.firstChild.onclick=()=>res()});
      ctx.bar.innerHTML='';
    }
    // 순위: 동점이면 무작위라 1위 자리를 심판 값으로(두 기기가 같게). 남이 보낸 값은 이긴 판·당긴 횟수가 뒤지지 않는지 검사
    const w0=await ctx.act(null,'rk',()=>{const top=tgRank(S)[0];return S.P.findIndex(p=>p.id===top)},{ok:v=>(v===0||v===1)&&(S.P[1-v].wins-S.P[v].wins||S.P[1-v].pulls-S.P[v].pulls)<=0});
    const order=[S.P[w0].id,S.P[1-w0].id],score={};for(const p of S.P)score[p.id]=p.wins;
    const win=order[0]===me.id,bs=S.hist.map(h=>h.b[oi]).filter(v=>v>0),avg=bs.length?(bs.reduce((a,b)=>a+b,0)/bs.length).toFixed(1):'0';
    ctx.turn(null,`${win?mI.name:nm} 승리`);
    ctx.flash(win?'최종 승리':'최종 패배',win?'good':'bad',`판 ${me.wins} 대 ${op.wins}`);
    await ctx.wait(1600);
    if(!ctx.auto)await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()});
    ctx.bar.innerHTML='';
    ctx.done({order,tie:tgTie(S,order),score,unit:'승',mine:[['이긴 판',me.wins+'판'],['당긴 횟수',me.pulls+'번'],['상대 이긴 판',op.wins+'판']],note:`${jo(nm,'이','가')} 한 번에 건 칩은 평균 ${avg}개였습니다.`,review:tgReview(S,id=>id===me.id?'나':nm)});
  }
});
})();
