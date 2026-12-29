# LEARNHUB PLATFORM - AI CODING RULES

## 1. PROJECT ARCHITECTURE & TECH STACK
- **Architecture**: Jamstack SPA (Vanilla JS + Cloudflare Pages/Workers + Supabase Backend). Không dùng framework frontend (No React, Vue); Node.js/npm chỉ dùng để build Tailwind CSS ra file tĩnh (`npm run build`), không dùng Tailwind CDN lúc chạy.
- **Frontend**: Plain HTML5, CSS3, ES6+ Modular JS. FontAwesome v6, Tailwind CSS build sẵn trong `styles/`.
- **Backend/DB**: Supabase (PostgreSQL + RLS + PL/pgSQL RPCs). Authentication via Google OAuth/Email.
- **Worker**: Cloudflare Worker proxy (`/worker/worker.js`) for OpenRouter/Gemini APIs.
- **Subject Colors**: Centralized in `scripts/features/subjects-data.js` (8 môn: 7 sắc cầu vồng + màu riêng cho "Khác").

## 2. STRICT CODING CONSTRAINTS
- **No Heavy Libraries**: Do NOT import npm packages via CDN unless explicitly asked.
- **DOM & State**: Use native `document.querySelector`, `DOMContentLoaded`, dynamic event delegation. Clean up event listeners/intervals when switching pages/tabs.
- **CSS**: Use Native CSS Variables (`var(--primary-color)`). Keep styles modular in respective page CSS files. Maintain dark/light mode compatibility.
- **Supabase Calls**: Always handle errors with `try...catch` and display user-friendly toast/alerts. Use RPC functions for atomic multi-step operations.

## 3. BUG FIXING & DIAGNOSTIC RULES
- **NO Browser Simulation**: STRICTLY PROHIBITED from running browser simulation, headless browser tests, or UI preview tools if the bug can be identified by static code analysis. Do not waste system resources or tokens.
- **Bug Analysis Table**: BEFORE proposing code changes, output a Markdown table summarizing the issue in this exact structure:
  | Loại lỗi / Vấn đề | Tác động / Ảnh hưởng | Nguyên nhân cốt lõi | Đề xuất giải pháp |
  | :--- | :--- | :--- | :--- |
- **Minimal Diff**: Make surgical, localized edits. Change ONLY the specific lines/functions required to fix the issue.
- **Preserve Existing Logic**: Maintain current function signatures, global variable scopes, and event listeners. Do NOT rewrite working code.

## 4. RESPONSE FORMAT FOR AI
- Keep response concise and direct.
- First show the **Bug Analysis Table**.
- Then provide code snippets ONLY for edited functions/lines, explicitly tagged with exact relative file paths (e.g. `<!-- scripts/admin/blog-manage.js -->`).

## 5. QUY T?C V?N B?N / TI?NG VI?T (B?T BU?C)
- **C?M ghi n?i dung ti?ng Vi?t b?ng l?nh/command** (PowerShell/cmd/python one-liner) ?? s?a file. Khi s?a text ti?ng Vi?t ph?i d?ng c?ng c? edit/write tr?c ti?p ?? tr?nh l?i m? h?a/mojibake (ki?u `T???m ...`).
- M?i file ngu?n ph?i l?u **UTF-8** (kh?ng BOM, tr? file ?? c? BOM s?n th? gi? nguy?n). Kh?ng d?ng `Set-Content`/`Out-File` m?c ??nh c?a PowerShell cho text c? d?u.
- Tr??c khi s?a h?ng lo?t, ki?m tra encoding; sau khi s?a ph?i r? l?i kh?ng c?n k? t? l?i (`?`, chu?i mojibake `?`, `?`, `?`, `??` sai ng? c?nh).
- Khi th?m text m?i v?o UI/comment, d?ng ti?ng Vi?t c? d?u chu?n, r? ngh?a.