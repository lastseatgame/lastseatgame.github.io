// 효과음·배경음악·소리 설정(12-08). 소리 파일 없이 WebAudio로 합성한다. 다른 파일은 window.SND?.play('이름')만 부른다.
// 이름: tap(단추) turn(내 차례) hurry(시간 얼마 안 남음) win lose out(탈락) survive(살아남음) wheel(돌림판 멈춤) rumor(소문 속삭임) betray(배신 쿵) keep(약속 지킴 딩)
// 서바이벌 방송 '느낌'만 빌린다(심장박동 베이스·째깍 타이머·빨라지는 박자·북 굴림 뒤 쿵·낮게 떨어지는 탈락음·밝은 생존 화음). 특정 방송 곡·징글은 흉내 내지 않는다.
window.SND=(()=>{
const BGM='b'; // a 심야 라운지 · b 미니멀 신스 · c 따뜻한 로파이
const KEY='ls_snd',DEF={on:true,vol:.5,bgm:true,bvol:.3};
// 저장값은 늘 검사해서 읽는다: 켜기는 참/거짓만, 크기는 숫자면 0~1로 자르고 아니면 기본값
function norm(o){o=o&&typeof o==='object'?o:{};const b=(v,d)=>typeof v==='boolean'?v:d,n=(v,d)=>typeof v==='number'&&isFinite(v)?Math.min(1,Math.max(0,v)):d;
  return{on:b(o.on,DEF.on),vol:n(o.vol,DEF.vol),bgm:b(o.bgm,DEF.bgm),bvol:n(o.bvol,DEF.bvol)}}
function load(){try{return norm(JSON.parse(localStorage.getItem(KEY)))}catch(e){return norm(null)}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(cfg))}catch(e){}}
let cfg=load(),ac=null,fxBus,muBus,noiseBuf;const last={},LOG=[];
// 같은 소리는 이 간격(ms) 안에 다시 안 낸다. 결과류 넷(이김·짐·탈락·생존)은 한 묶음: 탈락하자마자 판이 끝나도 하나만
const GAP={tap:70,turn:1200,hurry:3000,big:1500},GRP={win:'big',lose:'big',out:'big',survive:'big'};
const fxGain=()=>cfg.vol*cfg.vol*.55,muGain=()=>cfg.bgm?cfg.bvol*cfg.bvol*.8:0; // 막대 느낌이 고르게 제곱

// 휴대폰·사파리는 사람이 누른 뒤에만 소리를 낼 수 있다 → 첫 누름에 만들고, 멈춰 있으면 다시 깨운다. 음악도 이때 시작
function wake(){if(!cfg.on&&!cfg.bgm)return;
  if(!ac){const A=window.AudioContext||window.webkitAudioContext;if(!A||navigator.userActivation&&!navigator.userActivation.isActive)return;
    try{ac=new A()}catch(e){return}
    const comp=ac.createDynamicsCompressor();comp.threshold.value=-18;comp.ratio.value=4;comp.connect(ac.destination); // 효과음과 음악이 겹쳐도 안 찢어지게
    const lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.value=5000;lp.connect(comp);
    fxBus=ac.createGain();fxBus.connect(lp);muBus=ac.createGain();muBus.gain.value=muGain();muBus.connect(comp);
    noiseBuf=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    const b=ac.createBufferSource();b.buffer=ac.createBuffer(1,1,22050);b.connect(ac.destination);b.start(0)} // iOS: 무음 한 칸을 틀어야 풀림
  if(ac.state!=='running'&&!document.hidden)ac.resume().catch(()=>{});
  if(cfg.bgm&&!mu.id)music()} // 누를 때마다 음악 크기를 건드리면 결과 소리 때 낮춘 것이 풀리니 처음 한 번만
for(const t of['pointerdown','pointerup','touchend','keydown','click'])addEventListener(t,wake,true);
// 탭을 바꾸거나 화면이 숨으면 통째로 멈추고, 돌아오면 다시
document.addEventListener('visibilitychange',()=>{if(!ac)return;if(document.hidden)ac.suspend().catch(()=>{});else{ac.resume().catch(()=>{});music()}});

// 소리 재료: 음 하나(부드럽게 올라갔다 사라짐, f2가 있으면 그 높이로 미끄러짐), 잡음(북·바람), 쿵
function tone(t,f,dur,g,type='triangle',f2,to=fxBus,att=.012){const o=ac.createOscillator(),e=ac.createGain();
  o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+dur);
  e.gain.setValueAtTime(.0001,t);e.gain.exponentialRampToValueAtTime(g,t+att);e.gain.exponentialRampToValueAtTime(.0001,t+dur);
  o.connect(e).connect(to);o.start(t);o.stop(t+dur+.03)}
