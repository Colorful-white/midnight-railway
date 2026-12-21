-- Midnight Post. Run once in a dedicated Supabase project. No passenger is admitted until paired.
begin;
create table public.rail_passengers (
  id uuid primary key references auth.users(id),
  seat smallint not null unique check (seat in (1,2))
);
create table public.rail_cards (
  id uuid primary key,
  sender uuid not null default auth.uid() references public.rail_passengers,
  created_at timestamptz not null default now(),
  photo_date date not null,
  place varchar(32) not null,
  caption varchar(36) not null,
  body varchar(600) not null
);
create table public.rail_notes (
  id uuid primary key,
  card_id uuid not null references public.rail_cards,
  sender uuid not null default auth.uid() references public.rail_passengers,
  created_at timestamptz not null default now(),
  body varchar(160) not null check(length(trim(body))>0)
);
create table public.rail_reads (
  reader uuid not null default auth.uid() references public.rail_passengers,
  card_id uuid not null references public.rail_cards,
  event_id uuid not null,
  primary key(reader,card_id,event_id)
);
alter table public.rail_passengers enable row level security;
alter table public.rail_cards enable row level security;
alter table public.rail_notes enable row level security;
alter table public.rail_reads enable row level security;

revoke all on public.rail_passengers,public.rail_cards,public.rail_notes,public.rail_reads from public, anon, authenticated;
grant select on public.rail_passengers,public.rail_cards,public.rail_notes,public.rail_reads to authenticated;
grant insert(id,photo_date,place,caption,body) on public.rail_cards to authenticated;
grant insert(id,card_id,body) on public.rail_notes to authenticated;
grant insert(card_id,event_id) on public.rail_reads to authenticated;

create policy own_ticket on public.rail_passengers for select to authenticated using(id=(select auth.uid()));
create policy pair_cards on public.rail_cards for select to authenticated using(exists(select from public.rail_passengers));
create policy pair_notes on public.rail_notes for select to authenticated using(exists(select from public.rail_passengers));
create policy send_card on public.rail_cards for insert to authenticated
  with check(sender=(select auth.uid()) and exists(select from public.rail_passengers));
create policy send_note on public.rail_notes for insert to authenticated
  with check(sender=(select auth.uid()) and exists(select from public.rail_passengers));
create policy my_reads on public.rail_reads for select to authenticated using(reader=(select auth.uid()));
create policy mark_read on public.rail_reads for insert to authenticated
  with check(reader=(select auth.uid()) and exists(select from public.rail_passengers));
create index rail_notes_order on public.rail_notes(card_id,created_at);
create index rail_cards_order on public.rail_cards(created_at desc);

create view public.rail_unread with (security_invoker=true) as
select e.* from (
  select id as card_id,id as event_id,sender,created_at from public.rail_cards
  union all select card_id,id,sender,created_at from public.rail_notes
) e where sender<>(select auth.uid()) and not exists(
  select from public.rail_reads r where r.card_id=e.card_id and r.event_id=e.event_id
);
revoke all on public.rail_unread from public,anon,authenticated;
grant select on public.rail_unread to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values('rail-post','rail-post',false,6291456,array['image/jpeg']);
create policy rail_upload on storage.objects for insert to authenticated with check(
  bucket_id='rail-post' and exists(select from public.rail_passengers)
  and name ~ ('^'||(select auth.uid())::text||'/[a-f0-9-]{36}[.]jpg$')
);
create policy rail_download on storage.objects for select to authenticated using(
  bucket_id='rail-post' and exists(select from public.rail_cards c
    where name=c.sender::text||'/'||c.id::text||'.jpg')
);
commit;
