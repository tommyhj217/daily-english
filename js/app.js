/* =========================================================
 * Daily English 12주 — 메인 UI
 * ========================================================= */
(function () {
  "use strict";
  const app = document.getElementById("app");
  const CUR = window.CURRICULUM;
  let P = null;          // 현재 학습자
  let flowCleanup = null;
  let playToken = 0;     // 연속 재생 취소용

  /* ---------- 유틸 ---------- */
  const esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  const plain = function (s) { return String(s).replace(/[{}]/g, ""); };
  const hl = function (s) { return esc(s).replace(/\{([^}]+)\}/g, "<b class='key'>$1</b>"); };
  const shuffle = function (a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  const sample = function (a, n) { return shuffle(a).slice(0, n); };
  const today = function () { return Store.today(); };
  const DOW = ["월", "화", "수", "목", "금", "토", "일"];
  const LV = function (lv) { return CUR.levels[lv].label; };
  function save() { Store.save(); }
  function on(sel, fn) { app.querySelectorAll(sel).forEach(function (el) { el.addEventListener("click", function (e) { fn(el, e); }); }); }
  function $(sel) { return app.querySelector(sel); }
  function screen(html) { Speech.stop(); playToken++; app.innerHTML = html; window.scrollTo(0, 0); }
  function sayBtn(text, label) { return "<button class='icon' data-say='" + esc(plain(text)) + "' title='듣기'>" + (label || "🔊") + "</button>"; }
  function slowBtn(text) { return "<button class='icon' data-say='" + esc(plain(text)) + "' data-slow='1' title='천천히'>🐢</button>"; }
  function micBtn(target) { return "<span class='micwrap'><button class='icon mic' data-mic='" + esc(plain(target || "")) + "' title='말하기'>🎤</button><span class='mic-out'></span></span>"; }
  function toast(msg) {
    const t = document.createElement("div"); t.className = "toast"; t.textContent = msg;
    document.body.appendChild(t); setTimeout(function () { t.classList.add("show"); }, 10);
    setTimeout(function () { t.classList.remove("show"); setTimeout(function () { t.remove(); }, 400); }, 2200);
  }
  function download(name, obj) {
    const blob = new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function copyText(txt) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(txt).then(function () { toast("복사했어요"); });
    const ta = document.createElement("textarea"); ta.value = txt; document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); toast("복사했어요"); } catch (e) { alert(txt); } ta.remove();
  }
  function typeStat(type, ok) {
    P.typeStats = P.typeStats || {};
    const s = P.typeStats[type] || (P.typeStats[type] = [0, 0]);
    if (ok) s[0]++; s[1]++;
  }

  /* ---------- 전역: 듣기 / 말하기 버튼 ---------- */
  document.addEventListener("click", function (e) {
    const s = e.target.closest("[data-say]");
    if (s) { Speech.speak(s.dataset.say, s.dataset.slow === "1"); return; }
    const m = e.target.closest("[data-mic]");
    if (m) doMic(m);
  });

  function doMic(btn) {
    const target = btn.dataset.mic;
    const out = btn.parentElement.querySelector(".mic-out");
    if (P) { P.speakCount++; save(); }
    if (!Speech.canListen()) {
      out.innerHTML = "<small>이 브라우저는 음성 인식이 안 돼요(Chrome/Edge 권장). 소리 내어 말해 보세요 🙂</small>";
      if (btn.onScore) btn.onScore(null);
      return;
    }
    if (btn.classList.contains("rec")) return;
    btn.classList.add("rec"); out.innerHTML = "<small>듣고 있어요… 말해 보세요</small>";
    Speech.listen().then(function (alts) {
      btn.classList.remove("rec");
      if (!alts.length) { out.innerHTML = "<small>잘 안 들렸어요. 다시 눌러 주세요</small>"; return; }
      if (!target) { out.innerHTML = "<small>🗣️ “" + esc(alts[0]) + "”</small>"; if (btn.onScore) btn.onScore(100, alts[0]); return; }
      const sc = Speech.score(target, alts);
      const cls = sc >= 80 ? "good" : sc >= 60 ? "mid" : "bad";
      const msg = sc >= 80 ? "훌륭해요!" : sc >= 60 ? "거의 다 왔어요" : "한 번 더!";
      out.innerHTML = "<small class='" + cls + "'>" + sc + "점 · " + msg + "<br>🗣️ “" + esc(alts[0]) + "”</small>";
      if (btn.onScore) btn.onScore(sc, alts[0]);
    }).catch(function (err) {
      btn.classList.remove("rec");
      out.innerHTML = "<small>" + (err === "not-allowed" ? "마이크 권한을 허용해 주세요" : "음성 인식 오류(" + esc(err) + ")") + "</small>";
    });
  }

  /* =========================================================
   * 시작: 학습자 선택
   * ========================================================= */
  function boot() {
    P = Store.active();
    if (P) { Speech.setRate(P.settings.rate); viewHome(); }
    else if (Store.profiles().length) viewProfiles();
    else viewNewProfile();
  }

  function viewProfiles() {
    P = null;
    const list = Store.profiles().map(function (p) {
      const r = Game.rank(p.xp);
      return "<button class='card profile' data-id='" + p.id + "'><span class='avatar'>" + esc(p.avatar) + "</span><span><b>" + esc(p.name) + "</b><br><small>" + LV(p.level) + " · Lv." + r.lv + " " + r.title + " · 🔥" + Game.streakAlive(p) + "</small></span></button>";
    }).join("");
    screen("<main class='center'><h1 class='logo'>Daily English <span>12주</span></h1><p class='muted'>누가 공부할까요?</p>" + list +
      "<button class='btn ghost' id='add'>+ 학습자 추가</button><p class='muted small'><a href='report.html'>📊 두 사람 학습 리포트 보기</a></p></main>");
    on(".profile", function (el) { Store.setActive(el.dataset.id); boot(); });
    on("#add", function () { viewNewProfile(); });
  }

  /* ---------- 학습자 등록 + 배치고사 ---------- */
  const draft = { name: "", avatar: "🙂", level: null, start: null, placement: null };
  function viewNewProfile() {
    P = null;
    const avs = ["🙂", "😎", "🦊", "🐻", "🐯", "🐰", "🌻", "🚀", "☕", "⛳"];
    const thisMon = Game.thisMonday(), nextMon = Game.nextMonday();
    draft.start = draft.start || thisMon;
    const rec = draft.placement ? "<div class='note'>배치고사 " + draft.placement.score + "/12점 → <b>" + (draft.placement.score >= 7 ? "중급" : "초급") + "</b> 추천</div>" : "";
    screen("<main><h2>학습자 등록</h2>" +
      "<label>이름<input id='nm' value='" + esc(draft.name) + "' placeholder='예: 민수'></label>" +
      "<div class='label'>캐릭터</div><div class='avs'>" + avs.map(function (a) { return "<button class='av" + (a === draft.avatar ? " on" : "") + "' data-a='" + a + "'>" + a + "</button>"; }).join("") + "</div>" +
      "<div class='label'>레벨</div>" + rec +
      "<div class='seg'><button class='lv" + (draft.level === "beginner" ? " on" : "") + "' data-l='beginner'><b>초급</b><br><small>" + CUR.levels.beginner.desc + "</small></button>" +
      "<button class='lv" + (draft.level === "intermediate" ? " on" : "") + "' data-l='intermediate'><b>중급</b><br><small>" + CUR.levels.intermediate.desc + "</small></button></div>" +
      "<button class='btn ghost' id='pt'>📝 잘 모르겠어요 → 3분 배치고사</button>" +
      "<div class='label'>시작 주 (월~금 학습, 토 주간시험, 일 짝 대화·복습)</div>" +
      "<div class='seg'><button class='st" + (draft.start === thisMon ? " on" : "") + "' data-s='" + thisMon + "'>이번 주<br><small>" + thisMon + " 월</small></button>" +
      "<button class='st" + (draft.start === nextMon ? " on" : "") + "' data-s='" + nextMon + "'>다음 주<br><small>" + nextMon + " 월</small></button></div>" +
      "<button class='btn primary' id='go'>시작하기</button>" +
      (Store.profiles().length ? "<button class='btn ghost' id='back'>← 돌아가기</button>" : "") +
      "<p class='muted small'>기존 기록 파일이 있다면 <a href='#' id='imp'>가져오기</a></p></main>");
    const keep = function () { draft.name = $("#nm").value.trim(); };
    on(".av", function (el) { keep(); draft.avatar = el.dataset.a; viewNewProfile(); });
    on(".lv", function (el) { keep(); draft.level = el.dataset.l; viewNewProfile(); });
    on(".st", function (el) { keep(); draft.start = el.dataset.s; viewNewProfile(); });
    on("#pt", function () { keep(); runPlacement(); });
    on("#back", function () { viewProfiles(); });
    on("#imp", function (el, e) { e.preventDefault(); importFile(); });
    on("#go", function () {
      keep();
      if (!draft.name) return toast("이름을 입력해 주세요");
      if (!draft.level) return toast("레벨을 골라 주세요");
      P = Store.newProfile(draft.name, draft.level, draft.start, draft.avatar);
      P.placement = draft.placement;
      Game.log(P, "start", draft.level); save();
      Object.assign(draft, { name: "", avatar: "🙂", level: null, start: null, placement: null });
      viewHome();
    });
  }

  function runPlacement() {
    const qs = window.PLACEMENT.map(function (q) {
      const order = shuffle([0, 1, 2, 3]);
      return { q: q.q, o: order.map(function (i) { return q.o[i]; }), a: order.indexOf(q.a) };
    });
    let i = 0, score = 0;
    function show() {
      if (i >= qs.length) {
        draft.placement = { score: score, date: today() };
        draft.level = score >= 7 ? "intermediate" : "beginner";
        return viewNewProfile();
      }
      const q = qs[i];
      screen("<main><div class='progress'><div style='width:" + (100 * i / qs.length) + "%'></div></div><p class='muted'>배치고사 " + (i + 1) + "/" + qs.length + " · 모르면 '모르겠어요'</p><h3>" + esc(q.q) + "</h3>" +
        q.o.map(function (o, k) { return "<button class='opt' data-k='" + k + "'>" + esc(o) + "</button>"; }).join("") +
        "<button class='btn ghost' data-k='-1'>모르겠어요</button></main>");
      on("[data-k]", function (el) { if (+el.dataset.k === q.a) score++; i++; show(); });
    }
    show();
  }

  /* =========================================================
   * 공통 레이아웃
   * ========================================================= */
  function shell(tab, inner) {
    const r = Game.rank(P.xp);
    const tabs = [["home", "🏠", "홈"], ["lessons", "📚", "레슨"], ["review", "🔁", "복습"], ["history", "📊", "기록"], ["settings", "⚙️", "설정"]];
    screen("<header class='top'><button class='who' id='who'><span class='avatar sm'>" + esc(P.avatar) + "</span><span><b>" + esc(P.name) + "</b> <span class='tag " + P.level + "'>" + LV(P.level) + "</span><br><small>" + r.icon + " Lv." + r.lv + " " + r.title + "</small></span></button>" +
      "<div class='stats'><span title='연속 학습(주말 제외)'>🔥 " + Game.streakAlive(P) + "</span><span title='경험치'>⭐ " + P.xp + "</span></div>" +
      "<div class='xpbar'><div style='width:" + r.pct + "%'></div></div></header>" +
      "<main>" + inner + "</main>" +
      "<nav class='tabbar'>" + tabs.map(function (t) { return "<button class='" + (t[0] === tab ? "on" : "") + "' data-tab='" + t[0] + "'><span>" + t[1] + "</span>" + t[2] + "</button>"; }).join("") + "</nav>");
    on("[data-tab]", function (el) { ({ home: viewHome, lessons: viewLessons, review: viewReview, history: viewHistory, settings: viewSettings })[el.dataset.tab](); });
    on("#who", function () { viewProfiles(); });
  }

  /* =========================================================
   * 홈
   * ========================================================= */
  function viewHome() {
    const s = Game.schedule(P);
    const wk = Content.week(s.week);
    let main = "";
    // 업데이트 알림
    const db = Store.db();
    if (db.seenVersion && db.seenVersion !== Content.version) {
      const ch = CUR.changelog.filter(function (c) { return c.version === Content.version; })[0];
      main += "<div class='note upd'>✨ 학습 콘텐츠가 v" + esc(Content.version) + "로 업데이트됐어요" + (ch ? "<br><small>" + esc(ch.notes) + "</small>" : "") + " <button class='link' id='seen'>확인</button></div>";
    } else if (!db.seenVersion) { db.seenVersion = Content.version; save(); }
    const coach = (window.OVERRIDES.coachNotes || {})[P.name];
    if (coach) main += "<div class='note coach'>🧑‍🏫 코치 메모<br>" + esc(coach) + "</div>";

    // 오늘 할 일
    let todayCard = "";
    if (s.finished) {
      todayCard = "<div class='card hero'><div class='kicker'>🎓 12주 과정 수료!</div><h2>수고 많으셨어요</h2><p>기록 탭에서 3개월 학습 결과를 확인하고, 결과 파일을 내보내 다음 과정 업데이트에 활용하세요.</p><button class='btn primary' data-go='history'>내 기록 보기</button></div>";
    } else if (s.before) {
      const L = Content.weekLessons(P.level, 1)[0];
      todayCard = "<div class='card hero'><div class='kicker'>시작 전 · " + P.startDate + "(월) 시작</div><h2>1주차 미리보기</h2><p>" + esc(L.title) + "</p><button class='btn primary' data-lesson='" + L.id + "'>미리 해보기</button></div>";
    } else if (!s.weekend) {
      const L = Content.weekLessons(P.level, s.week)[s.dow];
      const done = P.lessons[L.id] && P.lessons[L.id].done;
      todayCard = "<div class='card hero'><div class='kicker'>" + s.week + "주차 · " + esc(wk.ko) + " · " + DOW[s.dow] + "요일</div><h2>" + esc(L.title) + "</h2>" +
        "<p class='muted'>약 20분 · 복습 → 표현 → 대화 쉐도잉 → 퀴즈 → 말하기 미션</p>" +
        (done ? "<p class='good'>✅ 오늘 레슨 완료! 복습이나 다시 하기로 더 익혀 보세요.</p><button class='btn' data-lesson='" + L.id + "'>다시 하기</button>"
          : "<button class='btn primary big' data-lesson='" + L.id + "'>오늘 레슨 시작 ▶</button>") + "</div>";
    } else {
      const tW = P.tests["W" + s.week];
      const monthly = CUR.monthlyTestWeeks.indexOf(s.week) >= 0;
      const mId = "M" + (CUR.monthlyTestWeeks.indexOf(s.week) + 1);
      const left = 5 - Game.weekDone(P, s.week);
      todayCard = "<div class='card hero'><div class='kicker'>" + s.week + "주차 주말 · " + esc(wk.ko) + "</div>" +
        "<h2>" + (s.dow === 5 ? "🏆 주간 시험의 날" : "🤝 짝 대화 & 복습의 날") + "</h2>" +
        (left > 0 ? "<p class='warn'>이번 주 레슨 " + left + "개가 남았어요. 먼저 끝내면 점수가 더 좋아요!</p>" : "") +
        "<button class='btn " + (tW ? "" : "primary big") + "' data-test='W" + s.week + "'>" + (tW ? "주간 시험 다시 보기 (최고 " + tW.best + "점)" : "주간 시험 보기 (20문항 · 10분)") + "</button>" +
        (monthly ? "<button class='btn " + (P.tests[mId] ? "" : "primary") + "' data-test='" + mId + "'>" + (s.week === 12 ? "🎓 최종" : "📘 " + (CUR.monthlyTestWeeks.indexOf(s.week) + 1) + "개월") + " 종합 시험 (30문항)" + (P.tests[mId] ? " · 최고 " + P.tests[mId].best + "점" : "") + "</button>" : "") +
        "<button class='btn' data-pair='" + s.week + "'>🤝 짝 대화 미션" + (P.pairMissions[s.week] ? " ✅" : " (+40XP)") + "</button></div>";
    }
    main += todayCard;

    // 이번 주 진행
    if (!s.before && !s.finished) {
      const ls = Content.weekLessons(P.level, s.week);
      main += "<div class='card'><div class='row between'><b>" + s.week + "주차 진행</b><small class='muted'>" + esc(wk.en) + "</small></div><div class='weekstrip'>" +
        ls.map(function (L, i) {
          const d = P.lessons[L.id] && P.lessons[L.id].done;
          return "<button class='day" + (d ? " done" : "") + (i === s.dow ? " now" : "") + "' data-lesson='" + L.id + "'>" + DOW[i] + "<br>" + (d ? "✅" : "·") + "</button>";
        }).join("") +
        "<button class='day test" + (P.tests["W" + s.week] ? " done" : "") + (s.dow === 5 ? " now" : "") + "' data-test='W" + s.week + "'>토<br>" + (P.tests["W" + s.week] ? P.tests["W" + s.week].best : "📝") + "</button>" +
        "<button class='day test" + (P.pairMissions[s.week] ? " done" : "") + (s.dow === 6 ? " now" : "") + "' data-pair='" + s.week + "'>일<br>" + (P.pairMissions[s.week] ? "✅" : "🤝") + "</button></div></div>";
    }

    // 밀린 레슨 / 복습
    const back = Game.backlog(P).filter(function (L) { return !(L.week === s.week && L.day - 1 >= s.dow); });
    const dueN = Game.due(P).length;
    main += "<div class='grid2'>" +
      "<button class='card tile' data-go='review'><span class='big'>🔁</span><b>복습 " + dueN + "개</b><small>간격 반복 카드</small></button>" +
      (back.length ? "<button class='card tile' data-lesson='" + back[0].id + "'><span class='big'>⏪</span><b>밀린 레슨 " + back.length + "개</b><small>" + back[0].week + "주 " + DOW[back[0].day - 1] + " 이어하기</small></button>"
        : "<button class='card tile' data-go='lessons'><span class='big'>📚</span><b>전체 레슨</b><small>12주 로드맵</small></button>") + "</div>";

    // 듀오 보드
    const ps = Store.profiles();
    if (ps.length > 1) {
      const team = ps.reduce(function (a, p) { return a + Game.weekXP(p); }, 0), goal = 700;
      const mx = Math.max.apply(null, ps.map(Game.weekXP).concat([1]));
      main += "<div class='card'><div class='row between'><b>🤝 이번 주 팀 보드</b><small>팀 목표 " + Math.min(team, goal) + "/" + goal + " XP</small></div>" +
        "<div class='progress'><div style='width:" + Math.min(100, 100 * team / goal) + "%'></div></div>" +
        ps.map(function (p) {
          const x = Game.weekXP(p);
          return "<div class='duo'><span>" + esc(p.avatar) + " " + esc(p.name) + " <small class='muted'>" + LV(p.level) + " · 🔥" + Game.streakAlive(p) + "</small></span><div class='bar'><div style='width:" + (100 * x / mx) + "%'></div></div><b>" + x + "</b></div>";
        }).join("") + (team >= goal ? "<p class='good small'>🎉 팀 목표 달성! 주말에 서로 칭찬해 주세요.</p>" : "") + "</div>";
    } else {
      main += "<div class='card muted small'>💡 함께 공부할 사람을 <a href='#' id='addp'>학습자로 추가</a>하면 팀 보드와 짝 대화 미션을 쓸 수 있어요.</div>";
    }
    main += "<div class='card tipcard'><b>오늘의 학습 원칙</b><br><small>" + esc(dailyTip()) + "</small></div>";

    shell("home", main);
    bindCommon();
    on("#seen", function () { db.seenVersion = Content.version; save(); viewHome(); });
    on("#addp", function (el, e) { e.preventDefault(); viewNewProfile(); });
  }

  function dailyTip() {
    const tips = [
      "눈으로만 보지 말고 반드시 소리 내어 말하세요. 입이 기억해야 대화에서 나옵니다.",
      "정답을 바로 보지 말고 2~3초라도 먼저 떠올려 보세요(인출 연습). 기억이 훨씬 오래가요.",
      "쉐도잉은 문장을 0.5초 늦게 그림자처럼 따라 말하는 것. 억양과 리듬까지 흉내 내세요.",
      "단어보다 '덩어리 표현'을 통째로 외우세요. 실제 대화의 70%는 정해진 표현의 조합이에요.",
      "틀린 문제는 실패가 아니라 다음 복습 일정이에요. 앱이 알아서 다시 보여줍니다.",
      "출퇴근길에 오늘 대화를 한 번 더 들으면 하루 학습량이 두 배가 됩니다.",
      "오늘 배운 표현을 혼잣말로 하루에 한 번 써 보세요. 'I need to...' 처럼요.",
      "완벽한 문법보다 끊기지 않고 말하는 게 먼저예요. 틀려도 계속 말하기!"
    ];
    return tips[new Date().getDate() % tips.length];
  }

  function bindCommon() {
    on("[data-lesson]", function (el) {
      const L = Content.lesson(el.dataset.lesson);
      if (!Game.lessonOpen(P, L)) return toast(L.week + "주차 월요일에 열려요 (설정 > 자유 모드로 열 수 있어요)");
      startLesson(L.id);
    });
    on("[data-test]", function (el) {
      const id = el.dataset.test, w = id[0] === "W" ? +id.slice(1) : CUR.monthlyTestWeeks[+id.slice(1) - 1];
      if (!Game.testOpen(P, w)) return toast(w + "주차 토요일에 열려요");
      startTest(id);
    });
    on("[data-pair]", function (el) {
      const w = +el.dataset.pair;
      if (!Game.testOpen(P, w)) return toast(w + "주차 주말에 열려요");
      viewPair(w);
    });
    on("[data-go]", function (el) { ({ review: viewReview, lessons: viewLessons, history: viewHistory })[el.dataset.go](); });
  }

  /* =========================================================
   * 레슨 목록 (12주 로드맵)
   * ========================================================= */
  function viewLessons() {
    const s = Game.schedule(P);
    let html = "<h2>12주 로드맵 <small class='muted'>" + LV(P.level) + "</small></h2>";
    CUR.weeks.forEach(function (wk) {
      const w = wk.w, ls = Content.weekLessons(P.level, w), done = Game.weekDone(P, w);
      const open = w === s.week;
      const mIdx = CUR.monthlyTestWeeks.indexOf(w);
      html += "<details class='card week'" + (open ? " open" : "") + "><summary><span class='wn'>" + w + "주</span><span><b>" + esc(wk.ko) + "</b><br><small class='muted'>" + esc(wk.en) + "</small></span><span class='wp'>" + done + "/5" +
        (P.tests["W" + w] ? " · " + P.tests["W" + w].best + "점" : "") + "</span></summary>" +
        ls.map(function (L) {
          const d = P.lessons[L.id] && P.lessons[L.id].done, op = Game.lessonOpen(P, L);
          return "<button class='lrow" + (op ? "" : " locked") + "' data-lesson='" + L.id + "'><span>" + (d ? "✅" : op ? "▶️" : "🔒") + "</span><span>" + DOW[L.day - 1] + " · " + esc(L.title) + "</span></button>";
        }).join("") +
        "<button class='lrow test' data-test='W" + w + "'><span>" + (P.tests["W" + w] ? "🏆" : "📝") + "</span><span>토 · 주간 시험" + (P.tests["W" + w] ? " (최고 " + P.tests["W" + w].best + "점)" : "") + "</span></button>" +
        (mIdx >= 0 ? "<button class='lrow test' data-test='M" + (mIdx + 1) + "'><span>" + (P.tests["M" + (mIdx + 1)] ? "🥇" : "📘") + "</span><span>일 · " + (w === 12 ? "최종" : (mIdx + 1) + "개월") + " 종합 시험" + (P.tests["M" + (mIdx + 1)] ? " (최고 " + P.tests["M" + (mIdx + 1)].best + "점)" : "") + "</span></button>" : "") +
        "<button class='lrow test' data-pair='" + w + "'><span>" + (P.pairMissions[w] ? "✅" : "🤝") + "</span><span>일 · 짝 대화 미션</span></button>" +
        "</details>";
    });
    shell("lessons", html);
    bindCommon();
  }

  /* =========================================================
   * 레슨 진행 (복습 → 표현 → 대화 → 퀴즈 → 미션)
   * ========================================================= */
  function flowHeader(title, steps, cur) {
    return "<header class='flowtop'><button class='icon' id='x'>✕</button><div class='steps'>" +
      steps.map(function (s, i) { return "<span class='" + (i < cur ? "done" : i === cur ? "now" : "") + "'>" + s + "</span>"; }).join("") +
      "</div></header><div class='flowtitle'>" + esc(title) + "</div>";
  }

  function startLesson(id) {
    const L = Content.lesson(id);
    const t0 = Date.now();
    const warm = Game.due(P, 6, L.items.map(function (i) { return i.id; }));
    const steps = [], labels = [];
    if (warm.length) { steps.push(function (n) { stepFlash(warm, n, "워밍업 복습", "어제까지 배운 표현이에요. 한국어를 보고 영어로 먼저 말해 보세요."); }); labels.push("복습"); }
    steps.push(function (n) { stepLearn(L, n); }); labels.push("표현");
    if (L.dlg.length) { steps.push(function (n) { stepDialogue(L, n); }); labels.push("대화"); }
    steps.push(function (n) { stepQuiz(L, n); }); labels.push("퀴즈");
    steps.push(function (n) { stepMission(L, n); }); labels.push("미션");

    let cur = 0, quizRes = [];
    const ctx = {
      header: function () { return flowHeader(L.week + "주차 " + DOW[L.day - 1] + " · " + L.title, labels, cur); },
      setQuiz: function (r) { quizRes = r; },
      exit: function () {
        const sec = (Date.now() - t0) / 1000;
        if (sec > 60) { Game.markStudy(P, Math.min(sec, 3600)); save(); }
        viewHome();
      }
    };
    LESSON_CTX = ctx;
    function next() {
      cur++;
      if (cur < steps.length) return run();
      // 완료
      const sec = Math.min((Date.now() - t0) / 1000, 3600);
      const rec = P.lessons[L.id] || (P.lessons[L.id] = { done: false, attempts: 0 });
      const first = !rec.done;
      const ok = quizRes.filter(function (r) { return r.ok; }).length;
      rec.done = true; rec.date = today(); rec.sec = Math.round(sec); rec.quiz = [ok, quizRes.length]; rec.attempts++;
      const xp = first ? 30 + 5 * L.items.length + 2 * ok : 10 + ok;
      Game.addXP(P, xp, "lesson", L.id);
      Game.markStudy(P, sec);
      const badges = Game.checkBadges(P);
      save();
      celebrate("레슨 완료!", [["⭐ 경험치", "+" + xp + " XP"], ["✅ 퀴즈", ok + "/" + quizRes.length], ["⏱️ 학습 시간", Math.round(sec / 60) + "분"], ["🔥 연속", P.streak + "일"]], badges,
        "<p class='muted small'>💡 오늘 미션 문장을 자기 전에 한 번 더 말해 보세요.</p>");
    }
    function run() { steps[cur](next); const x = $("#x"); if (x) x.onclick = function () { if (confirm("레슨을 나갈까요? (진행 내용은 저장되지 않아요)")) ctx.exit(); }; }
    run();
  }
  let LESSON_CTX = null;

  /* --- 플래시카드(워밍업/복습) --- */
  function stepFlash(items, next, title, desc, ctxHeader) {
    let i = 0;
    function show(revealed) {
      if (i >= items.length) return next();
      const it = items[i];
      const head = ctxHeader ? ctxHeader() : LESSON_CTX.header();
      screen(head + "<main><p class='muted'>" + esc(title) + " " + (i + 1) + "/" + items.length + " · " + esc(desc) + "</p>" +
        "<div class='card flash'><div class='ko'>" + esc(it.ko) + "</div>" +
        (revealed ? "<div class='en'>" + hl(it.en) + "</div><div class='row'>" + sayBtn(it.en) + slowBtn(it.en) + micBtn(it.en) + "</div>" + (it.tip ? "<p class='tip'>💡 " + esc(it.tip) + "</p>" : "")
          : "<p class='muted'>영어로 소리 내어 말해 본 뒤 정답을 확인하세요</p>" + micBtn(it.en)) + "</div>" +
        (revealed ? "<div class='rate'><button class='btn bad' data-r='0'>몰랐어요</button><button class='btn mid' data-r='1'>헷갈려요</button><button class='btn good' data-r='2'>알았어요</button></div>"
          : "<button class='btn primary big' id='rev'>정답 보기</button>") + "</main>");
      if (revealed) Speech.speak(it.en);
      on("#rev", function () { show(true); });
      on("[data-r]", function (el) { const r = +el.dataset.r; Game.rate(P, it.id, r); typeStat("recall", r === 2); save(); i++; show(false); });
      const x = $("#x"); if (x) x.onclick = function () { if (confirm("나갈까요?")) (LESSON_CTX && !ctxHeader ? LESSON_CTX.exit() : viewReview()); };
    }
    show(false);
  }

  /* --- 표현 익히기 --- */
  function stepLearn(L, next) {
    let i = 0;
    function show() {
      if (i >= L.items.length) return next();
      const it = L.items[i];
      Game.introduce(P, it.id);
      screen(LESSON_CTX.header() + "<main><p class='muted'>핵심 표현 " + (i + 1) + "/" + L.items.length + " · 듣고 → 3번 따라 말하기</p>" +
        "<div class='card flash'><div class='en'>" + hl(it.en) + "</div><div class='ko'>" + esc(it.ko) + "</div>" +
        (it.tip ? "<p class='tip'>💡 " + esc(it.tip) + "</p>" : "") +
        "<div class='row center'>" + sayBtn(it.en, "🔊 듣기") + slowBtn(it.en) + micBtn(it.en) + "</div>" +
        "<div class='reps'><button class='rep'>1</button><button class='rep'>2</button><button class='rep'>3</button><small class='muted'>소리 내어 말할 때마다 탭</small></div></div>" +
        "<div class='row'>" + (i > 0 ? "<button class='btn' id='prev'>← 이전</button>" : "") + "<button class='btn primary grow' id='nx'>다음 →</button></div></main>");
      Speech.speak(it.en);
      on(".rep", function (el) { if (!el.classList.contains("on")) { el.classList.add("on"); P.speakCount++; save(); Speech.speak(it.en); } });
      on("#prev", function () { i--; show(); });
      on("#nx", function () { i++; show(); });
      bindX();
    }
    show();
  }
  function bindX() { const x = $("#x"); if (x) x.onclick = function () { if (confirm("레슨을 나갈까요? (진행 내용은 저장되지 않아요)")) LESSON_CTX.exit(); }; }

  /* --- 대화 듣기 + 쉐도잉 + 롤플레이 --- */
  function stepDialogue(L, next) {
    let showKo = P.settings.showKo, hideEn = false;
    function render(activeIdx, myTurn) {
      screen(LESSON_CTX.header() + "<main><p class='muted small'>① 영어 가리고 듣기 → ② 해석 보며 이해 → ③ 한 줄씩 0.5초 늦게 따라 말하기(쉐도잉) → ④ 역할 연습</p>" +
        "<div class='row wrap'><button class='btn sm' id='all'>▶ 전체 듣기</button><button class='btn sm' id='hen'>" + (hideEn ? "영어 보이기" : "🙈 영어 가리기") + "</button><button class='btn sm' id='hko'>" + (showKo ? "해석 숨기기" : "해석 보기") + "</button></div>" +
        "<div class='dlg'>" + L.dlg.map(function (d, k) {
          const who = k % 2 ? "B" : "A";
          return "<div class='line " + who + (k === activeIdx ? " active" : "") + "'><span class='spk'>" + who + "</span><div class='bub'>" +
            (hideEn && !(k === activeIdx && myTurn) ? "<span class='masked'>● ● ● ● ●</span>" : "<span>" + esc(d[0]) + "</span>") +
            (showKo ? "<small>" + esc(d[1]) + "</small>" : "") +
            "<span class='row'>" + sayBtn(d[0]) + slowBtn(d[0]) + micBtn(d[0]) + "</span>" +
            (k === activeIdx && myTurn ? "<button class='btn primary sm' id='myok'>말했어요 →</button>" : "") + "</div></div>";
        }).join("") + "</div>" +
        "<div class='row'><button class='btn grow' id='rA'>🎭 A 역할 하기</button><button class='btn grow' id='rB'>🎭 B 역할 하기</button></div>" +
        "<button class='btn primary big' id='nx'>퀴즈로 →</button></main>");
      on("#all", function () { playAll(); });
      on("#hen", function () { hideEn = !hideEn; render(); });
      on("#hko", function () { showKo = !showKo; render(); });
      on("#rA", function () { roleplay(0); });
      on("#rB", function () { roleplay(1); });
      on("#nx", function () { playToken++; Speech.stop(); next(); });
      bindX();
    }
    async function playAll() {
      const tk = ++playToken;
      for (let k = 0; k < L.dlg.length; k++) {
        if (tk !== playToken) return;
        markActive(k); await Speech.speak(L.dlg[k][0]);
        await wait(350);
      }
      markActive(-1);
    }
    function markActive(k) { app.querySelectorAll(".line").forEach(function (el, j) { el.classList.toggle("active", j === k); }); }
    async function roleplay(me) {
      const tk = ++playToken;
      for (let k = 0; k < L.dlg.length; k++) {
        if (tk !== playToken) return;
        if (k % 2 === me) {
          render(k, true); playToken = tk;
          await new Promise(function (res) { on("#myok", function () { P.speakCount++; res(); }); });
        } else { render(k, false); playToken = tk; await Speech.speak(L.dlg[k][0]); await wait(300); }
      }
      render(); toast("역할 연습 완료! 반대 역할도 해 보세요");
    }
    render();
  }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  /* --- 퀴즈 --- */
  function stepQuiz(L, next) {
    const items = L.items;
    const types = P.level === "beginner" ? ["listen", "ko2en", "cloze", "listen", "ko2en"] : ["ko2en", "cloze", "listen", "cloze", "ko2en"];
    const qs = [];
    items.forEach(function (it, k) { const q = makeQ(types[k % types.length], it); if (q) qs.push(q); });
    const sc = makeQ("scramble", sample(items.filter(function (i) { return wc(i.en) >= 3 && wc(i.en) <= 10; }), 1)[0]);
    if (sc) qs.push(sc);
    if (P.level === "intermediate" && L.dlg.length >= 4) { const nq = makeNextQ(L); if (nq) qs.push(nq); }
    qs.push(makeQ("speak", sample(items, 1)[0]));
    runQuiz(shuffle(qs), {
      header: function () { return LESSON_CTX.header(); },
      onExit: function () { LESSON_CTX.exit(); },
      onDone: function (res) { LESSON_CTX.setQuiz(res); next(); }
    });
  }

  /* --- 말하기 미션 --- */
  function stepMission(L, next) {
    let said = 0;
    screen(LESSON_CTX.header() + "<main><div class='card hero'><div class='kicker'>🎯 오늘의 말하기 미션</div><h3>" + esc(L.mission) + "</h3>" +
      "<p class='muted small'>오늘 표현을 넣어서, 실제 내 이야기로 말해 보세요. 문법이 틀려도 괜찮아요. 1분 동안 멈추지 않고 말하는 게 목표!</p></div>" +
      "<div class='card'><b>힌트 표현</b>" + L.items.map(function (it) { return "<div class='hint'>" + sayBtn(it.en) + " " + hl(it.en) + " <small class='muted'>" + esc(it.ko) + "</small></div>"; }).join("") + "</div>" +
      "<div class='card center'><p>🎤 눌러서 말해 보기 (인식된 문장을 보여드려요)</p>" + micBtn("") + "</div>" +
      "<div class='reps center'><button class='rep'>1</button><button class='rep'>2</button><button class='rep'>3</button><small class='muted'>소리 내어 말한 횟수</small></div>" +
      "<button class='btn primary big' id='nx' disabled>미션 완료 ✔</button><p class='muted small center'>한 번 이상 말하면 완료할 수 있어요</p></main>");
    const enable = function () { said++; $("#nx").disabled = false; };
    app.querySelector("[data-mic]").onScore = enable;
    on(".rep", function (el) { if (!el.classList.contains("on")) { el.classList.add("on"); P.speakCount++; enable(); } });
    on("#nx", function () { Game.log(P, "mission", L.id, said); next(); });
    bindX();
  }

  /* =========================================================
   * 문제 생성기
   * ========================================================= */
  function wc(s) { return plain(s).split(/\s+/).length; }
  function poolFor(it) {
    const wkItems = Content.weekItems(it.level, it.week || 1).filter(function (x) { return x.id !== it.id; });
    const all = Content.allItems(it.level).filter(function (x) { return x.id !== it.id; });
    return { wk: wkItems, all: all };
  }
  function distinct(answer, cands, n, key) {
    const seen = {}; seen[answer.toLowerCase()] = 1; const out = [];
    shuffle(cands).forEach(function (c) { const v = key(c); if (out.length < n && v && !seen[v.toLowerCase()]) { seen[v.toLowerCase()] = 1; out.push(v); } });
    return out;
  }
  function makeQ(type, it) {
    if (!it) return null;
    const pool = poolFor(it);
    const mix = pool.wk.concat(sample(pool.all, 20));
    if (type === "ko2en") {
      const ans = plain(it.en);
      const opts = shuffle([ans].concat(distinct(ans, mix, 3, function (c) { return plain(c.en); })));
      return { type: type, itemId: it.id, en: it.en, prompt: "<p class='muted'>영어로 어떻게 말할까요?</p><h3>" + esc(it.ko) + "</h3>", opts: opts, a: opts.indexOf(ans) };
    }
    if (type === "listen") {
      const ans = it.ko;
      const opts = shuffle([ans].concat(distinct(ans, mix, 3, function (c) { return c.ko; })));
      return { type: type, itemId: it.id, en: it.en, autoplay: true, prompt: "<p class='muted'>듣고 뜻을 고르세요</p><div class='row center'>" + sayBtn(it.en, "🔊 다시 듣기") + slowBtn(it.en) + "</div>", opts: opts, a: opts.indexOf(ans) };
    }
    if (type === "cloze") {
      const m = it.en.match(/\{([^}]+)\}/); if (!m) return makeQ("ko2en", it);
      const ans = m[1];
      const words = Content.allItems(it.level).map(function (c) { const x = c.en.match(/\{([^}]+)\}/); return x ? x[1] : null; }).filter(Boolean);
      const opts = shuffle([ans].concat(distinct(ans, words, 3, function (w) { return w; })));
      return { type: type, itemId: it.id, en: it.en, prompt: "<p class='muted'>빈칸에 알맞은 말은?</p><h3>" + esc(it.en).replace(/\{[^}]+\}/, "<span class='blank'>____</span>") + "</h3><p class='muted'>" + esc(it.ko) + "</p>", opts: opts, a: opts.indexOf(ans) };
    }
    if (type === "scramble") {
      const words = plain(it.en).split(/\s+/);
      if (words.length < 3) return makeQ("ko2en", it);
      return { type: type, itemId: it.id, en: it.en, words: words, prompt: "<p class='muted'>단어를 순서대로 눌러 문장을 만드세요</p><h3>" + esc(it.ko) + "</h3>" };
    }
    if (type === "speak") {
      return { type: type, itemId: it.id, en: it.en, prompt: "<p class='muted'>영어로 말해 보세요 🎤</p><h3>" + esc(it.ko) + "</h3>" };
    }
    return null;
  }
  function makeNextQ(L) {
    const k = 2 * Math.floor(Math.random() * Math.floor(L.dlg.length / 2)); // A 대사
    if (!L.dlg[k + 1]) return null;
    const ans = L.dlg[k + 1][0];
    const others = Content.lessons(L.level).filter(function (x) { return x.id !== L.id; }).reduce(function (a, x) { return a.concat(x.dlg.filter(function (d, j) { return j % 2; }).map(function (d) { return d[0]; })); }, []);
    const opts = shuffle([ans].concat(distinct(ans, others, 3, function (x) { return x; })));
    return { type: "next", itemId: null, ref: L.id, en: ans, prompt: "<p class='muted'>가장 자연스러운 대답은?</p><h3>A: " + esc(L.dlg[k][0]) + "</h3>" + sayBtn(L.dlg[k][0]), opts: opts, a: opts.indexOf(ans) };
  }

  /* =========================================================
   * 퀴즈 실행기 (레슨/시험 공용)
   * ========================================================= */
  function runQuiz(qs, opt) {
    let i = 0; const res = [];
    function record(q, ok) {
      res.push({ type: q.type, itemId: q.itemId, ok: ok });
      if (q.itemId) Game.answer(P, q.itemId, ok);
      typeStat(q.type, ok); save();
    }
    function feedback(q, ok, extra) {
      const fb = document.createElement("div");
      fb.className = "feedback " + (ok ? "ok" : "ng");
      fb.innerHTML = "<div><b>" + (ok ? "정답! 👏" : "아쉬워요 🙂") + "</b><br><span>" + hl(q.en) + "</span>" + (extra || "") + "</div><div class='row'>" + sayBtn(q.en) + "<button class='btn primary' id='qn'>다음 →</button></div>";
      app.querySelector("main").appendChild(fb);
      fb.scrollIntoView({ behavior: "smooth", block: "end" });
      if (q.type !== "listen") Speech.speak(q.en);
      $("#qn").onclick = function () { i++; show(); };
    }
    function show() {
      if (i >= qs.length) return opt.onDone(res);
      const q = qs[i];
      let body = "";
      if (q.opts) body = q.opts.map(function (o, k) { return "<button class='opt' data-k='" + k + "'>" + esc(o) + "</button>"; }).join("");
      if (q.type === "scramble") body = "<div class='built' id='built'></div><div class='bank' id='bank'>" + shuffleDiff(q.words).map(function (w, k) { return "<button class='chip' data-w='" + k + "'>" + esc(w) + "</button>"; }).join("") + "</div><div class='row'><button class='btn' id='undo'>↺ 다시</button><button class='btn primary grow' id='chk' disabled>확인</button></div>";
      if (q.type === "speak") body = "<div class='card center'>" + micBtn(q.en) + "</div><div class='row'><button class='btn' id='rv'>정답 보기</button></div>";
      screen(opt.header() + "<main><div class='progress'><div style='width:" + (100 * i / qs.length) + "%'></div></div><p class='muted small'>" + (i + 1) + " / " + qs.length + " · " + (Analytics.TYPE_LABEL[q.type] || "") + "</p>" + q.prompt + body + "</main>");
      const x = $("#x"); if (x) x.onclick = function () { if (confirm("나갈까요? (진행 내용은 저장되지 않아요)")) opt.onExit(); };
      if (q.autoplay) Speech.speak(q.en);
      if (q.opts) on(".opt", function (el) {
        if (app.querySelector(".opt.picked")) return;
        const k = +el.dataset.k, ok = k === q.a;
        el.classList.add("picked", ok ? "right" : "wrong");
        app.querySelectorAll(".opt")[q.a].classList.add("right");
        record(q, ok); feedback(q, ok);
      });
      if (q.type === "scramble") {
        const built = [];
        const target = plain(q.en).split(/\s+/);
        const upd = function () {
          $("#built").innerHTML = built.map(function (k) { return "<span class='chip on'>" + esc(q.wordsShown[k]) + "</span>"; }).join("") || "<span class='muted small'>여기에 문장이 만들어져요</span>";
          app.querySelectorAll("#bank .chip").forEach(function (c) { c.disabled = built.indexOf(+c.dataset.w) >= 0; });
          $("#chk").disabled = built.length !== target.length;
        };
        on("#bank .chip", function (el) { if (!el.disabled) { built.push(+el.dataset.w); upd(); } });
        on("#undo", function () { built.length = 0; upd(); });
        on("#chk", function () {
          const ans = built.map(function (k) { return q.wordsShown[k]; }).join(" ");
          const ok = ans.toLowerCase().replace(/[^a-z0-9' ]/g, "") === target.join(" ").toLowerCase().replace(/[^a-z0-9' ]/g, "");
          $("#chk").disabled = true; $("#undo").disabled = true;
          app.querySelectorAll("#bank .chip").forEach(function (c) { c.disabled = true; });
          record(q, ok); feedback(q, ok, ok ? "" : "<br><small>내 답: " + esc(ans) + "</small>");
        });
        upd();
      }
      if (q.type === "speak") {
        let finished = false;
        const done = function (ok, extra) { if (finished) return; finished = true; $("#rv").disabled = true; record(q, ok); feedback(q, ok, extra); };
        app.querySelector("[data-mic]").onScore = function (sc) {
          if (sc == null) return; // 미지원 → 정답 보기 후 자기평가
          if (sc >= 70) done(true, "<br><small>발음 점수 " + sc + "점</small>");
          else if (!$("#retry")) {
            const b = document.createElement("div"); b.className = "row"; b.innerHTML = "<small class='muted'>70점 이상이면 통과! 다시 🎤를 누르거나</small> <button class='btn sm' id='retry'>넘어가기(오답)</button>";
            app.querySelector("main").appendChild(b);
            $("#retry").onclick = function () { done(false, "<br><small>발음 점수 " + sc + "점</small>"); };
          }
        };
        on("#rv", function () {
          if (finished) return;
          const box = document.createElement("div"); box.className = "card";
          box.innerHTML = "<div class='en'>" + hl(q.en) + "</div>" + sayBtn(q.en) + "<p class='muted small'>정답을 보기 전에 제대로 말했나요?</p><div class='rate'><button class='btn bad' id='sn'>못 했어요</button><button class='btn good' id='sy'>맞게 말했어요</button></div>";
          app.querySelector("main").appendChild(box); Speech.speak(q.en);
          $("#rv").disabled = true;
          $("#sn").onclick = function () { box.remove(); done(false); };
          $("#sy").onclick = function () { box.remove(); done(true); };
        });
      }
    }
    function shuffleDiff(words) {
      let s = shuffle(words), n = 0;
      while (s.join(" ") === words.join(" ") && n++ < 10) s = shuffle(words);
      qs[i].wordsShown = s;
      return s;
    }
    show();
  }

  /* =========================================================
   * 시험 (주간 W1~W12 / 종합 M1~M3)
   * ========================================================= */
  function buildTest(id) {
    const lv = P.level;
    let items, plan, weeks;
    if (id[0] === "W") {
      const w = +id.slice(1); weeks = [w];
      items = Content.weekItems(lv, w).concat(sample(Content.extraItems(lv), 4));
      plan = lv === "beginner" ? { listen: 5, ko2en: 5, cloze: 4, scramble: 3, speak: 3 } : { listen: 4, ko2en: 4, cloze: 4, scramble: 3, speak: 3, next: 2 };
    } else {
      const m = +id.slice(1), endW = CUR.monthlyTestWeeks[m - 1], startW = m === 3 ? 1 : endW - 3;
      weeks = []; for (let w = startW; w <= endW; w++) weeks.push(w);
      items = weeks.reduce(function (a, w) { return a.concat(Content.weekItems(lv, w)); }, []);
      // 최종 시험은 마지막 달 비중을 높임
      if (m === 3) items = items.filter(function (it) { return it.week >= 9 || Math.random() < 0.35; });
      const weak = Game.weakItems(P, 8).filter(function (it) { return it.level === lv; });
      items = items.concat(weak, weak); // 약한 표현 가중치
      plan = lv === "beginner" ? { listen: 8, ko2en: 8, cloze: 6, scramble: 4, speak: 4 } : { listen: 6, ko2en: 6, cloze: 6, scramble: 4, speak: 5, next: 3 };
    }
    const used = {}; const qs = [];
    const pick = function (filter) {
      const c = shuffle(items).filter(function (it) { return !used[it.id] && (!filter || filter(it)); });
      const it = c[0]; if (it) used[it.id] = 1; return it;
    };
    Object.keys(plan).forEach(function (type) {
      for (let n = 0; n < plan[type]; n++) {
        if (type === "next") {
          const L = sample(weeks.reduce(function (a, w) { return a.concat(Content.weekLessons(lv, w)); }, []), 1)[0];
          const q = makeNextQ(L); if (q) qs.push(q);
          continue;
        }
        const it = pick(type === "scramble" ? function (x) { return wc(x.en) >= 3 && wc(x.en) <= 10; } : type === "cloze" ? function (x) { return /\{/.test(x.en); } : null) || pick();
        const q = makeQ(type, it); if (q) qs.push(q);
      }
    });
    return shuffle(qs);
  }

  function startTest(id) {
    const qs = buildTest(id);
    const label = Analytics.testLabel(id);
    const t0 = Date.now();
    screen("<main class='center'><div class='card hero'><div class='kicker'>" + esc(label) + "</div><h2>" + qs.length + "문항 · 약 " + Math.round(qs.length * 0.5) + "분</h2>" +
      "<p>듣기 · 한→영 · 빈칸 · 문장 배열 · 말하기" + (P.level === "intermediate" ? " · 대화 이어가기" : "") + "</p><p class='muted small'>70점 이상 합격 · 첫 응시 점수가 기록의 기준이 돼요 · 틀린 표현은 자동으로 복습 카드에 들어가요</p>" +
      "<button class='btn primary big' id='go'>시작</button><button class='btn ghost' id='bk'>나중에</button></div></main>");
    on("#bk", function () { viewHome(); });
    on("#go", function () {
      runQuiz(qs, {
        header: function () { return "<header class='flowtop'><button class='icon' id='x'>✕</button><div class='steps'><span class='now'>" + esc(label) + "</span></div></header>"; },
        onExit: function () { viewHome(); },
        onDone: function (res) { finishTest(id, res, (Date.now() - t0) / 1000); }
      });
    });
  }

  function finishTest(id, res, sec) {
    const ok = res.filter(function (r) { return r.ok; }).length, total = res.length;
    const score = Math.round(100 * ok / total);
    const byType = {};
    res.forEach(function (r) { const b = byType[r.type] || (byType[r.type] = [0, 0]); if (r.ok) b[0]++; b[1]++; });
    const wrong = res.filter(function (r) { return !r.ok && r.itemId; }).map(function (r) { return r.itemId; });
    const t = P.tests[id] || (P.tests[id] = { best: 0, attempts: [] });
    const first = t.attempts.length === 0;
    t.attempts.push({ date: today(), score: score, correct: ok, total: total, byType: byType, wrong: wrong, sec: Math.round(sec) });
    t.best = Math.max(t.best, score);
    const xp = first ? ok * 3 + (score >= 70 ? 50 : 0) + (id[0] === "M" ? 50 : 0) : ok;
    Game.addXP(P, xp, "test", id);
    Game.markStudy(P, Math.min(sec, 3600));
    const badges = Game.checkBadges(P);
    save();
    const grade = score >= 95 ? "S" : score >= 85 ? "A" : score >= 70 ? "B" : score >= 50 ? "C" : "D";
    const msg = score >= 85 ? "대단해요! 이번 주 표현이 확실히 입에 붙었어요." : score >= 70 ? "합격! 틀린 표현은 복습 카드로 다시 만나요." : "괜찮아요. 오답 복습 후 다시 도전하면 점수가 확 올라요.";
    const typeRows = Object.keys(byType).map(function (k) { const b = byType[k]; return "<div class='duo'><span>" + Analytics.TYPE_LABEL[k] + "</span><div class='bar'><div style='width:" + (100 * b[0] / b[1]) + "%'></div></div><b>" + b[0] + "/" + b[1] + "</b></div>"; }).join("");
    const wrongRows = wrong.map(Content.item).filter(Boolean).map(function (it) { return "<div class='hint'>" + sayBtn(it.en) + " " + hl(it.en) + " <small class='muted'>" + esc(it.ko) + "</small></div>"; }).join("");
    celebrate(Analytics.testLabel(id) + " 결과", [["📝 점수", score + "점 (" + grade + ")"], ["✅ 정답", ok + "/" + total], ["⭐ 경험치", "+" + xp + " XP"], ["⏱️ 시간", Math.round(sec / 60) + "분"]], badges,
      "<p>" + msg + "</p><div class='card'><b>유형별 결과</b>" + typeRows + "</div>" + (wrongRows ? "<div class='card'><b>틀린 표현</b>" + wrongRows + "</div><button class='btn' id='rw'>틀린 표현 바로 복습</button>" : "") +
      "<button class='btn ghost' id='rt'>다시 응시</button>");
    on("#rw", function () { reviewSession(wrong.map(Content.item).filter(Boolean), "오답 복습"); });
    on("#rt", function () { startTest(id); });
  }

  /* ---------- 완료 화면 ---------- */
  function celebrate(title, stats, badges, extra) {
    const conf = ["🎉", "⭐", "✨", "🎊", "💫"];
    screen("<main class='center'><div class='confetti'>" + Array.from({ length: 14 }, function (_, k) { return "<span style='left:" + (k * 7 + 2) + "%;animation-delay:" + (k % 5) * 0.15 + "s'>" + conf[k % 5] + "</span>"; }).join("") + "</div>" +
      "<h1>" + esc(title) + "</h1><div class='grid2'>" + stats.map(function (s) { return "<div class='card tile'><small>" + s[0] + "</small><b class='big'>" + esc(s[1]) + "</b></div>"; }).join("") + "</div>" +
      (badges.length ? "<div class='card hero'><b>새 배지 획득!</b><div class='badges'>" + badges.map(function (b) { return "<div class='badge'><span>" + b.icon + "</span><b>" + b.name + "</b><small>" + b.desc + "</small></div>"; }).join("") + "</div></div>" : "") +
      (extra || "") + "<button class='btn primary big' id='home'>홈으로</button></main>");
    on("#home", function () { viewHome(); });
  }

  /* =========================================================
   * 짝 대화 미션 (일요일)
   * ========================================================= */
  function viewPair(w) {
    const wk = Content.week(w);
    const bL = Content.weekLessons("beginner", w), iL = Content.weekLessons("intermediate", w);
    const partner = Store.profiles().filter(function (p) { return p.id !== P.id; })[0];
    const quizItems = sample(Content.weekItems("beginner", w), 5);
    let html = "<h2>🤝 " + w + "주차 짝 대화 미션</h2><p class='muted'>" + esc(wk.ko) + " · 둘이 함께 15분" + (partner ? " · 오늘의 짝: " + esc(partner.avatar + " " + partner.name) : "") + "</p>" +
      "<div class='card'><b>1단계 · 대화문 역할극 (5분)</b><p class='small muted'>초급자는 초급 대화를, 중급자는 중급 대화를 맡아 읽어요. 각자 A↔B 역할을 바꿔 두 번씩.</p>" +
      "<details><summary>초급 대화 보기 (" + esc(bL[4].title) + ")</summary>" + bL[4].dlg.map(function (d, k) { return "<div class='hint'><b>" + (k % 2 ? "B" : "A") + "</b> " + esc(d[0]) + " " + sayBtn(d[0]) + "<br><small class='muted'>" + esc(d[1]) + "</small></div>"; }).join("") + "</details>" +
      "<details><summary>중급 대화 보기 (" + esc(iL[4].title) + ")</summary>" + iL[4].dlg.map(function (d, k) { return "<div class='hint'><b>" + (k % 2 ? "B" : "A") + "</b> " + esc(d[0]) + " " + sayBtn(d[0]) + "<br><small class='muted'>" + esc(d[1]) + "</small></div>"; }).join("") + "</details></div>" +
      "<div class='card'><b>2단계 · 서로 질문하기 (5분)</b><p class='small muted'>이번 주 미션을 서로에게 질문으로 던져 보세요. 중급자는 꼬리 질문 1개 더!</p><ol class='small'>" +
      bL.map(function (L) { return "<li>" + esc(L.mission) + "</li>"; }).join("") + "</ol></div>" +
      "<div class='card'><b>3단계 · 퀴즈 내 주기 (5분)</b><p class='small muted'>한국어를 읽어 주면 상대가 영어로 말해요. 정답은 눌러서 확인.</p>" +
      quizItems.map(function (it) { return "<details class='hint'><summary>" + esc(it.ko) + "</summary>" + hl(it.en) + " " + sayBtn(it.en) + "</details>"; }).join("") + "</div>" +
      (P.pairMissions[w] ? "<p class='good center'>✅ " + P.pairMissions[w] + "에 완료했어요</p><button class='btn' id='bk'>돌아가기</button>"
        : "<button class='btn primary big' id='ok'>함께 완료했어요 (+40XP)</button><button class='btn ghost' id='bk'>나중에</button>");
    shell("home", html);
    on("#bk", function () { viewHome(); });
    on("#ok", function () {
      P.pairMissions[w] = today();
      Game.addXP(P, 40, "pair", "W" + w); Game.markStudy(P, 15 * 60);
      const b = Game.checkBadges(P); save();
      celebrate("짝 대화 미션 완료!", [["⭐ 경험치", "+40 XP"], ["🤝 누적 미션", Object.keys(P.pairMissions).length + "회"]], b, "<p class='muted'>" + (partner ? esc(partner.name) + "님도 자기 프로필에서 완료를 눌러 주세요!" : "") + "</p>");
    });
  }

  /* =========================================================
   * 복습 탭
   * ========================================================= */
  function reviewSession(items, title) {
    if (!items.length) return toast("복습할 카드가 없어요 👍");
    const t0 = Date.now();
    const hdr = function () { return "<header class='flowtop'><button class='icon' id='x'>✕</button><div class='steps'><span class='now'>" + esc(title) + "</span></div></header>"; };
    stepFlash(items, function () {
      const sec = (Date.now() - t0) / 1000;
      const xp = items.length * 2;
      Game.addXP(P, xp, "review", title); Game.markStudy(P, sec);
      const b = Game.checkBadges(P); save();
      celebrate("복습 완료!", [["🔁 카드", items.length + "개"], ["⭐ 경험치", "+" + xp + " XP"]], b);
    }, title, "한국어를 보고 영어로 말한 뒤 확인", hdr);
  }

  function viewReview() {
    const dueItems = Game.due(P);
    const weak = Game.weakItems(P, 30);
    const extra = Content.extraItems(P.level);
    const learned = Object.keys(P.items).map(Content.item).filter(function (it) { return it; });
    let html = "<h2>🔁 복습</h2>" +
      "<div class='card hero'><div class='kicker'>간격 반복</div><h3>오늘 복습할 카드 " + dueItems.length + "개</h3><p class='muted small'>잊어버릴 즈음 다시 보여줘서 장기 기억으로 옮겨요 (1·2·4·7·14·30일 간격)</p>" +
      "<button class='btn primary' id='due'" + (dueItems.length ? "" : " disabled") + ">복습 시작 (" + Math.min(20, dueItems.length) + "장)</button></div>" +
      "<div class='grid2'><button class='card tile' id='wk'><span class='big'>❗</span><b>오답 노트 " + weak.length + "</b><small>자주 틀린 표현</small></button>" +
      "<button class='card tile' id='rnd'><span class='big'>🎲</span><b>랜덤 10장</b><small>배운 표현에서</small></button></div>" +
      (extra.length ? "<button class='card tile wide' id='ex'><span class='big'>🧑‍🏫</span><b>코치 보충 세트 " + extra.length + "개</b><small>결과 분석 후 추가된 표현</small></button>" : "") +
      "<div class='card'><div class='row between'><b>📖 내 표현 사전 (" + learned.length + ")</b></div><input id='q' placeholder='검색 (영어/한국어)'><div id='dict'></div></div>";
    shell("review", html);
    const renderDict = function (q) {
      q = (q || "").toLowerCase();
      const list = learned.filter(function (it) { return !q || plain(it.en).toLowerCase().indexOf(q) >= 0 || it.ko.indexOf(q) >= 0; }).slice(0, 80);
      $("#dict").innerHTML = list.map(function (it) {
        const st = P.items[it.id];
        return "<div class='hint'>" + sayBtn(it.en) + " " + hl(it.en) + "<br><small class='muted'>" + esc(it.ko) + " · " + it.week + "주 · " + "●".repeat(st.box) + "○".repeat(6 - st.box) + "</small></div>";
      }).join("") || "<p class='muted small'>아직 배운 표현이 없어요</p>";
    };
    renderDict("");
    $("#q").addEventListener("input", function (e) { renderDict(e.target.value); });
    on("#due", function () { reviewSession(dueItems.slice(0, 20), "오늘의 복습"); });
    on("#wk", function () { reviewSession(weak.slice(0, 15), "오답 노트"); });
    on("#rnd", function () { reviewSession(sample(learned, 10), "랜덤 복습"); });
    on("#ex", function () { reviewSession(extra, "코치 보충 세트"); });
  }

  /* =========================================================
   * 기록 탭 (학습 정리)
   * ========================================================= */
  function viewHistory() {
    const s = Analytics.summary(P);
    const sched = Game.schedule(P);
    let cal = "<div class='cal'><div></div>" + DOW.map(function (d) { return "<div class='ch'>" + d + "</div>"; }).join("") + "<div class='ch'>시험</div>";
    for (let w = 1; w <= 12; w++) {
      cal += "<div class='ch'>" + w + "주</div>";
      for (let d = 0; d < 7; d++) {
        const date = Game.addDays(P.startDate, (w - 1) * 7 + d);
        const r = P.days[date], m = r ? r.sec / 60 : 0;
        const lvl = !r ? 0 : m < 10 ? 1 : m < 20 ? 2 : 3;
        cal += "<div class='cell l" + lvl + (date === today() ? " today" : "") + "' title='" + date + " · " + Math.round(m) + "분'></div>";
      }
      const t = P.tests["W" + w];
      cal += "<div class='cell score'>" + (t ? t.best : "") + "</div>";
    }
    cal += "</div>";
    const tests = s.tests.map(function (t) { return "<div class='duo'><span>" + esc(t.label) + "</span><div class='bar'><div class='" + (t.first >= 70 ? "" : "low") + "' style='width:" + t.first + "%'></div></div><b>" + t.first + (t.best > t.first ? "<small>→" + t.best + "</small>" : "") + "</b></div>"; }).join("") || "<p class='muted small'>아직 시험 기록이 없어요</p>";
    const types = Object.values(s.typeAcc).map(function (a) { return "<div class='duo'><span>" + esc(a.label) + "</span><div class='bar'><div class='" + (a.pct >= 70 ? "" : "low") + "' style='width:" + a.pct + "%'></div></div><b>" + a.pct + "%</b></div>"; }).join("") || "<p class='muted small'>퀴즈를 풀면 나타나요</p>";
    const weak = s.weak.slice(0, 10).map(function (w) { return "<div class='hint'>" + sayBtn(w.en) + " " + esc(w.en) + " <small class='muted'>" + esc(w.ko) + " · 오답 " + w.ng + "</small></div>"; }).join("") || "<p class='muted small'>자주 틀린 표현이 없어요 👍</p>";
    const badges = Game.BADGES.map(function (b) { const got = P.badges[b.id]; return "<div class='badge" + (got ? "" : " off") + "'><span>" + b.icon + "</span><b>" + b.name + "</b><small>" + (got ? got : b.desc) + "</small></div>"; }).join("");
    const html = "<h2>📊 나의 학습 기록</h2><p class='muted small'>" + P.startDate + " 시작 · 현재 " + (sched.before ? "시작 전" : sched.finished ? "수료" : sched.week + "주차") + "</p>" +
      "<div class='grid4'>" +
      [["학습일", s.studyDays + "일"], ["총 시간", s.totalMin + "분"], ["레슨", s.lessonsDone + "/60"], ["표현", s.expressions + "개"], ["장기기억", s.mastered + "개"], ["시험 평균", s.testAvg == null ? "-" : s.testAvg + "점"], ["말하기", s.speakCount + "회"], ["최고 연속", s.bestStreak + "일"]]
        .map(function (x) { return "<div class='card tile'><small>" + x[0] + "</small><b>" + x[1] + "</b></div>"; }).join("") + "</div>" +
      "<div class='card'><b>📅 12주 학습 달력</b> <small class='muted'>연함 &lt;10분 · 중간 &lt;20분 · 진함 20분+</small>" + cal + "</div>" +
      "<div class='card'><b>📝 시험 점수 (첫 응시 → 최고)</b>" + tests + "</div>" +
      "<div class='card'><b>🎯 유형별 정답률</b>" + types + "</div>" +
      "<div class='card'><b>❗ 자주 틀린 표현 TOP 10</b>" + weak + "</div>" +
      "<div class='card'><b>🤖 자동 분석 & 추천</b><ul class='small'>" + s.recommendations.map(function (r) { return "<li>" + esc(r) + "</li>"; }).join("") + "</ul></div>" +
      "<div class='card'><b>🏅 배지 " + s.badges + "/" + Game.BADGES.length + "</b><div class='badges'>" + badges + "</div></div>" +
      "<div class='card'><b>📤 결과 보내기 · 앱 업데이트</b><p class='small muted'>결과 파일(JSON)을 내보내 <code>results</code> 폴더에 넣고 Claude에게 \"결과 보고 앱 업데이트해줘\"라고 하면 약한 부분 보충, 레벨 조정, 다음 과정을 만들어 줘요.</p>" +
      "<button class='btn primary' id='exp'>결과 파일 내보내기</button><button class='btn' id='md'>요약 텍스트 복사</button><a class='btn ghost' href='report.html'>두 사람 리포트 페이지</a></div>";
    shell("history", html);
    on("#exp", function () { download("english-result_" + P.name + "_" + today() + ".json", Store.exportProfile(P)); Game.log(P, "export"); save(); });
    on("#md", function () { copyText(Analytics.markdown(P)); });
  }

  /* =========================================================
   * 설정
   * ========================================================= */
  function viewSettings() {
    const ch = CUR.changelog.slice().reverse().map(function (c) { return "<li><b>v" + esc(c.version) + "</b> " + esc(c.date) + " — " + esc(c.notes) + "</li>"; }).join("");
    const html = "<h2>⚙️ 설정</h2>" +
      "<div class='card'><label>이름<input id='nm' value='" + esc(P.name) + "'></label><button class='btn sm' id='svn'>이름 저장</button></div>" +
      "<div class='card'><b>레벨</b> <span class='tag " + P.level + "'>" + LV(P.level) + "</span><p class='small muted'>레벨을 바꿔도 지금까지 기록은 유지돼요. 진도는 새 레벨 기준으로 표시돼요.</p>" +
      "<button class='btn sm' id='lvl'>" + (P.level === "beginner" ? "중급으로 변경" : "초급으로 변경") + "</button></div>" +
      "<div class='card'><b>일정</b><p class='small'>시작일: " + P.startDate + " (월)</p><p class='small muted'>휴가·출장으로 쉬었다면 일정을 1주 미루세요. 진도는 그대로예요.</p>" +
      "<div class='row'><button class='btn sm' id='pz'>1주 미루기</button><button class='btn sm' id='pl'>1주 당기기</button></div>" +
      "<label class='chk'><input type='checkbox' id='free'" + (P.settings.freeMode ? " checked" : "") + "> 자유 모드 (모든 주차·시험 열기)</label></div>" +
      "<div class='card'><b>음성</b><label>읽기 속도 <span id='rv'>" + P.settings.rate + "</span><input type='range' id='rate' min='0.6' max='1.2' step='0.05' value='" + P.settings.rate + "'></label>" +
      "<button class='btn sm' data-say='Nice to meet you. How was your weekend?'>🔊 테스트</button>" +
      "<label class='chk'><input type='checkbox' id='ko'" + (P.settings.showKo ? " checked" : "") + "> 대화문 해석 기본으로 보이기</label>" +
      "<p class='small muted'>" + (Speech.canListen() ? "🎤 음성 인식 사용 가능" : "🎤 이 브라우저는 음성 인식 미지원 → Chrome/Edge에서 열면 말하기 채점이 돼요") + "</p></div>" +
      "<div class='card'><b>데이터</b><p class='small muted'>기록은 이 기기 브라우저에 저장돼요. 기기를 바꾸거나 결과를 보낼 때 파일로 내보내세요.</p>" +
      "<button class='btn sm' id='e1'>내 결과 내보내기</button><button class='btn sm' id='e2'>전체 백업(모든 학습자)</button><button class='btn sm' id='im'>가져오기</button></div>" +
      "<div class='card'><button class='btn sm' id='sw'>학습자 전환</button><button class='btn sm bad' id='del'>이 학습자 삭제</button></div>" +
      "<div class='card small'><b>앱 정보</b><p>콘텐츠 버전 v" + esc(Content.version) + "</p><ul>" + ch + "</ul></div>";
    shell("settings", html);
    on("#svn", function () { const v = $("#nm").value.trim(); if (v) { P.name = v; save(); toast("저장했어요"); viewSettings(); } });
    on("#lvl", function () {
      const to = P.level === "beginner" ? "intermediate" : "beginner";
      if (!confirm(LV(to) + "으로 바꿀까요?")) return;
      P.level = to; P.levelHistory.push({ date: today(), level: to, reason: "수동 변경" }); Game.log(P, "level", to); save(); viewSettings();
    });
    on("#pz", function () { P.startDate = Game.addDays(P.startDate, 7); Game.log(P, "postpone"); save(); toast("1주 미뤘어요"); viewSettings(); });
    on("#pl", function () { P.startDate = Game.addDays(P.startDate, -7); save(); toast("1주 당겼어요"); viewSettings(); });
    $("#free").onchange = function (e) { P.settings.freeMode = e.target.checked; save(); };
    $("#ko").onchange = function (e) { P.settings.showKo = e.target.checked; save(); };
    $("#rate").oninput = function (e) { P.settings.rate = +e.target.value; $("#rv").textContent = e.target.value; Speech.setRate(P.settings.rate); save(); };
    on("#e1", function () { download("english-result_" + P.name + "_" + today() + ".json", Store.exportProfile(P)); });
    on("#e2", function () { download("english-backup_" + today() + ".json", Store.exportAll()); });
    on("#im", function () { importFile(); });
    on("#sw", function () { viewProfiles(); });
    on("#del", function () {
      if (!confirm(P.name + "님의 모든 기록을 삭제할까요? 되돌릴 수 없어요. (먼저 내보내기를 권장)")) return;
      if (prompt("삭제하려면 이름을 입력하세요") !== P.name) return toast("취소했어요");
      Store.remove(P.id); boot();
    });
  }

  function importFile() {
    const inp = document.createElement("input"); inp.type = "file"; inp.accept = ".json,application/json";
    inp.onchange = function () {
      const f = inp.files[0]; if (!f) return;
      const rd = new FileReader();
      rd.onload = function () {
        try {
          const obj = JSON.parse(rd.result);
          const exists = (obj.profile && Store.db().profiles[obj.profile.id]) || (obj.profiles && Object.keys(obj.profiles).some(function (id) { return Store.db().profiles[id]; }));
          if (exists && !confirm("같은 학습자가 이미 있어요. 파일 내용으로 덮어쓸까요?")) return;
          const n = Store.importData(obj); toast(n + "명의 기록을 가져왔어요"); boot();
        } catch (e) { alert("파일을 읽을 수 없어요: " + e.message); }
      };
      rd.readAsText(f);
    };
    inp.click();
  }

  // 서비스워커 (웹 서버로 열었을 때만: 오프라인/홈 화면 설치)
  if ("serviceWorker" in navigator && /^https?:/.test(location.protocol)) {
    navigator.serviceWorker.register("sw.js").catch(function () { });
  }

  boot();
})();
