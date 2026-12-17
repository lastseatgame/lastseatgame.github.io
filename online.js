// 친구와 온라인 — 「마지막 의자」를 친구와 함께(방 만들기 · 빈 방 바로 입장 · 코드로 입장 · 열린 방 목록은 로비를 열면 바로, 5개씩 넘겨 봄). 빈 자리는 봇이 앉는다.
// 방장 기기가 심판: 봇 판단·판정을 방장 기기에서 CORE(index.html)로 하고, 방 문서 rooms/{코드}의 g(글자 묶음)에 '공개해도 되는 것'만 쓴다.
// 다른 사람은 rooms/{코드}/p/{내 uid}에 이름·선언·'골랐음'만, 고른 의자는 rooms/{코드}/k/{내 uid}(본인·방장만 읽음)에 쓴다.
// github.io 주소나 ?fb에서만 켠다(파일로 여는 화면 시험엔 안 뜬다).
// ?olfake = 파이어베이스 없이 이 기기 혼자 방장으로 여는 화면 시험(쓰기를 바로 되돌려 받는다)

// CORE START — 화면과 상관없는 규칙·검사(시험 sim/online.test.js가 index.html·account.js CORE와 이어 붙여 읽는다)
// 방 코드: 헷갈리는 글자(0 O 1 I L 2 Z 5 S 6 8 B) 뺀 24자 중 4자
const OL_CH='ACDEFGHJKMNPQRTUVWXY3479',OL_MAX=8,OL_T=20;
// 하트비트 5초마다 · 15초 끊기면 방장이 나간 것 · 빈 방 찾기는 2분, 방 목록은 1분 안에 살아 있던 방만 · 마감 뒤 1.2초 기다림 · 공개 5.5초 · 탈락 창 7초
const OL_HB=5000,OL_GONE=15000,OL_LIVE=120000,OL_LIST=60000,OL_GRACE=1200,OL_SHOW=5500,OL_ELIM=7000;
// 사람 자리 색: 금색(방장, 나와 같음) + 방 코드로 섞은 봇 색 순서. 판에는 사람 색과 겹치는 봇이 빠지고 나머지가 앉는다
// → 8자리가 늘 서로 다른 8색, 대기실 색 = 판 색(12-07 비슷한 색 정리)
function olCols(code){let h=0;for(const ch of String(code))h=(h*31+ch.charCodeAt(0))>>>0;return['#ecd29a',...shuffle(BOTS.map(b=>b.c),rng(h))]}
const OL_RE=new RegExp('^['+OL_CH+']{4}$'),OL_ID=/^[A-Za-z0-9]{1,40}$/;
const olCode=R=>Array.from({length:4},()=>OL_CH[Math.floor(R()*OL_CH.length)]).join('');
const olOkCode=s=>typeof s==='string'&&OL_RE.test(s);
// 방 비밀번호: 숫자 4~8자리(바깥 입력이라 모양부터 검사). 방 문서엔 lk(잠김)만, 번호는 rooms/{코드}/x/pw(아무도 못 읽음)에 두고
// 들어오는 사람이 rooms/{코드}/j/{내 uid}에 적으면 보안 규칙이 맞춰 본다(firestore.rules)
const olOkPw=s=>typeof s==='string'&&/^[0-9]{4,8}$/.test(s);
// 들어갈 수 있는 방: 대기 중·공개·자리 남음·live(기본 2분) 안에 하트비트 있는 방, 사람 많은 순(같으면 최근 것)
function olOpenRooms(list,now,live=OL_LIVE){
  return list.filter(r=>r&&olOkCode(r.id)&&r.st==='wait'&&r.pub===true&&Number.isInteger(r.n)&&r.n>=1&&r.n<OL_MAX&&Number.isFinite(r.hb)&&now-r.hb<live)
    .sort((a,b)=>b.n-a.n||b.hb-a.hb);
}
// 빈 방 바로 입장: 그중 비밀번호 없는 첫 방
function olPickRoom(list,now){const ok=olOpenRooms(list,now).filter(r=>!r.lk);return ok.length?ok[0].id:null}// 비밀번호 방은 목록에만
// 로비 '지금 온라인'(12-08 살아 있는 로비): live 안에 하트비트 있는 방의 사람 수 합(대기·게임 중·비공개 모두). 방 목록을 부를 때 이미 받은 문서라 읽기·쓰기가 늘지 않는다
// shortcut: 로비만 보는 사람·혼자 하는 사람은 못 셈, 정확히 세려면 접속 문서(규칙 게시·사람마다 쓰기 필요)
function olOnline(list,now,live=OL_LIST){return list.filter(r=>r&&olOkCode(r.id)&&Number.isInteger(r.n)&&r.n>=1&&r.n<=OL_MAX&&Number.isFinite(r.hb)&&now-r.hb<live).reduce((a,r)=>a+r.n,0)}
// 판 화면 사람 자리 상태(12-08 상대 상태 표시): 이미 받은 값만 씀(쓰기 없음). d=그 사람 참가자 문서(없으면 방을 나감),
// away=지난 라운드에 시간 안에 안 고름·방장 하트비트가 늦음. 봇이 대신 맡은 자리(hu 0)도 자리 비움
function olSt(V,p,d,away){
  if(!p.alive||!(V.ph==='talk'||V.ph==='shut'))return'';
  if(!p.hu||!d)return'자리 비움';
  return d.r===V.rk&&d.d?'냄':away?'자리 비움':'고르는 중';
}
// 참가자 문서 p(다른 사람이 쓴 값) 검사: 이름·라운드 번호·선언(-1=안 함)·이 라운드에 골랐는지·시각(ms)
const olI=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
function olP(d){
  return d&&typeof d.nm==='string'&&NICK_RE.test(d.nm)&&olI(d.r,0,1e5)&&olI(d.a,-1,OL_MAX-1)&&typeof d.d==='boolean'&&Number.isFinite(d.t)?{nm:d.nm,r:d.r,a:d.a,d:d.d,t:d.t,...olM(d)}:null;
}
// 고른 의자 문서 k(방장만 읽음) 검사: 라운드 번호·의자
// m: 연습장 게임에서 보낸 값(글 400자까지, 내용은 pxIn이 다시 검사). 없으면 안 붙임
const olM=d=>typeof d.m==='string'&&d.m.length<=400?{m:d.m}:{};
const olK=d=>d&&olI(d.r,0,1e5)&&olI(d.k,0,OL_MAX-1)?{r:d.r,k:d.k,...olM(d)}:null;
// 자리 순서: 방장 먼저, 그다음 들어온 순
function olOrder(PD,host){return Object.keys(PD).sort((a,b)=>(b===host)-(a===host)||PD[a].t-PD[b].t||(a<b?-1:1)).map(id=>({id,nm:PD[id].nm}))}
// 사람(hs=[{id,name}]) + 빈 자리 봇. 사람은 type 'human'(CORE는 봇처럼 계획만 세우고 선언·고르기는 안 함)
function olNewGame(R,hs,cols){
  cols=cols||olCols('');const used=cols.slice(0,hs.length),S=newGame(R,null,shuffle(BOTS.filter(b=>!used.includes(b.c)).map(b=>b.id),R).slice(0,OL_MAX-hs.length));
  S.P.unshift(...hs.map((h,i)=>({id:h.id,name:h.name,c:cols[i%cols.length],type:'human',alive:true,stage:0,total:0,sits:0,hits:0,made:0,kept:0})));
  return S;
}
// 방장 심판 상태 H. 시각은 모두 서버 시각(ms). rk=라운드 번호(판이 바뀌어도 이어서 늘림 → 지난 판 선택과 안 섞임)
// wa=탈락 뒤 관전(방장이 대기실에서 켜고 끔): 사람이 모두 떨어져도 봇끼리 남은 판을 그대로 보여 준다(끄면 바로 계산)
function olStart(R,hs,now,rk,wa,cols){const H={R,S:olNewGame(R,hs,cols),rk:rk||0,miss:{},wa:!!wa};olRound(H,now);return H}
// 봇만 남은 판인지 · 관전 중 건너뛰기: 자리에 있던 사람 중 아직 방에 있는 사람 n, 누른 사람 k.
// 누름 표시는 참가자 문서의 '라운드 0 + 선언 7 + 골랐음'(판 중엔 아무도 라운드 0을 안 쓰고, 대기실 '준비 완료'는 선언 -1 → 서버 규칙 칸을 늘리지 않음)
const olBotsOnly=S=>alive(S).length>1&&!alive(S).some(p=>p.type==='human');
function olSkip(S,PD){const hs=S.P.filter(p=>p.type==='human'&&PD[p.id]);return{k:hs.filter(p=>olSk(PD[p.id])).length,n:hs.length}}
const olSk=d=>d.r===0&&d.a===7&&d.d===true;
// 라운드 시작: CORE startRound + 봇 대사·고르는 시각(오프라인 round()와 같은 간격)
function olRound(H,now){
  const S=H.S,R=H.R,lines=startRound(S),said={};let at=now+1500;
  Object.assign(H,{rk:H.rk+1,ph:'talk',pk:{},ln:[],bl:{},ms:[],cv:[],last:null,el:null,dl:now+OL_T*1000+1000});
  for(const l of lines){at+=900+R()*1500;H.ln.push({id:l.id,tx:l.text,at:Math.round(at),a:S.ann[l.id]!=null?S.ann[l.id]:-1});said[l.id]=at}
  for(const p of alive(S))if(p.type!=='human')H.bl[p.id]=Math.round(now+Math.min(OL_T*1000-2500,Math.max((said[p.id]||now)-now+1300,3000+R()*13000)));
}
// 사람이 모두 골랐거나 마감: 아직 안 고른 봇이 한 명씩(0.6~1초) 고르고 공개(오프라인 sit()과 같은 연출)
function olClose(H,now){
  const ids=shuffle(Object.keys(H.bl).filter(id=>H.bl[id]>now),H.R);let at=now+300;
  for(const id of ids){at+=600+H.R()*400;H.bl[id]=Math.round(at)}
  H.rv=Math.round(at+700);H.ph='shut';
}
function olBot(H,p,now){p.type='calc';H.cv.push(p.id);if(H.ph==='talk'&&H.bl[p.id]==null)H.bl[p.id]=Math.round(now+1000)}
// 방장 한 걸음(0.25초마다). PD=검사한 참가자 문서 p, KD=고른 의자 문서 k. 공개 상태가 바뀌면 true(방 문서에 다시 쓴다)
function olTick(H,now,PD,KD){
  const S=H.S,al=alive(S);let ch=false;
  // 관전 중(봇만 남음) 방에 있는 사람이 모두 건너뛰면 남은 판은 바로 계산
  if(H.wa&&H.ph!=='end'&&olBotsOnly(S)){const k=olSkip(S,PD);if(k.k===k.n){finishRest(S);Object.assign(H,{ph:'end',rank:ranking(S),ln:[],bl:{},last:null,el:null});return true}}
  if(H.ph==='talk'||H.ph==='shut'){
    for(const p of al)if(p.type==='human'){const d=PD[p.id],k=KD[p.id];
      if(!d){olBot(H,p,now);ch=true;continue}// 방을 나감 → 바로 봇
      if(H.ph==='talk'&&d.r===H.rk&&H.pk[p.id]==null&&S.ann[p.id]==null&&d.a>=0&&d.a<S.chairs.length){
        S.ann[p.id]=d.a;H.ln.push({id:p.id,tx:`저는 ${d.a+1}번에 앉을게요.`,at:now,a:d.a});
        let at=now;for(const l of reactLines(S,d.a)){at+=900+H.R()*900;H.ln.push({id:l.id,tx:l.text,at:Math.round(at),a:-1})}
        ch=true}
      if(H.pk[p.id]==null&&k&&k.r===H.rk&&k.k<S.chairs.length)H.pk[p.id]=k.k;// 처음 고른 것으로 끝
    }
    // 봇은 정한 시각에 그때까지 나온 선언을 보고 고른다(고른 뒤 선언은 못 봄)
    for(const p of al)if(H.bl[p.id]!=null&&H.bl[p.id]<=now&&S.lock[p.id]==null)S.lock[p.id]=finalPick(S,p);
    if(H.ph==='talk'&&(al.every(p=>p.type!=='human'||H.pk[p.id]!=null)||now>=H.dl+OL_GRACE)){olClose(H,now);ch=true}
    else if(H.ph==='shut'&&now>=H.rv){
      // 안 고른 사람은 봇 방식으로 앉히고(끊김 대비), 두 라운드 연속이면 그 자리를 봇이 맡는다
      for(const p of al)if(p.type==='human'){
        if(H.pk[p.id]!=null){S.lock[p.id]=H.pk[p.id];H.miss[p.id]=0}
        else{H.ms.push(p.id);if((H.miss[p.id]=(H.miss[p.id]||0)+1)>=2)olBot(H,p,now)}}
      H.last=playRound(S);H.ph='reveal';H.nx=now+OL_SHOW;ch=true}
  }else if(H.ph==='reveal'&&now>=H.nx){
    const r=advance(S);
    if(r.type==='round')olRound(H,now);else{H.ph='elim';H.el={out:r.out.id,snap:r.snap,tie:r.tie};H.nx=now+OL_ELIM}
    ch=true;
  }else if(H.ph==='elim'&&now>=H.nx){
    if(!H.wa&&olBotsOnly(S))finishRest(S);// 관전을 껐으면 사람이 다 빠질 때 나머지는 바로 계산(오프라인과 같음)
    if(alive(S).length>1)olRound(H,now);else Object.assign(H,{ph:'end',rank:ranking(S),ln:[],bl:{}});
    ch=true;
  }
  return ch;
}
// 방 문서 g: 공개해도 되는 것만(봇 계획·고른 값·? 의자 값은 공개 전엔 빼고, 봇 선언은 대사 시각과 함께)
function olPub(H){
  const S=H.S,op=H.ph==='reveal'||H.ph==='elim'||H.ph==='end';
  return JSON.stringify({ph:H.ph,rk:H.rk,dl:H.dl,sn:S.stageNo,rd:S.round,
    P:S.P.map(p=>({id:p.id,name:p.name,c:p.c,hu:p.type==='human'?1:0,alive:p.alive,stage:p.stage,total:p.total,sits:p.sits,hits:p.hits,made:p.made,kept:p.kept})),
    ch:S.chairs.map(c=>({v:c.v,myst:c.myst,thief:!!c.thief,real:op||!c.myst?c.real:null})),
    ln:H.ln,bl:H.bl,an:op?S.ann:{},last:H.ph==='reveal'||H.ph==='elim'?H.last:null,el:H.el,rank:H.rank||null,ms:H.ms,cv:H.cv});
}
// 방 문서 g(방장이 쓴 값)를 화면용으로: 하나라도 모양이 틀리면 null(그 변경은 무시). 내 uid는 'me'로 바꾸고 맨 앞에(내 자리가 판 아래)
function olView(g,U){
  let o;try{o=JSON.parse(g)}catch(e){return null}
  const I=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b,T=v=>I(v,0,9e15),B=v=>typeof v==='boolean',obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v),arr=(v,n)=>Array.isArray(v)&&v.length<=n;
  if(!obj(o)||!['talk','shut','reveal','elim','end'].includes(o.ph)||!I(o.rk,1,1e5)||!T(o.dl)||!I(o.sn,1,OL_MAX+1)||!I(o.rd,1,ROUNDS)||!arr(o.P,OL_MAX)||o.P.length<2)return null;
  const M=id=>id===U?'me':id,P=[];
  for(const p of o.P){
    if(!obj(p)||typeof p.id!=='string'||!OL_ID.test(p.id)||p.id==='me'||typeof p.name!=='string'||!NICK_RE.test(p.name)||typeof p.c!=='string'||!/^#[0-9a-f]{6}$/i.test(p.c)||!B(p.alive)
      ||!['stage','total'].every(k=>I(p[k],-999,9999))||!['sits','hits','made','kept'].every(k=>I(p[k],0,999)))return null;
    P.push({id:M(p.id),name:p.name,c:p.c,hu:p.hu===1?1:0,me:p.id===U,alive:p.alive,stage:p.stage,total:p.total,sits:p.sits,hits:p.hits,made:p.made,kept:p.kept});
  }
  const ids=new Set(P.map(p=>p.id)),W=v=>typeof v==='string'&&ids.has(M(v))?M(v):null;
  if(ids.size!==P.length||!arr(o.ch,OL_MAX)||!o.ch.length)return null;
  const n=o.ch.length,op=['reveal','elim','end'].includes(o.ph),ch=[];
  for(const c of o.ch){
    if(!obj(c)||!B(c.myst)||!B(c.thief)||!(c.myst?c.v===null:I(c.v,0,99))||!(c.real===null?!op&&c.myst:I(c.real,-9,99)))return null;
    ch.push({v:c.v,myst:c.myst,thief:c.thief,real:c.real});
  }
  const ln=[],bl={},an={};
  if(!arr(o.ln,80)||!obj(o.bl)||!obj(o.an)||!arr(o.ms,OL_MAX)||!arr(o.cv,OL_MAX))return null;
  for(const l of o.ln){if(!obj(l)||!(l.id===null||W(l.id))||typeof l.tx!=='string'||!l.tx||l.tx.length>80||!T(l.at)||!I(l.a,-1,n-1))return null;ln.push({id:l.id&&W(l.id),tx:l.tx,at:l.at,a:l.a})}
  for(const[k,v]of Object.entries(o.bl)){if(!W(k)||!T(v))return null;bl[W(k)]=v}
  for(const[k,v]of Object.entries(o.an)){if(!W(k)||!I(v,0,n-1))return null;an[W(k)]=v}
  const ms=o.ms.map(W),cv=o.cv.map(W);if(ms.includes(null)||cv.includes(null))return null;
  let last=null,el=null,rank=null;
  if(o.last!==null){if(!arr(o.last,OL_MAX)||o.last.length!==n)return null;last=[];
    for(const r of o.last){if(!obj(r)||!arr(r.ids,OL_MAX)||!(r.got===null||I(r.got,-99,99)))return null;const rid=r.ids.map(W);if(rid.includes(null))return null;
      last.push({ids:rid,got:r.got,steal:r.steal===true,robbed:r.robbed===true})}}
  if(o.el!==null){if(!obj(o.el)||!W(o.el.out)||!B(o.el.tie)||!arr(o.el.snap,OL_MAX))return null;const snap=[];
    for(const x of o.el.snap){if(!obj(x)||!W(x.id)||!I(x.stage,-999,9999)||!I(x.total,-999,9999))return null;snap.push({id:W(x.id),stage:x.stage,total:x.total})}
    el={out:W(o.el.out),snap,tie:o.el.tie}}
  if(o.rank!==null){if(!arr(o.rank,OL_MAX))return null;rank=o.rank.map(W);if(rank.includes(null))return null}
  if(op&&!last&&o.ph==='reveal'||o.ph==='elim'&&!el||o.ph==='end'&&!rank)return null;
  P.sort((a,b)=>b.me-a.me);
  return{ph:o.ph,rk:o.rk,dl:o.dl,sn:o.sn,rd:o.rd,P,ch,ln,bl,an,last,el,rank,ms,cv};
}
// ── 연습장 게임 온라인(12-13 1단계, 만드는 법 docs/online-practice.md): 방장 기기가 심판, 사람은 자기 폰에서 자기 차례만 넣는다 ──
// 대기실 g = {pg 고른 게임}(없으면 마지막 의자). 판 g = {pg, sd 시드, P 자리[{u 사람 uid}|{b 봇 id}](방장이 첫 자리),
//  L 정해진 값 [[key, 자리(-1=심판), 값]…](끝 OL_PL개만), L0 L[0]의 번호, cv 봇이 맡은 사람 자리}
const OL_PX=['mill','rps','kalah','reversi','tiger','umul','bid4','tug','seize','duel9','bomb','eqguess','pass21','halves','linkduel','flippoker','memcalc','magic','link','knight','fence','tangram','liar','scale','skyline','pixel','auction','bridge','council','market','tablefit','jar','gauge','dots','chicken','dutch','buzzer','bluff','cards3','vault','dice','masque','race','pact','holdem','targetbet'],OL_PL=120,OL_PT=120000;
const olKey=k=>typeof k==='string'&&/^[A-Za-z0-9]{1,16}$/.test(k);
// 남이 쓴 값: 수·짧은 글·참거짓·null, 또는 그것들의 배열(8개까지, 한 겹). 게임 규칙에 맞는지는 게임이 ok로 다시 본다
function olVal(v,d=0){return v===null||typeof v==='boolean'||Number.isFinite(v)||typeof v==='string'&&v.length<=40||d===0&&Array.isArray(v)&&v.length<=8&&v.every(x=>olVal(x,1))}
function olPg(g){try{const o=JSON.parse(g);return o&&OL_PX.includes(o.pg)?o.pg:'chair'}catch(e){return'chair'}}
function pxPub(X){const L=X.L.slice(-OL_PL);return JSON.stringify({pg:X.pg,sd:X.sd,P:X.P,L,L0:X.L.length-L.length,cv:[...X.cv]})}
function pxView(g){
  let o;try{o=JSON.parse(g)}catch(e){return null}
  const I=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
  if(!o||typeof o!=='object'||!OL_PX.includes(o.pg)||!I(o.sd,0,4294967295)||!Array.isArray(o.P)||o.P.length<2||o.P.length>OL_MAX
    ||!Array.isArray(o.L)||o.L.length>OL_PL||!I(o.L0,0,1e6)||!Array.isArray(o.cv)||o.cv.length>OL_MAX)return null;
  const P=[];
  for(const s of o.P){
    if(s&&typeof s.u==='string'&&OL_ID.test(s.u)&&typeof s.nm==='string'&&NICK_RE.test(s.nm))P.push({u:s.u,nm:s.nm});
    else if(s&&typeof s.b==='string'&&BOTS.some(b=>b.id===s.b))P.push({b:s.b});
    else return null;
  }
  if(!P[0].u||new Set(P.map(s=>s.u||s.b)).size!==P.length)return null;
  const n=P.length,L=[];
  for(const e of o.L){if(!Array.isArray(e)||e.length!==3||!olKey(e[0])||!I(e[1],-1,n-1)||!olVal(e[2]))return null;L.push([e[0],e[1],e[2]])}
  if(!o.cv.every(i=>I(i,0,n-1)&&P[i].u))return null;
  return{pg:o.pg,sd:o.sd,P,L,L0:o.L0,cv:o.cv.slice()};
}
// 참가자가 보낸 값 m(p·k 문서, 남이 쓴 글) = [시드, [[key, 값]…]]. 이번 판(시드) 것만, 틀린 줄은 버림
function pxIn(m,sd){let a;try{a=JSON.parse(m)}catch(e){return[]}
  return Array.isArray(a)&&a.length===2&&a[0]===sd&&Array.isArray(a[1])?a[1].slice(-4).filter(e=>Array.isArray(e)&&e.length===2&&olKey(e[0])&&olVal(e[1])):[]}
