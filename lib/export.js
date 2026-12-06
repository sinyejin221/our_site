/**
 * 비식별 응답 데이터 CSV/TSV(Excel 호환 UTF-8 BOM) 변환기.
 * PRD.md FR-20, US-007 및 11절 윤리 요건 준수: email·nickname 등 개인식별정보 원천 제외.
 */

const FORBIDDEN_PII_KEYS = new Set(['email', 'phone', 'name', 'nickname', 'password', 'password_hash']);

function escapeCsvCell(value) {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * 응답 목록을 비식별 CSV 문자열로 변환한다.
 * @param {Array<object>} rows
 * @param {boolean} withBom - Excel 호환을 위한 UTF-8 BOM 포함 여부
 * @returns {string}
 */
export function buildDeidentifiedCsv(rows, withBom = true) {
  const maxItems = rows.reduce((max, r) => {
    const len = Array.isArray(r.raw_answers) ? r.raw_answers.length : 0;
    return Math.max(max, len);
  }, 0);

  const itemHeaders = Array.from({ length: maxItems }, (_, i) => `item_${i + 1}`);
  const headers = [
    'participant_id',
    'scale_id',
    'scale_version',
    'time_point',
    'total_score',
    'is_crisis',
    'created_at',
    ...itemHeaders
  ];

  // 안전장치: 헤더에 PII 키가 절대 들어가지 않도록 검증
  for (const h of headers) {
    if (FORBIDDEN_PII_KEYS.has(h.toLowerCase())) {
      throw new Error(`허용되지 않은 개인정보 컬럼(${h})이 포함되었습니다.`);
    }
  }

  const lines = [headers.join(',')];

  for (const row of rows) {
    const base = [
      row.user_id,
      row.scale_id,
      row.scale_version,
      row.time_point,
      row.total_score,
      row.is_crisis ? '1' : '0',
      row.created_at
    ];
    const items = Array.from({ length: maxItems }, (_, i) =>
      Array.isArray(row.raw_answers) && row.raw_answers[i] !== undefined ? row.raw_answers[i] : ''
    );
    lines.push([...base, ...items].map(escapeCsvCell).join(','));
  }

  const csv = lines.join('\r\n');
  return withBom ? `\uFEFF${csv}` : csv;
}
