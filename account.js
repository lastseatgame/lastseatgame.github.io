// 계정: 아이디·비밀번호로 가입·로그인하면 내 기록(전적·게임별·서바이벌)을 계정 saves/{uid}에 올려 폰·PC에서 이어 한다.
// 손님은 지금처럼 이 기기에만 저장. github.io 주소나 ?fb 붙인 주소에서만 켠다(파일로 여는 화면 시험엔 안 뜬다)

// CORE START
const ACC_KEYS=['lastseat_rec','lastseat_games','lastseat_surv_rec','lastseat_surv','lastseat_nick'];
// 닉네임: 한글·영어·숫자 1~6자(좁은 의자 칸에 들어가게, 글자 모양만 허용)
const NICK_RE=/^[가-힣A-Za-z0-9]{1,6}$/;
// 이 기기 기록 L과 계정 기록 R({키:저장 글}) 합치기. R은 바깥에서 온 값이라 하나하나 검사한다.
// 판·우승 수는 큰 쪽, 최고 순위는 작은 쪽(0=없음): 같은 기록이 두 번 더해지지 않는다. 하던 서바이벌은 이 기기 것이 없을 때만 가져온다
// 닉네임은 계정 것이 먼저(다른 기기에서 바꾼 것이 이 기기 옛 이름에 덮이지 않게), 계정에 없을 때만 이 기기 것
function accMerge(L,R,gameIds){
  const obj=s=>{try{const o=JSON.parse(s);return o&&typeof o==='object'&&!Array.isArray(o)?o:{}}catch(e){return{}}};
  const n=v=>Number.isInteger(v)&&v>=0&&v<1e6?v:0;
  const mx=(a,b,ks,best)=>Object.fromEntries(ks.map(k=>{const x=n(a&&a[k]),y=n(b&&b[k]);return[k,k===best?(x&&y?Math.min(x,y):x||y):Math.max(x,y)]}));
  const A=obj(L.lastseat_games),B=obj(R.lastseat_games),g={};
  for(const id of new Set([...Object.keys(A),...Object.keys(B)]))if(gameIds.includes(id))g[id]=mx(A[id],B[id],['p','w','b'],'b');
  // 하던 서바이벌(12-20 대표 「추천대로 고쳐줘」 — 기기 두 대로 진 판 되돌리기 막기): 판마다 id가 있고, 끝난 판 id는 서바이벌 기록 f(최근 20개)에 남는다.
  //  끝난 판은 버린다(단 기록을 끝낸 그 판(rec)은 남김 — 탈락 뒤 관전·결승 결과 화면 도중에 지워지면 「다른 창에서 더 진행」으로 튕겼음, 12-21). 같은 판이 양쪽에 있으면 끝에 더 가까운 쪽(재도전 씀 > 내가 탈락 > 날짜 > 결승 > 1:1 도중 > 떠난 사람 > 결승 판 수, 같으면 이 기기 것)
  const SR=obj(L.lastseat_surv_rec),SR2=obj(R.lastseat_surv_rec),IDR=/^[a-z0-9]{6,16}$/,fl=o=>Array.isArray(o.f)?o.f.filter(x=>IDR.test(x)):[];
  const f=[...new Set([...fl(SR2),...fl(SR)])].slice(-20);
  const run=x=>{if(typeof x!=='string'||x==='null'||x.length>=15000)return null;let o={};try{const y=JSON.parse(x);if(y&&typeof y==='object'&&!Array.isArray(y))o=y}catch(e){}
    return IDR.test(o.id)&&f.includes(o.id)&&o.rec!==true?null:{s:x,o}}; // 끝난 판이면 없는 것으로(읽을 수 없는 글은 예전처럼 그대로 — 서바이벌이 읽을 때 검사)
  // 재도전(retry)은 한 판에 한 번 false→true라 맨 앞(게임 부서 12-20: 없으면 벼랑 끝 탈락 저장이 재도전 성공 저장을 덮음). 1:1 도중(duel)·결승 판 도중(fin.on) 저장은 나가면 진 것으로 치는 판이라(survival.js forfeit) 같은 날 안에서 한 칸 더로 본다
  // (12-21: duel을 탈락 칸에 두었더니 1:1을 이기고 다음 날로 간 판이 15초 동기화 때 서버의 옛 「1:1 도중」 저장에 덮여 튕기고, 이어 하면 이긴 1:1이 패배가 됐음 → 날짜 뒤로)
  // (12-23: 지목 순간부터 duel 저장 — 내가 숨은 방패로 피하면 duel을 지우고 dodge=그날을 남김. 같은 칸으로 쳐서 줄지 않음)
  // (12-21 밤: 재도전 성공 뒤 다음 날 아침 돌아오면 outs에서 'me'가 빠져 수가 줄어 서버 옛 저장이 이겼음 → 떠난 사람 수는 나를 빼고 셈. 이 key는 한 판 안에서 줄면 안 됨)
  const key=o=>{const m=Array.isArray(o.ps)&&o.ps[0]||{},fi=o.fin&&typeof o.fin==='object'?o.fin:{};
    return[o.retry===true?1:0,m.alive===false&&o.back!==true?1:0,n(o.day),o.phase==='final'?1:0,o.duel||(o.dodge&&o.dodge===o.day)?1:0,Array.isArray(o.outs)?o.outs.filter(x=>x!=='me').length:0,n(fi.k)+(fi.on===true?1:0)]};
  const ahead=(x,y)=>{const a=key(x),b=key(y);for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]>b[i];return false};
  const lr=run(L.lastseat_surv),rr=run(R.lastseat_surv);
  const sv=lr&&rr&&IDR.test(lr.o.id)&&lr.o.id===rr.o.id&&ahead(rr.o,lr.o)?rr.s:(lr||rr||{s:null}).s;
  return{lastseat_rec:JSON.stringify(mx(obj(L.lastseat_rec),obj(R.lastseat_rec),['plays','wins','best'],'best')),
    lastseat_games:JSON.stringify(g),
    lastseat_surv_rec:JSON.stringify({...mx(SR,SR2,['p','w','c','b'],'b'),...(f.length?{f}:{})}), // c 공동 우승(12-07 전엔 빠져서 로그인 때 0이 됐음)
    lastseat_surv:sv,
    lastseat_nick:NICK_RE.test(R.lastseat_nick||'')?R.lastseat_nick:NICK_RE.test(L.lastseat_nick||'')?L.lastseat_nick:null};
}
// CORE END

