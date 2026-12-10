# LearnHub

Trang web tĩnh LearnHub (HTML/CSS/JS thuần + Supabase + Cloudflare Pages/Worker).

## Build Tailwind CSS

Project **không dùng Tailwind CDN ở runtime**. CSS được build sẵn ra file tĩnh trong `styles/`.

### Yêu cầu

- Node.js (để chạy Tailwind CLI)
- Đã cài dependency: `npm install`

### Build

```bash
npm run build
```

Lệnh này tạo ra 2 file:

- `styles/tailwind.css` — bản có preflight, dùng cho đa số trang (`index.html`, `pages/auth/login.html`, `pages/user/profile.html`, ...).
- `styles/tailwind.nopreflight.css` — bản **tắt preflight** (`corePlugins.preflight: false`), dùng cho `pages/user/review-attempt.html` để không đè lên CSS riêng của trang.

Build riêng từng bản:

```bash
npm run build:css
npm run build:css:nopreflight
```

### Khi nào cần build lại?

- Khi thêm/sửa class Tailwind trong bất kỳ file HTML/JS nào (Tailwind quét theo `content` trong `tailwind.config.js`).
- Khi đổi cấu hình `tailwind.config.js` / `tailwind.nopreflight.config.js` / `styles/tailwind.input.css`.

> Nếu quên build, class mới sẽ **không có hiệu lực** trên production vì trình duyệt chỉ tải file CSS tĩnh đã build.

### Pipeline / release

- `release.bat` (`version/release.ps1`): bump version + build Tailwind + commit + push.
- `push.bat`: chỉ commit/push code (không bump version). Nếu bạn vừa sửa class Tailwind, hãy chạy `npm run build` trước khi push.

### Ghi chú về "auto-update index.html"

Đã kiểm tra trong repo: **không có workflow/script trong repo** tự động ghi lại `index.html` và chèn class Tailwind mới (không có `.github/workflows`, `functions/index.js` chỉ render meta share, `worker/worker.js` không rewrite HTML). Pipeline cập nhật slide ảnh bên ngoài (nếu có) chỉ thay URL ảnh trong `index.html`, không thêm class Tailwind; vì vậy không phát sinh class mới cần build. Dù vậy, `release.ps1` vẫn chạy `npm run build` trước khi commit để an toàn.
