// PokeClip 최종 발표 슬라이드 엔진.
//
// 1920×1080 무대에 장을 겹쳐 놓고 한 장씩 보여 준다.
//   - 장마다 GSAP 타임라인 하나를 두고, 「멈춤」 지점까지 끊어서 재생한다(단계).
//     연출은 slides/plan.js 에 적힌 대로 만든다(손으로 쓴 것 또는 js/auto.js 의 자동 연출).
//   - 발표자 창과는 BroadcastChannel로 상태·명령을 주고받는다.
//   - 시연 때는 발표자 창이 잡은 화면(MediaStream)을 받아 무대 대신 내보낸다(화면 비춤).
//
// 주소 옵션
//   (없음)    혼자 넘겨 보는 화면. 조작 띠 · 장 목록 · 터치 · 발표자 따라가기가 붙는다(js/viewer.js).
//   ?clean    겉 없이 슬라이드만. 키보드와 클릭으로만 넘긴다.
//   ?aud      발표자 창이 연 청중 창. 전체 화면 안내를 띄운다.
//   ?preview  발표자 창 안의 미리보기. 키·채널·전체 화면 없이 주어진 상태만 그린다.
//   ?preview&live  「지금 화면」 미리보기. 청중 창을 따라 연출과 영상도 재생한다.
//   ?print    인쇄 화면. 장마다 끝 상태를 한 쪽씩 늘어놓는다(js/print.js · PDF 내보내기).
//
// 질의응답 부록(slides/appendix.json)은 본편 뒤에 붙지만 순서에는 들어가지 않는다.
// 마지막 장에서 「다음」을 눌러도 넘어가지 않고, 발표자 창의 검색이나 주소(#/A1)로만 띄운다.
import { auto } from './auto.js';
import { qaFit, qaSlide, qaTimeline } from './qa.js';
import { PLAN } from '../slides/plan.js';

const W = 1920;
const H = 1080;
const query = new URLSearchParams(location.search);
const PREVIEW = query.has('preview');
const AUDIENCE = query.has('aud');
const LIVE = query.has('live');
const PRINT = query.has('print');
const SOLO = !PREVIEW && !AUDIENCE && !PRINT && !query.has('clean');
const { gsap } = window;

const viewport = document.getElementById('viewport');
const stage = document.getElementById('stage');
const blackout = document.getElementById('blackout');
const hint = document.getElementById('hint');
const relayBox = document.getElementById('relay');
const relayVideo = document.getElementById('relay-video');
const digitsBox = document.getElementById('digits');

const slides = [];
const state = { index: -1, step: 0 };
let mainCount = 0; // 본편 장 수. 그 뒤는 질의응답 부록이다
let resume = null; // 부록으로 건너가기 전에 있던 본편 자리
const listeners = new Set();
let segment = null; // 재생 중인 단계 구간
let fade = null; // 진행 중인 장 전환

function fit() {
  const s = Math.min(innerWidth / W, innerHeight / H);
  stage.style.transform = `translate(${(innerWidth - W * s) / 2}px,${(innerHeight - H * s) / 2}px) scale(${s})`;
}

// 불러온 정도(0~1)를 첫 화면의 막대에 알린다(css/viewer.css 의 #loading)
function progress(ratio) {
  document.documentElement.style.setProperty('--load', String(Math.min(1, ratio)));
}

