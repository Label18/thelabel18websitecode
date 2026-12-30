begin;

-- Home page banners, managed in Admin > Home Banner. Run once in the Supabase SQL editor.
create table if not exists public.home_banners (
  id uuid primary key default gen_random_uuid(),
  small_title text not null default '' check (length(small_title) <= 40),
  title text not null check (length(trim(title)) between 1 and 40),
  description text not null default '' check (length(description) <= 160),
  button1_text text not null default '' check (length(button1_text) <= 24),
  button1_link text,
  button2_text text not null default '' check (length(button2_text) <= 24),
  button2_link text,
  desktop_image text not null,
  desktop_info jsonb,
  mobile_image text,
  mobile_info jsonb,
  -- Which part of the computer image phones show, from 0 (left) to 100 (right). Not used with a phone image.
  mobile_focus integer not null default 50 check (mobile_focus between 0 and 100),
  position integer not null default 0,
  is_visible boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.home_banners enable row level security;
-- Shoppers may read banners that are switched on. Only the server writes, after checking the admin.
revoke all on public.home_banners from anon, authenticated;
grant select on public.home_banners to anon, authenticated;
grant all on public.home_banners to service_role;
drop policy if exists "Read visible banners" on public.home_banners;
create policy "Read visible banners" on public.home_banners for select to anon, authenticated using (is_visible);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('home-banners', 'home-banners', true, 5242880, array['image/webp'])
on conflict (id) do nothing;

-- Start with the five banners the website already shows.
insert into public.home_banners (small_title, title, description, button1_text, button1_link, button2_text, button2_link, desktop_image, desktop_info, mobile_focus, position)
select b.small_title, b.title, b.description,
  'EXPLORE CLOTHING', coalesce((select '/categories/' || id from public.categories where name ilike '%cloth%' order by priority limit 1), '/shop'),
  '+ FINE JEWELLERY', coalesce((select '/categories/' || id from public.categories where name ilike '%jewel%' order by priority limit 1), '/shop'),
  b.image, jsonb_build_object('width', 2560, 'height', b.height, 'bytes', b.bytes), b.focus, b.position
from (values
  ('IMPERIAL PALATIAL', 'ROYAL COUTURE', 'Handcrafted Palatial Lehengas, Handloom Silks & 22K Traditional Polki Jewellery curated for royal celebrations.', '/bannersections1.webp', 1440, 566924, 85, 1),
  ('ARTISANAL LILAC', 'PALACE SAREE', 'Handcrafted Lilac Embroidered Silks & Palatial Twilight Elegance.', '/bannersections2.webp', 1439, 349202, 62, 2),
  ('AZURE ELEGANCE', 'PALACE SAREE', 'Handcrafted Blue Embroidered Silks & Palatial Elegance.', '/hero_slide_1.webp', 1440, 392828, 75, 3),
  ('CRIMSON PALATIAL', 'ROYAL COUTURE', 'Handcrafted Crimson Lehengas, Handloom Silks & 22K Traditional Polki Jewellery curated for royal celebrations.', '/hero_slide_4_fixed.webp', 1707, 580422, 75, 4),
  ('AMETHYST REGAL', 'EVENING COUTURE', 'Majestic Purple Embroideries and Regal Silks capturing the essence of twilight celebrations.', '/hero_slide_3.webp', 1444, 500264, 75, 5)
) as b(small_title, title, description, image, height, bytes, focus, position)
where not exists (select 1 from public.home_banners);

notify pgrst, 'reload schema';

commit;
