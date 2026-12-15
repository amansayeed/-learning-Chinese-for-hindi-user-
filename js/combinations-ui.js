(function () {
  "use strict";

  var payload = window.__CHARACTERS__;
  if (!payload || !Array.isArray(payload.characters)) return;

  var WHEEL_SIZE = 12;
  var PICKER_SIZE = 60;
  var STATE_KEY = "chinese-combination-state-v1";
  var DEFAULT_CHARACTER = "老";
  var HAN_ONLY = /^[\u3400-\u9fff\u3007\uf900-\ufaff]+$/;
  var CENTER = 500;
  var R_CORE = 126;
  var R_INNER = 292;
  var R_OUTER = 492;
  var CHARACTER_BANDS = [
    { id: "all", label: "All characters", from: 0, to: 3000 },
    { id: "1", label: "Basic Reading", from: 0, to: 1000 },
    { id: "2", label: "Everyday Reading", from: 1000, to: 2000 },
    { id: "3", label: "Strong Reading", from: 2000, to: 3000 },
  ];

  var controllers = [];
  var showPictures = true;
  var byTraditional = {};
  var bySimplified = {};
  var byId = {};
  var comboCache = {};
  var charactersWithCombos = null;

  payload.characters.forEach(function (item) {
    byId[item.id] = item;
    byTraditional[item.traditional] = item;
    if (item.simplified && !bySimplified[item.simplified]) bySimplified[item.simplified] = item;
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

  function formatNumber(value) {
    return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  function trim(value) {
    return String(value == null ? "" : value).replace(/^\s+|\s+$/g, "");
  }

  function splitChars(value) {
    return String(value || "").match(/[\uD800-\uDBFF][\uDC00-\uDFFF]|[\s\S]/g) || [];
  }

  function firstVariant(value) {
    return trim(String(value || "").split("/")[0]);
  }

  function lookup(character) {
    return byTraditional[character] || bySimplified[character] || null;
  }

  function charPinyin(item) {
    return trim(String((item && item.pinyin) || "").split("/")[0]);
  }

  /* Dictionary glosses mix in measure-word notes such as "CL:個|个[ge4]" and
     bare classifier characters; none of that helps a learner see the meaning. */
  function meaningParts(text) {
    return String(text || "")
      .split(/[;；]/)
      .map(trim)
      .filter(function (part) {
        return part && /[A-Za-z]/.test(part) && !/^CL:/.test(part) && !/[|\[\]]/.test(part);
      });
  }

  function cleanMeaning(text) {
    var parts = meaningParts(text);
    return parts.length ? parts.join("; ") : trim(text);
  }

  function shortMeaning(text, limit) {
    limit = limit || 20;
    var parts = meaningParts(text);
    if (!parts.length) return "";
    var fitting = parts.filter(function (part) { return part.length <= limit; });
    if (fitting.length) return fitting.slice(0, 2).join(", ");
    var plain = trim(parts[0].replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ")) || parts[0];
    return plain.length > limit ? plain.slice(0, limit - 1) + "…" : plain;
  }

  function wrapLines(text, maxChars, maxLines) {
    var words = String(text || "").split(/\s+/).filter(Boolean);
    var lines = [];
    var line = "";
    words.forEach(function (word) {
      if (word.length > maxChars) word = word.slice(0, maxChars - 1) + "…";
      if (!line) line = word;
      else if ((line + " " + word).length <= maxChars) line += " " + word;
      else {
        lines.push(line);
        line = word;
      }
    });
    if (line) lines.push(line);
    if (lines.length > maxLines) {
      lines = lines.slice(0, maxLines);
      var last = lines[maxLines - 1];
      if (last.length > maxChars - 1) last = last.slice(0, maxChars - 1);
      lines[maxLines - 1] = last.replace(/[,;\s]+$/, "") + "…";
    }
    return lines;
  }

  function databasePinyin(characters) {
    var parts = [];
    for (var index = 0; index < characters.length; index += 1) {
      var entry = lookup(characters[index]);
      if (!entry) return "";
      parts.push(charPinyin(entry));
    }
    return parts.join(" ");
  }

  /* One record per word that really contains the chosen character. Dictionary
     rows carry slash variants, punctuation and look-alike headwords, so only
     plain Chinese words are kept. A relaxed pass also accepts words whose
     Traditional spelling uses a variant of the character (台 in 舞臺), and a
     last pass keeps whole phrases for interjections such as 噢. Each pass only
     runs when the stricter one found nothing. */
  function collectCombos(item, level) {
    var relaxed = level >= 1;
    var phrases = level >= 2;
    var seen = {};
    var list = [];
    (item.examples || []).forEach(function (example, order) {
      var traditional = firstVariant(example.traditional);
      if ((!phrases && !HAN_ONLY.test(traditional)) || seen[traditional]) return;
      var tradChars = splitChars(traditional);
      if (tradChars.length < 2) return;
      var simpChars = splitChars(firstVariant(example.simplified || example.traditional));
      var aligned = simpChars.length === tradChars.length;
      if (!aligned) simpChars = tradChars.slice();
      var centers = [];
      tradChars.forEach(function (character, index) {
        var exact = character === item.traditional;
        var variant = relaxed && aligned && simpChars[index] === (item.simplified || item.traditional);
        if (exact || variant) centers.push(index);
      });
      if (!centers.length) return;
      seen[traditional] = true;

      var others = [];
      tradChars.forEach(function (character, index) {
        if (centers.indexOf(index) < 0 && HAN_ONLY.test(character)) others.push(index);
      });
      if (!others.length) others = [centers[0]];
      var partnerTrad = others.map(function (index) { return tradChars[index]; });
      var partnerSimp = others.map(function (index) { return simpChars[index]; });

      var pinyin = firstVariant(example.pinyin);
      var syllables = pinyin.split(/\s+/).filter(Boolean);
      var partnerPinyin = syllables.length === tradChars.length
        ? others.map(function (index) { return syllables[index]; }).join(" ")
        : databasePinyin(partnerTrad);
      var partnerEntry = partnerTrad.length === 1 ? lookup(partnerTrad[0]) : null;

      list.push({
        order: order,
        traditional: traditional,
        simplified: simpChars.join(""),
        tradChars: tradChars,
        simpChars: simpChars,
        centers: centers,
        pinyin: pinyin,
        english: cleanMeaning(example.english),
        hindi: example.hindi || "",
        hsk: example.hsk || 0,
        partnerTrad: partnerTrad,
        partnerSimp: partnerSimp,
        partnerPinyin: partnerPinyin,
        partnerMeaning: partnerEntry ? shortMeaning(partnerEntry.english, 16) : "",
      });
    });
    return list;
  }

  function buildCombos(item) {
    var list = [];
    for (var level = 0; level <= 2 && !list.length; level += 1) list = collectCombos(item, level);
    list.sort(function (a, b) {
      var aPair = a.tradChars.length === 2 ? 0 : 1;
      var bPair = b.tradChars.length === 2 ? 0 : 1;
      return aPair - bPair || a.order - b.order;
    });
    list.forEach(function (combo, index) { combo.index = index; });
    return list;
  }

  function combosFor(item) {
    if (!item) return [];
    if (!comboCache[item.id]) comboCache[item.id] = buildCombos(item);
    return comboCache[item.id];
  }

  function countCharactersWithCombos() {
    if (charactersWithCombos === null) {
      charactersWithCombos = payload.characters.filter(function (item) { return combosFor(item).length > 0; }).length;
    }
    return charactersWithCombos;
  }

  function resolveItem(value) {
    if (!value) return null;
    if (typeof value === "object") return value;
    return byId[value] || byTraditional[value] || bySimplified[value] || null;
  }

  function scriptChars(combo, script) {
    return script === "simplified" ? combo.simpChars : combo.tradChars;
  }

  function scriptWord(combo, script) {
    return script === "simplified" ? combo.simplified : combo.traditional;
  }

  function scriptPartner(combo, script) {
    return (script === "simplified" ? combo.partnerSimp : combo.partnerTrad).join("");
  }

  function scriptCharacter(item, script) {
    return script === "simplified" ? item.simplified || item.traditional : item.traditional;
  }

  /* Word with the chosen character picked out, as SVG tspans or HTML spans. */
  function highlightWord(combo, script, tag) {
    var characters = scriptChars(combo, script);
    return characters.map(function (character, index) {
      var picked = combo.centers.indexOf(index) >= 0;
      return picked
        ? "<" + tag + ' class="combo-hl">' + escapeHtml(character) + "</" + tag + ">"
        : escapeHtml(character);
    }).join("");
  }

  function polar(radius, degrees) {
    var angle = ((degrees - 90) * Math.PI) / 180;
    return [CENTER + radius * Math.cos(angle), CENTER + radius * Math.sin(angle)];
  }

  function round(value) {
    return Math.round(value * 10) / 10;
  }

  function point(pair) {
    return round(pair[0]) + " " + round(pair[1]);
  }

  function circlePath(radius) {
    return (
      "M" + (CENTER - radius) + " " + CENTER +
      "a" + radius + " " + radius + " 0 1 0 " + radius * 2 + " 0" +
      "a" + radius + " " + radius + " 0 1 0 " + -radius * 2 + " 0Z"
    );
  }

  function ringPath(inner, outer) {
    return circlePath(outer) + circlePath(inner);
  }

  function sectorPath(inner, outer, from, to) {
    if (to - from >= 359.99) return ringPath(inner, outer);
    var large = to - from > 180 ? 1 : 0;
    return (
      "M" + point(polar(outer, from)) +
      "A" + outer + " " + outer + " 0 " + large + " 1 " + point(polar(outer, to)) +
      "L" + point(polar(inner, to)) +
      "A" + inner + " " + inner + " 0 " + large + " 0 " + point(polar(inner, from)) + "Z"
    );
  }

  function svgText(className, x, y, size, content) {
    return (
      '<text class="' + className + '" x="' + round(x) + '" y="' + round(y) +
      '" font-size="' + size + '" text-anchor="middle">' + content + "</text>"
    );
  }

  function meaningLines(className, x, y, size, lines, gap) {
    return lines.map(function (line, index) {
      return svgText(className, x, y + index * gap, size, escapeHtml(line));
    }).join("");
  }

  function pictures() {
    return window.ComboPictures || null;
  }

  function pictureOf(english, hanzi, preferCharacter) {
    var lib = pictures();
    if (!lib) return "";
    var name = lib.match(english, hanzi, !!preferCharacter);
    if (name && name !== "card" && name !== "idea") return name;
    var chars = splitChars(hanzi);
    var i, entry, next;
    for (i = 0; i < chars.length; i++) {
      entry = lookup(chars[i]);
      if (!entry) continue;
      next = lib.match(entry.english || "", entry.traditional, false);
      if (next && next !== "card" && next !== "idea") return next;
    }
    return name || "card";
  }

  function pictureAt(name, x, y, size) {
    if (!showPictures) return "";
    var lib = pictures();
    return lib && name ? lib.group(name, x, y, size) : "";
  }

  function pictureHtml(name, size, className) {
    if (!showPictures) return "";
    var lib = pictures();
    return lib && name ? lib.html(name, size, className) : "";
  }

  function formulaSvg(combo, script) {
    return scriptChars(combo, script).map(function (character, index) {
      var piece = combo.centers.indexOf(index) >= 0
        ? '<tspan class="combo-hl">' + escapeHtml(character) + "</tspan>"
        : escapeHtml(character);
      return index ? '<tspan class="combo-wheel__plus"> + </tspan>' + piece : piece;
    }).join("");
  }

  function coreMarkup(item, script) {
    var roomy = !showPictures;
    var meaning = wrapLines(shortMeaning(item.english, roomy ? 22 : 18), roomy ? 18 : 16, 1);
    var name = pictureOf(item.english, scriptCharacter(item, script), true);
    var nudge = roomy ? 0 : 14;
    var hanSize = roomy ? 104 : 84;
    var pinSize = roomy ? 32 : 26;
    var meanSize = roomy ? 22 : 18;
    return (
      '<g class="combo-core" data-combo-center="' + escapeHtml(item.id) + '" role="button" tabindex="0" aria-label="Listen to ' +
      escapeHtml(item.traditional) + '">' +
      '<circle class="combo-wheel__core" cx="' + CENTER + '" cy="' + CENTER + '" r="' + R_CORE + '"/>' +
      pictureAt(name, CENTER + 58, CENTER - 52, 50) +
      svgText("combo-wheel__core-han", CENTER - nudge, CENTER + (roomy ? 8 : 12), hanSize, escapeHtml(scriptCharacter(item, script))) +
      svgText("combo-wheel__core-pinyin", CENTER - (roomy ? 0 : 10), CENTER + (roomy ? 58 : 48), pinSize, escapeHtml(charPinyin(item))) +
      meaningLines("combo-wheel__core-meaning", CENTER - (roomy ? 0 : 10), CENTER + (roomy ? 92 : 74), meanSize, meaning, roomy ? 24 : 20) +
      "</g>"
    );
  }

  function sectorMarkup(combo, from, to, script, active) {
    var roomy = !showPictures;
    var middle = (from + to) / 2;
    var wordAt = polar(roomy ? 400 : 340, middle);
    var wordPicAt = polar(462, middle + 10);
    var partnerAt = polar(roomy ? 240 : 228, middle);
    var partnerPicAt = polar(166, middle - 8);
    var wordSize = roomy
      ? Math.max(32, Math.min(60, Math.floor(168 / Math.max(combo.tradChars.length, 1))))
      : Math.max(24, Math.min(44, Math.floor(128 / Math.max(combo.tradChars.length, 1))));
    var pinyinSize = combo.pinyin.length <= 8 ? (roomy ? 26 : 22) : combo.pinyin.length <= 12 ? (roomy ? 22 : 18) : (roomy ? 18 : 15);
    var meaningSize = roomy ? 20 : 16;
    var meaningGap = roomy ? 24 : 18;
    var formulaSize = roomy ? 18 : 15;
    var meaning = wrapLines(shortMeaning(combo.english, roomy ? 18 : 14), roomy ? 16 : 12, 1);
    var wordGap = roomy ? 32 : 22;
    var blockHeight = wordSize + wordGap + pinyinSize + meaning.length * meaningGap + formulaSize;
    var top = wordAt[1] - blockHeight / 2;

    var partner = scriptPartner(combo, script);
    var partnerCount = Math.max(1, splitChars(partner).length);
    var partnerSize = roomy
      ? Math.max(28, Math.min(50, Math.floor(100 / partnerCount)))
      : Math.max(24, Math.min(38, Math.floor(76 / partnerCount)));
    var partnerLines = combo.partnerMeaning ? wrapLines(combo.partnerMeaning, roomy ? 12 : 10, 1) : [];
    var partnerPinyinSize = partner.length > 2 ? (roomy ? 18 : 15) : (roomy ? 22 : 18);
    var partnerMeaningSize = roomy ? 17 : 15;
    var partnerMeaningGap = roomy ? 20 : 16;
    var partnerGap = roomy ? 24 : 18;
    var partnerHeight = partnerSize + partnerGap + partnerPinyinSize + partnerLines.length * partnerMeaningGap;
    var partnerTop = partnerAt[1] - partnerHeight / 2;
    var partnerHan = combo.partnerTrad.join("");
    var wordName = pictureOf(combo.english, partnerHan, false);
    var partnerName = pictureOf(combo.partnerMeaning, partnerHan, true);
    var meaningTop = top + wordSize + wordGap + 8;

    var label = scriptWord(combo, script) + ", " + combo.pinyin + ", " + shortMeaning(combo.english, 40);
    return (
      '<g class="combo-sector' + (active ? " is-active" : "") + '" data-combo-word="' + combo.index +
      '" role="button" tabindex="0" aria-label="' + escapeHtml(label) + '">' +
      '<path class="combo-sector__hit" d="' + sectorPath(R_CORE, R_OUTER, from, to) + '"/>' +
      pictureAt(partnerName, partnerPicAt[0], partnerPicAt[1], 46) +
      pictureAt(wordName, wordPicAt[0], wordPicAt[1], 54) +
      svgText("combo-wheel__partner", partnerAt[0], partnerTop + partnerSize * 0.82, partnerSize, escapeHtml(partner)) +
      svgText("combo-wheel__partner-pinyin", partnerAt[0], partnerTop + partnerSize + partnerGap, partnerPinyinSize, escapeHtml(combo.partnerPinyin)) +
      meaningLines("combo-wheel__partner-meaning", partnerAt[0], partnerTop + partnerSize + partnerGap + partnerPinyinSize + 4, partnerMeaningSize, partnerLines, partnerMeaningGap) +
      svgText("combo-wheel__word", wordAt[0], top + wordSize * 0.82, wordSize, highlightWord(combo, script, "tspan")) +
      svgText("combo-wheel__pinyin", wordAt[0], top + wordSize + wordGap, pinyinSize, escapeHtml(combo.pinyin)) +
      meaningLines("combo-wheel__meaning", wordAt[0], meaningTop + pinyinSize, meaningSize, meaning, meaningGap) +
      svgText("combo-wheel__formula", wordAt[0], meaningTop + pinyinSize + meaning.length * meaningGap, formulaSize, formulaSvg(combo, script)) +
      "</g>"
    );
  }

  function wheelMarkup(item, combos, page, script, activeIndex) {
    var start = page * WHEEL_SIZE;
    var visible = combos.slice(start, start + WHEEL_SIZE);
    var count = visible.length;
    var step = 360 / Math.max(count, 1);
    var offset = count === 1 ? -180 : 0;
    var parts = [
      '<svg class="combo-wheel" viewBox="0 0 1000 1000" role="group" aria-label="Words made with ' +
        escapeHtml(item.traditional) + '">',
      '<circle class="combo-wheel__rim" cx="' + CENTER + '" cy="' + CENTER + '" r="' + (R_OUTER + 8) + '"/>',
      '<path class="combo-wheel__ring combo-wheel__ring--outer" fill-rule="evenodd" d="' + ringPath(R_INNER, R_OUTER) + '"/>',
      '<path class="combo-wheel__ring combo-wheel__ring--inner" fill-rule="evenodd" d="' + ringPath(R_CORE, R_INNER) + '"/>',
    ];
    if (count > 1) {
      visible.forEach(function (_combo, index) {
        var angle = offset + index * step;
        parts.push(
          '<line class="combo-wheel__divider" x1="' + round(polar(R_CORE, angle)[0]) + '" y1="' + round(polar(R_CORE, angle)[1]) +
          '" x2="' + round(polar(R_OUTER, angle)[0]) + '" y2="' + round(polar(R_OUTER, angle)[1]) + '"/>'
        );
      });
    }
    visible.forEach(function (combo, index) {
      var from = offset + index * step;
      parts.push(sectorMarkup(combo, from, from + step, script, combo.index === activeIndex));
    });
    parts.push(coreMarkup(item, script));
    parts.push("</svg>");
    return parts.join("");
  }

  function formulaMarkup(item, combo, script) {
    var characters = scriptChars(combo, script);
    var pieces = characters.map(function (character, index) {
      var entry = combo.centers.indexOf(index) >= 0 ? item : lookup(characters[index]) || lookup(combo.tradChars[index]);
      var gloss = entry ? shortMeaning(entry.english, 18) : "";
      return (
        '<span class="combo-formula__part' + (combo.centers.indexOf(index) >= 0 ? " is-center" : "") + '"><b>' +
        escapeHtml(character) + "</b>" + (gloss ? " <small>(" + escapeHtml(gloss) + ")</small>" : "") + "</span>"
      );
    });
    return (
      pieces.join('<span class="combo-formula__op"> + </span>') +
      '<span class="combo-formula__op"> = </span><b class="combo-formula__result">' +
      escapeHtml(scriptWord(combo, script)) + "</b> <small>" + escapeHtml(shortMeaning(combo.english, 40)) + "</small>"
    );
  }

  function speak(text) {
    if (window.ChineseSpeak) window.ChineseSpeak.speak(text, "zh-TW", 0.78);
  }

  function readState() {
    try {
      var saved = JSON.parse(localStorage.getItem(STATE_KEY) || "null");
      if (saved && typeof saved === "object") return saved;
    } catch (e) {}
    return {};
  }

  function saveState(state) {
    try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch (e) {}
  }

  function one(root, role) {
    return root.querySelector('[data-combo-role="' + role + '"]');
  }

  function Controller(root) {
    var saved = readState();
    this.root = root;
    this.script = saved.script === "simplified" ? "simplified" : "traditional";
    this.showPictures = true;
    showPictures = true;
    this.band = CHARACTER_BANDS.some(function (band) { return band.id === saved.band; }) ? saved.band : "all";
    this.query = "";
    this.pickerPage = 1;
    this.pickerSpan = 1;
    this.wheelPage = 0;
    this.active = 0;
    this.item = resolveItem(saved.id) || byTraditional[DEFAULT_CHARACTER] || payload.characters[0];
    this.bind();
    this.syncPickerPage();
    this.render();
  }

  Controller.prototype.bandInfo = function () {
    var selected = this.band;
    return CHARACTER_BANDS.filter(function (band) { return band.id === selected; })[0] || CHARACTER_BANDS[0];
  };

  /* Picker order is the number on each chip: the characters that make the most
     words first. Equal counts fall back to usage, MOE frequency rank 1 (的) first. */
  Controller.prototype.pool = function () {
    var band = this.bandInfo();
    var query = fold(trim(this.query));
    var queryChars = splitChars(trim(this.query));
    return payload.characters.slice(band.from, band.to).filter(function (item) {
      if (!query) return true;
      if (queryChars.indexOf(item.traditional) >= 0 || queryChars.indexOf(item.simplified) >= 0) return true;
      return fold([item.traditional, item.simplified, item.pinyin, item.english, item.hindi].join(" ")).indexOf(query) >= 0;
    }).sort(function (a, b) {
      return combosFor(b).length - combosFor(a).length || a.rank - b.rank;
    });
  };

  /* "Show more" can widen the picker to several pages; a character that is
     already in view keeps that window instead of collapsing it to one page. */
  Controller.prototype.syncPickerPage = function () {
    var at = this.pool().indexOf(this.item);
    var page = at < 0 ? 1 : Math.floor(at / PICKER_SIZE) + 1;
    if (at >= 0 && page >= this.pickerPage && page < this.pickerPage + this.pickerSpan) return;
    this.pickerPage = page;
    this.pickerSpan = 1;
  };

  Controller.prototype.persist = function () {
    saveState({ id: this.item.id, script: this.script, band: this.band });
  };

  Controller.prototype.select = function (item, options) {
    if (!item) return;
    this.item = item;
    this.wheelPage = 0;
    this.active = 0;
    var follow = !options || options.syncPicker !== false;
    if (follow) this.syncPickerPage();
    this.persist();
    this.render();
    if (follow) {
      var grid = one(this.root, "picker");
      this.revealChip(grid && grid.querySelector(".combo-chip.is-active"));
    }
  };

  Controller.prototype.step = function (direction) {
    var pool = this.pool();
    if (!pool.length) return;
    var at = pool.indexOf(this.item);
    var next;
    if (at < 0) next = direction > 0 ? 0 : pool.length - 1;
    else next = (at + direction + pool.length) % pool.length;
    this.select(pool[next]);
  };

  Controller.prototype.setActive = function (index, shouldSpeak) {
    var combos = combosFor(this.item);
    if (!combos[index]) return;
    this.active = index;
    this.wheelPage = Math.floor(index / WHEEL_SIZE);
    this.renderStage();
    if (shouldSpeak) speak(combos[index].traditional);
  };

  Controller.prototype.renderPicker = function () {
    var self = this;
    var pool = this.pool();
    var pages = Math.max(1, Math.ceil(pool.length / PICKER_SIZE));
    this.pickerPage = Math.min(Math.max(1, this.pickerPage), pages);
    this.pickerSpan = Math.min(Math.max(1, this.pickerSpan), pages - this.pickerPage + 1);
    var lastPage = this.pickerPage + this.pickerSpan - 1;
    var start = (this.pickerPage - 1) * PICKER_SIZE;
    var end = Math.min(pool.length, lastPage * PICKER_SIZE);
    var visible = pool.slice(start, end);
    var pageLabel = this.pickerSpan > 1
      ? "pages " + this.pickerPage + "–" + lastPage + " of " + pages
      : "page " + this.pickerPage + " of " + pages;

    var levels = one(this.root, "levels");
    if (levels) {
      levels.innerHTML = CHARACTER_BANDS.map(function (band) {
        var on = band.id === self.band;
        return (
          '<button type="button" class="combo-band' + (on ? " is-active" : "") + '" data-combo-band="' + band.id +
          '" aria-pressed="' + (on ? "true" : "false") + '"><strong>' + escapeHtml(band.label) +
          "</strong><span>" + formatNumber(band.to - band.from) + " characters</span></button>"
        );
      }).join("");
    }

    var grid = one(this.root, "picker");
    if (grid) {
      grid.innerHTML = visible.length
        ? visible.map(function (item) {
            var on = item === self.item;
            var total = combosFor(item).length;
            return (
              '<button type="button" class="combo-chip' + (on ? " is-active" : "") + '" data-combo-pick="' +
              escapeHtml(item.id) + '" aria-pressed="' + (on ? "true" : "false") + '" aria-label="' +
              escapeHtml(item.traditional + ", " + total + " combinations") + '" title="' + total +
              (total === 1 ? " word" : " words") + '"><span class="combo-chip__han">' +
              escapeHtml(scriptCharacter(item, self.script)) + '</span><span class="combo-chip__pinyin">' +
              escapeHtml(charPinyin(item)) + '</span><span class="combo-chip__count">' + total + "</span></button>"
            );
          }).join("")
        : '<p class="combo-empty">No character matches. Try a Chinese character, pinyin or an English meaning.</p>';
    }

    var count = one(this.root, "picker-count");
    if (count) {
      count.textContent = formatNumber(pool.length) + " character" + (pool.length === 1 ? "" : "s") +
        " · most words first · " + pageLabel;
    }
    var pager = one(this.root, "picker-pagination");
    if (pager) {
      var more = Math.min(PICKER_SIZE, pool.length - end);
      pager.classList.toggle("hidden", pool.length <= PICKER_SIZE);
      pager.innerHTML =
        (more > 0
          ? '<button type="button" class="btn-page combo-picker__more" data-combo-picker-page="more">Show ' + more +
            ' more characters <span aria-hidden="true">▾</span></button>'
          : "") +
        '<button type="button" class="btn-page" data-combo-picker-page="first"' + (this.pickerPage === 1 ? " disabled" : "") + ">First</button>" +
        '<button type="button" class="btn-page" data-combo-picker-page="prev"' + (this.pickerPage === 1 ? " disabled" : "") + ">‹ Prev</button>" +
        '<button type="button" class="btn-page" data-combo-picker-page="next"' + (lastPage === pages ? " disabled" : "") + ">Next ›</button>" +
        '<button type="button" class="btn-page" data-combo-picker-page="last"' + (lastPage === pages ? " disabled" : "") + ">Last</button>";
    }
    var scripts = this.root.querySelectorAll("[data-combo-script]");
    Array.prototype.forEach.call(scripts, function (button) {
      var on = button.getAttribute("data-combo-script") === self.script;
      button.classList.toggle("is-active", on);
      button.setAttribute("aria-pressed", on ? "true" : "false");
    });
  };

  Controller.prototype.showPickerFrom = function (page) {
    this.pickerPage = page;
    this.pickerSpan = 1;
    this.renderPicker();
    var grid = one(this.root, "picker");
    if (grid) grid.scrollTop = 0;
  };

  /* Scrolls only the picker's own list box, so the page and the wheel stay put. */
  Controller.prototype.revealChip = function (chip, toTop) {
    var grid = one(this.root, "picker");
    if (!grid || !chip || !chip.getBoundingClientRect) return;
    var box = grid.getBoundingClientRect();
    var rect = chip.getBoundingClientRect();
    if (toTop || rect.top < box.top) grid.scrollTop += rect.top - box.top - 6;
    else if (rect.bottom > box.bottom) grid.scrollTop += rect.bottom - box.bottom + 6;
  };

  Controller.prototype.heroMarkup = function (combos) {
    var item = this.item;
    var pairs = combos.filter(function (combo) { return combo.tradChars.length === 2; }).length;
    return (
      '<div class="combo-hero__main"><button type="button" class="combo-hero__han" data-combo-center="' + escapeHtml(item.id) +
      '" aria-label="Listen to ' + escapeHtml(item.traditional) + '">' + escapeHtml(scriptCharacter(item, this.script)) + "</button>" +
      pictureHtml(pictureOf(item.english, item.traditional, true), 68, "combo-hero__pic") +
      '<div class="combo-hero__text"><p class="eyebrow">Most used #' + formatNumber(item.rank) + " of " +
      formatNumber(payload.characters.length) + " · " + escapeHtml(item.learningBand || "") + "</p>" +
      '<h2 id="combo-hero-title">' + escapeHtml(charPinyin(item)) + " · " + escapeHtml(shortMeaning(item.english, 30)) + "</h2>" +
      '<p class="combo-hero__hindi" lang="hi">' + escapeHtml(item.hindi) + "</p>" +
      '<p class="combo-hero__count"><strong>' + combos.length + "</strong> word" + (combos.length === 1 ? "" : "s") +
      " use this character · " + pairs + " two-character combination" + (pairs === 1 ? "" : "s") + "</p></div></div>" +
      '<div class="combo-hero__controls">' +
      '<button type="button" class="btn-page combo-hero__nav" data-combo-nav="prev" title="Previous character in the list">' +
      '<span aria-hidden="true">‹</span> Prev</button>' +
      '<button type="button" class="btn-page combo-hero__nav" data-combo-nav="random">🎲 Random</button>' +
      '<button type="button" class="btn-page combo-hero__nav" data-combo-nav="next" title="Next character in the list">' +
      'Next <span aria-hidden="true">›</span></button></div>'
    );
  };

  Controller.prototype.detailMarkup = function (combo) {
    var script = this.script;
    var other = script === "simplified" ? combo.traditional : combo.simplified;
    var otherLabel = script === "simplified" ? "Traditional" : "Simplified";
    var meta = [];
    if (other && other !== scriptWord(combo, script)) meta.push(otherLabel + " " + other);
    if (combo.hsk) meta.push("HSK " + combo.hsk);
    var picture = pictureHtml(pictureOf(combo.english, combo.partnerTrad.join(""), false), 72, "combo-detail__pic");
    return (
      picture +
      '<button type="button" class="combo-detail__han" data-combo-speak="' + escapeHtml(combo.traditional) +
      '" aria-label="Listen to ' + escapeHtml(combo.traditional) + '">' + highlightWord(combo, script, "span") + "</button>" +
      '<div class="combo-detail__body"><p class="combo-detail__pinyin">' + escapeHtml(combo.pinyin) + "</p>" +
      '<p class="combo-formula">' + formulaMarkup(this.item, combo, script) + "</p>" +
      '<p class="combo-detail__meaning"><strong>' + escapeHtml(combo.english) + "</strong>" +
      (combo.hindi ? '<small lang="hi">' + escapeHtml(combo.hindi) + "</small>" : "") + "</p>" +
      (meta.length ? '<p class="combo-detail__meta">' + escapeHtml(meta.join(" · ")) + "</p>" : "") + "</div>" +
      '<button type="button" class="primary-button combo-detail__listen" data-combo-speak="' + escapeHtml(combo.traditional) +
      '">🔊 Listen</button>'
    );
  };

  Controller.prototype.listMarkup = function (combos) {
    var self = this;
    if (!this.listCols) this.listCols = { word: true, pinyin: true, meaning: true, image: true, traditional: true, simplified: false };
    if (!this.listSort) this.listSort = "default";
    var cols = this.listCols;
    var sortMode = this.listSort;
    var ordered = combos.slice();
    if (sortMode === "pinyin") {
      ordered.sort(function (a, b) { return String(a.pinyin || "").localeCompare(String(b.pinyin || "")); });
    } else if (sortMode === "english") {
      ordered.sort(function (a, b) { return String(a.english || "").localeCompare(String(b.english || "")); });
    }
    var pairs = ordered.filter(function (combo) { return combo.tradChars.length === 2; }).length;
    var groupRow = function (text) {
      return '<tr class="combo-vocab-group"><td colspan="4">' + escapeHtml(text) + "</td></tr>";
    };
    var rows = [];
    ordered.forEach(function (combo, idx) {
      if (sortMode === "default") {
        if (idx === 0 && pairs) rows.push(groupRow("Two-character combinations · " + pairs));
        if (idx === pairs && idx < ordered.length) {
          rows.push(groupRow("Longer words and expressions · " + (ordered.length - pairs)));
        }
      }
      rows.push(
        '<tr class="vocab-list__row combo-vocab-row' + (combo.index === self.active ? " is-active" : "") +
        '" data-combo-word="' + combo.index + '">' +
        '<td class="vocab-list__serial" data-label="No."><span class="vocab-list__serial-num">' + (idx + 1) + "</span></td>" +
        '<td data-label="Word" data-vocab-col="word"><div class="vocab-list__word-cell">' +
        pictureHtml(pictureOf(combo.english, combo.partnerTrad.join(""), false), 40, "combo-row__pic") +
        '<div class="script-pair script-pair--list">' +
        '<span class="combo-script-block" data-combo-script-col="traditional"><span class="vocab-list__word">' +
        highlightWord(combo, "traditional", "span") + "</span></span>" +
        '<span class="combo-script-block" data-combo-script-col="simplified"><span class="vocab-list__word">' +
        highlightWord(combo, "simplified", "span") + "</span></span>" +
        "</div></div></td>" +
        '<td class="vocab-list__pinyin" data-label="Pinyin" data-vocab-col="pinyin"><span class="vocab-list__cell">' +
        escapeHtml(combo.pinyin) + "</span></td>" +
        '<td data-label="Meaning" data-vocab-col="meaning"><span class="vocab-list__cell"><strong>' +
        escapeHtml(combo.english) + "</strong>" +
        (combo.hindi ? '<small lang="hi">' + escapeHtml(combo.hindi) + "</small>" : "") +
        "</span></td></tr>"
      );
    });
    var colBtn = function (key, label) {
      var hidden = !cols[key];
      return '<button type="button" data-combo-col-toggle="' + key + '" aria-pressed="' + (hidden ? "true" : "false") + '">' +
        (hidden ? "Show " : "Hide ") + label + "</button>";
    };
    var controls =
      '<div class="vocab-list-column-controls combo-column-controls" aria-label="Choose visible combination columns">' +
      '<span class="vocab-list-column-controls__label">Columns</span>' +
      colBtn("word", "Word") +
      colBtn("pinyin", "Pinyin") +
      colBtn("meaning", "Meaning") +
      colBtn("traditional", "Traditional") +
      colBtn("simplified", "Simplified") +
      colBtn("image", "Image") +
      '<label class="combo-list-sort"><span>Sort</span><select data-combo-list-sort aria-label="Sort combinations">' +
      '<option value="default"' + (sortMode === "default" ? " selected" : "") + ">Default</option>" +
      '<option value="pinyin"' + (sortMode === "pinyin" ? " selected" : "") + ">Pinyin A–Z</option>" +
      '<option value="english"' + (sortMode === "english" ? " selected" : "") + ">Meaning A–Z</option>" +
      "</select></label></div>";
    var tableClasses = ["vocab-list", "combo-vocab-list"];
    if (!cols.word) tableClasses.push("is-col-word-hidden");
    if (!cols.pinyin) tableClasses.push("is-col-pinyin-hidden");
    if (!cols.meaning) tableClasses.push("is-col-meaning-hidden");
    if (!cols.traditional) tableClasses.push("is-col-traditional-hidden");
    if (!cols.simplified) tableClasses.push("is-col-simplified-hidden");
    if (!cols.image) tableClasses.push("is-col-image-hidden");
    return controls +
      '<div class="vocab-list-wrap"><table class="' + tableClasses.join(" ") + '"><thead><tr>' +
      '<th scope="col">#</th>' +
      '<th scope="col" data-vocab-col="word">Word</th>' +
      '<th scope="col" data-vocab-col="pinyin">Pinyin</th>' +
      '<th scope="col" data-vocab-col="meaning">Meaning</th>' +
      "</tr></thead><tbody>" + rows.join("") + "</tbody></table></div>";
  };

  Controller.prototype.renderStage = function () {
    var combos = combosFor(this.item);
    var pages = Math.max(1, Math.ceil(combos.length / WHEEL_SIZE));
    this.wheelPage = Math.min(Math.max(0, this.wheelPage), pages - 1);
    if (this.active >= combos.length) this.active = 0;

    var hero = one(this.root, "hero");
    if (hero) hero.innerHTML = this.heroMarkup(combos);

    var wheel = one(this.root, "wheel");
    var detail = one(this.root, "detail");
    var list = one(this.root, "list");
    var pager = one(this.root, "wheel-pagination");
    var listTitle = one(this.root, "list-title");
    if (!combos.length) {
      if (wheel) {
        wheel.innerHTML = '<div class="combo-empty"><strong>No combination yet</strong><p>The vocabulary has no word that uses ' +
          escapeHtml(this.item.traditional) + " together with another character.</p></div>";
      }
      if (detail) detail.innerHTML = "";
      if (list) list.innerHTML = "";
      if (pager) pager.innerHTML = "";
      if (listTitle) listTitle.textContent = "No combinations";
      return;
    }
    if (wheel) wheel.innerHTML = wheelMarkup(this.item, combos, this.wheelPage, this.script, this.active);
    if (detail) detail.innerHTML = this.detailMarkup(combos[this.active]);
    if (list) list.innerHTML = this.listMarkup(combos);
    if (listTitle) {
      listTitle.textContent = "All " + combos.length + " combination" + (combos.length === 1 ? "" : "s") +
        " with " + scriptCharacter(this.item, this.script);
    }
    if (pager) {
      var from = this.wheelPage * WHEEL_SIZE + 1;
      var to = Math.min(combos.length, (this.wheelPage + 1) * WHEEL_SIZE);
      pager.classList.toggle("hidden", pages <= 1);
      pager.innerHTML =
        (this.wheelPage < pages - 1
          ? '<button type="button" class="primary-button combo-more-words" data-combo-wheel="next">More words ' +
            '<span aria-hidden="true">›</span><small>' + (to + 1) + "–" + Math.min(combos.length, to + WHEEL_SIZE) +
            " of " + combos.length + "</small></button>"
          : '<button type="button" class="secondary-button combo-more-words" data-combo-wheel="first">↺ Back to words 1–' +
            WHEEL_SIZE + "</button>") +
        '<button type="button" class="btn-page" data-combo-wheel="prev"' + (this.wheelPage === 0 ? " disabled" : "") + ">‹ Previous words</button>" +
        '<span class="words-page-info">Wheel ' + (this.wheelPage + 1) + " of " + pages + " · words " + from + "–" + to + " of " + combos.length + "</span>";
    }
  };

  Controller.prototype.render = function () {
    showPictures = this.showPictures;
    this.root.classList.toggle("is-pictures-hidden", !this.showPictures);
    var subtitle = one(this.root, "subtitle");
    if (subtitle) {
      subtitle.textContent = "Pick one of " + formatNumber(payload.characters.length) +
        " characters and see every word it joins. " + formatNumber(countCharactersWithCombos()) + " characters have combinations.";
    }
    this.renderPicker();
    this.renderStage();
  };

  Controller.prototype.scrollToStage = function () {
    var hero = one(this.root, "hero");
    if (!hero || !hero.scrollIntoView || !window.matchMedia) return;
    if (window.matchMedia("(max-width: 1099px)").matches) hero.scrollIntoView({ block: "start", behavior: "smooth" });
  };

  Controller.prototype.bind = function () {
    var self = this;
    this.root.addEventListener("click", function (event) {
      var target = event.target;
      var band = target.closest("[data-combo-band]");
      if (band) {
        self.band = band.getAttribute("data-combo-band");
        self.persist();
        self.showPickerFrom(1);
        return;
      }
      var script = target.closest("[data-combo-script]");
      if (script) {
        self.script = script.getAttribute("data-combo-script") === "simplified" ? "simplified" : "traditional";
        self.persist();
        self.render();
        return;
      }
      var pick = target.closest("[data-combo-pick]");
      if (pick) {
        self.select(byId[pick.getAttribute("data-combo-pick")], { syncPicker: false });
        self.scrollToStage();
        return;
      }
      var picker = target.closest("[data-combo-picker-page]");
      if (picker && !picker.disabled) {
        var pages = Math.max(1, Math.ceil(self.pool().length / PICKER_SIZE));
        var action = picker.getAttribute("data-combo-picker-page");
        if (action === "more") {
          var grid = one(self.root, "picker");
          var shown = self.pickerSpan * PICKER_SIZE;
          self.pickerSpan += 1;
          self.renderPicker();
          self.revealChip(grid && grid.children ? grid.children[shown] : null, true);
          return;
        }
        if (action === "first") self.showPickerFrom(1);
        if (action === "prev") self.showPickerFrom(Math.max(1, self.pickerPage - 1));
        if (action === "next") self.showPickerFrom(Math.min(pages, self.pickerPage + self.pickerSpan));
        if (action === "last") self.showPickerFrom(pages);
        return;
      }
      var nav = target.closest("[data-combo-nav]");
      if (nav) {
        var way = nav.getAttribute("data-combo-nav");
        if (way === "random") {
          var pool = self.pool();
          if (pool.length) self.select(pool[Math.floor(Math.random() * pool.length)]);
        } else {
          self.step(way === "next" ? 1 : -1);
        }
        return;
      }
      var wheel = target.closest("[data-combo-wheel]");
      if (wheel && !wheel.disabled) {
        var total = Math.max(1, Math.ceil(combosFor(self.item).length / WHEEL_SIZE));
        var move = wheel.getAttribute("data-combo-wheel");
        self.wheelPage = move === "first" ? 0 : Math.min(total - 1, Math.max(0, self.wheelPage + (move === "next" ? 1 : -1)));
        self.active = self.wheelPage * WHEEL_SIZE;
        self.renderStage();
        return;
      }
      var word = target.closest("[data-combo-word]");
      if (word) {
        self.setActive(Number(word.getAttribute("data-combo-word")), true);
        return;
      }
      var center = target.closest("[data-combo-center]");
      if (center) {
        speak(self.item.traditional);
        return;
      }
      var voice = target.closest("[data-combo-speak]");
      if (voice) speak(voice.getAttribute("data-combo-speak"));
      var colToggle = event.target.closest && event.target.closest("[data-combo-col-toggle]");
      if (colToggle) {
        var colKey = colToggle.getAttribute("data-combo-col-toggle");
        if (!self.listCols) self.listCols = { word: true, pinyin: true, meaning: true, image: true, traditional: true, simplified: false };
        if (colKey in self.listCols) {
          var nextVisible = !self.listCols[colKey];
          var otherScript = colKey === "traditional" ? "simplified" : colKey === "simplified" ? "traditional" : null;
          // Keep at least one writing system on screen.
          if (!(otherScript && !nextVisible && !self.listCols[otherScript])) {
            self.listCols[colKey] = nextVisible;
          }
          if (colKey === "image") self.root.classList.toggle("is-combo-images-hidden", !self.listCols.image);
          self.renderStage();
        }
      }
    });

    this.root.addEventListener("change", function (event) {
      var sortSelect = event.target.closest && event.target.closest("[data-combo-list-sort]");
      if (sortSelect) {
        self.listSort = sortSelect.value || "default";
        self.renderStage();
      }
    });

    this.root.addEventListener("keydown", function (event) {
      if (event.key !== "Enter" && event.key !== " ") return;
      var group = event.target.closest && event.target.closest("g[data-combo-word], g[data-combo-center]");
      if (!group || group !== event.target) return;
      event.preventDefault();
      if (typeof MouseEvent === "function") group.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    var search = one(this.root, "search");
    if (search) {
      search.addEventListener("input", function () {
        self.query = search.value;
        self.showPickerFrom(1);
      });
    }
  };

  function init() {
    document.querySelectorAll("[data-combo-browser]").forEach(function (root) {
      controllers.push(new Controller(root));
    });
  }

  window.CombinationsUI = {
    count: payload.characters.length,
    combosFor: function (value) { return combosFor(resolveItem(value)); },
    wheelMarkup: function (value, page, script, active) {
      var item = resolveItem(value);
      return wheelMarkup(item, combosFor(item), page || 0, script || "traditional", active || 0);
    },
    wheelSize: WHEEL_SIZE,
    speak: speak,
    mount: function (root) {
      var controller = new Controller(root);
      controllers.push(controller);
      return controller;
    },
    open: function (value) {
      var item = resolveItem(value);
      controllers.forEach(function (controller) { controller.select(item); });
    },
    refresh: function () {
      controllers.forEach(function (controller) { controller.render(); });
    },
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
