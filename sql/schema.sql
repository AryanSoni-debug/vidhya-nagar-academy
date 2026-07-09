-- =========================================================
-- Vidhya Nagar Academy — Supabase schema
-- Run this in Supabase Dashboard → SQL Editor (once, top to bottom).
-- =========================================================

-- ---------- Extensions ----------
create extension if not exists "pgcrypto";

-- ---------- profiles (students & staff) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  class text,
  role text not null default 'student' check (role in ('student', 'admin')),
  created_at timestamptz not null default now()
);

-- Auto-create a profile row whenever someone signs up
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, full_name, email, class, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    new.email,
    coalesce(new.raw_user_meta_data->>'class', ''),
    coalesce(new.raw_user_meta_data->>'role', 'student')
  )
  on conflict (id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ---------- teachers ----------
create table if not exists public.teachers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  subject text,
  email text,
  phone text,
  created_at timestamptz not null default now()
);

-- ---------- blogs ----------
create table if not exists public.blogs (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  excerpt text,
  content text,
  cover_image text,        -- path within the `blog-images` storage bucket
  category text,
  author text default 'Admin',
  status text not null default 'draft' check (status in ('draft', 'published')),
  published_at timestamptz default now(),
  created_at timestamptz not null default now()
);

-- ---------- notes (Free Notes / Study Materials) ----------
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  class text,
  subject text,
  file_path text not null,  -- path within the `notes` storage bucket
  file_type text,
  created_at timestamptz not null default now()
);

-- ---------- test_series ----------
create table if not exists public.test_series (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  cover_image text,         -- path within the `test-covers` storage bucket
  subject text,
  class text,
  test_date date,
  duration_minutes int,
  total_marks int,
  form_link text,           -- Google Forms URL
  created_at timestamptz not null default now()
);

-- ---------- announcements ----------
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text,
  category text,
  created_at timestamptz not null default now()
);

-- ---------- contact_messages ----------
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  phone text,
  message text not null,
  created_at timestamptz not null default now()
);

-- ---------- assignments ----------
create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subject text,
  student_class text,       -- assignment targeted at a whole class
  due_date date,
  status text default 'pending' check (status in ('pending', 'submitted')),
  created_at timestamptz not null default now()
);

-- ---------- results ----------
create table if not exists public.results (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references public.profiles(id) on delete cascade,
  test_title text not null,
  subject text,
  marks_obtained numeric,
  total_marks numeric,
  result_date date default now(),
  created_at timestamptz not null default now()
);

-- ---------- attendance ----------
create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references public.profiles(id) on delete cascade,
  date date not null default now(),
  status text not null check (status in ('present', 'absent')),
  created_at timestamptz not null default now()
);

-- ---------- settings (key/value site config) ----------
create table if not exists public.settings (
  key text primary key,
  value text
);

-- =========================================================
-- Row Level Security
-- =========================================================
alter table public.profiles enable row level security;
alter table public.teachers enable row level security;
alter table public.blogs enable row level security;
alter table public.notes enable row level security;
alter table public.test_series enable row level security;
alter table public.announcements enable row level security;
alter table public.contact_messages enable row level security;
alter table public.assignments enable row level security;
alter table public.results enable row level security;
alter table public.attendance enable row level security;
alter table public.settings enable row level security;

-- Helper: is the current user an admin?
create or replace function public.is_admin()
returns boolean as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  );
$$ language sql stable security definer;

-- profiles: users can read/update their own row; admins can read/manage all
create policy "profiles_select_own_or_admin" on public.profiles
  for select using (auth.uid() = id or public.is_admin());
create policy "profiles_update_own_or_admin" on public.profiles
  for update using (auth.uid() = id or public.is_admin());
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);
create policy "profiles_admin_all" on public.profiles
  for all using (public.is_admin());

-- Public-readable content: blogs (published only for anon), notes, test_series, announcements
create policy "blogs_public_read_published" on public.blogs
  for select using (status = 'published' or public.is_admin());
create policy "blogs_admin_write" on public.blogs
  for insert with check (public.is_admin());
create policy "blogs_admin_update" on public.blogs
  for update using (public.is_admin());
