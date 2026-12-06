-- Chạy trên Supabase hiện tại sau videocards-video-type.sql.
-- Chỉ user đã đăng nhập mới đọc video qua RPC; không cho đọc bảng trực tiếp.
begin;

alter table public.video_cards enable row level security;
revoke all privileges on table public.video_cards from public, anon, authenticated;

revoke execute on function public.list_video_subjects() from public, anon;
grant execute on function public.list_video_subjects() to authenticated;

revoke execute on function public.list_video_cards_by_subject(text) from public, anon;
grant execute on function public.list_video_cards_by_subject(text) to authenticated;

commit;
