# LearnHub — Cơ chế Phòng Học (chỉ logic)

> Ghi lại từ code tại commit `62f4a68` (release v1.26.12.3).
> Tài liệu chỉ mô tả **dữ liệu, luồng xử lý và hành vi** — không mô tả CSS, màu sắc, bố cục.
> Mục đích: làm nền để dựng lại giao diện Phòng Học mà không phải đọc lại 2.000 dòng HTML.

---

## 0. TL;DR

- `pages/features/phong-hoc.html` là **một trang iframe** nằm trong tab Phòng Học của `index.html`.
- Trang con tự render danh sách môn + card, tự mở player, tự chạy quiz.
- **Trang cha (`index.html`) giữ session và ghi DB** (`watched_videos`); trang con chỉ hiển thị + gửi `postMessage`.
- Dữ liệu động đến từ 4 nguồn: `subject_notices`, `video_cards`, `test_sets`, `watched_videos`.
- Dữ liệu tĩnh: `subjects-data.js` (8 môn + màu) và `phonghoc-data.js` (khung môn, hiện `EXTRA_CARDS` rỗng).
- Khách chưa đăng nhập: chỉ thấy khung môn rỗng, **không gọi RPC/realtime**.
- Player hỗ trợ: YouTube (có track 75%), Google Drive (file/thư mục/Docs), PDF, Vimeo, TikTok.
- "Đã xem" chỉ **auto-track YouTube**; các loại khác đánh dấu thủ công.

---

## 1. Kiến trúc tổng thể

```text
index.html (trang cha)
├─ Giữ Supabase session, user hiện tại
├─ Tab Phòng Học: <iframe id="phongHocFrame" src="pages/features/phong-hoc.html">
└─ Ghi/đọc bảng watched_videos khi con gửi message

pages/features/phong-hoc.html (trang con, iframe)
├─ Render 8 môn + card
├─ Gọi RPC: load_subject_notices / list_video_subjects /
│           list_video_cards_by_subject / list_published_test_sets
├─ Mở player (YouTube API, Drive, PDF, Vimeo, TikTok)
├─ Mở bài test trong iframe #quizFrame (pages/cauhoi/filetest.html)
└─ Gửi/nhận postMessage với trang cha

Supabase
├─ subject_notices   (1 dòng, jsonb theo môn)
├─ video_cards       (video/tài liệu giáo viên)
├─ test_sets         (đề kiểm tra)
└─ watched_videos    (user_id, video_id)
```

Nguyên tắc quan trọng: **trang cha là nơi duy nhất ghi `watched_videos`**, vì session/user nằm ở đó. Trang con không tự ghi DB cho tiến độ xem.

---

## 2. Nguồn dữ liệu

### 2.1 Tĩnh

| File | Global | Nội dung |
|---|---|---|
| `scripts/features/subjects-data.js` | `window.LH_SUBJECTS` | 8 môn: `id`, `name`, `short`, `color`, `icon`, `alias` |
| `scripts/features/phonghoc-data.js` | `window.PHONGHOC_SUBJECTS` | Ghép 8 môn + `cards` (hiện `EXTRA_CARDS = {}` nên rỗng) |

`phonghoc-data.js` **không còn khai báo khoá video**. Toàn bộ video/khóa học đã chuyển sang bảng `video_cards`.

### 2.2 Động (Supabase)

| Bảng | RPC đọc | Trả về | Trang dùng để |
|---|---|---|---|
| `subject_notices` | `load_subject_notices()` | `notices jsonb`, `updated_at`, `updated_by` | Thông báo đầu mỗi môn |
| `video_cards` | `list_video_subjects()` | `subject`, `card_count` | Biết môn nào có video |
| `video_cards` | `list_video_cards_by_subject(p_subject)` | `card_id`, `card_title`, `card_description`, `group_name`, `title`, `video_url`, `video_type`, `sort_order`, `is_complete`, `created_at` | Đổ card + mục lục video GV |
| `test_sets` | `list_published_test_sets()` | `set_id`, `subject`, `name`, `description`, `minutes`, `score`, `question_count`, `is_complete`, `start_at`, `end_at`, `created_at`, `max_attempts`, `has_password` | Đổ card bài test |
| `watched_videos` | PostgREST select/insert/delete (trang cha) | `user_id`, `video_id`, `watched_at` | Đồng bộ tick "đã xem" |

