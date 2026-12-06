-- 심리 자기점검 및 모니터링 웹서비스 DB 스키마 (Supabase PostgreSQL, 서울 리전)
-- PRD.md 9절 및 11절 윤리·보안 요건 반영

-- 1. 사용자 테이블 (전화번호·실명·학번 등 고식별 정보 미수집)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY,
  role TEXT NOT NULL DEFAULT 'visitor' CHECK (role IN ('visitor', 'user', 'staff', 'admin')),
  nickname TEXT,
  email TEXT UNIQUE, -- 방문자(비로그인)는 NULL, 일반사용자는 비밀번호 찾기용 이메일만 저장
  demographics JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. 개인정보 수집·이용 동의 기록
CREATE TABLE IF NOT EXISTS consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  version TEXT NOT NULL,
  agreed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. 심리 척도 및 채점 규칙
CREATE TABLE IF NOT EXISTS scales (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  citation TEXT NOT NULL DEFAULT '미정(확인 필요)',
  version TEXT NOT NULL DEFAULT 'scale-v1',
  min_val INTEGER NOT NULL DEFAULT 0,
  max_val INTEGER NOT NULL DEFAULT 3,
  questions JSONB NOT NULL, -- [{ index, text, is_crisis_item }]
  scoring_rule JSONB NOT NULL, -- { method: 'sum'|'mean', reverse_items: [2], crisis_rule: { item_indices: [], item_threshold: 1, total_threshold: null } }
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. 검사 응답 및 채점 결과
CREATE TABLE IF NOT EXISTS responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scale_id TEXT NOT NULL REFERENCES scales(id),
  scale_version TEXT NOT NULL,
  time_point INTEGER NOT NULL DEFAULT 1 CHECK (time_point >= 1),
  raw_answers JSONB NOT NULL,
  total_score NUMERIC(10, 2) NOT NULL,
  is_crisis BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. 결과 기반 심층 질문 (FR-19 / 기능구성 F1-5)
CREATE TABLE IF NOT EXISTS deep_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  target_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  staff_id UUID REFERENCES users(id) ON DELETE SET NULL,
  response_id UUID REFERENCES responses(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. 정신건강 교육 영상 (FR-16, FR-17)
CREATE TABLE IF NOT EXISTS education_videos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  topic TEXT NOT NULL, -- 예: 우울, 불안, 수면
  title TEXT NOT NULL,
  video_url TEXT NOT NULL,
  duration_sec INTEGER NOT NULL DEFAULT 60 CHECK (duration_sec > 0),
  is_published BOOLEAN NOT NULL DEFAULT FALSE, -- 검수 후 공개
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. 결과 선택 공유 토큰 (FR-14)
CREATE TABLE IF NOT EXISTS shared_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  response_id UUID NOT NULL REFERENCES responses(id) ON DELETE CASCADE,
  share_token TEXT NOT NULL UNIQUE,
  allowed_fields JSONB NOT NULL DEFAULT '["total_score", "scale_title"]'::jsonb,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 행 수준 보안(RLS) 활성화 (모든 표)
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE scales ENABLE ROW LEVEL SECURITY;
ALTER TABLE responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE deep_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE education_videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE shared_results ENABLE ROW LEVEL SECURITY;

-- 기본 RLS 정책 (서버는 SERVICE_ROLE_KEY로 접근, 인증된 일반사용자는 본인 행만 조회)
CREATE POLICY "users_self_select" ON users FOR SELECT USING (auth.uid() = id);
CREATE POLICY "responses_self_select" ON responses FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "consents_self_select" ON consents FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "scales_public_active_select" ON scales FOR SELECT USING (is_active = TRUE);
CREATE POLICY "videos_public_published_select" ON education_videos FOR SELECT USING (is_published = TRUE);
