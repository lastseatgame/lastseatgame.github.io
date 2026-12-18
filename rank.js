// 전체 순위 「시즌 1」(대표 12-07 '추천대로'): 가입한 사람(아이디·비밀번호 로그인)만. 12-07 대표 '기존 기록도 순위에' → 계정 저장본의 예전 기록을 한 번 옮김(sim/rank-import.js)
//  서버 칸 ranks/{uid}: nm 닉네임 · sp/sw 서바이벌 판/우승(공동 우승 포함) · gp/gw 연습장 판/1등(마지막 의자·재도전 퍼즐 포함) · t 쓴 시각
//  규칙(firestore.rules)이 한 번에 판 +1·우승 +1, 30초에 한 번만 허락 → 끝난 판은 이 기기에 쌓아 두었다가 하나씩 올린다
//  손님 판·서바이벌 속 미니게임·화면 시험(?auto)은 세지 않는다. 온라인 판은 센다(12-18 대표 '온라인판도 순위에 들어가게 하자' — 마지막 의자·일곱 밤은 online.js vEnd·s7End, 단독 게임·퍼즐 겨루기는 gameResult). ?rkfake = 파이어베이스 없이 가짜 순위(화면 시험)
// CORE START — 화면과 상관없는 계산·검사(시험 sim/rank.test.js)
const RK_TABS=[['sw','서바이벌 우승'],['sr','서바이벌 승률'],['gr','게임 승률']],RK_MIN={sr:3,gr:10},RK_TOP=50,RK_POOL=100,RK_GAP=31000;
const rkInt=v=>Number.isInteger(v)&&v>=0&&v<=100000;
// 서버에서 온 칸은 규칙을 통과했어도 다시 검사한다(남이 쓴 글). 이상하면 버림
function rkRow(id,d){
  if(!d||typeof d!=='object'||typeof id!=='string'||!/^[A-Za-z0-9]{1,128}$/.test(id)||typeof d.nm!=='string'||!/^[가-힣A-Za-z0-9]{1,6}$/.test(d.nm))return null;
  for(const k of['sp','sw','gp','gw'])if(!rkInt(d[k]))return null;
  if(d.sw>d.sp||d.gw>d.gp)return null;
  return{id,nm:d.nm,sp:d.sp,sw:d.sw,gp:d.gp,gw:d.gw};
}
// 한 번 쓸 때 늘 수 있는 만큼(firestore.rules rankStep과 같게 고친다): 판 0~1, 우승은 그 판만큼
function rkStep(o,n){const d=k=>n[k]-o[k];return d('sp')>=0&&d('sp')<=1&&d('gp')>=0&&d('gp')<=1&&d('sw')>=0&&d('sw')<=d('sp')&&d('gw')>=0&&d('gw')<=d('gp')}
// 쌓인 판 q에서 이번에 올릴 칸: 서바이벌·연습장 한 판씩(우승도 같이). 올릴 게 없으면 null
function rkNext(cur,q){
  const c=cur||{sp:0,sw:0,gp:0,gw:0},ds=Math.min(1,q.sp),dg=Math.min(1,q.gp),ws=ds&&q.sw>0?1:0,wg=dg&&q.gw>0?1:0;
  if(!ds&&!dg)return null;
  return{sp:c.sp+ds,sw:c.sw+ws,gp:c.gp+dg,gw:c.gw+wg};
}
// 쌓인 판 검사(이 기기 저장소에서 읽은 것): 이상하면 비운다
function rkQ(o,u){return o&&o.u===u&&rkInt(o.sp)&&rkInt(o.sw)&&rkInt(o.gp)&&rkInt(o.gw)&&o.sw<=o.sp&&o.gw<=o.gp?o:{u,sp:0,sw:0,gp:0,gw:0}}
const rkVal=(t,r)=>t==='sw'?r.sw:t==='sr'?r.sw/r.sp:r.gw/r.gp;
// 탭별 순위: 우승 수(같으면 판 적은 쪽) · 승률(RK_MIN판 이상, 같으면 판 많은 쪽 — 대표 12-07 '기준 낮춰줘'로 10·20 → 3·10). 값이 같으면 같은 등수
function rkSort(rows,t){
  const n=r=>t==='gr'?r.gp:r.sp,ok=rows.filter(r=>t==='sw'?r.sw>0:n(r)>=RK_MIN[t]);
  ok.sort((a,b)=>rkVal(t,b)-rkVal(t,a)||(t==='sw'?n(a)-n(b):n(b)-n(a))||(a.nm<b.nm?-1:a.nm>b.nm?1:0));
  const out=ok.slice(0,RK_TOP);out.forEach((r,i)=>{r.rk=i&&rkVal(t,out[i-1])===rkVal(t,r)?out[i-1].rk:i+1});return out;
}
const rkPct=v=>(Math.round(v*1000)/10)+'%';
// CORE END