// 내 이름을 닉네임으로(없으면 '나'). 모든 게임이 CAST[0].name을 쓴다
function accName(){let n=null;try{n=localStorage.getItem('lastseat_nick')}catch(e){}CAST[0].name=NICK_RE.test(n||'')?n:'나'}
accName();if(CAST[0].name!=='나'&&!$('#lobby').hidden)lobby();

// ── 마지막에 연 창만 남기기(12-21 대표 「추천대로 진행해줘」) ──
// 창(페이지)마다 새 번호 WID. 같은 브라우저의 새 창은 BroadcastChannel로 알리고(손님 포함, 서버 안 씀), 로그인한 계정의 다른 기기는 dev/{uid}로(아래 claim)
// 밀려난 창은 하던 판·온라인 방을 멈추고 그 뒤로 저장·계정 올리기를 안 한다 → 안내 + 「여기서 계속하기」(누르면 이 창이 다시 지금 창, 반대쪽이 멈춤). 새 창을 막지는 않는다
const WID=Array.from(crypto.getRandomValues(new Uint8Array(10)),b=>'abcdefghijklmnopqrstuvwxyz0123456789'[b%36]).join('');
let lsOff=false;const lsHook={push:null,back:null};// 계정 쪽(아래 IIFE)이 채움: 마지막 저장 올리기·다시 지금 기기 되기
let lsBC=null;try{lsBC=new BroadcastChannel('lastseat-win')}catch(e){}// 없는 옛 브라우저는 창끼리 알림 없음(서바이벌은 gone()이 막음)
// dev: 다른 기기(계정)에서 밀려남 / 아니면 같은 브라우저의 다른 창
function lsStop(dev){
  if(lsOff)return;
  if(dev&&lsHook.push)lsHook.push();// 아직 안 올린 마지막 저장을 한 번(같은 브라우저 창끼리는 저장소가 같아 새 창이 올림)
  lsOff=true;
  let room=false;try{room=!!(window.olOff&&olOff(!dev))}catch(e){}
  try{stopGame()}catch(e){}
  try{lobby()}catch(e){}// 로비 카드가 하던 서바이벌 흐름을 멈춤(SURV.card → run.dead)
  let o=document.getElementById('lsOff');
  if(!o){o=document.createElement('div');o.id='lsOff';o.setAttribute('role','alertdialog');o.setAttribute('aria-modal','true');o.setAttribute('aria-labelledby','lsOffT');document.body.appendChild(o)}
  o.innerHTML=`<div class="box"><h3 id="lsOffT">${dev?'다른 기기에서 이 계정으로 접속했어요':'다른 창에서 게임을 열었어요'}</h3><p class="mu">게임은 마지막에 연 화면 하나에서만 이어져요.${room?' 친구와 하던 방에서는 나왔어요.':''} 여기서 하려면 아래 단추를 눌러 주세요. ${dev?'그 기기는':'다른 창은'} 멈춰요.</p><button class="btn" type="button" id="lsBack">여기서 계속하기</button></div>`;
  for(const e of document.body.children)e.inert=e!==o;// 뒤 화면은 누르거나 키보드로 갈 수 없게
  document.getElementById('lsBack').focus({preventScroll:true});
}
async function lsBack(){
  if(!lsOff)return;lsOff=false;
  const o=document.getElementById('lsOff');if(o)o.remove();for(const e of document.body.children)e.inert=false;
  if(lsBC)lsBC.postMessage(WID);
  accName();lobby();
  if(lsHook.back)await lsHook.back();// 계정: 이 창을 다시 지금 기기로 + 계정 기록을 다시 읽어 합친 뒤 로비를 다시 그림
}
document.head.insertAdjacentHTML('beforeend','<style>#lsOff{position:fixed;inset:0;z-index:100;display:grid;place-items:center;padding:16px;background:rgba(0,0,0,.88)}</style>');
document.addEventListener('click',e=>{if(e.target.closest('#lsBack'))lsBack()});
if(lsBC){lsBC.onmessage=e=>{if(typeof e.data==='string'&&e.data!==WID)lsStop(false)};lsBC.postMessage(WID)}

