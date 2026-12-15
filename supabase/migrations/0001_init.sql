-- WhereTfIsJavaGuru: initial schema.
-- Handles (Name#TAG), friendships, shared timetables, private friend groups.
-- Idempotent where cheap; safe to re-run.

-- ---------------------------------------------------------------- tables

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 3 and 16),
  tag text not null check (tag ~ '^[A-Z0-9]{4}$'),
  color smallint not null default 0 check (color between 0 and 7),
  created_at timestamptz not null default now()
);
create unique index if not exists profiles_handle_key
  on public.profiles (lower(name), tag);

create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester uuid not null references public.profiles (id) on delete cascade,
  addressee uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  check (requester <> addressee)
);
-- One row per pair, whichever direction it was sent.
create unique index if not exists friendships_pair_key
  on public.friendships (least(requester, addressee), greatest(requester, addressee));
create index if not exists friendships_addressee_idx on public.friendships (addressee);

create table if not exists public.timetables (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  term text,
  source text not null check (source in ('kaya', 'paste', 'manual', 'demo')),
  slots jsonb not null default '[]'::jsonb
    check (jsonb_typeof(slots) = 'array' and jsonb_array_length(slots) <= 150 and pg_column_size(slots) < 65536),
  updated_at timestamptz not null default now()
);

-- Groups are private to their owner: a saved selection of friends.
create table if not exists public.friend_groups (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  created_at timestamptz not null default now()
);
create index if not exists friend_groups_owner_idx on public.friend_groups (owner);

create table if not exists public.friend_group_members (
  group_id uuid not null references public.friend_groups (id) on delete cascade,
  member uuid not null references public.profiles (id) on delete cascade,
  primary key (group_id, member)
);

-- ---------------------------------------------------------------- helpers

-- True when a and b have an accepted friendship. Security definer so policies
-- can call it without recursing through friendships' own RLS.
create or replace function public.are_friends(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.friendships f
    where f.status = 'accepted'
      and ((f.requester = a and f.addressee = b)
        or (f.requester = b and f.addressee = a))
  );
$$;

-- True when a and b have a pending request in either direction.
create or replace function public.has_pending(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.friendships f
    where f.status = 'pending'
      and ((f.requester = a and f.addressee = b)
        or (f.requester = b and f.addressee = a))
  );
$$;

