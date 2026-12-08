-- Privacy guard (FR-14), enforced in the database so no app bug or direct API call can bypass it:
-- 1. An item whose photos were flagged (person in photo / name tag) can only leave review as 'rejected'.
-- 2. Flags can only be cleared together with NEW photos (a retake that the AI checked again).
create function public.guard_privacy_flags()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.status = 'pending_review'
     and new.status not in ('pending_review', 'rejected')
     and cardinality(new.privacy_flags) > 0 then
    raise exception 'photos failed the privacy check: retake them or reject the item' using errcode = '23514';
  end if;
  if not (new.privacy_flags @> old.privacy_flags) and new.photo_paths = old.photo_paths then
    raise exception 'privacy flags can only be cleared by retaking the photos' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger uniform_items_privacy_guard
  before update on public.uniform_items
  for each row execute function public.guard_privacy_flags();
