# Daily English 12주 — 작업 메모 (Claude용)

정적 웹앱(빌드 없음, 일반 `<script>` 태그 → file:// 로도 동작). 두 명의 40대 학습자(초급/중급)가 사용.

## 결과 기반 업데이트 요청을 받으면
1. `results/*.json` 읽기 (`profile` + `summary`). 핵심: `summary.tests`, `summary.typeAcc`, `summary.weak`, `profile.tests[*].attempts[*].wrong`, `summary.avgMin`.
2. 수정은 우선 `content/overrides.js` 에서: `extraReview`(보충 표현, 정확히 하나의 `{빈칸}` 포함), `lessonPatches`, `coachNotes`(키 = 학습자 이름).
3. `overrides.contentVersion` 과 `curriculum.js` 의 `changelog` 를 함께 올리기.
4. **레슨/표현 ID(b{주}-{일}, i{주}-{일}, `.{순번}`)는 진도 키이므로 변경 금지.** 표현 순서를 바꾸면 기존 SRS 기록이 다른 표현에 붙으니, 교체 시 같은 자리에 넣을 것.
5. 분석 요약을 `results/analysis_YYYY-MM-DD.md` 로 남기기 (results 안 json/md는 .gitignore로 비공개 유지).
6. 배포: GitHub Pages (https://tommyhj217.github.io/daily-english/, 저장소 tommyhj217/daily-english, main 브랜치 루트). 사용자 확인 후 commit → `git push` 하면 1~2분 내 반영.

## 콘텐츠 규칙
- 레슨당 표현 5개, 각 표현에 `{단어}` 1개(빈칸 문제용), 대화는 A/B 교대(짝수 줄, 한 줄에 화자 섞지 말 것), 미션 1개.
- 초급 대화 4줄 내외, 중급 6~8줄.

## 검증
브라우저 콘솔: 모든 `Content.lessons(lv)` 가 60개, 표현마다 `{` 1개, `dlg.length` 짝수.