function noise(t,dur,g,type='bandpass',f=1800,to=fxBus){const s=ac.createBufferSource(),fl=ac.createBiquadFilter(),e=ac.createGain();
  s.buffer=noiseBuf;fl.type=type;fl.frequency.value=f;e.gain.setValueAtTime(g,t);e.gain.exponentialRampToValueAtTime(.0001,t+dur);
  s.connect(fl).connect(e).connect(to);s.start(t,Math.random()*.5);s.stop(t+dur+.02)}
const boom=(t,g=.7)=>{tone(t,120,.6,g,'sine',36);noise(t,.18,g*.5,'lowpass',260)};
const beat=(t,g,to)=>tone(t,110,.17,g,'triangle',52,to); // 심장박동 한 번(폰 스피커에도 들리게 세모파로 높게 시작)
const tick=(t,f,g,to)=>{tone(t,f,.03,g,'sine',f*.85,to,.002);noise(t,.02,g*.5,'highpass',5000,to)};
const roll=(t,len,g)=>{for(let i=0,n=Math.round(len/.034);i<n;i++)noise(t+i*.034,.03,g*(.25+.75*i/n),'bandpass',1500+400*(i%2))};
const chord=(t,fs,dur,g,step=0,to,att)=>fs.forEach((f,i)=>tone(t+i*step,f,dur,g,'triangle',null,to,att));
const FX={
  tap:t=>tick(t,1700,.1),
  turn:t=>{beat(t,.55);beat(t+.19,.38);tone(t+.08,659,.22,.12,'sine');tone(t+.2,880,.34,.12,'sine')},
  hurry:t=>[0,.32,.56,.74,.88].forEach((d,i)=>tick(t+d,i%2?1500:1950,.2)), // 째깍째깍 빨라짐
  win:t=>{roll(t,.55,.22);tone(t,220,.55,.08,'sine',660);boom(t+.58);chord(t+.6,[440,554,659,880],1.1,.15,.04);tone(t+.62,1760,.8,.04,'sine')},
  lose:t=>{roll(t,.4,.18);boom(t+.43,.6);chord(t+.45,[220,262,330],.9,.13);tone(t+.45,165,1,.1,'triangle',140)},
  out:t=>{boom(t,.75);tone(t+.05,330,1.3,.22,'triangle',62);tone(t+.05,165,1.3,.16,'sine',40);noise(t,.9,.06,'lowpass',500)},
  survive:t=>{chord(t,[587,740,880,1175],.6,.26,.05);tone(t+.2,2349,.45,.05,'sine')},
  wheel:t=>{tick(t,1250,.16);chord(t+.02,[784,1175],.55,.12,.06)},
  // 심리전(12-19): 소문 = 잡음 두 번 「스스」 + 낮고 작은 음, 배신 = 쿵 + 반음 부딪는 낮은 화음, 약속 지킴 = 맑은 종 한 번
  rumor:t=>{noise(t,.18,.05,'bandpass',3400);noise(t+.22,.26,.04,'bandpass',2600);tone(t+.04,392,.5,.035,'sine',370)},
  betray:t=>{boom(t,.8);chord(t+.03,[196,208],.75,.09)},
  keep:t=>{tone(t,1568,.9,.15,'sine');tone(t,2352,.45,.04,'sine');tone(t+.06,1047,.7,.06,'sine')}}; // 12-19 돌림판 멈춤(돌 때 틱은 tap)
function play(n,force){const f=FX[n];if(!f||!cfg.on||cfg.vol<=0||document.hidden||!ac)return;
  // 아직 못 깨웠으면 쌓아 두지 않고 넘긴다(누르는 순간이면 곧 깨어나니 그대로 낸다)
  if(ac.state!=='running'){ac.resume().catch(()=>{});if(!navigator.userActivation?.isActive)return}
  const k=GRP[n]||n,now=performance.now();if(!force&&now-(last[k]??-1e9)<GAP[k])return;last[k]=now;
  fxBus.gain.value=fxGain();const t=ac.currentTime+.01;
  if(k==='big'){const g=muBus.gain,b=muGain();g.cancelScheduledValues(t);g.setValueAtTime(b*.25,t);g.setValueAtTime(b*.25,t+1.6);g.linearRampToValueAtTime(b,t+2.6)} // 결과 소리 동안 음악을 낮춤
  try{f(t);LOG.push(n);if(LOG.length>100)LOG.shift()}catch(e){}} // 12-19: 돌림판 틱(tap)이 한 번에 10~20개라 30개면 앞 기록이 밀려 시험이 놓쳤음

