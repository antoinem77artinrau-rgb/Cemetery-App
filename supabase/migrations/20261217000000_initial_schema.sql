-- =====================================================================
-- Cemetery records app: database structure
--
-- Plain-English summary:
--   * cemeteries      one row per customer (a church, town or family cemetery)
--   * memberships     which staff logins belong to which cemetery
--   * plots           every grave space, by section / row / plot number
--   * ledger_pages    photos of the old paper burial books
--   * burial_records  people buried, drafted by AI and approved by a person
--   * plot_photos     headstone photos (with GPS) attached to a plot
--   * inquiries       messages from the public asking to buy a plot
--
-- Every table carries a cemetery_id. "Row level security" rules at the
-- bottom make the database itself refuse to show one cemetery's data to
-- staff of another cemetery.
-- =====================================================================

create extension if not exists pgcrypto;

create table public.cemeteries (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  slug          text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  town          text,
  description   text,
  contact_email text,
  contact_phone text,
  public_page_enabled boolean not null default true,
  created_at    timestamptz not null default now()
);

create table public.memberships (
  cemetery_id uuid not null references public.cemeteries(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  role        text not null default 'staff' check (role in ('admin', 'staff')),
  created_at  timestamptz not null default now(),
  primary key (cemetery_id, user_id)
);
create index memberships_user_idx on public.memberships(user_id);

create table public.plots (
  id           uuid primary key default gen_random_uuid(),
  cemetery_id  uuid not null references public.cemeteries(id) on delete cascade,
  section      text not null,
  row_label    text not null,
  plot_number  text not null,
  status       text not null default 'available'
               check (status in ('available', 'sold', 'occupied', 'reserved')),
  owner_name   text,
  notes        text,
  price_cents  integer check (price_cents is null or price_cents >= 0),
  latitude     double precision,
  longitude    double precision,
  gps_accuracy_m real,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (cemetery_id, section, row_label, plot_number)
);
create index plots_cemetery_idx on public.plots(cemetery_id);

create table public.ledger_pages (
  id                uuid primary key default gen_random_uuid(),
  cemetery_id       uuid not null references public.cemeteries(id) on delete cascade,
  image_path        text not null,
  original_filename text,
  label             text,
  status            text not null default 'uploaded'
                    check (status in ('uploaded', 'reading', 'needs_review', 'done', 'failed')),
  ai_error          text,
  ai_model          text,
  ai_page_notes     text,
  uploaded_by       uuid references auth.users(id) on delete set null,
  created_at        timestamptz not null default now()
);
create index ledger_pages_cemetery_idx on public.ledger_pages(cemetery_id);

-- Dates are stored as text on purpose: old ledgers often have partial or
-- unclear dates ("Mar 1887", "abt 1902") that a strict date field would reject.
create table public.burial_records (
  id             uuid primary key default gen_random_uuid(),
  cemetery_id    uuid not null references public.cemeteries(id) on delete cascade,
  ledger_page_id uuid references public.ledger_pages(id) on delete set null,
  plot_id        uuid references public.plots(id) on delete set null,
  full_name      text not null default '',
  birth_date     text,
  death_date     text,
  burial_date    text,
  section        text,
  row_label      text,
  plot_number    text,
  plot_owner     text,
  notes          text,
  ai_confidence  text check (ai_confidence in ('high', 'medium', 'low')),
  status         text not null default 'draft' check (status in ('draft', 'approved', 'rejected')),
  approved_by    uuid references auth.users(id) on delete set null,
  approved_at    timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index burial_records_cemetery_idx on public.burial_records(cemetery_id);
create index burial_records_page_idx on public.burial_records(ledger_page_id);
create index burial_records_plot_idx on public.burial_records(plot_id);
create index burial_records_name_idx on public.burial_records using gin (to_tsvector('simple', full_name));

create table public.plot_photos (
  id          uuid primary key default gen_random_uuid(),
  cemetery_id uuid not null references public.cemeteries(id) on delete cascade,
  plot_id     uuid not null references public.plots(id) on delete cascade,
  image_path  text not null,
  caption     text,
  latitude    double precision,
  longitude   double precision,
  uploaded_by uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index plot_photos_plot_idx on public.plot_photos(plot_id);

create table public.inquiries (
  id          uuid primary key default gen_random_uuid(),
  cemetery_id uuid not null references public.cemeteries(id) on delete cascade,
  plot_id     uuid references public.plots(id) on delete set null,
  name        text not null,
  email       text,
  phone       text,
  message     text,
  status      text not null default 'new' check (status in ('new', 'handled')),
  created_at  timestamptz not null default now()
);
create index inquiries_cemetery_idx on public.inquiries(cemetery_id);

-- Keep updated_at fresh
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;
create trigger plots_touch before update on public.plots
  for each row execute function public.touch_updated_at();
create trigger burial_records_touch before update on public.burial_records
  for each row execute function public.touch_updated_at();

-- =====================================================================
-- Who-can-see-what helpers
-- =====================================================================
create or replace function public.is_member(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.memberships m
    where m.cemetery_id = cid and m.user_id = auth.uid()
  );
$$;

create or replace function public.is_admin(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.memberships m
    where m.cemetery_id = cid and m.user_id = auth.uid() and m.role = 'admin'
  );
$$;

-- Photo files are stored under "<cemetery_id>/...". This checks the folder.
create or replace function public.is_member_of_path(object_name text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare
  cid uuid;
begin
  begin
    cid := split_part(object_name, '/', 1)::uuid;
  exception when others then
    return false;
  end;
  return public.is_member(cid);
end $$;

-- Sign-up step: a logged-in user creates their cemetery and becomes its admin.
create or replace function public.create_cemetery(p_name text, p_slug text, p_town text default null)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  new_id uuid;
begin
  if auth.uid() is null then
    raise exception 'You must be logged in';
  end if;
  insert into public.cemeteries (name, slug, town)
  values (p_name, p_slug, p_town)
  returning id into new_id;
  insert into public.memberships (cemetery_id, user_id, role)
  values (new_id, auth.uid(), 'admin');
  return new_id;
end $$;

revoke all on function public.create_cemetery(text, text, text) from public, anon;
grant execute on function public.create_cemetery(text, text, text) to authenticated;

-- =====================================================================
-- Row level security: staff only ever see their own cemetery's rows.
-- The public pages never use these rules; they go through the server,
-- which only reads approved, non-private fields.
-- =====================================================================
alter table public.cemeteries     enable row level security;
alter table public.memberships    enable row level security;
alter table public.plots          enable row level security;
alter table public.ledger_pages   enable row level security;
alter table public.burial_records enable row level security;
alter table public.plot_photos    enable row level security;
alter table public.inquiries      enable row level security;

create policy "members read their cemetery" on public.cemeteries
  for select to authenticated using (public.is_member(id));
create policy "admins update their cemetery" on public.cemeteries
  for update to authenticated using (public.is_admin(id)) with check (public.is_admin(id));

create policy "members see their team" on public.memberships
  for select to authenticated using (public.is_member(cemetery_id));
-- Adding/removing staff happens on the server with admin checks.

create policy "members manage plots" on public.plots
  for all to authenticated
  using (public.is_member(cemetery_id)) with check (public.is_member(cemetery_id));

create policy "members manage ledger pages" on public.ledger_pages
  for all to authenticated
  using (public.is_member(cemetery_id)) with check (public.is_member(cemetery_id));

create policy "members manage burial records" on public.burial_records
  for all to authenticated
  using (public.is_member(cemetery_id)) with check (public.is_member(cemetery_id));

create policy "members manage plot photos" on public.plot_photos
  for all to authenticated
  using (public.is_member(cemetery_id)) with check (public.is_member(cemetery_id));

create policy "members manage inquiries" on public.inquiries
  for all to authenticated
  using (public.is_member(cemetery_id)) with check (public.is_member(cemetery_id));

-- =====================================================================
-- Photo storage: one private bucket, one folder per cemetery
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 15728640, array['image/jpeg', 'image/png', 'image/webp', 'image/heic'])
on conflict (id) do nothing;

create policy "members read their photos" on storage.objects
  for select to authenticated
  using (bucket_id = 'photos' and public.is_member_of_path(name));
create policy "members upload their photos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'photos' and public.is_member_of_path(name));
create policy "members update their photos" on storage.objects
  for update to authenticated
  using (bucket_id = 'photos' and public.is_member_of_path(name));
create policy "members delete their photos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'photos' and public.is_member_of_path(name));