Ghi chú:
- Trang con chỉ dùng `set_id`, `subject`, `name`, `description`, `is_complete`, `start_at`, `end_at` của test. `max_attempts` / `has_password` do `filetest.html` xử lý khi vào làm bài.
- `video_cards.video_type`: `"video"` hoặc `"document"` — hiện chỉ dùng để chọn icon và đếm thống kê, **không đổi trình phát**.

### 2.3 Cấu trúc `subject_notices.notices`

```json
{
  "ly": { "icon": "fa-bell", "html": "<b>...</b>", "enabled": true },
  "toan": { "icon": "fa-bell", "html": "...", "enabled": true }
}
```

- Key = `subject id` (không phải tên môn).
- `enabled === false` hoặc `html` rỗng → môn không hiện thông báo.
- `html` được sanitize trước khi chèn (xem mục 13).

---

## 3. Vòng đời tải trang

1. Trình duyệt tải `phong-hoc.html`.
2. Script inline định nghĩa toàn bộ hàm render/player.
3. Tải `subjects-data.js` → có `LH_SUBJECTS`.
4. Tải `phonghoc-data.js` → dựng `PHONGHOC_SUBJECTS` (cards rỗng).
5. `DOMContentLoaded` → `renderPhongHoc()`:
   - tạo tab cho 8 môn;
   - tạo panel rỗng cho từng môn (mỗi panel có `.grid`);
   - gọi `applyCardDominoEffect()` + báo chiều cao cho trang cha.
6. Script module chạy:
   - `supabase.auth.getSession()` **một lần**;
   - `window.lhGuestGate(supabase, session)`; khách → dừng, không RPC.
7. Nếu đã đăng nhập, chạy **3 luồng song song, độc lập**:
   - `load_subject_notices` + subscribe realtime bảng `subject_notices`;
   - `list_video_subjects` → `list_video_cards_by_subject` cho từng môn → `seedGvVideoTab()`;
   - `list_published_test_sets` → `mergeDbTestCards()`.
8. Mỗi luồng tự chèn phần của mình vào panel đã render. Không cần render lại toàn trang.
9. Nếu URL có `?de=...`, sau khi test cards nạp xong 100ms → `openQuizByDe(de)`.

Thứ tự card trong một môn (sau khi ghép):

```text
[card tĩnh EXTRA_CARDS] → [card bài test] → [card video GV]
```

- Card test luôn được chèn **trước card video đầu tiên**; nếu chưa có video thì append cuối.
- Card video GV append theo thứ tự: môn → `card_title` (A→Z, locale vi) → nhóm.

---

## 4. Guest gate

- Chỉ dùng `supabase.auth.getSession()` — **không select/RPC/realtime trước khi biết trạng thái đăng nhập**.
- Hàm trung tâm: `phongHocReady()` → `window.lhGuestGate(supabase, session)`.
- Khách:
  - khung 8 môn vẫn render (do `renderPhongHoc()` không kiểm tra gate),
  - nhưng không có card test/video/thông báo,
  - khi bấm vào tính năng, `guest-login.js` gửi `LH_SHOW_GUEST_LOGIN` lên trang cha để hiện popup full màn hình.
- Popup chuẩn: tiêu đề **"Xác thực người dùng"**, nội dung **"Vui lòng đăng nhập hoặc đăng ký để sử dụng tính năng này!"**.
- Trang cha chỉ gửi `LEARNHUB_USER` khi tab Phòng Học được mở (`sendUserToFrame`) và khi auth thay đổi (`sendUserToAllFrames`).

---

## 5. Mô hình môn & card

### 5.1 Môn

Mỗi môn trong `PHONGHOC_SUBJECTS`:

```js
{
  id, name, short, icon,
  tabColor, cardColor,
  cards: [],          // card tĩnh, hiện rỗng
  notice: null        // gắn động từ subject_notices
}
```