// ── 배경음악 재료(12-19, 대표가 12-18 후보 셋 중 미니멀 신스를 고름 — 셋 다 넣어 두고 위 BGM 글자로 고른다)
// 곡 하나 = 16분음 격자 + 악기 층(GainNode). 장면(로비·게임·시간 얼마 안 남음)마다 층 크기만 서서히 바꿔 로비↔게임이 같은 곡으로 이어진다.
// 층 크기가 거의 0이면 그 층 음은 아예 만들지 않는다(같은 때 울리는 음 10개 안팎). 폰 스피커가 못 내는 낮은 음은 배음을 섞어 들리게.
// 곡마다 gain은 옛 음악(12-08)과 평균 크기가 같아지게 잰 값(로비·게임·급함 평균 dB를 맞춤).
const midi=m=>440*Math.pow(2,(m-69)/12);
const KITS=new WeakMap();
function kit(ctx){let k=KITS.get(ctx);if(k)return k;
  const pw=a=>ctx.createPeriodicWave(new Float32Array(a.length),new Float32Array(a));
  const saw=[0];for(let n=1;n<=10;n++)saw.push(1/n);
  const nb=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate),d=nb.getChannelData(0);let s=12345;
  for(let i=0;i<d.length;i++){s=(s*1103515245+12345)&0x7fffffff;d[i]=s/0x3fffffff-1}
  k={w:{ep:pw([0,1,.32,.1,.05,.02]),bass:pw([0,1,.75,.5,.28,.14,.06]),pluck:pw(saw),pad:pw([0,1,.45,.2,.1,.05]),vib:pw([0,1,0,0,.24,0,0,0,0,.05]),flute:pw([0,1,.12,.04])},noise:nb};
  KITS.set(ctx,k);return k}
