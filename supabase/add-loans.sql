-- Adds loans (bank loans with a fixed monthly EMI) alongside card EMIs.
-- Run once in the Supabase SQL editor. Safe to re-run. Existing EMIs stay as kind = 'card'.

alter table emis add column if not exists kind text not null default 'card';
alter table emis add column if not exists bank text;
alter table emis add column if not exists due_day smallint;

alter table emis drop constraint if exists emis_kind_check;
alter table emis add constraint emis_kind_check check (kind in ('card', 'loan'));

alter table emis drop constraint if exists emis_due_day_check;
alter table emis add constraint emis_due_day_check check (due_day is null or due_day between 1 and 31);
