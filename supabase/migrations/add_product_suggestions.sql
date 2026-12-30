begin;

-- Exact products to suggest with one product. Run once in the Supabase SQL editor.
create table if not exists public.product_suggestions (
  product_id uuid primary key references public.products(id) on delete cascade,
  suggested_ids uuid[] not null check (cardinality(suggested_ids) between 1 and 8),
  updated_at timestamptz not null default now()
);

alter table public.product_suggestions enable row level security;
-- Everyone may read these. Only the server writes, after checking the admin.
revoke all on public.product_suggestions from anon, authenticated;
grant select on public.product_suggestions to anon, authenticated;
grant all on public.product_suggestions to service_role;
drop policy if exists "Read product suggestions" on public.product_suggestions;
create policy "Read product suggestions" on public.product_suggestions for select to anon, authenticated using (true);

commit;
