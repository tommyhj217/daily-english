# Daily English 12주 💬

40대 성인 2명(초급·중급)을 위한 **게임형 영어 회화 앱**.
월~금 하루 20분 레슨, 토요일 주간 시험, 일요일 짝 대화 미션, 3개월(12주 × 레벨별 60레슨).

## 바로 시작하기

**앱 주소: https://tommyhj217.github.io/daily-english/**
휴대폰 Chrome에서 열고 **메뉴 → 홈 화면에 추가** 하면 앱처럼 쓸 수 있어요.

### PC에서
`index.html` 을 **Chrome 또는 Edge**로 열면 끝. (음성 인식 채점은 Chrome/Edge에서 동작)

### 스마트폰에서 (권장: 웹에 올리기)
기록이 기기별로 저장되므로 각자 자기 폰에서 쓰는 게 좋아요.
1. 이 폴더를 GitHub Pages / Netlify Drop(https://app.netlify.com/drop, 폴더 끌어다 놓기) 등에 올립니다.
2. 폰 Chrome에서 주소를 열고 **메뉴 → 홈 화면에 추가** → 앱처럼 사용 (오프라인도 동작).

### 같은 와이파이에서 임시로 테스트
```powershell
py -m http.server 8000
```
PC 주소 `http://<PC IP>:8000` 으로 폰에서 접속 (단, 마이크는 https에서만 동작할 수 있어요).

## 처음 설정
1. 학습자 등록 → 이름, 캐릭터, **레벨**(모르면 3분 배치고사), 시작 주(이번 주/다음 주 월요일).
2. 두 번째 사람도 같은 기기에서 등록하면 **팀 보드**가 보여요. 다른 기기라면 각자 등록.

## 화면 구성
| 탭 | 기능 |
|---|---|
| 🏠 홈 | 오늘의 레슨/시험/짝 미션, 주간 진행, 복습 개수, 밀린 레슨, 팀 보드 |
| 📚 레슨 | 12주 로드맵 (주제·완료·시험 점수) |
| 🔁 복습 | 간격 반복 카드, 오답 노트, 코치 보충 세트, 내 표현 사전 |
| 📊 기록 | 학습 달력, 시험 추이, 유형별 정답률, 약한 표현, 배지, 자동 추천, **결과 내보내기** |
| ⚙️ 설정 | 레벨 변경, 1주 미루기, 자유 모드, 음성 속도, 백업/가져오기 |

`report.html` — 두 사람 결과 파일을 불러와 나란히 비교하고 인쇄/PDF, 업데이트 요청 요약 생성.

## 폴더 구조
```
index.html, report.html, sw.js, manifest.json, icon.svg
css/style.css
js/
  content.js    콘텐츠 인덱스 + overrides 적용
  store.js      저장(localStorage) · 내보내기/가져오기
  speech.js     TTS 듣기 · 음성 인식 채점
  game.js       일정 · XP/레벨 · 연속 학습 · 간격 반복(SRS) · 배지
  analytics.js  학습 기록 요약 · 추천 · 업데이트용 요약
  app.js        화면(UI)
content/
  curriculum.js           12주 주제, 버전, 변경 내역
  placement.js            배치고사
  beginner_m1~m3.js       초급 1~3개월
  intermediate_m1~m3.js   중급 1~3개월
  overrides.js            ★ 결과 분석 후 업데이트하는 파일
docs/
  학습방법_리서치.md       학습 방법 근거
  업데이트_가이드.md        결과 → 업데이트 절차
results/                   내보낸 결과 JSON을 넣는 곳
```

## 게임 규칙 요약
- **XP**: 레슨 첫 완료 30 + 표현당 5 + 퀴즈 정답당 2 / 시험 정답당 3 + 합격 보너스 50 / 짝 미션 40 / 복습 카드당 2
- **레벨**: Starter 🌱 → Explorer 🧭 → Talker 💬 → Storyteller 📖 → Conversationalist 🎙️ → Fluent Friend 🌟
- **연속 학습 🔥**: 평일 기준. 주말엔 쉬어도 안 끊김.
- **배지 16종**: 첫 걸음, 한 주 완주, 연속 학습, 명사수, 만점, 월별 수료, 말문 트임, 영어 짝꿍 등
- **팀 보드**: 두 사람 주간 XP 합계 700 목표.
