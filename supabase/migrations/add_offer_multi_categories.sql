begin;

-- Run after add_offer_free_selection.sql. Lets one offer cover several categories or sub-categories.
-- Existing offers keep working: with an empty list, the single category saved before is used.
alter table public.offers add column if not exists category_ids uuid[] not null default '{}';
alter table public.offers add column if not exists sub_category_ids uuid[] not null default '{}';
alter table public.offers add column if not exists free_category_ids uuid[] not null default '{}';
alter table public.offers add column if not exists free_sub_category_ids uuid[] not null default '{}';

notify pgrst, 'reload schema';

commit;
