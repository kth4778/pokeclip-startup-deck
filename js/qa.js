// 질의응답 부록 장. slides/appendix.json 의 문답 하나를 본편과 같은 꼴(머리글 · 카드 · 맺음 띠)로 그린다.
// 모양은 css/deck.css 의 .qa-* 가 정한다(「세 가지를 다르게 결정했습니다」 장의 치수를 따랐다).
// 글은 모두 textContent 로 넣는다.

function make(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

// item: appendix.json 의 문답 하나 · bg: 배경 그림 주소 · related: 관련 본편 장(없으면 생략)
export function qaSlide(item, bg, related) {
  const slide = make('section', 'slide qa');
  slide.id = `s${item.id}`;
  slide.dataset.no = item.id;
  // Figma 「질의응답 부록」 행을 그대로 쓰는 장: 그 장의 그림(1920×1080) 한 장만 띄운다
  if (item.img) {
    const img = make('img', 'bg');
    img.src = item.img;
    img.alt = item.q || '';
    slide.appendChild(img);
    return slide;
  }
  if (bg) {
    const img = make('img', 'bg');
    img.src = bg;
    img.alt = '';
    slide.appendChild(img);
  }
  const body = make('div', 'qa-body');
  body.append(make('p', 'qa-label', `질의응답 · ${item.id}`), make('h2', 'qa-q', item.q), make('p', 'qa-a', item.a || ''));
  const list = item.cards || [];
  const cards = make('div', 'qa-cards');
  cards.style.gridTemplateColumns = `repeat(${Math.max(1, list.length)}, 1fr)`;
  for (const c of list) {
    const card = make('div', 'qa-card');
    card.append(
      make('span', 'qa-chip', c.chip || ''),
      make('strong', 'qa-value', c.value || ''),
      make('b', 'qa-head', c.head || ''),
      make('i', 'qa-rule'),
      make('p', 'qa-text', c.text || ''),
    );
    cards.appendChild(card);
  }
  slide.append(body, cards);
  if (item.foot) slide.appendChild(make('p', 'qa-foot', item.foot));
  const src = [related ? `관련 장 · 「${related.title}」` : '', item.src || ''].filter(Boolean).join('  ·  ');
  if (src) slide.appendChild(make('p', 'qa-src', src));
  slide.appendChild(make('span', 'qa-no', item.id));
  return slide;
}

// 한 줄로 두는 글(질문 · 큰 값 · 소제목)이 자리를 넘치면 글자를 줄인다. 글꼴이 준비된 뒤에 부른다
export function qaFit(slide) {
  const shrink = (node, max, min) => {
    let size = parseFloat(getComputedStyle(node).fontSize);
    while (node.offsetWidth > max && size > min) {
      size -= 2;
      node.style.fontSize = `${size}px`;
    }
  };
  for (const q of slide.querySelectorAll('.qa-q')) shrink(q, 1660, 48);
  for (const card of slide.querySelectorAll('.qa-card')) {
    const room = card.clientWidth - 60;
    for (const v of card.querySelectorAll('.qa-value')) shrink(v, room, 36);
    for (const h of card.querySelectorAll('.qa-head')) shrink(h, room, 24);
  }
}

// 등장: 머리글 → 카드 → 맺음 띠. 질문을 받은 자리에서 바로 띄우는 장이라 단계 없이 한 번에 다 나온다
export function qaTimeline({ tl, el }) {
  if (!el.querySelector('.qa-body')) return; // 그림 한 장짜리 장은 연출 없이 바로 보인다
  const all = (q) => [...el.querySelectorAll(q)];
  tl.from(all('.qa-label, .qa-q, .qa-a'), { opacity: 0, y: 24, duration: 0.45, stagger: 0.07, ease: 'power2.out' }, 0.05);
  tl.from(all('.qa-card'), { opacity: 0, y: 36, duration: 0.5, stagger: 0.09, ease: 'power3.out' }, 0.25);
  tl.from(all('.qa-foot, .qa-src'), { opacity: 0, y: 16, duration: 0.4, ease: 'power2.out' }, 0.7);
}
