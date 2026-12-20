(()=>{
// CORE START — 우물고누 규칙. sim/umul.test.js가 이 구간을 읽는다
const UM_GAMES=3,UM_NEED=2,UM_REP=3; // 3판 2선승. 같은 판을 세 번째로 만드는 수는 금지
// 점 5개: 0 왼쪽 위, 1 오른쪽 위, 2 가운데, 3 왼쪽 아래, 4 오른쪽 아래. 3과 4 사이는 우물이라 길이 없다
const UM_ADJ=[[1,3,2],[0,4,2],[0,1,3,4],[0,2],[1,2]];
const UM_WELL=[3,4]; // 우물 옆 점
// 판 b: 0 빈 점, 1 왼쪽 사람(0·3에서 시작), 2 오른쪽 사람(1·4에서 시작). first=이 판을 먼저 두는 쪽, h=나온 판(말 자리+차례) 수
const umKey=(b,t)=>b.join('')+t;
function umNew(first=1){const b=[1,2,0,1,2];return{b,turn:first,first,ply:0,h:{[umKey(b,first)]:1}}}
// 수 {f,t}: 내 말 하나를 하나뿐인 빈 점으로. 판의 첫 수는 우물 옆 말을 못 옮긴다(바로 가두는 수 금지).
// 12-06 반복 금지: 같은 판을 세 번째로 만드는 수는 못 둔다(장기처럼). 그래서 서로 피하기만 하는 무한 무승부가 없다
function umMoves(S){const t=S.b.indexOf(0),ms=[];
  for(const f of UM_ADJ[t])if(S.b[f]===S.turn&&!(S.ply===0&&UM_WELL.includes(f))){
    const b=S.b.slice();b[t]=b[f];b[f]=0;if((S.h[umKey(b,3-S.turn)]||0)<UM_REP-1)ms.push({f,t})}
  return ms}
function umNext(S,m){const b=S.b.slice();b[m.t]=b[m.f];b[m.f]=0;const turn=3-S.turn,k=umKey(b,turn),h={...S.h};h[k]=(h[k]||0)+1;
  return{b,turn,first:S.first,ply:S.ply+1,h}}
// 끝: 둘 수가 없는 쪽(갇힘, 또는 남은 수가 모두 반복 금지)이 진다. 판은 57가지뿐이라 반드시 끝난다
const umOver=(S,ms=umMoves(S))=>ms.length?null:3-S.turn;
// 둘 수 있는 말이 반복 금지로만 막혔는가(안내용)
const umRepOnly=S=>!umMoves(S).length&&UM_ADJ[S.b.indexOf(0)].some(f=>S.b[f]===S.turn);
// 봇 실력: s 12수 앞 / m 4수 앞 + 가끔 실수 / w 2수 앞 + 잦은 실수. 같은 값의 수는 무작위
// '생각하는 사람'(4수 앞, 실수 없음)이 봇 평균 상대 약 56% 이기게 맞춤
const UM_LV={s:{d:12,err:0},m:{d:4,err:.1},w:{d:3,err:.18}};
const umLevel=t=>({calc:'s',fox:'s',safe:'w',coward:'w'})[t]||'m';
function umThink(S,lv,R){
  const L=UM_LV[lv]||UM_LV.m,root=umMoves(S);
  if(root.length<2)return root[0];
  if(R()<L.err)return root[Math.floor(R()*root.length)];
  const nm=(S,d,h)=>{const ms=umMoves(S);
    if(!ms.length)return h-100; // 끝난 판은 늘 '방금 둔 쪽'이 이겼다(빨리 이길수록 좋게)
    if(!d)return 0;
    let v=-1e9;for(const m of ms)v=Math.max(v,-nm(umNext(S,m),d-1,h+1));return v};
  let bv=-1e9,best=[];
  for(const m of root){const v=-nm(umNext(S,m),L.d-1,1);if(v>bv){bv=v;best=[m]}else if(v===bv)best.push(m)}
  return best[Math.floor(R()*best.length)]}
// 봇끼리 한 판 / 판 묶음. side={1:{type},2:{type}}
function umGame(R,side,first){let S=umNew(first),o=null;while(!(o=umOver(S)))S=umNext(S,umThink(S,side[S.turn].lv||umLevel(side[S.turn].type),R));return{S,o}}
// 3판 2선승: 먼저 두는 쪽은 판마다 번갈아(1판은 무작위)
const umWinner=M=>M.wins[1]>M.wins[2]?1:2;
function umMatch(R,side){const M={wins:[0,0,0],games:0,first1:R()<.5?1:2};
  while(Math.max(M.wins[1],M.wins[2])<UM_NEED){const{o}=umGame(R,side,M.games%2?3-M.first1:M.first1);M.games++;M.wins[o]++}
  return M}
const EXPORT={UM_GAMES,UM_NEED,UM_REP,UM_ADJ,UM_LV,umKey,umNew,umMoves,umNext,umOver,umRepOnly,umLevel,umThink,umGame,umMatch,umWinner};
// CORE END

const UM_TALK={
  greedy:['세 판 다 가져가 주지.','하나 챙겼다!','이건 계산 밖이었어.'],
  safe:['천천히, 확실하게 두겠습니다.','좋아요, 한 판 땄네요.','아이고, 갇혔네요.'],
  calc:['이 판은 끝까지 다 보입니다.','예상대로입니다.','흥미로운 수군요.'],
  bluff:['난 눈 감고도 이겨.','봤지? 이게 실력이야!','…일부러 내준 거야.'],
  loyal:['정정당당하게 두겠습니다.','한 판 얻었습니다.','좋은 수네요. 인정합니다.'],
  fox:['어디로 갈지 다 보여.','걸려들었네.','흠, 이번만 봐준다.'],
  coward:['저, 저 잘 못해요…','어? 됐다!','으앗, 안 돼…'],
};
// 판 그림: 3×3 칸 좌표. 우물은 아래 가운데 동그라미
const UM_XY=[[.5,.5],[2.5,.5],[1.5,1.5],[.5,2.5],[2.5,2.5]];
const umBoard=(inner='')=>`<svg viewBox="0 0 3 3" aria-hidden="true"><rect x=".04" y=".04" width="2.92" height="2.92" rx=".22" fill="#111015" stroke="rgba(201,164,92,.4)" stroke-width=".02"/><path d="M.5 2.5V.5H2.5V2.5M.5 .5L2.5 2.5M2.5 .5L.5 2.5" stroke="#c9a45c" stroke-opacity=".6" stroke-width=".035" fill="none" stroke-linejoin="round"/><circle cx="1.5" cy="2.5" r=".34" fill="#0b1620" stroke="#5f8fb0" stroke-width=".04"/><circle cx="1.5" cy="2.5" r=".2" fill="none" stroke="#5f8fb0" stroke-opacity=".5" stroke-width=".025"/>${UM_XY.map(([x,y])=>`<circle cx="${x}" cy="${y}" r=".07" fill="#c9a45c"/>`).join('')}${inner}</svg>`;
const umS=(i,me)=>{const[x,y]=UM_XY[i];return`<circle cx="${x}" cy="${y}" r=".27" fill="${me?'#ddd5c2':'#26252c'}" stroke="${me?'#8f8572':'#c9a45c'}" stroke-width=".04"/><circle cx="${x-.08}" cy="${y-.08}" r=".08" fill="#fff" fill-opacity="${me?.7:.15}"/>`};
const umArrow=(a,b,c='#ecd29a')=>{const[x1,y1]=UM_XY[a],[x2,y2]=UM_XY[b],dx=x2-x1,dy=y2-y1,l=Math.hypot(dx,dy),ux=dx/l,uy=dy/l,sx=x1+ux*.33,sy=y1+uy*.33,ex=x2-ux*.3,ey=y2-uy*.3;
  return`<path d="M${sx} ${sy}L${ex} ${ey}" stroke="${c}" stroke-width=".06" stroke-dasharray=".1 .07"/><path d="M${ex+ux*.12} ${ey+uy*.12}l${-uy*.12-ux*.15} ${ux*.12-uy*.15}l${uy*.24} ${-ux*.24}z" fill="${c}"/>`};
const umNo=(x,y)=>`<path d="M${x-.13} ${y-.13}l.26 .26M${x+.13} ${y-.13}l-.26 .26" stroke="#e0574d" stroke-width=".07" stroke-linecap="round"/>`;
const umMini=(inner,d=0)=>`<div class="umul-mini" style="animation-delay:${d}ms">${umBoard(inner)}</div>`;
const umStone=(me,c)=>`<span class="umul-st ${me?'umul-w':'umul-k'}"${me?'':` style="--c:${c}"`}></span>`;

LS.register({
  id:'umul',title:'우물고누',cat:'final',players:2,range:[2,2],
  desc:'우리 전통 고누. 말 두 개씩, 상대를 꼼짝 못 하게 가두면 승. 3판 2선승.',
  sim(R,players){players=players.map(p=>({...p,type:p.type||'calc'})); // 나는 type이 없으면 calc
    const side={1:players[0],2:players[1]},M=umMatch(R,side),w=umWinner(M);
    return{order:[side[w].id,side[3-w].id],score:{[side[1].id]:M.wins[1],[side[2].id]:M.wins[2]}}},
  goal:"상대 말을 가두기(3판 2선승)",core:["각자 말 2개, 빈 점은 늘 하나예요.","차례마다 내 말 하나를 선을 따라 빈 점으로 옮겨요.","우물 양옆 두 점 사이엔 길이 없어요."],
  ref:`<h4>점과 길</h4><table><tr><td>위 두 점</td><td>서로 이어져요</td></tr><tr><td>양옆</td><td>왼쪽 위 ─ 왼쪽 아래, 오른쪽 위 ─ 오른쪽 아래</td></tr><tr><td>가운데</td><td>네 귀와 모두 이어져요(X자)</td></tr><tr><td>아래 두 점</td><td>사이가 우물이라 길이 없어요</td></tr></table>
<h4>움직임</h4><ul><li>빈 점은 늘 하나. 그 빈 점과 선으로 이어진 내 말 하나를 옮겨요.</li><li>판의 첫 수로는 우물 옆(아래 두 점) 말을 못 옮겨요.</li><li>같은 판을 세 번째로 만드는 수는 못 둬요. 둘 수가 없으면 져요.</li><li>상대가 옮길 말이 없게 가두면 이겨요. ${UM_GAMES}판 ${UM_NEED}선승.</li></ul>`,
  rules:`<ol><li>우리 전통 놀이 <b>우물고누</b>예요. 점 5개짜리 판에 각자 말 <b>2개</b>로 둬요.</li>
<li>아래 동그라미는 <b>우물</b>이에요. 우물 양옆 두 점 사이에는 길이 없어요.</li>
<li>빈 점은 늘 하나예요. 차례마다 내 말 하나를 선을 따라 <b>빈 점으로</b> 옮겨요.</li>
<li>상대가 옮길 말이 하나도 없게 <b>가두면</b> 이겨요.</li>
<li>판의 <b>첫 수</b>로는 우물 옆 말을 옮길 수 없어요(첫 수에 바로 가두는 걸 막는 전해지는 규칙).</li>
<li><b>같은 판을 세 번째로 만드는 수</b>는 둘 수 없어요(장기의 반복 금지처럼). 둘 수가 없으면 갇힌 것과 같아 져요.</li>
<li><b>3판 2선승</b>, 무승부는 없어요. 먼저 두는 쪽은 판마다 바뀌어요(1판은 무작위).</li></ol>`,
  intro:{kick:'FINAL 03',slides:[
    {art:`<div class="tcard"><div class="kick">FINAL 03</div><div class="tt serif">우물고누</div><div class="ts">FINAL · 1:1 BOARD</div><div class="ln2"></div></div>`,line:'결승 보드, 세 번째 게임을 소개하겠습니다.'},
    {art:umMini(umS(0,1)+umS(3,1)+umS(1,0)+umS(4,0)),
     line:'우리 전통 놀이 우물고누입니다. 점 다섯 개짜리 판에 각자 말 두 개로 둡니다.',memo:'아래 동그라미가 우물입니다. 우물 양옆 사이로는 길이 없습니다.'},
    {art:umMini(umS(2,1)+umS(3,1)+umS(1,0)+umS(4,0)+umArrow(1,0)),
     line:'빈 점은 늘 하나. 차례마다 내 말 하나를 선을 따라 빈 점으로 옮깁니다.',memo:'뛰어넘기도, 잡기도 없습니다.'},
    {art:umMini(umS(0,1)+umS(2,1)+umS(1,0)+umS(4,0)+umNo(2.5,.5)+umNo(2.5,2.5)),
     line:'상대가 옮길 말이 하나도 없게 가두면 이깁니다.',memo:'빈 점 옆이 모두 내 말이면, 상대는 둘 곳이 없습니다.'},
    {art:umMini(umS(0,1)+umS(3,1)+umS(1,0)+umS(4,0)+umArrow(3,2,'#e0574d')+umNo(1,2)+umArrow(0,2)),
     line:'다만 판의 첫 수로는 우물 옆 말을 옮길 수 없습니다.',memo:'첫 수에 바로 가두는 것을 막는, 전해지는 규칙입니다.'},
    {art:`<div class="umul-vs"><div>${umStone(1)}${umStone(1)}<span>당신</span></div><b class="serif">3판 2선승</b><div>${umStone(0,'#c9a45c')}${umStone(0,'#c9a45c')}<span>상대</span></div></div>`,
     line:'그럼, 게임을 시작하겠습니다.',memo:'같은 판을 세 번째로 만드는 수는 둘 수 없습니다. 그래서 무승부가 없습니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.umul-wrap{display:flex;flex-direction:column;gap:8px}
.umul-info{display:flex;align-items:stretch;gap:6px}
.umul-side{flex:1 1 0;min-width:0;display:flex;align-items:center;gap:6px;border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:4px 7px;transition:border-color .2s,box-shadow .2s}
.umul-side.umul-turn{border-color:var(--gold2);box-shadow:0 0 0 1px rgba(236,210,154,.25),0 0 14px -4px rgba(236,210,154,.5)}
.umul-side .umul-st{width:22px;height:22px;flex:none}
.umul-side div{min-width:0;line-height:1.2}
.umul-side b{display:block;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.umul-side small{display:block;font-size:11px;color:var(--mu);white-space:nowrap}
.umul-mid{flex:none;display:grid;place-items:center;text-align:center;min-width:56px;line-height:1.15}
.umul-mid b{font-size:20px;color:var(--gold2);font-weight:900;letter-spacing:.04em}
.umul-mid small{font-size:11px;color:var(--mu)}
.umul-st{display:block;border-radius:50%;box-shadow:0 2px 4px rgba(0,0,0,.6)}
.umul-w{background:radial-gradient(circle at 35% 30%,#fff,#ddd5c2 60%,#a89f8a);border:1.5px solid #8f8572}
.umul-k{background:radial-gradient(circle at 35% 30%,#55525e,#26252c 60%,#121116);border:2px solid var(--c,var(--gold))}
.umul-dots{display:flex;justify-content:center;gap:6px;margin-top:2px}
.umul-dots i{width:9px;height:9px;border-radius:50%;border:1px solid var(--line)}
.umul-dots i.umul-me{background:var(--gold2);border-color:var(--gold2)}.umul-dots i.umul-op{background:var(--red);border-color:var(--red)}
.umul-bd{position:relative;width:100%;max-width:min(300px,calc(100vh - 340px));max-width:min(300px,calc(100dvh - 340px));aspect-ratio:1;margin:4px auto 0}
.umul-bd>svg{position:absolute;inset:0;width:100%;height:100%}
.umul-pt{position:absolute;width:28%;height:28%;transform:translate(-50%,-50%);border:0;background:none;padding:0;display:grid;place-items:center;border-radius:50%;-webkit-tap-highlight-color:transparent}
.umul-pt .umul-st{width:62%;height:62%;transition:transform .15s}
.umul-pt.umul-mv .umul-st{box-shadow:0 0 0 3px rgba(236,210,154,.5),0 0 12px rgba(236,210,154,.5);animation:umul-bob 1.2s infinite}
.umul-pt.umul-dst::after{content:"";width:22%;height:22%;border-radius:50%;background:var(--gold2);box-shadow:0 0 10px var(--gold2)}
.umul-pt.umul-last .umul-st{animation:umul-pop .35s}
.umul-pt.umul-last::before{content:"";position:absolute;inset:14%;border-radius:50%;border:2px solid rgba(236,210,154,.75)}
.umul-pt.umul-stuck .umul-st{box-shadow:0 0 0 3px var(--red),0 0 12px var(--red)}
@keyframes umul-pop{0%{transform:scale(.6)}70%{transform:scale(1.12)}100%{transform:scale(1)}}
@keyframes umul-bob{50%{transform:scale(1.07)}}
.umul-mini{width:min(240px,64vw);aspect-ratio:1;animation:fin .5s backwards}.umul-mini svg{width:100%;height:100%}
.umul-vs{display:flex;align-items:center;gap:16px}.umul-vs div{display:grid;grid-template-columns:auto auto;gap:6px;justify-items:center;font-size:13px;color:var(--mu);font-weight:700}
.umul-vs span:last-child{grid-column:1/3}.umul-vs .umul-st{width:40px;height:40px;animation:fin .5s backwards}.umul-vs b{font-size:16px;color:var(--gold);white-space:nowrap}`,
  async play(ctx){
    const TK=(...k)=>rng(k.reduce((a,x)=>Math.imul(a^(x+1),0x9E3779B1)>>>0,ctx.seed)); // 대사(누가·무엇·할지)만 판 시드+판·차례 번호로 뽑음 — 온라인 기기마다 같게(ctx.R·S.R은 봇 값을 정하는 방장 기기만 더 써서 달랐음, 12-20 고칠 목록 7번)
    const PL=ctx.players,me=PL.find(p=>p.me)||PL[0],op=PL.find(p=>p!==me),lv=op.lv||umLevel(op.type),line=k=>(UM_TALK[op.type]||UM_TALK.calc)[k];
    // 나는 늘 왼쪽(1), 상대는 오른쪽(2). 온라인 값은 자리 0이 왼쪽인 판 기준: 자리 1 기기는 좌우를 뒤집어(0↔1, 3↔4) 주고받는다
    const fl=me!==PL[0],mir=i=>fl?[1,0,2,4,3][i]:i;
    const f0=await ctx.act(null,'c',()=>ctx.R()<.5?1:2,{ok:v=>v===1||v===2}),M={wins:[0,0,0],games:0,first1:fl?3-f0:f0},res=[];
    const hit=v=>m=>m.f===mir(v[0])&&m.t===mir(v[1]);
    const ask=(pid,f)=>ctx.act(pid,'g'+M.games+'m'+S.ply,async()=>{const m=await f();return[mir(m.f),mir(m.t)]},
      {ok:v=>Array.isArray(v)&&v.length===2&&umMoves(S).some(hit(v))}).then(v=>umMoves(S).find(hit(v)));
    let S=umNew(M.first1),last=null,mv=new Set(),can=-1,stuck=new Set(),o=null,myN=0,sayT=0,tip=0,repTip=0;
    // 대사는 앞 줄을 읽을 시간(0.9초 + 글자당 0.04초)을 두고, 봇은 차례 띠에 '생각 중…'을 띄운 채 0.7~2초(계산 시간 포함) 뒤에 둔다
    const say=async(id,t)=>{const w=sayT-Date.now();if(w>0)await ctx.wait(w);ctx.say(id,t);sayT=Date.now()+900+40*t.length};
    const think=async f=>{const w=ctx.think(op.id);await ctx.wait(30);const m=f();await w;return m};
    ctx.body.innerHTML=`<div class="umul-wrap"><div class="umul-info"></div><div class="umul-bd">${umBoard()}<div class="umul-pts"></div></div></div>`;
    const wrap=ctx.body.firstChild,info=wrap.querySelector('.umul-info'),pts=wrap.querySelector('.umul-pts');
    wrap.appendChild(ctx.talk);
    const side=p=>{const q=p===1?me:op;return`<div class="umul-side${S.turn===p&&!o?' umul-turn':''}">${umStone(p===1,op.c)}<div><b>${esc(q.name)}</b><small>${S.first===p?'이 판 먼저':'이 판 나중'}</small></div></div>`};
    const draw=()=>{
      info.innerHTML=side(1)+`<div class="umul-mid"><b>${M.wins[1]} : ${M.wins[2]}</b><div class="umul-dots">${Array.from({length:UM_GAMES},(x,i)=>`<i class="${res[i]===1?'umul-me':res[i]===2?'umul-op':''}"></i>`).join('')}</div></div>`+side(2);
      pts.innerHTML=S.b.map((v,i)=>{let c='umul-pt';const[x,y]=UM_XY[i];
        if(last&&last.t===i)c+=' umul-last';if(mv.has(i))c+=' umul-mv';else if(i===can)c+=' umul-dst';else if(stuck.has(i))c+=' umul-stuck';
        return`<button class="${c}" data-p="${i}" style="left:${x/3*100}%;top:${y/3*100}%" aria-label="${['왼쪽 위','오른쪽 위','가운데','왼쪽 아래','오른쪽 아래'][i]} ${v?v===1?'내 말':'상대 말':'빈 점'}">${v?umStone(v===1,op.c):''}</button>`}).join('');
      ctx.pill(`${Math.min(M.games+1,UM_GAMES)}/${UM_GAMES}판 · ${S.ply}수`);
    };
    const myMove=()=>ctx.input(resolve=>{
      const ms=umMoves(S),t0=S.b.indexOf(0);mv=new Set(ms.map(m=>m.f));can=t0;
      // 빈 점 옆 내 말인데 못 옮기는 것 = 반복 금지(첫 수 규칙 말고)
      const ban=UM_ADJ[t0].filter(f=>S.b[f]===1&&!mv.has(f)&&!(S.ply===0&&UM_WELL.includes(f)));stuck=new Set(ban);draw();
      ctx.hint(S.ply===0?'옮길 말을 누르세요. 첫 수로는 우물 옆 말을 옮길 수 없어요.':ban.length?'빛나는 내 말을 누르세요. 빨간 말은 반복 금지예요.':'옮길 말을 누르세요. 빈 점으로 가요.');
      if(ban.length&&!repTip++)say(null,'빨간 말은 반복 금지에 걸려 옮길 수 없습니다.');
      pts.onclick=e=>{const t=e.target.closest('[data-p]');if(!t)return;const p=+t.dataset.p;if(!(p>=0&&p<5))return;
        const m=ms.find(m=>m.f===p||(m.t===p&&ms.length===1));
        if(m){pts.onclick=null;mv=new Set();can=-1;stuck=new Set();resolve(m)}
        else ctx.hint(ban.includes(p)?'빛나는 내 말을 누르세요. 그 말은 반복 금지예요.':p===can?'옮길 말을 누르세요. 두 말 모두 갈 수 있어요.':'빛나는 내 말을 누르세요.')};
    });
    draw();
    ctx.card({kick:'FINAL 03',big:'우물고누',sm:`3판 2선승 · 1판은 ${M.first1===1?'당신이':jo(op.name,'이','가')} 먼저`});
    await ctx.wait(1900);
    await say(null,`3판 2선승입니다. 1판은 ${M.first1===1?'당신이':jo(op.name,'이','가')} 먼저 둡니다.`);
    await say(op.id,line(0));
    while(Math.max(M.wins[1],M.wins[2])<UM_NEED){
      const first=M.games%2?3-M.first1:M.first1;S=umNew(first);last=null;stuck=new Set();o=null;
      if(M.games){draw();ctx.card({kick:'FINAL 03',big:`${M.games+1}판`,sm:`${M.wins[1]} : ${M.wins[2]} · ${first===1?'당신이':jo(op.name,'이','가')} 먼저`});await ctx.wait(1900)}
      draw();
      while(!(o=umOver(S))){
        let m;
        if(S.turn===1){
          if(!tip++&&!ctx.auto)await say(null,'빛나는 내 말을 누르면 빈 점으로 옮깁니다.'); // 첫 차례 한 번
          m=await ask(me.id,async()=>{if(ctx.auto){await ctx.wait(200);return umThink(S,umLevel(me.type),ctx.R)}return myMove()});myN++} // 관전: 내 자리 봇도 제 성격대로(12-18 점검 17번)
        else{ctx.hint('');mv=new Set();can=-1;draw();m=await ask(op.id,()=>think(()=>umThink(S,lv,ctx.R)))}
        ctx.hint('');S=umNext(S,m);last=m;draw();await ctx.wait(250);
      }
      M.games++;res.push(o);M.wins[o]++;
      stuck=new Set(S.b.map((v,i)=>v===3-o?i:-1).filter(i=>i>=0));
      draw();
      const more=Math.max(M.wins[1],M.wins[2])<UM_NEED;ctx.turn(null,`${M.wins[1]} : ${M.wins[2]}`);
      // 판 승패 알림. 경기가 끝나는 판이면 경기 승패 하나만
      ctx.flash(more?(o===1?'이 판 승리':'이 판 패배'):(o===1?'승리':'패배'),o===1?'good':'bad',`${M.wins[1]} : ${M.wins[2]}`);
      await say(null,`${o===1?op.name+'의':'당신의'} 말이 ${umRepOnly(S)?'반복 금지로 막혔':'갇혔'}습니다. ${o===1?'당신이':jo(op.name,'이','가')} 이 판을 가져갑니다.`);
      if(op.type!=='human'&&TK(1,M.games)()<.7)await say(op.id,line(o===2?1:2));
      if(ctx.auto)await ctx.wait(400);
      else await ctx.input(r=>{ctx.bar.innerHTML=`<button class="btn">${more?'다음 판':'결과 보기'}</button>`;ctx.bar.firstChild.onclick=()=>r()});
      ctx.bar.innerHTML='';
    }
    const w=umWinner(M),win=w===1;
    await say(null,`${M.wins[1]} 대 ${M.wins[2]}, ${win?'당신이':jo(op.name,'이','가')} 이겼습니다.`);
    ctx.card({kick:'FINAL 03',big:win?'승리':'패배',sm:`${M.wins[1]} : ${M.wins[2]}`});
    await ctx.wait(1900);
    ctx.done({order:win?['me',op.id]:[op.id,'me'],score:{me:M.wins[1],[op.id]:M.wins[2]},unit:'승',
      mine:[['이긴 판',M.wins[1]],['진 판',M.wins[2]],['둔 판',M.games],['내가 둔 수',myN+'수']]});
  }
});
})();
