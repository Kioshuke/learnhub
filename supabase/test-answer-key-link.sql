-- One-time public answer-key assignment links for published tests.
-- Run after supabase/test-sets.sql.

alter table public.test_sets
  add column if not exists answer_key_token uuid,
  add column if not exists answer_key_used_at timestamptz;

create unique index if not exists test_sets_answer_key_token_uidx
  on public.test_sets(answer_key_token) where answer_key_token is not null;

create or replace function public.invalidate_test_answer_key_link()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if old.answer_key_token is not null
     and (new.content is distinct from old.content or (old.is_complete and not new.is_complete)) then
    new.answer_key_token := null;
    new.answer_key_used_at := coalesce(new.answer_key_used_at, now());
  end if;
  return new;
end;
$$;

drop trigger if exists test_sets_invalidate_answer_key_link on public.test_sets;
create trigger test_sets_invalidate_answer_key_link
before update of content, is_complete on public.test_sets
for each row execute function public.invalidate_test_answer_key_link();
revoke all on function public.invalidate_test_answer_key_link() from public;

create or replace function public.test_answer_key_shape(p_value jsonb)
returns jsonb
language plpgsql immutable
set search_path = pg_catalog, public
as $$
declare
  v_result jsonb;
  v_item jsonb;
  v_pair record;
  v_items jsonb;
begin
  if jsonb_typeof(p_value) = 'array' then
    select coalesce(jsonb_agg(public.test_answer_key_shape(value) order by ordinality), '[]'::jsonb)
      into v_result from jsonb_array_elements(p_value) with ordinality;
    return v_result;
  elsif jsonb_typeof(p_value) = 'object' then
    v_result := '{}'::jsonb;
    for v_pair in select key, value from jsonb_each(p_value) loop
      if v_pair.key in ('correct', 'correctAnswer') then
        continue;
      elsif v_pair.key = 'blanks' and jsonb_typeof(v_pair.value) = 'array' then
        select coalesce(jsonb_agg(to_jsonb(''::text) order by ordinality), '[]'::jsonb)
          into v_items from jsonb_array_elements(v_pair.value) with ordinality;
        v_result := v_result || jsonb_build_object('blanks', v_items);
      else
        v_result := v_result || jsonb_build_object(v_pair.key, public.test_answer_key_shape(v_pair.value));
      end if;
    end loop;
    return v_result;
  else
    return p_value;
  end if;
end;
$$;

create or replace function public.test_has_missing_answer(p_content jsonb)
returns boolean
language plpgsql immutable
set search_path = pg_catalog, public
as $$
declare
  v_section jsonb;
  v_question jsonb;
  v_sub jsonb;
  v_correct int;
  v_answer_count int;
  v_blank jsonb;
