-- The handle and friend-request RPCs are security definer, so table policies do
-- not apply inside them. Re-create them with a KIIT check first, matching the
-- restrictive policies in 0002. Bodies are otherwise unchanged from 0001.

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
  if not public.is_kiit() then raise exception 'kiit-only' using errcode = '42501'; end if;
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
  if not public.is_kiit() then raise exception 'kiit-only' using errcode = '42501'; end if;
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
  if not public.is_kiit() then raise exception 'kiit-only' using errcode = '42501'; end if;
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