Panel DOM có `id` = `subject.id` và chứa một `.grid`.

### 5.2 Ba loại card

| Loại | Nguồn | Dấu nhận biết DOM | Nút |
|---|---|---|---|
| Tĩnh | `EXTRA_CARDS` | `.card` thường | `loadQuiz` hoặc `openCourse` |
| Bài test | `test_sets` | `[data-test-card="<set_id>"]` | Làm bài / Chưa mở / Sắp ra mắt |
| Video GV | `video_cards` | `[data-gv-card="<môn>§<card_title>"]` | Xem video |

### 5.3 Quy tắc ghép card video GV

- Nhóm theo `card_title`; mỗi `(môn, card_title)` = **một card**.
- `card_description` = mô tả đầu tiên không rỗng trong nhóm; nếu không có → câu mặc định.
- Thống kê trên card: số video / số tài liệu (`video_type === "document"`) + số chủ đề (`group_name`).
- Chống trùng bằng `data-gv-card`; không dùng `card_title` trong CSS selector (tránh vỡ khi tiêu đề có ký tự đặc biệt).
- Môn không có trong 8 môn chuẩn bị bỏ qua (không tạo tab mới).

### 5.4 Quy tắc ghép card bài test

- Chỉ lấy `subject` khớp **tên môn** trong `PHONGHOC_SUBJECTS` (DB lưu tên, không lưu id).
- `set_id` là khoá chống trùng.
- `de = "t:" + set_id`.
- Card test luôn đứng trước card video.

---

## 6. Bài test

### 6.1 Map trung tâm

Mỗi card test đăng ký vào `window.__testCardMap`:

```js
window.__testCardMap[de] = {
  url,          // https://<origin>/pages/cauhoi/filetest.html?de=t:<set_id>
  subjectId,    // id môn để switchSubject
  done,         // test_sets.is_complete
  start_at, end_at,
  canOpen       // done && trong khoảng thời gian
};
```

### 6.2 Điều kiện mở

```text
canOpen = is_complete && isTestInTimeWindow(start_at, end_at)
```

- `start_at`/`end_at` rỗng → coi như không giới hạn.
- Card hiển thị:
  - `canOpen` → nút **"Làm bài"**;
  - `!canOpen && done` → nút xám **"Chưa mở"**;
  - `!canOpen && !done` → nút xám **"Sắp ra mắt"**.
- Bấm nút xám → `blockQuizByDe(de)` → gửi `OPEN_QUIZ_BLOCKED` lên cha kèm `done`, `start_at`, `end_at`; cha hiện modal giải thích.

> **Quirk hiện tại:** khi mở bằng deep link, `openQuizByDe()` có đoạn
> `if (dbHit.done && dbHit.canOpen === false) dbHit.canOpen = true;`
> → giáo viên bật "Hoàn thành" thì deep link **mở được kể cả ngoài khung giờ**, trong khi card vẫn hiện "Chưa mở". Hai đường vào đang không đồng nhất.

### 6.3 Mở bài test

`loadQuiz()`:

1. Chuẩn hoá URL tuyệt đối theo origin.
2. Khoá scroll trang + báo cha `LOCK_PAGE_SCROLL`.
3. Render `#quiz` chứa `iframe#quizFrame` full màn hình + nút "Đóng bài".
4. Khi iframe load xong: gửi `LEARNHUB_USER` vào iframe.
5. Watchdog 20s: nếu iframe chưa load → `logAppError` mã `QUIZ_FRAME_LOAD_TIMEOUT`.

`closeQuiz()`:

- Dừng timer xem video, destroy YouTube player, xoá `#quiz`, bỏ highlight card, mở khoá scroll, báo cha `UNLOCK_PAGE_SCROLL` + `CLOSE_QUIZ_SCROLL_TOP`.

### 6.4 Deep link `?de=`

Có **hai đường**:

**A. Từ trang chủ:** `/?open=phong-hoc&de=t:<uuid>`

