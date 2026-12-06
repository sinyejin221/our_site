/**
 * 심리 척도 입력 검증, 역채점, 합계/평균 채점 및 위기 문항 판정 엔진.
 * PRD.md 4절 손계산 규칙 및 FR-2, FR-13 구현.
 */

export const CRISIS_CONTACTS = {
  notice: '진단이 아닌 자기이해용 참고 정보입니다. 지금 많이 힘들거나 위기 상황이라면 즉시 아래 전문 기관에 도움을 요청하세요.',
  contacts: [
    { name: '자살예방 상담전화', number: '109', note: '24시간 무료 상담' },
    { name: '정신건강 위기상담전화', number: '1577-0199', note: '24시간 상담' },
    { name: '교내 학생상담센터 / 지역 정신건강복지센터', number: '기관별 문의', note: '대면·비대면 상담 연계' }
  ]
};

/**
 * 응답 배열을 검증하고 역채점·총점·위기 여부를 계산한다.
 * @param {object} scale - 척도 정의 ({ min_val, max_val, questions, scoring_rule })
 * @param {number[]} rawAnswers - 문항별 원응답 배열
 * @returns {{ processedAnswers: number[], totalScore: number, isCrisis: boolean }}
 */
export function scoreScale(scale, rawAnswers) {
  if (!scale || !Array.isArray(scale.questions) || scale.questions.length === 0) {
    throw new Error('유효하지 않은 척도 정의입니다.');
  }
  if (!Array.isArray(rawAnswers) || rawAnswers.length !== scale.questions.length) {
    throw new Error(`문항 수(${scale.questions.length})와 응답 수(${Array.isArray(rawAnswers) ? rawAnswers.length : 0})가 일치하지 않습니다.`);
  }

  const minVal = Number(scale.min_val);
  const maxVal = Number(scale.max_val);
  const rule = scale.scoring_rule || {};
  const reverseSet = new Set(Array.isArray(rule.reverse_items) ? rule.reverse_items : []);
  const method = rule.method === 'mean' ? 'mean' : 'sum';

  const processedAnswers = rawAnswers.map((ans, idx) => {
    if (typeof ans !== 'number' || !Number.isInteger(ans) || Number.isNaN(ans)) {
      throw new Error(`${idx + 1}번 문항 응답이 정수가 아닙니다.`);
    }
    if (ans < minVal || ans > maxVal) {
      throw new Error(`${idx + 1}번 문항 응답(${ans})이 허용 범위(${minVal}~${maxVal})를 벗어났습니다.`);
    }
    const itemNumber = idx + 1;
    if (reverseSet.has(itemNumber)) {
      return maxVal + minVal - ans;
    }
    return ans;
  });

  const sum = processedAnswers.reduce((acc, v) => acc + v, 0);
  const totalScore = method === 'mean'
    ? Number((sum / processedAnswers.length).toFixed(2))
    : sum;

  // 위기 판정: 지정 위기 문항이 기준 이상이거나, 총점이 위기 절단점 이상인 경우
  const crisisRule = rule.crisis_rule || {};
  const crisisItemIndices = Array.isArray(crisisRule.item_indices) ? crisisRule.item_indices : [];
  const itemThreshold = typeof crisisRule.item_threshold === 'number' ? crisisRule.item_threshold : 1;
  const totalThreshold = typeof crisisRule.total_threshold === 'number' ? crisisRule.total_threshold : null;

  let isCrisis = false;
  for (const itemNum of crisisItemIndices) {
    const rawVal = rawAnswers[itemNum - 1];
    if (typeof rawVal === 'number' && rawVal >= itemThreshold) {
      isCrisis = true;
      break;
    }
  }
  if (!isCrisis && totalThreshold !== null && totalScore >= totalThreshold) {
    isCrisis = true;
  }

  return { processedAnswers, totalScore, isCrisis };
}

/**
 * 기술통계(N, M, SD)를 계산한다. 최소 건수 미만이면 개인 특정 방지를 위해 숨김 처리한다.
 * @param {number[]} scores
 * @param {number} minCount
 */
export function computeSummaryStats(scores, minCount = 5) {
  const valid = (scores || []).filter((s) => typeof s === 'number' && !Number.isNaN(s));
  const n = valid.length;
  if (n < minCount) {
    return { count: n, suppressed: true, mean: null, sd: null, min: null, max: null };
  }
  const mean = valid.reduce((a, b) => a + b, 0) / n;
  const variance = valid.reduce((acc, v) => acc + (v - mean) ** 2, 0) / n;
  return {
    count: n,
    suppressed: false,
    mean: Number(mean.toFixed(2)),
    sd: Number(Math.sqrt(variance).toFixed(2)),
    min: Math.min(...valid),
    max: Math.max(...valid)
  };
}