async function load() {
  const manifest = await (await fetch('slides/manifest.json', { cache: 'no-store' })).json();
  let fetched = 0;
  const bodies = await Promise.all(
    manifest.slides.map((s, _, all) =>
      fetch(`slides/${s.no}.html`, { cache: 'no-store' })
        .then((r) => r.text())
        .then((body) => {
          progress(((fetched += 1) / all.length) * 0.4);
          return body;
        }),
    ),
  );
  manifest.slides.forEach((meta, i) => {
    const el = document.createElement('section');
    el.className = 'slide';
    el.id = `s${meta.no}`;
    el.dataset.no = meta.no;
    el.style.background = meta.bg;
    el.innerHTML = bodies[i];
    stage.appendChild(el);
    slides.push({ ...meta, el, tl: null, stops: null });
  });
  mainCount = slides.length;
  // 쪽 번호는 장 순서로 다시 적는다(손으로 쓴 장을 끼워 넣어도 Figma에 적힌 「N / 16」이 밀리지 않게)
  slides.forEach((s, i) => {
    // 쪽 번호 글은 이름(pageno · 쪽번호)이 장마다 달라서 「숫자 / 숫자」 모양으로 찾는다
    const t = [...s.el.querySelectorAll('.t .ti')].find((e) => /^\s*\d+\s*\/\s*\d+\s*$/.test(e.textContent));
    if (t) t.textContent = `${i + 1} / ${mainCount}`;
  });
  if (manifest.appendix) await loadAppendix();
  if ((!PREVIEW || LIVE) && !PRINT) hookVideos(manifest.videos || [], manifest.posters || []);
  await Promise.all([400, 500, 600, 700, 800, 900].map((w) => document.fonts.load(`${w} 40px Pretendard`)));
  await document.fonts.ready;
  for (const s of slides) if (s.appendix) qaFit(s.el);
  // 그림을 미리 풀어 두되, 느린 그림 하나 때문에 시작이 막히지 않게 한다
  const images = [...stage.querySelectorAll('img')];
  let decoded = 0;
  const tick = () => progress(0.4 + ((decoded += 1) / images.length) * 0.6);
  await Promise.race([
    Promise.allSettled(images.map((img) => img.decode().then(tick, tick))),
    new Promise((r) => setTimeout(r, 4000)),
  ]);
  progress(1);
}

// 질의응답 부록: slides/appendix.json 의 문답을 같은 틀로 그려 본편 뒤에 붙인다.
// 읽지 못해도 본편은 그대로 돈다.
async function loadAppendix() {
  let data;
  try {
    const r = await fetch('slides/appendix.json', { cache: 'no-store' });
    if (!r.ok) return;
    data = await r.json();
  } catch (e) {
    console.error('[deck] 질의응답 부록을 읽지 못했습니다', e);
    return;
  }
  for (const item of data.items || []) {
    const el = qaSlide(item, data.bg, slides.find((s) => s.id === item.ref));
    stage.appendChild(el);
    slides.push({ no: item.id, id: `qa:${item.id}`, title: item.q, bg: '#eef0fb', appendix: true, el, tl: null, stops: null });
  }
}

// 영상 자리(Figma에서 영상 채움이던 노드)는 그림으로 들어온다.
// assets/video/<노드 id>.mp4 가 있으면(build.mjs 가 manifest에 적는다) 영상으로 바꾸고, 없으면 그림 그대로 둔다.
// plan의 video 에 적힌 영상은 저절로 돌지 않는다. 적힌 단계로 한 걸음 넘어올 때 무대 전체로 커지며 소리와 함께
// 한 번 재생되고(재생 단추가 그때 사라진다), 끝나면 제자리로 돌아온다.
// 나머지 영상(표지)은 장에 들어오면 소리 없이 반복 재생된다.
const CUES = Object.assign({}, ...Object.values(PLAN).map((p) => p.video || {}));
const homes = new WeakMap(); // 누르면 재생되는 영상의 제자리(커졌다가 돌아올 곳)
const moves = new WeakMap(); // 그 영상이 커지거나 돌아오는 움직임
let quiet = false; // 다른 화면을 따라 재생하는 중이면 소리를 내지 않는다(같은 방의 여러 화면이 함께 울리지 않게)

