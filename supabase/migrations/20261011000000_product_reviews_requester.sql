-- Record who first requested each product review.
-- Set once, on first creation; later re-reviews do not overwrite it.

alter table public.product_reviews
  add column if not exists requested_by_user_id uuid references auth.users(id) on delete set null,
  add column if not exists requested_by_email   text;

create index if not exists product_reviews_requested_by_email_idx
  on public.product_reviews (requested_by_email);

-- product_reviews has a public "select using (true)" policy, so lock the
-- requester columns away from the public API roles. The app reads this table
-- with the service role, which is unaffected.
revoke select on public.product_reviews from anon, authenticated;
grant select (product_slug, product_name, brand, tier, image_url, result, rubric_rev, reviewed_at)
  on public.product_reviews to anon, authenticated;

-- OPTIONAL backfill from the search log (earliest searcher wins). Run separately
-- after confirming product_searches has user_id, product_slug and created_at.
-- update public.product_reviews pr
-- set requested_by_user_id = s.user_id,
--     requested_by_email   = u.email
-- from (
--   select distinct on (product_slug) product_slug, user_id
--   from public.product_searches
--   where product_slug is not null and user_id is not null
--   order by product_slug, created_at asc
-- ) s
-- join auth.users u on u.id = s.user_id
-- where pr.product_slug = s.product_slug
--   and pr.requested_by_email is null;