(()=>{
if(typeof FB_JS==='undefined'||!FB_JS.length)return; // 실제 사이트·?fb만(index.html 머리의 FB_JS)
// apiKey는 비밀번호가 아니라 이 프로젝트 이름표(누구나 볼 수 있음). 읽고 쓰는 권한은 Firestore 보안 규칙(firestore.rules)이 막는다
const FB={apiKey:'AIzaSyDmCfjMQlzAbezrb6C77NvJK617oOwbCb4',authDomain:'last-seat-dd243.firebaseapp.com',projectId:'last-seat-dd243',storageBucket:'last-seat-dd243.firebasestorage.app',messagingSenderId:'122487906860',appId:'1:122487906860:web:6b672eafc0944da624a789'};
// 아이디는 메일 모양으로 바꿔 Firebase 비밀번호 로그인에 쓴다. 비밀번호는 Firebase가 보관하고 이 게임엔 남지 않는다
const ID_RE=/^[a-z0-9]{4,12}$/,idMail=id=>id+'@last-seat-dd243.firebaseapp.com';
// 관리자 계정(bless2002)의 회원 번호: 관리 단추를 보일지만 정한다. 진짜 권한은 firestore.rules의 isAdmin()
const ADMIN='bg8cEZWGK4QqH8Ig6ckZ5x6ua9o1';
let fa=null,db=null,uid='',me='',sent='',mode='in',banned=false,first=true,nw=false,gateOk,dvU=null;
// 초대 링크(?room=)로 온 사람은 가입 창을 닫거나 계정 기록을 다 읽은 뒤에 방에 들어간다(online.js가 기다림 — 닉네임이 보이게)
window.lsGate=new Promise(r=>gateOk=r);
const get=k=>{try{return localStorage.getItem(k)}catch(e){return null}},put=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}};
const local=()=>Object.fromEntries(ACC_KEYS.map(k=>[k,get(k)]));
const accErr=e=>{const c=e&&e.code||'';return /already-in-use/.test(c)?'이미 있는 아이디예요. 다른 아이디를 쓰거나 로그인해 주세요'
  :/invalid-credential|invalid-login|wrong-password|user-not-found|invalid-email/.test(c)?'아이디나 비밀번호가 맞지 않아요'
  :/weak-password|password-does-not-meet/.test(c)?'비밀번호는 6자 이상으로 해 주세요'
  :/too-many-requests/.test(c)?'여러 번 틀려서 잠시 막혔어요. 조금 뒤 다시 해 주세요'
  :/network/.test(c)?'인터넷 연결을 확인해 주세요':'지금은 안 돼요. 조금 뒤 다시 해 주세요'};