function hookVideos(available, posters) {
  for (const img of stage.querySelectorAll('img[data-video]')) {
    const name = img.dataset.i.replace(/[:;]/g, '-');
    if (!available.includes(name)) continue;
    const src = `assets/video/${name}.mp4`;
    const video = document.createElement('video');
    video.className = img.className;
    // 그림은 그림자까지 담은 크기일 수 있어서, 영상은 Figma 노드의 제 자리 · 모서리 · 그림자(data-vstyle)로 놓는다
    video.style.cssText = img.dataset.vstyle || img.style.cssText;
    const sameBox = video.style.width === img.style.width && video.style.height === img.style.height;
    video.style.objectFit = 'cover';
    video.dataset.i = img.dataset.i;
    if (img.dataset.n) video.dataset.n = img.dataset.n;
    const cue = CUES[img.dataset.i];
    if (cue) video.dataset.playStep = String(cue.step);
    else video.dataset.autoplay = '1';
    // 뜨기 전에 보일 첫 장면: 따로 넣어 둔 .jpg, 없으면 자리가 같은 그림
    if (posters.includes(name)) video.poster = `assets/video/${name}.jpg`;
    else if (sameBox) video.poster = img.src;
    video.muted = true;
    video.loop = !cue;
    video.playsInline = true;
    video.preload = 'auto';
    video.src = src;
    img.replaceWith(video);
    if (cue) {
      const st = video.style;
      homes.set(video, { left: st.left, top: st.top, width: st.width, height: st.height, borderRadius: st.borderRadius || '0px' });
      video.addEventListener('ended', () => shrink(video));
      // 재생 단추. 영상 위에 겹쳐 두고, 움직임은 그 장의 연출(slides/custom)이 맡는다
      const badge = document.createElement('div');
      badge.className = 'vplay';
      badge.setAttribute('aria-hidden', 'true');
      for (const k of ['left', 'top', 'width', 'height']) badge.style[k] = video.style[k];
      video.after(badge);
    }
  }
}

// 장의 타임라인을 만든다. 연출이 stop()을 부른 자리마다 멈춘다.
function prepare(s) {
  if (s.tl) return;
  let tl = gsap.timeline({ paused: true });
  let stops = [];
  const all = (q) => [...s.el.querySelectorAll(q)];
  const ctx = {
    gsap,
    tl,
    el: s.el,
    preview: PREVIEW,
    $: (q) => s.el.querySelector(q),
    $: all,
    node: (id) => s.el.querySelector(`[data-i="${id}"]`),
    named: (name) => all('[data-n]').filter((e) => e.dataset.n === name),
    // 멈출 자리. 시각을 주지 않으면 지금까지 얹은 움직임의 끝이다
    stop: (at) => stops.push(at === undefined ? tl.duration() : at),
    // 앞 장을 끝 상태로 잠깐 돌려놓고 읽게 해 준다(연계 연출이 앞 장 모습에서 이어 가려고 쓴다)
    prevAtEnd: (fn) => {
      const before = slides[slides.indexOf(s) - 1];
      if (!before) return;
      prepare(before);
      const at = before.tl.time();
      before.tl.pause(before.stops[before.stops.length - 1]);
      try {
        fn(before.el);
      } finally {
        before.tl.pause(at);
      }
    },
  };
  const plan = PLAN[s.id] || {};
  try {
    if (s.appendix) qaTimeline(ctx);
    else if (plan.build) plan.build(ctx);
    else auto(ctx, plan);
  } catch (e) {
    // 연출이 깨져도 장은 다 보이게 한다: 끝 상태로 그려 놓고 연출을 버린다
    console.error(`[deck] ${s.no}쪽 연출을 만들다 실패했습니다`, e);
    tl.progress(1).kill();
    tl = gsap.timeline({ paused: true });
    stops = [];
  }
  const end = tl.duration();
  stops.sort((a, b) => a - b);
  if (!stops.length || stops[stops.length - 1] < end - 0.001) stops.push(end);
  s.tl = tl;
  s.stops = stops;
}

// 진행 중이던 움직임을 끝 상태로 정리한다
function settle() {
  if (segment) {
    segment.kill();
    segment = null;
    const s = slides[state.index];
    if (s) s.tl.pause(s.stops[state.step]);
  }
  if (fade) fade.progress(1);
}

function hide(s) {
  s.el.classList.remove('on');
  gsap.set(s.el, { clearProps: 'opacity,zIndex' });
  if (s.tl) s.tl.pause(0);
  for (const v of s.el.querySelectorAll('video')) {
    v.pause();
    shrink(v, true);
  }
}

