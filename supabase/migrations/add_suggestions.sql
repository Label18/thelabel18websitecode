begin;

-- Which sub-categories go together, for "Complete the Look" and the cart. Run once in the Supabase SQL editor.
create table if not exists public.suggestion_rules (
  sub_category_id uuid primary key references public.sub_categories(id) on delete cascade,
  suggested_ids uuid[] not null default '{}',
  updated_at timestamptz not null default now()
);

alter table public.suggestion_rules enable row level security;
-- Everyone may read the rules. Only the server writes, after checking the admin.
revoke all on public.suggestion_rules from anon, authenticated;
grant select on public.suggestion_rules to anon, authenticated;
grant all on public.suggestion_rules to service_role;
drop policy if exists "Read suggestion rules" on public.suggestion_rules;
create policy "Read suggestion rules" on public.suggestion_rules for select to anon, authenticated using (true);

-- Starting rules. Change them any time in Admin > Suggested Products.
insert into public.suggestion_rules (sub_category_id, suggested_ids)
select source.id, array_agg(target.id order by pair.position)
from (values
  ('sarees', 'blouses', 1), ('sarees', 'neckpieces', 2),
  ('salwars', 'neckpieces', 1),
  ('blouses', 'sarees', 1), ('blouses', 'neckpieces', 2),
  ('neckpieces', 'sarees', 1), ('neckpieces', 'salwars', 2)
) as pair(source, target, position)
join public.sub_categories source on lower(trim(source.name)) = pair.source
join public.sub_categories target on lower(trim(target.name)) = pair.target
group by source.id
on conflict (sub_category_id) do nothing;

commit;