document.head.insertAdjacentHTML('beforeend',`<style>
.acct{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:12px;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:var(--card);font-size:13px;color:var(--mu)}
.acct .btn{flex:none;padding:8px 12px;font-size:13px}
.acf label{display:block;margin-top:8px;font-size:13px;color:var(--mu)}
.acf input{display:block;width:100%;margin-top:3px;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:#0b0b0f;color:var(--tx);font-size:16px}
.acf input:focus{outline:2px solid var(--gold);outline-offset:1px}
.acf small{display:block;margin-top:8px;font-size:12px;line-height:1.5;color:var(--mu)}.acf .err{color:var(--red)}
.box .acx .btn{margin-top:0}</style>`);
$('#lobby .hero').insertAdjacentHTML('afterend','<div class="acct"><span id="acTx" role="status"></span><button class="btn ghost" id="acAdm" type="button" hidden>관리</button><button class="btn ghost" id="acBtn" type="button">로그인 · 가입</button></div>');
function ui(msg){$('#acTx').textContent=msg||(uid?`${CAST[0].name!=='나'?CAST[0].name+'님':'아이디 '+me} · 기록이 계정에 저장돼요`:'손님 · 기록이 이 기기에만 저장돼요');$('#acBtn').textContent=uid?'내 계정':'로그인 · 가입';$('#acAdm').hidden=!(uid&&uid===ADMIN)}

