(()=>{
// CORE START — 나이트 투어 규칙(화면과 상관없음, sim/knight.test.js가 이 구간을 읽는다)
const KN_D=[[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]],KN_CAP=30000,KN_BOT=.55;
function knMoves(n,i){const r=Math.floor(i/n),c=i%n,o=[];for(const[a,b]of KN_D){const y=r+a,x=c+b;if(y>=0&&y<n&&x>=0&&x<n)o.push(y*n+x)}return o}
// 지금 길을 이어 막힌 칸(bl) 말고 모든 칸을 밟는 길 하나(갈 곳 적은 칸부터 보는 깊이 우선 찾기). 못 찾거나 cap을 넘으면 null
function knSolve(n,path,bl=[],cap=KN_CAP){
  const seen=new Array(n*n).fill(false);for(const i of bl)seen[i]=true;for(const i of path)seen[i]=true;
  const p=path.slice(),M=n*n-bl.length;let nodes=0;
  const deg=i=>knMoves(n,i).reduce((a,j)=>a+!seen[j],0);
  const go=()=>{if(p.length===M)return true;if(++nodes>cap)return false;
    const nx=knMoves(n,p[p.length-1]).filter(j=>!seen[j]).sort((a,b)=>deg(a)-deg(b)||a-b);
    for(const j of nx){seen[j]=true;p.push(j);if(go())return true;p.pop();seen[j]=false;if(nodes>cap)return false}
    return false};
  return path.length&&go()?p:nodes>cap?false:null; // false = 찾기 한도에 걸림(길이 없다는 뜻 아님), null = 길 없음
}
// 요령 한 번(갈 곳 적은 칸부터, 같으면 무작위 / edge면 바깥 칸 중 무작위)으로 끝까지 가는가
function knGreedy(n,bl,s,R,edge){
  const seen=new Set([...bl,s]),c0=(n-1)/2,far=j=>Math.hypot(Math.floor(j/n)-c0,j%n-c0);let at=s,len=1;
  for(;;){const deg=j=>knMoves(n,j).filter(x=>!seen.has(x)).length,nx=knMoves(n,at).filter(j=>!seen.has(j));if(!nx.length)break;
    const m=Math.min(...nx.map(deg));let c=nx.filter(j=>deg(j)===m);
    if(edge){const M=Math.max(...c.map(far));c=c.filter(j=>far(j)===M)}
    at=c[Math.floor(R()*c.length)];seen.add(at);len++}
  return len===n*n-bl.length;
}
// 싼 걸러내기: 나이트는 칸 색을 번갈아 밟으니 색 수가 맞아야 하고, 갈 곳이 0인 칸·1인 칸 둘(시작 칸 빼고)이면 길이 없다
function knMaybe(n,bl,s){
  const free=[...Array(n*n).keys()].filter(i=>!bl.includes(i)),col=i=>(Math.floor(i/n)+i%n)%2,d=free.length-2*free.filter(i=>col(i)===col(s)).length;
  if(d!==0&&d!==-1)return false;let one=0;
  for(const i of free){const g=knMoves(n,i).filter(j=>!bl.includes(j)).length;if(!g||(g===1&&i!==s&&++one>1))return false}
  return true;
}
// 판 크기(5×5 3분 / 6×6 5분), 못 밟는 칸 2~4개, 시작 칸을 시드로. 요령대로만 가면 막히고(8번 해 봐서 한 번도 못 감), 길은 꼭 있는 판만 쓴다
function knNew(R){
  const n=R()<.5?5:6;
  for(;;){const k=2+Math.floor(R()*3),c=shuffle([...Array(n*n).keys()],R),bl=c.slice(0,k).sort((a,b)=>a-b),s=c[k];
    if(!knMaybe(n,bl,s))continue;
    let easy=false;for(let t=0;t<8&&!easy;t++)easy=knGreedy(n,bl,s,R,t&1);
    if(!easy&&knSolve(n,[s],bl,2000))return{n,bl,path:[s],T:n===5?180:300}} // 찾기 한도 2000: 판 만들기 평균 13ms·최장 0.2초(30000이면 최장 1초)
}
const knLegal=S=>knMoves(S.n,S.path[S.path.length-1]).filter(j=>!S.path.includes(j)&&!S.bl.includes(j));
function knMove(S,j){if(!Number.isInteger(j)||!knLegal(S).includes(j))return false;S.path.push(j);return true}
function knUndo(S){if(S.path.length<2)return false;S.path.pop();return true}
const knDone=S=>S.path.length===S.n*S.n-S.bl.length;
const knStuck=S=>!knDone(S)&&!knLegal(S).length;
function knHint(S){ // {next:칸} 이어 갈 칸, {back:k} k칸 되돌리면 끝까지 가는 길이 있음, {lost:true} 찾기 한도에 걸려 모름
  const p=knSolve(S.n,S.path,S.bl);if(p)return{next:p[S.path.length]};if(p===false)return{lost:true};
  for(let k=S.path.length-1;k>=1;k--)if(knSolve(S.n,S.path.slice(0,k),S.bl))return{back:S.path.length-k};
  return{back:S.path.length-1};
}
// 끝난 뒤 복기(글자 줄): 성공은 검산, 실패는 ★에서 끝까지 가는 길 하나(숫자=밟는 차례, ×=못 가는 칸)
function knReview(S,ok){const n=S.n,M=n*n-S.bl.length;
  if(ok){const k=S.path.filter((x,j)=>j&&knMoves(n,S.path[j-1]).includes(x)).length;return[`밟은 칸 ${new Set(S.path).size}/${M} · 나이트 걸음 ${k}/${S.path.length-1} ✓`]}
  const t=knSolve(n,[S.path[0]],S.bl);if(!t)return[]; // knNew가 이 길이 있는 판만 낸다
  return['정답 길 · 숫자 = 밟는 차례(1이 ★) · ×는 못 가는 칸',...Array.from({length:n},(x,r)=>Array.from({length:n},(y,c)=>{const i=r*n+c;return S.bl.includes(i)?'  ×':String(t.indexOf(i)+1).padStart(3)}).join(''))]}
const knSim=R=>({solved:R()<KN_BOT}); // 봇이 혼자 풀 확률
const EXPORT={knReview,KN_BOT,knMoves,knSolve,knGreedy,knMaybe,knNew,knLegal,knMove,knUndo,knDone,knStuck,knHint,knSim};
// CORE END

const KN='♞︎',mmss=t=>`${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`;
// 소개용 5×5 판: m={칸:내용}, dots=점 찍을 칸, bl=못 밟는 칸
const kmini=(m,dots=[],bl=[])=>`<div class="knight-mini">${Array.from({length:25},(_,i)=>{const v=bl.includes(i)?'✕':m[i];
  return`<i class="${(Math.floor(i/5)+i%5)%2?'knight-d':''}${bl.includes(i)?' knight-x':v===KN?' knight-cur':v!=null?' knight-v':''}${dots.includes(i)?' knight-ok':''}" style="animation-delay:${i*25}ms">${v??''}</i>`}).join('')}</div>`;

LS.register({
  id:'knight',title:'나이트 투어',cat:'puzzle',players:1,range:[1,1],limit:300,// 판마다 3분(5×5)·5분이라 큰 쪽 — 온라인 결과 검사·기다리는 시간
  sim:knSim,
  desc:'체스 나이트 하나로 ✕ 칸을 뺀 모든 칸을 한 번씩.',
  goal:"✕ 칸 빼고 모든 칸을 한 번씩 밟기",core:["나이트는 L자로만 움직여요(곧게 두 칸 + 옆으로 한 칸).","✕ 칸과 밟은 칸엔 못 가요. 갈 수 있는 칸엔 점이 보여요.","막히면 되돌리기. 5×5는 3분, 6×6은 5분 안에 풀어요."],
  rules:`<ol><li>나이트는 <b>L자</b>로만 움직여요(두 칸 곧게 + 옆으로 한 칸).</li>
<li>판마다 <b>✕ 칸</b>이 2~4개 있어요. ✕ 칸에는 갈 수 없어요.</li>
<li>★ 시작 칸에서 출발해 ✕ 칸을 뺀 <b>모든 칸을 한 번씩</b> 밟으면 성공이에요.</li>
<li>갈 수 있는 칸에는 점이 보여요. 밟은 칸에는 다시 못 가요.</li>
<li>막히면 <b>되돌리기</b>(한 칸씩)나 <b>처음부터</b>를 눌러요.</li>
<li>5×5는 3분, 6×6은 5분. 힌트는 한 번이에요.</li></ol>`,
  intro:{kick:'PUZZLE 03',slides:[
    {art:`<div class="tcard"><div class="kick">PUZZLE 03</div><div class="tt serif">나이트 투어</div><div class="ts">RETRY ROOM · 혼자 풀기</div><div class="ln2"></div></div>`,line:'재도전 방의 세 번째 퍼즐을 소개하겠습니다.'},
    {art:kmini({12:KN},[1,3,5,9,15,19,21,23]),line:'나이트는 L자로만 움직입니다. 두 칸 곧게 가고, 옆으로 한 칸.',memo:'갈 수 있는 칸은 판에 점으로 표시됩니다.'},
    {art:kmini({0:1,7:2,14:3,23:4,16:5,5:KN},[2],[12,19]),line:'시작 칸에서 출발해 ✕ 칸을 뺀 모든 칸을 한 번씩만 밟으십시오.',memo:'✕ 칸과 이미 밟은 칸에는 갈 수 없습니다. ✕ 자리는 판마다 바뀝니다.'},
    {art:`<div class="tlw"><div class="tl"><span>되돌리기</span><span>힌트 1</span><span>처음부터</span></div><div class="tlb">5×5는 3분 · 6×6은 5분</div></div>`,line:'막히면 한 칸씩 되돌리거나 처음부터 다시 하십시오.',memo:'힌트는 한 번, 다음에 갈 칸을 알려 드립니다.'},
    {art:`<div class="tlw"><div class="knight-big">${KN}</div><div class="kick">5×5 · 6×6</div></div>`,line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`
.knight-mini{display:grid;grid-template-columns:repeat(5,40px);gap:3px}
.knight-mini i,.knight-c{aspect-ratio:1;border-radius:7px;background:#1c1b21;border:1px solid rgba(255,255,255,.05);display:grid;place-items:center;font-style:normal;font-size:13px;font-weight:800;color:#6f6a5e;position:relative;min-width:0;padding:0}
.knight-mini i{animation:fin .4s backwards}
.knight-mini .knight-d,.knight-c.knight-d{background:#121216}
.knight-mini .knight-v,.knight-c.knight-v{background:#2a2316;color:#b89562}
.knight-mini .knight-x,.knight-c.knight-x{background:repeating-linear-gradient(45deg,#0c0c0f 0 4px,#19181d 4px 8px);color:#6a6253;font-size:16px;font-weight:400}
.knight-mini .knight-cur,.knight-c.knight-cur{background:linear-gradient(180deg,#e6c47f,#b38a45);color:#1a140a;font-size:28px;font-weight:400}
.knight-mini .knight-ok::after,.knight-c.knight-ok::after{content:"";width:11px;height:11px;border-radius:50%;background:var(--gold2);box-shadow:0 0 10px var(--gold)}
.knight-c.knight-ok{border-color:rgba(236,210,154,.45)}
.knight-c.knight-hl{border:2px solid var(--grn);animation:knight-glow 1s infinite}
.knight-c.knight-st::before{content:"★";position:absolute;top:0;left:3px;font-size:9px;color:var(--gold)}
.knight-big{font-size:72px;line-height:1;color:var(--gold2);text-shadow:0 0 24px rgba(224,193,128,.5)}
.knight-hd{display:flex;justify-content:space-between;align-items:baseline;margin:4px 2px 8px;font-size:12.5px;color:var(--mu);font-weight:700}
.knight-hd b{font-size:20px;color:var(--gold2);margin-right:2px}
.knight-bd{display:grid;gap:3px;justify-content:center}
.knight-stuck .knight-cur{background:var(--red);color:#fff}
.knight-clear .knight-c{border-color:var(--grn)}
.knight-bd.knight-hot{border-radius:10px;animation:knight-hot 1s infinite}
@keyframes knight-hot{50%{box-shadow:0 0 0 2px var(--red),0 0 18px rgba(224,87,77,.45)}}
.knight-talk{margin-top:12px}.knight-talk .talk{height:auto;min-height:56px;justify-content:center}.knight-talk .ln:not(:last-child){display:none}
@keyframes knight-glow{50%{box-shadow:0 0 0 3px var(--grn),0 0 16px var(--grn)}}`,
  async play(ctx){
    const S=knNew(ctx.R),n=S.n,NN=n*n,M=NN-S.bl.length;let left=Math.round(S.T*(ctx.players[0].tm||1)),hints=1,lock=true,over=false,fin=null,hl=-1;
    ctx.body.innerHTML=`<div class="knight-hd"><span>${n}×${n} · ★에서 시작 · ✕ 못 감</span><span class="knight-ct"></span></div><div class="knight-bd"></div><div class="knight-talk"></div>`;
    const q=s=>ctx.body.querySelector(s),bd=q('.knight-bd');
    q('.knight-talk').appendChild(ctx.talk);
    bd.style.gridTemplateColumns=`repeat(${n},minmax(0,56px))`;
    const tick=()=>ctx.pill(`${n}×${n} · ${mmss(left)}`);
    const draw=()=>{const ok=lock?[]:knLegal(S),cur=S.path[S.path.length-1];
      q('.knight-ct').innerHTML=`<b>${S.path.length}</b>/${M}칸`;
      bd.classList.toggle('knight-stuck',knStuck(S));
      bd.innerHTML=Array.from({length:NN},(_,i)=>{const k=S.path.indexOf(i),r=Math.floor(i/n),c=i%n;
        if(S.bl.includes(i))return`<button class="knight-c knight-x${(r+c)%2?' knight-d':''}" disabled aria-label="${r+1}행 ${c+1}열 못 가는 칸">✕</button>`;
        const cls='knight-c'+((r+c)%2?' knight-d':'')+(i===cur?' knight-cur':k>=0?' knight-v':'')+(ok.includes(i)?' knight-ok':'')+(i===hl?' knight-hl':'')+(i===S.path[0]?' knight-st':'');
        return`<button class="${cls}" data-i="${i}" aria-label="${r+1}행 ${c+1}열${k>=0?` ${k+1}번째`:ok.includes(i)?' 갈 수 있음':''}">${i===cur?KN:k>=0?k+1:''}</button>`}).join('');
      const [u,h,z]=ctx.bar.querySelectorAll('button');
      if(u){u.disabled=lock||S.path.length<2;z.disabled=lock||S.path.length<2;h.disabled=lock||!hints;h.textContent=hints?'힌트 1':'힌트 끝'}
    };
    const move=j=>{if(lock||!knMove(S,j))return;hl=-1;draw();
      if(knDone(S)){lock=true;over=true;bd.classList.remove('knight-hot');bd.classList.add('knight-clear');draw();ctx.flash('성공','good',`${mmss(left)} 남기고 풀었습니다`);fin(true)}
      else if(knStuck(S))ctx.say(null,'막혔습니다. 되돌리기나 처음부터를 누르십시오.')};
    const undo=()=>{if(lock||!knUndo(S))return;hl=-1;draw()};
    const reset=()=>{if(lock||S.path.length<2)return;S.path.length=1;hl=-1;draw();ctx.say(null,'★ 시작 칸으로 돌아갑니다.')};
    const useHint=()=>{if(lock||!hints)return;hints=0;const h=knHint(S);
      if(h.next!=null){hl=h.next;ctx.say(null,'힌트입니다. 빛나는 칸으로 가십시오.')}
      else if(h.lost){hints=1;ctx.say(null,'확실한 길을 못 찾았습니다. 힌트는 그대로 남겨 둡니다.')}
      else{hl=S.path[S.path.length-1-h.back];ctx.say(null,`이 길로는 끝까지 못 갑니다. 빛나는 칸까지 ${h.back}칸 되돌리십시오.`)}
      draw()};
    bd.onclick=e=>{const t=e.target.closest('button[data-i]');if(t)move(+t.dataset.i)};
    ctx.bar.innerHTML='<button class="btn ghost">되돌리기</button><button class="btn ghost">힌트 1</button><button class="btn ghost">처음부터</button>';
    const [bu,bh,bz]=ctx.bar.querySelectorAll('button');bu.onclick=undo;bh.onclick=useHint;bz.onclick=reset;
    draw();tick();
    ctx.card({kick:'PUZZLE 03',big:'나이트 투어',sm:`${n}×${n} · 제한 ${S.T/60}분`});
    await ctx.wait(1900);
    lock=false;draw();ctx.say(null,`★에서 출발합니다. ✕ 칸을 빼고 ${M}칸을 모두 밟으십시오.`);
    const ok=await new Promise(res=>{fin=res;
      (async()=>{while(!over){await ctx.clock(1000);if(over)return;left--;tick();
        if(left===10){bd.classList.add('knight-hot');ctx.say(null,'10초 남았습니다.')} // 마지막 10초는 판이 빨갛게 깜빡임
        if(left<=0){over=true;lock=true;bd.classList.remove('knight-hot');draw();ctx.flash('실패','bad','시간이 다 됐습니다');res(false)}}})();
      if(ctx.auto)(async()=>{ // 자동 시험: 세 칸 간 뒤 일부러 엇나갔다 되돌리고, 힌트를 쓰고, 끝까지
        const st=()=>ctx.wait(250);let t=knSolve(n,S.path,S.bl);
        for(let k=1;k<=3;k++){await st();move(t[k])}
        const wrong=knLegal(S).find(j=>j!==t[4]);
        if(wrong!=null){await st();move(wrong);await st();undo()}
        await st();useHint();
        while(!over){t=knSolve(n,S.path,S.bl);if(!t)break;await st();move(t[S.path.length])}
      })();
    });
    ctx.say(null,ok?`${M}칸을 모두 밟았습니다. 재도전 성공입니다.`:'시간이 다 됐습니다.');
    ctx.bar.innerHTML='';
    await ctx.wait(1300);
    ctx.done({order:['me'],solved:ok,score:{me:ok?left:0},unit:'초',
      mine:[['밟은 칸',`${S.path.length}/${M}`],['남은 시간',`${ok?left:0}초`],['힌트',hints?'안 씀':'1회']],review:knReview(S,ok),
      note:ok?'':S.path.length>1?`${S.path.length}칸까지 밟았습니다. 다음엔 풀 수 있습니다.`:'시간이 다 됐습니다. 다음엔 풀 수 있습니다.'});
  }
});
})();