// 누르면 재생되는 영상을 지금 단계에 맞춘다.
//   forward  그 단계로 방금 한 걸음 넘어왔다 → 무대 전체로 키우고 처음부터 한 번 재생한다
//            커져서 재생하던 중에 다음 단계로 넘어갔다 → 멈추고 제자리로 돌린다
//   그 앞 단계에 있으면 첫 장면으로 되돌려 제자리에 멈추고, 건너뛰어 들어온 경우에는 건드리지 않는다
function cueVideos(s, forward) {
  for (const v of s.el.querySelectorAll('video[data-play-step]')) {
    const at = Number(v.dataset.playStep);
    if (state.step < at) {
      v.pause();
      v.currentTime = 0;
      shrink(v, true);
    } else if (forward && state.step === at) {
      v.currentTime = 0;
      playLoud(v);
      grow(v);
    } else if (forward && v.classList.contains('full')) {
      v.pause();
      shrink(v);
    }
  }
}

// 소리를 내며 재생한다. 미리보기와 따라가는 화면은 소리 없이 재생한다.
// 한 번도 누르지 않은 창은 브라우저가 소리 나는 재생을 막는다. 그때는 소리 없이라도 재생한다
function playLoud(v) {
  v.muted = PREVIEW || quiet;
  v.play().catch((e) => {
    if (v.muted || !e || e.name !== 'NotAllowedError') return;
    console.warn('[deck] 브라우저가 소리를 막아 영상을 소리 없이 재생합니다. 이 창을 한 번 누른 뒤에는 소리가 납니다.');
    v.muted = true;
    v.play().catch(() => {});
  });
}

// 무대 전체(1920×1080)로 키운다. 화면 비율이 16:9가 아니라 남는 띠는 검게 칠한다
function grow(v) {
  if (!homes.has(v)) return;
  if (moves.has(v)) moves.get(v).kill();
  v.classList.add('full');
  moves.set(v, gsap.to(v, { left: 0, top: 0, width: W, height: H, borderRadius: 0, duration: 0.6, ease: 'power3.inOut' }));
  gsap.to(viewport, { backgroundColor: '#000', duration: 0.6, ease: 'power1.out', overwrite: true });
}

// 제자리로 돌린다. instant 면 움직임 없이 바로
function shrink(v, instant) {
  const home = homes.get(v);
  if (!home || !v.classList.contains('full')) return;
  if (moves.has(v)) moves.get(v).kill();
  const done = () => {
    v.classList.remove('full');
    moves.delete(v);
  };
  if (instant) {
    gsap.set(v, home);
    gsap.killTweensOf(viewport);
    gsap.set(viewport, { clearProps: 'backgroundColor' });
    done();
    return;
  }
  moves.set(v, gsap.to(v, { ...home, duration: 0.5, ease: 'power3.inOut', onComplete: done }));
  const s = slides[state.index];
  gsap.to(viewport, {
    backgroundColor: s ? s.bg : '#eef0fb',
    duration: 0.5,
    ease: 'power1.in',
    overwrite: true,
    onComplete: () => gsap.set(viewport, { clearProps: 'backgroundColor' }),
  });
}

function playTo(s, time) {
  segment = s.tl.tweenTo(time, {
    ease: 'none',
    onComplete: () => {
      segment = null;
    },
  });
}

function show(index, { step = 0, instant = false, back = false } = {}) {
  if (!slides.length) return;
  index = Math.max(0, Math.min(slides.length - 1, index));
  // 본편에서 부록으로 건너갈 때 돌아올 자리를 적어 둔다
  if (index >= mainCount && state.index >= 0 && state.index < mainCount) resume = { index: state.index, step: state.step };
  settle();
  const next = slides[index];
  const prev = slides[state.index];
  prepare(next);
  const last = next.stops.length - 1;
  const target = step === 'last' ? last : Math.max(0, Math.min(last, step));
  const still = instant || (PREVIEW && !LIVE);
  // 앞 장과 이어지는 장(plan의 linked)은 바로 앞 장에서 넘어올 때만 이어서 재생한다.
  // 다른 장에서 건너오면 앞 장의 잔상이 보이면 안 되므로 끝 상태로 보여 준다.
  const linked = !!(PLAN[next.id] || {}).linked;
  const carry = linked && !still && !back && !!prev && prev === slides[index - 1];
  const animate = !still && !back && target === 0 && (!linked || carry);

  next.tl.pause(animate ? 0 : next.stops[target]);
  next.el.classList.add('on');
  if (prev && prev !== next) {
    if (still || carry) {
      hide(prev);
    } else {
      gsap.set(next.el, { zIndex: 2, opacity: 0 });
      fade = gsap.timeline({
        onComplete: () => {
          hide(prev);
          gsap.set(next.el, { clearProps: 'opacity,zIndex' });
          fade = null;
        },
      });
      fade.to(next.el, { opacity: 1, duration: 0.35, ease: 'power1.out' });
    }
  }
  state.index = index;
  state.step = target;
  if (animate && next.stops[0] > 0) playTo(next, next.stops[0]);
  if (!PREVIEW || LIVE)
    for (const v of next.el.querySelectorAll('video[data-autoplay]')) {
      v.currentTime = 0;
      v.play().catch(() => {});
    }
  // 누르면 재생되는 영상은 장에 들어올 때 늘 첫 장면에 멈춰 있다
  for (const v of next.el.querySelectorAll('video[data-play-step]')) {
    v.pause();
    v.currentTime = 0;
    shrink(v, true);
  }
  after();
}

