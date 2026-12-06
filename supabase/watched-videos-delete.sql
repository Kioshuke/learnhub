-- ============================================================================
-- watched_videos: cho phép user tự xoá dấu "đã xem" của chính mình.
-- Hiện schema chỉ có policy SELECT + INSERT nên thao tác DELETE bị RLS chặn
-- âm thầm (trả về 0 dòng, không báo lỗi) => nút "Đã hoàn thành" không thể bỏ
-- đánh dấu. Chạy file này một lần trên Supabase SQL Editor.
-- ============================================================================

alter table public.watched_videos enable row level security;

drop policy if exists watched_videos_delete_own on public.watched_videos;
create policy watched_videos_delete_own on public.watched_videos
  for delete to authenticated using (user_id = auth.uid()::text);
