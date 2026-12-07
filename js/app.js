/* Trang công khai: danh sách bài, trang chi tiết, trình phát, tìm nhanh. */
(async function () {
  "use strict";
  const { esc, strip, fmtTime, paintCover, transposeChord, renderLyrics, plainLyrics } = window.MC;
  const $ = (id) => document.getElementById(id);
  const audio = $("audio");

  const DATA = await window.MC.loadData();
  const SITE = DATA.site;
  const SONGS = DATA.songs;

  const state = {
    mood: "Tất cả", query: "",
    queue: [], index: -1, current: null,
    detail: null, transpose: 0, lyricSize: 17
  };

  /* ---------------- Tiện ích ---------------- */
  let toastTimer;
  function toast(msg, kind = "") {
    const t = $("toast");
    t.textContent = msg;
    t.className = "toast show " + kind;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (t.className = "toast " + kind), 2200);
  }
  const songById = (id) => SONGS.find((s) => s.id === id);
  const isPlaying = (s) => !!(state.current && s && state.current.id === s.id && !audio.paused);
  const songLink = (s) => "#/bai-hat/" + encodeURIComponent(s.id);
  const metaLine = (s) => [s.year, s.key && "key " + s.key, s.tempo].filter(Boolean).join(" · ");

  /* ---------------- Hero: terminal gõ chữ ---------------- */
  function runTerminal() {
    const moods = [...new Set(SONGS.flatMap((s) => s.moods))];
    const script = [
      ["cmd", "whoami"],
      ["out", SITE.artist || "anonymous"],
      ["cmd", "ls ./songs | wc -l"],
      ["out", String(SONGS.length) + " bài hát, " + SONGS.filter((s) => s.audio).length + " bản demo"],
      ["cmd", "cat mood.txt"],
      ["hl", moods.length ? moods.join(" · ") : "yêu đời"],
      ["cmd", "./play --mood \"yêu đời\""]
    ];
    const el = $("term");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let html = "";
    const cursor = '<span class="cursor"></span>';
    const lineHTML = ([kind, text]) => kind === "cmd"
      ? `<span class="ps">$</span> ${esc(text)}\n`
      : `<span class="${kind === "hl" ? "hl" : "out"}">${esc(text)}</span>\n`;

    if (reduce) { el.innerHTML = script.map(lineHTML).join("") + cursor; return; }

    let i = 0;
    (function next() {
      if (i >= script.length) { el.innerHTML = html + cursor; return; }
      const [kind, text] = script[i++];
      if (kind !== "cmd") { html += lineHTML([kind, text]); el.innerHTML = html + cursor; return setTimeout(next, 260); }
      let c = 0;
      const prefix = '<span class="ps">$</span> ';
      (function type() {
        c++;
        el.innerHTML = html + prefix + esc(text.slice(0, c)) + cursor;
        if (c < text.length) return setTimeout(type, 38 + Math.random() * 50);
        if (i >= script.length) { html += prefix + esc(text); el.innerHTML = html + cursor; return; }
        html += prefix + esc(text) + "\n";
        setTimeout(next, 320);
      })();
    })();
  }

  /* ---------------- Danh sách ---------------- */
  function filtered() {
    const q = strip(state.query.trim());
    return SONGS.filter((s) => {
      if (state.mood !== "Tất cả" && !s.moods.includes(state.mood)) return false;
      if (!q) return true;
      return strip(s.title).includes(q) || strip(plainLyrics(s.lyrics)).includes(q) || s.moods.some((m) => strip(m).includes(q));
    });
  }

  function renderChips() {
    const moods = ["Tất cả", ...new Set(SONGS.flatMap((s) => s.moods))];
    $("moodChips").innerHTML = moods.map((m) =>
      `<button class="chip ${m === state.mood ? "active" : ""}" data-mood="${esc(m)}">--mood=${esc(m)}</button>`).join("");
  }

  function renderGrid() {
    const list = filtered();
    $("emptyMsg").hidden = list.length > 0;
    $("countLabel").textContent = `// ${list.length}/${SONGS.length} bài`;
    $("songGrid").innerHTML = list.map((s, i) => `
      <div class="card ${state.current && state.current.id === s.id ? "playing" : ""}" data-id="${esc(s.id)}"
           style="animation-delay:${Math.min(i, 12) * 45}ms" tabindex="0" role="link" aria-label="Mở bài ${esc(s.title)}">
        <div class="card-file"><span class="fname">${esc(s.id)}.mp3</span><span class="dur">${s.duration ? fmtTime(s.duration) : ""}</span></div>
        <div class="cover"></div>
        ${s.audio
          ? `<button class="quick-play" data-play="${esc(s.id)}" aria-label="Phát ${esc(s.title)}">${isPlaying(s) ? "❚❚" : "▶"}</button>`
          : `<span class="no-demo">chưa có demo</span>`}
        <div class="card-body">
          <h3>${esc(s.title)}</h3>
          <p class="card-meta">${esc(metaLine(s)) || "&nbsp;"}</p>
          <div class="tags">${s.moods.map((m) => `<span class="tag">#${esc(m)}</span>`).join("")}</div>
        </div>
      </div>`).join("");
    $("songGrid").querySelectorAll(".card").forEach((card) => paintCover(card.querySelector(".cover"), songById(card.dataset.id)));
  }

  /* ---------------- Chi tiết ---------------- */
  function showDetail(song) {
    if (!state.detail || state.detail.id !== song.id) state.transpose = 0;
    state.detail = song;
    $("listView").hidden = true;
    $("hero").hidden = true;
    $("detailView").hidden = false;
    paintCover($("dCover"), song);
    $("dTitle").textContent = song.title;
    $("dFile").textContent = song.id + ".lyrics";
    $("dMeta").innerHTML = [
      song.year && `<span>year: <b>${esc(song.year)}</b></span>`,
      song.key && `<span>key: <b>${esc(song.key)}</b></span>`,
      song.tempo && `<span>tempo: <b>${esc(song.tempo)}</b></span>`,
      song.duration && `<span>len: <b>${fmtTime(song.duration)}</b></span>`,
      ...song.moods.map((m) => `<span>#${esc(m)}</span>`)
    ].filter(Boolean).join("");
    $("dNote").textContent = song.note || "";
    $("dNote").hidden = !song.note;
    $("dSheet").hidden = !song.sheet;
    if (song.sheet) $("dSheet").href = song.sheet;
    $("dPlay").disabled = !song.audio;
    $("transposeBox").hidden = !/\[[^\]]+\]/.test(song.lyrics || "");
    drawLyrics();
    updatePlayButtons();
    document.title = song.title + " · " + (SITE.artist || "~/music");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function drawLyrics() {
    const song = state.detail;
    if (!song) return;
    const html = renderLyrics(song.lyrics, state.transpose);
    $("dLyrics").innerHTML = html || `<p class="placeholder">// TODO: lời bài hát đang được cập nhật…</p>`;
    const t = state.transpose;
    const newKey = song.key ? transposeChord(song.key, t) : "";
    $("tLabel").textContent = t ? `${t > 0 ? "+" : ""}${t}${newKey ? " → " + newKey : ""}` : "key: gốc";
    const n = String(song.lyrics || "").trim() ? String(song.lyrics).trim().split("\n").length : 0;
    $("dLines").textContent = `Ln ${n} · ${song.audio ? "demo ✓" : "no demo"}`;
  }

  function showList() {
    state.detail = null;
    $("detailView").hidden = true;
    $("listView").hidden = false;
    $("hero").hidden = false;
    document.title = (SITE.artist ? SITE.artist + " · " : "") + "~/music";
    renderGrid();
  }

  function route() {
    const m = location.hash.match(/^#\/bai-hat\/(.+)$/);
    if (m) {
      const song = songById(decodeURIComponent(m[1]));
      if (song) return showDetail(song);
    }
    if (["#about", "#songs"].includes(location.hash)) {
      if (!$("detailView").hidden) { showList(); setTimeout(() => document.querySelector(location.hash).scrollIntoView(), 0); }
      return;
    }
    showList();
  }

  /* ---------------- Trình phát ---------------- */
  function playSong(song, queue) {
    if (!song) return;
    if (queue) state.queue = queue.filter((s) => s.audio);
    if (!state.queue.some((s) => s.id === song.id)) state.queue = SONGS.filter((s) => s.audio);
    state.index = state.queue.findIndex((s) => s.id === song.id);

    if (state.current && state.current.id === song.id) { togglePlay(); return; }
    state.current = song;
    $("player").hidden = false;
    paintCover($("pCover"), song);
    $("pTitle").textContent = song.title;
    $("pTitle").href = songLink(song);
    setStatus("loading…");
    $("pSeek").value = 0;
    $("pCur").textContent = "0:00";
    $("pDur").textContent = song.duration ? fmtTime(song.duration) : "0:00";

    if (!song.audio) { audio.removeAttribute("src"); audio.load(); setStatus("bài này chưa có demo", true); refreshUI(); return; }
    initViz();
    audio.src = song.audio;
    audio.play().catch(() => {});
    setMediaSession(song);
    refreshUI();
  }

  function togglePlay() {
    if (!state.current) { const first = filtered().find((s) => s.audio); if (first) playSong(first, filtered()); else toast("Chưa có bài nào có demo", "err"); return; }
    if (!audio.src) return;
    if (audio.paused) { resumeViz(); audio.play().catch(() => {}); } else audio.pause();
  }

  function step(dir) {
    if (!state.queue.length) return;
    const next = (state.index + dir + state.queue.length) % state.queue.length;
    state.current = null;
    playSong(state.queue[next]);
  }

  function setStatus(text, err = false) {
    $("pStatus").textContent = text;
    $("pStatus").classList.toggle("err", err);
  }

  function updatePlayButtons() {
    const playing = !!state.current && !audio.paused;
    $("pPlay").textContent = playing ? "❚❚" : "▶";
    if (state.detail) {
      const same = state.current && state.current.id === state.detail.id;
      $("dPlay").textContent = !state.detail.audio ? "chưa có demo" : (same && playing ? "❚❚ Tạm dừng" : "▶ Nghe demo");
    }
  }

  function refreshUI() {
    updatePlayButtons();
    document.querySelectorAll(".card").forEach((c) => {
      const s = songById(c.dataset.id);
      c.classList.toggle("playing", !!(state.current && state.current.id === c.dataset.id));
      const b = c.querySelector(".quick-play");
      if (b) b.textContent = isPlaying(s) ? "❚❚" : "▶";
    });
  }

  function setMediaSession(song) {
    if (!("mediaSession" in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: song.title, artist: SITE.artist || "",
        artwork: song.cover ? [{ src: new URL(song.cover, location.href).href }] : []
      });
      navigator.mediaSession.setActionHandler("previoustrack", () => step(-1));
      navigator.mediaSession.setActionHandler("nexttrack", () => step(1));
    } catch { /* trình duyệt cũ */ }
  }

  let seeking = false;
  audio.addEventListener("play", () => { setStatus("▶ đang phát"); refreshUI(); });
  audio.addEventListener("pause", () => { if (state.current) setStatus("❚❚ tạm dừng"); refreshUI(); });
  audio.addEventListener("loadedmetadata", () => { $("pDur").textContent = fmtTime(audio.duration); });
  audio.addEventListener("timeupdate", () => {
    $("pCur").textContent = fmtTime(audio.currentTime);
    if (audio.duration && !seeking) $("pSeek").value = (audio.currentTime / audio.duration) * 1000;
  });
  audio.addEventListener("ended", () => { if (!audio.loop) step(1); });
  audio.addEventListener("error", () => {
    if (state.current && state.current.audio) setStatus("không tải được file demo: " + state.current.audio, true);
    refreshUI();
  });
  $("pSeek").addEventListener("input", () => { seeking = true; if (audio.duration) $("pCur").textContent = fmtTime($("pSeek").value / 1000 * audio.duration); });
  $("pSeek").addEventListener("change", () => { if (audio.duration) audio.currentTime = $("pSeek").value / 1000 * audio.duration; seeking = false; });
  $("pVol").addEventListener("input", (e) => { audio.volume = e.target.value; });
  $("pPlay").addEventListener("click", togglePlay);
  $("pPrev").addEventListener("click", () => (audio.currentTime > 3 ? (audio.currentTime = 0) : step(-1)));
  $("pNext").addEventListener("click", () => step(1));
  $("pLoop").addEventListener("click", () => {
    audio.loop = !audio.loop;
    $("pLoop").classList.toggle("on", audio.loop);
    toast(audio.loop ? "loop: on" : "loop: off");
  });

  /* ---------------- Visualizer (Web Audio) ---------------- */
  // Chỉ bật khi chạy qua http(s): mở bằng file:// thì trình duyệt có thể tắt tiếng nguồn âm thanh.
  let actx = null, analyser = null, vizData = null, vizStarted = false;
  function initViz() {
    if (vizStarted || !/^https?:$/.test(location.protocol)) return;
    vizStarted = true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      actx = new AC();
      const src = actx.createMediaElementSource(audio);
      analyser = actx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = .8;
      src.connect(analyser);
      analyser.connect(actx.destination);
      vizData = new Uint8Array(analyser.frequencyBinCount);
      drawViz();
    } catch { actx = null; analyser = null; }
  }
  function resumeViz() { if (actx && actx.state === "suspended") actx.resume(); }
  function drawViz() {
    const cv = $("viz"), ctx = cv.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    (function frame() {
      requestAnimationFrame(frame);
      if (!analyser || $("player").hidden) return;
      const w = cv.clientWidth, h = cv.clientHeight;
      if (cv.width !== w * dpr) { cv.width = w * dpr; cv.height = h * dpr; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      analyser.getByteFrequencyData(vizData);
      const n = 48, bw = w / n;
      const grad = ctx.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0, "#7ee787"); grad.addColorStop(.5, "#79c0ff"); grad.addColorStop(1, "#d2a8ff");
      ctx.fillStyle = grad;
      for (let i = 0; i < n; i++) {
        const v = vizData[Math.floor(i / n * vizData.length * .75)] / 255;
        const bh = Math.max(2, v * h);
        ctx.fillRect(i * bw + 1, h - bh, bw - 2, bh);
      }
    })();
  }
  audio.addEventListener("play", resumeViz);

  /* ---------------- Command palette ---------------- */
  let palSel = 0, palList = [];
  function openPalette() {
    $("palette").hidden = false;
    $("paletteInput").value = "";
    renderPalette();
    setTimeout(() => $("paletteInput").focus(), 0);
  }
  function closePalette() { $("palette").hidden = true; }
  function renderPalette() {
    const q = strip($("paletteInput").value.trim());
    palList = SONGS.filter((s) => !q || strip(s.title).includes(q) || strip(plainLyrics(s.lyrics)).includes(q)).slice(0, 30);
    palSel = Math.min(palSel, Math.max(0, palList.length - 1));
    $("paletteList").innerHTML = palList.length
      ? palList.map((s, i) => `<li class="${i === palSel ? "sel" : ""}" data-i="${i}"><span class="pt">${esc(s.title)}</span><span class="pm">${esc(metaLine(s))}</span></li>`).join("")
      : `<li class="none">không có kết quả</li>`;
  }
  function choosePalette(play) {
    const s = palList[palSel];
    if (!s) return;
    closePalette();
    if (play) playSong(s, SONGS); else location.hash = songLink(s);
  }
  $("cmdBtn").addEventListener("click", openPalette);
  $("paletteInput").addEventListener("input", () => { palSel = 0; renderPalette(); });
  $("paletteInput").addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { palSel = Math.min(palSel + 1, palList.length - 1); renderPalette(); e.preventDefault(); }
    else if (e.key === "ArrowUp") { palSel = Math.max(palSel - 1, 0); renderPalette(); e.preventDefault(); }
    else if (e.key === "Enter") { choosePalette(e.shiftKey); e.preventDefault(); }
    else if (e.key === "Escape") closePalette();
  });
  $("paletteList").addEventListener("click", (e) => {
    const li = e.target.closest("li[data-i]");
    if (li) { palSel = +li.dataset.i; choosePalette(false); }
  });
  $("palette").addEventListener("click", (e) => { if (e.target.id === "palette") closePalette(); });

  /* ---------------- Sự kiện giao diện ---------------- */
  $("songGrid").addEventListener("click", (e) => {
    const pb = e.target.closest("[data-play]");
    if (pb) { e.stopPropagation(); playSong(songById(pb.dataset.play), filtered()); return; }
    const card = e.target.closest(".card");
    if (card) location.hash = songLink(songById(card.dataset.id));
  });
  $("songGrid").addEventListener("keydown", (e) => {
    const card = e.target.closest(".card");
    if (card && e.key === "Enter" && e.target === card) location.hash = songLink(songById(card.dataset.id));
  });
  $("moodChips").addEventListener("click", (e) => {
    const c = e.target.closest(".chip");
    if (!c) return;
    state.mood = c.dataset.mood;
    renderChips(); renderGrid();
  });
  $("search").addEventListener("input", (e) => { state.query = e.target.value; renderGrid(); });

  $("playAllBtn").addEventListener("click", () => {
    const list = filtered().filter((s) => s.audio);
    if (!list.length) { toast("Chưa có bài nào có demo", "err"); return; }
    state.current = null;
    playSong(list[0], list);
  });
  $("dPlay").addEventListener("click", () => state.detail && playSong(state.detail));
  $("dCopy").addEventListener("click", async () => {
    if (!state.detail) return;
    try { await navigator.clipboard.writeText(state.detail.title + "\n\n" + plainLyrics(state.detail.lyrics)); toast("đã copy lời bài hát ✓", "ok"); }
    catch { toast("trình duyệt không cho copy", "err"); }
  });
  $("dShare").addEventListener("click", async () => {
    if (!state.detail) return;
    const url = location.href.split("#")[0] + songLink(state.detail);
    try { await navigator.clipboard.writeText(url); toast("đã copy link ✓", "ok"); }
    catch { toast(url); }
  });
  $("chordToggle").addEventListener("click", (e) => {
    const on = !e.currentTarget.classList.contains("on");
    e.currentTarget.classList.toggle("on", on);
    e.currentTarget.textContent = "chords: " + (on ? "on" : "off");
    e.currentTarget.setAttribute("aria-pressed", on);
    $("dLyrics").classList.toggle("no-chords", !on);
    $("transposeBox").style.visibility = on ? "" : "hidden";
  });
  const shiftKey = (d) => { state.transpose = (state.transpose + d) % 12; drawLyrics(); };
  $("tUp").addEventListener("click", () => shiftKey(1));
  $("tDown").addEventListener("click", () => shiftKey(-1));
  const setSize = (d) => {
    state.lyricSize = Math.min(28, Math.max(13, state.lyricSize + d));
    document.documentElement.style.setProperty("--lyric-size", state.lyricSize + "px");
  };
  $("fUp").addEventListener("click", () => setSize(1));
  $("fDown").addEventListener("click", () => setSize(-1));

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); $("palette").hidden ? openPalette() : closePalette(); return; }
    if (e.key === "Escape" && !$("palette").hidden) { closePalette(); return; }
    const tag = document.activeElement && document.activeElement.tagName;
    if (/INPUT|TEXTAREA|SELECT/.test(tag) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "/") { e.preventDefault(); if (!$("listView").hidden) $("search").focus(); else openPalette(); }
    else if (e.code === "Space" && tag !== "BUTTON" && state.current) { e.preventDefault(); togglePlay(); }
    else if (e.key === "ArrowRight" && state.current && audio.duration) audio.currentTime = Math.min(audio.duration, audio.currentTime + 5);
    else if (e.key === "ArrowLeft" && state.current) audio.currentTime = Math.max(0, audio.currentTime - 5);
    else if (e.key.toLowerCase() === "n" && state.current) step(1);
    else if (e.key.toLowerCase() === "p" && state.current) step(-1);
  });
  window.addEventListener("hashchange", route);

  /* Khung code bên phải phần "Về mình": dựng từ dữ liệu thật của trang */
  function renderAboutCode() {
    const str = (v) => `<span class="s">"${esc(v)}"</span>`;
    const num = (v) => `<span class="n">${v}</span>`;
    const moods = [...new Set(SONGS.flatMap((s) => s.moods))];
    const c = SITE.contact || {};
    const rows = [
      ["name", str(SITE.artist || "anonymous")],
      ["songs", num(SONGS.length)],
      ["demos", num(SONGS.filter((s) => s.audio).length)],
      ["moods", `[${moods.map(str).join('<span class="p">, </span>')}]`],
      ["purpose", str("giải toả tâm trạng")],
      ["vocal", str("chưa hay, nhưng thật lòng")],
      c.email && ["email", str(c.email)]
    ].filter(Boolean);
    $("aboutCode").innerHTML =
      `<span class="k">const</span> <span class="v">me</span> <span class="p">= {</span>\n` +
      rows.map(([k, v]) => `  ${k}<span class="p">:</span> ${v}<span class="p">,</span>`).join("\n") +
      `\n<span class="p">};</span>`;
  }

  /* ---------------- Khởi tạo ---------------- */
  const short = strip(SITE.artist || "music").split(" ").pop() || "music";
  $("logoName").textContent = short;
  $("artistName").textContent = SITE.artist || "~/music";
  $("tagline").textContent = SITE.tagline || "";
  $("aboutText").textContent = SITE.about || "";
  renderAboutCode();
  $("footName").textContent = SITE.artist || "";
  $("year").textContent = new Date().getFullYear();
  $("badges").innerHTML =
    `<span class="badge"><span>songs</span><span>${SONGS.length}</span></span>` +
    `<span class="badge p"><span>demos</span><span>${SONGS.filter((s) => s.audio).length}</span></span>` +
    `<span class="badge y"><span>mood</span><span>yêu đời</span></span>`;
  const c = SITE.contact || {};
  $("contact").innerHTML = [
    c.email && `<a class="btn" href="mailto:${esc(c.email)}">✉ email</a>`,
    c.facebook && `<a class="btn" href="${esc(c.facebook)}" target="_blank" rel="noopener">facebook</a>`,
    c.youtube && `<a class="btn" href="${esc(c.youtube)}" target="_blank" rel="noopener">youtube</a>`
  ].filter(Boolean).join("");

  renderChips();
  route();
  runTerminal();
})();
