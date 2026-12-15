/* Poster-style pictures for the combination wheel.
   Each sticker is a small drawing of a word's meaning. */
(function () {
  "use strict";

  function circ(x, y, r, fill) {
    return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '"/>';
  }

  function ell(x, y, rx, ry, fill) {
    return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="' + fill + '"/>';
  }

  function rect(x, y, w, h, fill, rx) {
    return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (rx || 0) + '" fill="' + fill + '"/>';
  }

  function shape(d, fill) {
    return '<path d="' + d + '" fill="' + fill + '"/>';
  }

  function stroke(d, color, sw) {
    return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + sw + '" stroke-linecap="round" stroke-linejoin="round"/>';
  }

  function heart(x, y, s, fill) {
    return '<g transform="translate(' + x + " " + y + ") scale(" + s + ')"><path d="M0 3.4c-3.4-2.4-6.2-4.2-6.2-6.6 0-2 1.6-3.5 3.5-3.5 1.2 0 2.2.6 2.7 1.6.5-1 1.5-1.6 2.7-1.6 1.9 0 3.5 1.5 3.5 3.5 0 2.4-2.8 4.2-6.2 6.6z" fill="' + (fill || "#e25b4a") + '"/></g>';
  }

  function person(o) {
    o = o || {};
    var x = o.x == null ? 32 : o.x;
    var y = o.y == null ? 40 : o.y;
    var s = o.s || 1;
    var skin = o.skin || "#f6c7a4";
    var hair = o.hair || "#3c2a22";
    var shirt = o.shirt || "#3d8fd4";
    var legs = o.legs || "#2e4058";
    var g = ['<g transform="translate(' + x + " " + y + ") scale(" + s + ')">'];
    g.push(rect(-7, 9, 5.5, 10, legs, 2));
    g.push(rect(1.5, 9, 5.5, 10, legs, 2));
    g.push(ell(-4.2, 19.2, 4, 2.1, "#243044"));
    g.push(ell(4.2, 19.2, 4, 2.1, "#243044"));
    g.push(stroke("M-10 1 q-6 5 -3 11", skin, 3.2));
    g.push(shape("M-11 -1c0 8 4 12 11 12s11-4 11-12c0-6-5-9-11-9s-11 3-11 9z", shirt));
    g.push(stroke("M10 1 q6 5 3 11", skin, 3.2));
    if (o.bun) g.push(circ(0, -26, 3.5, hair));
    g.push(circ(0, -13, 9.2, skin));
    if (o.bald) g.push(shape("M-7 -16c1-5 3.5-7 7-7s6 2 7 7c-2-3-4-4-7-4s-5 1-7 4z", hair));
    else g.push(shape("M-9.2 -13c0-8 4-13.5 9.2-13.5s9.2 5.5 9.2 13.5c-1.4-6-4.4-9-9.2-9s-7.8 3-9.2 9z", hair));
    g.push(circ(-3.3, -13.2, 1.15, "#243044"));
    g.push(circ(3.3, -13.2, 1.15, "#243044"));
    g.push(stroke("M-3.6 -9.2c1.3 1.6 5.8 1.6 7.2 0", "#d48474", 1.25));
    g.push(ell(-6.3, -10.6, 1.6, 0.95, "#f3b0a4"));
    g.push(ell(6.3, -10.6, 1.6, 0.95, "#f3b0a4"));
    if (o.glasses) {
      g.push(stroke("M-6 -13.2a2.7 2.7 0 1 0 5.4 0a2.7 2.7 0 1 0 -5.4 0", "#243044", 1.15));
      g.push(stroke("M0.6 -13.2a2.7 2.7 0 1 0 5.4 0a2.7 2.7 0 1 0 -5.4 0", "#243044", 1.15));
      g.push(stroke("M-0.6 -13.2h1.2", "#243044", 1.15));
    }
    if (o.beard) g.push(shape("M-4.4 -8.4c.3 4.2 2.1 6.4 4.4 6.4s4.1-2.2 4.4-6.4c-1.1 2.2-2.5 3.2-4.4 3.2s-3.3-1-4.4-3.2z", "#e7ebf2"));
    if (o.hat === "crown") g.push(shape("M-8 -22 l2.6 6 5.4-5 5.4 5 2.6-6 -2.4 1.2-5.6-4.2-5.6 4.2z", "#f5c63a"));
    else if (o.hat === "sun") {
      g.push(ell(0, -20, 11, 2.6, "#f0c14a"));
      g.push(shape("M-6.5 -20c.8-6 3-8.5 6.5-8.5s5.7 2.5 6.5 8.5z", "#f0c14a"));
    } else if (o.hat === "chef") {
      g.push(ell(-4, -24, 4, 3.4, "#fff"));
      g.push(ell(4, -24, 4, 3.4, "#fff"));
      g.push(ell(0, -26, 4.5, 3.6, "#fff"));
      g.push(rect(-7, -22, 14, 4, "#fff", 2));
    } else if (o.hat === "hard") {
      g.push(shape("M-8 -18c1-6 4-8 8-8s7 2 8 8z", "#f0c14a"));
      g.push(rect(-9, -18, 18, 3, "#f0c14a", 1));
    }
    g.push("</g>");
    return g.join("");
  }

  function cane(x, y) {
    return stroke("M" + x + " " + y + " q7 1 5 20", "#8d5a32", 2.4) + circ(x + 4, y - 2, 2.3, "#8d5a32");
  }

  function book(x, y) {
    return rect(x, y, 13, 15, "#f7f1e4", 1.5) +
      rect(x + 1.2, y + 1.2, 10.6, 12.6, "#fff", 1) +
      stroke("M" + (x + 6.5) + " " + (y + 1.2) + " v12.6", "#e25b4a", 1.3) +
      stroke("M" + (x + 3) + " " + (y + 5) + " h3M" + (x + 8) + " " + (y + 5) + " h3M" + (x + 3) + " " + (y + 8) + " h3", "#9bb0c4", 1);
  }

  function houseBody(x, y, w, wall, roof) {
    var h = w * 0.72;
    return shape("M" + (x + w / 2) + " " + (y - h * 0.55) + " L" + (x - 2) + " " + y + " L" + (x + w + 2) + " " + y + " Z", roof) +
      rect(x, y, w, h, wall, 1.5) +
      rect(x + w * 0.38, y + h * 0.38, w * 0.24, h * 0.62, "#8d5a32", 1);
  }

  function treeAt(x, y, s) {
    return '<g transform="translate(' + x + " " + y + ") scale(" + s + ')">' +
      rect(-1.5, 2, 3, 8, "#8d5a32", 1) +
      circ(0, -2, 7, "#3aaa6a") +
      circ(-5, 1, 5, "#2e9460") +
      circ(5, 1, 5, "#46b87a") +
      "</g>";
  }

  function DRAWINGS() {}

  function idea() {
    return circ(32, 32, 16, "#fff4cc") +
      shape("M32 14c-8 0-12 6-12 12 0 5 3 8 6 10v4h12v-4c3-2 6-5 6-10 0-6-4-12-12-12z", "#f6c445") +
      rect(26, 42, 12, 3, "#f0b429", 1) +
      stroke("M32 48 v6M22 20 l-6-4M42 20 l6-4M18 32 h-7M46 32 h7", "#f0b429", 2);
  }

  function very() {
    return shape("M32 10 l4 12 12 2-9 8 3 12-10-6-10 6 3-12-9-8 12-2z", "#f6c445") +
      shape("M14 40 l2 6 6 1-4.5 4 1.5 6-5-3-5 3 1.5-6-4.5-4 6-1z", "#f08a24") +
      shape("M44 38 l2 5 5 1-4 3 1 5-4-2.5-4 2.5 1-5-4-3 5-1z", "#e25b4a");
  }

  function yes() {
    return circ(32, 32, 18, "#e5f6ea") +
      stroke("M20 33 l8 8 16-18", "#2f9e5a", 4.5);
  }

  function number() {
    return rect(16, 12, 32, 40, "#fff", 4) +
      stroke("M16 12h32v40h-32z", "#3d8fd4", 2) +
      shape("M28 22 h8 l-6 10 h8", "#3d8fd4") +
      stroke("M24 40 h16", "#3d8fd4", 2);
  }

  function big() {
    return stroke("M18 46 V18 H46", "#3d8fd4", 4) +
      shape("M18 18 l8 6-3 1 8-10-1 8 6-3z", "#f08a24");
  }

  function small() {
    return rect(26, 26, 12, 12, "#3d8fd4", 2) +
      stroke("M18 46 V18 M18 46 H46", "#9bb0c4", 3);
  }

  function good() {
    return shape("M30 18c-2-6-12-4-10 2-4 0-8 4-6 8 2 8 8 16 16 20 8-4 14-12 16-20 2-4-2-8-6-8 2-6-8-8-10-2z", "#f6c445") +
      circ(26, 30, 1.4, "#243044") + circ(36, 30, 1.4, "#243044") +
      stroke("M26 36c2 3 8 3 10 0", "#243044", 1.6);
  }

  function bad() {
    return circ(32, 34, 16, "#f6c445") +
      circ(26, 30, 1.6, "#243044") + circ(38, 30, 1.6, "#243044") +
      stroke("M26 40c2-3 8-3 10 0", "#243044", 1.8);
  }

  function happy() {
    return circ(32, 34, 16, "#f6c445") +
      circ(26, 30, 1.6, "#243044") + circ(38, 30, 1.6, "#243044") +
      shape("M24 36c2 6 12 6 16 0z", "#e25b4a");
  }

  function sad() {
    return circ(32, 34, 16, "#9ec9ea") +
      circ(26, 30, 1.6, "#243044") + circ(38, 30, 1.6, "#243044") +
      stroke("M25 40c2-3 10-3 14 0", "#243044", 1.8) +
      circ(24, 34, 1.2, "#3d8fd4");
  }

  function angry() {
    return circ(32, 34, 16, "#f0a07a") +
      stroke("M22 26 l7 3M42 26 l-7 3", "#243044", 1.8) +
      circ(26, 32, 1.6, "#243044") + circ(38, 32, 1.6, "#243044") +
      stroke("M26 40 h12", "#243044", 1.8);
  }

  function love() {
    return heart(32, 36, 2.3, "#e25b4a") + heart(18, 24, 1.1, "#f3a0b0") + heart(48, 22, 0.9, "#f08a24");
  }

  function think() {
    return person({ x: 26, y: 42, s: 0.82, shirt: "#7d6ad4" }) +
      circ(46, 22, 6, "#fff") + circ(40, 30, 3.5, "#fff") + circ(36, 36, 2, "#fff") +
      stroke("M44 20 h4M46 18 v4", "#7d6ad4", 1.4);
  }

  function question() {
    return circ(32, 32, 18, "#fff4cc") +
      shape("M24 26c0-6 4-10 8-10s8 3 8 7c0 4-3 5-5 7-1 1-1.5 2-1.5 3h-4c0-2 .5-4 2.2-5.6 1.6-1.4 2.8-2.4 2.8-4.2 0-1.8-1.2-3-3.2-3s-3.2 1-3.4 3z", "#3d8fd4") +
      circ(30.2, 40, 2, "#3d8fd4");
  }

  function speak() {
    return shape("M14 16 h26 a6 6 0 0 1 6 6 v12 a6 6 0 0 1 -6 6 h-14 l-10 8 v-8 h-2 a6 6 0 0 1 -6 -6 v-12 a6 6 0 0 1 6 -6z", "#3d8fd4") +
      circ(24, 30, 2, "#fff") + circ(32, 30, 2, "#fff") + circ(40, 30, 2, "#fff");
  }

  function seeIcon() {
    return shape("M8 32c8-12 40-12 48 0-8 12-40 12-48 0z", "#e7f3fb") +
      stroke("M8 32c8-12 40-12 48 0-8 12-40 12-48 0z", "#3d8fd4", 2.4) +
      circ(32, 32, 7, "#3d8fd4") + circ(34, 30, 2.2, "#fff");
  }

  function hear() {
    return shape("M32 12c-10 0-16 8-16 16 0 6 3 10 7 12v6c0 3 4 6 9 6s9-3 9-6v-2h-6v2c0 1-1 2-3 2s-3-1-3-2v-8l1-1c5-2 8-6 8-11 0-6-4-10-6-10z", "#f6c7a4") +
      stroke("M24 28c2-4 6-6 10-4", "#e0a878", 2);
  }

  function eat() {
    return ell(30, 40, 14, 8, "#f4f7fb") +
      shape("M16 40c0-8 6-14 14-14s14 6 14 14z", "#e25b4a") +
      ell(30, 36, 8, 3, "#f6c445") +
      stroke("M46 16 v28", "#c0ccd8", 2) +
      stroke("M42 16 v8M46 16 v10M50 16 v8", "#c0ccd8", 1.6);
  }

  function drink() {
    return shape("M22 16 h16 l-2 24c0 4-3 6-6 6s-6-2-6-6z", "#3d8fd4") +
      stroke("M38 20 h10 v8 c0 6-4 8-8 8", "#8d5a32", 2) +
      ell(30, 18, 8, 2, "#9fd0f2");
  }

  function walk() {
    return person({ x: 30, y: 40, s: 0.9, shirt: "#3aaa6a" }) +
      stroke("M44 46 h12M48 42 h8", "#3aaa6a", 2);
  }

  function work() {
    return rect(14, 26, 36, 22, "#8d5a32", 3) +
      rect(26, 22, 12, 6, "#8d5a32", 2) +
      rect(18, 32, 28, 12, "#c48a58", 2) +
      rect(29, 34, 6, 8, "#f0c14a", 1);
  }

  function clock() {
    return circ(32, 32, 18, "#fff") +
      stroke("M32 14 a18 18 0 1 0 0.1 0", "#3d8fd4", 3) +
      stroke("M32 32 V22", "#243044", 2.2) +
      stroke("M32 32 L40 36", "#e25b4a", 2.2) +
      circ(32, 32, 2, "#243044");
  }

  function always() {
    return clock() + stroke("M46 18 a16 16 0 0 1 4 10", "#f08a24", 2.4) + shape("M50 14 l6 4-7 1z", "#f08a24");
  }

  function calendar() {
    return rect(14, 16, 36, 34, "#fff", 3) +
      rect(14, 16, 36, 10, "#e25b4a", 3) +
      rect(14, 22, 36, 4, "#e25b4a", 0) +
      stroke("M24 12 v8M40 12 v8", "#8d5a32", 2.4) +
      rect(20, 32, 6, 5, "#d7e6f5", 1) + rect(29, 32, 6, 5, "#d7e6f5", 1) + rect(38, 32, 6, 5, "#f6c445", 1) +
      rect(20, 40, 6, 5, "#d7e6f5", 1) + rect(29, 40, 6, 5, "#d7e6f5", 1);
  }

  function sign() {
    return rect(30, 30, 4, 20, "#8d5a32", 1) +
      shape("M12 14 h40 v16 h-40 z", "#f4e2b0") +
      stroke("M12 14 h40 v16 h-40 z", "#c49a5a", 2) +
      stroke("M18 20 h16M18 25 h12", "#8d5a32", 1.6);
  }

  function rock() {
    return shape("M14 42 l6-16 8-6 10 4 10 6 4 12z", "#9aa8b8") +
      shape("M20 28 l8 14 h-10z", "#b7c3d0") +
      ell(26, 26, 3, 2, "#fff");
  }

  function house() {
    return houseBody(16, 28, 32, "#f4e2b0", "#e25b4a") + rect(22, 34, 7, 7, "#9fd0f2", 1);
  }

  function hometown() {
    return treeAt(14, 36, 1) + houseBody(28, 30, 24, "#f4e2b0", "#e25b4a") + circ(50, 16, 6, "#f6c445");
  }

  function school() {
    return rect(10, 28, 44, 20, "#f4e2b0", 2) +
      shape("M8 28 h48 l-24-14z", "#e25b4a") +
      rect(27, 34, 10, 14, "#8d5a32", 1) +
      stroke("M32 14 v-6", "#f0c14a", 2) + circ(32, 8, 2, "#f0c14a");
  }

  function shop() {
    return rect(12, 28, 40, 22, "#fff", 2) +
      shape("M10 28 h44 l-4-10 h-36z", "#e25b4a") +
      stroke("M20 18 v10M32 18 v10M44 18 v10", "#fff", 2) +
      rect(18, 34, 10, 16, "#9fd0f2", 1) + rect(34, 36, 12, 8, "#f6c445", 1);
  }

  function hospital() {
    return rect(14, 16, 36, 34, "#fff", 3) +
      shape("M28 24 h8 v6 h6 v8 h-6 v6 h-8 v-6 h-6 v-8 h6z", "#e25b4a");
  }

  function city() {
    return rect(10, 30, 14, 20, "#9fd0f2", 1) +
      rect(26, 18, 16, 32, "#3d8fd4", 1) +
      rect(44, 26, 12, 24, "#1f6fab", 1) +
      rect(30, 24, 3, 3, "#fff", 0) + rect(36, 24, 3, 3, "#fff", 0) +
      rect(30, 32, 3, 3, "#fff", 0) + rect(36, 32, 3, 3, "#fff", 0) +
      rect(30, 40, 3, 3, "#f6c445", 0);
  }

  function village() {
    return shape("M6 42 h52 v6 h-52z", "#8fbf72") +
      houseBody(8, 30, 16, "#f4e2b0", "#e25b4a") +
      houseBody(26, 28, 14, "#fff", "#3d8fd4") +
      houseBody(42, 32, 14, "#f4e2b0", "#f08a24");
  }

  function temple() {
    return shape("M8 28 h48 l-6-8 h-36z", "#e25b4a") +
      shape("M14 20 h36 l-5-7 h-26z", "#c4473a") +
      rect(16, 28, 32, 18, "#f4e2b0", 1) +
      rect(28, 32, 8, 14, "#8d5a32", 1) +
      stroke("M32 8 v6", "#f0c14a", 2);
  }

  function door() {
    return rect(18, 10, 28, 42, "#8d5a32", 3) +
      rect(22, 14, 20, 34, "#c48a58", 2) +
      circ(38, 32, 2, "#f0c14a");
  }

  function bridge() {
    return stroke("M8 36 q12-16 24 0 q12-16 24 0", "#8d5a32", 4) +
      stroke("M8 40 h48", "#3d8fd4", 4) +
      shape("M8 44 q12 8 24 0 q12 8 24 0 v6 q-12 8-24 0 q-12 8-24 0z", "#9fd0f2");
  }

  function factory() {
    return rect(8, 28, 28, 20, "#9aa8b8", 1) +
      rect(36, 34, 20, 14, "#7f8c9b", 1) +
      rect(14, 14, 6, 14, "#e25b4a", 1) + rect(24, 18, 6, 10, "#e25b4a", 1) +
      shape("M16 14 c2-6 6-6 4 0M26 18 c2-6 6-6 4 0", "#d7dee6");
  }

  function garden() {
    return ell(32, 46, 18, 6, "#8fbf72") +
      treeAt(22, 34, 0.9) + treeAt(40, 36, 0.8) +
      circ(30, 44, 2, "#e25b4a") + circ(36, 46, 2, "#f6c445") + circ(26, 48, 1.6, "#e36b86");
  }

  function road() {
    return shape("M22 8 h20 l8 48 h-36z", "#6b7280") +
      stroke("M32 14 v6M32 28 v6M32 42 v6", "#f6c445", 3);
  }

  function windowIcon() {
    return rect(14, 14, 36, 36, "#9fd0f2", 3) +
      stroke("M14 32 h36M32 14 v36", "#fff", 3) +
      stroke("M14 14 h36 v36 h-36 z", "#8d5a32", 3);
  }

  function bed() {
    return rect(10, 30, 44, 12, "#3d8fd4", 3) +
      rect(10, 22, 12, 12, "#fff", 3) +
      rect(8, 40, 4, 8, "#8d5a32", 1) + rect(50, 40, 4, 8, "#8d5a32", 1);
  }

  function lamp() {
    return shape("M22 30 h20 l4-12 h-28z", "#f6c445") +
      stroke("M32 30 v12", "#8d5a32", 2) +
      ell(32, 44, 10, 3, "#8d5a32") +
      stroke("M32 16 v-6M24 18 l-4-4M40 18 l4-4", "#f0b429", 1.6);
  }

  function sun() {
    return circ(32, 32, 12, "#f6c445") +
      stroke("M32 10 v6M32 48 v6M10 32 h6M48 32 h6M16 16 l4 4M44 44 l4 4M16 48 l4-4M44 16 l4 4", "#f0b429", 2.4);
  }

  function moon() {
    return shape("M36 12c-10 2-16 12-14 22 2 8 10 14 18 14-8 2-18-2-22-10-6-12 2-26 18-26z", "#f6e7a8");
  }

  function star() {
    return shape("M32 8 l5 14 14 1-11 9 4 14-12-8-12 8 4-14-11-9 14-1z", "#f6c445");
  }

  function cloud() {
    return ell(26, 36, 12, 9, "#fff") + ell(40, 34, 12, 10, "#fff") + ell(32, 28, 10, 8, "#e7eef5");
  }

  function rain() {
    return cloud() + stroke("M22 46 l-3 8M32 46 l-3 8M42 46 l-3 8", "#3d8fd4", 2.2);
  }

  function snow() {
    return cloud() +
      stroke("M22 48 v6M19 51 h6M24 46 l-4 8M26 46 l-4 8M32 48 v6M40 48 v6", "#9fd0f2", 1.6);
  }

  function wind() {
    return stroke("M12 24 h28 c6 0 8 6 2 6 h-8M14 34 h32 c6 0 8 6 2 6 h-10M18 44 h20", "#7eb6e0", 3);
  }

  function mountain() {
    return shape("M6 50 L24 18 L34 36 L42 24 L58 50 Z", "#7f8c9b") +
      shape("M24 18 l6 10 4-6z", "#fff");
  }

  function water() {
    return stroke("M10 26c6 6 10 6 16 0s10-6 16 0 10 6 16 0", "#3d8fd4", 3) +
      stroke("M10 38c6 6 10 6 16 0s10-6 16 0 10 6 16 0", "#1f6fab", 3);
  }

  function fire() {
    return shape("M32 8c8 10 6 16 2 20 6-2 12 4 12 12 0 10-8 16-14 16s-14-6-14-16c0-6 4-10 6-14-2 4-2 8-2 8 2-8 6-16 10-26z", "#f08a24") +
      shape("M32 28c4 6 2 10 0 12 3 0 6 3 6 6 0 4-3 6-6 6s-6-3-6-7c0-3 2-5 3-7-1 2-1 4-1 4 1-4 2-8 4-14z", "#f6c445");
  }

  function tree() {
    return treeAt(32, 34, 1.7);
  }

  function flower() {
    return circ(32, 30, 6, "#f6c445") +
      circ(32, 16, 6, "#e36b86") + circ(18, 30, 6, "#e36b86") + circ(46, 30, 6, "#e36b86") +
      circ(22, 20, 6, "#f3a0b0") + circ(42, 20, 6, "#f3a0b0") +
      stroke("M32 36 v16", "#3aaa6a", 2.4) +
      shape("M32 44 q-8 2-6 8M32 48 q8 2 8 8", "#3aaa6a");
  }

  function leaf() {
    return shape("M18 46c0-18 14-30 32-32-2 18-14 32-32 32z", "#3aaa6a") +
      stroke("M22 42 C30 34 40 26 48 16", "#2e9460", 1.6);
  }

  function field() {
    return ell(32, 40, 20, 10, "#e8c56b") +
      stroke("M16 40 q4-10 0-16M24 38 q4-12 0-18M32 38 q4-12 0-20M40 38 q4-12 0-18M48 40 q4-10 0-16", "#e2a93b", 2);
  }

  function lightning() {
    return shape("M36 6 L18 36 h12 L26 58 L48 26 H34 Z", "#f6c445");
  }

  function tiger() {
    return ell(36, 40, 16, 11, "#f08a24") +
      circ(18, 36, 9, "#f08a24") +
      shape("M10 30 l6-8 4 6z", "#f08a24") + shape("M18 28 l5-8 3 7z", "#f08a24") +
      shape("M12 30 l4-4 2 3z", "#f6c7a4") +
      stroke("M28 34 q5 2 0 7M36 32 q5 3 0 8M44 35 q4 2 0 6", "#243044", 2) +
      circ(15, 36, 1.2, "#243044") + circ(21, 35, 1.2, "#243044") +
      ell(14, 39, 3.2, 2, "#fff") + circ(13, 39, 1.1, "#243044") +
      stroke("M50 34 q10-10 4 6", "#f08a24", 3) +
      rect(26, 48, 5, 7, "#f08a24", 2) + rect(40, 48, 5, 7, "#f08a24", 2);
  }

  function mouse() {
    return ell(34, 40, 14, 11, "#c5ccd6") +
      circ(20, 36, 8, "#d5dbe3") +
      ell(14, 26, 5, 6, "#d5dbe3") + ell(24, 25, 5, 6, "#d5dbe3") +
      ell(14, 26, 2.4, 3.4, "#f3a0b0") + ell(24, 25, 2.4, 3.4, "#f3a0b0") +
      circ(17, 36, 1.1, "#243044") + circ(23, 35, 1.1, "#243044") +
      circ(19, 39, 1.2, "#e36b86") +
      stroke("M46 38 q12 10 2 16", "#c5ccd6", 2.4) +
      ell(28, 50, 4, 2, "#c5ccd6") + ell(40, 50, 4, 2, "#c5ccd6");
  }

  function dog() {
    return ell(36, 40, 15, 11, "#c48a58") +
      circ(18, 36, 9, "#c48a58") +
      shape("M10 32 l4-10 6 6z", "#8d5a32") + shape("M20 30 l6-8 2 8z", "#8d5a32") +
      circ(15, 36, 1.2, "#243044") + circ(21, 35, 1.2, "#243044") +
      ell(16, 40, 3, 2,2, "#f6c7a4") + circ(15, 40, 1.2, "#243044") +
      stroke("M48 36 q8 8-2 12", "#c48a58", 3) +
      rect(26, 48, 5, 7, "#c48a58", 2) + rect(40, 48, 5, 7, "#c48a58", 2);
  }

  function cat() {
    return ell(36, 42, 14, 10, "#f0a030") +
      circ(20, 36, 9, "#f0a030") +
      shape("M12 30 l4-10 5 7z", "#f0a030") + shape("M22 28 l6-9 2 9z", "#f0a030") +
      shape("M14 28 l2-4 2 3z", "#f3a0b0") +
      circ(17, 36, 1.3, "#243044") + circ(23, 35, 1.3, "#243044") +
      circ(19, 39, 1.1, "#e36b86") +
      stroke("M14 38 h-4M24 38 h4M16 41 h-3M23 41 h3", "#243044", 1) +
      stroke("M48 40 q10-2 6 8", "#f0a030", 2.4);
  }

  function bird() {
    return shape("M18 36c8-2 14-10 16-18 6 8 16 10 20 8-8 4-10 10-8 16-8-2-16 0-22 6 2-6-2-10-6-12z", "#3d8fd4") +
      shape("M20 34c6 2 10 8 8 12-6-2-12-2-16 2 2-6 2-10 8-14z", "#1f6fab") +
      circ(40, 24, 1.3, "#243044") + shape("M44 26 l8 2-8 2z", "#f08a24");
  }

  function fish() {
    return ell(30, 34, 16, 9, "#3d8fd4") +
      shape("M44 34 l12-8 v16z", "#1f6fab") +
      circ(20, 32, 1.6, "#243044") + circ(21, 31, 0.6, "#fff") +
      stroke("M24 34 h12", "#9fd0f2", 2) +
      shape("M28 24 l4 6-6 1z", "#1f6fab");
  }

  function horse() {
    return ell(34, 40, 16, 10, "#8d5a32") +
      shape("M16 38 c0-10 6-16 10-16 c2 4 2 8 0 12z", "#8d5a32") +
      shape("M18 22 c4-8 10-6 8 2z", "#243044") +
      circ(20, 32, 1.2, "#243044") +
      rect(22, 46, 4, 8, "#8d5a32", 1) + rect(30, 46, 4, 8, "#8d5a32", 1) +
      rect(40, 46, 4, 8, "#6b4426", 1) + rect(46, 46, 4, 8, "#6b4426", 1) +
      stroke("M50 36 q8 4 4 10", "#243044", 2);
  }

  function cow() {
    return ell(34, 40, 16, 12, "#f4f7fb") +
      ell(16, 36, 8, 7, "#f4f7fb") +
      shape("M10 30 l3-7 4 4z", "#e7eef5") + shape("M18 28 l5-6 2 6z", "#e7eef5") +
      circ(13, 36, 1.2, "#243044") + ell(12, 40, 3, 2, "#f3a0b0") +
      ell(28, 36, 4, 5, "#9aa8b8") + ell(40, 34, 3, 4, "#9aa8b8") +
      rect(24, 48, 5, 7, "#e7eef5", 1) + rect(40, 48, 5, 7, "#e7eef5", 1);
  }

  function pig() {
    return ell(34, 38, 16, 12, "#f3a0b0") +
      circ(18, 36, 8, "#f3a0b0") +
      ell(12, 38, 4, 3, "#f7c2cc") + circ(11, 37, 1, "#e36b86") + circ(14, 37, 1, "#e36b86") +
      circ(16, 34, 1.1, "#243044") +
      shape("M12 30 l3-5 3 4z", "#e36b86") +
      stroke("M48 36 q8 6 0 10", "#e36b86", 2) +
      rect(24, 48, 4, 6, "#f3a0b0", 1) + rect(40, 48, 4, 6, "#f3a0b0", 1);
  }

  function rabbit() {
    return ell(34, 42, 13, 10, "#fff") +
      circ(22, 38, 8, "#fff") +
      shape("M16 30 l2-16 5 12z", "#fff") + shape("M24 28 l3-16 4 14z", "#fff") +
      shape("M17 26 l1-8 2 7z", "#f3a0b0") +
      circ(19, 38, 1.1, "#243044") + circ(25, 37, 1.1, "#243044") +
      circ(21, 41, 1.2, "#f3a0b0") +
      circ(46, 44, 4, "#fff");
  }

  function chicken() {
    return ell(34, 40, 14, 11, "#f6c445") +
      circ(18, 36, 8, "#f6c445") +
      shape("M12 36 l-8 2 8 3z", "#f08a24") +
      circ(16, 34, 1.2, "#243044") +
      shape("M14 20 l4 8 4-6 4 6 3-8-7 2z", "#e25b4a") +
      shape("M30 48 l3 8 4-8z", "#f08a24") + shape("M38 48 l3 8 4-8z", "#f08a24");
  }

  function snake() {
    return stroke("M10 40c8-16 12 8 20-2s8 14 18 0 6-8 8-2", "#3aaa6a", 6) +
      circ(14, 34, 2, "#243044") + stroke("M18 32 q4-4 2 2", "#e25b4a", 1.4);
  }

  function dragon() {
    return stroke("M12 42c8-8 8 6 16-2s6 10 14 0 8-14 12-8", "#3aaa6a", 5) +
      circ(16, 36, 7, "#3aaa6a") +
      circ(14, 35, 1.2, "#243044") + shape("M20 36 l8 1-8 3z", "#e25b4a") +
      shape("M12 30 l3-8 4 6z", "#2e9460") +
      stroke("M40 28 l4-8M48 26 l2-8M44 34 l6-4", "#f08a24", 2);
  }

  function bear() {
    return ell(34, 42, 15, 12, "#8d5a32") +
      circ(22, 32, 10, "#8d5a32") +
      circ(14, 24, 4, "#8d5a32") + circ(28, 22, 4, "#8d5a32") +
      circ(14, 24, 2, "#f3a0b0") + circ(28, 22, 2, "#f3a0b0") +
      ell(20, 34, 4, 3, "#f6c7a4") + circ(20, 34, 1.4, "#243044") +
      circ(17, 30, 1.2, "#243044") + circ(24, 29, 1.2, "#243044") +
      ell(30, 48, 5, 3, "#6b4426") + ell(42, 48, 5, 3, "#6b4426");
  }

  function monkey() {
    return ell(34, 42, 13, 11, "#c48a58") +
      circ(22, 32, 9, "#c48a58") +
      circ(12, 30, 4, "#c48a58") + circ(28, 26, 4, "#c48a58") +
      ell(20, 34, 5, 4, "#f6c7a4") +
      circ(18, 32, 1.2, "#243044") + circ(24, 31, 1.2, "#243044") +
      stroke("M46 30 q10 16-2 20", "#c48a58", 3);
  }

  function sheep() {
    return circ(24, 36, 6, "#fff") + circ(32, 34, 7, "#fff") + circ(40, 36, 6, "#fff") +
      circ(28, 42, 7, "#fff") + circ(38, 42, 6, "#fff") +
      ell(16, 40, 6, 5, "#f4f7fb") + circ(14, 38, 1, "#243044") +
      rect(26, 48, 4, 6, "#243044", 1) + rect(38, 48, 4, 6, "#243044", 1);
  }

  function bug() {
    return ell(32, 36, 12, 14, "#f6c445") +
      ell(32, 22, 7, 6, "#243044") +
      circ(28, 20, 1.2, "#fff") + circ(36, 20, 1.2, "#fff") +
      stroke("M20 28 l-8-6M18 36 h-10M20 44 l-8 6M44 28 l8-6M46 36 h10M44 44 l8 6", "#243044", 1.8) +
      stroke("M32 24 v20", "#e2a93b", 1.4);
  }

  function bookIcon() {
    return rect(12, 14, 18, 36, "#3d8fd4", 2) + rect(30, 14, 20, 36, "#e25b4a", 2) +
      stroke("M30 14 v36", "#fff", 2) +
      stroke("M17 22 h8M17 28 h8M36 22 h8M36 28 h8", "#fff", 1.6);
  }

  function pen() {
    return shape("M40 8 l10 10-22 28-12 4 4-14z", "#3d8fd4") +
      shape("M40 8 l10 10-6 2-6-8z", "#1f6fab") +
      shape("M16 42 l4 4 4-8z", "#f6c445");
  }

  function car() {
    return shape("M10 36 h44 v10 h-44z", "#e25b4a") +
      shape("M16 36 l6-12 h16 l8 12z", "#e25b4a") +
      shape("M22 28 h8 v8 h-8z", "#9fd0f2") + shape("M34 26 h10 v10 h-10z", "#9fd0f2") +
      circ(18, 48, 5, "#243044") + circ(46, 48, 5, "#243044") +
      circ(18, 48, 2, "#c0ccd8") + circ(46, 48, 2, "#c0ccd8");
  }

  function bus() {
    return rect(10, 16, 44, 30, "#f6c445", 4) +
      rect(16, 22, 8, 8, "#9fd0f2", 1) + rect(28, 22, 8, 8, "#9fd0f2", 1) + rect(40, 22, 8, 8, "#9fd0f2", 1) +
      circ(20, 48, 4, "#243044") + circ(46, 48, 4, "#243044");
  }

  function boat() {
    return shape("M10 36 h40 l-6 12 h-28z", "#3d8fd4") +
      stroke("M32 36 V16", "#8d5a32", 2) +
      shape("M32 16 l16 12 h-16z", "#fff");
  }

  function plane() {
    return shape("M8 36 l28-8 16-10 4 4-14 8 6 16-6 2-6-14-10 4z", "#9fd0f2") +
      shape("M36 18 l8 4-10 4z", "#3d8fd4");
  }

  function phone() {
    return rect(22, 8, 20, 48, "#243044", 4) +
      rect(24, 12, 16, 34, "#9fd0f2", 1) +
      circ(32, 50, 2, "#fff");
  }

  function computer() {
    return rect(12, 14, 40, 26, "#3d8fd4", 2) +
      rect(16, 18, 32, 18, "#e7f3fb", 1) +
      rect(28, 40, 8, 6, "#9aa8b8", 1) +
      rect(20, 46, 24, 4, "#9aa8b8", 1);
  }

  function money() {
    return ell(32, 34, 18, 14, "#3aaa6a") +
      ell(32, 34, 12, 12, "#e5f6ea") +
      stroke("M32 26 v16M28 30c0-2 8-2 8 2s-8 2-8 4 8 2 8 0", "#2e9460", 2);
  }

  function bowl() {
    return shape("M12 28 h40 l-4 16c-1 6-8 8-16 8s-15-2-16-8z", "#f4e2b0") +
      ell(32, 28, 20, 5, "#fff") +
      ell(32, 28, 12, 3, "#f6c445") +
      stroke("M26 16 q2 4-1 6M32 14 q2 4-1 6M38 16 q2 4-1 6", "#c0ccd8", 1.4);
  }

  function tea() {
    return shape("M18 24 h24 v14c0 8-5 12-12 12s-12-4-12-12z", "#3aaa6a") +
      stroke("M42 28 h6 v8 c0 4-4 6-6 4", "#8d5a32", 2) +
      stroke("M24 18 q2 3-1 4M30 16 q2 3-1 4M36 18 q2 3-1 4", "#c0ccd8", 1.4);
  }

  function cup() {
    return shape("M20 18 h22 l-2 26c0 4-4 6-9 6s-9-2-9-6z", "#e25b4a") +
      ell(31, 18, 11, 3, "#ffd0c8") +
      stroke("M42 24 h6 v6 c0 4-4 6-6 3", "#c4473a", 2);
  }

  function chair() {
    return rect(16, 16, 8, 28, "#8d5a32", 2) +
      rect(14, 26, 34, 7, "#c48a58", 2) +
      rect(18, 33, 5, 16, "#8d5a32", 1) +
      rect(38, 33, 5, 16, "#8d5a32", 1);
  }

  function table() {
    return rect(8, 24, 48, 8, "#c48a58", 2) +
      rect(14, 32, 6, 16, "#8d5a32", 1) +
      rect(44, 32, 6, 16, "#8d5a32", 1);
  }

  function bottle() {
    return rect(27, 8, 10, 10, "#b9ddf5", 2) +
      shape("M22 18 h20 l4 8 v20 c0 5-5 8-14 8s-14-3-14-8 v-20z", "#3d8fd4") +
      ell(32, 28, 10, 3, "#d7eef8");
  }

  function chopsticks() {
    return ell(32, 46, 16, 7, "#f4e2b0") +
      stroke("M24 12 l6 30M36 10 l8 32", "#8d5a32", 3.2);
  }

  function sentence() {
    return rect(12, 12, 40, 40, "#fff", 4) +
      stroke("M12 12 h40 v40 h-40 z", "#3d8fd4", 2.4) +
      stroke("M20 24 h24M20 32 h20M20 40 h16", "#7f8c9b", 2.2);
  }

  function example() {
    return rect(14, 10, 36, 44, "#fff8dc", 4) +
      stroke("M22 24 l5 5 10-12", "#2f9e5a", 3) +
      stroke("M22 40 h18", "#c48a58", 2.4);
  }

  function height() {
    return person({ x: 24, y: 46, s: 0.72, shirt: "#3d8fd4" }) +
      rect(42, 12, 8, 40, "#f4e2b0", 2) +
      stroke("M42 18 h10M42 28 h7M42 38 h10M42 48 h7", "#8d5a32", 1.6);
  }

  function appearance() {
    return ell(32, 34, 16, 20, "#e7f3fb") +
      stroke("M16 34 a16 20 0 1 0 32 0 a16 20 0 1 0 -32 0", "#8aa0b4", 3) +
      circ(32, 30, 6, "#f6c7a4") +
      stroke("M28 34c1.4 2 6 2 8 0", "#d48474", 1.3) +
      circ(29, 28, 1, "#243044") + circ(35, 28, 1, "#243044");
  }

  function dumpling() {
    return shape("M10 36c2-16 10-22 22-22s20 6 22 22c-6 10-14 12-22 12s-16-2-22-12z", "#f6e2b8") +
      stroke("M22 32 q5 6 0 10M32 30 q5 8 0 12M42 32 q4 6 0 10", "#e2c48a", 1.6) +
      shape("M30 14 q8-10 12-2 q-8 2-12 2z", "#3aaa6a");
  }

  function sand() {
    return shape("M8 26 h48 l-10 26 h-28z", "#e6c98a") +
      circ(24, 36, 2.2, "#c4a15a") + circ(34, 42, 2.2, "#f3ddaa") + circ(42, 34, 2, "#c4a15a");
  }

  function seed() {
    return shape("M34 10c12 10 14 24 6 36-8 6-18 2-22-8-6-14 2-24 16-28z", "#6b8f3a") +
      stroke("M32 18 c4 8 4 16 0 26", "#2e9460", 2);
  }

  function courtyard() {
    return rect(8, 16, 48, 36, "#f4e2b0", 2) +
      rect(16, 26, 32, 18, "#8fbf72", 2) +
      rect(28, 36, 8, 16, "#8d5a32", 1) +
      treeAt(16, 30, 0.5);
  }

  function plate() {
    return ell(32, 36, 20, 8, "#f4f7fb") +
      ell(32, 34, 14, 5, "#d7e6f5") +
      stroke("M12 36 a20 8 0 1 0 40 0", "#9bb0c4", 2);
  }

  function box() {
    return shape("M14 24 l18-10 18 10 v22 l-18 10-18-10z", "#e2b15a") +
      shape("M14 24 l18 10 18-10-18-10z", "#f0c56e") +
      stroke("M32 34 v22", "#c48a3a", 2);
  }

  function wheel() {
    return circ(32, 32, 16, "#d7dee6") +
      circ(32, 32, 5, "#8d5a32") +
      stroke("M32 16 v10M32 38 v10M16 32 h10M38 32 h10M20 20 l7 7M37 37 l7 7M44 20 l-7 7M27 37 l-7 7", "#243044", 2) +
      stroke("M16 32 a16 16 0 1 0 32 0 a16 16 0 1 0 -32 0", "#243044", 3);
  }

  function scissors() {
    return circ(22, 44, 6, "#d7dee6") + circ(42, 44, 6, "#d7dee6") +
      stroke("M22 38 L40 16M42 38 L24 16", "#9aa8b8", 3) +
      circ(22, 44, 2, "#fff") + circ(42, 44, 2, "#fff");
  }

  function fork() {
    return stroke("M32 28 v22", "#9aa8b8", 3) +
      stroke("M24 12 v12M32 10 v14M40 12 v12", "#9aa8b8", 3) +
      stroke("M24 22 q8 6 16 0", "#9aa8b8", 3);
  }

  function spoon() {
    return ell(32, 20, 10, 12, "#d7dee6") +
      stroke("M32 30 v22", "#9aa8b8", 3) +
      ell(32, 20, 5, 6, "#fff");
  }

  function fan() {
    return shape("M32 50 L12 24 Q32 8 52 24 Z", "#e25b4a") +
      stroke("M32 50 L22 26M32 50 L32 16M32 50 L42 26", "#f6c445", 1.6) +
      circ(32, 50, 3, "#8d5a32");
  }

  function comb() {
    return shape("M14 22 h36 v8 h-36z", "#e25b4a") +
      stroke("M18 30 v16M24 30 v16M30 30 v16M36 30 v16M42 30 v16", "#c4473a", 2);
  }

  function brush() {
    return rect(28, 10, 8, 22, "#8d5a32", 2) +
      shape("M24 32 h16 l-2 16 h-12z", "#3d8fd4") +
      stroke("M26 44 h12", "#1f6fab", 2);
  }

  function lion() {
    return circ(32, 34, 16, "#e2a93b") +
      circ(32, 34, 10, "#f6c445") +
      circ(28, 32, 1.4, "#243044") + circ(36, 32, 1.4, "#243044") +
      shape("M26 38 h12 l-2 4 h-8z", "#fff") +
      circ(32, 40, 1.6, "#243044");
  }

  function shadow() {
    return person({ x: 28, y: 40, s: 0.8, shirt: "#3d8fd4" }) +
      ell(44, 50, 12, 4, "#9aa8b8");
  }

  function middle() {
    return circ(32, 32, 18, "#fde8e8") +
      circ(32, 32, 11, "#f6c445") +
      circ(32, 32, 4, "#e25b4a");
  }

  function blanket() {
    return rect(10, 28, 44, 18, "#3d8fd4", 4) +
      rect(10, 22, 16, 12, "#fff", 3) +
      stroke("M26 34 q6 4 12 0 q6 4 12 0", "#9fd0f2", 2);
  }

  function belly() {
    return ell(32, 38, 16, 14, "#f6c7a4") +
      circ(32, 22, 8, "#f6c7a4") +
      circ(29, 21, 1.1, "#243044") + circ(35, 21, 1.1, "#243044") +
      stroke("M29 25c1 1.4 5 1.4 6 0", "#d48474", 1.2) +
      ell(32, 40, 3, 4, "#f3b0a4");
  }

  function beard() {
    return circ(32, 24, 10, "#f6c7a4") +
      shape("M20 28c2 14 8 20 12 20s10-6 12-20c-4 6-8 8-12 8s-8-2-12-8z", "#3c2a22") +
      circ(28, 22, 1.2, "#243044") + circ(36, 22, 1.2, "#243044") +
      stroke("M28 28c1.4 1.6 6 1.6 8 0", "#d48474", 1.2);
  }

  function nose() {
    return circ(32, 28, 14, "#f6c7a4") +
      shape("M32 22 v10 l-5 4 h10 l-5-4z", "#e0a878") +
      circ(27, 24, 1.3, "#243044") + circ(37, 24, 1.3, "#243044") +
      stroke("M27 34c2 2 8 2 10 0", "#d48474", 1.3);
  }

  function bullet() {
    return shape("M26 14 h12 v8 h-12z", "#f0c14a") +
      shape("M24 22 h16 v20 c0 4-4 8-8 8s-8-4-8-8z", "#c48a58") +
      stroke("M24 28 h16M24 34 h16", "#8d5a32", 1.4);
  }

  function elephant() {
    return ell(34, 36, 16, 12, "#b7c3d0") +
      circ(18, 30, 9, "#b7c3d0") +
      shape("M14 32 q-8 10 0 18", "#9aa8b8") +
      shape("M12 24 l4-8 5 5z", "#b7c3d0") +
      circ(16, 28, 1.3, "#243044") +
      rect(28, 44, 5, 8, "#9aa8b8", 1) + rect(40, 44, 5, 8, "#9aa8b8", 1);
  }

  function toilet() {
    return shape("M18 16 h28 v10 h-28z", "#d7dee6") +
      ell(32, 38, 16, 12, "#f4f7fb") +
      ell(32, 38, 8, 6, "#9fd0f2") +
      stroke("M18 16 h28 v10 h-28 z", "#9aa8b8", 2);
  }

  function glasses() {
    return stroke("M10 30 h8", "#243044", 2) +
      stroke("M14 28 h12 v12 h-12 z", "#3d8fd4", 3) +
      stroke("M38 28 h12 v12 h-12 z", "#3d8fd4", 3) +
      stroke("M26 32 h12", "#243044", 2) +
      stroke("M50 30 h6", "#243044", 2);
  }

  function mirror() {
    return shape("M20 10 h24 a6 6 0 0 1 6 6 v28 a6 6 0 0 1 -6 6 h-24 a6 6 0 0 1 -6 -6 v-28 a6 6 0 0 1 6 -6z", "#d7eefb") +
      stroke("M20 10 h24 a6 6 0 0 1 6 6 v28 a6 6 0 0 1 -6 6 h-24 a6 6 0 0 1 -6 -6 v-28 a6 6 0 0 1 6 -6z", "#7eb6d6", 2.4) +
      stroke("M28 20 q8 8 0 16", "#fff", 3);
  }

  function watch() {
    return stroke("M26 14 h12 v8 h-12 z", "#c48a58", 3) +
      circ(32, 36, 14, "#243044") +
      circ(32, 36, 11, "#f4f7fb") +
      stroke("M32 36 V28", "#e25b4a", 2) +
      stroke("M32 36 L38 40", "#243044", 2) +
      stroke("M26 48 h12 v6 h-12 z", "#c48a58", 3);
  }

  function chess() {
    return rect(10, 42, 44, 8, "#d7b07a", 2) +
      stroke("M10 42 h44M10 46 h44M18 42 v8M28 42 v8M38 42 v8M48 42 v8", "#c49a5a", 1) +
      shape("M30 42 v-6 h-8 l6-8 4 3 5-10 5 10 4-3 6 8 h-8 v6z", "#243044");
  }

  function card() {
    return rect(14, 10, 36, 44, "#fff", 4) +
      stroke("M14 10 h36 v44 h-36 z", "#3d8fd4", 2.4) +
      rect(20, 18, 24, 14, "#f6c445", 2) +
      stroke("M20 40 h24", "#9bb0c4", 2);
  }

  function clothes() {
    return shape("M24 14 l8 6 8-6 10 8-6 4v24 h-24 v-24 l-6-4z", "#3d8fd4") +
      shape("M30 20 v8 h4 v-8", "#9fd0f2");
  }

  function shoe() {
    return shape("M12 36c8-8 16-8 22-2 l12 2 v8 h-36c-2 0-4-2-2-6z", "#e25b4a") +
      stroke("M28 32 q4 2 8 0", "#c4473a", 1.6);
  }

  function hat() {
    return ell(32, 40, 18, 5, "#3d8fd4") +
      shape("M20 40c2-14 6-20 12-20s10 6 12 20z", "#3d8fd4") +
      rect(22, 28, 20, 4, "#e25b4a", 1);
  }

  function key() {
    return circ(24, 26, 8, "#f0c14a") + circ(24, 26, 3, "#fffaf0") +
      rect(30, 24, 20, 4, "#f0c14a", 1) + rect(42, 28, 4, 6, "#f0c14a", 1) + rect(36, 28, 4, 4, "#f0c14a", 1);
  }

  function gift() {
    return rect(14, 28, 36, 22, "#e25b4a", 2) +
      rect(14, 22, 36, 8, "#c4473a", 1) +
      rect(29, 22, 6, 28, "#f6c445", 1) +
      stroke("M32 22 c-6-10-16-6-8 2M32 22 c6-10 16-6 8 2", "#f6c445", 2);
  }

  function ball() {
    return circ(32, 32, 16, "#f4f7fb") +
      stroke("M16 32 h32M32 16 c-8 8-8 24 0 32M32 16 c8 8 8 24 0 32", "#3d8fd4", 1.6);
  }

  function music() {
    return circ(22, 44, 6, "#7d6ad4") + circ(42, 38, 6, "#7d6ad4") +
      rect(26, 16, 4, 28, "#7d6ad4", 1) + rect(46, 12, 4, 26, "#7d6ad4", 1) +
      shape("M30 16 h16 v8 h-16z", "#7d6ad4");
  }

  function letter() {
    return rect(10, 16, 44, 32, "#fff", 2) +
      shape("M10 16 l22 18 22-18", "#e25b4a") +
      stroke("M10 48 l16-14M54 48 l-16-14", "#f4e2b0", 2);
  }

  function medicine() {
    return rect(26, 10, 12, 8, "#e25b4a", 2) +
      rect(18, 18, 28, 32, "#fff", 4) +
      stroke("M18 18 h28 v32 h-28 z", "#3d8fd4", 2) +
      shape("M29 30 h6 v4 h4 v6 h-4 v4 h-6 v-4 h-4 v-6 h4z", "#e25b4a");
  }

  function flag() {
    return stroke("M16 10 v44", "#8d5a32", 3) +
      shape("M18 12 h30 l-6 8 6 8 h-30z", "#e25b4a") +
      circ(30, 20, 3, "#f6c445");
  }

  function earth() {
    return circ(32, 32, 18, "#3d8fd4") +
      shape("M20 24c6 2 8 6 6 10-4 2-2 8 2 10 4-6 10-6 14-2-2 8-10 12-18 10-10-2-16-10-14-20 4 0 6-4 10-8z", "#3aaa6a") +
      ell(40, 28, 5, 3, "#8fbf72");
  }

  function bag() {
    return shape("M18 28 h28 l-3 20 h-22z", "#c48a58") +
      shape("M18 28 h28 l-2 8 h-24z", "#a56b3c") +
      stroke("M24 28 c0-10 16-10 16 0", "#8d5a32", 2.6) +
      circ(32, 38, 2, "#f0c14a");
  }

  function knife() {
    return shape("M18 46 L40 14 c4-6 10-4 8 2 L30 46z", "#d7dee6") +
      rect(16, 44, 16, 8, "#8d5a32", 2);
  }

  function camera() {
    return rect(10, 20, 44, 28, "#243044", 4) +
      shape("M22 20 l4-6 h12 l4 6z", "#243044") +
      circ(32, 34, 8, "#3d8fd4") + circ(32, 34, 4, "#9fd0f2");
  }

  function tv() {
    return rect(10, 14, 44, 30, "#243044", 3) +
      rect(14, 18, 36, 22, "#9fd0f2", 1) +
      stroke("M24 48 l8-4M40 48 l-8-4", "#9aa8b8", 2);
  }

  function light() {
    return circ(32, 28, 12, "#f6c445") +
      rect(27, 40, 10, 6, "#c0ccd8", 1) +
      rect(29, 46, 6, 4, "#9aa8b8", 1) +
      stroke("M32 10 v4M16 16 l3 3M48 16 l-3 3M12 28 h4M48 28 h4", "#f0b429", 2);
  }

  function umbrella() {
    return shape("M10 34c0-14 10-22 22-22s22 8 22 22z", "#e25b4a") +
      stroke("M32 12 v30", "#243044", 2) +
      stroke("M32 42 q8 6 8 0", "#243044", 2) +
      stroke("M20 34 v-8M32 30 v-10M44 34 v-8", "#c4473a", 1.4);
  }

  function bike() {
    return circ(18, 42, 10, "none") +
      stroke("M8 42 a10 10 0 1 0 20 0 a10 10 0 1 0 -20 0", "#243044", 2.4) +
      stroke("M38 42 a10 10 0 1 0 20 0 a10 10 0 1 0 -20 0", "#243044", 2.4) +
      stroke("M18 42 l10-16 h12 l8 16M28 26 l8 16", "#3d8fd4", 2.4);
  }

  function train() {
    return rect(14, 16, 30, 32, "#e25b4a", 6) +
      rect(20, 22, 18, 10, "#9fd0f2", 2) +
      circ(24, 40, 3, "#f6c445") + circ(34, 40, 3, "#f6c445") +
      rect(44, 24, 8, 16, "#c4473a", 2) +
      stroke("M8 50 h48", "#9aa8b8", 3);
  }

  function tool() {
    return shape("M40 10c6 6 4 14-2 16l-16 16c-2 2-6 2-8 0s-2-6 0-8l16-16c2-6 10-8 10-8z", "#9aa8b8") +
      rect(14, 40, 16, 6, "#8d5a32", 1);
  }

  function egg() {
    return shape("M32 10c10 0 16 14 16 24s-8 18-16 18-16-8-16-18 6-24 16-24z", "#fff") +
      stroke("M32 10c10 0 16 14 16 24s-8 18-16 18-16-8-16-18 6-24 16-24z", "#e7d3a8", 2);
  }

  function fruit() {
    return circ(28, 36, 12, "#e25b4a") + circ(40, 34, 11, "#3aaa6a") +
      shape("M34 22 q4-8 2-12", "#2e9460") + ell(36, 16, 5, 2.4, "#3aaa6a");
  }

  function vegetable() {
    return shape("M32 20c8 2 14 12 12 24-8 2-20 0-24-8-4-10 4-18 12-16z", "#f08a24") +
      shape("M30 22c-2-10 4-14 8-12-2 4-2 8 0 12z", "#3aaa6a");
  }

  function rice() {
    return bowl() + ell(26, 26, 2, 3, "#fff") + ell(32, 24, 2, 3, "#fff") + ell(38, 26, 2, 3, "#fff");
  }

  function bread() {
    return shape("M14 36c0-10 8-16 18-16s18 6 18 16v8h-36z", "#e2a93b") +
      stroke("M22 30 q4-4 8 0M34 30 q4-4 8 0", "#c48a3a", 1.6);
  }

  function cake() {
    return shape("M16 40 h32 l-3 12 h-26z", "#f3a0b0") +
      shape("M14 34 h36 l-2 6 h-32z", "#f6c445") +
      rect(30, 22, 4, 12, "#e25b4a", 1) +
      shape("M32 16 l2 4 -2 1 -2-1z", "#f08a24");
  }

  function hand() {
    return shape("M24 36 v-8 a3 3 0 0 1 6 0 v8M30 34 v-14 a3 3 0 0 1 6 0 v16M36 36 v-10 a3 3 0 0 1 6 0 v14c0 8-6 14-14 14 h-6 c-6 0-10-4-10-10 v-8 a3 3 0 0 1 6 0 v6", "#f6c7a4");
  }

  function eye() {
    return seeIcon();
  }

  function ear() {
    return hear();
  }

  function mouth() {
    return shape("M16 28c0-6 32-6 32 0 0 12-6 20-16 20s-16-8-16-20z", "#e25b4a") +
      shape("M20 30c2 8 22 8 24 0", "#f3a0b0") + rect(22, 36, 20, 4, "#fff", 1);
  }

  function head() {
    return person({ x: 32, y: 48, s: 1.15, shirt: "#3d8fd4" });
  }

  function foot() {
    return shoe();
  }

  function map() {
    return rect(12, 14, 40, 36, "#e7f3fb", 2) +
      shape("M20 44 l8-20 6 10 8-16 6 8", "#3aaa6a") +
      circ(42, 26, 3, "#e25b4a");
  }

  function danger() {
    return shape("M32 8 l22 40 h-44z", "#f6c445") +
      stroke("M32 8 l22 40 h-44z", "#e2a93b", 2) +
      rect(30, 22, 4, 12, "#243044", 1) + circ(32, 40, 2, "#243044");
  }

  function safe() {
    return shape("M32 8 l18 6 v14c0 12-8 20-18 24-10-4-18-12-18-24v-14z", "#3aaa6a") +
      stroke("M22 32 l6 6 12-14", "#fff", 3);
  }

  function night() {
    return rect(8, 8, 48, 48, "#1f3b5b", 8) + moon() + circ(16, 18, 1.4, "#fff") + circ(46, 40, 1.2, "#fff");
  }

  function morning() {
    return shape("M8 40 h48 v8 h-48z", "#8fbf72") +
      shape("M8 40c8-16 40-16 48 0z", "#f6c445") +
      circ(32, 28, 8, "#f6c445");
  }

  function color() {
    return circ(24, 28, 8, "#e25b4a") + circ(38, 26, 8, "#f6c445") + circ(30, 40, 8, "#3d8fd4") + circ(42, 38, 7, "#3aaa6a");
  }

  function gold() {
    return shape("M32 8 l6 14 14 2-10 9 3 14-13-8-13 8 3-14-10-9 14-2z", "#f0c14a");
  }

  function open() {
    return rect(14, 18, 22, 32, "#8d5a32", 2) +
      shape("M36 18 h12 v32 h-12z", "#c48a58") +
      circ(32, 34, 2, "#f0c14a");
  }

  function close() {
    return door() + stroke("M44 20 l8 8M52 20 l-8 8", "#e25b4a", 2);
  }

  function up() {
    return shape("M32 10 l16 18 h-10 v22 h-12 v-22 h-10z", "#3d8fd4");
  }

  function down() {
    return shape("M32 54 l-16-18 h10 v-22 h12 v22 h10z", "#3d8fd4");
  }

  function no() {
    return circ(32, 32, 16, "#fde8e8") + stroke("M22 22 l20 20M42 22 L22 42", "#e25b4a", 4);
  }

  function link() {
    return stroke("M26 38 l-6 6 a8 8 0 0 1-11-11 l8-8", "#3d8fd4", 4) +
      stroke("M38 26 l6-6 a8 8 0 0 1 11 11 l-8 8", "#3d8fd4", 4);
  }

  function name() {
    return rect(12, 18, 40, 28, "#fff", 3) +
      stroke("M12 18 h40 v28 h-40 z", "#3d8fd4", 2) +
      circ(24, 30, 5, "#f6c7a4") +
      stroke("M34 28 h12M34 34 h10M18 42 h28", "#9bb0c4", 1.6);
  }

  function rest() {
    return rect(30, 18, 4, 16, "#f6c7a4", 1) +
      shape("M22 18c8-8 16 0 8 6 8-6 16 2 6 8-2 8-10 10-14 6 2 4 0 8-4 8 2-6-2-10 0-14-6-2-8-8 4-14z", "#f08a24") +
      ell(32, 48, 10, 3, "#e7eef5");
  }

  function wave() {
    return stroke("M8 30c6 6 8 6 14 0s8-6 14 0 8 6 14 0M8 42c6 6 8 6 14 0s8-6 14 0 8 6 14 0", "#3d8fd4", 3);
  }

  function elder() {
    return person({ x: 28, y: 40, hair: "#d7dee8", beard: true, shirt: "#4b93d4" }) + cane(44, 30);
  }

  function elderWoman() {
    return person({ x: 32, y: 40, hair: "#d7dee8", bun: true, shirt: "#e36b86", legs: "#7a3e55" });
  }

  function elders() {
    return person({ x: 22, y: 42, s: 0.78, hair: "#d7dee8", beard: true, shirt: "#4b93d4" }) +
      person({ x: 43, y: 44, s: 0.7, hair: "#d7dee8", bun: true, shirt: "#e36b86", legs: "#7a3e55" });
  }

  function man() {
    return person({ x: 32, y: 40, shirt: "#3d8fd4" });
  }

  function woman() {
    return person({ x: 32, y: 40, bun: true, shirt: "#e36b86", legs: "#7a3e55", hair: "#3c2a22" });
  }

  function child() {
    return person({ x: 32, y: 44, s: 0.82, shirt: "#f08a24", hair: "#3c2a22" });
  }

  function baby() {
    return circ(32, 30, 10, "#f6c7a4") +
      circ(28, 28, 1.1, "#243044") + circ(36, 28, 1.1, "#243044") +
      stroke("M28 33c1.4 1.6 6 1.6 8 0", "#d48474", 1.2) +
      shape("M20 42c0-6 6-8 12-8s12 2 12 8v6h-24z", "#9fd0f2") +
      circ(18, 24, 3, "#f6c7a4") + circ(46, 24, 3, "#f6c7a4");
  }

  function teacher() {
    return person({ x: 27, y: 40, glasses: true, shirt: "#2f8f62", hair: "#3c2a22" }) + book(42, 32);
  }

  function student() {
    return rect(16, 30, 10, 12, "#e25b4a", 2) +
      person({ x: 36, y: 40, shirt: "#3d8fd4", hair: "#3c2a22" }) + book(44, 36);
  }

  function friend() {
    return person({ x: 22, y: 42, s: 0.78, shirt: "#3d8fd4" }) +
      person({ x: 42, y: 42, s: 0.78, shirt: "#f08a24", bun: true, hair: "#3c2a22" });
  }

  function crowd() {
    return person({ x: 18, y: 44, s: 0.62, shirt: "#3d8fd4" }) +
      person({ x: 32, y: 42, s: 0.7, shirt: "#e25b4a" }) +
      person({ x: 46, y: 44, s: 0.62, shirt: "#2f8f62", bun: true });
  }

  function family() {
    return person({ x: 16, y: 44, s: 0.62, shirt: "#3d8fd4" }) +
      person({ x: 34, y: 42, s: 0.62, shirt: "#e36b86", bun: true }) +
      person({ x: 50, y: 48, s: 0.48, shirt: "#f08a24" });
  }

  function boss() {
    return person({ x: 28, y: 40, s: 0.86, shirt: "#243044", hair: "#3c2a22" }) +
      rect(40, 30, 16, 12, "#f4e2b0", 2) +
      stroke("M43 34 h10M43 38 h7", "#8d5a32", 1.3);
  }

  function foreign() {
    return rect(16, 32, 10, 12, "#e07a3d", 2) +
      person({ x: 36, y: 40, hat: "sun", shirt: "#3d8fd4" });
  }

  function husband() {
    return person({ x: 26, y: 42, s: 0.88, shirt: "#3d8fd4" }) + heart(48, 20, 1.55);
  }

  function wife() {
    return person({ x: 26, y: 42, s: 0.88, bun: true, shirt: "#e36b86", legs: "#7a3e55" }) + heart(48, 20, 1.55);
  }

  function honest() {
    return person({ x: 26, y: 40, s: 0.86, shirt: "#3d8fd4" }) +
      circ(48, 28, 8, "#e5f6ea") +
      stroke("M43 28 l3 3 6-7", "#2f9e5a", 2);
  }

  function care() {
    return person({ x: 22, y: 44, s: 0.62, hair: "#d7dee8", beard: true, shirt: "#9aa8b8" }) +
      person({ x: 42, y: 42, s: 0.78, shirt: "#3aaa6a" }) +
      heart(34, 18, 0.9);
  }

  function doctor() {
    return person({ x: 30, y: 40, shirt: "#fff", hair: "#3c2a22" }) +
      shape("M40 30 h6 v4 h4 v6 h-4 v4 h-6 v-4 h-4 v-6 h4z", "#e25b4a");
  }

  function farmer() {
    return person({ x: 28, y: 40, hat: "sun", shirt: "#3aaa6a" }) +
      stroke("M46 28 q2-8 1-14M42 30 q0-8 2-12M50 30 q2-8 0-12", "#e2a93b", 1.8);
  }

  function cook() {
    return person({ x: 24, y: 40, hat: "chef", shirt: "#f4f7fb" }) +
      shape("M40 36 h16 l-2 10 h-12z", "#e25b4a") + ell(48, 36, 8, 2.2, "#ffd0c8");
  }

  function worker() {
    return person({ x: 32, y: 40, hat: "hard", shirt: "#f08a24" });
  }

  function police() {
    return person({ x: 32, y: 40, shirt: "#1f4f8a", hair: "#3c2a22" }) +
      circ(44, 30, 5, "#f0c14a") + shape("M44 27 l1.2 3 h2", "#fff");
  }

  function king() {
    return person({ x: 32, y: 42, hat: "crown", shirt: "#7d3fa0", legs: "#4a2468" });
  }

  function townsman() {
    return houseBody(8, 34, 16, "#f4e2b0", "#e25b4a") +
      person({ x: 44, y: 42, s: 0.72, shirt: "#3d8fd4" });
  }

  function dad() {
    return person({ x: 30, y: 40, shirt: "#3d8fd4" }) + person({ x: 48, y: 48, s: 0.45, shirt: "#f08a24" });
  }

  function mom() {
    return person({ x: 30, y: 40, bun: true, shirt: "#e36b86", legs: "#7a3e55" }) +
      person({ x: 48, y: 48, s: 0.45, shirt: "#f6c445" });
  }

  var DRAW = {
    idea: idea, very: very, yes: yes, number: number, big: big, small: small, good: good, bad: bad,
    happy: happy, sad: sad, angry: angry, love: love, heart: love, think: think, question: question,
    speak: speak, see: seeIcon, hear: hear, eat: eat, drink: drink, walk: walk, work: work,
    clock: clock, always: always, calendar: calendar, sign: sign, rock: rock, house: house,
    hometown: hometown, school: school, shop: shop, hospital: hospital, city: city, village: village,
    temple: temple, door: door, bridge: bridge, factory: factory, garden: garden, road: road,
    window: windowIcon, bed: bed, lamp: lamp, sun: sun, moon: moon, star: star, cloud: cloud,
    rain: rain, snow: snow, wind: wind, mountain: mountain, water: water, fire: fire, tree: tree,
    flower: flower, leaf: leaf, field: field, lightning: lightning, tiger: tiger, mouse: mouse,
    dog: dog, cat: cat, bird: bird, fish: fish, horse: horse, cow: cow, pig: pig, rabbit: rabbit,
    chicken: chicken, snake: snake, dragon: dragon, bear: bear, monkey: monkey, sheep: sheep, bug: bug,
    book: bookIcon, pen: pen, car: car, bus: bus, boat: boat, plane: plane, phone: phone,
    computer: computer, money: money, bowl: bowl, tea: tea, cup: cup, chair: chair, table: table,
    bottle: bottle, chopsticks: chopsticks, sentence: sentence, example: example, height: height,
    appearance: appearance, dumpling: dumpling, sand: sand, seed: seed, courtyard: courtyard,
    chess: chess, card: card, plate: plate, box: box, wheel: wheel, scissors: scissors,
    fork: fork, spoon: spoon, fan: fan, comb: comb, brush: brush, lion: lion,
    shadow: shadow, middle: middle, blanket: blanket, belly: belly, beard: beard,
    nose: nose, bullet: bullet, elephant: elephant, toilet: toilet, glasses: glasses, mirror: mirror,
    watch: watch, clothes: clothes, shoe: shoe,
    hat: hat, key: key, gift: gift, ball: ball, music: music, letter: letter, medicine: medicine,
    flag: flag, earth: earth, bag: bag, knife: knife, camera: camera, tv: tv, light: light,
    umbrella: umbrella, bike: bike, train: train, tool: tool, egg: egg, fruit: fruit, cake: cake,
    vegetable: vegetable, rice: rice, bread: bread, hand: hand, eye: eye, ear: ear, mouth: mouth,
    head: head, foot: foot, map: map, danger: danger, safe: safe, night: night, morning: morning,
    color: color, gold: gold, open: open, close: close, up: up, down: down, link: link, name: name,
    rest: rest, wave: wave, no: no, elder: elder, elderWoman: elderWoman, elders: elders, man: man,
    woman: woman, child: child, baby: baby, teacher: teacher, student: student, friend: friend,
    crowd: crowd, family: family, boss: boss, foreign: foreign, husband: husband, wife: wife,
    honest: honest, care: care, doctor: doctor, farmer: farmer, cook: cook, worker: worker,
    police: police, king: king, townsman: townsman, dad: dad, mom: mom, person: man,
    elderMan: elder, study: bookIcon, read: bookIcon, write: pen, run: walk, fast: walk,
    new: star, hot: fire, cold: snow, time: clock, sleep: bed
  };

  var CHAR = {};

  function assign(chars, name) {
    for (var i = 0; i < chars.length; i++) CHAR[chars.charAt(i)] = name;
  }

  assign("老", "elder");
  assign("人", "person");
  assign("師师", "teacher");
  assign("年", "calendar");
  assign("是", "yes");
  assign("友朋", "friend");
  assign("板", "sign");
  assign("太", "very");
  assign("百千萬万", "number");
  assign("姓", "name");
  assign("頭头", "head");
  assign("兒儿", "child");
  assign("公", "elder");
  assign("婆", "elderWoman");
  assign("家房屋", "house");
  assign("實实", "rock");
  assign("古", "temple");
  assign("鄉乡", "village");
  assign("養养", "bowl");
  assign("虎", "tiger");
  assign("鼠", "mouse");
  assign("外", "foreign");
  assign("國国", "flag");
  assign("民", "crowd");
  assign("男女", "person");
  assign("女", "woman");
  assign("男", "man");
  assign("子孩", "child");
  assign("爸父", "dad");
  assign("媽妈母", "mom");
  assign("哥弟", "man");
  assign("姐妹", "woman");
  assign("夫妻", "love");
  assign("夫", "husband");
  assign("妻", "wife");
  assign("水河湖海冰", "water");
  assign("火", "fire");
  assign("山", "mountain");
  assign("日", "sun");
  assign("月", "moon");
  assign("星", "star");
  assign("木林森樹树", "tree");
  assign("花", "flower");
  assign("草", "leaf");
  assign("天", "sun");
  assign("雨", "rain");
  assign("雪", "snow");
  assign("風风", "wind");
  assign("雲云", "cloud");
  assign("電电", "lightning");
  assign("車车", "car");
  assign("馬马", "horse");
  assign("鳥鸟", "bird");
  assign("魚鱼", "fish");
  assign("狗", "dog");
  assign("貓猫", "cat");
  assign("牛", "cow");
  assign("羊", "sheep");
  assign("豬猪", "pig");
  assign("雞鸡", "chicken");
  assign("龍龙", "dragon");
  assign("虫", "bug");
  assign("蛇", "snake");
  assign("兔", "rabbit");
  assign("熊", "bear");
  assign("猴", "monkey");
  assign("門门", "door");
  assign("窗", "window");
  assign("書书", "book");
  assign("筆笔", "pen");
  assign("學学", "school");
  assign("校", "school");
  assign("習习", "study");
  assign("生", "student");
  assign("吃", "eat");
  assign("喝", "drink");
  assign("飯饭", "bowl");
  assign("茶", "tea");
  assign("酒", "cup");
  assign("肉菜", "bowl");
  assign("果", "fruit");
  assign("米", "rice");
  assign("麵面", "bowl");
  assign("衣", "clothes");
  assign("服", "clothes");
  assign("鞋", "shoe");
  assign("帽", "hat");
  assign("手", "hand");
  assign("足", "foot");
  assign("口", "mouth");
  assign("目", "eye");
  assign("耳", "ear");
  assign("走", "walk");
  assign("跑", "run");
  assign("飛飞", "bird");
  assign("船", "boat");
  assign("機机", "tool");
  assign("錢钱", "money");
  assign("金", "gold");
  assign("店", "shop");
  assign("醫医", "doctor");
  assign("院", "courtyard");
  assign("病", "medicine");
  assign("藥药", "medicine");
  assign("工", "work");
  assign("廠厂", "factory");
  assign("城", "city");
  assign("市", "city");
  assign("村", "village");
  assign("王皇", "king");
  assign("時时", "clock");
  assign("間间", "clock");
  assign("鐘钟", "clock");
  assign("早", "morning");
  assign("晚夜", "night");
  assign("春", "flower");
  assign("夏", "sun");
  assign("秋", "leaf");
  assign("冬", "snow");
  assign("熱热", "hot");
  assign("冷", "cold");
  assign("大", "big");
  assign("小", "small");
  assign("多", "number");
  assign("少", "small");
  assign("好", "good");
  assign("壞坏", "bad");
  assign("新", "new");
  assign("高", "mountain");
  assign("快", "fast");
  assign("慢", "walk");
  assign("紅红白黑黃黄藍蓝綠绿色", "color");
  assign("光", "light");
  assign("明", "light");
  assign("路", "road");
  assign("道", "road");
  assign("站", "train");
  assign("橋桥", "bridge");
  assign("田", "field");
  assign("農农", "farmer");
  assign("食", "eat");
  assign("刀", "knife");
  assign("球", "ball");
  assign("樂乐", "music");
  assign("歌", "music");
  assign("舞", "music");
  assign("畫画", "pen");
  assign("影", "shadow");
  assign("視视", "tv");
  assign("網网", "computer");
  assign("信", "letter");
  assign("報报", "letter");
  assign("紙纸", "letter");
  assign("床", "bed");
  assign("桌", "table");
  assign("椅", "chair");
  assign("杯", "cup");
  assign("瓶", "bottle");
  assign("筷", "chopsticks");
  assign("句", "sentence");
  assign("例", "example");
  assign("樣样", "appearance");
  assign("棋", "chess");
  assign("餃饺", "dumpling");
  assign("沙", "sand");
  assign("種种籽", "seed");
  assign("尺", "height");
  assign("個个", "person");
  assign("本", "book");
  assign("牌", "sign");
  assign("蟲", "bug");
  assign("騙骗", "bad");
  assign("肚", "belly");
  assign("鬍胡须鬚", "beard");
  assign("鼻", "nose");
  assign("彈弹", "bullet");
  assign("柿桔橘椰橙莓蘋苹", "fruit");
  assign("鏡镜", "glasses");
  assign("燈灯", "lamp");
  assign("開开", "open");
  assign("關关", "close");
  assign("上", "up");
  assign("下", "down");
  assign("中", "middle");
  assign("心", "heart");
  assign("愛爱", "love");
  assign("想", "think");
  assign("問问", "question");
  assign("見见", "see");
  assign("聽听", "hear");
  assign("說说話话语", "speak");
  assign("讀读", "read");
  assign("寫写", "write");
  assign("安", "safe");
  assign("危", "danger");
  assign("喜笑", "happy");
  assign("哭", "sad");
  assign("怒", "angry");
  assign("怕", "sad");
  assign("死", "rest");
  assign("名", "name");
  assign("文", "book");
  assign("字", "pen");
  assign("力", "work");
  assign("動动", "walk");
  assign("聲声音", "music");
  assign("氣气", "wind");
  assign("石", "rock");
  assign("土", "field");
  assign("車", "car");
  assign("腦脑", "head");
  assign("一二三四五六七八九十", "number");
  assign("的", "link");
  assign("了", "yes");
  assign("闆", "sign");
  assign("不", "no");
  assign("出", "door");
  assign("地", "earth");
  assign("利", "money");
  assign("分", "clock");
  assign("有", "yes");
  assign("前", "walk");
  assign("打", "hand");
  assign("來", "walk");
  assign("事", "work");
  assign("縣", "city");
  assign("主", "person");
  assign("後", "clock");
  assign("亞", "earth");
  assign("會", "friend");
  assign("發", "letter");
  assign("成", "yes");
  assign("加", "number");
  assign("以", "link");
  assign("得", "yes");
  assign("作", "work");
  assign("期", "calendar");
  assign("合", "link");
  assign("體", "person");
  assign("無", "no");
  assign("回", "always");
  assign("西", "map");
  assign("自", "person");
  assign("性", "heart");
  assign("克", "good");
  assign("可", "yes");
  assign("平", "safe");
  assign("之", "link");
  assign("特", "star");
  assign("到", "walk");
  assign("反", "no");
  assign("物", "bag");
  assign("包", "bag");
  assign("南", "map");
  assign("場", "field");
  assign("然", "yes");
  assign("全", "good");
  assign("員", "person");
  assign("區", "city");
  assign("法", "book");
  assign("意", "think");
  assign("行", "walk");
  assign("方", "map");
  assign("於", "link");
  assign("交", "road");
  assign("們", "crowd");
  assign("買", "money");
  assign("賣", "shop");
  assign("東", "sun");
  assign("北", "moon");
  assign("長", "road");
  assign("面", "head");
  assign("裡裏", "house");
  assign("過", "road");
  assign("從", "walk");
  assign("把", "hand");
  assign("請", "speak");
  assign("謝", "happy");
  assign("課題", "book");
  assign("園", "garden");
  assign("務", "work");
  assign("運", "ball");
  assign("館", "house");
  assign("點", "star");
  assign("現", "see");
  assign("當", "clock");
  assign("應", "yes");
  assign("經", "book");
  assign("認", "think");
  assign("識", "book");
  assign("護", "safe");
  assign("變", "lightning");
  assign("葉叶", "leaf");
  assign("鴨鸭", "bird");
  assign("獅狮", "lion");
  assign("蚊", "bug");
  assign("鏡镜", "mirror");
  assign("鼻", "nose");
  assign("孫孙", "child");
  assign("裙褲裤襪袜", "clothes");
  assign("靴", "shoe");
  assign("盤盘", "plate");
  assign("箱盒櫃柜", "box");
  assign("輪轮", "wheel");
  assign("盆", "bowl");
  assign("剪", "scissors");
  assign("錶", "watch");
  assign("套", "clothes");
  assign("槽池", "water");
  assign("假", "calendar");
  assign("髮发", "head");
  assign("泥", "rock");
  assign("墨", "pen");
  assign("庫库", "house");
  assign("汽", "water");
  assign("汙污", "water");
  assign("涼凉", "cold");
  assign("術术", "tool");
  assign("兇凶", "danger");
  assign("叉", "fork");
  assign("勺", "spoon");
  assign("扇", "fan");
  assign("梳", "comb");
  assign("刷", "brush");
  assign("爐炉", "fire");
  assign("罐", "bottle");
  assign("竹", "tree");
  assign("被", "blanket");

  var RULES = [
    ["old lady", "elderWoman"],
    ["old man", "elderMan"],
    ["old fellow", "elderMan"],
    ["old friend", "friend"],
    ["ordinary people", "crowd"],
    ["common people", "crowd"],
    ["hometown", "hometown"],
    ["home town", "hometown"],
    ["home state", "hometown"],
    ["grandmother", "elderWoman"],
    ["grandfather", "elderMan"],
    ["grandma", "elderWoman"],
    ["grandpa", "elderMan"],
    ["middle aged", "person"],
    ["orange color", "color"],
    ["blanket", "blanket"],
    ["quilt", "blanket"],
    ["skirt", "clothes"],
    ["pants", "clothes"],
    ["trousers", "clothes"],
    ["socks", "clothes"],
    ["sock", "clothes"],
    ["brush", "brush"],
    ["grandson", "child"],
    ["granddaughter", "child"],
    ["plate", "plate"],
    ["dish", "plate"],
    ["cupboard", "box"],
    ["cabinet", "box"],
    ["chest", "box"],
    ["box", "box"],
    ["belly", "person"],
    ["stomach", "person"],
    ["leaf", "leaf"],
    ["leaves", "leaf"],
    ["wheel", "wheel"],
    ["mirror", "mirror"],
    ["scissors", "scissors"],
    ["shears", "scissors"],
    ["clippers", "scissors"],
    ["fork", "fork"],
    ["bullet", "bullet"],
    ["fan", "fan"],
    ["pond", "water"],
    ["pool", "water"],
    ["bamboo", "tree"],
    ["mustache", "beard"],
    ["beard", "elder"],
    ["duck", "bird"],
    ["nose", "nose"],
    ["pillar", "house"],
    ["manuscript", "pen"],
    ["draft", "pen"],
    ["eggplant", "vegetable"],
    ["spoon", "spoon"],
    ["apricot", "fruit"],
    ["pomelo", "fruit"],
    ["persimmon", "fruit"],
    ["tangerine", "fruit"],
    ["jujube", "fruit"],
    ["coconut", "fruit"],
    ["raspberry", "fruit"],
    ["orange", "fruit"],
    ["plum", "fruit"],
    ["comb", "comb"],
    ["stove", "fire"],
    ["lion", "lion"],
    ["mosquito", "bug"],
    ["boots", "shoe"],
    ["boot", "shoe"],
    ["jar", "bottle"],
    ["pitcher", "bottle"],
    ["shadow", "shadow"],
    ["brain", "head"],
    ["movie", "camera"],
    ["cinema", "camera"],
    ["film", "camera"],
    ["lifetime", "calendar"],
    ["fraud", "bad"],
    ["cheater", "bad"],
    ["swindler", "bad"],
    ["chopstick", "chopsticks"],
    ["chopsticks", "chopsticks"],
    ["courtyard", "courtyard"],
    ["yard", "courtyard"],
    ["dumpling", "dumpling"],
    ["dumplings", "dumpling"],
    ["stuffed bun", "dumpling"],
    ["steamed bun", "dumpling"],
    ["bun", "dumpling"],
    ["chair", "chair"],
    ["stool", "chair"],
    ["table", "table"],
    ["desk", "table"],
    ["bottle", "bottle"],
    ["cup", "cup"],
    ["mug", "cup"],
    ["glass", "cup"],
    ["sentence", "sentence"],
    ["phrase", "sentence"],
    ["example", "example"],
    ["height", "height"],
    ["days", "sun"],
    ["daytime", "sun"],
    ["appearance", "appearance"],
    ["manner", "appearance"],
    ["chess", "chess"],
    ["sand", "sand"],
    ["grit", "sand"],
    ["seed", "seed"],
    ["notebook", "book"],
    ["trademark", "sign"],
    ["brand", "sign"],
    ["ice cream", "bowl"],
    ["hot dog", "bowl"],
    ["cell phone", "phone"],
    ["mobile phone", "phone"],
    ["telephone", "phone"],
    ["airplane", "plane"],
    ["railway", "train"],
    ["post office", "letter"],
    ["high school", "school"],
    ["primary school", "school"],
    ["husband", "husband"],
    ["wife", "wife"],
    ["teacher", "teacher"],
    ["professor", "teacher"],
    ["student", "student"],
    ["tiger", "tiger"],
    ["mouse", "mouse"],
    ["rat", "mouse"],
    ["boss", "boss"],
    ["proprietor", "boss"],
    ["manager", "boss"],
    ["honest", "honest"],
    ["naive", "honest"],
    ["frank", "honest"],
    ["elderly", "elders"],
    ["pension", "care"],
    ["provide for", "care"],
    ["villager", "townsman"],
    ["townsman", "townsman"],
    ["townsmen", "townsman"],
    ["fellow villager", "townsman"],
    ["ancient", "temple"],
    ["age old", "temple"],
    ["always", "always"],
    ["constantly", "always"],
    ["foreigner", "foreign"],
    ["foreign", "foreign"],
    ["laos", "flag"],
    ["doctor", "doctor"],
    ["nurse", "doctor"],
    ["hospital", "hospital"],
    ["medicine", "medicine"],
    ["police", "police"],
    ["soldier", "police"],
    ["farmer", "farmer"],
    ["factory", "factory"],
    ["worker", "worker"],
    ["king", "king"],
    ["emperor", "king"],
    ["queen", "king"],
    ["friend", "friend"],
    ["family", "family"],
    ["father", "dad"],
    ["mother", "mom"],
    ["parent", "family"],
    ["baby", "baby"],
    ["infant", "baby"],
    ["child", "child"],
    ["boy", "child"],
    ["girl", "child"],
    ["lady", "elderWoman"],
    ["gentleman", "elderMan"],
    ["woman", "woman"],
    ["man", "man"],
    ["people", "crowd"],
    ["person", "person"],
    ["dog", "dog"],
    ["cat", "cat"],
    ["horse", "horse"],
    ["cow", "cow"],
    ["ox", "cow"],
    ["pig", "pig"],
    ["sheep", "sheep"],
    ["chicken", "chicken"],
    ["bird", "bird"],
    ["fish", "fish"],
    ["snake", "snake"],
    ["dragon", "dragon"],
    ["rabbit", "rabbit"],
    ["monkey", "monkey"],
    ["bear", "bear"],
    ["bee", "bug"],
    ["insect", "bug"],
    ["school", "school"],
    ["study", "study"],
    ["learn", "study"],
    ["exam", "study"],
    ["book", "book"],
    ["read", "read"],
    ["write", "write"],
    ["letter", "letter"],
    ["phone", "phone"],
    ["computer", "computer"],
    ["internet", "computer"],
    ["television", "tv"],
    ["movie", "camera"],
    ["camera", "camera"],
    ["photo", "camera"],
    ["music", "music"],
    ["song", "music"],
    ["sing", "music"],
    ["car", "car"],
    ["bus", "bus"],
    ["train", "train"],
    ["bicycle", "bike"],
    ["bike", "bike"],
    ["boat", "boat"],
    ["ship", "boat"],
    ["plane", "plane"],
    ["road", "road"],
    ["street", "road"],
    ["bridge", "bridge"],
    ["house", "house"],
    ["home", "house"],
    ["room", "house"],
    ["door", "door"],
    ["window", "window"],
    ["bed", "bed"],
    ["sleep", "bed"],
    ["city", "city"],
    ["county", "city"],
    ["capital", "city"],
    ["village", "village"],
    ["town", "village"],
    ["country", "flag"],
    ["nation", "flag"],
    ["china", "flag"],
    ["chinese", "flag"],
    ["taiwan", "flag"],
    ["mountain", "mountain"],
    ["river", "water"],
    ["sea", "water"],
    ["lake", "water"],
    ["water", "water"],
    ["fire", "fire"],
    ["rain", "rain"],
    ["snow", "snow"],
    ["wind", "wind"],
    ["cloud", "cloud"],
    ["sun", "sun"],
    ["moon", "moon"],
    ["star", "star"],
    ["tree", "tree"],
    ["flower", "flower"],
    ["rice", "rice"],
    ["tea", "tea"],
    ["food", "bowl"],
    ["meal", "bowl"],
    ["eat", "eat"],
    ["drink", "drink"],
    ["fruit", "fruit"],
    ["money", "money"],
    ["gold", "gold"],
    ["shop", "shop"],
    ["store", "shop"],
    ["market", "shop"],
    ["work", "work"],
    ["job", "work"],
    ["clock", "clock"],
    ["hour", "clock"],
    ["year", "calendar"],
    ["month", "calendar"],
    ["today", "calendar"],
    ["time", "time"],
    ["morning", "morning"],
    ["night", "night"],
    ["evening", "night"],
    ["heart", "heart"],
    ["love", "love"],
    ["happy", "happy"],
    ["sad", "sad"],
    ["cry", "sad"],
    ["angry", "angry"],
    ["think", "think"],
    ["question", "question"],
    ["speak", "speak"],
    ["say", "speak"],
    ["talk", "speak"],
    ["listen", "hear"],
    ["hear", "hear"],
    ["see", "see"],
    ["look", "see"],
    ["walk", "walk"],
    ["run", "run"],
    ["hand", "hand"],
    ["head", "head"],
    ["eye", "eye"],
    ["ear", "ear"],
    ["mouth", "mouth"],
    ["book", "book"],
    ["pen", "pen"],
    ["clothes", "clothes"],
    ["shoe", "shoe"],
    ["hat", "hat"],
    ["bag", "bag"],
    ["gift", "gift"],
    ["key", "key"],
    ["ball", "ball"],
    ["sport", "ball"],
    ["game", "ball"],
    ["music", "music"],
    ["medicine", "medicine"],
    ["sick", "medicine"],
    ["hospital", "hospital"],
    ["danger", "danger"],
    ["safe", "safe"],
    ["death", "rest"],
    ["dead", "rest"],
    ["die", "rest"],
    ["name", "name"],
    ["number", "number"],
    ["color", "color"],
    ["red", "color"],
    ["blue", "color"],
    ["green", "color"],
    ["white", "color"],
    ["black", "color"],
    ["big", "big"],
    ["small", "small"],
    ["good", "good"],
    ["bad", "bad"],
    ["new", "new"],
    ["hot", "hot"],
    ["cold", "cold"],
    ["fast", "fast"],
    ["open", "open"],
    ["close", "close"],
    ["up", "up"],
    ["down", "down"],
    ["king", "king"],
    ["light", "light"],
    ["lamp", "lamp"],
    ["map", "map"],
    ["world", "earth"],
    ["earth", "earth"],
    ["flag", "flag"],
    ["sign", "sign"],
    ["board", "sign"],
    ["rock", "rock"],
    ["stone", "rock"],
    ["solid", "rock"],
    ["real", "rock"],
    ["temple", "temple"],
    ["church", "temple"],
    ["god", "temple"],
    ["cook", "cook"],
    ["kitchen", "cook"],
    ["farm", "field"],
    ["field", "field"],
    ["garden", "garden"],
    ["umbrella", "umbrella"],
    ["knife", "knife"],
    ["tool", "tool"],
    ["egg", "egg"],
    ["bread", "bread"],
    ["cake", "cake"],
    ["birthday", "cake"],
    ["wrist watch", "watch"],
    ["moisture", "water"],
    ["canada", "flag"],
    ["italy", "flag"],
    ["australia", "flag"],
    ["taiwan", "flag"],
    ["egypt", "flag"],
    ["generous", "good"],
    ["confidence", "heart"],
    ["nature", "tree"],
    ["master", "teacher"],
    ["break up", "sad"],
    ["tank top", "clothes"],
    ["light refreshments", "dumpling"],
    ["don t worry", "safe"],
    ["reservoir", "water"],
    ["washbasin", "water"],
    ["wash basin", "water"],
    ["aunt", "mom"],
    ["most", "number"],
    ["airport", "plane"],
    ["daily journal", "letter"],
    ["newspaper", "letter"],
    ["vegetable", "vegetable"],
    ["train", "train"],
    ["station", "train"],
    ["bike", "bike"],
    ["plane", "plane"],
    ["boat", "boat"],
    ["car", "car"],
    ["phone", "phone"],
    ["computer", "computer"],
    ["television", "tv"],
    ["camera", "camera"],
    ["letter", "letter"],
    ["money", "money"],
    ["gold", "gold"],
    ["tree", "tree"],
    ["flower", "flower"],
    ["mountain", "mountain"],
    ["rain", "rain"],
    ["snow", "snow"],
    ["sun", "sun"],
    ["moon", "moon"],
    ["star", "star"],
    ["fire", "fire"],
    ["water", "water"],
    ["wind", "wind"],
    ["cloud", "cloud"],
    ["house", "house"],
    ["school", "school"],
    ["shop", "shop"],
    ["city", "city"],
    ["village", "village"],
    ["door", "door"],
    ["road", "road"],
    ["bridge", "bridge"],
    ["happy", "happy"],
    ["love", "love"],
    ["heart", "heart"],
    ["friend", "friend"],
    ["family", "family"],
    ["child", "child"],
    ["baby", "baby"],
    ["woman", "woman"],
    ["people", "crowd"],
    ["person", "person"],
    ["old", "elder"],
    ["aged", "elders"],
    ["venerable", "elder"]
  ];

  function normalize(value) {
    return String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function has(text, phrase) {
    return (" " + text + " ").indexOf(" " + phrase + " ") !== -1;
  }

  var EXTRA = {
    go: "walk", come: "walk", went: "walk", going: "walk", leave: "walk", arrive: "walk",
    enter: "door", exit: "door", return: "always", back: "always", turn: "always",
    take: "hand", give: "hand", get: "hand", put: "hand", hold: "hand", bring: "hand",
    make: "tool", build: "tool", use: "tool", fix: "tool", equipment: "tool", tool: "tool",
    form: "pen", model: "appearance", type: "pen", pattern: "appearance", style: "appearance",
    test: "study", exam: "study", practice: "study", training: "study", train: "study", learn: "study",
    plan: "calendar", schedule: "calendar", date: "calendar", week: "calendar", today: "calendar",
    rest: "bed", sleep: "bed", dream: "night", tired: "bed",
    message: "letter", news: "letter", information: "letter", note: "letter", mail: "letter",
    coffee: "cup", milk: "cup", juice: "cup", soup: "bowl", noodle: "bowl", noodles: "bowl",
    bread: "bread", cake: "bread", egg: "egg", fruit: "fruit", apple: "fruit", vegetable: "vegetable",
    system: "computer", program: "computer", software: "computer", data: "computer", network: "computer",
    change: "lightning", electricity: "lightning", power: "lightning", energy: "fire",
    disaster: "danger", accident: "danger", war: "danger", attack: "danger", problem: "question",
    record: "pen", write: "pen", writing: "pen", draw: "pen", picture: "camera", photo: "camera",
    series: "number", list: "number", count: "number", amount: "number", price: "money", cost: "money",
    pay: "money", bank: "money", buy: "money", sell: "shop", cheap: "money", expensive: "money",
    clean: "water", wash: "water", bath: "water", swim: "water", swimming: "water", sea: "water",
    firm: "rock", strong: "good", hard: "rock", heavy: "rock", soft: "cloud", light: "light",
    praise: "happy", celebrate: "happy", party: "happy", smile: "happy", laugh: "happy", fun: "happy",
    free: "bird", fly: "bird", bird: "bird", air: "wind", sky: "cloud", weather: "cloud",
    reason: "think", idea: "think", concept: "think", think: "think", know: "think", knowledge: "book",
    feel: "heart", feeling: "heart", emotion: "heart", hope: "heart", wish: "heart",
    contact: "phone", call: "phone", talk: "speak", discuss: "speak", say: "speak", tell: "speak",
    ask: "question", answer: "yes", question: "question", why: "question", how: "question",
    what: "question", where: "map", when: "clock", who: "person", which: "question",
    simple: "light", clear: "light", easy: "good", difficult: "think", important: "star", special: "star",
    volunteer: "person", person: "person", people: "crowd", group: "crowd", team: "crowd",
    common: "crowd", public: "crowd", society: "crowd", each: "number", every: "number", all: "number",
    first: "up", last: "down", next: "walk", previous: "walk", original: "book", quality: "good",
    both: "friend", together: "friend", meet: "friend", meeting: "friend", friend: "friend",
    around: "always", still: "clock", again: "always", always: "always", often: "clock",
    very: "very", really: "yes", yes: "yes", no: "no", not: "no", none: "no",
    be: "yes", is: "yes", are: "yes", am: "yes", was: "yes", were: "yes", been: "yes",
    have: "yes", has: "yes", had: "yes", can: "yes", able: "yes",
    me: "person", my: "person", you: "person", your: "person", we: "crowd", they: "crowd",
    he: "man", she: "woman", him: "man", her: "woman", man: "man", woman: "woman", child: "child",
    boy: "child", girl: "child", baby: "baby", son: "child", daughter: "child",
    this: "card", that: "card", these: "card", those: "card", it: "card", its: "card",
    to: "link", of: "link", in: "link", on: "link", at: "link", for: "link", with: "link",
    from: "link", by: "link", as: "link", and: "link", or: "link", if: "link", so: "link",
    the: "card", a: "card", an: "card", lit: "book",
    play: "ball", game: "ball", sport: "ball", ball: "ball", music: "music", song: "music",
    food: "bowl", eat: "eat", drink: "drink", tea: "tea", water: "water", fire: "fire",
    house: "house", home: "house", room: "house", door: "door", window: "window",
    school: "school", student: "student", teacher: "teacher", book: "book", study: "study",
    work: "work", job: "work", company: "city", office: "work", factory: "factory",
    car: "car", bus: "bus", train: "train", bike: "bike", boat: "boat", plane: "plane", road: "road",
    city: "city", village: "village", country: "flag", china: "flag", chinese: "flag",
    mountain: "mountain", river: "water", tree: "tree", flower: "flower", sun: "sun", moon: "moon",
    rain: "rain", snow: "snow", wind: "wind", hot: "hot", cold: "cold", day: "sun", night: "night",
    year: "calendar", time: "clock", clock: "clock", morning: "morning", evening: "night",
    money: "money", gold: "gold", shop: "shop", hospital: "hospital", doctor: "doctor",
    love: "love", happy: "happy", sad: "sad", angry: "angry", heart: "heart",
    big: "big", small: "small", good: "good", bad: "bad", new: "new", old: "elder",
    open: "open", close: "close", up: "up", down: "down", fast: "fast", slow: "walk",
    see: "see", look: "see", watch: "see", listen: "hear", hear: "hear",
    hand: "hand", head: "head", eye: "eye", ear: "ear", mouth: "mouth", foot: "foot",
    clothes: "clothes", shoe: "shoe", hat: "hat", bag: "bag", key: "key", gift: "gift",
    phone: "phone", computer: "computer", letter: "letter", map: "map", flag: "flag",
    animal: "dog", dog: "dog", cat: "cat", fish: "fish", horse: "horse", bird: "bird",
    tiger: "tiger", mouse: "mouse", dragon: "dragon",
    king: "king", police: "police", farmer: "farmer", family: "family", father: "dad", mother: "mom",
    husband: "husband", wife: "wife", friend: "friend", foreign: "foreign", boss: "boss",
    body: "person", life: "heart", health: "doctor", sick: "medicine", medicine: "medicine",
    language: "speak", word: "sentence", words: "sentence", speech: "speak", story: "book",
    paper: "letter", page: "book", class: "school", lesson: "book", question: "question",
    number: "number", color: "color", red: "color", blue: "color", green: "color",
    white: "color", black: "color", world: "earth", earth: "earth", place: "map", area: "map",
    side: "map", part: "card", kind: "card", way: "road", thing: "bag", things: "bag",
    start: "up", stop: "down", end: "down", begin: "up", finish: "yes", help: "care",
    need: "question", want: "heart", like: "heart", please: "speak", thank: "happy", thanks: "happy",
    sorry: "sad", hello: "speak", goodbye: "walk", name: "name", age: "calendar",
    today: "sun", tomorrow: "sun", yesterday: "moon", now: "clock", then: "clock",
    here: "map", there: "map", inside: "house", outside: "door", left: "walk", right: "walk",
    long: "road", short: "small", high: "mountain", low: "down", far: "road", near: "house",
    many: "number", much: "number", few: "small", more: "up", less: "down", some: "number",
    same: "yes", different: "question", other: "card", another: "card", only: "number", one: "number",
    two: "number", three: "number", four: "number", five: "number",
    young: "child", elder: "elder", elderly: "elders", aged: "elders",
    care: "care", society: "crowd", accountant: "money", international: "earth",
    domestic: "house", internal: "house", rent: "house", times: "clock", meanwhile: "clock",
    timely: "clock", possible: "question", probable: "question", reliable: "yes",
    dissatisfied: "sad", except: "no", misunderstanding: "question", individual: "person",
    whole: "earth", altogether: "number", forget: "think", inherent: "person",
    among: "crowd", wrong: "bad", soon: "clock",
    face: "head", sound: "music", law: "book", army: "police", business: "shop",
    customer: "person", product: "shop", weight: "rock", poet: "pen", author: "pen",
    written: "pen", copy: "pen", official: "person", minister: "person", director: "person",
    politician: "person", screen: "tv", crime: "danger", evil: "danger", force: "work",
    wait: "clock", keep: "safe", send: "letter", choose: "yes", win: "good", lose: "sad",
    point: "hand", order: "number", after: "clock", state: "flag", increase: "up",
    fall: "down", collapse: "down", pass: "walk", research: "study", examination: "study",
    quiet: "night", guide: "map", agreement: "letter", develop: "up", expand: "up",
    spread: "up", extend: "up", promote: "up", suffer: "sad", elegant: "flower",
    fierce: "angry", ceremony: "gift", tear: "sad", exchange: "money", rely: "friend",
    situation: "map", general: "person", project: "work", value: "money", cause: "think",
    treat: "doctor", out: "door", over: "up", away: "walk", off: "close", well: "good",
    into: "door", also: "link", half: "number", useful: "tool", wrong: "bad", soon: "clock",
    noon: "sun", everything: "earth", certainly: "yes", surely: "yes", exactly: "yes",
    commonly: "crowd", repeatedly: "always", however: "question", whether: "question",
    existence: "earth", businessperson: "shop", greatly: "big", lots: "number",
    intermediate: "middle", within: "house", else: "card", other: "card",
    elephant: "elephant", toilet: "toilet", bathroom: "toilet", restroom: "toilet",
    watch: "watch", wristwatch: "watch", clock: "clock", glasses: "glasses", spectacles: "glasses",
    beard: "beard", mustache: "beard", moustache: "beard", nose: "nose", belly: "belly", stomach: "belly",
    bullet: "bullet", fat: "person", fatty: "person", brain: "head",
    persimmon: "fruit", tangerine: "fruit", coconut: "fruit", orange: "fruit", raspberry: "fruit",
    plum: "fruit", apricot: "fruit", pomelo: "fruit", jujube: "fruit", eggplant: "vegetable",
    japan: "flag", japanese: "flag", festival: "happy", holiday: "sun", diary: "book",
    balcony: "house", stair: "up", stairs: "up", step: "up", steps: "up", supermarket: "shop",
    bride: "woman", shampoo: "bottle", salary: "money", wage: "money", sink: "water", basin: "water",
    glove: "clothes", gloves: "clothes", finger: "hand", handshake: "hand", calendar: "calendar",
    building: "city", hall: "house", mirror: "mirror", email: "computer", fraud: "bad", cheat: "bad",
    swindler: "bad", cheater: "bad", crowd: "crowd", throng: "crowd", adult: "person", grownup: "person",
    human: "person", acquaintance: "friend", enemy: "danger", poet: "pen", actor: "person", artist: "person",
    tourist: "walk", visitor: "walk", blind: "glasses", operation: "hospital", surgery: "hospital",
    opponent: "person", player: "ball", murderer: "danger", metro: "train", subway: "train",
    afternoon: "sun", score: "number", remember: "think", development: "up", experience: "book",
    warm: "hot", mild: "sun", investment: "money", travel: "plane", trip: "plane", journey: "plane",
    popular: "happy", already: "clock", once: "clock", finally: "yes", discover: "see", find: "see",
    notice: "see", society: "crowd", complete: "yes", become: "yes", achievement: "good",
    mood: "heart", worry: "sad", patience: "clock", loyalty: "heart", psychology: "think",
    vest: "clothes", continent: "earth", mainland: "earth", elephant: "elephant",
    glue: "tool", cement: "rock", flood: "water", diving: "water", dive: "water",
    soda: "cup", tear: "sad", teardrop: "sad", sewage: "water", mineral: "water",
    book: "book", notebook: "book", root: "tree", stem: "tree", origin: "book",
    bamboo: "tree", pond: "water", pool: "water", stove: "fire", cupboard: "box", cabinet: "box",
    chest: "box", jar: "bottle", pot: "bowl", pitcher: "cup", skirt: "clothes", pants: "clothes",
    socks: "clothes", boots: "shoe", shoe: "shoe", hat: "hat", fan: "fan", comb: "comb",
    brush: "brush", plate: "plate", wheel: "wheel", scissors: "scissors", fork: "fork", spoon: "spoon",
    lion: "lion", mosquito: "bug", insect: "bug", worm: "bug", duck: "bird", rabbit: "rabbit",
    monkey: "monkey", knife: "knife", window: "window", shadow: "shadow", ruler: "height",
    blanket: "blanket", quilt: "blanket", wife: "wife", husband: "husband", grandson: "child",
    prince: "king", manuscript: "pen", draft: "pen", eggplant: "vegetable",
    pillar: "house", post: "house", nose: "nose", brain: "head", prestige: "head",
    fraud: "bad", beard: "beard", leaf: "leaf", bug: "bug", socks: "clothes",
    email: "letter", sudden: "lightning", lifetime: "calendar", electronic: "lightning",
    edition: "book", raspberry: "fruit", height: "height", chair: "chair", table: "table",
    bottle: "bottle", cup: "cup", sentence: "sentence", example: "example", dumpling: "dumpling",
    sand: "sand", seed: "seed", courtyard: "courtyard", yard: "courtyard",
    cake: "cake", birthday: "cake", moisture: "water", moist: "water",
    canada: "flag", italy: "flag", australia: "flag", taiwan: "flag", egypt: "flag",
    generous: "good", confidence: "heart", nature: "tree", master: "teacher", grandmaster: "teacher",
    reservoir: "water", aunt: "mom", sir: "person", kilogram: "number", kg: "number",
    kilometre: "road", kilometer: "road", recharge: "lightning", below: "down", under: "down",
    daily: "sun", colleague: "person", journalist: "pen", reporter: "pen", patient: "medicine",
    resident: "house", residents: "house", headmaster: "teacher", sushi: "bowl", dollar: "money",
    driver: "car", chauffeur: "car", mall: "shop", theater: "music", theatre: "music",
    beautiful: "flower", art: "color", arts: "color", society: "crowd", socioty: "crowd",
    direction: "map", square: "city", ink: "pen", airport: "plane", contest: "ball",
    diving: "water", vest: "clothes", glove: "clothes"
  };

  var SKIP = { to: 1, a: 1, an: 1, the: 1, of: 1, in: 1, on: 1, at: 1, for: 1, with: 1, from: 1, by: 1, as: 1, and: 1, or: 1, lit: 1, sb: 1, sth: 1 };
  var WEAK = { this: 1, that: 1, these: 1, those: 1, it: 1, its: 1, else: 1, one: 1, ones: 1 };

  (function copyRules() {
    var i, phrase;
    for (i = 0; i < RULES.length; i++) {
      phrase = RULES[i][0];
      if (phrase.indexOf(" ") < 0 && !EXTRA[phrase]) EXTRA[phrase] = RULES[i][1];
    }
  })();

  function stem(token) {
    if (token.length > 4 && token.slice(-3) === "ies") return token.slice(0, -3) + "y";
    if (token.length > 3 && token.slice(-1) === "s" && token.slice(-2) !== "ss") return token.slice(0, -1);
    return token;
  }

  function fromEnglish(english) {
    var text = normalize(english);
    if (!text) return "";
    if (has(text, "old man") && has(text, "woman")) return "elders";
    var padded = " " + text + " ";
    var best = "";
    var bestPos = 9999;
    var bestLen = 0;
    var i;
    for (i = 0; i < RULES.length; i++) {
      var pos = padded.indexOf(" " + RULES[i][0] + " ");
      if (pos < 0) continue;
      if (pos < bestPos || (pos === bestPos && RULES[i][0].length > bestLen)) {
        best = RULES[i][1];
        bestPos = pos;
        bestLen = RULES[i][0].length;
      }
    }
    return best;
  }

  function fromCharacters(hanzi) {
    var chars = String(hanzi || "");
    var i;
    for (i = 0; i < chars.length; i++) {
      if (CHAR[chars.charAt(i)]) return CHAR[chars.charAt(i)];
    }
    return "";
  }

  function fromTokens(english) {
    var tokens = normalize(english).split(" ").filter(Boolean);
    var i, token, hit;
    for (i = 0; i < tokens.length; i++) {
      token = tokens[i];
      if (SKIP[token] || WEAK[token]) continue;
      hit = EXTRA[token] || EXTRA[stem(token)];
      if (hit && hit !== "card" && hit !== "idea") return hit;
    }
    return "";
  }

  function match(english, hanzi, preferCharacter) {
    var picked;
    if (preferCharacter) {
      picked = fromCharacters(hanzi);
      if (picked && picked !== "card" && picked !== "idea") return picked;
    }
    return fromEnglish(english) || fromTokens(english) || fromCharacters(hanzi) || "card";
  }

  function draw(name) {
    var fn = DRAW[name] || DRAW.idea;
    return fn();
  }

  function badge() {
    return '<circle class="combo-pic__badge" cx="32" cy="32" r="31" fill="#fffaf0" stroke="#efdcb0" stroke-width="2"/>';
  }

  function group(name, x, y, size) {
    var scale = Math.round((size / 64) * 1000) / 1000;
    var left = Math.round((x - size / 2) * 10) / 10;
    var top = Math.round((y - size / 2) * 10) / 10;
    return '<g class="combo-pic" aria-hidden="true" transform="translate(' + left + " " + top + ") scale(" + scale + ')">' +
      badge() + draw(name) + "</g>";
  }

  function html(name, size, className) {
    return '<svg class="' + (className || "combo-pic-svg") + '" width="' + size + '" height="' + size + '" viewBox="0 0 64 64" aria-hidden="true">' +
      badge() + draw(name) + "</svg>";
  }

  window.ComboPictures = {
    match: match,
    group: group,
    html: html
  };
})();
