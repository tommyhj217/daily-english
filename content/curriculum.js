/* =========================================================
 * 12주 커리큘럼 정의 + 콘텐츠 등록 함수
 *  - 콘텐츠 파일(beginner_*.js, intermediate_*.js)은 addWeek()로 레슨을 등록한다.
 *  - 레슨/표현 ID는 진도 데이터의 키이므로 절대 바꾸지 말 것 (내용 수정은 OK).
 *    레슨 ID: b{주}-{일}  /  i{주}-{일}     표현 ID: {레슨ID}.{순번}
 * ========================================================= */
window.CURRICULUM = {
  contentVersion: "1.0.0",
  changelog: [
    { version: "1.0.0", date: "2026-11-28", notes: "최초 버전: 초급/중급 12주(60레슨씩), 주간·월간 시험, 배치고사" }
  ],
  levels: {
    beginner:     { label: "초급", short: "B", desc: "짧고 확실한 생존 표현 → 문장 덩어리로 말하기" },
    intermediate: { label: "중급", short: "I", desc: "자연스러운 구어 표현 → 질문을 이어가고 생각 말하기" }
  },
  // 두 학습자가 같은 주제를 다른 난이도로 배워서 주말에 함께 대화할 수 있게 구성
  weeks: [
    { w: 1,  ko: "인사와 자기소개",   en: "Greetings & Introductions" },
    { w: 2,  ko: "일상과 가족",       en: "Daily Life & Family" },
    { w: 3,  ko: "카페와 식당",       en: "Cafés & Restaurants" },
    { w: 4,  ko: "쇼핑",             en: "Shopping" },
    { w: 5,  ko: "길 찾기와 교통",    en: "Getting Around" },
    { w: 6,  ko: "날씨와 스몰토크",   en: "Small Talk" },
    { w: 7,  ko: "취미와 여가",       en: "Hobbies & Free Time" },
    { w: 8,  ko: "건강과 병원",       en: "Health" },
    { w: 9,  ko: "전화와 약속",       en: "Calls & Making Plans" },
    { w: 10, ko: "여행",             en: "Travel" },
    { w: 11, ko: "감정과 의견",       en: "Feelings & Opinions" },
    { w: 12, ko: "일과 인생 이야기",   en: "Work & Life Stories" }
  ],
  monthlyTestWeeks: [4, 8, 12]
};

window.CONTENT = { beginner: {}, intermediate: {} };

/**
 * addWeek(level, week, lessons)
 * lesson = {
 *   t:  "레슨 제목(한글)",
 *   ex: [["영어 문장 ({빈칸단어} 한 개 표시)", "한국어 뜻", "팁(선택)"], ...],
 *   dlg:[["A 대사", "번역"], ["B 대사", "번역"], ...]   // A/B 번갈아
 *   m:  "말하기 미션"
 * }
 */
window.addWeek = function (level, week, lessons) {
  const p = level === "beginner" ? "b" : "i";
  lessons.forEach(function (L, idx) {
    const day = idx + 1;
    const id = p + week + "-" + day;
    window.CONTENT[level][id] = {
      id: id, level: level, week: week, day: day,
      title: L.t, ex: L.ex, dlg: L.dlg || [], mission: L.m || ""
    };
  });
};
