// 장별 연출이 함께 쓰는 움직임 모음.
//
// 사용: 손으로 쓰는 연출(slides/custom/*.js)에서
//   import { make } from '../../js/fx.js';
//   export default (ctx) => { const fx = make(ctx); fx.title('128:158', 0.1); ctx.stop(); ... }
//
// 대상은 Figma 노드 id 문자열, 요소, 또는 그 배열이다. 둘째 인자는 타임라인에서의 자리(GSAP position)다.
const { SplitText } = window;

const NUMBER = /[\d,]*\d(?:\.\d+)?/g;

// 글에서 올려 보일 숫자 하나를 고른다. 퍼센트가 붙은 숫자가 있으면 그것, 없으면 첫 숫자.
export function pickNumber(text) {
  const all = [...text.matchAll(NUMBER)];
  if (!all.length) return null;
  const m = all.find((x) => text[x.index + x[0].length] === '%') || all[0];
  return {
    raw: m[0],
    index: m.index,
    value: parseFloat(m[0].replace(/,/g, '')),
    decimals: (m[0].split('.')[1] || '').length,
    grouped: m[0].includes(','),
  };
}

// 글 안의 줄바꿈 문자를 <br>로 바꾼다. 글자 단위로 쪼갤 때 줄바꿈이 사라지지 않게 한다.
function keepBreaks(box) {
  const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const n of nodes) {
    if (!n.data.includes('\n')) continue;
    const frag = document.createDocumentFragment();
    n.data.split('\n').forEach((part, i) => {
      if (i) frag.appendChild(document.createElement('br'));
      if (part) frag.appendChild(document.createTextNode(part));
    });
    n.replaceWith(frag);
  }
}

