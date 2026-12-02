// 인쇄 화면(index.html?print). 장마다 끝 상태를 1920×1080 한 쪽으로 늘어놓는다.
//   ?print&steps     단계마다 한 쪽씩(클릭할 때마다 나오는 순서가 그대로 남는다)
//   ?print&appendix  질의응답 부록까지 넣는다
// Chrome 인쇄(⌘P)에서 대상을 「PDF로 저장」으로 고르거나, node deck/tools/pdf.mjs 로 파일을 바로 만든다.
// 쪽 크기와 배경 인쇄는 css/deck.css 의 @page · print-color-adjust 가 맞춘다.

export async function build({ slides, mainCount, prepare, steps, appendix }) {
  const box = document.createElement('div');
  box.id = 'print';
  const list = appendix ? slides : slides.slice(0, mainCount);
  for (const s of list) {
    prepare(s);
    // 그 순간의 모습을 통째로 복사해 둔다(GSAP이 인라인 스타일로 그려 놓은 상태가 그대로 따라온다)
    // 단계마다 한 쪽씩일 때, 인쇄 화면에서 달라지는 것이 없는 단계(영상 재생)는 건너뛴다
    const stops = steps ? s.stops.filter((at, i) => i === 0 || at - s.stops[i - 1] > 0.001) : [s.stops[s.stops.length - 1]];
    for (const at of stops) {
      s.tl.pause(at);
      const page = document.createElement('div');
      page.className = 'page';
      page.style.background = s.bg;
      const copy = s.el.cloneNode(true);
      copy.removeAttribute('id');
      copy.classList.add('on');
      page.appendChild(copy);
      box.appendChild(page);
    }
    s.tl.pause(0);
  }
  const pages = box.children.length;
  // 복사를 마쳤으니 원래 무대는 치운다(인쇄에 딸려 나오지 않게)
  document.getElementById('viewport').remove();

  // 화면에서만 보이는 위 띠
  const bar = document.createElement('div');
  bar.id = 'print-bar';
  const title = document.createElement('strong');
  title.textContent = `PDF 내보내기 · ${pages}쪽`;
  const option = (name, label, on) => {
    const wrap = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = on;
    input.addEventListener('change', () => {
      const q = new URLSearchParams(location.search);
      if (input.checked) q.set(name, '');
      else q.delete(name);
      location.search = `?${[...q.keys()].join('&')}`;
    });
    wrap.append(input, document.createTextNode(` ${label}`));
    return wrap;
  };
  const save = document.createElement('button');
  save.type = 'button';
  save.textContent = 'PDF로 저장';
  save.addEventListener('click', () => window.print());
  const help = document.createElement('span');
  help.className = 'help';
  help.textContent = '인쇄 창의 대상에서 「PDF로 저장」을 고르세요';
  bar.append(title, option('steps', '단계마다 한 쪽씩', steps));
  if (slides.length > mainCount) bar.appendChild(option('appendix', '질의응답 부록 포함', appendix));
  bar.append(save, help);

  document.body.append(bar, box);
  const fit = () => box.style.setProperty('--z', String(Math.min(1, (innerWidth - 48) / 1920)));
  addEventListener('resize', fit);
  fit();

  // 복사한 그림이 다 풀린 뒤에 준비됐다고 알린다(tools/pdf.mjs 가 이 값을 기다린다)
  await Promise.race([
    Promise.allSettled([...box.querySelectorAll('img')].map((img) => img.decode())),
    new Promise((r) => setTimeout(r, 8000)),
  ]);
  window.__print = { pages };
}
