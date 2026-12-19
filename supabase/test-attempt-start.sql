-- test-attempt-start.sql
-- Ghi nhận lượt làm ngay khi BẮT ĐẦU làm bài (để thoát giữa chừng vẫn tính lượt).
-- Chạy idempotent.

-- Cho phép học sinh cập nhật bài làm của chính mình (để finalize sau khi nộp).
drop policy if exists test_attempts_update_own on public.test_attempts;
create policy test_attempts_update_own on public.test_attempts
  for update to authenticated
  using (user_id = auth.uid()::text)
  with check (user_id = auth.uid()::text);

grant update on public.test_attempts to authenticated;

-- Bắt đầu 1 lượt làm: INSERT row (trigger giới hạn lượt sẽ chặn nếu đã hết lượt).
drop function if exists public.start_test_attempt(text, jsonb);
create or replace function public.start_test_attempt(p_de text, p_meta jsonb default '{}'::jsonb)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_uid text := auth.uid()::text;
  v_key text := btrim(coalesce(p_de, ''));
  v_id uuid;
  v_test_id text;
  v_row public.test_sets%rowtype;
  v_attempt_id uuid;
  v_subject text;
  v_name text;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'not_authenticated');
  end if;

  if v_key like 't:%' then
    v_key := substr(v_key, 3);
  end if;
  begin
    v_id := v_key::uuid;
  exception when others then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end;

  select * into v_row from public.test_sets where id = v_id;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  v_test_id := 't:' || v_row.id::text;
  v_subject := coalesce(nullif(btrim(p_meta->>'subject'), ''), btrim(coalesce(v_row.subject, '')), '');
  v_name := coalesce(nullif(btrim(p_meta->>'name'), ''), btrim(coalesce(v_row.name, '')), '');

  insert into public.test_attempts (
    user_id, test_id, subject, test_name,
    score, raw_score, max_score, correct_count, total_questions,
    duration_ms, auto_submitted, paper, created_at
  ) values (
    v_uid,
    v_test_id,
    v_subject,
    v_name,
    0, null, null, null, null,
    null, false,
    jsonb_build_object('meta', coalesce(p_meta, '{}'::jsonb), 'status', 'started'),
    now()
  )
  returning id into v_attempt_id;

  return jsonb_build_object('ok', true, 'attempt_id', v_attempt_id, 'test_id', v_test_id);
exception
  when others then
    return jsonb_build_object('ok', false, 'error', SQLERRM);
end;
$$;

revoke execute on function public.start_test_attempt(text, jsonb) from public;
grant execute on function public.start_test_attempt(text, jsonb) to authenticated;

-- Ghi nhận kết quả cuối cùng cho lượt làm đã bắt đầu.
drop function if exists public.finalize_test_attempt(uuid, jsonb);
create or replace function public.finalize_test_attempt(p_attempt_id uuid, p_payload jsonb default '{}'::jsonb)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_uid text := auth.uid()::text;
  v_row public.test_attempts%rowtype;
  v_score double precision;
  v_raw double precision;
  v_max int;
  v_correct int;
  v_total int;
  v_duration bigint;
  v_auto boolean;
  v_paper jsonb;
  v_subject text;
  v_name text;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'not_authenticated');
  end if;
  if p_attempt_id is null then
    return jsonb_build_object('ok', false, 'error', 'missing_attempt_id');
  end if;

  select * into v_row from public.test_attempts where id = p_attempt_id and user_id = v_uid;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  v_subject := coalesce(nullif(btrim(p_payload->>'subject'), ''), v_row.subject, '');
  v_name := coalesce(nullif(btrim(p_payload->>'name'), ''), v_row.test_name, '');
  v_score := coalesce((p_payload->>'score')::double precision, v_row.score, 0);
  v_raw := (p_payload->>'rawScore')::double precision;
  v_max := (p_payload->>'maxScore')::int;
  v_correct := (p_payload->>'correctCount')::int;
  v_total := (p_payload->>'totalQuestions')::int;
  v_duration := (p_payload->>'durationMs')::bigint;
  v_auto := coalesce((p_payload->>'autoSubmitted')::boolean, false);
  v_paper := coalesce(p_payload->'paper', v_row.paper, '{}'::jsonb);

  update public.test_attempts
     set subject = v_subject,
         test_name = v_name,
         score = v_score,
         raw_score = v_raw,
         max_score = v_max,
         correct_count = v_correct,
         total_questions = v_total,
         duration_ms = v_duration,
         auto_submitted = v_auto,
         paper = v_paper
   where id = p_attempt_id and user_id = v_uid;

  return jsonb_build_object('ok', true, 'attempt_id', p_attempt_id);
exception
  when others then
    return jsonb_build_object('ok', false, 'error', SQLERRM);
end;
$$;

revoke execute on function public.finalize_test_attempt(uuid, jsonb) from public;
grant execute on function public.finalize_test_attempt(uuid, jsonb) to authenticated;

notify pgrst, 'reload schema';