1. `script.js` đọc query, chờ user đăng nhập.
2. Hiện màn che "Đang mở bài test".
3. `show('phong-hoc')` → `requestOpenQuiz(de)`.
4. `requestOpenQuiz` gửi `OPEN_QUIZ` vào iframe mỗi 250ms (tối đa 20s), chờ `OPEN_QUIZ_ACK`.
5. Trang con `openQuizByDe()`:
   - tra `__testCardMap`; nếu chưa có → thử lại tối đa 10 lần × 250ms (chống race với RPC);
   - không tìm thấy → `ACK {ok:false}` → cha chuyển `/404.html`;
   - bị chặn → `OPEN_QUIZ_BLOCKED` → cha hiện modal;
   - hợp lệ → `switchSubject(subjectId)` → `loadQuiz(url)` → `ACK {ok:true}`.
6. Nếu 20s không ACK → cha tắt màn che.

**B. Mở trực tiếp trang con:** `pages/features/phong-hoc.html?de=t:<uuid>`

- Sau khi `list_published_test_sets` xong 100ms → tự gọi `openQuizByDe(de)`.

### 6.5 Link chia sẻ & QR

- Link copy: `https://<origin>/?open=phong-hoc&de=t:<set_id>`.
- QR dùng chính link đó, vẽ bằng `scripts/features/test-qr.js`:
  - canvas 256px + padding 20 + viền bo góc;
  - tải PNG bằng `canvas.toDataURL`.
- OG khi share do `functions/index.js` xử lý: chỉ nhận `de` dạng UUID, gọi `get_test_meta` rồi chèn meta tags. Không redirect.

---

## 7. Video giáo viên (card "Xem video")

### 7.1 Luồng dữ liệu

```text
list_video_subjects()  → danh sách tên môn có video
        ↓
list_video_cards_by_subject(môn) cho từng môn (song song)
        ↓
window.__gvData = { "Toán Học": [row, ...], ... }
        ↓
seedGvVideoTab(__gvData, danh sách môn)  → thêm card vào .grid
```

- Chỉ giữ row có `video_url` khác rỗng.
- Lỗi RPC → `logAppError` mã `GV_LOAD_FAIL`, trang vẫn chạy (không có card video).

### 7.2 Mở một card video

`openGvSubject(el, subjectName, cardTitle)`:

1. Highlight card, khoá scroll.
2. Lọc `__gvData[subjectName]` theo `card_title`.
3. Nhóm theo `group_name` (rỗng → "Chung").
4. Render player + sidebar:
   - mỗi chủ đề là một dropdown accordion, **mặc định đóng hết**;
   - khung phát ban đầu hiện placeholder "Chưa chọn video".
5. Bấm item → `switchSidebarGv()`.

### 7.3 Phân loại link

`detectPlayerType(url)`:

| Điều kiện | Loại | Trình phát | Track "đã xem" |
|---|---|---|---|
| `drive.google.com` / `docs.google.com` | `drive` | Drive (file / folder / Docs) | Thủ công |
| `youtube.com`, `youtu.be`, hoặc ID 11 ký tự | `youtube` | YouTube IFrame API | **Tự động 75%** + thủ công |
| `vimeo.com` | `vimeo` | iframe Vimeo | Thủ công |
| `tiktok.com` | `tiktok` | iframe TikTok player | Thủ công |
| còn lại | `other` | Không hỗ trợ | — |

- `video_type === "document"` chỉ đổi icon (`fa-file-lines`) và cách đếm; player vẫn theo URL.
- Item YouTube dùng `data-video`; các loại khác dùng `data-gv-url` + `data-watch-key`.

---

## 8. Trình phát (chi tiết hành vi)

### 8.1 YouTube

- Nạp `https://www.youtube.com/iframe_api` một lần.
- Nếu API không sẵn sàng sau 5s → fallback iframe tĩnh `youtube.com/embed/<id>`.
- `onStateChange`:
  - `PLAYING` → bật timer 1 giây/lần;
  - trạng thái khác → tắt timer.
- Mỗi giây: `currentTime / duration >= 0.75` → `markVideoWatched(videoId)`.
- Đổi video:
  - player đang sống → `loadVideoById`;
  - đang ở chế độ PDF/Drive/Vimeo/TikTok → dựng lại khung rồi tạo player mới.

