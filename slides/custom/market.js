// 스트리밍 시장은 커지고 있습니다
// 등장: 제목과 빈 차트 두 개 → 1단계: 왼쪽 막대가 자라며 숫자가 오른다 → 2단계: 오른쪽 막대
import { make } from '../../js/fx.js';

export default (ctx) => {
  const fx = make(ctx);
  const ids = (...list) => list.map((n) => `128:${n}`);
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

  // 등장
  fx.fade(ids(157), 0, { y: -14 });
  fx.title(ids(158), 0.1);
  fx.rise(ids(160, 161), 0.55, { stagger: 0.12 });
  fx.fade(ids(...range(162, 173), 176, 179, 182), 0.9, { stagger: 0.015 });
  fx.fade(ids(...range(185, 196), 200, 206, 212, 213, 214, 215, 216), 0.95, { stagger: 0.015 });
  fx.fade(ids(219), 1.2);
  ctx.stop();

  // 1단계 · 글로벌 시장 규모
  fx.grow(ids(174, 177, 180), '+=0');
  fx.pop(ids(175, 178, 181), '<0.3', { stagger: 0.12 });
  fx.count(ids(175, 178, 181), '<', { duration: 0.9 });
  fx.pop(ids(183), '>-0.3', { scale: 0.9 });
  fx.fade(ids(184), '<0.15');
  ctx.stop();

  // 2단계 · 국내 이용자: 아래(SOOP) 막대가 먼저 자라고 위(치지직) 막대가 얹힌다
  fx.grow(ids(197, 201, 207), '+=0');
  fx.grow(ids(203, 209), '<0.45', { duration: 0.6 });
  fx.fade(ids(198, 202, 204, 208, 210), '<0.2', { stagger: 0.05 });
  fx.pop(ids(199, 205, 211), '<0.1', { stagger: 0.12 });
  fx.count(ids(199, 205, 211), '<', { duration: 0.9 });
  fx.pop(ids(217), '>-0.3', { scale: 0.9 });
  fx.fade(ids(218), '<0.15');
};
