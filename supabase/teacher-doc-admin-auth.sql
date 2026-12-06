-- Chạy trên Supabase hiện tại để giới hạn đọc tài liệu (có thể chạy lại an toàn).
-- Học sinh đã đăng nhập vẫn dùng list_tailieu_docs() ở thư viện công khai.
-- Trang quản lý giáo viên dùng teacher_list_tailieu_docs(), chỉ dành cho teacher/Admin.
begin;

alter table public.tailieu_docs enable row level security;
revoke all privileges on table public.tailieu_docs from public, anon, authenticated;

revoke execute on function public.list_tailieu_docs() from public, anon;
grant execute on function public.list_tailieu_docs() to authenticated;

-- Đồng bộ cách nhận diện teacher với teacher shell (có/không dấu, bỏ khoảng trắng).
create or replace function public.is_teacher()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.users
    where id = auth.uid()::text
      and (lower(btrim(role)) in ('giáo viên', 'giao vien') or public.is_admin())
  );
$$;
revoke execute on function public.is_teacher() from public;
grant execute on function public.is_teacher() to authenticated;

create or replace function public.teacher_list_tailieu_docs()
returns table(
  id uuid, name text, description text, category text, type text, url text,
  icon text, size text, date date, author text, sort_order integer,
  created_by text, created_at timestamp with time zone
)
language plpgsql stable security definer
set search_path = public, pg_temp
as $function$
begin
  if not public.is_teacher() then
    raise insufficient_privilege using message = 'teacher_only';
  end if;
  return query
    select d.id,
           btrim(coalesce(d.name, '')),
           coalesce(d.description, ''),
           btrim(coalesce(d.category, '')),
           coalesce(nullif(btrim(d.type), ''), 'direct'),
           d.url,
           coalesce(d.icon, ''),
           coalesce(d.size, ''),
           d.date,
           coalesce(d.author, 'Admin'),
           d.sort_order,
           d.created_by,
           d.created_at
      from public.tailieu_docs d
     order by d.sort_order asc, d.created_at desc;
end;
$function$;

revoke execute on function public.teacher_list_tailieu_docs() from public, anon;
grant execute on function public.teacher_list_tailieu_docs() to authenticated;

commit;
