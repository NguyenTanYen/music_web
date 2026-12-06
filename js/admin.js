/* Trang admin: đăng nhập bằng GitHub token, thêm/sửa/xoá bài, upload file, sắp xếp, cài đặt trang.
   Mỗi lần lưu = 1 commit vào repo -> GitHub Pages tự deploy lại sau khoảng 1 phút. */
(function () {
  "use strict";
  const { esc, slugify, fmtTime, paintCover, renderLyrics, normalize, serialize, parseDataFile } = window.MC;
  const { GitHubRepo, bufferToBase64 } = window.GH;
  const $ = (id) => document.getElementById(id);

  const AUTH_KEY = "music-admin-auth";
  const DATA_PATH = "data/songs.js";
  const NEW = "__new__";
  const FOLDERS = { audio: "audio", cover: "covers", sheet: "sheets" };
  const MAX_MB = { audio: 95, cover: 15, sheet: 30 };

  let gh = null;
  let data = normalize(null);
  let sel = null;            // id bài đang mở, NEW, "settings" hoặc null
  let dirty = false;         // form có thay đổi chưa lưu
  let orderDirty = false;    // thứ tự bài đã đổi nhưng chưa lưu
  let idTouched = false;     // người dùng đã tự sửa id
  let files = {};            // { audio|cover|sheet: { file, clear, url, duration } }

  /* ================= TIỆN ÍCH ================= */
  let toastTimer;
  function toast(msg, kind = "") {
    const t = $("toast");
    t.textContent = msg;
    t.className = "toast show " + kind;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (t.className = "toast " + kind), 2600);
  }

  function log(msg, kind = "") {
    const time = new Date().toTimeString().slice(0, 8);
    const el = $("log");
    el.insertAdjacentHTML("beforeend", `<span class="l-time">[${time}]</span> <span class="l-${kind || "info"}">${esc(msg)}</span>\n`);
    el.scrollTop = el.scrollHeight;
  }

  function ask(title, msg, okLabel = "ok", danger = false) {
    return new Promise((resolve) => {
      $("modalTitle").textContent = title;
      $("modalMsg").textContent = msg;
      $("modalOk").textContent = okLabel;
      $("modalOk").className = "btn " + (danger ? "danger-btn" : "btn-primary");
      $("modal").hidden = false;
      $("modalOk").focus();
      const done = (v) => {
        $("modal").hidden = true;
        $("modalOk").onclick = $("modalCancel").onclick = null;
        document.removeEventListener("keydown", onKey);
        resolve(v);
      };
      const onKey = (e) => { if (e.key === "Escape") done(false); };
      document.addEventListener("keydown", onKey);
      $("modalOk").onclick = () => done(true);
      $("modalCancel").onclick = () => done(false);
    });
  }

  function busy(btn, on, label) {
    if (!btn) return;
    if (on) { btn.dataset.label = btn.textContent; btn.textContent = label || "đang xử lý"; btn.classList.add("busy"); btn.disabled = true; }
    else { btn.textContent = btn.dataset.label || btn.textContent; btn.classList.remove("busy"); btn.disabled = false; }
  }

  const fmtSize = (b) => b > 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB";
  const isLocal = (p) => !!p && !/^[a-z]+:/i.test(p);
  const extOf = (name) => (String(name).split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "bin";
  const today = () => new Date().toISOString().slice(0, 10);
  const setDirty = (v) => { dirty = v; $("dirtyDot").hidden = !v; };

  function audioDuration(file) {
    return new Promise((resolve) => {
      const a = new Audio();
      const url = URL.createObjectURL(file);
      a.preload = "metadata";
      a.onloadedmetadata = () => { resolve(isFinite(a.duration) ? Math.round(a.duration) : 0); URL.revokeObjectURL(url); };
      a.onerror = () => { resolve(0); URL.revokeObjectURL(url); };
      a.src = url;
    });
  }

  /* ================= ĐĂNG NHẬP ================= */
  function saveAuth(auth, remember) {
    try {
      localStorage.removeItem(AUTH_KEY); sessionStorage.removeItem(AUTH_KEY);
      (remember ? localStorage : sessionStorage).setItem(AUTH_KEY, JSON.stringify(auth));
    } catch { /* storage bị chặn: chỉ đăng nhập trong phiên này */ }
  }
  function loadAuth() {
    try { return JSON.parse(localStorage.getItem(AUTH_KEY) || sessionStorage.getItem(AUTH_KEY) || "null"); }
    catch { return null; }
  }
  function clearAuth() {
    try { localStorage.removeItem(AUTH_KEY); sessionStorage.removeItem(AUTH_KEY); } catch { /* bỏ qua */ }
  }

  async function login(auth, remember, silent = false) {
    const [owner, repo] = auth.repo.split("/");
    gh = new GitHubRepo({ owner, repo, branch: auth.branch || "main", token: auth.token });
    $("loginErr").hidden = true;
    try {
      await gh.verify();
      if (remember !== undefined) saveAuth(auth, remember);
      $("loginView").hidden = true;
      $("appView").hidden = false;
      $("navActions").hidden = false;
      $("repoBadge").textContent = `${owner}/${repo}@${gh.branch}`;
      log(`đã đăng nhập vào ${owner}/${repo} (branch ${gh.branch})`, "ok");
    } catch (e) {
      gh = null;
      if (silent) { if (e.status === 401) clearAuth(); return; }
      $("loginErr").textContent = e.message;
      $("loginErr").hidden = false;
      return;
    }
    try { await loadAll(); }
    catch (e) { log("✗ " + e.message, "err"); showWelcome(); }
  }

  $("loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const auth = { repo: $("lgRepo").value.trim(), branch: $("lgBranch").value.trim() || "main", token: $("lgToken").value.trim() };
    if (!/^[\w.-]+\/[\w.-]+$/.test(auth.repo)) { $("loginErr").textContent = "repo phải có dạng owner/ten-repo"; $("loginErr").hidden = false; return; }
    busy($("loginBtn"), true, "đang kiểm tra token");
    await login(auth, $("lgRemember").checked);
    busy($("loginBtn"), false);
  });

  $("logoutBtn").addEventListener("click", async () => {
    if (dirty && !(await ask("Đăng xuất?", "Thay đổi chưa lưu sẽ bị mất.", "đăng xuất", true))) return;
    clearAuth();
    gh = null; setDirty(false);
    $("appView").hidden = true; $("navActions").hidden = true; $("loginView").hidden = false;
    $("lgToken").value = "";
  });

  /* ================= DỮ LIỆU ================= */
  async function loadAll() {
    log(`git pull (${DATA_PATH})`, "cmd");
    const text = await gh.readText(DATA_PATH);
    if (text == null) {
      data = normalize(null);
      log(`chưa có ${DATA_PATH} trên repo, sẽ tạo mới khi bạn lưu lần đầu`, "info");
    } else {
      try { data = parseDataFile(text); }
      catch (e) { log("không đọc được " + DATA_PATH + ": " + e.message, "err"); toast("Lỗi đọc dữ liệu, xem terminal", "err"); throw e; }
    }
    orderDirty = false; $("saveOrderBtn").hidden = true;
    log(`đã tải ${data.songs.length} bài`, "ok");
    renderList();
    if (sel && sel !== NEW && sel !== "settings" && data.songs.some((s) => s.id === sel)) openSong(sel);
    else showWelcome();
  }

  async function commitData(newData, message, extra = { put: [], remove: [] }, btn) {
    busy(btn, true, "đang đẩy lên github");
    try {
      const put = [...(extra.put || []), { path: DATA_PATH, text: serialize(newData) }];
      const commit = await gh.commit(message, { put, remove: extra.remove || [] }, (m) => log(m, "cmd"));
      data = normalize(newData);
      orderDirty = false; $("saveOrderBtn").hidden = true;
      log(`✓ ${commit.sha.slice(0, 7)} ${message}`, "ok");
      log("GitHub Pages sẽ cập nhật trang công khai sau khoảng 1 phút.", "info");
      toast("Đã đăng ✓ trang cập nhật sau ~1 phút", "ok");
      return true;
    } catch (e) {
      log("✗ " + e.message, "err");
      toast(e.message, "err");
      return false;
    } finally {
      busy(btn, false);
    }
  }

  /* ================= SIDEBAR ================= */
  function renderList() {
    $("songCount").textContent = data.songs.length;
    $("settingsBtn").classList.toggle("active", sel === "settings");
    $("songList").innerHTML = data.songs.length ? data.songs.map((s, i) => `
      <li class="${s.id === sel ? "active" : ""}" data-id="${esc(s.id)}">
        <button class="pick" type="button" title="${esc(s.title)}">
          <b>${esc(s.title || "(chưa đặt tên)")}</b>
          <small class="${s.audio ? "ok" : ""}">${s.audio ? "♪ " + (s.duration ? fmtTime(s.duration) : "demo") : "không demo"} · ${esc(s.id)}</small>
        </button>
        <button class="mv" type="button" data-mv="-1" ${i === 0 ? "disabled" : ""} aria-label="Lên">▲</button>
        <button class="mv" type="button" data-mv="1" ${i === data.songs.length - 1 ? "disabled" : ""} aria-label="Xuống">▼</button>
      </li>`).join("") : `<li class="empty-li">// chưa có bài nào</li>`;
  }

  $("songList").addEventListener("click", async (e) => {
    const li = e.target.closest("li[data-id]");
    if (!li) return;
    const id = li.dataset.id;
    const mv = e.target.closest("[data-mv]");
    if (mv) {
      const i = data.songs.findIndex((s) => s.id === id), j = i + Number(mv.dataset.mv);
      if (j < 0 || j >= data.songs.length) return;
      const songs = data.songs.slice();
      [songs[i], songs[j]] = [songs[j], songs[i]];
      data = { ...data, songs };
      orderDirty = true; $("saveOrderBtn").hidden = false;
      renderList();
      return;
    }
    if (id === sel) return;
    if (dirty && !(await ask("Bỏ thay đổi?", "Bài đang sửa có thay đổi chưa lưu.", "bỏ thay đổi", true))) return;
    openSong(id);
  });

  $("saveOrderBtn").addEventListener("click", async () => {
    if (await commitData(data, "chore: sắp xếp lại thứ tự bài hát", {}, $("saveOrderBtn"))) renderList();
  });

  $("newSongBtn").addEventListener("click", async () => {
    if (dirty && !(await ask("Bỏ thay đổi?", "Bài đang sửa có thay đổi chưa lưu.", "bỏ thay đổi", true))) return;
    openSong(NEW);
  });
  $("settingsBtn").addEventListener("click", async () => {
    if (dirty && !(await ask("Bỏ thay đổi?", "Bài đang sửa có thay đổi chưa lưu.", "bỏ thay đổi", true))) return;
    openSettings();
  });
  $("reloadBtn").addEventListener("click", async () => {
    if ((dirty || orderDirty) && !(await ask("Tải lại từ GitHub?", "Các thay đổi chưa lưu sẽ bị mất.", "tải lại", true))) return;
    setDirty(false);
    try { await loadAll(); toast("đã tải lại"); } catch { /* đã log */ }
  });

  function showPane(name) {
    $("welcomePane").hidden = name !== "welcome";
    $("songForm").hidden = name !== "song";
    $("settingsForm").hidden = name !== "settings";
  }
  function showWelcome() { sel = null; setDirty(false); showPane("welcome"); renderList(); }

  /* ================= FORM BÀI HÁT ================= */
  function openSong(id) {
    sel = id;
    const isNew = id === NEW;
    const s = isNew ? normalize({ songs: [{ year: new Date().getFullYear() }] }).songs[0] : data.songs.find((x) => x.id === id);
    if (!s) return showWelcome();
    Object.values(files).forEach((f) => f && f.url && URL.revokeObjectURL(f.url));
    files = { audio: {}, cover: {}, sheet: {} };
    idTouched = !isNew;

    $("formTab").textContent = (isNew ? "new-song" : s.id) + ".json";
    $("fTitle").value = s.title;
    $("fId").value = s.id;
    $("fId").readOnly = !isNew;
    $("fId").title = isNew ? "" : "Không đổi id của bài đã đăng để link cũ không bị hỏng";
    $("fYear").value = s.year || "";
    $("fKey").value = s.key || "";
    $("fTempo").value = s.tempo || "";
    $("fMoods").value = s.moods.join(", ");
    $("fNote").value = s.note || "";
    $("fLyrics").value = s.lyrics || "";
    $("deleteBtn").hidden = isNew;
    $("saveBtn").textContent = isNew ? "🚀 đăng bài" : "💾 lưu & đăng";
    ["inAudio", "inCover", "inSheet"].forEach((k) => ($(k).value = ""));

    renderMoodSuggest();
    renderFiles();
    renderPreview();
    setDirty(false);
    showPane("song");
    renderList();
    if (isNew) $("fTitle").focus();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const currentSong = () => (sel && sel !== NEW && sel !== "settings") ? data.songs.find((s) => s.id === sel) : null;

  function renderFiles() {
    const s = currentSong() || {};
    for (const kind of ["audio", "cover", "sheet"]) {
      const f = files[kind] || {};
      const old = s[kind];
      const cur = $("cur" + kind[0].toUpperCase() + kind.slice(1));
      if (f.file) {
        cur.innerHTML = `<span class="new">+ ${esc(f.file.name)} (${fmtSize(f.file.size)}${f.duration ? ", " + fmtTime(f.duration) : ""})</span>` +
          (old ? `<br><span class="del">${esc(old)}</span>` : "");
      } else if (f.clear && old) {
        cur.innerHTML = `<span class="del">${esc(old)}</span> (sẽ xoá)`;
      } else {
        cur.innerHTML = old ? esc(old) : `<span class="muted">(chưa có)</span>`;
      }
    }
    // nghe thử demo
    const ap = $("audioPreview");
    const audioSrc = files.audio.file ? files.audio.url : (!files.audio.clear && s.audio ? s.audio : "");
    ap.hidden = !audioSrc;
    if (audioSrc && ap.getAttribute("src") !== audioSrc) ap.src = audioSrc;
    if (!audioSrc) { ap.removeAttribute("src"); ap.load(); }
    // ảnh bìa
    const cp = $("coverPreview");
    if (files.cover.file) { cp.style.background = `#11151c url("${files.cover.url}") center / cover no-repeat`; cp.innerHTML = ""; }
    else paintCover(cp, { id: $("fId").value || "x", title: $("fTitle").value || "?", cover: files.cover.clear ? "" : (s.cover || "") });
  }

  async function setFile(kind, file) {
    if (!file) return;
    if (file.size > MAX_MB[kind] * 1048576) { toast(`File quá lớn (tối đa ${MAX_MB[kind]} MB)`, "err"); return; }
    if (kind === "audio" && file.size > 25 * 1048576) toast("File > 25 MB: upload sẽ lâu, nên nén MP3 ~192 kbps", "");
    if (files[kind].url) URL.revokeObjectURL(files[kind].url);
    files[kind] = { file, clear: false, url: URL.createObjectURL(file) };
    if (kind === "audio") files.audio.duration = await audioDuration(file);
    setDirty(true);
    renderFiles();
  }

  [["inAudio", "audio"], ["inCover", "cover"], ["inSheet", "sheet"]].forEach(([inp, kind]) =>
    $(inp).addEventListener("change", (e) => setFile(kind, e.target.files[0])));

  document.querySelectorAll("[data-clear]").forEach((b) => b.addEventListener("click", () => {
    const kind = b.dataset.clear;
    if (files[kind].url) URL.revokeObjectURL(files[kind].url);
    files[kind] = { clear: true };
    $("in" + kind[0].toUpperCase() + kind.slice(1)).value = "";
    setDirty(true);
    renderFiles();
  }));

  // kéo thả file vào ô
  document.querySelectorAll(".drop").forEach((d) => {
    d.addEventListener("dragover", (e) => { e.preventDefault(); d.classList.add("over"); });
    d.addEventListener("dragleave", () => d.classList.remove("over"));
    d.addEventListener("drop", (e) => { e.preventDefault(); d.classList.remove("over"); setFile(d.dataset.kind, e.dataTransfer.files[0]); });
  });

  function renderMoodSuggest() {
    const cur = $("fMoods").value.split(",").map((x) => x.trim().toLowerCase());
    const all = [...new Set(data.songs.flatMap((s) => s.moods))].filter((m) => !cur.includes(m.toLowerCase()));
    $("moodSuggest").innerHTML = all.map((m) => `<button type="button" data-m="${esc(m)}">+ ${esc(m)}</button>`).join("");
  }
  $("moodSuggest").addEventListener("click", (e) => {
    const b = e.target.closest("[data-m]");
    if (!b) return;
    const list = $("fMoods").value.split(",").map((x) => x.trim()).filter(Boolean);
    list.push(b.dataset.m);
    $("fMoods").value = list.join(", ");
    setDirty(true);
    renderMoodSuggest();
  });

  function renderPreview() {
    $("lyricsPreview").innerHTML = renderLyrics($("fLyrics").value) || `<p class="placeholder">// preview lời bài hát hiện ở đây</p>`;
  }

  $("songForm").addEventListener("input", (e) => {
    setDirty(true);
    if (e.target.id === "fTitle" && sel === NEW && !idTouched) $("fId").value = slugify($("fTitle").value);
    if (e.target.id === "fId") idTouched = true;
    if (e.target.id === "fLyrics") renderPreview();
    if (e.target.id === "fMoods") renderMoodSuggest();
    if ((e.target.id === "fTitle" || e.target.id === "fId") && !files.cover.file) renderFiles();
  });

  function insertAtCursor(before, after = "") {
    const ta = $("fLyrics");
    const { selectionStart: a, selectionEnd: b, value } = ta;
    ta.value = value.slice(0, a) + before + value.slice(a, b) + after + value.slice(b);
    ta.focus();
    ta.selectionStart = ta.selectionEnd = a + before.length + (b - a);
    setDirty(true);
    renderPreview();
  }
  $("insChord").addEventListener("click", () => insertAtCursor("[", "]"));
  $("insSection").addEventListener("click", () => insertAtCursor("\n# Điệp khúc\n"));

  $("cancelBtn").addEventListener("click", async () => {
    if (dirty && !(await ask("Huỷ thay đổi?", "Các thay đổi chưa lưu sẽ bị mất.", "huỷ thay đổi", true))) return;
    sel === NEW ? showWelcome() : openSong(sel);
  });

  /* ---------- Lưu ---------- */
  $("songForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const isNew = sel === NEW;
    const old = currentSong();
    const title = $("fTitle").value.trim();
    const id = isNew ? slugify($("fId").value.trim() || title) : old.id;

    if (!title) { toast("Chưa nhập tên bài", "err"); $("fTitle").focus(); return; }
    if (isNew && data.songs.some((s) => s.id === id)) { toast(`id "${id}" đã tồn tại, hãy đổi id`, "err"); $("fId").focus(); return; }

    const song = {
      ...(old || {}),
      id, title,
      year: $("fYear").value ? Number($("fYear").value) : "",
      key: $("fKey").value.trim(),
      tempo: $("fTempo").value.trim(),
      moods: [...new Set($("fMoods").value.split(",").map((x) => x.trim()).filter(Boolean))],
      note: $("fNote").value.trim(),
      lyrics: $("fLyrics").value.replace(/\r/g, "").replace(/\s+$/, ""),
      createdAt: (old && old.createdAt) || today()
    };
    if (!old) Object.assign(song, { audio: "", cover: "", sheet: "", duration: 0 });

    const put = [], remove = [];
    const stamp = Date.now().toString(36);
    try {
      for (const kind of ["audio", "cover", "sheet"]) {
        const f = files[kind] || {};
        const oldPath = old && old[kind];
        if (f.file) {
          const path = `${FOLDERS[kind]}/${id}-${stamp}.${extOf(f.file.name)}`;
          log(`đọc ${f.file.name} (${fmtSize(f.file.size)})`, "info");
          put.push({ path, base64: bufferToBase64(await f.file.arrayBuffer()) });
          if (isLocal(oldPath)) remove.push(oldPath);
          song[kind] = path;
          if (kind === "audio") song.duration = f.duration || 0;
        } else if (f.clear) {
          if (isLocal(oldPath)) remove.push(oldPath);
          song[kind] = "";
          if (kind === "audio") song.duration = 0;
        }
      }
    } catch (err) {
      log("không đọc được file: " + err.message, "err");
      toast("Không đọc được file", "err");
      return;
    }

    const songs = isNew ? [song, ...data.songs] : data.songs.map((s) => (s.id === old.id ? song : s));
    const msg = isNew ? `feat(song): thêm "${title}"` : `update(song): sửa "${title}"`;
    if (await commitData({ ...data, songs }, msg, { put, remove }, $("saveBtn"))) {
      setDirty(false);
      sel = id;
      openSong(id);
    }
  });

  /* ---------- Xoá ---------- */
  $("deleteBtn").addEventListener("click", async () => {
    const s = currentSong();
    if (!s) return;
    const fileList = ["audio", "cover", "sheet"].map((k) => s[k]).filter(isLocal);
    const ok = await ask(`Xoá "${s.title}"?`,
      "Bài sẽ biến mất khỏi trang web" + (fileList.length ? " và các file sau bị xoá khỏi repo:\n" + fileList.join("\n") : ".") +
      "\n\n(Vẫn khôi phục được từ lịch sử commit trên GitHub.)", "xoá bài", true);
    if (!ok) return;
    const songs = data.songs.filter((x) => x.id !== s.id);
    if (await commitData({ ...data, songs }, `remove(song): xoá "${s.title}"`, { remove: fileList }, $("deleteBtn"))) {
      showWelcome();
    }
  });

  /* ================= CÀI ĐẶT TRANG ================= */
  function openSettings() {
    sel = "settings";
    const s = data.site;
    $("sArtist").value = s.artist || "";
    $("sTagline").value = s.tagline || "";
    $("sAbout").value = s.about || "";
    $("sEmail").value = s.contact.email || "";
    $("sFacebook").value = s.contact.facebook || "";
    $("sYoutube").value = s.contact.youtube || "";
    setDirty(false);
    showPane("settings");
    renderList();
  }
  $("settingsForm").addEventListener("input", () => setDirty(true));
  $("settingsForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fb = $("sFacebook").value.trim(), yt = $("sYoutube").value.trim();
    for (const u of [fb, yt]) if (u && !/^https:\/\//i.test(u)) { toast("Link phải bắt đầu bằng https://", "err"); return; }
    const site = {
      artist: $("sArtist").value.trim(),
      tagline: $("sTagline").value.trim(),
      about: $("sAbout").value.trim(),
      contact: { email: $("sEmail").value.trim(), facebook: fb, youtube: yt }
    };
    if (await commitData({ ...data, site }, "config: cập nhật thông tin trang", {}, e.submitter)) setDirty(false);
  });

  /* ================= KHÁC ================= */
  $("clearLog").addEventListener("click", () => ($("log").innerHTML = ""));
  window.addEventListener("beforeunload", (e) => { if (dirty || orderDirty) { e.preventDefault(); e.returnValue = ""; } });
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s" && gh) {
      e.preventDefault();
      if (!$("songForm").hidden) $("songForm").requestSubmit();
      else if (!$("settingsForm").hidden) $("settingsForm").requestSubmit();
    }
  });

  // Tự đăng nhập nếu đã lưu token
  const saved = loadAuth();
  if (saved && saved.token) {
    $("lgRepo").value = saved.repo; $("lgBranch").value = saved.branch || "main";
    login(saved, undefined, true);
  }
  log("sẵn sàng. Ctrl+S để lưu nhanh.", "info");
})();