function next() {
  const s = slides[state.index];
  if (!s) return;
  settle(); // 재생 중이면 그 단계를 끝내고 이어서 넘어간다
  if (state.step < s.stops.length - 1) {
    state.step += 1;
    playTo(s, s.stops[state.step]);
    cueVideos(s, true);
    after();
  } else if (state.index < slides.length - 1 && state.index !== mainCount - 1) {
    // 본편 마지막 장에서는 부록으로 넘어가지 않는다. 부록 안에서는 다음 문답으로 간다
    show(state.index + 1);
  }
}

// 부록에서 발표하던 자리로 돌아간다
function backToMain() {
  if (resume) show(resume.index, { step: resume.step, instant: true });
  else show(mainCount - 1, { step: 'last', instant: true });
}

function prev() {
  const s = slides[state.index];
  if (!s) return;
  settle();
  if (state.step > 0) {
    state.step -= 1;
    s.tl.pause(s.stops[state.step]);
    cueVideos(s, false);
    after();
  } else if (state.index === mainCount && resume) {
    backToMain(); // 부록 첫 장에서 뒤로 가면 발표하던 자리다
  } else if (state.index > 0) {
    show(state.index - 1, { step: 'last', back: true });
  }
}

// 다른 화면(청중 창 · 발표자)의 상태를 따라간다.
// 한 걸음 앞으로 간 것이면 같은 연출을 재생하고, 그 밖의 이동은 바로 맞춘다.
function follow(to) {
  const s = slides[state.index];
  if (!s || !to) return;
  const index = Math.max(0, Math.min(slides.length - 1, Number(to.index) || 0));
  const step = Math.max(0, Number(to.step) || 0);
  if (index === state.index && step === state.step) return;
  const nextStep = index === state.index && step === state.step + 1;
  const nextSlide = index === state.index + 1 && step === 0 && state.step === s.stops.length - 1;
  if (nextStep || nextSlide) {
    quiet = true; // 따라 넘길 때 재생하는 영상은 소리를 내지 않는다
    try {
      next();
    } finally {
      quiet = false;
    }
  } else if (step === 0 && index !== state.index - 1) show(index, { step: 0 });
  else show(index, { step, instant: true });
}

function snapshot() {
  const s = slides[state.index];
  return {
    t: 'state',
    index: state.index,
    step: state.step,
    steps: s ? s.stops.length - 1 : 0,
    total: mainCount, // 본편 장 수
    extra: slides.length - mainCount, // 부록 장 수
    qa: s && s.appendix ? s.no : '', // 부록을 보는 중이면 그 번호(A1…)
    atStart: state.index === 0 && state.step === 0,
    atEnd: !!s && state.step === s.stops.length - 1 && (state.index === mainCount - 1 || state.index === slides.length - 1),
    no: s ? s.no : '',
    relay: relay.on,
    live: relay.live(),
    black: !blackout.hidden,
    full: !!document.fullscreenElement,
    // 청중 창인지. 같은 브라우저의 혼자 보기 탭도 발표자 창의 안부에 답하므로, 발표자 창은 이 값으로 가려 듣는다
    aud: AUDIENCE,
  };
}

const channel = PREVIEW || PRINT ? null : new BroadcastChannel('pokeclip-deck');

