// 지스타 현장 인터뷰 장(slides/G1.html, Figma에서 오지 않는 손으로 쓴 장)
//
//   들어올 때    머리말 · 제목, 스트리머 카드 일곱이 비스듬히 떨어지듯 차례로 자리 잡는다
//   한 번 누르면  나머지 넷이 먼저 작아지며 사라지고, 쩡혁 · 뮤마랭 · 김호씨 카드가 그대로 미끄러져 영상 양옆으로 간다.
//                머리글이 「메일 556통, 그리고 G-STAR 현장」으로 바뀌고 영상이 뜬다
//   또 누르면    재생 단추가 사라지고 엔진이 영상을 무대 가득 키워 소리와 함께 재생한다
//               (영상을 재생 · 정지하고 키우는 것은 엔진이다. plan.js 의 video: 몇 번째 단계에서 재생할지)
//   또 누르면    (영상을 보고 돌아와서) 생방송 채팅 반응이 하나씩 튀어나온다
//   또 누르면    메일 숫자 띠가 올라오고 556통 → 276명 → 33명이 0부터 세며 차례로, 이어서 「지스타 이후」 칩

// 남는 카드가 갈 자리: 왼쪽 위 · 오른쪽 위 꼭짓점, 폭, 기울기(1920×1080 기준)
const MOVE = {
  김호씨: { left: 44, top: 300, w: 380, r: -4 },
  쩡혁: { left: 58, top: 616, w: 330, r: 3 },
  뮤마랭: { left: 1452, top: 372, w: 430, r: 4 },
};
const px = (v) => parseFloat(v) || 0;
// 카드 높이: 사진(폭 - 안쪽 여백 28, 1.46:1) + 안쪽 여백 + 이름표가 아래로 나온 만큼
const heightOf = (w) => (w - 28) / 1.46 + 28 + 24;

