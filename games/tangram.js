(()=>{
// CORE START — 칠교 실루엣 규칙(화면과 상관없음, sim/tangram.test.js가 이 구간을 읽는다)
// 조각은 정수 꼭짓점 다각형. 90° 회전·뒤집기만 쓰므로 꼭짓점이 늘 정수 격자 위에 있고,
// 모든 조각은 '칸을 대각선 두 개로 나눈 네 조각(사분 삼각형)'의 모음이 된다 → 겹침·덮기를 정확히 셀 수 있다
const TG_T=240,TG_W=9,TG_H=11,TG_TOP=6; // 제한 시간(초), 판 너비·높이(칸), 그림자 칸 높이
const TG_TY={L:[[0,0],[4,0],[2,2]],M:[[0,0],[2,0],[0,2]],Q:[[1,0],[2,1],[1,2],[0,1]],R:[[1,0],[3,0],[2,1],[0,1]],S:[[0,0],[2,0],[1,1]]};
const TG_SET=['L','L','M','Q','R','S','S'];
const TG_NAME={L:'큰 삼각형',M:'중간 삼각형',Q:'정사각형',R:'평행사변형',S:'작은 삼각형'};
// o: 0~7 (아래 두 비트=90° 회전 횟수, 4=좌우 뒤집기). 왼쪽 위가 (0,0)이 되게 옮긴다
function tgPoly(t,o){
  let p=TG_TY[t].map(([x,y])=>o&4?[-x,y]:[x,y]);
  for(let r=0;r<(o&3);r++)p=p.map(([x,y])=>[-y,x]);
  const mx=Math.min(...p.map(a=>a[0])),my=Math.min(...p.map(a=>a[1]));
  return p.map(([x,y])=>[x-mx,y-my]);
}
function tgIn(v,px,py){let c=false;for(let i=0,j=v.length-1;i<v.length;j=i++){const[xi,yi]=v[i],[xj,yj]=v[j];if((yi>py)!==(yj>py)&&px<(xj-xi)*(py-yi)/(yj-yi)+xi)c=!c}return c}
const TG_QC=[[.5,1/6],[5/6,.5],[.5,5/6],[1/6,.5]]; // 사분 삼각형(위·오른·아래·왼)의 무게중심 — 조각 변 위에 놓이지 않는다
const tgKey=(x,y,q)=>((y+64)*256+x+64)*4+q;
function tgKeysOf(v){const out=[],xs=v.map(a=>a[0]),ys=v.map(a=>a[1]);
  for(let y=Math.min(...ys);y<Math.max(...ys);y++)for(let x=Math.min(...xs);x<Math.max(...xs);x++)for(let q=0;q<4;q++)if(tgIn(v,x+TG_QC[q][0],y+TG_QC[q][1]))out.push(tgKey(x,y,q));
  return out}
const tgQ=(t,o,x,y)=>tgKeysOf(tgPoly(t,o).map(([a,b])=>[a+x,b+y]));
const tgBox=(t,o)=>{const v=tgPoly(t,o);return[Math.max(...v.map(a=>a[0])),Math.max(...v.map(a=>a[1]))]};
// 문제 모양: 정답 배치(조각 종류 + 꼭짓점)를 함께 적는다. 그림자는 정답 조각을 합친 모양. up=위아래가 있는 그림(똑바로 선 채 좌우 뒤집기만)
const TG_SHAPES=[
  {name:'정사각형',sol:[['L',[[0,4],[4,4],[2,2]]],['L',[[0,4],[2,2],[0,0]]],['M',[[4,0],[2,0],[4,2]]],['S',[[4,4],[4,2],[3,3]]],['Q',[[2,2],[3,3],[4,2],[3,1]]],['S',[[2,2],[3,1],[1,1]]],['R',[[0,0],[1,1],[3,1],[2,0]]]]},
  {name:'큰 삼각형',sol:[['L',[[5,0],[5,4],[3,2]]],['R',[[6,1],[6,3],[5,2],[5,0]]],['S',[[6,3],[6,1],[7,2]]],['L',[[5,4],[1,4],[3,2]]],['M',[[5,4],[5,2],[7,4]]],['Q',[[7,2],[8,3],[7,4],[6,3]]],['S',[[9,4],[7,4],[8,3]]]]},
  {name:'사다리꼴',sol:[['M',[[3,0],[3,2],[1,0]]],['L',[[1,4],[1,0],[3,2]]],['R',[[4,1],[4,3],[3,2],[3,0]]],['S',[[4,3],[4,1],[5,2]]],['Q',[[3,2],[4,3],[3,4],[2,3]]],['L',[[7,4],[3,4],[5,2]]],['S',[[3,4],[1,4],[2,3]]]]},
  {name:'평행사변형',sol:[['L',[[5,0],[5,4],[3,2]]],['M',[[5,0],[7,0],[5,2]]],['Q',[[7,0],[8,1],[7,2],[6,1]]],['S',[[7,0],[9,0],[8,1]]],['R',[[6,3],[6,1],[5,2],[5,4]]],['S',[[6,3],[6,1],[7,2]]],['L',[[5,4],[1,4],[3,2]]]]},
  {name:'화살촉',sol:[['L',[[3,0],[3,4],[1,2]]],['L',[[3,0],[7,0],[5,2]]],['R',[[4,1],[4,3],[3,2],[3,0]]],['S',[[4,3],[4,1],[5,2]]],['M',[[3,4],[3,2],[5,4]]],['Q',[[5,2],[6,3],[5,4],[4,3]]],['S',[[7,4],[5,4],[6,3]]]]},
  {name:'집',up:1,sol:[['Q',[[4,1],[5,2],[4,3],[3,2]]],['R',[[3,4],[3,2],[2,3],[2,5]]],['S',[[3,4],[3,2],[4,3]]],['S',[[6,3],[4,3],[5,2]]],['L',[[6,5],[2,5],[4,3]]],['L',[[4,3],[8,3],[6,5]]],['M',[[8,5],[6,5],[8,3]]]]},
  {name:'물고기',sol:[['Q',[[5,1],[6,2],[5,3],[4,2]]],['L',[[4,2],[4,6],[2,4]]],['L',[[4,6],[4,2],[6,4]]],['S',[[8,2],[8,4],[7,3]]],['S',[[8,4],[6,4],[7,3]]],['M',[[8,4],[8,6],[6,4]]],['R',[[3,5],[1,5],[2,6],[4,6]]]]},
  {name:'돛단배',up:1,sol:[['M',[[6,3],[6,1],[8,3]]],['R',[[7,4],[7,6],[6,5],[6,3]]],['S',[[7,6],[7,4],[8,5]]],['L',[[2,5],[6,5],[4,7]]],['L',[[8,7],[4,7],[6,5]]],['Q',[[8,5],[9,6],[8,7],[7,6]]],['S',[[8,5],[10,5],[9,6]]]]},
  // 12-07 '외워서 풀기' 막기: 일곱 조각을 무작위로 변 맞대 붙인 배치 중 구멍 없고 판에 들어가는 것을 눈으로 골라 더함(돌리기·뒤집기로 같은 모양 없음)
  {name:'보석',sol:[['M',[[4,4],[2,4],[4,2]]],['R',[[3,5],[1,5],[2,4],[4,4]]],['L',[[0,2],[4,2],[2,4]]],['L',[[4,2],[0,2],[2,0]]],['Q',[[0,4],[1,5],[2,4],[1,3]]],['S',[[0,4],[0,2],[1,3]]],['S',[[1,5],[3,5],[2,6]]]]},
  {name:'지붕',sol:[['S',[[5,2],[3,2],[4,3]]],['L',[[5,2],[1,2],[3,0]]],['M',[[1,2],[3,2],[1,4]]],['Q',[[4,3],[3,4],[2,3],[3,2]]],['R',[[1,4],[1,2],[0,3],[0,5]]],['L',[[4,5],[0,5],[2,3]]],['S',[[4,5],[4,3],[3,4]]]]},
  {name:'나룻배',sol:[['S',[[4,2],[4,0],[5,1]]],['L',[[4,0],[4,4],[2,2]]],['S',[[4,4],[4,2],[5,3]]],['Q',[[5,3],[4,2],[5,1],[6,2]]],['M',[[2,4],[2,2],[4,4]]],['R',[[1,3],[1,1],[2,2],[2,4]]],['L',[[0,0],[4,0],[2,2]]]]},
  {name:'비탈',sol:[['R',[[3,2],[1,2],[2,3],[4,3]]],['M',[[1,2],[1,0],[3,2]]],['S',[[1,2],[1,0],[0,1]]],['S',[[2,3],[4,3],[3,4]]],['L',[[0,1],[0,5],[2,3]]],['L',[[4,5],[0,5],[2,3]]],['Q',[[3,4],[4,3],[5,4],[4,5]]]]},
  {name:'마름모',sol:[['R',[[3,2],[1,2],[2,1],[4,1]]],['M',[[1,2],[1,4],[3,2]]],['L',[[1,4],[5,4],[3,2]]],['S',[[4,1],[2,1],[3,0]]],['Q',[[4,3],[5,2],[4,1],[3,2]]],['S',[[1,4],[1,2],[0,3]]],['L',[[5,4],[1,4],[3,6]]]]},
  {name:'막대',sol:[['M',[[2,4],[2,2],[4,4]]],['R',[[1,3],[1,5],[2,4],[2,2]]],['S',[[4,4],[2,4],[3,5]]],['S',[[1,3],[1,5],[0,4]]],['L',[[2,2],[6,2],[4,4]]],['Q',[[3,5],[2,6],[1,5],[2,4]]],['L',[[6,2],[2,2],[4,0]]]]},
  {name:'구두',sol:[['L',[[4,0],[0,0],[2,2]]],['L',[[2,2],[6,2],[4,0]]],['M',[[6,2],[6,4],[4,2]]],['R',[[3,3],[1,3],[2,2],[4,2]]],['S',[[3,3],[5,3],[4,2]]],['Q',[[1,1],[2,2],[1,3],[0,2]]],['S',[[0,0],[0,2],[1,1]]]]},
  {name:'말풍선',sol:[['L',[[4,1],[4,5],[2,3]]],['R',[[5,2],[5,0],[4,1],[4,3]]],['L',[[1,0],[5,0],[3,2]]],['S',[[2,3],[2,1],[3,2]]],['S',[[2,1],[2,3],[1,2]]],['Q',[[2,1],[1,0],[0,1],[1,2]]],['M',[[0,3],[2,3],[0,1]]]]},
  {name:'창고',up:1,sol:[['M',[[0,4],[0,2],[2,4]]],['L',[[0,2],[4,2],[2,4]]],['R',[[4,2],[2,2],[3,1],[5,1]]],['L',[[5,1],[5,5],[3,3]]],['S',[[2,4],[4,4],[3,3]]],['S',[[2,2],[0,2],[1,1]]],['Q',[[2,0],[3,1],[2,2],[1,1]]]]},
  {name:'나팔',sol:[['R',[[3,1],[5,1],[4,2],[2,2]]],['S',[[3,1],[5,1],[4,0]]],['L',[[4,2],[0,2],[2,4]]],['M',[[0,4],[2,4],[0,2]]],['L',[[5,5],[5,1],[3,3]]],['Q',[[3,3],[2,4],[3,5],[4,4]]],['S',[[5,5],[3,5],[4,4]]]]},
  {name:'리본',sol:[['R',[[2,3],[0,3],[1,2],[3,2]]],['M',[[1,2],[3,2],[1,0]]],['L',[[1,0],[5,0],[3,2]]],['S',[[1,0],[1,2],[0,1]]],['L',[[2,3],[6,3],[4,1]]],['S',[[0,1],[0,3],[1,2]]],['Q',[[5,2],[6,1],[5,0],[4,1]]]]},
  {name:'가면',sol:[['S',[[2,2],[0,2],[1,3]]],['L',[[4,2],[0,2],[2,0]]],['M',[[0,0],[0,2],[2,0]]],['R',[[4,2],[2,2],[3,3],[5,3]]],['L',[[2,0],[6,0],[4,2]]],['Q',[[4,2],[5,3],[6,2],[5,1]]],['S',[[6,2],[6,0],[5,1]]]]},
  {name:'날개',sol:[['R',[[2,2],[0,2],[1,1],[3,1]]],['M',[[0,2],[2,2],[0,4]]],['L',[[4,4],[0,4],[2,2]]],['S',[[3,1],[1,1],[2,0]]],['Q',[[4,2],[3,1],[2,2],[3,3]]],['S',[[4,2],[4,4],[3,3]]],['L',[[2,0],[6,0],[4,2]]]]},
  {name:'성',up:1,sol:[['S',[[3,0],[3,2],[4,1]]],['R',[[2,1],[2,3],[3,2],[3,0]]],['L',[[4,5],[4,1],[2,3]]],['M',[[2,1],[0,1],[2,3]]],['L',[[0,5],[0,1],[2,3]]],['Q',[[1,4],[2,3],[3,4],[2,5]]],['S',[[2,5],[0,5],[1,4]]]]},
  {name:'미끄럼틀',sol:[['M',[[3,1],[3,3],[1,1]]],['S',[[3,1],[3,3],[4,2]]],['L',[[1,5],[1,1],[3,3]]],['L',[[1,5],[5,5],[3,3]]],['Q',[[3,3],[4,2],[5,3],[4,4]]],['R',[[2,0],[0,0],[1,1],[3,1]]],['S',[[5,5],[5,3],[4,4]]]]},
  {name:'언덕',sol:[['R',[[2,2],[4,2],[3,1],[1,1]]],['L',[[2,2],[6,2],[4,4]]],['M',[[6,4],[6,2],[4,4]]],['S',[[6,2],[4,2],[5,1]]],['Q',[[4,0],[5,1],[4,2],[3,1]]],['L',[[4,4],[0,4],[2,2]]],['S',[[1,3],[1,1],[2,2]]]]},
  {name:'널빤지',sol:[['L',[[7,3],[3,3],[5,1]]],['M',[[3,1],[3,3],[5,1]]],['S',[[3,1],[3,3],[2,2]]],['R',[[5,1],[3,1],[4,0],[6,0]]],['Q',[[5,1],[6,0],[7,1],[6,2]]],['S',[[7,1],[7,3],[6,2]]],['L',[[4,0],[0,0],[2,2]]]]},
  {name:'종',up:1,sol:[['M',[[2,1],[0,1],[2,3]]],['S',[[2,1],[2,3],[3,2]]],['R',[[2,1],[0,1],[1,0],[3,0]]],['L',[[0,1],[0,5],[2,3]]],['Q',[[3,2],[4,1],[3,0],[2,1]]],['L',[[5,4],[1,4],[3,2]]],['S',[[4,3],[4,1],[3,2]]]]},
  {name:'로켓',sol:[['R',[[4,2],[4,4],[3,3],[3,1]]],['M',[[3,1],[3,3],[1,1]]],['L',[[0,4],[4,4],[2,2]]],['S',[[0,4],[2,4],[1,5]]],['L',[[4,0],[4,4],[6,2]]],['S',[[4,2],[4,0],[3,1]]],['Q',[[2,2],[1,1],[0,2],[1,3]]]]},
  {name:'새',sol:[['M',[[4,3],[4,5],[2,3]]],['L',[[4,3],[0,3],[2,1]]],['S',[[4,5],[4,3],[5,4]]],['R',[[1,4],[3,4],[2,3],[0,3]]],['L',[[3,2],[7,2],[5,4]]],['S',[[5,2],[3,2],[4,1]]],['Q',[[3,0],[4,1],[3,2],[2,1]]]]},
  {name:'부채',sol:[['L',[[4,5],[4,1],[2,3]]],['M',[[4,3],[6,3],[4,5]]],['R',[[6,3],[4,3],[5,2],[7,2]]],['S',[[5,2],[7,2],[6,1]]],['L',[[0,1],[4,1],[2,3]]],['S',[[4,1],[4,3],[5,2]]],['Q',[[6,1],[5,2],[4,1],[5,0]]]]},
  {name:'금붕어',sol:[['L',[[4,5],[4,1],[6,3]]],['S',[[4,3],[4,5],[3,4]]],['R',[[3,2],[3,4],[4,3],[4,1]]],['M',[[3,4],[1,4],[3,2]]],['L',[[0,1],[4,1],[2,3]]],['Q',[[1,2],[2,3],[1,4],[0,3]]],['S',[[1,1],[3,1],[2,0]]]]},
  {name:'천막',up:1,sol:[['M',[[1,2],[1,4],[3,2]]],['R',[[0,3],[0,5],[1,4],[1,2]]],['L',[[5,4],[1,4],[3,2]]],['S',[[3,4],[5,4],[4,5]]],['L',[[1,2],[5,2],[3,0]]],['S',[[5,2],[3,2],[4,3]]],['Q',[[6,3],[5,4],[4,3],[5,2]]]]},
  {name:'고양이',up:1,sol:[['L',[[4,2],[0,2],[2,4]]],['S',[[0,2],[2,2],[1,1]]],['L',[[6,2],[2,2],[4,0]]],['M',[[4,4],[4,2],[2,4]]],['Q',[[1,1],[2,0],[3,1],[2,2]]],['R',[[4,4],[4,2],[5,3],[5,5]]],['S',[[4,2],[6,2],[5,3]]]]},
  {name:'오리',sol:[['L',[[1,4],[5,4],[3,2]]],['M',[[1,2],[1,4],[3,2]]],['L',[[1,2],[5,2],[3,0]]],['S',[[5,2],[3,2],[4,3]]],['Q',[[5,4],[4,3],[5,2],[6,3]]],['R',[[1,4],[3,4],[2,5],[0,5]]],['S',[[1,2],[1,4],[0,3]]]]},
  {name:'하트',sol:[['L',[[5,1],[1,1],[3,3]]],['M',[[5,3],[3,3],[5,1]]],['S',[[5,1],[3,1],[4,0]]],['L',[[5,3],[1,3],[3,5]]],['R',[[2,0],[0,0],[1,1],[3,1]]],['S',[[3,3],[1,3],[2,2]]],['Q',[[0,2],[1,3],[2,2],[1,1]]]]},
  {name:'거북',up:1,sol:[['M',[[0,2],[2,2],[0,4]]],['L',[[0,2],[4,2],[2,0]]],['R',[[3,3],[1,3],[2,2],[4,2]]],['S',[[1,3],[3,3],[2,4]]],['Q',[[2,4],[1,5],[0,4],[1,3]]],['L',[[6,4],[2,4],[4,2]]],['S',[[5,4],[3,4],[4,5]]]]},
  {name:'고깔',up:1,sol:[['R',[[3,2],[3,0],[2,1],[2,3]]],['L',[[3,0],[3,4],[5,2]]],['M',[[3,4],[1,4],[3,2]]],['S',[[2,3],[2,1],[1,2]]],['L',[[7,4],[3,4],[5,2]]],['Q',[[0,3],[1,2],[2,3],[1,4]]],['S',[[5,4],[3,4],[4,5]]]]},
  {name:'굴뚝 집',up:1,sol:[['M',[[4,2],[2,2],[4,4]]],['L',[[1,2],[5,2],[3,0]]],['R',[[5,3],[5,5],[4,4],[4,2]]],['L',[[1,5],[5,5],[3,3]]],['Q',[[2,2],[1,3],[2,4],[3,3]]],['S',[[2,2],[0,2],[1,3]]],['S',[[1,3],[1,5],[2,4]]]]},
  {name:'고래',sol:[['L',[[5,5],[5,1],[3,3]]],['R',[[5,2],[5,4],[6,3],[6,1]]],['L',[[1,1],[5,1],[3,3]]],['M',[[2,4],[2,2],[4,4]]],['S',[[2,2],[2,4],[1,3]]],['Q',[[1,3],[0,2],[1,1],[2,2]]],['S',[[5,0],[5,2],[6,1]]]]},
  {name:'화살표',sol:[['R',[[2,1],[4,1],[3,0],[1,0]]],['L',[[6,1],[2,1],[4,3]]],['L',[[0,3],[4,3],[2,1]]],['S',[[4,3],[2,3],[3,4]]],['M',[[0,3],[2,3],[0,5]]],['Q',[[3,4],[2,5],[1,4],[2,3]]],['S',[[0,5],[2,5],[1,4]]]]},
  {name:'대문',up:1,sol:[['S',[[3,4],[3,2],[4,3]]],['L',[[3,0],[3,4],[1,2]]],['S',[[3,2],[3,0],[4,1]]],['Q',[[4,1],[5,2],[4,3],[3,2]]],['M',[[1,4],[1,2],[3,4]]],['L',[[5,2],[5,6],[3,4]]],['R',[[1,4],[1,2],[0,3],[0,5]]]]},
  {name:'쪽배',up:1,sol:[['M',[[4,3],[6,3],[4,1]]],['R',[[4,3],[6,3],[5,4],[3,4]]],['L',[[8,1],[4,1],[6,3]]],['S',[[4,3],[4,1],[3,2]]],['Q',[[3,4],[4,3],[3,2],[2,3]]],['S',[[8,1],[6,1],[7,0]]],['L',[[4,1],[0,1],[2,3]]]]},
  {name:'그릇',sol:[['L',[[4,3],[0,3],[2,1]]],['S',[[4,3],[2,3],[3,4]]],['S',[[0,3],[2,3],[1,4]]],['M',[[0,1],[0,3],[2,1]]],['L',[[2,1],[6,1],[4,3]]],['R',[[4,1],[6,1],[5,0],[3,0]]],['Q',[[1,4],[2,3],[3,4],[2,5]]]]},
  {name:'쐐기',sol:[['M',[[4,2],[4,4],[2,2]]],['R',[[4,2],[4,4],[5,3],[5,1]]],['L',[[0,2],[4,2],[2,0]]],['Q',[[4,0],[3,1],[4,2],[5,1]]],['S',[[5,3],[5,1],[6,2]]],['L',[[0,4],[4,4],[2,2]]],['S',[[4,0],[2,0],[3,1]]]]},
  {name:'깔때기',sol:[['S',[[3,3],[5,3],[4,4]]],['L',[[1,3],[5,3],[3,1]]],['M',[[1,1],[1,3],[3,1]]],['R',[[1,1],[3,1],[2,0],[0,0]]],['S',[[1,3],[3,3],[2,4]]],['L',[[2,0],[6,0],[4,2]]],['Q',[[4,4],[3,5],[2,4],[3,3]]]]},
  {name:'방패',sol:[['L',[[5,3],[1,3],[3,5]]],['R',[[2,2],[0,2],[1,3],[3,3]]],['S',[[0,2],[2,2],[1,1]]],['M',[[5,3],[5,1],[3,3]]],['Q',[[3,3],[4,2],[3,1],[2,2]]],['S',[[3,1],[5,1],[4,2]]],['L',[[4,0],[0,0],[2,2]]]]},
];
// 모양 k를 방향 o(0~7: 아래 두 비트=90° 돌리기 횟수, 4=좌우 뒤집기 — 조각과 같은 규칙)로 → {name, w, h, keys(그림자 사분 삼각형), sol:[{i 조각 번호, t, o, x, y}]} (왼쪽 위 0,0 기준)
function tgShape(k,o=0){
  const d=TG_SHAPES[k],f=([x,y])=>{let p=o&4?[-x,y]:[x,y];for(let r=0;r<(o&3);r++)p=[-p[1],p[0]];return p};
  const src=d.sol.map(([t,v])=>[t,v.map(f)]),all=src.flatMap(s=>s[1]),mx=Math.min(...all.map(p=>p[0])),my=Math.min(...all.map(p=>p[1])),seen={};
  const sol=src.map(([t,v])=>{
    const vv=v.map(([x,y])=>[x-mx,y-my]),x=Math.min(...vv.map(p=>p[0])),y=Math.min(...vv.map(p=>p[1])),want=tgKeysOf(vv).sort().join();
    const o=[0,1,2,3,4,5,6,7].find(o=>tgQ(t,o,x,y).sort().join()===want),nth=seen[t]=(seen[t]||0)+1;
    const i=TG_SET.map((u,j)=>u===t?j:-1).filter(j=>j>=0)[nth-1]; // 같은 종류는 앞 조각부터
    return{i,t,o:o==null?-1:o,x,y};
  });
  return{name:d.name,w:Math.max(...all.map(p=>p[0]))-mx,h:Math.max(...all.map(p=>p[1]))-my,keys:new Set(sol.flatMap(s=>tgQ(s.t,s.o,s.x,s.y))),sol};
}
// 그림자 칸(TG_W×TG_TOP)에 들어가는 방향들(판마다 이 중 하나로 낸다). up 모양은 똑바로 선 채 좌우 뒤집기만
const tgOrients=k=>(TG_SHAPES[k].up?[0,4]:[0,1,2,3,4,5,6,7]).filter(o=>{const S=tgShape(k,o);return S.w<=TG_W&&S.h<=TG_TOP});
// 방향 바꾸기: 90° 돌리기 / 좌우 뒤집기(뒤집은 뒤 돌린 방향은 반대가 된다)
const tgTurn=(o,flip)=>flip?((o&4)^4)|((4-(o&3))&3):(o&4)|((o+1)&3);
// 정답 판정: 일곱 조각이 모두 정수 칸에 놓이고, 서로 겹치지 않으며, 그림자를 빈틈없이 덮는다(정답 배치와 같을 필요 없음)
function tgCheck(keys,pcs){
  if(!Array.isArray(pcs)||pcs.map(p=>p.t).sort().join()!==TG_SET.slice().sort().join())return false;
  const got=new Set();
  for(const p of pcs){if(!Number.isInteger(p.x)||!Number.isInteger(p.y)||!(p.o>=0&&p.o<8))return false;
    for(const k of tgQ(p.t,p.o,p.x,p.y)){if(!keys.has(k)||got.has(k))return false;got.add(k)}}
  return got.size===keys.size;
}
// 판 하나: 모양을 고르고, 판에 들어가는 방향 중 하나로(ctx.R만 씀 — 같은 시드면 같은 문제)
const tgNew=R=>{const k=Math.floor(R()*TG_SHAPES.length),os=tgOrients(k);return tgShape(k,os[Math.floor(R()*os.length)])};
// 끝난 뒤 복기(글자 줄): 성공은 넓이 검산, 실패는 정답 배치 그림. 칸마다 3글자: 한 조각이면 AAA, 대각선으로 나뉘면 A\B(왼아래 A·오른위 B) 또는 A/B(왼위 A·오른아래 B)
const TG_AB='ABCDEFG',TG_CN=['금빛','빨간','파란','초록','보라','주황','청록']; // 조각 색 이름(아래 COL과 같은 순서 — COL을 바꾸면 함께)
function tgReview(S,pcs,ok){const A=p=>tgQ(p.t,p.o,p.x,p.y).length/4;
  if(ok){const all=pcs.flatMap(p=>tgQ(p.t,p.o,p.x,p.y)),u=new Set(all).size;return[`그림자 ${S.keys.size/4}칸 = 조각 ${pcs.map(A).join('+')} · 겹침 ${(all.length-u)/4}칸 ✓`]}
  const own=new Map();for(const s of S.sol)for(const q of tgQ(s.t,s.o,s.x,s.y))own.set(q,TG_AB[s.i]);
  const out=['정답 배치 · 글자 = 조각, / \\ 는 칸을 대각선으로 나눈 곳'];
  const nm=i=>`${TG_AB[i]} ${TG_CN[i]} ${TG_NAME[TG_SET[i]]}`;out.push([0,1,2].map(nm).join(' · '),[3,4].map(nm).join(' · '),[5,6].map(nm).join(' · '));
  for(let y=0;y<S.h;y++){let l='';for(let x=0;x<S.w;x++){const[a,b,c,d]=[0,1,2,3].map(q=>own.get(tgKey(x,y,q))||' ');
      l+=a===b&&b===c&&c===d?a+a+a:a===b&&c===d?d+'\\'+a:a===d&&b===c?a+'/'+b:'???'}
    out.push(l.trimEnd())}
  return out}
const TG_ODDS=.6; // 봇이 풀 확률
const EXPORT={tgNew,tgReview,TG_AB,tgTurn,TG_T,TG_W,TG_H,TG_TOP,TG_TY,TG_SET,TG_SHAPES,TG_ODDS,tgPoly,tgQ,tgBox,tgShape,tgOrients,tgCheck};
// CORE END

const mmss=s=>`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
const COL=['#c9a45c','#c0605a','#5b8fc7','#5bbf8a','#a77bdb','#e0874a','#4cb5c2'];
// 조각 상자: 처음 놓이는 자리(판 아래쪽, 그림자 칸 밖)
const HOME=[[0,0,6.6],[0,4.6,6.6],[0,0,8.9],[0,2.4,8.9],[0,4.8,8.9],[0,4.8,10],[0,7,10]];
const pts=(v,x,y)=>v.map(([a,b])=>`${a+x},${b+y}`).join(' ');
const solSvg=(S,fill,vb)=>`<svg viewBox="${vb||`-.2 -.2 ${S.w+.4} ${S.h+.4}`}" aria-hidden="true">${S.sol.map(s=>`<polygon points="${pts(tgPoly(s.t,s.o),s.x,s.y)}" fill="${fill||COL[s.i]}" stroke="${fill||'#0b0b0f'}" stroke-width="${fill?.05:.06}" stroke-linejoin="round"/>`).join('')}</svg>`;

LS.register({
  id:'tangram',title:'칠교 실루엣',cat:'puzzle',players:1,range:[1,1],limit:TG_T,
  sim(R,players){const id=players&&players[0]?players[0].id:'me',solved=R()<TG_ODDS;return{order:[id],solved,score:{[id]:solved?Math.floor(TG_T*(.2+.6*R())):0}}},
  desc:'일곱 조각으로 그림자 모양 채우기.',
  goal:"그림자 모양을 빈틈없이 채우기",core:["칠교 조각 일곱 개를 모두 써요.","끌어서 옮기고, 눌러서 돌리기·뒤집기를 해요.","조각끼리 겹치면 안 돼요."],
  rules:`<ol><li>칠교 조각 일곱 개로 위쪽 <b>그림자 모양</b>을 빈틈없이 채워요.</li>
<li>조각을 끌어 옮기면 칸에 맞춰 붙어요.</li>
<li>조각을 누르면 골라지고, <b>돌리기</b>(90°)·<b>뒤집기</b> 단추로 방향을 바꿔요.</li>
<li>조각끼리 겹치면 안 되고, 일곱 조각을 모두 써야 해요.</li>
<li>제한 시간 <b>4분</b>, 힌트 <b>1번</b>(조각 하나를 제자리에 놓아 줌).</li></ol>`,
  intro:{kick:'PUZZLE 05',slides:[
    {art:`<div class="tcard"><div class="kick">PUZZLE 05</div><div class="tt serif">칠교 실루엣</div><div class="ts">RETRY ROOM · 혼자 도전</div><div class="ln2"></div></div>`,
     line:'재도전 방의 퍼즐, 칠교 실루엣을 소개하겠습니다.'},
    {art:`<div class="tangram-demo">${solSvg(tgShape(0))}</div>`,
     line:'정사각형 하나를 일곱 조각으로 나눈 칠교판입니다.',memo:'큰 삼각형 2, 중간 삼각형 1, 작은 삼각형 2, 정사각형 1, 평행사변형 1.'},
    {art:`<div class="tangram-demo tangram-wide">${solSvg(tgShape(7),'#34343e')}</div>`,
     line:'그림자 모양을 일곱 조각으로 빈틈없이 채우십시오.',memo:'조각끼리 겹치면 안 됩니다. 일곱 조각을 모두 씁니다.'},
    {art:`<div class="tlw"><div class="tangram-demo tangram-sm">${solSvg(tgShape(7))}</div><div class="tl"><span>↻ 돌리기</span><span>⇋ 뒤집기</span></div></div>`,
     line:'조각을 끌어 옮기면 칸에 맞춰 붙습니다. 방향은 돌리기와 뒤집기 단추로 바꿉니다.',memo:'조각을 한 번 누르면 골라집니다. 돌리기는 한 번에 90도입니다.'},
    {art:`<div class="tlw"><div class="tl"><span>4:00</span>·<span>힌트 1번</span></div><div class="tlb">시간 안에 그림자를 채우면 재도전 성공</div></div>`,
     line:'그럼, 게임을 시작하겠습니다.',memo:'힌트는 조각 하나를 제자리에 놓아 줍니다.'},
  ]},
  css:`/* 12-06 UI 최적화: 11px 미만 글씨를 11px로 */
.tangram-demo{width:min(170px,46vw)}.tangram-demo svg{display:block;width:100%}.tangram-demo.tangram-wide{width:min(230px,62vw)}.tangram-demo.tangram-sm{width:min(150px,40vw)}
.tangram-fd{display:block;width:min(100%,calc((100svh - 230px) * ${TG_W/TG_H}));margin:2px auto 0;touch-action:none;border:1px solid var(--line);border-radius:12px;background:#101015}
.tangram-fd polygon[data-i]{cursor:grab}
.tangram-fd.tangram-ok{border-color:var(--grn);box-shadow:0 0 0 2px rgba(91,191,138,.3),0 0 24px rgba(91,191,138,.25)}
.tangram-fd.tangram-hot{animation:tangram-hot 1s infinite}
@keyframes tangram-hot{50%{border-color:var(--red);box-shadow:0 0 0 2px var(--red),0 0 18px rgba(224,87,77,.45)}}
.tangram-msg{font-size:13px;line-height:1.45;color:var(--gold2);text-align:center;min-height:38px;margin-top:6px;display:flex;align-items:center;justify-content:center;gap:6px}
.tangram-msg b{flex:none;font-size:11px;font-weight:900;color:#1a140a;background:var(--gold);border-radius:4px;padding:0 5px;line-height:17px}`,
  async play(ctx){
    const S=tgNew(ctx.R),ox=Math.floor((TG_W-S.w)/2),oy=Math.floor((TG_TOP-S.h)/2);
    let pc=TG_SET.map((t,i)=>({t,o:HOME[i][0],x:HOME[i][1],y:HOME[i][2]})),zs=[0,1,2,3,4,5,6],sel=-1,drag=null,fin=false,hintUsed=false,win=null,hot=false;
    const grid=[];for(let y=0;y<=TG_TOP;y++)for(let x=0;x<=TG_W;x++)grid.push(`<circle cx="${x}" cy="${y}" r=".045" fill="rgba(236,210,154,.22)"/>`);
    ctx.body.innerHTML=`<svg class="tangram-fd" viewBox="-.15 -.15 ${TG_W+.3} ${TG_H+.3}" role="group" aria-label="칠교 판"><g>${S.sol.map(s=>`<polygon points="${pts(tgPoly(s.t,s.o),s.x+ox,s.y+oy)}" fill="#2f2f39" stroke="#2f2f39" stroke-width=".05" stroke-linejoin="round"/>`).join('')}${grid.join('')}<path d="M.2 ${TG_TOP+.3}H${TG_W-.2}" stroke="rgba(201,164,92,.25)" stroke-width=".03" stroke-dasharray=".15 .15"/></g><g class="tangram-pcs"></g></svg><div class="tangram-msg"></div>`;
    const fd=ctx.body.querySelector('.tangram-fd'),g=fd.querySelector('.tangram-pcs'),msg=ctx.body.querySelector('.tangram-msg');
    const say=t=>{msg.innerHTML=`<b>딜러</b><span>${esc(t)}</span>`};
    const rel=p=>({t:p.t,o:p.o,x:p.x-ox,y:p.y-oy});
    const draw=()=>{g.innerHTML=zs.map(i=>{const p=pc[i];return`<polygon data-i="${i}" points="${pts(tgPoly(p.t,p.o),p.x,p.y)}" fill="${COL[i]}" fill-opacity=".92" stroke="${i===sel?'#fff4d6':'#0b0b0f'}" stroke-width="${i===sel?.09:.05}" stroke-linejoin="round" role="button" aria-label="${TG_NAME[p.t]}"/>`}).join('');
      for(const b of ctx.bar.querySelectorAll('[data-rot]'))b.disabled=sel<0||fin};
    const fill=()=>{const got=new Set();for(const p of pc)if(Number.isInteger(p.x)&&Number.isInteger(p.y))for(const q of tgQ(p.t,p.o,p.x-ox,p.y-oy))if(S.keys.has(q))got.add(q);return Math.round(100*got.size/S.keys.size)};
    const check=()=>{draw();if(fin)return;if(tgCheck(S.keys,pc.map(rel))){win&&win(true);return}say(`${S.name} · 그림자 ${fill()}% 채움`)};
    const clamp=p=>{const[w,h]=tgBox(p.t,p.o);p.x=Math.max(0,Math.min(TG_W-w,p.x));p.y=Math.max(0,Math.min(TG_H-h,p.y))};
    const snap=p=>{p.x=Math.round(p.x);p.y=Math.round(p.y);clamp(p)};
    const top=i=>{zs=zs.filter(j=>j!==i).concat(i)};
    const at=e=>{const m=fd.getScreenCTM();return m?new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse()):{x:0,y:0}};
    fd.addEventListener('pointerdown',e=>{if(fin)return;const el=e.target.closest('polygon[data-i]');if(!el)return;e.preventDefault();
      const i=+el.dataset.i,q=at(e);sel=i;top(i);drag={i,dx:q.x-pc[i].x,dy:q.y-pc[i].y,moved:false};try{fd.setPointerCapture(e.pointerId)}catch(_){}draw()});
    fd.addEventListener('pointermove',e=>{if(!drag)return;const q=at(e),p=pc[drag.i];p.x=q.x-drag.dx;p.y=q.y-drag.dy;clamp(p);drag.moved=true;draw()});
    const up=()=>{if(!drag)return;const d=drag;drag=null;if(d.moved)snap(pc[d.i]);check()};
    fd.addEventListener('pointerup',up);fd.addEventListener('pointercancel',up);
    // 돌리기(90°)·뒤집기: 조각 가운데를 지키며 방향만 바꾼다
    const turn=flip=>{if(sel<0||fin)return;const p=pc[sel],[w,h]=tgBox(p.t,p.o),cx=p.x+w/2,cy=p.y+h/2;
      p.o=tgTurn(p.o,flip);const[w2,h2]=tgBox(p.t,p.o);p.x=Math.round(cx-w2/2);p.y=Math.round(cy-h2/2);clamp(p);check()};
    const hint=()=>{ // 아직 맞지 않은 정답 자리 하나(큰 조각부터)에 같은 종류 조각을 놓는다
      if(hintUsed)return;hintUsed=true;
      const key=(t,o,x,y)=>tgQ(t,o,x,y).sort().join(),done=new Set(),free=[];
      for(const s of S.sol){const want=key(s.t,s.o,s.x,s.y),i=pc.findIndex((p,i)=>!done.has(i)&&p.t===s.t&&Number.isInteger(p.x)&&Number.isInteger(p.y)&&key(p.t,p.o,p.x-ox,p.y-oy)===want);if(i>=0)done.add(i);else free.push(s)}
      const s=free.sort((a,b)=>tgQ(b.t,0,0,0).length-tgQ(a.t,0,0,0).length)[0];if(!s)return;
      const i=pc.findIndex((p,i)=>!done.has(i)&&p.t===s.t);pc[i]={t:s.t,o:s.o,x:s.x+ox,y:s.y+oy};top(i);sel=-1;
      const hk=new Set(tgQ(s.t,s.o,s.x,s.y));
      pc.forEach((p,j)=>{if(j!==i&&Number.isInteger(p.x)&&Number.isInteger(p.y)&&tgQ(p.t,p.o,p.x-ox,p.y-oy).some(q=>hk.has(q)))pc[j]={t:p.t,o:HOME[j][0],x:HOME[j][1],y:HOME[j][2]}});
      check();if(!fin)say(`${TG_NAME[s.t]}을 제자리에 놓아 드렸습니다.`);
    };
    draw();say(`'${S.name}' 그림자입니다. 조각을 끌어 그림자 위에 놓으십시오.`);
    ctx.card({kick:'PUZZLE 05',big:'칠교 실루엣',sm:`그림자: ${S.name} · 제한 시간 4분`});
    await ctx.wait(1900);
    const t0=ctx.now(),left=()=>Math.max(0,Math.ceil(TG_T*(ctx.players[0].tm||1)-(ctx.now()-t0)/1000)); // tm: 일곱 밤 재도전 방은 짧게(12-20)
    ctx.bar.innerHTML='<button class="btn" data-rot="0">↻ 돌리기</button><button class="btn" data-rot="1">⇋ 뒤집기</button><button class="btn ghost">힌트 1번</button>';
    const [bRot,bFlip,bHint]=ctx.bar.querySelectorAll('button');
    bRot.onclick=()=>turn(false);bFlip.onclick=()=>turn(true);bHint.onclick=()=>{hint();bHint.disabled=true};
    draw(); // 첫 안내('조각을 끌어…')가 첫 조작 전까지 남게, 채움 % 글로 덮지 않음
    const solved=await ctx.input(res=>{
      win=res;
      (async()=>{while(!fin){ctx.pill(mmss(left()));if(left()<=10&&!hot){hot=true;fd.classList.add('tangram-hot');say('10초 남았습니다.')}if(!left()){res(false);return}await ctx.wait(250)}})(); // 마지막 10초는 판이 빨갛게 깜빡임
      if(ctx.auto)(async()=>{ // 자동 시험: 조각을 하나씩 정답 자리로 옮긴다
        for(const s of S.sol){const p=pc[s.i],x0=p.x,y0=p.y,x1=s.x+ox,y1=s.y+oy;sel=s.i;top(s.i);p.o=s.o;
          for(let f=1;f<=5;f++){p.x=f<5?x0+(x1-x0)*f/5:x1;p.y=f<5?y0+(y1-y0)*f/5:y1;check();await ctx.wait(300)}}
      })();
    });
    fin=true;const s=left(),pct=solved?100:fill(),pcs=pc.map(rel);ctx.bar.innerHTML='';sel=-1;
    fd.classList.remove('tangram-hot');ctx.flash(solved?'성공':'실패',solved?'good':'bad',solved?`${mmss(s)} 남기고 풀었습니다`:'시간이 다 됐습니다');
    if(solved){fd.classList.add('tangram-ok');draw();say(`완성입니다. ${mmss(s)} 남기고 풀었습니다.`);await ctx.wait(1500)}
    else{pc=pc.map((p,j)=>{const t=S.sol.find(x=>x.i===j);return{t:p.t,o:t.o,x:t.x+ox,y:t.y+oy}});draw();say('시간이 다 됐습니다. 정답은 이렇습니다.');
      if(ctx.auto)await ctx.wait(800);else await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()});}
    ctx.done({order:['me'],solved,score:{me:solved?s:0},unit:'초',note:'시간 안에 그림자를 채우지 못했습니다.',
      mine:[['남은 시간',solved?mmss(s):'0:00'],['그림자',S.name],['채운 비율',pct+'%'],['힌트',hintUsed?'씀':'안 씀']],review:tgReview(S,pcs,solved)});
  }
});
})();
