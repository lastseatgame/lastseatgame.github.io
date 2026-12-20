(()=>{
// CORE START — 거짓말쟁이 찾기 규칙(화면과 상관없음). sim/liar.test.js가 이 구간을 읽는다
// 고전 논리 퍼즐(정직한 사람은 참말만, 거짓말쟁이는 거짓말만). 판마다 사람·말을 새로 만들고, 답이 하나뿐인지 모든 경우를 세어 확인한다
const LR_T=240,LR_LIFE=3,LR_ODDS=.6; // 세 단계 합쳐 4분, 세 번 틀리면 실패(시간 벌점만 두면 마구 찍기가 65% 통함 — 시험 7), 봇이 풀 확률
// 단계: n명 중 거짓말쟁이 k명(L) / n명 중 범인 1명, 범인만 거짓말(K). need=적어도 몇 사람의 말을 합쳐야 풀리는가
const LR_ST=[{n:4,k:1,kind:'L',need:2},{n:5,k:1,kind:'K',need:3},{n:5,k:2,kind:'L',need:3}];
const LR_NAMES=['민준','서연','도윤','하은','지호','수아','현우','지유','태오','나연','예준','채원','시우','다인'];
// 말 종류: L a는 거짓말쟁이 · H a는 정직 · X a·b 중 딱 한 명 거짓 · B a·b 둘 다 정직 · A a·b 중 적어도 한 명 거짓 · C a·b 둘 다 거짓
//          K 범인은 a · N a는 범인 아님 · O 범인은 a 아니면 b
const LR_TY={L:['L','H','X','B','A'],L2:['L','H','X','B','A','C'],K:['K','N','O','L','H']};
const LR_TWO='XBACO';
function lrTrue(x,W){const a=W[x.a],b=x.b>=0?W[x.b]:false;
  switch(x.t){case'L':case'K':return a;case'H':case'N':return!a;case'X':return a!==b;case'B':return!a&&!b;case'A':case'O':return a||b;case'C':return a&&b}
  throw new Error('모르는 말 '+x.t)}
// 가능한 모든 경우(누가 거짓말쟁이인가). K 단계는 범인 = 유일한 거짓말쟁이
function lrWorlds(st){const out=[],n=st.n;
  for(let m=0;m<1<<n;m++){let c=0;for(let i=0;i<n;i++)if(m>>i&1)c++;if(c===st.k)out.push(Array.from({length:n},(x,i)=>!!(m>>i&1)))}
  return out}
// 고른 사람들(mask)의 말만 보고 맞는 경우 수
function lrCount(P,mask=(1<<P.n)-1){let c=0;
  for(const W of lrWorlds(P))if(P.says.every((x,s)=>!(mask>>s&1)||lrTrue(x,W)===!W[s]))c++;
  return c}
// 답이 하나로 정해지려면 적어도 몇 사람의 말이 필요한가
function lrNeed(P){let best=P.n+1;for(let m=0;m<1<<P.n;m++){let c=0;for(let i=0;i<P.n;i++)if(m>>i&1)c++;if(c<best&&lrCount(P,m)===1)best=c}return best}
function lrStage(R,st){
  const n=st.n,types=st.kind==='K'?LR_TY.K:st.k===2?LR_TY.L2:LR_TY.L;
  for(let t=0;t<3000;t++){
    const lie=shuffle([...Array(n).keys()],R).slice(0,st.k),W=Array.from({length:n},(x,i)=>lie.includes(i)),says=[];
    for(let s=0;s<n;s++){let ok=null;
      for(let u=0;u<40&&!ok;u++){const ty=types[Math.floor(R()*types.length)],o=shuffle([...Array(n).keys()].filter(i=>i!==s),R),x={t:ty,a:o[0],b:LR_TWO.includes(ty)?o[1]:-1};
        if(lrTrue(x,W)===!W[s])ok=x}
      if(!ok)break;says.push(ok)}
    if(says.length<n)continue;
    const P={...st,W,says};
    if(lrCount(P)!==1||lrNeed(P)<st.need)continue;
    if(new Set(says.map(x=>x.t)).size<2)continue; // 같은 꼴의 말만 나오지 않게
    if(says.filter((x,s)=>!W[s]&&x.t==='L'||!W[s]&&x.t==='K').length>1)continue; // 정직한 사람이 범인·거짓말쟁이를 곧장 가리키는 말은 하나까지
    return P}
  throw new Error('문제를 만들지 못함')}
function lrNew(R){const names=shuffle(LR_NAMES.slice(),R);let k=0;
  return{st:LR_ST.map(st=>{const P=lrStage(R,st);P.names=names.slice(k,k+st.n);k+=st.n;return P}),k:0,miss:0,hint:null}}
// 답: 고른 사람 번호들이 거짓말쟁이(범인)와 정확히 같은가
function lrCheck(P,picks){if(!Array.isArray(picks)||picks.length!==P.k||new Set(picks).size!==P.k||!picks.every(i=>Number.isInteger(i)&&i>=0&&i<P.n))return false;return picks.every(i=>P.W[i])}
// 힌트: 아직 모르는 정직한 사람 하나
function lrHint(P,R){const c=P.W.map((w,i)=>w?-1:i).filter(i=>i>=0);return c[Math.floor(R()*c.length)]}
// 말 문장(해요체). nm=그 단계 이름표
function lrText(x,nm){const A=nm[x.a],B=x.b>=0?nm[x.b]:'';
  switch(x.t){case'L':return`${jo(A,'은','는')} 거짓말을 하고 있어요.`;case'H':return`${A}의 말은 사실이에요.`;
    case'X':return`${jo(A,'과','와')} ${B} 중 딱 한 명만 거짓말쟁이예요.`;case'B':return`${jo(A,'과','와')} ${jo(B,'은','는')} 둘 다 정직해요.`;
    case'A':return`${jo(A,'과','와')} ${B} 중 적어도 한 명은 거짓말쟁이예요.`;case'C':return`${jo(A,'과','와')} ${jo(B,'은','는')} 둘 다 거짓말쟁이예요.`;
    case'K':return`범인은 ${jo(A,'이에요','예요')}.`;case'N':return`${jo(A,'은','는')} 범인이 아니에요.`;case'O':return`범인은 ${A} 아니면 ${jo(B,'이에요','예요')}.`}
  throw new Error('모르는 말 '+x.t)}
// 끝난 뒤 복기(글자 줄): 푼 단계는 답 한 줄, 못 푼 단계는 답 + 왜(누구 말이 거짓인지, 다른 답이면 어긋나는 말). 못 가 본 단계는 숨긴다
function lrReview(S){const out=[],wrap=(head,items)=>{out.push(head);let l='    ';for(const x of items){if(l.trim()&&(l+x).length>34){out.push(l.replace(/,\s*$/,''));l='    '}l+=x+', '}out.push(l.replace(/,\s*$/,''))}; // 한글은 폭이 넓어 폰에서 한 줄에 들게 짧게
  S.st.forEach((P,k)=>{if(k>S.k)return;const nm=W=>W.map((w,i)=>w?P.names[i]:'').filter(Boolean).join('·'),who=P.kind==='K'?'범인':'거짓말쟁이',ans=nm(P.W);
    if(k<S.k){out.push(`${k+1}단계 ✓ ${who} ${ans}`);return}
    out.push(`${k+1}단계 정답: ${who} ${ans}`,`  ${ans}의 말만 거짓이고, 나머지 ${P.n-P.k}명의 말은 모두 참입니다.`);
    // 다른 답마다 맞지 않게 되는 첫 말(그 사람이 정직하면 참, 거짓말쟁이면 거짓이어야 함)
    const alt=lrWorlds(P).filter(W=>W.some((w,i)=>w!==P.W[i])).map(W=>`${nm(W)}→${P.names[P.says.findIndex((x,s)=>lrTrue(x,W)!==!W[s])]}`);
    wrap('  다른 답이면 안 맞는 말(후보→누구 말):',alt)});
  return out}
const lrSim=R=>({solved:R()<LR_ODDS});
const EXPORT={lrReview,lrText,LR_T,LR_LIFE,LR_ODDS,LR_ST,LR_NAMES,LR_TY,lrTrue,lrWorlds,lrCount,lrNeed,lrStage,lrNew,lrCheck,lrHint,lrSim};
// CORE END

const mmss=t=>`${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`;
const LR_C=['#7fb3d5','#e0a96d','#9ccc8a','#c39bd3','#e08a8a'];
const lrHead=P=>P.kind==='K'?`${P.n}명 중 범인 1명`:`${P.n}명 중 거짓말쟁이 ${P.k}명`; // 범인만 거짓말한다는 건 딜러가 말함(320 폭)
// 소개용 카드
const lrDemo=(nm,c,t,tag,cls='')=>`<div class="liar-p ${cls}">${mono({name:nm,c})}<span class="liar-tx"><b>${nm}</b><q>${t}</q></span>${tag?`<em class="liar-tag">${tag}</em>`:''}</div>`;

LS.register({
  id:'liar',title:'거짓말쟁이 찾기',cat:'puzzle',players:1,range:[1,1],limit:LR_T,
  sim:lrSim,
  desc:'정직한 사람은 참말만, 거짓말쟁이는 거짓말만. 엇갈린 말 속에서 거짓말쟁이를 찾는 논리 퍼즐. 세 번 틀리면 실패.',
  goal:"거짓말쟁이 찾기(세 단계)",core:["정직한 사람은 참말만, 거짓말쟁이는 거짓말만 해요.","말이 서로 맞는지 따져서 거짓말쟁이를 골라 답해요.","세 번 틀리면 실패예요."],
  rules:`<ol><li>정직한 사람은 <b>참말만</b>, 거짓말쟁이는 <b>거짓말만</b> 해요.</li>
<li>모두의 말을 따져 보고 거짓말쟁이를 눌러 고른 뒤 <b>답하기</b>. 다시 누르면 빠져요.</li>
<li>1단계 4명 중 1명 → 2단계 5명 중 범인 1명(범인만 거짓말) → 3단계 5명 중 2명.</li>
<li>답은 늘 하나뿐이에요. <b>세 번 틀리면</b> 실패예요.</li>
<li>세 단계를 <b>4분</b> 안에 풀면 성공. 힌트는 한 번(정직한 사람 하나를 알려 줘요).</li></ol>`,
  intro:{kick:'PUZZLE 06',slides:[
    {art:`<div class="tcard"><div class="kick">PUZZLE 06</div><div class="tt serif">거짓말쟁이 찾기</div><div class="ts">RETRY ROOM · 혼자 풀기</div><div class="ln2"></div></div>`,line:'재도전 방입니다. 이번 퍼즐은 거짓말쟁이 찾기입니다.'},
    {art:`<div class="liar-demo">${lrDemo('민준',LR_C[0],'서연의 말은 사실이에요.','정직','liar-ok')}${lrDemo('서연',LR_C[1],'도윤은 거짓말을 하고 있어요.','정직','liar-ok')}</div>`,line:'정직한 사람은 참말만, 거짓말쟁이는 거짓말만 합니다.',memo:'말 하나하나가 참인지 거짓인지가 단서입니다.'},
    {art:`<div class="liar-demo">${lrDemo('도윤',LR_C[2],'민준과 서연은 둘 다 거짓말쟁이예요.','거짓','liar-on')}</div>`,line:'누군가를 거짓말쟁이라고 가정해 보고, 모두의 말이 맞아떨어지는지 따져 보십시오.',memo:'거짓말쟁이가 한 명뿐이라면 도윤의 말은 참일 수 없습니다. 그러니 도윤이 거짓말쟁이입니다.'},
    {art:`<div class="tlw"><div class="tl"><span>1단계 4명 중 1명</span>›<span>2단계 범인 1명</span>›<span>3단계 5명 중 2명</span></div><div class="tlb">제한 4분 · 세 번 틀리면 실패 · 힌트 1회</div></div>`,line:'세 단계를 4분 안에 모두 맞히면 재도전 성공입니다.',memo:'2단계에서는 범인 혼자만 거짓말을 합니다. 세 번 틀리면 실패입니다.'},
    {art:`<div class="liar-demo">${lrDemo('하은',LR_C[3],'범인은 지호 아니면 수아예요.','')}${lrDemo('지호',LR_C[4],'범인은 하은이에요.','범인','liar-on')}</div>`,line:'거짓말쟁이라고 생각하는 사람을 누르고, 답하기를 누르십시오.',memo:'힌트를 누르면 정직한 사람 하나를 알려 드립니다.'},
    {art:`<div class="tcard"><div class="kick">PUZZLE 06</div><div class="tt serif">답은 하나</div><div class="ts">정직 · 거짓 · 범인</div><div class="ln2"></div></div>`,line:'그럼, 게임을 시작하겠습니다.'},
  ]},
  css:`
.liar-demo{display:flex;flex-direction:column;gap:7px;width:min(300px,100%)}
.liar-st{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin:4px 2px 8px}
.liar-lv{font-size:12.5px;color:var(--mu);font-weight:700;white-space:nowrap}
.liar-tg{min-width:0;font-size:13px;color:var(--gold2);font-weight:800;text-align:right}
.liar-list{display:flex;flex-direction:column;gap:6px}
.liar-p{display:flex;align-items:center;gap:9px;width:100%;min-height:52px;padding:6px 10px;border-radius:12px;border:1px solid rgba(255,255,255,.09);background:#15151a;color:var(--tx,#ece6d8);text-align:left;font:inherit;position:relative;transition:border-color .2s,background .2s}
.liar-p .mono{flex:none;width:30px;height:30px;font-size:14px}
.liar-tx{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;line-height:1.3}
.liar-tx b{font-size:12.5px;color:var(--gold2)}
.liar-tx q{font-size:13.5px;quotes:'“' '”';word-break:keep-all;overflow-wrap:anywhere}
.liar-tag{flex:none;font-style:normal;font-size:11.5px;font-weight:900;padding:3px 7px;border-radius:6px;border:1.5px solid;transform:rotate(-6deg)}
.liar-p.liar-on{border-color:var(--red);background:linear-gradient(90deg,rgba(224,87,77,.16),#15151a 70%)}
.liar-p.liar-on .liar-tag{color:var(--red);border-color:var(--red);animation:liar-stamp .25s}
.liar-p.liar-ok{border-color:rgba(120,200,140,.5)}
.liar-p.liar-ok .liar-tag{color:var(--grn);border-color:var(--grn)}
.liar-list.liar-clear .liar-p.liar-on{border-color:var(--grn);background:linear-gradient(90deg,rgba(120,200,140,.16),#15151a 70%)}
.liar-list.liar-hot{border-radius:12px;animation:liar-hot 1s infinite}
.liar-talk{margin-top:10px}.liar-talk .talk{height:auto;min-height:52px;justify-content:center}.liar-talk .ln:not(:last-child){display:none}
@keyframes liar-stamp{0%{transform:rotate(-6deg) scale(1.25);opacity:0}100%{transform:rotate(-6deg);opacity:1}}
@keyframes liar-hot{50%{box-shadow:0 0 0 2px var(--red),0 0 18px rgba(224,87,77,.45)}}`,
  async play(ctx){
    const S=lrNew(ctx.R),N=S.st.length;let left=Math.round(LR_T*(ctx.players[0].tm||1)),hints=1,lock=true,over=false,fin=null,pick=[],ok1=[];
    ctx.body.innerHTML=`<div class="liar-st"><span class="liar-lv"></span><span class="liar-tg"></span></div><div class="liar-list"></div><div class="liar-talk"></div>`;
    const q=s=>ctx.body.querySelector(s),list=q('.liar-list');
    q('.liar-talk').appendChild(ctx.talk);
    const P=()=>S.st[Math.min(S.k,N-1)],word=()=>P().kind==='K'?'범인':'거짓';
    const tick=()=>ctx.pill(`${mmss(Math.max(0,left))} · ${'♥'.repeat(LR_LIFE-S.miss)}`); // 단계는 본문 윗줄에(제목이 두 줄로 꺾이지 않게)
    const draw=()=>{const p=P();
      q('.liar-lv').textContent=`${S.k+1}단계`;q('.liar-tg').textContent=lrHead(p);
      list.innerHTML=p.says.map((x,i)=>{const on=pick.includes(i),ok=ok1.includes(i),nm=p.names[i];
        return`<button class="liar-p${on?' liar-on':ok?' liar-ok':''}" data-i="${i}" aria-pressed="${on}" aria-label="${esc(nm)}: ${esc(lrText(x,p.names))}${on?' ('+word()+'로 고름)':''}">${mono({name:nm,c:LR_C[i%LR_C.length]})}<span class="liar-tx"><b>${esc(nm)}</b><q>${esc(lrText(x,p.names))}</q></span>${on?`<em class="liar-tag">${word()}</em>`:ok?'<em class="liar-tag">정직</em>':''}</button>`}).join('');
      const sb=ctx.bar.querySelector('[data-a="go"]'),hb=ctx.bar.querySelector('[data-a="hint"]');
      if(sb){sb.disabled=lock||pick.length!==p.k;sb.textContent=pick.length===p.k?'답하기':`${p.k-pick.length}명 더 고르기`}
      if(hb){hb.disabled=!hints||lock;hb.textContent=hints?'힌트 1':'힌트 끝'}};
    const tap=i=>{if(lock)return;const p=P();
      if(pick.includes(i))pick=pick.filter(x=>x!==i);else{if(pick.length>=p.k)pick.shift();pick.push(i);ok1=ok1.filter(x=>x!==i)}
      draw()};
    const stageSay=()=>{const p=P();ctx.say(null,p.kind==='K'?`${S.k+1}단계입니다. 범인 한 명만 거짓말을 합니다. 범인을 찾으십시오.`:`${S.k+1}단계입니다. ${p.n}명 중 거짓말쟁이 ${p.k}명을 찾으십시오.`)};
    const submit=async()=>{const p=P();if(lock||pick.length!==p.k)return;
      if(!lrCheck(p,pick)){S.miss++;tick();const life=LR_LIFE-S.miss;pick=[];
        if(!life){over=true;lock=true;draw();fin(false);return}
        ctx.flash('오답','bad',`남은 기회 ${life}번`);ctx.say(null,`틀렸습니다. 남은 기회는 ${life}번입니다. 다시 따져 보십시오.`);draw();return}
      lock=true;draw();list.classList.add('liar-clear');
      const names=pick.map(i=>p.names[i]).join(', ');
      ctx.flash(S.k+1<N?'정답':'성공','good',S.k+1<N?`${names} — ${word()}`:`${mmss(left)} 남기고 풀었습니다`);
      ctx.say(null,`정답입니다. ${p.kind==='K'?'범인은':'거짓말쟁이는'} ${names}입니다.`);
      if(S.k+1>=N)over=true; // 마지막 정답이면 축하 중에 시계가 0이 돼 실패로 바뀌지 않게 먼저 멈춤(12-18 점검 4번)
      await ctx.wait(1700);list.classList.remove('liar-clear');
      S.k++;pick=[];ok1=[];
      if(S.k<N){lock=false;tick();draw();stageSay()}else{over=true;fin(true)}};
    const useHint=()=>{if(lock||!hints)return;const p=P(),c=p.W.map((w,i)=>w||ok1.includes(i)?-1:i).filter(i=>i>=0);if(!c.length)return;
      hints=0;const i=c[Math.floor(ctx.R()*c.length)];ok1.push(i);pick=pick.filter(x=>x!==i);draw();
      ctx.say(null,`힌트입니다. ${jo(p.names[i],'은','는')} 정직합니다. 그 말은 사실입니다.`)};
    list.onclick=e=>{const t=e.target.closest('button[data-i]');if(t)tap(+t.dataset.i)};
    ctx.bar.innerHTML='<button class="btn ghost" data-a="hint">힌트 1</button><button class="btn" data-a="go" disabled>답하기</button>';
    ctx.bar.children[0].onclick=useHint;ctx.bar.children[1].onclick=submit;
    draw();tick();
    ctx.card({kick:'PUZZLE 06',big:'거짓말쟁이 찾기',sm:'세 단계 · 제한 4분'});
    await ctx.wait(1900);
    lock=false;draw();stageSay();
    const ok=await new Promise(res=>{fin=res;
      (async()=>{while(!over){await ctx.clock(1000);if(over)return;left--;tick();
        if(left===10){list.classList.add('liar-hot');ctx.say(null,'10초 남았습니다.')}
        if(left<=0){over=true;lock=true;draw();res(false)}}})();
      if(ctx.auto)(async()=>{ // 자동 시험: 1단계는 정직한 사람을 골라 한 번 틀린 뒤 맞히고, 2단계는 힌트를 쓰고 맞힌다
        const step=()=>ctx.wait(300),ans=()=>P().W.map((w,i)=>w?i:-1).filter(i=>i>=0);
        await step();tap(P().W.indexOf(false));await step();await submit();
        for(let k=0;k<N&&!over;k++){while(lock&&!over)await ctx.wait(200);if(over)break;
          if(S.k===1&&hints){await step();useHint()}
          for(const i of ans()){await step();if(!pick.includes(i))tap(i)}
          await step();await submit()}
      })();
    });
    ctx.bar.innerHTML='';list.classList.remove('liar-hot');
    const why=S.miss>=LR_LIFE?'세 번 틀렸습니다':'시간이 다 됐습니다';
    if(!ok)ctx.flash('실패','bad',why);
    ctx.say(null,ok?'세 단계를 모두 풀었습니다. 재도전 성공입니다.':why+'.');
    await ctx.wait(1300);
    ctx.done({order:['me'],solved:ok,score:{me:ok?Math.max(0,left):0},unit:'초',
      mine:[['푼 단계',`${Math.min(S.k,N)}/${N}`],['남은 시간',`${ok?Math.max(0,left):0}초`],['틀린 답',`${S.miss}번`],['힌트',hints?'안 씀':'1회']],review:lrReview(S),
      note:ok?'':S.k?`${Math.min(S.k,N)}단계까지 풀었습니다. 다음엔 풀 수 있습니다.`:why+'. 다음엔 풀 수 있습니다.'});
  }
});
})();
