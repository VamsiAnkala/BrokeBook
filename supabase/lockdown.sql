-- Locks the database to ONE person: the first account ever created in this project (yours).
-- No email to type, so nothing to get wrong. Safe to re-run: it replaces any earlier policies.
--
-- Also turn OFF "Allow new users to sign up" (Authentication > Sign In / Providers), so nobody can
-- add a second account. Even if one were added, it would not be the owner and would see nothing.

-- Returns true only for the oldest user in auth.users.
create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() = (select id from auth.users order by created_at asc limit 1);
$$;

revoke all on function public.is_owner() from public, anon;
grant execute on function public.is_owner() to authenticated;

-- Signed-in users can reach the tables (policies below decide whose rows); anonymous cannot.
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke select, insert, update, delete on all tables in schema public from anon;
alter default privileges in schema public revoke select, insert, update, delete on tables from anon;

do $$
declare t text;
begin
  foreach t in array array['cards','emis','emi_installments','subscriptions','subscription_payments']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "open_access" on %I', t);
    execute format('drop policy if exists "signed_in_only" on %I', t);
    execute format('drop policy if exists "owner_only" on %I', t);
    execute format(
      'create policy "owner_only" on %I for all to authenticated using (public.is_owner()) with check (public.is_owner())',
      t
    );
  end loop;
end $$;