### 8.2 Google Drive

- Nhận: `/file/d/<id>/view`, `?id=<id>`, `/folders/<id>`, Google Docs/Sheets/Slides, hoặc ID trần.
- **File video**: dùng thẻ `<video>` HTML5, thử lần lượt 3 URL stream:
  1. `drive.usercontent.google.com/download?...`
  2. `drive.google.com/uc?export=download...`
  3. `drive.usercontent.google.com/download...` (không uuid)
- Đọc `loadedmetadata` → đặt `aspect-ratio` đúng tỉ lệ thật.
- Cả 3 URL lỗi → fallback iframe `/preview`.
- **Thư mục**: iframe `embeddedfolderview#grid`, hiện nút "Mở thư mục Drive".
- **Google Docs/Sheets/Slides**: iframe `/preview`.

### 8.3 PDF

- Link Drive `/file/d/<id>` → `/preview`.
- Link khác → nhúng trực tiếp.
- Không track, không nút đánh dấu.

### 8.4 Vimeo

- `player.vimeo.com/video/<id>?dnt=1&title=0&byline=0&portrait=0`.

### 8.5 TikTok

- `tiktok.com/player/v1/<id>?autoplay=0&music_info=0&description_show=0&rel=0`.

### 8.6 Khoá video cũ (`openCourse`)

- Hàm vẫn tồn tại, đọc `window.VIDEO_COURSES`, nhưng **biến này không còn được khai báo ở đâu**.
- `EXTRA_CARDS` rỗng nên không có card nào tạo `action.type === "video"`.
- Kết luận: đây là **code chết**, giữ lại để tương thích dữ liệu cũ. Khi làm UI mới có thể bỏ.

---

## 9. Trạng thái "đã xem"

### 9.1 Mô hình

- Trang con giữ `watchedVideoIds: Set<string>`.
- Khoá:
  - YouTube → video ID;
  - Drive/PDF/Vimeo/TikTok → URL đầy đủ (qua `data-watch-key`).
- Chỉ báo cáo lên cha khi có `window.learnHubUser.uid`.

### 9.2 Đồng bộ

```text
Cha → con: LEARNHUB_USER { user }
Con → cha: LEARNHUB_REQUEST_WATCHED { uid }
Cha đọc watched_videos WHERE user_id = uid
Cha → con: LEARNHUB_WATCHED_LIST { videoIds }
Con: applyWatchedList(videoIds) → tick + đếm
```

Khi đánh dấu / huỷ:

```text
Con → cha: LEARNHUB_VIDEO_WATCHED   { uid, videoId }
Con → cha: LEARNHUB_VIDEO_UNWATCHED { uid, videoId }
```

- Ghi: cha `select` kiểm tra trùng rồi `insert` (không dùng upsert).
- Huỷ: cha `delete` theo `(user_id, video_id)`.
- RLS `watched_videos`: chỉ có policy **select / insert** cho chính user; **không có policy delete**.
  → Hiện tại "Huỷ đánh dấu" chỉ đổi UI, DB không xoá; reload sẽ tick lại.

### 9.3 Tick & bộ đếm

- Item có `data-video` (YouTube) mới được đếm trong `watched-counter`.
- Item Drive/Vimeo/TikTok có `data-watch-key` vẫn tick được và lưu DB, nhưng **không nằm trong bộ đếm**.
- Nút "Đánh dấu hoàn thành" / "Huỷ đánh dấu":
  - hiện khi item hiện tại có `allowManual` (YouTube, Drive, Vimeo, TikTok);
  - PDF và mục `pending` không có nút.

---

## 10. Hợp đồng `postMessage`

### 10.1 Trang cha → trang con

| Type | Payload | Việc con làm |
|---|---|---|
| `LEARNHUB_USER` | `{ user }` | Lưu `learnHubUser`, gửi `LEARNHUB_REQUEST_WATCHED` |
| `LEARNHUB_WATCHED_LIST` | `{ videoIds }` | `applyWatchedList` |
| `DARK_MODE` | `{ value }` | Bật/tắt class dark, đồng bộ iframe lịch |
| `PHONGHOC_REMEASURE` | — | Báo lại chiều cao |
| `OPEN_QUIZ` | `{ de }` | `openQuizByDe`, trả `OPEN_QUIZ_ACK` |
| `LEARNHUB_TEST_RESULT_ACK` | `{ requestId }` | Chuyển tiếp vào `#quizFrame` |
| `SCHEDULE_HEIGHT` | `{ height }` | Đặt chiều cao iframe lịch |

