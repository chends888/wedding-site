-- Store each guest's sex on guests.sex.
-- Apply this on the live Supabase database. The app repo cannot change
-- the hosted schema by itself.
--
-- Existing rows stay NULL until sex is set in the database.
-- /admin reads guests.sex for the shoe summary and does not update it.
-- The RSVP form does not collect sex.

ALTER TABLE guests
  ADD COLUMN IF NOT EXISTS sex text;

ALTER TABLE guests
  DROP CONSTRAINT IF EXISTS guests_sex_check;

ALTER TABLE guests
  ADD CONSTRAINT guests_sex_check
  CHECK (sex IS NULL OR sex IN ('female', 'male'));
