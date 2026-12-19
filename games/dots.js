(()=>{
// CORE START — 땅 넓히기 규칙(화면과 상관없음, sim/dots.test.js가 이 구간을 읽는다)
// 전통 놀이 점과 선(dots and boxes)을 여러 명이: 차례대로 이웃한 두 점 사이에 선 하나. 네 변을 닫은 사람이 그 칸을 갖고 한 번 더 긋는다.
const DT_SIZE={2:[4,4],3:[5,4],4:[5,5],5:[6,5],6:[6,6]}; // 인원별 칸 수 [가로, 세로]
function dtNew(R,players){
  const n=players.length,[W,H]=DT_SIZE[n]||[5,5],HN=(H+1)*W,L=HN+H*(W+1);
  const hl=(r,c)=>r*W+c,vl=(r,c)=>HN+r*(W+1)+c,box=[],lb=[...Array(L)].map(()=>[]);
  for(let r=0;r<H;r++)for(let c=0;c<W;c++){const b=box.length,s=[hl(r,c),hl(r+1,c),vl(r,c),vl(r,c+1)];box.push(s);s.forEach(l=>lb[l].push(b))}
  return{R,n,W,H,HN,L,box,lb,line:Array(L).fill(-1),own:Array(W*H).fill(-1),turn:Math.floor(R()*n),moves:0,
    P:players.map(p=>({id:p.id,type:p.type||'calc',me:!!p.me,boxes:0,rd:players.length===2&&R()<(DT_RD[p.type]??DT_RD.calc)}))}; // 다인원은 읽기를 안 써서 난수도 안 뽑는다
}
const dtSides=(S,b)=>S.box[b].reduce((a,l)=>a+(S.line[l]>=0),0);
const dtFree=S=>S.line.map((x,l)=>l).filter(l=>S.line[l]<0);
const dtOver=S=>S.moves>=S.L;
// 선을 긋는다. 닫힌 칸 목록을 돌려주고, 하나도 없으면 차례가 넘어간다
function dtMove(S,l){
  if(!(l>=0&&l<S.L)||S.line[l]>=0)return null;
  const i=S.turn;S.line[l]=i;S.moves++;
  const got=S.lb[l].filter(b=>dtSides(S,b)===4);
  for(const b of got){S.own[b]=i;S.P[i].boxes++}
  if(!got.length)S.turn=(S.turn+1)%S.n;
  return got;
}
const dtTakes=S=>dtFree(S).filter(l=>S.lb[l].some(b=>dtSides(S,b)===3));      // 칸을 닫는 선
const dtSafe=S=>dtFree(S).filter(l=>S.lb[l].every(b=>dtSides(S,b)<2));         // 세 번째 변을 만들지 않는 선
// l을 그은 뒤 다음 사람이 연달아 가져갈 칸 수(사슬 길이)
function dtGift(S,l){
  const line=S.line.slice(),side=b=>S.box[b].reduce((a,x)=>a+(line[x]>=0),0);
  line[l]=0;let k=0,go=true;
  while(go){go=false;for(let b=0;b<S.box.length;b++)if(side(b)===3){const x=S.box[b].find(y=>line[y]<0);line[x]=0;k+=S.lb[x].filter(c=>side(c)===4).length;go=true}}
  return k;
}
// 성격별 실력: 칸 줍기를 놓칠 확률 · 안전한 선을 못 볼 확률 · 사슬을 셀 줄 아는지
const DT_SK={calc:[0,0,1],fox:[0,.05,1],safe:[0,0,1],greedy:[0,.05,0],loyal:[0,.05,0],bluff:[.05,.2,0],coward:[.15,0,1]};
// 일대일 막판(안전한 선이 없을 때) 사슬을 끝까지 세는 판의 비율. 판마다 성격별 확률로 정한다(레오가 가장 자주, 조커가 가장 드물게).
// 12-06엔 레오·루나·노아·코코만 늘 세고 맥스·케이·조커는 전혀 안 세서, 막판을 읽는 사람이 그 셋을 8할 넘게 이겼다(2026-12-07)
const DT_RD={calc:.8,fox:.75,safe:.72,coward:.68,greedy:.65,loyal:.63,bluff:.6};
// 후보 선마다 끝까지 몇 번 둬 보고(모두 성격대로, 읽기 없이) 내 칸 − 상대 최고 칸 합이 가장 큰 선
function dtRead(S,cand,K){
  const me=S.turn;let best=cand[0],bv=-1e9;
  for(const l of cand){let s=0;
    for(let k=0;k<K;k++){const T={...S,line:S.line.slice(),own:S.own.slice(),P:S.P.map(p=>({...p})),R:rng(S.moves*131+k)};dtMove(T,l);
      while(!dtOver(T))dtMove(T,dtBot(T,T.P[T.turn].type,true));
      s+=T.P[me].boxes-Math.max(...T.P.filter((p,i)=>i!==me).map(p=>p.boxes))}
    if(s>bv){bv=s;best=l}}
  return best;
}
// plain=true면 읽기 없이(굴려 보기 안에서 쓴다)
function dtBot(S,type,plain){
  const R=S.R,[miss,blind,ch]=DT_SK[type]||DT_SK.calc,chain=ch||S.n===2,pick=a=>a[Math.floor(R()*a.length)]; // 일대일에선 모두 짧은 사슬부터 내준다(아니면 사슬 셈만 해도 8할 넘게 이겼다)
  const take=dtTakes(S),safe=dtSafe(S);
  if(!plain&&S.n===2&&!safe.length&&S.P[S.turn].rd){const g=dtFree(S).map(l=>[l,dtGift(S,l)]).sort((a,b)=>a[1]-b[1]);
    const cand=[...new Set([...take.slice(0,2),...g.slice(0,4).map(x=>x[0])])];if(cand.length>1)return dtRead(S,cand,4)}
  if(take.length&&R()>=miss)return pick(take);
  if(safe.length&&R()>=blind)return pick(safe);
  const free=dtFree(S);
  if(!chain)return pick(free);
  const g=free.map(l=>[l,dtGift(S,l)]),m=Math.min(...g.map(x=>x[1]));
  return pick(g.filter(x=>x[1]===m).map(x=>x[0])); // 가장 짧은 사슬을 내준다
}
const dtRank=S=>shuffle(S.P.slice(),S.R).sort((a,b)=>b.boxes-a.boxes).map(p=>p.id);
// 끝 순위에서 무작위로 가른 동점 묶음(1등·꼴찌 자리만) — 돌림판용(12-19). c = 순위 기준 비교(0이면 모든 기준이 같음)
const dtTie=(S,o)=>{const c=(a,b)=>b.boxes-a.boxes,P=id=>S.P.find(p=>p.id===id),g=x=>o.filter(y=>!c(P(x),P(y))),a=g(o[0]),b=g(o[o.length-1]);return[a,...(b[0]===a[0]?[]:[b])].filter(x=>x.length>1).map(ids=>({ids}))};
const EXPORT={dtTie,DT_SIZE,dtNew,dtMove,dtFree,dtOver,dtTakes,dtSafe,dtGift,dtBot,dtRank,dtSides};
// CORE END

const TAKEL={greedy:'전부 내 땅이다!',safe:'차곡차곡 모읍니다.',calc:'사슬 계산 끝.',bluff:'봐, 다 계획대로야.',loyal:'고마워요, 잘 쓸게요.',fox:'남이 깔아 준 길이네.',coward:'제, 제 땅이에요?'};
const DBOX=(sides,inner='')=>`<div class="dots-dbox">${sides.map(x=>`<span class="dots-s ${x}"></span>`).join('')}${['left:0;top:0','right:0;top:0','left:0;bottom:0','right:0;bottom:0'].map(st=>`<i class="dots-c" style="${st}"></i>`).join('')}${inner}</div>`;
const GIVEL={greedy:'으, 내주기 싫은데.',safe:'조심조심… 여기요.',calc:'계산대로입니다.',bluff:'일부러 준 거야.',loyal:'어쩔 수 없네요.',fox:'이건 미끼야.',coward:'죄송해요, 이것밖에…'};

LS.register({
  id:'dots',title:'땅 넓히기',cat:'main',players:4,range:[2,6],
  sim(R,players){const S=dtNew(R,players);while(!dtOver(S))dtMove(S,dtBot(S,S.P[S.turn].type));
    const o=dtRank(S);return{order:o,tie:dtTie(S,o),score:Object.fromEntries(S.P.map(p=>[p.id,p.boxes]))}},
  desc:'점과 선을 이어 칸을 닫으면 내 땅. 닫으면 한 번 더 그어요.',
  goal:"칸을 가장 많이 차지하기",core:["차례대로 이웃한 두 점 사이에 선을 하나 그어요.","칸의 네 번째 변을 그은 사람이 그 칸을 갖고 한 번 더 그어요.","이어진 칸은 한 사람이 줄줄이 닫을 수 있어요."],
  rules:`<ol><li>전통 놀이 <b>점과 선</b>이에요. 차례대로 이웃한 두 점 사이에 선을 하나 그어요.</li>
<li>칸의 <b>네 변</b>을 마지막으로 닫은 사람이 그 칸을 가져요.</li>
<li>칸을 닫으면 <b>한 번 더</b> 그어요. 못 닫으면 다음 사람 차례예요.</li>
<li>칸을 닫아 한 번 더 그은 선이 또 칸을 닫으면 계속 그어요. 이어진 칸은 한 사람이 줄줄이 닫을 수 있어요.</li>
<li>선이 다 그어지면 끝. 칸을 가장 많이 가진 사람이 1위예요.</li></ol>`,
  intro:{kick:'GAME 09',slides:[
    {art:`<div class="tcard"><div class="kick">GAME 09</div><div class="tt serif">땅 넓히기</div><div class="ts">MAIN GAME · 참가자 4인</div><div class="ln2"></div></div>`,line:'아홉 번째 게임을 소개하겠습니다.'},
    {art:`<div class="dots-mini">${'<i></i>'.repeat(16)}</div>`,
     line:'판에는 점이 줄지어 찍혀 있습니다. 차례대로 이웃한 두 점 사이에 선을 하나씩 긋습니다.',memo:'전통 놀이 점과 선, 그대로입니다.'},
    {art:`<div class="dots-demo">${DBOX(['t','l','r','b dots-new'],`<b>${mono(BOTS.find(b=>b.id==='gold'))}</b>`)}</div>`,
     line:'네 번째 변을 그어 칸을 닫은 사람이 그 땅을 가집니다.',memo:'칸을 닫으면 한 번 더 그을 수 있습니다.'},
    {art:`<div class="dots-demo dots-row">${[0,1,2].map(k=>DBOX(k?['t','b']:['t','b','l dots-bad'],`<b style="animation-delay:${1100+k*350}ms">${mono(BOTS.find(b=>b.id==='fox'))}</b>`)).join('')}</div>`,
     line:'칸을 닫으면 한 번 더 긋습니다. 칸이 이어져 있으면 한 사람이 줄줄이 닫을 수 있습니다.'},
    {art:`<div class="tlw"><div class="tl"><span>선 끝</span>›<span>칸 세기</span></div><div class="tlb">칸이 가장 많은 사람이 1위</div></div>`,
     line:'선이 모두 그어지면 끝납니다. 칸을 가장 많이 가진 사람이 1위입니다.',memo:'판 크기는 참가 인원에 맞춰 달라집니다.'},
    {art:`<div class="tlw"><div class="castrow">${CAST.map(p=>mono(p)).join('')}</div><div class="kick">PLAYERS 4</div></div>`,line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.dots-mini{display:grid;grid-template-columns:repeat(4,10px);gap:34px}
.dots-mini i{width:10px;height:10px;border-radius:50%;background:var(--gold2);box-shadow:0 0 8px rgba(236,210,154,.5);animation:fin .4s backwards}
.dots-demo{display:flex;justify-content:center}
.dots-row{gap:0}
.dots-dbox{position:relative;width:86px;height:86px;display:grid;place-items:center}
.dots-c{position:absolute;width:10px;height:10px;margin:-5px;border-radius:50%;background:var(--gold2)}
.dots-row .dots-dbox{width:70px;height:70px}
.dots-s{position:absolute;background:var(--gold);border-radius:3px}
.dots-s.t,.dots-s.b{left:6px;right:6px;height:5px}.dots-s.t{top:-2px}.dots-s.b{bottom:-3px}
.dots-s.l,.dots-s.r{top:6px;bottom:6px;width:5px}.dots-s.l{left:-2px}.dots-s.r{right:-3px}
.dots-new{background:var(--grn);animation:fin .6s .5s backwards}
.dots-bad{background:var(--red);animation:fin .6s .5s backwards}
.dots-dbox b{animation:fin .5s 1s backwards}.dots-dbox b .mono{width:40px;height:40px;font-size:16px}.dots-row .dots-dbox b .mono{width:34px;height:34px;font-size:14px}
.dots-sc{display:grid;gap:5px;margin-bottom:6px}
.dots-p{border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:4px 2px;background:rgba(255,255,255,.02);min-width:0;display:grid;grid-template-columns:auto auto;align-items:center;justify-content:center;gap:0 5px}
.dots-p .nm{grid-column:1/3;text-align:center;font-size:11px;font-weight:700;color:var(--mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.dots-p b{font-size:16px;color:var(--gold2)}
.dots-p.dots-on{border-color:var(--c);box-shadow:0 0 0 1.5px var(--c),0 0 14px -4px var(--c)}
.dots-bd{position:relative;margin:4px auto 8px;border-radius:14px;transition:box-shadow .3s}
.dots-bd.dots-my{box-shadow:0 0 0 1px var(--line),0 0 26px -6px rgba(201,164,92,.55)}
.dots-dot{position:absolute;width:8px;height:8px;margin:-4px 0 0 -4px;border-radius:50%;background:var(--gold2);pointer-events:none;z-index:2}
.dots-l{position:absolute;padding:0;border:0;background:transparent;clip-path:polygon(50% 0,100% 50%,50% 100%,0 50%);z-index:1}
.dots-l::before{content:"";position:absolute;left:50%;top:50%;border-radius:3px;background:rgba(255,255,255,.07);transform:translate(-50%,-50%)}
.dots-l.dots-h::before{width:calc(100% - 12px);height:4px}.dots-l.dots-v::before{height:calc(100% - 12px);width:4px}
@media (hover:hover){.dots-l:not(:disabled):hover::before{background:rgba(236,210,154,.35)}}
.dots-l:disabled{cursor:default}
.dots-l.dots-set::before{background:var(--c);height:5px}.dots-l.dots-v.dots-set::before{width:5px;height:calc(100% - 12px)}
.dots-l.dots-last::before{box-shadow:0 0 8px var(--c)}
.dots-bx{position:absolute;display:grid;place-items:center;pointer-events:none;border-radius:4px;background:color-mix(in srgb,var(--c) 22%,transparent);animation:fin .3s}
.dots-bx .mono{width:22px;height:22px;font-size:11px;border-width:1px}`,
  async play(ctx){
    const S=dtNew(ctx.R,ctx.players),n=S.n,me=S.P.findIndex(p=>p.me),M=S.P[me];
    const info=i=>ctx.players.find(p=>p.id===S.P[i].id),nm=i=>info(i).name;
    const call=i=>{const x=nm(i);return x==='나'?'당신':x}; // 딜러가 부르는 이름(닉네임이 있으면 닉네임)
    const ga=i=>jo(call(i),'이','가');
    const line=async(id,t)=>{ctx.say(id,t);await ctx.wait(900+t.length*40)}; // 줄 간격 0.9초 + 글자당 0.04초
    ctx.body.innerHTML=`<div class="dots-sc" style="grid-template-columns:repeat(${n},minmax(0,1fr))"></div><div class="dots-bd"></div>`;
    ctx.body.appendChild(ctx.talk);
    const sc=ctx.body.querySelector('.dots-sc'),bd=ctx.body.querySelector('.dots-bd');
    // 점 간격: 폭에 맞추되 40~52px(선 누르는 마름모 영역 = 간격 크기)
    const G=Math.max(40,Math.min(52,Math.floor((ctx.body.clientWidth||300)/(S.W+1))));
    bd.style.width=(S.W+1)*G+'px';bd.style.height=(S.H+1)*G+'px';
    const X=c=>G/2+c*G,Y=r=>G/2+r*G;
    let html='';
    for(let r=0;r<S.H;r++)for(let c=0;c<S.W;c++)html+=`<div class="dots-bx" data-b="${r*S.W+c}" style="left:${X(c)+3}px;top:${Y(r)+3}px;width:${G-6}px;height:${G-6}px" hidden></div>`;
    for(let l=0;l<S.L;l++){const h=l<S.HN,r=h?Math.floor(l/S.W):Math.floor((l-S.HN)/(S.W+1)),c=h?l%S.W:(l-S.HN)%(S.W+1);
      const cx=h?X(c)+G/2:X(c),cy=h?Y(r):Y(r)+G/2;
      html+=`<button class="dots-l ${h?'dots-h':'dots-v'}" data-l="${l}" style="left:${cx-G/2}px;top:${cy-G/2}px;width:${G}px;height:${G}px" aria-label="${h?'가로':'세로'} 선 ${r+1}-${c+1}" disabled></button>`}
    for(let r=0;r<=S.H;r++)for(let c=0;c<=S.W;c++)html+=`<i class="dots-dot" style="left:${X(c)}px;top:${Y(r)}px"></i>`;
    bd.innerHTML=html;
    const Ls=[...bd.querySelectorAll('.dots-l')],Bs=[...bd.querySelectorAll('.dots-bx')];
    let last=-1,mine=false;
    const drawSc=()=>{sc.innerHTML=S.P.map((p,i)=>{const q=info(i);return`<div class="dots-p${S.turn===i&&!dtOver(S)?' dots-on':''}" style="--c:${q.c}">${mono(q,1)}<b>${p.boxes}</b><span class="nm">${esc(q.name)}</span></div>`}).join('')};
    const paint=(l,got)=>{const b=Ls[l],q=info(S.line[l]);b.classList.add('dots-set');b.style.setProperty('--c',q.c);b.disabled=true;
      if(last>=0)Ls[last].classList.remove('dots-last');b.classList.add('dots-last');last=l;
      for(const x of got){const e=Bs[x],o=info(S.own[x]);e.hidden=false;e.style.setProperty('--c',o.c);e.innerHTML=mono(o,1)}};
    const open=on=>{mine=on;bd.classList.toggle('dots-my',on);for(let l=0;l<S.L;l++)Ls[l].disabled=!on||S.line[l]>=0};
    drawSc();
    ctx.card({kick:'GAME 09',big:'땅 넓히기',sm:`점과 선 · ${S.W}×${S.H} 칸 · 참가자 ${n}명`});
    await ctx.wait(1900);
    await line(null,`${S.W*S.H}칸의 땅입니다. ${ga(S.turn)} 먼저 긋습니다.`);
    let prev=-1,streak=0,told=false;const runs=[]; // 판 기록용: 2칸 넘게 이어 가져간 순간
    while(!dtOver(S)){
      const i=S.turn,p=S.P[i];ctx.pill(`${S.W*S.H-S.own.filter(x=>x>=0).length}칸 남음`);drawSc();
      if(i!==prev){if(streak>=2&&prev>=0)runs.push([S.moves,prev,streak]);streak=0;prev=i}
      // 그을 선은 ctx.act로: 온라인이면 그 차례 기기만 정하고(봇·심판은 방장), 남이 보낸 선은 빈 선인지 검사. 남의 사람 자리 f는 시간이 지나 봇이 맡을 때만 불림
      const l=await ctx.act(p.id,'m'+S.moves,i===me&&!ctx.auto?async()=>{
        if(!told){told=true;ctx.say(null,`${call(me)} 차례입니다. 두 점 사이를 눌러 선을 그으십시오.`)}
        ctx.hint('선을 하나 누르세요. 칸을 닫으면 한 번 더 그어요.');
        const v=await ctx.input(res=>{open(true);bd.onclick=e=>{const t=e.target.closest('.dots-l');if(t&&mine&&!t.disabled){open(false);bd.onclick=null;res(+t.dataset.l)}}});
        ctx.hint('');return v;
      }:async()=>{if(i===me)await ctx.wait(120);else await ctx.think(p.id,streak?350:undefined);return dtBot(S,p.type)}, // 관전이면 내 자리 봇도 제 성격대로(12-18 점검 17번) · 봇 생각 0.7~2초, 이어 줍기는 빠르게
      {ok:v=>Number.isInteger(v)&&v>=0&&v<S.L&&S.line[v]<0});
      const safeBefore=dtSafe(S).length,takeBefore=dtTakes(S).length,got=dtMove(S,l);
      paint(l,got);drawSc();
      const bot=i!==me&&p.type!=='human'; // 사람 자리(온라인)는 봇 대사 없음
      if(got.length){streak+=got.length;if(bot&&streak>=3&&Math.random()<.5&&!dtTakes(S).length)await line(p.id,TAKEL[p.type]||'좋아.')}
      else{if(streak>=3)ctx.flash(`${streak}칸 획득`,i===me?'good':'',call(i));
        if(streak>=2)await line(null,`${ga(i)} ${streak}칸을 가져갔습니다.`);
        if(bot&&!safeBefore&&!takeBefore&&dtTakes(S).length&&Math.random()<.4)await line(p.id,GIVEL[p.type]||'…');}
    }
    drawSc();if(streak>=2)runs.push([S.moves,prev,streak]);
    // 끝 순위(같은 칸 수는 무작위)는 심판 값으로 — 온라인 기기마다 같게. 남이 보낸 순서는 자리 번호 순열이고 칸 수가 줄어드는지 검사
    const ix=await ctx.act(null,'rk',()=>dtRank(S).map(id=>S.P.findIndex(p=>p.id===id)),
      {ok:v=>Array.isArray(v)&&v.length===n&&new Set(v).size===n&&v.every((x,j)=>Number.isInteger(x)&&x>=0&&x<n&&(!j||S.P[v[j-1]].boxes>=S.P[x].boxes))});
    const order=ix.map(x=>S.P[x].id),top=S.P[ix[0]];
    await line(null,`모든 선이 그어졌습니다. 가장 넓은 땅은 ${top.boxes}칸, ${call(S.P.indexOf(top))}의 땅입니다.`);
    if(ctx.auto)await ctx.wait(1200);
    else await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()});
    ctx.bar.innerHTML='';
    // 판 기록: 끝난 땅 지도(칸마다 주인 이름 첫 글자, 나는 '나')·칸 수·2칸 이상 이어 가져간 순간(앞의 숫자 = 그때까지 그은 선 수)
    const RN=i=>S.P[i].me?'나':nm(i),wrap=(h,a)=>a.reduce((o,x)=>{const l=o[o.length-1];if((l+' '+x).length>60)o.push('   '+x);else o[o.length-1]=l+' '+x;return o},[h]);
    const review=[...wrap('칸 수:',S.P.map((p,i)=>`${RN(i)} ${p.boxes}`)),...Array.from({length:S.H},(_,r)=>'  '+S.own.slice(r*S.W,r*S.W+S.W).map(o=>o<0?'·':RN(o)[0]).join(' ')),
      ...runs.slice(0,12).map(([m,i,k])=>`${m}번째 선쯤 ${RN(i)} ${k}칸 이어 가져감`)];
    ctx.done({order,tie:dtTie(S,order),score:Object.fromEntries(S.P.map(p=>[p.id,p.boxes])),unit:'칸',review,
      mine:[['내 땅',M.boxes+'칸'],['전체',S.W*S.H+'칸'],['순위',order.indexOf('me')+1+'위']]});
  }
});
})();
