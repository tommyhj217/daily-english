/* 음성: TTS(듣기) + 음성인식(말하기 채점) */
window.Speech = (function () {
  let voice = null, rate = 0.95;
  const hasTTS = "speechSynthesis" in window;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  function pickVoice() {
    const vs = speechSynthesis.getVoices();
    voice = vs.find(function (v) { return /^en-US/i.test(v.lang) && /Google|Natural|Aria|Jenny|Samantha|Guy/i.test(v.name); })
      || vs.find(function (v) { return /^en-US/i.test(v.lang); })
      || vs.find(function (v) { return /^en/i.test(v.lang); }) || null;
  }
  if (hasTTS) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }

  function speak(text, slow) {
    return new Promise(function (res) {
      if (!hasTTS) return res();
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(String(text).replace(/[{}]/g, ""));
      u.lang = "en-US"; if (voice) u.voice = voice;
      u.rate = slow ? Math.max(0.5, rate * 0.7) : rate;
      let started = false;
      u.onstart = function () { started = true; };
      u.onend = res; u.onerror = res;
      speechSynthesis.speak(u);
      // 안전장치: 음성이 시작조차 안 되면 1.5초 후, 길어도 문장 길이에 비례한 시간 후 진행
      setTimeout(function () { if (!started && !speechSynthesis.speaking) res(); }, 1500);
      setTimeout(res, 2500 + String(text).length * 110 / u.rate);
    });
  }

  function listen() {
    return new Promise(function (res, rej) {
      if (!SR) return rej("unsupported");
      const r = new SR();
      r.lang = "en-US"; r.interimResults = false; r.maxAlternatives = 3;
      let done = false;
      r.onresult = function (e) { done = true; res(Array.from(e.results[0]).map(function (a) { return a.transcript; })); };
      r.onerror = function (e) { if (!done) { done = true; rej(e.error || "error"); } };
      r.onend = function () { if (!done) { done = true; res([]); } };
      try { r.start(); } catch (e) { rej("busy"); }
    });
  }

  const CONTR = [[/\bcan't\b/g, "can not"], [/\bcannot\b/g, "can not"], [/\bwon't\b/g, "will not"], [/n't\b/g, " not"],
    [/'re\b/g, " are"], [/'m\b/g, " am"], [/'ll\b/g, " will"], [/'ve\b/g, " have"], [/'d\b/g, " would"],
    [/\blet's\b/g, "let us"], [/'s\b/g, " is"], [/\bgonna\b/g, "going to"], [/\bwanna\b/g, "want to"],
    [/\bok\b/g, "okay"], [/\bmr\b/g, "mister"]];
  function norm(s) {
    s = String(s).toLowerCase().replace(/[{}]/g, "").replace(/[’‘]/g, "'");
    CONTR.forEach(function (c) { s = s.replace(c[0], c[1]); });
    return s.replace(/[^a-z0-9' ]+/g, " ").replace(/'/g, "").split(/\s+/).filter(Boolean);
  }
  function lcs(a, b) {
    const dp = Array(b.length + 1).fill(0);
    for (let i = 1; i <= a.length; i++) {
      let prev = 0;
      for (let j = 1; j <= b.length; j++) {
        const tmp = dp[j];
        dp[j] = a[i - 1] === b[j - 1] ? prev + 1 : Math.max(dp[j], dp[j - 1]);
        prev = tmp;
      }
    }
    return dp[b.length];
  }
  /** 0~100 점: 목표 문장 단어 중 순서대로 맞춘 비율 (불필요하게 덧붙인 말은 약간 감점) */
  function score(target, heard) {
    const t = norm(target);
    let best = 0;
    (heard || []).forEach(function (h) {
      const w = norm(h); if (!t.length) return;
      const m = lcs(t, w);
      const s = Math.round(100 * (2 * m) / (t.length + Math.max(w.length, m)));
      best = Math.max(best, s);
    });
    return best;
  }

  return {
    speak: speak, listen: listen, score: score,
    canSpeak: function () { return hasTTS; },
    canListen: function () { return !!SR; },
    setRate: function (r) { rate = r; },
    stop: function () { if (hasTTS) speechSynthesis.cancel(); }
  };
})();
