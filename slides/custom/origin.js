// PokeClip을 시작한 계기 장(slides/O1.html, Figma에서 오지 않는 손으로 쓴 장)
//
//   들어올 때    머리말 · 제목이 글자 단위로 올라오고, ① 카드가 떠오르며 그림이 천천히 당겨진다.
//                달력 위 표가 D+1부터 D+7까지 하루씩 넘어가고, 다 세면 한 번 흔들린다
//   한 번 누르면  ▶ 화살표가 튀어나오고 ② 「왜 늦을까?」가 오른쪽에서 밀려 들어온다. 되감기 아이콘이 뒤로 한 바퀴 돈다
//   또 누르면    ▼ 화살표 → ③ 「방송 중에 바로 찾으면?」. 전구 아이콘이 반짝 켜진다
//   또 누르면    ▼ 화살표 → ④ 「얼마나 큰 문제일까?」, 이어서 아래 파란 띠가 올라온다
//   지금 이야기하는 카드만 파란 테두리로 두고, 앞 카드는 회색 테두리로 돌린다
import { make } from '../../js/fx.js';

const ON = '0 8px 24px #1a265914, inset 0 0 0 3px #3b82f6';
const OFF = '0 8px 24px #1a265914, inset 0 0 0 3px #e5e7eb';

export default (ctx) => {
  const { tl, gsap } = ctx;
  const fx = make(ctx);
  const n = (id) => ctx.node(`o1:${id}`);

  // ── 들어올 때: 제목 → ① 카드 → 일주일 세기 ──────────────
  fx.title(n('sub'), 0, { duration: 0.5 });
  fx.title(n('title'), 0.15);
  gsap.set(n('c1'), { boxShadow: ON });
  tl.from(n('c1'), { y: 50, opacity: 0, duration: 0.7, ease: 'power3.out' }, 0.45);
  tl.from(n('hero'), { scale: 1.12, duration: 1.6, ease: 'power2.out' }, 0.45);

  const dday = n('dday');
  tl.from(dday, { scale: 0.3, opacity: 0, duration: 0.45, ease: 'back.out(2.4)' }, 1.05);
  const day = { v: 1 };
  tl.to(
    day,
    {
      v: 7,
      duration: 1.3,
      ease: 'steps(6)',
      onUpdate: () => (dday.textContent = `D+${Math.round(day.v)}`),
    },
    1.25,
  );
  tl.call(() => (dday.textContent = 'D+1'), null, 1.05); // 뒤로 감았다 다시 볼 때도 1부터 센다
  tl.to(dday, { rotation: -8, duration: 0.08, yoyo: true, repeat: 5, ease: 'sine.inOut' }, '>');
  tl.set(dday, { rotation: 0 });
  ctx.stop();

  // ── 단계 하나씩: 화살표가 튀어나오고 카드가 밀려 들어온다 ──────────────
  const step = (arrow, card, from, prev) => {
    const at = tl.duration();
    tl.from(arrow, { scale: 0, opacity: 0, duration: 0.35, ease: 'back.out(2.5)' }, at);
    tl.from(card, { ...from, opacity: 0, duration: 0.6, ease: 'power3.out' }, at + 0.15);
    tl.fromTo(card, { boxShadow: OFF }, { boxShadow: ON, duration: 0.4 }, at + 0.35);
    tl.fromTo(prev, { boxShadow: ON }, { boxShadow: OFF, duration: 0.4 }, at + 0.35);
    return at + 0.15;
  };

  // ② 왜 늦을까? — 되감기 아이콘이 뒤로 한 바퀴
  let at = step(n('a1'), n('r2'), { x: 80 }, n('c1'));
  tl.from(n('i2'), { rotation: 360, scale: 0.5, duration: 0.8, ease: 'back.out(1.6)' }, at + 0.1);
  ctx.stop();

  // ③ 방송 중에 바로 찾으면? — 전구가 켜진다
  at = step(n('a2'), n('r3'), { y: 40 }, n('r2'));
  tl.from(n('i3'), { scale: 0.4, duration: 0.6, ease: 'back.out(2.2)' }, at + 0.1);
  tl.fromTo(
    n('i3'),
    { filter: 'brightness(1) drop-shadow(0 0 0 rgba(255, 214, 90, 0))' },
    { filter: 'brightness(1.18) drop-shadow(0 0 28px rgba(255, 214, 90, .95))', duration: 0.35, yoyo: true, repeat: 1, ease: 'sine.inOut' },
    at + 0.55,
  );
  ctx.stop();

  // ④ 얼마나 큰 문제일까? — 막대가 솟고, 아래 띠가 올라온다
  at = step(n('a3'), n('r4'), { y: 40 }, n('r3'));
  tl.from(n('i4'), { scaleY: 0.3, transformOrigin: '50% 85%', duration: 0.7, ease: 'back.out(1.8)' }, at + 0.1);
  tl.from(n('band'), { scaleX: 0, transformOrigin: '50% 50%', opacity: 0, duration: 0.6, ease: 'power3.out' }, at + 0.6);
  fx.title(n('bandText'), at + 0.85, { duration: 0.45, stagger: 0.012 });
};
