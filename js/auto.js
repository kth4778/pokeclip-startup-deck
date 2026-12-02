// 자동 연출. 장의 요소를 자리·크기·종류로 읽어 등장 순서와 움직임을 정한다.
//
//   머리글   위쪽의 소제목 · 제목 · 부제. 제목은 글자 단위로 올라온다.
//   덩어리   카드처럼 채움이 있는 큰 상자와 그 안에 놓인 요소들. 상자가 먼저 떠오르고 안이 뒤따른다.
//   막대     바닥(또는 왼쪽)이 같고 길이만 다른 상자들. 바닥(왼쪽)에서 자란다.
//   숫자     큰 숫자 글. 튀어나오며 0부터 오른다.
//
// 장별 옵션(slides/plan.js)
//   stepOf(item, root)  몇 번째 클릭에 나올지(0 = 장에 들어올 때). 기본은 전부 0
//   perItem             덩어리 안 요소마다 stepOf를 따로 묻는다(표 · 흐름도처럼 큰 판 하나에 다 들어 있을 때)
//   order               'cols' 왼쪽 단 → 오른쪽 단, 'x' 왼쪽에서 오른쪽. 기본은 읽는 순서(위 → 아래, 왼 → 오른)
//   keep(item)          움직이지 않고 처음부터 보이는 요소
//   at(item, time, base)  그 요소가 움직이기 시작하는 시각을 바꾼다. time 은 자동으로 잡힌 시각, base 는 그 단계가 시작하는 시각
//   lead                { 단계: (시각) => 초 } 그 단계의 자동 움직임 앞에 손으로 쓴 움직임을 끼운다. 돌려준 초만큼 자동 움직임이 늦게 시작한다.
//                       요소가 없는 단계 번호를 적으면 그 움직임만 있는 단계가 새로 생긴다
//   hold                들어올 때는 머리글만 보이고, 0번도 클릭으로 연다
//   header: false       머리글 처리를 하지 않는다
import { make, pickNumber } from './fx.js';

const PAGE = /^\s*\d+\s*\/\s*\d+\s*$/;
const px = (v) => parseFloat(v) || 0;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function describe(el, ox = 0, oy = 0) {
  const st = el.style;
  const cl = el.classList;
  const kind = cl.contains('t') ? 't' : cl.contains('b') ? 'b' : cl.contains('v') ? 'v' : cl.contains('i') ? 'i' : cl.contains('g') ? 'g' : '';
  const x = px(st.left) + ox;
  const y = px(st.top) + oy;
  const w = px(st.width);
  const h = px(st.height);
  const item = { el, kind, x, y, w, h, cx: x + w / 2, cy: y + h / 2, id: el.dataset.i || '', name: el.dataset.n || '', members: [] };
  if (kind === 't') {
    item.text = el.textContent;
    item.z = Math.max(px(st.fontSize), ...[...el.querySelectorAll('span')].map((s) => px(s.style.fontSize)));
  }
  if (kind === 'b' || kind === 'g') item.filled = !!st.background || !!st.boxShadow;
  return item;
}

// 장 바로 아래 요소를 모은다. 글만 든 묶음은 풀어서 글 하나하나를 따로 다룬다.
function collect(root) {
  const out = [];
  for (const el of root.children) {
    if (el.classList.contains('bg')) continue;
    const it = describe(el);
    if (!it.kind) continue;
    if (it.kind === 'g' && !it.filled) {
      const kids = [...el.children];
      if (kids.length && kids.every((k) => k.classList.contains('t'))) {
        for (const k of kids) out.push(describe(k, it.x, it.y));
        continue;
      }
    }
    out.push(it);
  }
  out.forEach((it, i) => {
    it.order = i;
  });
  return out;
}

const isStatic = (it) => (it.w >= 1900 && it.h >= 1000) || it.name === 'pageno' || (it.kind === 't' && PAGE.test(it.text));

function pickHeader(items) {
  const cands = items.filter((it) => it.kind === 't' && it.y < 275 && it.z >= 30);
  if (!cands.length) return null;
  const title = cands.reduce((a, b) => (b.z > a.z ? b : a));
  if (title.z < 56) return null;
  const kicker = cands.filter((c) => c !== title && c.y < title.y).sort((a, b) => b.y - a.y)[0];
  const subtitle = cands.filter((c) => c !== title && c.y >= title.y + title.h - 12).sort((a, b) => a.y - b.y)[0];
  return { title, kicker, subtitle };
}

