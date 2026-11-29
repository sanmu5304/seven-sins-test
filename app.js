/* 七宗罪人格测试 · 交互逻辑 */
(function () {
  "use strict";

  var DATA = window.SINS_DATA;
  var SINS = DATA.SINS;
  var TOTAL = DATA.QUESTIONS.length;
  var LETTERS = ["A", "B", "C", "D", "E", "F"];
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var $ = function (id) { return document.getElementById(id); };

  // 题目展示顺序：五个类别轮流出现，避免同类题扎堆
  var DISPLAY_ORDER = [];
  (function () {
    var perCat = TOTAL / DATA.CATEGORIES.length;
    for (var i = 0; i < TOTAL; i++) DISPLAY_ORDER.push((i % DATA.CATEGORIES.length) * perCat + Math.floor(i / DATA.CATEGORIES.length));
  })();

  var state = {
    step: 0,                 // 当前展示的第几题（0 起）
    answers: [],             // answers[原题号] = 原选项序号
    optionOrder: [],         // optionOrder[原题号] = 打乱后的选项序号数组
    startedAt: 0,
    busy: false
  };

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function resetState() {
    state.step = 0;
    state.answers = new Array(TOTAL).fill(null);
    state.optionOrder = DATA.QUESTIONS.map(function (q) { return shuffle(q.options.map(function (_, i) { return i; })); });
    state.startedAt = Date.now();
    state.busy = false;
  }

  /* ───────── 屏幕切换 ───────── */
  var currentScreen = $("screen-home");
  function showScreen(id) {
    var next = $(id);
    if (next === currentScreen) return;
    var prev = currentScreen;
    currentScreen = next;
    var swap = function () {
      prev.classList.remove("is-active", "is-leaving");
      next.classList.add("is-active");
      window.scrollTo(0, 0);
    };
    if (reduceMotion) { swap(); return; }
    prev.classList.add("is-leaving");
    prev.classList.remove("is-active");
    setTimeout(swap, 240);
  }

  /* ───────── 首页 ───────── */
  function renderHome() {
    var row = $("glyphRow");
    row.innerHTML = "";
    DATA.ORDER.forEach(function (k, i) {
      var s = SINS[k];
      var li = document.createElement("li");
      li.style.setProperty("--c", s.color);
      li.style.setProperty("--i", i);
      li.innerHTML = "<b>" + s.glyph + "</b><small>" + s.roman + "</small>";
      li.setAttribute("aria-label", s.name);
      row.appendChild(li);
    });
  }

  /* ───────── 答题 ───────── */
  var card = $("qCard");
  var optionsEl = $("qOptions");

  function renderQuestion(direction) {
    var qi = DISPLAY_ORDER[state.step];
    var q = DATA.QUESTIONS[qi];
    var num = state.step + 1;

    $("qIndex").textContent = "Q." + (num < 10 ? "0" + num : num);
    $("qText").textContent = q.text;
    $("qCategory").textContent = q.category;
    $("qCount").textContent = num + " / " + TOTAL;
    $("btnBack").disabled = state.step === 0;

    var answeredCount = state.answers.filter(function (a) { return a != null; }).length;
    $("qBarFill").style.transform = "scaleX(" + (answeredCount / TOTAL) + ")";
    $("qBar").setAttribute("aria-valuenow", String(answeredCount));

    optionsEl.innerHTML = "";
    optionsEl.classList.remove("is-locked");
    state.optionOrder[qi].forEach(function (oi, pos) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "option";
      btn.setAttribute("role", "radio");
      btn.setAttribute("aria-checked", state.answers[qi] === oi ? "true" : "false");
      btn.dataset.option = String(oi);
      btn.style.setProperty("--i", pos);
      btn.innerHTML = '<span class="option__key" aria-hidden="true">' + LETTERS[pos] + "</span><span></span>";
      btn.lastChild.textContent = q.options[oi].text;
      btn.addEventListener("click", function () { choose(oi); });
      optionsEl.appendChild(btn);
    });

    card.classList.remove("is-out", "is-out-back", "is-in", "is-in-back");
    if (!reduceMotion && direction) {
      void card.offsetWidth;
      card.classList.add(direction === "back" ? "is-in-back" : "is-in");
    }
  }

  function transitionTo(step, direction) {
    if (reduceMotion) { state.step = step; renderQuestion(direction); state.busy = false; return; }
    card.classList.remove("is-in", "is-in-back");
    card.classList.add(direction === "back" ? "is-out-back" : "is-out");
    setTimeout(function () {
      state.step = step;
      renderQuestion(direction);
      state.busy = false;
    }, 190);
  }

  function choose(optionIndex) {
    if (state.busy) return;
    state.busy = true;
    var qi = DISPLAY_ORDER[state.step];
    state.answers[qi] = optionIndex;

    Array.prototype.forEach.call(optionsEl.children, function (b) {
      b.setAttribute("aria-checked", b.dataset.option === String(optionIndex) ? "true" : "false");
    });
    optionsEl.classList.add("is-locked");

    var answeredCount = state.answers.filter(function (a) { return a != null; }).length;
    $("qBarFill").style.transform = "scaleX(" + (answeredCount / TOTAL) + ")";

    setTimeout(function () {
      if (state.step < TOTAL - 1) {
        transitionTo(state.step + 1, "next");
      } else {
        var firstMissing = DISPLAY_ORDER.findIndex(function (qIdx) { return state.answers[qIdx] == null; });
        if (firstMissing >= 0) { transitionTo(firstMissing, "next"); toast("还有题目没有作答哦"); }
        else finish();
      }
    }, reduceMotion ? 120 : 380);
  }

  function goBack() {
    if (state.busy || state.step === 0) return;
    state.busy = true;
    transitionTo(state.step - 1, "back");
  }

  /* ───────── 计算中 ───────── */
  function finish() {
    state.busy = false;
    var duration = Math.round((Date.now() - state.startedAt) / 1000);
    var result = window.computeResult(DATA, state.answers);
    showScreen("screen-loading");

    var lines = ["正在翻阅你的灵魂档案…", "七位审判者正在落座…", "正在称量你的欲望与骄傲…", "原罪印记正在显现…"];
    var glyphs = DATA.ORDER.map(function (k) { return SINS[k]; });
    var gi = 0, li = 0;
    var gEl = $("loadingGlyph"), tEl = $("loadingText");
    var t1 = setInterval(function () {
      gi = (gi + 1) % glyphs.length;
      gEl.textContent = glyphs[gi].glyph;
      gEl.style.color = glyphs[gi].color;
    }, 160);
    var t2 = setInterval(function () { li = (li + 1) % lines.length; tEl.textContent = lines[li]; }, 650);

    setTimeout(function () {
      clearInterval(t1); clearInterval(t2);
      gEl.textContent = SINS[result.top.key].glyph;
      gEl.style.color = SINS[result.top.key].color;
      renderResult(result, duration);
      showScreen("screen-result");
    }, reduceMotion ? 400 : 2400);
  }

  /* ───────── 结果 ───────── */
  // 把 z 分数转换成 1–99 的“原罪指数”（标准正态累积分布），排序与结果一致
  function zToScore(z) {
    z = z * 0.55; // 压缩一下，避免分数大量挤在 1 和 99 两端
    var t = 1 / (1 + 0.2316419 * Math.abs(z));
    var d = 0.3989423 * Math.exp(-z * z / 2);
    var p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    var cdf = z > 0 ? 1 - p : p;
    return Math.max(1, Math.min(99, Math.round(cdf * 100)));
  }

  function setSinTheme(s) {
    var rootStyle = document.documentElement.style;
    if (!s) { rootStyle.removeProperty("--sin"); rootStyle.removeProperty("--sin-2"); return; }
    rootStyle.setProperty("--sin", s.color);
    rootStyle.setProperty("--sin-2", s.color2);
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function renderResult(result, duration) {
    var s = SINS[result.top.key];
    var second = SINS[result.second.key];
    var scores = {};
    result.ranking.forEach(function (r) { scores[r.key] = zToScore(r.z); });

    setSinTheme(s);

    $("scNo").textContent = "No. " + s.roman + " / VII";
    $("scGlyph").textContent = s.glyph;
    $("scName").textContent = s.name;
    $("scLatin").textContent = s.latin + " · " + s.en;
    $("scTitle").textContent = "「" + s.title + "」";
    $("scSlogan").textContent = s.slogan;

    var ticks = $("scTicks");
    if (!ticks.childNodes.length) {
      for (var i = 0; i < 36; i++) {
        var a = (i / 36) * Math.PI * 2, r1 = 40, r2 = i % 3 === 0 ? 36 : 38;
        var line = document.createElementNS("http://www.w3.org/2000/svg", "line");
        line.setAttribute("x1", (60 + Math.cos(a) * r1).toFixed(2));
        line.setAttribute("y1", (60 + Math.sin(a) * r1).toFixed(2));
        line.setAttribute("x2", (60 + Math.cos(a) * r2).toFixed(2));
        line.setAttribute("y2", (60 + Math.sin(a) * r2).toFixed(2));
        ticks.appendChild(line);
      }
    }

    var kw = $("scKeywords"); kw.innerHTML = "";
    s.keywords.forEach(function (k) { kw.appendChild(el("li", null, k)); });

    // 徽章（趣味彩蛋）
    var badges = $("scBadges"); badges.innerHTML = "";
    if (result.twin) badges.appendChild(el("span", "badge", "双生罪印 · " + s.name + " × " + second.name));
    if (result.balanced) badges.appendChild(el("span", "badge", "七罪平衡体"));
    if (duration > 0 && duration < 100) badges.appendChild(el("span", "badge", "闪电审判 · " + duration + " 秒"));
    else if (duration >= 900) badges.appendChild(el("span", "badge", "深思熟虑者"));

    // 七罪光谱
    var spec = $("scSpectrum"); spec.innerHTML = "";
    result.ranking.forEach(function (r) {
      var sin = SINS[r.key];
      var row = el("div", "spec-row" + (r.key === s.key ? " is-top" : ""));
      row.style.setProperty("--c", sin.color);
      row.appendChild(el("span", "spec-row__name", sin.name));
      var bar = el("span", "spec-row__bar");
      var fill = document.createElement("i");
      bar.appendChild(fill);
      row.appendChild(bar);
      row.appendChild(el("span", "spec-row__val", String(scores[r.key])));
      row.setAttribute("aria-label", sin.name + "指数 " + scores[r.key]);
      spec.appendChild(row);
      requestAnimationFrame(function () {
        setTimeout(function () { fill.style.transform = "scaleX(" + (scores[r.key] / 100) + ")"; }, 500);
      });
    });

    var d = new Date();
    $("scDate").textContent = d.getFullYear() + "." + String(d.getMonth() + 1).padStart(2, "0") + "." + String(d.getDate()).padStart(2, "0");

    // 详细解读
    var traits = $("dTraits"); traits.innerHTML = "";
    s.traits.forEach(function (t) { traits.appendChild(el("li", null, t)); });

    $("dReason").textContent = s.reason;
    var rd = $("dReasonData"); rd.innerHTML = "";
    rd.appendChild(document.createTextNode("在 " + TOTAL + " 道题中，你有 "));
    rd.appendChild(el("strong", null, result.top.picks + " 次"));
    rd.appendChild(document.createTextNode("选择了带有「" + s.name + "」倾向的选项，在「" + result.topCategory + "」类题目中表现最为明显。你的" + s.name + "指数为 "));
    rd.appendChild(el("strong", null, String(scores[s.key])));
    rd.appendChild(document.createTextNode("，排名第二的是「" + second.name + "」（" + scores[second.key] + "）。"));

    $("dHidden").textContent = s.hidden;
    $("dRoast").textContent = s.roast;

    var eggs = $("dEggs"); eggs.innerHTML = "";
    Object.keys(s.eggs).forEach(function (k) {
      var wrap = el("div", /拍档|冤家/.test(k) ? "is-wide" : "");
      wrap.appendChild(el("dt", null, k));
      wrap.appendChild(el("dd", null, s.eggs[k]));
      eggs.appendChild(wrap);
    });

    var secondText = "你的隐藏副人格是「" + second.name + " · " + second.title + "」：" + second.slogan;
    if (result.twin) secondText += " 你的前两名原罪几乎势均力敌，恭喜解锁「双生罪印」。";
    if (result.balanced) secondText += " 另外，你的七种原罪分布异常均匀，是难得一见的「七罪平衡体」：哪种情绪都有，但哪种都不过量。";
    $("dSecond").textContent = secondText;

    revealPanels();
    state.lastResult = { sin: s, scores: scores };
  }

  function revealPanels() {
    var panels = document.querySelectorAll(".panel");
    Array.prototype.forEach.call(panels, function (p) { p.classList.remove("is-visible"); });
    if (!("IntersectionObserver" in window) || reduceMotion) {
      Array.prototype.forEach.call(panels, function (p) { p.classList.add("is-visible"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("is-visible"); io.unobserve(e.target); }
      });
    }, { threshold: 0.12 });
    Array.prototype.forEach.call(panels, function (p) { io.observe(p); });
  }

  /* ───────── 分享 / 提示 ───────── */
  var toastTimer;
  function toast(msg) {
    var t = $("toast");
    t.textContent = msg;
    t.classList.add("is-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("is-show"); }, 2200);
  }

  function copyShareText() {
    var r = state.lastResult;
    if (!r) return;
    var text = "我在《七宗罪人格测试》中测出的灵魂原罪是【" + r.sin.name + " · " + r.sin.title + "】，" +
      r.sin.name + "指数 " + r.scores[r.sin.key] + "。\n“" + r.sin.slogan + "”\n你的灵魂深处，又住着哪一位？快来测测吧！";
    var done = function () { toast("文案已复制，快去分享吧"); };
    var fallback = function () {
      var ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); done(); } catch (e) { toast("复制失败，请手动截图分享"); }
      document.body.removeChild(ta);
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
  }

  /* ───────── 事件 ───────── */
  function start() {
    resetState();
    setSinTheme(null);
    renderQuestion(null);
    showScreen("screen-quiz");
  }

  $("btnStart").addEventListener("click", start);
  $("btnBack").addEventListener("click", goBack);
  $("btnRetry").addEventListener("click", start);
  $("btnRetry2").addEventListener("click", start);
  $("btnCopy").addEventListener("click", copyShareText);

  document.addEventListener("keydown", function (e) {
    if (currentScreen.id !== "screen-quiz" || e.altKey || e.ctrlKey || e.metaKey) return;
    var n = parseInt(e.key, 10);
    if (n >= 1 && n <= optionsEl.children.length) {
      e.preventDefault();
      optionsEl.children[n - 1].click();
    } else if (e.key === "ArrowLeft" || e.key === "Backspace") {
      e.preventDefault();
      goBack();
    }
  });

  renderHome();
  resetState();
})();