begin
  if jsonb_typeof(p_content) is distinct from 'array' then return true; end if;
  for v_section in select value from jsonb_array_elements(p_content) loop
    if jsonb_typeof(v_section->'questions') is distinct from 'array' then continue; end if;
    for v_question in select value from jsonb_array_elements(v_section->'questions') loop
      case coalesce(v_question->>'type', 'multiple')
        when 'multiple' then
          begin v_correct := (v_question->>'correct')::int; exception when others then v_correct := -1; end;
          v_answer_count := case when jsonb_typeof(v_question->'answers') = 'array' then jsonb_array_length(v_question->'answers') else 0 end;
          if v_correct is null or v_correct < 0 or v_correct >= v_answer_count then return true; end if;
        when 'true_false' then
          if jsonb_typeof(v_question->'subQuestions') is distinct from 'array' then return true; end if;
          if jsonb_array_length(v_question->'subQuestions') = 0 then return true; end if;
          for v_sub in select value from jsonb_array_elements(v_question->'subQuestions') loop
            if v_sub->>'correct' not in ('0', '1') or v_sub->>'correct' is null then return true; end if;
          end loop;
        when 'passage' then
          if jsonb_typeof(v_question->'subQuestions') is distinct from 'array' then return true; end if;
          if jsonb_array_length(v_question->'subQuestions') = 0 then return true; end if;
          for v_sub in select value from jsonb_array_elements(v_question->'subQuestions') loop
            begin v_correct := (v_sub->>'correct')::int; exception when others then v_correct := -1; end;
            v_answer_count := case when jsonb_typeof(v_sub->'answers') = 'array' then jsonb_array_length(v_sub->'answers') else 0 end;
            if v_correct is null or v_correct < 0 or v_correct >= v_answer_count then return true; end if;
          end loop;
        when 'short_answer' then
          if nullif(btrim(coalesce(v_question->>'correctAnswer', '')), '') is null then return true; end if;
        when 'cloze' then
          if jsonb_typeof(v_question->'blanks') is distinct from 'array' then return true; end if;
          if jsonb_array_length(v_question->'blanks') = 0 then return true; end if;
          for v_blank in select value from jsonb_array_elements(v_question->'blanks') loop
            if nullif(btrim(case when jsonb_typeof(v_blank) = 'string' then v_blank #>> '{}' else '' end), '') is null then return true; end if;
          end loop;
        else
          null;
      end case;
    end loop;
  end loop;
  return false;
end;
$$;

-- A test with any missing answer must stay marked incomplete, regardless of
-- whether it was saved from the editor or toggled in the teacher dashboard.
create or replace function public.enforce_test_answer_completion()
returns trigger
language plpgsql security definer
set search_path = pg_catalog, public
as $$
begin
  if public.test_has_missing_answer(new.content) then
    new.is_complete := false;
  end if;
  return new;
end;
$$;

drop trigger if exists test_sets_enforce_answer_completion on public.test_sets;
create trigger test_sets_enforce_answer_completion
before insert or update of content, is_complete on public.test_sets
for each row execute function public.enforce_test_answer_completion();
revoke all on function public.enforce_test_answer_completion() from public;

-- Repair already-published rows that have missing keys.
update public.test_sets
   set is_complete = false
 where is_complete = true and public.test_has_missing_answer(content);

-- Keep the teacher switch honest: report when the requested "complete" state
-- was automatically rejected because one or more answers are still missing.
create or replace function public.teacher_set_test_complete(p_id uuid, p_is_complete boolean)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_row public.test_sets%rowtype;
begin
  if auth.uid() is null or not public.is_teacher() then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;
  select * into v_row from public.test_sets where id = p_id for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
  update public.test_sets
     set is_complete = coalesce(p_is_complete, false), updated_at = now()
   where id = p_id;
  select * into v_row from public.test_sets where id = p_id;
  return jsonb_build_object(
    'ok', true,
    'is_complete', v_row.is_complete,
    'reason', case when coalesce(p_is_complete, false) and not v_row.is_complete then 'answers_missing' else null end
  );
end;
$$;
revoke execute on function public.teacher_set_test_complete(uuid, boolean) from public, anon;
grant execute on function public.teacher_set_test_complete(uuid, boolean) to authenticated;

revoke all on function public.test_answer_key_shape(jsonb) from public;
revoke all on function public.test_has_missing_answer(jsonb) from public;

create or replace function public.teacher_issue_answer_key_link(p_test_id uuid)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_row public.test_sets%rowtype;
  v_token uuid;
begin
  if auth.uid() is null or not public.is_teacher() then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;
  select * into v_row from public.test_sets where id = p_test_id for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
  if v_row.teacher_id <> auth.uid()::text and not public.is_admin() then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;
  if not public.test_has_missing_answer(v_row.content) then
    return jsonb_build_object('ok', false, 'error', 'answers_complete');
  end if;
  v_token := gen_random_uuid();
  update public.test_sets set answer_key_token = v_token, answer_key_used_at = null where id = p_test_id;
  return jsonb_build_object('ok', true, 'token', v_token);
end;
$$;

create or replace function public.get_test_for_answer_key(p_token uuid)
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
declare v_row public.test_sets%rowtype;
begin
  if p_token is null then return jsonb_build_object('ok', false, 'error', 'invalid_token'); end if;
  select * into v_row from public.test_sets where answer_key_token = p_token and answer_key_used_at is null;
  if not found then return jsonb_build_object('ok', false, 'error', 'invalid_token'); end if;
  return jsonb_build_object('ok', true, 'id', v_row.id, 'subject', v_row.subject, 'name', v_row.name,
    'description', v_row.description, 'content', v_row.content, 'score', v_row.score,
    'minutes', v_row.minutes, 'show_score', v_row.show_score, 'show_answers', v_row.show_answers);
end;
$$;

create or replace function public.submit_test_answer_key(p_token uuid, p_content jsonb)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_row public.test_sets%rowtype;
begin
  if p_token is null or jsonb_typeof(p_content) <> 'array' then
    return jsonb_build_object('ok', false, 'error', 'invalid_token');
  end if;
  select * into v_row from public.test_sets where answer_key_token = p_token and answer_key_used_at is null for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'invalid_token'); end if;
  if octet_length(p_content::text) > octet_length(v_row.content::text) + 65536 then
    return jsonb_build_object('ok', false, 'error', 'payload_too_large');
  end if;
  if public.test_answer_key_shape(v_row.content) <> public.test_answer_key_shape(p_content) then
    return jsonb_build_object('ok', false, 'error', 'structure_changed');
  end if;
  if public.test_has_missing_answer(p_content) then
    return jsonb_build_object('ok', false, 'error', 'answers_missing');
  end if;
  update public.test_sets
     set content = p_content,
         is_complete = true,
         answer_key_used_at = now(),
         answer_key_token = null,
         updated_at = now()
   where id = v_row.id and answer_key_token = p_token and answer_key_used_at is null;
  if not found then return jsonb_build_object('ok', false, 'error', 'invalid_token'); end if;
  return jsonb_build_object('ok', true);
end;
$$;

revoke execute on function public.teacher_issue_answer_key_link(uuid) from public, anon;
revoke execute on function public.get_test_for_answer_key(uuid) from public;
revoke execute on function public.submit_test_answer_key(uuid, jsonb) from public;
grant execute on function public.teacher_issue_answer_key_link(uuid) to authenticated;
grant execute on function public.get_test_for_answer_key(uuid) to anon, authenticated;
grant execute on function public.submit_test_answer_key(uuid, jsonb) to anon, authenticated;
