// 쇼츠 하나에 열 단계, 7시간이 걸립니다 — Figma의 단계 카드 안에 아이콘을 넣는다.
//
// Figma에서는 단계마다 흰 카드(stepNN-box) 안에 번호 · 이름 · 시간이 든다. 카드 모양(크기 · 테두리)은 그대로 두고,
// 카드 안을 위에서부터 번호 점(왼쪽 위) · 단계 아이콘(assets/steps/stepNN.png) · 이름 · 시간 순으로 다시 놓는다.
// 카드 하나에 든 요소는 묶음(stepNN-card) 하나로 싸서, 들어올 때와 다음 장에서 모일 때 카드가 통째로 움직이게 한다.
// 다음 장(열 단계가 세 단계로)은 이 카드들이 세 덩어리로 모이는 연계 연출이다(steps.js). 묶음 이름(stepNN-card)으로 이어진다.
//
//   들어올 때    머리글, 열 단계 카드가 왼쪽부터 한 장씩 떠오른다
//   한 번 누르면  합계와 인터뷰
//   또 누르면    맺음(이 과정이 방송마다 반복됩니다)
import { auto } from '../../js/auto.js';

const ICON = 96; // 카드 안 아이콘 한 변
const ICON_TOP = 24; // 카드 위끝에서 아이콘 위끝까지
const LABEL_TOP = 128; // 카드 위끝에서 이름 위끝까지(두 줄까지 들어간다)
const TIME_TOP = 196; // 카드 위끝에서 시간 위끝까지
const SIDE = 8; // 이름 · 시간 칸의 좌우 여백

const px = (v) => parseFloat(v) || 0;
const pad = (n) => String(n).padStart(2, '0');

// 단계 아이콘 하나
function stepIcon(n, left, top, size) {
  const img = document.createElement('img');
  img.className = 'i';
  img.alt = '';
  img.dataset.n = `step${pad(n)}-icon`;
  img.src = `assets/steps/step${pad(n)}.png`;
  img.draggable = false;
  Object.assign(img.style, { left: `${left}px`, top: `${top}px`, width: `${size}px`, height: `${size}px` });
  return img;
}

// 장 안의 단계 카드를 묶음으로 싼다. 묶음 안 요소의 자리는 카드 왼쪽 위 기준이 된다.
// Figma에서 카드가 빠지거나 이름이 바뀐 단계는 그대로 둔다. 만든 묶음을 단계 번호 순서로 돌려준다
export function cardify(root) {
  const named = (name) => root.querySelector(`[data-n="${name}"]`);
  const cards = [];
  for (let n = 1; n <= 10; n++) {
    const [box, dot, num, label, time] = ['box', 'dot', 'num', 'label', 'time'].map((k) => named(`step${pad(n)}-${k}`));
    if (!box || !dot || !num || !label || !time) continue;
    const x = px(box.style.left);
    const y = px(box.style.top);
    const w = px(box.style.width);
    const h = px(box.style.height);
    const card = document.createElement('div');
    card.className = 'g';
    card.dataset.n = `step${pad(n)}-card`;
    Object.assign(card.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
    box.before(card);
    // 번호 점과 번호는 Figma 자리(카드 왼쪽 위) 그대로, 카드 기준 자리로만 바꾼다
    for (const el of [box, dot, num, label, time]) {
      el.style.left = `${px(el.style.left) - x}px`;
      el.style.top = `${px(el.style.top) - y}px`;
    }
    for (const [el, top] of [
      [label, LABEL_TOP],
      [time, TIME_TOP],
    ]) {
      el.classList.add('tc');
      Object.assign(el.style, { left: `${SIDE}px`, width: `${w - SIDE * 2}px`, top: `${top}px` });
    }
    // 아이콘은 번호 점 밑에 깔린다(점이 아이콘 모서리에 살짝 걸친다).
    // Figma 카드에 아이콘(stepNN-icon)이 이미 있으면 그 그림을 쓰고, 없으면 assets/steps 그림으로 만든다
    let icon = named(`step${pad(n)}-icon`);
    if (icon) Object.assign(icon.style, { left: `${(w - ICON) / 2}px`, top: `${ICON_TOP}px`, width: `${ICON}px`, height: `${ICON}px` });
    else icon = stepIcon(n, (w - ICON) / 2, ICON_TOP, ICON);
    card.append(box, icon, dot, num, label, time);
    cards.push(card);
  }
  return cards;
}

export default (ctx) => {
  cardify(ctx.el);
  auto(ctx, {
    // 열 단계 → 합계와 인터뷰 → 맺음
    stepOf: (it) => (it.y < 560 ? 0 : it.y < 860 ? 1 : 2),
    // 카드는 왼쪽부터 한 장씩
    at: (it, time, base) => {
      const m = /^step(\d\d)-card$/.exec(it.name);
      return m ? base + (Number(m[1]) - 1) * 0.1 : time;
    },
  });
};