### 10.2 Trang con → trang cha

| Type | Payload | Việc cha làm |
|---|---|---|
| `PHONGHOC_READY` | — | (báo trang con sẵn sàng) |
| `PHONGHOC_HEIGHT` | `{ height }` | Co giãn `#phongHocFrame` (bỏ qua khi `__phScrollLocked`) |
| `LOCK_PAGE_SCROLL` | — | Khoá scroll trang cha |
| `UNLOCK_PAGE_SCROLL` | — | Mở khoá |
| `CLOSE_QUIZ_SCROLL_TOP` | — | Cuộn trang cha lên đầu |
| `phonghoc-title` | `{ title }` | Đổi `document.title` |
| `OPEN_QUIZ_ACK` | `{ ok, de, url }` | Tắt màn che / chuyển 404 |
| `OPEN_QUIZ_BLOCKED` | `{ done, de, start_at, end_at }` | Hiện modal lý do chặn |
| `LEARNHUB_VIDEO_WATCHED` | `{ uid, videoId }` | Insert `watched_videos` |
| `LEARNHUB_VIDEO_UNWATCHED` | `{ uid, videoId }` | Delete `watched_videos` |
| `LEARNHUB_REQUEST_WATCHED` | `{ uid }` | Đọc danh sách đã xem |
| `LEARNHUB_TEST_RESULT` | `{ score, attempt, requestId, ... }` | Lưu lịch sử làm bài |
| `test-title` / `flashcard-title` | `{ title }` | Chuyển tiếp đổi title |

### 10.3 Con ↔ iframe bài test

| Chiều | Type | Việc |
|---|---|---|
| con → quiz | `LEARNHUB_USER` | Gửi user khi iframe load |
| quiz → con → cha | `LEARNHUB_TEST_RESULT` | Con relay nguyên văn lên cha |
| cha → con → quiz | `LEARNHUB_TEST_RESULT_ACK` | Con relay ACK về quiz |

### 10.4 Lưu ý origin

- Nhiều chỗ dùng `postMessage(..., "*")`; trang cha có kiểm tra `event.source` cho các message quan trọng (chiều cao, video, kết quả test).
- Hằng origin dự phòng: `https://learnhubpf.pages.dev`.

---

## 11. Kích thước & scroll

- Trang con đo `scrollHeight` lớn nhất của `documentElement` / `body`, gửi `PHONGHOC_HEIGHT`.
- Trang cha đặt `height = max(chiềuCaoCon, innerHeight)`.
- Khi mở bài/video: `lockPageScroll()` → `__phScrollLocked = true` → **ngừng báo chiều cao** để tránh vòng lặp co giãn làm mất scroll trong iframe.
- Đóng bài/video: mở khoá + đo lại sau 0ms và 120ms.
- `ResizeObserver` trên `body` + `resize` + `load` đều gọi đo lại.
- Iframe lịch (`lich-hoc.html`):
  - nhận `SCHEDULE_COLLAPSE` khi đổi môn → tự co còn 52px;
  - gửi `SCHEDULE_HEIGHT` để trang con đặt lại chiều cao.

---

## 12. Bảo mật

- Mọi dữ liệu DB chèn vào HTML đều qua `escHtml` / `escJs`.
- `sanitizeNoticeHtml` cho thông báo môn:
  - allowlist thẻ định dạng (`B`, `STRONG`, `I`, `A`, `UL`, `TABLE`, ...);
  - loại bỏ `SCRIPT`, `IFRAME`, `STYLE`, `FORM`, `SVG`, ...
  - chỉ giữ thuộc tính an toàn (`style`, `class`, `href`, `target`, ...);
  - bỏ mọi thuộc tính `on*`;
  - chặn `javascript:`, `vbscript:`, `data:` không phải ảnh;
  - thêm `rel="noopener noreferrer"` cho link.
