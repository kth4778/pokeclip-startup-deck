// 열 단계가 세 단계로 줄어듭니다 — 앞 장(열 단계, 7시간)과 이어지는 연계 연출.
//
// 앞 장의 단계 카드(아이콘 · 번호 · 이름 · 시간이 든 카드, tensteps.js)가 통째로 날아가 세 덩어리로 모인다.
// 2~4번은 점프카드로, 5~9번은 편집기로, 10번은 업로드로 모이고, 1번(방송 종료)은 제자리에서 작아지며 사라진다.
// 덩어리는 아래 세 단계 카드의 가운데 위에 0.9배 카드가 조금씩만 겹쳐 부채꼴로 선다.
// 이 장의 카드는 앞 장 카드를 그대로 복사해 같은 자리에 두고(이름 stepNN-card가 같아 fx.link가 잔상을 만들지 않는다),
// 모이는 자리는 이동 · 크기 · 기울기(transform)로만 준다. Figma의 이 장에 있는 회색 카드 줄(stepNN-* · step-line)은 쓰지 않는다.
//
// 아래쪽은 덱 모양으로 다시 그린다(Figma의 진한 파란 상자 셋 · 남색 띠 대신).
//   세 단계 카드  Figma 파란 상자 자리 그대로 흰 카드. 왼쪽 아이콘(assets/steps/stage0N.png), 「N단계」 · 제목 · 설명, 오른쪽 위 큰 파란 시간.
//                 제목 · 설명 · 시간 글은 Figma 상자 안 글을 읽어 쓴다(Figma에서 고치면 따라온다)
//   결론 띠       양 끝이 둥근 파란 띠 한 줄 「7시간 → 3분 | 찾는 시간이 사라지고, 편집만 남습니다」
// Figma에서 파란 상자 셋을 못 찾으면 아래쪽은 Figma 그대로 둔다.
//
//   첫 박자(앞 장에서 넘길 때)  카드가 왼쪽부터 차례로 세 덩어리로 모인다. 앞 장의 제목과 아래 내용은 그대로 있다.
//   둘째 박자(한 번 더 누르면)  앞 장의 제목 · 요약 · 인터뷰 · 맺음이 녹아 사라지고, 새 제목, 화살표, 세 단계 카드,
//            결론 띠가 차례로 나온다.
import { make } from '../../js/fx.js';
import { cardify } from './tensteps.js';

const DURATION = 0.6;
const STAGGER = 0.05; // 카드가 왼쪽부터 한 장씩 떠나는 간격
const FIRST = 0;
const SECOND = FIRST + 9 * STAGGER + DURATION + 0.05;
const NEW_IN = SECOND + 0.35;

// 어느 단계가 어느 세 단계 카드로 모이는가(왼쪽부터)
const GROUPS = [
  [2, 3, 4],
  [5, 6, 7, 8, 9],
  [10],
];
// 카드는 앞 장 크기(167×250)의 0.9배로만 줄어 날아가 모이고, 조금만 겹쳐 안의 글 · 시간이 보이게 한다.
// 그 높이가 들어가도록 모인 자리를 부제목 바로 아래로 올리고, 화살표 · 세 단계 카드 · 결론 띠는 LOWER 만큼 내린다
const SCALE = 0.9; // 모인 카드 크기(앞 장 카드 대비)
const SPREAD = 132; // 모인 카드끼리의 가로 간격(0.9배 카드 폭 150 가운데 18px만 겹친다)
const CENTER_Y = 358; // 모인 카드의 가운데 높이(부제목 아래 ~ 화살표 위)
const LOWER = 24; // Figma 자리보다 아래로 내리는 만큼(화살표부터 결론 띠까지)
const FALLBACK = [434, 1223, 1749]; // 세 단계 카드 가운데(Figma에서 상자를 못 찾을 때)

const BLUE = '#3b82f6';
const NAVY = '#13193a';
const GREY = '#4b5563';
const ARROWS_END = 520; // Figma 화살표 아래끝. 이보다 아래가 다시 그리는 자리다
const BAND = { top: 826 + LOWER, height: 150 }; // 결론 띠

const px = (v) => parseFloat(v) || 0;
const stepNo = (el) => Number(el.dataset.n.slice(4, 6));

// 절대 자리에 놓는 글 하나(Figma에서 읽은 글이라 글자 그대로 넣는다)
function part(parent, style, text = '') {
  const d = document.createElement('div');
  d.style.cssText = `position:absolute;white-space:pre;${style}`;
  d.textContent = text;
  parent.append(d);
  return d;
}

