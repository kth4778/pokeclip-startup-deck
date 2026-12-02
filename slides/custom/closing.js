// 마지막 장(16 / 16) — 시안판 16-1 「한 장씩 넘기는 카드」 구성을 따른다
//
//   왼쪽   지금까지 이 장에 있던 기능 세 가지를 왼쪽 칸에 줄여 넣는다: 로고와 「감사합니다」, 큰 파란 「실시간 점프카드」,
//          그 아래 「배경음악 분리」 · 「방송 중 쇼츠 발행」 두 장. 시안판 16-1 왼쪽의 팀 이름 · 캐릭터는 뺐고,
//          점프카드 그림 속 포키도 빼고 채팅 막대가 튀는 그림으로 다시 그린다
//   오른쪽 모션 그래픽 「한 번에 보기」(방송 시작부터 쇼츠 업로드까지, 71.6초)가 소리 없이 반복 재생된다.
//          장에 들어올 때마다 처음부터 다시 틀고, 인쇄 화면에는 포스터 그림(assets/video/motion-flow.jpg)이 들어간다.
//          영상은 덱을 열 때 파일째 받아 메모리에 올려 두고 그것을 튼다. 재생하면서 서버에서 조금씩 받으면,
//          발표 중에 서버가 꺼졌을 때 받아 둔 데까지만 돌고 멈춘다(2026-12-02 실제로 멈췄다)
//
// Figma 장에서는 배경 · 쪽 번호 · 로고 · 기능 아이콘 두 개만 쓰고, 나머지는 이 파일이 그린다.
const NAVY = '#13193a';
const BLUE = '#3b82f6';
const GRAY = '#6b7387';
const KEEP = ['128:1119', '128:1154', '128:1132']; // 배경 · 쪽 번호 · 로고
const FLOW = 'assets/video/motion-flow.mp4';
// 이 파일은 덱을 열 때 불러오므로 받기도 그때 시작한다(장 연출은 그 장에 처음 들어갈 때에야 만들어진다).
// 인쇄 화면은 포스터 그림만 쓰므로 받지 않는다. 받지 못하면 파일 주소 그대로 튼다
const flowUrl = new URLSearchParams(location.search).has('print')
  ? Promise.resolve(null)
  : fetch(FLOW)
      .then((r) => (r.ok ? r.blob() : null))
      .then((b) => (b ? URL.createObjectURL(b) : null))
      .catch(() => null);

const SMALL = [
  { k: 'audio', id: '257:8', t: '배경음악 분리', d: '목소리와 게임 소리는 살리고\n배경음악만 뺍니다.' },
  { k: 'upload', id: '257:18', t: '방송 중 쇼츠 발행', d: '편집한 쇼츠를 방송 중\n공식 채널에 올립니다.' },
];

const CSS = `
.cl16 { position: absolute; }
.cl16.txt { white-space: pre-line; line-height: 1.28; letter-spacing: -.02em; }
`;

