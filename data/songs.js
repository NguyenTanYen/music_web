/* =========================================================
   DỮ LIỆU TRANG WEB — CHỈ CẦN SỬA FILE NÀY ĐỂ THÊM BÀI HÁT
   =========================================================
   Cách viết lời có hợp âm:
     - Đặt hợp âm trong ngoặc vuông ngay trước chữ:  [C]Nắng mai [G]lên
     - Dòng bắt đầu bằng "#" là tiêu đề đoạn:        # Điệp khúc
     - Dòng trống để ngăn cách các đoạn.
   File demo (.mp3/.m4a) bỏ vào thư mục audio/, ảnh bìa vào covers/,
   bản nhạc (PDF/ảnh) vào sheets/ rồi khai báo đường dẫn bên dưới.
   Hai bài dưới đây chỉ là BÀI MẪU để xem giao diện — hãy thay bằng bài của bạn.
*/

window.SITE = {
  artist: "Nguyễn Tấn Yên",
  tagline: "Những bài hát nhỏ viết cho những ngày nắng đẹp",
  about:
    "Mình viết nhạc vào những lúc rảnh rỗi giữa giờ học và giờ code. " +
    "Đây là nơi mình cất lời, hợp âm và bản demo tự hát của từng bài. " +
    "Chúc bạn nghe vui!",
  contact: {
    email: "",      // ví dụ: "ten@gmail.com"
    facebook: "",   // đường dẫn đầy đủ
    youtube: ""     // đường dẫn đầy đủ
  }
};

window.SONGS = [
  {
    id: "nang-som-mai",
    title: "Nắng Sớm Mai (bài mẫu)",
    year: 2026,
    moods: ["Vui tươi", "Ballad"],
    key: "C",
    tempo: "96 BPM",
    audio: "audio/nang-som-mai.mp3",
    cover: "",               // để trống sẽ dùng ảnh bìa tự tạo
    sheet: "",               // ví dụ: "sheets/nang-som-mai.pdf"
    note: "Bài mẫu để minh hoạ cách hiển thị lời và hợp âm.",
    lyrics: `
# Đoạn 1
[C]Sáng nay thức dậy [G]thấy nắng bên thềm
[Am]Gió khẽ đưa tay [Em]vuốt mái tóc mềm
[F]Ly cà phê nhỏ [C]còn thơm mùi [Am]khói
[Dm]Mình mỉm cười chào [G]một ngày mới êm

# Điệp khúc
[C]Hãy cứ hát [G]lên, dù trời [Am]mưa hay [Em]nắng
[F]Mỗi bước chân [C]đi là một [Dm]nốt nhạc [G]vang
[C]Hãy cứ sống [G]vui, nhẹ như [Am]mây bay [Em]trắng
[F]Đời còn dài [G]lắm, cứ yêu [C]đời
`
  },
  {
    id: "dap-xe-qua-pho",
    title: "Đạp Xe Qua Phố (bài mẫu)",
    year: 2026,
    moods: ["Vui tươi", "Pop"],
    key: "G",
    tempo: "118 BPM",
    audio: "audio/dap-xe-qua-pho.mp3",
    cover: "",
    sheet: "",
    note: "Bài mẫu thứ hai — thử bấm nút đổi tông để xem hợp âm thay đổi.",
    lyrics: `
# Đoạn 1
[G]Chiều tan trường [D]đạp xe qua phố
[Em]Hàng me xanh [C]rơi lá bên đường
[G]Bạn bè ơi [D]cùng đi chậm thôi
[C]Để nghe gió [D]hát khúc yêu thương

# Điệp khúc
[G]La la [D]la, mình cứ [Em]vui thế thôi
[C]Chuyện hôm [G]qua để gió [D]cuốn đi rồi
[G]La la [D]la, ngày mai [Em]lại tươi hơn
[C]Có nhau [D]là đủ [G]rồi
`
  }
];
