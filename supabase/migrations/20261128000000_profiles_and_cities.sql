-- Phase 2: accounts and cities.
--
-- Security model
--  * Row Level Security is on for every table.
--  * A user can read and write only their own profile and city.
--  * The public never reads the cities table directly (that would expose drafts).
--    Public pages call get_published_city(handle), which returns only published_config.
--  * Owners can't write published_config or status directly; publish_city() copies
--    the draft across, so a published city is always a city the owner saved.

-- ---------- profiles ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 80),
  handle text unique check (
    handle ~ '^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$'
    and handle not in (
      'app', 'api', 'auth', 'login', 'logout', 'signup', 'demo', 'admin', 'settings', 'billing',
      'about', 'help', 'support', 'terms', 'privacy', 'pricing', 'blog', 'docs', 'static', 'assets',
      'www', 'mail', 'ashville', 'new', 'edit', 'text', 'public', 'null', 'undefined', '_next'
    )
  ),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Handles and display names are public: they appear on every published city.
create policy "profiles are readable by everyone" on public.profiles
  for select to anon, authenticated using (true);
create policy "users update their own profile" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to anon, authenticated;
grant update (display_name, handle) on public.profiles to authenticated;

-- A profile row is created for every new auth user.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), 80));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- cities ----------
create table public.cities (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles (id) on delete cascade,
  slug text not null default 'main',
  status text not null default 'draft' check (status in ('draft', 'published')),
  theme text not null default 'sunset' check (theme in ('sunset')),
  config jsonb not null check (jsonb_typeof(config) = 'object' and pg_column_size(config) < 262144),
  published_config jsonb,
  published_at timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.cities enable row level security;

create policy "owners read their city" on public.cities
  for select to authenticated using (owner_id = auth.uid());
create policy "owners create their city" on public.cities
  for insert to authenticated with check (owner_id = auth.uid());
create policy "owners update their city" on public.cities
  for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "owners delete their city" on public.cities
  for delete to authenticated using (owner_id = auth.uid());

revoke all on public.cities from anon, authenticated;
grant select, delete on public.cities to authenticated;
grant insert (owner_id, config, theme) on public.cities to authenticated;
grant update (config, theme) on public.cities to authenticated;

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger cities_touch before update on public.cities
  for each row execute function public.touch_updated_at();

-- Publish: copy the caller's saved draft to the public copy.
create function public.publish_city() returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  t timestamptz := now();
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles where id = auth.uid() and handle is not null) then
    raise exception 'choose a handle before publishing' using errcode = '22023';
  end if;
  update public.cities
     set published_config = config, status = 'published', published_at = t
   where owner_id = auth.uid();
  if not found then
    raise exception 'no city to publish' using errcode = 'P0002';
  end if;
  return t;
end;
$$;

-- Unpublish: take the public copy down.
create function public.unpublish_city() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  update public.cities
     set published_config = null, status = 'draft', published_at = null
   where owner_id = auth.uid();
end;
$$;

-- Public read: only the published copy, looked up by handle.
create function public.get_published_city(p_handle text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select c.published_config
    from public.cities c
    join public.profiles p on p.id = c.owner_id
   where p.handle = lower(p_handle) and c.status = 'published' and c.published_config is not null;
$$;

-- Supabase grants new functions to anon and authenticated by default; start from nothing.
revoke all on function public.publish_city() from public, anon, authenticated;
revoke all on function public.unpublish_city() from public, anon, authenticated;
revoke all on function public.get_published_city(text) from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.touch_updated_at() from public, anon, authenticated;
grant execute on function public.publish_city() to authenticated;
grant execute on function public.unpublish_city() to authenticated;
grant execute on function public.get_published_city(text) to anon, authenticated;
