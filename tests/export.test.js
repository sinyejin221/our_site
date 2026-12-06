import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDeidentifiedCsv } from '../lib/export.js';

test('비식별 CSV 내보내기는 email·nickname 등 개인식별정보를 포함하지 않는다', () => {
  const sampleRows = [
    {
      user_id: 'anon-uuid-001',
      email: 'secret@example.com',
      nickname: '홍길동',
      scale_id: 'test-phq9-v1',
      scale_version: 'scale-v1',
      time_point: 1,
      total_score: 8,
      is_crisis: false,
      created_at: '2026-12-06T08:00:00Z',
      raw_answers: [1, 2, 0, 1, 2, 1, 0, 1, 0]
    }
  ];

  const csv = buildDeidentifiedCsv(sampleRows, false);
  const [headerLine, dataLine] = csv.split('\r\n');

  assert.equal(headerLine.includes('email'), false);
  assert.equal(headerLine.includes('nickname'), false);
  assert.equal(csv.includes('secret@example.com'), false);
  assert.equal(csv.includes('홍길동'), false);
  assert.ok(headerLine.includes('participant_id,scale_id,scale_version,time_point,total_score,is_crisis,created_at,item_1'));
  assert.ok(dataLine.startsWith('anon-uuid-001,test-phq9-v1,scale-v1,1,8,0,'));
});
