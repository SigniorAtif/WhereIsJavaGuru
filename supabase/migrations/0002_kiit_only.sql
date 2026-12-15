-- Only KIIT Google accounts (@kiit.ac.in) can use the app.
-- 1. A before-user-created auth hook rejects any other email before the user exists.
-- 2. Restrictive policies close every table to a session whose email is not KIIT,
--    so data stays shut even if the hook is ever switched off.

create or replace function public.hook_kiit_only(event jsonb)
returns jsonb
language plpgsql
stable
as $$
begin
  if lower(coalesce(event -> 'user' ->> 'email', '')) like '%@kiit.ac.in' then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object('error', jsonb_build_object(
    'http_code', 403,
    'message', 'Use your KIIT Google account (@kiit.ac.in).'
  ));
end;
$$;

grant execute on function public.hook_kiit_only(jsonb) to supabase_auth_admin;
revoke execute on function public.hook_kiit_only(jsonb) from authenticated, anon, public;

create or replace function public.is_kiit()
returns boolean
language sql
stable
set search_path = ''
as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) like '%@kiit.ac.in'
$$;

create policy profiles_kiit on public.profiles
  as restrictive for all to authenticated using (public.is_kiit()) with check (public.is_kiit());
create policy friendships_kiit on public.friendships
  as restrictive for all to authenticated using (public.is_kiit()) with check (public.is_kiit());
create policy timetables_kiit on public.timetables
  as restrictive for all to authenticated using (public.is_kiit()) with check (public.is_kiit());
create policy friend_groups_kiit on public.friend_groups
  as restrictive for all to authenticated using (public.is_kiit()) with check (public.is_kiit());
create policy friend_group_members_kiit on public.friend_group_members
  as restrictive for all to authenticated using (public.is_kiit()) with check (public.is_kiit());
