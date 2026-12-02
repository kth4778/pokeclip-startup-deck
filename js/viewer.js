// 혼자 넘겨 보는 화면의 겉. 주소 옵션 없이 열었을 때(배포한 주소로 들어온 사람) 엔진 위에 얹힌다.
//
//   조작 띠    이전 · 다음, 쪽 번호, 진행 막대(눌러서 이동), 장 목록, 전체 화면. 가만히 두면 숨고,
//             화면 아래쪽으로 마우스를 가져가거나 아래쪽을 누르면 다시 나온다(슬라이드 아랫부분을 가리지 않으려고)
//   터치       오른쪽을 누르면 다음, 왼쪽을 누르면 이전. 좌우로 밀어도 넘어간다
//   따라가기   발표자가 「실시간 공유」를 켜면(서버의 live/events) 발표자가 넘길 때 같이 넘어간다.
//             직접 넘기면 따라가기가 풀리고, 「따라가기」를 누르면 발표자 화면으로 돌아간다
//
// 중계 서버가 없는 곳(정적 호스팅)에 올려도 혼자 보기는 그대로 된다.

const DEMO_URL = 'https://pokeclip.com';
const HIDE_AFTER = 2600; // 조작 띠가 숨기까지(밀리초)
const TIP_FOR = 5200;
const STALE_AFTER = 40000; // 서버 소식이 이만큼 없으면 연결이 막힌 것으로 본다(서버는 15초마다 알린다)
const POLL_EVERY = 2500;
const LEFT_ZONE = 0.3; // 터치에서 「이전」으로 치는 왼쪽 너비
const BAR_ZONE = 0.74; // 화면 높이의 이 아래쪽에서 조작 띠를 부른다
const SWIPE = 48; // 밀기로 치는 가로 거리(px)