function rng(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

// 소리 재료(엔진 E의 층 lay로 보냄). 음 하나 = 발진기 1 + 크기 1
function note(E,lay,t,m,o){const c=E.ctx,os=c.createOscillator(),e=c.createGain(),{dur=.2,g=.05,w='ep',att=.01,dec=0,sus=1,rel=.2,det=0,det2,hz}=o;
  os.setPeriodicWave(E.kit.w[w]);os.frequency.value=hz||midi(m);
  if(det||det2!=null){os.detune.setValueAtTime(det,t);if(det2!=null)os.detune.linearRampToValueAtTime(det2,t+dur+rel)}
  if(o.to)os.frequency.exponentialRampToValueAtTime(o.to,t+dur);
  e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(g,t+att);if(dec)e.gain.setTargetAtTime(g*sus,t+att,dec/3);e.gain.setTargetAtTime(0,t+Math.max(dur,att),rel/3);
  os.connect(e).connect(E.L[lay]);os.start(t);const end=t+Math.max(dur,att)+rel*1.2;os.stop(end)}
function chordN(E,lay,t,ms,o){ms.forEach((m,k)=>note(E,lay,t+(o.strum||0)*k,m,{...o,det:o.wob?(E.r()*10-5):0,det2:o.wob?(E.r()*12-6):undefined}))}
function nz(E,lay,t,o){const c=E.ctx,s=c.createBufferSource(),f=c.createBiquadFilter(),e=c.createGain(),{dur=.05,g=.03,type='highpass',fq=7000,q=.7}=o;
  s.buffer=E.kit.noise;f.type=type;f.frequency.value=fq;f.Q.value=q;e.gain.setValueAtTime(g,t);e.gain.exponentialRampToValueAtTime(.0001,t+dur);
  s.connect(f).connect(e).connect(E.L[lay]);s.start(t,E.r()*.8);s.stop(t+dur+.02)}
// 북: 낮은 '쿵'은 폰 스피커에 안 들리니 짧은 '톡'(고음)을 같이
function kick(E,lay,t,g){const c=E.ctx,o=c.createOscillator(),e=c.createGain();o.type='sine';o.frequency.setValueAtTime(150,t);o.frequency.exponentialRampToValueAtTime(48,t+.14);
  e.gain.setValueAtTime(g,t);e.gain.exponentialRampToValueAtTime(.0001,t+.32);o.connect(e).connect(E.L[lay]);o.start(t);o.stop(t+.34);
  nz(E,lay,t,{dur:.014,g:g*.35,type:'bandpass',fq:2600,q:.9})}
const hat=(E,lay,t,g,dur=.035)=>nz(E,lay,t,{dur,g,type:'highpass',fq:7500});
const ride=(E,lay,t,g)=>nz(E,lay,t,{dur:.2,g,type:'bandpass',fq:6800,q:1.2});
const brush=(E,lay,t,g)=>nz(E,lay,t,{dur:.13,g,type:'bandpass',fq:2600,q:.6});
const snare=(E,lay,t,g)=>{nz(E,lay,t,{dur:.17,g,type:'bandpass',fq:1900,q:.8});note(E,lay,t,0,{hz:200,dur:.01,g:g*.35,w:'flute',att:.002,rel:.08})};
const clap=(E,lay,t,g)=>nz(E,lay,t,{dur:.14,g,type:'bandpass',fq:1400,q:1.1});

// ── 후보 1: 심야 라운지(재즈). D단조, 88 BPM, 스윙. 일렉 피아노·더블베이스·브러시 ──
const A={name:'심야 라운지',
  bpm:88,sw:.6,swOn:8,gain:.68,layers:['keys','bass','ride','vib','urg'],
  scenes:{lobby:{keys:1,bass:.55,ride:0,vib:.8,urg:0,filt:1700},game:{keys:.85,bass:1,ride:.9,vib:.45,urg:0,filt:2700},hurry:{keys:.8,bass:1,ride:1,vib:0,urg:1,filt:4200}},
  chords:[{r:38,q:3,v:[53,57,60,64]},{r:43,q:4,v:[53,57,59,64]},{r:36,q:4,v:[52,55,59,62]},{r:45,q:4,v:[55,58,61,64]},
          {r:38,q:3,v:[53,57,60,64]},{r:46,q:4,v:[57,62,65,69]},{r:40,q:3,v:[58,62,64,67]},{r:45,q:4,v:[55,58,61,65]}],
  step(E,t,i){const s=i%16,bar=i>>4,c=this.chords[bar%8],nx=this.chords[(bar+1)%8],b=60/this.bpm,on=n=>E.lv(n,t)>.02,hi=n=>E.lv(n,t)>.5;
    if(on('keys')){if(hi('ride')){if(s===0)chordN(E,'keys',t,c.v,{dur:b*.8,g:.05,w:'ep',att:.008,dec:.5,sus:.35,rel:.22});if(s===6)chordN(E,'keys',t,c.v,{dur:b*1.1,g:.042,w:'ep',att:.008,dec:.6,sus:.35,rel:.3})}
      else{if(s===0)chordN(E,'keys',t,c.v,{dur:b*3.4,g:.055,w:'ep',att:.02,dec:1.6,sus:.45,rel:.6,strum:.02});if(s===6&&bar%2)chordN(E,'keys',t,c.v.slice(2),{dur:b*1.4,g:.03,w:'ep',att:.01,dec:.8,sus:.4,rel:.5})}}
    if(on('bass')){if(hi('ride')){if(s%4===0){const k=s/4,R=rng(bar*131+k);let m=k===0?c.r:k===1?c.r+(R()<.5?c.q:7):k===2?c.r+(R()<.5?7:12):nx.r+(R()<.5?-1:1);while(m>50)m-=12;while(m<33)m+=12;
        note(E,'bass',t,m,{dur:b*.82,g:.16,w:'bass',att:.006,dec:.25,sus:.55,rel:.07})}}
      else if(s===0||s===8)note(E,'bass',t,s?c.r+7:c.r,{dur:b*1.8,g:.13,w:'bass',att:.012,dec:.5,sus:.5,rel:.35})}
    if(on('ride')){if(s===0||s===4||s===8||s===12)ride(E,'ride',t,.034);if(s===6||s===14)ride(E,'ride',t,.02);if(s===4||s===12)brush(E,'ride',t,.03)}
    if(on('vib')&&s===0)E.plan[bar]=bar%2?[]:(()=>{const R=rng(bar*977+5),P=[[4,6,8],[2,6,12],[6,8,10],[0,6]][R()*4|0];return P.map(p=>[p,c.v[1+(R()*3|0)]+12])})();
    if(on('vib')&&E.plan[bar])for(const [p,m] of E.plan[bar])if(p===s)note(E,'vib',t,m,{dur:.05,g:.05,w:'vib',att:.004,rel:1});
    if(on('urg')){if(s%2===0&&s!==0&&s!==4&&s!==8&&s!==12)ride(E,'urg',t,.026);if(s===4||s===12)nz(E,'urg',t,{dur:.03,g:.05,type:'bandpass',fq:9000,q:1});if(s===14)chordN(E,'urg',t,c.v.slice(1).map(x=>x+12),{dur:b*.25,g:.03,w:'ep',att:.004,dec:.15,sus:.3,rel:.1})}}};

// ── 후보 2: 미니멀 신스(긴장감). A단조, 104 BPM, 곧은 박. 패드·아르페지오·펄스 베이스 ──
const B={name:'미니멀 신스',
  bpm:104,sw:0,swOn:8,gain:.75,layers:['pad','arp','bass','perc','urg'],
  scenes:{lobby:{pad:1,arp:.45,bass:.55,perc:0,urg:0,filt:1100},game:{pad:.55,arp:1,bass:1,perc:.85,urg:0,filt:2400},hurry:{pad:.45,arp:1,bass:1,perc:1,urg:1,filt:5000}},
  chords:(()=>{const am={r:45,v:[57,60,64,71]},f={r:41,v:[53,57,60,64]},c={r:48,v:[55,60,62,64]},g={r:43,v:[55,59,62,64]};return[am,am,f,f,c,c,g,g]})(),
  step(E,t,i){const s=i%16,bar=i>>4,c=this.chords[bar%8],b=60/this.bpm,on=n=>E.lv(n,t)>.02,hi=n=>E.lv(n,t)>.5;
    if(on('pad')&&s===0&&bar%2===0)chordN(E,'pad',t,c.v,{dur:b*8-1,g:.028,w:'pad',att:1.2,rel:.6,wob:1});
    if(on('arp')){const sp=hi('urg')?1:hi('perc')?2:4;if(s%sp===0){const k=(i/sp|0)%8,m=c.v[[0,1,2,3,2,1,3,2][k]]+(k>=6?12:0);note(E,'arp',t,m,{dur:.02,g:sp===4?.055:.045,w:'pluck',att:.004,rel:sp===1?.09:.24})}}
    if(on('bass')){if(hi('perc')){if(s%2===0)note(E,'bass',t,c.r+(s%8===6?12:0),{dur:b*.4,g:s%4===0?.14:.09,w:'bass',att:.005,dec:.12,sus:.4,rel:.06})}
      else if(s===0&&bar%2===0)note(E,'bass',t,c.r,{dur:b*7.4,g:.11,w:'bass',att:.5,rel:1})}
    if(on('perc')){if(s===0||s===8)kick(E,'perc',t,.36);if(s%4===2)hat(E,'perc',t,.032)}
    if(on('urg')){if(s%2===1)hat(E,'urg',t,.018,.025);if(s===4||s===12)clap(E,'urg',t,.06);if(s===0&&bar%2===0)note(E,'urg',t,0,{hz:420,to:1700,dur:b*7.6,g:.016,w:'flute',att:b*7,rel:.15})}}};

// ── 후보 3: 따뜻한 로파이. F장조, 78 BPM, 느슨한 16분 스윙. 흔들리는 건반·레코드 잡음·붐뱁 북 ──
const C={name:'따뜻한 로파이',
  bpm:78,sw:.3,swOn:16,gain:.67,layers:['keys','crk','drums','bass','lead','urg'],
  scenes:{lobby:{keys:1,crk:.8,drums:0,bass:.5,lead:.8,urg:0,filt:1900},game:{keys:.85,crk:.55,drums:1,bass:1,lead:.35,urg:0,filt:2500},hurry:{keys:.8,crk:.4,drums:1,bass:1,lead:0,urg:1,filt:3600}},
  chords:[{r:41,v:[57,60,64,67]},{r:40,v:[55,59,62,64]},{r:38,v:[53,57,60,64]},{r:36,v:[52,55,59,62]},{r:46,v:[58,62,65,69]},{r:45,v:[55,60,64,67]},{r:43,v:[55,58,62,65]},{r:36,v:[53,55,58,60]}],
  pent:[65,67,69,72,74,77,79],
  init(E,t){const c=E.ctx,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=E.kit.noise;s.loop=true;f.type='bandpass';f.frequency.value=3200;f.Q.value=.6;g.gain.value=.0045;
    s.connect(f).connect(g).connect(E.L.crk);s.start(t);E.hiss=s},
  step(E,t,i){const s=i%16,bar=i>>4,c=this.chords[bar%8],b=60/this.bpm,on=n=>E.lv(n,t)>.02,hi=n=>E.lv(n,t)>.5;
    if(on('keys')){if(hi('drums')){if(s===0)chordN(E,'keys',t,c.v,{dur:b*1.5,g:.05,w:'ep',att:.012,dec:.9,sus:.5,rel:.4,strum:.015,wob:1});if(s===6)chordN(E,'keys',t,c.v.slice(1),{dur:b*1,g:.04,w:'ep',att:.01,dec:.6,sus:.45,rel:.35,wob:1})}
      else{if(s===0)chordN(E,'keys',t,c.v,{dur:b*3.2,g:.055,w:'ep',att:.03,dec:1.8,sus:.5,rel:.6,strum:.03,wob:1});if(s===10&&bar%2)chordN(E,'keys',t,c.v.slice(2),{dur:b*1.2,g:.032,w:'ep',att:.01,dec:.7,sus:.4,rel:.5,wob:1})}}
    if(on('crk')){const R=rng(i*53+1);if(R()<.2)nz(E,'crk',t+R()*.1,{dur:.004,g:.03+.05*R(),type:'highpass',fq:2200})}
    if(on('drums')){if(s===0||s===10||(s===7&&bar%2===0))kick(E,'drums',t,.34);if(s===4||s===12)snare(E,'drums',t,.11);if(s%2===0)hat(E,'drums',t,s%4===0?.024:.015,.03)}
    if(on('bass')){if(hi('drums')){if(s===0)note(E,'bass',t,c.r,{dur:b*1.3,g:.15,w:'bass',att:.01,dec:.4,sus:.6,rel:.15});if(s===10)note(E,'bass',t,c.r+7,{dur:b*.5,g:.11,w:'bass',att:.01,dec:.2,sus:.5,rel:.1})}
      else if(s===0)note(E,'bass',t,c.r,{dur:b*3.2,g:.1,w:'bass',att:.06,rel:.5})}
    if(on('lead')&&s===0){const R=rng(bar*389+11);E.plan[bar]=R()<.75?[[0,4,6,8,10,12][R()*6|0],[8,10,12,14][R()*4|0]].filter((p,k,a)=>k===0||p>a[0]).map(p=>[p,this.pent[R()*7|0]]):[]}
    if(on('lead')&&E.plan[bar])for(const [p,m] of E.plan[bar])if(p===s)note(E,'lead',t,m,{dur:b*1.2,g:.035,w:'flute',att:.07,rel:.5,det:0,det2:6});
    if(on('urg')){hat(E,'urg',t,s%2?.011:.018,.025);if(s%2===0)note(E,'urg',t,c.v[(i>>1)%4]+12,{dur:.02,g:.03,w:'pluck',att:.003,rel:.16})}}};

const SONGS={a:A,b:B,c:C};
// 엔진: 같은 곡의 층 크기만 장면에 따라 서서히(setTargetAtTime) 바꾼다
function Engine(ctx,out,song){
  const E={ctx,song,kit:kit(ctx),L:{},plan:{},tl:[],i:0,t0:0,_r:rng(7)};
  E.r=()=>E._r();
  E.bus=ctx.createGain();E.bus.gain.value=0;E.filt=ctx.createBiquadFilter();E.filt.type='lowpass';E.filt.Q.value=.4;E.filt.frequency.value=song.scenes.lobby.filt;
  E.filt.connect(E.bus).connect(out);for(const n of song.layers){const g=ctx.createGain();g.gain.value=0;g.connect(E.filt);E.L[n]=g}
  E.s16=60/song.bpm/4;E.barLen=E.s16*16;
  E.time=i=>E.t0+i*E.s16+(song.sw?(song.swOn===8?(i%4===2?song.sw*E.s16:0):(i%2===1?song.sw*E.s16:0)):0);
  E.lv=(n,t)=>{let v=0;for(let k=0;k<E.tl.length;k++){const e=E.tl[k];if(e.t>t)break;const nt=k+1<E.tl.length?Math.min(E.tl[k+1].t,t):t;const tg=e.lv[n]||0;v=e.inst?tg:tg+(v-tg)*Math.exp(-(nt-e.t)/e.tau)}return v};
  // 새 장면이 오면 아직 안 온 예약(다음 마디 넘어가기)은 지우고 새것만: 마지막 결정이 이긴다
  E.setScene=(sc,t,fade)=>{const s=song.scenes[sc],tau=Math.max(.01,fade/3),inst=fade<=0,set=(p,v)=>{p.cancelScheduledValues(t);inst?p.setValueAtTime(v,t):p.setTargetAtTime(v,t,tau)};
    for(const n of song.layers)set(E.L[n].gain,s[n]||0);set(E.filt.frequency,s.filt);
    E.tl=E.tl.filter(e=>e.t<t);E.tl.push({t,lv:s,tau,inst});if(E.tl.length>6){E.tl=E.tl.slice(-4);E.tl[0].inst=true} // shortcut: 오래된 장면은 버리고 남은 첫 장면은 바로 그 크기로 침(3초 넘게 지난 것이라 오차 없음)
    E.scene=sc};
  E.start=(t,sc)=>{E.t0=t;E.i=0;E.bus.gain.setValueAtTime(0,t);E.bus.gain.linearRampToValueAtTime(song.gain,t+.6);E.setScene(sc,t,0);if(song.init)song.init(E,t)};
  E.nextBar=t=>E.t0+Math.ceil((t-E.t0)/E.barLen-1e-6)*E.barLen;
  E.run=until=>{while(E.time(E.i)<until){if(E.i%16===0)delete E.plan[(E.i>>4)-2];song.step(E,E.time(E.i),E.i);E.i++}};
  E.stop=t=>{E.bus.gain.cancelScheduledValues(t);E.bus.gain.setTargetAtTime(0,t,.12);if(E.hiss)try{E.hiss.stop(t+.8)}catch(e){}setTimeout(()=>E.bus.disconnect(),1500)};
  return E}
// ── 배경음악 재료 끝

// 시간 얼마 안 남음: 게임들이 마지막 몇 초에 붙이는 빨강 표시(타이머 상자의 -hot, 마지막 의자 .hurry)
// shortcut: 시간용 -hot 이름을 목록으로 둠(칼라·뒤집기의 -hot은 강조라 뺌), 새 제한 시간 게임은 여기 추가
const HOTS=['link','fence','linkduel','tangram','magic','spot','knight','skyline','pixel','recall','buzzer','memcalc','liar','scale'],
  HOT=new RegExp(`^(${HOTS.join('|')})-hot$|^hurry$`),HOTSEL=HOTS.map(x=>`.${x}-hot`).join(',')+',.hurry';
const mu={id:0,trk:'',fast:false,E:null};
function scene(){const s=[...document.querySelectorAll('.screen')].find(e=>!e.hidden);return!s||/^(lobby|rank|result)$/.test(s.id)?'lobby':'game'}
function musTick(){if(!ac||ac.state!=='running')return;
  const trk=scene(),fast=trk==='game'&&[...document.querySelectorAll(HOTSEL)].some(e=>e.getClientRects().length),sc=trk==='lobby'?'lobby':fast?'hurry':'game',t=ac.currentTime+.05;
  let E=mu.E;if(!E){E=mu.E=Engine(ac,muBus,SONGS[BGM]||SONGS.b);E.start(t,sc)}
  else if(sc!==E.scene)trk!==mu.trk?E.setScene(sc,E.nextBar(t),3):E.setScene(sc,t,1.2); // 로비↔게임은 다음 마디 첫 박부터 3초, 시간 얼마 안 남음은 바로 1.2초
  mu.trk=trk;mu.fast=fast;
  while(E.time(E.i)<ac.currentTime)E.i++; // 멈췄다 돌아와도 밀린 음을 한꺼번에 내지 않음
  E.run(ac.currentTime+.3)}
function music(){if(!ac)return;muBus.gain.cancelScheduledValues(ac.currentTime);muBus.gain.value=muGain();
  if(cfg.bgm&&!mu.id){mu.id=setInterval(musTick,100);musTick()}else if(!cfg.bgm&&mu.id){clearInterval(mu.id);mu.id=0;if(mu.E){mu.E.stop(ac.currentTime);mu.E=null}}}

// 단추를 누르면 작은 딸깍(소리 스위치 자체는 켤 때 미리 듣기를 따로 낸다)
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('button');if(b&&!b.disabled&&!b.classList.contains('sndsw'))play('tap')},true);
// 빨강 표시가 새로 붙는 순간 째깍 소리 한 번(박자가 빨라지는 건 음악 쪽)
new MutationObserver(ms=>{for(const m of ms){const was=(m.oldValue||'').split(/\s+/);
  if([...m.target.classList].some(c=>HOT.test(c)&&!was.includes(c))){play('hurry');return}}})
  .observe(document.body,{subtree:true,attributes:true,attributeFilter:['class'],attributeOldValue:true});

