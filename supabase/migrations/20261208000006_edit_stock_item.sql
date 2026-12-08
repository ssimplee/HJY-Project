-- Staff can correct or remove stock after it was confirmed (e.g. wrong size spotted later, item damaged).
-- Only AVAILABLE items can be changed: reserved items already belong to a family's request.
-- Existing functions are left untouched; this adds new ones only.

-- Offer one available item to the waitlist (P1 > P2 > P3, oldest first). Respects an active priority hold.
create function public.offer_to_waitlist(p_item uuid, p_reason text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  it public.uniform_items;
  req public.requests;
  need jsonb;
begin
  select * into it from public.uniform_items where id = p_item and status = 'available' for update;
  if it.id is null then return false; end if;

  for req in
    select r.* from public.requests r
     where r.status in ('open', 'partially_filled')
       and (it.priority_hold_until is null or it.priority_hold_until <= now() or r.priority_tier in ('P1', 'P2'))
     order by r.priority_tier, r.created_at
     for update skip locked
  loop
    for need in select * from jsonb_array_elements(req.needs) loop
      if public.item_fits(it, need) and public.need_remaining(req.id, need) > 0 then
        perform public.reserve_item(req.id, it.id, format('%s: %s, requested %s', p_reason, req.priority_tier,
          to_char(req.created_at at time zone 'Asia/Singapore', 'DD Mon HH24:MI')));
        perform public.refresh_request_status(req.id);
        insert into public.notifications (user_id, message, link)
        select c.family_id,
               format('Good news: a %s you were waiting for has been reserved for %s.', replace(it.item_type::text, '_', ' '), c.nickname),
               '/requests/' || req.id
          from public.children c where c.id = req.child_id;
        return true;
      end if;
    end loop;
  end loop;
  return false;
end;
$$;

-- Correct an available item's details. If it now fits someone on the waitlist, it is reserved for them.
create function public.update_stock_item(
  p_item uuid, p_school uuid, p_item_type public.item_type, p_gender public.gender_fit,
  p_size_label text, p_size_rank int, p_condition public.condition_grade, p_defects text[]
) returns text language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_staff() then raise exception 'only hub staff can edit stock' using errcode = '42501'; end if;
  if p_condition = 'C' then raise exception 'grade C items must be removed, not kept in stock' using errcode = '22023'; end if;
  if p_school is not null and not exists (select 1 from public.schools where id = p_school) then
    raise exception 'unknown school' using errcode = '22023';
  end if;

  update public.uniform_items
     set school_id = p_school, item_type = p_item_type, gender = p_gender, size_label = p_size_label,
         size_rank = p_size_rank, condition = p_condition, defects = coalesce(p_defects, '{}')
   where id = p_item and status = 'available';
  if not found then raise exception 'only available items can be edited' using errcode = 'P0001'; end if;

  return case when public.offer_to_waitlist(p_item, 'Waitlist after staff corrected the item') then 'reserved' else 'available' end;
end;
$$;

-- Take an available item out of stock (damaged, lost, wrongly accepted). Kept as 'rejected' for the record.
create function public.retire_stock_item(p_item uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_staff() then raise exception 'only hub staff can remove stock' using errcode = '42501'; end if;
  update public.uniform_items
     set status = 'rejected', priority_hold_until = null,
         defects = defects || array['Removed from stock: ' || coalesce(nullif(trim(p_reason), ''), 'no reason given')]
   where id = p_item and status = 'available';
  if not found then raise exception 'only available items can be removed' using errcode = 'P0001'; end if;
end;
$$;

revoke execute on function public.offer_to_waitlist(uuid, text) from public, anon, authenticated;
revoke execute on function public.update_stock_item(uuid, uuid, public.item_type, public.gender_fit, text, int, public.condition_grade, text[]),
  public.retire_stock_item(uuid, text) from public, anon;
grant execute on function public.update_stock_item(uuid, uuid, public.item_type, public.gender_fit, text, int, public.condition_grade, text[]),
  public.retire_stock_item(uuid, text) to authenticated;
