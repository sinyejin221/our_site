import crypto from 'node:crypto';
import { getSupabaseAdmin, memoryStore } from '../lib/supabase.js';

/**
 * 결과·누적 보고서(회원 전용), 선택 공유(FR-14), 심층 질문(FR-19), 교육 영상 조회(FR-16)
 */
export default async function handler(req, res) {
  const supabase = getSupabaseAdmin();

  if (req.method === 'GET') {
    const { user_id, share_token, type } = req.query || {};

    if (type === 'videos') {
      if (supabase) {
        const { data, error } = await supabase.from('education_videos').select('*').eq('is_published', true);
        if (error) return res.status(500).json({ error: error.message });
        return res.status(200).json({ videos: data });
      }
      return res.status(200).json({ videos: memoryStore.education_videos.filter((v) => v.is_published) });
    }

    if (share_token) {
      if (supabase) {
        const { data, error } = await supabase
          .from('shared_results')
          .select('*, responses(scale_id, scale_version, total_score, created_at)')
          .eq('share_token', share_token)
          .single();
        if (error || !data) return res.status(404).json({ error: '공유 결과를 찾을 수 없습니다.' });
        if (new Date(data.expires_at) < new Date()) return res.status(410).json({ error: '만료된 공유 링크입니다.' });
        return res.status(200).json({ shared: data });
      }
      const found = memoryStore.shared_results.find((s) => s.share_token === share_token);
      if (!found) return res.status(404).json({ error: '공유 결과를 찾을 수 없습니다.' });
      if (new Date(found.expires_at) < new Date()) return res.status(410).json({ error: '만료된 공유 링크입니다.' });
      return res.status(200).json({ shared: found });
    }

    if (!user_id) {
      return res.status(400).json({ error: 'user_id가 필요합니다.' });
    }

    if (supabase) {
      const { data: responses } = await supabase
        .from('responses')
        .select('id, scale_id, scale_version, time_point, total_score, is_crisis, created_at')
        .eq('user_id', user_id)
        .order('created_at', { ascending: true });
      const { data: questions } = await supabase
        .from('deep_questions')
        .select('id, content, created_at')
        .eq('target_user_id', user_id)
        .order('created_at', { ascending: false });
      return res.status(200).json({ responses: responses || [], deep_questions: questions || [] });
    }

    const responses = memoryStore.responses.filter((r) => r.user_id === user_id);
    const deep_questions = memoryStore.deep_questions.filter((q) => q.target_user_id === user_id);
    return res.status(200).json({ responses, deep_questions });
  }

  if (req.method === 'POST') {
    // 결과 선택 공유 토큰 생성 (기본 7일 만료, 원문항 미포함)
    const { response_id, allowed_fields, total_score, scale_id } = req.body || {};
    const token = crypto.randomBytes(12).toString('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    if (supabase) {
      const { error } = await supabase.from('shared_results').insert({
        response_id,
        share_token: token,
        allowed_fields: allowed_fields || ['total_score', 'scale_id'],
        expires_at: expiresAt
      });
      if (error) return res.status(500).json({ error: error.message });
    } else {
      memoryStore.shared_results.push({
        share_token: token,
        response_id,
        allowed_fields: allowed_fields || ['total_score', 'scale_id'],
        responses: { scale_id, total_score, created_at: new Date().toISOString() },
        expires_at: expiresAt
      });
    }

    return res.status(201).json({ share_token: token, expires_at: expiresAt });
  }

  return res.status(405).json({ error: '허용되지 않은 메서드입니다.' });
}
