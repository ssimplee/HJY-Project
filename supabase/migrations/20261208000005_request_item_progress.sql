-- Families need limited item details to match each reservation to a request line.
-- uniform_items stays staff-only; this function exposes no photos, AI output or donor data.
create function public.request_item_progress(p_request uuid)
returns table (
  status public.reservation_status,
  reason text,
  pickup_by date,
  item_type public.item_type,
  school_id uuid,
  size_rank int,
  size_label text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
      from public.requests r
      join public.children c on c.id = r.child_id
     where r.id = p_request
       and (c.family_id = auth.uid() or public.is_staff())
  ) then
    raise exception 'request not found' using errcode = '42501';
  end if;

  return query
  select rv.status, rv.reason, rv.pickup_by,
         i.item_type, i.school_id, i.size_rank, i.size_label
    from public.reservations rv
    join public.uniform_items i on i.id = rv.item_id
   where rv.request_id = p_request
   order by rv.created_at;
end;
$$;

revoke execute on function public.request_item_progress(uuid) from public, anon;
grant execute on function public.request_item_progress(uuid) to authenticated;
