/* 학습 기록 분석: 앱의 '기록' 탭, report.html, 내보내기 파일에서 공통 사용 */
window.Analytics = (function () {
  const TYPE_LABEL = { listen: "듣고 뜻 고르기", ko2en: "한→영 고르기", cloze: "빈칸 채우기", scramble: "문장 배열", speak: "말하기", next: "대화 이어가기" };
  const LV = { beginner: "초급", intermediate: "중급" };

  function parse(s) { const a = s.split("-").map(Number); return new Date(a[0], a[1] - 1, a[2]); }
  function weekOfDate(p, d) { return Math.floor((parse(d) - parse(p.startDate)) / (7 * 86400000)) + 1; }
  function testLabel(id) {
    if (id[0] === "W") return id.slice(1) + "주차 주간시험";
    if (id[0] === "M") return (id === "M3" ? "최종" : id.slice(1) + "개월") + " 종합시험";
    return id;
  }
  function itemOf(id) { return window.Content ? Content.item(id) : null; }

  function summary(p) {
    const days = Object.keys(p.days).sort();
    const studyDays = days.filter(function (d) { return p.days[d].sec > 0 || p.days[d].xp > 0; });
    const totalSec = days.reduce(function (s, d) { return s + p.days[d].sec; }, 0);
    const lessonsDone = Object.values(p.lessons).filter(function (l) { return l.done; }).length;
    const itemIds = Object.keys(p.items);
    const mastered = itemIds.filter(function (id) { return p.items[id].box >= 4; }).length;

    const tests = Object.keys(p.tests).map(function (id) {
      const t = p.tests[id], last = t.attempts[t.attempts.length - 1];
      return { id: id, label: testLabel(id), best: t.best, last: last.score, first: t.attempts[0].score, attempts: t.attempts.length, date: last.date, byType: last.byType };
    }).sort(function (a, b) {
      const k = function (x) { return x.id[0] === "W" ? +x.id.slice(1) * 10 : (+x.id.slice(1)) * 40 + 5; };
      return k(a) - k(b);
    });
    const firstScores = tests.map(function (t) { return t.first; });
    const testAvg = firstScores.length ? Math.round(firstScores.reduce(function (a, b) { return a + b; }, 0) / firstScores.length) : null;

    const typeAcc = {};
    Object.keys(p.typeStats || {}).forEach(function (k) {
      const v = p.typeStats[k];
      if (v[1] > 0) typeAcc[k] = { label: TYPE_LABEL[k] || k, ok: v[0], total: v[1], pct: Math.round(100 * v[0] / v[1]) };
    });

    const weeks = [];
    for (let w = 1; w <= 12; w++) {
      const prefix = (p.level === "beginner" ? "b" : "i") + w + "-";
      const done = Object.keys(p.lessons).filter(function (id) { return id.indexOf(prefix) === 0 && p.lessons[id].done; }).length;
      const sec = days.filter(function (d) { return weekOfDate(p, d) === w; }).reduce(function (s, d) { return s + p.days[d].sec; }, 0);
      weeks.push({ w: w, lessons: done, min: Math.round(sec / 60), test: p.tests["W" + w] ? p.tests["W" + w].best : null });
    }

    const weak = Object.keys(p.items).filter(function (id) { return p.items[id].ng > 0; })
      .sort(function (a, b) { return (p.items[b].ng - p.items[b].ok * 0.5) - (p.items[a].ng - p.items[a].ok * 0.5); })
      .slice(0, 15).map(function (id) {
        const it = itemOf(id) || {};
        return { id: id, en: (it.en || "").replace(/[{}]/g, ""), ko: it.ko || "", ng: p.items[id].ng, ok: p.items[id].ok, box: p.items[id].box };
      });

    const s = {
      name: p.name, level: p.level, levelLabel: LV[p.level], startDate: p.startDate,
      xp: p.xp, bestStreak: p.bestStreak, speakCount: p.speakCount,
      studyDays: studyDays.length, totalMin: Math.round(totalSec / 60),
      avgMin: studyDays.length ? Math.round(totalSec / 60 / studyDays.length) : 0,
      lessonsDone: lessonsDone, lessonsTotal: 60,
      expressions: itemIds.length, mastered: mastered,
      tests: tests, testAvg: testAvg, typeAcc: typeAcc, weeks: weeks, weak: weak,
      pairMissions: Object.keys(p.pairMissions || {}).length,
      badges: Object.keys(p.badges).length, placement: p.placement, levelHistory: p.levelHistory
    };
    s.recommendations = recommend(p, s);
    return s;
  }

  function recommend(p, s) {
    const r = [];
    const recent = s.tests.slice(-2).map(function (t) { return t.first; });
    const avgRecent = recent.length ? recent.reduce(function (a, b) { return a + b; }, 0) / recent.length : null;
    if (avgRecent != null && avgRecent >= 92 && p.level === "beginner" && recent.length >= 2)
      r.push("최근 시험 평균 " + Math.round(avgRecent) + "점 → 중급 레슨 병행 또는 레벨 상향 검토");
    if (avgRecent != null && avgRecent < 60)
      r.push("최근 시험 평균 " + Math.round(avgRecent) + "점 → 새 진도보다 복습 비중 늘리기 (레슨 수 축소/보충 표현 추가)");
    Object.keys(s.typeAcc).forEach(function (k) {
      const a = s.typeAcc[k];
      if (a.total >= 10 && a.pct < 60) {
        if (k === "listen") r.push("듣기 정답률 " + a.pct + "% → 대화 쉐도잉 반복, 느린 속도 듣기 추가");
        else if (k === "speak") r.push("말하기 정답률 " + a.pct + "% → 짧은 문장 소리 내어 반복, 롤플레이 비중 확대");
        else if (k === "scramble") r.push("문장 배열 정답률 " + a.pct + "% → 어순 패턴 연습 필요");
        else r.push(a.label + " 정답률 " + a.pct + "% → 해당 유형 보충");
      }
    });
    if (s.studyDays >= 5 && s.avgMin < 12) r.push("하루 평균 " + s.avgMin + "분 → 20분 목표, 출퇴근 시간 대화 듣기 활용 권장");
    if (s.weak.length >= 8) r.push("반복 오답 표현 " + s.weak.length + "개 → overrides.js extraReview에 보충 세트로 추가 권장");
    if (!r.length) r.push("현재 페이스 유지 👍");
    return r;
  }

  /** Claude에게 붙여넣을 업데이트 요청용 요약 */
  function markdown(p) {
    const s = summary(p);
    const L = [];
    L.push("## " + s.name + " (" + s.levelLabel + ")");
    L.push("- 시작일: " + s.startDate + " / 학습일 " + s.studyDays + "일 / 총 " + s.totalMin + "분 (하루 평균 " + s.avgMin + "분)");
    L.push("- 레슨 " + s.lessonsDone + "/60, 익힌 표현 " + s.expressions + "개 (장기기억 " + s.mastered + "개), XP " + s.xp + ", 최고 연속 " + s.bestStreak + "일, 말하기 " + s.speakCount + "회");
    if (s.placement) L.push("- 배치고사: " + s.placement.score + "/12");
    L.push("- 시험(첫 응시 점수 기준 평균): " + (s.testAvg == null ? "없음" : s.testAvg + "점"));
    s.tests.forEach(function (t) { L.push("  - " + t.label + ": 첫 " + t.first + "점 / 최고 " + t.best + "점 (" + t.attempts + "회)"); });
    const ta = Object.values(s.typeAcc);
    if (ta.length) L.push("- 유형별 정답률: " + ta.map(function (a) { return a.label + " " + a.pct + "%(" + a.total + ")"; }).join(", "));
    if (s.weak.length) {
      L.push("- 자주 틀린 표현:");
      s.weak.forEach(function (w) { L.push("  - `" + w.id + "` " + w.en + " (" + w.ko + ") 오답 " + w.ng + " / 정답 " + w.ok); });
    }
    L.push("- 자동 추천: " + s.recommendations.join(" / "));
    return L.join("\n");
  }

  return { summary: summary, markdown: markdown, TYPE_LABEL: TYPE_LABEL, testLabel: testLabel };
})();