// 바뀐 기록만 계정에 쓴다(15초마다·화면을 떠날 때). 같은 글이면 안 쓴다 → 무료 한도 아낌
// 올리기 전에 서버 기록을 읽어 합친다(12-18 점검: 두 기기로 로그인하면 늦게 쓴 기기가 d를 통째로 덮어 기록이 줄었음). 못 읽으면 이번엔 안 씀(이 기기 기록은 남음)
// 진행 중 저장(lastseat_surv)은 이 기기에 판이 있을 때만 합친다(같은 판이면 끝에 가까운 쪽, 끝난 판은 버림 — 다른 기기에서 진 판을 여기서 다시 못 하게), 닉네임은 이 기기 것이 새것(바꾼 이름이 되돌아가지 않게). 겹쳐 불려도 차례로
let pq=Promise.resolve(),upS=null;
// 합치기: 서버의 하던 판이 이 화면이 마지막으로 올린 그대로면 다른 기기가 안 건드린 것 → 이 기기 것이 늘 새것(합치기 순서가 어긋나도 한 기기 플레이는 안 튕김, 12-21)
const mg=(L,r)=>{const m=accMerge(L,r,PLAN.map(x=>x.id));if(L.lastseat_surv&&upS!==null&&r.lastseat_surv===upS)m.lastseat_surv=L.lastseat_surv;return m};
// fin: 다른 기기에 밀려나며 하는 마지막 올리기(lsStop) — 밀려난 뒤(lsOff)엔 이것 말고는 안 올린다
function push(fin){return pq=pq.then(()=>push1(fin),()=>push1(fin))}
// 서버 저장 문서 → 기록 묶음(바깥에서 온 값이라 모양 검사)
const sv2r=s=>{try{const o=s.exists&&typeof s.data().d==='string'?JSON.parse(s.data().d):{};if(o&&typeof o==='object'&&!Array.isArray(o))return o}catch(e){}return{}};
// 돌려주는 값: 계정에 다 올라가 있으면 true, 못 올렸으면 false(로그아웃이 이걸 보고 기록을 지울지 정함, 12-23 감사 7번)
async function push1(fin){
  const d0=JSON.stringify(local());
  if(!uid||lsOff&&!fin)return false;
  if(d0===sent||d0.length>20000)return true;// shortcut: 2만 자 넘으면 안 올림, 기록 종류가 늘면 나눠 저장
  const u=uid;let s;try{s=await db.doc('saves/'+u).get()}catch(e){return false}
  if(uid!==u)return false;
  const r=sv2r(s);
  const L=local(),m=mg(L,r);if(!L.lastseat_surv)m.lastseat_surv=null;if(NICK_RE.test(L.lastseat_nick||''))m.lastseat_nick=L.lastseat_nick; // 이 기기에 판이 없으면 서버 것을 안 가져옴(끝낸 판이 되살아나지 않게) — 가져오기는 로그인 때만
  for(const k of ACC_KEYS)put(k,m[k]);
  const d=JSON.stringify(local());nw=!s.exists;
  if(d.length>20000)return true;
  // id: 관리자 회원 목록에 보일 로그인 아이디(규칙이 진짜 로그인 아이디와 같은지 검사). t는 게임을 열 때마다 첫 저장이 늘 쓰여 관리자 '최근 접속'이 된다
  // c 가입 시각: 계정 문서를 처음 만들 때만(규칙도 그때만 받음). merge라 앞서 쓴 c가 지워지지 않는다
  const V=firebase.firestore.FieldValue.serverTimestamp,w={d,...(ID_RE.test(me)?{id:me}:{}),t:V(),...(nw?{c:V()}:{})};
  sent=d;const s1=get('lastseat_surv');return db.doc('saves/'+u).set(w,{merge:true}).then(()=>{nw=false;upS=s1;return true},()=>{sent='';return false});
}
// 로그인되면 계정 기록을 먼저 읽어 합친 뒤에만 올린다. 못 읽으면 덮어쓰지 않게 연결하지 않는다
async function useAcc(u){
  if(lsOff)return;// 밀려난 창: 같은 브라우저 다른 창의 로그인·로그아웃은 「여기서 계속하기」 때 다시 읽는다(lsHook.back)
  if(dvU){dvU();dvU=null}
  uid='';sent='';upS=null;const f=first;first=false;
  if(!u||u.isAnonymous){me='';const m=banned?'이용이 정지된 계정이에요 · 손님으로는 할 수 있어요':'';banned=false;ui(m);if(f)m?gateOk():ask();return}
  me=(u.email||'').split('@')[0];ui('계정 기록을 불러오는 중…');
  // 관리자가 정지한 계정은 기록을 합치거나 올리지 않고 로그아웃한다(못 읽으면 정지 아님으로 본다 — 온라인 방은 규칙이 따로 막음)
  // 정지 여부와 저장 기록을 같이 읽는다(차례로 읽으면 서버 왕복이 한 번 더). 정지면 읽은 기록은 버린다
  const [bn,s]=await Promise.all([db.doc('bans/'+u.uid).get().catch(()=>null),db.doc('saves/'+u.uid).get().catch(e=>({err:e}))]);
  if(lsOff)return;// 읽는 사이 밀려남 → 이 창은 지금 기기가 되지 않는다(여기서 계속하기 때 다시)
  if(bn&&bn.exists){banned=true;me='';gateOk();try{await fa.signOut()}catch(x){}return}
  try{
    if(s.err)throw s.err;nw=!s.exists;const r=s.exists&&typeof s.data().d==='string'?JSON.parse(s.data().d):{};
    const m=accMerge(local(),r&&typeof r==='object'?r:{},PLAN.map(x=>x.id));for(const k of ACC_KEYS)put(k,m[k]);accName();
  }catch(e){gateOk();return ui('계정에 연결하지 못했어요 · 이 기기에만 저장돼요 · 다시 열면 연결돼요')}
  uid=u.uid;ui();push();gateOk();claim(uid);
  if(!$('#lobby').hidden)lobby();
}
// 이 창을 이 계정의 「지금 기기」로: dev/{uid} {s:창 번호, t}를 쓰고 그 작은 문서만 지켜본다(saves를 지켜보면 15초 저장마다 읽기가 생김 — 무료 한도).
// 다른 번호가 오면 밀려남. 규칙 게시 전(쓰기 거절)이면 지켜보지 않고 조용히 꺼짐(지금처럼 동작)
// 5초 뒤 계정 기록을 한 번 더 읽어 합친다: 밀려난 기기가 멈추며 올린 마지막 저장(1:1 도중 저장이 안 오면 기기 바꿔 1:1 피하기가 됨)
function claim(u){
  db.doc('dev/'+u).set({s:WID,t:firebase.firestore.FieldValue.serverTimestamp()}).then(()=>{
    if(uid!==u||lsOff||dvU)return;
    dvU=db.doc('dev/'+u).onSnapshot(s=>{const d=s.exists?s.data():null;if(d&&d.s!==WID&&uid===u)lsStop(true)},()=>{dvU=null});
    setTimeout(()=>pull(u),5000);
  },()=>{});
}
// 로그인 때와 같은 합치기. 바뀐 게 있고 로비면 다시 그림(서바이벌 카드 「이어 하기」가 앞선 판으로)
async function pull(u){
  if(uid!==u||lsOff)return;let s;try{s=await db.doc('saves/'+u).get()}catch(e){return}
  if(uid!==u||lsOff)return;
  const L=JSON.stringify(local()),m=mg(local(),sv2r(s));for(const k of ACC_KEYS)put(k,m[k]);
  if(JSON.stringify(local())!==L){accName();if(!$('#lobby').hidden)lobby()}
}
lsHook.push=()=>push(1);
lsHook.back=()=>fa&&useAcc(fa.currentUser);
// 처음 열었을 때 로그인 안 했으면 탭마다 한 번 가입 창을 먼저 띄운다(12-07 대표: 가입하는 줄 몰라 손님으로만 함).
// 오프닝 연출이 끝난 뒤, 로비에서 다른 창이 없을 때만. 창이 닫히면 초대 링크 입장을 풀어 준다(로그인했으면 계정 기록을 다 읽은 뒤 useAcc가 푼다)
// 12-18: 게임 설명 창(?play= 바로 하기)이 떠 있으면 닫힐 때까지 기다린다. 판·다른 창 때문에 못 띄우면 초대 입장은 먼저 풀고, 로비가 비면 그때 띄운다.
// 로그인 없이 닫으면(손님으로) 3일 동안은 새 탭에서도 안 띄운다(ls_acg = 닫은 시각)
const AC_REST=3*864e5;
function ask(){
  let seen=null,rest=false;try{seen=sessionStorage.getItem('ls_ac');sessionStorage.setItem('ls_ac','1');rest=Date.now()-(+localStorage.getItem('ls_acg')||0)<AC_REST}catch(e){}
  if(seen||rest||(typeof AUTO!=='undefined'&&AUTO))return gateOk();
  const go=()=>{const t=setInterval(()=>{if(!$('#op').hidden||!$('#intro').hidden)return;
    if(uid){clearInterval(t);return gateOk()}
    if($('#lobby').hidden||!$('#dlg').hidden)return gateOk();
    clearInterval(t);open('up',1);const w=setInterval(()=>{if(!$('#dlg').hidden)return;clearInterval(w);const u=fa.currentUser;if(!u||u.isAnonymous){try{localStorage.setItem('ls_acg',String(Date.now()))}catch(e){}gateOk()}},300)},300)};
  if(typeof PLAY!=='undefined'&&PLAY&&typeof GREADY!=='undefined')GREADY.then(()=>setTimeout(go,0));else go(); // 바로 하기: 게임 파일이 와서 설명 창이 열린 뒤부터 센다
}
function open(m,w){
  mode=m;
  if(m==='me')return openDlg(`<h3>내 계정</h3><p class="mu">아이디 <b>${esc(me)}</b>로 로그인 중이에요. 다른 기기에서 이 아이디로 로그인하면 기록이 이어져요.</p>
<form class="acf acn" novalidate><label>닉네임<input name="nick" maxlength="6" autocomplete="off" value="${esc(CAST[0].name==='나'?'':CAST[0].name)}" placeholder="한글·영어·숫자 1~6자"></label><small class="err" role="alert"></small><button class="btn" type="submit">닉네임 바꾸기</button></form>
<div class="two acx" style="margin-top:10px"><button class="btn ghost" data-ac="out">로그아웃</button><button class="btn ghost" data-ac="del">계정 삭제</button></div><button class="btn ghost" data-close style="margin-top:8px">닫기</button>`);
  if(m==='del')return openDlg(`<h3>계정을 지울까요?</h3><p class="mu">계정과 계정에 저장된 기록이 지워지고 되돌릴 수 없어요. 이 기기의 기록은 남아요.</p><button class="btn" data-ac="del2">계정 지우기</button><button class="btn ghost" data-close style="margin-top:8px">그만두기</button>`);
  const up=m==='up';
  openDlg(`<h3>${w?'가입하고 시작해요':up?'가입하기':'로그인'}</h3><p class="mu">${w?'가입하면 <b>전체 순위</b>에 이름이 오르고, 기록이 <span style="white-space:nowrap">폰·PC</span> 어디서든 이어져요. 아이디·비밀번호·닉네임만 정하면 끝나요.'+(/[?&]room=/.test(location.search)?' 창을 닫으면 초대받은 방으로 들어가요.':''):up?'지금 기록이 그대로 계정에 올라가요.':'로그인하면 이 기기 기록과 합쳐서 폰과 PC 어디서든 이어져요.'}</p>
<form class="acf" novalidate><label>아이디<input name="username" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="12" placeholder="영어 소문자·숫자 4~12자"></label>
<label>비밀번호<input name="password" type="password" autocomplete="${up?'new-password':'current-password'}" maxlength="64" placeholder="6자 이상"></label>
${up?`<label>비밀번호 확인<input name="password2" type="password" autocomplete="new-password" maxlength="64" placeholder="한 번 더"></label>
<label>닉네임<input name="nick" maxlength="6" autocomplete="off" placeholder="한글·영어·숫자 1~6자"></label>`:''}
${up?'<small>비밀번호는 잊으면 찾을 수 없어요. 구글 Firebase가 암호로 보관하고, 게임엔 아이디·닉네임·기록만 남아요.</small>':''}<small class="err" role="alert"></small>
<button class="btn" type="submit">${up?'가입하기':'로그인'}</button></form>
<div class="two acx"><button class="btn ghost" data-ac="${up?'in':'up'}">${up?'계정 있어요':'처음이에요'}</button><button class="btn ghost" data-close>${w?'손님으로 할게요':'닫기'}</button></div>`);
  if(!w)$('#box input').focus();// 처음 뜨는 창은 폰 자판이 바로 올라와 화면을 가리지 않게
}
document.addEventListener('click',async e=>{
  const t=e.target.closest('#acBtn,#acAdm,[data-ac]');if(!t)return;const a=t.dataset.ac;
  if(t.id==='acAdm'){if(uid!==ADMIN)return;if(!window.lsAdmin){t.disabled=true;try{await new Promise((ok,no)=>{const x=document.createElement('script');x.src='admin.js?v=20261221c';x.onload=ok;x.onerror=no;document.head.appendChild(x)})}catch(x){}t.disabled=false}if(window.lsAdmin)window.lsAdmin();return}
  if(t.id==='acBtn'){if(fa)open(uid?'me':'in');return}
  if(a==='in'||a==='up'||a==='del')return open(a);
  t.disabled=true;
  if(a==='out'){
    // 마지막 기록을 계정에 쓰고 끊은 뒤, 이 기기는 손님 기록(0)부터. 다음 사람이 로그인해도 섞이지 않게
    // 못 올렸으면(인터넷 끊김) 로그아웃하지 않는다 — 지우면 계정에 없는 기록이 사라짐(12-23 감사 7번). 응답 없는 인터넷은 8초 넘으면 못 올린 것으로(12-23)
    if(!await Promise.race([push(),new Promise(r=>setTimeout(r,8000,false))])){t.disabled=false;return openDlg('<h3>인터넷 연결을 확인해 주세요</h3><p class="mu">아직 계정에 못 올린 기록이 있어서 로그아웃하지 않았어요.</p><button class="btn" data-close>확인</button>')}
    uid='';try{await fa.signOut()}catch(x){}
    for(const k of ACC_KEYS)put(k,null);accName();closeDlg();lobby();
  }else if(a==='del2'){
    // 아무것도 지우기 전에 최근 로그인인지 먼저 본다(12-18 점검: 계정 지우기가 recent-login으로 막혀도 순위는 이미 지워져 있었음)
    // Firebase 문서는 '최근'을 몇 분인지 밝히지 않음(세션 쿠키 예시가 5분) → 지우는 데 걸리는 시간까지 넉넉히 4분 안으로 본다
    const u=fa.currentUser;let at=NaN;try{at=Date.parse((await u.getIdTokenResult()).authTime)}catch(x){}
    if(!Number.isFinite(at))at=Date.parse(u.metadata&&u.metadata.lastSignInTime);
    if(!(Date.now()-at<240000))return openDlg('<h3>다시 로그인한 뒤 지워 주세요</h3><p class="mu">보안을 위해 로그아웃한 뒤 다시 로그인하고, 4분 안에 지워 주세요. 아직 아무것도 지우지 않았어요.</p><button class="btn" data-close>확인</button>');
    const keep=uid;uid='';
    try{if(dvU){dvU();dvU=null}await db.doc('ranks/'+u.uid).delete().catch(()=>{});await db.doc('dev/'+u.uid).delete().catch(()=>{});if(window.RANK)RANK.drop();await db.doc('saves/'+u.uid).delete();await u.delete();closeDlg()}
    catch(x){uid=keep;sent='';claim(keep);openDlg(`<h3>지금은 못 지웠어요</h3><p class="mu">${/recent-login/.test(x&&x.code)?'보안을 위해 로그아웃한 뒤 다시 로그인하고 지워 주세요.':'인터넷 연결을 확인하고 다시 해 주세요.'}</p><button class="btn" data-close>확인</button>`)}
  }
});
// 봇·딜러와 헷갈리는 이름은 막는다
const nickErr=n=>!NICK_RE.test(n)?'닉네임은 띄어쓰기·기호 없이 한글·영어·숫자 1~6자로 해 주세요':['나','당신','딜러',...BOTS.map(x=>x.name)].includes(n)?'봇·딜러와 같은 이름은 쓸 수 없어요':'';
document.addEventListener('submit',async e=>{
  const f=e.target.closest('.acf');if(!f)return;e.preventDefault();
  // 바깥에서 들어오는 글이라 모양을 먼저 검사한다
  const v=n=>(f.querySelector(`[name=${n}]`)||{}).value||'',b=f.querySelector('[type=submit]'),err=s=>{f.querySelector('.err').textContent=s};
  if(f.classList.contains('acn')){// 닉네임 바꾸기: 계정에 바로 올린다
    const nk=v('nick').trim(),x=nickErr(nk);if(x)return err(x);
    put('lastseat_nick',nk);accName();push();if(window.RANK)RANK.flush();closeDlg();lobby();ui();return;
  }
  const id=v('username').trim().toLowerCase(),pw=v('password'),up=mode==='up';
  if(!ID_RE.test(id))return err('아이디는 영어 소문자·숫자 4~12자로 해 주세요');
  if(pw.length<6||pw.length>64)return err('비밀번호는 6~64자로 해 주세요');
  const nk=v('nick').trim();
  if(up&&pw!==v('password2'))return err('두 비밀번호가 서로 달라요');
  if(up&&nickErr(nk))return err(nickErr(nk));
  if(!fa)return err('아직 연결 중이에요. 잠시 뒤 다시 눌러 주세요');
  b.disabled=true;b.textContent='잠시만요…';err('');
  // 가입은 닉네임을 먼저 이 기기에 두고(가입 직후 계정에 함께 올라감), 실패하면 되돌린다
  const old=get('lastseat_nick');if(up){put('lastseat_nick',nk);accName()}
  try{await(up?fa.createUserWithEmailAndPassword(idMail(id),pw):fa.signInWithEmailAndPassword(idMail(id),pw));closeDlg()}
  catch(x){if(up){put('lastseat_nick',old);accName()}err(accErr(x));b.disabled=false;b.textContent=up?'가입하기':'로그인'}
});
ui();
// async=false: 셋을 같이 받으면서도 넣은 순서대로 실행한다(app이 먼저여야 auth·firestore가 붙음). 머리에서 미리 받아 둔 것을 그대로 씀
const ld=u=>new Promise((ok,no)=>{const e=document.createElement('script');e.src=u;e.async=false;e.onload=ok;e.onerror=no;document.head.appendChild(e)});
(async()=>{try{
  await Promise.all(FB_JS.map(ld));
  const app=firebase.initializeApp(FB);fa=app.auth();db=app.firestore();fa.onAuthStateChanged(useAcc);
  setInterval(push,15000);document.addEventListener('visibilitychange',()=>{if(document.hidden)push()});
}catch(e){gateOk();ui('계정에 연결하지 못했어요 · 이 기기에만 저장돼요');$('#acBtn').hidden=true}})();
})();