export function make(ctx) {
  const { tl } = ctx;
  const els = (x) =>
    (Array.isArray(x) ? x : [x]).map((e) => (typeof e === 'string' ? ctx.node(e) : e)).filter(Boolean);
  const inner = (el) => el.querySelector('.ti') || el;

  return {
    els,

    // 글자 단위로 아래에서 튀어 오르며 등장
    title(x, at, vars = {}) {
      for (const el of els(x)) {
        const box = inner(el);
        keepBreaks(box);
        // 공백 여러 칸도 그대로 둔다(글 사이에 그림을 끼워 넣으려고 비워 둔 자리가 있다: 지스타 장 제목)
        const split = new SplitText(box, { type: 'chars', reduceWhiteSpace: false });
        tl.from(split.chars, { yPercent: 70, opacity: 0, duration: 0.6, ease: 'back.out(1.7)', stagger: 0.018, ...vars }, at);
      }
    },

    fade(x, at, vars = {}) {
      tl.from(els(x), { opacity: 0, duration: 0.5, ease: 'power1.out', ...vars }, at);
    },

    // 아래에서 떠오르며 등장
    rise(x, at, vars = {}) {
      tl.from(els(x), { y: 40, opacity: 0, duration: 0.6, ease: 'power3.out', stagger: 0.08, ...vars }, at);
    },

    // 살짝 커졌다 자리 잡으며 등장
    pop(x, at, vars = {}) {
      tl.from(els(x), { scale: 0.6, opacity: 0, duration: 0.5, ease: 'back.out(2)', stagger: 0.06, ...vars }, at);
    },

    // 막대가 바닥에서 자란다
    grow(x, at, vars = {}) {
      tl.from(els(x), { scaleY: 0, transformOrigin: '50% 100%', duration: 0.8, ease: 'power3.out', stagger: 0.12, ...vars }, at);
    },

    // 막대가 왼쪽에서 자란다
    growX(x, at, vars = {}) {
      tl.from(els(x), { scaleX: 0, transformOrigin: '0% 50%', duration: 0.8, ease: 'power3.out', stagger: 0.1, ...vars }, at);
    },

    // 앞 장과 이어지는 연계 연출(Figma 스마트 애니메이트).
    //   앞 장과 레이어 이름(data-n)이 같은 요소는 앞 장의 자리 · 크기 · 색 · 투명도에서 이어서 변한다.
    //   이 장에만 있는 요소는 녹아 나타나고(가는 선은 왼쪽에서 그어지며), 앞 장에만 있던 요소는 녹아 사라진다.
    // 앞 장에만 있던 요소는 이 장에 「잔상」으로 복사해 두고 투명하게 만든다. 장 전환은 겹침 없이 바로 바뀐다(plan의 linked).
    //
    // 옵션
    //   duration            한 움직임의 길이(기본 0.6초)
    //   at(el, kind, prop)  그 움직임이 시작하는 시각(초). kind 는 'morph'(이어서 변함) · 'in'(나타남) · 'out'(사라짐),
    //                       prop 은 변하는 속성 이름. 속성마다 다른 시각을 주면 박자를 나눌 수 있다. 기본은 전부 0
    //   rise(el)            나타나는 요소가 아래에서 올라오는 거리(px). 기본 0
    link(opts = {}) {
      if (!ctx.prevAtEnd) return;
      const duration = opts.duration || 0.6;
      const at = opts.at || (() => 0);
      const rise = opts.rise || (() => 0);
      // Figma의 「Ease in and out」
      const ease = opts.ease || window.CustomEase.create('figma-in-out', '0.42,0,0.58,1');
      const parts = (root) => [...root.children].filter((e) => !e.classList.contains('bg') && e.dataset.n !== 'pageno');
      const opacityOf = (e) => (e.style.opacity === '' ? 1 : parseFloat(e.style.opacity));
      const own = parts(ctx.el);
      ctx.prevAtEnd((prevEl) => {
        const theirs = parts(prevEl);
        const byName = new Map();
        for (const a of theirs) if (a.dataset.n && !byName.has(a.dataset.n)) byName.set(a.dataset.n, a);
        const used = new Set();
        for (const e of own) {
          const a = e.dataset.n ? byName.get(e.dataset.n) : null;
          if (!a) {
            const thin = parseFloat(e.style.height) <= 6 && parseFloat(e.style.width) >= 40;
            const start = thin ? { scaleX: 0, transformOrigin: '0% 50%', opacity: 0 } : { opacity: 0, y: rise(e) };
            tl.from(e, { ...start, duration, ease: thin ? ease : 'power2.out' }, at(e, 'in', 'opacity'));
            continue;
          }
          used.add(a);
          const from = {};
          for (const p of ['left', 'top', 'width', 'height', 'backgroundColor', 'boxShadow', 'color', 'borderRadius'])
            if (a.style[p] && a.style[p] !== e.style[p]) from[p] = a.style[p];
          if (opacityOf(a) !== opacityOf(e)) from.opacity = opacityOf(a);
          // 시작 시각이 같은 속성끼리 묶어 한 번에 움직인다
          const groups = new Map();
          for (const [p, v] of Object.entries(from)) {
            const t = at(e, 'morph', p);
            if (!groups.has(t)) groups.set(t, {});
            groups.get(t)[p] = v;
          }
          for (const [t, props] of groups) tl.from(e, { ...props, duration, ease }, t);
        }
        const first = own[0] || null;
        for (const a of theirs) {
          if (used.has(a)) continue;
          const ghost = a.cloneNode(true);
          ghost.classList.add('ghost');
          ghost.removeAttribute('data-i');
          ghost.removeAttribute('data-n');
          ghost.setAttribute('aria-hidden', 'true');
          ctx.el.insertBefore(ghost, first);
          tl.to(ghost, { opacity: 0, duration, ease }, at(ghost, 'out', 'opacity'));
        }
      });
    },

    // 글 안의 숫자를 0부터 올린다. 끝나면 원래 글로 정확히 돌아간다.
    // 숫자가 든 글자 조각 하나만 바꾸므로 색 · 크기가 섞인 글도 모양이 그대로다.
    // 값은 속성 설정으로 받아서, 재생하지 않고 끝 상태로 건너뛸 때도 글이 맞게 바뀐다.
    count(x, at, vars = {}) {
      const { from = 0, duration = 1, ease = 'power2.out', stagger = 0.12 } = vars;
      let placed = 0;
      for (const el of els(x)) {
        const walker = document.createTreeWalker(inner(el), NodeFilter.SHOW_TEXT);
        let node = null;
        let pick = null;
        while (!pick && walker.nextNode()) {
          node = walker.currentNode;
          pick = pickNumber(node.data);
        }
        // 글 전체에서 고른 숫자와 같은 조각이어야 한다(조각이 나뉜 글에서 엉뚱한 숫자를 올리지 않게)
        const whole = pickNumber(inner(el).textContent);
        if (!pick || !whole || pick.raw !== whole.raw) continue;
        const original = node.data;
        const pre = original.slice(0, pick.index);
        const post = original.slice(pick.index + pick.raw.length);
        const state = { n: from };
        const proxy = {
          get v() {
            return state.n;
          },
          set v(value) {
            state.n = value;
            if (value >= pick.value) {
              node.data = original;
              return;
            }
            const shown = pick.grouped
              ? value.toLocaleString('en-US', { minimumFractionDigits: pick.decimals, maximumFractionDigits: pick.decimals })
              : value.toFixed(pick.decimals);
            node.data = pre + shown + post;
          },
        };
        tl.fromTo(proxy, { v: from }, { v: pick.value, duration, ease }, placed === 0 ? at : `<${stagger}`);
        placed += 1;
      }
    },
  };
}