- Guest gate chỉ đọc session, không truy vấn DB trước đăng nhập.
- RPC đọc video/thông báo cho phép `anon` + `authenticated`; ghi do giáo viên qua RPC `security definer`.

---

## 13. Xử lý lỗi

| Tình huống | Hành vi |
|---|---|
| Lỗi tải thông báo môn | Bỏ trống thông báo, chỉ `console.error` |
| Lỗi tải video GV | `logAppError` mã `GV_LOAD_FAIL`; không có card video |
| Lỗi tải bài test | `logAppError` mã `TEST_LOAD_FAIL`; không có card test |
| Iframe bài test không load 20s | `logAppError` mã `QUIZ_FRAME_LOAD_TIMEOUT` |
| Deep link không tồn tại | Trang cha chuyển `/404.html?open=phong-hoc&de=...` |
| Deep link bị chặn | Modal giải thích thời gian mở / trạng thái |
| YouTube API lỗi | Fallback iframe embed |
| Drive stream lỗi | Fallback iframe preview |
| Ghi `watched_videos` lỗi | Chỉ `console.log`, không chặn UI |

---

## 14. Những điểm chưa hoàn chỉnh / rủi ro (nên xử lý khi làm lại UI)

1. **Thiếu RLS DELETE cho `watched_videos`** → huỷ đánh dấu không có tác dụng thật.
2. **Bộ đếm "đã xem" chỉ tính YouTube**, trong khi Drive/Vimeo/TikTok vẫn đánh dấu thủ công được → số liệu không nhất quán.
3. **Điều kiện mở test không nhất quán**: card chặn ngoài giờ nhưng deep link mở nếu `is_complete = true`.
4. **`openCourse` / `VIDEO_COURSES` là code chết**; dữ liệu khoá cũ không còn chỗ khai báo.
5. **`postMessage` còn dùng `"*"`** ở nhiều phía; nên chuẩn hoá origin khi viết lại.
6. **Guest gate chỉ kiểm tra session một lần lúc tải trang**; session hết hạn giữa chừng sẽ lỗi ở RPC kế tiếp.
7. **Card test bỏ qua `max_attempts` / `has_password`** — người dùng chỉ biết khi vào `filetest.html`.
8. **Trang con render khung môn cho cả khách** (dù rỗng) — nếu muốn chặn hoàn toàn phải gate trước cả `renderPhongHoc`.
9. **`getSiteOrigin()` fallback cứng về domain production**; chạy local phải dựa vào `location.origin`.
10. **Không có cơ chế retry/backoff cho RPC**; chỉ deep link test có retry.

---

## 15. Hợp đồng DOM tối thiểu (JS hiện tại bám vào)

Nếu dựng UI mới nhưng giữ logic cũ, cần giữ các điểm bám sau.

### 15.1 Khung trang

| Chỗ | Yêu cầu |
|---|---|
| `#scheduleFrame` | iframe lịch học |
| `#subjectTabs` | nơi render tab môn |
| `#subjectPanels` | nơi render panel môn |
| Mỗi panel | `id = subject.id`, bên trong có `.grid` |
| `#quiz` | vùng mở player / bài test |
| `#phQrModal`, `#phQrTitle`, `#phQrCanvas`, `#phQrError`, `#phQrClose`, `#phQrDownload` | modal QR |

### 15.2 Card

- `.card`, `.card-body`, `.card-top`, `.card-icon`, `.status`, `.card-desc`, `.btn`
- Card test: `data-test-card="<set_id>"`
- Card video: `data-gv-card="<môn>§<card_title>"`

### 15.3 Player

