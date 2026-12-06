import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreScale, computeSummaryStats } from '../lib/scoring.js';

const testPhq9Scale = {
  id: 'test-phq9-v1',
  min_val: 0,
  max_val: 3,
  questions: Array.from({ length: 9 }, (_, i) => ({
    index: i + 1,
    text: `예시 문항 ${i + 1}`,
    is_crisis_item: i + 1 === 9
  })),
  scoring_rule: {
    method: 'sum',
    reverse_items: [],
    crisis_rule: { item_indices: [9], item_threshold: 1, total_threshold: 20 }
  }
};

const testReverseScale = {
  id: 'test-reverse-v1',
  min_val: 1,
  max_val: 5,
  questions: [
    { index: 1, text: '문항 1' },
    { index: 2, text: '문항 2 (역문항)' },
    { index: 3, text: '문항 3' }
  ],
  scoring_rule: {
    method: 'mean',
    reverse_items: [2],
    crisis_rule: { item_indices: [], item_threshold: 1, total_threshold: null }
  }
};

test('PRD 4절 손계산 예시: PHQ-9 가정 응답 [1,2,0,1,2,1,0,1,0] -> 총점 8점, 비위기', () => {
  const result = scoreScale(testPhq9Scale, [1, 2, 0, 1, 2, 1, 0, 1, 0]);
  assert.equal(result.totalScore, 8);
  assert.equal(result.isCrisis, false);
});

test('PRD 4절 역문항 예시: 5점 리커트 2번 역문항 [4,2,5] -> [4,4,5], 평균 4.33', () => {
  const result = scoreScale(testReverseScale, [4, 2, 5]);
  assert.deepEqual(result.processedAnswers, [4, 4, 5]);
  assert.equal(result.totalScore, 4.33);
});

test('위기 문항(9번) 1점 이상 시 isCrisis=true 반환', () => {
  const result = scoreScale(testPhq9Scale, [0, 0, 0, 0, 0, 0, 0, 0, 1]);
  assert.equal(result.isCrisis, true);
  assert.equal(result.totalScore, 1);
});

test('허용 범위 밖 응답(-1, 6, 문자열)은 거부된다', () => {
  assert.throws(() => scoreScale(testPhq9Scale, [-1, 0, 0, 0, 0, 0, 0, 0, 0]));
  assert.throws(() => scoreScale(testReverseScale, [4, 6, 5]));
  assert.throws(() => scoreScale(testReverseScale, [4, '2', 5]));
});

test('기술통계는 5건 미만일 때 suppressed=true로 개인 특정 방지', () => {
  const small = computeSummaryStats([5, 8, 10, 12], 5);
  assert.equal(small.suppressed, true);
  assert.equal(small.mean, null);

  const ok = computeSummaryStats([2, 4, 6, 8, 10], 5);
  assert.equal(ok.suppressed, false);
  assert.equal(ok.mean, 6);
});