// 설정 창: 로비 오른쪽 위 톱니. 효과음·배경음악을 따로 켜고 끄고 크기도 따로
document.head.insertAdjacentHTML('beforeend',`<style>
.hero>.sgear{position:absolute;top:8px;right:0;z-index:2;display:grid;place-items:center;padding:0;cursor:pointer}
.sgear svg{width:20px;height:20px;filter:none}
.sndsw{display:flex;align-items:center;gap:12px;width:100%;min-height:54px;padding:8px 0;border:0;background:none;color:var(--tx);font:inherit;text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}
.sndsw>span{flex:1;min-width:0}.sndsw b{display:block;font-size:14.5px;font-weight:800}.sndsw small{display:block;margin-top:2px;font-size:12px;line-height:1.4;color:var(--mu)}
.sndsw i{position:relative;flex:none;width:52px;height:32px;border-radius:16px;background-color:rgba(255,255,255,.05);box-shadow:inset 0 0 0 1.5px rgba(203,165,94,.42);transition:background-color .2s}
.sndsw i::after{content:"";position:absolute;top:4px;left:4px;width:24px;height:24px;border-radius:50%;background-color:#857d6e;transform:scale(.667);transition:transform .2s,background-color .2s}
.sndsw[aria-checked=true] i{background-color:#d6b26a}.sndsw[aria-checked=true] i::after{background-color:#1b1407;transform:translateX(20px)}
.sndsw:focus-visible{outline:2px solid var(--gold2);outline-offset:2px}
.sndg+.sndg{border-top:1px solid rgba(203,165,94,.14);margin-top:4px;padding-top:4px}
.sndv{display:flex;justify-content:space-between;align-items:baseline;font-size:13px;font-weight:700;color:var(--mu)}
.sndv output{color:var(--gold2);font-weight:800;font-variant-numeric:tabular-nums}
.sndr{display:block;width:100%;height:32px;margin:0 0 4px;accent-color:#d6b26a;cursor:pointer}
.sndr:disabled{opacity:.4;cursor:default}
.sndm{margin:6px 0 14px;font-size:12px;line-height:1.45}
</style>`);
$('#lobby .hero').insertAdjacentHTML('afterbegin',`<button class="ib sgear" id="sndBtn" type="button" aria-label="소리 설정"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="3.2" stroke-dasharray="3.14 3.14"/><circle cx="12" cy="12" r="6.2" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="2.3" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></button>`);
// [켜기 칸, 크기 칸, 스위치 id, 막대 id, 이름, 설명]
const ROWS=[['on','vol','sndOn','sndVol','효과음','단추·내 차례·남은 시간·결과 소리'],['bgm','bvol','bgmOn','bgmVol','배경음악','로비와 게임 중에 흐르는 음악']];
function openSet(){
  openDlg(`<div class="kick">SETTINGS</div><h3>소리 설정</h3>${ROWS.map(([k,v,s,r,t,d])=>{const p=Math.round(cfg[v]*100);return`<div class="sndg">
<button class="sndsw" id="${s}" type="button" role="switch" aria-checked="${cfg[k]}"><span><b>${t}</b><small>${d}</small></span><i aria-hidden="true"></i></button>
<div class="sndv"><label for="${r}">${t} 크기</label><output id="${r}T" for="${r}">${p}%</output></div>
<input class="sndr" type="range" id="${r}" min="0" max="100" step="5" value="${p}"${cfg[k]?'':' disabled'}></div>`}).join('')}
<p class="mu sndm">휴대폰이 무음 모드면 소리가 나지 않을 수 있어요.</p>
<button class="btn" data-close>닫기</button>`);
  for(const [k,v,s,r] of ROWS){const sw=$('#'+s),vr=$('#'+r);
    sw.onclick=()=>{cfg[k]=!cfg[k];save();sw.setAttribute('aria-checked',cfg[k]);vr.disabled=!cfg[k];wake();music();if(k==='on'&&cfg.on)play('survive',1)};
    vr.oninput=()=>{cfg[v]=Math.min(1,Math.max(0,(+vr.value||0)/100));$('#'+r+'T').textContent=Math.round(cfg[v]*100)+'%';if(k==='bgm')music()};
    vr.onchange=()=>{save();if(k==='on')play('survive',1)}}}
$('#sndBtn').onclick=openSet;
return{play,norm,get on(){return cfg.on},get vol(){return cfg.vol},get bgm(){return cfg.bgm},get bvol(){return cfg.bvol},
  get state(){return ac?ac.state:'none'},get music(){return mu.id&&ac&&ac.state==='running'?mu.trk+(mu.fast?'+fast':''):''},get log(){return LOG.slice()}};
})();