function emit() {
  const snap = snapshot();
  if (channel) channel.postMessage(snap);
  for (const fn of listeners) fn(snap);
}

function after() {
  const s = slides[state.index];
  viewport.style.setProperty('--bg', s.bg);
  if (!PREVIEW) history.replaceState(null, '', `#/${s.no}${state.step ? `/${state.step}` : ''}`);
  emit();
}

// ── 화면 비춤 ────────────────────────────────────────────────
// 발표자 창이 getDisplayMedia로 잡은 스트림을 그대로 넘겨받는다(같은 출처 창끼리 객체 전달).
const relay = {
  on: false,
  stream: null,
  live() {
    const track = this.stream && this.stream.getVideoTracks()[0];
    return !!track && track.readyState === 'live';
  },
  attach(stream) {
    // 같은 공유가 이미 붙어 살아 있으면 다시 붙이지 않는다. 다시 붙이면 영상이 잠깐 비면서 검게 깜빡인다
    if (stream === this.stream && this.live()) {
      emit();
      return;
    }
    this.stream = stream;
    relayVideo.srcObject = stream;
    relayVideo.play().catch(() => {});
    const track = stream.getVideoTracks()[0];
    if (track) {
      track.addEventListener('ended', () => {
        this.stream = null;
        relayVideo.srcObject = null;
        this.show(false);
      });
    }
    emit();
  },
  show(on) {
    on = !!on;
    if (on === this.on) {
      emit();
      return;
    }
    this.on = on;
    gsap.killTweensOf(relayBox);
    if (on) {
      relayBox.hidden = false;
      relayBox.classList.toggle('lost', !this.live());
      gsap.fromTo(relayBox, { opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1, duration: 0.45, ease: 'power2.out' });
    } else {
      gsap.to(relayBox, {
        opacity: 0,
        duration: 0.3,
        ease: 'power1.in',
        onComplete: () => {
          relayBox.hidden = true;
        },
      });
    }
    emit();
  },
};

function toggleBlackout(on) {
  blackout.hidden = on === undefined ? !blackout.hidden : !on;
  emit();
}

function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else enterFullscreen();
}

function enterFullscreen() {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
}

const commands = {
  next,
  prev,
  goto: (index, step = 0) => show(index, { step }),
  // 부록의 문답을 번호(A1…)로 띄운다
  qa: (no) => {
    const index = slides.findIndex((s) => s.appendix && s.no === no);
    if (index >= 0) show(index);
  },
  resume: backToMain,
  black: toggleBlackout,
  relay: (on) => relay.show(on),
};

// 글자 단축키는 글자로도, 자판 자리(code)로도 받는다.
// 한글 입력 상태에서는 글자가 ㅠ · ㅂ 처럼 오고, 자판 배열이 다르면 자리가 다르게 오기 때문이다
const letter = (e, ch) => e.code === `Key${ch}` || (e.key || '').toUpperCase() === ch;

