-- Lets the admin choose which coupons customers see in "Apply Promo Code".
alter table public.coupons add column if not exists show_in_list boolean not null default true;

-- Coupons that work only once stay private, as they are now.
update public.coupons set show_in_list = false where usage_limit = 1;

-- Visitors can no longer read the coupon codes directly from the database.
revoke all on table public.coupons from anon, authenticated;

notify pgrst, 'reload schema';
