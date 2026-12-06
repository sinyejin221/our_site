import crypto from 'node:crypto';
import { computeSummaryStats } from '../lib/scoring.js';
import { buildDeidentifiedCsv } from '../lib/export.js';
import { getSupabaseAdmin, memoryStore } from '../lib/supabase.js';

/**
 * 관리자·스태프 전용 API (FR-3, FR-9, FR-17 ~ FR-23)
 * 척도/영상 등록, 회원 기본 목록, 기술통계, 심층 질문 전달, 비식별 CSV 다운로드
 */
export default async function handler(req, res) {
  const supabase = getSupabaseAdmin();
  const role = req.headers['x-user-role'];
  if (role !== 'admin' && role !== 'staff') {
    return res.status(403).json({ error: '관리자 또는 스태프 권한이 필요합니다.' });
  }

  if (req.method === 'GET') {
    const { action, scale_id } = req.query || {};

    if (action === 'export_csv') {
      let rows;
      if (supabase) {
        let query = supabase
          .from('responses')
          .select('user_id, scale_id, scale_version, time_point, total_score, is_crisis, created_at, raw_answers')
          .order('created_at', { ascending: true });
        if (scale_id) query = query.eq('scale_id', scale_id);
        const { data, error } = await query;
        if (error) return res.status(500).json({ error: error.message });
        rows = data || [];
      } else {
        rows = scale_id
          ? memoryStore.responses.filter((r) => r.scale_id === scale_id)
          : memoryStore.responses;
      }

      const csv = buildDeidentifiedCsv(rows, true);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="responses_deidentified.csv"');
      return res.status(200).send(csv);
    }

    if (action === 'summary') {
      let responses = [];
      let members = [];
      if (supabase) {
        const { data: rData } = await supabase
          .from('responses')
          .select('id, user_id, scale_id, scale_version, time_point, total_score, is_crisis, created_at')
          .order('created_at', { ascending: false });
        const { data: uData } = await supabase
          .from('users')
          .select('id, role, nickname, created_at')
          .order('created_at', { ascending: false });
        responses = rData || [];
        members = uData || [];
      } else {
        responses = memoryStore.responses;
        members = Array.from(memoryStore.users.values()).map(({ id, role: r, nickname, created_at }) => ({
          id,
          role: r,
          nickname,
          created_at
        }));
      }

      const stats = computeSummaryStats(responses.map((r) => Number(r.total_score)), 5);
      return res.status(200).json({ stats, responses, members });
    }

    return res.status(400).json({ error: '지원하지 않는 조회 action입니다.' });
  }

  if (req.method === 'POST') {
    const { action, payload } = req.body || {};

    if (action === 'create_scale') {
      const scale = {
        id: payload.id || `scale-${Date.now()}`,
        title: payload.title,
        description: payload.description || '',
        citation: payload.citation || '미정(확인 필요)',
        version: payload.version || 'scale-v1',
        min_val: Number(payload.min_val ?? 0),
        max_val: Number(payload.max_val ?? 3),
        questions: payload.questions || [],
        scoring_rule: payload.scoring_rule || { method: 'sum', reverse_items: [], crisis_rule: {} },
        is_active: true
      };
      if (supabase) {
        const { error } = await supabase.from('scales').insert(scale);
        if (error) return res.status(500).json({ error: error.message });
      } else {
        memoryStore.scales.push(scale);
      }
      return res.status(201).json({ scale });
    }

    if (action === 'create_video') {
      const video = {
        id: crypto.randomUUID(),
        topic: payload.topic,
        title: payload.title,
        video_url: payload.video_url,
        duration_sec: Number(payload.duration_sec || 60),
        is_published: Boolean(payload.is_published)
      };
      if (supabase) {
        const { error } = await supabase.from('education_videos').insert(video);
        if (error) return res.status(500).json({ error: error.message });
      } else {
        memoryStore.education_videos.push(video);
      }
      return res.status(201).json({ video });
    }

    if (action === 'send_deep_question') {
      const q = {
        id: crypto.randomUUID(),
        target_user_id: payload.target_user_id,
        content: payload.content,
        created_at: new Date().toISOString()
      };
      if (supabase) {
        const { error } = await supabase.from('deep_questions').insert(q);
        if (error) return res.status(500).json({ error: error.message });
      } else {
        memoryStore.deep_questions.push(q);
      }
      return res.status(201).json({ deep_question: q });
    }

    return res.status(400).json({ error: '알 수 없는 action입니다.' });
  }

  return res.status(405).json({ error: '허용되지 않은 메서드입니다.' });
}