// 아래쪽(세 단계 카드 · 결론 띠)을 다시 그린다. blocks 는 Figma 파란 상자 셋(왼쪽부터)
function redraw(root, blocks) {
  const box = (e) => ({ x: px(e.style.left), y: px(e.style.top), w: px(e.style.width), h: px(e.style.height) });
  const texts = [...root.children].filter((e) => e.classList.contains('t'));
  // 상자 안 글을 위에서부터: 제목 · 설명 · 시간
  const read = (b) =>
    texts
      .filter((t) => {
        const r = box(t);
        return r.x >= b.x && r.x < b.x + b.w && r.y >= b.y && r.y < b.y + b.h;
      })
      .sort((a, c) => px(a.style.top) - px(c.style.top))
      .map((t) => t.textContent.trim());
  const cards = blocks.map((el, i) => {
    const b = box(el);
    const [title = '', desc = '', time = ''] = read(b);
    return { ...b, n: i + 1, title, desc, time };
  });
  // Figma의 파란 상자 · 그 안 글 · 남색 띠를 걷어 낸다(쪽 번호는 남긴다)
  for (const e of [...root.children]) {
    if (e.classList.contains('bg') || e.dataset.n === 'pageno') continue;
    if (px(e.style.top) >= ARROWS_END) e.remove();
  }

  for (const c of cards) {
    const card = document.createElement('div');
    card.className = 'g';
    card.dataset.n = `stage0${c.n}-card`;
    card.style.cssText = `left:${c.x}px;top:${c.y + LOWER}px;width:${c.w}px;height:${c.h}px;background:#fff;border-radius:24px;box-shadow:0 10px 28px rgba(40,60,140,.08)`;
    const icon = document.createElement('img');
    icon.className = 'i';
    icon.alt = '';
    icon.draggable = false;
    icon.src = `assets/steps/stage0${c.n}.png`;
    const narrow = c.w < 300;
    if (narrow) {
      // 좁은 카드(업로드): 위에서부터 아이콘 · 단계 · 제목 · 설명, 시간은 아래
      icon.style.cssText = 'left:14px;top:12px;width:56px;height:56px';
      card.append(icon);
      part(card, `left:14px;top:74px;font-size:16px;font-weight:800;color:${BLUE}`, `${c.n}단계`);
      part(card, `left:14px;top:96px;font-size:24px;font-weight:900;color:${NAVY}`, c.title);
      part(card, `left:14px;top:130px;font-size:16px;font-weight:500;line-height:1.4;color:${GREY}`, c.desc);
      part(card, `left:14px;bottom:12px;font-size:26px;font-weight:900;color:${BLUE};letter-spacing:-.02em`, c.time);
    } else {
      // 넓은 카드: 왼쪽 큰 아이콘, 오른쪽에 단계 · 제목 · 설명, 오른쪽 위 큰 시간
      icon.style.cssText = 'left:24px;top:24px;width:104px;height:104px';
      card.append(icon);
      part(card, `left:148px;top:28px;font-size:22px;font-weight:800;color:${BLUE}`, `${c.n}단계`);
      part(card, `left:148px;top:56px;font-size:36px;font-weight:900;color:${NAVY}`, c.title);
      part(card, `left:148px;top:112px;font-size:23px;font-weight:500;line-height:1.5;color:${GREY}`, c.desc);
      part(card, `right:30px;top:20px;font-size:76px;font-weight:900;line-height:1.05;color:${BLUE};letter-spacing:-.04em`, c.time);
    }
    root.append(card);
  }

  // 결론 띠: 세 단계 카드 줄과 같은 너비
  const left = cards[0].x;
  const right = cards[cards.length - 1].x + cards[cards.length - 1].w;
  const band = document.createElement('div');
  band.className = 'g';
  band.dataset.n = 'stage-band';
  band.style.cssText = `left:${left}px;top:${BAND.top}px;width:${right - left}px;height:${BAND.height}px;border-radius:${BAND.height / 2}px;background:${BLUE};box-shadow:0 14px 34px rgba(59,130,246,.28);display:flex;align-items:center;justify-content:center;gap:44px;white-space:nowrap`;
  band.innerHTML =
    '<div style="display:flex;align-items:center;gap:22px">' +
    '<span style="font-size:42px;font-weight:700;color:rgba(255,255,255,.62);text-decoration:line-through;text-decoration-thickness:3px;letter-spacing:-.02em">7시간</span>' +
    '<span style="font-size:44px;font-weight:800;color:#fff">→</span>' +
    '<span style="font-size:96px;font-weight:900;line-height:1;color:#fff;letter-spacing:-.04em">3분</span>' +
    '</div>' +
    '<div style="width:2px;height:80px;background:rgba(255,255,255,.4)"></div>' +
    '<div style="font-size:46px;font-weight:900;color:#fff">찾는 시간이 사라지고, <span style="color:#dbe7ff">편집만 남습니다</span></div>';
  root.append(band);
  return cards.map((c) => c.x + c.w / 2);
}

