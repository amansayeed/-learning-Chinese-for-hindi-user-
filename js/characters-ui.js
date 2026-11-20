(function () {
  "use strict";

  var payload = window.__CHARACTERS__;
  if (!payload || !Array.isArray(payload.characters)) return;

  var PAGE_SIZE = 50;
  var COLUMN_KEY = "chinese-character-table-columns-v1";
  var SCRIPT_KEY = "chinese-vocab-display-v1";
  var COLUMN_LABELS = { word: "Word", pinyin: "Pinyin", meaning: "Meaning" };
  var SCRIPT_LABELS = { traditional: "Traditional", simplified: "Simplified" };
  var characterColumns = readCharacterColumns();
  var scriptVisibility = readScriptVisibility();
  var revealedCharacterRows = {};
  var controllers = [];
  var byId = {};
  payload.characters.forEach(function (item) {
    byId[item.id] = item;
  });

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fold(value) {
    return String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  }

  function syllableTone(syllable) {
    var decomposed = String(syllable || "").normalize("NFD");
    if (decomposed.indexOf("\u0304") >= 0) return "1";
    if (decomposed.indexOf("\u0301") >= 0) return "2";
    if (decomposed.indexOf("\u030c") >= 0) return "3";
    if (decomposed.indexOf("\u0300") >= 0) return "4";
    var numbered = decomposed.match(/[1-5]/);
    return numbered ? numbered[0] : "5";
  }

  function shortPinyin(value) {
    return String(value || "").split("/")[0].replace(/\s+/g, "");
  }

  function readCharacterColumns() {
    var defaults = { word: true, pinyin: true, meaning: true };
    try {
      var saved = JSON.parse(localStorage.getItem(COLUMN_KEY) || "null");
      Object.keys(defaults).forEach(function (key) {
        if (saved && saved[key] === false) defaults[key] = false;
      });
    } catch (e) {}
    return defaults;
  }

  function saveCharacterColumns() {
    try { localStorage.setItem(COLUMN_KEY, JSON.stringify(characterColumns)); } catch (e) {}
  }

  function readScriptVisibility() {
    var visibility = { traditional: true, simplified: true };
    try {
      var saved = JSON.parse(localStorage.getItem(SCRIPT_KEY) || "null");
      if (saved && saved.traditional === false) visibility.traditional = false;
      if (saved && saved.simplified === false) visibility.simplified = false;
    } catch (e) {}
    return visibility;
  }

  function saveScriptVisibility() {
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(SCRIPT_KEY) || "{}") || {}; } catch (e) {}
    saved.traditional = scriptVisibility.traditional;
    saved.simplified = scriptVisibility.simplified;
    try { localStorage.setItem(SCRIPT_KEY, JSON.stringify(saved)); } catch (e) {}
    applyScriptVisibility();
  }

  function applyScriptVisibility() {
    document.body.classList.toggle("is-script-traditional-hidden", !scriptVisibility.traditional);
    document.body.classList.toggle("is-script-simplified-hidden", !scriptVisibility.simplified);
  }

  function characterColumnClasses() {
    return Object.keys(COLUMN_LABELS).map(function (key) {
      return characterColumns[key] ? "" : " is-col-" + key + "-hidden";
    }).join("");
  }

  function characterColumnControls() {
    return '<span class="vocab-list-column-controls__label">Columns</span>' +
      Object.keys(COLUMN_LABELS).map(function (key) {
        var hidden = !characterColumns[key];
        return (
          '<button type="button" data-character-column-toggle="' +
          key +
          '" aria-pressed="' +
          (hidden ? "true" : "false") +
          '" aria-label="' +
          (hidden ? "Show " : "Hide ") +
          COLUMN_LABELS[key] +
          ' column">' +
          (hidden ? "Show " : "Hide ") +
          COLUMN_LABELS[key] +
          "</button>"
        );
      }).join("") +
      scriptControlButtons();
  }

  function scriptControlButtons() {
    scriptVisibility = readScriptVisibility();
    return Object.keys(SCRIPT_LABELS).map(function (key) {
      var hidden = !scriptVisibility[key];
      var name = SCRIPT_LABELS[key] + " Chinese";
      return (
        '<button type="button" data-character-script-toggle="' +
        key +
        '" aria-pressed="' +
        (hidden ? "true" : "false") +
        '" aria-label="' +
        (hidden ? "Show " : "Hide ") +
        name +
        ' characters">' +
        (hidden ? "Show " : "Hide ") +
        SCRIPT_LABELS[key] +
        "</button>"
      );
    }).join("");
  }

  function characterRowShows() {
    return "";
  }

  function showCharacterColumn(id, key) {
    if (!id || !(key in characterColumns) || characterColumns[key]) return;
    if (!revealedCharacterRows[id]) revealedCharacterRows[id] = {};
    revealedCharacterRows[id][key] = true;
    controllers.forEach(function (controller) { controller.renderGrid(); });
  }

  function setCharacterColumn(key, visible) {
    if (!(key in characterColumns)) return;
    characterColumns[key] = visible;
    Object.keys(revealedCharacterRows).forEach(function (id) {
      if (revealedCharacterRows[id]) delete revealedCharacterRows[id][key];
    });
    saveCharacterColumns();
    controllers.forEach(function (controller) { controller.renderGrid(); });
  }

  function pinyinKey(item) {
    var raw = String(item.pinyin || "").split("/")[0];
    return {
      letters: fold(raw).replace(/[^a-z]/g, ""),
      tones: raw.split(/\s+/).filter(Boolean).map(syllableTone).join(""),
      traditional: String(item.traditional || ""),
    };
  }

  function compareWord(a, b) {
    var traditional = String(a.traditional || "").localeCompare(String(b.traditional || ""), "zh");
    if (traditional) return traditional;
    return String(a.simplified || "").localeCompare(String(b.simplified || ""), "zh");
  }

  function compareMeaning(a, b) {
    return fold(a.english || "").localeCompare(fold(b.english || ""));
  }

  function comparePinyin(a, b) {
    var ka = pinyinKey(a);
    var kb = pinyinKey(b);
    if (ka.letters !== kb.letters) return ka.letters < kb.letters ? -1 : 1;
    if (ka.tones !== kb.tones) return ka.tones < kb.tones ? -1 : 1;
    if (ka.traditional !== kb.traditional) {
      return ka.traditional < kb.traditional ? -1 : 1;
    }
    return 0;
  }

  function formatNumber(value) {
    return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  function one(root, role) {
    return root.querySelector('[data-character-role="' + role + '"]');
  }

  function speak(text) {
    if (window.ChineseSpeak) window.ChineseSpeak.speak(text, "zh-TW", 0.78);
  }

  function formsDiffer(item) {
    return String(item.traditional || "") !== String(item.simplified || "");
  }

  function levelCatalog() {
    var levels = (payload.levels || []).map(function (level, index, all) {
      return {
        id: level.id,
        label: level.label,
        description: level.description,
        from: index ? all[index - 1].limit : 0,
        limit: level.limit,
      };
    });
    return [
      {
        id: "useful",
        label: "Most useful",
        description: "All 3,000 characters",
        from: 0,
        limit: 3000,
        useful: true,
      },
    ].concat(levels);
  }

  function Controller(root) {
    this.root = root;
    this.diff = !!(root.hasAttribute && root.hasAttribute("data-character-diff"));
    this.level = this.diff ? "1000" : "useful";
    this.page = 1;
    this.selected = null;
    this.openId = null;
    this.sort = "related-desc";
    this.bind();
    this.render();
  }

  Controller.prototype.levelInfo = function () {
    var selected = this.level;
    return levelCatalog().filter(function (level) {
      return level.id === selected;
    })[0] || levelCatalog()[0];
  };

  Controller.prototype.filtered = function () {
    var search = one(this.root, "search");
    var query = fold(search ? search.value : "");
    var level = this.levelInfo();
    var pool;
    if (this.diff) {
      pool = payload.characters.filter(formsDiffer);
    } else if (level.useful) {
      pool = payload.characters.slice().sort(function (a, b) {
        var byRelated = ((b.examples && b.examples.length) || 0) - ((a.examples && a.examples.length) || 0);
        if (byRelated) return byRelated;
        var byWords = (b.commonWordCount || 0) - (a.commonWordCount || 0);
        if (byWords) return byWords;
        return (a.rank || 0) - (b.rank || 0);
      }).slice(0, level.limit);
    } else {
      pool = payload.characters.slice(level.from || 0, level.limit);
    }
    var matched = pool.filter(function (item) {
      if (!query) return true;
      return fold([
        item.traditional,
        item.simplified,
        item.pinyin,
        item.english,
        item.hindi,
        String(item.rank),
        String(item.learningRank),
      ].join(" ")).indexOf(query) >= 0;
    });
    return this.sorted(matched);
  };

  Controller.prototype.sorted = function (list) {
    var mode = this.sort || "related-desc";
    var descending = mode.indexOf("-desc") >= 0;
    var key = mode.split("-")[0];
    return list.slice().sort(function (a, b) {
      var result = 0;
      if (key === "related") {
        result = ((a.examples && a.examples.length) || 0) - ((b.examples && b.examples.length) || 0);
      } else if (key === "word") {
        result = compareWord(a, b);
      } else if (key === "meaning") {
        result = compareMeaning(a, b);
      } else {
        result = comparePinyin(a, b);
      }
      if (!result) result = comparePinyin(a, b);
      return descending ? -result : result;
    });
  };

  Controller.prototype.sortControl = function () {
    var options = [
      ["related-desc", "Related ↓"],
      ["related-asc", "Related ↑"],
      ["word-asc", "Word A–Z"],
      ["word-desc", "Word Z–A"],
      ["pinyin-asc", "Pinyin A–Z"],
      ["pinyin-desc", "Pinyin Z–A"],
      ["meaning-asc", "Meaning A–Z"],
      ["meaning-desc", "Meaning Z–A"],
    ];
    var selected = this.sort || "related-desc";
    return (
      '<label class="char-sort">Sort <select data-character-sort aria-label="Sort characters">' +
      options.map(function (option) {
        return (
          '<option value="' +
          option[0] +
          '"' +
          (selected === option[0] ? " selected" : "") +
          ">" +
          option[1] +
          "</option>"
        );
      }).join("") +
      "</select></label>"
    );
  };

  Controller.prototype.renderLevels = function () {
    var wrap = one(this.root, "levels");
    if (!wrap) return;
    var self = this;
    wrap.innerHTML = levelCatalog().map(function (level) {
      return (
        '<button type="button" class="character-level' +
        (self.level === level.id ? " is-active" : "") +
        '" data-character-level="' +
        level.id +
        '" aria-pressed="' +
        (self.level === level.id ? "true" : "false") +
        '"><strong>' +
        escapeHtml(level.label) +
        "</strong><span>" +
        escapeHtml(level.description) +
        "</span></button>"
      );
    }).join("");
  };

  Controller.prototype.renderGrid = function () {
    var list = this.filtered();
    var pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    this.page = Math.min(Math.max(1, this.page), pages);
    var start = (this.page - 1) * PAGE_SIZE;
    var visible = list.slice(start, start + PAGE_SIZE);
    var count = one(this.root, "count");
    var grid = one(this.root, "grid");
    if (count) {
      count.textContent =
        formatNumber(list.length) +
        " characters · " +
        pages +
        " pages of " +
        PAGE_SIZE;
    }
    if (grid && !this.diff) {
      grid.innerHTML = visible.length
        ? this.characterTable(visible, start)
        : '<div class="empty-state character-empty"><strong>No matching characters</strong><p>Try another character, pinyin or meaning.</p></div>';
    } else if (grid) {
      grid.innerHTML = visible.length
        ? '<div class="vocab-list-column-controls" aria-label="Choose visible character columns">' +
          characterColumnControls() +
          this.sortControl() +
          '</div><div class="character-list-wrap"><table class="character-list' +
          characterColumnClasses() +
          '"><thead><tr><th scope="col">#</th>' +
          '<th scope="col" data-character-col="word">Word</th>' +
          '<th scope="col" data-character-col="pinyin">Pinyin</th>' +
          '<th scope="col" data-character-col="meaning">Meaning</th>' +
          '<th scope="col" class="vocab-list__row-actions"></th></tr></thead><tbody>' +
          visible.map(function (item, index) {
            var revealed = revealedCharacterRows[item.id] || {};
            return (
              '<tr class="' +
              (revealed.word ? "is-showing-word " : "") +
              (revealed.pinyin ? "is-showing-pinyin " : "") +
              (revealed.meaning ? "is-showing-meaning" : "") +
              '" data-character-row="' +
              escapeHtml(item.id) +
              '"><td class="character-list__rank" data-label="#">' +
              (start + index + 1) +
              '</td><td data-label="Word" data-character-col="word"><div class="character-list__scripts">' +
              '<button type="button" class="character-list__han character-list__han--traditional" ' +
              'data-character-speak="' +
              escapeHtml(item.traditional) +
              '" aria-label="Listen to Traditional ' +
              escapeHtml(item.traditional) +
              '" title="Traditional · play Taiwan Mandarin">' +
              escapeHtml(item.traditional) +
              "</button>" +
              '<button type="button" class="character-list__han character-list__han--simplified" ' +
              'data-character-details="' +
              escapeHtml(item.id) +
              '" aria-label="Open details for Simplified ' +
              escapeHtml(item.simplified) +
              '" title="Simplified · click for details">' +
              escapeHtml(item.simplified) +
              '</button></div></td>' +
              '<td class="character-list__pinyin" data-label="Pinyin" data-character-col="pinyin">' +
              escapeHtml(shortPinyin(item.pinyin)) +
              '</td><td class="character-list__meaning" data-label="Meaning" data-character-col="meaning"><strong>' +
              escapeHtml(item.english) +
              '</strong><small lang="hi">' +
              escapeHtml(item.hindi) +
              '</small></td><td class="vocab-list__row-actions"><span class="vocab-list__row-shows">' +
              characterRowShows(item.id) +
              "</span></td></tr>"
            );
          }).join("") +
          "</tbody></table></div>"
        : '<div class="empty-state character-empty"><strong>No matching characters</strong><p>Try another character, pinyin or meaning.</p></div>';
    }
    var pagers = this.root.querySelectorAll('[data-character-role="pagination"]');
    if (!pagers.length) return;
    var pagerHtml =
      '<button type="button" class="btn-page" data-character-page="first"' +
      (this.page === 1 ? " disabled" : "") +
      ">First</button>" +
      '<button type="button" class="btn-page" data-character-page="prev"' +
      (this.page === 1 ? " disabled" : "") +
      ">Prev</button>" +
      '<span class="words-page-info">Page ' +
      this.page +
      " of " +
      pages +
      " · " +
      PAGE_SIZE +
      " per page</span>" +
      '<button type="button" class="btn-page" data-character-page="next"' +
      (this.page === pages ? " disabled" : "") +
      ">Next</button>" +
      '<button type="button" class="btn-page" data-character-page="last"' +
      (this.page === pages ? " disabled" : "") +
      ">Last</button>";
    pagers.forEach(function (pager) {
      pager.classList.toggle("hidden", list.length <= PAGE_SIZE);
      pager.innerHTML = pagerHtml;
    });
  };

  Controller.prototype.scriptButton = function (value, modifier, label) {
    return (
      '<div class="script-block script-block--' +
      modifier +
      '"><button type="button" class="vocab-list__word vocab-list__word--' +
      modifier +
      '" data-character-speak="' +
      escapeHtml(value) +
      '" title="' +
      escapeHtml(label) +
      '" aria-label="Listen to ' +
      escapeHtml(label + " " + value) +
      '">' +
      escapeHtml(value) +
      "</button></div>"
    );
  };

  Controller.prototype.characterTable = function (visible, start) {
    var self = this;
    var rows = [];
    visible.forEach(function (item, index) {
      rows.push(self.characterRow(item, start + index));
      if (self.openId === item.id) rows.push(self.relatedRow(item));
    });
    return (
      '<div class="vocab-list-column-controls" aria-label="Choose visible character columns">' +
      characterColumnControls() +
      this.sortControl() +
      '</div><div class="vocab-list-wrap"><table class="vocab-list' +
      characterColumnClasses() +
      '"><thead><tr><th scope="col">#</th>' +
      '<th scope="col" data-vocab-col="word">Word</th>' +
      '<th scope="col" data-vocab-col="pinyin">Pinyin</th>' +
      '<th scope="col" data-vocab-col="meaning">Meaning</th>' +
      '<th scope="col" class="vocab-list__row-actions"></th></tr></thead><tbody>' +
      rows.join("") +
      "</tbody></table></div>"
    );
  };

  Controller.prototype.characterRow = function (item, index) {
    var open = this.openId === item.id;
    var revealed = revealedCharacterRows[item.id] || {};
    return (
      '<tr class="vocab-list__row' +
      (revealed.word ? " is-showing-word" : "") +
      (revealed.pinyin ? " is-showing-pinyin" : "") +
      (revealed.meaning ? " is-showing-meaning" : "") +
      '" data-character-row="' +
      escapeHtml(item.id) +
      '"><td class="vocab-list__serial" data-label="#"><span class="vocab-list__serial-num">' +
      (index + 1) +
      '</span></td><td data-label="Word" data-vocab-col="word"><div class="vocab-list__word-cell"><div class="script-pair script-pair--list">' +
      this.scriptButton(item.traditional, "traditional", "Traditional") +
      this.scriptButton(item.simplified, "simplified", "Simplified") +
      '</div></div></td><td class="vocab-list__pinyin" data-label="Pinyin" data-vocab-col="pinyin"><span class="vocab-list__cell">' +
      escapeHtml(shortPinyin(item.pinyin)) +
      '</span></td><td data-label="Meaning" data-vocab-col="meaning"><span class="vocab-list__cell"><strong>' +
      escapeHtml(item.english) +
      '</strong><small lang="hi">' +
      escapeHtml(item.hindi) +
      '</small></span></td><td class="vocab-list__row-actions"><span class="vocab-list__row-shows">' +
      characterRowShows(item.id) +
      '</span><button type="button" class="vocab-list__row-toggle" data-character-related="' +
      escapeHtml(item.id) +
      '" aria-expanded="' +
      (open ? "true" : "false") +
      '" aria-label="' +
      (open ? "Hide" : "Show") +
      " " +
      (item.examples || []).length +
      " related words for " +
      escapeHtml(item.traditional) +
      '">' +
      '<span class="vocab-list__row-count">' +
      (item.examples || []).length +
      "</span>" +
      (open ? "▴" : "▾") +
      "</button></td></tr>"
    );
  };

  Controller.prototype.relatedRow = function (item) {
    var words = item.examples || [];
    var self = this;
    if (!words.length) {
      return '<tr class="char-related-word"><td colspan="5">No related word is in the vocabulary list yet.</td></tr>';
    }
    return words.map(function (example, index) {
      return self.relatedWordRow(example, index);
    }).join("");
  };

  Controller.prototype.relatedWordRow = function (example, index) {
    return (
      '<tr class="char-related-word"><td class="vocab-list__serial" data-label="#"><span class="vocab-list__serial-num">' +
      (index + 1) +
      '</span></td><td data-label="Word" data-vocab-col="word"><div class="vocab-list__word-cell"><div class="script-pair script-pair--list">' +
      this.scriptButton(example.traditional, "traditional", "Traditional") +
      this.scriptButton(example.simplified || example.traditional, "simplified", "Simplified") +
      '</div></div></td><td class="vocab-list__pinyin" data-label="Pinyin" data-vocab-col="pinyin"><span class="vocab-list__cell">' +
      escapeHtml(example.pinyin) +
      '</span></td><td data-label="Meaning" data-vocab-col="meaning"><span class="vocab-list__cell"><strong>' +
      escapeHtml(example.english) +
      '</strong><small lang="hi">' +
      escapeHtml(example.hindi || "") +
      '</small></span></td><td class="vocab-list__row-actions"></td></tr>'
    );
  };

  Controller.prototype.exampleHtml = function (example) {
    return (
      '<article class="character-example">' +
      '<button type="button" class="character-example__word" data-character-speak="' +
      escapeHtml(example.traditional) +
      '" aria-label="Listen to ' +
      escapeHtml(example.traditional) +
      '">' +
      escapeHtml(example.traditional) +
      (example.simplified && example.simplified !== example.traditional
        ? '<small lang="zh-Hans">' + escapeHtml(example.simplified) + "</small>"
        : "") +
      "</button>" +
      '<div><strong>' +
      escapeHtml(example.pinyin) +
      "</strong><span>" +
      escapeHtml(example.english) +
      "</span>" +
      (example.hindi ? '<small lang="hi">' + escapeHtml(example.hindi) + "</small>" : "") +
      "</div></article>"
    );
  };

  Controller.prototype.openDetails = function (item) {
    var overlay = one(this.root, "details");
    var content = one(this.root, "details-content");
    if (!overlay || !content) return;
    this.selected = item;
    content.innerHTML =
      '<div class="character-detail__hero">' +
      '<button type="button" class="character-detail__han" data-character-speak="' +
      escapeHtml(item.traditional) +
      '" aria-label="Listen to ' +
      escapeHtml(item.traditional) +
      '">' +
      escapeHtml(item.traditional) +
      "</button>" +
      '<div><p class="eyebrow">' +
      escapeHtml(item.learningBand) +
      " · learning order #" +
      formatNumber(item.learningRank) +
      '</p><h2 id="character-detail-title">' +
      escapeHtml(item.pinyin || item.traditional) +
      "</h2><p>" +
      "MOE frequency rank #" +
      formatNumber(item.rank) +
      " · " +
      formatNumber(item.frequency) +
      " occurrences · " +
      item.percentage +
      "% of the MOE corpus</p></div></div>" +
      '<button type="button" class="primary-button character-detail__listen" data-character-speak="' +
      escapeHtml(item.traditional) +
      '">🔊 Play Taiwan Mandarin pronunciation</button>' +
      '<dl class="character-facts">' +
      "<div><dt>Traditional</dt><dd lang=\"zh-Hant\">" +
      escapeHtml(item.traditional) +
      "</dd></div><div><dt>Simplified</dt><dd lang=\"zh-Hans\">" +
      escapeHtml(item.simplified) +
      "</dd></div><div><dt>Pinyin</dt><dd>" +
      escapeHtml(item.pinyin) +
      "</dd></div><div><dt>English</dt><dd>" +
      escapeHtml(item.english) +
      '</dd></div><div><dt>हिन्दी</dt><dd lang="hi">' +
      escapeHtml(item.hindi) +
      "</dd></div></dl>" +
      '<section class="character-examples"><h3>Example words</h3>' +
      (item.examples && item.examples.length
        ? item.examples.map(this.exampleHtml).join("")
        : "<p>No example word is available in the current vocabulary database.</p>") +
      "</section>";
    overlay.classList.remove("hidden");
    overlay.setAttribute("aria-hidden", "false");
    document.body.classList.add("character-dialog-open");
    var close = one(this.root, "details-close");
    if (close) close.focus();
  };

  Controller.prototype.closeDetails = function () {
    var overlay = one(this.root, "details");
    if (!overlay) return;
    overlay.classList.add("hidden");
    overlay.setAttribute("aria-hidden", "true");
    document.body.classList.remove("character-dialog-open");
    var selected = this.selected;
    this.selected = null;
    if (selected) {
      var tile = this.root.querySelector('[data-character-details="' + selected.id + '"]');
      if (tile) tile.focus();
    }
  };

  Controller.prototype.render = function () {
    var title = one(this.root, "title");
    var subtitle = one(this.root, "subtitle");
    if (this.diff) {
      var different = payload.characters.filter(formsDiffer).length;
      if (title) title.textContent = "Traditional and Simplified difference";
      if (subtitle) {
        subtitle.textContent =
          formatNumber(different) +
          " characters from the 3,000 list whose Traditional and Simplified forms are different, sorted A–Z by Pinyin.";
      }
      var levels = one(this.root, "levels");
      if (levels) {
        levels.innerHTML = "";
        levels.classList.add("hidden");
      }
    } else {
      var level = this.levelInfo();
      if (title) title.textContent = level.label + " · " + level.description;
      if (subtitle) {
        var relatedWords = payload.characters.reduce(function (sum, item) {
          return sum + ((item.examples && item.examples.length) || 0);
        }, 0);
        subtitle.textContent =
          formatNumber(payload.characters.length) +
          " individual characters · " +
          formatNumber(relatedWords) +
          " related words, arranged by related words";
      }
      var levels = one(this.root, "levels");
      if (levels) {
        levels.innerHTML = "";
        levels.classList.add("hidden");
      }
    }
    this.renderGrid();
  };

  Controller.prototype.bind = function () {
    var self = this;
    this.root.addEventListener("click", function (event) {
      var target = event.target;
      var columnToggle = target.closest("[data-character-column-toggle]");
      if (columnToggle) {
        var columnKey = columnToggle.getAttribute("data-character-column-toggle");
        setCharacterColumn(columnKey, !characterColumns[columnKey]);
        return;
      }
      var scriptToggle = target.closest("[data-character-script-toggle]");
      if (scriptToggle) {
        var scriptKey = scriptToggle.getAttribute("data-character-script-toggle");
        scriptVisibility = readScriptVisibility();
        if (scriptKey in scriptVisibility) {
          scriptVisibility[scriptKey] = !scriptVisibility[scriptKey];
          saveScriptVisibility();
          controllers.forEach(function (controller) { controller.renderGrid(); });
        }
        return;
      }
      var rowShow = target.closest("[data-character-row-show]");
      if (rowShow) {
        showCharacterColumn(
          rowShow.getAttribute("data-character-id"),
          rowShow.getAttribute("data-character-row-show")
        );
        return;
      }
      var level = target.closest("[data-character-level]");
      if (level && level !== self.root && !self.diff) {
        self.level = level.getAttribute("data-character-level");
        self.page = 1;
        self.openId = null;
        var search = one(self.root, "search");
        if (search) search.value = "";
        self.render();
        var grid = one(self.root, "grid");
        if (grid && grid.scrollIntoView) grid.scrollIntoView({ block: "start" });
        return;
      }
      var related = target.closest("[data-character-related]");
      if (related) {
        var relatedId = related.getAttribute("data-character-related");
        self.openId = self.openId === relatedId ? null : relatedId;
        self.renderGrid();
        var again = self.root.querySelector('[data-character-related="' + relatedId + '"]');
        if (again && again.focus) again.focus();
        return;
      }
      var speech = target.closest("[data-character-speak]");
      if (speech) {
        event.preventDefault();
        event.stopPropagation();
        speak(speech.getAttribute("data-character-speak"));
        return;
      }
      var detailButton = target.closest("[data-character-details]");
      if (detailButton) {
        self.openDetails(byId[detailButton.getAttribute("data-character-details")]);
        return;
      }
      if (target.closest("[data-character-close]")) {
        self.closeDetails();
        return;
      }
      var overlay = one(self.root, "details");
      if (target === overlay) {
        self.closeDetails();
        return;
      }
      var page = target.closest("[data-character-page]");
      if (page && !page.disabled) {
        var pages = Math.max(1, Math.ceil(self.filtered().length / PAGE_SIZE));
        var action = page.getAttribute("data-character-page");
        if (action === "first") self.page = 1;
        if (action === "prev") self.page = Math.max(1, self.page - 1);
        if (action === "next") self.page = Math.min(pages, self.page + 1);
        if (action === "last") self.page = pages;
        self.openId = null;
        self.renderGrid();
        window.scrollTo(0, 0);
      }
    });
    var search = one(this.root, "search");
    if (search) {
      search.addEventListener("input", function () {
        self.page = 1;
        self.openId = null;
        self.renderGrid();
      });
    }
    this.root.addEventListener("change", function (event) {
      var sortSelect = event.target.closest("[data-character-sort]");
      if (!sortSelect) return;
      self.sort = sortSelect.value;
      self.page = 1;
      self.openId = null;
      self.renderGrid();
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && self.selected) self.closeDetails();
    });
  };

  function init() {
    document.querySelectorAll("[data-character-browser], [data-character-diff]").forEach(function (root) {
      controllers.push(new Controller(root));
    });
  }

  window.CharactersUI = {
    count: payload.characters.length,
    comparePinyin: comparePinyin,
    speak: speak,
    mount: function (root) {
      var controller = new Controller(root);
      controllers.push(controller);
      return controller;
    },
    setColumn: setCharacterColumn,
    refresh: function () {
      controllers.forEach(function (controller) {
        controller.render();
      });
    },
  };

  applyScriptVisibility();
  if (window.speechSynthesis && typeof window.speechSynthesis.getVoices === "function") {
    window.speechSynthesis.getVoices();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
