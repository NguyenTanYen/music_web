# Góc Nhạc Nhỏ — trang web đăng bài hát tự sáng tác

Trang web tĩnh (HTML/CSS/JS thuần, không cần backend, không cần build), gồm:
- Danh sách bài hát dạng thẻ, tìm theo tên hoặc một câu hát, lọc theo cảm xúc.
- Trang chi tiết: lời bài hát kèm hợp âm, bật/tắt hợp âm, đổi tông (transpose), chỉnh cỡ chữ, sao chép lời, link bản nhạc (PDF/ảnh).
- Thanh phát demo cố định: phát/tạm dừng, bài trước/sau, tua, âm lượng, lặp bài, phím Space; điều khiển được từ màn hình khoá điện thoại (Media Session).
- Link riêng cho từng bài: `.../#/bai-hat/<id>` để chia sẻ.

## Cấu trúc thư mục
```
WEB_NHAC/
├── index.html
├── css/style.css
├── js/app.js
├── data/songs.js     ← CHỈ CẦN SỬA FILE NÀY để thêm bài
├── audio/            ← file demo .mp3 / .m4a
├── covers/           ← ảnh bìa (.jpg/.png/.webp), không bắt buộc
└── sheets/           ← bản nhạc .pdf / ảnh, không bắt buộc
```

## Thêm một bài hát
1. Chép file demo vào `audio/`, ví dụ `audio/mua-he.mp3`. Đặt tên file không dấu, không khoảng trắng.
2. Mở `data/songs.js`, thêm một khối vào mảng `SONGS`:
```js
{
  id: "mua-he",                 // không dấu, dùng làm link
  title: "Mùa Hè",
  year: 2026,
  moods: ["Vui tươi"],
  key: "C",
  tempo: "100 BPM",
  audio: "audio/mua-he.mp3",
  cover: "covers/mua-he.jpg",   // "" = ảnh bìa tự tạo
  sheet: "",                    // "sheets/mua-he.pdf" nếu có
  note: "Viết vào một chiều mưa tháng 6.",
  lyrics: `
# Đoạn 1
[C]Lời bài hát [G]ở đây
`
},
```
3. Xoá hai bài mẫu khi đã có bài của bạn.

Quy ước lời: `[Hợp âm]` đặt ngay trước chữ; dòng bắt đầu bằng `#` là tên đoạn; dòng trống để ngăn đoạn.

Lưu ý dung lượng: mỗi file nên dưới 10 MB (MP3 128–192 kbps là đủ cho demo). GitHub chặn file trên 100 MB.

## Chạy thử trên máy
Mở thẳng `index.html` bằng trình duyệt là chạy được. Hoặc dùng VS Code + Live Server.

## Deploy lên GitHub Pages (miễn phí)
Repo: https://github.com/NguyenTanYen/music_web
Trang web sau khi deploy: **https://nguyentanyen.github.io/music_web/**

Cần cài Git cho Windows: https://git-scm.com/download/win

**Cách nhanh:** bấm đúp file `deploy.bat`. Script sẽ:
1. Khởi tạo Git nếu chưa có, gắn remote `origin` vào repo trên.
2. Hỏi tên và email ở lần đầu, hỏi nội dung commit (Enter để dùng mặc định).
3. `git add` → `commit` → `push` lên nhánh `main`. Lần đầu sẽ hiện cửa sổ đăng nhập GitHub.
4. Nếu repo trên GitHub đã có commit khác (ví dụ README tạo sẵn), script hỏi có ghi đè không trước khi làm.

**Chỉ làm một lần:** vào repo → **Settings → Pages** → *Source: Deploy from a branch* → *Branch: main / (root)* → **Save**. Đợi 1–2 phút.

Từ lần sau, mỗi khi thêm bài mới chỉ cần bấm đúp `deploy.bat` lại. GitHub Pages tự cập nhật sau khoảng 1 phút.

**Cách thủ công** (nếu không dùng script), mở terminal tại `D:\WEB_NHAC`:
```bash
git init
git add .
git commit -m "Trang web nhac dau tien"
git branch -M main
git remote add origin https://github.com/NguyenTanYen/music_web.git
git push -u origin main
```

### Tên miền riêng (tuỳ chọn)
Mua tên miền (ví dụ `tanyen.music`), vào **Settings → Pages → Custom domain** nhập tên miền, rồi tạo bản ghi DNS theo hướng dẫn của GitHub (CNAME trỏ về `TEN_BAN.github.io`). Tick **Enforce HTTPS**.

## Cách khác: Netlify (không cần dùng Git)
Vào app.netlify.com → **Add new site → Deploy manually** → kéo thả cả thư mục `WEB_NHAC` vào. Có link ngay. Lần sau cập nhật thì kéo thả lại.
