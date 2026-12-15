(function () {
  "use strict";

  var IMG_SIZE = 32;
  var RAW_SIZE = 64;
  var FONT_SPEC = '48px "Noto Sans TC", "Microsoft JhengHei", "PingFang TC", "MingLiU", "Heiti TC", sans-serif';
  var IDB_NAME = "chinese-similar-chars-engine-v1";
  var IDB_STORE = "analysisCache";

  function makeCanvas(w, h) {
    var c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }

  function renderNormalizedGlyph(ch, fontSpec) {
    var raw = makeCanvas(RAW_SIZE, RAW_SIZE);
    var rctx = raw.getContext("2d", { willReadFrequently: true });
    var norm = makeCanvas(IMG_SIZE, IMG_SIZE);
    var nctx = norm.getContext("2d", { willReadFrequently: true });

    rctx.clearRect(0, 0, RAW_SIZE, RAW_SIZE);
    rctx.fillStyle = "#000000";
    rctx.textAlign = "center";
    rctx.textBaseline = "middle";
    rctx.font = fontSpec || FONT_SPEC;
    rctx.fillText(String(ch || "").charAt(0), RAW_SIZE / 2, RAW_SIZE / 2 + 2);

    var img = rctx.getImageData(0, 0, RAW_SIZE, RAW_SIZE).data;
    var minX = RAW_SIZE, minY = RAW_SIZE, maxX = -1, maxY = -1;
    for (var y = 0; y < RAW_SIZE; y += 1) {
      for (var x = 0; x < RAW_SIZE; x += 1) {
        if (img[(y * RAW_SIZE + x) * 4 + 3] > 20) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    var aspect = 1.0;
    nctx.clearRect(0, 0, IMG_SIZE, IMG_SIZE);
    if (maxX >= minX && maxY >= minY) {
      var bw = maxX - minX + 1;
      var bh = maxY - minY + 1;
      aspect = bw / Math.max(bh, 1);
      var scale = Math.min(28 / bw, 28 / bh);
      var dw = bw * scale;
      var dh = bh * scale;
      nctx.drawImage(raw, minX, minY, bw, bh, (IMG_SIZE - dw) / 2, (IMG_SIZE - dh) / 2, dw, dh);
    }

    var nimg = nctx.getImageData(0, 0, IMG_SIZE, IMG_SIZE).data;
    var bitmap = new Float32Array(IMG_SIZE * IMG_SIZE);
    var inkSum = 0;
    for (var i = 0; i < 1024; i += 1) {
      var val = nimg[i * 4 + 3] / 255;
      bitmap[i] = val;
      inkSum += val;
    }

    return {
      char: ch,
      bitmap: bitmap,
      aspect: aspect,
      inkDensity: inkSum / 1024,
    };
  }

  function blur3x3(bmp) {
    var out = new Float32Array(1024);
    for (var y = 0; y < IMG_SIZE; y += 1) {
      for (var x = 0; x < IMG_SIZE; x += 1) {
        var sum = bmp[y * IMG_SIZE + x] * 4;
        if (y > 0) sum += bmp[(y - 1) * IMG_SIZE + x] * 2;
        if (y < IMG_SIZE - 1) sum += bmp[(y + 1) * IMG_SIZE + x] * 2;
        if (x > 0) sum += bmp[y * IMG_SIZE + (x - 1)] * 2;
        if (x < IMG_SIZE - 1) sum += bmp[y * IMG_SIZE + (x + 1)] * 2;
        if (y > 0 && x > 0) sum += bmp[(y - 1) * IMG_SIZE + (x - 1)];
        if (y > 0 && x < IMG_SIZE - 1) sum += bmp[(y - 1) * IMG_SIZE + (x + 1)];
        if (y < IMG_SIZE - 1 && x > 0) sum += bmp[(y + 1) * IMG_SIZE + (x - 1)];
        if (y < IMG_SIZE - 1 && x < IMG_SIZE - 1) sum += bmp[(y + 1) * IMG_SIZE + (x + 1)];
        out[y * IMG_SIZE + x] = sum / 16;
      }
    }
    return out;
  }

  function l2Normalize(vec) {
    var norm = 0;
    for (var i = 0; i < vec.length; i += 1) norm += vec[i] * vec[i];
    norm = Math.sqrt(norm) || 1e-6;
    var out = new Float32Array(vec.length);
    for (var j = 0; j < vec.length; j += 1) out[j] = vec[j] / norm;
    return out;
  }

  function dot(a, b) {
    var s = 0;
    for (var i = 0; i < a.length; i += 1) s += a[i] * b[i];
    return s;
  }

  function extractSingleFeatures(glyph) {
    var bmp = glyph.bitmap;
    var soft = blur3x3(bmp);
    var softL2 = l2Normalize(soft);

    // 4x4 grid (16) + hProj (16) + vProj (16) + edgeH (16) + edgeV (16) = 80 dims
    var struct = new Float32Array(80);
    var idx = 0;
    for (var gy = 0; gy < 4; gy += 1) {
      for (var gx = 0; gx < 4; gx += 1) {
        var s = 0;
        for (var dy = 0; dy < 8; dy += 1) {
          for (var dx = 0; dx < 8; dx += 1) {
            s += bmp[(gy * 8 + dy) * IMG_SIZE + (gx * 8 + dx)];
          }
        }
        struct[idx++] = (s / 64) * 1.5;
      }
    }
    for (var hy = 0; hy < 16; hy += 1) {
      var hs = 0;
      for (var r = 0; r < 2; r += 1) {
        for (var c = 0; c < IMG_SIZE; c += 1) hs += bmp[(hy * 2 + r) * IMG_SIZE + c];
      }
      struct[idx++] = hs / 64;
    }
    for (var vx = 0; vx < 16; vx += 1) {
      var vs = 0;
      for (var r2 = 0; r2 < IMG_SIZE; r2 += 1) {
        for (var c2 = 0; c2 < 2; c2 += 1) vs += bmp[r2 * IMG_SIZE + (vx * 2 + c2)];
      }
      struct[idx++] = vs / 64;
    }
    for (var ey = 0; ey < 16; ey += 1) {
      var ehs = 0;
      for (var ex = 0; ex < IMG_SIZE; ex += 1) {
        ehs += Math.abs(bmp[(ey + 1) * IMG_SIZE + ex] - bmp[ey * IMG_SIZE + ex]);
      }
      struct[idx++] = (ehs / IMG_SIZE) * 0.6;
    }
    for (var ev = 0; ev < 16; ev += 1) {
      var evs = 0;
      for (var er = 0; er < IMG_SIZE; er += 1) {
        evs += Math.abs(bmp[er * IMG_SIZE + (ev + 1)] - bmp[er * IMG_SIZE + ev]);
      }
      struct[idx++] = (evs / IMG_SIZE) * 0.6;
    }

    var left = new Float32Array(512);
    var right = new Float32Array(512);
    var top = new Float32Array(512);
    var bottom = new Float32Array(512);
    var li = 0, ri = 0, ti = 0, bi = 0;
    for (var y = 0; y < IMG_SIZE; y += 1) {
      for (var x = 0; x < IMG_SIZE; x += 1) {
        var v = soft[y * IMG_SIZE + x];
        if (x < 16) left[li++] = v; else right[ri++] = v;
        if (y < 16) top[ti++] = v; else bottom[bi++] = v;
      }
    }

    return {
      glyph: glyph,
      soft: soft,
      softL2: softL2,
      structNorm: l2Normalize(struct),
      leftV: l2Normalize(left),
      rightV: l2Normalize(right),
      topV: l2Normalize(top),
      bottomV: l2Normalize(bottom),
    };
  }

  function scoreFeaturePair(fa, fb) {
    var a = fa.soft;
    var b = fb.soft;
    var inter = 0, sumA = 0, sumB = 0;
    for (var i = 0; i < 1024; i += 1) {
      inter += a[i] < b[i] ? a[i] : b[i];
      sumA += a[i];
      sumB += b[i];
    }
    var pixelDice = (sumA + sumB) > 1e-6 ? (2 * inter) / (sumA + sumB) : 0;
    var pixelCos = dot(fa.softL2, fb.softL2);
    var pixelSim = 0.65 * pixelDice + 0.35 * pixelCos;
    var structSim = dot(fa.structNorm, fb.structNorm);

    var arA = fa.glyph.aspect, inkA = fa.glyph.inkDensity;
    var arB = fb.glyph.aspect, inkB = fb.glyph.inkDensity;
    var arSim = 1 - Math.min(1, Math.abs(arA - arB) / Math.max(arA, arB, 0.25));
    var inkSim = 1 - Math.min(1, Math.abs(inkA - inkB) / Math.max(inkA, inkB, 0.05));
    var bboxSim = 0.55 * arSim + 0.45 * inkSim;

    var leftSim = dot(fa.leftV, fb.leftV);
    var rightSim = dot(fa.rightV, fb.rightV);
    var topSim = dot(fa.topV, fb.topV);
    var bottomSim = dot(fa.bottomV, fb.bottomV);
    var compSim = Math.max(leftSim, rightSim, topSim, bottomSim);

    var identical = fa.glyph.char === fb.glyph.char;
    var raw = 0.56 * pixelSim + 0.24 * structSim + 0.10 * bboxSim + 0.10 * compSim;
    var score = identical ? 100 : Math.round(Math.max(0, Math.min(99, raw * 99)));

    return {
      score: score,
      pixelSim: Math.round(pixelSim * 1000) / 10,
      structSim: Math.round(structSim * 1000) / 10,
      bboxSim: Math.round(bboxSim * 1000) / 10,
      compSim: Math.round(compSim * 1000) / 10,
      leftSim: Math.round(leftSim * 1000) / 10,
      rightSim: Math.round(rightSim * 1000) / 10,
      topSim: Math.round(topSim * 1000) / 10,
      bottomSim: Math.round(bottomSim * 1000) / 10,
    };
  }

  function describeDifference(res, charA, charB) {
    if (charA === charB) return "Both characters are identical.";
    if (res.rightSim >= 88 && res.rightSim - res.leftSim >= 10) {
      return charA + " and " + charB + " share a closely matching right-side component (" + res.rightSim.toFixed(0) + "%) and differ mainly on the left (" + res.leftSim.toFixed(0) + "%).";
    }
    if (res.leftSim >= 88 && res.leftSim - res.rightSim >= 10) {
      return charA + " and " + charB + " share a closely matching left-side component (" + res.leftSim.toFixed(0) + "%) and differ mainly on the right (" + res.rightSim.toFixed(0) + "%).";
    }
    if (res.bottomSim >= 88 && res.bottomSim - res.topSim >= 10) {
      return charA + " and " + charB + " match closely in the lower half (" + res.bottomSim.toFixed(0) + "%) and differ primarily in the upper strokes (" + res.topSim.toFixed(0) + "%).";
    }
    if (res.topSim >= 88 && res.topSim - res.bottomSim >= 10) {
      return charA + " and " + charB + " match closely in the upper half (" + res.topSim.toFixed(0) + "%) and differ primarily in the lower strokes (" + res.bottomSim.toFixed(0) + "%).";
    }
    return charA + " and " + charB + " have " + res.score + "% overall visual similarity (pixel overlap " + res.pixelSim.toFixed(0) + "%, structure " + res.structSim.toFixed(0) + "%).";
  }

  function compareTwoCharacters(charA, charB) {
    var a = String(charA || "").trim().charAt(0);
    var b = String(charB || "").trim().charAt(0);
    if (!a || !b) return null;
    var ga = renderNormalizedGlyph(a);
    var gb = renderNormalizedGlyph(b);
    var fa = extractSingleFeatures(ga);
    var fb = extractSingleFeatures(gb);
    var metrics = scoreFeaturePair(fa, fb);
    return {
      charA: a,
      charB: b,
      glyphA: ga,
      glyphB: gb,
      metrics: metrics,
      summary: describeDifference(metrics, a, b),
    };
  }

  /**
   * Draw visual pixel difference overlay onto a target canvas:
   * - Overlapping strokes: neutral slate
   * - Unique to charA: coral red (#dc2626)
   * - Unique to charB: royal blue (#2563eb)
   */
  function drawDiffCanvas(canvas, charA, charB) {
    if (!canvas || !canvas.getContext) return null;
    var cmp = compareTwoCharacters(charA, charB);
    if (!cmp) return null;

    var size = canvas.width || 128;
    var ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, size, size);

    var off = makeCanvas(IMG_SIZE, IMG_SIZE);
    var octx = off.getContext("2d");
    var imgData = octx.createImageData(IMG_SIZE, IMG_SIZE);
    var data = imgData.data;
    var ba = cmp.glyphA.bitmap;
    var bb = cmp.glyphB.bitmap;

    for (var i = 0; i < 1024; i += 1) {
      var va = ba[i];
      var vb = bb[i];
      var p = i * 4;
      if (va < 0.08 && vb < 0.08) {
        data[p + 3] = 0;
        continue;
      }
      var shared = Math.min(va, vb);
      var onlyA = Math.max(0, va - vb);
      var onlyB = Math.max(0, vb - va);
      if (onlyA > 0.22 && onlyA >= onlyB) {
        // Unique to A -> coral red
        data[p] = 220;
        data[p + 1] = 38;
        data[p + 2] = 38;
        data[p + 3] = Math.min(255, Math.round((onlyA + shared * 0.4) * 255));
      } else if (onlyB > 0.22 && onlyB > onlyA) {
        // Unique to B -> royal blue
        data[p] = 37;
        data[p + 1] = 99;
        data[p + 2] = 235;
        data[p + 3] = Math.min(255, Math.round((onlyB + shared * 0.4) * 255));
      } else {
        // Shared stroke -> neutral ink
        data[p] = 100;
        data[p + 1] = 116;
        data[p + 2] = 139;
        data[p + 3] = Math.min(220, Math.round(shared * 220));
      }
    }
    octx.putImageData(imgData, 0, 0);

    // Subtle guide crosshairs
    ctx.save();
    ctx.strokeStyle = "rgba(148, 163, 184, 0.28)";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(size / 2, 0);
    ctx.lineTo(size / 2, size);
    ctx.moveTo(0, size / 2);
    ctx.lineTo(size, size / 2);
    ctx.stroke();
    ctx.restore();

    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(off, 0, 0, size, size);
    return cmp;
  }

  function openDb() {
    return new Promise(function (resolve, reject) {
      if (typeof indexedDB === "undefined") {
        resolve(null);
        return;
      }
      try {
        var req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = function () {
          var db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE);
          }
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { resolve(null); };
      } catch (e) {
        resolve(null);
      }
    });
  }

  function getCachedScan() {
    return openDb().then(function (db) {
      if (!db) return null;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(IDB_STORE, "readonly");
          var req = tx.objectStore(IDB_STORE).get("latestScan");
          req.onsuccess = function () { resolve(req.result || null); };
          req.onerror = function () { resolve(null); };
        } catch (e) {
          resolve(null);
        }
      });
    });
  }

  function saveCachedScan(result) {
    return openDb().then(function (db) {
      if (!db) return false;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(IDB_STORE, "readwrite");
          tx.objectStore(IDB_STORE).put(result, "latestScan");
          tx.oncomplete = function () { resolve(true); };
          tx.onerror = function () { resolve(false); };
        } catch (e) {
          resolve(false);
        }
      });
    });
  }

  function clearCachedScan() {
    return openDb().then(function (db) {
      if (!db) return false;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(IDB_STORE, "readwrite");
          tx.objectStore(IDB_STORE).delete("latestScan");
          tx.oncomplete = function () { resolve(true); };
          tx.onerror = function () { resolve(false); };
        } catch (e) {
          resolve(false);
        }
      });
    });
  }

  /**
   * Run indexed candidate-filtered similarity scan over all 3,000 characters.
   * Uses a Web Worker (via inline Blob) for the heavy vector indexing & scoring
   * after rendering compact 32x32 bitmaps in chunks so the UI never freezes.
   */
  function runFullDatasetScan(characters, scriptMode, onProgress) {
    var list = (characters || []).map(function (c) {
      return scriptMode === "simplified" ? (c.simplified || c.traditional) : c.traditional;
    });
    var total = list.length;
    var startedAt = Date.now();

    function notify(pct, stage) {
      if (typeof onProgress === "function") onProgress({ percent: pct, stage: stage });
    }

    return new Promise(function (resolve, reject) {
      if (!total) {
        reject(new Error("No characters provided"));
        return;
      }

      // Phase 1: Render normalized 16x16 compact bitmaps in async chunks of 150
      var bitmaps = new Uint8Array(total * 256);
      var aspects = new Float32Array(total * 2);
      var raw = makeCanvas(RAW_SIZE, RAW_SIZE);
      var rctx = raw.getContext("2d", { willReadFrequently: true });
      var norm = makeCanvas(16, 16);
      var nctx = norm.getContext("2d", { willReadFrequently: true });
      var cursor = 0;

      function renderChunk() {
        var end = Math.min(total, cursor + 150);
        for (var idx = cursor; idx < end; idx += 1) {
          var ch = list[idx];
          rctx.clearRect(0, 0, RAW_SIZE, RAW_SIZE);
          rctx.fillStyle = "#000";
          rctx.textAlign = "center";
          rctx.textBaseline = "middle";
          rctx.font = FONT_SPEC;
          rctx.fillText(ch, 32, 34);
          var img = rctx.getImageData(0, 0, RAW_SIZE, RAW_SIZE).data;
          var minX = 64, minY = 64, maxX = -1, maxY = -1;
          for (var y = 0; y < 64; y += 1) {
            for (var x = 0; x < 64; x += 1) {
              if (img[(y * 64 + x) * 4 + 3] > 20) {
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
              }
            }
          }
          nctx.clearRect(0, 0, 16, 16);
          if (maxX >= minX && maxY >= minY) {
            var bw = maxX - minX + 1;
            var bh = maxY - minY + 1;
            aspects[idx * 2] = bw / Math.max(bh, 1);
            var scale = Math.min(14 / bw, 14 / bh);
            nctx.drawImage(raw, minX, minY, bw, bh, (16 - bw * scale) / 2, (16 - bh * scale) / 2, bw * scale, bh * scale);
          } else {
            aspects[idx * 2] = 1.0;
          }
          var nimg = nctx.getImageData(0, 0, 16, 16).data;
          var ink = 0;
          var base = idx * 256;
          for (var p = 0; p < 256; p += 1) {
            var a = nimg[p * 4 + 3];
            bitmaps[base + p] = a;
            ink += a;
          }
          aspects[idx * 2 + 1] = ink / (256 * 255);
        }
        cursor = end;
        notify(Math.round((cursor / total) * 45), "Rendering normalized glyphs (" + cursor + " / " + total + ")");
        if (cursor < total) {
          setTimeout(renderChunk, 0);
        } else {
          runWorkerOrFallback();
        }
      }

      function computePairsSync(bmps, asps, chars, progressCb) {
        var n = chars.length;
        // Build compact 4x4 (16-dim) normalized index vectors for fast candidate pruning
        var idxVecs = new Float32Array(n * 16);
        var sums = new Float32Array(n);
        for (var i = 0; i < n; i += 1) {
          var bOff = i * 256;
          var vOff = i * 16;
          var normSq = 0;
          var totalInk = 0;
          for (var gy = 0; gy < 4; gy += 1) {
            for (var gx = 0; gx < 4; gx += 1) {
              var s = 0;
              for (var dy = 0; dy < 4; dy += 1) {
                for (var dx = 0; dx < 4; dx += 1) {
                  var val = bmps[bOff + (gy * 4 + dy) * 16 + (gx * 4 + dx)];
                  s += val;
                  totalInk += val;
                }
              }
              var idxVal = s / 16;
              idxVecs[vOff + gy * 4 + gx] = idxVal;
              normSq += idxVal * idxVal;
            }
          }
          sums[i] = totalInk || 1;
          var inv = 1 / (Math.sqrt(normSq) || 1);
          for (var k = 0; k < 16; k += 1) idxVecs[vOff + k] *= inv;
        }

        // Indexed candidate filtering + exact Dice scoring
        var topPairs = [];
        var candidateCount = 0;
        for (var a = 0; a < n; a += 1) {
          if (a % 250 === 0 && progressCb) {
            progressCb(45 + Math.round((a / n) * 52), "Indexing & comparing (" + a + " / " + n + ")");
          }
          var aOff = a * 16;
          var aBmp = a * 256;
          var aSum = sums[a];
          var aAr = asps[a * 2];
          for (var b = a + 1; b < n; b += 1) {
            if (chars[a] === chars[b]) continue;
            // Fast 16-dim cosine prefilter
            var bOff = b * 16;
            var coarse = 0;
            for (var d = 0; d < 16; d += 1) coarse += idxVecs[aOff + d] * idxVecs[bOff + d];
            if (coarse < 0.82) continue;
            candidateCount += 1;
            // Detailed 16x16 Dice + aspect
            var bBmp = b * 256;
            var inter = 0;
            for (var p = 0; p < 256; p += 1) {
              var va = bmps[aBmp + p];
              var vb = bmps[bBmp + p];
              inter += va < vb ? va : vb;
            }
            var dice = (2 * inter) / (aSum + sums[b]);
            var bAr = asps[b * 2];
            var arSim = 1 - Math.min(1, Math.abs(aAr - bAr) / Math.max(aAr, bAr, 0.25));
            var score = Math.round(Math.min(99, (0.68 * dice + 0.22 * coarse + 0.10 * arSim) * 102));
            if (score >= 82) {
              topPairs.push([chars[a], chars[b], score]);
            }
          }
        }
        topPairs.sort(function (x, y) { return y[2] - x[2]; });
        return {
          analyzedCount: n,
          candidatePairs: candidateCount,
          highSimilarityPairs: topPairs.length,
          sampleTopPairs: topPairs.slice(0, 60),
          scriptMode: scriptMode,
          timestamp: Date.now(),
          elapsedMs: Date.now() - startedAt,
        };
      }

      function runWorkerOrFallback() {
        notify(46, "Launching Web Worker for indexed similarity scoring...");
        var workerSupported = typeof Worker !== "undefined" && typeof Blob !== "undefined" && typeof URL !== "undefined";
        if (workerSupported) {
          try {
            var workerCode =
              "self.onmessage = function(e) {" +
              "  var d = e.data;" +
              "  var compute = " + computePairsSync.toString() + ";" +
              "  var startedAt = d.startedAt;" +
              "  var scriptMode = d.scriptMode;" +
              "  var res = compute(d.bitmaps, d.aspects, d.chars, function(pct, stage) {" +
              "    self.postMessage({ type: 'progress', percent: pct, stage: stage });" +
              "  });" +
              "  self.postMessage({ type: 'done', result: res });" +
              "};";
            var blob = new Blob([workerCode], { type: "application/javascript" });
            var url = URL.createObjectURL(blob);
            var worker = new Worker(url);
            worker.onmessage = function (ev) {
              if (ev.data && ev.data.type === "progress") {
                notify(ev.data.percent, ev.data.stage);
              } else if (ev.data && ev.data.type === "done") {
                worker.terminate();
                URL.revokeObjectURL(url);
                notify(100, "Caching analysis in IndexedDB...");
                saveCachedScan(ev.data.result).then(function () {
                  resolve(ev.data.result);
                });
              }
            };
            worker.onerror = function () {
              worker.terminate();
              URL.revokeObjectURL(url);
              var fallback = computePairsSync(bitmaps, aspects, list, notify);
              saveCachedScan(fallback).then(function () { resolve(fallback); });
            };
            worker.postMessage({
              bitmaps: bitmaps,
              aspects: aspects,
              chars: list,
              startedAt: startedAt,
              scriptMode: scriptMode,
            }, [bitmaps.buffer, aspects.buffer]);
            return;
          } catch (e) {
            // Fall through to synchronous fallback
          }
        }
        var res = computePairsSync(bitmaps, aspects, list, notify);
        saveCachedScan(res).then(function () { resolve(res); });
      }

      renderChunk();
    });
  }

  window.SimilarCharactersEngine = {
    compareTwoCharacters: compareTwoCharacters,
    drawDiffCanvas: drawDiffCanvas,
    runFullDatasetScan: runFullDatasetScan,
    getCachedScan: getCachedScan,
    clearCachedScan: clearCachedScan,
  };
})();
