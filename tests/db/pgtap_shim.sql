-- Tiny subset of pgTAP (plan, ok, is, lives_ok, throws_ok, finish) for plain-Postgres runs.
-- Real Supabase uses the actual pgTAP extension via `npx supabase test db`.
create function public.plan(n int) returns text language sql as $$
  select '1..' || n from (select set_config('tap.n', '0', false)) s $$;

create function public.ok(pass boolean, description text) returns text language plpgsql as $$
declare n int := coalesce(nullif(current_setting('tap.n', true), ''), '0')::int + 1;
begin
  perform set_config('tap.n', n::text, false);
  return case when coalesce(pass, false) then 'ok ' else 'not ok ' end || n || ' - ' || description;
end $$;

create function public.is(have anyelement, want anyelement, description text) returns text
language sql as $$ select public.ok(have is not distinct from want, description) $$;

create function public.lives_ok(code text, description text) returns text language plpgsql as $$
begin
  execute code;
  return public.ok(true, description);
exception when others then
  return public.ok(false, description || ' (died: ' || sqlstate || ' ' || sqlerrm || ')');
end $$;

create function public.throws_ok(code text, errcode char(5), errmsg text, description text)
returns text language plpgsql as $$
begin
  execute code;
  return public.ok(false, description || ' (no error raised)');
exception when others then
  return public.ok(sqlstate = errcode and (errmsg is null or sqlerrm = errmsg),
                   description || case when sqlstate <> errcode then ' (got ' || sqlstate || ': ' || sqlerrm || ')' else '' end);
end $$;

create function public.finish() returns setof text language sql as $$ select '# done'::text $$;

grant execute on function public.plan(int), public.ok(boolean, text), public.is(anyelement, anyelement, text),
  public.lives_ok(text, text), public.throws_ok(text, char(5), text, text), public.finish()
  to anon, authenticated, service_role;
