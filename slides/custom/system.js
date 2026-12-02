// 송출부터 게시까지 직접 만들었습니다 — 방송 영상과 채팅 반응이 웹 편집기에서 만나 쇼츠가 되는 흐름도
//
//   들어올 때    머리글 → 흐름도 판 → 두 입력(방송 영상 · 방송 채팅)의 첫 칸
//                → 두 선이 그어지며 둘째 칸(미디어 수신 · 급증 판별)을 지나 웹 편집기에서 만난다
//                → 선이 이어서 클립 렌더 → 유튜브 게시
//   한 번 누르면  아래 기술 기반 줄(웹 편집기 · 작업 큐 · 저장)
//
// Figma에서 흐름도 전체가 장 크기의 묶음 하나(「두 경로의 합류」)라서 자동 연출은 이것을 배경으로 본다.
// 그래서 노드 id로 하나하나 잡아 움직인다.
import { make } from '../../js/fx.js';

export default (ctx) => {
  const { tl } = ctx;
  const fx = make(ctx);
  const ids = (...list) => list.map((n) => `298:${n}`);
  // 칸 하나: 동그라미와 로고가 튀어나오고 이름 두 줄이 뒤따른다
  const station = (circle, logo, labels, at) => {
    fx.pop(ids(circle, logo), at, { stagger: 0.05 });
    fx.rise(ids(...labels), at + 0.12, { y: 16, duration: 0.45, stagger: 0.06 });
  };
  // 선을 시작점에서 끝까지 긋는다
  const draw = (n, at, duration) => {
    const path = ctx.node(`298:${n}`)?.querySelector('path');
    if (path) tl.from(path, { drawSVG: '0%', duration, ease: 'power1.inOut' }, at);
  };

  // 머리글
  fx.fade(ids(4), 0, { y: -14, duration: 0.45 });
  fx.title(ids(5), 0.08);
  fx.fade(ids(7), 0.42, { y: 10 });

  // 흐름도 판과 두 입력
  fx.rise(ids(8), 0.55);
  fx.pop(ids(9, 11), 0.8, { stagger: 0.08 });
  fx.fade(ids(10, 12), 0.88, { stagger: 0.08 });
  station(17, 18, [25, 26], 0.95);
  station(29, 30, [39, 40], 1.05);

  // 두 선이 그어지며 둘째 칸을 지나 웹 편집기에서 만난다(선이 칸에 닿을 때 칸이 나온다)
  const line = 1.2;
  draw(14, 1.25, line);
  draw(15, 1.25, line);
  station(21, 22, [27, 28], 1.25 + line * 0.42);
  station(35, 36, [41, 42], 1.25 + line * 0.42);
  fx.pop(ids(43), 1.25 + line - 0.1, { scale: 0.7 });
  fx.rise(ids(58, 59), 1.25 + line + 0.05, { y: 16, duration: 0.45, stagger: 0.06 });

  // 편집기에서 클립 렌더 → 유튜브 게시
  const out = 1.25 + line + 0.25;
  draw(16, out, 0.8);
  station(60, 61, [68, 69], out + 0.2);
  station(64, 65, [70, 71], out + 0.75);
  ctx.stop();

  // 한 번 누르면 · 기술 기반 줄
  tl.from(ctx.node('298:72'), { y: 26, scaleX: 0.94, opacity: 0, duration: 0.55, ease: 'power3.out' }, '+=0');
  fx.fade(ids(73, 75, 77), '<0.2', { y: 10, stagger: 0.1 });
  tl.from(ids(74, 76).map((id) => ctx.node(id)), { scaleY: 0, transformOrigin: '50% 50%', duration: 0.4, ease: 'power2.out', stagger: 0.1 }, '<0.1');
};
