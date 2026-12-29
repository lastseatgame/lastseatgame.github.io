// 친구와 온라인 — 「마지막 의자」를 친구와 함께(방 만들기 · 빈 방 바로 입장 · 코드로 입장 · 열린 방 목록은 로비를 열면 바로, 5개씩 넘겨 봄). 빈 자리는 봇이 앉는다.
// 방장 기기가 심판: 봇 판단·판정을 방장 기기에서 CORE(index.html)로 하고, 방 문서 rooms/{코드}의 g(글자 묶음)에 '공개해도 되는 것'만 쓴다.
// 다른 사람은 rooms/{코드}/p/{내 uid}에 이름·선언·'골랐음'만, 고른 의자는 rooms/{코드}/k/{내 uid}(본인·방장만 읽음)에 쓴다.
// github.io 주소나 ?fb에서만 켠다(파일로 여는 화면 시험엔 안 뜬다).
// ?olfake = 파이어베이스 없이 이 기기 혼자 방장으로 여는 화면 시험(쓰기를 바로 되돌려 받는다)

// CORE START — 화면과 상관없는 규칙·검사(시험 sim/online.test.js가 index.html·account.js CORE와 이어 붙여 읽는다)
// 방 코드: 헷갈리는 글자(0 O 1 I L 2 Z 5 S 6 8 B) 뺀 24자 중 4자
const OL_CH='ACDEFGHJKMNPQRTUVWXY3479',OL_MAX=8,OL_T=20;
// 하트비트 15초마다(12-18 점검: 5초면 잊고 둔 방 하나가 하루 1만 7천 번 씀) · 판 중 45초 끊기면 방장이 나간 것(대기실은 2분까지 기다림) · 빈 방 찾기는 2분, 방 목록은 1분 안에 살아 있던 방만 · 마감 뒤 1.2초 기다림 · 공개 5.5초 · 탈락 창 7초
// 판 중 참가자 문서가 없어져도(새로 고침·방을 나감) 20초는 그 자리를 봇으로 안 바꿈 — 다시 들어오면 이어서(12-18 점검)
// 방장 혼자 대기실·결과 화면에 10분이면 방을 닫음(잊은 방 쓰기 ≈ 40번) · 방 목록 자동 새로 고침은 2분마다(온라인 칸이 화면에 보일 때만)
const OL_IDLE=600000,OL_AR=120000;
const OL_HB=15000,OL_GONE=45000,OL_LIVE=120000,OL_LIST=60000,OL_GRACE=1200,OL_SHOW=5500,OL_ELIM=7000,OL_REJ=20000;
// 사람 자리 색: 금색(방장, 나와 같음) + 방 코드로 섞은 봇 색 순서. 판에는 사람 색과 겹치는 봇이 빠지고 나머지가 앉는다
// → 8자리가 늘 서로 다른 8색, 대기실 색 = 판 색(12-07 비슷한 색 정리)
function olCols(code){let h=0;for(const ch of String(code))h=(h*31+ch.charCodeAt(0))>>>0;return['#ecd29a',...shuffle(BOTS.map(b=>b.c),rng(h))]}
const OL_RE=new RegExp('^['+OL_CH+']{4}$'),OL_ID=/^[A-Za-z0-9]{1,40}$/;
const olCode=R=>Array.from({length:4},()=>OL_CH[Math.floor(R()*OL_CH.length)]).join('');
const olOkCode=s=>typeof s==='string'&&OL_RE.test(s);
// 방 비밀번호: 숫자 4~8자리(바깥 입력이라 모양부터 검사). 방 문서엔 lk(잠김)만, 번호는 rooms/{코드}/x/pw(아무도 못 읽음)에 두고
// 들어오는 사람이 rooms/{코드}/j/{내 uid}에 적으면 보안 규칙이 맞춰 본다(firestore.rules)
const olOkPw=s=>typeof s==='string'&&/^[0-9]{4,8}$/.test(s);
// 들어갈 수 있는 방: 대기 중·공개·자리 남음(cap = 고른 게임의 자리 수, 없으면 8)·live(기본 2분) 안에 하트비트 있는 방, 사람 많은 순(같으면 최근 것)
function olOpenRooms(list,now,live=OL_LIVE){
  return list.filter(r=>r&&olOkCode(r.id)&&r.st==='wait'&&r.pub===true&&Number.isInteger(r.n)&&r.n>=1&&r.n<Math.min(OL_MAX,r.cap||OL_MAX)&&Number.isFinite(r.hb)&&now-r.hb<live)
    .sort((a,b)=>b.n-a.n||b.hb-a.hb);
}
// 빈 방 바로 입장: 그중 비밀번호 없는 첫 방
function olPickRoom(list,now){const ok=olOpenRooms(list,now).filter(r=>!r.lk);return ok.length?ok[0].id:null}// 비밀번호 방은 목록에만
// 로비 '지금 방에서 노는 사람'(12-08 살아 있는 로비, 12-18 글을 숫자 뜻대로): live 안에 하트비트 있는 방의 사람 수 합(대기·게임 중·비공개 모두). 방 목록을 부를 때 이미 받은 문서라 읽기·쓰기가 늘지 않는다
// shortcut: 로비만 보는 사람·혼자 하는 사람은 못 셈, 사이트 전체 접속자를 세려면 접속 문서(규칙 게시·방문자마다 쓰기 필요)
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
// o: 이 기기가 그 사람 문서를 처음 본 시각(pData) — t는 쓸 때마다 새로라 준비만 눌러도 자리·색이 바뀌었음(12-23 감사 15번)
function olOrder(PD,host){const o=id=>PD[id].o??PD[id].t;return Object.keys(PD).sort((a,b)=>(b===host)-(a===host)||o(a)-o(b)||(a<b?-1:1)).map(id=>({id,nm:PD[id].nm}))}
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
      const gn=H.gn||(H.gn={});// 방을 나감(문서 없음): OL_REJ 안에 다시 들어오면(새로 고침) 그대로, 넘으면 봇
      if(!d){const g0=gn[p.id]??(gn[p.id]=now);if(now-g0>=OL_REJ){olBot(H,p,now);ch=true}continue}
      delete gn[p.id];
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
    if(r.type==='round')olRound(H,now);else{H.ph='elim';H.el={out:r.out.id,snap:r.snap,tie:r.tie,...(r.rnd&&r.rnd.length>1?{rnd:r.rnd}:{})};H.nx=now+OL_ELIM+(H.el.rnd&&globalThis.WHEEL?4000:0)}// rnd: 칩·누적 칩까지 같아 무작위로 가른 사람들(12-19 돌림판 약 4초만큼 더 보여 줌)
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
    let rnd=[];if(o.el.rnd!=null){if(!arr(o.el.rnd,OL_MAX))return null;rnd=o.el.rnd.map(W);if(rnd.includes(null))return null}
    el={out:W(o.el.out),snap,tie:o.el.tie,rnd}}
  if(o.rank!==null){if(!arr(o.rank,OL_MAX))return null;rank=o.rank.map(W);if(rank.includes(null))return null}
  if(op&&!last&&o.ph==='reveal'||o.ph==='elim'&&!el||o.ph==='end'&&!rank)return null;
  P.sort((a,b)=>b.me-a.me);
  return{ph:o.ph,rk:o.rk,dl:o.dl,sn:o.sn,rd:o.rd,P,ch,ln,bl,an,last,el,rank,ms,cv};
}
// ── 연습장 게임 온라인(12-13 1단계, 만드는 법 docs/online-practice.md): 방장 기기가 심판, 사람은 자기 폰에서 자기 차례만 넣는다 ──
// 대기실 g = {pg 고른 게임}(없으면 마지막 의자). 판 g = {pg, sd 시드, P 자리[{u 사람 uid}|{b 봇 id}](방장이 첫 자리),
//  L 정해진 값 [[key, 자리(-1=심판), 값]…](끝 OL_PL개만), L0 L[0]의 번호, cv 봇이 맡은 사람 자리}
const OL_PX=['mill','rps','kalah','reversi','tiger','umul','bid4','tug','seize','duel9','bomb','eqguess','pass21','halves','linkduel','flippoker','memcalc','magic','link','knight','fence','tangram','liar','scale','skyline','pixel','auction','bridge','council','market','tablefit','jar','gauge','wordtemp','dots','chicken','dutch','buzzer','bluff','cards3','vault','dice','masque','race','pact','holdem','targetbet'],OL_PL=120,OL_WT=10000;
// 12-20 사람 자리 기다림 제한(방장 자기 차례 포함): 결승 보드(둘이 한 수씩 깊게 둠) 90초, 메인(여럿이 한 사람을 기다림)·벼랑 끝(짧게 고름) 60초. 일곱 밤은 그대로(30초)
const OL_NX=5000,pxPT=pg=>GAMES[pg]&&GAMES[pg].cat==='final'?90000:60000;
const OL_LS=['chair',...OL_PX];// 대기실 단독 게임 목록(12-18 대표: 마지막 의자를 따로 두지 말고 메인 탭 맨 앞에). 방 문서 g ''=chair는 그대로
const olKey=k=>typeof k==='string'&&/^[A-Za-z0-9]{1,16}$/.test(k);
// 남이 쓴 값: 수·짧은 글·참거짓·null, 또는 그것들의 배열(8개까지, 한 겹). 게임 규칙에 맞는지는 게임이 ok로 다시 본다
function olVal(v,d=0){return v===null||typeof v==='boolean'||Number.isFinite(v)||typeof v==='string'&&v.length<=40||d===0&&Array.isArray(v)&&v.length<=8&&v.every(x=>olVal(x,1))}
// 대기실 g의 게임: 단독 게임 id, 일곱 밤 'sv7', 없으면 마지막 의자 'chair'
function olPg(g){try{const o=JSON.parse(g);return o&&(OL_PX.includes(o.pg)||o.pg==='sv7')?o.pg:'chair'}catch(e){return'chair'}}
// 대기실 g의 자리 수 s(12-18 방장 −/+): 2~8 정수, 없거나 이상하면 0(게임 기본 인원)
function olGs(g){try{const s=JSON.parse(g).s;return Number.isInteger(s)&&s>=2&&s<=OL_MAX?s:0}catch(e){return 0}}
// 판 중인 방에 내 자리가 있나(다시 들어오기): 단독 게임 판(pxView)이면 u, 서바이벌 판이면 olView의 me
function olIn(d,U){if(!d||d.st!=='play')return false;const Y=olSv(d.g);if(Y)return Y.S.some(s=>s.u===U);const X=pxView(d.g);return X?X.P.some(s=>s.u===U):!!(olView(d.g,U)||{P:[]}).P.some(p=>p.me)}
function pxObj(X){const L=X.L.slice(-OL_PL),o={pg:X.pg,sd:X.sd,P:X.P,L,L0:X.L.length-L.length,cv:[...X.cv]};if(X.rc&&Object.keys(X.rc).length)o.rc=X.rc;return o}
const pxPub=X=>JSON.stringify(pxObj(X));
function pxView(g){// g: 글(방 문서) 또는 이미 푼 묶음(일곱 밤 g 안의 px)
  let o;try{o=typeof g==='string'?JSON.parse(g):g}catch(e){return null}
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
  // rc(12-20): 봇이 맡았다가 돌려준 사람 자리 → 그 자리를 다시 직접 두는 첫 값 이름
  const rc={};if(o.rc!=null){if(typeof o.rc!=='object'||Array.isArray(o.rc))return null;for(const[i,k]of Object.entries(o.rc)){if(!/^\d$/.test(i)||+i>=n||!P[+i].u||!olKey(k))return null;rc[+i]=k}}
  return{pg:o.pg,sd:o.sd,P,L,L0:o.L0,cv:o.cv.slice(),...(Object.keys(rc).length?{rc}:{})};
}
// 참가자가 보낸 값 m(p·k 문서, 남이 쓴 글) = [시드, [[key, 값]…], 친구 한마디(p만, 없어도 됨)]. 이번 판(시드) 것만, 틀린 줄은 버림
function pxIn(m,sd){let a;try{a=JSON.parse(m)}catch(e){return[]}
  return Array.isArray(a)&&(a.length===2||a.length===3)&&a[0]===sd&&Array.isArray(a[1])?a[1].slice(-4).filter(e=>Array.isArray(e)&&e.length===2&&olKey(e[0])&&olVal(e[1])):[]}
function pxOut(sd,q,ch){let a=q.slice(-4),m;const o=a=>JSON.stringify(ch?[sd,a,ch]:[sd,a]);while((m=o(a)).length>400&&a.length>1)a=a.slice(1);return m}
// 친구 한마디(12-19 대표 '추천대로 끝까지', 단독 게임 판): 정해진 말 고르기만(타자 없음). m 세 번째 칸 [보낸 시각(서버 ms), OL_CHAT 번호]
//  쓰기 수: 보내는 기기에서 3초에 1번, 한 판 30번까지(OL_CHN·OL_CHT). 받는 기기는 30초 넘은 말은 안 보임(늦게 들어오거나 새로 고침해도 옛말이 안 뜸)
const OL_CHAT=['👋 안녕하세요!','👍 잘했어요!','😅 아깝다!','😏 속았지?','⏳ 잠깐만요!','🙏 고마워요!','🔥 한 판 더!','😤 다음엔 이긴다!'],OL_CHN=30,OL_CHT=3000;
function olChIn(m,sd){let a;try{a=JSON.parse(m)}catch(e){return null}const c=Array.isArray(a)&&a.length===3&&a[0]===sd?a[2]:null;
  return Array.isArray(c)&&c.length===2&&Number.isInteger(c[0])&&c[0]>0&&c[0]<9e15&&Number.isInteger(c[1])&&c[1]>=0&&c[1]<OL_CHAT.length?{t:c[0],k:c[1]}:null}
// 방장: 정해진 값을 공개 줄 L에 올린다. 몰래 고른 값(sec)은 모든 자리가 같은 key를 낼 때까지 hold에 두었다가 자리 순서로 한꺼번에
function pxAdd(X,k,i,v,sec){
  if(!sec){X.L.push([k,i,v]);return}
  const h=X.hold[k]||(X.hold[k]={});h[i]=v;
  if(X.P.some((s,j)=>!(j in h)))return;
  X.P.forEach((s,j)=>X.L.push([k,j,h[j]]));delete X.hold[k];
}
// 숨긴 값(a.hide): 정한 사람 기기와 방장 기기만 안다. a.see(자리 번호)=심판이 정한 숨긴 값을 그 자리 사람에게만 보여 줌.
//  pxKnow: 이 기기(me 자리, host 여부, cv=봇으로 바뀐 자리)가 i 자리 값을 알 수 있나. pxShow: 방장이 그 값을 공개 줄 L에 올리나(see가 남의 사람 자리일 때만)
// 내 자리가 봇으로 바뀐 뒤의 내 숨긴 값도 앎: 방장이 내 열쇠로 잠가 L에 실음(12-23 감사 1번), 봇이 되기 전에 정한 값은 이 기기 mine
function pxKnow(a,i,me,host,cv){return!a.hide||host||i===me&&me>=0||a.see===me}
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
// ── 일곱 밤 온라인(12-18 1단계, docs/online-survival.md): 방장 기기가 survival.js CORE(svJackpot·svMain·svVotes…)로 계산하고 공개해도 되는 것만 g에 ──
// g = {sv:1, d 날, ph 단계, S 자리 8개[{u,nm}|{b}](방장 0번), ps 자리마다 [칩, 살아 있음 1/0, 떨어진 날, 방패 1/0, 메인 1등 횟수],
//  q 질문 {i 번호, k 종류(SV_QK), w 물을 자리, o 고를 수 있는 자리(게임 고르기는 0부터 번호), dl 마감(서버 ms), s 몰래 1/0}|null, r 단계 결과(olSvR 모양), ln 대사 [[번호, 자리(-1=딜러), 글]…],
//  id 숨은 방패가 판에 있음 1/0, ih 숨은 방패 알림 {d 받은 날, v {자리: 그 사람 열쇠로 잠근 1/0}}(g만 봐서는 누가 받았는지 모름), rk 최종 순위 자리|null, co 공동 우승 1/0, px 그날 메인 게임 판(pxView 모양)|null,
//  tr 믿음(12-19 심리전) {사람 자리: 자리마다 그 봇이 이 사람을 믿는 마음 0~3, 봇 아니면 '-' 8글자}(화면은 내 줄만), pc 오늘 맺은 약속 [[말 건 자리, 받은 자리]…],
//  cm 오늘 숨은 방패 선언(12-19 2차) {자리: −1 거짓으로 드러남 · 0 의심 안 받음 · 1 진짜로 드러남},
//  쉽게(12-19): pu 오늘 받은 봇의 같이 찍기 제안 [[사람 자리, 봇 자리, 찍을 자리]…], rm·rq 🔥 소문·소문 결과 {사람 자리: 그 사람 열쇠로 잠근 [봇 자리, 소문에 나온 자리]·0 틀림/1 맞음/2 말이 통함}(그 기기만 풂, 방장 몫은 안 실음)}
const SV_PH=['am','split','day','pm','vote','idol','nom','gp','bet','cliff','night','gh','rr','final','end'],SV_QK=['jp','buy','vote','idol','nom','gp','bet','gh','rt','rr','sp','jy','fb','tk','pl','pa','ti','db','of'];
// 단계 결과 r(남이 쓴 값): 정수·참거짓·짧은 영문 글(게임 id), 그것들의 배열·묶음 세 겹까지. 화면은 자리 번호를 다시 범위 검사해서 쓴다
function olSvR(v,d=0){
  if(v===null||typeof v==='boolean'||Number.isInteger(v)&&v>=-999&&v<=99999)return true;
  if(typeof v==='string')return/^[a-z0-9]{1,12}$/.test(v);
  if(d>=3)return false;
  if(Array.isArray(v))return v.length<=16&&v.every(x=>olSvR(x,d+1));
  return!!v&&typeof v==='object'&&Object.keys(v).length<=16&&Object.entries(v).every(([k,x])=>/^[a-z0-9]{1,8}$/i.test(k)&&olSvR(x,d+1));
}
// 방 문서 g(방장이 쓴 값)를 화면용으로. 하나라도 모양이 틀리면 null(그 변경은 무시)
function olSv(g){
  let o;try{o=typeof g==='string'?JSON.parse(g):g}catch(e){return null}
  const I=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b,obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v),seats=v=>Array.isArray(v)&&v.every(i=>I(i,0,OL_MAX-1))&&new Set(v).size===v.length;
  if(!obj(o)||o.sv!==1||!I(o.d,1,30)||!SV_PH.includes(o.ph)||!Array.isArray(o.S)||o.S.length!==OL_MAX||!Array.isArray(o.ps)||o.ps.length!==OL_MAX)return null;
  const S=[];
  for(const s of o.S){
    if(s&&typeof s.u==='string'&&OL_ID.test(s.u)&&typeof s.nm==='string'&&NICK_RE.test(s.nm))S.push({u:s.u,nm:s.nm});
    else if(s&&typeof s.b==='string'&&BOTS.some(b=>b.id===s.b))S.push({b:s.b});else return null}
  if(!S[0].u||new Set(S.map(s=>s.u||s.b)).size!==S.length)return null;
  const ps=[];for(const p of o.ps){if(!Array.isArray(p)||p.length!==5||!I(p[0],-99,9999)||!I(p[1],0,1)||!I(p[2],0,30)||!I(p[3],0,1)||!I(p[4],0,30))return null;ps.push(p.slice())}
  let q=null;
  if(o.q!=null){const x=o.q;if(!obj(x)||!I(x.i,1,1e5)||!SV_QK.includes(x.k)||!seats(x.w)||!x.w.length||!seats(x.o)||!I(x.dl,0,9e15)||!I(x.s,0,1))return null;q={i:x.i,k:x.k,w:x.w.slice(),o:x.o.slice(),dl:x.dl,s:x.s}}
  if(o.r!=null&&!(obj(o.r)&&olSvR(o.r)))return null;
  if(!Array.isArray(o.ln)||o.ln.length>12)return null;const ln=[];
  for(const l of o.ln){if(!Array.isArray(l)||l.length!==3||!I(l[0],1,1e6)||!I(l[1],-1,OL_MAX-1)||typeof l[2]!=='string'||!l[2]||l[2].length>120)return null;ln.push(l.slice())}
  let ih=null;
  if(o.ih!=null){if(!obj(o.ih)||!I(o.ih.d,1,30)||!obj(o.ih.v))return null;const v={};
    for(const[k,c]of Object.entries(o.ih.v)){if(!/^[0-7]$/.test(k)||!Array.isArray(c)||!c.length||c.length>2||!c.every(x=>typeof x==='string'&&x.length<=40))return null;v[k]=c.slice()}ih={d:o.ih.d,v}}
  if(o.rk!=null&&!(seats(o.rk)&&o.rk.length===OL_MAX))return null;
  let px=null;if(o.px!=null&&!(px=pxView(o.px)))return null;
  if(o.ph==='end'&&o.rk==null)return null;
  const tr={};if(o.tr!=null){if(!obj(o.tr))return null;for(const[k,v]of Object.entries(o.tr)){if(!/^[0-7]$/.test(k)||typeof v!=='string'||!/^[0-3-]{8}$/.test(v))return null;tr[k]=v}}
  let pc=[];if(o.pc!=null){if(!Array.isArray(o.pc)||o.pc.length>16||!o.pc.every(x=>seats(x)&&x.length===2))return null;pc=o.pc.map(x=>x.slice())}
  const cm={};if(o.cm!=null){if(!obj(o.cm))return null;for(const[k,v]of Object.entries(o.cm)){if(!/^[0-7]$/.test(k)||!I(v,-1,1))return null;cm[k]=v}}
  let pu=[];if(o.pu!=null){if(!Array.isArray(o.pu)||o.pu.length>16||!o.pu.every(x=>seats(x)&&x.length===3))return null;pu=o.pu.map(x=>x.slice())}
  const lk=v=>{const m={};if(v==null)return m;if(!obj(v))return null;for(const[k,c]of Object.entries(v)){if(!/^[0-7]$/.test(k)||!Array.isArray(c)||!c.length||c.length>2||!c.every(x=>typeof x==='string'&&x.length<=40))return null;m[k]=c.slice()}return m},rm=lk(o.rm),rq=lk(o.rq);
  if(!rm||!rq)return null;
  return{d:o.d,ph:o.ph,S,ps,q,r:o.r||{},ln,id:o.id===1?1:0,ih,rk:o.rk?o.rk.slice():null,co:o.co===1?1:0,px,tr,pc,cm,pu,rm,rq};
}
// 친구가 보낸 일곱 밤 답(p·k 문서의 m, 남이 쓴 글): ['sv', 질문 번호(0=열쇠만), 값(참거짓·자리 번호·null·한마디 묶음 수 olTk), k 문서면 열쇠]. 모양이 틀리면 null
function olSvA(m){let a;try{a=JSON.parse(m)}catch(e){return null}
  if(!Array.isArray(a)||a[0]!=='sv'||!Number.isInteger(a[1])||a[1]<0||a[1]>1e5)return null;
  const v=a[2];if(!(v===null||typeof v==='boolean'||Number.isInteger(v)&&(v>=0&&v<OL_MAX||v>=100&&v<484)))return null;
  return{i:a[1],v,ky:pxKyOk(a[3])?a[3]:null}}
// 질문 종류별 답: 투표·지목·빈 의자 표·배심원 표·게임 고르기(벼랑 끝 0/1, 결승 첫 보드 0~2) = q.o 안의 수(투표는 자기 자리 빼고 — 부른 쪽이 확인), 베팅 = q.o 안의 자리 또는 false(안 걺), 나머지(금고·방패·숨은 방패·재도전·재도전 결과) = 참거짓
// 한마디(12-19 심리전, 정해진 말 고르기만): 한 수 = 100 + 말 종류 k(SV_TK 번호)×64 + 말 건 상대 자리 b×8 + 같이 찍을 자리 x. tk 저녁 한마디(b는 q.o 안), pl 동점·지목 전 한마디(b는 정하는 사람 q.o[0], 약속은 없음)
//  동점 결정 ti = q.o 안의 자리 또는 false(돌림판에 맡김), 약속 받기 pa·의심 db = 참거짓
//  2차(12-19): tk에 claim(「숨은 방패 있어요」 — b·x는 0), pl에 bribe(밤 지목 전 「칩 드릴게요」 — x = 칩 1~3)
//  쉽게(12-19): 😠 경고(warn)는 뺌 — tk는 약속·같이 찍기·부탁·선언만, pl은 같이 고르기·부탁·뒷거래만. 봇 제안 받기 of = 참거짓. 👉 대상·🪙 칩 수는 방장이 CORE(svPushTo·svDealN)로 다시 정함
const SV_TK=['pact','push','beg','warn','claim','bribe'],olTkV=(k,b,x)=>100+k*64+b*8+(x|0),olTk=v=>({k:(v-100)>>6,b:(v-100)>>3&7,x:(v-100)&7});
const SV_QN=['vote','nom','gh','gp','jy','fb'],olSvOk=(q,v)=>SV_QN.includes(q.k)?Number.isInteger(v)&&q.o.includes(v):q.k==='bet'||q.k==='ti'?v===false||Number.isInteger(v)&&q.o.includes(v)
  :q.k==='tk'||q.k==='pl'?v===false||Number.isInteger(v)&&v>=100&&(t=>{const k=SV_TK[t.k],ps=k!=='push'||q.o.includes(t.x)&&t.x!==t.b;
    return q.k==='tk'?k==='claim'?!t.b&&!t.x:t.k<3&&q.o.includes(t.b)&&ps:t.b===q.o[0]&&(k==='bribe'?t.x>=1&&t.x<=3:(k==='push'||k==='beg')&&ps)})(olTk(v)):typeof v==='boolean';
// 속마음은 봇만(svHint와 같고 사람 자리 hum은 뺌 — 사람 표는 사람이 정함)
function olSvHint(st,nom,order,puts,R,hum){
  const bots=svAlive(st).filter(p=>!hum.has(p.id)).map(p=>p.id);if(!bots.length)return null;
  const id=bots[Math.floor(R()*bots.length)],real=svVoteBot(st,id,nom,order,puts,null,R);if(!real)return null;
  const T=svTargets(st,nom).filter(x=>x!==id&&x!==real),lie=['fox','bluff'].includes(svType(id))&&T.length&&R()<.3;
  return{id,real,shown:lie?T[Math.floor(R()*T.length)]:real,lie:!!lie}}
// 일곱 밤 개표·지목 뒤 내 약속 결과(C.s7v)를 이 기기에 둔 것 검사 — 새로 고침 뒤 다시 읽어 도장이 남게(12-20 10번: 개표 뒤 새로 고침하면 다음 단계 방 문서엔 pv가 없어 도장이 사라졌음)
function s7VOk(v){const I=Number.isInteger,b=x=>x===0||x===1;return!!v&&typeof v==='object'&&I(v.d)&&v.d>0&&v.d<99&&(v.k==='v'&&Array.isArray(v.pv)&&v.pv.length<=16&&v.pv.every(r=>Array.isArray(r)&&r.length===5&&I(r[0])&&I(r[1])&&r.slice(2).every(b))||v.k==='n'&&I(v.n)&&I(v.t))}
// CORE END

