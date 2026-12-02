// 메일 556통, 그리고 지스타 현장 — 자동 연출에 「누르면 재생되는 영상」을 더한다.
//
//   들어올 때    머리글, 가운데 영상(첫 장면에 멈춰 있고 재생 단추가 떠 있다), 사진 셋, 15명 카드
//   한 번 누르면  재생 단추가 사라지고 영상이 무대 전체로 커져 소리와 함께 처음부터 끝까지 한 번 재생된다
//                (반복하지 않는다). 끝나면 제자리로 돌아오고, 재생 중에 또 누르면 멈추고 돌아온다
//   또 누르면    생방송 채팅 반응
//   또 누르면    메일 숫자와 지스타 이후
//
// 영상을 실제로 재생 · 정지하고 키우는 것은 엔진이다(plan.js 의 video: 몇 번째 단계에서 재생할지).
// 여기서는 그 단계가 생기도록 재생 단추의 움직임만 얹는다. 인쇄 화면과 「다음」 미리보기에는
// 영상도 재생 단추도 없어서 그 단계는 길이 0으로 남는다(단계 번호는 어느 화면에서나 같다).
import { auto } from '../../js/auto.js';

export default (ctx) => {
  const { tl } = ctx;
  const badge = ctx.el.querySelector('.vplay');
  auto(ctx, {
    stepOf: (it) => (it.y >= 890 ? 3 : it.y >= 810 ? 2 : 0),
    // 가운데 영상이 먼저 뜨고, 사진이 양옆에서 던져지듯 올라온 뒤 15명 카드가 나온다
    at: (it, time, base) => {
      if (it.y >= 810) return time;
      if (it.kind === 'i' && it.y < 250) return 0.35; // 제목 사이의 지스타 로고: 제목 글자가 그 자리에 올 때
      if (it.kind === 'i' && it.w >= 800) return base; // 가운데 영상
      if (it.kind === 'i') return base + 0.35 + (it.cx < 960 ? (it.y < 400 ? 0 : 0.18) : 0.36); // 사진 셋
      return base + 1.05; // 15명 카드
    },
    lead: {
      0: (time) => {
        if (badge) tl.from(badge, { autoAlpha: 0, scale: 0.6, duration: 0.4, ease: 'back.out(2)' }, time + 0.3);
        return 0;
      },
      1: (time) => {
        if (!badge) return 0;
        tl.to(badge, { autoAlpha: 0, scale: 1.3, duration: 0.3, ease: 'power2.in' }, time);
        return 0.3;
      },
    },
  });
};