function markBars(items) {
  const boxes = items.filter((it) => it.kind === 'b');
  const near = (a, b) => Math.abs(a - b) <= 1.5;
  const groupBy = (key) => {
    const map = new Map();
    for (const b of boxes) {
      const k = key(b);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(b);
    }
    return [...map.values()].filter((g) => g.length >= 2);
  };
  // 세로 막대: 바닥과 폭이 같고 높이가 다르다
  for (const g of groupBy((b) => `${Math.round(b.y + b.h)}/${Math.round(b.w)}`)) {
    const hs = g.map((b) => b.h);
    if (g[0].w <= 260 && Math.max(...hs) - Math.min(...hs) >= 8) for (const b of g) b.bar = 'y';
  }
  // 쌓인 막대: 막대 바로 위에 같은 자리 · 같은 폭으로 얹힌 상자
  for (let pass = 0; pass < 3; pass++) {
    for (const b of boxes) {
      if (b.bar) continue;
      const under = boxes.find((u) => u.bar === 'y' && near(u.x, b.x) && near(u.w, b.w) && near(b.y + b.h, u.y));
      if (under) {
        b.bar = 'y';
        b.stack = (under.stack || 0) + 1;
      }
    }
  }
  // 가로 막대: 왼쪽과 높이가 같고 폭이 다르다
  for (const g of groupBy((b) => `${Math.round(b.x)}/${Math.round(b.h)}`)) {
    const ws = g.map((b) => b.w);
    if (g[0].h <= 90 && g.every((b) => !b.bar) && Math.max(...ws) - Math.min(...ws) >= 20) for (const b of g) b.bar = 'x';
  }
}

// 채움이 있는 큰 상자를 덩어리로 삼고, 그 위에 그려진 요소를 가장 작은 덩어리에 넣는다
function buildUnits(items) {
  const containers = items.filter((it) => (it.kind === 'b' || it.kind === 'g') && it.filled && !it.bar && it.w >= 140 && it.h >= 48);
  for (const it of items) {
    let best = null;
    for (const c of containers) {
      if (c === it || c.order > it.order) continue;
      const inside = it.cx >= c.x && it.cx <= c.x + c.w && it.cy >= c.y && it.cy <= c.y + c.h;
      if (!inside || c.w * c.h <= it.w * it.h * 1.15) continue;
      if (!best || c.w * c.h < best.w * best.h) best = c;
    }
    it.parent = best;
  }
  const rootOf = (it) => {
    let r = it;
    while (r.parent) r = r.parent;
    return r;
  };
  const roots = items.filter((it) => !it.parent);
  for (const it of items) if (it.parent) rootOf(it).members.push(it);
  return roots;
}

// 읽는 순서: 세로로 겹치는 것끼리 한 줄로 보고 줄 안에서는 왼쪽부터
function reading(list) {
  const sorted = [...list].sort((a, b) => a.y - b.y || a.x - b.x);
  const rows = [];
  for (const it of sorted) {
    const row = rows[rows.length - 1];
    const overlap = row ? Math.min(row.bottom, it.y + it.h) - Math.max(row.top, it.y) : -1;
    if (row && overlap >= 0.5 * Math.min(it.h, row.bottom - row.top)) row.items.push(it);
    else rows.push({ top: it.y, bottom: it.y + it.h, items: [it] });
  }
  return rows.flatMap((r) => r.items.sort((a, b) => a.x - b.x));
}

function arrange(list, order) {
  if (order === 'x') return [...list].sort((a, b) => a.x - b.x || a.y - b.y);
  if (order === 'cols') return [...list].sort((a, b) => (a.cx < 960 ? 0 : 1) - (b.cx < 960 ? 0 : 1) || a.y - b.y || a.x - b.x);
  return reading(list);
}

// 올려 보일 만한 숫자인가: 10 이상이거나 소수 · 퍼센트
function metric(it) {
  const text = it.text.trim();
  if (it.z < 28 || text.length > 12 || /[~→]/.test(text)) return false;
  const n = pickNumber(text);
  if (!n) return false;
  return n.value >= 10 || n.decimals > 0 || text[n.index + n.raw.length] === '%';
}

