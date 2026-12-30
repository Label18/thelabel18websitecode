begin;

-- Buy X Get Y offers. Run once in the Supabase SQL editor. Existing orders stay unchanged.
create table if not exists public.offers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 100),
  buy_quantity integer not null check (buy_quantity between 1 and 20),
  free_quantity integer not null check (free_quantity between 1 and 20 and free_quantity <= buy_quantity),
  scope text not null check (scope in ('store', 'category', 'sub_category', 'products')),
  category_id uuid,
  sub_category_id uuid,
  product_ids uuid[] not null default '{}',
  starts_at timestamptz not null default now(),
  ends_at timestamptz check (ends_at is null or ends_at > starts_at),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (scope <> 'category' or category_id is not null),
  check (scope <> 'sub_category' or sub_category_id is not null),
  check (scope <> 'products' or cardinality(product_ids) > 0)
);

alter table public.offers enable row level security;
-- Shoppers may read offers that are switched on. Only the server writes, after checking the admin.
revoke all on public.offers from anon, authenticated;
grant select on public.offers to anon, authenticated;
grant all on public.offers to service_role;
drop policy if exists "Read active offers" on public.offers;
create policy "Read active offers" on public.offers for select to anon, authenticated using (active);

alter table public.orders add column if not exists offer_label text;

commit;
