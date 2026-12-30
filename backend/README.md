# 원클릭 회사 브리핑 백엔드 설치 순서

사이트(briefing.html) → Firebase Functions(companyBriefing) → Claude API 구조임.
API 키는 Firebase 비밀값에만 저장하며, 채팅·코드·GitHub에는 넣지 않음.

## 1. 웹에서 준비
1. Claude Console(https://platform.claude.com)에서 결제 등록, 월 사용 한도 설정, API 키 발급
2. Firebase 콘솔(https://console.firebase.google.com)에서 `megaline-htv-market-report` 프로젝트를 Blaze 요금제로 전환하고 예산 알림 설정
3. 같은 프로젝트의 Firestore Database 확인. 없으면 "프로덕션 모드"로 생성 (조회 횟수 기록용). 이미 있으면 그대로 사용

## 2. PC 터미널에서 실행 (Node.js 22 필요)
이 backend 폴더에서 한 줄씩 실행함.

    npm install -g firebase-tools
    firebase login
    npm install --prefix functions
    firebase functions:secrets:set ANTHROPIC_API_KEY
    firebase deploy --only functions:briefing

- 네 번째 명령에서 입력창이 뜨면 API 키를 붙여넣음 (화면에 표시되지 않음)
- 배포 중 ALLOWED_EMAILS를 물으면 조회를 허용할 로그인 이메일을 쉼표로 구분해 입력함
- ALLOWED_EMAILS에는 Firebase에 이미 등록된 계정만 넣을 것. 미등록 이메일을 넣으면 타인이 그 이메일로 가입해 사용할 여지가 있음
- 이 명령은 기존 대시보드의 호스팅이나 Firestore 규칙을 변경하지 않음

## 3. 설정값
배포 후 functions 폴더에 생기는 `.env.megaline-htv-market-report` 파일에서 변경하고 다시 배포함.

| 이름 | 기본값 | 의미 |
|---|---|---|
| ALLOWED_EMAILS | 없음 | 조회 허용 이메일. 비어 있으면 전원 차단 |
| USER_DAILY_LIMIT | 10 | 1인당 하루 조회 수 (한국 시간 기준) |
| TOTAL_DAILY_LIMIT | 30 | 전체 하루 조회 수 |
| CLAUDE_MODEL | claude-sonnet-5-6 | 사용할 Claude 모델 |

실패한 조회도 비용이 발생할 수 있어 횟수에 포함됨. 회당 웹검색은 최대 5회로 제한함(응답이 길어져 나눠 받는 경우 포함).

## 4. 오류 확인
    firebase functions:log --only companyBriefing
