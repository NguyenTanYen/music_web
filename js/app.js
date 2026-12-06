(function () {
  "use strict";

  const SITE = window.SITE || {};
  const SONGS = (window.SONGS || []).map((s) => ({ moods: [], ...s }));
  const $ = (id) => document.getElementById(id);
  const audio = $("audio");

  const state = {
    mood: "Tất cả",
    query: "",
    queue: [],          // danh sách đang phát (theo bộ lọc lúc bấm phát)
    index: -1,          // vị trí trong queue
    current: null,      // bài đang phát
    detail: null,       // bài đang xem chi tiết
    transpose: 0,
    lyricSize: 18
  };

  /* ---------------- Tiện ích ---------------- */
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const strip = (s) => String(s || "").normalize("NFD")
    .replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();

  const fmt = (t) => {
    if (!isFinite(t)) return "0:00";
    const m = Math.floor(t / 60), s = Math.floor(t % 60);
    return m + ":" + String(s).padStart(2, "0");
  };

  const hash = (str) => [...str].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

  const PALETTES = [
    ["#ff7a59", "#ffc94d"], ["#7fd1b9", "#8ec5ff"], ["#ff9ec7", "#ffc94d"],
    ["#8ec5ff", "#b79cff"], ["#ffb347", "#ff7a59"], ["#5ec9a0", "#ffe066"]
  ];

  function coverHTML(song) {
    if (song.cover) return "";
    const letter = esc((song.title || "?").replace(/^[^A-Za-zÀ-ỹ]+/, "").charAt(0).toUpperCase());
    return `<svg class="notes" viewBox="0 0 100 100" aria-hidden="true">
        <path d="M70 18v40a8 8 0 1 1-4-7V28l-26 6v32a8 8 0 1 1-4-7V26z" fill="#fff"/>
        <circle cx="20" cy="22" r="5" fill="#fff"/><circle cx="84" cy="80" r="4" fill="#fff"/>
      </svg><span class="initial">${letter}</span>`;
  }
  function paintCover(el, song) {
    if (song.cover) {
      el.style.backgroundImage = `url("${encodeURI(song.cover)}")`;
      el.innerHTML = "";
    } else {
      const [a, b] = PALETTES[hash(song.id || song.title) % PALETTES.length];
      el.style.backgroundImage = `linear-gradient(135deg, ${a}, ${b})`;
      el.innerHTML = coverHTML(song);
    }
  }

  /* ---------------- Hợp âm & đổi tông ---------------- */
  const SHARPS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const FLAT_TO_SHARP = { Db: "C#", Eb: "D#", Gb: "F#", Ab: "G#", Bb: "A#", Cb: "B", Fb: "E" };

  function shiftNote(note, n) {
    const base = FLAT_TO_SHARP[note] || note;
    const i = SHARPS.indexOf(base);
    if (i < 0) return note;
    return SHARPS[(((i + n) % 12) + 12) % 12];
  }
  function transposeChord(chord, n) {
    if (!n) return chord;
    return chord.replace(/([A-G](?:#|b)?)/g, (m, root, offset) => {
      // chỉ đổi gốc hợp âm ở đầu hoặc sau dấu "/" (hợp âm đảo)
      if (offset === 0 || chord[offset - 1] === "/") return shiftNote(root, n);
      return m;
    });
  }

  function renderLyrics(text, n) {
    const lines = String(text || "").replace(/^\n+|\n+$/g, "").split("\n");
    return lines.map((raw) => {
      const line = raw.replace(/\s+$/, "");
      if (!line.trim()) return `<div class="line blank"></div>`;
      if (line.trim().startsWith("#")) return `<div class="section">${esc(line.trim().replace(/^#+\s*/, ""))}</div>`;

      // Tách "[C]chữ [G]chữ" thành các đoạn {chord, text}
      const parts = [];
      const re = /\[([^\]]+)\]/g;
      let last = 0, chord = "", m;
      while ((m = re.exec(line))) {
        if (m.index > last || chord) parts.push({ chord, text: line.slice(last, m.index) });
        chord = m[1].trim();
        last = re.lastIndex;
      }
      parts.push({ chord, text: line.slice(last) });

      const hasChord = parts.some((p) => p.chord);
      if (!hasChord) return `<div class="line">${esc(line)}</div>`;
      return `<div class="line">${parts.filter((p) => p.chord || p.text).map((p) =>
        `<span class="seg"><span class="chord">${esc(transposeChord(p.chord, n))}</span><span class="txt">${esc(p.text) || "&nbsp;"}</span></span>`
      ).join("")}</div>`;
    }).join("");
  }

  const plainLyrics = (text) => String(text || "")
    .replace(/\[[^\]]*\]/g, "").replace(/^#+\s*/gm, "").replace(/^\n+|\n+$/g, "");

  /* ---------------- Danh sách ---------------- */
  function filtered() {
    const q = strip(state.query.trim());
    return SONGS.filter((s) => {
      if (state.mood !== "Tất cả" && !s.moods.includes(state.mood)) return false;
      if (!q) return true;
      return strip(s.title).includes(q) || strip(plainLyrics(s.lyrics)).includes(q);
    });
  }

  function renderChips() {
    const moods = ["Tất cả", ...new Set(SONGS.flatMap((s) => s.moods))];
    $("moodChips").innerHTML = moods.map((m) =>
      `<button class="chip ${m === state.mood ? "active" : ""}" data-mood="${esc(m)}">${esc(m)}</button>`).join("");
  }

  function renderGrid() {
    const list = filtered();
    $("emptyMsg").hidden = list.length > 0;
    const grid = $("songGrid");
    grid.innerHTML = list.map((s, i) => `
      <div class="card ${state.current && state.current.id === s.id ? "playing" : ""}" data-id="${esc(s.id)}" style="animation-delay:${i * 50}ms" tabindex="0" role="link" aria-label="Mở bài ${esc(s.title)}">
        <div class="cover"></div>
        <button class="quick-play" data-play="${esc(s.id)}" aria-label="Phát ${esc(s.title)}">${isPlaying(s) ? "❚❚" : "▶"}</button>
        <div class="card-body">
          <h3>${esc(s.title)}</h3>
          <p>${[s.year, s.key && "Tông " + s.key, s.tempo].filter(Boolean).map(esc).join(" · ")}</p>
          <div class="tags">${s.moods.map((m) => `<span class="tag">${esc(m)}</span>`).join("")}</div>
        </div>
      </div>`).join("");
    grid.querySelectorAll(".card").forEach((card) => {
      paintCover(card.querySelector(".cover"), SONGS.find((x) => x.id === card.dataset.id));
    });
  }

  const isPlaying = (s) => state.current && state.current.id === s.id && !audio.paused;

  /* ---------------- Chi tiết ---------------- */
  function showDetail(song) {
    state.detail = song;
    state.transpose = 0;
    $("listView").hidden = true;
    $("detailView").hidden = false;
    paintCover($("dCover"), song);
    $("dTitle").textContent = song.title;
    $("dMeta").innerHTML = [
      song.year && `Năm ${song.year}`, song.key && `Tông ${song.key}`, song.tempo, ...song.moods
    ].filter(Boolean).map((x) => `<li>${esc(x)}</li>`).join("");
    $("dNote").textContent = song.note || "";
    $("dSheet").hidden = !song.sheet;
    if (song.sheet) $("dSheet").href = song.sheet;
    $("transposeBox").hidden = !/\[[^\]]+\]/.test(song.lyrics || "");
    drawLyrics();
    updatePlayButtons();
    document.title = song.title + " · " + (SITE.artist || "Góc Nhạc Nhỏ");
    window.scrollTo({ top: $("detailView").offsetTop - 20, behavior: "smooth" });
  }

  function drawLyrics() {
    const song = state.detail;
    if (!song) return;
    $("dLyrics").innerHTML = song.lyrics ? renderLyrics(song.lyrics, state.transpose)
      : `<p class="note">Lời bài hát đang được cập nhật…</p>`;
    const t = state.transpose;
    let label = "Tông gốc";
    if (t) {
      const newKey = song.key ? transposeChord(song.key, t) : "";
      label = (t > 0 ? "+" : "") + t + (newKey ? " → " + newKey : "");
    }
    $("tLabel").textContent = label;
  }

  function showList() {
    state.detail = null;
    $("detailView").hidden = true;
    $("listView").hidden = false;
    document.title = "Góc Nhạc Nhỏ · " + (SITE.artist || "");
    renderGrid();
  }

  function route() {
    const m = location.hash.match(/^#\/bai-hat\/(.+)$/);
    if (m) {
      const song = SONGS.find((s) => s.id === decodeURIComponent(m[1]));
      if (song) return showDetail(song);
    }
    if (location.hash === "#about") { if (!$("detailView").hidden) showList(); return; }
    showList();
  }

  /* ---------------- Trình phát ---------------- */
  function playSong(song, queue) {
    if (queue) state.queue = queue;
    if (!state.queue.some((s) => s.id === song.id)) state.queue = SONGS.slice();
    state.index = state.queue.findIndex((s) => s.id === song.id);

    if (state.current && state.current.id === song.id) { togglePlay(); return; }

    state.current = song;
    $("player").hidden = false;
    paintCover($("pCover"), song);
    $("pTitle").textContent = song.title;
    $("pTitle").href = "#/bai-hat/" + encodeURIComponent(song.id);
    $("pStatus").textContent = "Đang tải…";

    if (!song.audio) { $("pStatus").textContent = "Bài này chưa có bản demo"; audio.removeAttribute("src"); refreshUI(); return; }
    audio.src = song.audio;
    audio.play().catch(() => {});
    setMediaSession(song);
    refreshUI();
  }

  function togglePlay() {
    if (!state.current) { if (SONGS[0]) playSong(SONGS[0], filtered()); return; }
    if (!audio.src) return;
    audio.paused ? audio.play().catch(() => {}) : audio.pause();
  }

  function step(dir) {
    if (!state.queue.length) return;
    const next = (state.index + dir + state.queue.length) % state.queue.length;
    state.current = null; // ép tải bài mới
    playSong(state.queue[next]);
  }

  function updatePlayButtons() {
    const playing = state.current && !audio.paused;
    $("pPlay").textContent = playing ? "❚❚" : "▶";
    if (state.detail) {
      const same = state.current && state.current.id === state.detail.id;
      $("dPlay").textContent = same && playing ? "❚❚ Tạm dừng" : "▶ Nghe demo";
      $("dPlay").disabled = false;
    }
  }

  function refreshUI() {
    updatePlayButtons();
    document.querySelectorAll(".card").forEach((c) => {
      const s = SONGS.find((x) => x.id === c.dataset.id);
      const on = state.current && state.current.id === c.dataset.id;
      c.classList.toggle("playing", !!on);
      const b = c.querySelector(".quick-play");
      if (b) b.textContent = s && isPlaying(s) ? "❚❚" : "▶";
    });
  }

  function setMediaSession(song) {
    if (!("mediaSession" in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: song.title, artist: SITE.artist || "",
      artwork: song.cover ? [{ src: song.cover }] : []
    });
    navigator.mediaSession.setActionHandler("previoustrack", () => step(-1));
    navigator.mediaSession.setActionHandler("nexttrack", () => step(1));
  }

  audio.addEventListener("play", () => { $("pStatus").textContent = "Đang phát"; refreshUI(); });
  audio.addEventListener("pause", () => { $("pStatus").textContent = "Tạm dừng"; refreshUI(); });
  audio.addEventListener("loadedmetadata", () => { $("pDur").textContent = fmt(audio.duration); });
  audio.addEventListener("timeupdate", () => {
    $("pCur").textContent = fmt(audio.currentTime);
    if (audio.duration && !seeking) $("pSeek").value = (audio.currentTime / audio.duration) * 1000;
  });
  audio.addEventListener("ended", () => { if (!audio.loop) step(1); });
  audio.addEventListener("error", () => {
    if (!state.current) return;
    $("pStatus").textContent = "Chưa tìm thấy file demo (" + state.current.audio + ")";
    refreshUI();
  });

  let seeking = false;
  $("pSeek").addEventListener("input", () => {
    seeking = true;
    if (audio.duration) $("pCur").textContent = fmt(($("pSeek").value / 1000) * audio.duration);
  });
  $("pSeek").addEventListener("change", () => {
    if (audio.duration) audio.currentTime = ($("pSeek").value / 1000) * audio.duration;
    seeking = false;
  });
  $("pVol").addEventListener("input", (e) => { audio.volume = e.target.value; });
  $("pPlay").addEventListener("click", togglePlay);
  $("pPrev").addEventListener("click", () => (audio.currentTime > 3 ? (audio.currentTime = 0) : step(-1)));
  $("pNext").addEventListener("click", () => step(1));
  $("pLoop").addEventListener("click", () => {
    audio.loop = !audio.loop;
    $("pLoop").classList.toggle("on", audio.loop);
  });

  /* ---------------- Sự kiện giao diện ---------------- */
  $("songGrid").addEventListener("click", (e) => {
    const pb = e.target.closest("[data-play]");
    if (pb) {
      e.stopPropagation();
      playSong(SONGS.find((s) => s.id === pb.dataset.play), filtered());
      return;
    }
    const card = e.target.closest(".card");
    if (card) location.hash = "#/bai-hat/" + encodeURIComponent(card.dataset.id);
  });
  $("songGrid").addEventListener("keydown", (e) => {
    const card = e.target.closest(".card");
    if (card && e.key === "Enter") location.hash = "#/bai-hat/" + encodeURIComponent(card.dataset.id);
  });
  $("moodChips").addEventListener("click", (e) => {
    const c = e.target.closest(".chip");
    if (!c) return;
    state.mood = c.dataset.mood;
    renderChips(); renderGrid();
  });
  $("search").addEventListener("input", (e) => { state.query = e.target.value; renderGrid(); });

  $("playAllBtn").addEventListener("click", () => {
    const list = filtered();
    if (!list.length) return;
    state.current = null;
    playSong(list[0], list);
  });
  $("dPlay").addEventListener("click", () => state.detail && playSong(state.detail));
  $("dCopy").addEventListener("click", async () => {
    if (!state.detail) return;
    const text = state.detail.title + "\n\n" + plainLyrics(state.detail.lyrics);
    try { await navigator.clipboard.writeText(text); $("dCopy").textContent = "Đã sao chép ✓"; }
    catch { $("dCopy").textContent = "Trình duyệt không cho sao chép"; }
    setTimeout(() => ($("dCopy").textContent = "Sao chép lời"), 1800);
  });
  $("chordToggle").addEventListener("change", (e) => {
    $("dLyrics").classList.toggle("no-chords", !e.target.checked);
    $("transposeBox").style.visibility = e.target.checked ? "" : "hidden";
  });
  // Giữ độ dịch trong khoảng -11..+11 (12 nửa cung = về tông gốc)
  const shiftKey = (d) => { state.transpose = (state.transpose + d) % 12; drawLyrics(); };
  $("tUp").addEventListener("click", () => shiftKey(1));
  $("tDown").addEventListener("click", () => shiftKey(-1));
  const setSize = (d) => {
    state.lyricSize = Math.min(28, Math.max(14, state.lyricSize + d));
    document.documentElement.style.setProperty("--lyric-size", state.lyricSize + "px");
  };
  $("fUp").addEventListener("click", () => setSize(2));
  $("fDown").addEventListener("click", () => setSize(-2));

  document.addEventListener("keydown", (e) => {
    if (e.code === "Space" && !/INPUT|TEXTAREA|BUTTON/.test(document.activeElement.tagName) && state.current) {
      e.preventDefault(); togglePlay();
    }
  });
  window.addEventListener("hashchange", route);

  /* ---------------- Khởi tạo ---------------- */
  $("artistName").textContent = SITE.artist || "Góc Nhạc Nhỏ";
  $("tagline").textContent = SITE.tagline || "";
  $("aboutText").textContent = SITE.about || "";
  $("footName").textContent = SITE.artist || "";
  $("year").textContent = new Date().getFullYear();
  $("stats").textContent = SONGS.length + " bài hát · " + SONGS.filter((s) => s.audio).length + " bản demo";
  const c = SITE.contact || {};
  $("contact").innerHTML = [
    c.email && `<a class="btn btn-ghost" href="mailto:${esc(c.email)}">✉ Email</a>`,
    c.facebook && `<a class="btn btn-ghost" href="${esc(c.facebook)}" target="_blank" rel="noopener">Facebook</a>`,
    c.youtube && `<a class="btn btn-ghost" href="${esc(c.youtube)}" target="_blank" rel="noopener">YouTube</a>`
  ].filter(Boolean).join("");

  renderChips();
  route();
})();