export function photos(ctx) {
  const { tl, gsap, el } = ctx;
  const cards = [...el.querySelectorAll('.ivc')];
  cards.forEach((card, i) => {
    const r = Number(card.dataset.r) || 0;
    gsap.set(card, { rotation: r, transformOrigin: '50% 50%' });
    tl.from(card, { y: -60, rotation: r * 3, scale: 1.06, opacity: 0, duration: 0.6, ease: 'back.out(1.4)' }, 0.2 + 0.09 * i);
  });
  const B = el.querySelector('.ivB');
  if (!B) return;
  // 두 번째 장면 가운데 영상을 보고 돌아온 뒤에 차례로 띄울 것(Figma 181:5 노드 id)
  const pick = (ids) => ids.map((id) => B.querySelector(`[data-i="${id}"]`)).filter(Boolean);
  const chatLabel = pick(['181:62']);
  const chat = [['181:64', '181:63'], ['181:66', '181:65'], ['181:68', '181:67'], ['181:70', '181:69']].map(pick); // [말풍선, 글]
  const band = pick(['181:71']);
  const mail = [['181:72', '181:73'], ['181:74'], ['181:75', '181:76'], ['181:77'], ['181:78', '181:79']].map(pick); // 숫자 · 화살표 차례
  const afterHead = pick(['181:80', '181:81']); // 가르는 선 · 「지스타 이후」
  const chips = [['181:83', '181:82'], ['181:85', '181:84'], ['181:87', '181:86']].map(pick);
  const source = pick(['181:88']);
  const later = new Set([...chatLabel, ...chat.flat(), ...band, ...mail.flat(), ...afterHead, ...chips.flat(), ...source]);
  const scene = [...B.children].filter((e) => !later.has(e));
  gsap.set([...B.children], { autoAlpha: 0 });
  ctx.stop();

  // ── 한 번 누르면: 원래 지스타 장 구성으로 ──
  const at = tl.duration();
  const head = ['머리말', '제목', '출처'].map((n) => el.querySelector(`[data-n="${n}"]`)).filter(Boolean);
  tl.to(head, { autoAlpha: 0, y: -14, duration: 0.35, ease: 'power1.in' }, at);
  const stay = [];
  const go = [];
  for (const card of cards) (MOVE[card.dataset.n.replace('인터뷰 · ', '')] ? stay : go).push(card);
  // 빠지는 넷: 제자리에서 살짝 작아지며 흐려진다
  tl.to(go, { autoAlpha: 0, scale: 0.9, duration: 0.4, ease: 'power2.in', stagger: 0.04 }, at);
  // 남는 셋: 카드 모양 그대로 가운데를 옮기고 크기 · 기울기만 바꾼다(바꿔 끼우는 그림 없이 한 번에)
  stay.forEach((card, i) => {
    const m = MOVE[card.dataset.n.replace('인터뷰 · ', '')];
    const w = px(card.style.getPropertyValue('--w'));
    const s = m.w / w;
    const dx = m.left + m.w / 2 - (px(card.style.left) + w / 2);
    const dy = m.top + heightOf(m.w) / 2 - (px(card.style.top) + heightOf(w) / 2);
    tl.to(card, { x: dx, y: dy, scale: s, rotation: m.r, duration: 0.9, ease: 'power3.inOut' }, at + 0.15 + i * 0.05);
    // 옮겨 가는 동안 현장에서 함께 찍은 사진으로 천천히 바뀐다(있는 카드만: 쩡혁 · 뮤마랭)
    const second = card.querySelector('.ph2');
    if (second) tl.to(second, { opacity: 1, duration: 0.6, ease: 'power1.inOut' }, at + 0.45 + i * 0.05);
  });
  // 나머지 구성은 카드가 거의 닿을 때부터 위에서 아래로
  scene.sort((a, b) => px(a.style.top) - px(b.style.top));
  tl.to(scene, { autoAlpha: 1, duration: 0.45, stagger: 0.03, ease: 'power1.out' }, at + 0.55);
  ctx.stop();

  // ── 또 누르면: 재생 단추를 거두고 엔진이 영상을 키운다 ──
  const badge = B.querySelector('.vplay');
  if (badge) tl.to(badge, { autoAlpha: 0, scale: 1.3, duration: 0.3, ease: 'power2.in' });
  else tl.to({}, { duration: 0.01 });
  ctx.stop();

  // ── 영상을 보고 돌아와서 누르면: 생방송 채팅 반응이 하나씩 튀어나온다 ──
  // (영상이 재생 중일 때 누르면 엔진이 영상을 멈추고 제자리로 돌리면서 이 단계로 온다)
  const at3 = tl.duration();
  tl.fromTo(chatLabel, { autoAlpha: 0, x: -16 }, { autoAlpha: 1, x: 0, duration: 0.35, ease: 'power2.out' }, at3);
  chat.forEach((pair, i) => pop(pair, at3 + 0.15 + i * 0.18));
  ctx.stop();

  // ── 또 누르면: 메일 숫자가 왼쪽부터(숫자는 0부터 올라간다), 이어서 지스타 이후 ──
  const at4 = tl.duration();
  tl.fromTo(band, { autoAlpha: 0, y: 28 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power2.out' }, at4);
  mail.forEach((g, i) => {
    const t = at4 + 0.25 + i * 0.16;
    tl.fromTo(g, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power2.out' }, t);
    if (i % 2 === 0) countUp(g[0], t);
  });
  tl.fromTo(afterHead, { autoAlpha: 0, x: -12 }, { autoAlpha: 1, x: 0, duration: 0.35, ease: 'power2.out' }, at4 + 1.1);
  chips.forEach((pair, i) => pop(pair, at4 + 1.25 + i * 0.14));
  tl.fromTo(source, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4 }, at4 + 1.6);

  // 말풍선 · 칩: 바탕과 글을 바탕 가운데를 축으로 함께 튀어나오게 한다
  function pop(pair, at) {
    const [bg] = pair;
    const cx = px(bg.style.left) + px(bg.style.width) / 2;
    const cy = px(bg.style.top) + px(bg.style.height) / 2;
    for (const e of pair) gsap.set(e, { transformOrigin: `${cx - px(e.style.left)}px ${cy - px(e.style.top)}px` });
    tl.fromTo(pair, { autoAlpha: 0, scale: 0.6, y: 12 }, { autoAlpha: 1, scale: 1, y: 0, duration: 0.45, ease: 'back.out(2)' }, at);
  }

  // 「556통」 같은 글의 숫자만 0에서 끝 숫자까지 올린다. 숫자를 따로 떼어 글 자체를 움직인다
  // (onUpdate 로 글을 바꾸면 엔진이 단계로 바로 건너뛸 때 · 인쇄 화면에서 불리지 않아 0이 남는다)
  function countUp(node, at) {
    const span = node && node.querySelector('.ti');
    const m = span && span.textContent.match(/^(\d+)(.*)$/);
    if (!m) return;
    const num = document.createElement('span');
    num.textContent = m[1];
    span.replaceChildren(num, m[2]);
    tl.fromTo(num, { innerText: 0 }, { innerText: Number(m[1]), snap: { innerText: 1 }, duration: 0.9, ease: 'power2.out' }, at);
  }
}