export default (ctx) => {
  const { tl, el: root } = ctx;
  // 기능 아이콘 두 개는 Figma 것을 복사해 쓴다(원래 자리의 카드는 숨긴다)
  const figIcon = (id) => {
    const n = ctx.node(id);
    if (!n) return '';
    const c = n.cloneNode(true);
    c.style.left = '0px';
    c.style.top = '0px';
    return c.outerHTML;
  };
  const icons = Object.fromEntries(SMALL.map((f) => [f.k, figIcon(f.id)]));
  for (const e of [...root.children]) {
    if (e.classList.contains('bg')) continue;
    if (!KEEP.includes(e.dataset.i)) e.style.display = 'none';
  }
  const add = (html, parent = root) => {
    const t = document.createElement('template');
    t.innerHTML = html.trim();
    const e = t.content.firstElementChild;
    parent.appendChild(e);
    return e;
  };
  add(`<style>${CSS}</style>`);
  const text = (x, y, w, s, o = {}, parent = root) =>
    add(
      `<div class="cl16 txt" style="left:${x}px;top:${y}px;width:${w}px;font-size:${o.size || 40}px;font-weight:${o.weight || 700};color:${o.color || NAVY};${o.lh ? `line-height:${o.lh};` : ''}">${s}</div>`,
      parent,
    );
  const box = (x, y, w, h, st = '', parent = root) =>
    add(`<div class="cl16" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;${st}"></div>`, parent);

  // ── 왼쪽: 로고 · 감사 인사 · 큰 파란 점프카드 + 작은 두 장 ─────────────
  // 오른쪽 영상을 크게 두려고 왼쪽 묶음(720×808)을 LS배로 줄여 세로 가운데에 놓는다
  const LS = 0.68;
  const col = box(60, Math.round((1080 - 808 * LS) / 2), 720, 808, `transform:scale(${LS});transform-origin:0 0`);
  const logo = ctx.node('128:1132');
  col.appendChild(logo);
  gsap.set(logo, { left: 0, top: 0, scale: 0.82, transformOrigin: '0 0' });
  const left = [logo, text(0, 122, 720, '감사합니다', { size: 72, weight: 900, color: BLUE, lh: 1.3 }, col)];
  const big = box(0, 250, 720, 300,`background:linear-gradient(135deg,#3f6ef0 0%,#2b52d9 100%);border-radius:30px;box-shadow:0 18px 40px rgba(43,82,217,.28);overflow:hidden`, col);
  text(52, 54, 420, '실시간 점프카드', { size: 52, weight: 900, color: '#fff', lh: 1.15 }, big);
  text(52, 138, 420, '채팅 급증이나 단축키로\n하이라이트를 표시합니다.', { size: 28, weight: 600, color: 'rgba(255,255,255,.92)' }, big);
  // 그림 대신: 채팅 막대가 한 번 튀고 그 위에 카드가 뜨는 모습
  const art = box(470, 52, 210, 196, `background:rgba(255,255,255,.12);border-radius:22px`, big);
  [22, 30, 26, 38, 34, 120, 46, 30].forEach((h, i) =>
    box(24 + i * 22, 168 - h, 14, h, `background:${i === 5 ? '#fff' : 'rgba(255,255,255,.45)'};border-radius:5px`, art),
  );
  add(
    `<div class="cl16" style="left:96px;top:14px;padding:6px 14px;border-radius:12px;background:#fff;color:#2b52d9;font-size:20px;font-weight:900;white-space:nowrap;box-shadow:0 8px 16px rgba(10,20,80,.25)">▶ 점프카드</div>`,
    art,
  );
  left.push(big);
  SMALL.forEach((f, i) => {
    const c = box(i * 370, 572, 350, 236,`background:#fff;border-radius:26px;box-shadow:0 16px 36px rgba(30,45,90,.10)`, col);
    // Figma 아이콘(61.3px)을 50px로 줄여 둔다
    box(34, 34, 50, 50, '', c).innerHTML = `<div style="position:relative;transform:scale(${50 / 61.3});transform-origin:0 0;width:61.3px;height:61.3px">${icons[f.k]}</div>`;
    text(34, 104, 300, f.t, { size: 34, weight: 900 }, c);
    text(34, 154, 300, f.d, { size: 23, weight: 600, color: GRAY }, c);
    left.push(c);
  });

  // ── 오른쪽: 모션 그래픽 「한 번에 보기」 ──────────────
  const head = add(
    `<div class="cl16" style="left:590px;top:130px;display:flex;align-items:center;gap:22px;white-space:nowrap"><span style="background:${NAVY};color:#fff;border-radius:33px;padding:0 30px;height:66px;line-height:66px;font-size:32px;font-weight:900;letter-spacing:-.02em">한 번에 보기 · 방송부터 업로드까지</span></div>`,
  );
  // 16:9 영상(1300×731)을 머리말과 함께 세로 가운데에 둔다. 왼쪽 묶음 끝(60 + 720×0.68 = 550)에서 40px 띄운다
  const film = add(
    `<video class="cl16" data-autoplay="1" src="${FLOW}" poster="assets/video/motion-flow.jpg" muted loop playsinline preload="auto" style="left:590px;top:218px;width:1300px;height:731px;border-radius:28px;object-fit:cover;background:#0d1024;box-shadow:0 30px 60px rgba(40,55,120,.22)"></video>`,
  );
  film.muted = true; // 장에 들어올 때 처음부터 트는 것은 엔진이 한다(data-autoplay)
  // 다 받아 둔 영상으로 바꿔 끼운다. 이미 재생 중이면 같은 자리에서 이어 튼다
  flowUrl.then((url) => {
    if (!url) return;
    const at = film.currentTime;
    const playing = !film.paused;
    film.src = url;
    film.currentTime = at;
    if (playing) film.play().catch(() => {});
  });

  // 들어올 때: 왼쪽이 차례로 → 오른쪽 머리말 · 영상
  tl.from(left, { autoAlpha: 0, y: 24, duration: 0.5, stagger: 0.1, ease: 'power2.out' }, 0.05);
  tl.from([head, film], { autoAlpha: 0, y: 20, duration: 0.45, stagger: 0.1, ease: 'power2.out' }, 0.35);
  ctx.stop();
};
