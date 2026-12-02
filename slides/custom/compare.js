// 경쟁 서비스 4곳과 기능을 비교했습니다 — Figma 표에 「여러 SNS에 게시」 줄을 더하고 자동 연출을 돌린다.
//
//   부제(「각 서비스 공식 사이트와 문서 기준입니다.」)는 뺀다. 빈 자리만큼 카드를 50px 올리고,
//   본문 줄 높이를 127px → 112px로 줄여 다섯 줄이 같은 카드 안에 들어가게 한다.
//   새 줄 값은 시안판 13-1과 같다: OpusClip ○ · Eklipse ○ · StreamLadder ○ · ClipSpray ✕ · PokeClip △ (유튜브만)
//
// 연출은 전과 같다: 경쟁사 칸 → PokeClip 열(로고 · 이름 · 표시 · 아래 메모까지)
import { auto } from '../../js/auto.js';

const UP = 50; // 부제를 뺀 만큼 올린다
const HEAD = 396; // Figma 표 본문이 시작하는 자리
const ROW0 = 127; // Figma 본문 줄 높이
const ROW = 112; // 다섯 줄로 줄인 높이
const ROWS = 5;
const TOP = HEAD - UP; // 새 본문 시작
const COL = [547.3, 829, 1111, 1393, 1675]; // OpusClip · Eklipse · StreamLadder · ClipSpray · PokeClip 칸 가운데

const px = (v) => parseFloat(v) || 0;
const stepOf = (it) => (it.cx >= 1548 && it.y >= 270 && it.y < 950 ? 1 : 0);

// 본문 줄 안의 요소는 줄 가운데에서 떨어진 거리를 줄 높이 비율만큼 줄여 새 줄에 놓는다
const remapCy = (cy) => {
  if (cy < HEAD) return cy - UP;
  const r = Math.min(3, Math.floor((cy - HEAD) / ROW0));
  const off = cy - (HEAD + r * ROW0 + ROW0 / 2);
  return TOP + r * ROW + ROW / 2 + off * (ROW / ROW0);
};

export default (ctx) => {
  const root = ctx.el;
  const node = ctx.node;
  const sub = node('128:841');
  if (!sub || !node('128:842') || !node('227:7') || !node('227:8')) {
    auto(ctx, { perItem: true, stepOf }); // Figma가 바뀌어 못 찾으면 원래 표 그대로
    return;
  }
  sub.style.display = 'none';
  const tableH = 84 + ROWS * ROW; // 머리 줄 84px + 본문
  const special = {
    '128:842': (e) => { e.style.top = `${280 - UP}px`; e.style.height = `${TOP + ROWS * ROW + 88 - (280 - UP)}px`; }, // 바깥 카드
    '128:843': (e) => { e.style.top = `${312 - UP}px`; }, // 머리 줄 바탕
    '128:846': (e) => { e.style.top = `${312 - UP}px`; e.style.height = `${tableH}px`; }, // 표 테두리
    '128:868': (e) => { e.style.top = `${TOP + ROWS * ROW + 28.4}px`; }, // 출처
  };
  const keep = new Set(['128:838', '128:839', '128:840', '128:841', '128:869']);
  // 세로 칸선: 표 높이에 맞춰 늘린다
  const vline = (e) => {
    e.style.top = `${311.3 - UP}px`;
    e.style.height = `${tableH + 2}px`;
    const svg = e.querySelector('svg');
    svg.setAttribute('height', tableH + 2);
    svg.setAttribute('viewBox', `0 0 2 ${tableH + 2}`);
    svg.querySelector('path').setAttribute('d', `M0.75 0.75V${tableH + 0.75}`);
  };
  // 가로 줄선: 머리 줄 아래 + 본문 줄 사이
  const hlines = ['128:847', '128:848', '128:849', '227:2'];
  hlines.forEach((id, i) => { node(id).style.top = `${TOP - 0.7 + i * ROW}px`; });
  ['128:850', '128:851', '128:852', '128:853', '128:854'].forEach((id) => vline(node(id)));
  // PokeClip 열 바탕(묶음)과 그 안의 메모
  const col = node('128:844');
  col.style.top = `${TOP}px`;
  col.style.height = `${ROWS * ROW}px`;
  node('128:845').style.height = `${ROWS * ROW}px`;
  for (const e of col.children) {
    if (e.dataset.i === '128:845') continue;
    const h = px(e.style.height);
    const abs = HEAD + px(e.style.top);
    e.style.top = `${remapCy(abs + h / 2) - h / 2 - TOP}px`;
  }
  for (const e of [...root.children]) {
    const id = e.dataset.i;
    if (!id || keep.has(id) || hlines.includes(id) || id === '128:844' || /^128:85[0-4]$/.test(id)) continue;
    if (special[id]) { special[id](e); continue; }
    const h = px(e.style.height);
    const y = px(e.style.top);
    e.style.top = `${remapCy(y + h / 2) - h / 2}px`;
  }

  // ── 다섯째 줄: 여러 SNS에 게시 ──
  const cy = TOP + 4 * ROW + ROW / 2;
  const line = node('227:2').cloneNode(true);
  line.removeAttribute('data-i');
  line.style.top = `${TOP - 0.7 + 4 * ROW}px`;
  const label = node('227:8').cloneNode(true);
  label.removeAttribute('data-i');
  label.dataset.n = '여러 SNS에 게시';
  label.style.top = `${cy - 19}px`;
  label.querySelector('.ti').textContent = '여러 SNS에 게시';
  const circle = (x) => {
    const e = node('227:3').cloneNode(true);
    e.removeAttribute('data-i');
    e.style.left = `${x - 13.8}px`;
    e.style.top = `${cy - 13.8 - 10}px`;
    return e;
  };
  const note = (x, txt) => {
    const e = node('128:866').cloneNode(true);
    e.removeAttribute('data-i');
    e.style.left = `${x - 100}px`;
    e.style.width = '200px';
    e.style.top = `${cy + 10}px`;
    e.style.color = '#6b7280';
    e.querySelector('.ti').textContent = txt;
    return e;
  };
  // ClipSpray는 편집본을 내려받아 직접 올리는 방식이라 ✕(clipspray.ai/ko/docs/read-report, 2026-11-26 확인)
  const cross = ['128:882', '128:883'].map((id) => {
    const e = node(id).cloneNode(true);
    e.removeAttribute('data-i');
    e.style.top = `${cy - 13}px`;
    return e;
  });
  const tri = node('227:7').cloneNode(true);
  tri.removeAttribute('data-i');
  tri.style.left = `${COL[4] - 12.1}px`;
  tri.style.top = `${cy - 9.5 - 10}px`;
  const added = [line, label, circle(COL[0]), circle(COL[1]), circle(COL[2]), ...cross, tri, note(COL[4], '(유튜브만)')];
  // 표 테두리(128:846) 앞에 끼워 넣어 그리는 순서를 Figma 표와 같게 한다
  const pageno = node('128:869');
  for (const e of added) root.insertBefore(e, pageno);

  auto(ctx, { perItem: true, stepOf });
};
