(function () {
  "use strict";

  var payload = window.__OPPOSITES__;
  if (!payload || !Array.isArray(payload.groups)) return;

  var PAGE_SIZE = 20;
  var VIEW_KEY = "chinese-opposites-view-v1";
  var COLUMN_LABELS = { word: "Word", pinyin: "Pinyin", meaning: "Meaning" };
  var LEVEL_META = [
    { id: "1", label: "入門級 · Level 1" },
    { id: "2", label: "基礎級 · Level 2" },
    { id: "3", label: "進階級 · Level 3" },
    { id: "4", label: "高階級 · Level 4" },
    { id: "5", label: "流利級 · Level 5" },
  ];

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

  function speak(text) {
    if (window.ChineseSpeak) window.ChineseSpeak.speak(text, "zh-TW", 0.82);
  }

  function wordText(word) {
    return [word.traditional, word.simplified, word.pinyin, word.english, word.hindi].join(" ");
  }

  function readView() {
    var view = {
      columns: { word: true, pinyin: true, meaning: true },
      script: "traditional",
      sort: "group",
    };
    try {
      var saved = JSON.parse(localStorage.getItem(VIEW_KEY) || "null");
      if (!saved) return view;
      Object.keys(view.columns).forEach(function (key) {
        if (saved.columns && saved.columns[key] === false) view.columns[key] = false;
      });
      if (saved.script === "simplified" || saved.script === "traditional") view.script = saved.script;
      else if (saved.scripts && saved.scripts.traditional === false) view.script = "simplified";
      if (saved.sort) view.sort = saved.sort;
    } catch (e) {}
    return view;
  }

  function hanCell(word) {
    var simplified = word.simplified || word.traditional;
    return (
      '<div class="character-list__scripts">' +
      '<button type="button" class="character-list__han character-list__han--traditional" data-opposite-speak="' +
      escapeHtml(word.traditional) + '" aria-label="Listen to ' + escapeHtml(word.traditional + ", " + word.english) + '">' +
      escapeHtml(word.traditional) + "</button>" +
      '<button type="button" class="character-list__han character-list__han--simplified" data-opposite-speak="' +
      escapeHtml(simplified) + '" aria-label="Listen to ' + escapeHtml(simplified) + '">' +
      escapeHtml(simplified) + "</button>" +
      "</div>"
    );
  }

  function meaningCell(word) {
    return (
      '<div class="opposite-meaning"><div>' +
      "<strong>" + escapeHtml(word.english) + "</strong>" +
      (word.hindi ? '<small lang="hi">' + escapeHtml(word.hindi) + "</small>" : "") +
      (word.levelLabel ? '<span class="level-badge">' + escapeHtml(word.levelLabel) + "</span>" : "") +
      "</div></div>"
    );
  }

  function toggleButton(key, label, hidden) {
    return (
      '<button type="button" data-opposite-toggle="' + key + '" aria-pressed="' +
      (hidden ? "true" : "false") + '" aria-label="' + (hidden ? "Show " : "Hide ") + label + '">' +
      (hidden ? "Show " : "Hide ") + label + "</button>"
    );
  }

  function pinyinKey(word) {
    return fold(word.pinyin || "").replace(/[^a-z0-9]/g, "");
  }

  function Controller(root) {
    var view = readView();
    this.root = root;
    this.query = "";
    this.group = "all";
    this.level = "all";
    this.page = 1;
    this.columns = view.columns;
    this.script = view.script;
    this.sort = view.sort;
    this.bind();
    this.render();
  }

  Controller.prototype.save = function () {
    try {
      localStorage.setItem(VIEW_KEY, JSON.stringify({
        columns: this.columns,
        script: this.script,
        sort: this.sort,
      }));
    } catch (e) {}
  };

  Controller.prototype.rows = function () {
    var query = fold(this.query.trim());
    var groupName = this.group;
    var levelId = this.level;
    var rows = [];
    payload.groups.forEach(function (group) {
      if (groupName !== "all" && group.name !== groupName) return;
      group.pairs.forEach(function (pair) {
        if (levelId !== "all" && String(pair.level || "") !== String(levelId)) return;
        if (query && fold(group.name + " " + wordText(pair.a) + " " + wordText(pair.b)).indexOf(query) < 0) return;
        rows.push({ group: group.name, pair: pair });
      });
    });
    var sort = this.sort || "group";
    if (sort !== "group") {
      var descending = sort.indexOf("-desc") !== -1;
      var key = sort.split("-")[0];
      rows.sort(function (left, right) {
        var a;
        var b;
        if (key === "level") {
          a = Number(left.pair.level || 9);
          b = Number(right.pair.level || 9);
          var diff = a - b;
          if (!diff) diff = String(left.pair.a.traditional).localeCompare(String(right.pair.a.traditional), "zh");
          return descending ? -diff : diff;
        }
        if (key === "meaning") {
          a = fold(left.pair.a.english);
          b = fold(right.pair.a.english);
        } else if (key === "pinyin") {
          a = pinyinKey(left.pair.a);
          b = pinyinKey(right.pair.a);
        } else {
          a = left.pair.a.traditional;
          b = right.pair.a.traditional;
        }
        var result = String(a).localeCompare(String(b), key === "word" ? "zh" : "en");
        if (!result) {
          result = String(left.pair.b.traditional).localeCompare(String(right.pair.b.traditional), "zh");
        }
        return descending ? -result : result;
      });
    }
    return rows;
  };

  Controller.prototype.controls = function () {
    var self = this;
    var buttons = Object.keys(COLUMN_LABELS).map(function (key) {
      return toggleButton(key, COLUMN_LABELS[key], !self.columns[key]);
    }).join("");
    var simplified = self.script === "simplified";
    var scriptSwitch =
      '<div class="opposite-script" role="group" aria-label="Chinese script">' +
      '<button type="button" data-opposite-script="traditional" aria-pressed="' + (simplified ? "false" : "true") + '">繁體 Traditional</button>' +
      '<button type="button" data-opposite-script="simplified" aria-pressed="' + (simplified ? "true" : "false") + '">简体 Simplified</button>' +
      "</div>";
    var options = [
      ["group", "Group order"],
      ["level-asc", "TOCFL Level 1 → 5"],
      ["level-desc", "TOCFL Level 5 → 1"],
      ["word-asc", "Word A–Z"],
      ["word-desc", "Word Z–A"],
      ["pinyin-asc", "Pinyin A–Z"],
      ["pinyin-desc", "Pinyin Z–A"],
      ["meaning-asc", "Meaning A–Z"],
      ["meaning-desc", "Meaning Z–A"],
    ];
    return (
      '<div class="vocab-list-column-controls" aria-label="Choose visible opposite columns">' +
      scriptSwitch +
      '<span class="vocab-list-column-controls__label">Columns</span>' +
      buttons +
      '<label class="char-sort">Sort <select data-opposite-sort aria-label="Sort opposite pairs">' +
      options.map(function (option) {
        return '<option value="' + option[0] + '"' + (self.sort === option[0] ? " selected" : "") + ">" + option[1] + "</option>";
      }).join("") +
      "</select></label></div>"
    );
  };

  Controller.prototype.tableClass = function () {
    var names = ["character-list", "opposite-table"];
    if (!this.columns.word) names.push("is-col-word-hidden");
    if (!this.columns.pinyin) names.push("is-col-pinyin-hidden");
    if (!this.columns.meaning) names.push("is-col-meaning-hidden");
    names.push(this.script === "simplified" ? "is-script-traditional-hidden" : "is-script-simplified-hidden");
    return names.join(" ");
  };

  Controller.prototype.render = function () {
    var self = this;
    var filters = this.root.querySelector("[data-opposite-groups]");
    var levelFilters = this.root.querySelector("[data-opposite-levels]");
    if (!levelFilters && filters && filters.parentNode) {
      levelFilters = document.createElement("nav");
      levelFilters.className = "character-levels";
      levelFilters.setAttribute("data-opposite-levels", "");
      levelFilters.setAttribute("aria-label", "TOCFL levels");
      filters.parentNode.insertBefore(levelFilters, filters);
    }
    if (levelFilters) {
      var countsByLevel = {};
      var totalPairs = 0;
      payload.groups.forEach(function (group) {
        if (self.group !== "all" && group.name !== self.group) return;
        group.pairs.forEach(function (pair) {
          totalPairs += 1;
          var key = String(pair.level || "");
          countsByLevel[key] = (countsByLevel[key] || 0) + 1;
        });
      });
      var lvlButtons = [{ id: "all", label: "All TOCFL levels", detail: totalPairs + " pairs" }].concat(
        LEVEL_META.map(function (meta) {
          return {
            id: meta.id,
            label: meta.label,
            detail: (countsByLevel[meta.id] || 0) + " pairs",
          };
        })
      );
      levelFilters.innerHTML = lvlButtons.map(function (button) {
        var on = String(button.id) === String(self.level);
        return (
          '<button type="button" class="character-level' + (on ? " is-active" : "") +
          '" data-opposite-level="' + escapeHtml(button.id) + '" aria-pressed="' + (on ? "true" : "false") + '">' +
          "<strong>" + escapeHtml(button.label) + "</strong><span>" + escapeHtml(button.detail) + "</span></button>"
        );
      }).join("");
    }
    if (filters) {
      var buttons = [{ id: "all", label: "All pairs", detail: "Every opposite" }].concat(
        payload.groups.map(function (group) {
          return {
            id: group.name,
            label: group.name,
            detail: group.pairs.length + " pairs",
          };
        })
      );
      filters.innerHTML = buttons.map(function (button) {
        var on = button.id === self.group;
        return (
          '<button type="button" class="character-level' + (on ? " is-active" : "") +
          '" data-opposite-group="' + escapeHtml(button.id) + '" aria-pressed="' + (on ? "true" : "false") + '">' +
          "<strong>" + escapeHtml(button.label) + "</strong><span>" + escapeHtml(button.detail) + "</span></button>"
        );
      }).join("");
    }

    var rows = this.rows();
    var pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
    this.page = Math.min(Math.max(1, this.page), pages);
    var start = (this.page - 1) * PAGE_SIZE;
    var visible = rows.slice(start, start + PAGE_SIZE);
    var count = this.root.querySelector("[data-opposite-count]");
    if (count) {
      count.textContent = rows.length + " opposite pairs · " + pages + " pages of " + PAGE_SIZE;
    }
    var list = this.root.querySelector("[data-opposite-list]");
    if (list) {
      list.innerHTML = visible.length
        ? this.controls() +
          '<div class="character-list-wrap"><table class="' + this.tableClass() + '"><thead><tr>' +
          '<th scope="col">#</th>' +
          '<th scope="col" data-opposite-col="word">Word</th>' +
          '<th scope="col" data-opposite-col="pinyin">Pinyin</th>' +
          '<th scope="col" data-opposite-col="meaning">Meaning</th>' +
          '<th scope="col"></th>' +
          '<th scope="col" data-opposite-col="word">Opposite</th>' +
          '<th scope="col" data-opposite-col="pinyin">Pinyin</th>' +
          '<th scope="col" data-opposite-col="meaning">Meaning</th>' +
          "</tr></thead><tbody>" +
          visible.map(function (row, index) {
            var pair = row.pair;
            return (
              "<tr><td class=\"character-list__rank\">" + (start + index + 1) + "</td>" +
              '<td data-opposite-col="word">' + hanCell(pair.a) + "</td>" +
              '<td class="character-list__pinyin" data-opposite-col="pinyin">' + escapeHtml(pair.a.pinyin) + "</td>" +
              '<td class="character-list__meaning" data-opposite-col="meaning">' + meaningCell(pair.a) + "</td>" +
              '<td><button type="button" class="opposite-vs" data-opposite-speak="' +
              escapeHtml(pair.a.traditional + "，" + pair.b.traditional) +
              '" aria-label="Listen to ' + escapeHtml(pair.a.traditional + " and " + pair.b.traditional) + '">⇄</button></td>' +
              '<td data-opposite-col="word">' + hanCell(pair.b) + "</td>" +
              '<td class="character-list__pinyin" data-opposite-col="pinyin">' + escapeHtml(pair.b.pinyin) + "</td>" +
              '<td class="character-list__meaning" data-opposite-col="meaning">' + meaningCell(pair.b) + "</td></tr>"
            );
          }).join("") +
          "</tbody></table></div>"
        : '<div class="empty-state character-empty"><strong>No matching opposites</strong><p>Try another character, pinyin or meaning.</p></div>';
    }
    var pagerHtml =
      '<button type="button" class="btn-page" data-opposite-page="first"' + (this.page === 1 ? " disabled" : "") + ">First</button>" +
      '<button type="button" class="btn-page" data-opposite-page="prev"' + (this.page === 1 ? " disabled" : "") + ">Prev</button>" +
      '<span class="words-page-info">Page ' + this.page + " of " + pages + " · " + PAGE_SIZE + " per page</span>" +
      '<button type="button" class="btn-page" data-opposite-page="next"' + (this.page === pages ? " disabled" : "") + ">Next</button>" +
      '<button type="button" class="btn-page" data-opposite-page="last"' + (this.page === pages ? " disabled" : "") + ">Last</button>";
    this.root.querySelectorAll("[data-opposite-pager]").forEach(function (pager) {
      pager.classList.toggle("hidden", rows.length <= PAGE_SIZE);
      pager.innerHTML = pagerHtml;
    });
  };

  Controller.prototype.bind = function () {
    var self = this;
    this.root.addEventListener("click", function (event) {
      var script = event.target.closest("[data-opposite-script]");
      if (script) {
        self.script = script.getAttribute("data-opposite-script") === "simplified" ? "simplified" : "traditional";
        self.save();
        self.render();
        return;
      }
      var toggle = event.target.closest("[data-opposite-toggle]");
      if (toggle) {
        var key = toggle.getAttribute("data-opposite-toggle");
        if (Object.prototype.hasOwnProperty.call(self.columns, key)) self.columns[key] = !self.columns[key];
        self.save();
        self.render();
        return;
      }
      var levelBtn = event.target.closest("[data-opposite-level]");
      if (levelBtn) {
        self.level = levelBtn.getAttribute("data-opposite-level") || "all";
        self.page = 1;
        self.render();
        return;
      }
      var group = event.target.closest("[data-opposite-group]");
      if (group) {
        self.group = group.getAttribute("data-opposite-group") || "all";
        self.page = 1;
        self.render();
        return;
      }
      var page = event.target.closest("[data-opposite-page]");
      if (page && !page.disabled) {
        var pages = Math.max(1, Math.ceil(self.rows().length / PAGE_SIZE));
        var action = page.getAttribute("data-opposite-page");
        if (action === "first") self.page = 1;
        if (action === "prev") self.page = Math.max(1, self.page - 1);
        if (action === "next") self.page = Math.min(pages, self.page + 1);
        if (action === "last") self.page = pages;
        self.render();
        return;
      }
      var voice = event.target.closest("[data-opposite-speak]");
      if (voice) speak(voice.getAttribute("data-opposite-speak"));
    });
    this.root.addEventListener("change", function (event) {
      var sort = event.target.closest("[data-opposite-sort]");
      if (!sort) return;
      self.sort = sort.value;
      self.page = 1;
      self.save();
      self.render();
    });
    var search = this.root.querySelector("[data-opposite-search]");
    if (search) {
      search.addEventListener("input", function () {
        self.query = search.value;
        self.page = 1;
        self.render();
      });
    }
  };

  function init() {
    document.querySelectorAll("[data-opposites]").forEach(function (root) {
      new Controller(root);
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
