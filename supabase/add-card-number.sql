-- Adds full card number + expiry to cards (for the "Share card" feature).
-- Run once in the Supabase SQL editor. Safe to re-run.
-- The CVV is deliberately NOT stored anywhere.

alter table cards add column if not exists card_number text;
alter table cards add column if not exists expiry text;

alter table cards drop constraint if exists cards_card_number_format;
alter table cards add constraint cards_card_number_format
  check (card_number is null or card_number ~ '^[0-9]{13,19}$');

alter table cards drop constraint if exists cards_expiry_format;
alter table cards add constraint cards_expiry_format
  check (expiry is null or expiry ~ '^(0[1-9]|1[0-2])/[0-9]{2}$');
