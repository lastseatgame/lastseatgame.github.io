// 동점 돌림판(12-19 디자인): WHEEL.spin({title, names:[{id,name,c}], pick, note}) → Promise<pick>
// 결과는 부르는 쪽이 이미 정한 pick — 돌림판은 보여 주기만. 멈추는 각도도 이름 순서·pick으로만 정해서 온라인 기기마다 같은 사람에게 멈춘다.
// 약 3초 돌고 멈춘 뒤 1초 보여 주고 닫힘. 화면 시험(?auto)은 바로 끝(?slow면 짧게 보임), 움직임 줄이기 설정이면 돌지 않고 결과만.
// 「?」·참고 창으로 판이 멈춘 동안(index.html pz)은 돌림판 시간도 멈춤. 여러 번 부르면 차례로. WHEEL.log = 부른 기록(시험이 동점 표시를 확인)
(()=>{
const LOG=[],NS='http://www.w3.org/2000/svg',R=100;
let Q=Promise.resolve();
document.head.insertAdjacentHTML('beforeend',`<style>
.whl{position:fixed;inset:0;z-index:58;display:grid;place-items:center;padding:16px;background:radial-gradient(circle at 50% 42%,rgba(70,52,16,.4),rgba(6,6,9,0) 62%),rgba(6,6,9,.97);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);animation:fin .25s}
.whl .wb{width:100%;max-width:340px;text-align:center}
.whl h3{margin:0 0 14px;font-size:19px;line-height:1.35;color:var(--gold2);font-weight:900;word-break:keep-all}
.whl svg{display:block;width:min(272px,100%);height:auto;margin:0 auto}
.whl .sg path{transition:opacity .3s}.whl.end .sg:not(.pk) path{opacity:.3}
.whl .wr{min-height:30px;margin-top:12px;font-size:20px;font-weight:900;color:var(--tx)}
.whl .wn{margin-top:2px;font-size:13px;line-height:1.5;color:var(--mu);word-break:keep-all}
</style>`);
const el=(t,a,p)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);if(p)p.appendChild(e);return e};
// 멈췄을 때 가로로 바로 선 이름이 칸(부채꼴) 안에 들어가는 가장 큰 글자·자리(좁으면 4글자 이상은 두 줄). th=멈춘 뒤 칸 가운데 각도, s=칸 각도 → {f,r,L}
// 글자 색: 칸 색 밝기로 검정·흰색 중 대비가 큰 쪽(늘 4.58:1 이상). 멈춘 뒤 흐려진 칸은 바탕과 섞인 색으로 다시 고름(BG = 돌판 가운데 금빛 바탕, 가장 밝은 쪽)
const BG='#201a0c',rgb=h=>{h=h.slice(1);if(h.length<6)h=[...h].map(x=>x+x).join('');return[0,2,4].map(i=>parseInt(h.slice(i,i+2),16))};
const lum=h=>rgb(h).map(v=>(v/=255)<=.03928?v/12.92:((v+.055)/1.055)**2.4).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0),con=(a,b)=>{const x=lum(a),y=lum(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
const ink=c=>con(c,'#000')>=con(c,'#fff')?'#000':'#fff',mix=(c,b,a)=>'#'+rgb(c).map((v,i)=>Math.round(v*a+rgb(b)[i]*(1-a)).toString(16).padStart(2,'0')).join('');
const cw=c=>/[\u1100-\u11ff\u3130-\u318f\uac00-\ud7a3]/.test(c)?1:.62;
function fit(nm,th,s){const t=th*Math.PI/180,h=s*Math.PI/360,cs=[...nm],wd=a=>a.reduce((v,c)=>v+cw(c),0),cut=Math.ceil(cs.length/2);
  const ins=(x,y)=>{const r=Math.hypot(x,y),d=Math.atan2(Math.sin(Math.atan2(y,x)-t),Math.cos(Math.atan2(y,x)-t));return r<=R-4&&Math.abs(d)<=h&&r*Math.sin(h-Math.abs(d))>=2}; // 칸 경계선에서 2 이상 떨어짐
  const ok=(f,L,r)=>{const W=Math.max(...L.map(wd))*f*1.04,H=L.length*f*1.15,x=r*Math.cos(t),y=r*Math.sin(t);
    return Math.hypot(Math.max(Math.abs(x)-W/2,0),Math.max(Math.abs(y)-H/2,0))>=18&&[[-1,-1],[1,-1],[1,1],[-1,1]].every(([a,b])=>ins(x+a*W/2,y+b*H/2))};
  const best=L=>{for(let f=17;f>=8.8;f-=.4)for(let k=0;k<=34;k++){const r=60+(k%2?1:-1)*Math.ceil(k/2)*2;if(r>=20&&r<=90&&ok(f,L,r))return{f,r,L}}return null};
  const one=best([cs]),two=cs.length>=4?best([cs.slice(0,cut),cs.slice(cut)]):null;
  return one&&(one.f>=11||!two||one.f>=two.f)?one:two||{f:8.8,r:60,L:cs.length>=4?[cs.slice(0,cut),cs.slice(cut)]:[cs]}}
const pt=d=>[R*Math.cos(d*Math.PI/180),R*Math.sin(d*Math.PI/180)].map(v=>v.toFixed(2)).join(',');
// 판이 멈춘 시간(pz)을 뺀 ms가 흐를 때까지 매 장면 f(0~1). 숨은 탭에선 rAF가 멈추니 setTimeout으로
const run=(ms,f)=>new Promise(ok=>{const p=()=>typeof pz==='function'?pz():0,t0=performance.now(),p0=p();
  const st=()=>{const k=Math.min(1,(performance.now()-t0-(p()-p0))/ms);if(f)f(Math.max(0,k));if(k>=1)return ok();document.hidden?setTimeout(st,200):requestAnimationFrame(st)};st()});
async function one(o){
  const names=(Array.isArray(o.names)?o.names:[]).filter(x=>x&&x.id!=null).slice(0,8),k=names.findIndex(x=>x.id===o.pick);
  LOG.push({title:String(o.title||''),ids:names.map(x=>x.id),pick:o.pick});if(LOG.length>20)LOG.shift();
  const auto=typeof AUTO!=='undefined'&&AUTO,slow=typeof SLOW!=='undefined'&&SLOW;
  if(names.length<2||k<0||(auto&&!slow))return o.pick;
  const n=names.length,s=360/n,rm=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const w=document.createElement('div');w.className='whl';w.setAttribute('role','dialog');w.setAttribute('aria-modal','true');w.setAttribute('aria-label',String(o.title||'돌림판'));
  w.innerHTML='<div class="wb"><h3></h3><div class="wv"></div><div class="wr" aria-live="polite"></div><div class="wn"></div></div>';
  w.querySelector('h3').textContent=o.title||'돌림판';w.querySelector('.wn').textContent=o.note||'';
  // 멈출 각도: pick 칸 가운데가 위 바늘에 오게 + 칸 안에서 조금 비켜(같은 입력이면 늘 같은 값)
  const end=360*4+((360-(k+.5)*s+(((k+1)*7+n*3)%5-2)*s*.12)%360+360)%360;let seg=0;
  const svg=el('svg',{viewBox:'-108 -118 216 226','aria-hidden':'true'},w.querySelector('.wv')),g=el('g',{},svg);
  names.forEach((x,i)=>{const a0=i*s-90,a1=a0+s,sg=el('g',{class:'sg'+(i===k?' pk':'')},g);
    const fc=/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(x.c||'')?x.c:'#8a7a5c';
    el('path',{d:`M0,0L${pt(a0)}A${R},${R} 0 ${s>180?1:0} 1 ${pt(a1)}Z`,fill:fc,stroke:'#0b0b0e','stroke-width':1.5},sg);
    // 이름: 돌판과 같이 돌다가 멈추면 어느 칸이든 가로로 바로 섬(돌판이 end만큼 돌므로 글자는 −end만큼 미리 돌려 둠)
    const c=(a0+s/2)*Math.PI/180,F=fit(String(x.name||'').slice(0,8),a0+s/2+end,s),px=(F.r*Math.cos(c)).toFixed(2),py=(F.r*Math.sin(c)).toFixed(2),lg=el('g',{transform:`rotate(${(-end).toFixed(2)} ${px} ${py})`},sg);
    F.L.forEach((ln,j)=>{el('text',{x:px,y:(+py+(j-(F.L.length-1)/2)*F.f*1.15).toFixed(2),'text-anchor':'middle','dominant-baseline':'central',fill:ink(fc),'data-e':ink(mix(fc,BG,.3)),'font-size':F.f.toFixed(1),'font-weight':900},lg).textContent=ln.join('')})});
  el('circle',{r:R+1.5,fill:'none',stroke:'#d8b56c','stroke-width':3},svg);el('circle',{r:15,fill:'#121217',stroke:'#d8b56c','stroke-width':2},svg);
  el('path',{d:'M-10,-115L10,-115L0,-92Z',fill:'#f1d58f',stroke:'#0b0b0e','stroke-width':1.5,'stroke-linejoin':'round'},svg);
  document.body.appendChild(w);try{
  const at=a=>g.setAttribute('transform',`rotate(${a.toFixed(2)})`);
  if(rm)at(end);else await run(auto?900:3000,q=>{const a=end*(1-Math.pow(1-q,4));at(a);const c=Math.floor((a+s/2)/s);if(c!==seg){seg=c;window.SND?.play('tap')}});
  w.classList.add('end');w.querySelectorAll('.sg:not(.pk) text').forEach(t=>t.setAttribute('fill',t.dataset.e));w.querySelector('.wr').textContent=`${names[k].name}!`;window.SND?.play('wheel');
  await run(auto?600:rm?1600:1000);
  }finally{w.remove()}return o.pick;
}
window.WHEEL={spin(o){const p=Q.then(()=>one(o||{}));Q=p.catch(()=>{});return p},get log(){return LOG.slice()}};
})();