export default (ctx) => {
  const { tl, gsap } = ctx;
  const top = (el) => px(el.style.top);
  const left = (el) => px(el.style.left);

  // 앞 장의 카드를 끝 모습 그대로 복사한다. 앞 장이 없으면(맨 앞에서 열었을 때) 이 장의 Figma 카드로 만든다
  let cards = [];
  ctx.prevAtEnd((prevEl) => {
    cards = [...prevEl.querySelectorAll('[data-n^="step"][data-n$="-card"]')].map((c) => {
      const copy = c.cloneNode(true);
      copy.style.transform = '';
      copy.style.opacity = '';
      return copy;
    });
  });
  if (!cards.length) cards = cardify(ctx.el).map((c) => c.remove() || c);
  for (const e of [...ctx.el.querySelectorAll('[data-n]')]) if (/^step(\d\d-|-line$)/.test(e.dataset.n)) e.remove();

  // Figma 파란 상자 셋(점프카드 · 편집기 · 업로드). 찾으면 아래쪽을 다시 그리고, 그 가운데에 덩어리를 모은다
  const blocks = [...ctx.el.children]
    .filter((e) => e.classList.contains('b') && /59,\s*130,\s*246|#3b82f6/i.test(e.style.background) && px(e.style.height) >= 150)
    .sort((a, b) => left(a) - left(b));
  const centers = blocks.length === 3 ? redraw(ctx.el, blocks) : FALLBACK;
  // Figma 화살표(세 단계 카드 위)도 다시 그린 아래쪽과 함께 내린다. 날아올 카드는 아직 무대에 없다
  if (blocks.length === 3)
    for (const e of [...ctx.el.children]) {
      const t = px(e.style.top);
      if (!e.classList.contains('bg') && t >= 440 && t < ARROWS_END) e.style.top = `${t + LOWER}px`;
    }

  const first = [...ctx.el.children].find((e) => !e.classList.contains('bg'));
  const byNo = new Map(cards.map((c) => [stepNo(c), c]));
  for (const c of cards) ctx.el.insertBefore(c, first);

  // 모일 자리: 카드 가운데를 덩어리 자리로 옮기고, 0.9배로 줄이고, 바깥쪽 카드일수록 조금 기울인다
  const moving = [];
  GROUPS.forEach((group, k) => {
    group.forEach((n, j) => {
      const card = byNo.get(n);
      if (!card) return;
      const off = (j - (group.length - 1) / 2) * SPREAD;
      const cx = left(card) + px(card.style.width) / 2;
      const cy = top(card) + px(card.style.height) / 2;
      gsap.set(card, { x: centers[k] + off - cx, y: CENTER_Y + Math.abs(off) * 0.05 - cy, scale: SCALE, rotation: off / 40 });
      moving.push(card);
    });
  });

  // 첫 박자가 끝나는 자리에서 멈춘다
  ctx.stop(SECOND);
  make(ctx).link({
    duration: DURATION,
    ease: 'power3.inOut',
    at: (el, kind) => {
      if (kind === 'out') return SECOND; // 앞 장의 제목 · 아래 내용
      if (top(el) < 280) return NEW_IN; // 새 제목
      if (top(el) < 525 + LOWER) return NEW_IN + 0.1; // 화살표
      if (top(el) < 780 + LOWER) return NEW_IN + 0.2 + (left(el) < 780 ? 0 : left(el) < 1660 ? 0.08 : 0.16); // 세 단계 카드
      return NEW_IN + 0.5; // 결론 띠
    },
    rise: (el) => (top(el) < 280 ? 0 : top(el) < 525 + LOWER ? -14 : 22),
  });
  // 카드가 앞 장 자리에서 왼쪽부터 한 장씩 덩어리로 날아간다
  for (const card of moving)
    tl.from(card, { x: 0, y: 0, scale: 1, rotation: 0, duration: DURATION, ease: 'power3.inOut' }, FIRST + (stepNo(card) - 1) * STAGGER);
  // 1번(방송 종료)은 제자리에서 작아지며 사라진다
  const gone = byNo.get(1);
  if (gone) tl.to(gone, { scale: 0.6, opacity: 0, duration: DURATION, ease: 'power3.inOut' }, FIRST);
};
