/* Client tối giản cho GitHub REST API: đọc file và tạo MỘT commit gồm nhiều file (thêm/sửa/xoá).
   Token chỉ nằm trong trình duyệt của bạn, không bao giờ được ghi vào repo. */
(function () {
  "use strict";

  class GitHubError extends Error {
    constructor(status, message) { super(message); this.status = status; }
  }

  function humanError(status, apiMsg) {
    if (status === 401) return "Token sai hoặc đã hết hạn.";
    if (status === 403) return "Token không có quyền ghi (cần Contents: Read and write) hoặc bị giới hạn tần suất. " + (apiMsg || "");
    if (status === 404) return "Không tìm thấy repo/branch, hoặc token chưa được cấp quyền cho repo này.";
    if (status === 409) return "Repo đang trống. Hãy chạy deploy.bat một lần trước.";
    if (status === 413) return "File quá lớn để upload.";
    if (status === 422) return "GitHub từ chối dữ liệu: " + (apiMsg || "");
    return `Lỗi GitHub ${status}: ${apiMsg || ""}`;
  }

  // ArrayBuffer -> base64 (chia khúc để không tràn stack với file lớn)
  function bufferToBase64(buf) {
    const bytes = new Uint8Array(buf);
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  function base64ToUtf8(b64) {
    const bin = atob(b64.replace(/\s/g, ""));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new TextDecoder("utf-8").decode(bytes);
  }

  class GitHubRepo {
    constructor({ owner, repo, branch = "main", token }) {
      Object.assign(this, { owner, repo, branch, token });
    }

    async api(path, { method = "GET", body } = {}) {
      const res = await fetch(`https://api.github.com/repos/${this.owner}/${this.repo}${path}`, {
        method,
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${this.token}`,
          "X-GitHub-Api-Version": "2022-11-28",
          ...(body ? { "Content-Type": "application/json" } : {})
        },
        body: body ? JSON.stringify(body) : undefined,
        cache: "no-store"
      });
      if (res.status === 204) return null;
      let data = null;
      try { data = await res.json(); } catch { /* không có body */ }
      if (!res.ok) throw new GitHubError(res.status, humanError(res.status, data && data.message));
      return data;
    }

    /* Kiểm tra token + quyền ghi */
    async verify() {
      const info = await this.api("");
      if (info.permissions && info.permissions.push === false) {
        throw new GitHubError(403, "Tài khoản của token không có quyền ghi vào repo này.");
      }
      return info;
    }

    /* Đọc file văn bản trên branch; trả null nếu chưa tồn tại */
    async readText(path) {
      try {
        const f = await this.api(`/contents/${encodeURI(path)}?ref=${encodeURIComponent(this.branch)}`);
        if (f.content) return base64ToUtf8(f.content);
        // file > 1 MB: lấy qua blob
        const blob = await this.api(`/git/blobs/${f.sha}`);
        return base64ToUtf8(blob.content);
      } catch (e) {
        if (e.status === 404) return null;
        throw e;
      }
    }

    /* Tạo một commit duy nhất.
       changes.put:    [{ path, text }] hoặc [{ path, base64 }]
       changes.remove: [path]  (file không tồn tại sẽ được bỏ qua)
       onProgress(msg) để hiển thị log. */
    async commit(message, { put = [], remove = [] }, onProgress = () => {}) {
      onProgress(`git fetch origin ${this.branch}`);
      const ref = await this.api(`/git/ref/heads/${encodeURIComponent(this.branch)}`);
      const headSha = ref.object.sha;
      const head = await this.api(`/git/commits/${headSha}`);

      let existing = new Set();
      if (remove.length) {
        const tree = await this.api(`/git/trees/${head.tree.sha}?recursive=1`);
        existing = new Set(tree.tree.filter((t) => t.type === "blob").map((t) => t.path));
      }

      const entries = [];
      for (const f of put) {
        const label = f.base64 ? `${f.path} (${(f.base64.length * 0.75 / 1048576).toFixed(1)} MB)` : f.path;
        onProgress(`upload ${label}`);
        const blob = await this.api("/git/blobs", {
          method: "POST",
          body: f.base64 != null ? { content: f.base64, encoding: "base64" } : { content: f.text, encoding: "utf-8" }
        });
        entries.push({ path: f.path, mode: "100644", type: "blob", sha: blob.sha });
      }
      for (const p of remove) {
        if (!existing.has(p) || put.some((f) => f.path === p)) continue;
        onProgress(`rm ${p}`);
        entries.push({ path: p, mode: "100644", type: "blob", sha: null });
      }

      onProgress("git write-tree");
      const tree = await this.api("/git/trees", { method: "POST", body: { base_tree: head.tree.sha, tree: entries } });
      onProgress(`git commit -m "${message}"`);
      const commit = await this.api("/git/commits", { method: "POST", body: { message, tree: tree.sha, parents: [headSha] } });
      onProgress(`git push origin ${this.branch}`);
      try {
        await this.api(`/git/refs/heads/${encodeURIComponent(this.branch)}`, { method: "PATCH", body: { sha: commit.sha, force: false } });
      } catch (e) {
        if (e.status === 422) throw new GitHubError(422, "Repo vừa có thay đổi khác (ví dụ bạn vừa push từ máy). Bấm Tải lại rồi làm lại.");
        throw e;
      }
      return commit;
    }
  }

  window.GH = { GitHubRepo, GitHubError, bufferToBase64 };
})();