(()=>{
const FAKE=/[?&]olfake\b/.test(location.search),FB=/[?&]fb\b/.test(location.search);
if(!FAKE&&!FB&&!/github\.io$/.test(location.hostname))return;
const F=FAKE?{room:null,p:{},k:{}}:null;// 가짜 저장소(화면 시험)
// 가짜 모드 쓰기·읽기 셈(nw·nr, 12-23 감사 9번 — 무료 한도는 읽기 5만이 먼저 참): 방 문서·p는 방의 모든 기기가 구독, k는 방장만 → 쓰기 1번에 읽기 n번
// shortcut: 들어갈 때 한 번 읽기(get)·쓴 기기 자신의 읽기도 구독 수에 넣은 위쪽 어림, 실제 수는 Firebase 콘솔 사용량으로 맞춰 볼 것
const fw=n=>{F.nw=(F.nw||0)+1;if(!n)F.np=(F.np||0)+1;F.nr=(F.nr||0)+(n||Math.max(1,Object.keys(F.p).length))};
let db=null,U='',C=null,busy=false;// C = 지금 들어간 방
const now=()=>Date.now()+(C&&C.skew||0);
// 이 창이 다른 창·기기에 밀려났나(account.js lsOff)
const off=()=>typeof lsOff!=='undefined'&&lsOff;
// 다시 들어오기 열쇠(방 코드별): 단독 게임 판에서 내가 낸 값 ls_pxm_{코드}_{시드} · 일곱 밤 내 열쇠 ls_s7k_{코드}
//  12-18 점검: 탭(sessionStorage)에만 두어 카톡으로 다시 열면(새 탭) 판이 어긋나 튕기거나 숨은 방패를 못 풀었음 → 이 기기 저장소. 다른 방 것은 들어갈 때, 전부는 방을 나갈 때 지움
const lsGet=k=>{try{return localStorage.getItem(k)}catch(e){return null}},lsSet=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}};
function olKeys(keep){try{for(let i=localStorage.length-1;i>=0;i--){const k=localStorage.key(i);if(/^ls_(pxm|s7k)_/.test(k)&&!(keep&&(k==='ls_s7k_'+keep||k.startsWith('ls_pxm_'+keep+'_'))))localStorage.removeItem(k)}}catch(e){}}
// 온라인 판 기록은 한 판에 한 번(다시 그리기·새로 고침·새 탭에도): 마지막으로 센 판의 열쇠를 이 기기에 둠
function olBook(k){if(lsGet('ls_olbk')===k)return false;lsSet('ls_olbk',k);return true}// 서버 시각 어림(기기 시계 차이 보정)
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
.olcd{position:relative;text-align:center}
.olcode{margin:6px 0 12px;font-family:"Noto Sans KR","Apple SD Gothic Neo",sans-serif;font-size:48px;font-weight:900;line-height:1.1;letter-spacing:.3em;padding-left:.3em;background:linear-gradient(180deg,#f6e2b0,#b8904c);-webkit-background-clip:text;background-clip:text;color:transparent}
.olcd .btn{width:100%}
.olnet{position:fixed;top:0;left:0;right:0;z-index:60;pointer-events:none;padding:9px 14px calc(9px);padding-top:calc(9px + env(safe-area-inset-top));background:#6b1a24;color:#fff;font-size:13px;font-weight:700;text-align:center;box-shadow:0 6px 18px -6px #000}
#olWt{background:#2c2a24;color:#f1e3bf;font-size:12px;padding:6px 12px;padding-top:calc(6px + env(safe-area-inset-top))}
.olcb{display:flex;gap:8px}.olcb .btn{flex:1}
.olhid{position:absolute;top:4px;right:4px;margin:0;min-width:40px;min-height:40px;padding:0 12px;background:none;border:0;color:var(--mu);font:inherit;font-size:12.5px;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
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
.olurl:empty{display:none}.olurl{margin-top:8px;min-height:17px;font-size:12.5px;color:var(--gold2);word-break:break-all;-webkit-user-select:text;user-select:text}
.olseats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
.ols{display:flex;align-items:center;gap:8px;min-width:0;min-height:48px;padding:7px 8px;border:1px solid rgba(255,255,255,.06);border-radius:5px;background:rgba(0,0,0,.2)}
.ols>div,.ols>.olt{min-width:0}.olkick{width:100%;font:inherit;color:inherit;text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}.olkick .mono{position:relative}.olx{position:absolute;top:-6px;right:-7px;width:18px;height:18px;border-radius:50%;display:grid;place-items:center;font-size:11px;font-weight:800;line-height:1;color:#f3a29a;background:#24161a;border:1px solid rgba(224,87,77,.65)}@media (hover:hover){.olkick:hover{border-color:rgba(224,87,77,.5)}.olkick:hover .olx{color:var(--red)}}.ols b{display:block;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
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
.olgm button:disabled,.olgm [aria-disabled=true]{cursor:default}.olgm button:disabled[aria-checked=false]{opacity:.45}
/* 게임 칸: 모드 2칸(일곱 밤·단독 게임, 12-18 마지막 의자는 단독 메인 탭 맨 앞) → 단독이면 분류 탭 4개 + 그 분류만 2열 작은 칸(12-17 대표: 47개 한 줄 목록이 너무 길고 서바이벌이 묻힘) */
.olmd{grid-template-columns:repeat(2,minmax(0,1fr))}.olmd button{min-height:44px}.olmd b{display:inline;font-size:14.5px}.olmd small{display:inline;margin:0 0 0 6px}
.oltb{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;margin:8px 0 6px}.oltb button{min-width:0;min-height:40px;padding:5px 2px;border:1px solid rgba(255,255,255,.1);border-radius:5px;background:transparent;color:var(--mu);font:inherit;font-size:12.5px;font-weight:700;line-height:1.25;word-break:keep-all;cursor:pointer;-webkit-tap-highlight-color:transparent}.oltb small{display:block;font-size:11px;font-weight:400}.oltb [aria-selected=true]{border-color:var(--gold);color:var(--gold2);background:rgba(203,165,94,.12)}
@media (max-width:400px){.oltb .tw{display:none}}
.olls{grid-template-columns:repeat(2,minmax(0,1fr));row-gap:5px}.olls button{min-height:40px;padding:4px 6px}.olls b{font-size:12.5px;line-height:1.2}.olls small{margin-top:1px;font-size:11px;line-height:1.2}
.olsh{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 10px}.olsh h2{flex:1;min-width:0;margin:0}
.olsn{display:flex;gap:6px}.olsn[hidden]{display:none}.olsn button{min-width:44px;min-height:40px;padding:0;border:1px solid var(--gold);border-radius:6px;background:transparent;color:var(--gold2);font:inherit;font-size:20px;font-weight:700;line-height:1;cursor:pointer;-webkit-tap-highlight-color:transparent}.olsn button:disabled{opacity:.35;border-color:rgba(255,255,255,.15);color:var(--mu);cursor:default}
#olHw{background:#5a4718}
/* 친구 한마디(12-19): 위 막대 💬 → 말 8개 고르기 판(창 대신 — 게임 질문 창과 안 겹치게), 받은 말은 위에 잠깐 띠 + 대화창 줄 */
.olcp{position:fixed;z-index:60;top:56px;left:50%;transform:translateX(-50%);width:min(320px,calc(100vw - 16px));padding:10px;border:1px solid var(--gold);border-radius:8px;background:#141217;box-shadow:0 10px 30px rgba(0,0,0,.6)}
.olcp[hidden],.olct[hidden]{display:none}.olcp p{margin:0 0 8px;font-size:12.5px;text-align:center;color:var(--mu,#aaa)}
.olcp div{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}.olcp button{min-height:44px;padding:4px 6px;border:1px solid rgba(255,255,255,.14);border-radius:6px;background:rgba(255,255,255,.04);color:var(--tx);font-size:14px;word-break:keep-all}
.olcp button:disabled{opacity:.4}
.olct{position:fixed;z-index:59;top:58px;left:50%;transform:translateX(-50%);max-width:calc(100vw - 24px);padding:7px 14px;border:1px solid rgba(203,165,94,.6);border-radius:18px;background:rgba(20,18,23,.94);color:var(--tx);font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none}
.olct b{color:var(--gold2);margin-right:6px}
.olsel{margin:10px 0 0;font-size:13px;line-height:1.5;color:var(--tx);text-align:center;word-break:keep-all}
@media (min-width:700px){.olseats{grid-template-columns:repeat(4,minmax(0,1fr))}}
</style>`);
$('#lobby .main-sv').insertAdjacentHTML('afterend',`<div class="sec olb"><h2>친구와 온라인<span class="olwait" id="olWait" hidden></span></h2>
<p class="olp">일곱 밤과 단독 게임 ${OL_LS.length}개를 친구와 함께.</p><p class="ollive" id="olLive" hidden></p>
<div class="olbs"><button class="btn" type="button" data-ol="make">방 만들기</button><button class="btn ghost" type="button" data-ol="auto">빈 방 바로 입장</button></div>
<form class="olf" novalidate><input name="code" maxlength="4" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="방 코드 4자" aria-label="방 코드"><button class="btn ghost" type="submit">코드로 입장</button></form>
<div class="olh"><b>열린 방</b><button class="btn ghost olrf" type="button" data-ol="list">↻ 새로고침</button></div><div class="oll" id="olList"><p class="olnone">이 칸이 화면에 보이면 열린 방을 불러와요.</p></div><div class="olpg" id="olPg" hidden><button class="btn ghost" type="button" data-ol="pg" data-d="-1" aria-label="이전 목록">‹</button><span id="olPgN"></span><button class="btn ghost" type="button" data-ol="pg" data-d="1" aria-label="다음 목록">›</button></div>
<div class="olmsg" id="olMsg" role="status"></div></div>`);
const PXT={sv7:['일곱 밤','2~8명 서바이벌'],chair:['마지막 의자','3~8명 의자 게임'],mill:['나인 멘스 모리스','1:1 보드'],rps:['선언 가위바위보','1:1 몰래 고르기'],
  kalah:['만칼라','1:1 보드'],reversi:['흑백 뒤집기','1:1 보드'],tiger:['호랑이와 염소','1:1 보드'],umul:['우물고누','1:1 보드'],bid4:['경매 사목','1:1 몰래 걸기'],tug:['칩 줄다리기','1:1 몰래 고르기'],seize:['의자 쟁탈','1:1 동시 이동'],duel9:['숫자 결투','1:1 몰래 고르기'],bomb:['폭탄 상자','1:1 숨기고 열기'],eqguess:['수식 맞히기','1:1 몰래 정답'],pass21:['떠넘기기 21','1:1 카드'],halves:['나누고 고르기','1:1 몰래 보기'],linkduel:['선 잇기 대결','1:1 보드'],flippoker:['뒤집힌 포커','1:1 기억 카드'],memcalc:['기억 계산 버저','1:1 버저'],
  magic:['마방진','2~8명 시간 겨루기'],link:['선 잇기','2~8명 시간 겨루기'],knight:['나이트 투어','2~8명 시간 겨루기'],fence:['울타리','2~8명 시간 겨루기'],tangram:['칠교 실루엣','2~8명 시간 겨루기'],liar:['거짓말쟁이 찾기','2~8명 시간 겨루기'],scale:['가짜 칩 저울','2~8명 시간 겨루기'],skyline:['빌딩 숲','2~8명 시간 겨루기'],pixel:['숫자 그림','2~8명 시간 겨루기'],
  auction:['눈치 경매','3~8명 몰래 입찰'],bridge:['출렁다리','3~8명 몰래 추 올리기'],council:['의자 회의','3~8명 제안·투표'],market:['마감 장터','3~8명 몰래 값 정하기'],
  tablefit:['합석','4~8명 몰래 자리 고르기'],jar:['쌓이는 항아리','3~8명 버티기'],gauge:['모두의 눈금','3~8명 몰래 숫자'],wordtemp:['비밀 단어','3~8명 단어 추리'],dots:['땅 넓히기','2~6명 보드'],chicken:['정면 승부','2~4명 몰래 카드'],
  dutch:['떨이 경매','3~8명 먼저 누르기'],buzzer:['숫자 조합 버저','2~4명 버저'],
  bluff:['허세 카드','3~8명 엎은 카드'],cards3:['사라진 카드 3장','3~6명 추리'],vault:['비밀 금고','3~6명 비밀번호 추리'],dice:['주사위 거짓말','3~8명 숨긴 주사위'],masque:['가면 무도회','5~8명 숨은 정체'],
  race:['몰래 응원 경주','3~8명 숨긴 응원'],pact:['약속의 잔','4~8명 짝·몰래 고르기'],holdem:['홀덤 한 판','2~4명 카드'],targetbet:['목표 숫자 베팅','2~4명 카드 베팅']};
// 퍼즐(cat puzzle)은 같은 문제 시간 겨루기: 사람 2~8명, 봇 없음. 연습장 게임 자리 수 = 게임 기본 인원(사람이 더 많으면 사람 수, 게임 범위 최대까지)
const pxRc=pg=>!!(GAMES[pg]&&GAMES[pg].cat==='puzzle'),pxRg=pg=>{const g=GAMES[pg]||{},d=g.players||2;return g.range||[d,d]};
const pxCt=pg=>(GAMES[pg]||{}).cat||'main';// 단독 게임 분류 탭(index.html CATS)
// s = 방장이 −/+로 정한 자리 수(0이면 게임 기본 인원). 사람 수·게임 최소보다 적게는 안 됨
const pxN=(pg,n=0,s=0)=>pg==='chair'||pg==='sv7'||pxRc(pg)?OL_MAX:Math.min(pxRg(pg)[1],Math.max(s||(GAMES[pg]||{}).players||2,n,pxRg(pg)[0]));
// 방 목록 한 줄의 게임·자리 수(대기실 g = {pg,s}). 게임 중인 방은 목록에 안 나와서 대기실 값만 본다
const roomG=d=>{const g=d.st==='wait'&&typeof d.g==='string'?d.g:'',pg=olPg(g);return{pg,cap:pxN(pg,Number.isInteger(d.n)?d.n:0,olGs(g))}};
// 폰이면 「링크 보내기」(공유 창), 아니면 복사
const SHARE=!!navigator.share&&matchMedia('(pointer:coarse)').matches;
$('#game').insertAdjacentHTML('beforebegin',`<section id="room" class="screen" hidden>
<div class="top"><button class="ib" id="olQuit" type="button" aria-label="나가기">←</button><div class="ttl">친구와 온라인</div><span class="pill" id="olPill"></span></div>
<div class="sec olcd frame"><div class="kick">ROOM CODE</div><div class="olcode" id="olCode"></div><div class="olcb"><button class="btn ghost" id="olCopy" type="button">${SHARE?'링크 보내기':'링크 복사'}</button><button class="btn ghost" id="olCopyC" type="button">코드 복사</button></div><button class="olhid" id="olHide" type="button" aria-pressed="false">코드 가리기</button><div class="olurl" id="olUrl" role="status"></div></div>
<div class="sec frame"><h2>게임</h2><div class="olgm olmd" role="radiogroup" aria-label="모드 고르기"><button type="button" role="radio" aria-checked="false" data-pg="sv7"><b>일곱 밤</b><small>2~8명</small></button><button type="button" role="radio" aria-checked="false" data-md="px"><b>단독 게임</b><small>${OL_LS.length}개</small></button></div>
<div id="olPxW" hidden><div class="oltb" role="tablist" aria-label="게임 분류">${CATS.map(([k,t])=>`<button type="button" role="tab" aria-selected="false" data-ct="${k}">${t}<small></small></button>`).join('')}</div>
<div class="olgm olls" role="radiogroup" aria-label="게임 고르기">${OL_LS.map(id=>`<button type="button" role="radio" aria-checked="false" data-pg="${id}"><b>${PXT[id][0]}</b><small>${PXT[id][1].split(' ')[0]}</small></button>`).join('')}</div></div><p class="olsel" id="olSel"></p><p class="olnote" id="olGmN" hidden></p></div>
<div class="sec frame"><div class="olsh"><h2 id="olSeatH">자리 8칸</h2><span class="olsn" id="olSn" hidden><button type="button" data-sn="-1" aria-label="자리 하나 줄이기">−</button><button type="button" data-sn="1" aria-label="자리 하나 늘리기">+</button></span></div><div class="olseats" id="olSeats"></div><p class="olnote" id="olNote"></p></div>
<div class="sec frame" id="olSet" hidden><h2>방 설정</h2><button class="olsw" id="olPub" type="button" role="switch" aria-checked="false"><span class="olsw-t"><b>방 목록에 공개</b><small></small></span><span class="sw" aria-hidden="true"></span></button><button class="olsw" id="olLk" type="button" role="switch" aria-checked="false"><span class="olsw-t"><b>비밀번호</b><small></small></span><span class="sw" aria-hidden="true"></span></button><button class="olsw" id="olWa" type="button" role="switch" aria-checked="true"><span class="olsw-t"><b>탈락 뒤 관전</b><small></small></span><span class="sw" aria-hidden="true"></span></button></div>
<div class="bar"><button class="btn cta" id="olGo" type="button">시작</button></div></section>`);
// 안내 글. 실패 안내가 화면 밖(로비 아래쪽 — 초대 링크로 열면 화면이 맨 위라 안 보였음, 12-18 점검)이면 창으로도 띄운다
const msg=t=>{const m=$('#olMsg');m.textContent=t||'';
  if(t&&!/…$/.test(t)&&!C){const r=m.getBoundingClientRect();if($('#lobby').hidden||r.top<0||r.bottom>innerHeight)openDlg(`<h3>${esc(t)}</h3><button class="btn" data-close>확인</button>`)}};
// 연결 끊김 띠(12-08 팬 사이트 '연결 끊김 · 다시 연결하는 중'): 방·판에 있을 때만. 파이어베이스는 다시 이어지면 저절로 따라온다
// 방장 연결 기다림 띠(olHw)도 같은 모양
function band(id,t){let b=$('#'+id);if(!t||!C){if(b)b.remove();return}if(!b){b=document.createElement('div');b.id=id;b.className='olnet';b.setAttribute('role','status');document.body.appendChild(b)}if(b.textContent!==t)b.textContent=t}
const netBar=on=>band('olNet',on&&'인터넷 연결이 끊겼어요. 다시 연결하는 중…');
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
  return CAST[0].name!=='나'?CAST[0].name:guestName();// 손님 이름은 첫 화면 카드와 같게(index.html guestName)
}
// 방 문서 쓰기(방장만). 하트비트를 늘 같이 쓴다
function hw(o){
  C.lastW=Date.now();
  if(FAKE){fw();Object.assign(F.room,o,{hb:Date.now()});const c=C;setTimeout(()=>C===c&&roomData({...F.room},true),20);return}
  rref(C.code).update({...o,hb:SV()}).catch(warn);
}
// 내 참가자 문서 p 쓰기: 라운드가 바뀌었으면 선언·골랐음을 지우고
function my(o){
  const rk=C.V?C.V.rk:0;if(C.my.r!==rk)Object.assign(C.my,{r:rk,a:-1,d:false});Object.assign(C.my,o);
  if(FAKE){fw();F.p[U]={...C.my,t:Date.now()};const c=C;setTimeout(()=>C===c&&pData(F.p),20);return}
  sub('p').set({...C.my,t:SV()}).catch(warn);
}
// 고른 의자는 따로(k/{내 uid}, 본인·방장만 읽음). 그다음 p에 '골랐음'만 → 다른 사람 화면에 ✓
function myK(k){
  if(FAKE)fw(1),F.k[U]={r:C.V.rk,k};else sub('k').set({r:C.V.rk,k,t:SV()}).catch(warn);
  my({d:true});
}
// ts0: 방이 생긴 시각(ms) — 같은 코드 옛 방의 강퇴 기록은 무시하려고
function enter(code,host,ts0){
  if(off())throw new Error('off');// 들어가는 사이 다른 창·기기에 밀려남 → 안 들어감(같은 계정이 두 자리에 앉지 않게)
  C={code,host,ts0,hostId:host?U:'',PD:{},KD:{},gn:{},room:null,V:null,key:null,rk:0,skew:null,hb:0,lastW:Date.now(),my:{nm:myName(),r:0,a:-1,d:false},said:new Set()};
  try{history.replaceState(null,'',location.pathname+'?'+(FAKE?'olfake&':FB?'fb&':'')+'room='+code);sessionStorage.setItem('ls_olr',code)}catch(e){}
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
  olKeys(code);C.iv=setInterval(tick,250);wake(true);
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
// 끝난 방(st 'end' — 마지막 의자·일곱 밤 결과 화면)에 그 판 사람이 새로 고침으로 돌아옴(12-23 감사 6번). 남은 못 들어옴(꽉 찬 방에 끼지 않게). olIn은 판 중일 때만 참
const olWas=d=>d.st==='end'&&olIn({...d,st:'play'},U);
// pw: 비밀번호 창에서 넣은 값(없으면 잠긴 방일 때 창을 연다)
async function join(code,pw){
  msg('방에 들어가는 중…');await conn();
  if(FAKE){const r=(F.list||[]).find(x=>x.id===code);if(r&&r.lk&&pw!==r.pw)return msg(''),pwDlg(code,pw==null?'':'비밀번호가 달라요');if(F.room&&F.room.host!==U){const ig=olIn(F.room,U);if(F.room.st!=='wait'&&!ig&&!olWas(F.room))return msg('이미 게임 중인 방이에요');enter(code,false,0);C.rj=ig&&Date.now();my(ig?{}:{d:true});return}if(F.room&&F.room.host===U&&pxCan(code,F.room)){enter(code,true,0);C.rj=Date.now();return}return make(false)}// 남의 가짜 방(두 기기 시험 sim/play-practice.js가 옮겨 줌)엔 규칙 소개 없이 준비 완료로
  const s=await rref(code).get();
  if(!s.exists)return msg('방을 찾지 못했어요. 코드를 확인해 주세요');
  const d=s.data(),inGame=olIn(d,U);// 하던 판(서바이벌·단독 게임)에 다시 들어옴
  // 방장이 판 중 새로 고침(12-20): 단독 게임 판이고 이 기기에 판 상태가 있으면 방장으로 이어 함. 아니면(일곱 밤·마지막 의자·퍼즐 겨루기) 예전처럼 닫음
  if(d.host===U&&d.st!=='wait'&&!pxCan(code,d)){bye({code,host:true,PD:{},KD:{}});return msg('끊긴 방이라 닫았어요. 새로 만들어 주세요')}
  if(d.host!==U&&Date.now()-ms(d.hb)>OL_LIVE)return msg('방장이 자리를 비운 방이에요');
  if(d.st!=='wait'&&!inGame&&!olWas(d))return msg('이미 게임 중인 방이에요');
  if(d.st==='wait'&&d.host!==U&&d.n>=OL_MAX)return msg('방이 꽉 찼어요');
  // 이 방에서 내보내진 사람(이 방이 생긴 뒤 기록)은 못 들어온다 — 규칙도 막지만 먼저 알려 준다
  if(d.host!==U){const k=await rref(code).collection('b').doc(U).get();if(k.exists&&!(ms(k.data().t)<ms(d.ts)))return msg('방장이 내보낸 방이라 들어갈 수 없어요')}
  // 잠긴 방: 이미 들어와 있던 사람(새로 고침)은 그대로, 아니면 비밀번호를 j/{내 uid}에 적어 본다 — 틀리면 규칙이 막는다
  if(d.lk===true&&d.host!==U&&!inGame&&!(await rref(code).collection('p').doc(U).get()).exists){
    // 새로 고침(12-23): 전에 맞힌 번호(j)가 남아 있으면 규칙이 p 쓰기를 받는다 → 먼저 써 보고, 거절될 때만 비밀번호를 묻는다
    if(pw==null)try{await rref(code).collection('p').doc(U).set({nm:myName(),r:0,a:-1,d:false,t:SV()})}catch(e){if(e&&e.code==='permission-denied')return msg(''),pwDlg(code);throw e}
    else try{await rref(code).collection('j').doc(U).set({pw})}catch(e){if(e&&e.code==='permission-denied')return msg(''),pwDlg(code,'비밀번호가 달라요');throw e}
  }
  // 하던 판에 다시 들어옴: 내 문서가 남아 있으면 그대로(이 라운드에 고른 것 유지), 나갈 때 지워졌으면 다시 써야 방장이 내 자리를 봇으로 안 바꾼다
  const had=inGame&&!!(await rref(code).collection('p').doc(U).get().catch(()=>null))?.exists;
  enter(code,d.host===U,ms(d.ts));C.rj=inGame&&Date.now();if(!had||inGame&&olSv(d.g))my({});// 일곱 밤은 남은 p도 다시 씀(무응답으로 빠진 자리 되돌림, 12-23)
  // 규칙을 아는 사람은 건너뛰고, 모르는 사람은 읽는 동안 방장이 기다린다(대표 12-06). 고른 게임의 소개(12-18 점검: 늘 마지막 의자였음)
  if(!inGame&&d.st==='wait'&&d.host!==U&&!AUTO){const pg=olPg(d.g);if(INTRO[pg])openIntro('ready',pg,ready);else ready()}
}
async function auto(){
  msg('빈 방을 찾는 중…');await conn();
  if(FAKE)return make(true);
  // 하트비트 한 칸 조건만(복합 색인 필요 없음). 대기·공개·자리는 받아서 거른다
  const q=await db.collection('rooms').where('hb','>',firebase.firestore.Timestamp.fromMillis(Date.now()-OL_LIVE)).orderBy('hb','desc').limit(30).get();// 12-18 점검: 정렬 없으면 오래된 30개만 왔음
  const id=olPickRoom(q.docs.map(x=>{const d=x.data();return{id:x.id,st:d.st,pub:d.pub,lk:d.lk===true,n:d.n,hb:ms(d.hb),...roomG(d)}}),Date.now());
  return id?join(id):make(true);
}
// 열린 방 목록(최대 20개, 한 쪽에 5개): 방 이름은 방장 닉네임(p/{방장}에서 읽고 검사)
let LR=[],LP=0,ON=0;const OL_PG=5,NMC={};// NMC: 방장 이름(방 코드/방장별) — 1분마다 다시 불러도 이름은 한 번만 읽는다
async function list(quiet){
  // 「불러오는 중」은 정말 불러올 때만(12-20 38번: 이 칸이 안 보여 안 불러오는데도 늘 떠 있었음). 이미 그린 목록은 그대로 두고 바꿈
  olAt=Date.now();if(!quiet)msg('방 목록을 불러오는 중…');if(!$('#olList .olr'))$('#olList').innerHTML='<p class="olnone">방 목록을 불러오는 중…</p>';await conn();
  let rows;
  if(FAKE){rows=(F.list||[]).slice(0,20).map(r=>({...roomG({st:'wait',...r}),...r}));ON=olOnline(rows.map(r=>({hb:Date.now(),...r})),Date.now())}// 화면 시험이 넣은 가짜 방
  else{
    const q=await db.collection('rooms').where('hb','>',firebase.firestore.Timestamp.fromMillis(Date.now()-OL_LIST)).orderBy('hb','desc').limit(30).get();
    const all=q.docs.map(x=>{const d=x.data();return{id:x.id,st:d.st,pub:d.pub,lk:d.lk===true,n:d.n,hb:ms(d.hb),host:d.host,...roomG(d)}});
    rows=olOpenRooms(all,Date.now(),OL_LIST).slice(0,20);ON=olOnline(all,Date.now());
    await Promise.all(rows.map(async r=>{r.nm='';if(typeof r.host!=='string'||!OL_ID.test(r.host))return;const k=r.id+'/'+r.host;if(k in NMC)return r.nm=NMC[k];
      try{const p=await rref(r.id).collection('p').doc(r.host).get(),nm=p.exists?p.data().nm:'';if(typeof nm==='string'&&NICK_RE.test(nm))r.nm=NMC[k]=nm}catch(e){warn(e)}}));
  }
  msg('');LR=rows;if(!quiet)LP=0;drawList();
}
// 살아 있는 로비: 온라인 칸이 화면에 보이면 목록·인원을 불러오고, 보이는 동안 2분마다 다시. 온라인 칸을 누르지 않으면 10번(20분)까지만
//  (12-18 점검: 아무 데나 눌러도 10번 제한이 0으로 돌아가고, 칸이 안 보여도 1분마다 읽었음 — 서버 읽기 줄이기)
let OLV=false,olAt=0,olAR=0;
const olFail=e=>{warn(e);msg('');$('#olList').innerHTML='<p class="olnone">목록을 불러오지 못했어요. 새로고침을 눌러 주세요.</p>'};
function olAuto(){if(busy||C||off()||$('#lobby').hidden||document.hidden||!OLV||olAR>=10||Date.now()-olAt<OL_AR-1000)return;olAR++;list(true).catch(olFail)}
for(const t of['pointerdown','keydown'])addEventListener(t,e=>{if(e.target&&e.target.closest&&e.target.closest('#lobby .olb'))olAR=0},true);
if(window.IntersectionObserver)new IntersectionObserver(es=>{OLV=es.some(x=>x.isIntersecting);olAuto()}).observe($('#lobby .olb'));else OLV=true;
setInterval(olAuto,15000);document.addEventListener('visibilitychange',olAuto);
function drawList(){
  // 숫자는 온라인 방 안에 있는 사람만(로비·혼자 하는 사람은 못 셈) → 글도 그 뜻대로(12-18 대표 '온라인 인원이 정확하지 않다')
  const k=LR.length,w=$('#olWait'),l=$('#olLive');w.hidden=!k;w.textContent=k+'방 대기 중';
  l.hidden=false;l.innerHTML=`<i aria-hidden="true"></i><span>${ON?`지금 방에서 노는 사람 <b>${ON}</b>명`:'지금 방에서 노는 사람 없음'} · ${k?`대기 중인 방 <b>${k}</b>개`:'대기 중인 방 없음'}</span>`;
  const pages=Math.max(1,Math.ceil(LR.length/OL_PG));LP=Math.min(Math.max(LP,0),pages-1);
  const pg=$('#olPg'),[pv,nx]=pg.querySelectorAll('button');pg.hidden=pages<2;$('#olPgN').textContent=`${LP+1} / ${pages}`;pv.disabled=LP===0;nx.disabled=LP===pages-1;
  $('#olList').innerHTML=LR.length?LR.slice(LP*OL_PG,LP*OL_PG+OL_PG).map(r=>`<button class="olr" type="button" data-ol="join" data-code="${esc(r.id)}"><span class="mono" style="--c:#ecd29a">${esc((r.nm||'?')[0])}</span><span class="olr-t"><b>${esc(r.nm?r.nm+'의 방':'방장 이름 없음')}</b><small>코드 ${esc(r.id)} · ${esc(PXT[r.pg][0])} · ${r.n}/${r.cap}명${r.lk?' · 🔒 비밀번호':''}</small></span><span class="olr-go">들어가기</span></button>`).join('')
    :'<p class="olnone">지금 열린 방이 없어요. 방을 만들어 친구를 불러 보세요.</p>';
}
async function run(f){
  if(busy||C||off())return;busy=true;
  try{await f()}catch(e){if(!off())warn(e),msg(/network|unavailable/.test(e&&e.code||'')?'인터넷 연결을 확인해 주세요':'지금은 들어갈 수 없어요. 조금 뒤 다시 해 주세요')}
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
// 방에 있는 동안 화면이 안 꺼지게(안 되는 브라우저는 그냥 넘어감). 다른 앱에 갔다 오면 풀려 있어서 다시 켬
let WL=null;
function wake(on){try{if(!on){if(WL)WL.release().catch(()=>{});WL=null;return}
  if(!WL&&navigator.wakeLock&&!document.hidden)navigator.wakeLock.request('screen').then(l=>{if(!C){l.release().catch(()=>{});return}WL=l;l.addEventListener('release',()=>{if(WL===l)WL=null})},()=>{})}catch(e){}}
// 다시 보인 시각(서버 시각 어림): 잠금 화면에서 돌아온 직후엔 새 스냅샷 전이라 C.hb가 옛 값 → 간격은 이 시각부터 잰다(12-18 점검: 20초 잠갔다 켜면 친구가 쫓겨났음)
document.addEventListener('visibilitychange',()=>{if(C&&!document.hidden){C.vis=now();wake(true)}});
// 12-20 4번: 아이폰에서 앱을 나갔다 오니 내 값은 방장에게 갔는데 방 문서 소식만 40초 넘게 안 와서 「다음 문제」가 멈췄음(새로 고침하면 바로 풀림) →
//  화면이 3초 넘게 가려졌다 돌아오거나, 판 중 방장 신호가 20초 넘게 안 오면 파이어베이스 연결을 끊었다 다시 잇는다(쓰기는 줄 서서 그대로, 30초에 한 번까지)
let NETH=0,NETR=0;
function olReconnect(){if(FAKE||!db||Date.now()-NETR<30000)return;NETR=Date.now();db.disableNetwork().then(()=>db.enableNetwork()).catch(warn)}
document.addEventListener('visibilitychange',()=>{if(document.hidden)NETH=Date.now();else if(C&&NETH&&Date.now()-NETH>3000){olReconnect();if(C.sv7&&!C.host&&Date.now()-NETH>15000)my({})}});// 일곱 밤 친구: 오래 가려졌다 오면 p를 써서 「돌아왔어요」(방장 s7Miss가 되돌림)
// soft: 같은 브라우저 새 창에 밀려남(account.js lsStop → olOff) — 페이지를 닫을 때(pagehide)처럼 나간다: 판 중 방장은 방을 남기고, 다시 들어오기 열쇠도 남김(새 창이 이어 받게)
function leave(t,soft){netBar(false);band('olHw','');band('olWt','');wake(false);
  try{sessionStorage.removeItem('ls_olr')}catch(e){}
  if(!C)return;const c=C,keep=soft&&pxKeep();if(keep){pxHs(c.px);lsSet('ls_olh',c.code)}
  if(!soft){if(c.host&&c.px)lsSet(pxHk(c.px),null);if(lsGet('ls_olh')===c.code)lsSet('ls_olh',null);lsSet('ls_s7v_'+c.code,null)}
  C=null;clearInterval(c.iv);(c.un||[]).forEach(f=>f());if(!keep)bye(c);if(c.px)stopGame();if(!soft)olKeys(null);olChBtn();
  if(IX)closeIntro(false);
  clearTimers();phase='idle';const a=$('#again');a.textContent='다시 하기';a.disabled=false;olHome();
  try{history.replaceState(null,'',location.pathname+(FAKE?'?olfake':FB?'?fb':''))}catch(e){}
  closeDlg();lobby();msg('');
  if(t)openDlg(`<h3>${esc(t)}</h3><p class="mu">로비로 돌아왔어요.</p><button class="btn" data-close>확인</button>`);
}
// 다른 창·기기가 지금 창이 됨(account.js lsStop): 방에 있었으면 나오고 true. 다른 기기면(soft 아님) 「방 나가기·방 닫기」와 같게
window.olOff=soft=>{if(!C)return false;leave(null,soft);return true};
// 판 중(단독 게임) 방장은 방을 안 지우고 판 상태를 이 기기에 둔다(새로 고침 뒤 이어 하기, 12-20). 끝내 안 돌아오면 다음에 사이트를 열 때 olGc가 지움
const pxKeep=()=>C.host&&C.px&&!C.px.fin&&!C.sv7&&!pxRc(C.px.pg)&&C.room&&C.room.st==='play';
addEventListener('pagehide',()=>{if(!C)return;if(!pxKeep())return bye(C);pxHs(C.px);lsSet('ls_olh',C.code)});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&C&&C.host&&C.px)pxHs(C.px)});
// 12-20: 봇이 대신 두던 내 자리를 화면을 누르면 돌려받는다(방장은 바로, 친구는 다음 차례부터)
addEventListener('pointerdown',()=>{if(C&&C.sv7&&!C.host&&C.s7m>=2){C.s7m=0;my({})}},true);// 일곱 밤: 꼭 고르는 질문을 두 번 놓친 뒤 화면을 누르면 p를 한 번(방장이 다시 물음)
addEventListener('pointerdown',()=>{const R=C&&C.px;if(!R||R.fin||R.me<0||$('#play').hidden)return;if(R.host){if(R.ha)pxHa(R,false)}else if(R.cv.has(R.me))pxBk(R)},true);
// 방장 화면이 다시 보이면(링크 보내러 카톡에 다녀옴 — 그동안 타이머가 멈춰 하트비트가 없었음) 바로 신호
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&C&&C.host)hw({})});

// 받은 방 문서. srv=서버에서 확정된 값(하트비트로 시계 차이를 잰다: 받은 하트비트 − 지금 중 가장 큰 값)
function roomData(d,srv){
  if(!C)return;
  if(!d)return leave('방장이 나갔어요.');
  if(!['wait','play','end'].includes(d.st)||typeof d.host!=='string')return;
  if(srv&&Number.isFinite(d.hb)){C.hb=d.hb;const k=d.hb-Date.now();C.skew=C.skew==null?k:Math.max(C.skew,k)}
  C.room=d;C.hostId=d.host;
  if(d.st==='wait'){if(C.V||$('#room').hidden)toRoom();else roomView();return}
  if(d.st!=='wait'){const Y=olSv(d.g);if(Y)return s7Apply(Y)}
  if(d.st==='play'){const X=pxView(d.g);if(X)return pxApply(X)}
  const V=olView(d.g,U);if(V)apply(V);
}
function pData(raw){
  if(!C)return;const PD={};
  for(const[id,d]of Object.entries(raw||{}))if(OL_ID.test(id)){const v=olP(d);if(v)PD[id]=v}
  const ft=C.ft||(C.ft={});for(const id of Object.keys(ft))if(!PD[id])delete ft[id];for(const id of Object.keys(PD))PD[id].o=ft[id]??(ft[id]=PD[id].t);// 나갔다 오면 맨 뒤
  C.PD=PD;
  if(FAKE)kData(F.k);
  if(C.px)pxFeed(C.px,PD);
  if(C.px&&!C.sv7)olChFeed(PD);
  if(C.S7)s7Feed();
  if(C.V)vWatch(C.V);
  if(C.room&&C.room.st==='wait'){roomView();if(C.host){const n=Math.min(OL_MAX,Object.keys(PD).length);if(n&&n!==C.room.n)hw({n})}}
}
function kData(raw){if(!C)return;const KD={};for(const[id,d]of Object.entries(raw||{}))if(OL_ID.test(id)){const v=olK(d);if(v)KD[id]=v}C.KD=KD;if(C.px)pxFeed(C.px,KD);if(C.S7)s7Feed()}
function tick(){
  if(!C)return;const n=now();olChBtn();
  // 방장 신호가 끊김: 판 중엔 45초면 나감, 대기실은 방장이 링크 보내러 잠깐 나가도 2분까지 띠를 띄우고 기다림(12-18 점검: 15초면 쫓겨났음)
  // 화면이 꺼져 있는 동안은 재지 않음(백그라운드 탭은 타이머가 1분에 한 번이라 잘못 잴 수 있음)
  if(!C.host&&C.hb&&!document.hidden){const gap=n-Math.max(C.hb,C.vis||0),wt=C.room&&C.room.st==='wait';if(gap>(wt?OL_LIVE:OL_GONE))return leave('방장이 나갔어요.');if(!wt&&gap>OL_HB+5000)olReconnect();
    band('olHw',wt&&gap>OL_GONE?'방장 연결을 기다리는 중… 방장 화면이 다시 켜지면 이어져요.':'')}
  if(C.host){
    // 잊은 방: 다른 사람 없이 대기실·결과 화면에 OL_IDLE 넘게 있으면 닫고 로비로(하트비트 쓰기가 계속 쌓이지 않게)
    // 앱을 쓸어 닫으면 그 사람 문서가 남음 → 문서를 OL_IDLE 넘게 안 쓴 사람은 없는 사람으로(12-23 감사 8번)
    const al=!Object.keys(C.PD).some(id=>id!==U&&n-C.PD[id].t<OL_IDLE)&&C.room&&(C.room.st!=='play'||!!C.px&&!!C.px.fin&&!C.sv7);
    if(!al)C.al=0;else if(!C.al)C.al=Date.now();else if(Date.now()-C.al>OL_IDLE)return leave('혼자 10분 동안 아무도 없어서 방을 닫았어요.');
    if(C.H&&C.H.ph!=='end'&&olTick(C.H,n,C.PD,C.KD)){const g=olPub(C.H);if(g.length<=20000)hw(C.H.ph==='end'?{st:'end',g}:{g})}
    else if(C.px){const X=C.px;// 사람 자리가 나가고 OL_REJ 안에 안 돌아오거나(새로 고침은 그대로) OL_PT 넘게 안 정하면 그 자리는 봇이 맡는다(일곱 밤 메인 게임은 30초 — 여덟 명이 한 사람을 2분씩 기다리지 않게)
      const gone=u=>{if(C.PD[u]){delete C.gn[u];return false}return Date.now()-(C.gn[u]??(C.gn[u]=Date.now()))>OL_REJ};
      // 열쇠(ky)는 봇이 대신 못 정함(12-23 감사 1번: 봇 열쇠로 잠그면 그 친구가 못 풀어 방에서 나갔음) — 돌아와 보낼 때까지 기다림
      for(const w of X.w.slice())if(!w.done&&!w.loc&&w.k!=='ky'&&w.i>=0&&X.P[w.i].u&&(Date.now()-w.t0>pxLim(X,w)||gone(X.P[w.i].u)))pxBot(X,w);
      // 12-20: 방장 자기 차례도 같은 제한(일곱 밤은 그대로) — 넘으면 방장 자리도 봇이 둔다
      if(!C.sv7&&!X.ha&&X.w.some(w=>!w.done&&w.loc&&w.i===X.me&&!w.a.wait&&Date.now()-w.t0>pxLim(X,w)))pxHa(X,true);
      // 판 상태 저장본(pxHs)도 같이 — 늘 방 문서보다 새것(방장 새로 고침, 12-20)
      // 받을 사람(방에 남은 다른 사람 자리)이 없으면 안 씀 — 봇하고만 하는 판은 쓰기 0(하트비트만)
      if(X.dirty&&X.P.some(p=>p.u&&p.u!==U&&C.PD[p.u])){X.dirty=false;hw({g:C.S7?s7Pub(C):pxPub(X)});if(!C.sv7)pxHs(X)}else if(Date.now()-C.lastW>OL_HB)hw({});}
    else if(Date.now()-C.lastW>OL_HB)hw({});
  }
  if(C.V&&(C.V.ph==='talk'||C.V.ph==='shut'))vTick();
  if(C.S7&&C.S7.qr)C.S7.qr();
  if(C.Y)s7Tick();
  if(C.px)pxWt(C.px);else band('olWt','');
}

// ── 대기실 ──
function toRoom(){if(C.px){C.px=null;stopGame()}C.pxq=null;Object.assign(C,{S7:null,Y:null,sv7:false,s7d:'',s7a:0,s7n:0,s7k:null,s7x:0,s7rr:0,s7m:0,s7q:null,ended:null});closeDlg();hideCard();clearTimers();phase='idle';C.V=null;vWatch(null);C.key=null;C.rk=0;ready();roomView();show('room')}
function roomView(){
  const L=olOrder(C.PD,C.hostId).slice(0,OL_MAX),g=$('#olGo'),cols=olCols(C.code),kickable=id=>C.host&&id!==U&&!!(C.room&&C.room.st==='wait');
  // 고른 게임(대기실 방 문서 g): 1:1 게임이면 자리 2칸, 사람이 더 많으면 시작 못 함
  const wg=C.room&&C.room.st==='wait'?C.room.g:'',pg=olPg(wg),N=pxN(pg,L.length,olGs(wg)),px=OL_PX.includes(pg),race=pxRc(pg),over=px&&L.length>N,few=(race||pg==='sv7')&&L.length<2,rg=pxRg(pg);
  // 12-20 8번: 들어올 때 연 규칙 소개를 방장이 게임을 바꾼 뒤에도 그대로 띄웠음 → 보던 소개를 새 게임 것으로(새 게임에 소개가 없으면 닫고 준비)
  if(!C.host&&wg&&IX&&IX.mode==='ready'&&IX.id!==pg){noIntro();if(INTRO[pg])openIntro('ready',pg,ready);else ready()}
  // 방 사람 수가 게임 범위 최대보다 많은 게임은 못 고름(흐림 + 이유 한 줄). 친구 화면은 방장만 고르니 누를 수 없게만(aria-disabled) 하고 흐리게 하지 않는다(12-18 점검: 46개가 다 흐렸음)
  const big=b=>OL_PX.includes(b)&&!pxRc(b)&&L.length>pxRg(b)[1];let nb=0;
  document.querySelectorAll('#room [data-pg]').forEach(b=>{const x=big(b.dataset.pg);nb+=x;b.setAttribute('aria-checked',b.dataset.pg===pg);b.disabled=x&&b.dataset.pg!==pg;b.setAttribute('aria-disabled',!C.host)});$('#olSeatH').textContent=`자리 ${N}칸`;
  // 자리 −/+(방장, 인원 범위가 있는 단독 게임만, 12-18 대표 '4명까지 되는데 왜 2자리'): 사람 수(게임 최소)~게임 최대, 끝이면 꺼짐. 빈 자리는 시작하면 봇
  const sn=$('#olSn'),[dn,up]=sn.querySelectorAll('button');sn.hidden=!C.host||!px||race||rg[0]===rg[1];dn.disabled=N<=Math.max(rg[0],L.length);up.disabled=N>=rg[1];
  // 모드·분류 탭: 고른 게임이 바뀌면 그 분류를 펼침, 탭 누름은 그 기기 보기만 바꿈(방 문서 g 모양 그대로)
  const ls=px||pg==='chair';if(C.pg0!==pg){C.pg0=pg;if(ls)C.ct=pxCt(pg)}const ct=C.ct||'main';$('#olPxW').hidden=!ls;
  document.querySelectorAll('#room [data-md]').forEach(b=>{b.setAttribute('aria-checked',ls);b.setAttribute('aria-disabled',!C.host)});
  document.querySelectorAll('#room [data-ct]').forEach(b=>{b.setAttribute('aria-selected',b.dataset.ct===ct);b.querySelector('small').textContent=OL_LS.filter(i=>pxCt(i)===b.dataset.ct).length});
  document.querySelectorAll('#room .olls [data-pg]').forEach(b=>b.hidden=pxCt(b.dataset.pg)!==ct);
  $('#olSel').textContent=ls?`고른 게임 · ${PXT[pg][0]} — ${PXT[pg][1]}`:'일곱 밤 · 아침 금고, 낮 메인 게임, 저녁 투표, 밤 1:1. 여섯 밤 동안 한 명씩 떠나고 일곱째 밤이 결승이에요. 빈 자리는 봇.';
  // 이유 줄(12-18 점검: '3명까지인 게임'이라고만 해서 2명 게임이 왜 막혔는지 몰랐음). 친구 화면은 방장이 고른다는 것부터
  const gn=$('#olGmN');gn.hidden=C.host&&(!nb||!px);
  gn.textContent=C.host?`지금 ${L.length}명이라 최대 인원이 ${L.length-1}명 이하인 게임은 못 골라요.`:`게임은 방장이 골라요.${nb&&px?` 흐린 게임은 최대 인원이 ${L.length-1}명 이하라 지금은 못 해요.`:''}`;
  const hid=olHid();$('#olCode').textContent=hid?'••••':C.code;$('#olCode').setAttribute('aria-label',hid?'방 코드 가려짐':'방 코드 '+C.code.split('').join(' '));$('#olHide').setAttribute('aria-pressed',hid);$('#olHide').textContent=hid?'코드 보이기':'코드 가리기';$('#olPill').textContent=`${L.length}명 · 자리 ${N}칸`;
  $('#olSeats').innerHTML=Array.from({length:Math.max(N,L.length)},(x,i)=>{const p=L[i];
    if(!p)return`<div class="ols e"><span class="mono" style="--c:#5d584f">?</span><div><b>빈 자리</b><small>${race?'누구나 들어와요':'시작하면 봇'}</small></div></div>`;
    const tag=[i>=N?'자리 밖':p.id===C.hostId?'방장':rdy(p.id)?'준비 완료':'규칙 보는 중…',p.id===U?'나':''].filter(Boolean).join(' · '),
      k=kickable(p.id),in1=`<span class="mono" style="--c:${cols[i]}">${esc(p.nm[0])}${k?'<span class="olx" aria-hidden="true">✕</span>':''}</span><span class="olt"><b>${esc(p.nm)}</b><small>${tag||'참가'}</small></span>`;
    // 방장 화면: 다른 사람 자리는 눌러서 내보내기(확인 창). ✕는 동그라미 위 작은 표시라 이름 칸을 줄이지 않는다
    return k?`<button class="ols olkick" type="button" data-kick="${esc(p.id)}" aria-label="${esc(p.nm)} 내보내기">${in1}</button>`:`<div class="ols">${in1}</div>`}).join('');
  const nr=L.filter(p=>!rdy(p.id)).length;
  g.disabled=!C.host||over||few;g.textContent=C.host?over?`${N}명까지 할 수 있어요`:few?'2명부터 할 수 있어요':(nr?`시작 · ${nr}명 규칙 보는 중`:'시작'):over?'방장이 게임을 바꿀 때까지 기다려요':rdy(U)?'방장이 시작하면 바로 시작해요':'규칙을 다 보면 준비 완료돼요';
  // 방 설정은 방장만(관전은 방장 기기가 심판이라 방 문서에 없음). 설명 글이 지금 상태를 말해 줘서 색만으로 알리지 않는다
  const sw=(s,on,d)=>{const b=$(s);b.setAttribute('aria-checked',on);b.querySelector('small').textContent=d},pub=!!(C.room&&C.room.pub),lk=!!(C.room&&C.room.lk),wa=C.wa!==false;
  $('#olSet').hidden=!C.host;$('#olWa').hidden=pg!=='chair';
  sw('#olPub',pub,pub?'열린 방 목록과 빈 방 바로 입장에 보여요':'코드나 링크를 아는 사람만 들어와요');
  sw('#olLk',lk,lk?(C.pw?`${C.pw} — 이 번호를 아는 사람만 들어와요`:'비밀번호를 아는 사람만 들어와요'):'꺼짐 — 누구나 들어올 수 있어요');
  sw('#olWa',wa,wa?'모두 떨어져도 봇끼리 남은 판을 봐요':'모두 떨어지면 남은 판은 바로 결과로 가요');
  $('#olNote').textContent=px?(C.host?(over?`「${PXT[pg][0]}」는 ${N}명까지예요. ${L.length-N}명이 나가거나 다른 게임을 고르세요.`:few?'퍼즐 겨루기는 2명부터예요. 링크를 보내 친구를 부르세요.':L.length>1?(race?'모두 같은 문제를 풀고 남은 시간이 많은 사람이 1위예요.':'모두 모이면 시작하세요. 자리를 누르면 내보낼 수 있어요.'):'링크를 보내 친구를 부르세요. 혼자면 봇과 해요.'):over?`「${PXT[pg][0]}」는 ${N}명까지라 지금은 시작할 수 없어요. 방장이 게임을 바꿀 때까지 기다려요.`:race?`게임은 「${PXT[pg][0]}」예요. 모두 같은 문제를 풀어요.`:`게임은 「${PXT[pg][0]}」예요. ${N}명이 해요.`):C.host?(nr?'규칙을 보는 사람이 있어요. 다 보면 「준비 완료」로 바뀌어요.':L.length>1?'모두 모이면 시작하세요. 빈 자리는 봇이 앉아요. 자리를 누르면 내보낼 수 있어요.':(pg==='sv7'?'일곱 밤은 2명부터예요. 링크를 보내 친구를 부르세요. 빈 자리는 봇이 앉아요.':'링크를 보내 친구를 부르세요. 혼자여도 시작할 수 있어요.')):pg==='sv7'?'게임은 「일곱 밤」이에요. 아침 금고 → 낮 메인 게임 → 저녁 투표 → 밤 1:1.':'게임은 「마지막 의자」예요. 규칙은 판에서 ? 를 누르면 보여요.';
}
function go(){
  if(!C||!C.host||C.px||C.S7&&!C.S7.rk||C.H&&C.H.ph!=='end')return;
  const hs=olOrder(C.PD,U).slice(0,OL_MAX).map(x=>({id:x.id,name:x.nm})),wg=C.room&&C.room.g,pg=olPg(wg),N=pxN(pg,hs.length,olGs(wg));
  if(!hs.some(h=>h.id===U))return;// 내 참가자 문서가 아직 안 올라감
  // 규칙 보는 사람이 있으면 묻는다(서바이벌·단독 게임 같게, 12-18 점검)
  const nr=hs.filter(h=>!rdy(h.id)).length,ask=()=>!nr||confirm(`아직 ${nr}명이 규칙을 보고 있어요. 그래도 시작할까요?`);
  if(OL_PX.includes(pg)){const race=pxRc(pg);if(hs.length>N||race&&hs.length<2||!ask())return;C.s=olGs(wg);
    const used=olCols(C.code).slice(0,hs.length),P=[...hs.map(h=>({u:h.id,nm:h.name})),...shuffle(BOTS.filter(b=>!used.includes(b.c)).map(b=>b.id),Math.random).slice(0,race?0:N-hs.length).map(b=>({b}))];// 사람 색과 같은 봇은 뺌(12-23 감사 14번, olNewGame·s7Start와 같게)
    hw({st:'play',n:hs.length,g:pxPub({pg,sd:(Math.random()*4294967296)>>>0,P,L:[],cv:[]})});return}
  if(pg==='sv7'){if(hs.length<2||!ask())return;return s7Start(hs)}
  if(!ask())return;
  C.H=olStart(Math.random,hs,now(),C.rk0||0,C.wa!==false,olCols(C.code));
  hw({st:'play',n:hs.length,g:olPub(C.H)});
}
function pxAgain(){const pg=C.px.pg,s=C.s;hw({st:'wait',g:JSON.stringify(s?{pg,s}:{pg}),n:Math.max(1,Math.min(OL_MAX,Object.keys(C.PD).length))})}
function again(){C.rk0=C.H.rk;C.H=null;hw({st:'wait',g:'',n:Math.max(1,Math.min(OL_MAX,Object.keys(C.PD).length))})}

// ── 판(모두 방 문서 g를 받아 그린다. 오프라인 화면 함수를 그대로 씀) ──
function apply(V){
  C.V=V;vWatch(V);
  const key=V.P.map(p=>p.id).join();
  if(C.key!==key){// 첫 판·다시 들어옴: 좌석 새로
    C.key=key;C.rk=0;closeDlg();hideCard();noIntro();
    S={P:V.P,stageNo:V.sn,round:V.rd,chairs:V.ch,ann:{},lock:{},plan:{},outOrder:[]};
    makeSeats();$('#talk').innerHTML='';show('game');layout();
    // 다른 사람 자리에 상태 꼬리표(시작할 때 사람이던 자리만 — 봇이 대신 맡아도 '자리 비움'으로 남김)
    C.hus=new Set(V.P.filter(p=>p.hu&&!p.me).map(p=>p.id));C.miss=new Set();
    for(const id of C.hus)$('#s-'+id+' .av').insertAdjacentHTML('beforeend','<span class="ost"></span>');
  }
  if(V.ph==='end')return vEnd(V);// 끝난 판에 새로 고침으로 돌아와도(12-23 감사 6번) 위에서 자리를 먼저 그림 — vEnd는 S가 있어야 함. 기록은 olBook이 한 번만
  if(V.rk!==C.rk&&(V.ph==='talk'||V.ph==='shut'))vRound(V);
  if(V.ph==='reveal'&&C.rv!==V.rk)vReveal(V);
  if(V.ph==='elim'&&C.el!==V.rk)vElim(V);
}
// 판이 시작되면 대기실에서 보던 규칙 소개 창을 닫는다(준비 완료는 이미 늦었으니 안 씀, 12-18 점검: 소개 창이 판을 덮어 시간 초과가 났음)
const noIntro=()=>{if(IX){IX.then=null;closeIntro(false)}};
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
    if(C.hus.has(p.id)){if(d&&d.r===V.rk&&d.d)C.miss.delete(p.id);vSt(e,olSt(V,p,d,C.miss.has(p.id)||p.id===C.hostId&&C.hb&&n-Math.max(C.hb,C.vis||0)>OL_HB*2))}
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
  C.el=V.rk;Object.assign(S,{P:V.P,stageNo:V.sn});const c=C,k=V.rk,r={out:byId(S,V.el.out),snap:V.el.snap,tie:V.el.tie,rnd:V.el.rnd||[]};
  const go=()=>{if(C!==c||C.rk>k||C.el!==k)return;elimDlg(r,'확인');$('#elimOk').onclick=closeDlg};// 돌림판 도중 나갔거나 다음 라운드면 창 안 띄움
  // 12-19: 칩·누적 칩까지 같아 무작위로 가른 탈락은 혼자 판처럼 돌림판 먼저(결과는 방장이 정한 그대로)
  if(r.rnd.length>1&&r.rnd.includes(V.el.out)&&window.WHEEL)Promise.resolve(WHEEL.spin({title:'탈락이 동점이에요! 돌림판으로 정해요',names:r.rnd.map(id=>{const p=byId(S,id);return{id,name:p.name,c:p.c}}),pick:V.el.out,note:'칩도 누적 칩도 같아요 · 멈춘 사람이 떠나요'})).catch(e=>console.error('돌림판',e)).then(go);else go();
}
function vEnd(V){
  if(C.ended===V.rk)return;C.ended=V.rk;
  closeDlg();hideCard();clearTimers();phase='idle';S.P=V.P;$('#rvrow').hidden=true;// 판 기록 보기는 앞 판(단독 게임) 것이라 숨김
  const rk=V.rank,me=byId(S,'me'),pos=rk.indexOf('me')+1,top=byId(S,rk[0]);
  // 12-18 대표 '온라인판도 순위에 들어가게 하자': 판에 낀 사람이면 혼자 하기 result()(index.html)와 같게 내 기록·전체 순위(친구끼리 판 수를 늘릴 수 있는 점은 대표가 받아들임)
  if(pos&&olBook(C.code+':c'+V.rk+':'+rk.join())){const rec=loadRec();rec.plays++;if(pos===1)rec.wins++;if(!rec.best||pos<rec.best)rec.best=pos;saveRec(rec);if(window.RANK)RANK.add('g',pos===1)}
  $('#rk').innerHTML=pos===1?`<div class="cone"></div><div class="bc">${CHAIR}</div><div class="kick">WINNER</div><div class="w serif" style="margin-top:6px">LAST SEAT</div><div class="mu" style="margin-top:8px">마지막 의자의 주인은, 당신입니다.</div>`:
    `<div class="kick">GAME OVER</div>${pos?`<div class="r serif">${pos}위</div>`:''}<div class="mu">${esc(jo(top.name,'이','가'))} 마지막 의자에 앉았습니다.</div>`;
  $('#final').innerHTML=rk.map((id,i)=>{const p=byId(S,id);return`<div class="row">${i+1}. ${mono(p)}<span class="n">${esc(p.name)}</span>${i===0?'<b style="color:var(--gold2)">우승</b>':''}</div>`}).join('');
  $('#mystats').innerHTML=me?`<div><b>${me.sits}</b><span>앉은 횟수</span></div><div><b>${me.hits}</b><span>겹친 횟수</span></div><div><b>${me.total}</b><span>모은 칩</span></div><div><b>${me.made?me.kept+'/'+me.made:'-'}</b><span>말한 대로</span></div>`:'<div class="mu">구경했어요</div>';
  const a=$('#again');a.textContent=C.host?'한 판 더':'방장을 기다리는 중';a.disabled=!C.host;olHome();
  show('result');
}

// ── 연습장 게임 판(1:1): 기기마다 같은 게임 파일을 자기 시점으로 돌린다. 판을 바꾸는 값은 게임이 ctx.act로 묻고,
//  방장 기기는 내 차례·봇·심판 값을 정해 g의 L에 올리고(몰래 고른 값은 모두 낸 뒤), 남의 기기는 자기 차례만 정해 p·k의 m으로 보낸다
function pxApply(X){
  if(X.P[0].u!==C.hostId&&!C.sv7)return;
  let R=C.px;
  if(!R||R.sd!==X.sd||R.pg!==X.pg){
    const me=X.P.findIndex(s=>s.u===U),ref=me<0&&C.host&&C.sv7;// ref: 일곱 밤에서 방장이 안 끼는 판 — 방장 기기는 심판(값은 다 알고, 자리는 0번 시점·봇 판단으로 대신 두지 않고 기다림)
    if(me<0&&!ref)return leave('이미 시작한 게임이라 들어갈 수 없어요.');
    if(!GAMES[X.pg])return leave('게임 파일을 불러오지 못했어요.');
    // 다시 들어옴(새로 고침)은 판을 처음부터 다시 둬서 따라잡는다. 앞 기록이 잘렸으면(OL_PL개 넘게 진행) 못 함
    if(!C.host&&X.L0>0)return leave('판이 많이 진행돼서 다시 들어갈 수 없어요. 다음 판부터 함께해요.');
    noIntro();
    // mine = 이 기기에서 정해 보낸 값(이 기기 저장소, 방 코드·시드별): 다시 들어오면 같은 값을 다시 내서 방장 기록과 어긋나지 않게(열쇠 ky 포함)
    const mk='ls_pxm_'+C.code+'_'+X.sd,mine=(()=>{try{const o=JSON.parse(lsGet(mk));return o&&typeof o==='object'&&!Array.isArray(o)?o:{}}catch(e){return{}}})();
    C.pxq={k:[]};const rj=Date.now()-(C.rj||0)<8000;// 들어온 지 8초 안의 첫 판만(일곱 밤 화면으로 들어온 뒤 다음 판까지 남지 않게)
    // ff(12-20): 다시 들어와(새로 고침) 판을 처음부터 다시 둘 때, 이미 정해진 값까지는 기다림·「다음」 단추 없이 빨리 감는다(처음 모르는 값에서 끝)
    R=C.px={pg:X.pg,sd:X.sd,P:X.P,me:ref?-1:me,ref,host:C.host,got:{},w:[],cv:new Set(X.cv),rc:{...X.rc},bkd:{},ha:false,L:[],hold:{},inb:{},dirty:false,mk,mine,ky:pxKyOk(mine.ky)?mine.ky:pxKey(),ff:rj&&X.L.length>0};
    if(C.host&&rj){const st=pxHl(R);if(st)Object.assign(R,st,{ff:true,dirty:true})}// 방장 새로 고침: 이 기기에 둔 판 상태(숨긴 값 포함)로 이어 함
    C.rj=false;pxStart(R);
  }
  if(C.host)return;
  // 남의 자리 봇 표시는 방 문서 그대로, 내 자리는 봇이 되면 그대로 두었다가 돌려받은 차례(rc)에 닿을 때 푼다
  const m=R.cv.has(R.me)||X.cv.includes(R.me);R.cv=new Set(X.cv);if(m)R.cv.add(R.me);else R.cv.delete(R.me);R.rc=X.rc||{};
  for(const[k,i,v]of X.L){const g=R.got[k]||(R.got[k]={});
    if(!(i in g))g[i]=v;else if(i===R.me&&JSON.stringify(g[i])!==JSON.stringify(v)&&JSON.stringify(g[i])!==JSON.stringify(pxOpen(R.ky,k,v)))return R.cv.has(i)?pxRe(R,X.L):pxBad();}// 내가 낸 값과 다르면 판이 어긋난 것(내 자리가 이미 봇이면 다시 맞춤)
  pxUp(R);pxWake(R);
}
// 게임 판 하나 시작(처음·방장 자리 봇으로 바꿈·돌려받음 때 다시). 기기마다 자기 자리가 'me'
function pxStart(R){
  const cols=olCols(C.code),P=R.P.map((s,i)=>{if(s.u===U||R.ref&&i===0)return{id:'me',name:s.nm,c:cols[i],type:null,me:true};
      if(s.u)return{id:'h'+i,name:s.nm,c:cols[i],type:'human',me:false};// 남의 사람 자리: 게임의 봇 코드는 안 돌고(대사도 안 나옴) 그 사람 값을 기다린다
      const b=BOTS.find(x=>x.id===s.b);return{id:b.id,name:b.name,c:b.c,type:b.type||null,me:false}});
  // spect: 일곱 밤 심판 자리, 또는 시간이 지나 방장 자리를 봇이 둘 때(ha) — 게임이 내 자리도 봇으로 둔다
  const race=pxRc(R.pg),ctx=startGame(R.pg,{players:P,seed:R.sd,spect:R.ref||R.ha,net:{act:(i,k,f,a,ctx)=>pxAct(R,i,k,f,a,ctx),hush:t=>R.host&&t!=='me'&&Object.keys(R.hold).length>0},after:()=>pxAfter(R),then:race?res=>pxEnd(R,ctx,res):C.sv7?res=>s7PxEnd(R,res):null,drawOk:!!(C.sv7&&C.Y&&C.Y.ph==='final')});// 결승은 비긴 판을 안 셈 → 돌림판 안 띄움(12-19)
  // 12-20 8번: 방장 기기는 봇·친구가 몰래 고를 때마다 ✓가 늘고 친구 기기는 모두 모인 뒤 한꺼번에라 「n명 골랐어요」가 잠깐 달랐음 →
  //  방장도 남의 ✓는 몰래 고른 값이 모두 모일 때(보류가 풀릴 때) 한꺼번에
  if(R.host){const PK=ctx.picked;R.pq=[];ctx.picked=t=>t!=null&&t!=='me'&&Object.keys(R.hold).length?R.pq.push(t):PK(t);R.pf=()=>{if(Object.keys(R.hold).length)return;const q=R.pq.splice(0);for(const t of q)PK(t)}}
  R.ctx=ctx;pxFfW(R,ctx);olChBtn();if(race)pxRace(R,ctx);else pxKeys(R,ctx);
  if(C.host)pxFeed(R,C.PD),pxFeed(R,C.KD);
}
// 빨리 감기 동안 기다림·시계·「다음 문제」 같은 단추는 바로 지나감(값을 정하는 입력은 그 전에 ff가 꺼짐)
function pxFfW(R,ctx){const W=ctx.wait,K=ctx.clock,I=ctx.input,z=()=>new Promise(r=>setTimeout(r,0));
  ctx.wait=ms=>R.ff?z():W(ms);ctx.clock=ms=>R.ff?z():K(ms);ctx.input=fn=>R.ff?z():pxNx(R,ctx,I(fn))}
// 12-20 5번: 「다음 상자·다음 문제·다음 판·계속」처럼 단추 하나뿐인 넘기기를 기기마다 따로 눌러, 늦게 누른 기기 값을 남이 5~10초 기다렸음 →
//  온라인에선 OL_NX 뒤 저절로 누름(단추에 남은 초). 값을 정하는 입력(pxRun의 f 안, R.inF)과 「결과 보기」는 그대로
// 꺼진 단추(떨이 경매 「다음 상자」는 처음 1초 꺼 둠 — 게임 부서 22번)는 세기만 하고 켜지면 누름
function pxNx(R,ctx,p){const b=ctx.bar.querySelectorAll('button'),x=b.length===1&&b[0],lb=x&&x.textContent.trim();
  if(R.inF||!x||!/^(다음|계속)/.test(lb))return p;const T=Date.now()+OL_NX,st=()=>{const s=Math.ceil((T-Date.now())/1000);if(!x.isConnected||C?.px!==R)return clearInterval(iv);if(s<=0){if(!x.disabled){clearInterval(iv);x.click()}}else x.textContent=lb+' · '+s+'초'};
  const iv=setInterval(st,250);st();p.then(()=>clearInterval(iv),()=>clearInterval(iv));return p}
const pxF=(R,w)=>()=>{R.inF=true;try{return w.f()}finally{R.inF=false}};
// 처음 모르는 값 = 지금 차례: 빨리 감기 끝. 내 자리가 봇이면 「돌아왔어요」를 보내 다음 차례부터 돌려받음
function pxFf(R){R.ff=false;if(!R.host&&R.me>=0&&R.cv.has(R.me))pxBk(R)}
function pxBk(R){if(Date.now()-(R.bt||0)<5000)return;R.bt=Date.now();pxSend(R,'BACK',R.bt%1e9)}
// 돌려받은 차례(rc)를 이미 기다리고 있었으면(봇 값 기다림) 이제 내가 둔다
function pxUp(R){const k=R.rc[R.me];if(k==null)return;
  for(const w of R.w.slice())if(!w.done&&w.i===R.me&&!w.loc&&w.k===k&&!(w.i in(R.got[k]||{}))){R.cv.delete(R.me);w.loc=true;pxRun(R,w)}}
// 방장 기기 판 상태(새로 고침 뒤 이어 하기, 12-20): 정한 값 전부(숨긴 값 포함)·공개 줄·보류·봇 자리. 판이 끝나거나 방을 나가면 지움
const pxHk=R=>'ls_pxh_'+C.code+'_'+R.sd;
function pxHs(R){if(C?.px===R&&R.host&&!R.fin)lsSet(pxHk(R),JSON.stringify({got:R.got,L:R.L,hold:R.hold,cv:[...R.cv],rc:R.rc,bkd:R.bkd}))}
function pxHl(R){try{const o=JSON.parse(lsGet(pxHk(R)));if(o&&o.got&&typeof o.got==='object'&&Array.isArray(o.L)&&Array.isArray(o.cv))
  return{got:o.got,L:o.L,hold:o.hold&&typeof o.hold==='object'?o.hold:{},cv:new Set(o.cv.filter(i=>i!==R.me)),rc:o.rc&&typeof o.rc==='object'?o.rc:{},bkd:o.bkd&&typeof o.bkd==='object'?o.bkd:{}}}catch(e){}return null}
// 방장이 새로 고침 뒤 이 방을 이어 할 수 있나: 단독 게임 판(퍼즐 겨루기 빼고)이고 이 기기에 그 판 상태가 있음
function pxCan(code,d){if(!d||d.st!=='play'||olSv(d.g))return false;const X=pxView(d.g);return!!X&&!pxRc(X.pg)&&!!lsGet('ls_pxh_'+code+'_'+X.sd)}
// 12-20 1번: 방장이 자기 차례에 제한을 넘기면 방장 자리도 봇이 둔다(판을 빨리 다시 둬서 그 차례부터 게임의 봇 코드로). 화면을 누르면 다시 직접
function pxHa(R,on){if(C?.px!==R||R.ha===on)return;R.ha=on;if(on)R.cv.add(R.me);else R.cv.delete(R.me);R.dirty=true;stopGame();R.w=[];R.ff=true;pxStart(R)}
const pxLim=(R,w)=>w.a.wait||(C.sv7?OL_T*1500:pxPT(R.pg));
// 「○○ 기다리는 중 · n초」(1번): 사람 자리 값을 10초 넘게 기다리면 모든 기기에. 친구 기기는 자기가 그 차례를 본 때부터 재서 2초 덜 보여 줌(방장이 조금 먼저 셈)
// 띠는 게임 머리줄(나가기·진행·? 단추) 바로 아래 목표 글줄 위에 — 머리줄이 스크롤로 사라지면 맨 위(12-20 320폭에서 단추를 가렸음)
function pxBand(t){band('olWt',t);const b=t&&$('#olWt'),e=$('#play .top');if(!b)return;const y=e&&!$('#play').hidden?Math.max(0,Math.round(e.getBoundingClientRect().bottom)):0;b.style.cssText=y?'top:'+y+'px;padding-top:6px':''}
function pxWt(R){
  if(R.fin||R.ref)return pxBand('');
  if(R.ha)return pxBand('시간이 지나 내 자리는 봇이 두는 중 · 화면을 누르면 다시 직접 해요');
  if(!R.host&&R.cv.has(R.me))return pxBand(Date.now()-(R.bt||0)<OL_GONE?'다음 차례부터 다시 직접 둬요':'내 자리는 봇이 두는 중 · 화면을 누르면 다시 직접 해요');
  // 함께 누르는 값(quiet: 떨이 경매 산 때·버저)은 내 값을 낸 뒤 2초 넘게 남의 값을 기다릴 때만(「모두 누른 때를 맞추는 중」에 누구를 기다리는지 — 5번)
  const n=Date.now(),qd=R.qd||(R.qd={}),mk=k=>R.host?!!(R.got[k]&&R.me in R.got[k]):Object.hasOwn(R.mine,k);
  const ws=R.w.filter(w=>!w.done&&w.i>=0&&R.P[w.i]&&R.P[w.i].u&&!R.cv.has(w.i)&&!w.a.wait&&(w.a.quiet?mk(w.k)&&n-(qd[w.k]||(qd[w.k]=n))>=2000:n-w.t0>=OL_WT));
  if(!ws.length)return pxBand('');
  const s=Math.max(0,Math.ceil((Math.min(...ws.map(w=>w.t0+pxLim(R,w)))-n-(R.host?0:2000))/1000)),o=[...new Set(ws.filter(w=>w.i!==R.me).map(w=>R.P[w.i].nm))];
  pxBand(ws.some(w=>w.i===R.me)?`내 차례 · ${s}초 안에 골라 주세요`:`${o[0]}${o.length>1?` 외 ${o.length-1}명`:''} 기다리는 중 · ${s}초`);
}
// 결과 화면 왼쪽 단추: 온라인에선 방을 나가니 뜻대로(12-20 9번: 「로비로」가 방을 아예 나갔음). 방을 나오면 다시 「로비로」
const olHome=()=>{const h=$('#home');if(h)h.textContent=!C?'로비로':C.host?'방 닫기':'방 나가기'};
const pxBad=()=>leave('게임 기록이 맞지 않아 방에서 나왔어요.');
// 12-18 점검: 시간 초과 경합(방장이 봇으로 정한 값 ≠ 내 늦은 값)으로 일곱 밤 방 전체에서 나갔음 → 이 판만 처음부터 다시 둔다(내 자리는 cv라 모든 값이 방장 기록에서 옴)
// mine은 방장 기록 L에 있는 내 값만 지우고 남김: 열쇠(ky)와 봇이 되기 전에 정한 숨긴 값은 L에 없어 다시 둘 때 필요(12-23 감사 1번)
function pxRe(R,L){if(C?.px!==R)return;const m={...R.mine};for(const[k,i]of L||[])if(i===R.me&&k!=='ky')delete m[k];lsSet(R.mk,JSON.stringify(m));C.px=null;stopGame();C.rj=Date.now();if(C.room)roomData(C.room)}
// 방장: 정해진 값을 공개 줄에(숨긴 값은 see가 남의 사람 자리일 때만 — 아니면 방장 기기에만 둔다). see 값은 그 사람 열쇠로 잠가서
// 봇이 대신 정한 남의 사람 자리 숨긴 값은 그 사람 열쇠로 잠가서(12-23 감사 1번 — 안 실으면 그 기기가 몰라 나중에 어긋나 방에서 나갔음)
// v는 받는 순간 복사: 게임이 같은 배열을 나중에 바꿈(허세 카드 손 splice) — 열쇠를 기다렸다 잠그면 줄어든 손이 실렸음(12-23)
function pxPut(R,w,v){const s=R.P[w.i];if(v!==undefined)v=JSON.parse(JSON.stringify(v));
  if(!pxShow(w.a,R.P,U)){const kp=w.k!=='ky'&&s&&s.u&&s.u!==U&&R.cv.has(w.i)&&R.kp&&R.kp[w.i];if(kp)kp.then(K=>{if(C?.px!==R)return;pxAdd(R,w.k,w.i,pxLock(K,w.k,v),false);R.dirty=true});return}
  if(w.a.hide){const kp=R.kp&&R.kp[w.a.see];if(kp)kp.then(K=>{if(C?.px!==R)return;pxAdd(R,w.k,w.i,pxLock(K,w.k,v),false);R.dirty=true});return}
  pxAdd(R,w.k,w.i,v,!!w.a.secret);R.dirty=true;if(R.pf)R.pf()}
// 남의 기기: 나에게 보여 준 see 값은 내 열쇠로 풀어서(틀리면 undefined → 게임 ok에서 걸림)
// 내 자리 숨긴 값은 봇이 정했으면 잠긴 채로 옴(안 잠긴 건 내가 정한 값)
const pxGot=(R,w,v)=>!w.a.hide?v:w.i===R.me?pxOpen(R.ky,w.k,v)??v:w.a.see===R.me?pxOpen(R.ky,w.k,v):v;
// 판 시작: 방장이 아닌 사람은 열쇠(128비트)를 k로(본인·방장만 읽음) 한 번 보낸다. 다른 친구 기기는 모름(hide)
const pxKey=()=>[...crypto.getRandomValues(new Uint32Array(4))].map(x=>x.toString(16).padStart(8,'0')).join('');
// 열쇠는 그 사람 기기만 정함(봇이 대신 안 정함). 판을 다시 둬도(pxHa) 기다리던 잠금이 이어지게 받을 곳(R.kd)은 판 상태에 둔다
function pxKeys(R,ctx){const D=R.kd||(R.kd={});R.kp={};ctx.players.forEach((p,i)=>{const s=R.P[i];if(!s.u||s.u===C.hostId)return;
  if(!D[i]){let r;D[i]={p:new Promise(x=>r=x)};D[i].r=r}R.kp[i]=D[i].p;
  ctx.act(p.id,'ky',()=>R.ky,{hide:true,quiet:true,ok:pxKyOk}).then(K=>{if(K)D[i].r(K)})})}
// i: 자리 번호(-1=심판), k: 이 값의 이름(판 안에서 하나), f: 이 기기에서 정할 때 부름(내 차례=화면 입력, 봇·심판=계산), a.ok: 남이 정한 값 검사, a.secret: 몰래 고르기
function pxAct(R,i,k,f,a,ctx){
  return new Promise(res=>{
    if(C?.px!==R)return;
    const g=R.got[k]||(R.got[k]={}),ok=typeof a.ok==='function'?a.ok:()=>true,s=R.P[i];
    if(!R.host&&i===R.me&&R.rc[i]===k)R.cv.delete(i);// 12-20: 돌려받은 차례부터 다시 내 자리
    // 12-20: 나갔다 돌아온 사람(BACK)의 자리는 다음 차례(숨긴 값 말고)부터 돌려준다 — 그 기기는 rc를 보고 같은 차례부터 직접 둠
    if(R.host&&!R.ff&&!(i in g)&&s&&s.u&&s.u!==U&&R.cv.has(i)&&!a.hide&&!a.wait){const q=R.inb[s.u];
      if(q&&q.BACK&&q.BACK!==R.bkd[i]){R.bkd[i]=q.BACK;R.cv.delete(i);R.rc[i]=k;R.dirty=true;ctx.say(null,`${s.nm} 님이 돌아왔어요. 이 차례부터 직접 둡니다.`)}}
    // 내 열쇠(ky)는 내 자리가 봇이어도 내가 보낸다(12-23 감사 1번). 남의 열쇠는 방장도 정하지 않고 받기만
    const myKy=k==='ky'&&i===R.me&&!R.host,loc=myKy||k!=='ky'&&(i===R.me&&!R.cv.has(i)||R.host&&(i<0||!s.u||R.cv.has(i)));
    const w={i,k,f,a,ok,ctx,loc,t0:Date.now(),done:false};
    w.fin=v=>{if(w.done)return;w.done=true;R.w=R.w.filter(x=>x!==w);res(v)};
    if(!myKy&&!pxKnow(a,i,R.me,R.host,R.cv))return w.fin(null);// 숨긴 값: 이 기기는 모름(방 문서에도 없음)
    if(i in g&&!(loc&&R.host&&!R.ff)){const v=R.host?g[i]:pxGot(R,w,g[i]);return ok(v)?w.fin(v):pxBad()}// 방장 기기의 값은 잠그지 않은 그대로
    // 봇이 되기 전에 내가 정해 보낸 숨긴 값: 방장은 받은 그대로 둬서 L에 없음
    if(!R.host&&i===R.me&&!loc&&a.hide&&Object.hasOwn(R.mine,k)){g[i]=R.mine[k];return w.fin(R.mine[k])}
    if(R.ff&&!(loc&&!R.host&&Object.hasOwn(R.mine,k)))pxFf(R);
    if(loc)pxRun(R,w);
    else if(!a.secret&&!a.quiet&&ctx.players[i])ctx.turn(ctx.players[i].id,`${ctx.players[i].name} 차례`);
    // 내 차례(방장 아님)도 기다림: 시간이 지나 방장이 봇을 앉히면 그 값이 L로 온다. 방장 자기 차례도 넣어 둠(제한·기다림 띠)
    if(!(loc&&R.host)||i===R.me&&s&&s.u&&!R.ha){R.w.push(w);pxWake(R)}
  });
}
// 이 기기가 정함: 내 차례(화면 입력)·봇·심판. 다시 들어온 기기는 전에 낸 값을 그대로
function pxRun(R,w){const re=!R.host&&Object.hasOwn(R.mine,w.k),g=R.got[w.k];
  Promise.resolve().then(re?()=>R.mine[w.k]:pxF(R,w)).then(v=>{if(w.done||C?.px!==R||w.ctx.dead)return;g[w.i]=v;
    if(R.host)pxPut(R,w,v);else{pxSave(R,w.k,v);pxSend(R,w.k,v)}w.fin(v)},e=>console.error(e))}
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
function pxSave(R,k,v){R.mine[k]=v;if(C?.px===R&&!R.fin)lsSet(R.mk,JSON.stringify(R.mine))}
// 남의 기기: 내 값 보내기. 공개 값도 몰래 고른 값처럼 k로(본인·방장만 읽음) — 다른 친구는 방장이 쓴 방 문서 L로 받으니 p로 보내면 읽기만 사람 수만큼 늘었음(12-23 감사 9번).
//  앞 값이 덜 읽혔을 수 있어 끝 4개까지 같이. 친구 한마디(olChat)는 모두가 보도록 그대로 p
function pxSend(R,k,v){
  const q=C.pxq.k;q.push([k,v]);if(q.length>4)q.shift();const m=pxOut(R.sd,q);
  if(FAKE)fw(1),F.k[U]={r:0,k:0,m};else sub('k').set({r:0,k:0,m,t:SV()}).catch(warn);
}
function pxBot(R,w){
  R.cv.add(w.i);R.dirty=true;const p=w.ctx.players[w.i];if(p)p.type='calc';
  if(!w.a.wait)w.ctx.say(null,`${p?p.name:'빈'} 자리는 이제 봇이 맡습니다.`);w.loc=true;
  Promise.resolve().then(pxF(R,w)).then(v=>{if(w.done||C?.px!==R)return;const g=R.got[w.k]||(R.got[w.k]={});g[w.i]=v;pxPut(R,w,v);w.fin(v)},e=>console.error(e));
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
function pxAfter(R){if(C?.px!==R)return;R.fin=1;lsSet(R.mk,null);if(R.host)lsSet(pxHk(R),null);const a=$('#again');a.textContent=C.host?'한 판 더':'방장을 기다리는 중';a.disabled=!C.host;olHome()}

// ── 일곱 밤 온라인(12-18 1단계): 방장 기기가 심판(s7Run — 단계마다 g를 쓰고 사람 자리에 묻는다), 모두 g를 받아 #ol7 화면을 그린다(s7Apply) ──
// 1단계: 밤(지목·벼랑 끝)·결승·셋 남은 나눠 앉기는 방장 기기가 봇 판단·계산으로 정하고 결과만 보여 준다(2·3단계에서 사람 손으로)
$('#game').insertAdjacentHTML('beforebegin',`<section id="ol7" class="screen" hidden>
<div class="top"><button class="ib" id="o7q" type="button" aria-label="나가기">←</button><div class="ttl">일곱 밤</div><span class="pill" id="o7p"></span></div>
<div class="sv-hud"><span class="sv-air"><i></i>ON AIR</span><span class="sv-now" id="o7n"></span><span class="sv-pot">상금 <b id="o7pot">0</b>칩</span></div>
<div class="sv-tl" id="o7tl"></div><div class="sv-band" id="o7b" hidden aria-live="polite"></div><div class="sv-grid" id="o7g"></div><div class="sv-say" id="o7s" hidden></div><div class="talk sv-talk" id="o7t" aria-live="polite"></div><div class="hint sv-hint" id="o7h"></div><div class="bar sv-bar" id="o7bar"></div></section>`);
$('#o7g').addEventListener('keydown',e=>{const t=e.target.closest&&e.target.closest('[data-sq]');if(t&&(e.key==='Enter'||e.key===' ')){e.preventDefault();t.click()}});// 칸 눌러 한마디(쉽게 12-19): Enter·Space도 누름
$('#pfast').insertAdjacentHTML('afterend','<button class="ib" id="pchat" type="button" aria-label="친구에게 한마디" hidden>💬</button>');
$('#rview').insertAdjacentHTML('afterend','<button class="btn ghost" id="rchat" type="button" hidden>💬 한마디</button>');
document.body.insertAdjacentHTML('beforeend','<div class="olcp" id="olcp" hidden></div><div class="olct" id="olct" hidden></div>');
// 친구 한마디: 보이는 때 = 온라인 단독 게임 판(일곱 밤 안 메인 게임 빼고)에 내 자리가 있을 때(판 중·결과 화면)
const olChOn=()=>!!(C&&C.px&&!C.sv7&&C.px.me>=0);
function olChBtn(){const on=olChOn();$('#pchat').hidden=!on;$('#rchat').hidden=!on;if(!on)$('#olcp').hidden=true}
function olChOpen(){if(!olChOn())return;const c=C.ch&&C.ch.sd===C.px.sd?C.ch:{n:0,t:0},left=OL_CHN-c.n,wait=Date.now()-c.t<OL_CHT;
  $('#olcp').innerHTML=`<p>${left>0?`친구에게 한마디 · 이번 판 ${left}번 남음`:'이번 판 한마디를 다 썼어요'}</p><div>${OL_CHAT.map((t,k)=>`<button type="button" data-ch="${k}"${left>0&&!wait?'':' disabled'}>${esc(t)}</button>`).join('')}</div>`;
  $('#olcp').hidden=false;if(wait)setTimeout(()=>{if(!$('#olcp').hidden)olChOpen()},OL_CHT-(Date.now()-c.t)+50)}
function olChat(k){if(!olChOn()||!(k>=0&&k<OL_CHAT.length))return;const R=C.px,t=Date.now();if(!C.ch||C.ch.sd!==R.sd)C.ch={sd:R.sd,n:0,t:0};const c=C.ch;
  if(c.n>=OL_CHN||t-c.t<OL_CHT)return;c.n++;c.t=t;c.v=[Math.round(now()),k];my({m:pxOut(R.sd,[],c.v)});olChShow(U,k)}
// 받은 말: 위에 잠깐 띠 + 판 대화창(있으면)에 한 줄. 사람마다 마지막으로 본 시각보다 새 말만
function olChFeed(PD){const R=C.px,seen=C.chs||(C.chs={});
  for(const[id,d]of Object.entries(PD)){if(id===U||!d.m)continue;const c=olChIn(d.m,R.sd);if(!c||c.t<=(seen[id]||0))continue;seen[id]=c.t;if(now()-c.t<30000)olChShow(id,c.k)}}
function olChShow(id,k){const R=C&&C.px;if(!R)return;const i=R.P.findIndex(s=>s.u===id),nm=id===U?'나':i>=0?R.P[i].nm:(C.PD[id]||{}).nm||'친구',t=OL_CHAT[k];
  const x=R.ctx&&R.ctx.talk;if(x&&x.isConnected&&i>=0)sayTo(x,R.ctx.players,id===U?'me':'h'+i,t);
  const b=$('#olct');b.innerHTML=`<b>${esc(nm)}</b>${esc(t)}`;b.hidden=false;clearTimeout(olChShow.h);olChShow.h=setTimeout(()=>{b.hidden=true},2600)}
document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('#pchat,#rchat,#olcp [data-ch]');
  if(t&&t.dataset.ch!=null){olChat(+t.dataset.ch);$('#olcp').hidden=true}else if(t){$('#olcp').hidden?olChOpen():$('#olcp').hidden=true}
  else if(!$('#olcp').hidden&&!(e.target.closest&&e.target.closest('#olcp')))$('#olcp').hidden=true},true);
const S7X={},SVW=t=>FAKE?(window.OLF&&OLF.wt)||Math.min(t,1500):t;// S7X: 방을 나가면 흐름을 멈추는 표시. 화면 시험(?olfake)은 연출 기다림을 줄임(OLF.wt를 넣으면 그만큼 — play-sv7 REFST가 새로 고침할 틈)
const s7Bot=s=>BOTS.find(b=>b.id===s.b)||{};
const s7Pl=(S,i)=>{const s=S[i];return s.u?{id:'s'+i,name:s.nm,c:olCols(C.code)[i]}:{id:'s'+i,name:s7Bot(s).name,c:s7Bot(s).c}};
const s7Nm=(S,i)=>S[i]?s7Pl(S,i).name:'?';
// 방장: g 만들기·쓰기
function s7Pub(c){const K=c.S7,st=K.st,tl=st.talk&&st.talk.day===st.day?st.talk.ls:[];
  return JSON.stringify({sv:1,d:st.day,ph:K.ph,S:K.S,ps:K.ids.map(id=>{const p=svP(st,id);return[p.chips,p.alive?1:0,p.out,p.shield?1:0,p.firsts|0]}),q:K.q,r:K.r,ln:K.ln,
    id:st.idol?1:0,ih:st.idol?K.ih:null,rk:K.rk,co:K.co,px:K.pxOn?(c.px?pxObj(c.px):K.px0):null,
    tr:Object.fromEntries(K.S.map((s,i)=>s.u?[i,K.ids.map(x=>svBot(x)?String(svTr(st,x,K.ids[i])):'-').join('')]:null).filter(Boolean)),
    pc:tl.filter(r=>r.k==='pact'&&r.ok).slice(0,16).map(r=>[K.ids.indexOf(r.f),K.ids.indexOf(r.to)]),
    cm:Object.fromEntries(tl.filter(r=>r.k==='claim').map(r=>[K.ids.indexOf(r.f),r.res])),
    pu:tl.filter(r=>r.o&&r.k==='push'&&r.ok).slice(0,16).map(r=>[r.f,r.to,r.x].map(x=>K.ids.indexOf(x))),...(K.rm&&K.rm.d===st.day?{rm:K.rm.L,rq:K.rm.Q}:{})})}
function s7Send(c){if(C!==c)throw S7X;const g=s7Pub(c);if(g.length>20000)return warn('일곱 밤 g가 너무 김');hw(c.S7.rk?{st:'end',g}:c.room&&c.room.st==='wait'?{st:'play',n:c.S7.S.filter(s=>s.u).length,g}:{g})}// shortcut: 2만 자 넘으면 안 씀(메인 게임 L이 길 때), 넘는 일이 생기면 대사 ln부터 줄이기
const s7Say=(K,s,t)=>{K.ln.push([++K.n,s,t]);if(K.ln.length>12)K.ln.shift()};
// 심리전 말(12-19, survival.js 혼자 하기 MY_LINE·PACT_YES·PACT_NO·reply·ASK_LINE과 같은 말 — 거기를 바꾸면 여기도). 정해진 말 고르기만, 쉬운 말 한 줄
const S7MY={pact:()=>'우리 같은 편 해요. 서로 찍지 말아요.',push:(x,pm)=>pm?`오늘은 ${x} 찍어요.`:`${x} 쪽을 골라요.`,beg:()=>'저 좀 봐주세요.'};
const S7YES={loyal:'좋아요, 약속해요.',coward:'네… 약속할게요.',safe:'좋아요, 서로 조심해요.',calc:'좋습니다. 서로 이득이죠.',greedy:'좋아, 이번만이야.',fox:'물론이죠. 믿어요.',bluff:'콜! 약속이다!'};
const S7NO={loyal:'오늘은 원칙대로 할게요.',coward:'저, 약속은 좀…',safe:'약속은 안 할래요.',calc:'지금은 안 됩니다.',greedy:'약속? 난 안 해.',fox:'글쎄, 생각해 볼게.',bluff:'약속 같은 건 안 해!'};
function s7Reply(st,b,r,nm){const t=svType(b),liar=t==='fox'||t==='bluff';
  if(r.k==='pact')return!r.ok&&svTr(st,b,r.f)<=0?'당신은 못 믿어요.':(r.ok?S7YES:S7NO)[t]||'글쎄요.';
  if(r.k==='push')return r.ok||liar?`좋아요, ${nm(r.x)} 쪽으로요.`:'제 생각은 달라요.';
  if(r.k==='beg')return r.ok||liar?'알겠어요, 봐줄게요.':'그건 어렵겠어요.';
  return r.ok>0?'아, 알겠어요…':r.ok<0?'협박이야? 두고 봐.':'기억해 둘게요.'}
const S7ASK={beg:b=>svType(b)==='coward'?'제발 저는 빼 주세요…':'저 좀 봐주세요.',warn:b=>svType(b)==='greedy'?'날 고르면 후회할걸.':svType(b)==='bluff'?'나 고르면 두고 봐!':'저 고르면 기억할게요.',
  push:(b,x)=>`${x} 쪽이 낫죠.`,deal:()=>'봐주면 저도 봐줄게요.'};
// 2차(12-19, survival.js DOUBT_LINE·DEAL_YES·DEAL_NO와 같은 말 — 거기를 바꾸면 여기도)
const S7DB={fox:'의심! 거짓말이지?',calc:'의심합니다. 확인하죠.',greedy:'의심! 보여 줘 봐.',bluff:'의심! 허세 같은데?',safe:'의심할게요.',loyal:'확인해 봐도 될까요?',coward:'혹시… 의심해도 돼요?'};
const S7DY={greedy:'좋아, 거래 성립.',fox:'좋아요, 믿어 봐요.',calc:'좋습니다. 거래하죠.',bluff:'콜! 거래다!',coward:'네… 알겠어요.',safe:'좋아요, 이번만요.',loyal:'이번만 받을게요.'};
const S7OF=(o,nm)=>o.k==='push'?`오늘 ${nm(o.x)} 같이 찍어요.`:'오늘 밤 우리 서로 찍지 말아요.';// 쉽게(12-19, survival.js OFFER_LINE과 같은 말): 봇이 먼저 거는 제안
const S7DN={greedy:'그걸로는 부족해.',fox:'글쎄, 안 할래.',calc:'안 맞는 거래네요.',bluff:'싫은데?',coward:'저, 그런 건 좀…',safe:'그런 건 안 받아요.',loyal:'칩으로는 안 돼요.'};
function s7Put(c,ph,r,lines){const K=c.S7;K.ph=ph;K.r=r||{};K.q=null;for(const[s,t]of lines||[])s7Say(K,s,t);s7Send(c)}
const s7Wait=(c,t)=>new Promise(r=>setTimeout(r,SVW(t))).then(()=>{if(C!==c)throw S7X});
// 질문: 사람 자리 w에게 묻고, 모두 답하거나 마감(OL_T초 + 1.2초)까지. 답 없는 자리는 빠짐(부른 쪽이 봇 판단으로)
function s7Ask(c,k,w,o,sec,ms){const K=c.S7;if(!w.length)return Promise.resolve({});
  K.q={i:++K.qi,k,w,o,dl:Math.round(now()+(ms||OL_T*1000)),s:sec?1:0};K.ans={};s7Send(c);
  return new Promise((res,rej)=>{K.qr=()=>{if(C!==c){K.qr=null;return rej(S7X)}const q=K.q;if(!q.w.every(i=>i in K.ans)&&now()<q.dl+OL_GRACE)return;K.qr=null;K.q=null;s7Miss(c,q);res(K.ans)};s7Feed()})}
// 무응답 셈(12-23 감사 8번): 앱을 쓸어 닫으면 p가 남아 질문마다 마감까지 기다렸음 → 꼭 고르는 질문(S7OPT 빼고)에 두 번 연속 답이 없으면 없는 사람(here)으로.
//  그 사람이 p를 다시 쓰면(새로 고침·화면 다시 켬·화면 누름) s7Feed가 되돌림
const S7OPT=['tk','pl','pa','db','of','ti'];
function s7Miss(c,q){const K=c.S7;if(S7OPT.includes(q.k))return;for(const i of q.w){const s=K.S[i];if(!s||!s.u||s.u===U)continue;
  if(i in K.ans)K.ms[i]=0;else if((K.ms[i]=(K.ms[i]|0)+1)===2)K.mt[i]=c.PD[s.u]?c.PD[s.u].t:0}}
// 방장: 참가자 문서 m에서 이번 질문 답과 열쇠를 받는다(몰래 묻는 질문은 k 문서 답만)
function s7Feed(){const K=C&&C.S7;if(!K)return;
  K.S.forEach((s,i)=>{if(!s.u||s.u===U)return;if(K.ms[i]>=2&&C.PD[s.u]&&C.PD[s.u].t>K.mt[i])K.ms[i]=0;for(const D of[C.PD,C.KD]){const d=D[s.u],a=d&&d.m&&olSvA(d.m);if(!a)continue;if(a.ky&&D===C.KD&&K.keys[i]!==a.ky){K.keys[i]=a.ky;if(K.ih&&K.st.idol&&!K.rk){K.ih=s7Ih(K,K.st.idol,K.ih.d);try{s7Send(C)}catch(e){}}}
    const q=K.q;if(q&&a.i===q.i&&q.w.includes(i)&&!(i in K.ans)&&(D===C.KD)===!!q.s&&olSvOk(q,a.v)&&!(q.k==='vote'&&a.v===i))K.ans[i]=a.v}});
  if(K.qr)K.qr()}
// 숨은 방패 알림: 사람 자리마다 그 사람 열쇠로 1(받음)/0을 잠가서(길이가 같아 g로는 누가 받았는지 모름). 열쇠가 아직 없는 사람은 못 받음(shortcut)
function s7Ih(K,who,d=K.st.day){const v={};K.S.forEach((s,i)=>{if(s.u&&s.u!==U&&K.keys[i])v[i]=pxLock(K.keys[i],'svi'+d,K.ids[i]===who?1:0)});return{d,v}}
// 게임 고르기(혼자 하기 pool과 같은 배치표 SV_SET): 메인은 온라인 판이 되는 게임만, 밤·결승은 봇끼리 계산(sim)이 되는 게임
// 배치표(SV_SET)에서 지금 인원에 맞고 이번 판에 아직 안 나온 게임을 섞어서(혼자 하기 pool과 같음). 메인·벼랑 끝·결승은 온라인 판이 되고 봇끼리 계산도 되는 것, 재도전은 혼자 푸는 퍼즐
const s7Ok=(g,n,pz)=>!!GAMES[g]&&n>=pxRg(g)[0]&&n<=pxRg(g)[1]&&(pz||OL_PX.includes(g)&&!pxRc(g)&&typeof GAMES[g].sim==='function');
function s7Pool(st,cat,n,R){const u=st.used[cat]||(st.used[cat]=[]),ok=svSet(cat,n).filter(g=>s7Ok(g,n,cat==='puzzle'));
  let cs=ok.filter(g=>!u.includes(g));if(!cs.length){cs=ok.slice();u.length=0}return shuffle(cs,R)}
const s7Use=(st,cat,g)=>{if(g)(st.used[cat]||(st.used[cat]=[])).push(g);return g||null};
// 사람이 끼는 판을 온라인으로(단독 게임 판 장치): 방장이 끼면 0번, 안 끼면 사람 자리가 0번이고 방장 기기는 심판만. 끝나면 {o 순위(일곱 밤 id), draw 비김}
async function s7Px(c,g,ids){const K=c.S7,seat=x=>K.ids.indexOf(x),h=K.ids[0];
  const o=[...ids].sort((a,b)=>(b===h)-(a===h)||!!K.S[seat(b)].u-!!K.S[seat(a)].u),P=o.map(x=>{const s=K.S[seat(x)];return s.u?{u:s.u,nm:s.nm}:{b:s.b}});
  const done=new Promise(r=>K.pxEnd=r);K.px0={pg:g,sd:(K.R()*4294967296)>>>0,P,L:[],L0:0,cv:[]};K.pxOn=true;s7Send(c);
  const res=await done;if(C!==c)throw S7X;
  if(c.px){c.px.dirty=false;s7Send(c)}await s7Wait(c,2500);// 마지막 수까지 친구 화면에 보이게 한 번 더 쓰고 잠깐
  K.pxOn=false;K.px0=null;
  const pid=x=>x==='me'?o[0]:/^h\d$/.test(x)&&P[+x.slice(1)]?o[+x.slice(1)]:x;// 방장 기기의 'me' = 0번 자리(방장이 끼면 방장, 심판이면 0번 사람)
  const r=[...new Set((Array.isArray(res.order)?res.order:[]).map(pid).filter(x=>ids.includes(x)))];for(const x of ids)if(!r.includes(x))r.push(x);return{o:s7Pin(r),draw:!!res.draw}}
const s7Pin=o=>FAKE&&window.OLF&&OLF.pin?OLF.pin(o):o;// 화면 시험(play-sv7 PIN=1)만: 친구를 끝까지 남겨 결승 길을 지나가게
function s7Sim(g,ids,R){try{const r=GAMES[g].sim(R,ids.map(x=>({id:x,type:svType(x)}))),o=[...new Set((r&&Array.isArray(r.order)?r.order:[]).filter(x=>ids.includes(x)))];
  for(const x of ids)if(!o.includes(x))o.push(x);return{o:s7Pin(o),draw:!!(r&&r.draw)}}catch(e){console.error('sim 실패',g,e);return{o:shuffle(ids.slice(),R),draw:false}}}
const s7T=g=>GAMES[g]?GAMES[g].title:PXT[g]?PXT[g][0]:g;
function s7Start(hs){
  const cols=olCols(C.code),used=cols.slice(0,hs.length),bots=shuffle(BOTS.filter(b=>!used.includes(b.c)),Math.random).slice(0,OL_MAX-hs.length);
  const S=[...hs.map(h=>({u:h.id,nm:h.name})),...bots.map(b=>({b:b.id}))],ids=S.map((s,i)=>s.u?'h'+i:s.b),st=svNew();
  st.ps.forEach((p,i)=>p.id=ids[i]);
  const c=C;c.S7={st,S,ids,R:Math.random,rt:new Set(),back:[],n:0,ln:[],q:null,qi:0,ans:{},keys:{},r:{},ph:'am',ih:null,pxOn:false,px0:null,co:0,rk:null,ms:{},mt:{}};
  s7Run(c).catch(e=>{if(e!==S7X)console.error('일곱 밤',e)});
}
async function s7Run(c){
  const K=c.S7,st=K.st,R=K.R,id=i=>K.ids[i],seat=x=>K.ids.indexOf(x),nm=x=>s7Nm(K.S,seat(x))+'님',al=()=>svAlive(st),hum=new Set(K.ids.filter((x,i)=>K.S[i].u));
  const here=x=>{const s=K.S[seat(x)];return!!s.u&&(s.u===U||!!c.PD[s.u]&&!(K.ms[seat(x)]>=2))},live=x=>svP(st,x).alive&&here(x);// 물을 사람: 방에 있는 사람 자리(here), 그중 살아 있는(live)
  // 심리전(12-19): 말 기록·믿음은 방장 st에만(CORE svSay·svVoteAfter·svPicked·svTieBot…), g엔 말 줄·믿음(tr)·오늘 약속(pc)만. 사람끼리 약속은 받은 사람이 고름
  const pacts=()=>(st.talk&&st.talk.day===st.day?st.talk.ls:[]).filter(r=>r.k==='pact'&&r.ok),paired=(a,b)=>pacts().some(r=>r.f===a&&r.to===b||r.f===b&&r.to===a);
  const avoid=(h,cs)=>{const m=pacts().filter(r=>r.f===h||r.to===h).map(r=>r.f===h?r.to:r.f),o=cs.filter(x=>!m.includes(x));return o.length&&o.length<cs.length?o:cs};// 답 없는 사람 자리를 봇 판단으로 정할 때 약속한 사람은 빼 줌
  const picked=(h,xs)=>{if(!hum.has(h))return;svPicked(st,h,xs);for(const x of xs)if(hum.has(x)&&pacts().some(r=>r.f===x&&r.to===h)&&!pacts().some(r=>r.f===h&&r.to===x))svBroke(st,h,x)};
  // h가 b에게 한마디(pm=저녁 투표 전). 봇은 CORE svSay로 받고 대답, 사람은 줄로만 보이고 약속이면 받을지 묻는다
  const say1=async(h,b,k,x,pm)=>{s7Say(K,seat(h),`${nm(b)}, ${S7MY[k](x&&nm(x),pm)}`);
    if(svBot(b)){const r=svSay(st,h,b,k,x,R);s7Put(c,K.ph,K.r,[[seat(b),s7Reply(st,b,r,nm)]]);await s7Wait(c,1400);return}
    let ok=false;if(k==='pact'&&live(b)){const a=await s7Ask(c,'pa',[seat(b)],[seat(h)],0,15000);ok=a[seat(b)]===true;s7Say(K,seat(b),ok?'좋아요, 약속해요.':'약속은 안 할래요.')}
    svTalk(st).ls.push({f:h,to:b,k,x:k==='push'?x:null,ok,keep:ok});s7Put(c,K.ph,K.r,[]);await s7Wait(c,1200)};
  // 저녁 투표 전 한마디: 살아 있는 사람마다 2번까지(판 위 칸을 눌러 — 쉽게 12-19, 한 번에 한 사람, 같은 사람에게 두 번은 안 됨). 안 고르면 그냥 넘어감
  const talks=async T=>{const dn={},cl=new Set();// cl: 오늘 숨은 방패 선언한 사람(한 번만)
    for(let n=0;n<2;n++){const w=al().filter(p=>hum.has(p.id)&&live(p.id)&&(!n||dn[p.id])).map(p=>seat(p.id));if(!w.length)return;
      K.ph='pm';K.r={tk:n+1,t:T.map(seat),dn:Object.fromEntries(Object.entries(dn).map(([h,bs])=>[seat(h),bs.map(seat)])),cl:[...cl].map(seat)};
      const a=await s7Ask(c,'tk',w,al().map(p=>seat(p.id)),0);let any=0;
      for(const i of w){const v=a[i],h=id(i);if(!Number.isInteger(v)){delete dn[h];continue}
        const t=olTk(v),k=SV_TK[t.k],b=id(t.b);
        if(k==='claim'){if(cl.has(h)){delete dn[h];continue}cl.add(h);dn[h]=dn[h]||[];any=1;await claim(h);continue}// 「📢 다 같이: 숨은 방패 있어요」도 한마디 한 번
        const px=k==='push'?svPushTo(st,h,b,T):null;// 👉 대상은 방장이 다시 정함(칩 가장 많은 사람 1명 — 친구 값은 모양만 봄)
        if(!b||b===h||!svP(st,b).alive||(dn[h]||[]).includes(b)||k==='warn'||k==='push'&&!px){delete dn[h];continue}
        (dn[h]=dn[h]||[]).push(b);any=1;await say1(h,b,k,px,1)}
      if(!any)return}};
  // 동점 결정·밤 지목 전: 정하는 사람 d가 아닌 사람 후보(opts 안)가 d에게 한마디 1번(약속 빼고)
  const plead=async(d,opts)=>{const w=opts.filter(x=>x!==d&&hum.has(x)&&live(x)).map(seat);if(!w.length)return;
    const a=await s7Ask(c,'pl',w,[seat(d),...opts.map(seat)],0,15000);
    for(const i of w){const v=a[i],h=id(i);if(!Number.isInteger(v))continue;const k=SV_TK[olTk(v).k];
      if(k==='bribe'){if(K.ph==='nom')await deal(h,d,svDealN(st,h));continue}// 뒷거래는 밤 지목 전만(동점 결정 땐 안 됨). 칩 수는 자동(쉽게 12-19)
      const x=k==='push'?svPushTo(st,h,d,opts):null;if(k!=='beg'&&!x)continue;await say1(h,d,k,x,0)}};
  // 사람 d가 정할 때 후보 봇(3명까지)이 먼저 말을 검(svBotAsk). 밤(night)엔 칩을 내밀기도(svBotDeal, 2차 뒷거래 — 지목 창에 「🪙 n개 준대요」). 돌려줌: svAskDone에 넘길 말
  let of={};// 오늘 밤 지목하는 사람에게 내민 칩 {자리: 개수}(지목 창에 보임)
  const asks=(d,opts,night)=>{const o=[];for(const b of opts.filter(svBot).slice(0,3)){const n=night?svBotDeal(st,b,d,R):0;
      if(n){o.push({b,k:'bribe',x:n});of[seat(b)]=n;s7Say(K,seat(b),`${nm(d)}, 칩 ${n}개 드릴게요. 저 말고요.`);continue}
      const a=svBotAsk(st,b,d,opts,R);o.push({b,...a});s7Say(K,seat(b),`${nm(d)}, ${S7ASK[a.k](b,a.x&&nm(a.x))}`)}if(o.length)s7Send(c);return o};
  // 2차 ③ 뒷거래: 후보 h가 지목하는 d에게 칩 n개. 봇은 CORE svDeal(받을지·지킬지 몰래 정함), 사람은 지목 창에 「🪙 n개 준대요」로만. 칩은 지목 뒤 svDealDone이 건넴
  const deal=async(h,d,n)=>{n=Math.min(3,n,svP(st,h).chips);if(n<1)return;s7Say(K,seat(h),`${nm(d)}, 칩 ${n}개 드릴게요. 저 말고요.`);
    if(svBot(d)){const r=svDeal(st,h,d,n,R);s7Put(c,K.ph,K.r,[[seat(d),(r&&r.ok?S7DY:S7DN)[svType(d)]||'글쎄요.']]);await s7Wait(c,1400);return}
    svTalk(st).ls.push({f:h,to:d,k:'bribe',x:n,ok:true,keep:true});of[seat(h)]=n;s7Put(c,K.ph,{...K.r,of},[]);await s7Wait(c,1200)};
  // 2차 ④ 허세 선언 r: 의심은 살아 있는 다른 사람 기기에 먼저 묻고(여럿이면 무작위 한 명), 사람이 선언했는데 아무도 안 하면 봇 1명(svDoubtBot). 결과는 바로 공개
  const doubt=async r=>{const w=al().filter(p=>p.id!==r.f&&hum.has(p.id)&&live(p.id)).map(p=>seat(p.id));let by=null;
    if(w.length){const a=await s7Ask(c,'db',w,[seat(r.f)],0,15000),ys=w.filter(i=>a[i]===true);if(ys.length)by=id(ys[Math.floor(R()*ys.length)])}
    if(by){svDoubt(st,r,by);s7Say(K,seat(by),'의심! 보여 주세요.')}else if(hum.has(r.f)&&(by=svDoubtBot(st,r,R)))s7Say(K,seat(by),S7DB[svType(by)]||'의심할게요.');
    if(!by){if(hum.has(r.f))s7Say(K,-1,'아무도 의심하지 않았습니다.');s7Send(c);await s7Wait(c,1200);return}
    s7Send(c);await s7Wait(c,1200);const liar=r.res<0,pay=liar?r.f:r.by,get=liar?r.by:r.f;
    s7Put(c,K.ph,K.r,[[-1,`${liar?'거짓말이었습니다':'진짜였습니다'}. ${r.n?`${nm(pay)}이 ${nm(get)}에게 칩 ${r.n}개를 냅니다.`:`${nm(pay)}은 낼 칩이 없습니다.`}`]]);await s7Wait(c,2200)};
  const claim=async h=>{const r=svClaim(st,h);s7Say(K,seat(h),'저 숨은 방패 있어요.');s7Send(c);await s7Wait(c,1500);await doubt(r)};
  // 쉽게(12-19) 🔥 소문: 살아 있는 사람마다 svRumor(봇 계획 plans에서). 그 사람 열쇠로 잠가 g rm에(그 기기만 풂 — 방장 몫은 K.rm.S로만). 열쇠가 아직 없는 친구는 못 봄(숨은 방패 알림과 같은 shortcut)
  const rumors=async(plans,nom)=>{const o={};K.rm={d:st.day,S:{},L:{},Q:{}};
    for(const p of al()){if(!hum.has(p.id)||!live(p.id))continue;const i=seat(p.id),r=svRumor(st,p.id,nom,plans,R);if(!r)continue;o[p.id]=r;K.rm.S[i]=[seat(r.id),seat(r.shown)];
      if(K.S[i].u!==U&&K.keys[i])K.rm.L[i]=pxLock(K.keys[i],'svr'+st.day,K.rm.S[i])}
    if(Object.keys(o).length){s7Put(c,'pm',K.r,[[-1,'저녁 수군수군. 소문이 하나 돌고 있습니다.']]);await s7Wait(c,1500)}return o};
  const rumorRes=(o,votes)=>{for(const[x,r]of Object.entries(o)){const i=seat(x),v=svRumorRes(st,r,votes);K.rm.S[i][2]=v;if(K.rm.L[i])K.rm.Q[i]=pxLock(K.keys[i],'svq'+st.day,v)}};
  // 쉽게(12-19) 🤝 봇이 먼저 제안: 사람마다 0~1번(svOffer) — 그 사람 기기에 아래 창으로 묻고(안 고르면 거절) 받으면 svOfferTake(내가 건 약속과 똑같이 셈). 지킬지(keep)는 g에 안 실음
  const offers=async plans=>{const os=[];for(const p of al())if(hum.has(p.id)&&live(p.id)){const o=svOffer(st,p.id,plans,R);if(o)os.push(o)}if(!os.length)return;
    for(const o of os)s7Say(K,seat(o.f),`${nm(o.to)}, ${S7OF(o,nm)}`);
    K.ph='pm';K.r={op:Object.fromEntries(os.map(o=>[seat(o.to),[seat(o.f),o.k==='push'?1:0,o.x?seat(o.x):-1]]))};
    const a=await s7Ask(c,'of',os.map(o=>seat(o.to)),[],0,15000),ln=[];
    for(const o of os){const y=a[seat(o.to)]===true;if(y)svOfferTake(st,o);ln.push([seat(o.to),y?'좋아요!':'이번엔 거절할게요.'],[seat(o.f),y?'좋아요, 약속!':'아쉽네요.'])}
    s7Put(c,'pm',{},ln);await s7Wait(c,1600)};
  // 저녁 투표 동점(후보 두 자리 경계): 오늘 1등 d가 정함. 사람이면 묻기(이름 또는 돌림판, 안 고르면 돌림판), 봇이면 svTieBot. 돌림판은 방장이 미리 정한 사람에 모든 기기가 멈춤
  const tieDo=async(tl,vr,order,puts)=>{const T=tl.tie,d=order[0];let left=T.ids.slice(),pk=[],wh=false;
    await plead(d,T.ids);
    if(live(d)){const ak=asks(d,T.ids);if(ak.length)await s7Wait(c,1800);
      while(pk.length<T.n){K.ph='vote';K.r={...vr,ti:{...vr.ti,k:pk.length}};const v=(await s7Ask(c,'ti',[seat(d)],left.map(seat),0))[seat(d)];
        if(Number.isInteger(v)&&left.includes(id(v))){pk.push(id(v));left=left.filter(x=>x!==id(v))}else{wh=true;break}}
      if(pk.length){picked(d,pk);s7Say(K,seat(d),`${pk.map(nm).join(', ')} 쪽으로 할게요.`)}else s7Say(K,seat(d),'돌림판에 맡길게요.');
      svAskDone(st,d,ak,wh?T.ids:pk)}
    else if(svBot(d)){const b=svTieBot(st,d,T,order,puts,R);if(b){pk=b;left=left.filter(x=>!pk.includes(x));s7Say(K,seat(d),`${pk.map(nm).join(', ')} 쪽으로 할게요.`)}else s7Say(K,seat(d),'돌림판에 맡길게요.')}
    else s7Say(K,-1,`${nm(d)}이 자리에 없어 돌림판에 맡깁니다.`);
    s7Put(c,'vote',{...vr,ti:{...vr.ti,k:pk.length}},[]);await s7Wait(c,1500);
    while(pk.length<T.n){const x=left[Math.floor(R()*left.length)];K.wn=(K.wn|0)+1;
      s7Put(c,'vote',{...vr,ti:{...vr.ti,k:pk.length},wh:{n:K.wn,i:left.map(seat),p:seat(x)}},[]);await s7Wait(c,window.WHEEL?5000:600);// 돌림판 약 3초 + 멈춘 뒤 1초(wheel.js)
      pk.push(x);left=left.filter(y=>y!==x);s7Say(K,-1,`돌림판이 ${nm(x)}에게 멈췄습니다.`)}
    tl.rank=svTieSet(tl.rank,T,pk)};
  s7Put(c,'am',{},[[-1,'일곱 밤을 시작합니다. 여섯 밤 동안 한 명씩 떠나고, 일곱째 밤에 결승을 치릅니다.']]);await s7Wait(c,2500);
  while(al().length>2){
    const n=al().length;let puts=[];
    if(n===3&&!st.split){// 셋 남은 아침: 나눠 앉기(몰래 — 사람은 묻고 봇은 svSplitBot)
      st.split=true;K.ph='split';K.r={};s7Say(K,-1,'세 분이 남았습니다. 오늘 아침은 금고 대신 나눠 앉기 투표입니다. 셋 다 찬성하면 공동 우승입니다.');
      const a=await s7Ask(c,'sp',al().filter(p=>live(p.id)).map(p=>seat(p.id)),[],1),yes=al().filter(p=>{const i=seat(p.id);return i in a?!!a[i]:svSplitBot(st,p.id,R)}).length;
      s7Put(c,'split',{y:yes},[[-1,yes===3?'셋 다 찬성. 공동 우승입니다.':`찬성 ${yes}, 반대 ${3-yes}. 서바이벌은 계속됩니다.`]]);await s7Wait(c,5000);
      if(yes===3){K.co=1;K.rk=[...al().map(p=>seat(p.id)),...st.outs.slice().reverse().map(seat)];K.ph='end';return s7Send(c)}
    }else{// 아침 공동 금고(넣을지는 몰래)
      const need=svNeed(n),can=al().filter(p=>p.chips>=SV_JP).map(p=>p.id);
      K.ph='am';K.r={};s7Say(K,-1,`공동 금고입니다. ${need}명 이상이 칩 ${SV_JP}개씩 넣으면 열립니다. 넣은 사람은 ${SV_JPR}개를 돌려받고, 모두 보너스를 받습니다.`);
      const a=await s7Ask(c,'jp',can.filter(live).map(seat),[],1);
      puts=can.filter(x=>{const i=seat(x);return i in a?a[i]:svJpBot(st,x,R)});
      const jp=svJackpot(st,puts),idol=svIdolDraw(st,puts,jp.ok,R);if(idol)K.ih=s7Ih(K,idol);
      s7Put(c,'am',{jp:{ok:jp.ok,need:jp.need,each:jp.each,p:puts.map(seat),idol:!!idol}},[[-1,jp.ok?`금고가 열렸습니다. 넣은 사람은 칩 ${jp.each+SV_JPR-SV_JP}개, 안 넣은 사람은 ${jp.each}개를 얻었습니다.`:'금고가 안 열렸습니다. 넣은 사람만 칩을 잃었습니다.'],...(idol?[[-1,'넣은 사람 가운데 누군가 숨은 방패를 몰래 받았습니다.']]:[])]);
      await s7Wait(c,5500);
    }
    // 낮 메인 게임: 살아 있는 사람이 있으면 온라인 판(방장이 떨어졌으면 방장 기기는 심판만), 봇만 남았으면 계산
    const ids=al().map(p=>p.id),g=s7Use(st,'main',s7Pool(st,'main',n,R)[0]);let order;
    if(!g){order=shuffle(ids.slice(),R);s7Say(K,-1,'오늘은 메인 게임 대신 추첨으로 순위를 정합니다.')}
    else if(ids.some(x=>K.S[seat(x)].u)){s7Put(c,'day',{g},[[-1,`오늘의 메인 게임은 「${s7T(g)}」입니다. 1등은 오늘 밤 방패를 받습니다.`]]);await s7Wait(c,3000);order=(await s7Px(c,g,ids)).o}
    else{s7Say(K,-1,`오늘의 메인 게임은 「${s7T(g)}」입니다.`);order=s7Sim(g,ids,R).o}
    const gains=svMain(st,order),nom=order[order.length-1];
    s7Put(c,'day',{g:g||null,o:order.map(seat),gn:order.map(x=>gains[x]||0)},[[-1,`1등 ${nm(order[0])}은 오늘 밤 방패를 받습니다. 꼴찌 ${nm(nom)}이 오늘 밤 지목합니다.`]]);
    await s7Wait(c,6000);
    // 저녁: 방패 사기(공개) → 5명 이상이면 투표(몰래) → 개표 → 1·2위의 숨은 방패
    let vote=al().length>=5;const cb=al().filter(p=>svCanBuy(st,nom,p.id)).map(p=>p.id);
    K.ph='pm';K.r={pr:Object.fromEntries(cb.map(x=>[seat(x),svPrice(st,x)]))};
    s7Say(K,-1,vote?'저녁입니다. 투표 전에 방패를 살 수 있습니다.':'저녁입니다. 오늘은 꼴찌가 투표 없이 바로 지목합니다.');
    const ab=await s7Ask(c,'buy',cb.filter(live).map(seat),[],0),bought=[];
    for(const x of shuffle(al().map(p=>p.id),R)){const i=seat(x),w=K.S[i].u&&i in ab?ab[i]:svBuyBot(st,nom,x,order,R);if(w&&svCanBuy(st,nom,x)){svBuy(st,x);bought.push(i)}}
    s7Put(c,'pm',{b:bought},bought.length?bought.map(i=>[i,'방패, 제가 사겠습니다.']):[[-1,'오늘 방패를 산 사람은 없습니다.']]);await s7Wait(c,3000);
    // 17번(12-20, 혼자 판 evening과 같게): 방패를 산 뒤 표 받을 사람이 둘 이하면 투표 없이 꼴찌가 바로 지목(svVote·svNoVote)
    if(vote&&!svVote(st,nom)){vote=false;s7Say(K,-1,'방패와 쉬는 사람을 빼면 표 받을 사람이 둘뿐이라, 오늘은 투표 없이 꼴찌가 바로 지목합니다.');s7Send(c);await s7Wait(c,1500)}
    let votes={},cand;
    if(vote){
      const T=svTargets(st,nom),bc=svClaimBot(st,R);if(bc){s7Say(K,seat(bc.f),'저 숨은 방패 있어요.');s7Send(c);await s7Wait(c,1500);await doubt(bc)}// 허세 선언(2차): 봇 1명까지 → 사람 기기에 의심할지
      const plans=al().some(p=>hum.has(p.id))?svPlans(st,nom,order,puts,R):null,rms=plans?await rumors(plans,nom):{};// 쉽게(12-19): 🔥 소문 → 🤝 봇 제안 → 칸 눌러 한마디. 사람이 다 떠났으면 예전처럼 속마음
      if(plans)await offers(plans);
      await talks(T);// 투표 전 한마디(심리전 12-19) — 속마음보다 먼저(봇 속마음이 들은 말을 반영)
      const hint=plans?null:olSvHint(st,nom,order,puts,R,hum);
      if(hint){s7Say(K,-1,`${nm(hint.id)}의 속마음을 엿보겠습니다.`);s7Say(K,seat(hint.id),`저는 ${nm(hint.shown)} 이름을 쓸게요.`)}
      K.ph='vote';K.r={t:T.map(seat)};
      const av=await s7Ask(c,'vote',al().filter(p=>hum.has(p.id)&&live(p.id)&&T.some(x=>x!==p.id)).map(p=>seat(p.id)),T.map(seat),1);
      votes=svVotes(st,nom,order,puts,hint,R,null,plans);
      for(const[i,v]of Object.entries(av)){const x=id(+i),t=id(v);if(t&&t!==x&&T.includes(t))votes[x]=t}
      for(const p of al())if(hum.has(p.id)&&!(seat(p.id) in av)&&votes[p.id]){const o=avoid(p.id,T.filter(x=>x!==p.id));if(!o.includes(votes[p.id]))votes[p.id]=o[Math.floor(R()*o.length)]}
      const tl=svTally(st,nom,order,votes,R),pl=[],pv=[];
      for(const p of svVoteAfter(st,votes)){const{h,b}=p,bb=svBot(b);if(!p.bk&&hum.has(b))svBroke(st,b,h);// 약속 결과(표는 모두 공개라 다들 봄). 사람이 깨면 봇들이 덜 믿음
        pv.push([seat(h),seat(b),p.k==='push'?1:0,p.hk?1:0,p.bk?1:0]);// 쉽게(12-19): 기기마다 내 몫만 도장·띠로(s7Psy)
        if(p.k==='push'){// 봇이 먼저 건 같이 찍기(svOffer)를 받은 줄 — 약속(pact)과 문구를 나눔
          if(!p.hk)pl.push([-1,`${nm(h)}이 ${nm(b)}과 ${nm(p.x)}을 같이 찍기로 하고 다른 사람을 찍었습니다.`],[seat(b),'같이 찍자고 했잖아요!']);
          else if(!p.bk)pl.push([-1,`${nm(b)}이 같이 찍기로 하고 ${nm(p.x)}을 안 찍었습니다.`],[seat(b),'미안, 살아야 해서요.']);
          else pl.push([seat(b),`${nm(h)}, 같이 찍었네요!`]);continue}
        if(!p.hk)pl.push([-1,`${nm(h)}이 약속을 깨고 ${nm(b)}을 찍었습니다.`],...(bb?[[seat(b),'약속했잖아요! 다들 봤어요.']]:[]));
        if(!p.bk)pl.push([-1,`${nm(b)}이 약속을 깨고 ${nm(h)}을 찍었습니다.`],...(bb?[[seat(b),'미안, 살아야 해서요.']]:[]));
        if(p.hk&&p.bk)pl.push(bb?[seat(b),`${nm(h)}, 약속 지켰어요.`]:[-1,`${nm(h)}과 ${nm(b)}은 약속을 지켰습니다.`])}
      rumorRes(rms,votes);
      const vr={t:T.map(seat),v:Object.fromEntries(Object.entries(votes).map(([x,t])=>[seat(x),seat(t)])),cn:Object.fromEntries(T.map(x=>[seat(x),tl.cnt[x]])),gh:Object.fromEntries(T.map(x=>[seat(x),tl.gh[x]])),rk:tl.rank.map(seat),...(pv.length?{pv:pv.slice(0,16)}:{}),
        ...(tl.tie?{ti:{i:tl.tie.ids.map(seat),n:tl.tie.n,d:seat(order[0])}}:{})};
      s7Put(c,'vote',vr,[[-1,tl.tie?`개표 결과 동점입니다. 오늘 1등 ${nm(order[0])}이 후보 ${tl.tie.n}명을 정합니다.`:`개표 결과 후보권은 ${tl.rank.slice(0,2).map(nm).join(' · ')}입니다.`],...pl]);
      await s7Wait(c,6000);
      if(tl.tie){await tieDo(tl,vr,order,puts);s7Put(c,'vote',{...vr,rk:tl.rank.map(seat),ti:{...vr.ti,ok:1}},[[-1,`후보권은 ${tl.rank.slice(0,2).map(nm).join(' · ')}입니다.`]]);await s7Wait(c,3500)}
      const top=tl.rank.slice(0,2);
      // 숨은 방패: 1·2위 사람 자리 모두에게 묻는다(받은 사람만 진짜 질문, 나머지 기기는 알아서 '아니요' — 누가 가졌는지 안 드러나게)
      let ai={};const iw=top.filter(x=>hum.has(x)&&live(x)).map(seat);
      if(st.idol&&iw.length){K.ph='idol';K.r={t:top.map(seat)};ai=await s7Ask(c,'idol',iw,[],1)}
      const pk=svPickCands(st,nom,tl.rank,(x,r)=>{const i=seat(x);return K.S[i].u&&i in ai?!!ai[i]:svIdolBot(st,x,r)});cand=pk.c;
      s7Put(c,'idol',{c:cand.map(seat),u:pk.idol?seat(pk.idol):-1},[...(pk.idol?[[seat(pk.idol),'숨은 방패, 여기!'],[-1,`${nm(pk.idol)}이 숨은 방패를 꺼냈습니다. 다음 순위가 후보에 오릅니다.`]]:[]),
        [-1,cand.length>1?`오늘 밤 후보는 ${nm(cand[0])}과 ${nm(cand[1])}입니다.`:`오늘 밤 후보는 ${nm(cand[0])}입니다.`]]);
      await s7Wait(c,4000);
    }else cand=svNoVote(st,nom);
    // 밤: 꼴찌가 지목(사람이면 묻기, 공개) → 투표 없는 밤은 지목당한 사람의 숨은 방패 → 지목당한 사람이 벼랑 끝 게임 고르기(공개) → 라운지 베팅(구경하는 사람, 공개)
    //  → 1:1(사람이 끼면 온라인 판) → 탈락 → 빈 의자 표(사람이면 묻기, 공개) → 재도전(사람마다 한 번, 자기 기기에서 퍼즐 → 풀었나만 받음)
    const choose=async cs=>{if(live(nom)&&cs.length>1){K.ph='nom';K.r={n:seat(nom),c:cs.map(seat),of};
        const a=await s7Ask(c,'nom',[seat(nom)],cs.map(seat),0),v=a[seat(nom)];if(Number.isInteger(v)&&cs.includes(id(v)))return id(v)}
      return svNominate(st,nom,order,R,hum.has(nom)?avoid(nom,cs):cs,puts,vote&&cs===cand)};
    s7Say(K,-1,`밤입니다. 꼴찌 ${nm(nom)}이 ${vote||al().length>=5?'후보 가운데':'방패 없는'} 한 사람을 지목합니다.`);
    let nk=[];of={};if(cand.length>1){K.ph='nom';K.r={n:seat(nom),c:cand.map(seat)};await plead(nom,cand);if(live(nom)){nk=asks(nom,cand,1);if(nk.length)await s7Wait(c,1800)}}// 심리전: 후보 사람은 한마디, 꼴찌가 사람이면 후보 봇이 먼저 말을 검
    let t=await choose(cand),iu=null;
    s7Put(c,'nom',{n:seat(nom),t:seat(t)},[[seat(nom),`${nm(t)}, 나와 주세요.`]]);await s7Wait(c,2500);
    // 투표 없는 밤의 숨은 방패: 지목당한 사람이 사람이면 가졌든 안 가졌든 묻는다(묻는 것만으로 주인이 드러나지 않게 — 안 가진 기기는 잠깐 뒤 알아서 '아니요')
    if(!vote&&st.idol){let u;if(live(t)){K.ph='idol';K.r={t:[seat(t)]};const a=await s7Ask(c,'idol',[seat(t)],[],1);u=!!a[seat(t)]}else u=svIdolBot(st,t,0);
      if(u&&svCanIdol(st,t,nom)){iu=t;svUseIdol(st,t);s7Put(c,'nom',{n:seat(nom),t:seat(t),iu:seat(t)},[[seat(t),'숨은 방패를 꺼내겠습니다.'],[-1,`${nm(t)}이 숨은 방패로 지목을 피합니다. ${nm(nom)}이 다시 지목합니다.`]]);await s7Wait(c,2500);
        t=await choose(al().length>=5?svTargets(st,nom):svCands(st,nom));s7Put(c,'nom',{n:seat(nom),t:seat(t)},[[seat(nom),`${nm(t)}, 나와 주세요.`]]);await s7Wait(c,2500)}}
    const br=paired(nom,t)?{br:1}:{};// 약속한 사이를 지목(배신) — 두 사람 기기에 「배신!」 도장·띠(쉽게 12-19)
    // 배신 뒤 2.5초 기다림: 다음 단계(게임 고르기·걸기)가 바로 지나가면 도장이 1초도 안 보였음(12-21 시험 516ms)
    if(br.br){const bt=svBot(t)&&pacts().some(r=>r.f===nom&&r.to===t);s7Put(c,'nom',{n:seat(nom),t:seat(t),...br},[[bt?seat(t):-1,bt?'약속했잖아요!':`${nm(nom)}이 약속을 깨고 ${nm(t)}을 지목했습니다.`]]);await s7Wait(c,2500)}
    picked(nom,[t]);svAskDone(st,nom,nk,[t]);
    const dl=[];for(const x of svDealDone(st,nom,t)){// 뒷거래 정산(2차, 지목이 끝난 뒤 꼭 한 번): 약속대로 됐을 때만 칩이 건너감
      if(x.kept&&x.n)dl.push(hum.has(x.f)?[-1,`약속대로 ${nm(x.f)}이 ${nm(nom)}에게 칩 ${x.n}개를 건넸습니다.`]:[seat(x.f),`약속대로 칩 ${x.n}개 드릴게요.`]);
      else if(!x.kept&&hum.has(x.f))dl.push([-1,`${nm(nom)}이 거래를 깨고 ${nm(x.f)}을 지목했습니다. 칩은 건너가지 않습니다.`])}
    if(dl.length){s7Put(c,'nom',{n:seat(nom),t:seat(t),...br},dl);await s7Wait(c,2500)}
    let pair=s7Pool(st,'cliff',2,R).slice(0,2);if(!pair.length)pair=s7Pool(st,'final',2,R).slice(0,1);
    let gid=pair[0]||null;
    if(pair.length>1){if(live(t)){K.ph='gp';K.r={t:seat(t),gp:pair};const a=await s7Ask(c,'gp',[seat(t)],[0,1],0);gid=pair[a[seat(t)]===1?1:0]}else gid=pair[Math.floor(R()*2)]}
    s7Use(st,'cliff',gid);
    if(gid)s7Say(K,-1,`${nm(t)}의 선택은 「${s7T(gid)}」입니다.`);
    s7Say(K,-1,`${nm(nom)}과 ${nm(t)}, 1:1 벼랑 끝 승부입니다.`);
    const bw=al().filter(p=>p.id!==nom&&p.id!==t&&live(p.id)&&p.chips>=SV_BET).map(p=>seat(p.id));let bets={};
    if(bw.length){K.ph='bet';K.r={n:seat(nom),t:seat(t),g:gid};bets=await s7Ask(c,'bet',bw,[seat(nom),seat(t)],0)}
    const pl=[nom,t];let w;
    if(gid&&pl.some(x=>K.S[seat(x)].u)){s7Put(c,'cliff',{n:seat(nom),t:seat(t),g:gid},[]);await s7Wait(c,1500);w=(await s7Px(c,gid,pl)).o[0]}
    else{s7Put(c,'cliff',{n:seat(nom),t:seat(t),g:gid},[[-1,'라운지에서 승부를 지켜봅니다.']]);await s7Wait(c,2500);w=gid?s7Sim(gid,pl,R).o[0]:R()<.5?nom:t}
    const lo=w===nom?t:nom,bt={};
    for(const[i,v]of Object.entries(bets)){if(!Number.isInteger(v))continue;const hit=id(v)===w;svP(st,id(+i)).chips+=hit?SV_BET:-SV_BET;bt[i]=hit?1:0}
    svOut(st,lo);const hl=here(lo);let gh=null;
    if(!hl){gh=svGhostBot(st,lo,w,votes,R);svGhostSet(st,lo,gh)}
    s7Put(c,'night',{n:seat(nom),t:seat(t),g:gid,w:seat(w),lo:seat(lo),gh:gh&&st.ghost[lo]===gh?seat(gh):-1,iu:iu?seat(iu):-1,bt,ch:svP(st,lo).chips,pot:svPot(st),al:al().length},
      [[-1,`벼랑 끝 ${gid?`「${s7T(gid)}」`:'동전 던지기'} — ${nm(w)} 승리. ${nm(lo)}이 떠납니다.`],...(gh&&st.ghost[lo]===gh?[[seat(lo),`빈 의자 표는 ${nm(gh)}에게 남기겠습니다.`]]:[])]);
    await s7Wait(c,7000);
    if(hl){const a=await s7Ask(c,'gh',[seat(lo)],al().map(p=>seat(p.id)),0),v=a[seat(lo)];
      gh=Number.isInteger(v)&&K.ids[v]&&svP(st,K.ids[v]).alive?K.ids[v]:svGhostBot(st,lo,w,votes,R);svGhostSet(st,lo,gh);
      s7Put(c,'gh',{lo:seat(lo),gh:st.ghost[lo]===gh?seat(gh):-1},[[-1,`${nm(lo)}의 빈 의자 표는 ${nm(gh)}에게 남았습니다.`]]);await s7Wait(c,2500);
      // 재도전 방: 사람마다 한 번. 퍼즐은 그 사람 기기에서 혼자 풀고 '풀었나'만 보냄(shortcut: 푼 걸 방장이 다시 확인하진 않음 — 퍼즐 겨루기와 같은 믿음)
      if(!K.rt.has(lo)&&here(lo)){const pz=s7Pool(st,'puzzle',1,R)[0];
        if(pz){const a2=await s7Ask(c,'rt',[seat(lo)],[],0);
          if(a2[seat(lo)]===true){K.rt.add(lo);s7Use(st,'puzzle',pz);K.ph='rr';K.r={lo:seat(lo),pz};s7Say(K,-1,`${nm(lo)}이 재도전 방에 들어갑니다. 「${s7T(pz)}」를 풀면 다음 날 아침 돌아옵니다.`);
            const b=await s7Ask(c,'rr',[seat(lo)],[],0,((GAMES[pz].limit||120)*PACE+60)*1000),ok=b[seat(lo)]===true;if(ok)K.back.push(lo);
            s7Put(c,'rr',{lo:seat(lo),pz,ok},[[-1,ok?`${nm(lo)}이 재도전에 성공했습니다. 다음 날 아침 의자가 돌아옵니다.`:`${nm(lo)}의 재도전은 실패했습니다.`]]);await s7Wait(c,3000)}}}}
    st.day++;
    // 재도전 성공: 다음 날 아침 의자가 돌아옴(혼자 하기 comeback과 같음 — 남긴 빈 의자 표는 거둬들임)
    for(const x of K.back.splice(0)){const q=svP(st,x);q.alive=true;q.out=0;st.outs=st.outs.filter(y=>y!==x);delete st.ghost[x];s7Say(K,seat(x),'다시 돌아왔습니다.')}
  }
  // 결승: 배심원 표(떠난 사람 — 사람은 몰래 고름, 빈 의자 표를 남긴 상대에겐 못 줌) → 표를 더 받은 사람이 첫 판 보드(공개) → 먼저 2승(비긴 판은 안 셈, 최대 5판, 사람이 끼면 온라인 판). 그래도 같으면 배심원이 고른 쪽
  const[a,b]=al().map(p=>p.id),j=svJury(st,a,b,R),A=seat(a),B=seat(b);
  s7Say(K,-1,`결승입니다. ${nm(a)} 대 ${nm(b)}. 먼저 배심원 ${st.ps.length-2}명의 표를 받습니다.`);
  K.ph='final';K.r={a:A,b:B};
  const jw=Object.keys(j.by).filter(x=>here(x)&&st.ghost[x]!==a&&st.ghost[x]!==b).map(seat),aj=await s7Ask(c,'jy',jw,[A,B],1);
  for(const[i,v]of Object.entries(aj)){const x=id(+i),t=id(v);if(t!==j.by[x]&&(t===a||t===b)){j.v[j.by[x]]--;j.v[t]++;j.by[x]=t}}
  {const ca=svP(st,a).chips,cb=svP(st,b).chips;j.fav=j.v[a]!==j.v[b]?(j.v[a]>j.v[b]?a:b):ca!==cb?(ca>cb?a:b):R()<.5?a:b}// svJury와 같은 기준(사람 표로 바뀐 뒤 다시 — 표·칩 모두 같으면 추첨, 12-23 감사 12번)
  const by=Object.fromEntries(Object.entries(j.by).map(([x,t])=>[seat(x),seat(t)])),F={a:A,b:B,jv:{a:j.v[a],b:j.v[b]},by,fav:seat(j.fav),g:[],w:[],sc:[0,0]};
  s7Put(c,'final',{...F,jy:1},[[-1,`배심원 표 ${j.v[a]} 대 ${j.v[b]}. ${nm(j.fav)}이 첫 판 보드를 고르고, 끝까지 비기면 우승합니다.`]]);await s7Wait(c,6000);
  let fs=shuffle(svSet('final').filter(g=>s7Ok(g,2)),R);if(!fs.length)fs=shuffle(svSet('cliff').filter(g=>s7Ok(g,2)),R);
  const opts=fs.slice(0,3);
  if(opts.length>1){let first=opts[Math.floor(R()*opts.length)];
    if(live(j.fav)){K.ph='final';K.r={...F,fb:opts};const v=(await s7Ask(c,'fb',[seat(j.fav)],opts.map((x,i)=>i),0))[seat(j.fav)];if(Number.isInteger(v)&&opts[v])first=opts[v]}
    fs=[first,...fs.filter(x=>x!==first)];s7Say(K,-1,`첫 판은 「${s7T(first)}」입니다.`)}
  let wa=0,wb=0;
  for(let k=0;k<5&&wa<2&&wb<2;k++){const g=fs.length?fs[k%fs.length]:null;let w=null;
    if(g&&[a,b].some(x=>K.S[seat(x)].u)){s7Put(c,'final',{...F,ng:g},[[-1,`결승 ${k+1}판 「${s7T(g)}」`]]);await s7Wait(c,2500);const r=await s7Px(c,g,[a,b]);w=r.draw?null:r.o[0]}
    else{const r=g?s7Sim(g,[a,b],R):{o:shuffle([a,b],R),draw:false};w=r.draw?null:r.o[0]}
    if(w===a)wa++;else if(w===b)wb++;F.g.push(g);F.w.push(w?seat(w):-1);F.sc=[wa,wb];
    s7Put(c,'final',{...F},[[-1,`${k+1}판 ${w?nm(w)+' 승리':'비김'} — ${nm(a)} ${wa} : ${wb} ${nm(b)}`]]);await s7Wait(c,4000)}
  const ch=wa!==wb?(wa>wb?a:b):j.fav,lo=ch===a?b:a;
  s7Put(c,'final',{...F,ch:seat(ch)},[...(wa===wb?[[-1,`승부가 나지 않아 배심원 표를 더 받은 ${nm(j.fav)}이 우승합니다.`]]:[]),[-1,`${nm(ch)}이 마지막 의자에 앉았습니다.`]]);
  await s7Wait(c,6000);
  svOut(st,lo);K.rk=[seat(ch),...st.outs.slice().reverse().map(seat)];K.ph='end';s7Send(c);
}
// 일곱 밤 안의 메인 게임 판이 끝남: 방장은 순위를 흐름으로 넘기고, 친구는 방장이 결과를 알릴 때까지 판 화면 그대로
function s7PxEnd(R,res){if(C?.px!==R)return;R.fin=1;lsSet(R.mk,null);const K=C.S7;if(K&&K.pxEnd){const f=K.pxEnd;K.pxEnd=null;f(res||{})}}

// ── 모두: g를 받아 그리기 ──
const s7Me=Y=>Y.S.findIndex(s=>s.u===U);
// 숨은 방패가 내 손에: 방장은 상태로, 친구는 내 열쇠로 푼 값
function s7Mine(Y){if(!Y.id)return false;if(C.host)return!!C.S7&&C.S7.st.idol===C.S7.ids[0];const me=s7Me(Y),c=Y.ih&&Y.ih.v[me];return!!c&&!!C.s7k&&pxOpen(C.s7k,'svi'+Y.ih.d,c)===1}
// 친구 답 보내기: 몰래 묻는 건 k(본인·방장만 읽음, 열쇠도 같이), 나머지는 p
function s7Out(i,v,sec){if(sec){const m=JSON.stringify(['sv',i,v,C.s7k]);if(FAKE)fw(1),F.k[U]={r:0,k:0,m};else sub('k').set({r:0,k:0,m,t:SV()}).catch(warn)}else my({m:JSON.stringify(['sv',i,v])})}
function s7Apply(Y){
  C.Y=Y;C.sv7=true;const me=s7Me(Y);
  if(!C.host&&me>=0&&!C.s7k){const kk='ls_s7k_'+C.code;C.s7k=lsGet(kk);if(!pxKyOk(C.s7k)){C.s7k=pxKey();lsSet(kk,C.s7k)}s7Out(0,null,1)}// 판 시작: 내 열쇠를 k로 한 번(숨은 방패 알림을 풀 때 씀)
  // 내가 놓친 꼭 고르는 질문 수(방장 s7Miss와 같은 셈) — 2번이면 방장이 없는 사람으로 보니 화면을 누를 때 알림(아래 pointerdown)
  if(!C.host&&me>=0){const q0=C.s7q;if(q0&&q0.i!==(Y.q&&Y.q.i)&&!S7OPT.includes(q0.k)&&q0.w.includes(me))C.s7m=C.s7a===q0.i?0:(C.s7m|0)+1;C.s7q=Y.q}
  if(C.s7rr){if(Y.q&&Y.q.i===C.s7rr)return;C.s7rr=0;stopGame()}// 재도전 퍼즐 푸는 중: 마감 전엔 판 화면 그대로
  // 새로 고침으로 돌아왔는데 그 판 앞 기록이 잘렸으면(L0>0) 따라잡을 수 없으니 방에서 나가지 말고 그 판만 구경(내 자리는 방장 쪽에서 30초 뒤 봇)
  const inPx=!!Y.px&&Y.px.P.some(s=>s.u===U)&&(C.host||!Y.px.L0||!!C.px&&C.px.sd===Y.px.sd);
  if(Y.px&&(inPx||C.host)){pxApply(Y.px);if(inPx)return}// 메인 게임·벼랑 끝(내 자리 있음). 방장은 안 껴도 심판으로 돌림(화면은 아래 일곱 밤)
  else if(C.px){C.px=null;stopGame()}
  if(Y.ph==='end')return s7End(Y);
  if($('#ol7').hidden){show('ol7');if(!C.s7n)$('#o7t').innerHTML='';hideCard();noIntro()}
  const k=Y.q?'q'+Y.q.i:Y.ph+Y.d+':'+(Y.ln.length?Y.ln[Y.ln.length-1][0]:0);
  if(Y.q&&Y.q.k==='rr'&&Y.q.w.includes(me)&&C.s7a!==Y.q.i&&GAMES[Y.r.pz]){s7Draw(Y);s7Spin(Y);return s7Retry(Y)}
  if(Y.q&&Y.q.w.includes(me)&&C.s7a!==Y.q.i){if(C.s7d!==k||$('#dlg').hidden){C.s7d=k;s7AskDlg(Y,me)}}
  else if(C.s7d!==k){C.s7d=k;s7ResDlg(Y)}
  s7Draw(Y);s7Spin(Y);// 창을 먼저 정하고 그림: 도장 「쾅」은 창에 안 가렸을 때 처음 한 번(s7Draw)
}
const S7ST=[['am','아침','금고'],['day','낮','메인 게임'],['pm','저녁','투표'],['night','밤','지목'],['cliff','벼랑 끝','1:1']],S7CUR={am:0,split:0,day:1,pm:2,vote:2,idol:2,nom:3,gp:3,bet:4,cliff:4,night:4,gh:4,rr:4};
function s7Draw(Y){
  const n=Y.ps.filter(p=>p[1]).length,fin=Y.ph==='final',me=s7Me(Y),cur=S7CUR[Y.ph]??4;
  $('#o7p').textContent=fin?'결승':`DAY ${Y.d} · ${n}명`;
  $('#o7pot').textContent=Y.ps.reduce((a,p)=>a+(p[1]?0:p[0]),0);// svPot과 같음
  const mine=s7Mine(Y);$('#o7n').textContent=!fin&&Y.id?(mine?'숨은 방패 · 내 손에':'숨은 방패 · 누군가의 손에'):'';
  const tl=$('#o7tl');tl.classList.toggle('fin',fin);
  tl.innerHTML=fin?'<div class="sv-st on"><small>FINAL</small>결승 · 세 판 중 두 판</div>':S7ST.map(([k,a,b],i)=>`<div class="sv-st${i===cur?' on':i<cur?' done':''}"><small>${b}</small>${a}</div>`).join('');
  const hot=Y.ph==='idol'&&Array.isArray(Y.r.c)?Y.r.c:['nom','gp','bet','cliff','night'].includes(Y.ph)&&Number.isInteger(Y.r.t)?[Y.r.n,Y.r.t]:[],tr=Y.tr[me]||'';
  const PL=Y.S.map((s,i)=>s7Pl(Y.S,i));
  for(const[k,s,t]of Y.ln)if(k>(C.s7n||0)){C.s7n=k;sayTo($('#o7t'),PL,s>=0?'s'+s:null,t);
    if(s>=0&&s!==me&&['pm','vote','nom'].includes(Y.ph)){C.s7bb={i:s,t:s7Bub(t),u:Date.now()+1600};clearTimeout(C.s7bt);C.s7bt=setTimeout(()=>{if(C&&C.Y&&!$('#ol7').hidden)s7Draw(C.Y)},1700)}}// 말풍선(쉽게 12-19): 그 칸 아래 1.6초
  // 쉽게(12-19): 판 위 띠(🔥 소문·배신·약속 지킴), 칸 얼굴(😊😐😠 — 하트 대신)·🤝/🔥 표·도장·말풍선, 칸 눌러 한마디(tk)
  if(Y.d===1&&Y.ph==='am')C.s7sn=new Set();
  const ps=s7Psy(Y,me),sn=C.s7sn,cv=!$('#dlg').hidden,nk=i=>Y.d+ps.vk+i+ps.stamp[i].t,bb=C.s7bb&&Date.now()<C.s7bb.u?C.s7bb:null,tq=s7TkOn(Y,me),dn=tq&&Y.r.dn&&Array.isArray(Y.r.dn[me])?Y.r.dn[me]:[],sel=tq&&C.s7t&&C.s7t.i===Y.q.i?C.s7t.b:null,bn=ps.band,bd=$('#o7b');
  bd.hidden=!bn;if(bn){bd.className='sv-band'+(bn.c?' '+bn.c:'');bd.innerHTML=`<span>${bn.t}</span>${bn.s?`<small>${esc(bn.s)}</small>`:''}${bn.r?`<small>${esc(bn.r)}</small>`:''}`}
  $('#o7g').innerHTML=Y.S.map((s,i)=>{const p=Y.ps[i],P=s7Pl(Y.S,i),v=p[1]&&i!==me?+tr[i]:NaN,sp=ps.stamp[i],can=tq&&!!p[1]&&i!==me&&!dn.includes(i),sh=p[1]&&p[3]||i===me&&mine,
      bg=i!==me&&p[1]&&!sp?(s7Ally(Y,me,i)?'🤝':ps.rum===i?'🔥':''):'';
    return`<div class="sv-p${p[1]?'':' out'}${i===me?' me frame':''}${hot.includes(i)?' hot':''}${can?' sv-can':''}${tq&&dn.includes(i)?' sv-done':''}${sel===i?' sv-sel':''}"${can?` data-sq="t${i}" role="button" tabindex="0" aria-label="${esc(P.name)}에게 말 걸기"`:''}>${mono(P)}<b>${esc(P.name)}</b><span class="sv-pc">${p[1]?p[0]+'칩':'OUT · '+p[2]+'일'}${v>=0?`<i class="sv-fc" role="img" aria-label="${svFaceT(v)}" title="나를 대하는 마음 · ${svFaceT(v)}">${svFace(v)}</i>`:''}</span>${p[1]&&p[3]?'<i class="sv-sh" title="방패">🛡</i>':i===me&&mine?'<i class="sv-sh sv-hid" title="숨은 방패">🛡</i>':''}`+
      (bg?`<i class="sv-bd${sh?' sh':''}" title="${bg==='🤝'?'오늘 같은 편':'소문'}">${bg}</i>`:'')+(sp?`<em class="sv-stamp ${sp.c}${sn&&!cv&&!sn.has(nk(i))?' sv-new':''}">${esc(sp.t)}</em>`:'')+(bb&&bb.i===i?`<span class="sv-bub">${esc(bb.t)}</span>`:'')+'</div>'}).join('');
  if(!sn||!cv)C.s7sn=new Set([...(sn||[]),...Object.keys(ps.stamp).map(nk)]);// 「쾅」(sv-new)은 창에 안 가린 첫 그림 한 번만. 새로 고침 뒤 첫 그림(sn 없음)은 이미 있는 도장을 본 것으로
  s7Panel(Y,me);s7Snd(Y,ps);
}
const s7Bub=t=>{const s=t.replace(/^[^,]{1,16}님, /,'');return s.length>14?s.slice(0,13)+'…':s};// 말풍선은 짧게(부르는 이름 빼고 14자 — 320px에서 안 넘치게)
// 쉽게(12-19) 내 기기 몫(혼자 하기 evening·verdict와 같은 규칙): 🔥 소문(내 열쇠로 풂 — 방장은 K.rm), 개표 뒤 내 약속 도장·띠(그날 C.s7v에 남겨 숨은 방패 단계까지), 밤 지목 배신
function s7Rum(Y,me){let v=null,q=null;const ok=i=>Number.isInteger(i)&&i>=0&&i<OL_MAX&&!!Y.S[i];
  if(C.host){const m=C.S7&&C.S7.rm;if(m&&m.d===Y.d&&Array.isArray(m.S[me])){v=m.S[me];q=v[2]}}
  else if(C.s7k){if(Y.rm[me])v=pxOpen(C.s7k,'svr'+Y.d,Y.rm[me]);if(Y.rq[me])q=pxOpen(C.s7k,'svq'+Y.d,Y.rq[me])}
  return Array.isArray(v)&&ok(v[0])&&ok(v[1])&&!!Y.S[v[0]].b?{id:v[0],sh:v[1],res:[0,1,2].includes(q)?q:null}:null}
function s7Psy(Y,me){const o={band:null,stamp:{},rum:null,rf:0,vk:''},ok=i=>Number.isInteger(i)&&i>=0&&i<OL_MAX&&!!Y.S[i],N=i=>s7Nm(Y.S,i),B=(i,a,b)=>`<b>${esc(N(i))}</b>${esc(jo(N(i),a,b).slice(N(i).length))}`;
  if(me<0||Y.ph==='final'||Y.ph==='end')return o;
  const vk='ls_s7v_'+C.code,vs=o=>{const j=JSON.stringify(o);if(j!==JSON.stringify(C.s7v)){C.s7v=o;lsSet(vk,j)}};if(!C.s7v){try{const o=JSON.parse(lsGet(vk));if(s7VOk(o))C.s7v=o}catch(e){}}
  if(Y.ph==='vote'&&Array.isArray(Y.r.pv))vs({d:Y.d,k:'v',pv:Y.r.pv});
  else if(Y.ph==='nom'&&Y.r.br&&ok(Y.r.n)&&ok(Y.r.t))vs({d:Y.d,k:'n',n:Y.r.n,t:Y.r.t});
  const v=C.s7v&&C.s7v.d===Y.d?C.s7v:null,rm=['pm','vote','idol'].includes(Y.ph)?s7Rum(Y,me):null;o.vk=v?v.k:'';
  if(v&&v.k==='n'&&['nom','gp','bet'].includes(Y.ph)&&(me===v.n||me===v.t)){o.stamp[v.n]={c:'bad',t:'배신!'};
    o.band=me===v.n?{c:'bad',t:'💥 배신! 당신이 약속을 깼어요',s:'다들 나를 덜 좋아해요 😠'}:{c:'bad',t:`💥 배신! ${B(v.n,'이','가')} 약속을 깼어요`,s:'약속하고도 당신을 지목했어요'};return o}
  if(Y.ph==='idol'||Y.ph==='vote'&&Y.r.cn){// 개표 뒤
    let bad=null,mb=null,good=null;
    if(v&&v.k==='v')for(const r of v.pv){if(!Array.isArray(r))continue;const[h,b,k,hk,bk]=r;if(h!==me&&b!==me||!ok(h)||!ok(b))continue;
      const ot=h===me?b:h,mk=h===me?hk:bk,tk=h===me?bk:hk;
      if(!tk){o.stamp[ot]={c:'bad',t:'배신!'};bad=bad||[ot,k]}else if(mk){o.stamp[ot]={c:'good',t:k?'같이 찍음 ✓':'약속 지킴 ✓'};good=good||[ot,k]}
      if(!mk){o.stamp[me]={c:'bad',t:'배신!'};mb=mb||[ot,k]}}
    o.band=bad?{c:'bad',t:`💥 배신! ${B(bad[0],'이','가')} 약속을 깼어요`,s:bad[1]?'같이 찍기로 하고 안 찍었어요':'약속하고도 당신을 찍었어요'}
      :mb?{c:'bad',t:'💥 배신! 당신이 약속을 깼어요',s:mb[1]?`${jo(N(mb[0]),'이','가')} 나를 덜 좋아해요 😠`:'다들 나를 덜 좋아해요 😠'}
      :good?{c:'good',t:`🤝 ${good[1]?'같이 찍었어요!':'약속 지킴!'} ${B(good[0],'이','가')} 지켰어요`,s:Y.S[good[0]].b?`${jo(N(good[0]),'이','가')} 나를 더 좋아해요 😊`:''}:null;
    const rl=rm&&rm.res!=null?rm.res===1?'🔥 소문이 맞았어요.':rm.res===2?`🔥 말이 통했어요! ${jo(N(rm.id),'이','가')} 마음을 바꿨어요.`:'🔥 소문이 틀렸어요.':'';
    if(o.band)o.band.r=rl;else if(rl)o.band={c:rm.res?'fire':'',t:esc(rl)};return o}
  if(rm){o.rum=rm.id;o.rf=1;o.band={c:'fire',t:`🔥 ${B(rm.id,'이','가')} ${rm.sh===me?'당신을':B(rm.sh,'을','를')} 찍을 것 같대요`,s:s7TkOn(Y,me)?'사람 칸을 누르면 바로 말을 걸 수 있어요':'소문이라 틀릴 수도 있어요'}}
  return o}
// 효과음(디자인 부서 sound.js 이름 — 아직 없으면 조용히 넘어감): 🔥 소문 띠 'rumor', 「배신!」 'betray', 「약속 지킴 ✓·같이 찍음 ✓」 'keep'. 같은 일은 한 번만
function s7Snd(Y,ps){const S=C.s7sd||(C.s7sd=new Set()),p=(k,n)=>{if(S.has(k))return;S.add(k);try{window.SND?.play(n)}catch(e){}};if(Y.d===1&&Y.ph==='am')S.clear();
  const v=Object.values(ps.stamp);if(v.some(x=>x.c==='bad'))p(Y.d+'b'+ps.vk,'betray');else if(v.length)p(Y.d+'k'+ps.vk,'keep');else if(ps.rf)p(Y.d+'r','rumor')}
const S7CD={pl:'안 고르면 그냥 넘어가요',pa:'안 고르면 거절이에요',ti:'안 고르면 돌림판에 맡겨요',db:'안 고르면 믿어요',of:'안 고르면 거절이에요'};
// 돌림판(디자인 부서 wheel.js의 WHEEL.spin): 방장이 정한 사람(r.wh.p)에 멈춤. 같은 돌림판은 한 번만(r.wh.n), wheel.js가 없으면 그냥 넘어감
function s7Spin(Y){const w=Y.r&&Y.r.wh,ok=i=>Number.isInteger(i)&&i>=0&&i<OL_MAX&&!!Y.S[i];if(!w||w.n===C.s7w||!Array.isArray(w.i))return;C.s7w=w.n;
  const ids=w.i.filter(ok),W=window.WHEEL;if(!ids.includes(w.p)||!W||typeof W.spin!=='function')return;
  try{Promise.resolve(W.spin({title:'누가 후보에 오를까요?',names:ids.map(i=>{const P=s7Pl(Y.S,i);return{id:P.id,name:P.name,c:P.c}}),pick:'s'+w.p,note:'돌림판이 멈춘 사람이 후보에 올라요'})).catch(e=>console.error('돌림판',e))}catch(e){console.error('돌림판',e)}}
// 남은 시간·누가 고르는 중(0.25초마다)
function s7Tick(){const Y=C.Y;if(!Y||$('#ol7').hidden&&$('#dlg').hidden)return;const q=Y.q,left=q?Math.max(0,Math.ceil((q.dl-now())/1000)):0;
  for(const cd of document.querySelectorAll('#box .o7cd,#o7s .o7cd'))if(q)cd.textContent=`남은 시간 ${left}초 · ${S7CD[q.k]||'안 고르면 봇처럼 정해져요'}`;
  const me=s7Me(Y),h=$('#o7h');
  h.textContent=s7TkOn(Y,me)?`사람 칸을 눌러 한마디 해요 · ${3-(Y.r.tk|0)}번 남음 · ${left}초`:q&&!(q.w.includes(me)&&C.s7a!==q.i)?`${q.w.filter(i=>i!==me).map(i=>s7Nm(Y.S,i)).join(', ')||'다른 사람'} 고르는 중 · ${left}초`:Y.px?`관전 중 · ${Y.px.P.map(s=>s.u?s.nm:s7Bot(s).name||'').join(' vs ').slice(0,60)} · 「${s7T(Y.px.pg)}」 — 결과를 기다려요`:'';
  // 숨은 방패 질문인데 나는 안 가짐: 잠깐 뒤 알아서 '아니요'(바로 답하면 누가 가졌는지 시간으로 드러남)
  if(q&&q.k==='idol'&&q.w.includes(me)&&C.s7a!==q.i&&!s7Mine(Y)){if(!C.s7x)C.s7x=now()+1500+Math.random()*2500;else if(now()>=C.s7x){C.s7x=0;s7Ans(Y,false)}}
}
const s7Pc=(Y,a,b)=>Y.pc.some(([x,y])=>x===a&&y===b||x===b&&y===a),s7Sub=(Y,me,i)=>{const v=+(Y.tr[me]||'')[i],px=Y.pu.find(x=>x[0]===me&&x[2]===i);return[`칩 ${Y.ps[i][0]}개`,v>=0?svFace(v)+' '+svFaceT(v):'',s7Pc(Y,me,i)?'🤝 약속':'',px?`👉 ${jo(s7Nm(Y.S,px[1]),'과','와')} 같이 찍기로`:'',S7CM[Y.cm[i]+1]||'',Y.ph==='nom'&&Y.r.of&&Number.isInteger(Y.r.of[i])?`🪙 ${Y.r.of[i]}개 준대요`:''].filter(Boolean).join(' · ')},
  S7CM=['🤥 거짓 선언','📢 방패 있대요','🛡 숨은 방패 있음'];// 오늘 숨은 방패 선언 결과(g cm: −1·0·1)
const s7B=(v,t,sub,g)=>`<button class="btn${g?' ghost':''}" type="button" data-sq="${v}">${esc(t)}${sub?`<small class="sv-sub">${esc(sub)}</small>`:''}</button>`;
function s7AskDlg(Y,me){
  const q=Y.q,p=Y.ps[me],n=Y.ps.filter(x=>x[1]).length,cd='<p class="mu o7cd" style="font-size:12.5px"></p>';
  if(S7PQ(Y))return closeDlg();// 판 위 패널로(s7Panel — 쉽게 12-19)
  if(q.k==='jp')openDlg(`<div class="kick">MORNING</div><h3>공동 금고에 넣을까요?</h3><p class="mu">넣은 사람이 <b>${svNeed(n)}명 이상</b>이면 성공: 넣은 사람은 칩 ${SV_JPR}개를 돌려받고(+${SV_JPR-SV_JP}), <b>모두</b>가 보너스를 똑같이 받습니다. 모자라면 넣은 칩 ${SV_JP}개는 사라집니다.${n>=4?'<br>성공하면 넣은 사람 가운데 한 명이 <b>숨은 방패</b>를 몰래 받습니다.':''}<br>지금 칩 ${p[0]}개.</p>${cd}`+s7B(1,`넣는다 (칩 ${SV_JP}개)`)+s7B(0,'안 넣는다','',1));
  else if(q.k==='buy'){const pr=Y.r.pr&&Y.r.pr[me];openDlg(`<div class="kick">EVENING · SHIELD</div><h3>방패를 살까요?</h3><p class="mu">칩 ${pr}개를 내면 오늘 밤 표도 지목도 받지 않습니다. 지금 칩 ${p[0]}개.<br>방패 값은 살 때마다 칩 3개씩 오르고, 이틀 연속으로는 살 수 없습니다.</p>${cd}`+s7B(1,`산다 (칩 ${pr}개)`)+s7B(0,'안 산다','',1))}
  else if(q.k==='vote'){const o=q.o.filter(i=>i!==me&&Y.S[i]);openDlg(`<div class="kick">EVENING · VOTE</div><h3>누구의 의자가 위태로울까요?</h3><p class="mu">한 사람에게 몰래 한 표를 줍니다. 빈 의자 표까지 더해 <b>1·2위</b>가 오늘 밤 후보가 됩니다. 방패가 있는 사람과 꼴찌는 표를 받지 않습니다.</p>${cd}<div class="sv-opts">${o.map(i=>s7B(i,s7Nm(Y.S,i),s7Sub(Y,me,i))).join('')}</div>`)}
  else if(q.k==='nom')openDlg(`<div class="kick">NIGHT · NOMINATE</div><h3>누구와 붙을까요?</h3><p class="mu">이긴 사람은 남고 진 사람의 의자가 치워집니다. 지목당한 사람이 벼랑 끝 게임을 고릅니다.</p>${cd}<div class="sv-opts">${q.o.filter(i=>Y.S[i]).map(i=>s7B(i,s7Nm(Y.S,i),s7Sub(Y,me,i))).join('')}</div>`);
  else if(q.k==='pl'){const d=q.o[0],x=s7PushTo(Y,me,d,q.o.slice(1)),ch=p[0],k=Math.min(3,ch,1+Math.floor(ch/4));// 밤 한마디 창 1개(쉽게 12-19). k = svDealN과 같음(방장이 다시 정함)
    openDlg(`<div class="kick">NIGHT · TALK</div><h3>${esc(s7Nm(Y.S,d))}에게 한마디 할까요?</h3><p class="mu">${esc(jo(s7Nm(Y.S,d),'이','가'))} 후보 중에서 골라요. 말 하나를 할 수 있어요.</p>${cd}`+s7B('k2','🙏 저 좀 봐주세요')+(x!=null?s7B('p'+x,`👉 ${s7Nm(Y.S,x)} 쪽을 골라요`):'')+(Y.ph==='nom'&&k>0?s7B('c'+k,`🪙 칩 ${k}개 드릴게요. 저 말고요`,'나를 안 고르면 그때 칩이 건너가요'):'')+s7B('n','말 안 하기','',1),'sv-one')}
  else if(q.k==='db'){const f=s7Nm(Y.S,q.o[0]);openDlg(`<div class="kick">EVENING · BLUFF</div><h3>${esc(jo(f,'이','가'))} “숨은 방패 있어요”래요</h3><p class="mu">거짓말 같으면 의심해요. 바로 확인해서 거짓이면 ${esc(jo(f,'이','가'))}, 진짜면 내가 칩 ${SV_DOUBT}개를 내요. 의심은 한 사람만 할 수 있어요.</p>${cd}`+s7B(1,'🤨 거짓말 같아요')+s7B(0,'믿을게요','',1))}
  else if(q.k==='of'){const o=Y.r.op&&Y.r.op[me],ok=i=>Number.isInteger(i)&&i>=0&&i<OL_MAX&&!!Y.S[i];if(!Array.isArray(o)||!ok(o[0]))return closeDlg();// 봇이 먼저 제안(쉽게 12-19): 아래에서 올라오는 창
    const b=s7Nm(Y.S,o[0]),x=o[1]===1&&ok(o[2])?s7Nm(Y.S,o[2]):null,l=x?`오늘 ${x} 같이 찍어요.`:'오늘 밤 우리 서로 찍지 말아요.';
    openDlg(`<div class="kick">PROPOSAL</div><h3>${x?'👉':'🤝'} ${esc(jo(b,'이','가'))} ${x?'같이 하재요':'손을 내밀어요'}</h3><p class="mu">「${esc(l)}」<br>${x?`받으면 나도 ${esc(jo(x,'을','를'))} 찍기로 해요. ${esc(b)} 칸에 🤝가 붙어요.`:`받으면 ${esc(b)} 칸에 🤝가 붙어요. ${esc(jo(b,'이','가'))} 약속을 깨면 개표 때 크게 알려 드려요.`}</p>${cd}`+s7B(1,'🤝 좋아요')+s7B(0,'거절','',1),'sv-sheet')}
  else if(q.k==='ti'){const t=Y.r.ti||{};openDlg(`<div class="kick">EVENING · TIE</div><h3>동점이에요. 오늘 1등인 당신이 정해요</h3><p class="mu">표가 같은 사람 가운데 <b>${Math.max(1,(t.n|0)-(t.k|0))}명</b>을 후보에 올려요. 고른 사람은 나를 덜 믿게 돼요.</p>${cd}<div class="sv-opts">${q.o.filter(i=>Y.S[i]).map(i=>s7B(i,s7Nm(Y.S,i),s7Sub(Y,me,i))).join('')}</div>`+s7B('x','돌림판에 맡기기','',1))}
  else if(q.k==='gp'){const gp=Array.isArray(Y.r.gp)?Y.r.gp:[];openDlg(`<div class="kick">NIGHT · GAME PICK</div><h3>어떤 게임으로 붙을까요?</h3><p class="mu">지목당한 사람이 벼랑 끝 게임 두 개 중 하나를 고릅니다.</p>${cd}`+gp.slice(0,2).map((g,i)=>s7B(i,s7T(g),PXT[g]?PXT[g][1]:'')).join(''))}
  else if(q.k==='bet'){const[a,b]=q.o;openDlg(`<div class="kick">LOUNGE · BET</div><h3>누가 이길까요?</h3><p class="mu">라운지에서 칩 ${SV_BET}개를 걸 수 있습니다. 맞히면 칩 ${SV_BET}개를 더 받고, 틀리면 건 칩을 잃습니다.${Y.r.g?`<br>게임 「${esc(s7T(Y.r.g))}」`:''}</p>${cd}`+s7B(a,s7Nm(Y.S,a),'지목한 사람')+s7B(b,s7Nm(Y.S,b),'지목당한 사람')+s7B('x','걸지 않기','',1))}
  else if(q.k==='gh')openDlg(`<div class="kick">EMPTY CHAIR</div><h3>빈 의자 표를 남기십시오</h3><p class="mu">고른 사람은 앞으로 매일 저녁 투표에서 1표를 더 받습니다(한 사람에게 빈 의자 표는 2장까지).</p>${cd}<div class="sv-opts">${q.o.filter(i=>Y.S[i]).map(i=>s7B(i,s7Nm(Y.S,i),`칩 ${Y.ps[i][0]}개`)).join('')}</div>`);
  else if(q.k==='sp')openDlg(`<div class="kick">SPLIT · VOTE</div><h3>의자를 나눠 앉을까요?</h3><p class="mu">셋 다 찬성하면 여기서 공동 우승입니다(상금은 셋이 나눔). 한 명이라도 반대하면 서바이벌은 계속됩니다. 누가 반대했는지는 드러나지 않습니다.</p>${cd}`+s7B(1,'나눠 앉는다')+s7B(0,'끝까지 간다','',1));
  else if(q.k==='jy'){const[a,b]=q.o;openDlg(`<div class="kick">FINAL · JURY</div><h3>배심원 표를 주십시오</h3><p class="mu">결승의 두 사람 중 한 명에게 몰래 한 표를 줍니다. 표를 더 받은 사람이 첫 판 보드를 고르고, 끝까지 비기면 우승합니다.</p>${cd}`+s7B(a,s7Nm(Y.S,a),`칩 ${Y.ps[a][0]}개`)+s7B(b,s7Nm(Y.S,b),`칩 ${Y.ps[b][0]}개`))}
  else if(q.k==='fb'){const fb=Array.isArray(Y.r.fb)?Y.r.fb:[];openDlg(`<div class="kick">FINAL · BOARD</div><h3>첫 판 보드를 고르십시오</h3><p class="mu">배심원 표를 더 받은 당신이 고릅니다. 다음 판부터는 남은 보드가 차례로 나옵니다.</p>${cd}`+fb.slice(0,3).map((g,i)=>s7B(i,s7T(g),PXT[g]?PXT[g][1]:'')).join(''))}
  else if(q.k==='rt')openDlg(`<div class="kick">RETRY ROOM</div><h3>재도전 방</h3><p class="mu">제한 시간 안에 퍼즐을 풀면 다음 날 아침 다시 돌아옵니다. 일곱 밤에서 단 한 번뿐입니다.</p>${cd}`+s7B(1,'도전하기')+s7B(0,'포기하기','',1));
  else if(q.k==='idol'){if(!s7Mine(Y))return;const r=(Y.r.t||[]).indexOf(me)+1;openDlg(`<div class="kick">EVENING · HIDDEN SHIELD</div><h3>숨은 방패를 꺼낼까요?</h3><p class="mu">지금 표 ${r||1}위입니다. 꺼내면 오늘 밤 지목되지 않고, 다음 순위가 후보에 오릅니다. 꺼내는 순간 모두가 알게 되고 숨은 방패는 사라집니다.</p>${cd}`+s7B(1,'꺼낸다')+s7B(0,'아껴 둔다','',1))}
  s7Tick();
}
// 판 위 패널(쉽게 12-19 — 모달 대신 판을 보며 고름, 정해진 말 고르기만): 저녁 한마디(tk: 칸을 누르면 말 3개, 👉 대상 자동 1명), 사람끼리 약속 받기(pa),
//  한마디 중 사람 선언 의심(db — 봇 선언 의심은 창), 저녁 동점 한마디(pl). 같은 내용이면 다시 안 그림(포커스 유지). 보내는 건 고른 한 번(C.s7t는 이 기기 안 고른 칸)
const S7PQ=Y=>{const q=Y.q;return!!q&&(q.k==='tk'||q.k==='pa'||q.k==='db'&&!!Y.r.tk||q.k==='pl'&&Y.ph==='vote')};
const s7TkOn=(Y,me)=>!!Y.q&&Y.q.k==='tk'&&Y.q.w.includes(me)&&C.s7a!==Y.q.i;
const s7Ally=(Y,me,i)=>s7Pc(Y,me,i)||Y.pu.some(x=>x[0]===me&&x[1]===i);// 오늘 같은 편(약속·받은 같이 찍기) — 칸 🤝
const s7PushTo=(Y,me,b,o)=>{o=o.filter(i=>i!==me&&i!==b&&!!Y.S[i]&&!!Y.ps[i]);return o.length?o.reduce((a,i)=>Y.ps[i][0]>Y.ps[a][0]?i:a):null};// svPushTo와 같음(방장이 다시 정함)
function s7Panel(Y,me){const q=Y.q,p=$('#o7s'),bar=$('#o7bar'),N=i=>esc(s7Nm(Y.S,i)),J=(i,a,b)=>esc(jo(s7Nm(Y.S,i),a,b));let h='',bh='';
  if(q&&q.w.includes(me)&&C.s7a!==q.i&&S7PQ(Y)){const s=C.s7t&&C.s7t.i===q.i?C.s7t:(C.s7t={i:q.i}),cd='<p class="mu o7cd" style="font-size:12px;margin:0"></p>',hd=t=>`<div class="sv-sayh">${t}</div>`;
    if(q.k==='tk'){if(s.b!=null&&Y.S[s.b]){const x=s7PushTo(Y,me,s.b,Array.isArray(Y.r.t)?Y.r.t:[]);
        h=hd(`${N(s.b)}에게 한마디`)+s7B('k2','🙏 저 좀 봐주세요')+s7B('k0','🤝 우리 같은 편 해요','약속 · 오늘 밤 서로 안 찍기')+(x!=null?s7B('p'+x,`👉 오늘은 ${s7Nm(Y.S,x)} 찍어요`,`${jo(s7Nm(Y.S,x),'이','가')} 칩이 가장 많아요`):'')+s7B('x','닫기','',1)}
      else bh=s7B('n','투표하러 가기')+(Array.isArray(Y.r.cl)&&Y.r.cl.includes(me)||Y.cm[me]!=null?'':s7B('cl','📢 숨은 방패 있다고 하기','',1))}
    else if(q.k==='pa')h=hd(`🤝 ${J(q.o[0],'이','가')} 같은 편 하재요`)+`<p class="mu">「우리 같은 편 해요. 서로 찍지 말아요.」 받으면 오늘 밤 서로 안 찍기예요. 어기면 봇들이 나를 덜 좋아해요.</p>${cd}`+s7B(1,'🤝 좋아요')+s7B(0,'거절할게요','',1);
    else if(q.k==='db')h=hd(`${J(q.o[0],'이','가')} “숨은 방패 있어요”래요`)+`<p class="mu">거짓말 같으면 의심해요. 거짓이면 ${J(q.o[0],'이','가')}, 진짜면 내가 칩 ${SV_DOUBT}개를 내요. 의심은 한 사람만 할 수 있어요.</p>${cd}`+s7B(1,'🤨 거짓말 같아요')+s7B(0,'믿을게요','',1);
    else{const d=q.o[0],x=s7PushTo(Y,me,d,q.o.slice(1));h=hd(`${J(d,'이','가')} 동점인 사람 중에서 골라요 · 한마디 할까요?`)+cd+s7B('k2','🙏 저 좀 봐주세요')+(x!=null?s7B('p'+x,`👉 ${s7Nm(Y.S,x)} 쪽을 골라요`):'')+s7B('n','말 안 하기','',1)}}
  const nw=h!==C.s7ph;if(nw){C.s7ph=h;p.innerHTML=h}p.hidden=!h;if(bh!==C.s7bh){C.s7bh=bh;bar.innerHTML=bh}
  if(nw&&h){const b=p.querySelector('.btn');if(b)b.focus({preventScroll:true});p.scrollIntoView({block:'nearest'})}}
function s7TkClick(Y,q,me,v){const s=C.s7t&&C.s7t.i===q.i?C.s7t:(C.s7t={i:q.i}),b=q.k==='tk'?s.b:q.o[0],go=x=>olSvOk(q,x)&&s7Ans(Y,x);
  if(v==='n')return s7Ans(Y,false);
  if(v==='x')s.b=null;
  else if(v[0]==='t'){const i=+v.slice(1);if(q.k==='tk'&&q.o.includes(i)&&i!==me)s.b=i}
  else if(v==='cl')return go(olTkV(4,0,0));
  else if(b==null)return;
  else if(v==='k0'||v==='k2')return go(olTkV(+v[1],b,0));
  else if(v[0]==='p')return go(olTkV(1,b,+v.slice(1)));
  else if(v[0]==='c')return go(olTkV(5,b,+v.slice(1)));
  if(C.Y)s7Draw(C.Y)}
function s7Click(v){const Y=C.Y,q=Y&&Y.q,me=Y?s7Me(Y):-1;if(!q||!q.w.includes(me)||C.s7a===q.i)return;
  if(q.k==='tk'||q.k==='pl')return s7TkClick(Y,q,me,String(v));
  const x=SV_QN.includes(q.k)?+v:q.k==='bet'||q.k==='ti'?(v==='x'?false:+v):v==='1';if(typeof x==='number'&&!(Number.isInteger(x)&&q.o.includes(x)&&!(q.k==='vote'&&x===me)))return;s7Ans(Y,x)}
// 재도전 퍼즐: 내 기기에서 혼자 풀고(일곱 밤 화면 대신 판 화면) 풀었나만 보냄. 판에서 ←(포기)는 실패로
function s7Retry(Y){const q=Y.q;if(C.s7rr===q.i)return;C.s7rr=q.i;closeDlg();const me=s7Me(Y),P=s7Pl(Y.S,me);
  startGame(Y.r.pz,{players:[{id:'me',name:P.name,c:P.c,type:null,me:true}],then:res=>{if(C.s7rr!==q.i)return;C.s7rr=0;s7Ans(Y,!!(res&&res.solved));show('ol7');$('#o7t').innerHTML='';C.s7n=0;if(C.Y)s7Draw(C.Y)}})}
function s7Ans(Y,v){const q=Y.q,me=s7Me(Y);C.s7a=q.i;
  if(C.host){const K=C.S7;if(K&&K.q&&K.q.i===q.i){K.ans[me]=v;if(K.qr)K.qr()}}else s7Out(q.i,v,q.s);
  if(C.Y&&!$('#ol7').hidden)s7Draw(C.Y);// 패널·칸 누르기 닫기
  if(!$('#dlg').hidden&&document.querySelector('#box [data-sq]'))openDlg('<h3>골랐어요</h3><p class="mu">다른 사람이 고르기를 기다리는 중…</p><p class="mu o7cd" style="font-size:12.5px"></p>')}
// 단계 결과 창(사람이 모두 같은 g를 보므로 같은 내용). 자리 번호는 다시 범위 검사
function s7ResDlg(Y){
  const r=Y.r,ok=i=>Number.isInteger(i)&&i>=0&&i<OL_MAX,M=i=>ok(i)?mono(s7Pl(Y.S,i),1):'',N=i=>ok(i)?esc(s7Nm(Y.S,i)):'?',me=s7Me(Y);
  if(Y.ph==='am'&&r.jp){const j=r.jp,ps=Array.isArray(j.p)?j.p.filter(ok):[];
    openDlg(`<div class="kick">MORNING · RESULT</div><h3>${j.ok?'금고가 열렸습니다':'금고가 안 열렸습니다'}</h3><div class="mu">넣은 사람 ${ps.length}명 / 필요 ${j.need}명</div><div class="sv-ms">${ps.map(M).join('')||'<span class="mu">없음</span>'}</div>
<div class="sv-big${j.ok?'':' sm'}">${j.ok?`넣은 사람 +${j.each+SV_JPR-SV_JP} · 안 넣은 사람 +${j.each}`:'넣은 칩은 사라졌습니다'}</div>${j.idol?`<div class="sv-idol">${s7Mine(Y)?'금고에서 <b>숨은 방패</b>가 나왔습니다. <b>당신이</b> 받았습니다. 다른 사람은 모릅니다.':'넣은 사람 가운데 누군가 <b>숨은 방패</b>를 받았습니다.'}</div>`:''}`)}
  else if(Y.ph==='day'&&Array.isArray(r.o)){const o=r.o.filter(ok);
    openDlg(`<div class="kick">MAIN GAME · RESULT</div><h3>${r.g?esc(s7T(r.g)):'추첨'} 결과</h3><div class="rows">${o.map((i,k)=>`<div class="row">${k+1}. ${M(i)}<span class="n">${N(i)}${k===0?' 🛡':''}</span><b class="sv-g">${(r.gn||[])[k]?'+'+r.gn[k]+'칩':''}</b></div>`).join('')}</div>
<div class="mu" style="font-size:12.5px">1등은 오늘 밤 방패를 받습니다. 꼴찌는 오늘 밤 지목합니다.</div>`)}
  else if(Y.ph==='vote'&&r.cn){const t=(Array.isArray(r.rk)?r.rk:[]).filter(ok),ti=r.ti&&Array.isArray(r.ti.i)&&!r.ti.ok?r.ti:null;
    openDlg(`<div class="kick">EVENING · COUNT</div><h3>저녁 투표 개표</h3><div class="sv-vt">${t.map((i,k)=>{const c=(r.cn||{})[i]|0,g=(r.gh||{})[i]|0;return`<div class="sv-vr${ti&&ti.i.includes(i)?' sv-tie':k<2?(i===me?' sv-mec':' sv-c'):''}">${M(i)}<span class="n">${N(i)}</span><span class="sv-pips">${'<i></i>'.repeat(Math.min(8,c))}${'<i class="g"></i>'.repeat(Math.min(2,g))}</span><b>${c+g}</b></div>`}).join('')}</div>
<div class="sv-cur mu">${ti?`<b>동점!</b> 오늘 1등 <b>${N(ti.d)}</b> 님이 정해요`:t.slice(0,2).includes(me)?'<b class="sv-red">당신의 이름이 후보권에 올랐습니다</b>':`후보권 <b>${t.slice(0,2).map(N).join(' · ')}</b>`}</div>`)}
  else if(Y.ph==='nom'&&ok(r.t)&&!(r.br&&(me===r.n||me===r.t)))openDlg(`<div class="kick">NIGHT · NOMINATE</div><h3>${N(r.n)} → ${N(r.t)}</h3><div class="sv-ms">${M(r.n)}<span class="mu">지목</span>${M(r.t)}</div>${ok(r.iu)?`<div class="sv-idol">${N(r.iu)} 님이 숨은 방패로 지목을 피했습니다.</div>`:''}`);
  else if(Y.ph==='cliff'&&ok(r.t)){if(Y.px&&Y.px.P.some(s=>s.u===U))return;openDlg(`<div class="kick">CLIFF · 1:1</div><h3>${N(r.n)} vs ${N(r.t)}</h3><div class="sv-ms">${M(r.n)}<span class="mu">vs</span>${M(r.t)}</div><p class="mu">${r.g?`「${esc(s7T(r.g))}」 · `:''}이긴 사람만 의자에 남습니다.</p>`)}
  else if(Y.ph==='night'&&ok(r.lo)&&ok(r.w)){const P=s7Pl(Y.S,r.lo),bt=r.bt&&r.bt[me];openDlg(`<div class="kick">ELIMINATED</div><div class="elav" style="--c:${P.c}">${face(P)}</div>
<h3 class="serif">${r.lo===me?'당신의 의자가 치워졌습니다':esc(P.name)+' 탈락'}</h3><div class="sub">${esc(jo(s7Nm(Y.S,r.w),'이','가'))} 벼랑 끝 승부${r.g?` 「${esc(s7T(r.g))}」`:''}에서 이겼습니다 · 남은 의자 ${r.al|0}개</div>
${ok(r.gh)?`<div class="sv-ghost">빈 의자 표 → ${M(r.gh)}<b>${N(r.gh)}</b></div>`:''}${bt!=null?`<div class="sv-idol">라운지 베팅 ${bt?`맞힘 · 칩 +${SV_BET}`:`틀림 · 칩 −${SV_BET}`}</div>`:''}
<div class="mu sv-potl">치워진 의자의 칩 ${r.ch|0}개가 우승 상금에 쌓입니다.<br>지금 상금 칩 ${r.pot|0}개${r.lo===me?'<br>남은 판은 구경할 수 있어요.':''}</div>`,'el')}
  else if(Y.ph==='gh'&&ok(r.gh))openDlg(`<div class="kick">EMPTY CHAIR</div><h3>${N(r.lo)} 님의 빈 의자 표</h3><div class="sv-ghost">빈 의자 표 → ${M(r.gh)}<b>${N(r.gh)}</b></div>`);
  else if(Y.ph==='rr'&&ok(r.lo)&&typeof r.ok==='boolean')openDlg(`<div class="kick">${r.ok?'CLEAR':'FAILED'}</div><h3>${N(r.lo)} 님 재도전 ${r.ok?'성공':'실패'}</h3><p class="mu">${r.ok?'다음 날 아침, 의자가 다시 놓입니다. 남긴 빈 의자 표는 거둬들입니다.':'의자는 돌아오지 않습니다.'}</p>`);
  else if(Y.ph==='split'&&Number.isInteger(r.y))openDlg(`<div class="kick">SPLIT · RESULT</div><h3>${r.y===3?'셋이 나눠 앉았습니다':'서바이벌은 계속됩니다'}</h3><div class="sv-big${r.y===3?'':' sm'}">찬성 ${r.y} · 반대 ${3-r.y}</div>`);
  else if(Y.ph==='final'&&ok(r.a)&&ok(r.b)){const g=Array.isArray(r.g)?r.g:[],w=Array.isArray(r.w)?r.w:[],jv=r.jv||{},by=r.by&&typeof r.by==='object'?Object.entries(r.by).filter(([x,t])=>ok(+x)&&ok(t)):[],sc=Array.isArray(r.sc)?r.sc:[0,0];
    if(!r.jy&&!g.length&&!ok(r.ch))return;
    openDlg(`<div class="kick">FINAL${ok(r.ch)?'':g.length?` · ${g.length}판`:' · JURY'}</div><h3>${ok(r.ch)?`${N(r.ch)} 님 우승`:g.length?`${N(r.a)} ${sc[0]|0} : ${sc[1]|0} ${N(r.b)}`:'배심원 표'}</h3>
<div class="sv-jury"><div class="sv-js${r.fav===r.a?' on':''}">${M(r.a)}<b>${N(r.a)}</b><div class="sv-jm">${by.filter(([,t])=>t===r.a).map(([x])=>M(+x)).join('')}</div><em>${jv.a|0}</em></div><div class="sv-js${r.fav===r.b?' on':''}">${M(r.b)}<b>${N(r.b)}</b><div class="sv-jm">${by.filter(([,t])=>t===r.b).map(([x])=>M(+x)).join('')}</div><em>${jv.b|0}</em></div></div>
${g.length?`<div class="rows">${g.map((x,k)=>`<div class="row">${k+1}판<span class="n">${x?esc(s7T(x)):'동전'}</span><b class="sv-g">${ok(w[k])?N(w[k]):'비김'}</b></div>`).join('')}</div>`:`<div class="sv-cur mu">${ok(r.fav)?`<b>${N(r.fav)}</b> 님이 첫 판 보드를 고르고, 끝까지 비기면 우승합니다.`:''}</div>`}`)}
  else closeDlg();
}
// 혼자 하기 일곱 밤 기록(survival.js book())과 같은 칸·같은 셈: p 판 · w 우승 · c 공동 우승 · b 가장 좋은 등수(우승이면 1)
function s7Rec(won,co,pos){let r={};try{r=JSON.parse(lsGet('lastseat_surv_rec')||'{}')||{}}catch(e){}const ok=v=>Number.isInteger(v)&&v>=0&&v<1e6;
  r={p:ok(r.p)?r.p:0,w:ok(r.w)?r.w:0,c:ok(r.c)?r.c:0,b:ok(r.b)&&r.b<=8?r.b:0};r.p++;if(won)co?r.c++:r.w++;const best=won?1:pos;if(!r.b||best<r.b)r.b=best;lsSet('lastseat_surv_rec',JSON.stringify(r))}
function s7End(Y){
  const key='e'+Y.rk.join();if(C.ended===key)return;C.ended=key;
  closeDlg();hideCard();clearTimers();phase='idle';$('#rvrow').hidden=true;
  const me=s7Me(Y),pos=Y.rk.indexOf(me)+1,win=Y.co?pos>=1&&pos<=3:pos===1,top1=Y.rk[0];lsSet('ls_s7k_'+C.code,null);
  if(pos&&olBook(C.code+':e'+Y.rk.join()+':'+Y.ps.map(p=>p[0]).join())){s7Rec(win,!!Y.co,pos);if(window.RANK)RANK.add('s',win)}
  $('#rk').innerHTML=win?`<div class="cone"></div><div class="bc">${CHAIR}</div><div class="kick">${Y.co?'JOINT WINNERS':'WINNER'}</div><div class="w serif" style="margin-top:6px">LAST SEAT</div><div class="mu" style="margin-top:8px">${Y.co?'셋이 의자를 나눠 앉았습니다. 공동 우승입니다.':'일곱 밤을 버틴 단 한 사람, 당신입니다.'} 우승 상금 칩 ${Y.ps.reduce((a,p)=>a+(p[1]?0:p[0]),0)}개.</div>`:
    `<div class="kick">GAME OVER</div>${pos?`<div class="r serif">${pos}위</div>`:''}<div class="mu">${Y.co?'셋이 나눠 앉았습니다.':esc(jo(s7Nm(Y.S,top1),'이','가'))+' 마지막 의자에 앉았습니다.'}</div>`;
  const top=Y.co?3:1;
  $('#final').innerHTML=Y.rk.map((i,k)=>{const P=s7Pl(Y.S,i),p=Y.ps[i];return`<div class="row">${k+1}. ${mono(P)}<span class="n">${esc(P.name)}</span><b${k<top?' style="color:var(--gold2)"':''}>${k<top?(Y.co?'공동 우승':'우승'):k===1&&!Y.co?'준우승':p[2]+'일째 탈락'}</b></div>`}).join('');
  $('#mystats').innerHTML=me>=0?`<div><b>${Y.ps[me][1]?'끝까지':pos===2&&!Y.co?'결승':Y.ps[me][2]+'일'}</b><span>버틴 날</span></div><div><b>${Y.ps[me][0]}</b><span>남은 칩</span></div><div><b>${Y.ps[me][4]}</b><span>메인 1등</span></div>`:'<div class="mu">구경했어요</div>';
  const a=$('#again');a.textContent=C.host?'한 판 더':'방장을 기다리는 중';a.disabled=!C.host;olHome();
  show('result');
}

// 단추: 판·결과 화면 단추는 온라인 중이면 먼저 가로챈다(오프라인 처리로 안 넘어가게)
document.addEventListener('click',e=>{
  if(!C)return;const t=e.target.closest(C.px?'#pquit,#home,#again':C.sv7?'#o7q,#pquit,#home,#again,[data-sq]':'#ann,#sit,#nxt,#quit,#home,#again,#spskip');if(!t)return;
  e.stopPropagation();
  if(t.id==='ann')vAnn();else if(t.id==='sit')vSit();
  else if(t.id==='spskip'){if(C.watch)my({r:0,a:7,d:true})}
  else if(t.dataset.sq!=null)s7Click(t.dataset.sq);
  else if(t.id==='pquit'&&C.sv7&&!C.px){if(C.s7rr&&confirm('재도전을 포기할까요?')){const Y=C.Y;C.s7rr=0;stopGame();if(Y&&Y.q)s7Ans(Y,false);show('ol7');$('#o7t').innerHTML='';C.s7n=0;if(C.Y)s7Draw(C.Y)}}
  else if(t.id==='again'){if(C.px){if(C.host)pxAgain()}else if(C.sv7){if(C.host&&C.Y&&C.Y.ph==='end')hw({st:'wait',g:JSON.stringify({pg:'sv7'}),n:Math.max(1,Math.min(OL_MAX,Object.keys(C.PD).length))})}else if(C.host&&C.H&&C.H.ph==='end')again()}
  // 결과 화면 「로비로」도 방장은 확인(다른 사람이 있을 때, 12-18 점검: 확인 없이 방을 닫았음)
  else if(t.id==='home'){if(!C.host||Object.keys(C.PD).length<2||confirm('방을 닫고 로비로 갈까요? 들어온 사람도 모두 나가요.'))leave()}
  else if((t.id==='quit'||t.id==='pquit'||t.id==='o7q')&&confirm(C.host?'방을 닫고 로비로 갈까요? 모두의 게임이 끝나요.':'방에서 나갈까요? 내 자리는 봇이 맡아요.'))leave();
},true);
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-ol],[data-kick],[data-pg],[data-md],[data-ct],[data-sn],#olQuit,#olCopy,#olCopyC,#olHide,#olGo,#olPub,#olLk,#olWa');if(!t)return;
  // 방 만들기는 목록에 보이는 방으로(방장이 대기실에서 숨길 수 있음)
  if(t.dataset.ol==='make')run(()=>make(true));
  else if(t.dataset.ol==='list')run(list);
  else if(t.dataset.ol==='pg'){LP+=+t.dataset.d;drawList()}
  else if(t.dataset.ol==='join'){const c=t.dataset.code;if(olOkCode(c))run(()=>join(c))}
  else if(t.id==='olPub'){if(C&&C.host&&C.room&&C.room.st==='wait')hw({pub:!C.room.pub})}
  else if(t.dataset.pg){const pg=t.dataset.pg;if(C&&C.host&&C.room&&C.room.st==='wait'&&(pg==='chair'||pg==='sv7'||OL_PX.includes(pg)))hw({g:pg==='chair'?'':JSON.stringify({pg})})}
  // 단독 게임: 일곱 밤일 때만 지금 펼친 분류에서 고를 수 있는 첫 게임을 고름(메인 탭이면 마지막 의자). 이미 단독 게임(의자 포함)이면 그대로. 방 문서는 늘 게임 하나
  else if(t.dataset.md){if(C&&C.host&&C.room&&C.room.st==='wait'){const bs=[...document.querySelectorAll('#room .olls [data-pg]')].filter(b=>!b.disabled),b=bs.find(b=>pxCt(b.dataset.pg)===(C.ct||'main'))||bs[0];if(b&&olPg(C.room.g)==='sv7')hw({g:b.dataset.pg==='chair'?'':JSON.stringify({pg:b.dataset.pg})})}}
  else if(t.dataset.ct){if(C){C.ct=t.dataset.ct;roomView()}}
  // 자리 −/+: 대기실 g에 {pg,s}(규칙은 g 길이만 봄). 게임을 바꾸면 s는 지워짐(위 data-pg는 {pg}만)
  else if(t.dataset.sn){if(C&&C.host&&C.room&&C.room.st==='wait'){const pg=olPg(C.room.g),L=Object.keys(C.PD).length,rg=pxRg(pg);if(!OL_PX.includes(pg)||pxRc(pg))return;
    const N=pxN(pg,L,olGs(C.room.g)),s=Math.min(rg[1],Math.max(rg[0],L,N+(+t.dataset.sn)));if(s!==N)hw({g:JSON.stringify({pg,s})})}}
  else if(t.dataset.kick){const id=t.dataset.kick,p=C&&C.PD[id];if(p&&confirm(`${p.nm}님을 내보낼까요? 이 방에는 다시 들어올 수 없어요.`))kick(id)}
  else if(t.id==='olLk'){if(C&&C.host&&C.room&&C.room.st==='wait'){if(C.room.lk){C.pw=null;hw({lk:false})}else pwDlg(null)}}
  else if(t.id==='olWa'){if(C&&C.host){C.wa=C.wa===false;roomView()}}
  else if(t.dataset.ol==='auto')run(auto);
  else if(t.id==='olGo')go();
  else if(t.id==='olQuit'){if(C&&(!C.host||Object.keys(C.PD).length<2||confirm('방을 닫을까요? 들어온 사람도 모두 나가요.')))leave()}
  else if(t.id==='olHide'&&C){try{localStorage.setItem('ls_olhide',olHid()?'0':'1')}catch(e){}roomView()}
  else if(t.id==='olCopyC'&&C){const c=C.code;Promise.resolve(navigator.clipboard&&navigator.clipboard.writeText(c)).then(()=>{$('#olUrl').textContent='방 코드를 복사했어요'},()=>{$('#olUrl').textContent=olHid()?'복사하지 못했어요':c})}
  else if(t.id==='olCopy'&&C){const u=location.origin+location.pathname+'?'+(FAKE?'olfake&':FB?'fb&':'')+'room='+C.code,
    copy=()=>Promise.resolve(navigator.clipboard&&navigator.clipboard.writeText(u)).then(()=>{$('#olUrl').textContent='링크를 복사했어요. 친구에게 보내 주세요'},()=>{$('#olUrl').textContent=u});
    // 폰: 공유 창(카톡 등)으로 바로 보내기. 닫으면(AbortError) 그대로, 안 되면 복사
    if(SHARE)navigator.share({title:'라스트 시트',text:'라스트 시트 방에 들어와요',url:u}).then(()=>{$('#olUrl').textContent='링크를 보냈어요'},e=>{if(!e||e.name!=='AbortError')copy()});else copy()}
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
const q=(new URLSearchParams(location.search).get('room')||(FAKE?'':(()=>{try{return sessionStorage.getItem('ls_olr')}catch(e){return''}})())||'').toUpperCase();
if(olOkCode(q))run(async()=>{if(window.lsGate)await window.lsGate;await join(q)});
// 방장이 판 중 새로 고침하고 끝내 안 돌아온 방(12-20): 다음에 이 기기로 사이트를 열 때 지운다(친구들은 방장 신호가 45초 끊기면 이미 나감)
if(!FAKE&&lsGet('ls_olh')&&lsGet('ls_olh')!==q)(async()=>{const c=lsGet('ls_olh');lsSet('ls_olh',null);if(window.lsGate)await window.lsGate;
  try{await conn();const r=rref(c),s=await r.get();if(!s.exists||s.data().host!==U)return;const b=db.batch();
    for(const n of['p','k'])(await r.collection(n).get()).forEach(x=>b.delete(x.ref));b.delete(r.collection('x').doc('pw'));b.delete(r);await b.commit()}catch(e){warn(e)}})();
else if(FAKE)list(true).catch(olFail);// 가짜 목록은 서버를 안 읽어서 바로(화면 시험). 실제는 온라인 칸이 보일 때 olAuto가 부름
if(FAKE)window.OLF={F,C:()=>C,p:()=>C&&pData(F.p),r:()=>C&&F.room&&roomData({...F.room},true),j:c=>run(()=>join(c))};// 화면 시험이 가짜 참가자를 넣는 곳
})();
