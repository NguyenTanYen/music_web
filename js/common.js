/* Thư viện dùng chung cho trang công khai (app.js) và trang admin (admin.js). */
(function () {
  "use strict";

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // Bỏ dấu tiếng Việt để tìm kiếm / tạo slug
  const strip = (s) => String(s || "").normalize("NFD")
    .replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();

  const slugify = (s) => strip(s).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "bai-hat";

  const fmtTime = (t) => {
    t = Number(t);
    if (!isFinite(t) || t < 0) return "0:00";
    const m = Math.floor(t / 60), s = Math.floor(t % 60);
    return m + ":" + String(s).padStart(2, "0");
  };

  const hash = (str) => [...String(str)].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);

  /* ---------- Ảnh bìa tự tạo (khi bài không có cover) ---------- */
  const PALETTES = [
    ["#7ee787", "#79c0ff"], ["#d2a8ff", "#ff7eb6"], ["#f2cc60", "#ffa657"],
    ["#79c0ff", "#d2a8ff"], ["#ff7eb6", "#f2cc60"], ["#56d4dd", "#7ee787"]
  ];

  function paintCover(el, song) {
    if (!el || !song) return;
    if (song.cover) {
      el.style.background = `#11151c url("${encodeURI(song.cover)}") center / cover no-repeat`;
      el.innerHTML = "";
      return;
    }
    const h = hash(song.id || song.title || "x");
    const [a, b] = PALETTES[h % PALETTES.length];
    let seed = h, bars = "";
    for (let i = 0; i < 24; i++) {
      seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
      const v = 14 + (seed % 62);
      bars += `<rect x="${i * 4.1 + 1.5}" y="${50 - v / 2}" width="2.2" height="${v}" rx="1.1"/>`;
    }
    const letter = esc((song.title || "?").replace(/^[^\p{L}\p{N}]+/u, "").charAt(0).toUpperCase() || "♪");
    el.style.background =
      `radial-gradient(circle at 25% 20%, ${a}66, transparent 55%),` +
      `radial-gradient(circle at 85% 90%, ${b}77, transparent 55%), #12161f`;
    el.innerHTML =
      `<svg class="wave" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
         <defs><linearGradient id="g${h}" x1="0" x2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
         <g fill="url(#g${h})">${bars}</g></svg>
       <span class="cover-glyph">${letter}</span>`;
  }

  /* ---------- Hợp âm & đổi tông ---------- */
  const SHARPS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const FLAT_TO_SHARP = { Db: "C#", Eb: "D#", Gb: "F#", Ab: "G#", Bb: "A#", Cb: "B", Fb: "E" };

  function shiftNote(note, n) {
    const i = SHARPS.indexOf(FLAT_TO_SHARP[note] || note);
    return i < 0 ? note : SHARPS[(((i + n) % 12) + 12) % 12];
  }
  function transposeChord(chord, n) {
    if (!n || !chord) return chord;
    // Chỉ đổi nốt gốc ở đầu hợp âm và sau dấu "/" (hợp âm đảo), giữ nguyên phần còn lại (m, 7, sus4...)
    return chord.replace(/([A-G](?:#|b)?)/g, (m, root, offset) =>
      (offset === 0 || chord[offset - 1] === "/") ? shiftNote(root, n) : m);
  }

  /* Lời bài hát -> HTML kiểu trình soạn code (có số dòng).
     Cú pháp: [C]chữ   |  # Tên đoạn  |  dòng trống ngăn đoạn */
  function renderLyrics(text, n = 0) {
    const lines = String(text || "").replace(/\r/g, "").replace(/^\n+|\n+$/g, "").split("\n");
    if (lines.length === 1 && !lines[0].trim()) return "";
    return lines.map((raw, idx) => {
      const no = `<span class="no">${idx + 1}</span>`;
      const line = raw.replace(/\s+$/, "");
      if (!line.trim()) return `<div class="row blank">${no}<span class="code"></span></div>`;
      if (line.trim().startsWith("#")) {
        return `<div class="row section">${no}<span class="code"><span class="cmt">// ${esc(line.trim().replace(/^#+\s*/, ""))}</span></span></div>`;
      }
      const parts = [];
      const re = /\[([^\]]+)\]/g;
      let last = 0, chord = "", m;
      while ((m = re.exec(line))) {
        if (m.index > last || chord) parts.push({ chord, text: line.slice(last, m.index) });
        chord = m[1].trim();
        last = re.lastIndex;
      }
      parts.push({ chord, text: line.slice(last) });
      if (!parts.some((p) => p.chord)) return `<div class="row">${no}<span class="code">${esc(line)}</span></div>`;
      const segs = parts.filter((p) => p.chord || p.text).map((p) =>
        `<span class="seg"><span class="chord">${esc(transposeChord(p.chord, n))}</span><span class="txt">${esc(p.text) || "&nbsp;"}</span></span>`
      ).join("");
      return `<div class="row has-chord">${no}<span class="code">${segs}</span></div>`;
    }).join("");
  }

  const plainLyrics = (text) => String(text || "").replace(/\r/g, "")
    .replace(/\[[^\]]*\]/g, "").replace(/^#+\s*/gm, "").replace(/^\n+|\n+$/g, "");

  /* ---------- Dữ liệu ---------- */
  function normalize(d) {
    d = d || {};
    const site = { artist: "", tagline: "", about: "", ...(d.site || {}) };
    site.contact = { email: "", facebook: "", youtube: "", ...(site.contact || {}) };
    const songs = (Array.isArray(d.songs) ? d.songs : []).map((s) => ({
      id: "", title: "", year: "", moods: [], key: "", tempo: "", duration: 0,
      audio: "", cover: "", sheet: "", note: "", lyrics: "", createdAt: "",
      ...s,
      moods: Array.isArray(s.moods) ? s.moods : []
    }));
    return { site, songs };
  }

  const DATA_HEADER = "/* Tự động tạo bởi admin.html. Có thể sửa tay, nhưng phần sau dấu = phải giữ đúng định dạng JSON. */\n";

  function serialize(data) {
    return DATA_HEADER + "window.MUSIC_DATA = " + JSON.stringify(normalize(data), null, 2) + ";\n";
  }

  function parseDataFile(text) {
    const k = text.indexOf("MUSIC_DATA");
    const i = text.indexOf("{", k);
    const j = text.lastIndexOf("}");
    if (k < 0 || i < 0 || j < i) throw new Error("data/songs.js không đúng định dạng (thiếu window.MUSIC_DATA).");
    return normalize(JSON.parse(text.slice(i, j + 1)));
  }

  // Nạp data/songs.js kèm tham số chống cache để bài mới hiện ngay sau khi deploy
  function loadData() {
    return new Promise((resolve) => {
      const s = document.createElement("script");
      s.src = "data/songs.js?v=" + Date.now();
      s.onload = () => resolve(normalize(window.MUSIC_DATA));
      s.onerror = () => resolve(normalize(null));
      document.head.appendChild(s);
    });
  }

  window.MC = {
    esc, strip, slugify, fmtTime, hash, paintCover,
    transposeChord, renderLyrics, plainLyrics,
    normalize, serialize, parseDataFile, loadData
  };
})();
