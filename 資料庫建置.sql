-- AI 新知資料庫建置（Supabase → SQL Editor 貼上後按 Run，可重複執行，不會刪資料）
-- 規則：所有資料表都開保護（RLS），只有登入且在 app_admins 名單裡的帳號能讀寫。
-- 不可以在這個檔案寫入真實的 email、姓名或任何個資。

-- ── 1. 誰可以用 ─────────────────────────────
create table if not exists public.app_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'editor' check (role in ('owner','editor')),
  created_at timestamptz not null default now()
);
alter table public.app_admins enable row level security;
revoke all on public.app_admins from anon, authenticated;
grant select on public.app_admins to authenticated;
drop policy if exists admins_read_self on public.app_admins;
create policy admins_read_self on public.app_admins for select to authenticated
  using (user_id = (select auth.uid()));
-- 名單只能在 Supabase 後台改，網頁沒有新增或修改名單的權限。

create or replace function public.is_app_admin() returns boolean
language sql stable security invoker set search_path = '' as $$
  select exists (select 1 from public.app_admins where user_id = (select auth.uid()));
$$;
revoke all on function public.is_app_admin() from public, anon;
grant execute on function public.is_app_admin() to authenticated;

create or replace function public.touch_row() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); new.updated_by := auth.uid(); return new; end $$;
revoke all on function public.touch_row() from public, anon;

-- ── 2. 新知 ─────────────────────────────────
create table if not exists public.ai_items (
  id text primary key,
  title text not null,
  kind text not null default '文字',          -- 影片、貼文、文章、文字、其他
  url text not null default '',
  url_key text not null default '',           -- 整理過的網址，用來擋重複
  platform text not null default '',
  source_name text not null default '',       -- 發布者或頻道
  published_on date,
  content text not null default '',           -- 原文、逐字稿
  summary text not null default '',
  points text not null default '',
  my_note text not null default '',           -- 使用者自己的想法
  topics text[] not null default '{}',
  uses text[] not null default '{}',          -- 可以拿來做什麼
  importance smallint not null default 3 check (importance between 1 and 5),
  trust text not null default '未查證',
  trust_note text not null default '',
  status text not null default '待整理',
  has_personal boolean not null default false, -- 含個資：不會放進給 AI 的分析包
  images text[] not null default '{}',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), updated_by uuid
);
create unique index if not exists ai_items_url_key on public.ai_items (url_key) where url_key <> '';

-- ── 3. 分析與運用（趨勢分析、產品點子、教案等）──
create table if not exists public.ai_analyses (
  id text primary key,
  kind text not null default '趨勢分析',
  title text not null,
  content text not null default '',
  next_step text not null default '',
  status text not null default '草稿',
  made_by text not null default '',           -- 哪個 AI 或自己寫的
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), updated_by uuid
);
create table if not exists public.ai_analysis_item (
  analysis_id text not null references public.ai_analyses(id) on delete cascade,
  item_id text not null references public.ai_items(id) on delete cascade,
  primary key (analysis_id, item_id)
);
create index if not exists ai_analysis_item_item on public.ai_analysis_item (item_id);

-- ── 4. 每張表統一開保護（新表一律加進這裡）──
do $$
declare t text;
begin
  foreach t in array array['ai_items','ai_analyses','ai_analysis_item'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop policy if exists admin_all on public.%I', t);
    execute format('create policy admin_all on public.%I for all to authenticated using ((select public.is_app_admin())) with check ((select public.is_app_admin()))', t);
  end loop;
  foreach t in array array['ai_items','ai_analyses'] loop
    execute format('drop trigger if exists touch on public.%I', t);
    execute format('create trigger touch before insert or update on public.%I for each row execute function public.touch_row()', t);
  end loop;
end $$;

-- ── 5. 截圖空間（不公開，要登入才看得到）────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ai-images', 'ai-images', false, 5242880, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists ai_images_admin on storage.objects;
create policy ai_images_admin on storage.objects for all to authenticated
  using (bucket_id = 'ai-images' and (select public.is_app_admin()))
  with check (bucket_id = 'ai-images' and (select public.is_app_admin()));
