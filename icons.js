// 그림 모음(12-08 디자인): 검정 바탕·금색 선 그림을 SVG 코드로 직접 그린다(외부 그림·이모지·방송 로고 안 씀).
// 24×24 칸, 선 색은 currentColor(부르는 곳의 글자색). .d=칠한 점, .f=뒤를 가리는 바탕색 칠.
// GICON[게임 id]=게임 그림, FACE[참가자 id]=얼굴(동그라미 안 이목구비), ITEM[이름]=칩·보석 같은 소품.
// 부르는 법: gicon(id) · face(p) · ico('chip',5,'칩') — 게임 파일에서는 ctx.ico·ctx.face·ctx.gicon(쓰는 법 docs/icons.md)
const GICON={
  chair:'<path d="M7 3.5h10v8H7zM5.5 11.5h13v2.5h-13zM7 14v6.5M17 14v6.5M9.5 14v3.5M14.5 14v3.5"/>',
  auction:'<path d="M9 6l3-3 9 9-3 3zM13.5 10.5L4 20M3.5 21h8"/>',
  bluff:'<rect class="f" x="3.5" y="5" width="10" height="14" rx="1.5" transform="rotate(-10 8.5 12)"/><rect class="f" x="10.5" y="5" width="10" height="14" rx="1.5" transform="rotate(8 15.5 12)"/><path d="M13.9 10.1a1.7 1.7 0 1 1 2.5 1.5c-.6.3-.9.7-.9 1.3M15.4 15.3v.2"/>',
  dutch:'<path d="M3.5 12.5V5A1.5 1.5 0 0 1 5 3.5h7.5l8 8-9 9z"/><circle cx="7.8" cy="7.8" r="1.3"/><path d="M13 9.5v6M10.8 13.4L13 15.6l2.2-2.2"/>',
  bridge:'<path d="M2 16h20M3 16c3-6 6-8 9-8s6 2 9 8M6.5 16v-3.6M9.3 16v-6.4M12 16V8M14.7 16v-6.4M17.5 16v-3.6M4 16v4M20 16v4"/>',
  cards3:'<rect class="f" x="2.5" y="6.5" width="8" height="12" rx="1.3"/><rect class="f" x="13.5" y="6.5" width="8" height="12" rx="1.3"/><rect class="f" x="8" y="4" width="8" height="12" rx="1.3"/><path d="M10.8 8.6a1.3 1.3 0 1 1 1.9 1.1c-.4.2-.7.5-.7 1M12 12.6v.2"/>',
  vault:'<rect x="3.5" y="4" width="17" height="15" rx="2"/><circle cx="12" cy="11.5" r="3.6"/><path d="M12 7.9v1.3M12 13.8v1.3M8.4 11.5h1.3M14.3 11.5h1.3M6.5 19v1.5M17.5 19v1.5"/>',
  dice:'<rect x="4" y="4" width="16" height="16" rx="3.2"/><circle class="d" cx="8.5" cy="8.5" r="1.3"/><circle class="d" cx="15.5" cy="8.5" r="1.3"/><circle class="d" cx="12" cy="12" r="1.3"/><circle class="d" cx="8.5" cy="15.5" r="1.3"/><circle class="d" cx="15.5" cy="15.5" r="1.3"/>',
  dots:'<path d="M5 5h7v7H5zM12 12h7M19 12v7"/><circle class="d" cx="5" cy="5" r="1.3"/><circle class="d" cx="12" cy="5" r="1.3"/><circle class="d" cx="19" cy="5" r="1.3"/><circle class="d" cx="5" cy="12" r="1.3"/><circle class="d" cx="12" cy="12" r="1.3"/><circle class="d" cx="19" cy="12" r="1.3"/><circle class="d" cx="5" cy="19" r="1.3"/><circle class="d" cx="12" cy="19" r="1.3"/><circle class="d" cx="19" cy="19" r="1.3"/>',
  council:'<path d="M4 12h16v8H4zM8.5 12V4h7v8M10.4 7.6l1.2 1.2 2.3-2.4M9 16h6"/>',
  masque:'<path d="M3 9c3-1.6 6-1.6 9 0 3-1.6 6-1.6 9 0-.3 4.6-2.3 7-5 7-2 0-3-1.8-4-3-1 1.2-2 3-4 3-2.7 0-4.7-2.4-5-7z"/><path d="M6.4 11.6c.8-.6 1.9-.6 2.7 0M14.9 11.6c.8-.6 1.9-.6 2.7 0"/>',
  market:'<path d="M3.5 9.5l2-5h13l2 5M3.5 9.5c0 2.8 4.3 2.8 4.3 0 0 2.8 4.2 2.8 4.2 0 0 2.8 4.2 2.8 4.2 0 0 2.8 4.3 2.8 4.3 0M5 12v8h14v-8M10 20v-4.5h4V20"/>',
  race:'<path d="M5 21V3.5M5 4h13l-2.5 4L18 12H5"/><path d="M9 4v8M13 4v8" stroke-dasharray="2 2"/>',
  pact:'<path d="M4.5 4h6l-.6 4a2.4 2.4 0 0 1-4.8 0zM7.5 10.4V17M5.5 17h4M13.5 4h6l-.6 4a2.4 2.4 0 0 1-4.8 0zM16.5 10.4V17M14.5 17h4M11 3l1-1.5L13 3"/>',
  tablefit:'<circle cx="12" cy="12" r="4.6"/><circle cx="12" cy="3.8" r="1.6"/><circle cx="12" cy="20.2" r="1.6"/><circle cx="3.8" cy="12" r="1.6"/><circle cx="20.2" cy="12" r="1.6"/><circle cx="6.2" cy="6.2" r="1.6"/><circle cx="17.8" cy="17.8" r="1.6"/>',
  jar:'<path d="M8 3.5h8M9 3.5V6c-3 1.3-4.5 4-4.5 7.5 0 4.2 3 7 7.5 7s7.5-2.8 7.5-7c0-3.5-1.5-6.2-4.5-7.5V3.5M7 12h10"/><circle cx="10.3" cy="16" r="1.3"/><circle cx="13.7" cy="16" r="1.3"/>',
  gauge:'<path d="M4 17a8 8 0 1 1 16 0"/><path d="M12 17l4-5"/><circle class="d" cx="12" cy="17" r="1.4"/><path d="M6.3 11.3l1 .8M12 7v1.3M17.7 11.3l-1 .8"/>',
  wordtemp:'<path d="M4 5.5h9.5a1.8 1.8 0 0 1 1.8 1.8v5a1.8 1.8 0 0 1-1.8 1.8H9l-3.2 2.9v-2.9H4a1.8 1.8 0 0 1-1.8-1.8v-5A1.8 1.8 0 0 1 4 5.5z"/><path d="M5.6 9.8h.1M8.7 9.8h.1M11.8 9.8h.1"/><path d="M18 13.4V7.3a1.5 1.5 0 0 1 3 0v6.1a3 3 0 1 1-3 0z"/><circle class="d" cx="19.5" cy="16" r="1.2"/>',
  chicken:'<path d="M2.5 12h7M6.5 8.5l3.5 3.5-3.5 3.5M21.5 12h-7M17.5 8.5L14 12l3.5 3.5M12 5.5v2.5M12 16v2.5"/>',
  duel9:'<path d="M4.5 4.5L16 16M13.5 18.5l5-5M16 16l3.5 3.5M19.5 4.5L8 16M10.5 18.5l-5-5M8 16l-3.5 3.5"/>',
  holdem:'<rect class="f" x="3.5" y="5" width="10" height="14" rx="1.5" transform="rotate(-8 8.5 12)"/><rect class="f" x="10.5" y="5" width="10" height="14" rx="1.5" transform="rotate(8 15.5 12)"/><path d="M15.6 8.8c-1.7 1.7-2.7 2.6-2.7 3.7a1.3 1.3 0 0 0 2.4.7l-.4 1.7h1.4l-.4-1.7a1.3 1.3 0 0 0 2.4-.7c0-1.1-1-2-2.7-3.7z"/>',
  buzzer:'<path d="M5 18h14M4 21h16M6.5 18a5.5 5.5 0 0 1 11 0M12 5V2.8M7.8 7.2L6.4 5.8M16.2 7.2l1.4-1.4"/>',
  pass21:'<rect class="f" x="3.5" y="5" width="10" height="14" rx="1.5"/><path d="M6.5 9h4M6.5 12h4M6.5 15h2.5M14.5 12h6.5M18 9l3 3-3 3"/>',
  rps:'<circle cx="6.5" cy="17" r="2.6"/><circle cx="6.5" cy="7" r="2.6"/><path d="M8.7 8.5L20 17.5M8.7 15.5L20 6.5"/>',
  bomb:'<circle cx="10.5" cy="14" r="6.5"/><path d="M15 9.5l2-2M16.2 6.6l1.3 1.3M17.5 7c.5-1.5 1.5-2.5 3-2.5M20.5 2.8v1M22.2 4.5h-1M7.4 12.6a3.2 3.2 0 0 1 2-2"/>',
  tug:'<path d="M2 13h20M12 6.5V19M12 6.5l4 1.6-4 1.6M5 10v6M19 10v6"/>',
  eqguess:'<rect x="2.5" y="8" width="5.2" height="8" rx="1"/><rect x="9.4" y="8" width="5.2" height="8" rx="1"/><rect x="16.3" y="8" width="5.2" height="8" rx="1"/><path d="M4 12h2.2M10.9 11h2.2M10.9 13h2.2M17.8 12h2.2M18.9 10.9v2.2"/>',
  flippoker:'<rect x="2.5" y="7" width="8.5" height="12.5" rx="1.4"/><path d="M4.6 9.2l4.3 8.1M8.9 9.2l-4.3 8.1"/><rect x="13" y="7" width="8.5" height="12.5" rx="1.4"/><path d="M15.8 13.3h3M17.3 11.8v3M7 4.3c3-1.9 7-1.9 10 0M15.4 2.6l1.7 1.6-1.9 1.2"/>',
  memcalc:'<path d="M2.5 9c2.5-4 6-6 9.5-6s7 2 9.5 6c-2.5 4-6 6-9.5 6s-7-2-9.5-6z"/><circle cx="12" cy="9" r="2.6"/><path d="M6.5 21h11M8.5 21a3.5 3.5 0 0 1 7 0"/>',
  targetbet:'<circle cx="12" cy="12" r="8.6"/><circle cx="12" cy="12" r="5"/><circle class="d" cx="12" cy="12" r="1.7"/>',
  halves:'<path d="M6.5 4h11L21 9l-9 11L3 9zM3 9h18"/><path d="M12 3v18" stroke-dasharray="2 1.6"/>',
  magic:'<rect x="3.5" y="3.5" width="17" height="17" rx="1.5"/><path d="M9.2 3.5v17M14.8 3.5v17M3.5 9.2h17M3.5 14.8h17"/><path d="M5.5 5.5l13 13" stroke-dasharray="1.4 2.2"/>',
  link:'<path d="M5 7v6h6V8h8v9"/><circle class="d" cx="5" cy="5.5" r="2"/><circle class="d" cx="19" cy="18.5" r="2"/>',
  knight:'<path d="M7 20.5h11M8.5 20.5c0-3 .6-5.2 2.6-7.2-2 .5-3.6.3-4.6-.9l2.6-3.9c.8-1.6 2.2-3 4-3.7l.5-1.8 1.5 1.6c2.3 1 3.5 3.7 3.5 7.4v8.5"/><circle class="d" cx="12.6" cy="8.6" r=".9"/>',
  fence:'<path d="M5 5h8v6h6v8H5z"/><circle class="d" cx="9" cy="9" r="1.1"/><circle class="d" cx="9" cy="15" r="1.1"/><circle class="d" cx="15" cy="15" r="1.1"/>',
  tangram:'<path d="M3.5 3.5h17v17h-17zM3.5 3.5l17 17M20.5 3.5L12 12M12 20.5l4.25-4.25M7.75 16.25L12 20.5"/>',
  liar:'<path d="M4 5h16v10H10.5L6 19v-4H4z"/><path d="M10 8l4 4M14 8l-4 4"/>',
  scale:'<path d="M12 4v16M7.5 20h9M4 7h16M4 7l-2.6 6h5.2zM20 7l-2.6 6h5.2zM1.4 13a2.6 1.6 0 0 0 5.2 0M17.4 13a2.6 1.6 0 0 0 5.2 0"/>',
  skyline:'<path d="M3 20.5h18M4.5 20.5V11h4v9.5M8.5 20.5V6h5v14.5M13.5 20.5V9h4v11.5M17.5 20.5V13h2.5v7.5M10.5 9h1M10.5 12h1M10.5 15h1"/>',
  pixel:'<rect x="3.5" y="3.5" width="17" height="17" rx="1"/><rect class="d" x="6" y="6" width="4" height="4"/><rect class="d" x="14" y="6" width="4" height="4"/><rect class="d" x="10" y="10" width="4" height="4"/><rect class="d" x="6" y="14" width="4" height="4"/><rect class="d" x="14" y="14" width="4" height="4"/>',
  tiger:'<ellipse cx="12" cy="15.5" rx="4.3" ry="3.7"/><circle cx="5.8" cy="10" r="1.9"/><circle cx="9.4" cy="6.3" r="1.9"/><circle cx="14.6" cy="6.3" r="1.9"/><circle cx="18.2" cy="10" r="1.9"/>',
  mill:'<rect x="3" y="3" width="18" height="18"/><rect x="6.5" y="6.5" width="11" height="11"/><rect x="10" y="10" width="4" height="4"/><path d="M12 3v7M12 14v7M3 12h7M14 12h7"/>',
  umul:'<path d="M4 4l16 16M20 4L4 20M4 4v16M20 4v16M4 20h16"/><circle cx="12" cy="4.5" r="2.6"/><circle class="d" cx="12" cy="12" r="1.5"/>',
  kalah:'<rect x="2.5" y="7" width="19" height="10" rx="5"/><circle cx="8.5" cy="10" r="1.2"/><circle cx="12" cy="10" r="1.2"/><circle cx="15.5" cy="10" r="1.2"/><circle cx="8.5" cy="14" r="1.2"/><circle cx="12" cy="14" r="1.2"/><circle cx="15.5" cy="14" r="1.2"/>',
  bid4:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="7.5" cy="7.5" r="1.8"/><circle cx="12" cy="7.5" r="1.8"/><circle class="d" cx="16.5" cy="7.5" r="1.8"/><circle cx="7.5" cy="12" r="1.8"/><circle class="d" cx="12" cy="12" r="1.8"/><circle cx="16.5" cy="12" r="1.8"/><circle class="d" cx="7.5" cy="16.5" r="1.8"/><circle cx="12" cy="16.5" r="1.8"/><circle cx="16.5" cy="16.5" r="1.8"/>',
  seize:'<path d="M9.5 7.5h5v5h-5zM8.5 12.5h7V14h-7zM9.5 14v4.5M14.5 14v4.5M1.5 11h4.5M4 8.8l2.2 2.2L4 13.2M22.5 11H18M20 8.8L17.8 11l2.2 2.2"/>',
  linkduel:'<path d="M5 7v5h6v7M19 7v3h-4v9"/><circle class="d" cx="5" cy="5.5" r="1.9"/><circle cx="19" cy="5.5" r="1.9"/>',
  reversi:'<circle class="f" cx="8" cy="12" r="5"/><circle class="d" cx="16" cy="12" r="5"/>',
  blackjack:'<rect class="f" x="3.5" y="5" width="10" height="14" rx="1.5" transform="rotate(-8 8.5 12)"/><rect class="f" x="10.5" y="5" width="10" height="14" rx="1.5" transform="rotate(8 15.5 12)"/><path d="M13.4 13.8l2-5.4 2 5.4M14 12.2h2.8"/>',
  omok:'<path d="M3 6h18M3 12h18M3 18h18M6 3v18M12 3v18M18 3v18"/><circle class="d" cx="6" cy="18" r="2"/><circle class="d" cx="12" cy="12" r="2"/><circle class="d" cx="18" cy="6" r="2"/>',
  spot:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.2 15.2l5.3 5.3M8 10.5h5M10.5 8v5"/>',
  memory:'<rect x="3" y="4" width="8.5" height="11.5" rx="1.4"/><rect x="12.5" y="8.5" width="8.5" height="11.5" rx="1.4"/><path d="M7.25 7.6l2 2.2-2 2.2-2-2.2zM16.75 12.1l2 2.2-2 2.2-2-2.2z"/>',
  recall:'<rect x="3.5" y="3.5" width="7.5" height="7.5" rx="1.5"/><rect class="d" x="13" y="3.5" width="7.5" height="7.5" rx="1.5"/><rect class="d" x="3.5" y="13" width="7.5" height="7.5" rx="1.5"/><rect x="13" y="13" width="7.5" height="7.5" rx="1.5"/>',
};
const FACE={
  me:'<circle class="d" cx="9" cy="11.5" r="1.3"/><circle class="d" cx="15" cy="11.5" r="1.3"/><path d="M8.6 15.2c1.8 2 5 2 6.8 0M5.8 8.6c2.2-3.6 10.2-3.6 12.4 0"/>',
  gold:'<path d="M8 2.6h8v4.4H8zM5.4 7h13.2"/><circle class="d" cx="9" cy="11.6" r="1.2"/><circle class="d" cx="15" cy="11.6" r="1.2"/><path d="M7.6 14.6h8.8c-.6 3-2.3 4.2-4.4 4.2s-3.8-1.2-4.4-4.2z"/>',
  salt:'<circle cx="8.8" cy="11.2" r="2.6"/><circle cx="15.2" cy="11.2" r="2.6"/><path d="M11.4 11.2h1.2M10 16.4h4M6.8 6.8c1.5-1.4 3-2 5.2-2s3.7.6 5.2 2"/>',
  calc:'<path d="M6.2 9.6h4.4v3.2H6.2zM13.4 9.6h4.4v3.2h-4.4zM10.6 11h2.8M6.4 6.8c1.8-2.4 7.4-3 11.2-.4M10 16.4h3.6l.8-.6"/>',
  puff:'<path d="M5.6 8.2L8 3l4 4 4-4 2.4 5.2z"/><circle class="d" cx="9" cy="11.8" r="1.2"/><path d="M13.6 11.9c.8-.8 2-.8 2.8 0M7.3 14.6c2.2 3.4 7.2 3.4 9.4 0"/>',
  loyal:'<path d="M6 8.6c0-3 2.7-4.9 6-4.9s6 1.9 6 4.9zM18 8.6h3M7.6 10.2l2.9.8M16.4 10.2l-2.9.8"/><circle class="d" cx="9" cy="12.8" r="1.1"/><circle class="d" cx="15" cy="12.8" r="1.1"/><path d="M9.6 16.4c1.5 1 3.3 1 4.8 0"/>',
  fox:'<path d="M5.4 8.6L6.5 3l4 3.6M18.6 8.6L17.5 3l-4 3.6M7.4 12.4l3.1-1.1M16.6 12.4l-3.1-1.1M10 16.2c1.4.8 3 .7 4.5-.7"/>',
  rabbit:'<path d="M9.2 7.4C8 4.4 8.1 1.8 9.5 1.8s1.9 3 1.6 5.4M14.8 7.4c1.2-3 1.1-5.6-.3-5.6s-1.9 3-1.6 5.4M7.6 10l2.5-1M16.4 10l-2.5-1"/><circle class="d" cx="9" cy="12.4" r="1.1"/><circle class="d" cx="15" cy="12.4" r="1.1"/><circle cx="12" cy="16.4" r="1.3"/>',
};
const ITEM={
  chip:'<circle cx="12" cy="12" r="8.6"/><circle cx="12" cy="12" r="4.4"/><path d="M12 3.4v3.2M12 17.4v3.2M3.4 12h3.2M17.4 12h3.2"/>',
  gem:'<path d="M6.5 4h11L21 9l-9 11L3 9zM3 9h18M9.5 4L8 9l4 11 4-11-1.5-5"/>',
  bomb:GICON.bomb,
  gift:'<path d="M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-1.5-3-5-3.6-5-1.5S9.5 7 12 7c2.5 0 5 .5 5-1.5S13.5 4 12 7"/>',
  trophy:'<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 5.8H5a3 3 0 0 0 3 4.2M16 5.8h3a3 3 0 0 1-3 4.2M12 13v3.6M9 20.5h6M10 16.6h4v3.9h-4z"/>',
  clock:'<circle cx="12" cy="13" r="7.6"/><path d="M12 13V9M10 2.6h4M12 2.6v2.8"/>',
  card:'<rect x="5" y="3.5" width="14" height="17" rx="2"/><path d="M9 8l6 8M15 8l-6 8"/>',
  speak:'<path d="M3.5 9.5h3v5h-3zM6.5 9.5L15 5v14l-8.5-4.5M8 14.8l1.2 4.7h2.3l-1-4M17.6 9.6c.8.7 1.2 1.5 1.2 2.4s-.4 1.7-1.2 2.4M19.8 7.3c1.4 1.3 2.1 2.9 2.1 4.7s-.7 3.4-2.1 4.7"/>',
};
const svgI=(inner,cls)=>`<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${inner}</svg>`;
// 게임 그림(없으면 의자). 얼굴: 봇·나는 그림, 온라인 사람처럼 모르는 id는 이름 첫 글자
function gicon(id){return svgI(GICON[id]||GICON.chair,'gi')}
// 대표 12-08: 캐릭터 얼굴 그림은 별로 → 이전처럼 이름 첫 글자(FACE 그림은 남겨 둠)
function face(p){return esc(p.name[0])}
// 소품 + 숫자(숫자는 글자로 남겨 읽기 프로그램도 읽음). label을 주면 숫자 뒤에 읽기용 이름(예: '5칩')
function ico(k,n,label){return`<span class="ico">${ITEM[k]?svgI(ITEM[k],'it'):''}${n!=null?`<b>${n}</b>`:''}${label?`<span class="sr">${label}</span>`:''}</span>`}
document.head.insertAdjacentHTML('beforeend',`<style>
.gi,.fc,.it{fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round;overflow:visible}
.gi{width:1.6em;height:1.6em}.gi .d,.fc .d,.it .d{fill:currentColor;stroke:none}.gi .f,.it .f{fill:#111116}
.fc{width:78%;height:78%;stroke-width:1.7}.mono.s .fc,.turn .tc .mono .fc,.box.el .mono .fc{width:92%;height:92%;stroke-width:2.2}
.ico{display:inline-flex;align-items:center;gap:3px;white-space:nowrap;vertical-align:-.15em}.ico .it{width:1.15em;height:1.15em;flex:none;color:var(--gold)}.ico b{font-variant-numeric:tabular-nums}
</style>`);