const svg = (d) =>
  `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  prev: svg('<path d="M15 5l-7 7 7 7"/>'),
  next: svg('<path d="M9 5l7 7-7 7"/>'),
  grid: svg('<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>'),
  full: svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  exit: svg('<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>'),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  pdf: svg('<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>'),
};

// 글은 textContent로만 넣는다. html 자리에는 위의 고정 아이콘만 온다.
function make(tag, attrs = {}, html = '') {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (html) e.innerHTML = html;
  return e;
}

function text(tag, value, attrs = {}) {
  const e = make(tag, attrs);
  e.textContent = value;
  return e;
}

export function start(deck) {
  const total = deck.state().total; // 본편 장 수(질의응답 부록은 세지 않는다)
  const viewport = document.getElementById('viewport');
  const root = make('div', { id: 'viewer' });

  // ── 조작 띠 ──────────────────────────────────────────
  const bar = make('div', { id: 'v-bar', role: 'toolbar', 'aria-label': '슬라이드 조작' });
  const prevBtn = make('button', { type: 'button', class: 'v-btn', 'aria-label': '이전', title: '이전 (←)' }, ICON.prev);
  const nextBtn = make('button', { type: 'button', class: 'v-btn', 'aria-label': '다음', title: '다음 (→)' }, ICON.next);
  const pos = make('span', { id: 'v-pos' });
  const posNo = make('b');
  const posTotal = text('i', ` / ${total}`);
  pos.append(posNo, posTotal);
  const track = make('div', { id: 'v-track' });
  deck.slides.slice(0, total).forEach((s, i) => {
    const seg = make('button', { type: 'button', title: `${i + 1}. ${s.title}`, 'aria-label': `${i + 1}쪽 ${s.title}` });
    seg.addEventListener('click', () => deck.show(i));
    track.appendChild(seg);
  });
  const gridBtn = make('button', { type: 'button', class: 'v-btn', 'aria-label': '장 목록', title: '장 목록 (G)' }, ICON.grid);
  const fullBtn = make('button', { type: 'button', class: 'v-btn', 'aria-label': '전체 화면', title: '전체 화면 (F)' }, ICON.full);
  fullBtn.hidden = !document.fullscreenEnabled; // 아이폰 사파리는 전체 화면이 없다
  const pdfBtn = make('button', { type: 'button', class: 'v-btn', 'aria-label': 'PDF로 저장', title: 'PDF로 저장' }, ICON.pdf);
  bar.append(prevBtn, pos, nextBtn, track, gridBtn, pdfBtn, fullBtn);

  // ── 장 목록 ──────────────────────────────────────────
  const grid = make('div', { id: 'v-grid', role: 'dialog', 'aria-modal': 'true', 'aria-label': '장 목록', hidden: '' });
  const gridHead = make('div', { class: 'v-grid-head' });
  const gridClose = make('button', { type: 'button', class: 'v-btn', 'aria-label': '목록 닫기', title: '닫기 (Esc)' }, ICON.close);
  gridHead.append(text('h2', '장 목록'), gridClose);
  const gridList = make('div', { class: 'v-grid-list' });
  // 질의응답 부록은 순서에 없는 장이라 목록 아래에 따로 모은다(그림 없이 질문만)
  const qaList = make('div', { class: 'v-grid-list qa' });
  const cards = deck.slides.map((s, i) => {
    const card = make('button', { type: 'button', class: s.appendix ? 'v-card qa' : 'v-card' });
    if (s.appendix) card.append(text('span', s.no, { class: 'no' }), text('span', s.title, { class: 'title' }));
    else {
      const img = make('img', { src: `assets/thumb/${s.no}.jpg`, alt: '', loading: 'lazy', width: '320', height: '180' });
      card.append(img, text('span', String(i + 1), { class: 'no' }), text('span', s.title, { class: 'title' }));
    }
    card.addEventListener('click', () => {
      closeGrid();
      deck.show(i);
    });
    (s.appendix ? qaList : gridList).appendChild(card);
    return card;
  });
  grid.append(gridHead, gridList);
  if (qaList.children.length) grid.append(text('h3', '질의응답 부록', { class: 'v-grid-sub' }), qaList);

  // ── 따라가기 알림 ─────────────────────────────────────
  const liveBox = make('div', { id: 'v-live', role: 'status', hidden: '' });
  const liveMsg = make('span', { class: 'msg' });
  const followBtn = text('button', '따라가기', { type: 'button' });
  liveBox.append(make('span', { class: 'dot' }), text('b', 'LIVE'), liveMsg, followBtn);

  const note = make('div', { id: 'v-note', hidden: '' });
  const noteTitle = make('h2');
  const noteBody = make('p');
  const noteLink = text('a', 'pokeclip.com 열어 보기', { href: DEMO_URL, target: '_blank', rel: 'noopener' });
  note.append(noteTitle, noteBody, noteLink);

  const tip = make('div', { id: 'v-tip' });

  root.append(note, liveBox, tip, bar, grid);
  document.body.appendChild(root);

  // ── 띠를 보이고 숨기기 ─────────────────────────────────
  let hideTimer = 0;
  const holding = () => !grid.hidden || bar.matches(':hover') || bar.contains(document.activeElement);
  function wake() {
    document.body.classList.add('v-ui');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(function sleep() {
      if (holding()) hideTimer = setTimeout(sleep, HIDE_AFTER);
      else document.body.classList.remove('v-ui');
    }, HIDE_AFTER);
  }
  // 화면 아래에 빈 띠가 있으면(세로로 든 휴대폰) 조작 띠를 늘 보여 준다
  function measure() {
    const s = Math.min(innerWidth / 1920, innerHeight / 1080);
    document.body.classList.toggle('v-room', (innerHeight - 1080 * s) / 2 >= 64);
  }
  const shown = () => document.body.classList.contains('v-ui') || document.body.classList.contains('v-room');
  let mouseAt = '';
  addEventListener('mousemove', (e) => {
    const at = `${e.screenX},${e.screenY}`; // 화면이 바뀌어 생기는 가짜 움직임은 거른다
    if (at === mouseAt) return;
    mouseAt = at;
    if (shown() || e.clientY > innerHeight * BAR_ZONE) wake();
  });
  // 터치: 띠가 숨어 있을 때 화면 아래쪽을 누르면 띠만 부르고 장은 넘기지 않는다
  let revealTap = false;
  addEventListener(
    'touchstart',
    (e) => {
      const low = e.touches[0].clientY > innerHeight * BAR_ZONE;
      revealTap = low && !shown();
      if (revealTap) setTimeout(() => (revealTap = false), 600); // 클릭으로 이어지지 않은 터치(밀기)는 잊는다
      if (low || shown()) wake();
    },
    { passive: true },
  );
  // 띠를 부른 그 터치가 방금 나온 띠의 버튼까지 누르지 않게 한다
  root.addEventListener(
    'click',
    (e) => {
      if (!revealTap) return;
      revealTap = false;
      e.stopPropagation();
    },
    true,
  );
  bar.addEventListener('focusin', wake);
  addEventListener('resize', measure);
  measure();

  // ── 장 목록 열고 닫기 ──────────────────────────────────
  let gridFrom = null;
  function openGrid() {
    gridFrom = document.activeElement;
    grid.hidden = false;
    const cur = cards[deck.state().index];
    if (cur) {
      cur.scrollIntoView({ block: 'center' });
      cur.focus({ preventScroll: true });
    }
  }
  function closeGrid() {
    if (grid.hidden) return;
    grid.hidden = true;
    if (gridFrom === gridBtn) gridBtn.focus();
    else if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    wake();
  }

  // ── 따라가기 ─────────────────────────────────────────
  let live = null; // 발표자의 지금 상태. 발표 중이 아니면 null
  // 따라갈지는 보는 사람이 마지막으로 한 일로 정한다: 직접 넘겼으면 혼자 보기, 「따라가기」를 눌렀으면 따라가기.
  // 아무것도 안 했으면 따라간다. 발표가 잠깐 끊겼다 이어져도 이 뜻은 그대로다.
  let free = false;
  let applying = false; // 발표자 상태를 옮겨 그리는 중(직접 넘긴 것과 구분한다)

  // 발표자가 띄운 장이 이 화면에 없다(부록을 뺀 배포 묶음에서 발표자가 질의응답 중일 때)
  const missing = () => !!live && live.index >= deck.slides.length;

  function sync(jump) {
    if (missing()) return;
    const cur = deck.state();
    if (cur.index === live.index && cur.step === live.step) return;
    applying = true;
    try {
      if (jump) deck.show(live.index, live.step, true);
      else deck.follow(live);
    } finally {
      applying = false;
    }
  }

  function renderLive() {
    liveBox.hidden = !live;
    cards.forEach((card, i) => card.classList.toggle('presenter', !!live && live.index === i));
    if (!live) {
      note.hidden = true;
      return;
    }
    liveBox.classList.toggle('free', free);
    liveMsg.textContent = !free ? '발표자를 따라가는 중' : live.qa ? '발표자는 질의응답 중' : `발표자는 ${live.index + 1}쪽`;
    followBtn.hidden = !free;
    // 시연 · 검은 화면 안내는 따라가는 동안에만 띄운다
    const hold = free ? '' : live.relay ? 'relay' : live.black ? 'black' : missing() ? 'qa' : '';
    note.hidden = !hold;
    if (hold === 'relay') {
      noteTitle.textContent = '지금 시연 중입니다';
      noteBody.textContent = '발표자가 서비스를 직접 보여 주고 있습니다. 시연이 끝나면 슬라이드가 이어집니다.';
      noteLink.hidden = false;
    } else if (hold === 'black') {
      noteTitle.textContent = '잠시 멈췄습니다';
      noteBody.textContent = '발표자가 화면을 잠시 가렸습니다. 곧 이어집니다.';
      noteLink.hidden = true;
    } else if (hold === 'qa') {
      noteTitle.textContent = '질의응답 중입니다';
      noteBody.textContent = '발표자가 질문에 답하고 있습니다. 화면을 넘기면 발표 자료를 다시 볼 수 있습니다.';
      noteLink.hidden = true;
    }
  }

  function onState(s) {
    const was = !!live;
    live = s && s.live ? { index: Number(s.index) || 0, step: Number(s.step) || 0, relay: !!s.relay, black: !!s.black, qa: !!s.qa } : null;
    // 발표가 막 시작됐거나 발표 중에 들어왔으면 바로 그 자리로 가고, 그 뒤로는 연출을 재생하며 따라간다.
    // 이미 혼자 넘겨 보던 사람은 끌고 가지 않고 알리기만 한다
    if (live && !free) sync(!was);
    renderLive();
  }

  followBtn.addEventListener('click', () => {
    if (!live) return;
    free = false;
    sync(true);
    renderLive();
  });

  function connect() {
    const meta = document.querySelector('meta[name="deck-live"]');
    let base;
    try {
      base = new URL((meta && meta.content) || 'live/', location.href).href;
    } catch {
      return;
    }
    if (!base.endsWith('/')) base += '/';
    let source = null;
    let mode = 'sse';
    let heard = Date.now();
    let everHeard = false;
    let fails = 0;

    const hear = (data) => {
      heard = Date.now();
      everHeard = true;
      fails = 0;
      if (data) onState(data);
    };
    async function poll() {
      if (mode !== 'poll') return;
      let wait = POLL_EVERY;
      try {
        const r = await fetch(`${base}state`, { cache: 'no-store' });
        if (!r.ok) throw new Error(String(r.status));
        hear(await r.json());
      } catch {
        fails += 1;
        // 한 번도 소식을 못 들었으면 중계 서버가 없는 곳이다(정적 호스팅). 혼자 보기만 한다
        if (!everHeard && fails >= 2) {
          mode = 'off';
          return;
        }
        if (fails >= 4) {
          onState(null);
          wait = 15000;
        }
      }
      setTimeout(poll, wait);
    }
    const toPolling = () => {
      if (source) source.close();
      source = null;
      if (mode !== 'sse') return;
      mode = 'poll';
      poll();
    };

    if (!('EventSource' in window)) {
      toPolling();
      return;
    }
    source = new EventSource(`${base}events`);
    source.addEventListener('state', (e) => {
      try {
        hear(JSON.parse(e.data));
      } catch {
        // 깨진 소식은 버린다
      }
    });
    source.addEventListener('ping', () => hear());
    source.onerror = () => {
      // 다시 붙는 중이면 그대로 두고, 아예 닫혔으면(주소가 없거나 막힘) 주기적으로 물어보는 방식으로 바꾼다
      if (source && source.readyState === EventSource.CLOSED) toPolling();
    };
    setInterval(() => {
      if (mode !== 'sse' || Date.now() - heard < STALE_AFTER) return;
      // 연결은 열려 있는데 소식이 없으면 중간에서 모아 두는 것이다. 다시 붙는 중이면 발표가 끊긴 것으로 본다
      if (source && source.readyState === EventSource.OPEN) toPolling();
      else onState(null);
    }, 5000);
  }

  // ── 그리기 ───────────────────────────────────────────
  let last = deck.state();
  function render(snap) {
    posNo.textContent = snap.qa || String(snap.index + 1);
    posTotal.textContent = snap.qa ? ' · 부록' : ` / ${total}`;
    [...track.children].forEach((seg, i) => {
      const fill = i < snap.index ? 1 : i > snap.index ? 0 : (snap.step + 1) / (snap.steps + 1);
      seg.style.setProperty('--p', String(fill));
      seg.classList.toggle('current', i === snap.index);
    });
    cards.forEach((card, i) => card.classList.toggle('current', i === snap.index));
    prevBtn.disabled = snap.atStart;
    nextBtn.disabled = snap.atEnd;
    fullBtn.innerHTML = snap.full ? ICON.exit : ICON.full;
    fullBtn.setAttribute('aria-label', snap.full ? '전체 화면 끝내기' : '전체 화면');
  }

  deck.on((snap) => {
    const moved = snap.index !== last.index || snap.step !== last.step;
    last = snap;
    if (moved && !applying) {
      free = true;
      tip.classList.remove('on');
    }
    render(snap);
    if (moved) renderLive();
  });

  // ── 입력 ─────────────────────────────────────────────
  prevBtn.addEventListener('click', () => deck.prev());
  nextBtn.addEventListener('click', () => deck.next());
  gridBtn.addEventListener('click', () => (grid.hidden ? openGrid() : closeGrid()));
  gridClose.addEventListener('click', closeGrid);
  fullBtn.addEventListener('click', () => deck.fullscreen());
  // 인쇄 화면을 새 탭으로 연다. 거기서 「PDF로 저장」을 누른다
  pdfBtn.addEventListener('click', () => window.open(`${location.pathname}?print`, '_blank', 'noopener'));
  // 마우스로 누른 버튼에 초점이 남으면 Space · Enter(다음 장)가 그 버튼을 다시 누른다. 누른 뒤 초점을 뗀다
  root.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (button && e.detail > 0 && grid.hidden) button.blur();
  });

  // G는 글자로도, 자판 자리로도 받는다(한글 입력 상태에서는 글자가 ㅎ 으로 온다)
  const isG = (e) => e.code === 'KeyG' || (e.key || '').toUpperCase() === 'G';
  // 엔진보다 먼저 받아서, 목록이 열려 있거나 띠의 버튼에 초점이 있을 때 슬라이드가 넘어가지 않게 한다
  addEventListener(
    'keydown',
    (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (!grid.hidden) {
        if (e.key === 'Escape' || isG(e)) {
          closeGrid();
          e.preventDefault();
        }
        e.stopPropagation();
        return;
      }
      if (isG(e)) {
        openGrid();
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      const inUi = e.target instanceof Element && !!e.target.closest('#viewer');
      if (inUi && (e.key === 'Enter' || e.key === ' ')) e.stopPropagation();
      if (e.key === 'Tab') wake();
    },
    true,
  );

  // 터치: 왼쪽을 누르면 이전(오른쪽은 엔진이 다음으로 넘긴다), 좌우로 밀면 넘어간다
  let pointer = 'mouse';
  let touch = null;
  let swipedAt = 0;
  viewport.addEventListener('pointerdown', (e) => (pointer = e.pointerType), true);
  viewport.addEventListener(
    'touchstart',
    (e) => {
      const t = e.touches[0];
      touch = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
    },
    { passive: true },
  );
  viewport.addEventListener(
    'touchend',
    (e) => {
      if (!touch) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - touch.x;
      const dy = t.clientY - touch.y;
      touch = null;
      const zoomed = window.visualViewport && window.visualViewport.scale > 1.05; // 확대해서 보는 중에는 밀기가 화면 이동이다
      if (zoomed || Math.abs(dx) < SWIPE || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      swipedAt = Date.now();
      if (dx < 0) deck.next();
      else deck.prev();
    },
    { passive: true },
  );
  viewport.addEventListener(
    'click',
    (e) => {
      if (Date.now() - swipedAt < 500) {
        e.stopPropagation(); // 밀기 끝에 따라오는 클릭
        return;
      }
      if (e.target.closest('[data-href], a, #blackout, #hint')) return;
      if (pointer === 'touch' && revealTap) {
        revealTap = false;
        e.stopPropagation();
        return;
      }
      if (pointer === 'touch' && e.clientX < innerWidth * LEFT_ZONE) {
        e.stopPropagation();
        deck.prev();
      } else if (e.target === viewport) {
        deck.next(); // 슬라이드 바깥의 빈 띠(세로로 든 휴대폰의 위아래)를 눌러도 넘어간다
      }
    },
    true,
  );

  // ── 시작 ─────────────────────────────────────────────
  const coarse = matchMedia('(pointer: coarse)').matches;
  tip.textContent = coarse
    ? `오른쪽을 누르면 다음, 왼쪽을 누르면 이전 장입니다\n${innerHeight > innerWidth ? '가로로 돌리면 크게 보입니다' : '아래쪽을 누르면 조작 띠가 나옵니다'}`
    : '→ 키나 클릭으로 넘깁니다 · G 장 목록 · F 전체 화면';
  tip.classList.add('on');
  setTimeout(() => tip.classList.remove('on'), TIP_FOR);
  render(last);
  wake();
  connect();
}
