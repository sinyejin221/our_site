import crypto from 'node:crypto';
import { scoreScale, CRISIS_CONTACTS } from '../lib/scoring.js';
import { getSupabaseAdmin, memoryStore } from '../lib/supabase.js';

/**
 * POST /api/submit (검사 응답 제출, 서버 재채점, 위기 판정, 저장)
 * GET  /api/submit?scales=1 (활성 척도 목록 조회)
 */
export default async function handler(req, res) {
  const supabase = getSupabaseAdmin();

  if (req.method === 'GET') {
    if (supabase) {
      const { data, error } = await supabase
        .from('scales')
        .select('id, title, description, citation, version, min_val, max_val, questions, scoring_rule')
        .eq('is_active', true);
      if (error) return res.status(500).json({ error: error.message });
      return res.status(200).json({ scales: data });
    }
    return res.status(200).json({ scales: memoryStore.scales.filter((s) => s.is_active) });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: '허용되지 않은 메서드입니다.' });
  }

  try {
    const { scale_id, raw_answers, user_id, demographics, skip_save } = req.body || {};

    let scale;
    if (supabase) {
      const { data, error } = await supabase.from('scales').select('*').eq('id', scale_id).single();
      if (error || !data) return res.status(404).json({ error: '척도를 찾을 수 없습니다.' });
      scale = data;
    } else {
      scale = memoryStore.scales.find((s) => s.id === scale_id && s.is_active);
      if (!scale) return res.status(404).json({ error: '척도를 찾을 수 없습니다.' });
    }

    // 서버 측 입력 검증 + 역채점 + 총점 + 위기 판정
    const { totalScore, isCrisis } = scoreScale(scale, raw_answers);

    // 비동의 방문자 "저장 없이 1회 체험" 지원
    if (skip_save) {
      return res.status(200).json({
        saved: false,
        scale_id: scale.id,
        scale_version: scale.version,
        total_score: totalScore,
        is_crisis: isCrisis,
        crisis_info: isCrisis ? CRISIS_CONTACTS : null,
        disclaimer: '진단이 아닌 자기이해용 참고 정보입니다. 절단점 출처 확정 전까지는 점수만 표시됩니다.'
      });
    }

    const participantId = user_id || crypto.randomUUID();
    const nowIso = new Date().toISOString();

    if (supabase) {
      // 방문자 익명 사용자 row 보장 (전화번호·실명 없음)
      await supabase.from('users').upsert(
        { id: participantId, role: user_id ? 'user' : 'visitor', demographics: demographics || {} },
        { onConflict: 'id', ignoreDuplicates: true }
      );

      const { count } = await supabase
        .from('responses')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', participantId)
        .eq('scale_id', scale.id);

      const timePoint = (count || 0) + 1;

      const { data: inserted, error: insertErr } = await supabase
        .from('responses')
        .insert({
          user_id: participantId,
          scale_id: scale.id,
          scale_version: scale.version,
          time_point: timePoint,
          raw_answers,
          total_score: totalScore,
          is_crisis: isCrisis
        })
        .select()
        .single();

      if (insertErr) return res.status(500).json({ error: insertErr.message });

      return res.status(201).json({
        saved: true,
        response_id: inserted.id,
        user_id: participantId,
        time_point: timePoint,
        scale_id: scale.id,
        scale_version: scale.version,
        total_score: totalScore,
        is_crisis: isCrisis,
        crisis_info: isCrisis ? CRISIS_CONTACTS : null,
        disclaimer: '진단이 아닌 자기이해용 참고 정보입니다. 절단점 출처 확정 전까지는 점수만 표시됩니다.'
      });
    }

    // 인메모리 저장소 폴백
    const prevCount = memoryStore.responses.filter(
      (r) => r.user_id === participantId && r.scale_id === scale.id
    ).length;
    const record = {
      id: crypto.randomUUID(),
      user_id: participantId,
      scale_id: scale.id,
      scale_version: scale.version,
      time_point: prevCount + 1,
      raw_answers,
      total_score: totalScore,
      is_crisis: isCrisis,
      created_at: nowIso
    };
    memoryStore.responses.push(record);

    return res.status(201).json({
      saved: true,
      response_id: record.id,
      user_id: participantId,
      time_point: record.time_point,
      scale_id: scale.id,
      scale_version: scale.version,
      total_score: totalScore,
      is_crisis: isCrisis,
      crisis_info: isCrisis ? CRISIS_CONTACTS : null,
      disclaimer: '진단이 아닌 자기이해용 참고 정보입니다. 절단점 출처 확정 전까지는 점수만 표시됩니다.'
    });
  } catch (err) {
    return res.status(400).json({ error: err.message || '잘못된 요청입니다.' });
  }
}
