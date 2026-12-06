# 서비스 구성도 (PRD 10절)

10절에는 기술 구성 표와 함께 **Mermaid 구성도를 반드시 넣는다.** 구성도는 코딩 에이전트가 파일과 폴더를 나누는 출발점이고, 사용자가 "내 응답이 어디를 거쳐 어디에 남는지"를 눈으로 확인하는 그림이다.

## 그리는 규칙

1. **층을 상자(subgraph)로 나눈다** — 브라우저(프런트엔드) · 서버(백엔드) · DB · 외부 서비스(인증, 정적 호스팅 등). 저장하지 않는 서비스는 서버·DB 상자를 그리지 않는다. 없는 층을 그리면 에이전트가 만들어 버린다.
2. **사람을 맨 앞에 둔다** — 참가자, 연구자·진행자처럼 쓰는 사람별로.
3. **선 위에 오가는 것을 적는다** — 방법과 내용(`POST /api/submit · 응답 10개`, `201 · 점수`, `INSERT`). 주소가 아직 미정이면 내용만 적는다.
4. **비밀 키의 위치를 노드로 표시한다** — 서버 상자 안에만 둔다. 브라우저 상자에 비밀 키가 보이면 설계가 잘못된 것이다.
5. **개인정보가 남는 곳을 표시한다** — DB 노드 이름에 무엇이 저장되는지 적는다(예: `응답·점수 — 이름·학번 없음`).
6. **설명과 이름은 큰따옴표로 감싼다** — 작은따옴표나 따옴표 없는 한글·괄호는 Mermaid 오류가 나기 쉽다.
7. **색은 과정 약속을 따른다(선택)** — 브라우저 파랑, 서버 주황, DB 초록, 진행자·연구자 보라. 아래 예시의 `style` 줄을 그대로 쓰면 된다.

## 기본 구성별 예시

PRD 10절의 선택에 맞는 예시를 골라 서비스에 맞게 고친다. 그대로 베끼지 말고 이름·주소·저장 항목을 실제 서비스로 바꾼다.

### A. 저장 안 함 — 정적 호스팅

```mermaid
flowchart LR
  user(["참가자 · 휴대폰"])
  subgraph H["정적 호스팅 — GitHub Pages 등"]
    files["화면 파일만 보관: index.html · style.css · app.js"]
  end
  subgraph B["브라우저 — 프런트엔드"]
    ui["문항 화면 + 채점(app.js)"]
    note["응답과 점수는 이 브라우저 안에서만 계산하고 사라짐"]
  end
  user --> ui
  files -- "GET · 화면 파일" --> ui
  style B fill:#e6eff9,stroke:#2b6cb0
```

### B. 익명 저장 또는 직접 만든 로그인 — 서버 함수 + DB

```mermaid
flowchart LR
  user(["참가자 · 휴대폰"])
  subgraph B["브라우저 — 프런트엔드"]
    ui["화면: index.html · style.css · app.js"]
  end
  subgraph S["서버 — Vercel 서버 함수, 서울"]
    api["API: 응답 검사 · 재채점 · 저장"]
    key[("비밀 키: 환경 변수에만")]
  end
  subgraph D["DB — Supabase PostgreSQL, 서울"]
    db[("responses: 문항별 응답·점수 — 이름·학번 없음 · RLS 켬")]
  end
  user --> ui
  ui <-- "POST /api/submit · 응답 10개 ⇄ 201 · 점수" --> api
  api -- "INSERT · 비밀 키 사용" --> db
  api -.- key
  style B fill:#e6eff9,stroke:#2b6cb0
  style S fill:#fbf0e1,stroke:#a8620c
  style D fill:#e4f2ea,stroke:#2f7a57
```

### C. 로그인이 필요할 때 — 검증된 인증 서비스

```mermaid
flowchart LR
  user(["참가자"])
  subgraph B["브라우저 — 프런트엔드"]
    ui["화면"]
  end
  subgraph A["인증 서비스 — Supabase Auth · 학교 통합인증 등"]
    auth["로그인 · 비밀번호 관리"]
  end
  subgraph S["서버 — Vercel 서버 함수"]
    api["API"]
    key[("비밀 키: 환경 변수에만")]
  end
  subgraph D["DB — Supabase PostgreSQL"]
    db[("users · responses")]
  end
  user --> ui
  ui <-- "로그인 ⇄ 로그인 확인 토큰" --> auth
  ui -- "요청 + 토큰" --> api
  api -- "토큰 확인" --> auth
  api -- "본인 행만 읽기·쓰기" --> db
  api -.- key
  style B fill:#e6eff9,stroke:#2b6cb0
  style S fill:#fbf0e1,stroke:#a8620c
  style D fill:#e4f2ea,stroke:#2f7a57
```

### D. 연구용 자료 내려받기 — 연구자 화면 추가

```mermaid
flowchart LR
  user(["참가자"])
  researcher(["연구자"])
  subgraph B["브라우저 — 프런트엔드"]
    ui["참가자 화면"]
    admin["연구자 화면"]
  end
  subgraph S["서버 — Vercel 서버 함수"]
    api["API"]
    key[("비밀 키: 환경 변수에만")]
  end
  subgraph D["DB — Supabase PostgreSQL"]
    db[("responses: 문항별 원자료 — 식별 정보 없음")]
  end
  user --> ui
  researcher --> admin
  ui -- "POST · 응답" --> api
  admin <-- "GET · 연구자 로그인 확인 후 ⇄ CSV · 식별 정보 제외" --> api
  api -- "INSERT / SELECT" --> db
  api -.- key
  style B fill:#e6eff9,stroke:#2b6cb0
  style S fill:#fbf0e1,stroke:#a8620c
  style D fill:#e4f2ea,stroke:#2f7a57
  style admin fill:#efe9f7,stroke:#6a4c9c
```

## 다 그린 뒤 확인

- 사용자가 PRD에서 정한 저장 방식과 그림의 층이 일치하는가(저장 안 함인데 DB가 있지 않은가)
- 비밀 키가 서버 상자 안에만 있는가
- 9절 데이터 표의 저장 항목과 DB 노드에 적은 항목이 같은가
- 확정되지 않은 층은 노드 이름에 `제안` 또는 `미정`을 붙였는가
