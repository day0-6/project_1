# 한 마디 — 회피형 ADHD를 위한 일기장

> 한 단어로 시작하면 AI는 **질문만** 던지고, 일기는 **내가 한 말로만** 완성한다.

멋쟁이사자처럼 14기 개인 과제.

```
AI   오늘 가장 기억에 남는 단어 하나만 알려줄래?
나   알바
AI   '알바' 하면 오늘 어떤 장면이 떠올라?
나   손님이 엄청 많았어
AI   그때 누가 옆에 있었어?        [혼자] [친구] [가족]
...                                  [여기까지 할래]
→ AI가 내 답변만으로 정리한 초안을 내가 직접 다듬어 저장
```

## 절대 원칙과 코드 위치

| 원칙 | 어떻게 지키나 | 코드 |
| --- | --- | --- |
| 1. AI는 사용자가 하지 않은 말을 쓰지 않는다 | **대화 중**: AI는 **짧은 공감 한마디(30자, 물음표 없음) + 질문 1개**만 보낸다. 대화 화면은 인스타 DM처럼 말풍선을 나눠 보여 준다. 시스템 프롬프트로 지시하고, 응답은 후처리로 다시 검사한다. 공감이 규칙에 어긋나면 공감만 버린다. 질문 1개(물음표 정확히 1개, 2문장·80자 이내)와 단어 선택지 3개 이하만 통과한다. "써 볼까", "예를 들어", 조언(`~해야 해`), 의료 표현이 있으면 버리고 미리 정해 둔 질문을 쓴다. **대화가 끝나면**: AI가 내 답변만으로 초안을 정리한다. 순서 정리, "~했다" 문체, 연결어만 허용한다. 길이, 물음표, 문체, 새 단어 수를 검사해서 떨어지면 내 답을 이어 붙인 대체 초안을 쓴다 | `server/src/ai/sanitize.ts`, `prompt.ts`, `diaryDraft.ts` |
| 2. 빈 화면 없음 | 모든 화면을 질문이나 입력칸으로 시작한다. 목록이 비어 있으면 질문과 시작 버튼을 보여 준다. 답이 하나도 없으면 시작 단어를 초안으로 쓴다 | `app/src/components/ListScreen.tsx`, `buildDraft` |
| 3. 중간에 나가도 실패가 아니다 | 메시지는 보낼 때마다 서버에 저장한다. 저장 버튼이 없고, 미완성 세션은 보관함 '생각의 조각'에 남는다. 다듬던 글은 기기에 자동 보관한다 | `routes/sessions.ts`, `app/src/lib/localDraft.ts` |
| 4. 연속 기록은 캘린더에만 | 캘린더 통계 카드에만 "연속 기록 N 일째"를 보여 준다. "N일 전" 같은 문구는 쓰지 않는다. 날짜는 `11월 10일` 형식으로만 쓴다 | `app/src/lib/copy.ts`, `format.ts` |
| 5. API 키는 서버에만 | 앱에는 공개해도 되는 Supabase URL과 anon key만 넣는다. 서버도 service role 키 없이 **사용자 토큰으로** DB에 접근하므로 RLS가 그대로 적용된다 | `server/src/repo/supabase.ts` |

## 구조

```
app/        Expo (React Native, TypeScript, Expo Router)  — 화면: src/app/
server/     Express (TypeScript) + Gemini(@google/genai)
supabase/   migrations/*.sql, seed.sql, queries/metrics.sql, tests/
e2e/        Playwright 전체 흐름 시나리오
docs/       발표 시나리오
```

## 빠르게 돌려 보기 (Supabase·Gemini 없이)

`server/scripts/demo.ts`는 **개발·리허설 전용**입니다. 실제 라우트에 메모리 저장소와 mock AI를 붙이고, Supabase Auth도 흉내 냅니다. 프로세스를 끄면 데이터가 사라집니다.

```bash
cd server && npm install && npm run demo
```

```bash
cd app && npm install
printf 'EXPO_PUBLIC_SUPABASE_URL=http://localhost:54321\nEXPO_PUBLIC_SUPABASE_ANON_KEY=demo\nEXPO_PUBLIC_API_URL=http://localhost:4000\n' > .env
npm run web
```

데모 계정: `demo@hanmadi.app` / `hanmadi` (떡볶이 일기 1개, 보관함 조각 2개가 들어 있음)

## 실제 환경 설정