export function auto(ctx, opt = {}) {
  const { tl } = ctx;
  const fx = make(ctx);
  const live = collect(ctx.el).filter((it) => !isStatic(it) && !(opt.keep && opt.keep(it)));

  // 머리글
  const head = opt.header === false ? null : pickHeader(live);
  let rest = live;
  if (head) {
    if (head.kicker) tl.from(head.kicker.el, { y: -14, opacity: 0, duration: 0.45, ease: 'power2.out' }, 0);
    fx.title(head.title.el, 0.08);
    if (head.subtitle) tl.from(head.subtitle.el, { y: 10, opacity: 0, duration: 0.5, ease: 'power1.out' }, 0.42);
    rest = live.filter((it) => it !== head.title && it !== head.kicker && it !== head.subtitle);
  }

  markBars(rest);
  const roots = arrange(buildUnits(rest), opt.order);
  const ask = (it, root) => Math.max(0, Math.round(opt.stepOf ? opt.stepOf(it, root) : 0));
  for (const r of roots) {
    r.step = ask(r, r);
    r.members = arrange(r.members, opt.order === 'cols' ? 'cols' : undefined);
    for (const m of r.members) m.step = opt.perItem ? ask(m, r) : r.step;
  }

  const wipe = (el, at, dir) =>
    tl.fromTo(
      el,
      { clipPath: dir === 'up' ? 'inset(100% 0% 0% 0%)' : 'inset(0% 100% 0% 0%)' },
      { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.9, ease: 'power2.inOut', clearProps: 'clipPath' },
      at,
    );
  let tossed = 0;

  function animate(it, at, isRoot) {
    const { el } = it;
    if (it.bar === 'y') return tl.from(el, { scaleY: 0, transformOrigin: '50% 100%', duration: 0.7, ease: 'power3.out' }, at + (it.stack || 0) * 0.35);
    if (it.bar === 'x') return tl.from(el, { scaleX: 0, transformOrigin: '0% 50%', duration: 0.7, ease: 'power3.out' }, at);

    if (it.kind === 't') {
      if (metric(it)) {
        tl.from(el, { scale: 0.6, opacity: 0, duration: 0.45, ease: 'back.out(2)' }, at);
        return fx.count(el, at, { duration: 0.9 });
      }
      if (it.z >= 44 && /\d/.test(it.text)) return tl.from(el, { scale: 0.6, opacity: 0, duration: 0.5, ease: 'back.out(2)' }, at);
      if (isRoot && it.z >= 44) return fx.title(el, at);
      return tl.from(el, { y: 12, opacity: 0, duration: 0.4, ease: 'power2.out' }, at);
    }

    if (it.kind === 'i') {
      if (it.w / it.h >= 4) return wipe(el, at, 'x');
      // 기울여 놓은 그림(기사 캡처)은 아래에서 던져지듯 올라온다
      if (/-rm?\d/.test(el.getAttribute('src') || '')) {
        tossed += 1;
        return tl.from(el, { y: 180, rotation: tossed % 2 ? -9 : 9, opacity: 0, duration: 0.75, ease: 'back.out(1.3)' }, at);
      }
      return tl.from(el, { scale: 0.82, opacity: 0, duration: 0.5, ease: 'back.out(1.6)' }, at);
    }

    if (it.kind === 'v' || it.kind === 'b') {
      if (it.h <= 6 && it.w >= 40) return tl.from(el, { scaleX: 0, transformOrigin: '0% 50%', duration: 0.6, ease: 'power2.out' }, at);
      if (it.w <= 6 && it.h >= 40) return tl.from(el, { scaleY: 0, transformOrigin: '50% 0%', duration: 0.6, ease: 'power2.out' }, at);
    }

    if (it.kind === 'v') {
      if (it.w >= 400) return wipe(el, at, 'x');
      if (it.h >= 300) return wipe(el, at, 'up');
      return tl.from(el, { scale: 0.6, opacity: 0, duration: 0.5, ease: 'back.out(1.6)' }, at);
    }

    // 상자 · 묶음
    if (it.w >= 1000 && it.h <= 220) return tl.from(el, { y: 26, scaleX: 0.94, opacity: 0, duration: 0.55, ease: 'power3.out' }, at);
    if (isRoot || it.w >= 140) return tl.from(el, { y: 34, opacity: 0, duration: 0.55, ease: 'power3.out' }, at);
    return tl.from(el, { scale: 0.5, opacity: 0, duration: 0.4, ease: 'back.out(2)' }, at);
  }

  const when = (it, time, base) => (opt.at ? opt.at(it, time, base) : time);

  function play(step, base) {
    const units = roots.filter((r) => r.step === step || r.members.some((m) => m.step === step));
    const gap = clamp(1.3 / units.length, 0.06, 0.22);
    units.forEach((r, k) => {
      const start = base + k * gap;
      const own = r.step === step;
      if (own) animate(r, when(r, start, base), true);
      const ms = r.members.filter((m) => m.step === step);
      // 큰 판 하나에 요소가 많이 들어 있으면(표 · 흐름도) 차례가 보이도록 간격을 넉넉히 준다
      const mgap = clamp((ms.length > 12 ? 1.1 : 0.45) / Math.max(ms.length, 1), 0.012, 0.08);
      ms.forEach((m, j) => animate(m, when(m, start + (own ? 0.14 : 0) + j * mgap, base), false));
    });
  }

  // 요소가 하나도 없어도 lead 가 있는 단계는 따로 선다(영상 재생처럼 손으로 쓴 움직임만 있는 단계)
  const steps = [...new Set([...roots.flatMap((r) => [r.step, ...r.members.map((m) => m.step)]), ...Object.keys(opt.lead || {}).map(Number)])].sort((a, b) => a - b);
  steps.forEach((step, k) => {
    const entrance = k === 0 && !opt.hold;
    if (!entrance) ctx.stop();
    const base = entrance ? (head ? 0.5 : 0) : tl.duration();
    const lead = opt.lead && opt.lead[step] ? opt.lead[step](base) || 0 : 0;
    play(step, base + lead);
  });
}
