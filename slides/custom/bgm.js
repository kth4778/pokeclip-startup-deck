// 배경음악만 빼고 올립니다 — 시안판 9-1 「스위치에 조명」
//
//   들어올 때    왼쪽 「지금까지」(섞인 소리 한 줄 · 저작권 경고)와 화살표, 오른쪽 PokeClip 여섯 갈래(스위치 모두 켜짐)
//   한 번 누르면  나머지 줄은 어두워지고 배경음악 줄만 빨간 테두리로 떠오른다.
//                왼쪽 「저작권」 경고가 빨간(켜진) 채로 그 줄 옆으로 온다
//   또 누르면    스위치가 꺼지는 순간 경고도 함께 회색(비활성)으로 바뀌고, 파형이 납작해진 뒤 「꺼짐」 도장,
//                줄이 제자리로 돌아오고 맺음 띠가 올라온다
//
// 소리 막대는 실제 음성처럼 촘촘하게 놓고 천천히 오르내린다(CSS). 막대마다 따로 돌리면 막대 744개가 저마다
// 합성 레이어가 되어(771장) 「저작권」이 움직이는 동안 프레임이 떨어졌다. 그래서 한 줄의 막대를 세 묶음으로
// 번갈아 나눠 묶음째로만 움직인다(레이어 21장). Figma 장에서는 배경 · 머리말 · 제목 · 쪽 번호만 쓰고,
// 나머지는 이 파일이 그린다.
const RED = '#fc6060';
const TR = [['마이크', '#3b82f6'], ['게임 소리', '#22c55e'], ['배경음악', RED], ['통화', '#8b5cf6'], ['효과음', '#f59e0b'], ['예비', '#06b6d4']];
const MIX = TR.map((t) => t[1]);
const KEEP = ['128:659', '128:660', '128:661', '128:662', '128:706']; // 바탕 · 배경 그림 · 머리말 · 제목 · 쪽 번호

const rnd = (seed) => {
  let s = seed * 9301 + 49297;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};

const CSS = `
@keyframes bgm91 { 0% { transform: scaleY(.74) } 50% { transform: scaleY(1) } 100% { transform: scaleY(.84) } }
.bgm91 { position: absolute; }
.bgm91.txt { white-space: pre-line; line-height: 1.25; letter-spacing: -.02em; }
.bgm91 .w { position: relative; width: 100%; height: 100%; transform-origin: 50% 50%; }
.bgm91 .w b { position: absolute; inset: 0; transform-origin: 50% 50%; animation: bgm91 var(--d) ease-in-out infinite alternate; animation-delay: var(--l); }
.bgm91 .w i { position: absolute; border-radius: 99px; }
@media (prefers-reduced-motion: reduce) { .bgm91 .w b { animation: none; } }
`;

