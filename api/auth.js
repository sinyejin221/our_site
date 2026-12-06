import crypto from 'node:crypto';
import { getSupabaseAdmin, memoryStore } from '../lib/supabase.js';

/**
 * 회원가입(최소 정보: 아이디/별명·비밀번호·이메일만, 전화번호 미수집), 로그인, 로그아웃, 비밀번호 찾기, 회원 탈퇴
 * FR-7 ~ FR-11
 */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: '허용되지 않은 메서드입니다.' });
  }

  const { action, email, password, nickname, consent_agreed, user_id } = req.body || {};
  const supabase = getSupabaseAdmin();

  if (action === 'signup') {
    if (!consent_agreed) {
      return res.status(400).json({ error: '개인정보 수집·이용 동의가 필요합니다.' });
    }
    if (!email || !password || !nickname) {
      return res.status(400).json({ error: '아이디(별명), 이메일, 비밀번호는 필수입니다.' });
    }

    if (supabase) {
      const { data, error } = await supabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { nickname }
      });
      if (error) return res.status(400).json({ error: error.message });

      await supabase.from('users').insert({
        id: data.user.id,
        role: 'user',
        nickname,
        email
      });
      await supabase.from('consents').insert({
        user_id: data.user.id,
        version: 'consent-v1'
      });

      return res.status(201).json({ user_id: data.user.id, nickname, role: 'user' });
    }

    const id = crypto.randomUUID();
    memoryStore.users.set(email, { id, email, password, nickname, role: 'user', created_at: new Date().toISOString() });
    memoryStore.consents.push({ user_id: id, version: 'consent-v1', agreed_at: new Date().toISOString() });
    return res.status(201).json({ user_id: id, nickname, role: 'user' });
  }

  if (action === 'login') {
    if (!email || !password) {
      return res.status(400).json({ error: '이메일과 비밀번호를 입력해 주세요.' });
    }
    if (supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) return res.status(401).json({ error: '이메일 또는 비밀번호가 올바르지 않습니다.' });
      const { data: profile } = await supabase.from('users').select('role, nickname').eq('id', data.user.id).single();
      return res.status(200).json({
        user_id: data.user.id,
        nickname: profile?.nickname || email,
        role: profile?.role || 'user',
        access_token: data.session.access_token
      });
    }

    const found = memoryStore.users.get(email);
    if (!found || found.password !== password) {
      return res.status(401).json({ error: '이메일 또는 비밀번호가 올바르지 않습니다.' });
    }
    return res.status(200).json({ user_id: found.id, nickname: found.nickname, role: found.role, access_token: 'demo-token' });
  }

  if (action === 'reset_password') {
    if (!email) return res.status(400).json({ error: '가입된 이메일을 입력해 주세요.' });
    if (supabase) {
      const { error } = await supabase.auth.resetPasswordForEmail(email);
      if (error) return res.status(400).json({ error: error.message });
    }
    return res.status(200).json({ message: '비밀번호 재설정 안내가 이메일로 발송되었습니다(또는 테스트 모드 확인).' });
  }

  if (action === 'withdraw') {
    if (!user_id) return res.status(400).json({ error: '사용자 식별자가 필요합니다.' });
    if (supabase) {
      await supabase.from('users').delete().eq('id', user_id);
      await supabase.auth.admin.deleteUser(user_id);
    } else {
      for (const [k, v] of memoryStore.users.entries()) {
        if (v.id === user_id) memoryStore.users.delete(k);
      }
      memoryStore.responses = memoryStore.responses.filter((r) => r.user_id !== user_id);
    }
    return res.status(200).json({ message: '회원 탈퇴 및 데이터 삭제가 완료되었습니다.' });
  }

  return res.status(400).json({ error: '알 수 없는 action입니다.' });
}
