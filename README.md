# ~/music — trang web đăng bài hát tự sáng tác

Trang tĩnh (HTML/CSS/JS thuần, không build, không server) chạy **miễn phí** trên GitHub Pages, kèm trang **admin** để đăng nhạc ngay trên web.

- Trang công khai: https://nguyentanyen.github.io/music_web/
- Trang admin: https://nguyentanyen.github.io/music_web/admin.html
- Repo: https://github.com/NguyenTanYen/music_web

## Kiến trúc

```
Trình duyệt (admin.html) ──GitHub REST API + token──▶ repo music_web (commit file mp3, ảnh, data/songs.js)
                                                              │
                                                     GitHub Pages tự build (~1 phút)
                                                              ▼
Người nghe ◀──────────────── index.html đọc data/songs.js + phát file trong audio/
```

Không có backend hay cơ sở dữ liệu: **repo chính là nơi lưu trữ**. Mỗi lần bấm Lưu trong admin là một commit, nên mọi thay đổi đều có lịch sử và khôi phục được.

## Cấu trúc thư mục

```
WEB_NHAC/
├── index.html          trang công khai
├── admin.html          trang quản trị
├── css/style.css       theme chung (dark, kiểu IDE/terminal)
├── css/admin.css       giao diện admin
├── js/common.js        hàm dùng chung: render lời + hợp âm, đổi tông, ảnh bìa tự tạo, đọc/ghi dữ liệu
├── js/app.js           logic trang công khai
├── js/github.js        client GitHub API (đọc file, tạo commit nhiều file)
├── js/admin.js         logic trang admin
├── data/songs.js       DỮ LIỆU: thông tin trang + danh sách bài (JSON)
├── audio/ covers/ sheets/   file do admin upload
└── deploy.bat          đẩy code từ máy lên GitHub
```

## Lần đầu: đưa lên GitHub

1. Cài Git: https://git-scm.com/download/win
2. Bấm đúp **`deploy.bat`**. Script tự `init`, gắn remote, `add`, `commit`, `push` lên nhánh `main`. Lần đầu sẽ hỏi tên/email và hiện cửa sổ đăng nhập GitHub.
3. Vào repo → **Settings → Pages** → *Source: Deploy from a branch* → *Branch: main / (root)* → **Save**. Đợi 1–2 phút.

## Tạo token cho admin (làm 1 lần)

1. Mở https://github.com/settings/personal-access-tokens/new (Fine-grained token).
2. **Repository access** → *Only select repositories* → chọn `music_web`.
3. **Repository permissions → Contents** → *Read and write*. Các quyền khác để mặc định.
4. Chọn thời hạn (ví dụ 1 năm) → **Generate token** → copy.
5. Mở `admin.html`, dán token, bấm Đăng nhập.

Token chỉ nằm trong trình duyệt (sessionStorage, hoặc localStorage nếu tick "Ghi nhớ"), **không bao giờ được đẩy lên repo**. Token chỉ có quyền với đúng repo `music_web`. Nếu lộ token, vào trang token trên GitHub và bấm *Revoke*.

## Dùng trang admin

- **+ bài mới**: nhập tên (id/link tự tạo), tông, tempo, mood; chọn hoặc kéo thả file demo, ảnh bìa, bản nhạc PDF; soạn lời có xem trước bên cạnh → **Đăng bài**.
- Bấm một bài bên trái để sửa. **Ctrl+S** để lưu nhanh.
- ▲▼ để đổi thứ tự rồi bấm **lưu thứ tự**.
- **site.config**: tên, tagline, giới thiệu, email, Facebook, YouTube.
- Khung TERMINAL bên dưới hiện từng bước upload/commit và lỗi nếu có.

Cú pháp lời bài hát:
```
# Đoạn 1
[C]Sáng nay thức dậy [G]thấy nắng bên thềm

# Điệp khúc
[F]Đời còn dài [G]lắm, cứ yêu [C]đời
```
`[Hợp âm]` đặt ngay trước chữ · dòng bắt đầu bằng `#` là tên đoạn · dòng trống để ngăn đoạn.

## Trang công khai có gì

- Danh sách bài, tìm theo tên hoặc một câu hát (gõ không dấu được), lọc theo mood.
- Trang từng bài: lời hiện như code có số dòng, bật/tắt hợp âm, đổi tông, chỉnh cỡ chữ, copy lời, copy link bài.
- Thanh phát cố định có sóng nhạc (visualizer), tua, lặp, tự chuyển bài, điều khiển từ màn hình khoá điện thoại.
- Phím tắt: `Space` phát/dừng · `←` `→` tua 5s · `N`/`P` bài tiếp/trước · `/` tìm · `Ctrl+K` mở nhanh.

## Giới hạn (miễn phí)

| Hạng mục | Giới hạn của GitHub |
|---|---|
| Mỗi file | tối đa 100 MB (admin giới hạn demo ở 95 MB) |
| Dung lượng repo/trang | khuyến nghị dưới 1 GB → khoảng 150 bài nếu mỗi demo ~6 MB |
| Băng thông | mềm 100 GB/tháng |
| Thời gian hiện bài mới | ~1 phút sau khi lưu (GitHub Pages build lại) |

Mẹo: xuất demo MP3 128–192 kbps (một bài 4 phút khoảng 4–6 MB) cho nhẹ.

Lưu ý: repo phải để **Public** thì GitHub Pages miễn phí mới chạy, nên file nhạc và lời trong repo ai cũng xem được.

## Chạy thử trên máy

Mở thẳng `index.html` bằng trình duyệt là xem được (sóng nhạc chỉ bật khi chạy qua http). Muốn đầy đủ thì dùng VS Code + Live Server. `admin.html` chạy được cả trên máy, vì nó ghi thẳng lên GitHub.

## Sửa dữ liệu bằng tay (không bắt buộc)

`data/songs.js` có dạng `window.MUSIC_DATA = { ...JSON... };`. Sửa tay được nhưng phải giữ đúng JSON: dùng dấu nháy kép, không để dấu phẩy thừa. Sửa xong chạy `deploy.bat`. Nếu vừa sửa trên admin thì chạy `git pull` trước khi sửa tay để tránh xung đột.