create policy "blogs_admin_delete" on public.blogs
  for delete using (public.is_admin());

create policy "notes_public_read" on public.notes for select using (true);
create policy "notes_admin_write" on public.notes for insert with check (public.is_admin());
create policy "notes_admin_update" on public.notes for update using (public.is_admin());
create policy "notes_admin_delete" on public.notes for delete using (public.is_admin());

create policy "tests_public_read" on public.test_series for select using (true);
create policy "tests_admin_write" on public.test_series for insert with check (public.is_admin());
create policy "tests_admin_update" on public.test_series for update using (public.is_admin());
create policy "tests_admin_delete" on public.test_series for delete using (public.is_admin());

create policy "announcements_public_read" on public.announcements for select using (true);
create policy "announcements_admin_write" on public.announcements for insert with check (public.is_admin());
create policy "announcements_admin_update" on public.announcements for update using (public.is_admin());
create policy "announcements_admin_delete" on public.announcements for delete using (public.is_admin());

create policy "teachers_public_read" on public.teachers for select using (true);
create policy "teachers_admin_write" on public.teachers for insert with check (public.is_admin());
create policy "teachers_admin_update" on public.teachers for update using (public.is_admin());
create policy "teachers_admin_delete" on public.teachers for delete using (public.is_admin());

-- contact_messages: anyone can insert (submit the form); only admins can read
create policy "contact_insert_anyone" on public.contact_messages for insert with check (true);
create policy "contact_admin_read" on public.contact_messages for select using (public.is_admin());

-- assignments: students can read assignments for their own class; admins manage all
create policy "assignments_student_read" on public.assignments
  for select using (
    student_class = (select class from public.profiles where id = auth.uid())
    or public.is_admin()
  );
create policy "assignments_admin_write" on public.assignments for insert with check (public.is_admin());
create policy "assignments_admin_update" on public.assignments for update using (public.is_admin());
create policy "assignments_admin_delete" on public.assignments for delete using (public.is_admin());

-- results: students see only their own; admins see/manage all
create policy "results_student_read_own" on public.results
  for select using (student_id = auth.uid() or public.is_admin());
create policy "results_admin_write" on public.results for insert with check (public.is_admin());
create policy "results_admin_update" on public.results for update using (public.is_admin());
create policy "results_admin_delete" on public.results for delete using (public.is_admin());

-- attendance: students see only their own; admins see/manage all
create policy "attendance_student_read_own" on public.attendance
  for select using (student_id = auth.uid() or public.is_admin());
create policy "attendance_admin_write" on public.attendance for insert with check (public.is_admin());
create policy "attendance_admin_update" on public.attendance for update using (public.is_admin());
create policy "attendance_admin_delete" on public.attendance for delete using (public.is_admin());

-- settings: publicly readable, admin-writable
create policy "settings_public_read" on public.settings for select using (true);
create policy "settings_admin_write" on public.settings for insert with check (public.is_admin());
create policy "settings_admin_update" on public.settings for update using (public.is_admin());

-- =========================================================
-- Storage buckets (create in Dashboard → Storage, or via SQL below)
-- =========================================================
insert into storage.buckets (id, name, public) values ('notes', 'notes', true) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('blog-images', 'blog-images', true) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('test-covers', 'test-covers', true) on conflict (id) do nothing;

-- Public read for all three buckets; only admins can upload/delete
create policy "storage_public_read" on storage.objects
  for select using (bucket_id in ('notes', 'blog-images', 'test-covers'));
create policy "storage_admin_write" on storage.objects
  for insert with check (bucket_id in ('notes', 'blog-images', 'test-covers') and public.is_admin());
create policy "storage_admin_update" on storage.objects
  for update using (bucket_id in ('notes', 'blog-images', 'test-covers') and public.is_admin());
create policy "storage_admin_delete" on storage.objects
  for delete using (bucket_id in ('notes', 'blog-images', 'test-covers') and public.is_admin());

-- =========================================================
-- Making your first admin account
-- After signing up once through the site (Student Sign Up),
-- run this once, replacing the email:
--
--   update public.profiles set role = 'admin' where email = 'you@example.com';
-- =========================================================
