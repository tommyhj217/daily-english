/* 게임 규칙: 일정(월~금 학습/주말 시험), XP·레벨, 연속학습, 간격반복(SRS), 배지 */
window.Game = (function () {
  const DAY = 86400000;
  const today = function () { return Store.today(); };

  function parse(s) { const a = s.split("-").map(Number); return new Date(a[0], a[1] - 1, a[2]); }
  function addDays(s, n) { const d = parse(s); d.setDate(d.getDate() + n); return Store.today(d); }
  function mondayOf(d) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; }
  function thisMonday() { return Store.today(mondayOf(new Date())); }
  function nextMonday() { return addDays(thisMonday(), 7); }

  /* ---------- 일정 ---------- */
  function schedule(p, now) {
    now = now || new Date();
    const weekRaw = Math.round((mondayOf(now) - parse(p.startDate)) / (7 * DAY)) + 1;
    const dow = (now.getDay() + 6) % 7; // 0=월 ... 5=토, 6=일
    return { weekRaw: weekRaw, week: Math.min(12, Math.max(1, weekRaw)), dow: dow,
      before: weekRaw < 1, finished: weekRaw > 12, weekend: dow >= 5 };
  }
  function lessonOpen(p, L) {
    if (p.settings.freeMode) return true;
    return L.week <= Math.max(1, schedule(p).weekRaw);
  }
  function testOpen(p, w) {
    if (p.settings.freeMode) return true;
    const s = schedule(p);
    return w < s.weekRaw || (w === s.weekRaw && s.weekend);
  }
  function weekDone(p, w) {
    return Content.weekLessons(p.level, w).filter(function (L) { return p.lessons[L.id] && p.lessons[L.id].done; }).length;
  }
  function backlog(p) {
    return Content.lessons(p.level).filter(function (L) { return lessonOpen(p, L) && !(p.lessons[L.id] && p.lessons[L.id].done); });
  }

  /* ---------- XP / 레벨 ---------- */
  const TITLES = [[1, "Starter", "🌱"], [3, "Explorer", "🧭"], [5, "Talker", "💬"], [7, "Storyteller", "📖"], [9, "Conversationalist", "🎙️"], [11, "Fluent Friend", "🌟"]];
  function levelOf(xp) { return Math.floor(Math.sqrt(xp / 40)) + 1; }
  function xpFor(lv) { return 40 * (lv - 1) * (lv - 1); }
  function rank(xp) {
    const lv = levelOf(xp);
    let t = TITLES[0]; TITLES.forEach(function (x) { if (lv >= x[0]) t = x; });
    const cur = xpFor(lv), nxt = xpFor(lv + 1);
    return { lv: lv, title: t[1], icon: t[2], pct: Math.round(100 * (xp - cur) / (nxt - cur)), toNext: nxt - xp };
  }

  function dayRec(p, d) { d = d || today(); return p.days[d] || (p.days[d] = { sec: 0, xp: 0, acts: 0 }); }

  function addXP(p, n, type, ref) {
    p.xp += n; dayRec(p).xp += n;
    log(p, type, ref, n);
  }
  function log(p, type, ref, v) {
    p.log.push({ d: today(), t: new Date().toISOString().slice(11, 16), type: type, ref: ref || null, v: v == null ? null : v });
    if (p.log.length > 3000) p.log = p.log.slice(-3000);
  }

  /** 학습했음을 기록: 시간 누적 + 연속학습(주말은 끊기지 않음) */
  function markStudy(p, sec) {
    const d = today(), r = dayRec(p, d);
    r.sec += Math.max(0, Math.round(sec || 0)); r.acts += 1;
    if (p.lastStudyDate !== d) {
      let ok = false;
      if (p.lastStudyDate) {
        ok = true;
        for (let x = addDays(p.lastStudyDate, 1); x < d; x = addDays(x, 1)) {
          const dw = parse(x).getDay();
          if (dw !== 0 && dw !== 6) { ok = false; break; }
        }
      }
      p.streak = ok ? p.streak + 1 : 1;
      p.bestStreak = Math.max(p.bestStreak, p.streak);
      p.lastStudyDate = d;
    }
  }
  function streakAlive(p) {
    if (!p.lastStudyDate) return 0;
    const d = today();
    for (let x = addDays(p.lastStudyDate, 1); x < d; x = addDays(x, 1)) {
      const dw = parse(x).getDay();
      if (dw !== 0 && dw !== 6) return 0;
    }
    return p.streak;
  }

  /* ---------- 간격 반복 (Leitner 6상자) ---------- */
  const INTERVAL = [0, 1, 2, 4, 7, 14, 30];
  function item(p, id) {
    return p.items[id] || (p.items[id] = { box: 1, due: addDays(today(), 1), ok: 0, ng: 0, seen: 0, last: null });
  }
  function introduce(p, id) { const it = item(p, id); it.seen++; }
  function answer(p, id, ok) {
    const it = item(p, id);
    if (ok) { it.ok++; it.box = Math.min(6, it.box + 1); }
    else { it.ng++; it.box = 1; }
    it.due = addDays(today(), INTERVAL[it.box]); it.last = today();
  }
  /** 자기평가: 0=몰라요, 1=헷갈려요, 2=알아요 */
  function rate(p, id, r) {
    const it = item(p, id);
    if (r === 0) { it.ng++; it.box = 1; it.due = addDays(today(), 1); }
    else if (r === 1) { it.box = Math.max(1, it.box); it.due = addDays(today(), 1); }
    else { it.ok++; it.box = Math.min(6, it.box + 1); it.due = addDays(today(), INTERVAL[it.box]); }
    it.last = today();
  }
  function due(p, n, exclude) {
    const t = today(), ex = exclude || [];
    return Object.keys(p.items)
      .filter(function (id) { return p.items[id].due <= t && Content.item(id) && ex.indexOf(id) < 0; })
      .sort(function (a, b) { return p.items[a].box - p.items[b].box || (p.items[a].due < p.items[b].due ? -1 : 1); })
      .slice(0, n || 999).map(Content.item);
  }
  function weakItems(p, n) {
    return Object.keys(p.items).filter(function (id) { return p.items[id].ng > 0 && Content.item(id); })
      .sort(function (a, b) {
        const A = p.items[a], B = p.items[b];
        return (B.ng - B.ok * 0.5) - (A.ng - A.ok * 0.5) || A.box - B.box;
      }).slice(0, n || 999).map(Content.item);
  }

  /* ---------- 배지 ---------- */
  const BADGES = [
    { id: "first", icon: "🎉", name: "첫 걸음", desc: "첫 레슨 완료", test: function (p) { return doneCount(p) >= 1; } },
    { id: "week1", icon: "📅", name: "한 주 완주", desc: "한 주 5레슨 모두 완료", test: function (p) { for (let w = 1; w <= 12; w++) if (weekDone(p, w) >= 5) return true; return false; } },
    { id: "s3", icon: "🔥", name: "3일 연속", desc: "3일 연속 학습", test: function (p) { return p.bestStreak >= 3; } },
    { id: "s10", icon: "🔥", name: "10일 연속", desc: "10일 연속 학습(주말 제외)", test: function (p) { return p.bestStreak >= 10; } },
    { id: "s30", icon: "🏅", name: "30일 연속", desc: "30일 연속 학습", test: function (p) { return p.bestStreak >= 30; } },
    { id: "t90", icon: "🎯", name: "명사수", desc: "시험 90점 이상", test: function (p) { return Object.values(p.tests).some(function (t) { return t.best >= 90; }); } },
    { id: "t100", icon: "💯", name: "만점", desc: "시험 100점", test: function (p) { return Object.values(p.tests).some(function (t) { return t.best >= 100; }); } },
    { id: "m1", icon: "🥉", name: "1개월 수료", desc: "1개월 종합시험 70점 이상", test: function (p) { return (p.tests["M1"] || {}).best >= 70; } },
    { id: "m2", icon: "🥈", name: "2개월 수료", desc: "2개월 종합시험 70점 이상", test: function (p) { return (p.tests["M2"] || {}).best >= 70; } },
    { id: "m3", icon: "🥇", name: "3개월 수료", desc: "최종 종합시험 70점 이상", test: function (p) { return (p.tests["M3"] || {}).best >= 70; } },
    { id: "e100", icon: "📚", name: "표현 100개", desc: "표현 100개 학습", test: function (p) { return Object.keys(p.items).length >= 100; } },
    { id: "e250", icon: "🧠", name: "표현 250개", desc: "표현 250개 학습", test: function (p) { return Object.keys(p.items).length >= 250; } },
    { id: "sp50", icon: "🎤", name: "말문 트임", desc: "말하기 연습 50회", test: function (p) { return p.speakCount >= 50; } },
    { id: "sp300", icon: "🗣️", name: "수다쟁이", desc: "말하기 연습 300회", test: function (p) { return p.speakCount >= 300; } },
    { id: "pair", icon: "🤝", name: "영어 짝꿍", desc: "주말 짝 대화 미션 완료", test: function (p) { return Object.keys(p.pairMissions).length >= 1; } },
    { id: "pair8", icon: "👫", name: "찰떡 파트너", desc: "짝 대화 미션 8회", test: function (p) { return Object.keys(p.pairMissions).length >= 8; } }
  ];
  function doneCount(p) { return Object.values(p.lessons).filter(function (l) { return l.done; }).length; }
  function checkBadges(p) {
    const got = [];
    BADGES.forEach(function (b) {
      if (!p.badges[b.id] && b.test(p)) { p.badges[b.id] = today(); got.push(b); log(p, "badge", b.id); }
    });
    return got;
  }

  /* ---------- 주간 팀 XP ---------- */
  function weekXP(p) {
    const mon = thisMonday(); let s = 0;
    for (let i = 0; i < 7; i++) { const r = p.days[addDays(mon, i)]; if (r) s += r.xp; }
    return s;
  }

  return {
    schedule: schedule, lessonOpen: lessonOpen, testOpen: testOpen, weekDone: weekDone, backlog: backlog,
    rank: rank, addXP: addXP, log: log, markStudy: markStudy, streakAlive: streakAlive,
    introduce: introduce, answer: answer, rate: rate, due: due, weakItems: weakItems,
    BADGES: BADGES, checkBadges: checkBadges, doneCount: doneCount, weekXP: weekXP,
    thisMonday: thisMonday, nextMonday: nextMonday, addDays: addDays, parse: parse
  };
})();
