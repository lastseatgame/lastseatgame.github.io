// 관리자 화면: 회원 목록·이용 정지·계정 기록 지우기, 온라인 방 보기·닫기, 게임 현황(게임별 판·1등 비율, 12-18).
// account.js가 관리자 계정으로 로그인했을 때만 불러온다. 진짜 권한은 firestore.rules의 isAdmin()이 막고, 이 화면은 보여 주고 누르게만 한다.
// 회원이 쓴 글(닉네임 등)은 남이 넣은 값이라 화면엔 늘 esc()로만 넣는다.
(()=>{
// CORE START — 화면과 상관없는 계산(sim/admin.test.js가 이 구간만 읽는다)
const ADM_STALE=10*60000,ADM_WHY=60,ADM_MAX=500;
const admJ=s=>{try{const o=JSON.parse(s);return o&&typeof o==='object'&&!Array.isArray(o)?o:{}}catch(e){return{}}};
const admN=v=>{const n=+v;return Number.isFinite(n)&&n>=0?Math.floor(n):0};
// 저장 문서 saves/{uid} → 회원 한 줄. d는 그 회원 기기의 기록 묶음(글자), id는 규칙이 로그인 아이디와 같은지 검사한 값
// ms = t(마지막 저장 = 최근 접속: 게임을 열 때마다 첫 저장이 쓰임), c = 가입 시각(12-08부터 가입한 회원만, 없으면 0 = 이전 가입)
function admRow(uid,x,ms,c){
  x=x&&typeof x==='object'?x:{};
  const D=admJ(x.d),r=admJ(D.lastseat_rec),s=admJ(D.lastseat_surv_rec),G=admJ(D.lastseat_games),gs=Object.values(G).filter(v=>v&&typeof v==='object');
  const nick=typeof D.lastseat_nick==='string'&&/^[가-힣A-Za-z0-9]{1,6}$/.test(D.lastseat_nick)?D.lastseat_nick:'';
  return{uid:String(uid),id:typeof x.id==='string'&&/^[a-z0-9]{4,12}$/.test(x.id)?x.id:'',nick,t:Number.isFinite(ms)&&ms>0?ms:0,c:Number.isFinite(c)&&c>0?c:0,
    // 12-18 대표 '순위와 관리자 우승 현황이 다름': 로비 내 기록·순위와 같게 센다 — 연습장 = 마지막 의자 + 게임 46개, 서바이벌 우승 = 단독 w + 공동 c
    plays:admN(r.plays)+gs.reduce((a,x)=>a+admN(x.p),0),wins:admN(r.wins)+gs.reduce((a,x)=>a+admN(x.w),0),best:admN(r.best),sp:admN(s.p),sw:admN(s.w)+admN(s.c),sb:admN(s.b),
    games:Object.keys(G).length,size:typeof x.d==='string'?x.d.length:0,gm:admGm(r,G),
    // 끝내지 않은 서바이벌(12-20: 0판 회원 24명 중 14명이 1일째 등에서 멈춘 판이 있었음 — 판 수는 끝낸 판만 셈)
    run:(v=>Number.isInteger(v.day)&&v.day>0&&v.day<31?(v.phase==='final'?'결승':v.day+'일째'):'')(admJ(D.lastseat_surv))};
}
// 게임별 기기 기록 {게임 id:{p 판, w 1등(혼자 하는 퍼즐은 푼 판)}}: 마지막 의자는 lastseat_rec, 나머지는 lastseat_games. 1등은 판 수를 넘지 않게
function admGm(r,G){
  const o={},put=(k,p,w)=>{if(p)o[k]={p,w:Math.min(w,p)}};put('chair',admN(r.plays),admN(r.wins));
  for(const[k,v]of Object.entries(G))if(k!=='chair'&&/^[a-z0-9]{1,20}$/.test(k)&&v&&typeof v==='object')put(k,admN(v.p),admN(v.w));
  return o;
}
// 게임 현황(12-18 대표 '어떤 게임을 많이 했고 승률이 어떤지'): meta=[{id,nm,cat,n 연습 인원}](화면이 PLAN·GAMES로 만듦).
//  게임마다 판 합·해 본 회원 수·1등 합·1등 비율 r·기대 비율 e(1/연습 인원, 혼자 하는 게임은 없음 = 푼 비율), 분류별 합, 서바이벌 판·우승(공동 포함)
function admGames(rows,meta){
  const games=meta.map(m=>{let p=0,w=0,u=0;for(const r of rows){const x=r.gm&&r.gm[m.id];if(x){p+=x.p;w+=x.w;u++}}
    return{id:m.id,nm:m.nm,cat:m.cat,p,w,u,r:p?w/p:null,e:m.n>1?1/m.n:null}});
  const cats={};for(const g of games){const c=cats[g.cat]||(cats[g.cat]={p:0,w:0});c.p+=g.p;c.w+=g.w}
  let sp=0,sw=0;for(const r of rows){sp+=r.sp;sw+=r.sw}
  return{games,cats,sv:{p:sp,w:sw,r:sp?sw/sp:null}};
}
// 표 정렬: p = 판 수 많은 순, r = 1등 비율 높은 순(판 없는 게임은 맨 아래). 같으면 다른 쪽, 그다음 meta 순서
const admGSort=(gs,k)=>[...gs].sort((a,b)=>k==='r'?(b.r??-1)-(a.r??-1)||b.p-a.p:b.p-a.p||(b.r??-1)-(a.r??-1));
// 순위 칸 ranks/{uid}(서버가 판 +1씩만 허락한 값, rank.js rkRow와 같은 잣대): 이상하면 null
const admRk=d=>{const I=v=>Number.isInteger(v)&&v>=0&&v<=100000;return d&&typeof d==='object'&&['sp','sw','gp','gw'].every(k=>I(d[k]))&&d.sw<=d.sp&&d.gw<=d.gp?{sp:d.sp,sw:d.sw,gp:d.gp,gw:d.gw}:null};
// 방 문서 g에서 게임: 대기실 {pg,s}·단독 게임 판 {pg,…}이면 그 게임, 빈 값·서바이벌 판은 마지막 의자
const admPg=g=>{try{const o=JSON.parse(g);return o&&typeof o.pg==='string'&&/^[a-z0-9]{1,20}$/.test(o.pg)?o.pg:'chair'}catch(e){return'chair'}};
// 지금 열린 방(마지막 신호 10분 안) 수와 게임별 수(많은 순)
function admRoomG(rooms,now){const ok=rooms.filter(r=>!admStale(r.hb,now)),by={};for(const r of ok)by[r.pg]=(by[r.pg]||0)+1;
  return{n:ok.length,by:Object.entries(by).sort((a,b)=>b[1]-a[1]||(a[0]<b[0]?-1:1))}}
// 위 숫자 칸: 회원 수·오늘/7일 가입·오늘/7일 접속·정지
function admSummary(rows,bans,now){
  const day=new Date(now);day.setHours(0,0,0,0);const d0=day.getTime(),w0=now-7*864e5,n=f=>rows.filter(f).length;
  return{all:rows.length,jt:n(r=>r.c>=d0),jw:n(r=>r.c>=w0),today:n(r=>r.t>=d0),week:n(r=>r.t>=w0),ban:n(r=>bans[r.uid])};
}
// 정렬: 가입일·최근 접속·판 수·서바이벌 우승. 기본은 큰 값(최근·많은 것)이 위, asc면 거꾸로. 같으면 불러온 순서(최근 접속) 그대로
// 이전 가입(c 0)은 가입일 기록 전 회원이라 가입일 최근순에선 맨 아래, 오래된순에선 맨 위
const ADM_SORT={c:'가입일',t:'최근 접속',plays:'판 수',sw:'서바이벌 우승'};
const admSort=(rows,k,asc)=>k in ADM_SORT?[...rows].sort((a,b)=>asc?a[k]-b[k]:b[k]-a[k]):rows;
// 찾기: 닉네임·아이디 일부(대소문자 무시). '정지'라고 치면 정지된 회원만
function admFilter(rows,q,bans){
  q=String(q||'').trim().toLowerCase();if(!q)return rows;
  if(q==='정지')return rows.filter(r=>bans[r.uid]);
  return rows.filter(r=>r.nick.toLowerCase().includes(q)||r.id.includes(q));
}
// 정지 사유: 앞뒤 공백 빼고 60자까지, 비면 '사유 없음'
const admWhy=s=>String(s||'').replace(/[\u0000-\u001f]/g,' ').trim().slice(0,ADM_WHY)||'사유 없음';
// 오래된 방: 마지막 신호(hb)가 10분 넘게 없거나 시각이 이상한 방
const admStale=(hb,now)=>!Number.isFinite(hb)||now-hb>ADM_STALE;
const EXPORT={ADM_STALE,ADM_WHY,ADM_MAX,ADM_SORT,admRow,admSummary,admSort,admFilter,admWhy,admStale,admGames,admGSort,admRk,admPg,admRoomG};
// CORE END
if(typeof window==='undefined'||window.lsAdmin)return;

const db=()=>firebase.firestore(),SV=()=>firebase.firestore.FieldValue.serverTimestamp();
const msOf=t=>t&&t.toMillis?t.toMillis():NaN;
const ago=ms=>{if(!ms)return'기록 없음';const m=Math.round((Date.now()-ms)/60000);return m<1?'방금':m<60?m+'분 전':m<1440?Math.round(m/60)+'시간 전':Math.round(m/1440)+'일 전'};
const when=ms=>ms?new Date(ms).toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):'—';
const errMsg=e=>/permission/.test(e&&e.code||'')?'권한이 없어요. 관리자 아이디로 로그인했는지 확인해 주세요':/network|unavailable/.test(e&&e.code||'')?'인터넷 연결을 확인해 주세요':'지금은 안 돼요. 조금 뒤 다시 해 주세요';
const S={tab:'mem',rows:[],bans:{},q:'',rooms:[],sel:null,busy:false,msg:'',more:false,sort:'t',asc:false,rk:{},gsort:'p'};
const day=ms=>{const x=new Date(ms);return`${x.getFullYear()%100}.${x.getMonth()+1}.${x.getDate()}`};

document.head.insertAdjacentHTML('beforeend',`<style>
.adm{position:fixed;inset:0;z-index:60;background:var(--bg);overflow:auto;-webkit-overflow-scrolling:touch;-webkit-user-select:text;user-select:text}
.adm-in{max-width:560px;margin:0 auto;padding:14px 14px calc(24px + env(safe-area-inset-bottom))}
.adm-hd{display:flex;align-items:center;justify-content:space-between;gap:10px}
.adm-hd h2{margin:0;font-size:20px;color:var(--gold2)}.adm-hd .btn{flex:none;width:auto;margin:0;padding:9px 14px;font-size:14px}
.adm-tabs{display:flex;gap:6px;margin-top:12px}
.adm-tabs button{flex:1;min-height:42px;border:1px solid var(--line);border-radius:10px;background:var(--card);color:var(--mu);font:inherit;font-size:14px;font-weight:700}
.adm-tabs button[aria-pressed=true]{color:#16130c;background:var(--gold);border-color:var(--gold)}
.adm-sum{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:12px}
.adm-sum div{padding:8px 4px;border:1px solid var(--line);border-radius:10px;text-align:center;font-size:12px;color:var(--mu)}
.adm-sum b{display:block;font-size:19px;color:var(--tx)}
.adm-tool{display:flex;gap:6px;margin-top:10px}
.adm-tool input{flex:1;min-width:0;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:#0b0b0f;color:var(--tx);font-size:16px}
.adm-tool .btn,.adm-act .btn{flex:none;width:auto;margin:0;padding:10px 12px;font-size:13px}
.adm-sort{display:grid;grid-template-columns:repeat(2,1fr);gap:6px;margin-top:8px}@media(min-width:480px){.adm-sort{grid-template-columns:repeat(4,1fr)}}
.adm-sort button{min-height:40px;padding:6px 4px;border:1px solid var(--line);border-radius:10px;background:var(--card);color:var(--mu);font:inherit;font-size:13px;font-weight:700}
.adm-sort button[aria-pressed=true]{color:var(--gold2);border-color:var(--gold)}
.adm-msg{min-height:18px;margin-top:8px;font-size:13px;color:var(--gold2)}
.adm-list{display:grid;gap:6px;margin-top:6px}
.adm-r{display:block;width:100%;min-height:52px;padding:9px 12px;border:1px solid var(--line);border-radius:10px;background:var(--card);color:var(--tx);font:inherit;text-align:left}
.adm-r .adm-n{display:flex;gap:6px;align-items:center;font-size:15px;font-weight:800;min-width:0}
.adm-r .adm-n span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.adm-r small{display:block;margin-top:3px;font-size:12px;color:var(--mu);overflow-wrap:anywhere}
.adm-ban{flex:none;padding:1px 6px;border-radius:6px;background:var(--crim);color:#fff;font-size:11px;font-weight:800}
.adm-card{margin-top:12px;padding:14px;border:1px solid var(--line);border-radius:12px;background:var(--card)}
.adm-card h3{margin:0 0 6px;font-size:18px;overflow-wrap:anywhere}
.adm-kv{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;font-size:13px}.adm-kv dt{color:var(--mu)}.adm-kv dd{margin:0;overflow-wrap:anywhere}
.adm-act{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}
.adm-act .adm-red{background:var(--crim);border-color:var(--crim);color:#fff}
.adm-card label{display:block;margin-top:10px;font-size:13px;color:var(--mu)}
.adm-card input{display:block;width:100%;margin-top:4px;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:#0b0b0f;color:var(--tx);font-size:16px}
.adm-note{margin-top:10px;font-size:12px;line-height:1.5;color:var(--mu)}
.adm-tb{width:100%;margin-top:8px;border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums}
.adm-tb th,.adm-tb td{padding:6px 3px;border-bottom:1px solid var(--line);text-align:right;white-space:nowrap;vertical-align:middle}
.adm-tb tbody th,.adm-tb thead th:first-child{text-align:left;white-space:normal;word-break:keep-all;font-weight:700}
.adm-tb thead th{color:var(--mu);font-size:12px}.adm-tb td small{display:block;font-size:10.5px;color:var(--mu)}
.adm-tb thead button{min-width:44px;min-height:40px;padding:4px 6px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--mu);font:inherit;font-weight:700}
.adm-tb thead button[aria-pressed=true]{color:var(--gold2);border-color:var(--gold)}
</style>`);

function shell(){
  let el=document.getElementById('adm');if(el)return el;
  el=document.createElement('div');el.id='adm';el.className='adm';el.hidden=true;el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','관리자');
  el.innerHTML=`<div class="adm-in"><div class="adm-hd"><h2>관리자</h2><button class="btn ghost" type="button" data-adm="close">닫기</button></div>
<div class="adm-tabs" role="group" aria-label="보기"><button type="button" data-adm-tab="mem">회원</button><button type="button" data-adm-tab="room">온라인 방</button><button type="button" data-adm-tab="game">게임 현황</button></div>
<div class="adm-msg" role="status" aria-live="polite"></div><div class="adm-body"></div></div>`;
  document.body.appendChild(el);
  el.addEventListener('click',onClick);el.addEventListener('input',e=>{if(e.target.matches('.adm-q')){S.q=e.target.value;list()}});
  el.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
  return el;
}
const $m=s=>document.querySelector('#adm '+s);
const say=m=>{S.msg=m||'';const x=$m('.adm-msg');if(x)x.textContent=S.msg};

async function loadMem(){
  say('회원 목록을 불러오는 중…');
  try{
    const [q,b,k]=await Promise.all([db().collection('saves').orderBy('t','desc').limit(ADM_MAX).get(),db().collection('bans').limit(ADM_MAX).get(),db().collection('ranks').limit(ADM_MAX).get()]);
    S.rows=q.docs.map(x=>{const d=x.data({serverTimestamps:'estimate'});return admRow(x.id,d,msOf(d.t),msOf(d.c))});
    S.bans={};b.forEach(x=>{const d=x.data();S.bans[x.id]={why:typeof d.why==='string'?d.why:'',t:msOf(d.t)}});
    S.rk={};k.forEach(x=>{const v=admRk(x.data());if(v)S.rk[x.id]=v});
    S.more=q.size>=ADM_MAX;say('');
  }catch(e){say(errMsg(e))}
}
async function loadRooms(){
  say('방 목록을 불러오는 중…');
  try{
    const q=await db().collection('rooms').limit(100).get();
    S.rooms=await Promise.all(q.docs.map(async x=>{
      const d=x.data({serverTimestamps:'estimate'}),host=typeof d.host==='string'?d.host:'';
      let hn='';try{const p=host?await x.ref.collection('p').doc(host).get():null;hn=p&&p.exists&&typeof p.data().nm==='string'?p.data().nm:''}catch(e){}
      return{code:x.id,st:d.st,n:admN(d.n),pub:!!d.pub,hb:msOf(d.hb),ts:msOf(d.ts),hn,pg:admPg(d.g)};
    }));
    S.rooms.sort((a,b)=>(b.hb||0)-(a.hb||0));say('');
  }catch(e){say(errMsg(e))}
}

function draw(){
  document.querySelectorAll('#adm [data-adm-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.admTab===S.tab)));
  const B=$m('.adm-body');
  if(S.tab==='room')return rooms(B);
  if(S.tab==='game')return games(B);
  if(S.sel)return member(B);
  const m=admSummary(S.rows,S.bans,Date.now());
  B.innerHTML=`<div class="adm-sum"><div><b>${m.all}</b>회원</div><div><b>${m.jt}</b>오늘 가입</div><div><b>${m.jw}</b>7일 가입</div><div><b>${m.today}</b>오늘 접속</div><div><b>${m.week}</b>7일 접속</div><div><b>${m.ban}</b>정지</div></div>
<div class="adm-tool"><input class="adm-q" type="search" enterkeyhint="search" placeholder="닉네임·아이디 찾기" aria-label="회원 찾기" value="${esc(S.q)}"><button class="btn ghost" type="button" data-adm="reload">새로 고침</button></div>
<div class="adm-sort" role="group" aria-label="정렬">${Object.keys(ADM_SORT).map(k=>`<button type="button" data-adm-sort="${k}"></button>`).join('')}</div>
<div class="adm-list"></div>
<p class="adm-note">정렬 단추를 한 번 더 누르면 순서가 거꾸로 돼요(↓ 최근·많은 순, ↑ 반대). 가입일은 12월 8일부터 가입한 회원만 있어요(그 전 회원은 '이전 가입'). 최근 접속은 로그인한 채 게임을 열었거나 기록이 저장된 마지막 때예요. '정지'라고 찾으면 정지된 회원만 보여요. ${RKWHY} 회원은 최근 접속 순으로 ${ADM_MAX}명까지만 불러와요${S.more?` — 지금 ${ADM_MAX}명이 넘어서 정렬·숫자 칸은 최근 접속한 ${ADM_MAX}명 안에서만 맞아요`:''}.</p>`;
  sorts();list();
}
// 정렬 단추: 고른 것만 눌린 모양과 화살표(↓ 최근·많은 순, ↑ 반대). 단추를 새로 그리지 않아 누른 단추에 초점이 남는다
function sorts(){document.querySelectorAll('#adm [data-adm-sort]').forEach(b=>{const k=b.dataset.admSort,on=k===S.sort;b.setAttribute('aria-pressed',String(on));b.textContent=ADM_SORT[k]+(on?S.asc?' ↑':' ↓':'');b.setAttribute('aria-label',ADM_SORT[k]+(on?S.asc?', 작은·오래된 순':', 큰·최근 순':''))})}
function list(){
  const L=$m('.adm-list');if(!L)return;
  const rows=admSort(admFilter(S.rows,S.q,S.bans),S.sort,S.asc);
  L.innerHTML=rows.length?rows.map(r=>`<button class="adm-r" type="button" data-adm="sel" data-u="${esc(r.uid)}"><div class="adm-n"><span>${esc(r.nick||'(닉네임 없음)')}</span>${S.bans[r.uid]?'<em class="adm-ban">정지</em>':''}</div>
<small>${r.id?'아이디 <span class="adm-id">'+esc(r.id)+'</span> · ':''}가입 ${r.c?esc(day(r.c)):'이전 가입'} · 접속 ${esc(ago(r.t))}</small><small>기기 기록 · 게임 ${r.plays}판 ${r.wins}승 · 서바이벌 ${r.sp}판 ${r.sw}승${r.run?' · 서바이벌 하는 중('+r.run+')':''}</small><small>순위 기준 · ${rkTx(S.rk[r.uid])}</small></button>`).join('')
    :`<p class="mu">${S.rows.length?'찾는 회원이 없어요':'아직 회원이 없어요'}</p>`;
}
function member(B){
  const r=S.rows.find(x=>x.uid===S.sel);if(!r){S.sel=null;return draw()}
  const ban=S.bans[r.uid],self=r.uid===firebase.auth().currentUser?.uid;
  B.innerHTML=`<div class="adm-card"><h3>${esc(r.nick||'(닉네임 없음)')} ${ban?'<em class="adm-ban">정지</em>':''}</h3>
<dl class="adm-kv"><dt>아이디</dt><dd>${esc(r.id||'아직 모름')}</dd><dt>회원 번호</dt><dd>${esc(r.uid.slice(0,8))}…</dd><dt>가입일</dt><dd>${r.c?esc(when(r.c)):'이전 가입(가입일 기록 전)'}</dd><dt>최근 접속</dt><dd>${esc(when(r.t))} (${esc(ago(r.t))})</dd>
<dt>기기 기록 · 게임</dt><dd>${r.plays}판 · ${r.wins}승 · 최고 ${r.best?r.best+'위':'—'}</dd><dt>기기 기록 · 서바이벌</dt><dd>${r.sp}판 · ${r.sw}승 · 최고 ${r.sb?r.sb+'위':'—'}${r.run?' · 하는 중('+r.run+')':''}</dd><dt>순위 기준</dt><dd>${rkTx(S.rk[r.uid])}</dd><dt>해 본 게임</dt><dd>${r.games}종</dd>
${ban?`<dt>정지 사유</dt><dd>${esc(ban.why)} · ${esc(when(ban.t))}</dd>`:''}</dl>
${self?'<p class="adm-note">관리자 본인 계정이에요. 정지·지우기는 막아 두었어요.</p>':ban
  ?`<div class="adm-act"><button class="btn" type="button" data-adm="unban">정지 풀기</button></div>`
  :`<label>정지 사유(${ADM_WHY}자까지)<input class="adm-why" maxlength="${ADM_WHY}" autocomplete="off" placeholder="예: 욕설 닉네임"></label><div class="adm-act"><button class="btn adm-red" type="button" data-adm="ban">이용 정지</button></div>`}
${self?'':`<div class="adm-act"><button class="btn ghost" type="button" data-adm="rkwipe">순위 기록 지우기</button><button class="btn ghost" type="button" data-adm="wipe">계정 기록 지우기</button></div>`}
<p class="adm-note">정지하면 이 계정으로 로그인해도 계정에 연결되지 않고, 온라인 방을 만들거나 들어갈 수 없어요. 순위 기록 지우기는 전체 순위 칸만 0으로 돌려요(이상한 기록일 때). 계정 기록 지우기는 계정에 저장된 기록과 순위 칸을 지워요(그 사람 기기에 남은 기록은 정지하지 않으면 다음 접속 때 다시 올라와요). 아이디까지 완전히 지우는 건 Firebase 콘솔에서 해야 해요.</p>
<p class="adm-note">${RKWHY}</p></div>
<div class="adm-act"><button class="btn ghost" type="button" data-adm="back">← 회원 목록</button></div>`;
}
// 기기 기록·순위 기준이 다른 까닭(12-18 대표 '순위와 관리자 우승 현황이 다른 경우')
const RKWHY='기기 기록은 그 계정이 마지막으로 저장한 기기의 기록이라 가입 전 손님 판이 들어 있고, 기기를 두 대 쓰면 마지막 기기 것만 보여요. 순위 기준은 로그인한 채 끝낸 판만 서버에 한 판씩 올린 수로, 전체 순위와 같아요.';
const rkTx=k=>k?`게임 ${k.gp}판 ${k.gw}승 · 서바이벌 ${k.sp}판 ${k.sw}승`:'순위 기록 없음';
// 게임 현황 표에 넣을 게임: PLAN 순서(분류별), 게임 파일이 있는 것만. n = 연습 판 인원(index.html startGame과 같게)
const meta=()=>PLAN.filter(x=>x.id==='chair'||GAMES[x.id]).map(x=>({id:x.id,nm:x.t,cat:x.cat,n:x.id==='chair'?8:Math.max(1,Math.min(8,GAMES[x.id].players|0||8))}));
function games(B){
  const M=meta(),G=admGames(S.rows,M),R=admRoomG(S.rooms,Date.now()),pct=v=>v==null?'—':Math.round(v*100)+'%',nm=id=>(M.find(m=>m.id===id)||{nm:id}).nm;
  B.innerHTML=`<p class="adm-note">가입한 회원의 기기 기록 기준. 게임 판 = 연습장에서 봇과 한 판 + 친구와 한 온라인 판(12-18부터). 서바이벌 안에서 한 메인 게임·1:1·재도전 퍼즐·결승은 게임 판에 안 들어가고, 서바이벌 판·우승으로만 셉니다. 불러온 회원 ${S.rows.length}명의 기기 기록을 더했어요.</p>
<div class="adm-sum">${CATS.map(([k,t])=>{const c=G.cats[k]||{p:0,w:0};return`<div><b>${c.p}</b>연습장 ${esc(t.replace(/<[^>]*>/g,''))} 판 · 1등 ${pct(c.p?c.w/c.p:null)}</div>`}).join('')}<div><b>${G.sv.p}</b>서바이벌 판(한 판 = 일곱 밤 한 번)</div><div><b>${G.sv.w}</b>우승(공동 포함) ${pct(G.sv.r)}</div></div>
<div class="adm-tool"><button class="btn ghost" type="button" data-adm="reload">새로 고침</button></div>
<p class="adm-note">지금 열린 온라인 방 ${R.n}개${R.n?' · '+R.by.map(([pg,n])=>esc(nm(pg))+' '+n).join(' · '):''}</p>
<table class="adm-tb"><thead><tr><th scope="col">게임</th><th scope="col"><button type="button" data-adm-gs="p" aria-pressed="${S.gsort==='p'}">판${S.gsort==='p'?' ↓':''}</button></th><th scope="col">회원</th><th scope="col">1등</th><th scope="col"><button type="button" data-adm-gs="r" aria-pressed="${S.gsort==='r'}">비율${S.gsort==='r'?' ↓':''}</button></th></tr></thead>
<tbody>${admGSort(G.games,S.gsort).map(g=>`<tr><th scope="row">${esc(g.nm)}</th><td>${g.p}</td><td>${g.u}</td><td>${g.w}</td><td>${pct(g.r)}<small>${g.e==null?'푼 비율':'기대 '+pct(g.e)}</small></td></tr>`).join('')}</tbody></table>
<p class="adm-note">회원 = 그 게임을 한 판이라도 한 회원 수. 1등 비율 = 1등 판 ÷ 판(혼자 하는 퍼즐은 푼 판 ÷ 판). 기대 = 봇과 실력이 같을 때 나올 비율(1 ÷ 연습 판 인원). 「판」·「비율」을 누르면 그 순서로 줄을 세워요.</p>`;
}
function rooms(B){
  const now=Date.now(),old=S.rooms.filter(r=>admStale(r.hb,now)).length,ST={wait:'대기',play:'게임 중',end:'끝남'};
  B.innerHTML=`<div class="adm-tool"><button class="btn ghost" type="button" data-adm="reload">새로 고침</button>${old?`<button class="btn" type="button" data-adm="sweep">오래된 방 ${old}개 정리</button>`:''}</div>
<div class="adm-list">${S.rooms.length?S.rooms.map(r=>`<div class="adm-r"><div class="adm-n"><span>${esc(r.code)} · ${esc(ST[r.st]||'?')} · ${r.n}명${r.pub?'':' · 비공개'}</span></div>
<small>방장 ${esc(r.hn||'?')} · 마지막 신호 ${esc(ago(r.hb))}${admStale(r.hb,now)?' (오래됨)':''}</small><div class="adm-act"><button class="btn ghost" type="button" data-adm="kill" data-c="${esc(r.code)}">방 닫기</button></div></div>`).join(''):'<p class="mu">열린 방이 없어요</p>'}</div>
<p class="adm-note">방 닫기는 방과 참가자 기록을 지워요. 방에 있던 사람에겐 '방장이 나갔어요'가 떠요. 오래된 방은 10분 넘게 방장 신호가 없는 방이에요.</p>`;
}

// 지우기·정지처럼 되돌리기 어려운 단추는 두 번 눌러야 한다(3초 안)
function twice(b){if(b.dataset.arm)return true;const t=b.textContent;b.dataset.arm=1;b.textContent='한 번 더 누르면 실행';setTimeout(()=>{if(b.isConnected){delete b.dataset.arm;b.textContent=t}},3000);return false}
async function closeRoom(code){
  const r=db().collection('rooms').doc(code),[p,k]=await Promise.all([r.collection('p').get(),r.collection('k').get()]),b=db().batch();
  p.forEach(x=>b.delete(x.ref));k.forEach(x=>b.delete(x.ref));b.delete(r);await b.commit();
}
async function onClick(e){
  const t=e.target.closest('[data-adm],[data-adm-tab],[data-adm-sort],[data-adm-gs]');if(!t||S.busy)return;
  if(t.dataset.admGs){S.gsort=t.dataset.admGs;return draw()}
  if(t.dataset.admSort){const k=t.dataset.admSort;S.asc=S.sort===k?!S.asc:false;S.sort=k;sorts();return list()}
  if(t.dataset.admTab){S.tab=t.dataset.admTab;S.sel=null;if(S.tab!=='mem')await loadRooms();return draw()}
  const a=t.dataset.adm;
  if(a==='close')return close();
  if(a==='back'){S.sel=null;return draw()}
  if(a==='sel'){S.sel=t.dataset.u;return draw()}
  if(a==='reload'){await(S.tab==='room'?loadRooms():S.tab==='game'?Promise.all([loadMem(),loadRooms()]):loadMem());return draw()}
  if(['ban','unban','wipe','rkwipe','kill','sweep'].includes(a)&&!twice(t))return;
  S.busy=true;t.disabled=true;
  try{
    if(a==='ban'){await db().doc('bans/'+S.sel).set({t:SV(),why:admWhy(($m('.adm-why')||{}).value)});S.bans[S.sel]={why:admWhy(($m('.adm-why')||{}).value),t:Date.now()};say('이용을 정지했어요')}
    else if(a==='unban'){await db().doc('bans/'+S.sel).delete();delete S.bans[S.sel];say('정지를 풀었어요')}
    else if(a==='rkwipe'){await db().doc('ranks/'+S.sel).delete();say('순위 기록을 지웠어요')}
    else if(a==='wipe'){await db().doc('ranks/'+S.sel).delete().catch(()=>{});await db().doc('dev/'+S.sel).delete().catch(()=>{});await db().doc('saves/'+S.sel).delete();S.rows=S.rows.filter(x=>x.uid!==S.sel);S.sel=null;say('계정 기록을 지웠어요')}
    else if(a==='kill'){await closeRoom(t.dataset.c);await loadRooms();say('방을 닫았어요')}
    else if(a==='sweep'){const now=Date.now(),old=S.rooms.filter(r=>admStale(r.hb,now));for(const r of old)await closeRoom(r.code);await loadRooms();say(`오래된 방 ${old.length}개를 정리했어요`)}
  }catch(x){say(errMsg(x))}
  S.busy=false;draw();
}
function close(){const el=document.getElementById('adm');if(el)el.hidden=true;document.body.style.overflow=''}
window.lsAdmin=async()=>{
  const el=shell();el.hidden=false;document.body.style.overflow='hidden';S.tab='mem';S.sel=null;draw();
  $m('[data-adm=close]').focus();await loadMem();draw();
};
})();
