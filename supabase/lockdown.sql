-- Locks the database to ONE person. Safe to re-run: it replaces any earlier policies.
--
-- BEFORE RUNNING: sign in to the app and read the email under "Signed in as" at the bottom of the
-- Home screen. Paste exactly that email on the line marked  <-- YOUR LOGIN EMAIL.
-- Only that email can read or write data; anonymous access is removed.
-- (Comparison ignores upper/lower case and stray spaces.)

do $$
declare
  owner_email text := 'you@example.com';  -- <-- YOUR LOGIN EMAIL
  t text;
begin
  owner_email := lower(trim(owner_email));
  if owner_email = 'you@example.com' then
    raise exception 'Edit owner_email to your real login email first';
  end if;

  revoke select, insert, update, delete on all tables in schema public from anon;
  alter default privileges in schema public revoke select, insert, update, delete on tables from anon;

  foreach t in array array['cards','emis','emi_installments','subscriptions','subscription_payments']
  loop
    execute format('drop policy if exists "open_access" on %I', t);
    execute format('drop policy if exists "signed_in_only" on %I', t);
    execute format('drop policy if exists "owner_only" on %I', t);
    execute format(
      'create policy "owner_only" on %I for all to authenticated '
      || 'using (lower(auth.jwt() ->> ''email'') = %L) with check (lower(auth.jwt() ->> ''email'') = %L)',
      t, owner_email, owner_email
    );
  end loop;
end $$;
