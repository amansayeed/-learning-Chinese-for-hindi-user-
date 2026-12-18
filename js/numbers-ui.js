(function () {
  "use strict";

  var PAGE_SIZE = 51;
  var VIEW_KEY = "chinese-numbers-view-v1";
  var COUNT_DELAY = 1250;
  var COLUMN_LABELS = { word: "Chinese", pinyin: "Pinyin", meaning: "Meaning" };
  var STEPS = [1, 2, 5, 10];

  var HAN_DIGITS = ["零", "一", "二", "三", "四", "五", "六", "七", "八", "九"];
  var PINYIN_DIGITS = ["líng", "yī", "èr", "sān", "sì", "wǔ", "liù", "qī", "bā", "jiǔ"];
  var HAN_TEN = "十";
  var PINYIN_TEN = "shí";
  var ENGLISH_ONES = [
    "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
    "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen",
    "seventeen", "eighteen", "nineteen",
  ];
  var ENGLISH_TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
  var HINDI = [
    "शून्य", "एक", "दो", "तीन", "चार", "पाँच", "छह", "सात", "आठ", "नौ",
    "दस", "ग्यारह", "बारह", "तेरह", "चौदह", "पंद्रह", "सोलह", "सत्रह", "अठारह", "उन्नीस",
    "बीस", "इक्कीस", "बाईस", "तेईस", "चौबीस", "पच्चीस", "छब्बीस", "सत्ताईस", "अट्ठाईस", "उनतीस",
    "तीस", "इकतीस", "बत्तीस", "तैंतीस", "चौंतीस", "पैंतीस", "छत्तीस", "सैंतीस", "अड़तीस", "उनतालीस",
    "चालीस", "इकतालीस", "बयालीस", "तैंतालीस", "चौवालीस", "पैंतालीस", "छियालीस", "सैंतालीस", "अड़तालीस", "उनचास",
    "पचास", "इक्यावन", "बावन", "तिरपन", "चौवन", "पचपन", "छप्पन", "सत्तावन", "अट्ठावन", "उनसठ",
    "साठ", "इकसठ", "बासठ", "तिरसठ", "चौंसठ", "पैंसठ", "छियासठ", "सड़सठ", "अड़सठ", "उनहत्तर",
    "सत्तर", "इकहत्तर", "बहत्तर", "तिहत्तर", "चौहत्तर", "पचहत्तर", "छिहत्तर", "सतहत्तर", "अठहत्तर", "उन्यासी",
    "अस्सी", "इक्यासी", "बयासी", "तिरासी", "चौरासी", "पचासी", "छियासी", "सत्तासी", "अट्ठासी", "नवासी",
    "नब्बे", "इक्यानवे", "बानवे", "तिरानवे", "चौरानवे", "पंचानवे", "छियानवे", "सत्तानवे", "अट्ठानवे", "निन्यानवे",
    "सौ",
  ];

  function buildRow(n) {
    var han;
    var pinyin;
    var english;
    if (n < 10) {
      han = HAN_DIGITS[n];
      pinyin = PINYIN_DIGITS[n];
    } else if (n === 10) {
      han = HAN_TEN;
      pinyin = PINYIN_TEN;
    } else if (n < 20) {
      han = HAN_TEN + HAN_DIGITS[n - 10];
      pinyin = PINYIN_TEN + PINYIN_DIGITS[n - 10];
    } else if (n < 100) {
      var tens = Math.floor(n / 10);
      var ones = n % 10;
      han = HAN_DIGITS[tens] + HAN_TEN + (ones ? HAN_DIGITS[ones] : "");
      pinyin = PINYIN_DIGITS[tens] + PINYIN_TEN + (ones ? PINYIN_DIGITS[ones] : "");
    } else {
      han = "一百";
      pinyin = "yībǎi";
    }
    if (n < 20) english = ENGLISH_ONES[n];
    else if (n < 100) english = ENGLISH_TENS[Math.floor(n / 10)] + (n % 10 ? "-" + ENGLISH_ONES[n % 10] : "");
    else english = "one hundred";
    return { n: n, han: han, pinyin: pinyin, english: english, hindi: HINDI[n] };
  }

  var ROWS = [];
  for (var value = 0; value <= 100; value += 1) ROWS.push(buildRow(value));

  var RANGES = [{ id: "all", label: "All numbers", from: 0, to: 100 }, { id: "0-10", label: "0 – 10", from: 0, to: 10 }];
  for (var low = 11; low <= 91; low += 10) {
    RANGES.push({ id: low + "-" + (low + 9), label: low + " – " + (low + 9), from: low, to: low + 9 });
  }

  /* Big-number reference: the units 十 百 千 萬 億 and a few numbers built from them.
     Hindi uses the South Asian system (सौ, हज़ार, लाख, करोड़) so readers see both. */
  var BIG_ROWS = [
    { digits: "10", han: "十", pinyin: "shí", english: "ten", hindi: "दस" },
    { digits: "100", han: "一百", pinyin: "yìbǎi", english: "one hundred (百)", hindi: "सौ" },
    { digits: "101", han: "一百零一", pinyin: "yìbǎi líng yī", english: "one hundred and one", hindi: "एक सौ एक" },
    { digits: "1,000", han: "一千", pinyin: "yìqiān", english: "one thousand (千)", hindi: "एक हज़ार" },
    { digits: "1,001", han: "一千零一", pinyin: "yìqiān líng yī", english: "one thousand and one", hindi: "एक हज़ार एक" },
    { digits: "1,234", han: "一千二百三十四", pinyin: "yìqiān èrbǎi sānshísì", english: "one thousand two hundred and thirty-four", hindi: "एक हज़ार दो सौ चौंतीस" },
    { digits: "10,000", han: "一萬", pinyin: "yíwàn", english: "ten thousand (萬)", hindi: "दस हज़ार" },
    { digits: "10,001", han: "一萬零一", pinyin: "yíwàn líng yī", english: "ten thousand and one", hindi: "दस हज़ार एक" },
    { digits: "100,000", han: "十萬", pinyin: "shíwàn", english: "one hundred thousand", hindi: "एक लाख" },
    { digits: "1,000,000", han: "一百萬", pinyin: "yìbǎiwàn", english: "one million", hindi: "दस लाख" },
    { digits: "10,000,000", han: "一千萬", pinyin: "yìqiānwàn", english: "ten million", hindi: "एक करोड़" },
    { digits: "100,000,000", han: "一億", pinyin: "yíyì", english: "one hundred million (億)", hindi: "दस करोड़" },
  ];

  function escapeHtml(input) {
    return String(input == null ? "" : input)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fold(input) {
    return String(input || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  }

  function speak(text) {
    if (window.ChineseSpeak) window.ChineseSpeak.speak(text, "zh-TW", 0.82);
  }

  function readView() {
    var view = { columns: { word: true, pinyin: true, meaning: true }, sort: "asc", step: 1 };
    try {
      var saved = JSON.parse(localStorage.getItem(VIEW_KEY) || "null");
      if (!saved) return view;
      Object.keys(view.columns).forEach(function (key) {
        if (saved.columns && saved.columns[key] === false) view.columns[key] = false;
      });
      if (saved.sort === "desc") view.sort = "desc";
      if (STEPS.indexOf(Number(saved.step)) >= 0) view.step = Number(saved.step);
    } catch (e) {}
    return view;
  }

  var controllers = [];

  function Controller(root) {
    var view = readView();
    this.root = root;
    this.query = "";
    this.range = "all";
    this.page = 1;
    this.columns = view.columns;
    this.sort = view.sort;
    this.step = view.step;
    this.counting = false;
    this.current = null;
    this.status = "";
    this.queue = [];
    this.cursor = -1;
    this.timer = null;
    this.bind();
    this.render();
  }

  Controller.prototype.save = function () {
    try {
      localStorage.setItem(VIEW_KEY, JSON.stringify({ columns: this.columns, sort: this.sort, step: this.step }));
    } catch (e) {}
  };

  Controller.prototype.rows = function () {
    var query = fold(this.query.trim());
    var range = RANGES.filter(function (item) { return item.id === this.range; }, this)[0] || RANGES[0];
    var rows = ROWS.filter(function (row) {
      if (row.n < range.from || row.n > range.to) return false;
      if (!query) return true;
      return fold([row.n, row.han, row.pinyin, row.english, row.hindi].join(" ")).indexOf(query) >= 0;
    });
    if (this.sort === "desc") rows = rows.slice().reverse();
    return rows;
  };

  Controller.prototype.stop = function (keepStatus) {
    if (this.timer) window.clearTimeout(this.timer);
    this.timer = null;
    var wasCounting = this.counting;
    this.counting = false;
    this.current = null;
    this.queue = [];
    this.cursor = -1;
    if (!keepStatus) this.status = "";
    if (wasCounting) this.render();
  };

  Controller.prototype.startCount = function () {
    var step = this.step;
    var queue = this.rows().filter(function (_row, index) { return index % step === 0; });
    if (!queue.length) return;
    this.queue = queue.map(function (row) { return row.n; });
    this.cursor = -1;
    this.counting = true;
    this.tick();
  };

  Controller.prototype.tick = function () {
    var self = this;
    this.cursor += 1;
    if (this.cursor >= this.queue.length) {
      var total = this.queue.length;
      this.counting = false;
      this.current = null;
      this.timer = null;
      this.status = "Finished counting " + total + " number" + (total === 1 ? "" : "s") + ".";
      this.render();
      return;
    }
    var n = this.queue[this.cursor];
    this.current = n;
    this.status = "Counting " + n + " · " + (this.cursor + 1) + " of " + this.queue.length;
    var rows = this.rows();
    var at = rows.findIndex(function (row) { return row.n === n; });
    if (at >= 0) this.page = Math.floor(at / PAGE_SIZE) + 1;
    this.render();
    speak(ROWS[n].han);
    var active = this.root.querySelector(".number-table tr.is-counting");
    if (active && typeof active.scrollIntoView === "function") {
      active.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
    this.timer = window.setTimeout(function () { self.tick(); }, COUNT_DELAY);
  };

  Controller.prototype.controls = function () {
    var self = this;
    var buttons = Object.keys(COLUMN_LABELS).map(function (key) {
      var hidden = !self.columns[key];
      return (
        '<button type="button" data-number-toggle="' + key + '" aria-pressed="' + (hidden ? "true" : "false") +
        '" aria-label="' + (hidden ? "Show " : "Hide ") + COLUMN_LABELS[key] + '">' +
        (hidden ? "Show " : "Hide ") + COLUMN_LABELS[key] + "</button>"
      );
    }).join("");
    var steps = STEPS.map(function (step) {
      return '<option value="' + step + '"' + (self.step === step ? " selected" : "") + ">" +
        (step === 1 ? "by 1s" : "by " + step + "s") + "</option>";
    }).join("");
    return (
      '<div class="vocab-list-column-controls" aria-label="Choose visible number columns">' +
      '<span class="vocab-list-column-controls__label">Columns</span>' + buttons +
      '<label class="char-sort">Sort <select data-number-sort aria-label="Sort numbers">' +
      '<option value="asc"' + (this.sort === "asc" ? " selected" : "") + ">0 → 100</option>" +
      '<option value="desc"' + (this.sort === "desc" ? " selected" : "") + ">100 → 0</option>" +
      "</select></label></div>" +
      '<div class="vocab-list-column-controls number-count-controls" aria-label="Counting practice">' +
      '<span class="vocab-list-column-controls__label">Count</span>' +
      '<label class="char-sort">Step <select data-number-step aria-label="Count in steps">' + steps + "</select></label>" +
      '<button type="button" data-number-count="' + (this.counting ? "stop" : "start") + '">' +
      (this.counting ? "■ Stop counting" : "▶ Count aloud") + "</button>" +
      '<span class="number-count-status" role="status" aria-live="polite">' + escapeHtml(this.status) + "</span>" +
      "</div>"
    );
  };

  Controller.prototype.tableClass = function () {
    var names = ["character-list", "number-table"];
    if (!this.columns.word) names.push("is-col-word-hidden");
    if (!this.columns.pinyin) names.push("is-col-pinyin-hidden");
    if (!this.columns.meaning) names.push("is-col-meaning-hidden");
    return names.join(" ");
  };

  Controller.prototype.render = function () {
    var self = this;
    var rows = this.rows();
    var pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
    this.page = Math.min(Math.max(1, this.page), pages);
    var start = (this.page - 1) * PAGE_SIZE;
    var visible = rows.slice(start, start + PAGE_SIZE);

    var ranges = this.root.querySelector("[data-number-ranges]");
    if (ranges) {
      var inQuery = fold(this.query.trim());
      ranges.innerHTML = RANGES.map(function (range) {
        var count = ROWS.filter(function (row) {
          if (row.n < range.from || row.n > range.to) return false;
          return !inQuery || fold([row.n, row.han, row.pinyin, row.english, row.hindi].join(" ")).indexOf(inQuery) >= 0;
        }).length;
        var on = range.id === self.range;
        return (
          '<button type="button" class="character-level' + (on ? " is-active" : "") +
          '" data-number-range="' + range.id + '" aria-pressed="' + (on ? "true" : "false") + '">' +
          "<strong>" + escapeHtml(range.label) + "</strong><span>" + count + " number" + (count === 1 ? "" : "s") + "</span></button>"
        );
      }).join("");
    }

    var count = this.root.querySelector("[data-number-count]");
    if (count) {
      count.textContent = rows.length + " number" + (rows.length === 1 ? "" : "s") + " · " + pages + " page" + (pages === 1 ? "" : "s") + " of " + PAGE_SIZE;
    }

    var big = this.root.querySelector("[data-number-big]");
    if (big && !big.getAttribute("data-rendered")) {
      big.setAttribute("data-rendered", "1");
      big.innerHTML =
        '<h2 class="number-big-title">Big numbers 大數 · 十 百 千 萬 億</h2>' +
        '<p class="number-big-note">Chinese groups by 萬 (ten thousand) and 億 (hundred million), not by thousands. Tap a number to hear it.</p>' +
        '<div class="character-list-wrap"><table class="character-list number-big-table"><thead><tr>' +
        '<th scope="col">Number</th><th scope="col">Chinese</th><th scope="col">Pinyin</th><th scope="col">Meaning</th>' +
        "</tr></thead><tbody>" +
        BIG_ROWS.map(function (row) {
          return (
            "<tr>" +
            '<td class="number-digit" data-character-col="number" data-label="Number">' + row.digits + "</td>" +
            '<td data-character-col="word" data-label="Chinese"><button type="button" class="character-list__han number-han" data-number-speak="' +
            escapeHtml(row.han) + '" aria-label="Listen to ' + escapeHtml(row.han + ", " + row.english) + '">' +
            escapeHtml(row.han) + "</button></td>" +
            '<td class="character-list__pinyin" data-character-col="pinyin" data-label="Pinyin">' + escapeHtml(row.pinyin) + "</td>" +
            '<td class="character-list__meaning" data-character-col="meaning" data-label="Meaning"><strong>' +
            escapeHtml(row.english) + '</strong><small lang="hi">' + escapeHtml(row.hindi) + "</small></td>" +
            "</tr>"
          );
        }).join("") +
        "</tbody></table></div>";
    }

    var list = this.root.querySelector("[data-number-list]");
    if (list) {
      list.innerHTML = visible.length
        ? this.controls() +
          '<div class="character-list-wrap"><table class="' + this.tableClass() + '"><thead><tr>' +
          '<th scope="col">#</th>' +
          '<th scope="col">Number</th>' +
          '<th scope="col" data-character-col="word">Chinese</th>' +
          '<th scope="col" data-character-col="pinyin">Pinyin</th>' +
          '<th scope="col" data-character-col="meaning">Meaning</th>' +
          "</tr></thead><tbody>" +
          visible.map(function (row, index) {
            var counting = self.counting && self.current === row.n;
            return (
              '<tr' + (counting ? ' class="is-counting"' : "") + ">" +
              '<td class="character-list__rank" data-label="#">' + (start + index + 1) + "</td>" +
              '<td class="number-digit" data-character-col="number" data-label="Number">' + row.n + "</td>" +
              '<td data-character-col="word" data-label="Chinese">' +
              '<button type="button" class="character-list__han number-han" data-number-speak="' +
              escapeHtml(row.han) + '" aria-label="Listen to ' + escapeHtml(row.han + ", " + row.english) + '">' +
              escapeHtml(row.han) + "</button></td>" +
              '<td class="character-list__pinyin" data-character-col="pinyin" data-label="Pinyin">' + escapeHtml(row.pinyin) + "</td>" +
              '<td class="character-list__meaning" data-character-col="meaning" data-label="Meaning">' +
              "<strong>" + escapeHtml(row.english) + "</strong>" +
              '<small lang="hi">' + escapeHtml(row.hindi) + "</small></td></tr>"
            );
          }).join("") +
          "</tbody></table></div>"
        : '<div class="empty-state character-empty"><strong>No matching numbers</strong><p>Try a digit, a Chinese number, pinyin, English or Hindi.</p></div>';
    }

    var pagerHtml =
      '<button type="button" class="btn-page" data-number-page="first"' + (this.page === 1 ? " disabled" : "") + ">First</button>" +
      '<button type="button" class="btn-page" data-number-page="prev"' + (this.page === 1 ? " disabled" : "") + ">Prev</button>" +
      '<span class="words-page-info">Page ' + this.page + " of " + pages + " · " + PAGE_SIZE + " per page</span>" +
      '<button type="button" class="btn-page" data-number-page="next"' + (this.page === pages ? " disabled" : "") + ">Next</button>" +
      '<button type="button" class="btn-page" data-number-page="last"' + (this.page === pages ? " disabled" : "") + ">Last</button>";
    this.root.querySelectorAll("[data-number-pager]").forEach(function (pager) {
      pager.classList.toggle("hidden", rows.length <= PAGE_SIZE);
      pager.innerHTML = pagerHtml;
    });
  };

  Controller.prototype.bind = function () {
    var self = this;
    this.root.addEventListener("click", function (event) {
      var countButton = event.target.closest("[data-number-count]");
      if (countButton) {
        if (countButton.getAttribute("data-number-count") === "stop") {
          self.stop(false);
          self.render();
        } else {
          self.stop(false);
          self.startCount();
        }
        return;
      }
      var voice = event.target.closest("[data-number-speak]");
      if (voice) {
        speak(voice.getAttribute("data-number-speak"));
        return;
      }
      var toggle = event.target.closest("[data-number-toggle]");
      if (toggle) {
        var key = toggle.getAttribute("data-number-toggle");
        if (Object.prototype.hasOwnProperty.call(self.columns, key)) self.columns[key] = !self.columns[key];
        self.save();
        self.render();
        return;
      }
      var range = event.target.closest("[data-number-range]");
      if (range) {
        self.stop(false);
        self.range = range.getAttribute("data-number-range") || "all";
        self.page = 1;
        self.render();
        return;
      }
      var page = event.target.closest("[data-number-page]");
      if (page && !page.disabled) {
        self.stop(false);
        var pages = Math.max(1, Math.ceil(self.rows().length / PAGE_SIZE));
        var action = page.getAttribute("data-number-page");
        if (action === "first") self.page = 1;
        if (action === "prev") self.page = Math.max(1, self.page - 1);
        if (action === "next") self.page = Math.min(pages, self.page + 1);
        if (action === "last") self.page = pages;
        self.render();
      }
    });
    this.root.addEventListener("change", function (event) {
      var sort = event.target.closest("[data-number-sort]");
      if (sort) {
        self.stop(false);
        self.sort = sort.value === "desc" ? "desc" : "asc";
        self.page = 1;
        self.save();
        self.render();
        return;
      }
      var step = event.target.closest("[data-number-step]");
      if (step) {
        self.stop(false);
        self.step = STEPS.indexOf(Number(step.value)) >= 0 ? Number(step.value) : 1;
        self.save();
        self.render();
      }
    });
    var search = this.root.querySelector("[data-number-search]");
    if (search) {
      search.addEventListener("input", function () {
        self.stop(false);
        self.query = search.value;
        self.page = 1;
        self.render();
      });
    }
  };

  function init() {
    document.querySelectorAll("[data-numbers]").forEach(function (root) {
      controllers.push(new Controller(root));
    });
  }

  window.NumbersUI = {
    rows: ROWS,
    stop: function () {
      controllers.forEach(function (controller) { controller.stop(false); });
    },
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
