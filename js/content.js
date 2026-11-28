/* 콘텐츠 인덱스: 레슨/표현 조회 + overrides 적용 */
window.Content = (function () {
  const C = window.CONTENT, O = window.OVERRIDES || {};
  const items = {};       // itemId -> item
  const byLevel = { beginner: [], intermediate: [] };

  // 1) 레슨 패치 적용
  Object.keys(O.lessonPatches || {}).forEach(function (id) {
    const lv = id[0] === "b" ? "beginner" : "intermediate";
    if (C[lv][id]) {
      const p = O.lessonPatches[id];
      if (p.t) C[lv][id].title = p.t;
      if (p.ex) C[lv][id].ex = p.ex;
      if (p.dlg) C[lv][id].dlg = p.dlg;
      if (p.m) C[lv][id].mission = p.m;
    }
  });

  // 2) 레슨 정렬 + 표현 인덱스
  ["beginner", "intermediate"].forEach(function (lv) {
    const arr = Object.values(C[lv]).sort(function (a, b) { return a.week - b.week || a.day - b.day; });
    byLevel[lv] = arr;
    arr.forEach(function (L) {
      L.items = L.ex.map(function (e, k) {
        const it = { id: L.id + "." + k, en: e[0], ko: e[1], tip: e[2] || "", lessonId: L.id, week: L.week, level: lv };
        items[it.id] = it;
        return it;
      });
    });
    // 3) 보충 표현 (extraReview)
    const extra = (O.extraReview && O.extraReview[lv]) || [];
    extra.forEach(function (e, k) {
      const id = "x-" + lv[0] + "-" + k;
      items[id] = { id: id, en: e[0], ko: e[1], tip: e[2] || "", lessonId: null, week: 0, level: lv, extra: true };
    });
  });

  function plain(s) { return String(s).replace(/[{}]/g, ""); }

  return {
    version: (O.contentVersion || window.CURRICULUM.contentVersion),
    plain: plain,
    lessons: function (lv) { return byLevel[lv]; },
    lesson: function (id) { const lv = id[0] === "b" ? "beginner" : "intermediate"; return C[lv][id]; },
    item: function (id) { return items[id]; },
    allItems: function (lv) { return Object.values(items).filter(function (i) { return i.level === lv; }); },
    weekItems: function (lv, w) { return byLevel[lv].filter(function (L) { return L.week === w; }).reduce(function (a, L) { return a.concat(L.items); }, []); },
    weekLessons: function (lv, w) { return byLevel[lv].filter(function (L) { return L.week === w; }); },
    extraItems: function (lv) { return Object.values(items).filter(function (i) { return i.level === lv && i.extra; }); },
    week: function (w) { return window.CURRICULUM.weeks[w - 1]; },
    totalWeeks: window.CURRICULUM.weeks.length
  };
})();
