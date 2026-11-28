/* 저장소: localStorage에 모든 학습자 데이터 저장 + 내보내기/가져오기 */
window.Store = (function () {
  const KEY = "dailyEnglish.v1";
  const SCHEMA = 1;
  let db = load();

  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY));
      if (d && d.profiles) return d;
    } catch (e) { /* ignore */ }
    return { schema: SCHEMA, profiles: {}, activeId: null, seenVersion: null };
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(db)); }
    catch (e) { console.warn("저장 실패", e); }
  }

  function newProfile(name, level, startDate, avatar) {
    const id = "p" + Date.now().toString(36);
    const p = {
      id: id, name: name, level: level, avatar: avatar || "🙂",
      createdAt: new Date().toISOString(), startDate: startDate,
      xp: 0, streak: 0, bestStreak: 0, lastStudyDate: null,
      days: {},      // "YYYY-MM-DD": { sec, xp, acts }
      lessons: {},   // lessonId: { done, date, sec, quiz:[ok,total], attempts }
      tests: {},     // testId: { best, attempts:[{date,score,correct,total,byType,wrong}] }
      items: {},     // itemId: { box, due, ok, ng, seen, last }
      badges: {},    // badgeId: date
      speakCount: 0, pairMissions: {}, placement: null,
      levelHistory: [{ date: today(), level: level, reason: "시작" }],
      settings: { rate: 0.95, freeMode: false, showKo: true },
      log: []        // {d, t, type, ref, v}
    };
    db.profiles[id] = p; db.activeId = id; save();
    return p;
  }

  function today(d) {
    d = d || new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function exportProfile(p) {
    return {
      app: "daily-english-12w", schema: SCHEMA,
      contentVersion: window.Content ? window.Content.version : null,
      exportedAt: new Date().toISOString(),
      profile: p,
      summary: window.Analytics ? window.Analytics.summary(p) : null
    };
  }

  function importData(obj) {
    // 단일 학습자 파일 또는 전체 백업 둘 다 지원
    const list = [];
    if (obj && obj.profile) list.push(obj.profile);
    else if (obj && obj.profiles) Object.values(obj.profiles).forEach(function (p) { list.push(p); });
    list.forEach(function (p) { db.profiles[p.id] = p; });
    if (list.length && !db.activeId) db.activeId = list[0].id;
    save();
    return list.length;
  }

  return {
    db: function () { return db; },
    save: save,
    today: today,
    newProfile: newProfile,
    profiles: function () { return Object.values(db.profiles); },
    active: function () { return db.profiles[db.activeId] || null; },
    setActive: function (id) { db.activeId = id; save(); },
    remove: function (id) { delete db.profiles[id]; if (db.activeId === id) db.activeId = null; save(); },
    exportProfile: exportProfile,
    exportAll: function () { return { app: "daily-english-12w", schema: SCHEMA, exportedAt: new Date().toISOString(), profiles: db.profiles }; },
    importData: importData
  };
})();
