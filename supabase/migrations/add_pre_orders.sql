begin;

-- Pre-orders (30 working days). Run once in the Supabase SQL editor.
-- Products are marked in Admin > Products > Pre-Order List.
alter table public.products add column if not exists is_pre_order boolean default false;
-- Remembered on each ordered item, so an old order stays correct after a product changes.
alter table public.order_items add column if not exists is_pre_order boolean not null default false;
create index if not exists order_items_pre_order_idx on public.order_items (order_id) where is_pre_order;

commit;