revoke all on function public.are_friends(uuid, uuid) from public, anon;
revoke all on function public.has_pending(uuid, uuid) from public, anon;
grant execute on function public.are_friends(uuid, uuid) to authenticated;
grant execute on function public.has_pending(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------- RLS

alter table public.profiles enable row level security;
alter table public.friendships enable row level security;
alter table public.timetables enable row level security;
alter table public.friend_groups enable row level security;
alter table public.friend_group_members enable row level security;

-- profiles: own row, accepted friends, people with a pending request either way.
-- Handle lookup by name#tag goes through send_friend_request, not select.
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated
  using (
    id = auth.uid()
    or public.are_friends(auth.uid(), id)
    or public.has_pending(auth.uid(), id)
  );

drop policy if exists profiles_insert on public.profiles;
create policy profiles_insert on public.profiles
  for insert to authenticated
  with check (id = auth.uid());

drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- friendships: visible to both parties, deletable by either. Writes via RPC.
drop policy if exists friendships_select on public.friendships;
create policy friendships_select on public.friendships
  for select to authenticated
  using (auth.uid() in (requester, addressee));

drop policy if exists friendships_delete on public.friendships;
create policy friendships_delete on public.friendships
  for delete to authenticated
  using (auth.uid() in (requester, addressee));

-- timetables: own, or an accepted friend's.
drop policy if exists timetables_select on public.timetables;
create policy timetables_select on public.timetables
  for select to authenticated
  using (user_id = auth.uid() or public.are_friends(auth.uid(), user_id));

drop policy if exists timetables_insert on public.timetables;
create policy timetables_insert on public.timetables
  for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists timetables_update on public.timetables;
create policy timetables_update on public.timetables
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists timetables_delete on public.timetables;
create policy timetables_delete on public.timetables
  for delete to authenticated
  using (user_id = auth.uid());

-- friend_groups: owner only.
drop policy if exists friend_groups_all on public.friend_groups;
create policy friend_groups_all on public.friend_groups
  for all to authenticated
  using (owner = auth.uid())
  with check (owner = auth.uid());

-- friend_group_members: owner of the group only; members must be accepted friends.
drop policy if exists fgm_select on public.friend_group_members;
create policy fgm_select on public.friend_group_members
  for select to authenticated
  using (exists (
    select 1 from public.friend_groups g
    where g.id = group_id and g.owner = auth.uid()
  ));

drop policy if exists fgm_insert on public.friend_group_members;
create policy fgm_insert on public.friend_group_members
  for insert to authenticated
  with check (
    exists (
      select 1 from public.friend_groups g
      where g.id = group_id and g.owner = auth.uid()
    )
    and public.are_friends(auth.uid(), member)
  );

drop policy if exists fgm_delete on public.friend_group_members;
create policy fgm_delete on public.friend_group_members
  for delete to authenticated
  using (exists (
    select 1 from public.friend_groups g
    where g.id = group_id and g.owner = auth.uid()
  ));

-- ---------------------------------------------------------------- RPCs
-- Errors use errcode P0001 with a short message the client maps to a code.

-- Create or rename the caller's profile. Raises 'taken' when name#tag is used.
create or replace function public.claim_handle(p_name text, p_tag text)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  v_name text := btrim(coalesce(p_name, ''));
  v_tag text := upper(btrim(coalesce(p_tag, '')));
  result public.profiles;
begin
  if me is null then
    raise exception using errcode = 'P0001', message = 'auth';
  end if;
  if char_length(v_name) not between 3 and 16 or v_tag !~ '^[A-Z0-9]{4}$' then
    raise exception using errcode = 'P0001', message = 'invalid';
  end if;

  insert into public.profiles (id, name, tag)
  values (me, v_name, v_tag)
  on conflict (id) do update set name = excluded.name, tag = excluded.tag
  returning * into result;

  return result;
exception
  when unique_violation then
    raise exception using errcode = 'P0001', message = 'taken';
end;
$$;

-- Send a request to name#tag. Returns 'sent', 'accepted' or 'already-friends'.
create or replace function public.send_friend_request(p_name text, p_tag text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  target uuid;
  f public.friendships;
begin
  if me is null then
    raise exception using errcode = 'P0001', message = 'auth';
  end if;
  if not exists (select 1 from public.profiles where id = me) then
    raise exception using errcode = 'P0001', message = 'invalid';
  end if;

  select id into target
  from public.profiles
  where lower(name) = lower(btrim(coalesce(p_name, '')))
    and tag = upper(btrim(coalesce(p_tag, '')));

  if target is null then
    raise exception using errcode = 'P0001', message = 'not-found';
  end if;
  if target = me then
    raise exception using errcode = 'P0001', message = 'self';
  end if;

  select * into f
  from public.friendships
  where least(requester, addressee) = least(me, target)
    and greatest(requester, addressee) = greatest(me, target);

  if found then
    if f.status = 'accepted' then
      return 'already-friends';
    end if;
    if f.requester = target then
      update public.friendships set status = 'accepted' where id = f.id;
      return 'accepted';
    end if;
    return 'sent';
  end if;

  insert into public.friendships (requester, addressee, status)
  values (me, target, 'pending');
  return 'sent';
exception
  when unique_violation then
    -- Lost a race with a concurrent request for the same pair.
    return 'sent';
end;
$$;

-- Addressee accepts or rejects a pending request. Reject deletes the row.
create or replace function public.respond_friend_request(p_id uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  n integer;
begin
  if me is null then
    raise exception using errcode = 'P0001', message = 'auth';
  end if;

  if p_accept then
    update public.friendships set status = 'accepted'
    where id = p_id and addressee = me and status = 'pending';
  else
    delete from public.friendships
    where id = p_id and addressee = me and status = 'pending';
  end if;

  get diagnostics n = row_count;
  if n = 0 then
    raise exception using errcode = 'P0001', message = 'not-found';
  end if;
end;
$$;

revoke all on function public.claim_handle(text, text) from public, anon;
revoke all on function public.send_friend_request(text, text) from public, anon;
revoke all on function public.respond_friend_request(uuid, boolean) from public, anon;
grant execute on function public.claim_handle(text, text) to authenticated;
grant execute on function public.send_friend_request(text, text) to authenticated;
grant execute on function public.respond_friend_request(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------- realtime

do $$
declare
  t text;
begin
  foreach t in array array['friendships', 'timetables'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end;
$$;