function fromHash() {
  const m = location.hash.match(/^#\/([A-Za-z]?\d+)(?:\/(\d+))?/);
  if (!m) return null;
  const index = slides.findIndex((s) => s.no === m[1]);
  return index < 0 ? null : { index, step: Number(m[2] || 0) };
}

function bind() {
  let digits = '';
  let digitTimer = 0;
  const showDigits = () => {
    digitsBox.textContent = digits;
    digitsBox.hidden = !digits;
    clearTimeout(digitTimer);
    if (digits)
      digitTimer = setTimeout(() => {
        digits = '';
        showDigits();
      }, 3000);
  };

  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    // 청중 창 첫 화면이 떠 있는 동안 Enter · Space는 장을 넘기지 않고 안내로 간다.
    // 초점이 안내의 단추에 있으면 그 단추가 눌리고(브라우저 기본 동작), 아니면 전체 화면이 된다
    if (!hint.hidden && (k === 'Enter' || k === ' ')) {
      if (!e.target.closest?.('#hint button')) {
        e.preventDefault();
        enterFullscreen();
      }
      return;
    }
    if (/^\d$/.test(k)) {
      digits += k;
      showDigits();
      return;
    }
    if (k === 'Enter' && digits) {
      show(Math.min(Number(digits), mainCount) - 1);
      digits = '';
      showDigits();
      return;
    }
    if (k === 'Escape') {
      digits = '';
      showDigits();
      if (slides[state.index] && slides[state.index].appendix) backToMain();
      return;
    }
    if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(k)) next();
    else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(k)) prev();
    else if (k === 'Home') show(0);
    else if (k === 'End') show(mainCount - 1);
    else if (letter(e, 'B') || k === '.') toggleBlackout();
    else if (letter(e, 'F')) toggleFullscreen();
    else return;
    e.preventDefault();
  });

  stage.addEventListener('click', (e) => {
    const link = e.target.closest('[data-href]');
    if (link) {
      window.open(link.dataset.href, '_blank', 'noopener');
      return;
    }
    if (e.target.closest('a')) return;
    next();
  });

  channel.onmessage = ({ data }) => {
    if (!data) return;
    if (data.t === 'hello') emit();
    else if (data.t === 'cmd' && commands[data.cmd]) commands[data.cmd](...(data.args || []));
  };

  addEventListener('hashchange', () => {
    const h = fromHash();
    if (h && (h.index !== state.index || h.step !== state.step)) show(h.index, { step: h.step, instant: true });
  });

  let windowed = false; // 「창 그대로 보기」를 골랐다(연습할 때)
  const hintFull = document.getElementById('hint-full');
  const showHint = () => {
    hint.hidden = !AUDIENCE || windowed || !!document.fullscreenElement;
    // 「전체 화면」 단추에 초점을 두어 Enter 한 번으로도 되게 한다
    if (!hint.hidden) hintFull.focus({ preventScroll: true });
  };
  document.addEventListener('fullscreenchange', () => {
    showHint();
    emit();
  });
  if (AUDIENCE) {
    // 창을 프로젝터로 옮긴 뒤 아무 데나 눌러도 되게, 「창 그대로 보기」만 빼고 안내 전체가 전체 화면 단추다
    hint.addEventListener('click', (e) => {
      if (e.target.closest('#hint-skip')) {
        windowed = true;
        hint.hidden = true;
        return;
      }
      enterFullscreen();
    });
    showHint();
  }

  // 혼자 보는 화면에서 실수로 검은 화면이 되면 눌러서 되돌릴 수 있게 한다
  if (SOLO) blackout.addEventListener('click', () => toggleBlackout(false));

  // 가만히 두면 커서를 숨긴다
  let idle = 0;
  addEventListener('mousemove', () => {
    document.body.classList.remove('idle');
    clearTimeout(idle);
    idle = setTimeout(() => document.body.classList.add('idle'), 2500);
  });

  // 발표 중 화면이 꺼지지 않게 한다
  const wake = () => {
    if (document.visibilityState === 'visible' && navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {});
  };
  document.addEventListener('visibilitychange', wake);
  wake();
}

const ready = (async () => {
  if (PRINT) {
    await load();
    const { build } = await import('./print.js');
    await build({ slides, mainCount, prepare, steps: query.has('steps'), appendix: query.has('appendix') });
    document.documentElement.classList.add('ready');
    return;
  }
  fit();
  addEventListener('resize', fit);
  await load();
  if (!PREVIEW) bind();
  const h = fromHash();
  show(h ? h.index : 0, { step: h ? h.step : 0, instant: true });
  document.documentElement.classList.add('ready');
  // 혼자 보는 화면의 겉(조작 띠 · 장 목록 · 따라가기)은 엔진이 준비된 뒤에 얹는다. 실패해도 슬라이드는 그대로 넘어간다.
  if (SOLO)
    import('./viewer.js')
      .then((m) => m.start(window.deck))
      .catch((e) => console.error('[deck] 조작 띠를 띄우지 못했습니다', e));
})();

window.deck = {
  ready,
  slides,
  next,
  prev,
  show: (index, step = 0, instant = false) => show(index, { step, instant }),
  follow,
  fullscreen: toggleFullscreen,
  state: snapshot,
  // 발표자 창이 직접 부르는 명령 창구(같은 출처 창끼리는 채널보다 이쪽이 확실하다)
  command: (cmd, ...args) => {
    if (commands[cmd]) commands[cmd](...args);
  },
  relay,
  on: (fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
};