### 1. Supabase
1. 프로젝트를 만든다.
2. SQL Editor에서 `supabase/migrations/`의 파일을 이름 순서대로, **파일마다 새 snippet에서** 실행한다. Supabase CLI를 쓴다면 `supabase db push`.
   - 모든 테이블은 `hanmadi` 스키마에 만든다. 다른 앱이 쓰는 프로젝트(`public.diaries` 등이 이미 있는 경우)에서도 겹치지 않는다.
   - **Project Settings → Data API → Exposed schemas**에 `hanmadi`를 추가하고 저장한다. 안 하면 서버가 테이블을 찾지 못한다.
3. Authentication → Email을 켠다. 개발 중에는 이메일 확인을 꺼 두면 바로 로그인할 수 있다.
4. (시연용) 앱에서 `demo@hanmadi.app`로 가입한 뒤 SQL Editor에서 `supabase/seed.sql`을 실행한다.

### 2. 서버
```bash
cd server
cp .env.example .env
```
`.env`에 SUPABASE_URL과 SUPABASE_ANON_KEY를 채운다.
```bash
npm install
npm run dev
```

| 변수 | 설명 |
| --- | --- |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | 토큰 검증과 사용자 범위 DB 접근에 쓴다. service role 키는 필요 없다 |
| `MOCK_AI` | 기본 `true`. Gemini를 호출하지 않고 미리 정해 둔 질문을 돌려준다 |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | `MOCK_AI=false`일 때 필수. 모델명은 코드에 하드코딩하지 않는다 |
| `AI_TIMEOUT_MS` | 기본 8000. 시간이 넘으면 미리 정해 둔 질문(초안은 대체 초안)을 쓴다 |
| `AI_DRAFT_RETRIES` | 기본 0. 일기 초안이 검사에 떨어졌을 때 다시 시도하는 횟수. 429·네트워크 오류는 재시도하지 않는다 |
| `CORS_ORIGINS` | Expo 웹 개발용 Origin |

> **Gemini 비용과 데이터**: 개발 중에는 무료 티어를 쓰되 **실제 일기는 넣지 않는다.** 무료 티어 데이터는 구글 제품 개선에 쓰일 수 있다. 실사용자 테스트 전에 유료 Tier 1로 전환한다.

### 3. 앱
```bash
cd app
cp .env.example .env
```
`.env`에 Supabase URL과 anon key, 서버 주소를 채운다. 실제 기기에서 테스트한다면 서버 주소에 PC의 LAN IP를 쓴다.
```bash
npm install
npm start
```

## 모바일에서 링크로 쓰기 (Render 배포)

`render.yaml` 하나로 서버가 API와 앱 웹 화면을 같은 주소에서 준다 (`WEB_DIR=../app/dist`, 앱은 `EXPO_PUBLIC_API_URL=/`로 빌드해 같은 주소의 API를 부른다).

1. render.com에 GitHub로 가입 → New → Blueprint → 이 저장소 선택
2. `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `GEMINI_API_KEY`를 `server/.env`와 같은 값으로 넣고 Apply
3. 생긴 주소(`https://hanmadi-xxxx.onrender.com`)를 폰 브라우저로 연다. 홈 화면에 추가하면 앱처럼 쓸 수 있다
4. Supabase → Authentication → URL Configuration의 Site URL을 그 주소로 바꾼다 (가입 확인 메일 링크)

무료 요금제는 15분 동안 안 쓰면 잠들어 첫 접속이 30~60초 걸린다. `main`에 올라가면 자동으로 다시 배포된다.

## API

모든 요청에 `Authorization: Bearer <supabase access token>`이 필요하다. 서버가 Supabase Auth로 토큰을 검증한다.