function pxOut(sd,q){let a=q.slice(-4),m;while((m=JSON.stringify([sd,a])).length>400&&a.length>1)a=a.slice(1);return m}
// 방장: 정해진 값을 공개 줄 L에 올린다. 몰래 고른 값(sec)은 모든 자리가 같은 key를 낼 때까지 hold에 두었다가 자리 순서로 한꺼번에
function pxAdd(X,k,i,v,sec){
  if(!sec){X.L.push([k,i,v]);return}
  const h=X.hold[k]||(X.hold[k]={});h[i]=v;
  if(X.P.some((s,j)=>!(j in h)))return;
  X.P.forEach((s,j)=>X.L.push([k,j,h[j]]));delete X.hold[k];
}
// 숨긴 값(a.hide): 정한 사람 기기와 방장 기기만 안다. a.see(자리 번호)=심판이 정한 숨긴 값을 그 자리 사람에게만 보여 줌.
//  pxKnow: 이 기기(me 자리, host 여부, cv=봇으로 바뀐 자리)가 i 자리 값을 알 수 있나. pxShow: 방장이 그 값을 공개 줄 L에 올리나(see가 남의 사람 자리일 때만)
function pxKnow(a,i,me,host,cv){return!a.hide||host||i===me&&!cv.has(i)||a.see===me}
function pxShow(a,P,u){if(!a.hide)return true;const s=P[a.see];return!!(s&&s.u&&s.u!==u)}
// 퍼즐 겨루기(3단계): 남이 보낸 결과 [풀었나, 남은 초] 검사(0~제한 시간, 못 풀면 0)와 순위(푼 사람 → 남은 초 많은 순, 같으면 시드로 정한 순서 — 모든 기기가 같음)
const pxRes=(v,lim)=>Array.isArray(v)&&v.length===2&&typeof v[0]==='boolean'&&Number.isInteger(v[1])&&v[1]>=0&&v[1]<=lim&&(v[0]||v[1]===0);
function pxRank(rs,sd){const tb=shuffle([...rs.keys()],rng(sd));return[...rs.keys()].sort((a,b)=>rs[b][0]-rs[a][0]||rs[b][1]-rs[a][1]||tb.indexOf(a)-tb.indexOf(b))}
// 4단계(3명 이상): 심판이 남의 사람 자리에만 보여 주는 값(see)은 방 문서에 그대로 실으면 다른 친구도 읽는다.
//  그래서 그 사람이 판 시작에 k(본인·방장만 읽음)로 보낸 열쇠(128비트, 16진 32자)로 잠가 올린다. 잠그기 = ChaCha20 키 흐름 XOR, nonce = 값 이름(판 안에서 하나)
function pxCC(k,c,n){// ChaCha20 블록(RFC 8439): k 키 8단어, c 블록 번호, n nonce 3단어 → 16단어
  const s=[0x61707865,0x3320646e,0x79622d32,0x6b206574,...k,c,...n],x=s.slice();
  const Q=(a,b,c,d)=>{for(const[p,q,r,t]of[[a,b,d,16],[c,d,b,12],[a,b,d,8],[c,d,b,7]]){x[p]=x[p]+x[q]|0;x[r]^=x[p];x[r]=x[r]<<t|x[r]>>>32-t}};
  for(let i=0;i<10;i++){Q(0,4,8,12);Q(1,5,9,13);Q(2,6,10,14);Q(3,7,11,15);Q(0,5,10,15);Q(1,6,11,12);Q(2,7,8,13);Q(3,4,9,14)}
  return x.map((v,i)=>v+s[i]>>>0);
}
const pxKyOk=v=>typeof v==='string'&&/^[0-9a-f]{32}$/.test(v),PX_B64='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function pxXor(K,name,b){// 이름 16자(영문·숫자)를 글자당 6비트로 nonce 3단어(5자씩) + 블록 번호 단어 위쪽(16번째 글자)에
  const kw=[0,1,2,3].map(i=>parseInt(K.slice(i*8,i*8+8),16)).concat([0,0,0,0]),cd=i=>i<name.length?PX_B64.indexOf(name[i]):63,n=[0,0,0];
  for(let i=0;i<15;i++)n[i/5|0]=n[i/5|0]*64+cd(i);
  for(let j=0;j<b.length;j+=64){const z=pxCC(kw,(j>>6)+cd(15)*256,n);for(let i=j;i<Math.min(b.length,j+64);i++)b[i]^=z[(i-j)>>2]>>>8*((i-j)&3)&255}
}
// 잠근 값 = 글 조각 배열(40자씩, 8개까지 — 남이 쓴 값 모양 olVal에 맞음). 풀 때 틀리면 undefined(받은 쪽 ok에서 걸림)
function pxLock(K,name,v){const b=new TextEncoder().encode(JSON.stringify(v));if(b.length>240)throw new Error('see 값이 너무 김 '+name);
  pxXor(K,name,b);let s='';for(let i=0;i<b.length;i+=3){const t=b[i]<<16|(b[i+1]||0)<<8|(b[i+2]||0);s+=[18,12,6,0].map(q=>PX_B64[t>>q&63]).slice(0,Math.min(4,b.length-i+1)).join('')}
  const o=[];for(let i=0;i<s.length;i+=40)o.push(s.slice(i,i+40));return o}