| Chỗ | Yêu cầu |
|---|---|
| `.video-box` | khung ngoài |
| `.video-topbar` | chứa nút đóng / đánh dấu / mở Drive |
| `#markCompleteBtn` | nút đánh dấu thủ công |
| `.open-drive-btn` | nút mở thư mục Drive |
| `.grammar-player-content` | chứa player + sidebar |
| `.video-frame` | khung phát; nhận class `pdf-mode`, `drive-mode`, `drive-folder-mode`, `drive-preview-mode`, `vimeo-mode`, `tiktok-mode`, `yt-zoom` |
| `.grammar-sidebar` | sidebar mục lục |
| `.grammar-sidebar-header`, `.watched-counter` | tiêu đề + bộ đếm |
| `.grammar-sidebar-list` | danh sách mục |
| `.grammar-sidebar-item` | một mục; có thể mang `data-video`, `data-pdf`, `data-drive`, `data-gv`, `data-gv-url`, `data-watch-key` |
| `.watched`, `.watched-tick` | trạng thái đã xem |
| `#quizFrame` | iframe bài test |
| `#gvSidebarList` | id sidebar của card video GV |

### 15.4 Hàm toàn cục đang được HTML gọi

`switchSubject`, `loadQuiz`, `closeQuiz`, `blockQuizByDe`, `openQuizByDe`, `copyQuizLink`, `showTestQRCode`, `closeTestQRCode`, `downloadTestQRCode`, `openGvSubject`, `switchSidebarGv`, `switchSidebarVideo`, `switchSidebarPdf`, `switchSidebarDrive`, `markCurrentVideoWatched`, `mergeDbTestCards`, `seedGvVideoTab`, `applyWatchedList`, `openCourse`.

---

## 16. Gợi ý tách data layer khi làm UI mới

Nếu build giao diện mới, nên tách các hàm **thuần dữ liệu** ra khỏi DOM:

```js
// Đề kiểm tra
normalizeTestSet(row) -> {
  de, subjectId, subjectName, title, description,
  done, startAt, endAt, canOpen, url, shareUrl
}

// Video GV
groupVideoCards(rows) -> [
  { subject, cardTitle, cardDescription, groups: [
      { name, items: [{ title, url, type, watchKey, isDocument }] }
  ]}
]

// Link
detectPlayerType(url) -> "youtube" | "drive" | "vimeo" | "tiktok" | "other"
toWatchKey(type, url)  -> string
```

UI chỉ việc render từ object chuẩn, không cần biết RPC hay điều kiện thời gian.

---

## 17. Bảng tra nhanh function → trách nhiệm

| Function | Trách nhiệm | Bám DOM? |
|---|---|---|
| `renderPhongHoc` | Render tab + panel + card tĩnh | Có |
| `switchSubject` | Đổi tab, đóng player, cuộn | Có |
| `mergeDbTestCards` | Thêm card test + đăng ký `__testCardMap` | Có |
| `openQuizByDe` | Mở test từ `de`, retry map | Có |
| `loadQuiz` | Mở iframe bài test + khoá scroll | Có |
| `seedGvVideoTab` | Thêm card video GV | Có |
| `openGvSubject` | Mở player + sidebar nhóm video GV | Có |
| `switchSidebarGv` | Điều phối player theo loại link | Có |
| `createYTPlayer` | Tạo player YouTube + fallback | Có |
| `showDrivePlayer` | Phát Drive file/folder/Docs | Có |
| `showPdfPlayer` | Nhúng PDF | Có |
| `showVimeoPlayer` | Nhúng Vimeo | Có |
| `showTikTokPlayer` | Nhúng TikTok | Có |
| `markVideoWatched` | Tick + báo cha lưu DB | Có |
| `applyWatchedList` | Đồng bộ tick từ DB | Có |
| `updateWatchedCounter` | Cập nhật "Đã xem x/y" | Có |
| `notifyParentHeight` | Báo chiều cao iframe | Không |
| `sanitizeNoticeHtml` | Làm sạch HTML thông báo | Không |
| `isTestInTimeWindow` | Kiểm tra khung giờ mở đề | Không |
| `detectPlayerType` | Phân loại link | Không |
| `getDriveFileId` / `getDriveEmbedUrl` / `getDriveStreamUrls` | Xử lý link Drive | Không |
| `extractVideoId` / `getYoutubeEmbedUrl` | Xử lý link YouTube | Không |

---

*Hết. File này chỉ mô tả logic hiện tại, không phải đề xuất thiết kế giao diện.*