export default (ctx) => {
  const { tl, el: root } = ctx;
  // Figma 요소는 배경 · 머리말 · 제목 · 쪽 번호만 남긴다
  for (const e of [...root.children]) {
    if (e.classList.contains('bg')) continue;
    if (!KEEP.includes(e.dataset.i)) e.style.display = 'none';
  }
  const add = (html) => {
    const t = document.createElement('template');
    t.innerHTML = html.trim();
    const e = t.content.firstElementChild;
    root.appendChild(e);
    return e;
  };
  add(`<style>${CSS}</style>`);
  const box = (x, y, w, h, st = '') =>
    add(`<div class="bgm91" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:#fff;border-radius:30px;box-shadow:0 16px 36px rgba(30,45,90,.10);${st}"></div>`);
  const text = (x, y, w, s, o = {}) =>
    add(`<div class="bgm91 txt" style="left:${x}px;top:${y}px;width:${w}px;font-size:${o.size || 40}px;font-weight:${o.weight || 700};color:${o.color || '#13193a'};text-align:${o.align || 'left'}">${s}</div>`);
  // 촘촘한 소리 막대. 막대는 가만히 두고, 세 묶음(<b>)이 저마다 다른 빠르기로 오르내린다.
  // 바깥 상자(.amp)는 타임라인이 줄였다 폈다 한다
  const wave = (x, y, w, h, color, seed) => {
    const r = rnd(seed);
    const n = Math.round(w / 5);
    const bw = (w - 2 * (n - 1)) / n;
    const groups = ['', '', ''];
    for (let i = 0; i < n; i++) {
      const env = 0.22 + 0.78 * Math.abs(Math.sin(i * 0.19 + seed) * Math.sin(i * 0.051 + 1.3 + seed * 0.4));
      const a = Math.max(0.1, env * (0.4 + 0.6 * r())) * 100;
      const c = Array.isArray(color) ? color[Math.floor(r() * color.length)] : color;
      groups[i % 3] += `<i style="left:${(i * (bw + 2)).toFixed(1)}px;width:${bw.toFixed(1)}px;top:${(50 - a / 2).toFixed(1)}%;height:${a.toFixed(1)}%;background:${c}"></i>`;
    }
    const s = groups.map((g, k) => `<b style="--d:${(1.1 + k * 0.3 + r() * 0.3).toFixed(2)}s;--l:-${(r() * 1.5).toFixed(2)}s">${g}</b>`).join('');
    const e = add(`<div class="bgm91" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"><div class="w">${s}</div></div>`);
    e.amp = e.firstElementChild;
    return e;
  };
  const toggle = (x, y) => {
    const e = add(`<div class="bgm91" style="left:${x}px;top:${y}px;width:96px;height:52px;border-radius:52px;background:${RED}"><div style="position:absolute;top:6px;left:50px;width:40px;height:40px;border-radius:50%;background:#fff;box-shadow:0 2px 6px rgba(0,0,0,.25)"></div></div>`);
    e.knob = e.firstElementChild;
    return e;
  };

  // ── 들어올 때 ──
  const L = [
    box(100, 270, 560, 590),
    text(100, 305, 560, '지금까지', { size: 44, weight: 900, align: 'center' }),
    wave(140, 400, 480, 210, MIX, 5),
    text(100, 650, 560, '마이크 · 게임 · 음악이\n한 줄에 섞임', { size: 32, weight: 700, color: '#5d6578', align: 'center' }),
  ];
  const warn = add(`<div class="bgm91" style="left:280px;top:762px;display:flex;align-items:center;gap:12px;background:${RED};color:#fff;border-radius:999px;padding:12px 24px 12px 14px;font-size:34px;font-weight:800;box-shadow:0 10px 24px rgba(30,45,90,.12);white-space:nowrap"><span class="ic" style="font-size:34px">⚠️</span><span>저작권</span></div>`);
  L.push(warn);
  tl.from(L, { y: 30, opacity: 0, duration: 0.5, stagger: 0.06 }, 0.2);
  // 가운데 화살표: 둥근 끝 막대(16px) + 모서리만 둥근 큼직한 삼각 머리(시안 A).
  // 예전엔 22px 막대에 막대 폭과 비슷한 머리라 끝이 뭉툭한 덩어리처럼 보였다
  const arrow = add(`<svg class="bgm91" style="left:0;top:0;width:1920px;height:1080px;overflow:visible;pointer-events:none" viewBox="0 0 1920 1080"><path d="M688 565 L818 565" stroke="${RED}" stroke-width="16" fill="none" stroke-linecap="round" stroke-dasharray="130"/><path d="M856 565 L814 538 L814 592 Z" fill="${RED}" stroke="${RED}" stroke-width="8" stroke-linejoin="round"/></svg>`);
  const [shaft, head] = arrow.querySelectorAll('path');
  tl.fromTo(shaft, { strokeDashoffset: 130 }, { strokeDashoffset: 0, duration: 0.4, ease: 'power2.inOut' }, 0.8);
  tl.from(head, { opacity: 0, x: -10, duration: 0.2, ease: 'power2.out' }, 1.1);
  // 오른쪽: PokeClip 여섯 갈래
  const card = box(880, 270, 940, 590);
  tl.from(card, { opacity: 0, x: 30, duration: 0.5 }, 0.9);
  const brand = text(880, 290, 940, 'PokeClip', { size: 44, weight: 800, color: RED, align: 'center' });
  tl.from(brand, { opacity: 0, y: 10, duration: 0.35 }, 1.0);
  const lines = [1, 2, 3, 4, 5].map((i) => add(`<div class="bgm91" style="left:910px;top:${352 + i * 84}px;width:880px;height:2px;background:#e5e7eb"></div>`));
  // 배경음악 줄 조명: 줄 사이 회색 선보다 뒤에 그려(선이 빨간 테두리 윗변을 가로지르지 않게) 그 줄의 위아래 선을 덮는다.
  // 테두리까지 포함해 줄 가운데(562)에 맞춘다
  const spot = box(892, 516, 926, 92, `box-sizing:border-box;background:#fff0f0;border-radius:20px;box-shadow:none;border:5px solid ${RED};opacity:0`);
  tl.from(lines, { opacity: 0, duration: 0.3 }, 1.2);
  const rows = TR.map(([name, c], i) => {
    const y = 352 + i * 84;
    const lab = text(918, y + 20, 190, name, { size: 34, weight: 800, color: c });
    const wv = wave(1110, y + 10, 540, 64, c, i + 2);
    const tg = toggle(1690, y + 16);
    return { wv, tg, els: [lab, wv, tg] };
  });
  tl.from(rows.flatMap((r) => r.els), { opacity: 0, x: 24, duration: 0.4, stagger: 0.03 }, 1.1);
  ctx.stop();

  // ── 한 번 누르면: 배경음악 줄에 조명, 저작권 경고가 빨간 채로 그 옆에 온다 ──
  const others = [...rows.filter((_, i) => i !== 2).flatMap((r) => r.els), ...lines];
  const b = rows[2];
  tl.to(others, { opacity: 0.22, duration: 0.35 });
  tl.to(spot, { opacity: 1, scale: 1.02, duration: 0.35 }, '<');
  tl.to(b.els, { scale: 1.02, duration: 0.35 }, '<');
  tl.set(warn, { zIndex: 30 }, '<');
  // 1,200px 가까이 가로지르므로 가운데서 너무 빨라지지 않는 곡선으로(0.7초 power3 은 순간이동처럼, 1.1초는 느리게 보였다)
  tl.to(warn, { x: 1460 - 280, y: 522 - 762, duration: 0.8, ease: 'sine.inOut' }, '<0.1');
  tl.to(warn, { scale: 1.06, duration: 0.2, yoyo: true, repeat: 1 });
  ctx.stop();

  // ── 또 누르면: 스위치가 꺼지는 순간 경고도 회색으로 ──
  tl.to(b.tg.knob, { x: -44, duration: 0.3, ease: 'power3.inOut' });
  tl.to(b.tg, { backgroundColor: '#c3c7d3', duration: 0.3 }, '<');
  tl.to(warn, { backgroundColor: '#c9cdd8', color: '#7a8196', boxShadow: 'none', duration: 0.3 }, '<');
  tl.to(warn.querySelector('.ic'), { filter: 'grayscale(1)', opacity: 0.6, duration: 0.3 }, '<');
  tl.to(b.wv.amp, { scaleY: 0.05, duration: 0.45, ease: 'power4.in' }, '<');
  tl.to(b.wv, { filter: 'grayscale(1)', opacity: 0.55, duration: 0.3 }, '>-0.1');
  const off = add(`<div class="bgm91" style="left:1240px;top:514px;font-size:56px;font-weight:900;color:${RED};background:#fff;border:8px solid ${RED};border-radius:14px;padding:4px 26px;line-height:1.25;transform:rotate(-6deg)">꺼짐</div>`);
  tl.from(off, { scale: 2.6, opacity: 0, duration: 0.4, ease: 'back.out(1.6)' }, '>-0.05');
  // 「꺼짐」이 찍히면 곧바로 줄이 제자리로 돌아오고, 맺음 띠도 거의 함께 올라온다
  tl.to(others, { opacity: 1, duration: 0.4 }, '+=0.15');
  tl.to(spot, { scale: 1, duration: 0.35 }, '<');
  tl.to(b.els, { scale: 1, duration: 0.35 }, '<');
  const band = add(`<div class="bgm91" style="left:100px;top:900px;width:1720px;height:120px;background:${RED};border-radius:30px;box-shadow:0 16px 36px rgba(30,45,90,.10)"></div>`);
  const bt = text(100, 934, 1720, '저작권 있는 배경음악 트랙만 끄면 저작권 문제를 해결할 수 있습니다', { size: 44, weight: 900, color: '#fff', align: 'center' });
  tl.from([band, bt], { y: 40, opacity: 0, duration: 0.45 }, '<0.1');
};
