(()=>{
// CORE START — 마감 장터 규칙(화면과 상관없음, sim/market.test.js가 이 구간을 읽는다)
// 물건 3종, 물건마다 손님 수가 공개된다. 각자 물건마다 상자 하나씩(안 내도 됨) 몇 칩(1~6)에 낼지 몰래 정한다.
// (한 물건에 싼 상자를 몰아 내면 늘 팔려서 필승법이 됐다 → 물건마다 하나, 2026-12-06)
// 상자마다 원가 1칩을 먼저 낸다. 물건마다 싼 상자부터 손님 수만큼 팔려 값만큼 받는다.
// 같은 값이 남은 손님보다 많으면 그 값끼리 매출을 나눈다(버림). 안 팔린 상자는 원가만 날린다
const MK_ROUNDS=5,MK_START=10,MK_BOX=3,MK_PMAX=6,MK_G=3;
function mkNew(R,players){
  const P=players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,chips:MK_START,sold:0,unsold:0,earn:0,home:null,mood:(R()-.5)*1.6}));
  return{R,n:P.length,round:0,P,cust:[],hist:[]};
}
// 이번 라운드 손님 수(물건마다 인원의 15~100%, 최소 1). 물건마다 차이가 커야 값 눈치가 산다
// 장 분위기(S.tone): 라운드마다 봇들 값이 다 같이 ±1칩 안에서 오르내린다. 봇마다 따로 흔들리면 인원이 많을수록 평균이 굳어
// '지난 판 값 바로 아래'만 노리는 사람이 6~7명에서 공정 몫 2배를 넘었다(12-06)
function mkDeal(S){S.cust=Array.from({length:MK_G},()=>Math.max(1,Math.round(S.n*(.15+.85*S.R()))));S.tone=(S.R()-.5)*2;return S.cust}
// 입력 검사: 물건마다 상자 하나(가진 칩보다 많이는 못 냄), 물건 0~2, 값 1~6 정수
function mkFix(list,chips=MK_BOX){
  const out=[];for(const b of Array.isArray(list)?list:[]){if(out.length>=Math.min(MK_BOX,chips))break;const g=+b.g,p=+b.p;
    if(Number.isInteger(g)&&g>=0&&g<MK_G&&Number.isInteger(p)&&p>=1&&p<=MK_PMAX&&!out.some(x=>x.g===g))out.push({g,p})}
  return out;
}
const mkCl=(v,a,b)=>Math.max(a,Math.min(b,v));
const mkLead=S=>S.P.reduce((a,b)=>b.chips>a.chips?b:a);
// 이번 마감가 어림(공개 정보만): 지난 라운드들의 실제 마감가를 '손님 ÷ 인원' 비율로 옮겨 평균 낸다. 처음엔 손님 수로
const mkRk=c=>[0,1,2].sort((a,b)=>c[b]-c[a]||a-b);
function mkGuess(S,g){
  const r=S.cust[g]/S.n;let s=.4+3.2*r+.6,w=1; // 처음 어림
  for(const h of S.hist)for(let j=0;j<MK_G;j++){const d=Math.abs(h.cust[j]/S.n-r);if(d<.35){const k=1.2-d*3,ok=h.lines[j].filter(x=>x.got>=0);
    s+=k*(ok.length?(h.cut[j]+ok.reduce((a,x)=>a+x.p,0)/ok.length)/2:1);w+=k}} // 마감가와 팔린 값 평균의 중간
  return s/w;
}
// 1등(나 말고 칩이 가장 많은 사람)의 버릇: 지난 두 라운드 같은 순위 물건에 '같은 값' 또는 '손님 수 + 같은 수'로 냈으면 이번 값을 어림
function mkHabit(S,p,g){
  const L=S.P.filter(q=>q!==p).reduce((a,b)=>b.chips>a.chips?b:a);if(L.chips<=p.chips||S.hist.length<2)return 0;
  const rk=mkRk(S.cust).indexOf(g),[h1,h2]=S.hist.slice(-2),v=h=>{const j=mkRk(h.cust)[rk],x=(h.box[L.id]||[]).find(b=>b.g===j);return x?[x.p,x.p-h.cust[j]]:null};
  const a=v(h1),b=v(h2);if(!a||!b)return 0;
  return a[0]===b[0]?a[0]:a[1]===b[1]?mkCl(S.cust[g]+a[1],1,MK_PMAX):0;
}
// 봇 상자(12-07 고침): 남들이 물건마다 상자를 내 온 비율(공개 기록)로 '나까지 들어가면 손님이 남을지' 어림해 물건마다 낼지 정한다
// (성격마다 대담함 MK_F). 값은 어림 마감가 −0.5 ± 성격·기분·흔들림, 신중·겁쟁이는 손님이 남아 보이면 값을 올린다.
// 계산·여우는 1등의 늘 같은 값을 1칩 밑으로 끊고, 의리는 단골 물건을 늘 내고, 여우는 가끔 1등이 판 값 −1, 허세는 크게 흔든다.
// (12-07 전: 남의 상자 수를 안 보고 늘 2~3개를 내서, 4인 판 겁쟁이 셋 상대로 '모두 2칩' 62%·'손님+1칩' 71%가 이겼다)
const MK_OFF={greedy:.3,safe:-.3,calc:-.1,bluff:0,loyal:0,fox:0,coward:-.5};
const MK_F={greedy:3,safe:1.6,calc:2.2,bluff:2.4,loyal:2.3,fox:2.2,coward:1.6}; // 낼 확률 = 대담함 × 손님 ÷ (남의 상자 어림 + 1)
const MK_UP={safe:.45,coward:.45}; // 손님이 남아 보일 때 값 올림
const MK_CUT={calc:.8,fox:.8,greedy:.3,safe:.4,bluff:.15,loyal:.1,coward:.2}; // 1등 버릇을 끊을 확률
const mkRate=(S,q)=>S.hist.length?S.hist.reduce((a,h)=>a+(h.box[q.id]||[]).length,0)/S.hist.length/MK_G:.75; // q가 물건 하나에 상자를 낸 비율(처음엔 0.75)
function mkBot(S,p){
  const R=S.R,t=p.type,c=S.cust,last=S.hist[S.hist.length-1],out=[],home=p.home!=null?p.home:mkRk(c)[0];
  // 3인 판은 남는 손님이 많아 더 대담하게, 5명 이상이면 신중·겁쟁이는 상자 2개까지(가장 싼 둘이 큰 판을 휩쓸었다)
  const oth=S.P.reduce((a,q)=>a+(q===p?0:mkRate(S,q)),0),f=1+((MK_F[t]||1)-1)*Math.pow(Math.max(1,4/S.n),2.5);
  const gs=shuffle([0,1,2],R).filter(g=>(t==='loyal'&&g===home)||R()<Math.min(1,f*c[g]/(oth+1)));
  if(t==='loyal'&&gs.includes(home))gs.splice(gs.indexOf(home),1),gs.unshift(home); // 단골 물건은 늘 낸다
  for(const g of gs.slice(0,Math.min((t==='coward'||t==='safe')&&S.n>4?2:3,p.chips))){
    let pr;const room=Math.max(0,Math.min(2,c[g]-oth-.5))*(MK_UP[t]||0);
    const hb=mkHabit(S,p,g);
    if(hb>=2&&R()<(MK_CUT[t]||.2))pr=hb-1;
    else if(t==='fox'&&last&&R()<.25&&(last.box[mkLead(S).id]||[]).length&&mkLead(S)!==p){const lb=last.box[mkLead(S).id];pr=lb[Math.floor(R()*lb.length)].p-1}
    // 사람이 많을수록 지난 값 기록이 쌓여 덜 흔들린다(8명에서 지난 값만 읽는 사람이 29%로 공정 몫 2.3배였다, 12-06)
    else pr=Math.round(mkGuess(S,g)-.5+.04*(S.n-3)+(S.tone||0)+(MK_OFF[t]||0)+p.mood*.5+room+(R()-.5)*(t==='bluff'?2.5:Math.max(.6,1.8-.24*(S.n-3))));
    out.push({g,p:mkCl(pr|0,t==='coward'||t==='safe'?2:1,MK_PMAX)});
  }
  return out;
}
function mkPlay(S,boxes){
  const res={cust:S.cust.slice(),cut:Array(MK_G).fill(0),box:{},box_n:Array(MK_G).fill(0),lines:Array.from({length:MK_G},()=>[]),gain:{}};
  const all=[];for(const p of S.P){const b=mkFix(boxes[p.id],p.chips);res.box[p.id]=b;p.chips-=b.length;res.gain[p.id]=-b.length||0;for(const x of b){all.push({id:p.id,...x});res.box_n[x.g]++}}
  for(let g=0;g<MK_G;g++){
    const arr=all.filter(x=>x.g===g).sort((a,b)=>a.p-b.p);let slots=S.cust[g];
    for(let i=0;i<arr.length;){
      const pr=arr[i].p,grp=arr.filter(x=>x.p===pr),k=grp.length;i+=k;
      for(const x of grp){
        x.got=k<=slots?pr:slots>0?Math.floor(pr*slots/k):-1;x.sh=k>slots&&slots>0; // got −1 = 안 팔림, sh = 매출 나눔
        if(x.got>=0)res.cut[g]=pr;
      }
      slots=Math.max(0,slots-k);
    }
    res.lines[g]=arr;
  }
  const P=id=>S.P.find(q=>q.id===id);
  for(const x of all)if(x.got>=0){const p=P(x.id);p.chips+=x.got;p.earn+=x.got;p.sold++;res.gain[p.id]+=x.got}
  for(const x of all)if(x.got<0)P(x.id).unsold++;
  for(const p of S.P){const b=res.box[p.id];if(p.home==null&&b.length)p.home=b[0].g;
    // 봇의 기분: 다 팔리면 다음엔 조금 비싸게, 절반 넘게 남으면 싸게
    if(b.length){const ok=all.filter(x=>x.id===p.id&&x.got>=0).length;p.mood=mkCl(p.mood+(ok===b.length?.35:ok*2<b.length?-.5:0),-2,2)}}
  S.hist.push(res);S.round++;return res;
}
const mkRank=S=>shuffle(S.P.slice(),S.R).sort((a,b)=>b.chips-a.chips||b.sold-a.sold).map(p=>p.id);
function mkSim(R,players){const S=mkNew(R,players);while(S.round<MK_ROUNDS){mkDeal(S);const b={};for(const p of S.P)b[p.id]=mkBot(S,p);mkPlay(S,b)}return S}
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const mkTie=(S,o)=>{const c=(a,b)=>b.chips-a.chips||b.sold-a.sold,P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
const EXPORT={mkTie,MK_ROUNDS,MK_START,MK_BOX,MK_PMAX,MK_G,mkNew,mkDeal,mkFix,mkBot,mkPlay,mkRank,mkSim};
// CORE END

const MK_NAME=['양초','찻잎','목도리'],MK_IC=['🕯️','🍵','🧣'];
const MK_SAY={greedy:'비싸게 팔아야 장사지.',safe:'싸게, 확실하게.',calc:'손님 수랑 상자 수를 세 보면…',bluff:'난 전부 제일 비싸게 낼 거야!',loyal:'단골 물건은 늘 내요.',fox:'1등 가게 옆에 자리를 펴야지.',coward:'저, 제일 싸게만 낼게요…'};

LS.register({
  id:'market',title:'마감 장터',cat:'main',players:8,range:[3,8],
  sim(R,players){const S=mkSim(R,players),score={};for(const p of S.P)score[p.id]=p.chips;const o=mkRank(S);return{order:o,tie:mkTie(S,o),score}},
  desc:'상자 값을 몰래 정해요. 싼 상자부터 손님 수만큼 팔려요.',
  goal:"팔릴 값을 맞혀 칩 모으기",core:["물건마다 상자를 몇 칩에 팔지 몰래 정해요(상자마다 원가 1칩).","싼 상자부터 손님 수만큼 팔려요.","비싸면 안 팔리고, 너무 싸면 남는 게 적어요."],
  rules:`<ol><li>모두 칩 ${MK_START}개로 시작해요. ${MK_ROUNDS}라운드 동안 물건 3가지를 팔아요.</li>
<li>라운드마다 물건별 <b>손님 수</b>가 공개돼요.</li>
<li>물건마다 상자를 <b>하나씩</b>(안 내도 돼요) 몇 칩(1~${MK_PMAX})에 팔지 몰래 정해요. 상자 하나에 <b>원가 1칩</b>이 들어요.</li>
<li>물건마다 <b>싼 상자부터 손님 수만큼</b> 팔려요. 팔린 상자는 값만큼 받아요.</li>
<li>같은 값 상자가 남은 손님보다 많으면, 그 값끼리 <b>매출을 똑같이 나눠요</b>(나머지는 버림). 안 팔린 상자는 원가만 날려요.</li>
<li>끝나면 칩이 가장 많은 사람이 1위예요(같으면 상자를 더 많이 판 사람, 그래도 같으면 무작위).</li></ol>`,
  intro:{kick:'GAME 12',slides:[
    {art:`<div class="tcard"><div class="kick">GAME 12</div><div class="tt serif">마감 장터</div><div class="ts">MAIN GAME · 참가자 8인</div><div class="ln2"></div></div>`,line:'열두 번째 게임을 소개하겠습니다.'},
    {art:`<div class="market-demo">${MK_NAME.map((n,i)=>`<div class="market-dg" style="animation-delay:${i*100}ms"><span>${MK_IC[i]}</span><b>${n}</b><i>손님 ${[5,2,3][i]}</i></div>`).join('')}</div>`,
     line:'장이 서면 물건 세 가지와 물건마다 손님 수가 공개됩니다.',memo:`모두 칩 ${MK_START}개로 시작해 ${MK_ROUNDS}라운드를 겨룹니다.`},
    {art:`<div class="market-demo">${[[0,4],[1,2],[2,3]].map(([g,v],i)=>`<div class="market-dg" style="animation-delay:${i*100}ms"><span>📦</span><b>${MK_NAME[g]}</b><i>${v}칩에</i></div>`).join('')}</div>`,
     line:`각자 물건마다 상자를 하나씩, 몇 칩에 팔지 몰래 정합니다.`,memo:`값은 1~${MK_PMAX}칩. 상자 하나에 원가 1칩. 안 내는 물건이 있어도 됩니다.`},
    {art:`<div class="market-line"><div class="market-lh">${MK_IC[0]} 양초 · 손님 3</div><div class="market-lr">${[1,2,2,4,5,6].map((v,i)=>`<span class="${i<3?'market-ok':'market-no'}">${v}</span>`).join('')}</div></div>`,
     line:'물건마다 싼 상자부터 손님 수만큼 팔립니다. 팔린 상자는 값만큼 받습니다.',memo:'비싸게 내면 많이 벌지만, 안 팔릴 수 있습니다.'},
    {art:`<div class="market-line"><div class="market-lh">${MK_IC[1]} 찻잎 · 손님 2</div><div class="market-lr">${[2,3,3,3].map((v,i)=>`<span class="${i<1?'market-ok':'market-sh'}">${v}</span>`).join('')}</div><div class="tlb">3칩 상자 3개가 남은 손님 1명을 나눔 → 1칩씩</div></div>`,
     line:'같은 값 상자가 남은 손님보다 많으면, 그 값끼리 매출을 똑같이 나눕니다.',memo:'안 팔린 상자는 원가만 날립니다.'},
    {art:`<div class="tlw"><div class="castrow">${CAST.map(p=>mono(p)).join('')}</div><div class="kick">PLAYERS 8</div></div>`,line:'그럼, 게임을 시작하겠습니다.',memo:'남들이 어디에, 얼마에 낼지 읽으십시오.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.market-ps{display:flex;gap:4px;justify-content:space-between;margin:2px 0 8px}
.market-pp{flex:1 1 0;min-width:0;text-align:center;font-size:11.5px;color:var(--mu);line-height:1.25;position:relative;padding-top:2px}
.market-pp .mono{margin:0 auto 1px}
.market-pp b{display:block;color:var(--tx);font-size:12.5px}
.market-pp.market-me b{color:var(--gold2)}
.market-pp i{display:block;font-style:normal;font-size:11px;font-weight:900;line-height:13px;min-height:13px;color:var(--grn)}
.market-pp i.market-m{color:var(--red)}
.market-info{display:flex;justify-content:space-between;align-items:baseline;font-size:12px;color:var(--mu);margin:0 2px 4px}
.market-info b{color:var(--gold2);font-size:14px}
.market-g{margin-bottom:7px}
.market-gh{display:flex;align-items:baseline;gap:6px;font-size:12.5px;margin:0 2px 3px}
.market-gh b{font-size:13.5px}.market-gh .market-c{color:var(--gold2);font-weight:800}.market-gh .market-cut{margin-left:auto;color:var(--mu);font-size:11.5px}
.market-row{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:4px}
.market-cell{position:relative;min-height:42px;border:1px solid var(--line);border-radius:9px;background:linear-gradient(180deg,#18181e,#0f0f13);color:var(--gold2);font-size:16px;font-weight:900;padding:2px 0;display:grid;place-items:center;line-height:1.05;width:100%}
.market-cell small{display:block;font-size:11px;font-weight:700;color:var(--mu)}
.market-cell.market-mine{border-color:var(--gold2);background:rgba(236,210,154,.14);box-shadow:0 0 0 1px rgba(236,210,154,.4)}
.market-cell .market-n{position:absolute;top:-6px;right:-3px;font-size:11px;font-weight:900;border-radius:5px;padding:0 4px;line-height:15px;background:var(--gold2);color:#1a140a}
.market-cell.market-ok{border-color:var(--grn)}.market-cell.market-ok small{color:var(--grn)}
.market-cell.market-sh{border-color:var(--gold)}.market-cell.market-sh small{color:var(--gold2)}
.market-cell.market-no{border-color:rgba(224,87,77,.6);opacity:.75}.market-cell.market-no small{color:var(--red)}
.market-cell.market-off{opacity:.35}
.market-demo{display:flex;gap:12px;justify-content:center}
.market-dg{display:grid;justify-items:center;gap:2px;border:1px solid var(--line);border-radius:12px;padding:10px 8px;min-width:76px;background:linear-gradient(180deg,#18181e,#0f0f13);animation:fin .4s backwards}
.market-dg span{font-size:26px}.market-dg b{font-size:15px;color:var(--gold2)}.market-dg i{font-style:normal;font-size:12px;color:var(--mu)}
.market-line{display:grid;gap:8px;justify-items:center}
.market-lh{font-size:14px;font-weight:800;color:var(--gold2)}
.market-lr{display:flex;gap:6px}
.market-lr span{width:38px;height:42px;border:1px solid var(--line);border-radius:9px;display:grid;place-items:center;font-weight:900;font-size:17px;color:var(--gold2)}
.market-lr .market-ok{border-color:var(--grn);background:rgba(91,191,138,.12)}.market-lr .market-no{border-color:var(--red);opacity:.6}.market-lr .market-sh{border-color:var(--gold);background:rgba(201,164,92,.14)}
@media (max-height:740px){.market-cell{min-height:40px}.market-g{margin-bottom:5px}.market-ps{margin-bottom:6px}}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    const S=mkNew(ctx.R,ctx.players),me=S.P.find(p=>p.me),info=id=>ctx.players.find(p=>p.id===id);
    ctx.body.innerHTML=`<div class="market-ps"></div><div class="market-info"></div><div class="market-gs"></div>`;
    ctx.body.appendChild(ctx.talk);
    const ps=ctx.body.querySelector('.market-ps'),inf=ctx.body.querySelector('.market-info'),gs=ctx.body.querySelector('.market-gs');
    const drawPs=gain=>{ps.innerHTML=S.P.map(p=>{const g=gain&&gain[p.id];
      return`<div class="market-pp${p.me?' market-me':''}">${mono(info(p.id),1)}<b>${p.chips}</b><i class="${g<0?'market-m':''}">${g?(g>0?'+'+g:'−'+(-g)):''}</i></div>`}).join('')};
    // mine: 내 상자 {g*10+p: 개수}, res: 결과(있으면 칸마다 팔림/안 팔림), pick: 고르는 중
    const drawG=(mine,res,pick)=>{gs.innerHTML=MK_NAME.map((n,g)=>{
      const head=`<div class="market-gh"><span>${MK_IC[g]}</span><b>${n}</b><span>손님 <span class="market-c">${S.cust[g]}</span></span>${res?`<span class="market-cut">${res.cut[g]?`마감가 ${res.cut[g]}칩`:'하나도 안 팔림'}</span>`:''}</div>`;
      const cells=Array.from({length:MK_PMAX},(_,i)=>{const pr=i+1,k=g*10+pr,m=mine[k]||0;let cls='market-cell'+(m?' market-mine':''),sub='';
        if(res){const ln=res.lines[g].filter(x=>x.p===pr);if(ln.length){const x=ln[0];cls+=x.got<0?' market-no':x.sh?' market-sh':' market-ok';sub=`<small>${ln.length}개${x.got<0?'':x.sh?' 나눔':' 팔림'}</small>`}else cls+=' market-off'}
        const inner=`${pr}${sub}`;
        return pick?`<button class="${cls}" data-m="${k}" aria-label="${n} ${pr}칩에 상자">${inner}</button>`:`<div class="${cls}">${inner}</div>`}).join('');
      return`<div class="market-g">${head}<div class="market-row">${cells}</div></div>`}).join('')};
    // 상자 목록은 수 배열(물건×10+값)로 주고받는다(온라인 값은 객체 불가). 남이 보낸 목록은 mkFix가 하나도 안 버려야 맞음
    const dec=a=>a.map(k=>({g:Math.floor(k/10),p:k%10})),enc=b=>b.map(x=>x.g*10+x.p);
    const bok=p=>v=>Array.isArray(v)&&v.every(Number.isInteger)&&mkFix(dec(v),p.chips).length===v.length;
    const call=id=>{const n=info(id).name;return n==='나'?'당신':n}; // 딜러가 부르는 이름(닉네임 그대로)
    const line=async(id,t)=>{ctx.say(id,t);await ctx.wait(900+t.length*40)}; // 읽을 틈: 0.9초 + 글자당 0.04초
    const fromBoxes=b=>{const m={};for(const x of b)m[x.g*10+x.p]=(m[x.g*10+x.p]||0)+1;return m};
    drawPs();
    ctx.card({kick:'GAME 12',big:'마감 장터',sm:`${MK_ROUNDS}라운드 · 칩 ${MK_START}개로 시작`});
    await ctx.wait(1900);
    while(S.round<MK_ROUNDS){
      // 손님 수·장 분위기(무작위)는 심판 값으로 — 온라인 기기마다 같게 [손님 3, 분위기]
      const k=S.round+1,dl=await ctx.act(null,'d'+S.round,()=>[...mkDeal(S),S.tone],
        {ok:v=>Array.isArray(v)&&v.length===MK_G+1&&v.slice(0,MK_G).every(x=>Number.isInteger(x)&&x>=1&&x<=S.n)&&Math.abs(v[MK_G])<=1});
      S.cust=dl.slice(0,MK_G);S.tone=dl[MK_G];
      ctx.pill(`${k}/${MK_ROUNDS} 라운드`);drawPs();drawG({});ctx.picked(null);
      inf.innerHTML=`<span>손님 수를 보고 값을 정하세요</span>`;
      await line(null,`${k}라운드 장이 섰습니다. 손님: ${MK_NAME.map((n,g)=>n+' '+S.cust[g]).join(', ')}.`);
      const t=S.P.filter(p=>!p.me&&p.type!=='human'),tk=t[Math.floor(TK(1,k)()*t.length)];// 사람 자리(온라인)는 봇 대사 없음
      if(tk&&(k===1||TK(2,k)()<.5))await line(tk.id,MK_SAY[tk.type]);
      const max=Math.min(MK_BOX,me.chips),bk='b'+S.round;
      // 몰래 값 정하기: 내 것부터(ctx.act secret), 남은 상인은 모두 낸 뒤 한꺼번에 공개
      const mine=dec(await ctx.act(me.id,bk,ctx.auto?async()=>{await ctx.wait(100);return enc(mkBot(S,me))}:()=>ctx.input(res=>{
        const m={};const cnt=()=>Object.keys(m).length;
        const redraw=()=>{drawG(m,null,true);inf.innerHTML=`<span>물건마다 값 하나를 누르세요</span><span>상자 <b>${cnt()}</b>/${max} · 원가 ${ctx.ico('chip',null,'칩')} ${cnt()}</span>`};
        // 물건마다 상자 하나: 같은 물건의 다른 값을 누르면 옮기고, 같은 칸을 다시 누르면 뺀다
        gs.onclick=e=>{const b=e.target.closest('button[data-m]');if(!b)return;const key=+b.dataset.m,g=Math.floor(key/10);
          if(m[key])delete m[key];else{for(const x in m)if(Math.floor(x/10)===g)delete m[x];if(cnt()<max)m[key]=1}redraw()};
        ctx.hint('값을 고르세요. 물건마다 값 하나씩, 다시 누르면 빼요. 안 내는 물건이 있어도 돼요.');
        ctx.bar.innerHTML='<button class="btn ghost">다시</button><button class="btn">이대로 내기</button>';
        ctx.bar.children[0].onclick=()=>{for(const key in m)delete m[key];redraw()};
        ctx.bar.children[1].onclick=()=>res(Object.keys(m).map(Number));
        redraw();
      }),{secret:true,ok:bok(me)}));
      gs.onclick=null;ctx.hint('');ctx.bar.innerHTML='';
      drawG(fromBoxes(mkFix(mine,me.chips)));inf.innerHTML=`<span>다른 상인들이 값을 정하는 중…</span>`;
      // 내가 낸 뒤 남은 상인이 한 명씩 ✓ → 모두 고르면 공개(온라인 남의 사람 자리는 그 사람 값을 기다림. 봇 값은 방장 기기만 계산).
      //  생각 시간 무작위는 f를 부를 때 먼저 뽑아 혼자 할 때 예전처럼 생각 시간 모두 → 봇 값 모두 순서로 ctx.R을 씀
      const b={me:mine};ctx.picked('me');
      let ch=Promise.resolve();
      await Promise.all(S.P.filter(p=>!p.me).map(p=>ctx.act(p.id,bk,()=>{const ms=600+ctx.R()*400;return ch=ch.then(()=>ctx.think(p.id,ms)).then(()=>enc(mkBot(S,p)))},{secret:true,ok:bok(p)})
        .then(v=>{b[p.id]=dec(v);ctx.picked(p.id)})));
      const r=mkPlay(S,b);
      drawPs(r.gain);drawG(fromBoxes(r.box.me),r);ctx.turn(null,'값 공개');
      {const n=r.box.me.length,ok=r.lines.flat().filter(x=>x.id==='me'&&x.got>=0).length;
        if(n&&ok===n)ctx.flash('완판','good',`상자 ${n}개 모두 팔림`);else if(n&&!ok)ctx.flash('하나도 안 팔림','bad',`원가 ${n}칩 손해`)}
      const myGain=r.gain.me,myBox=r.box.me.length;
      inf.innerHTML=`<span>내 상자 ${myBox}개 · ${myBox?`팔림 ${r.lines.flat().filter(x=>x.id==='me'&&x.got>=0).length}개`:'쉼'}</span><span>이번 ${ctx.ico('chip',null,'칩')} <b>${myGain>0?'+'+myGain:myGain}</b></span>`;
      await line(null,'마감가: '+MK_NAME.map((n,g)=>`${n} ${r.cut[g]?r.cut[g]+'칩':'안 팔림'}`).join(' · '));
      const top=S.P.reduce((a,p)=>r.gain[p.id]>r.gain[a.id]?p:a);
      if(r.gain[top.id]>0)await line(null,`이번에 가장 많이 번 사람은 ${call(top.id)}, ${fmt(r.gain[top.id])}칩입니다.`);
      if(ctx.auto)await ctx.wait(100);
      else await ctx.input(res=>{ctx.bar.innerHTML=`<button class="btn">${S.round<MK_ROUNDS?'다음 라운드':'결과 보기'}</button>`;ctx.bar.firstChild.onclick=()=>res()});
      ctx.bar.innerHTML='';
    }
    // 끝 순위(동점은 무작위)는 심판 값으로 — 온라인 기기마다 같게. 남이 보낸 순서는 칩·팔린 상자 순서가 맞는지 검사
    const o0=mkRank(S),cmp=(a,b)=>b.chips-a.chips||b.sold-a.sold,ix=await ctx.act(null,'rk',()=>o0.map(id=>S.P.findIndex(p=>p.id===id)),
      {ok:v=>Array.isArray(v)&&v.length===S.n&&new Set(v).size===v.length&&v.every((i,j)=>Number.isInteger(i)&&i>=0&&i<S.n&&(!j||cmp(S.P[v[j-1]],S.P[i])<=0))});
    const score={};for(const p of S.P)score[p.id]=p.chips;
    // 판 기록: 라운드마다 손님 수·마감가, 각자 몰래 낸 상자(물건 첫 글자+값, x = 안 팔림)
    const RN=id=>id==='me'?'나':info(id).name,wrap=(h,a)=>a.reduce((o,x)=>{const l=o[o.length-1];if((l+' '+x).length>60)o.push('   '+x);else o[o.length-1]=l+' '+x;return o},[h]);
    const review=['상자: 물건 첫 글자+값, x = 안 팔림, 쉼 = 안 냄',...S.hist.flatMap((r,i)=>[`${i+1}R 손님 ${MK_NAME.map((n,g)=>n+' '+r.cust[g]).join(' ')} · 마감가 ${r.cut.map(c=>c||'−').join('/')}`,
      ...wrap('  ',S.P.map(p=>`${RN(p.id)} ${r.box[p.id].map(x=>MK_NAME[x.g][0]+x.p+(r.lines[x.g].some(y=>y.id===p.id&&y.p===x.p&&y.got>=0)?'':'x')).join(' ')||'쉼'} ·`)).map((l,j,a)=>j===a.length-1?l.replace(/ ·$/,''):l)])];
    ctx.done({order:ix.map(i=>S.P[i].id),tie:mkTie(S,ix.map(i=>S.P[i].id)),score,unit:'칩',review,mine:[['칩',me.chips],['팔린 상자',me.sold+'개'],['안 팔림',me.unsold+'개'],['매출',me.earn]]});
  }
});
})();
