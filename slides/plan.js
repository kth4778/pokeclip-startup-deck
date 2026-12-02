// 장별 연출 계획. 열쇠는 Figma 슬라이드 id라서, 장을 끼워 넣어 쪽 번호가 밀려도 그대로 맞는다.
//
//   build   손으로 쓴 연출(slides/custom/*.js)
//   linked  앞 장과 이어지는 장. 바로 앞 장에서 넘어올 때 겹침 없이 바뀌며 연출이 이어진다
//   video   누르면 재생되는 영상 { 노드 id: { step: 몇 번째 클릭에 재생할지 } }. 저절로 돌지 않고 한 번만 재생된다.
//           재생하는 동안 무대 전체로 커지고 소리가 나며, 끝나면 제자리로 돌아온다.
//           여기 없는 영상(표지)은 장에 들어오면 소리 없이 반복 재생된다
//   그 밖   자동 연출(js/auto.js)에 주는 옵션. 여기 없는 장은 옵션 없이 자동 연출이 돈다.
//
// stepOf 는 요소가 몇 번째 클릭에 나올지 돌려준다(0 = 장에 들어올 때).
// 좌표는 1920×1080 기준이고, it.cx · it.cy 는 요소의 가운데다.
import bgm from './custom/bgm.js';
import closing from './custom/closing.js';
import compare from './custom/compare.js';
import { photos as ivPhotos } from './custom/interview.js';
import gstar from './custom/gstar.js';
import market from './custom/market.js';
import origin from './custom/origin.js';
import steps from './custom/steps.js';
import system from './custom/system.js';
import tensteps from './custom/tensteps.js';

export const PLAN = {
  // 표지 — 연출 없이 처음부터 다 보인다(모니터 안 영상만 재생)
  '128:40': { build: () => {} },

  // PokeClip을 시작한 계기(손으로 쓴 장 O1) — 제목 · ① 일주일 기다림(D+1→D+7) → ② → ③ → ④와 맺음 띠. 지금 카드만 파란 테두리
  'origin:story': { build: origin },

  // 목차 — 왼쪽 단을 다 읽고 오른쪽 단으로
  '128:69': { order: 'cols' },

  // 스트리밍 시장은 커지고 있습니다
  '128:156': { build: market },

  // 쇼츠도 영상도, 점점 더 많이 봅니다 — 왼쪽 카드 → 오른쪽 카드
  '128:91': { stepOf: (it) => (it.cx < 960 ? 0 : 1) },

  // 편집자가 공통으로 겪는 세 가지 불편함 — 카드 하나씩
  '128:273': { stepOf: (it) => (it.cx < 660 ? 0 : it.cx < 1250 ? 1 : 2) },

  // 설문만의 이야기가 아닙니다 — 인용 → 기사 캡처
  '128:342': { stepOf: (it) => (it.y >= 560 ? 1 : 0) },

  // 쇼츠 하나에 열 단계, 7시간이 걸립니다 — Figma 단계 카드 안에 아이콘 · 이름 · 시간. 열 단계(왼쪽부터 한 장씩) → 합계와 인터뷰 → 맺음
  '128:389': { build: tensteps },

  // 열 단계가 세 단계로 줄어듭니다 — 앞 장과 이어지는 연계 연출. 넘기면 단계 카드가 통째로 날아가 세 덩어리로 모이고, 한 번 더 누르면 세 단계 카드와 결론 띠가 나온다(아래쪽은 Figma 대신 덱 모양으로 다시 그린다)
  '128:575': { build: steps, linked: true },

  // 배경음악만 빼고 올립니다 — 지금까지 → PokeClip의 여섯 갈래(토글 모두 켜짐) → 배경음악 토글이 꺼지고 맺음
  '128:658': { build: bgm },

  // 방송 중에도 쇼츠를 올릴 수 있습니다 — 흐름 ①~⑤를 차례로
  '128:707': {
    perItem: true,
    stepOf: (it) => {
      if (it.y >= 950) return 6;
      if (it.h >= 500 || it.cx < 270 || it.y < 200) return 0;
      if (it.y < 300) return 1;
      if (it.y < 400) return 2;
      if (it.y < 660) return 3;
      if (it.y < 840) return 4;
      return 5;
    },
  },

  // 송출부터 게시까지 직접 만들었습니다 — 두 입력이 선을 따라 웹 편집기에서 만나 렌더 → 게시 → 기술 기반 줄
  '267:3': { build: system },

  // (옛) 송출부터 게시까지 — 다섯 구간 → 맺음. 2026-11-25부터 Figma에서 건너뛰기
  '133:7': { stepOf: (it) => (it.y >= 840 ? 1 : 0) },

  // 경쟁 서비스 4곳과 기능을 비교했습니다 — 경쟁사 칸 → PokeClip 열(로고 · 이름 · 표시 · 아래 메모까지)
  // 부제를 빼고 「여러 SNS에 게시」 줄을 더한다(custom/compare.js). 연출은 그대로
  '128:837': { build: compare },

  // (옛) 중간점검 의견을 이렇게 반영했습니다 — 질문 하나씩. 2026-11-25부터 Figma 행에서 빠짐
  '128:1001': { stepOf: (it) => (it.y >= 740 ? 2 : it.y >= 500 ? 1 : 0) },

  // 메일 556통, 그리고 지스타 현장 — 현장 영상(멈춤)과 사진 · 15명 → 영상 재생 → 생방송 채팅 반응 → 메일 숫자와 지스타 이후
  // 가운데 영상은 한 번 눌러야 재생되고, 끝까지 한 번만 돈다
  '181:5': { build: gstar, video: { '185:3': { step: 1 } } },

  // 지스타 현장 인터뷰(손으로 쓴 장 G1) — 스트리머 사진 일곱 → 원래 지스타 장 구성(사진 셋 · 영상 · 15명 · 채팅 · 메일 숫자)
  // → 영상이 무대 가득 커져 재생 → (보고 돌아와서) 생방송 채팅 → 메일 숫자와 지스타 이후.
  // 같은 영상(185:3)을 쓰는 옛 지스타 장(181:5)보다 뒤에 적어야 이 단계가 이긴다
  'iv:photos': { build: ivPhotos, video: { '185:3': { step: 2 } } },

  // 무료로 시작해 1년 안에 유료 전환 — 길이 왼쪽에서 그려지며 이정표가 차례로 → 요금 → 맺음
  // 가로 길이 끝까지 가면 오르막이 이어서 그려지고, 길이 다 닿은 뒤에 로켓 탄 포키가 나온다
  '128:931': {
    order: 'x',
    stepOf: (it) => (it.y >= 930 ? 2 : it.y >= 700 ? 1 : 0),
    at: (it, time, base) => {
      if (it.kind === 'v' && it.h >= 300) return base + 0.75; // 오르막 길(가로 길이 끝나갈 때 이어서)
      if (it.kind === 'i' && it.h >= 300) return base + 1.6; // 로켓 탄 포키(길이 다 닿은 뒤)
      return time;
    },
  },

  // 마무리 — 시안판 16-1 구성. 왼쪽 기능 세 가지, 오른쪽 중간점검 의견 반영 카드 13장이 끝없이 돈다(클릭 없음)
  '128:1118': { build: closing },
};
