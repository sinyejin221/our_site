import { createClient } from '@supabase/supabase-js';

/**
 * 서버 전용 Supabase 클라이언트 반환.
 * 환경 변수가 없을 때(로컬 테스트 모드) null을 반환하여 메모리 저장소 폴백을 허용한다.
 */
export function getSupabaseAdmin() {
  const url = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return null;
  }
  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
}

/**
 * 테스트·미리보기용 인메모리 기본 데이터 (PRD 4절 가정 척도 및 예시 교육 영상)
 */
export const memoryStore = {
  users: new Map(),
  consents: [],
  scales: [
    {
      id: 'demo-phq9-v1',
      title: '우울 선별 테스트 척도 (가정: 원척도 PHQ-9 기준 — 한국어판 확인 필요)',
      description: '최근 2주간의 상태를 점검하기 위한 테스트용 척도입니다. 진단이 아닌 자기이해용 참고 정보입니다.',
      citation: '가정: Kroenke, Spitzer, & Williams (2001) 원척도 기준 — 한국어판 타당화 논문 확인 필요',
      version: 'scale-v1',
      min_val: 0,
      max_val: 3,
      questions: [
        { index: 1, text: '일 또는 여가 활동을 하는 데 흥미나 즐거움을 느끼지 못함', is_crisis_item: false },
        { index: 2, text: '기분이 가라앉거나, 우울하거나, 희망이 없음', is_crisis_item: false },
        { index: 3, text: '잠이 들거나 계속 잠을 자는 것이 어려움, 또는 잠을 너무 많이 잠', is_crisis_item: false },
        { index: 4, text: '피곤하다고 느끼거나 기운이 거의 없음', is_crisis_item: false },
        { index: 5, text: '입맛이 없거나 과식을 함', is_crisis_item: false },
        { index: 6, text: '자신을 부정적으로 봄 — 혹은 자신이 실패자라고 느끼거나 자신 또는 가족을 실망시킴', is_crisis_item: false },
        { index: 7, text: '신문을 읽거나 텔레비전 보는 것과 같은 일에 집중하는 것이 어려움', is_crisis_item: false },
        { index: 8, text: '다른 사람들이 주목할 정도로 너무 느리게 움직이거나 말을 함, 또는 너무 안절부절못함', is_crisis_item: false },
        { index: 9, text: '자신이 죽는 것이 더 낫다고 생각하거나 어떤 식으로든 자신을 해칠 것이라고 생각함', is_crisis_item: true }
      ],
      scoring_rule: {
        method: 'sum',
        reverse_items: [],
        crisis_rule: { item_indices: [9], item_threshold: 1, total_threshold: 20 }
      },
      is_active: true
    },
    {
      id: 'demo-reverse-v1',
      title: '역문항 채점 검증용 테스트 척도 (가정: 5점 리커트)',
      description: '역문항(2번) 채점 로직을 검증하기 위한 테스트용 척도입니다.',
      citation: '미정(확인 필요)',
      version: 'scale-v1',
      min_val: 1,
      max_val: 5,
      questions: [
        { index: 1, text: '오늘 전반적으로 마음의 여유가 있었다.', is_crisis_item: false },
        { index: 2, text: '(역문항) 사소한 일에도 쉽게 긴장하거나 예민해졌다.', is_crisis_item: false },
        { index: 3, text: '주변 사람과 편안하게 대화를 나눌 수 있었다.', is_crisis_item: false }
      ],
      scoring_rule: {
        method: 'mean',
        reverse_items: [2],
        crisis_rule: { item_indices: [], item_threshold: 1, total_threshold: null }
      },
      is_active: true
    }
  ],
  responses: [],
  deep_questions: [],
  education_videos: [
    {
      id: 'vid-1',
      topic: '우울',
      title: '1분 마음돌봄: 무기력할 때 작은 행동 시작하기',
      video_url: 'https://example.com/videos/depression-1min.mp4',
      duration_sec: 60,
      is_published: true
    },
    {
      id: 'vid-2',
      topic: '불안',
      title: '1분 호흡법: 긴장이 높아질 때 4-4-4 호흡',
      video_url: 'https://example.com/videos/anxiety-breathing.mp4',
      duration_sec: 60,
      is_published: true
    },
    {
      id: 'vid-3',
      topic: '수면',
      title: '1분 수면위생: 잠들기 전 스크린 줄이기',
      video_url: 'https://example.com/videos/sleep-hygiene.mp4',
      duration_sec: 60,
      is_published: true
    }
  ],
  shared_results: []
};