(()=>{
const FAKE=/[?&]rkfake\b/.test(location.search);
if(!FAKE&&!/github\.io$/.test(location.hostname)&&!/[?&]fb\b/.test(location.search))return;
const QK='lastseat_rank_q',get=k=>{try{return localStorage.getItem(k)}catch(e){return null}},put=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
const nick=()=>CAST[0].name!=='나'&&/^[가-힣A-Za-z0-9]{1,6}$/.test(CAST[0].name)?CAST[0].name:'';

// 서버(파이어베이스 호환판, account.js가 켠 앱) 또는 가짜. 가짜는 규칙(판 +1·30초)을 흉내 내 쌓기·나눠 올리기를 시험한다
const SRC=FAKE?(()=>{
  const F=window.RKF={gap:30000,rows:{},t:{},writes:0},R=rng(7),nm=['민지','Alex77','하늘','준호','세라','Kai','도윤','루비','지안','Max9','서연','태오','유나','Leo','하람','미르','소이','Jin','다온','레아'];
  for(let i=0;i<64;i++){const sp=Math.floor(R()*40),gp=Math.floor(R()*90);F.rows['fake'+i]={nm:nm[i%nm.length]+(i>=nm.length?Math.floor(i/nm.length):''),sp,sw:Math.floor(sp*R()*.45),gp,gw:Math.floor(gp*R()*.6)}}
  const rows=()=>Object.entries(F.rows).map(([id,d])=>rkRow(id,d)).filter(Boolean);
  return{uid:()=>'fakeme',ready:()=>Promise.resolve(),
    top:(f,n)=>new Promise(r=>setTimeout(()=>r(rows().sort((a,b)=>b[f]-a[f]).slice(0,n)),120)),
    mine:u=>Promise.resolve(F.rows[u]?rkRow(u,F.rows[u]):null),
    put:(u,d)=>new Promise((ok,no)=>setTimeout(()=>{const o=F.rows[u],now=Date.now();
      if(!rkRow(u,d)||!rkStep(o||{sp:0,sw:0,gp:0,gw:0},d)||(o&&now-F.t[u]<F.gap))return no({code:'permission-denied'});
      F.rows[u]={...d};F.t[u]=now;F.writes++;ok()},60))};
})():{
  uid(){const u=window.firebase&&firebase.apps&&firebase.apps.length&&firebase.auth().currentUser;return u&&!u.isAnonymous&&u.providerData.some(p=>p.providerId==='password')?u.uid:''},
  async ready(){for(let i=0;i<75&&!(window.firebase&&firebase.apps&&firebase.apps.length);i++)await new Promise(r=>setTimeout(r,200));if(!(window.firebase&&firebase.apps&&firebase.apps.length))throw new Error('no firebase')},
  top:(f,n)=>firebase.firestore().collection('ranks').orderBy(f,'desc').limit(n).get().then(s=>s.docs.map(d=>rkRow(d.id,d.data())).filter(Boolean)),
  mine:u=>firebase.firestore().doc('ranks/'+u).get().then(s=>s.exists?rkRow(u,s.data()):null),
  put:(u,d)=>firebase.firestore().doc('ranks/'+u).set({...d,t:firebase.firestore.FieldValue.serverTimestamp()})
};

// ── 끝난 판 쌓기 → 30초에 한 칸씩 올리기 ──
let cur,curU='',busy=false,timer=0,last=0,fails=0;
const q=()=>{let o=null;try{o=JSON.parse(get(QK)||'null')}catch(e){}return rkQ(o,SRC.uid())};
async function flush(){
  const u=SRC.uid(),nm=nick();if(busy||!u||!nm)return;
  clearTimeout(timer);const w=last+RK_GAP-Date.now();if(w>0){timer=setTimeout(flush,w);return}
  busy=true;let more=false;
  try{
    if(curU!==u){cur=await SRC.mine(u);curU=u}
    const o=q(),nx=rkNext(cur,o);
    if(nx||(cur&&cur.nm!==nm)){
      const c=cur||{sp:0,sw:0,gp:0,gw:0},d={nm,...(nx||{sp:c.sp,sw:c.sw,gp:c.gp,gw:c.gw})};
      await SRC.put(u,d);last=Date.now();cur={id:u,...d};fails=0;
      // 쓰는 동안 끝난 판이 더 쌓였을 수 있어 다시 읽고 올린 만큼만 뺀다
      const n=q();n.sp-=d.sp-c.sp;n.sw-=d.sw-c.sw;n.gp-=d.gp-c.gp;n.gw-=d.gw-c.gw;put(QK,JSON.stringify(rkQ(n,u)));
    }
    const r=q();more=r.sp>0||r.gp>0;
  }catch(e){curU='';last=Date.now();more=++fails<4} // 규칙에 막힘(30초 안·다른 기기와 엇갈림) → 다시 읽고 나중에. 네 번 연속이면 다음 판까지 쉼
  finally{busy=false}
  if(more)timer=setTimeout(flush,RK_GAP);
}
window.RANK={
  // k: 's' 서바이벌 · 'g' 연습장, w: 우승(1등)
  add(k,w){if(AUTO&&!FAKE)return;const u=SRC.uid();if(!u||(k!=='s'&&k!=='g'))return;const o=q();o[k+'p']++;if(w)o[k+'w']++;put(QK,JSON.stringify(o));fails=0;flush()},
  flush,
  drop(){cur=undefined;curU=''} // 계정 삭제 뒤
};
SRC.ready().then(()=>FAKE?flush():firebase.auth().onAuthStateChanged(()=>{curU='';flush()})).catch(()=>{});

// ── 화면: 로비 카드 + 순위 화면 ──
document.head.insertAdjacentHTML('beforeend',`<style>
.rkc p{margin:0 0 12px;font-size:13px;line-height:1.55;color:var(--mu)}.rkc .btn{width:100%}
#rank .tabs{grid-template-columns:repeat(3,minmax(0,1fr))}#rank .tab{min-height:44px}
.rkinfo{margin:4px 2px 12px;font-size:12px;line-height:1.5;color:var(--mu)}
.rkl{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:minmax(0,1fr);gap:6px}
.rkr{display:flex;align-items:center;gap:10px;min-height:58px;padding:8px 12px 8px 4px;border:1px solid rgba(203,165,94,.18);border-radius:6px;background:rgba(0,0,0,.25)}
.rkr.me{border-color:rgba(214,170,92,.75);background:rgba(214,170,92,.08)}
.rkr .no{flex:none;width:34px;text-align:center;font-size:15px;font-weight:900;color:var(--mu);font-variant-numeric:tabular-nums}
.rkr .no.t1{color:#f3d58f;font-size:18px}.rkr .no.t2{color:#d9dde2;font-size:17px}.rkr .no.t3{color:#d6a074;font-size:16px}
.rkr .nm{flex:1;min-width:0}.rkr .nm b{display:block;font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rkr .nm small{display:block;margin-top:1px;font-size:12px;color:var(--mu);font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rkr .v{flex:none;font-size:17px;font-weight:900;color:var(--gold2);font-variant-numeric:tabular-nums}
.rkr em{margin-left:6px;padding:1px 6px;border-radius:4px;background:var(--gold2);color:#1b1407;font-size:11px;font-style:normal;font-weight:800;vertical-align:2px}
.rkme:not(:empty){margin-bottom:14px}.rkme .rkh{margin:0 2px 6px;font-size:12px;font-weight:800;letter-spacing:.08em;color:var(--gold)}
.rkbox{padding:14px 12px;border:1px dashed rgba(203,165,94,.38);border-radius:6px;font-size:13px;line-height:1.55;color:var(--mu);text-align:center}.rkbox .btn{width:100%;margin-top:10px}
</style>`);
$('#lobby .main-sv').insertAdjacentHTML('afterend',`<div class="sec rkc frame"><h2>전체 순위</h2><p>가입한 사람들의 서바이벌 우승·승률과 연습장 승률을 겨뤄요. 시즌 1 · 계정에 저장된 예전 기록까지 합쳤어요.</p><button class="btn ghost" id="rkGo" type="button">순위 보기</button></div>`);
$('#game').insertAdjacentHTML('beforebegin',`<section id="rank" class="screen" hidden>
<div class="top"><button class="ib" id="rkBack" type="button" aria-label="로비로">←</button><div class="ttl">전체 순위</div><span class="pill">SEASON 1</span></div>
<div class="tabs" role="group" aria-label="순위 종류">${RK_TABS.map(([k,t],i)=>`<button class="tab" type="button" data-rk="${k}" aria-pressed="${!i}">${t}</button>`).join('')}</div>
<p class="rkinfo" id="rkInfo"></p><div class="rkme" id="rkMe"></div><ol class="rkl" id="rkList" aria-live="polite"></ol></section>`);

const COL=['#ecd29a','#d257a3','#5587dc','#b59bf6','#f29011','#52bf79','#e44e35','#56f0ff']; // 캐릭터 8색과 같은 묶음(서로 잘 구분됨)
const col=id=>{let h=0;for(const ch of id)h=(h*31+ch.charCodeAt(0))>>>0;return COL[h%COL.length]};
const INFO={sw:'서바이벌 우승 횟수 순서예요. 같으면 판을 적게 한 사람이 위예요.',sr:`서바이벌을 ${RK_MIN.sr}판 이상 한 사람의 우승 비율이에요.`,gr:`연습장 게임을 ${RK_MIN.gr}판 이상 한 사람의 1등 비율이에요(마지막 의자·퍼즐 포함).`};
const line=(t,r)=>t==='sw'?[`우승 ${r.sw}`,`서바이벌 ${r.sp}판`]:t==='sr'?[r.sp?rkPct(r.sw/r.sp):'–',`우승 ${r.sw} · ${r.sp}판`]:[r.gp?rkPct(r.gw/r.gp):'–',`1등 ${r.gw} · ${r.gp}판`];
const row=(t,r,me)=>{const[v,s]=line(t,r);return`<li class="rkr${me?' me':''}"><span class="no${r.rk&&r.rk<=3?' t'+r.rk:''}">${r.rk||'–'}</span>${mono({name:r.nm,c:col(r.id)})}<span class="nm"><b>${esc(r.nm)}${me?'<em>나</em>':''}</b><small>${s}</small></span><span class="v">${v}</span></li>`};
let tab='sw',seq=0;
// 탭별 순위를 5분 동안 이 기기에 보관(12-18 점검: 새로 고침·다시 열기마다 최대 100건을 다시 읽었음). 이 기기 저장소도 바깥 입력이라 rkRow로 다시 검사
const CK='lastseat_rank_c_',cGet=t=>{try{const o=JSON.parse(get(CK+t)||'null'),age=o&&Date.now()-o.at;
  if(!o||!Array.isArray(o.rows)||o.rows.length>RK_POOL||!(age>=0&&age<=300000))return null;return{rows:rkSort(o.rows.map(r=>r&&rkRow(r.id,r)).filter(Boolean),t),at:o.at}}catch(e){return null}},
  cDrop=t=>{try{localStorage.removeItem(CK+t)}catch(e){}};
async function load(t){
  tab=t;const my=++seq;
  for(const b of document.querySelectorAll('[data-rk]'))b.setAttribute('aria-pressed',b.dataset.rk===t);
  $('#rkInfo').textContent=INFO[t];
  const c=cGet(t),fresh=!!c; // 5분 안에 다시 보면 서버를 안 읽음(무료 하루 읽기 5만 건 — 한 번 열 때 최대 100건)
  if(!fresh){$('#rkList').innerHTML='<li class="rkbox">순위를 불러오는 중…</li>';$('#rkMe').innerHTML=''}
  let rows,mine=null;const u=SRC.uid();
  try{
    await SRC.ready();
    // shortcut: 승률은 판 많은 100명 안에서만 셈, 가입자가 수백 명 넘으면 서버 계산(유료 요금제)으로
    rows=fresh?c.rows:rkSort(await SRC.top(t==='sw'?'sw':t==='sr'?'sp':'gp',t==='sw'?RK_TOP:RK_POOL),t);
    if(!fresh)put(CK+t,JSON.stringify({at:Date.now(),rows:rows.map(({id,nm,sp,sw,gp,gw})=>({id,nm,sp,sw,gp,gw}))}));
    if(u&&!rows.some(r=>r.id===u))mine=await SRC.mine(u).catch(()=>null);
  }catch(e){if(my===seq){$('#rkList').innerHTML='<li class="rkbox">순위를 불러오지 못했어요.<button class="btn ghost" type="button" data-rk="'+t+'">다시 불러오기</button></li>';$('#rkMe').innerHTML=''}return}
  if(my!==seq)return;
  $('#rkList').innerHTML=rows.length?rows.map(r=>row(t,r,r.id===u)).join(''):`<li class="rkbox">${t==='sw'?'아직 우승한 사람이 없어요. 첫 우승자가 되어 보세요.':`아직 ${t==='sr'?'서바이벌을 '+RK_MIN.sr:'연습장 게임을 '+RK_MIN.gr}판 이상 한 사람이 없어요.`}</li>`;
  let me='';
  if(!u)me=`<div class="rkbox">가입하면 내 기록이 순위에 올라가요.<br>손님 기록은 이 기기에만 남아요.<button class="btn" type="button" id="rkAcc" data-ac="up">로그인 · 가입</button></div>`;
  else if(!nick())me=`<div class="rkbox">닉네임을 정하면 순위에 올라가요.<button class="btn" type="button" id="rkAcc">닉네임 정하기</button></div>`;
  else if(rows.some(r=>r.id===u))me=`<p class="rkh">내 순위</p><ol class="rkl">${row(t,rows.find(r=>r.id===u),1)}</ol>`;
  else{
    const r=mine||{id:u,nm:nick(),sp:0,sw:0,gp:0,gw:0},n=t==='gr'?r.gp:r.sp,need=t==='sw'?0:RK_MIN[t]-n;
    const why=t==='sw'?(r.sw?`${RK_TOP}위 밖이에요`:'우승하면 순위에 올라요'):need>0?`${t==='sr'?'서바이벌':'연습장 게임'} ${need}판 더 하면 순위에 올라요`:'아직 순위 밖이에요';
    me=`<p class="rkh">내 기록</p><ol class="rkl">${row(t,{...r,rk:0},1).replace(/<small>[^<]*<\/small>/,`<small>${why}</small>`)}</ol>`;
  }
  $('#rkMe').innerHTML=me;
}
document.addEventListener('click',e=>{
  const t=e.target.closest('#rkGo,#rkBack,#rkAcc,[data-rk]');if(!t)return;
  if(t.id==='rkGo'){show('rank');load(tab);RANK.flush()}
  else if(t.id==='rkBack')lobby();
  else if(t.id==='rkAcc'){if(!t.dataset.ac){const b=document.querySelector('#acBtn');if(b)b.click()} // 12-18: 순위 화면에 그대로 둔 채 창만(손님은 data-ac=up → account.js가 가입 창)
    const w=setInterval(()=>{if(!$('#dlg').hidden)return;clearInterval(w);if(!$('#rank').hidden)load(tab)},300)} // 창을 닫으면 '내 기록'을 새로
  else{if(t.closest('.rkbox'))cDrop(t.dataset.rk);load(t.dataset.rk)}
});
})();
