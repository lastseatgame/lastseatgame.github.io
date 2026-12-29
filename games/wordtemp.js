(()=>{
// CORE START — 비밀 단어 규칙(화면과 상관없음, sim/wordtemp.test.js가 이 구간을 읽는다). 내 단어를 숨긴 채 힌트의 온도로 남의 단어를 맞히는 우리 게임
// 낱말 표: 낱말:꼬리표,… (손으로 붙임, 앞의 둘이 가장 중요). 온도 = 같은 꼬리표가 겹치는 정도, 드문 꼬리표일수록 큼
const WT_RAW=`
사과:과일,먹는 것,빨강,둥긂,달콤,나무
바나나:과일,먹는 것,노랑,길다,달콤,더운 곳
수박:과일,여름,먹는 것,둥긂,물,초록,밭
포도:과일,먹는 것,달콤,둥긂,작다
딸기:과일,먹는 것,빨강,달콤,작다
귤:과일,겨울,먹는 것,노랑,둥긂,신맛
레몬:과일,신맛,먹는 것,노랑
김치:밥,먹는 것,매움,빨강,밭
라면:국수,먹는 것,매움,뜨거움,밤,냄비
짜장면:국수,먹는 것,까망,배달
피자:밀가루,먹는 것,둥긂,치즈,배달,뜨거움
햄버거:밀가루,먹는 것,고기,둥긂,배달
치킨:고기,먹는 것,닭,배달,뜨거움,밤
삼겹살:고기,돼지,먹는 것,뜨거움
김밥:밥,먹는 것,소풍,길다
떡볶이:매움,먹는 것,빨강,뜨거움
빵:밀가루,먹는 것,뜨거움,아침
케이크:잔치,달콤,밀가루,먹는 것,하양
사탕:달콤,아이,먹는 것,작다,둥긂,이빨
초콜릿:달콤,사랑,먹는 것,까망,선물
아이스크림:차가움,달콤,먹는 것,여름,아이,우유
팥빙수:차가움,여름,먹는 것,달콤,얼음
달걀:닭,먹는 것,둥긂,하양,껍질,깨지다
치즈:우유,먹는 것,노랑,치즈
우유:우유,마실 것,하양,소,아침,아이
커피:마실 것,아침,뜨거움,까망
콜라:마실 것,차가움,까망,달콤,배달
녹차:마실 것,뜨거움,초록
꿀:달콤,꿀,먹는 것,노랑
소금:바다,짠맛,하양,먹는 것,작다
고추:매움,밭,빨강,먹는 것,길다
마늘:매움,밭,먹는 것,하양,냄새
고구마:밭,겨울,먹는 것,달콤,땅속,뜨거움
옥수수:밭,여름,먹는 것,노랑,길다
쌀:밥,밭,먹는 것,하양,작다
버섯:먹는 것,숲,산,갓
사자:맹수,동물,무서움,왕,더운 곳,털
호랑이:맹수,동물,무서움,산,옛날,털,이빨
곰:동물,맹수,산,꿀,크다,털
늑대:맹수,동물,무서움,숲,밤,털
여우:동물,숲,꾀,옛날,털
토끼:동물,귀여움,하양,빠름,털
고양이:동물,귀여움,집,털,밤
강아지:동물,귀여움,집,털,아이,뼈다귀
조랑말:동물,풀,타다,빠름,털
소:동물,소,농사,풀,고기,크다
돼지:동물,돼지,농사,고기,냄새
닭:새,닭,농사,아침,고기
원숭이:동물,꾀,나무,더운 곳,털
코끼리:동물,크다,더운 곳
기린:동물,길다,더운 곳,높다
쥐:동물,작다,밤,땅속,털
뱀:동물,무서움,독,길다
개구리:동물,물,비,초록,뛰다
거북이:동물,바다,느림,오래,옛날
상어:물고기,바다,무서움,맹수,이빨
고래:바다,크다,동물,물
오징어:바다,먹는 것,다리 많음,물
문어:바다,다리 많음,먹는 것,물
새우:바다,먹는 것,물,껍질
참치:물고기,바다,먹는 것,크다,빠름
펭귄:새,얼음,겨울,귀여움,바다,까망
독수리:새,날다,하늘,맹수,산
참새:새,날다,작다,나무,소리
비둘기:새,날다,도시,하양
부엉이:새,밤,날다,숲,무서움
나비:벌레,꽃,날다,봄,예쁨
꿀벌:벌레,꿀,꽃,날다,뾰족
모기:벌레,여름,날다,밤,피,작다
개미:벌레,땅속,작다,일,까망
거미:벌레,무서움,줄,독,다리 많음
장미:꽃,사랑,빨강,예쁨,뾰족,선물,냄새
벚꽃:꽃,봄,예쁨,나무,하양,소풍
해바라기:꽃,해,노랑,여름,높다
선인장:뾰족,더운 곳,초록,모래
소나무:나무,산,초록,오래,겨울
단풍:나무,가을,산,빨강,예쁨
잔디:풀,초록,공놀이,소풍
산:산,높다,크다,나무,땅
바다:바다,물,크다,여름,여행
강:물,물고기,길다
호수:물,산,둥긂,물고기
섬:바다,여행,땅,배
사막:모래,더운 곳,해,땅
모래:모래,바다,작다,땅,아이
폭포:물,높다,산,소리,떨어지다
동굴:땅속,어두움,무서움,산,돌
화산:산,불,뜨거움,무서움,돌,땅
태양:하늘,해,빛,뜨거움,둥긂
달:하늘,밤,빛,둥긂,노랑,우주
별:하늘,밤,빛,우주,예쁨
구름:하늘,비,하양,폭신함
소나기:비,물,하늘,떨어지다
눈사람:겨울,눈,하양,아이,차가움,둥긂
얼음:얼음,차가움,겨울,물,미끄러움
번개:비,무서움,빛,하늘,전기
무지개:하늘,예쁨,비,빛
바람:바람,하늘,차가움,날다
태풍:비,바람,하늘,무서움,여름
우주선:우주,날다,타다,기계,하늘
로봇:기계,전기,쇠,아이,일
비행기:날다,타다,하늘,여행,기계,빠름
자동차:타다,기계,길,빠름,쇠
버스:타다,길,기계,도시,북적임
기차:타다,길다,여행,기계,쇠,시간
자전거:타다,운동,길,쇠
돛단배:배,바다,타다,여행,물
잠수함:배,바다,타다,물,기계
오토바이:타다,기계,배달,빠름,소리
구급차:타다,병원,소리,빠름,하양
소방차:타다,불,빨강,물,소리,빠름
택시:타다,길,도시,돈
지하철:타다,도시,땅속,북적임,기계
신호등:길,빛,빨강,초록,도시
다리미:옷,뜨거움,집,전기
냉장고:차가움,부엌,전기,집,먹는 것,크다
세탁기:옷,청소,전기,물,집
청소기:청소,전기,집,소리
선풍기:여름,전기,집,바람,차가움
에어컨:여름,전기,집,차가움,바람
난로:겨울,불,뜨거움,집
텔레비전:전기,집,이야기,빛,소리
컴퓨터:전기,일,기계,글,숫자
전화기:전기,말하기,소리,숫자
카메라:추억,기계,여행,빛,유리
시계:시간,숫자,기계,둥긂,손
거울:유리,예쁨,집,얼굴,깨지다
창문:유리,집,바람,빛
문:집,열고 닫기,목재
열쇠:열고 닫기,쇠,비밀,집,작다
금고:돈,비밀,쇠,열고 닫기,도둑,보물
지갑:돈,가죽,작다,가방
동전:돈,쇠,둥긂,작다
은행:돈,숫자,도시
보석:보물,예쁨,선물,빛,돌
반지:사랑,예쁨,선물,손,둥긂,쇠
왕관:왕,보물,머리,예쁨
침대:잠,집,폭신함,밤,목재
베개:잠,폭신함,밤,집
이불:잠,폭신함,밤,집,겨울
꿈:잠,밤,이야기,비밀
의자:집,앉다,목재,학교
책상:학교,목재,일,글,집
소파:집,앉다,폭신함,가죽
칼:부엌,쇠,뾰족,자르다,무서움,싸움
가위:자르다,쇠,종이,뾰족,머리카락
냄비:부엌,냄비,쇠,뜨거움,둥긂
숟가락:부엌,쇠,밥,손
젓가락:부엌,밥,길다,손,목재
컵:부엌,마실 것,유리,깨지다
촛불:불,빛,잔치,밤,어두움
성냥:불,뜨거움,작다,목재
비누:청소,물,냄새,손,미끄러움
칫솔:이빨,청소,아침,손,작다
수건:청소,물,폭신함,집
우산:비,가리개,물
모자:옷,머리,해,털실
장갑:옷,겨울,손,털실
목도리:옷,겨울,털실,길다,선물
양말:옷,발,털실,겨울
신발:옷,발,길,가죽
구두:옷,발,가죽,일
치마:옷,허리,예쁨
가방:가방,학교,여행,가죽,선물
안경:유리,얼굴,글
연필:글,학교,목재,길다,뾰족
지우개:글,학교,작다,하양
책:글,종이,이야기,학교
편지:글,종이,사랑,추억,말하기
신문:글,종이,아침
지도:종이,여행,길,땅
사진:추억,종이,얼굴,사랑
그림:종이,추억,예쁨
피아노:음악,소리,까망,크다,손
기타:음악,소리,줄,목재,손
장구:음악,옛날,소리
노래:음악,소리,잔치
춤:음악,운동,잔치,발
영화:이야기,빛,사랑,추억
축구:운동,공놀이,발,빠름
야구:운동,공놀이,여름,뛰다
농구:운동,공놀이,높다,손,뛰다
수영:운동,물,여름,바다
스키:운동,겨울,눈,산,미끄러움,빠름
낚시:물고기,물,줄,바다
등산:산,운동,높다,소풍
달리기:운동,빠름,발,뛰다,길
주사위:놀이,숫자,작다,네모
카드:놀이,숫자,종이,비밀
인형:놀이,아이,귀여움,폭신함,선물
풍선:잔치,아이,둥긂,날다
팽이:놀이,아이,둥긂,목재,옛날
그네:놀이,아이,높다,흔들림
미끄럼틀:놀이,아이,미끄러움,높다
학교:학교,아이,글,크다,시간
병원:병원,약,하양,무서움
주사:병원,뾰족,무서움,약,작다
약:병원,약,작다
의사:병원,직업,약,하양
경찰:도둑,직업,도시,싸움
도둑:도둑,밤,비밀,돈,무서움
군인:싸움,직업,군대
왕:왕,옛날,이야기
공주:왕,이야기,옛날,예쁨,사랑
귀신:무서움,밤,옛날,하양,이야기
마녀:이야기,무서움,날다,까망,밤
용:이야기,무서움,불,날다,옛날,크다
궁전:왕,옛날,크다,돌
결혼:사랑,잔치,하양,선물,추억
생일:잔치,선물,추억,아이,시간
크리스마스:겨울,잔치,선물,눈,아이,빨강
소풍:소풍,아이,학교,봄,여행
여행:여행,추억,가방,소풍
시장:돈,먹는 것,북적임,소리
도서관:글,학교,종이,조용함
영웅:이야기,싸움,옛날
심장:몸,사랑,피,빨강,소리
눈물:슬픔,몸,얼굴,짠맛,물
손:몸,손
이빨:몸,이빨,하양,먹는 것
머리카락:몸,머리카락,까망,길다,머리
피:몸,피,빨강,무서움,병원
뼈:몸,하양,무서움,뼈다귀
첫사랑:사랑,추억,학교,비밀,슬픔
비밀:비밀,말하기
거짓말:말하기,비밀,꾀,도둑
`;
// 숫자는 12-29 시험으로 정함(sim/wordtemp.test.js 전략 표). 속이기는 2라운드부터 — 첫 라운드부터면 3명 「뜨거운 + 바로 속이기」가 0.91 → 1.11배(카드 나눠 주기를 바꾸기 전엔 1.3배 넘음). 빗나감 −3 — −1이면 「늘 지목」이 1.21~1.31배
const WT={ROUNDS:6,HAND:5,START:10,WARM:24,HEAT:50,HOT:2,COLD:-1,HIT:3,LOSE:-4,MISS:-3,LINK:3,LIE:2};
// 낱말 표(번호 = 줄 차례). T = 두 낱말 온도(1~99, 같은 낱말은 100). 처음 한 번만 계산
let WT_M=null;
function wtTab(){
  if(WT_M)return WT_M;
  const X=WT_RAW.trim().split('\n').map(l=>{const[w,t]=l.split(':');return{w,t:t.split(',')}}),N=X.length,df={},co={};
  for(const x of X)for(const a of x.t){df[a]=(df[a]||0)+1;const c=co[a]||(co[a]={});for(const b of x.t)c[b]=(c[b]||0)+1}
  const K=Object.keys(df),idf=t=>Math.log(N/df[t]),unit=v=>{const s=Math.hypot(...v);return v.map(x=>x/s)};
  // v1: 낱말의 꼬리표(앞의 둘이 더 무거움, 드문 꼬리표일수록 무거움). v2: 함께 자주 나오는 꼬리표까지 번진 것(겹치는 꼬리표가 없을 때의 0~26도)
  const v1=X.map(x=>unit(K.map(k=>{const i=x.t.indexOf(k);return i<0?0:idf(k)*(i<1?1.6:i<2?1.3:1)})));
  const v2=v1.map(v=>unit(K.map((b,j)=>K.reduce((s,a,i)=>v[i]&&co[a][b]?s+v[i]*co[a][b]/df[a]*idf(b):s,0))));
  const dot=(a,b)=>{let s=0;for(let i=0;i<a.length;i++)s+=a[i]*b[i];return s},T=X.map(()=>new Uint8Array(N));
  for(let i=0;i<N;i++){T[i][i]=100;for(let j=0;j<i;j++){const c=dot(v1[i],v1[j]),d=dot(v2[i],v2[j]);T[i][j]=T[j][i]=Math.max(1,Math.min(99,Math.round(c>0?12+91*Math.pow(c,.7)+8*d:26*d)))}}
  return WT_M={N,w:X.map(x=>x.w),t:X.map(x=>x.t),T};
}
const wtW=i=>wtTab().w[i],wtT=(a,b)=>wtTab().T[a][b];
const wtWhy=(a,b)=>wtTab().t[a].filter(x=>wtTab().t[b].includes(x));// 두 낱말이 같이 가진 꼬리표(왜 뜨거웠나)
const wtHeat=t=>t<20?0:t<40?1:t<60?2:t<80?3:4;
// 바닥: 5명까지 16개(후보 3개씩), 6명부터 20개(6명 3개, 7·8명 2개씩)
const wtBoardN=n=>n>5?20:16,wtCandN=n=>Math.min(3,Math.floor(wtBoardN(n)/n));
// 봇 성격: sd 온도를 잘못 느끼는 폭, th 지목하는 확신, risk 들킬 걱정, lie 속이기를 쓰고 싶은 정도, sus 남을 의심하는 정도
const WT_STY={greedy:{sd:20.5,th:.5,risk:.7,lie:.5,sus:.12},safe:{sd:20,th:.6,risk:1.2,lie:.5,sus:.14},calc:{sd:20,th:.56,risk:1,lie:.7,sus:.16},bluff:{sd:20.5,th:.52,risk:.8,lie:1,sus:.2},
  loyal:{sd:20,th:.55,risk:1,lie:.4,sus:.09},fox:{sd:20.5,th:.55,risk:1,lie:.9,sus:.2},coward:{sd:20,th:.62,risk:1.4,lie:.7,sus:.16}};
const WT_K={lp:.33,thn:.04,sg:20,s0:42,s1:14,lead:.8,risk:1.3};
const wtSty=p=>p.k||WT_STY[p.type]||WT_STY.calc;
// 판 준비. 바닥은 모두 보니 R(모든 기기 같음), 후보·힌트 카드는 숨기니 D(방장만 아는 무작위, 친구 기기는 null)
function wtNew(R,players,D=R){
  const M=wtTab(),n=players.length,all=shuffle([...Array(M.N).keys()],R),board=all.slice(0,wtBoardN(n));
  const S={R,n,round:0,board,used:[],log:[],nz:0,P:players.map(p=>({id:p.id,me:p.me,type:p.type||'calc',k:p.k,score:WT.START,hits:0,outs:0,sec:null,cand:null,hand:[],next:[],hist:[],old:[],lieR:0,lieOpen:false,not:{},no:[]}))};
  if(D){S.nz=Math.floor(D()*4294967296);wtDeal(S,S.P,D)}
  return S;
}
// 바닥이 모자라면(새로 고를 k명이 둘씩 받을 수 없으면) 먼저 지워진 낱말부터 되살림. 모두 아는 수로만 정해 온라인 기기마다 같음 → 되살린 낱말들
function wtBack(S,k){const b=[];while(S.used.length&&S.board.length-S.used.length<S.n+k)b.push(S.used.shift());return b}
// 힌트 카드 나눠 주기: 단어를 정한 뒤 그 단어에 맞춰(뜨거움 1·미지근 2·차가움 2, 다음에 받을 카드도 비슷하게) — 무작위로만 주면 다섯 장이 모두 5도라 고를 게 없는 판이 많음
//  나온 힌트와 남이 든 카드는 빼고, 차가운 카드는 바닥 낱말 LINK개보다 많이 이어지는 것부터(「이 단어들은 아니다」라는 정보가 되게)
function wtCards(S,p,D){
  const M=wtTab(),out=new Set([...S.board,...S.log.flatMap(l=>l.x.map(a=>a[0])),...S.P.filter(o=>o!==p).flatMap(o=>[...o.hand,...o.next])]),T=M.T[p.sec];
  const link=h=>S.board.filter(b=>M.T[b][h]>30).length,pool=shuffle([...Array(M.N).keys()].filter(h=>!out.has(h)),D);
  const get=k=>{const f=h=>k===2?T[h]>=WT.HEAT:k===1?T[h]>=WT.WARM&&T[h]<WT.HEAT:T[h]<WT.WARM&&link(h)>=WT.LINK;let i=pool.findIndex(f);
    if(i<0){const g=pool.map(h=>k?T[h]:-T[h]);i=g.indexOf(Math.max(...g))}return pool.splice(i,1)[0]};
  p.hand=shuffle([2,1,1,0,0],D).map(get);p.next=shuffle([2,1,1,0,0],D).slice(0,WT.ROUNDS-1-S.round).map(get);
}
// 후보 나눠 주기: 남의 단어도 아니고 서로 겹치지도 않게(부르기 전에 wtBack)
function wtDeal(S,ps,D){
  const taken=()=>new Set([...S.used,...S.P.filter(p=>!ps.includes(p)&&p.sec!=null).map(p=>p.sec)]);
  const t=taken(),free=shuffle(S.board.filter(w=>!t.has(w)),D),k=Math.min(wtCandN(S.n),Math.floor(free.length/ps.length));
  ps.forEach((p,i)=>{p.cand=free.slice(i*k,i*k+k);p.sec=null});
}
// 내 단어 정하기(처음·들킨 뒤). 내 후보였던 낱말은 지금 남의 단어가 아님(not = 그 사람마다, 그 사람이 단어를 바꾸면 지움)
function wtSet(S,p,w){p.sec=w;p.hist=[];p.no=[];for(const o of S.P)if(o!==p){delete o.not[p.id]}}
function wtNot(S,p){if(p.cand)for(const o of S.P)if(o!==p)p.not[o.id]=[...(p.not[o.id]||[]),...p.cand]}
const wtCanLie=(S,p)=>!p.lieR&&S.round+1>=WT.LIE;// 속이기: LIE라운드부터 한 판에 한 번
const wtShown=(p,h,lie)=>lie?100-wtT(p.sec,h):wtT(p.sec,h);
// 온도 상금(off = 빼고 셈할 자리). 처음엔 보이는 온도대로 줌 — 속인 사람만 빼면 그 자리에서 속임수가 드러나니까
function wtGain(t,off=[]){const v=t.filter((a,i)=>!off.includes(i)),mx=Math.max(...v),mn=Math.min(...v),H=v.filter(a=>a===mx).length,L=v.filter(a=>a===mn).length;
  return t.map((a,i)=>off.includes(i)||mx===mn?0:Math.trunc(a===mx?WT.HOT/H:a===mn?WT.COLD/L:0)|0)}
// 힌트 공개. x[i]=[카드, 보이는 온도]. 속인 라운드(lieR)는 본인·방장만 앎
function wtHint(S,x){
  const gain=wtGain(x.map(a=>a[1]));
  S.P.forEach((p,i)=>{const[h,t]=x[i];p.hist.push([h,t,S.round+1]);p.score+=gain[i];
    const j=p.hand.indexOf(h);if(j>=0){p.hand.splice(j,1);if(p.next.length)p.hand.push(p.next.shift())}});
  S.log.push({r:S.round+1,x,gain});
}
// 속임수가 드러남(들킴·판 끝): 그 라운드 상금을 속인 사람 빼고 다시 셈 → 자리마다 달라진 점수(없으면 null)
function wtOpen(S,p,r=p.lieR){if(p.lieOpen||!r)return null;const i=S.P.indexOf(p),L=S.log[r-1];p.lieR=r;p.lieOpen=true;(L.off=L.off||[]).push(i);
  const g=wtGain(L.x.map(a=>a[1]),L.off),d=g.map((v,j)=>v-L.gain[j]);L.gain=g;S.P.forEach((q,j)=>{q.score+=d[j]});return d}
// 지목. g[i]=[대상 자리, 낱말] 또는 null. right[i]=맞혔나(기본은 단어와 비교, 친구 기기는 심판 값) → 들킨 자리 목록
function wtGuess(S,g,right=g.map(a=>!!a&&S.P[a[0]].sec===a[1])){
  const out=[...new Set(g.filter((a,i)=>a&&right[i]).map(a=>a[0]))].sort((a,b)=>a-b),L=S.log[S.log.length-1];
  g.forEach((a,i)=>{if(!a)return;const p=S.P[i];if(right[i]){p.score+=WT.HIT;p.hits++}else{p.score+=WT.MISS;S.P[a[0]].no.push(a[1])}});
  Object.assign(L,{g,right,out,word:{}});
  for(const j of out){const p=S.P[j],w=g.find((a,i)=>a&&a[0]===j&&right[i])[1];p.score+=WT.LOSE;p.outs++;p.sec=w;L.word[j]=w;S.used.push(w);p.old.push({w,hist:p.hist});wtOpen(S,p)}
  S.round++;return out;
}
// ── 봇: 공개된 것(힌트·온도·빗나간 지목·지워진 낱말)과 자기 것(단어·후보·카드)만 쓴다 ──
// 느끼는 온도: 낱말 짝마다 사람처럼 조금씩 틀리게(판·봇·짝마다 늘 같은 값)
function wtFeel(S,p,w,h){let a=S.nz^Math.imul(w*229+h+1,0x9E3779B1)^Math.imul(S.P.indexOf(p)+1,0x85EBCA6B);const r=rng(a>>>0),z=(r()+r()+r()+r()-2)*1.73;return Math.max(1,Math.min(99,wtT(w,h)+wtSty(p).sd*z))}
// 어떤 사람의 힌트들로 본 낱말별 가능성 [[낱말, 확률]…] 큰 차례. eye = 보는 봇, not = 아닌 낱말, sus = 속였을 가능성
function wtPost(S,eye,hist,not,sus){
  const G=d=>Math.exp(-d*d/(2*WT_K.sg*WT_K.sg)),L=S.board.filter(w=>!S.used.includes(w)&&!not.includes(w)).map(w=>{let l=0;for(const[h,t,r]of hist){const x=wtFeel(S,eye,w,h),u=r<WT.LIE?0:sus;l+=Math.log((1-u)*G(t-x)+u*G(t-100+x)+.01)}return[w,Math.exp(l)]});
  const s=L.reduce((a,x)=>a+x[1],0)||1;return L.map(x=>[x[0],x[1]/s]).sort((a,b)=>b[1]-a[1]);
}
// 단어 고르기: 후보 가운데 아무거나(성격과 상관없음 — 버릇이 있으면 읽힘)
const wtBotWord=(S,p,R=S.R)=>p.cand[Math.floor(R()*p.cand.length)];
// 힌트 고르기 → [카드, 속이기]: 온도 상금을 받을 가망 − 이 힌트로 들킬 걱정
function wtBotHint(S,p,R=S.R){
  const k=wtSty(p),n=S.n,F=t=>1/(1+Math.exp(-(t-WT_K.s0)/WT_K.s1)),lie=wtCanLie(S,p)&&R()<k.lie*WT_K.lp?1:0;let best=null;
  for(const h of p.hand){const t=wtShown(p,h,lie),q=wtPost(S,p,[...p.hist,[h,t,S.round+1]],p.no,.12),me=(q.find(x=>x[0]===p.sec)||[0,0])[1],top=q[0][0]===p.sec;
    const pay=lie?(top?0:q[0][1]*2):WT.HOT*Math.pow(F(t),n-1)+WT.COLD*Math.pow(1-F(t),n-1),risk=(top?me:me*.35)*Math.min(3,n-1)*WT_K.risk*-WT.LOSE*k.risk;
    const u=pay-risk+R()*.25;if(!best||u>best.u)best={u,x:[h,lie]}}
  return best.x;
}
// 지목 고르기 → [대상 자리, 낱말] 또는 null. 앞서가는 사람을 맞히면 −4가 더 값지니 조금 더 노림
function wtBotGuess(S,p){
  const k=wtSty(p),sc=S.P.filter(o=>o!==p).map(o=>o.score),mx=Math.max(...sc),mn=Math.min(...sc);let best=null;
  S.P.forEach((o,j)=>{if(o===p||!o.hist.length)return;const q=wtPost(S,p,o.hist,[...o.no,...(p.not[o.id]||[]),p.sec],o.lieOpen?0:k.sus)[0];if(!q)return;
    const u=q[1]*(1+WT_K.lead*(o.score===mx&&mx>mn?1:0));if(!best||u>best.u)best={u,q:q[1],g:[j,q[0]]}});
  return best&&best.u>k.th*(1-WT_K.thn*(S.n-3))?best.g:null;
}
const wtCmp=(a,b)=>b.score-a.score||b.hits-a.hits;
const wtTie=(S,o)=>tieBy(S,o,wtCmp);
function wtRank(S){return shuffle(S.P.slice(),S.R).sort(wtCmp).map(p=>p.id)}
function wtSim(R,players){
  const S=wtNew(R,players);
  const pick=ps=>{for(const p of ps)wtSet(S,p,wtBotWord(S,p));for(const p of ps){wtNot(S,p);wtCards(S,p,R)}};pick(S.P);
  while(S.round<WT.ROUNDS){
    wtHint(S,S.P.map(p=>{const[h,l]=wtBotHint(S,p);if(l)p.lieR=S.round+1;return[h,wtShown(p,h,l)]}));
    const out=wtGuess(S,S.P.map(p=>wtBotGuess(S,p))).map(j=>S.P[j]);
    if(out.length&&S.round<WT.ROUNDS){wtBack(S,out.length);wtDeal(S,out,R);pick(out)}
  }
  for(const p of S.P)wtOpen(S,p);
  const score={};for(const p of S.P)score[p.id]=p.score;const o=wtRank(S);return{order:o,tie:wtTie(S,o),score};
}
// 참고 창·소개에 쓰는 예(시험이 표와 같은지 봄)
const WT_EX=[['사과','딸기',99,'과일·먹는 것·빨강·달콤'],['우산','소나기',73,'비·물'],['사과','단풍',57,'빨강·나무'],['바다','눈물',30,'물'],['바다','지우개',5,'같은 점 없음']];
const EXPORT={WT,WT_EX,WT_STY,WT_K,wtTab,wtW,wtT,wtWhy,wtHeat,wtBoardN,wtCandN,wtNew,wtBack,wtDeal,wtCards,wtSet,wtNot,wtCanLie,wtShown,wtGain,wtHint,wtOpen,wtGuess,wtFeel,wtPost,wtBotWord,wtBotHint,wtBotGuess,wtCmp,wtTie,wtRank,wtSim};
// CORE END

const HEAT=['꽁꽁','서늘','미지근','따뜻','펄펄'];
const HOTL={greedy:'뜨거울수록 점수지!',safe:'조금 많이 보여 준 것 같네요.',calc:'계산된 온도입니다.',bluff:'이 온도, 믿을 수 있겠어?',loyal:'저는 솔직하게 냈어요.',fox:'일부러 흘린 거야.',coward:'너, 너무 뜨거운가요…?'};
const OUTL={greedy:'점수에 눈이 멀었네.',safe:'숨긴다고 숨겼는데요.',calc:'힌트가 하나 많았군요.',bluff:'이걸 알아챘다고?',loyal:'졌어요, 잘 맞히셨네요.',fox:'이번엔 네가 이겼다.',coward:'들킬 줄 알았어요…'};
const LIEL={greedy:'점수보다 비밀이 먼저였지.',safe:'한 번쯤은 숨겨야죠.',calc:'거꾸로 보여 드린 겁니다.',bluff:'속았지? 하하!',loyal:'미안해요, 한 번뿐이었어요.',fox:'온도는 믿는 게 아니야.',coward:'속여서 죄송해요…'};
const GOTL={greedy:'네 단어, 내 점수!',safe:'확실할 때만 말합니다.',calc:'남은 답이 하나였어요.',bluff:'감으로 찍었는데?',loyal:'힌트를 믿었어요.',fox:'다 보이던데.',coward:'맞, 맞았어요?'};
const deg=t=>`<b class="wordtemp-t${wtHeat(t)}">${t}°</b>`;
const pair=(a,b,t,w)=>`<div class="wordtemp-ex"><span>${a}</span>${deg(t)}<span>${b}</span><small>${w}</small></div>`;
const brk=w=>w.length>4?w.slice(0,3)+'<wbr>'+w.slice(3):w;
const pt=v=>v>0?'+'+v:v<0?'−'+-v:'0';

LS.register({
  id:'wordtemp',title:'비밀 단어',cat:'main',players:5,range:[3,8],
  sim(R,players){return wtSim(R,players)},
  desc:'내 단어를 숨기고, 힌트의 온도로 남의 단어를 맞혀요.',
  goal:'내 단어는 숨기고 남의 단어를 맞혀요',
  core:['바닥 단어 하나를 몰래 내 단어로 정해요.','힌트를 내면 내 단어와 가까운 정도가 온도로 보여요. 가장 뜨거우면 +2.','온도를 보고 남의 단어를 지목해요. 맞히면 +3, 들키면 −4.'],
  // 연습 한 판: 늘 같은 시드. 시드·봇·규칙을 바꾸면 node sim/practice.js wordtemp 로 다시 확인
  practice:{seed:2059,steps:[
    ['.wordtemp-w[data-w="149"]','점선으로 된 단어가 내 후보예요. 「컵」을 누르세요.'],
    ['#pbar .wordtemp-go','「이 단어로 정하기」를 누르세요. 내 단어는 나만 알아요.'],
    ['.wordtemp-k[data-h="24"]','숫자는 내 단어 「컵」과 가까운 정도예요. 「우유」 카드를 누르세요.'],
    ['#pbar .wordtemp-go','「이 힌트 내기」를 누르세요. 다섯 명이 함께 공개해요.'],
    ['.wordtemp-p[data-v="4"]','레오의 힌트가 가장 뜨거워요. 레오를 누르면 힌트가 모두 보여요.'],
    ['.wordtemp-w[data-w="84"]','「사막」과 가까운 바닥 단어는 「모래」네요. 「모래」를 누르세요.'],
    ['#pbar .wordtemp-go','이 단추로 지목해요. 맞히면 +3, 빗나가면 −3이에요.']],
    end:'들킨 사람은 4점을 잃고 새 단어로 이어 가요. 6라운드가 끝나면 점수가 가장 높은 사람이 이겨요.'},
  ref:`<h4>점수</h4><p class="mu">모두 ${WT.START}점으로 시작해요.</p><table><tr><td>가장 뜨거운 힌트</td><td>${pt(WT.HOT)}</td></tr><tr><td>가장 차가운 힌트</td><td>${pt(WT.COLD)}</td></tr><tr><td>지목해서 맞힘</td><td>${pt(WT.HIT)}</td></tr><tr><td>지목이 빗나감</td><td>${pt(WT.MISS)}</td></tr><tr><td>내 단어를 들킴</td><td>${pt(WT.LOSE)}</td></tr></table>
<h4>온도</h4><table>${[[80,'80° 이상'],[60,'60~79°'],[40,'40~59°'],[20,'20~39°'],[1,'19° 이하']].map(([t,x])=>`<tr><td class="wordtemp-t${wtHeat(t)}">${HEAT[wtHeat(t)]}</td><td>${x}</td></tr>`).join('')}</table>
<h4>가까운 단어의 예</h4><table>${WT_EX.map(([a,b,t,w])=>`<tr><td>${a} – ${b}</td><td>${deg(t)}</td><td>${w}</td></tr>`).join('')}</table>
<p class="mu">같은 점이 많을수록 뜨거워요. 온도 속이기를 쓰면 100에서 뺀 온도가 보여요(80° → 20°).</p>`,
  rules:`<ol><li>바닥에 단어가 깔려요(5명까지 16개, 6명부터 20개). 저마다 다른 <b>후보</b>를 받아 하나를 몰래 <b>내 단어</b>로 정해요(후보는 6명까지 3개, 7·8명은 2개). 모두 ${WT.START}점으로 시작해요.</li>
<li>${WT.ROUNDS}라운드. 라운드마다 힌트 카드 ${WT.HAND}장 중 한 장을 몰래 골라 함께 공개해요. 내 단어와 가까울수록 <b>온도</b>가 높아요. 낸 카드만큼 새 카드를 받아요.</li>
<li>가장 뜨거운 힌트는 <b>${pt(WT.HOT)}</b>, 가장 차가운 힌트는 <b>${pt(WT.COLD)}</b>. 같으면 나눠요(소수는 버림).</li>
<li>힌트를 본 뒤 모두 몰래 <b>한 사람의 단어를 지목</b>하거나 넘어가요. 맞히면 <b>${pt(WT.HIT)}</b>, 빗나가면 <b>${pt(WT.MISS)}</b>. 누가 무엇을 지목했는지는 모두에게 보여요.</li>
<li>들킨 사람은 <b>${pt(WT.LOSE)}</b>(여럿이 맞혀도 한 번). 그 단어는 바닥에서 지워지고, 새 후보에서 다시 고르고 힌트 카드도 새로 받아요. 바닥 단어가 모자라면 먼저 지워진 단어부터 돌아와요.</li>
<li><b>온도 속이기</b>는 ${WT.LIE}라운드부터 한 판에 한 번. 온도가 거꾸로(80° → 20°) 보여요. 들키거나 판이 끝나면 속인 라운드가 드러나고, 그 라운드의 온도 점수는 속인 사람을 빼고 다시 셈해요.</li>
<li>끝나면 점수가 가장 높은 사람이 1위예요. 같으면 많이 맞힌 사람, 그래도 같으면 추첨이에요.</li></ol>`,
  intro:{kick:'GAME 18',slides:[
    {art:`<div class="tcard"><div class="kick">GAME 18</div><div class="tt serif">비밀 단어</div><div class="ts">MAIN GAME · 참가자 5인</div><div class="ln2"></div></div>`,line:'열여덟 번째 게임을 소개하겠습니다.'},
    {art:`<div class="wordtemp-demo">${['사과','호랑이','바다','우산','딸기','시계','의자','커피','거짓말'].map((w,i)=>`<span class="${i===0?'wordtemp-dsel':''}">${w}</span>`).join('')}</div>`,
     line:'바닥에 놓인 단어 하나를 몰래 내 단어로 정합니다.',memo:'후보는 사람마다 다릅니다. 남의 단어와 겹치지 않습니다.'},
    {art:`<div class="wordtemp-exs">${[0,1,4].map(i=>WT_EX[i]).map(x=>pair(...x)).join('')}</div>`,
     line:'라운드마다 힌트 카드를 한 장 냅니다. 내 단어와 가까운 정도가 온도로 공개됩니다.',memo:'같은 점이 많을수록 뜨겁습니다.'},
    {art:`<div class="wordtemp-pts"><div><b class="wordtemp-t4">${pt(WT.HOT)}</b><span>가장 뜨거움</span></div><div><b class="wordtemp-t0">${pt(WT.COLD)}</b><span>가장 차가움</span></div></div>`,
     line:'가장 뜨거운 힌트는 2점을 얻고, 가장 차가운 힌트는 1점을 잃습니다.',memo:'뜨거운 힌트일수록 내 단어를 들키기 쉽습니다.'},
    {art:`<div class="wordtemp-pts"><div><b>${pt(WT.HIT)}</b><span>맞힘</span></div><div><b>${pt(WT.MISS)}</b><span>빗나감</span></div><div><b class="wordtemp-t4">${pt(WT.LOSE)}</b><span>들킴</span></div></div>`,
     line:'힌트를 본 뒤 남의 단어를 몰래 지목합니다. 넘어가도 됩니다.',memo:'들킨 사람은 4점을 잃고, 새 단어로 이어 갑니다.'},
    {art:`<div class="wordtemp-lie">${deg(80)}<span>→</span>${deg(20)}</div>`,line:'온도 속이기는 한 판에 한 번입니다. 온도가 거꾸로 보입니다.',memo:`${WT.LIE}라운드부터 쓸 수 있고, 들키거나 판이 끝나면 드러납니다.`},
    {art:`<div class="tlw"><div class="castrow">${CAST.slice(0,5).map(p=>mono(p)).join('')}</div><div class="kick">PLAYERS 5</div></div>`,line:`모두 ${WT.ROUNDS}라운드입니다. 그럼, 게임을 시작하겠습니다.`,memo:`모두 ${WT.START}점으로 시작합니다. 점수가 가장 높은 사람이 이깁니다.`},
  ]},
  css:`.wordtemp-t0{--h:#86b8ff}.wordtemp-t1{--h:#8ed3dc}.wordtemp-t2{--h:#d9cda4}.wordtemp-t3{--h:#f4ab62}.wordtemp-t4{--h:#ff806c}
.wordtemp-t0,.wordtemp-t1,.wordtemp-t2,.wordtemp-t3,.wordtemp-t4{color:var(--h);font-variant-numeric:tabular-nums}
.wordtemp-ps{display:grid;gap:4px;margin-bottom:5px}
.wordtemp-p{min-width:0;min-height:44px;border:1px solid rgba(255,255,255,.08);border-radius:9px;padding:3px 4px;background:rgba(255,255,255,.02);color:var(--tx);text-align:left;display:block}
.wordtemp-p span{display:flex;align-items:center;gap:3px;min-width:0;line-height:18px;font-size:11.5px;white-space:nowrap}
.wordtemp-p em{flex:1;min-width:0;font-style:normal;overflow:hidden;text-overflow:ellipsis}
.wordtemp-p i{font-style:normal;font-weight:800;color:var(--gold2)}
.wordtemp-p .mono{width:16px;height:16px;font-size:9.5px}
.wordtemp-p.wordtemp-mine{border-color:rgba(236,210,154,.35)}
.wordtemp-p.wordtemp-hot{background:rgba(255,128,108,.13)}.wordtemp-p.wordtemp-cold{background:rgba(134,184,255,.13)}
.wordtemp-p.wordtemp-view{border-color:var(--gold2);box-shadow:0 0 0 1px var(--gold2)}
.wordtemp-v{border:1px solid rgba(255,255,255,.07);border-radius:9px;padding:3px 6px;height:52px;overflow-y:auto;margin-bottom:5px;font-size:12px;line-height:22px}
.wordtemp-v>b{color:var(--gold2);margin-right:4px}.wordtemp-v small{color:var(--mu);font-size:11px}
.wordtemp-hc{display:inline-block;white-space:nowrap;margin-right:7px}.wordtemp-hc b{font-weight:800}
.wordtemp-b{display:grid;gap:4px;margin-bottom:5px}
.wordtemp-w{position:relative;min-width:0;height:40px;border:1px solid var(--line);border-radius:8px;background:linear-gradient(180deg,#1a1a20,#111115);color:var(--tx);font-size:14px;font-weight:700;line-height:1.1;padding:0 1px;letter-spacing:-.02em}
.wordtemp-w.wordtemp-cand{border:1px dashed var(--gold2);color:var(--gold2)}
.wordtemp-w.wordtemp-sel{border:2px solid var(--gold2);background:rgba(236,210,154,.18);color:var(--gold2)}
.wordtemp-w.wordtemp-my{border-color:var(--gold);color:var(--gold2)}
.wordtemp-w.wordtemp-my::before{content:"내 단어";position:absolute;left:0;right:0;bottom:1px;font-size:9px;font-weight:700;letter-spacing:0;color:var(--gold)}
.wordtemp-w.wordtemp-my{padding-bottom:9px}
.wordtemp-w.wordtemp-dim{color:#6d6960;background:transparent;border-color:rgba(255,255,255,.07)}
.wordtemp-w.wordtemp-no{color:#7b766b;background:transparent}
.wordtemp-w.wordtemp-no::after{content:"✕";position:absolute;top:1px;right:3px;font-size:10px;color:var(--red)}
.wordtemp-w.wordtemp-used{color:#5d594f;background:transparent;border-color:rgba(255,255,255,.05);text-decoration:line-through}
.wordtemp-w .mono{position:absolute;top:-4px;left:-3px;width:16px;height:16px;font-size:9.5px}
.wordtemp-in{margin-top:5px}
.wordtemp-hd{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px}
.wordtemp-k{min-width:0;height:48px;border:1px solid var(--line);border-radius:8px;background:linear-gradient(180deg,#22201a,#15140f);color:var(--tx);font-size:13px;font-weight:700;line-height:1.15;padding:0 1px;letter-spacing:-.03em}
.wordtemp-k b{display:block;font-size:14px;font-weight:900;letter-spacing:0}
.wordtemp-k.wordtemp-sel{border:2px solid var(--gold2);background:rgba(236,210,154,.18)}
.wordtemp-k:disabled{cursor:default}
.wordtemp-tip{font-size:11.5px;line-height:16px;color:var(--mu);text-align:center;margin-top:3px}
.wordtemp-gs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:2px 8px;font-size:12px;line-height:20px}
.wordtemp-gs>div{display:flex;align-items:center;gap:3px;min-width:0;white-space:nowrap}
.wordtemp-gs em{flex:1;min-width:0;font-style:normal;overflow:hidden;text-overflow:ellipsis}
.wordtemp-gs i{font-style:normal;color:var(--mu)}.wordtemp-gs .wordtemp-ok{color:var(--gold2);font-weight:800}.wordtemp-gs .wordtemp-ok i{color:var(--grn)}
.wordtemp-gs .wordtemp-full{grid-column:1/-1;display:block;white-space:normal;line-height:17px;color:var(--mu);font-size:11.5px}.wordtemp-full b:first-child{color:var(--gold2)}
.wordtemp-lon{background:rgba(255,128,108,.18)!important;border-color:#ff806c!important;color:#ffb3a6!important}
.wordtemp-demo{display:grid;grid-template-columns:repeat(3,72px);gap:7px}
.wordtemp-demo span{border:1px solid var(--line);border-radius:8px;line-height:36px;text-align:center;font-size:14px;font-weight:700;background:#141419}
.wordtemp-demo .wordtemp-dsel{border:2px solid var(--gold2);color:var(--gold2);line-height:34px}
.wordtemp-exs{display:grid;gap:10px}
.wordtemp-ex{display:grid;grid-template-columns:70px 52px 70px;align-items:center;text-align:center;font-weight:700;font-size:15px}
.wordtemp-ex b{font-size:21px;font-weight:900}.wordtemp-ex small{grid-column:1/-1;font-size:11.5px;font-weight:400;color:var(--mu)}
.wordtemp-pts{display:flex;gap:10px}.wordtemp-pts>div{width:78px;border:1px solid var(--line);border-radius:10px;padding:8px 0;text-align:center}
.wordtemp-pts b{display:block;font-size:24px;font-weight:900}.wordtemp-pts span{font-size:12px;color:var(--mu)}
.wordtemp-lie{display:flex;gap:16px;align-items:center;font-size:20px;color:var(--mu)}.wordtemp-lie b{font-size:38px;font-weight:900}
@media (max-width:359px){.wordtemp-five .wordtemp-nm{visibility:hidden}.wordtemp-w{font-size:12.5px}.wordtemp-k{font-size:12px}.wordtemp-p span{font-size:11px}}
@media (min-width:480px){.wordtemp-w{font-size:15px}.wordtemp-p span{font-size:12.5px}}`,
  async play(ctx){
    // 숨긴 값: 힌트 카드·후보는 방장만 아는 무작위(dl)로 나눠 본인에게만(see), 내 단어·힌트 고르기(속이기)는 hide, 지목은 secret. 친구 기기는 남의 것을 모른 채(null) 심판 값으로 이어 감
    const DR=await ctx.hs('dl'),S=wtNew(ctx.R,ctx.players,DR),n=S.n,NW=wtTab().N,me=S.P.findIndex(p=>p.me),M=S.P[me];
    const info=j=>ctx.players.find(p=>p.id===S.P[j].id),nm=j=>info(j).name,call=j=>{const x=nm(j);return x==='나'?'당신':x},RN=j=>S.P[j].me?'나':nm(j);
    const line=lineQ(ctx),TK=(...k)=>tkRng(ctx.seed,k),bot=j=>!S.P[j].me&&S.P[j].type!=='human',I=Number.isInteger;
    ctx.body.innerHTML='<div class="wordtemp-ps"></div><div class="wordtemp-v"></div><div class="wordtemp-b"></div>';
    ctx.body.appendChild(ctx.talk);
    const inp=document.createElement('div');inp.className='wordtemp-in';ctx.body.appendChild(inp);
    const ps=ctx.body.querySelector('.wordtemp-ps'),vw=ctx.body.querySelector('.wordtemp-v'),bd=ctx.body.querySelector('.wordtemp-b');
    ps.className+=n===5?' wordtemp-five':'';ps.style.gridTemplateColumns=`repeat(${n>5?4:n},minmax(0,1fr))`;
    bd.style.gridTemplateColumns=`repeat(${S.board.length>16?5:4},minmax(0,1fr))`;
    // ui: mode=null|'word'|'hint'|'guess', view=힌트를 보는 사람, w=고른 단어, h=고른 카드, lie=속이기, mk=내가 적은 ✕(사람마다, 나만 보임)
    const ui={mode:null,view:me,w:null,h:null,lie:0,end:false,mk:S.P.map(()=>new Set())};
    const L=()=>S.log[S.log.length-1];
    const own=w=>ui.end?S.P.findIndex(p=>p.sec===w):-1;
    // 그 사람의 단어일 수 없는 것: 지워진 단어·내 단어·빗나간 지목(모두 봄)·내 후보였던 단어(나만 앎)
    const cant=(j,w)=>S.used.includes(w)||w===M.sec||S.P[j].no.includes(w)||(M.not[S.P[j].id]||[]).includes(w);
    const hc=([h,t])=>`<span class="wordtemp-hc">${wtW(h)} ${deg(t)}</span>`;
    const drawPs=()=>{const l=L(),now=l&&l.r===ui.rd?l:null;
      ps.innerHTML=S.P.map((p,j)=>{const q=info(j),x=p.hist[p.hist.length-1],g=now?now.gain[j]:0;
        return`<button class="wordtemp-p${p.me?' wordtemp-mine':''}${j===ui.view?' wordtemp-view':''}${g>0?' wordtemp-hot':g<0?' wordtemp-cold':''}" data-v="${j}" aria-label="${esc(q.name)} ${p.score}점, 힌트 보기"><span>${mono(q,1)}<em class="wordtemp-nm">${esc(q.name)}</em><i>${p.score<0?'−'+-p.score:p.score}</i></span><span>${x?`<em>${wtW(x[0])}</em>${deg(x[1])}`:`<em class="mu">${p.old.length?'새 단어':'힌트 없음'}</em>`}</span></button>`}).join('')};
    const drawV=()=>{const p=S.P[ui.view],o=p.old.length&&!p.hist.length?p.old[p.old.length-1]:null;
      vw.innerHTML=`<b>${ui.view===me?'내 힌트':esc(nm(ui.view))}</b>`+(p.hist.length?p.hist.map(hc).join(''):o?`<small>들킨 단어 「${wtW(o.w)}」</small> ${o.hist.map(hc).join('')}`:'<small>아직 낸 힌트가 없어요.</small>')};
    const drawB=()=>{const j=ui.view,ot=j!==me&&!ui.end;
      bd.innerHTML=S.board.map(w=>{const used=S.used.includes(w),o=own(w),c=[];
        if(used)c.push('used');else if(ui.mode==='word')c.push(ui.w===w?'sel':M.cand.includes(w)?'cand':'dim');
        else if(ui.mode==='guess'&&ui.w===w)c.push('sel');else if(w===M.sec)c.push('my');else if(ot&&(cant(j,w)||ui.mk[j].has(w)))c.push('no');
        const dis=used||(ui.mode==='word'?!M.cand.includes(w):!ot||cant(j,w));
        return`<button class="wordtemp-w${c.map(x=>' wordtemp-'+x).join('')}" data-w="${w}"${dis?' disabled':''} aria-label="${wtW(w)}${used?', 지워짐':c.includes('no')?', 아닌 것 같음':w===M.sec?', 내 단어':''}"${c.includes('sel')?' aria-pressed="true"':''}>${brk(wtW(w))}${o>=0?mono(info(o),1):''}</button>`}).join('')};
    const drawIn=()=>{const m=ui.mode;if(!m)return;
      const tip=m==='word'?'점선으로 된 후보 중 하나를 고르세요. 남의 후보와 겹치지 않아요.':m==='hint'?(ui.lie?'속이는 중 · 모두에게 이 거꾸로 된 온도가 보여요.':`내 단어 「${wtW(M.sec)}」와의 온도 · 뜨거울수록 들키기 쉬워요.`):ui.view===me?'위에서 사람을 누르면 그 사람 힌트가 보여요.':'바닥 단어를 누르면 지목, 한 번 더 누르면 ✕ 표시(나만 보여요).';
      inp.innerHTML=(m==='hint'?`<div class="wordtemp-hd">${M.hand.map(h=>`<button class="wordtemp-k${ui.h===h?' wordtemp-sel':''}" data-h="${h}"${ui.h===h?' aria-pressed="true"':''}>${brk(wtW(h))}${deg(wtShown(M,h,ui.lie))}</button>`).join('')}</div>`:'')+`<div class="wordtemp-tip">${tip}</div>`;
      const go=ctx.bar.querySelector('.wordtemp-go'),li=ctx.bar.querySelector('.wordtemp-li');
      if(go){go.disabled=m==='hint'?ui.h==null:ui.w==null;if(m==='guess')go.textContent=ui.w==null?'지목하기':`${nm(ui.view)} = ${wtW(ui.w)}`}
      if(li){li.textContent=ui.lie?'속이기 켬':'온도 속이기';li.classList.toggle('wordtemp-lon',!!ui.lie);li.setAttribute('aria-pressed',!!ui.lie)}};
    const draw=()=>{drawPs();drawV();drawB();drawIn()};
    // 아래에 붙은 단추 줄이 내용을 덮으면 그만큼만 내림(작은 화면)
    const fit=()=>{const c=inp.getBoundingClientRect().bottom-ctx.bar.getBoundingClientRect().top;if(c>0)scrollBy(0,c)};
    // 판 화면은 게임끼리 같이 써서 onclick이 남음 → 내 화면이 붙어 있을 때만(vault.js와 같음)
    ctx.body.onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled||!bd.isConnected)return;const d=b.dataset;
      if(d.v!=null){const j=+d.v;if(!I(j)||j<0||j>=n)return;ui.view=j;if(ui.mode==='guess')ui.w=null}
      else if(d.h!=null&&ui.mode==='hint'&&M.hand.includes(+d.h))ui.h=+d.h;
      else if(d.w!=null&&S.board.includes(+d.w)){const w=+d.w,k=ui.mk[ui.view];
        if(ui.mode==='word'){if(M.cand.includes(w))ui.w=w}
        else if(ui.view===me||cant(ui.view,w))return;
        else if(ui.mode==='guess'&&ui.w!==w&&!k.has(w))ui.w=w;
        else if(k.has(w))k.delete(w);
        else{k.add(w);if(ui.w===w)ui.w=null}}
      else return;
      draw()};
    const input=(mode,val)=>ctx.input(res=>{ui.mode=mode;ui.w=ui.h=null;ui.lie=0;
      if(mode==='word'){ui.view=me;ui.w=M.cand[0]}
      ctx.bar.innerHTML=(mode==='guess'?'<button class="btn ghost wordtemp-ps0">넘어가기</button>':mode==='hint'&&wtCanLie(S,M)?'<button class="btn ghost wordtemp-li">온도 속이기</button>':'')+`<button class="btn wordtemp-go">${mode==='word'?'이 단어로 정하기':mode==='hint'?'이 힌트 내기':'지목하기'}</button>`;
      const end=v=>{ui.mode=null;ctx.bar.innerHTML='';inp.innerHTML='';ctx.hint('');res(v);ui.w=null;draw()},q=c=>ctx.bar.querySelector(c);
      q('.wordtemp-go').onclick=()=>{const v=val();if(v!=null)end(v)};
      if(q('.wordtemp-ps0'))q('.wordtemp-ps0').onclick=()=>end(-1);
      if(q('.wordtemp-li'))q('.wordtemp-li').onclick=()=>{ui.lie=ui.lie?0:1;drawIn()};
      draw();fit();setTimeout(fit,150)}); // 처음 하는 게임 안내가 단추 위에 늦게 붙음
    // 나부터, 그다음 남은 사람이 한 명씩 고르는 모습. 봇 값은 내가 고르기 전에 정해 둔다(pre)
    const each=async(list,key,mine,botV,opt)=>{const BR=await ctx.hs('b'+key),pre={},out={},ms=Math.max(300,Math.min(800,2800/Math.max(1,list.length)));ctx.picked(null);
      if(BR)for(const p of list)if(!p.me&&p.type!=='human')pre[p.id]=botV(p,BR);
      const o=p=>({...opt,ok:v=>opt.ok(v,p)});
      if(list.includes(M)){out[M.id]=await ctx.act(M.id,key,ctx.auto?async()=>{await ctx.wait(100);return botV(M,S.R)}:mine,o(M));ctx.picked(M.id)}
      let ch=Promise.resolve();
      await Promise.all(shuffle(list.filter(p=>!p.me),ctx.R).map(p=>ctx.act(p.id,key,()=>ch=ch.then(()=>ctx.think(p.id,ms*(.8+.4*ctx.R()))).then(()=>p.id in pre?pre[p.id]:botV(p,BR||S.R)),o(p)).then(v=>{out[p.id]=v;if(v!=null)ctx.picked(p.id)})));
      return out};
    // 단어 정하기: 처음은 모두, 그다음은 들킨 사람만. 후보는 심판이 본인에게만
    const setWords=async(list,k)=>{
      if(k&&DR)wtDeal(S,list,DR);
      for(const p of list){const i=S.P.indexOf(p),c=await ctx.act(null,'c'+k+'p'+i,()=>p.cand,{hide:true,see:p.id,ok:v=>Array.isArray(v)&&v.length>1&&v.length<=3&&new Set(v).size===v.length&&v.every(w=>S.board.includes(w)&&!S.used.includes(w))});p.cand=c;ui.mk[i].clear()}
      const w=await each(list,'w'+k,()=>input('word',()=>ui.w),(p,R)=>wtBotWord(S,p,R),{hide:true,ok:(v,p)=>!p.cand||p.cand.includes(v)});
      for(const p of list)wtSet(S,p,w[p.id]??null);
      for(const p of list)if(p.cand)wtNot(S,p);
      // 힌트 카드(손 5장 + 다음에 받을 카드, 세 자리씩 이어 붙인 글): 정한 단어에 맞춰 방장이 나눠 본인에게만
      if(DR)for(const p of list)wtCards(S,p,DR);
      const HN=WT.HAND+WT.ROUNDS-1-S.round,hx=v=>v.match(/\d{3}/g).map(Number);
      for(const p of list){const v=await ctx.act(null,'h'+k+'p'+S.P.indexOf(p),()=>[...p.hand,...p.next].map(h=>String(h).padStart(3,'0')).join(''),{hide:true,see:p.id,ok:v=>typeof v==='string'&&v.length===HN*3&&/^\d+$/.test(v)&&hx(v).every(h=>h<NW&&!S.board.includes(h))});
        if(v){const a=hx(v);p.hand=a.slice(0,WT.HAND);p.next=a.slice(WT.HAND)}}
      draw()};

    ctx.card({kick:'GAME 18',big:'비밀 단어',sm:`${WT.ROUNDS}라운드 · 참가자 ${n}명 · ${WT.START}점으로 시작`});
    draw();await ctx.wait(1900);
    ctx.pill('준비');ctx.hint('후보 중 하나를 몰래 내 단어로 정하세요.');
    ctx.say(null,'바닥 단어 가운데 하나를 몰래 내 단어로 정하십시오. 후보는 사람마다 다릅니다.');
    await setWords(S.P,0);
    await line(null,`${call(me)}의 단어는 「${wtW(M.sec)}」, 혼자만 볼 수 있습니다.`);
    while(S.round<WT.ROUNDS){
      const r=ui.rd=S.round+1,end=r===WT.ROUNDS;ctx.pill(`${r}/${WT.ROUNDS}`);drawPs();
      // 1) 힌트 내기(몰래 함께)
      ctx.say(null,r===1?'첫 라운드입니다. 힌트 카드를 한 장 내십시오.':r===WT.LIE?`${r}라운드입니다. 이제 온도 속이기도 쓸 수 있습니다.`:end?'마지막 라운드입니다. 힌트를 내십시오.':`${r}라운드입니다. 힌트를 내십시오.`);
      ctx.hint('힌트 카드 한 장을 고르세요.');
      const hv=await each(S.P,'g'+r,()=>input('hint',()=>ui.h==null?null:[ui.h,ui.lie]),(p,R)=>wtBotHint(S,p,R),{hide:true,ok:(v,p)=>Array.isArray(v)&&v.length===2&&(!p.hand.length||p.hand.includes(v[0]))&&(v[1]===0||v[1]===1&&wtCanLie(S,p))});
      const X=S.P.map(p=>hv[p.id]);S.P.forEach((p,i)=>{if(X[i]&&X[i][1])p.lieR=r});
      // 낸 카드와 보이는 온도는 심판 값으로(친구 기기는 누가 속였는지 모름). 내 것은 낸 그대로인지 검사
      const tv=await ctx.act(null,'t'+r,()=>S.P.map((p,i)=>X[i][0]*1000+wtShown(p,X[i][0],X[i][1])),{ok:v=>Array.isArray(v)&&v.length===n&&v.every((a,i)=>{const h=Math.floor(a/1000),t=a%1000;return I(a)&&h>=0&&h<NW&&!S.board.includes(h)&&t>0&&t<100&&(!X[i]||h===X[i][0]&&t===wtShown(S.P[i],h,X[i][1]))})});
      await ctx.wait(400);
      wtHint(S,tv.map(a=>[Math.floor(a/1000),a%1000]));ctx.picked(null);
      const l=L(),T=l.x.map(a=>a[1]),hi=T.map((t,j)=>j).filter(j=>T[j]===Math.max(...T)),lo=T.map((t,j)=>j).filter(j=>T[j]===Math.min(...T));
      draw();ctx.turn(null,'힌트 공개');
      const say1=(a,x)=>`${a.map(call).join(', ')}의 「${wtW(l.x[a[0]][0])}」 ${T[a[0]]}도`;
      if(hi.length<n)await line(null,`가장 뜨거운 힌트는 ${say1(hi)}, 가장 차가운 힌트는 ${say1(lo)}입니다.`);
      if(hi.length===1&&bot(hi[0])&&T[hi[0]]>=60&&TK(r,1)()<.6)await line(S.P[hi[0]].id,HOTL[S.P[hi[0]].type]||'…');
      // 2) 지목(몰래 함께, 넘어가도 됨)
      if(ui.view===me)ui.view=hi.find(j=>j!==me)??lo.find(j=>j!==me)??(me+1)%n;
      draw();ctx.say(null,'누구의 단어인지 짐작되면 몰래 지목하십시오. 넘어가도 됩니다.');ctx.hint('사람을 누르고 바닥 단어를 고르세요. 넘어가도 돼요.');
      const enc=g=>g?g[0]*1000+g[1]:-1;
      const gv=await each(S.P,'j'+r,()=>input('guess',()=>ui.w==null||ui.view===me?null:ui.view*1000+ui.w),(p,R)=>enc(wtBotGuess(S,p)),{secret:true,ok:(v,p)=>{if(v===-1)return true;const t=Math.floor(v/1000),w=v%1000;return I(v)&&t>=0&&t<n&&S.P[t]!==p&&S.board.includes(w)&&!S.used.includes(w)}});
      const G=S.P.map(p=>gv[p.id]<0?null:[Math.floor(gv[p.id]/1000),gv[p.id]%1000]);
      // 맞았는지는 심판 값: 자리마다 맞힘(1) + 들킨 사람이 속였던 라운드×10. 같은 지목은 답도 같고, 한 사람의 맞는 단어는 하나뿐이고, 내 단어는 내가 아는 대로인지 검사
      const hit=(R,j)=>R.some((v,i)=>G[i]&&v%10===1&&G[i][0]===j);
      const ov=await ctx.act(null,'o'+r,()=>{const R=G.map(g=>g&&S.P[g[0]].sec===g[1]?1:0);return R.map((v,j)=>v+(hit(R,j)&&!S.P[j].lieOpen?S.P[j].lieR*10:0))},
        {ok:v=>Array.isArray(v)&&v.length===n&&v.every((a,i)=>{const y=a%10,k=Math.floor(a/10),p=S.P[i];
          return I(a)&&a>=0&&y<=1&&(!y||!!G[i])&&(!k||k>=WT.LIE&&k<=r&&hit(v,i)&&!p.lieOpen)&&(!p.me||!hit(v,i)||p.lieOpen||k===p.lieR)
            &&G.every((g,j)=>!g||!G[i]||g[0]!==G[i][0]||(g[1]===G[i][1]?v[j]%10===y:!(y&&v[j]%10)))&&(!G[i]||G[i][0]!==me||(G[i][1]===M.sec)===!!y)})});
      ov.forEach((a,j)=>{if(a>=10)S.P[j].lieR=Math.floor(a/10)});
      await ctx.wait(400);
      const opened=S.P.map(p=>p.lieOpen),out=wtGuess(S,G,ov.map(a=>a%10===1)),lied=out.filter(j=>S.P[j].lieOpen&&!opened[j]);ctx.picked(null);ui.w=null;draw();
      // 결과 표: 누가 누구를 무엇으로 지목했나 + 들킨 단어가 왜 뜨거웠나(두 낱말이 같이 가진 꼬리표)
      const ps0=G.map((g,i)=>i).filter(i=>!G[i]);
      const why=j=>{const o=S.P[j].old[S.P[j].old.length-1],b=o.hist.map(x=>[x[0],wtT(o.w,x[0]),x[2]]).sort((a,b)=>b[1]-a[1])[0],y=wtWhy(o.w,b[0]),q=lied.includes(j)&&o.hist.find(x=>x[2]===S.P[j].lieR);
        return`<div class="wordtemp-full"><b>${wtW(o.w)}</b> – ${wtW(b[0])} ${deg(b[1])}${y.length?' '+y.join('·'):''}${q?` / ${q[2]}라운드 ${wtW(q[0])} ${deg(q[1])}는 속임수, 사실 ${deg(100-q[1])}`:''}</div>`};
      inp.innerHTML=`<div class="wordtemp-gs">${G.map((g,i)=>g?`<div class="${ov[i]%10?'wordtemp-ok':''}">${mono(info(i),1)}→${mono(info(g[0]),1)}<em>${wtW(g[1])}</em><i>${ov[i]%10?'맞힘 '+pt(WT.HIT):'빗나감 '+pt(WT.MISS)}</i></div>`:'').join('')}${ps0.length?`<div class="wordtemp-full">넘어감: ${ps0.map(j=>esc(RN(j))).join(', ')}</div>`:''}${out.map(why).join('')}</div>`;fit();
      ctx.turn(null,out.length?`${out.length}명 들킴`:'들킨 사람 없음');
      const my=ov[me]%10===1,got=out.includes(me);
      if(got)ctx.flash('들켰어요','bad',`내 단어 「${wtW(M.sec)}」 ${pt(WT.LOSE)}${my?` · 지목은 맞힘 ${pt(WT.HIT)}`:''}`);
      else if(G[me])ctx.flash(my?'맞혔어요':'빗나갔어요',my?'good':'bad',`${nm(G[me][0])} · ${wtW(G[me][1])} ${pt(my?WT.HIT:WT.MISS)}`);
      await ctx.wait(500);
      if(ps0.length===n)await line(null,'아무도 지목하지 않았습니다.');
      else if(!out.length)await line(null,'지목이 모두 빗나갔습니다.');
      else await line(null,`들켰습니다! ${out.map(j=>`${call(j)}의 단어는 「${wtW(S.P[j].sec)}」`).join(', ')}입니다.`);
      if(lied.length)await line(null,`${lied.map(j=>`${call(j)}의 ${S.P[j].lieR}라운드 온도`).join(', ')}는 속임수였습니다. 그 라운드 점수를 다시 셈합니다.`);
      const tk=TK(r,2),sp=[...lied.filter(bot).map(j=>[j,LIEL]),...out.filter(j=>bot(j)&&!lied.includes(j)).map(j=>[j,OUTL]),...G.map((g,i)=>i).filter(i=>ov[i]%10&&bot(i)).map(j=>[j,GOTL])];
      if(sp.length){const[j,D]=sp[Math.floor(tk()*sp.length)];await line(S.P[j].id,D[S.P[j].type]||'…')}
      if(ctx.auto)await ctx.wait(100);
      else await ctx.input(res=>{ctx.bar.innerHTML=`<button class="btn wordtemp-go">${end?'모두의 단어 보기':got?'새 단어 고르기':'다음 라운드'}</button>`;ctx.bar.firstChild.onclick=()=>res();fit()});
      ctx.bar.innerHTML='';inp.innerHTML='';
      // 3) 들킨 사람은 새 단어. 바닥이 모자라면 먼저 지워진 단어가 돌아옴(모두 아는 수로 정함)
      if(out.length&&!end){const bk=wtBack(S,out.length);drawB();
        ctx.say(null,(bk.length?`지워졌던 ${bk.map(w=>`「${wtW(w)}」`).join(', ')}, 바닥에 돌아왔습니다. `:'')+`들킨 ${out.length}명이 새 단어를 정합니다.`);
        ctx.hint('새 후보 중 하나를 몰래 내 단어로 정하세요.');
        await setWords(out.map(j=>S.P[j]),r)}
    }
    // 판 끝: 남은 단어와 안 드러난 속임수 공개(심판 값, 단어×10 + 속인 라운드)
    const zv=await ctx.act(null,'z',()=>S.P.map(p=>p.sec*10+(p.lieOpen?0:p.lieR)),{ok:v=>Array.isArray(v)&&v.length===n&&v.every((a,j)=>{const w=Math.floor(a/10),k=a%10,p=S.P[j];return I(a)&&S.board.includes(w)&&(p.sec==null||p.sec===w)&&k<=WT.ROUNDS&&(!k||k>=WT.LIE&&!p.lieOpen)&&(!p.me||p.lieOpen||k===p.lieR)})});
    const late=[];zv.forEach((a,j)=>{const p=S.P[j];p.sec=Math.floor(a/10);if(a%10){p.lieR=a%10;late.push(j)}});for(const j of late)wtOpen(S,S.P[j]);
    ui.end=true;ui.view=me;ctx.pill('공개');draw();ctx.turn(null,'모두의 단어 공개');
    const safe=S.P.map((p,j)=>j).filter(j=>!S.P[j].outs);
    await line(null,safe.length?`한 번도 안 들킨 사람은 ${safe.map(call).join(', ')}입니다.`:'모두 한 번은 들켰습니다.');
    if(late.length){await line(null,`${late.map(j=>`${call(j)}의 ${S.P[j].lieR}라운드 온도`).join(', ')}는 속임수였습니다. 그 라운드 점수를 다시 셈했습니다.`);
      const b=late.filter(bot);if(b.length){const j=b[Math.floor(TK(9)()*b.length)];await line(S.P[j].id,LIEL[S.P[j].type]||'…')}}
    if(ctx.auto)await ctx.wait(1200);
    else await ctx.input(res=>{ctx.bar.innerHTML='<button class="btn wordtemp-go">결과 보기</button>';ctx.bar.firstChild.onclick=()=>res()});
    ctx.bar.innerHTML='';
    // 끝 순위(같으면 추첨)는 심판 값으로 — 온라인 기기마다 같게. 남이 보낸 순서는 점수·맞힌 횟수 순서가 맞는지 검사
    const ix=await ctx.act(null,'rk',()=>wtRank(S).map(id=>S.P.findIndex(p=>p.id===id)),{ok:v=>Array.isArray(v)&&v.length===n&&new Set(v).size===n&&v.every((i,j)=>I(i)&&i>=0&&i<n&&(!j||wtCmp(S.P[v[j-1]],S.P[i])<=0))});
    const order=ix.map(i=>S.P[i].id);
    // 판 기록: 사람마다 마지막 단어와 들킨 단어, 가장 뜨거웠던 까닭
    const review=ix.flatMap(j=>{const p=S.P[j],a=[...p.old,...(p.hist.length?[{w:p.sec,hist:p.hist}]:[])],b=a.flatMap(o=>o.hist.map(x=>[o.w,x[0],wtT(o.w,x[0])])).sort((x,y)=>y[2]-x[2])[0];
      return[`${RN(j)} ${p.score}점 · 맞힘 ${p.hits} · 들킴 ${p.outs}${p.lieR?` · 속임 ${p.lieR}라운드`:''}`,`  단어 ${[...new Set([...p.old.map(o=>wtW(o.w)+'(들킴)'),...(p.old.some(o=>o.w===p.sec)?[]:[wtW(p.sec)])])].join(', ')}`.slice(0,60),...(b?[`  ${wtW(b[0])}–${wtW(b[1])} ${b[2]}° ${wtWhy(b[0],b[1]).join('·')}`.slice(0,60)]:[])]});
    ctx.done({order,tie:wtTie(S,order),score:Object.fromEntries(S.P.map(p=>[p.id,p.score])),unit:'점',review,mine:[['점수',M.score],['맞힘',M.hits+'번'],['들킴',M.outs+'번'],['내 단어',wtW(M.sec)]]});
  }
});
})();
