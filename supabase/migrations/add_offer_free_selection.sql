begin;

-- Run after add_offers.sql. Lets the free item come from a different selection.
-- Existing offers keep working: 'same' means the free item comes from the buy selection.
alter table public.offers add column if not exists free_scope text not null default 'same'
  check (free_scope in ('same', 'store', 'category', 'sub_category', 'products'));
alter table public.offers add column if not exists free_category_id uuid;
alter table public.offers add column if not exists free_sub_category_id uuid;
alter table public.offers add column if not exists free_product_ids uuid[] not null default '{}';

alter table public.offers drop constraint if exists offers_free_selection_check;
alter table public.offers add constraint offers_free_selection_check check (
  (free_scope <> 'category' or free_category_id is not null) and
  (free_scope <> 'sub_category' or free_sub_category_id is not null) and
  (free_scope <> 'products' or cardinality(free_product_ids) > 0)
);

notify pgrst, 'reload schema';

commit;
