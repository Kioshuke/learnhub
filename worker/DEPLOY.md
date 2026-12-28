# Hướng dẫn deploy Cloudflare Worker (Hubie Proxy)

Worker `worker/worker.js` làm proxy cho **OpenRouter API** (phục vụ Hubie AI) và Google Drive API (kiểm tra kích thước file). API key chỉ nằm trên Cloudflare, không lộ ra client.

## Bước 1: Tạo tài khoản Cloudflare
- Vào https://dash.cloudflare.com/sign-up
- Đăng ký miễn phí (không cần credit card)

## Bước 2: Cài Wrangler CLI
```bash
npm install -g wrangler
```

## Bước 3: Đăng nhập Cloudflare
```bash
wrangler login
```

## Bước 4: Cấu hình secret
Trong thư mục `worker/`:
```bash
wrangler secret put OPENROUTER_API_KEY
wrangler secret put DRIVE_API_KEY
```
- `OPENROUTER_API_KEY`: dùng cho Hubie AI (có thể dùng tên cũ `GEMINI_API_KEY` nhưng nên đổi sang tên mới).
- `DRIVE_API_KEY`: dùng để đọc kích thước file Google Drive (nếu có dùng).

## Bước 5: Deploy Worker
```bash
cd worker/
wrangler deploy
```
Tên worker theo `wrangler.toml` là `hubie-proxy`, nên URL dạng:
`https://hubie-proxy.YOUR_SUBDOMAIN.workers.dev`

## Bước 6: Cập nhật URL vào AI.html
Mở `pages/features/AI.html`, tìm dòng:
```javascript
const WORKER_URL = "https://hubie-proxy.YOUR_SUBDOMAIN.workers.dev";
```
Thay `YOUR_SUBDOMAIN` bằng subdomain bạn vừa deploy.

## Bước 7: Kiểm tra origin được phép
Trong `worker/worker.js`, `MAIN_ORIGIN` hiện là `https://learnhubpf.pages.dev` (cùng origin với bản production trên Cloudflare Pages) và cho phép thêm localhost/127.0.0.1/mạng nội bộ để test. Nếu đổi domain, cập nhật `MAIN_ORIGIN` rồi `wrangler deploy` lại.

## Bước 8: Kiểm tra
1. Mở https://learnhubpf.pages.dev
2. Đăng nhập và mở chat Hubie
3. Gửi tin nhắn test
4. Kiểm tra DevTools Network: request đi tới `WORKER_URL`, không gọi trực tiếp OpenRouter từ trình duyệt

## Lưu ý quan trọng
- **KHÔNG BAO GIỜ** commit API key vào `worker/worker.js`
- Worker có sẵn rate limit (`RATE_LIMITER` trong `wrangler.toml`: 30 request / 60 giây)