function pxOpen(K,name,c){try{if(!Array.isArray(c)||!c.length||c.some(x=>typeof x!=='string'))return;const s=c.join(''),b=[];
  for(let i=0;i<s.length;i+=4){const q=[...s.slice(i,i+4)].map(ch=>PX_B64.indexOf(ch));if(q.some(x=>x<0))return;const t=(q[0]<<18)|(q[1]<<12)|((q[2]||0)<<6)|(q[3]||0);
    b.push(t>>16&255);if(q.length>2)b.push(t>>8&255);if(q.length>3)b.push(t&255)}
  const u=Uint8Array.from(b);pxXor(K,name,u);return JSON.parse(new TextDecoder().decode(u))}catch(e){}}
// CORE END

(()=>{
const FAKE=/[?&]olfake\b/.test(location.search),FB=/[?&]fb\b/.test(location.search);
if(!FAKE&&!FB&&!/github\.io$/.test(location.hostname))return;
const F=FAKE?{room:null,p:{},k:{}}:null;// 가짜 저장소(화면 시험)
let db=null,U='',C=null,busy=false;// C = 지금 들어간 방
const now=()=>Date.now()+(C&&C.skew||0);// 서버 시각 어림(기기 시계 차이 보정)
const SV=()=>firebase.firestore.FieldValue.serverTimestamp(),ms=t=>t&&t.toMillis?t.toMillis():NaN;
const rref=code=>db.doc('rooms/'+code),sub=(c,id)=>rref(C.code).collection(c).doc(id||U);
const warn=e=>console.warn('online',e&&e.code||e);
// 대기실 준비: 방장이 아니면 규칙 소개를 닫아야 준비(p.d=true, 라운드 번호 0 — 판의 라운드는 1부터라 안 섞임)
const rdy=id=>id===C.hostId||!!(C.PD[id]&&C.PD[id].d&&C.PD[id].r===0);
const ready=()=>{if(C&&!C.host&&!C.V)my({d:true})};

document.head.insertAdjacentHTML('beforeend',`<style>
.olp{margin:0;font-size:13px;color:var(--mu);line-height:1.5}
.olwait{flex:none;padding:2px 8px;border-radius:9px;border:1px solid rgba(91,191,138,.5);background:rgba(91,191,138,.12);color:var(--grn);font-size:11px;font-weight:800;letter-spacing:0;text-transform:none}
.ollive{display:flex;align-items:center;gap:7px;margin:6px 0 0;font-size:12.5px;color:var(--mu)}.ollive b{color:var(--tx);font-variant-numeric:tabular-nums}
.ollive i{flex:none;width:7px;height:7px;border-radius:50%;background:var(--grn);box-shadow:0 0 8px var(--grn);animation:blink 1.6s infinite}
/* 판 위 사람 자리 상태: 얼굴 동그라미 아래쪽에 겹친 꼬리표(자리 크기·위치는 그대로) */
.ost{position:absolute;left:50%;bottom:-4px;transform:translateX(-50%);z-index:3;padding:0 5px;border-radius:8px;border:1px solid rgba(203,165,94,.55);background:#0e0e12;color:var(--gold2);font-size:11px;font-weight:800;line-height:14px;white-space:nowrap}
.ost:empty{display:none}.ost[data-s=d]{background:var(--grn);border-color:var(--grn);color:#0b0b0e}.ost[data-s=a]{background:#26262c;border-color:rgba(255,255,255,.22);color:#cfc8ba}
.seat.away .av{border-style:dashed;box-shadow:none;color:#8e8a80}
.olbs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:12px}.olbs .btn{padding:12px 6px;font-size:14.5px}
.olf{display:flex;gap:8px;margin-top:8px}
.olf input{flex:1;min-width:0}
.olf input,.olpw input{min-height:46px;padding:0 12px;border-radius:6px;border:1px solid rgba(203,165,94,.38);background:#0b0b0f;color:var(--gold2);font-size:17px;font-weight:800;letter-spacing:.24em;text-transform:uppercase;-webkit-user-select:text;user-select:text}
.olf input::placeholder,.olpw input::placeholder{letter-spacing:0;font-size:14px;font-weight:600;color:#6f695e;text-transform:none}
.olf input:focus,.olpw input:focus{outline:2px solid var(--gold);outline-offset:1px}
.olf .btn{flex:none;padding:0 14px;font-size:14.5px}
.olmsg{min-height:18px;margin-top:8px;font-size:12.5px;color:var(--gold2)}
.olcd{text-align:center}
.olcode{margin:6px 0 12px;font-family:"Noto Sans KR","Apple SD Gothic Neo",sans-serif;font-size:48px;font-weight:900;line-height:1.1;letter-spacing:.3em;padding-left:.3em;background:linear-gradient(180deg,#f6e2b0,#b8904c);-webkit-background-clip:text;background-clip:text;color:transparent}
.olcd .btn{width:100%}
.olnet{position:fixed;top:0;left:0;right:0;z-index:60;pointer-events:none;padding:9px 14px calc(9px);padding-top:calc(9px + env(safe-area-inset-top));background:#6b1a24;color:#fff;font-size:13px;font-weight:700;text-align:center;box-shadow:0 6px 18px -6px #000}
.olcb{display:flex;gap:8px}.olcb .btn{flex:1}
.olhid{margin-top:6px;min-height:40px;padding:0 12px;background:none;border:0;color:var(--mu);font:inherit;font-size:12.5px;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
/* 방 설정: 목록 줄 + 오른쪽 스위치(애플 지침 '스위치는 목록 줄 안에서', 크기는 머티리얼 3 — 판 52×32, 손잡이 꺼짐 16·켜짐 24·누름 28) */
.olsw{display:flex;align-items:center;gap:12px;width:100%;min-height:58px;padding:9px 0;border:0;background:none;color:var(--tx);font:inherit;text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}
.olsw+.olsw{border-top:1px solid rgba(203,165,94,.14)}
.olsw-t{flex:1;min-width:0}.olsw-t b{display:block;font-size:14.5px;font-weight:800;color:var(--tx)}.olsw-t small{display:block;margin-top:2px;font-size:12px;line-height:1.4;color:var(--mu)}
.sw{position:relative;flex:none;width:52px;height:32px;border-radius:16px;background-color:rgba(255,255,255,.05);box-shadow:inset 0 0 0 1.5px rgba(203,165,94,.42);transition:background-color .2s cubic-bezier(.2,0,0,1),box-shadow .2s cubic-bezier(.2,0,0,1)}
.sw::after{content:"";position:absolute;top:4px;left:4px;width:24px;height:24px;border-radius:50%;background-color:#857d6e;transform:scale(.667);transition:transform .2s cubic-bezier(.2,0,0,1),background-color .2s cubic-bezier(.2,0,0,1)}
.olsw[aria-checked=true] .sw{background-color:#d6b26a;box-shadow:inset 0 1px 0 rgba(255,255,255,.45),inset 0 -1px 0 rgba(0,0,0,.2),0 0 16px -5px rgba(214,170,92,.8)}
.olsw[aria-checked=true] .sw::after{background-color:#1b1407;transform:translateX(20px)}
.olsw:active .sw::after{transform:scale(1.167)}.olsw[aria-checked=true]:active .sw::after{transform:translateX(20px) scale(1.167)}
.oll{display:grid;gap:6px;margin-top:8px}
.olr{display:flex;align-items:center;gap:10px;width:100%;min-height:52px;padding:8px 10px;border:1px solid rgba(203,165,94,.28);border-radius:6px;background:rgba(0,0,0,.25);color:var(--tx);font:inherit;text-align:left;cursor:pointer}
.olr:active{background:rgba(203,165,94,.1)}@media (hover:hover){.olr:hover{border-color:rgba(203,165,94,.55)}}
.olr-t{flex:1;min-width:0}.olr-t b{display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.olr-t small{display:block;font-size:12px;color:var(--mu)}
.olr-go{flex:none;font-size:13px;font-weight:800;color:var(--gold2)}
.olnone{margin:0;font-size:12.5px;color:var(--mu);line-height:1.5}
.olh{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:14px}.olh b{font-size:12.5px;letter-spacing:.08em;color:var(--gold2)}
.olrf{min-height:40px;padding:4px 14px;font-size:13px}
.olpg{display:flex;align-items:center;justify-content:center;gap:12px;margin-top:8px}.olpg .btn{min-height:40px;min-width:48px;padding:4px 14px;font-size:15px}.olpg .btn:disabled{opacity:.35}
.olpg span{min-width:48px;text-align:center;font-size:12.5px;color:var(--mu);font-variant-numeric:tabular-nums}
.olurl{margin-top:8px;min-height:17px;font-size:12.5px;color:var(--gold2);word-break:break-all;-webkit-user-select:text;user-select:text}
.olseats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
.ols{display:flex;align-items:center;gap:8px;min-width:0;min-height:48px;padding:7px 8px;border:1px solid rgba(255,255,255,.06);border-radius:5px;background:rgba(0,0,0,.2)}
.ols>div,.ols>.olt{min-width:0}.olkick{width:100%;font:inherit;color:inherit;text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}.olkick .mono{position:relative}.olx{position:absolute;top:-5px;right:-6px;width:15px;height:15px;border-radius:50%;display:grid;place-items:center;font-size:8px;font-weight:800;line-height:1;color:#f3a29a;background:#24161a;border:1px solid rgba(224,87,77,.65)}@media (hover:hover){.olkick:hover{border-color:rgba(224,87,77,.5)}.olkick:hover .olx{color:var(--red)}}.ols b{display:block;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ols small{display:block;font-size:11px;color:var(--gold)}
.ols.e{border-style:dashed;border-color:rgba(255,255,255,.1)}.ols.e b{color:var(--mu);font-weight:700}.ols.e small{color:#6f695e}
#olQuit{width:40px;height:40px}
#room:not([hidden]){display:flex;flex-direction:column;min-height:calc(100vh - 52px);min-height:calc(100dvh - 52px)}#room .bar{margin-top:auto}
.olnote{margin:10px 0 0;font-size:12.5px;color:var(--mu);text-align:center;line-height:1.5}
.olpw{margin-top:12px}.olpw input{width:100%}.olpw-e{min-height:1.5em;margin:6px 0 10px;font-size:13px;color:var(--red)}
.olgm{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
.olgm button{min-width:0;min-height:58px;padding:8px 6px;border:1px solid rgba(203,165,94,.28);border-radius:6px;background:rgba(0,0,0,.25);color:var(--tx);font:inherit;text-align:center;cursor:pointer;-webkit-tap-highlight-color:transparent}
.olgm b{display:block;font-size:13px;line-height:1.3;word-break:keep-all}.olgm small{display:block;margin-top:3px;font-size:11px;line-height:1.3;color:var(--mu);word-break:keep-all}
.olgm [aria-checked=true]{border-color:var(--gold);background:rgba(203,165,94,.16);box-shadow:inset 0 0 0 1px var(--gold)}.olgm [aria-checked=true] b{color:var(--gold2)}
.olgm button:disabled{cursor:default}.olgm button:disabled[aria-checked=false]{opacity:.45}
/* 게임 칸: 모드 2칸 → 단독이면 분류 탭 4개 + 그 분류만 2열 작은 칸(12-17 대표: 47개 한 줄 목록이 너무 길고 서바이벌이 묻힘) */
.olmd{grid-template-columns:1fr 1fr}.olmd button{min-height:54px}.olmd b{font-size:14.5px}
.oltb{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;margin:10px 0 8px}.oltb button{min-width:0;min-height:40px;padding:5px 2px;border:1px solid rgba(255,255,255,.1);border-radius:5px;background:transparent;color:var(--mu);font:inherit;font-size:12.5px;font-weight:700;line-height:1.25;word-break:keep-all;cursor:pointer;-webkit-tap-highlight-color:transparent}.oltb small{display:block;font-size:10.5px;font-weight:400}.oltb [aria-selected=true]{border-color:var(--gold);color:var(--gold2);background:rgba(203,165,94,.12)}
@media (max-width:400px){.oltb .tw{display:none}}
.olls{grid-template-columns:repeat(2,minmax(0,1fr))}.olls button{min-height:44px;padding:5px 6px}.olls b{font-size:12.5px}.olls small{margin-top:1px;font-size:10.5px}
.olsel{margin:10px 0 0;font-size:13px;line-height:1.5;color:var(--tx);text-align:center;word-break:keep-all}
@media (min-width:700px){.olseats{grid-template-columns:repeat(4,minmax(0,1fr))}}
</style>`);
$('#lobby .main-sv').insertAdjacentHTML('afterend',`<div class="sec olb"><h2>친구와 온라인<span class="olwait" id="olWait" hidden></span></h2>
<p class="olp">서바이벌 모드(마지막 의자)와 단독 게임 ${OL_PX.length}개를 친구와 함께.</p><p class="ollive" id="olLive" hidden></p>
<div class="olbs"><button class="btn" type="button" data-ol="make">방 만들기</button><button class="btn ghost" type="button" data-ol="auto">빈 방 바로 입장</button></div>
<form class="olf" novalidate><input name="code" maxlength="4" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="방 코드 4자" aria-label="방 코드"><button class="btn ghost" type="submit">코드로 입장</button></form>
<div class="olh"><b>열린 방</b><button class="btn ghost olrf" type="button" data-ol="list">↻ 새로고침</button></div><div class="oll" id="olList"><p class="olnone">방 목록을 불러오는 중…</p></div><div class="olpg" id="olPg" hidden><button class="btn ghost" type="button" data-ol="pg" data-d="-1" aria-label="이전 목록">‹</button><span id="olPgN"></span><button class="btn ghost" type="button" data-ol="pg" data-d="1" aria-label="다음 목록">›</button></div>
<div class="olmsg" id="olMsg" role="status"></div></div>`);
const PXT={chair:['마지막 의자','3~8명 서바이벌'],mill:['나인 멘스 모리스','1:1 보드'],rps:['선언 가위바위보','1:1 몰래 고르기'],
  kalah:['만칼라','1:1 보드'],reversi:['흑백 뒤집기','1:1 보드'],tiger:['호랑이와 염소','1:1 보드'],umul:['우물고누','1:1 보드'],bid4:['경매 사목','1:1 몰래 걸기'],tug:['칩 줄다리기','1:1 몰래 고르기'],seize:['의자 쟁탈','1:1 동시 이동'],duel9:['숫자 결투','1:1 몰래 고르기'],bomb:['폭탄 상자','1:1 숨기고 열기'],eqguess:['수식 맞히기','1:1 몰래 정답'],pass21:['떠넘기기 21','1:1 카드'],halves:['나누고 고르기','1:1 몰래 보기'],linkduel:['선 잇기 대결','1:1 보드'],flippoker:['뒤집힌 포커','1:1 기억 카드'],memcalc:['기억 계산 버저','1:1 버저'],
  magic:['마방진','2~8명 시간 겨루기'],link:['선 잇기','2~8명 시간 겨루기'],knight:['나이트 투어','2~8명 시간 겨루기'],fence:['울타리','2~8명 시간 겨루기'],tangram:['칠교 실루엣','2~8명 시간 겨루기'],liar:['거짓말쟁이 찾기','2~8명 시간 겨루기'],scale:['가짜 칩 저울','2~8명 시간 겨루기'],skyline:['빌딩 숲','2~8명 시간 겨루기'],pixel:['숫자 그림','2~8명 시간 겨루기'],
  auction:['눈치 경매','3~8명 몰래 입찰'],bridge:['출렁다리','3~8명 몰래 추 올리기'],council:['의자 회의','3~8명 제안·투표'],market:['마감 장터','3~8명 몰래 값 정하기'],
  tablefit:['합석','4~8명 몰래 자리 고르기'],jar:['쌓이는 항아리','3~8명 버티기'],gauge:['모두의 눈금','3~8명 몰래 숫자'],dots:['땅 넓히기','2~6명 보드'],chicken:['정면 승부','2~4명 몰래 카드'],
  dutch:['떨이 경매','3~8명 먼저 누르기'],buzzer:['숫자 조합 버저','2~4명 버저'],
  bluff:['허세 카드','3~8명 엎은 카드'],cards3:['사라진 카드 3장','3~6명 추리'],vault:['비밀 금고','3~6명 비밀번호 추리'],dice:['주사위 거짓말','3~8명 숨긴 주사위'],masque:['가면 무도회','5~8명 숨은 정체'],
  race:['몰래 응원 경주','3~8명 숨긴 응원'],pact:['약속의 잔','4~8명 짝·몰래 고르기'],holdem:['홀덤 한 판','2~4명 카드'],targetbet:['목표 숫자 베팅','2~4명 카드 베팅']};
// 퍼즐(cat puzzle)은 같은 문제 시간 겨루기: 사람 2~8명, 봇 없음. 연습장 게임 자리 수 = 게임 기본 인원(사람이 더 많으면 사람 수, 게임 범위 최대까지)
const pxRc=pg=>!!(GAMES[pg]&&GAMES[pg].cat==='puzzle'),pxRg=pg=>{const g=GAMES[pg]||{},d=g.players||2;return g.range||[d,d]};
const pxCt=pg=>(GAMES[pg]||{}).cat||'main';// 단독 게임 분류 탭(index.html CATS)
const pxN=(pg,n=0)=>pg==='chair'||pxRc(pg)?OL_MAX:Math.min(pxRg(pg)[1],Math.max((GAMES[pg]||{}).players||2,n));
$('#game').insertAdjacentHTML('beforebegin',`<section id="room" class="screen" hidden>
<div class="top"><button class="ib" id="olQuit" type="button" aria-label="나가기">←</button><div class="ttl">친구와 온라인</div><span class="pill" id="olPill"></span></div>
<div class="sec olcd frame"><div class="kick">ROOM CODE</div><div class="olcode" id="olCode"></div><div class="olcb"><button class="btn ghost" id="olCopy" type="button">링크 복사</button><button class="btn ghost" id="olCopyC" type="button">코드 복사</button></div><button class="olhid" id="olHide" type="button" aria-pressed="false">코드 가리기</button><div class="olurl" id="olUrl" role="status"></div></div>
<div class="sec frame" id="olSet" hidden><h2>방 설정</h2><button class="olsw" id="olPub" type="button" role="switch" aria-checked="false"><span class="olsw-t"><b>방 목록에 공개</b><small></small></span><span class="sw" aria-hidden="true"></span></button><button class="olsw" id="olLk" type="button" role="switch" aria-checked="false"><span class="olsw-t"><b>비밀번호</b><small></small></span><span class="sw" aria-hidden="true"></span></button><button class="olsw" id="olWa" type="button" role="switch" aria-checked="true"><span class="olsw-t"><b>탈락 뒤 관전</b><small></small></span><span class="sw" aria-hidden="true"></span></button></div>
<div class="sec frame"><h2>게임</h2><div class="olgm olmd" role="radiogroup" aria-label="모드 고르기"><button type="button" role="radio" aria-checked="false" data-pg="chair"><b>서바이벌 모드</b><small>마지막 의자 · 3~8명</small></button><button type="button" role="radio" aria-checked="false" data-md="px"><b>단독 게임</b><small>게임 하나 · ${OL_PX.length}개</small></button></div>
<div id="olPxW" hidden><div class="oltb" role="tablist" aria-label="게임 분류">${CATS.map(([k,t])=>`<button type="button" role="tab" aria-selected="false" data-ct="${k}">${t}<small></small></button>`).join('')}</div>
<div class="olgm olls" role="radiogroup" aria-label="게임 고르기">${OL_PX.map(id=>`<button type="button" role="radio" aria-checked="false" data-pg="${id}"><b>${PXT[id][0]}</b><small>${PXT[id][1].split(' ')[0]}</small></button>`).join('')}</div></div><p class="olsel" id="olSel"></p><p class="olnote" id="olGmN" hidden></p></div>
<div class="sec frame"><h2 id="olSeatH">자리 8칸</h2><div class="olseats" id="olSeats"></div><p class="olnote" id="olNote"></p></div>
<div class="bar"><button class="btn cta" id="olGo" type="button">시작</button></div></section>`);
const msg=t=>{$('#olMsg').textContent=t||''};
// 연결 끊김 띠(12-08 팬 사이트 '연결 끊김 · 다시 연결하는 중'): 방·판에 있을 때만. 파이어베이스는 다시 이어지면 저절로 따라온다
function netBar(on){let b=$('#olNet');if(!on||!C){if(b)b.remove();return}if(b)return;b=document.createElement('div');b.id='olNet';b.className='olnet';b.setAttribute('role','status');b.textContent='인터넷 연결이 끊겼어요. 다시 연결하는 중…';document.body.appendChild(b)}
addEventListener('offline',()=>netBar(true));addEventListener('online',()=>netBar(false));
const olHid=()=>{try{return localStorage.getItem('ls_olhide')==='1'}catch(e){return false}};

// 파이어베이스(account.js가 켠 앱을 그대로 씀)와 로그인: 계정이면 그 uid, 아니면 손님(익명). 로비를 열 때 방 목록을 부르며 한 번 로그인한다
let connP=null;
// 가입·로그인·로그아웃으로 사용자가 바뀌어도 늘 지금 사용자로 쓴다(12-07: 목록을 손님으로 연 뒤 가입하면 옛 손님 번호로 방을 만들다 막혔음)
async function conn(){
  await(connP||(connP=conn1().catch(e=>{connP=null;throw e})));
  if(FAKE)return;const fa=firebase.auth();if(!fa.currentUser)await fa.signInAnonymously();U=fa.currentUser.uid;
}
async function conn1(){
  if(FAKE){U=(location.search.match(/[?&]olu=([A-Za-z0-9]{1,20})/)||[])[1]||'fakehost0';return}
  for(let i=0;i<75&&!(window.firebase&&firebase.apps&&firebase.apps.length);i++)await new Promise(r=>setTimeout(r,200));
  const fa=firebase.auth();db=db||firebase.firestore();
  if(!fa.currentUser)await new Promise(r=>{const off=fa.onAuthStateChanged(()=>{off();r()})});
  if(!fa.currentUser)await fa.signInAnonymously();
  U=fa.currentUser.uid;
}
function myName(){
  if(CAST[0].name!=='나')return CAST[0].name;
  let n=null;try{n=localStorage.getItem('lastseat_guest')}catch(e){}
  if(!/^손님\d{2}$/.test(n||'')){n='손님'+(10+Math.floor(Math.random()*90));try{localStorage.setItem('lastseat_guest',n)}catch(e){}}
  return n;
}
// 방 문서 쓰기(방장만). 하트비트를 늘 같이 쓴다
function hw(o){
  C.lastW=Date.now();
  if(FAKE){F.nw=(F.nw||0)+1;Object.assign(F.room,o,{hb:Date.now()});const c=C;setTimeout(()=>C===c&&roomData({...F.room},true),20);return}
  rref(C.code).update({...o,hb:SV()}).catch(warn);
}
// 내 참가자 문서 p 쓰기: 라운드가 바뀌었으면 선언·골랐음을 지우고
function my(o){
  const rk=C.V?C.V.rk:0;if(C.my.r!==rk)Object.assign(C.my,{r:rk,a:-1,d:false});Object.assign(C.my,o);
  if(FAKE){F.nw=(F.nw||0)+1;F.p[U]={...C.my,t:Date.now()};const c=C;setTimeout(()=>C===c&&pData(F.p),20);return}
  sub('p').set({...C.my,t:SV()}).catch(warn);
}
// 고른 의자는 따로(k/{내 uid}, 본인·방장만 읽음). 그다음 p에 '골랐음'만 → 다른 사람 화면에 ✓
function myK(k){
  if(FAKE)F.nw=(F.nw||0)+1,F.k[U]={r:C.V.rk,k};else sub('k').set({r:C.V.rk,k,t:SV()}).catch(warn);
  my({d:true});
}
// ts0: 방이 생긴 시각(ms) — 같은 코드 옛 방의 강퇴 기록은 무시하려고
function enter(code,host,ts0){
  C={code,host,ts0,hostId:host?U:'',PD:{},KD:{},room:null,V:null,key:null,rk:0,skew:null,hb:0,lastW:Date.now(),my:{nm:myName(),r:0,a:-1,d:false},said:new Set()};
  try{history.replaceState(null,'',location.pathname+'?'+(FAKE?'olfake&':FB?'fb&':'')+'room='+code)}catch(e){}
  if(FAKE){const c=C;setTimeout(()=>C===c&&roomData({...F.room},true),20)}
  else{const r=rref(code);
    C.un=[r.onSnapshot({includeMetadataChanges:true},s=>{
      if(!s.exists){if(!s.metadata.fromCache)roomData(null);return}
      const d=s.data({serverTimestamps:'estimate'});
      roomData({st:d.st,host:d.host,hb:ms(d.hb),n:d.n,pub:d.pub,lk:d.lk===true,g:typeof d.g==='string'?d.g:''},!s.metadata.hasPendingWrites&&!s.metadata.fromCache);
    },e=>{warn(e);leave('연결이 끊겼어요.')}),
    r.collection('p').onSnapshot(q=>{const o={};q.forEach(x=>{const d=x.data({serverTimestamps:'estimate'});o[x.id]={...d,t:ms(d.t)}});pData(o)},warn)];
    if(host)C.un.push(r.collection('k').onSnapshot(q=>{const o={};q.forEach(x=>o[x.id]=x.data());kData(o)},warn));
    // 방장이 나를 내보내면 b/{내 uid}가 생긴다(이 방이 생긴 뒤 기록만) → 로비로
    else C.un.push(r.collection('b').doc(U).onSnapshot(s=>{if(s.exists&&!(ms(s.data({serverTimestamps:'estimate'}).t)<C.ts0))leave('방장이 이 방에서 내보냈어요.')},warn));}
  C.iv=setInterval(tick,250);
  msg('');roomView();show('room');
}
async function make(pub){
  msg('방을 만드는 중…');await conn();
  if(FAKE){F.room={st:'wait',host:U,hb:Date.now(),n:1,pub,g:''};enter('TEST',true);my({});return}
  for(let i=0;i<6;i++){const code=olCode(Math.random);
    // 이미 있는 코드면(남의 방) 규칙이 막는다 → 다른 코드로
    try{await rref(code).set({st:'wait',host:U,ts:SV(),hb:SV(),n:1,pub,g:''})}catch(e){if(e&&e.code==='permission-denied')continue;throw e}
    enter(code,true);my({});return}
  msg('지금은 방을 만들 수 없어요. 조금 뒤 다시 해 주세요');
}
// pw: 비밀번호 창에서 넣은 값(없으면 잠긴 방일 때 창을 연다)
async function join(code,pw){
  msg('방에 들어가는 중…');await conn();
  if(FAKE){const r=(F.list||[]).find(x=>x.id===code);if(r&&r.lk&&pw!==r.pw)return msg(''),pwDlg(code,pw==null?'':'비밀번호가 달라요');if(F.room&&F.room.host!==U){enter(code,false,0);my({d:true});return}return make(false)}// 남의 가짜 방(두 기기 시험 sim/play-practice.js가 옮겨 줌)엔 규칙 소개 없이 준비 완료로
  const s=await rref(code).get();
  if(!s.exists)return msg('방을 찾지 못했어요. 코드를 확인해 주세요');
  const d=s.data(),inGame=d.st==='play'&&(olView(d.g,U)||{P:[]}).P.some(p=>p.me);
  if(d.host===U&&d.st!=='wait'){bye({code,host:true,PD:{},KD:{}});return msg('끊긴 방이라 닫았어요. 새로 만들어 주세요')}// shortcut: 방장이 새로 고침하면 판을 못 이어 감, 필요하면 g에 심판 상태를 숨겨 저장
  if(d.host!==U&&Date.now()-ms(d.hb)>OL_LIVE)return msg('방장이 자리를 비운 방이에요');
  if(d.st!=='wait'&&!inGame)return msg('이미 게임 중인 방이에요');
  if(d.st==='wait'&&d.host!==U&&d.n>=OL_MAX)return msg('방이 꽉 찼어요');
  // 이 방에서 내보내진 사람(이 방이 생긴 뒤 기록)은 못 들어온다 — 규칙도 막지만 먼저 알려 준다
  if(d.host!==U){const k=await rref(code).collection('b').doc(U).get();if(k.exists&&!(ms(k.data().t)<ms(d.ts)))return msg('방장이 내보낸 방이라 들어갈 수 없어요')}
  // 잠긴 방: 이미 들어와 있던 사람(새로 고침)은 그대로, 아니면 비밀번호를 j/{내 uid}에 적어 본다 — 틀리면 규칙이 막는다
  if(d.lk===true&&d.host!==U&&!inGame&&!(await rref(code).collection('p').doc(U).get()).exists){
    if(pw==null)return msg(''),pwDlg(code);
    try{await rref(code).collection('j').doc(U).set({pw})}catch(e){if(e&&e.code==='permission-denied')return msg(''),pwDlg(code,'비밀번호가 달라요');throw e}
  }
  enter(code,d.host===U,ms(d.ts));if(!inGame)my({});// 하던 판에 다시 들어오면 내 문서는 그대로
  // 규칙을 아는 사람은 건너뛰고, 모르는 사람은 읽는 동안 방장이 기다린다(대표 12-06)
  if(!inGame&&d.st==='wait'&&d.host!==U&&!AUTO)openIntro('ready','chair',ready);
}
async function auto(){
  msg('빈 방을 찾는 중…');await conn();
  if(FAKE)return make(true);
  // 하트비트 한 칸 조건만(복합 색인 필요 없음). 대기·공개·자리는 받아서 거른다
  const q=await db.collection('rooms').where('hb','>',firebase.firestore.Timestamp.fromMillis(Date.now()-OL_LIVE)).limit(30).get();
  const id=olPickRoom(q.docs.map(x=>{const d=x.data();return{id:x.id,st:d.st,pub:d.pub,lk:d.lk===true,n:d.n,hb:ms(d.hb)}}),Date.now());
  return id?join(id):make(true);
}
// 열린 방 목록(최대 20개, 한 쪽에 5개): 방 이름은 방장 닉네임(p/{방장}에서 읽고 검사)
let LR=[],LP=0,ON=0;const OL_PG=5,NMC={};// NMC: 방장 이름(방 코드/방장별) — 1분마다 다시 불러도 이름은 한 번만 읽는다
async function list(quiet){
  if(!quiet)msg('방 목록을 불러오는 중…');await conn();
  let rows;
  if(FAKE){rows=(F.list||[]).slice(0,20);ON=olOnline(rows.map(r=>({hb:Date.now(),...r})),Date.now())}// 화면 시험이 넣은 가짜 방
  else{
    const q=await db.collection('rooms').where('hb','>',firebase.firestore.Timestamp.fromMillis(Date.now()-OL_LIST)).limit(30).get();
    const all=q.docs.map(x=>{const d=x.data();return{id:x.id,st:d.st,pub:d.pub,lk:d.lk===true,n:d.n,hb:ms(d.hb),host:d.host}});
    rows=olOpenRooms(all,Date.now(),OL_LIST).slice(0,20);ON=olOnline(all,Date.now());
    await Promise.all(rows.map(async r=>{r.nm='';if(typeof r.host!=='string'||!OL_ID.test(r.host))return;const k=r.id+'/'+r.host;if(k in NMC)return r.nm=NMC[k];
      try{const p=await rref(r.id).collection('p').doc(r.host).get(),nm=p.exists?p.data().nm:'';if(typeof nm==='string'&&NICK_RE.test(nm))r.nm=NMC[k]=nm}catch(e){warn(e)}}));
  }
  msg('');LR=rows;if(!quiet)LP=0;drawList();
}
// 살아 있는 로비: 로비를 보고 있으면 1분마다 목록·인원을 다시 부른다. 아무것도 안 누르면 10번(10분)까지만(켜 두고 떠난 화면이 계속 읽지 않게)
let olAR=0;for(const t of['pointerdown','keydown'])addEventListener(t,()=>{olAR=0},true);
setInterval(()=>{if(!busy&&!C&&!$('#lobby').hidden&&!document.hidden&&olAR++<10)list(true).catch(warn)},OL_LIST);
function drawList(){
  // 나도 로비에 있으니 +1(방에 든 사람은 로비를 안 봄)
  const k=LR.length,w=$('#olWait'),l=$('#olLive');w.hidden=!k;w.textContent=k+'방 대기 중';
  l.hidden=false;l.innerHTML=`<i aria-hidden="true"></i><span>지금 온라인 <b>${ON+1}</b>명 · ${k?`대기 중인 방 <b>${k}</b>개`:'대기 중인 방 없음'}</span>`;
  const pages=Math.max(1,Math.ceil(LR.length/OL_PG));LP=Math.min(Math.max(LP,0),pages-1);
  const pg=$('#olPg'),[pv,nx]=pg.querySelectorAll('button');pg.hidden=pages<2;$('#olPgN').textContent=`${LP+1} / ${pages}`;pv.disabled=LP===0;nx.disabled=LP===pages-1;
  $('#olList').innerHTML=LR.length?LR.slice(LP*OL_PG,LP*OL_PG+OL_PG).map(r=>`<button class="olr" type="button" data-ol="join" data-code="${esc(r.id)}"><span class="mono" style="--c:#ecd29a">${esc((r.nm||'?')[0])}</span><span class="olr-t"><b>${esc(r.nm?r.nm+'의 방':'방장 이름 없음')}</b><small>코드 ${esc(r.id)} · ${r.n}/${OL_MAX}명${r.lk?' · 🔒 비밀번호':''}</small></span><span class="olr-go">들어가기</span></button>`).join('')
    :'<p class="olnone">지금 열린 방이 없어요. 방을 만들어 친구를 불러 보세요.</p>';
}
async function run(f){
  if(busy||C)return;busy=true;
  try{await f()}catch(e){warn(e);msg(/network|unavailable/.test(e&&e.code||'')?'인터넷 연결을 확인해 주세요':'지금은 들어갈 수 없어요. 조금 뒤 다시 해 주세요')}
  busy=false;
}
// 나가기: 방장은 방과 참가자 문서를 지우고(끝난 방 정리), 다른 사람은 내 문서만(방장 기기가 내 자리를 봇으로)
function bye(c){
  if(FAKE){if(c.host)F.room=null;delete F.p[U];delete F.k[U];return}
  const r=rref(c.code),b=db.batch();
  if(c.host){for(const id of Object.keys(c.PD))b.delete(r.collection('p').doc(id));for(const id of Object.keys(c.KD))b.delete(r.collection('k').doc(id));if(c.lkd)b.delete(r.collection('x').doc('pw'));for(const id of c.kicked||[])b.delete(r.collection('b').doc(id));b.delete(r)}
  else{b.delete(r.collection('p').doc(U));b.delete(r.collection('k').doc(U))}
  b.commit().catch(warn);
}
// 강퇴(대기실에서만, 방장): 자리(p·k)를 지우고 b/{uid}에 올린다 → 그 사람 화면은 로비로, 이 방엔 다시 못 들어옴(규칙)
function kick(id){
  const c=C;if(!c||!c.host||id===U||!c.PD[id]||!c.room||c.room.st!=='wait')return;
  (c.kicked||(c.kicked=new Set())).add(id);
  if(FAKE){delete F.p[id];delete F.k[id];pData(F.p);return}
  const r=rref(c.code),b=db.batch();b.set(r.collection('b').doc(id),{t:SV()});b.delete(r.collection('p').doc(id));b.delete(r.collection('k').doc(id));
  b.commit().catch(e=>{warn(e);if(C===c)openDlg('<h3>내보내지 못했어요</h3><p class="mu">조금 뒤 다시 해 주세요.</p><button class="btn" data-close>확인</button>')});
}
// 비밀번호 창: code가 있으면 들어가기, 없으면 방장이 걸기. 확인하면 submit(아래)이 이어서 한다
function pwDlg(code,err){
  openDlg(`<h3>${code?'비밀번호 방이에요':'비밀번호 걸기'}</h3><p class="mu">${code?'방장에게 받은 번호를 넣어 주세요.':'숫자 4~8자리. 이 번호를 아는 사람만 들어올 수 있어요.'}</p><form class="olpw" novalidate${code?` data-code="${esc(code)}"`:''}><input name="pw" inputmode="numeric" maxlength="8" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="숫자 4~8자리" aria-label="비밀번호"><p class="olpw-e" role="alert">${esc(err||'')}</p><button class="btn" type="submit">${code?'들어가기':'걸기'}</button></form><button class="btn ghost" type="button" data-close style="margin-top:8px">취소</button>`);
  $('#box input').focus();
}
// 방장: 번호(x/pw)와 잠금(lk)을 한 번에 쓴다
async function lock(pw){
  const c=C;if(!c||!c.host||!c.room||c.room.st!=='wait')return;
  if(FAKE){F.pw=pw;c.pw=pw;c.lkd=true;hw({lk:true});return}
  const r=rref(c.code),b=db.batch();b.set(r.collection('x').doc('pw'),{pw});b.update(r,{lk:true,hb:SV()});c.lastW=Date.now();
  try{await b.commit();c.pw=pw;c.lkd=true;if(C===c)roomView()}catch(e){warn(e);if(C===c)openDlg('<h3>비밀번호를 걸지 못했어요</h3><p class="mu">조금 뒤 다시 해 주세요.</p><button class="btn" data-close>확인</button>')}
}
function leave(t){netBar(false);
  if(!C)return;const c=C;C=null;clearInterval(c.iv);(c.un||[]).forEach(f=>f());bye(c);if(c.px)stopGame();
  if(IX)closeIntro(false);
  clearTimers();phase='idle';const a=$('#again');a.textContent='다시 하기';a.disabled=false;
  try{history.replaceState(null,'',location.pathname+(FAKE?'?olfake':FB?'?fb':''))}catch(e){}
  closeDlg();lobby();msg('');
  if(t)openDlg(`<h3>${esc(t)}</h3><p class="mu">로비로 돌아왔어요.</p><button class="btn" data-close>확인</button>`);
}
addEventListener('pagehide',()=>{if(C)bye(C)});

// 받은 방 문서. srv=서버에서 확정된 값(하트비트로 시계 차이를 잰다: 받은 하트비트 − 지금 중 가장 큰 값)
function roomData(d,srv){
  if(!C)return;
  if(!d)return leave('방장이 나갔어요.');
  if(!['wait','play','end'].includes(d.st)||typeof d.host!=='string')return;
  if(srv&&Number.isFinite(d.hb)){C.hb=d.hb;const k=d.hb-Date.now();C.skew=C.skew==null?k:Math.max(C.skew,k)}
  C.room=d;C.hostId=d.host;
  if(d.st==='wait'){if(C.V||$('#room').hidden)toRoom();else roomView();return}
  if(d.st==='play'){const X=pxView(d.g);if(X)return pxApply(X)}
  const V=olView(d.g,U);if(V)apply(V);
}
function pData(raw){
  if(!C)return;const PD={};
  for(const[id,d]of Object.entries(raw||{}))if(OL_ID.test(id)){const v=olP(d);if(v)PD[id]=v}
  C.PD=PD;
  if(FAKE)kData(F.k);
  if(C.px)pxFeed(C.px,PD);
  if(C.V)vWatch(C.V);
  if(C.room&&C.room.st==='wait'){roomView();if(C.host){const n=Math.min(OL_MAX,Object.keys(PD).length);if(n&&n!==C.room.n)hw({n})}}
}
function kData(raw){if(!C)return;const KD={};for(const[id,d]of Object.entries(raw||{}))if(OL_ID.test(id)){const v=olK(d);if(v)KD[id]=v}C.KD=KD;if(C.px)pxFeed(C.px,KD)}
function tick(){
  if(!C)return;const n=now();
  if(!C.host&&C.hb&&n-C.hb>OL_GONE)return leave('방장이 나갔어요.');
  if(C.host){
    if(C.H&&C.H.ph!=='end'&&olTick(C.H,n,C.PD,C.KD)){const g=olPub(C.H);if(g.length<=20000)hw(C.H.ph==='end'?{st:'end',g}:{g})}
    else if(C.px){const X=C.px;// 사람 자리가 나갔거나 OL_PT 넘게 안 정하면 그 자리는 봇이 맡는다
      for(const w of X.w.slice())if(!w.done&&!w.loc&&w.i>=0&&X.P[w.i].u&&(Date.now()-w.t0>(w.a.wait||OL_PT)||!C.PD[X.P[w.i].u]))pxBot(X,w);
      // 받을 사람(방에 남은 다른 사람 자리)이 없으면 안 씀 — 봇하고만 하는 판은 쓰기 0(하트비트만)
      if(X.dirty&&X.P.some(p=>p.u&&p.u!==U&&C.PD[p.u])){X.dirty=false;hw({g:pxPub(X)})}else if(Date.now()-C.lastW>OL_HB)hw({});}
    else if(Date.now()-C.lastW>OL_HB)hw({});
  }
  if(C.V&&(C.V.ph==='talk'||C.V.ph==='shut'))vTick();
}

// ── 대기실 ──
function toRoom(){if(C.px){C.px=null;stopGame()}C.pxq=null;closeDlg();hideCard();clearTimers();phase='idle';C.V=null;vWatch(null);C.key=null;C.rk=0;ready();roomView();show('room')}
function roomView(){
  const L=olOrder(C.PD,C.hostId).slice(0,OL_MAX),g=$('#olGo'),cols=olCols(C.code),kickable=id=>C.host&&id!==U&&!!(C.room&&C.room.st==='wait');
  // 고른 게임(대기실 방 문서 g): 1:1 게임이면 자리 2칸, 사람이 더 많으면 시작 못 함
  const pg=olPg(C.room&&C.room.st==='wait'?C.room.g:''),N=pxN(pg,L.length),px=pg!=='chair',race=pxRc(pg),over=px&&L.length>N,few=race&&L.length<2;
  // 방 사람 수가 게임 범위 최대보다 많은 게임은 못 고름(방장 화면에 이유 한 줄)
  const big=b=>b!=='chair'&&!pxRc(b)&&L.length>pxRg(b)[1];let nb=0;
  document.querySelectorAll('#room [data-pg]').forEach(b=>{const x=big(b.dataset.pg);nb+=x;b.setAttribute('aria-checked',b.dataset.pg===pg);b.disabled=!C.host||x&&b.dataset.pg!==pg});$('#olSeatH').textContent=`자리 ${N}칸`;
  // 모드·분류 탭: 고른 게임이 바뀌면 그 분류를 펼침, 탭 누름은 그 기기 보기만 바꿈(방 문서 g 모양 그대로)
  if(C.pg0!==pg){C.pg0=pg;if(px)C.ct=pxCt(pg)}const ct=C.ct||'main';$('#olPxW').hidden=!px;
  document.querySelectorAll('#room [data-md]').forEach(b=>{b.setAttribute('aria-checked',px);b.disabled=!C.host});
  document.querySelectorAll('#room [data-ct]').forEach(b=>{b.setAttribute('aria-selected',b.dataset.ct===ct);b.querySelector('small').textContent=OL_PX.filter(i=>pxCt(i)===b.dataset.ct).length});
  document.querySelectorAll('#room .olls [data-pg]').forEach(b=>b.hidden=pxCt(b.dataset.pg)!==ct);
  $('#olSel').textContent=px?`고른 게임 · ${PXT[pg][0]} — ${PXT[pg][1]}`:'마지막 의자 · 바퀴마다 의자가 하나씩 사라지고 한 명씩 떨어져요. 끝까지 남는 한 명이 이겨요.';
  $('#olGmN').hidden=!C.host||!nb||!px;$('#olGmN').textContent=`지금 ${L.length}명이라 ${L.length-1}명까지인 게임은 못 골라요.`;
  const hid=olHid();$('#olCode').textContent=hid?'••••':C.code;$('#olCode').setAttribute('aria-label',hid?'방 코드 가려짐':'방 코드 '+C.code.split('').join(' '));$('#olHide').setAttribute('aria-pressed',hid);$('#olHide').textContent=hid?'코드 보이기':'코드 가리기';$('#olPill').textContent=`${L.length}/${N}명`;
  $('#olSeats').innerHTML=Array.from({length:Math.max(N,L.length)},(x,i)=>{const p=L[i];
    if(!p)return`<div class="ols e"><span class="mono" style="--c:#5d584f">?</span><div><b>빈 자리</b><small>${race?'누구나 들어와요':'시작하면 봇'}</small></div></div>`;
    const tag=[p.id===C.hostId?'방장':rdy(p.id)?'준비 완료':'규칙 보는 중…',p.id===U?'나':''].filter(Boolean).join(' · '),
      k=kickable(p.id),in1=`<span class="mono" style="--c:${cols[i]}">${esc(p.nm[0])}${k?'<span class="olx" aria-hidden="true">✕</span>':''}</span><span class="olt"><b>${esc(p.nm)}</b><small>${tag||'참가'}</small></span>`;
    // 방장 화면: 다른 사람 자리는 눌러서 내보내기(확인 창). ✕는 동그라미 위 작은 표시라 이름 칸을 줄이지 않는다
    return k?`<button class="ols olkick" type="button" data-kick="${esc(p.id)}" aria-label="${esc(p.nm)} 내보내기">${in1}</button>`:`<div class="ols">${in1}</div>`}).join('');
  const nr=L.filter(p=>!rdy(p.id)).length;
  g.disabled=!C.host||over||few;g.textContent=C.host?over?`${N}명까지 할 수 있어요`:few?'2명부터 할 수 있어요':(nr?`시작 · ${nr}명 규칙 보는 중`:'시작'):rdy(U)?'방장이 시작하면 바로 시작해요':'규칙을 다 보면 준비 완료돼요';
  // 방 설정은 방장만(관전은 방장 기기가 심판이라 방 문서에 없음). 설명 글이 지금 상태를 말해 줘서 색만으로 알리지 않는다
  const sw=(s,on,d)=>{const b=$(s);b.setAttribute('aria-checked',on);b.querySelector('small').textContent=d},pub=!!(C.room&&C.room.pub),lk=!!(C.room&&C.room.lk),wa=C.wa!==false;
  $('#olSet').hidden=!C.host;$('#olWa').hidden=px;
  sw('#olPub',pub,pub?'열린 방 목록과 빈 방 바로 입장에 보여요':'코드나 링크를 아는 사람만 들어와요');
  sw('#olLk',lk,lk?(C.pw?`${C.pw} — 이 번호를 아는 사람만 들어와요`:'비밀번호를 아는 사람만 들어와요'):'꺼짐 — 누구나 들어올 수 있어요');
  sw('#olWa',wa,wa?'모두 떨어져도 봇끼리 남은 판을 봐요':'모두 떨어지면 남은 판은 바로 결과로 가요');
  $('#olNote').textContent=px?(C.host?(over?`「${PXT[pg][0]}」는 ${N}명까지예요. 한 명이 나가거나 「마지막 의자」를 고르세요.`:few?'퍼즐 겨루기는 2명부터예요. 링크를 보내 친구를 부르세요.':L.length>1?(race?'모두 같은 문제를 풀고 남은 시간이 많은 사람이 1위예요.':'모두 모이면 시작하세요. 자리를 누르면 내보낼 수 있어요.'):'링크를 보내 친구를 부르세요. 혼자면 봇과 해요.'):race?`게임은 「${PXT[pg][0]}」예요. 모두 같은 문제를 풀어요.`:`게임은 「${PXT[pg][0]}」예요. ${N}명이 해요.`):C.host?(nr?'규칙을 보는 사람이 있어요. 다 보면 「준비 완료」로 바뀌어요.':L.length>1?'모두 모이면 시작하세요. 빈 자리는 봇이 앉아요. 자리를 누르면 내보낼 수 있어요.':'링크를 보내 친구를 부르세요. 혼자여도 시작할 수 있어요.'):'게임은 「마지막 의자」예요. 규칙은 판에서 ? 를 누르면 보여요.';
}
function go(){
  if(!C||!C.host||C.px||C.H&&C.H.ph!=='end')return;
  const hs=olOrder(C.PD,U).slice(0,OL_MAX).map(x=>({id:x.id,name:x.nm})),pg=olPg(C.room&&C.room.g),N=pxN(pg,hs.length);
  if(!hs.some(h=>h.id===U))return;// 내 참가자 문서가 아직 안 올라감
  if(pg!=='chair'){const race=pxRc(pg);if(hs.length>N||race&&hs.length<2)return;
    const P=[...hs.map(h=>({u:h.id,nm:h.name})),...shuffle(BOTS.map(b=>b.id),Math.random).slice(0,race?0:N-hs.length).map(b=>({b}))];
    hw({st:'play',n:hs.length,g:pxPub({pg,sd:(Math.random()*4294967296)>>>0,P,L:[],cv:[]})});return}
  const nr=hs.filter(h=>!rdy(h.id)).length;
  if(nr&&!confirm(`아직 ${nr}명이 규칙을 보고 있어요. 그래도 시작할까요?`))return;
  C.H=olStart(Math.random,hs,now(),C.rk0||0,C.wa!==false,olCols(C.code));
  hw({st:'play',n:hs.length,g:olPub(C.H)});
}
function pxAgain(){const pg=C.px.pg;hw({st:'wait',g:JSON.stringify({pg}),n:Math.max(1,Math.min(OL_MAX,Object.keys(C.PD).length))})}
function again(){C.rk0=C.H.rk;C.H=null;hw({st:'wait',g:'',n:Math.max(1,Math.min(OL_MAX,Object.keys(C.PD).length))})}

// ── 판(모두 방 문서 g를 받아 그린다. 오프라인 화면 함수를 그대로 씀) ──
function apply(V){
  C.V=V;vWatch(V);
  if(V.ph==='end')return vEnd(V);
  const key=V.P.map(p=>p.id).join();
  if(C.key!==key){// 첫 판·다시 들어옴: 좌석 새로
    C.key=key;C.rk=0;closeDlg();hideCard();
    S={P:V.P,stageNo:V.sn,round:V.rd,chairs:V.ch,ann:{},lock:{},plan:{},outOrder:[]};
    makeSeats();$('#talk').innerHTML='';show('game');layout();
    // 다른 사람 자리에 상태 꼬리표(시작할 때 사람이던 자리만 — 봇이 대신 맡아도 '자리 비움'으로 남김)
    C.hus=new Set(V.P.filter(p=>p.hu&&!p.me).map(p=>p.id));C.miss=new Set();
    for(const id of C.hus)$('#s-'+id+' .av').insertAdjacentHTML('beforeend','<span class="ost"></span>');
  }
  if(V.rk!==C.rk&&(V.ph==='talk'||V.ph==='shut'))vRound(V);
  if(V.ph==='reveal'&&C.rv!==V.rk)vReveal(V);
  if(V.ph==='elim'&&C.el!==V.rk)vElim(V);
}
const who=id=>id==='me'?'당신':byId(S,id).name+'님';
// 사람이 모두 떨어지고 봇만 남은 판(방장이 관전을 켰을 때): 맨 위 막대에 '건너뛰기 k/n'. 방에 남은 사람이 모두 누르면 방장 기기가 바로 결과로
function vWatch(V){
  const al=V?V.P.filter(p=>p.alive):[],on=!!V&&V.ph!=='end'&&al.length>1&&!al.some(p=>p.hu),b=$('#spb');
  if(!on){if(C.watch){C.watch=false;b.hidden=true}return}
  const hs=V.P.filter(p=>p.hu).map(p=>p.id==='me'?U:p.id).filter(id=>C.PD[id]),sk=id=>olSk(C.PD[id]),k=hs.filter(sk).length,mine=!!C.PD[U]&&sk(U);
  if(!C.watch){C.watch=true;$('#game').prepend(b);$('#spbt').textContent='관전 중 · 봇끼리 남았어요';b.hidden=false}
  const x=$('#spskip');x.textContent=`${mine?'건너뛰기 ✓':'건너뛰기'} ${k}/${hs.length}`;x.disabled=mine;
}
function bar(t,h){$('#ann').hidden=$('#sit').hidden=true;const x=$('#nxt');x.hidden=false;x.disabled=true;x.textContent=t;$('#hint').textContent=h||''}
function vRound(V){
  C.rk=V.rk;C.said=new Set();closeDlg();clearTimers();
  Object.assign(S,{P:V.P,stageNo:V.sn,round:V.rd,chairs:V.ch,ann:{},lock:{}});
  sel=null;myAnn=false;last=null;shown=new Set();tleft=OL_T;
  for(const p of S.P)$('#s-'+p.id).classList.remove('think','done');
  for(const p of S.P)$('#s-'+p.id).classList.toggle('out',!p.alive);
  const me=byId(S,'me'),mine=C.PD[U];C.play=!!(me&&me.alive&&me.hu);
  phase=C.play&&V.ph==='talk'?'talk':'wait';
  if(C.play&&mine&&mine.r===V.rk&&mine.d)phase='wait';// 다시 들어옴: 이미 앉았음
  layout();renderSeats();renderChairs();renderTop();
  if(C.play)setBar(phase==='talk'?'pick':'wait');
  else bar('구경 중',!me?'자리가 없어 구경해요':me.alive?'자리를 비워 봇이 대신 앉고 있어요':C.watch?'봇끼리 남았어요. 모두 건너뛰면 바로 결과로 가요':'탈락했어요. 끝까지 구경할 수 있어요');
  say(null,`${alive(S).length===2?'결승':S.stageNo+'바퀴'} ${S.round}라운드. 의자는 ${S.chairs.length}개입니다.`);
  if(S.round===1){stageCard();if(duoOn(S))say(null,'도둑 의자는 상대가 큰 의자에 앉으면 그 칩을 빼앗습니다.')}
}
// 0.25초마다: 시각이 된 대사·고르기(✓)·생각 중 표시·남은 시간, 마감이면 고른 의자(없으면 아무 의자)에 앉힘
function vTick(){
  const V=C.V,n=now();
  V.ln.forEach((l,i)=>{if(C.said.has(i)||n<l.at)return;C.said.add(i);
    if(l.id&&l.a>=0){S.ann[l.id]=l.a;shown.add(l.id)}say(l.id,l.tx);if(l.id&&l.a>=0)renderChairs()});
  for(const p of alive(S)){const b=V.bl[p.id],d=C.PD[p.me?U:p.id];
    const lock=p.me&&C.play?phase==='wait':b!=null?n>=b:!!(p.hu&&d&&d.r===V.rk&&d.d);
    if(lock)S.lock[p.id]=1;else delete S.lock[p.id];
    const thk=!lock&&!p.hu&&(b!=null&&n>=b-800||V.ln.some((l,i)=>l.id===p.id&&!C.said.has(i)&&n>=l.at-900));
    const e=$('#s-'+p.id);e.classList.toggle('done',lock);e.classList.toggle('think',thk);
    if(C.hus.has(p.id)){if(d&&d.r===V.rk&&d.d)C.miss.delete(p.id);vSt(e,olSt(V,p,d,C.miss.has(p.id)||p.id===C.hostId&&C.hb&&n-C.hb>OL_HB*2))}
  }
  if(V.ph==='talk')tleft=Math.max(0,Math.min(OL_T,Math.ceil((V.dl-1000-n)/1000)));
  renderTop();
  if(phase==='talk'&&(V.ph!=='talk'||n>=V.dl-1000)){const none=sel==null;if(none)sel=Math.floor(Math.random()*S.chairs.length);
    say(null,none?`시간이 다 되었습니다. ${sel+1}번 의자에 앉힙니다.`:'시간이 다 되었습니다.');vSit()}
}
// 자리 상태 꼬리표 글·색(냄=초록, 자리 비움=회색 + 점선 테두리 — 색만으로 알리지 않게 글도 같이)
function vSt(e,t){const s=e&&e.querySelector('.ost');if(!s||s.textContent===t)return;s.textContent=t;s.dataset.s=t==='냄'?'d':t==='자리 비움'?'a':'';e.classList.toggle('away',t==='자리 비움')}
function vSit(){
  if(phase!=='talk'||sel==null)return;
  hideCard();phase='wait';setBar('wait');myK(sel);
  const left=alive(S).filter(p=>!p.me&&!S.lock[p.id]).length;if(left)say(null,`남은 ${left}명이 고르고 있습니다.`);
  renderTop();
}
function vAnn(){if(phase!=='talk'||sel==null||myAnn)return;myAnn=true;setBar('pick');my({a:sel})}
function vReveal(V){
  C.rv=V.rk;Object.assign(S,{P:V.P,chairs:V.ch,ann:V.an});last=V.last;
  for(const id of V.ms)C.miss.add(id);for(const id of C.hus)vSt($('#s-'+id),'');// 안 고른 사람은 다음 라운드에 고를 때까지 '자리 비움'
  const k=last.findIndex(r=>r.ids.includes('me'));sel=k>=0?k:null;// 대신 앉혀졌어도 내가 앉은 의자로
  showReveal();bar(S.round<ROUNDS?'잠시 뒤 다음 라운드':'잠시 뒤 바퀴 결과');
  for(const id of V.ms)if(!V.cv.includes(id))say(null,`${who(id)}은 시간 안에 고르지 않아 봇이 대신 앉혔습니다.`);
  for(const id of V.cv)say(null,`${who(id)} 자리는 이제 봇이 맡습니다.`);
}
function vElim(V){
  C.el=V.rk;Object.assign(S,{P:V.P,stageNo:V.sn});
  elimDlg({out:byId(S,V.el.out),snap:V.el.snap,tie:V.el.tie},'확인');$('#elimOk').onclick=closeDlg;
}
function vEnd(V){
  if(C.ended===V.rk)return;C.ended=V.rk;
  closeDlg();hideCard();clearTimers();phase='idle';S.P=V.P;
  const rk=V.rank,me=byId(S,'me'),pos=rk.indexOf('me')+1,top=byId(S,rk[0]);
  $('#rk').innerHTML=pos===1?`<div class="cone"></div><div class="bc">${CHAIR}</div><div class="kick">WINNER</div><div class="w serif" style="margin-top:6px">LAST SEAT</div><div class="mu" style="margin-top:8px">마지막 의자의 주인은, 당신입니다.</div>`:
    `<div class="kick">GAME OVER</div>${pos?`<div class="r serif">${pos}위</div>`:''}<div class="mu">${esc(jo(top.name,'이','가'))} 마지막 의자에 앉았습니다.</div>`;
  $('#final').innerHTML=rk.map((id,i)=>{const p=byId(S,id);return`<div class="row">${i+1}. ${mono(p)}<span class="n">${esc(p.name)}</span>${i===0?'<b style="color:var(--gold2)">우승</b>':''}</div>`}).join('');
  $('#mystats').innerHTML=me?`<div><b>${me.sits}</b><span>앉은 횟수</span></div><div><b>${me.hits}</b><span>겹친 횟수</span></div><div><b>${me.total}</b><span>모은 칩</span></div><div><b>${me.made?me.kept+'/'+me.made:'-'}</b><span>말한 대로</span></div>`:'<div class="mu">구경했어요</div>';
  const a=$('#again');a.textContent=C.host?'한 판 더':'방장을 기다리는 중';a.disabled=!C.host;
  show('result');
}

// ── 연습장 게임 판(1:1): 기기마다 같은 게임 파일을 자기 시점으로 돌린다. 판을 바꾸는 값은 게임이 ctx.act로 묻고,
//  방장 기기는 내 차례·봇·심판 값을 정해 g의 L에 올리고(몰래 고른 값은 모두 낸 뒤), 남의 기기는 자기 차례만 정해 p·k의 m으로 보낸다
function pxApply(X){
  if(X.P[0].u!==C.hostId)return;
  let R=C.px;
  if(!R||R.sd!==X.sd||R.pg!==X.pg){
    const me=X.P.findIndex(s=>s.u===U);
    if(me<0)return leave('이미 시작한 게임이라 들어갈 수 없어요.');
    if(!GAMES[X.pg])return leave('게임 파일을 불러오지 못했어요.');
    const cols=olCols(C.code);C.pxq={p:[],k:[]};
    R=C.px={pg:X.pg,sd:X.sd,P:X.P,me,host:C.host,got:{},w:[],cv:new Set(X.cv),L:[],hold:{},inb:{},dirty:false};
    const P=X.P.map((s,i)=>{if(s.u===U)return{id:'me',name:s.nm,c:cols[i],type:null,me:true};
      if(s.u)return{id:'h'+i,name:s.nm,c:cols[i],type:'human',me:false};// 남의 사람 자리: 게임의 봇 코드는 안 돌고(대사도 안 나옴) 그 사람 값을 기다린다
      const b=BOTS.find(x=>x.id===s.b);return{id:b.id,name:b.name,c:b.c,type:b.type||null,me:false}});
    const race=pxRc(X.pg),ctx=startGame(X.pg,{players:P,seed:X.sd,net:{act:(i,k,f,a,ctx)=>pxAct(R,i,k,f,a,ctx)},after:()=>pxAfter(R),then:race?res=>pxEnd(R,ctx,res):null});
    if(race)pxRace(R,ctx);else pxKeys(R,ctx);
    if(C.host)pxFeed(R,C.PD),pxFeed(R,C.KD);
  }
  if(C.host)return;
  X.cv.forEach(i=>R.cv.add(i));
  for(const[k,i,v]of X.L){const g=R.got[k]||(R.got[k]={});
    if(!(i in g))g[i]=v;else if(i===R.me&&JSON.stringify(g[i])!==JSON.stringify(v))return pxBad();}// 내가 낸 값과 다르면 판이 어긋난 것
  pxWake(R);
}
const pxBad=()=>leave('게임 기록이 맞지 않아 방에서 나왔어요.');
// 방장: 정해진 값을 공개 줄에(숨긴 값은 see가 남의 사람 자리일 때만 — 아니면 방장 기기에만 둔다). see 값은 그 사람 열쇠로 잠가서
function pxPut(R,w,v){if(!pxShow(w.a,R.P,U))return;
  if(w.a.hide){const kp=R.kp&&R.kp[w.a.see];if(kp)kp.then(K=>{if(C?.px!==R)return;pxAdd(R,w.k,w.i,pxLock(K,w.k,v),false);R.dirty=true});return}
  pxAdd(R,w.k,w.i,v,!!w.a.secret);R.dirty=true}
// 남의 기기: 나에게 보여 준 see 값은 내 열쇠로 풀어서(틀리면 undefined → 게임 ok에서 걸림)
const pxGot=(R,w,v)=>w.a.hide&&w.a.see===R.me&&w.i!==R.me?pxOpen(R.ky,w.k,v):v;
// 판 시작: 방장이 아닌 사람은 열쇠(128비트)를 k로(본인·방장만 읽음) 한 번 보낸다. 다른 친구 기기는 모름(hide)
const pxKey=()=>[...crypto.getRandomValues(new Uint32Array(4))].map(x=>x.toString(16).padStart(8,'0')).join('');
function pxKeys(R,ctx){R.kp={};ctx.players.forEach((p,i)=>{const s=R.P[i];if(!s.u||s.u===C.hostId)return;
  R.kp[i]=ctx.act(p.id,'ky',i===R.me?()=>R.ky=pxKey():pxKey,{hide:true,quiet:true,ok:pxKyOk})})}
// i: 자리 번호(-1=심판), k: 이 값의 이름(판 안에서 하나), f: 이 기기에서 정할 때 부름(내 차례=화면 입력, 봇·심판=계산), a.ok: 남이 정한 값 검사, a.secret: 몰래 고르기
function pxAct(R,i,k,f,a,ctx){
  return new Promise(res=>{
    if(C?.px!==R)return;
    const g=R.got[k]||(R.got[k]={}),ok=typeof a.ok==='function'?a.ok:()=>true;
    const loc=i===R.me&&!R.cv.has(i)||R.host&&(i<0||!R.P[i].u||R.cv.has(i));
    const w={i,k,f,a,ok,ctx,loc,t0:Date.now(),done:false};
    w.fin=v=>{if(w.done)return;w.done=true;R.w=R.w.filter(x=>x!==w);res(v)};
    if(!pxKnow(a,i,R.me,R.host,R.cv))return w.fin(null);// 숨긴 값: 이 기기는 모름(방 문서에도 없음)
    if(i in g&&!(loc&&R.host)){const v=pxGot(R,w,g[i]);return ok(v)?w.fin(v):pxBad()}
    if(loc){Promise.resolve().then(f).then(v=>{if(w.done||C?.px!==R||ctx.dead)return;g[i]=v;
      if(R.host)pxPut(R,w,v);else pxSend(R,k,v,!!(a.secret||a.hide));w.fin(v)},e=>console.error(e))}
    else if(!a.secret&&!a.quiet&&ctx.players[i])ctx.turn(ctx.players[i].id,`${ctx.players[i].name} 차례`);
    if(!(loc&&R.host)){R.w.push(w);pxWake(R)}// 내 차례(방장 아님)도 기다림: 시간이 지나 방장이 봇을 앉히면 그 값이 L로 온다
  });
}
function pxWake(R){
  for(const w of R.w.slice()){if(w.done)continue;const g=R.got[w.k]||(R.got[w.k]={});
    if(R.host){const s=R.P[w.i],q=s&&s.u&&R.inb[s.u];if(!q||!(w.k in q))continue;const v=q[w.k];delete q[w.k];
      if(w.ok(v)){g[w.i]=v;pxPut(R,w,v);w.fin(v)}}
    else if(w.i in g){const v=pxGot(R,w,g[w.i]);if(!w.ok(v))return pxBad();
      if(w.loc&&!w.a.wait){w.ctx.bar.innerHTML='';w.ctx.hint('');w.ctx.say(null,'시간이 지나 봇이 대신 정했습니다.')}w.fin(v)}}
}
// 방장: 참가자 문서(p·k)의 m에서 이번 판 값을 받아 둔다(이미 정해진 값은 버림)
function pxFeed(R,D){
  if(!R.host)return;
  R.P.forEach((s,i)=>{if(!s.u||s.u===U||!D[s.u]||!D[s.u].m)return;const q=R.inb[s.u]||(R.inb[s.u]={});
    for(const[k,v]of pxIn(D[s.u].m,R.sd))if(!(R.got[k]&&i in R.got[k]))q[k]=v});
  pxWake(R);
}
// 남의 기기: 내 값 보내기. 공개 값은 p, 몰래 고른 값은 k(본인·방장만 읽음). 앞 값이 덜 읽혔을 수 있어 끝 4개까지 같이
function pxSend(R,k,v,sec){
  const q=C.pxq[sec?'k':'p'];q.push([k,v]);if(q.length>4)q.shift();const m=pxOut(R.sd,q);
  if(!sec)return my({m});
  if(FAKE)F.nw=(F.nw||0)+1,F.k[U]={r:0,k:0,m};else sub('k').set({r:0,k:0,m,t:SV()}).catch(warn);
}
function pxBot(R,w){
  R.cv.add(w.i);R.dirty=true;const p=w.ctx.players[w.i];if(p)p.type='calc';
  if(!w.a.wait)w.ctx.say(null,`${p?p.name:'빈'} 자리는 이제 봇이 맡습니다.`);w.loc=true;
  Promise.resolve().then(w.f).then(v=>{if(w.done||C?.px!==R)return;const g=R.got[w.k]||(R.got[w.k]={});g[w.i]=v;pxPut(R,w,v);w.fin(v)},e=>console.error(e));
}
// 퍼즐 겨루기(3단계, 2~8명·봇 없음): 같은 시드라 문제가 같다(게임이 ctx.R로 만듦). 푸는 동안은 아무것도 안 보내고,
//  끝에 자기 기기에서 잰 [풀었나, 남은 초]만 공개 값 'z'로 한 번. 방장은 남의 자리를 제한 시간(×PACE)+1분까지 기다리고, 넘거나 나가면 못 풂([false,0])
function pxRace(R,ctx){
  const P=ctx.players,lim=GAMES[R.pg].limit;let k=0;R.my=new Promise(r=>R.myOk=r);
  R.rz=P.map((p,i)=>ctx.act(p.id,'z',i===R.me?()=>R.my:()=>[false,0],{ok:v=>pxRes(v,lim),wait:(lim*PACE+60)*1000}).then(v=>{
    ctx.picked(p.id);ctx.turn(null,`${++k}/${P.length}명 끝`);
    if(i!==R.me){const t=`${p.name} ${v[0]?`풀었어요 · ${v[1]}초 남김`:'못 풀었어요'}`;ctx.say(null,t);if(!ctx.talk.isConnected)ctx.hint(t)}return v}));// 대사 칸을 안 쓰는 퍼즐(선 잇기 등)은 아래 안내 줄에
  ctx.turn(null,`${P.length}명이 같은 문제를 풀어요`);
}
// 내 퍼즐이 끝나면(ctx.done) 내 결과를 보내고, 모두 모이면 순위 화면(복기·내 기록은 내 판 것)
function pxEnd(R,ctx,res){
  const lim=GAMES[R.pg].limit,s=res.score&&res.score.me;
  R.myOk(res.solved&&Number.isInteger(s)?[true,Math.max(0,Math.min(lim,s))]:[false,0]);ctx.hint('다른 사람이 끝나기를 기다려요');
  Promise.all(R.rz).then(rs=>{if(C?.px!==R||ctx.dead)return;const P=ctx.players;
    gameResult(GAMES[R.pg],P,{order:pxRank(rs,R.sd).map(i=>P[i].id),score:Object.fromEntries(P.map((p,i)=>[p.id,rs[i][1]])),unit:'초',
      draw:!rs.some(r=>r[0]),note:'아무도 시간 안에 못 풀었어요.',mine:res.mine,review:res.review},ctx.talk,R.sd);pxAfter(R)});
}
function pxAfter(R){if(C?.px!==R)return;const a=$('#again');a.textContent=C.host?'한 판 더':'방장을 기다리는 중';a.disabled=!C.host}

// 단추: 판·결과 화면 단추는 온라인 중이면 먼저 가로챈다(오프라인 처리로 안 넘어가게)
document.addEventListener('click',e=>{
  if(!C)return;const t=e.target.closest(C.px?'#pquit,#home,#again':'#ann,#sit,#nxt,#quit,#home,#again,#spskip');if(!t)return;
  e.stopPropagation();
  if(t.id==='ann')vAnn();else if(t.id==='sit')vSit();
  else if(t.id==='spskip'){if(C.watch)my({r:0,a:7,d:true})}
  else if(t.id==='again'){if(C.px){if(C.host)pxAgain()}else if(C.host&&C.H&&C.H.ph==='end')again()}
  else if(t.id==='home'||(t.id==='quit'||t.id==='pquit')&&confirm(C.host?'방을 닫고 로비로 갈까요? 모두의 게임이 끝나요.':'방에서 나갈까요? 내 자리는 봇이 맡아요.'))leave();
},true);
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-ol],[data-kick],[data-pg],[data-md],[data-ct],#olQuit,#olCopy,#olCopyC,#olHide,#olGo,#olPub,#olLk,#olWa');if(!t)return;
  // 방 만들기는 목록에 보이는 방으로(방장이 대기실에서 숨길 수 있음)
  if(t.dataset.ol==='make')run(()=>make(true));
  else if(t.dataset.ol==='list')run(list);
  else if(t.dataset.ol==='pg'){LP+=+t.dataset.d;drawList()}
  else if(t.dataset.ol==='join'){const c=t.dataset.code;if(olOkCode(c))run(()=>join(c))}
  else if(t.id==='olPub'){if(C&&C.host&&C.room&&C.room.st==='wait')hw({pub:!C.room.pub})}
  else if(t.dataset.pg){const pg=t.dataset.pg;if(C&&C.host&&C.room&&C.room.st==='wait'&&(pg==='chair'||OL_PX.includes(pg)))hw({g:pg==='chair'?'':JSON.stringify({pg})})}
  // 단독 게임: 지금 펼친 분류에서 고를 수 있는 첫 게임을 바로 고름(방 문서는 늘 게임 하나 — 모드만 따로 두지 않음)
  else if(t.dataset.md){if(C&&C.host&&C.room&&C.room.st==='wait'){const bs=[...document.querySelectorAll('#room .olls [data-pg]')].filter(b=>!b.disabled),b=bs.find(b=>pxCt(b.dataset.pg)===(C.ct||'main'))||bs[0];if(b&&olPg(C.room.g)==='chair')hw({g:JSON.stringify({pg:b.dataset.pg})})}}
  else if(t.dataset.ct){if(C){C.ct=t.dataset.ct;roomView()}}
  else if(t.dataset.kick){const id=t.dataset.kick,p=C&&C.PD[id];if(p&&confirm(`${p.nm}님을 내보낼까요? 이 방에는 다시 들어올 수 없어요.`))kick(id)}
  else if(t.id==='olLk'){if(C&&C.host&&C.room&&C.room.st==='wait'){if(C.room.lk){C.pw=null;hw({lk:false})}else pwDlg(null)}}
  else if(t.id==='olWa'){if(C&&C.host){C.wa=C.wa===false;roomView()}}
  else if(t.dataset.ol==='auto')run(auto);
  else if(t.id==='olGo')go();
  else if(t.id==='olQuit'){if(C&&(!C.host||Object.keys(C.PD).length<2||confirm('방을 닫을까요? 들어온 사람도 모두 나가요.')))leave()}
  else if(t.id==='olHide'&&C){try{localStorage.setItem('ls_olhide',olHid()?'0':'1')}catch(e){}roomView()}
  else if(t.id==='olCopyC'&&C){const c=C.code;Promise.resolve(navigator.clipboard&&navigator.clipboard.writeText(c)).then(()=>{$('#olUrl').textContent='방 코드를 복사했어요'},()=>{$('#olUrl').textContent=olHid()?'복사하지 못했어요':c})}
  else if(t.id==='olCopy'&&C){const u=location.origin+location.pathname+'?'+(FAKE?'olfake&':FB?'fb&':'')+'room='+C.code;
    Promise.resolve(navigator.clipboard&&navigator.clipboard.writeText(u)).then(()=>{$('#olUrl').textContent='링크를 복사했어요. 친구에게 보내 주세요'},()=>{$('#olUrl').textContent=u})}
});
document.addEventListener('submit',e=>{
  const pf=e.target.closest('.olpw');
  if(pf){e.preventDefault();const pw=(pf.pw.value||'').trim();// 바깥 입력: 숫자 4~8자리만
    if(!olOkPw(pw)){pf.querySelector('.olpw-e').textContent='숫자 4~8자리로 넣어 주세요';pf.pw.focus();return}
    closeDlg();if(pf.dataset.code){const c=pf.dataset.code;if(olOkCode(c))run(()=>join(c,pw))}else if(C&&C.host)lock(pw);return}
  const f=e.target.closest('.olf');if(!f)return;e.preventDefault();
  const c=(f.code.value||'').trim().toUpperCase();// 바깥 입력: 코드 모양부터 검사
  if(!olOkCode(c))return msg('방 코드 4자를 확인해 주세요');
  run(()=>join(c));
});
// 링크(주소?room=코드)로 열면 그 방으로. 실제 사이트에선 첫 가입 창·계정 기록을 기다렸다가(account.js lsGate) 들어간다
const q=(new URLSearchParams(location.search).get('room')||'').toUpperCase();
if(olOkCode(q))run(async()=>{if(window.lsGate)await window.lsGate;await join(q)});
else list(true).catch(e=>{warn(e);msg('');$('#olList').innerHTML='<p class="olnone">목록을 불러오지 못했어요. 새로고침을 눌러 주세요.</p>'});
if(FAKE)window.OLF={F,C:()=>C,p:()=>C&&pData(F.p),r:()=>C&&F.room&&roomData({...F.room},true),j:c=>run(()=>join(c))};// 화면 시험이 가짜 참가자를 넣는 곳
})();
