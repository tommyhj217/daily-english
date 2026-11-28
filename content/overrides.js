/* =========================================================
 * 결과 분석 후 업데이트를 넣는 파일 (docs/업데이트_가이드.md 참고)
 *  - contentVersion: 올리면 앱에 "새 업데이트" 알림이 뜸 (curriculum.js의 changelog도 추가)
 *  - lessonPatches: 레슨 내용 일부 교체   { "b3-2": { ex: [...], m: "..." } }
 *  - extraReview:  약한 표현 보충 세트. 복습 탭 + 주말 시험에 자동 포함
 *                  { beginner: [["영어 {단어}", "뜻", "팁"]], intermediate: [...] }
 *  - coachNotes:   학습자별 코치 메모(홈 화면에 표시)  { "이름": "메시지" }
 * ========================================================= */
window.OVERRIDES = {
  contentVersion: null,
  lessonPatches: {},
  extraReview: { beginner: [], intermediate: [] },
  coachNotes: {}
};
