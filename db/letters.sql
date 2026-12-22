-- Midnight Railway: apply once AFTER post.sql and passenger pairing.
-- Private schema must stay out of the PostgREST exposed schemas.
begin;
do $preflight$
begin
  if to_regnamespace('rail_morning') is not null then
    raise exception 'Morning mail already exists. Nothing changed.';
  end if;
  if (select count(*) from public.rail_passengers where seat in (1,2)) <> 2 then
    raise exception 'Pair both passengers before installing morning mail.';
  end if;
end $preflight$;
create schema rail_morning;
revoke all on schema rail_morning from public,anon,authenticated;
grant usage on schema rail_morning to authenticated;

create table rail_morning.letters (
  id uuid primary key default gen_random_uuid(),
  sender uuid not null references public.rail_passengers(id),
  recipient uuid not null references public.rail_passengers(id),
  sent_at timestamptz not null,
  send_day date not null,
  arrives_at timestamptz not null,
  salutation varchar(100) not null,
  body text not null check(length(btrim(body)) between 1 and 50000),
  signature varchar(80) not null,
  opened boolean not null default false,
  unique (sender,send_day),
  check(sender<>recipient)
);
create index morning_inbox on rail_morning.letters(recipient,arrives_at desc);
alter table rail_morning.letters enable row level security;
revoke all on rail_morning.letters from public,anon,authenticated;

-- One controlled interface. No caller-supplied clock, sender, receiver or update operation.
create function rail_morning.dispatch(op text, payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  who uuid := auth.uid();
  other_id uuid;
  my_seat smallint;
  stamp timestamptz := statement_timestamp();
  today date := (stamp at time zone 'Asia/Shanghai')::date;
  next_delivery timestamptz := ((today+1)+time '06:00') at time zone 'Asia/Shanghai';
  entry rail_morning.letters;
  result jsonb;
begin
  select me.seat, peer.id into my_seat, other_id
  from public.rail_passengers me join public.rail_passengers peer on peer.seat<>me.seat
  where me.id=who;
  if not found then raise exception 'no_ticket' using errcode='42501'; end if;

  if op='send' then
    if (payload->>'seat')::int is distinct from my_seat or
       (payload->>'day')::date is distinct from today then
      raise exception 'reconfirm_delivery';
    end if;
    insert into rail_morning.letters(sender,recipient,sent_at,send_day,arrives_at,salutation,body,signature)
      values(who,other_id,stamp,today,next_delivery,coalesce(payload->>'title',''),
             payload->>'body',coalesce(payload->>'signature',''))
      returning * into entry;
    return jsonb_build_object('id',entry.id,'arrival',next_delivery);
  elsif op='open' then
    select * into entry from rail_morning.letters
    where id=(payload->>'id')::uuid and (sender=who or (recipient=who and arrives_at<=stamp));
    if not found then raise exception 'letter_unavailable'; end if;
    if who=entry.recipient and not entry.opened then
      update rail_morning.letters set opened=true where id=entry.id;
    end if;
    return jsonb_build_object('title',entry.salutation,'body',entry.body,'signature',entry.signature);
  elsif op not in ('status','list') or op is null then
    raise exception 'unknown_operation';
  end if;

  result:=jsonb_build_object('seat',my_seat,'day',today,'arrival',next_delivery,'server',stamp,
    'used',exists(select from rail_morning.letters where sender=who and send_day=today),
    'waiting',exists(select from rail_morning.letters where recipient=who and arrives_at<=stamp and not opened));
  if op='list' then
    result:=result||jsonb_build_object('items',coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',id,'arrival',arrives_at,'sent',sent_at,'title',salutation,
        'folder',case when recipient=who then 'inbox' when arrives_at>stamp then 'transit' else 'sent' end,
        'new',case when recipient=who then not opened else false end
      ) order by sent_at desc)
      from rail_morning.letters where sender=who or (recipient=who and arrives_at<=stamp)
    ),'[]'::jsonb));
  end if;
  return result;
end $$;
revoke all on function rail_morning.dispatch(text,jsonb) from public,anon,authenticated;
grant execute on function rail_morning.dispatch(text,jsonb) to authenticated;

create function public.rail_morning_mail(op text,payload jsonb default '{}'::jsonb)
returns jsonb language sql security invoker set search_path='' as $$
  select rail_morning.dispatch(op,payload);
$$;
revoke all on function public.rail_morning_mail(text,jsonb) from public,anon,authenticated;
grant execute on function public.rail_morning_mail(text,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
select count(*) as passengers, '06:00 Asia/Shanghai' as delivery, '1 / day' as per_passenger
from public.rail_passengers;