| 메서드 | 경로 | 설명 |
| --- | --- | --- |
| POST | `/sessions` `{ seedWord, question? }` | 세션 생성 + 첫 질문 (`session_started`). `question`은 한마디 화면의 오늘의 질문 (`DAILY_QUESTIONS` 중 하나), 없으면 기본 첫 질문. `seedWord`는 40자까지 |
| POST | `/sessions/:id/messages` `{ content }` | 답을 즉시 저장 + 다음 질문 `{ userMessage, aiMessage, choices, suggestFinish, stop }`. 답이 "이제 그만해" 같은 그만 요청이면 질문 없이 `aiMessage: null, stop: true` → 앱이 바로 다듬기로 |
| POST | `/sessions/:id/suggestion` | 일기 초안 `{ seedWord, draft: { content, source: "ai" \| "fallback", title } }` (title: 내용에 맞춘 추천 제목). AI가 실패해도 200 + 대체 초안. `messages`에 `kind='suggestion'`으로 저장하고 `draft_generated` 이벤트에 `source`를 남긴다. 마지막 답 이후 만든 초안이 있으면 AI를 다시 부르지 않고 그 초안을 준다 |
| POST | `/sessions/:id/complete` `{ content }` | 일기 저장 + `completed` (`diary_completed`, 한 트랜잭션) |
| GET | `/sessions?status=in_progress` | 보관함 |
| GET | `/sessions/:id` | 세션 + 메시지 |
| POST | `/sessions/:id/resume` | 이어 하기 (`session_resumed`). 마지막이 내 답이면 질문을 새로 붙인다 |
| GET | `/diaries`, `/diaries/:id` | 완성된 일기 (`drawing`: 그림일기 그림, 없으면 `null`) |
| PUT | `/diaries/:id/drawing` `{ drawing }` | 그림일기: 일기에 크레파스 그림을 붙이거나 바꾼다. 획이 없으면 지운다 |
| DELETE | `/diaries/:id/drawing` | 그림 지우기 |
| POST | `/diaries` `{ content, title?, mood?, weather?, place?, day?, drawing?, photo? }` | 대화 없이 직접 쓴 일기 (`session_id: null`) |
| PATCH | `/diaries/:id` `{ content?, title?, mood?, weather?, place?, day?, favorite? }` | 고치기·즐겨찾기. `null`은 지우기 |
| DELETE | `/diaries/:id` | 일기 지우기 (대화로 만든 일기면 그 세션도 지운다) |
| GET / PUT / DELETE | `/diaries/:id/photo` `{ photo }` | 사진 한 장 (jpeg data URI, 700,000자 이하). 목록·상세에는 사진 대신 `has_photo`만 싣는다 |

기분(`최고·좋음·평온·지침·우울`)과 날씨(`맑음·구름·비·눈·바람`)는 정해진 값만 받는다. 모두 사용자가 직접 고르는 값이고 AI는 관여하지 않는다. DB: `supabase/migrations/20261214000000_diary_details.sql`.

그림(`drawing`)은 이미지가 아니라 획 좌표다: `{ v: 1, w, h, strokes: [{ c: "#RRGGBB", s: 굵기, p: [x0, y0, x1, y1, …] }] }`. 서버가 형식(색, 굵기 1~60, 좌표 4만 개 이하)을 검사하고 좌표를 소수 첫째 자리로 줄여 저장한다. DB는 `diaries.drawing`(jsonb, 600KB 이하)이며 소유권은 기존 `diaries: update own` RLS가 지킨다. 앱은 그리던 그림을 획마다 기기에 보관해서, 저장 전에 나가도 그대로 남는다 (원칙 3).

AI 호출이 실패하면(429, 네트워크 오류, 타임아웃, 규칙 위반 응답) 미리 정해 둔 질문 중 아직 안 한 것을 고른다. 일기 초안은 내 답을 이어 붙인 대체 초안을 쓴다. 사용자에게는 에러가 보이지 않는다.

## 테스트

```bash
cd server && npm test
```
API, 후처리, 일기 초안 검사, Gemini 실패 처리를 다루는 테스트.

```bash
cd app && npm run typecheck
```

```bash
sudo -u postgres supabase/tests/run.sh
```
로컬 Postgres에서 마이그레이션, RLS, cascade, 시드를 검증한다. 각 명령은 저장소 루트에서 실행한다.

```bash
node e2e/flow.cjs
```
`npm run demo`와 `npm run web`을 띄운 상태에서 실행한다 (Playwright 필요).

```bash
node e2e/drawing.cjs
```
그림일기 흐름(그리기, 나갔다 와도 유지, 되돌리기, 저장, 상세·홈 피드 표시)을 확인한다. 데모 서버를 새로 띄운 뒤 실행한다.

## 성공 지표

`supabase/queries/metrics.sql`로 **시작 대비 완성 비율**과 **AI 초안 통과율**(`draft_generated`의 `source`)을 본다. 일기 내용은 보지 않고 이벤트 수만 센다. 이 수치는 사용자에게 보여 주지 않는다 (원칙 4).

## 개인정보

- 서버 로그에는 메시지나 일기 내용을 남기지 않는다. 오류 코드만 기록한다.
- 계정을 삭제하면(`auth.users`) 세션, 메시지, 일기, 이벤트가 모두 cascade로 삭제된다.
